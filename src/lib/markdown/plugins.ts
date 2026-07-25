import { visit } from "unist-util-visit";
import type { Plugin } from "unified";
import type { Root as MdRoot, Code, Html, Paragraph, Heading } from "mdast";
import type { Root as HastRoot, Element } from "hast";
import { toString as mdToString } from "mdast-util-to-string";
import { parseChart, serializeChart, type ChartSpec } from "@/lib/chart/dsl";
import { renderChartSVG, type ChartTheme } from "@/lib/chart/render";

export interface ChartRef {
  index: number;
  spec: ChartSpec;
  error: string | null;
  /** Byte offsets of the whole fenced block within the document body. */
  start: number;
  end: number;
  indent: string;
}

export interface MermaidRef {
  index: number;
  /** The block's body, without the fence lines. */
  source: string;
  start: number;
  end: number;
  indent: string;
}

export interface PipelineData {
  charts: ChartRef[];
  mermaids: MermaidRef[];
  headings: { depth: number; text: string; id: string }[];
}

const PAGEBREAK_HTML = '<div class="mds-pagebreak" aria-hidden="true"></div>';

function isPagebreakText(value: string): boolean {
  const v = value.trim();
  return (
    v === "\\pagebreak" ||
    v === "\\newpage" ||
    /^<!--\s*pagebreak\s*-->$/i.test(v)
  );
}

/** `\pagebreak`, `\newpage` or `<!-- pagebreak -->` on a line of its own. */
export const remarkPageBreaks: Plugin<[], MdRoot> = () => (tree) => {
  visit(tree, (node, index, parent) => {
    if (!parent || index === null || index === undefined) return;
    if (node.type === "html" && isPagebreakText((node as Html).value)) {
      parent.children[index] = { type: "html", value: PAGEBREAK_HTML } as Html;
      return;
    }
    if (node.type === "paragraph") {
      const text = mdToString(node as Paragraph);
      if (isPagebreakText(text)) {
        parent.children[index] = { type: "html", value: PAGEBREAK_HTML } as Html;
      }
    }
  });
};

const slugCounts = new WeakMap<object, Map<string, number>>();

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .trim()
      .replace(/\s+/g, "-") || "section"
  );
}

/** Collects headings and expands a `[[toc]]` paragraph into a nav list. */
export const remarkToc =
  (data: PipelineData): Plugin<[], MdRoot> =>
  () =>
  (tree) => {
    const seen = new Map<string, number>();
    slugCounts.set(data, seen);
    data.headings = [];

    visit(tree, "heading", (node: Heading) => {
      const text = mdToString(node);
      if (!text) return;
      const base = slugify(text);
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      data.headings.push({
        depth: node.depth,
        text,
        id: count === 0 ? base : `${base}-${count}`,
      });
    });

    visit(tree, (node, index, parent) => {
      if (!parent || index === null || index === undefined) return;
      const isToc =
        (node.type === "paragraph" &&
          /^\[\[toc\]\]$/i.test(mdToString(node as Paragraph).trim())) ||
        (node.type === "html" &&
          /^<!--\s*toc\s*-->$/i.test((node as Html).value.trim()));
      if (!isToc) return;

      const items = data.headings
        .filter((h) => h.depth >= 2 && h.depth <= 3)
        .map(
          (h) =>
            `<li class="mds-toc-item mds-toc-l${h.depth}"><a href="#${h.id}">` +
            `<span class="mds-toc-text">${escapeHtml(h.text)}</span>` +
            `<span class="mds-toc-dots" aria-hidden="true"></span>` +
            `<span class="mds-toc-page" data-mds-toc-page="${h.id}"></span></a></li>`
        )
        .join("");

      parent.children[index] = {
        type: "html",
        value: `<nav class="mds-toc" role="doc-toc"><ol class="mds-toc-list">${items}</ol></nav>`,
      } as Html;
    });
  };

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Renders ```chart fences to inline SVG and records the exact source range of
 * each block so the GUI editor can write changes back without touching
 * anything else in the file.
 */
export const remarkCharts =
  (data: PipelineData, theme: ChartTheme, bodyOffset: number): Plugin<[], MdRoot> =>
  () =>
  (tree) => {
    data.charts = [];
    data.mermaids = [];
    visit(tree, "code", (node: Code, index, parent) => {
      if (!parent || index === null || index === undefined) return;
      const lang = (node.lang ?? "").toLowerCase();

      if (lang === "mermaid") {
        const mermaidIndex = data.mermaids.length;
        data.mermaids.push({
          index: mermaidIndex,
          source: node.value,
          start: (node.position?.start.offset ?? 0) + bodyOffset,
          end: (node.position?.end.offset ?? 0) + bodyOffset,
          indent: " ".repeat(Math.max(0, (node.position?.start.column ?? 1) - 1)),
        });

        parent.children[index] = {
          type: "html",
          value:
            `<figure class="mds-figure mds-mermaid-figure" data-mermaid-index="${mermaidIndex}">` +
            `<div class="mds-mermaid" data-mermaid="${encodeURIComponent(
              node.value
            )}"><pre class="mds-mermaid-fallback">${escapeHtml(
              node.value
            )}</pre></div></figure>`,
        } as Html;
        return;
      }

      if (lang !== "chart") return;

      const chartIndex = data.charts.length;
      const { spec, error } = parseChart(node.value);
      const start = node.position?.start.offset ?? 0;
      const end = node.position?.end.offset ?? 0;
      const indent = " ".repeat(Math.max(0, (node.position?.start.column ?? 1) - 1));

      if (!spec) {
        parent.children[index] = {
          type: "html",
          value: `<div class="mds-chart-error" data-chart-index="${chartIndex}"><strong>Chart error</strong> ${escapeHtml(
            error ?? "Could not parse chart."
          )}</div>`,
        } as Html;
        data.charts.push({
          index: chartIndex,
          spec: parseChart("type: bar").spec!,
          error,
          start: start + bodyOffset,
          end: end + bodyOffset,
          indent,
        });
        return;
      }

      data.charts.push({
        index: chartIndex,
        spec,
        error: null,
        start: start + bodyOffset,
        end: end + bodyOffset,
        indent,
      });

      const svg = renderChartSVG(spec, theme);
      const caption = spec.caption
        ? `<figcaption class="mds-caption">${escapeHtml(spec.caption)}</figcaption>`
        : "";

      parent.children[index] = {
        type: "html",
        value:
          `<figure class="mds-figure mds-chart-figure" data-chart-index="${chartIndex}" tabindex="0" role="group" aria-label="${escapeHtml(
            spec.title || "Chart"
          )}">` +
          `<div class="mds-chart">${svg}</div>${caption}` +
          `<button type="button" class="mds-chart-edit" data-chart-edit="${chartIndex}" aria-label="Edit chart">Edit chart</button>` +
          `</figure>`,
      } as Html;
    });
  };

/** Serializes a spec into the fence text that replaces a source range. */
export function chartFenceText(spec: ChartSpec, indent: string): string {
  const body = serializeChart(spec);
  const lines = body.split("\n").map((l) => (l ? indent + l : l));
  return [`${indent}\`\`\`chart`, ...lines, `${indent}\`\`\``].join("\n");
}

/**
 * Structural touch-ups that are easier on HTML than on Markdown: scrollable
 * table wrappers, image figures, and paged-media grouping hooks.
 */
export const rehypeDocumentStructure: Plugin<[], HastRoot> = () => (tree) => {
  visit(tree, "element", (node: Element, index, parent) => {
    if (!parent || index === null || index === undefined) return;

    if (node.tagName === "table") {
      const wrapper: Element = {
        type: "element",
        tagName: "div",
        properties: { className: ["mds-table-wrap"] },
        children: [node],
      };
      (parent.children as unknown[])[index] = wrapper;
      return;
    }

    // A paragraph containing only an image becomes a figure, using the image
    // title as the caption.
    if (node.tagName === "p") {
      const children = node.children.filter(
        (c) => !(c.type === "text" && !c.value.trim())
      );
      if (
        children.length === 1 &&
        children[0].type === "element" &&
        children[0].tagName === "img"
      ) {
        const img = children[0] as Element;
        const title = img.properties?.title;
        const figure: Element = {
          type: "element",
          tagName: "figure",
          properties: { className: ["mds-figure"] },
          children: [
            img,
            ...(typeof title === "string" && title
              ? [
                  {
                    type: "element",
                    tagName: "figcaption",
                    properties: { className: ["mds-caption"] },
                    children: [{ type: "text", value: title }],
                  } as Element,
                ]
              : []),
          ],
        };
        (parent.children as unknown[])[index] = figure;
      }
    }
  });
};
