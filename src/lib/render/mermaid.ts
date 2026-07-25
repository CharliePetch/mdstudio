import type { DocSettings } from "@/lib/doc/types";
import { fontStack, fontSlug } from "@/lib/doc/settings";

const cache = new Map<string, string>();
/** Placeholder render id, rewritten per block after rendering. */
const CANONICAL_ID = "mdsMermaidCanonical";
let initialized = false;
let currentThemeKey = "";

/**
 * Mermaid sizes every node by measuring its label in *this* document, but the
 * diagram is displayed in the render frame using the document's own font. If
 * that font is not loaded here, boxes are measured against a fallback and the
 * labels come out clipped — so load it in the app first.
 */
async function ensureMeasuringFont(family: string): Promise<void> {
  const slug = fontSlug(family);
  if (!slug) return;

  const href = `/vendor/fonts/${slug}.css`;
  let link = document.querySelector<HTMLLinkElement>(
    `link[data-mds-font="${slug}"]`
  );
  if (!link) {
    link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    link.dataset.mdsFont = slug;
    const loaded = new Promise<void>((resolve) => {
      link!.addEventListener("load", () => resolve(), { once: true });
      link!.addEventListener("error", () => resolve(), { once: true });
    });
    document.head.appendChild(link);
    // The @font-face rules must be parsed before `fonts.load()` can find the
    // family, otherwise it resolves as a no-op and measuring uses a fallback.
    await loaded;
  }

  try {
    await Promise.all([
      document.fonts.load(`400 14px "${family}"`),
      document.fonts.load(`600 14px "${family}"`),
    ]);
  } catch {
    // Measurement falls back to a system font; labels may be slightly loose.
  }
}

async function getMermaid(settings: DocSettings) {
  const mermaid = (await import("mermaid")).default;
  await ensureMeasuringFont(settings.type.bodyFont);
  const themeKey = `${settings.type.accent}|${settings.type.textColor}|${settings.type.bodyFont}`;
  if (!initialized || themeKey !== currentThemeKey) {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      fontFamily: fontStack(settings.type.bodyFont),
      theme: "base",
      themeVariables: {
        primaryColor: "#ffffff",
        primaryTextColor: settings.type.textColor,
        primaryBorderColor: settings.type.accent,
        lineColor: settings.type.textColor,
        secondaryColor: "#f5f5f4",
        tertiaryColor: "#fafaf9",
        fontSize: "14px",
      },
    });
    initialized = true;
    currentThemeKey = themeKey;
    cache.clear();
  }
  return mermaid;
}

/**
 * Mermaid emits `width="100%"`, which makes a small diagram stretch to the full
 * column and drag its height up with it — a 400×486 flowchart became 680×826
 * and swallowed most of a page. Pinning the width to the diagram's own viewBox
 * lets it shrink to fit but never blow up.
 */
function fitToColumn(svg: string): string {
  return svg.replace(/<svg([^>]*)>/, (_match, attrs: string) => {
    const viewBox = attrs.match(/viewBox="[\d.\s-]*?\s([\d.]+)\s+([\d.]+)"/);
    const width = viewBox ? Math.ceil(Number(viewBox[1])) : null;
    const cleaned = attrs
      .replace(/\swidth="[^"]*"/g, "")
      .replace(/\sheight="[^"]*"/g, "")
      .replace(/\sstyle="[^"]*"/g, "");
    return (
      `<svg${cleaned}` +
      (width ? ` width="${width}"` : "") +
      ` style="max-width:100%;height:auto;display:block;margin:0 auto">`
    );
  });
}

/**
 * Mermaid needs a live DOM to measure text, so diagrams are rendered here in
 * the app and injected as finished SVG. That keeps the render frame free of
 * scripts and means the exported HTML carries its diagrams inline.
 */
export async function renderMermaidBlocks(
  html: string,
  settings: DocSettings
): Promise<string> {
  if (typeof window === "undefined" || !html.includes("mds-mermaid")) return html;

  const container = document.createElement("div");
  container.innerHTML = html;
  const blocks = Array.from(
    container.querySelectorAll<HTMLElement>(".mds-mermaid[data-mermaid]")
  );
  if (blocks.length === 0) return html;

  const mermaid = await getMermaid(settings);

  for (const [i, block] of blocks.entries()) {
    const source = decodeURIComponent(block.dataset.mermaid ?? "");
    const blockId =
      block.closest("[data-mermaid-index]")?.getAttribute("data-mermaid-index") ??
      String(i);
    const key = `${currentThemeKey}::${source}`;

    // Mermaid bakes its render id into every element id and url(#…) reference.
    // Rendering under a canonical id and swapping it per block keeps the cache
    // reusable while giving each diagram stable, unique ids.
    const scope = (svg: string) => svg.split(CANONICAL_ID).join(`mds-m${blockId}`);

    if (cache.has(key)) {
      block.innerHTML = scope(cache.get(key)!);
      continue;
    }
    try {
      const { svg } = await mermaid.render(CANONICAL_ID, source);
      cache.set(key, fitToColumn(svg));
      block.innerHTML = scope(cache.get(key)!);
    } catch (error) {
      block.innerHTML =
        `<div class="mds-chart-error"><strong>Mermaid error</strong> ` +
        `${String((error as Error).message ?? error).slice(0, 200)}</div>`;
    }
  }

  // Mermaid appends measurement nodes to the body; clear any strays.
  document
    .querySelectorAll(`[id^="d${CANONICAL_ID}"], [id^="${CANONICAL_ID}"]`)
    .forEach((node) => {
      if (!container.contains(node)) node.remove();
    });

  return container.innerHTML;
}
