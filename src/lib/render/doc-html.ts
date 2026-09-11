import { buildDocumentCss } from "./doc-css";
import { escapeHtml } from "@/lib/markdown/plugins";
import { fontSlug } from "@/lib/doc/settings";
import type { DocMeta, DocSettings, HeaderFooterSettings } from "@/lib/doc/types";

export interface RunningTemplates {
  header: { left: string; center: string; right: string } | null;
  footer: { left: string; center: string; right: string } | null;
  headerSkipFirst: boolean;
  footerSkipFirst: boolean;
  headerRule: boolean;
  footerRule: boolean;
}

function formatDate(value: unknown): string {
  if (!value) return "";
  const raw = String(value);
  // A bare YYYY-MM-DD parses as UTC midnight, which formats as the previous day
  // anywhere west of Greenwich. Build it as a local date instead.
  const dateOnly = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const parsed = dateOnly
    ? new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]))
    : new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/**
 * Expands `{title}`-style tokens. Page counters become empty spans that the
 * pagination handler fills in, since their values only exist once the document
 * has been laid out.
 */
export function expandTokens(
  template: string,
  meta: DocMeta,
  logo: string | null,
  logoAlt: string
): string {
  if (!template) return "";
  return template.replace(/\{(\w+)\}/g, (match, token: string) => {
    switch (token.toLowerCase()) {
      case "page":
        return '<span data-mds-page>1</span>';
      case "pages":
        return '<span data-mds-pages>1</span>';
      case "logo":
        return logo
          ? `<img src="${escapeHtml(logo)}" alt="${escapeHtml(logoAlt)}">`
          : "";
      case "date":
        return escapeHtml(
          formatDate(meta.date) || new Date().toLocaleDateString()
        );
      default: {
        const value = meta[token.toLowerCase()];
        return value === undefined || value === null ? "" : escapeHtml(String(value));
      }
    }
  });
}

function zones(
  conf: HeaderFooterSettings,
  meta: DocMeta,
  logo: string | null,
  logoAlt: string
) {
  return {
    left: expandTokens(conf.left, meta, logo, logoAlt),
    center: expandTokens(conf.center, meta, logo, logoAlt),
    right: expandTokens(conf.right, meta, logo, logoAlt),
  };
}

export function buildRunningTemplates(
  settings: DocSettings,
  meta: DocMeta
): RunningTemplates {
  const logo = settings.logo.src;
  const alt = settings.logo.alt || "";
  return {
    header: settings.header.enabled
      ? zones(settings.header, meta, logo, alt)
      : null,
    footer: settings.footer.enabled
      ? zones(settings.footer, meta, logo, alt)
      : null,
    headerSkipFirst: settings.header.skipFirst,
    footerSkipFirst: settings.footer.skipFirst,
    headerRule: settings.header.rule,
    footerRule: settings.footer.rule,
  };
}

export function buildCoverHtml(settings: DocSettings, meta: DocMeta): string {
  if (!settings.cover.enabled) return "";
  const { cover, logo } = settings;
  const title = expandTokens(cover.title, meta, logo.src, logo.alt || "");
  const subtitle = expandTokens(cover.subtitle, meta, logo.src, logo.alt || "");
  const metaLine = expandTokens(cover.meta, meta, logo.src, logo.alt || "")
    // Drop dangling separators when a token resolves to nothing.
    .replace(/^\s*[·|—-]\s*/, "")
    .replace(/\s*[·|—-]\s*$/, "")
    .trim();

  return [
    `<section class="mds-cover" data-align="${cover.align}">`,
    cover.logo && logo.src
      ? `<div class="mds-cover-logo"><img src="${escapeHtml(
          logo.src
        )}" alt="${escapeHtml(logo.alt || "")}"></div>`
      : "",
    title ? `<h1 class="mds-cover-title">${title}</h1>` : "",
    subtitle ? `<p class="mds-cover-subtitle">${subtitle}</p>` : "",
    `<div class="mds-cover-rule"></div>`,
    metaLine ? `<p class="mds-cover-meta">${metaLine}</p>` : "",
    `</section>`,
  ].join("");
}

const BOOTSTRAP = String.raw`
(function () {
  var config = window.MDS || {};
  var running = config.running || {};

  function zoneHtml(html, rule, position) {
    if (!html) return "";
    var attr = rule ? ' data-rule="' + position + '"' : "";
    return '<div class="mds-running"' + attr + ">" + html + "</div>";
  }

  function fill(pageEl, side, zonesConf, skipFirst, rule, isFirstBodyPage) {
    if (!zonesConf) return;
    ["left", "center", "right"].forEach(function (zone) {
      var box = pageEl.querySelector(".pagedjs_margin-" + side + "-" + zone);
      if (!box) return;
      var content = box.querySelector(".pagedjs_margin-content");
      if (!content) return;
      if (skipFirst && isFirstBodyPage) {
        content.innerHTML = "";
        box.classList.remove("hasContent");
        return;
      }
      var html = zoneHtml(zonesConf[zone], rule, side === "top" ? "top" : "bottom");
      content.innerHTML = html;
      if (html) box.classList.add("hasContent");
    });
  }

  function isCoverPage(pageEl) {
    return /pagedjs_cover_page|pagedjs_cover_first_page/.test(pageEl.className);
  }

  function paginate() {
    var pages = Array.prototype.slice.call(
      document.querySelectorAll(".pagedjs_page")
    );
    var bodyPages = pages.filter(function (p) { return !isCoverPage(p); });
    var total = bodyPages.length;
    var firstBody = bodyPages[0];

    pages.forEach(function (pageEl) {
      if (isCoverPage(pageEl)) return;
      var number = bodyPages.indexOf(pageEl) + 1;
      var isFirst = pageEl === firstBody;
      fill(pageEl, "top", running.header, running.headerSkipFirst, running.headerRule, isFirst);
      fill(pageEl, "bottom", running.footer, running.footerSkipFirst, running.footerRule, isFirst);
      pageEl.setAttribute("data-mds-page-number", String(number));
      Array.prototype.forEach.call(pageEl.querySelectorAll("[data-mds-page]"), function (el) {
        el.textContent = String(number);
      });
      Array.prototype.forEach.call(pageEl.querySelectorAll("[data-mds-pages]"), function (el) {
        el.textContent = String(total);
      });
    });

    // Table of contents leaders get real page numbers.
    Array.prototype.forEach.call(
      document.querySelectorAll("[data-mds-toc-page]"),
      function (slot) {
        var id = slot.getAttribute("data-mds-toc-page");
        var target = document.getElementById(id);
        if (!target) { slot.textContent = ""; return; }
        var page = target.closest(".pagedjs_page");
        slot.textContent = page ? page.getAttribute("data-mds-page-number") || "" : "";
      }
    );

    return total;
  }

  function announce(total) {
    parent.postMessage({ type: "mds:rendered", pages: total }, "*");
  }

  /**
   * Mermaid stamps nodes with "<renderId>-flowchart-<id>-<n>", so the diagram's
   * own node id is the part between the last "flowchart-" and the trailing
   * sequence number.
   */
  function nodeIdOf(node) {
    var raw = node.getAttribute("data-id") || node.getAttribute("id") || "";
    var at = raw.lastIndexOf("flowchart-");
    var tail = at === -1 ? raw : raw.slice(at + "flowchart-".length);
    var match = tail.match(/^(.+)-\d+$/);
    return match ? match[1] : tail || null;
  }

  function mermaidNodeAt(target) {
    if (!target || !target.closest) return null;
    var node = target.closest("g.node, g[data-id]");
    if (!node || !node.closest(".mds-mermaid")) return null;
    var id = nodeIdOf(node);
    if (!id) return null;
    var figure = node.closest("[data-mermaid-index]");
    if (!figure) return null;
    return {
      element: node,
      id: id,
      block: Number(figure.getAttribute("data-mermaid-index")),
    };
  }

  function clearMermaidMarks() {
    Array.prototype.forEach.call(
      document.querySelectorAll(".mds-node-drag, .mds-node-drop"),
      function (el) {
        el.classList.remove("mds-node-drag");
        el.classList.remove("mds-node-drop");
      }
    );
  }

  function selectMermaidNode(hit) {
    Array.prototype.forEach.call(
      document.querySelectorAll(".mds-node-selected"),
      function (el) { el.classList.remove("mds-node-selected"); }
    );
    if (hit) hit.element.classList.add("mds-node-selected");
  }

  /**
   * Dragging a node onto another reorders their statements in the source.
   * Mermaid lays out from declaration order, so this is the honest equivalent
   * of moving a node — free x/y placement cannot survive a re-render.
   */
  function wireMermaidDrag() {
    var drag = null;

    document.addEventListener("pointerdown", function (event) {
      if (event.button !== 0) return;
      var hit = mermaidNodeAt(event.target);
      if (!hit) return;
      drag = { from: hit, moved: false, x: event.clientX, y: event.clientY };
    });

    document.addEventListener("pointermove", function (event) {
      if (!drag) return;
      var dx = Math.abs(event.clientX - drag.x);
      var dy = Math.abs(event.clientY - drag.y);
      if (!drag.moved && dx < 4 && dy < 4) return;
      if (!drag.moved) {
        drag.moved = true;
        drag.from.element.classList.add("mds-node-drag");
      }
      event.preventDefault();

      clearDropMarks();
      var over = mermaidNodeAt(document.elementFromPoint(event.clientX, event.clientY));
      if (over && over.block === drag.from.block && over.id !== drag.from.id) {
        over.element.classList.add("mds-node-drop");
        drag.over = over;
      } else {
        drag.over = null;
      }
    });

    document.addEventListener("pointerup", function (event) {
      if (!drag) return;
      var current = drag;
      drag = null;
      clearMermaidMarks();
      if (!current.moved || !current.over) return;

      // Dropping above or left of the target puts the node before it.
      var box = current.over.element.getBoundingClientRect();
      var vertical = box.height >= box.width;
      var before = vertical
        ? event.clientY < box.top + box.height / 2
        : event.clientX < box.left + box.width / 2;

      parent.postMessage(
        {
          type: "mds:mermaid-move",
          block: current.from.block,
          id: current.from.id,
          targetId: current.over.id,
          place: before ? "before" : "after",
        },
        "*"
      );
    });

    function clearDropMarks() {
      Array.prototype.forEach.call(
        document.querySelectorAll(".mds-node-drop"),
        function (el) { el.classList.remove("mds-node-drop"); }
      );
    }
  }

  function wireInteractions() {
    document.addEventListener("click", function (event) {
      var target = event.target;

      var node = mermaidNodeAt(target);
      if (node) {
        event.preventDefault();
        selectMermaidNode(node);
        parent.postMessage(
          { type: "mds:mermaid-click", block: node.block, id: node.id },
          "*"
        );
        return;
      }

      var mermaidFigure = target && target.closest
        ? target.closest("[data-mermaid-index]")
        : null;
      if (mermaidFigure) {
        selectMermaidNode(null);
        parent.postMessage(
          {
            type: "mds:mermaid-click",
            block: Number(mermaidFigure.getAttribute("data-mermaid-index")),
            id: null,
          },
          "*"
        );
        return;
      }

      var figure = target && target.closest ? target.closest("[data-chart-index]") : null;
      if (figure) {
        event.preventDefault();
        parent.postMessage(
          { type: "mds:chart-click", index: Number(figure.getAttribute("data-chart-index")) },
          "*"
        );
      }
    });

    wireMermaidDrag();

    var ticking = false;
    window.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        var max = document.documentElement.scrollHeight - window.innerHeight;
        parent.postMessage(
          { type: "mds:scroll", ratio: max > 0 ? window.scrollY / max : 0 },
          "*"
        );
      });
    }, { passive: true });

    window.addEventListener("message", function (event) {
      var data = event.data || {};
      if (data.type === "mds:scroll-to") {
        var max = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo({ top: max * data.ratio, behavior: "auto" });
      } else if (data.type === "mds:print") {
        window.focus();
        window.print();
      } else if (data.type === "mds:select-node") {
        // Re-applied by the parent after each re-render so the selected node
        // stays highlighted while its styling is being edited.
        var figure = document.querySelector(
          '[data-mermaid-index="' + data.block + '"]'
        );
        var match = null;
        if (figure && data.id) {
          Array.prototype.forEach.call(
            figure.querySelectorAll("g.node"),
            function (candidate) {
              if (!match && nodeIdOf(candidate) === data.id) match = candidate;
            }
          );
        }
        selectMermaidNode(match ? { element: match } : null);
      } else if (data.type === "mds:goto-page") {
        var page = document.querySelector('[data-mds-page-number="' + data.page + '"]');
        if (page) page.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  function run() {
    if (!window.PagedPolyfill) {
      announce(0);
      return;
    }
    document.fonts.ready
      .then(function () { return window.PagedPolyfill.preview(); })
      .then(function () { announce(paginate()); })
      .catch(function (err) {
        parent.postMessage({ type: "mds:error", message: String(err) }, "*");
      });
  }

  wireInteractions();
  run();
})();
`;

/** Stylesheet links for just the families this document uses. */
function fontLinks(settings: DocSettings, origin: string): string {
  const slugs = new Set(
    [
      settings.type.bodyFont,
      settings.type.headingFont,
      settings.type.monoFont,
    ]
      .map(fontSlug)
      .filter((slug): slug is string => slug !== null)
  );
  return [...slugs]
    .map(
      (slug) =>
        `<link rel="stylesheet" href="${origin}/vendor/fonts/${slug}.css">`
    )
    .join("\n");
}

export interface FrameOptions {
  html: string;
  settings: DocSettings;
  meta: DocMeta;
  /** Absolute origin for vendor assets (fonts, Paged.js, KaTeX). */
  origin: string;
  /** Screen chrome around pages; off when exporting. */
  preview: boolean;
  /** Skip pagination entirely — used by the standalone HTML export. */
  paginate: boolean;
  /** Preview scale, 1 = actual size. */
  zoom?: number;
  /**
   * Colour scheme: `"dark"` renders the document dark on screen, `"auto"`
   * follows the reader's `prefers-color-scheme`. Print output is always
   * light regardless — the dark rules live behind `@media screen`.
   */
  mode?: "light" | "dark" | "auto";
}

/** Assembles the complete document that the render frame loads. */
export function buildFrameHtml(options: FrameOptions): string {
  const { html, settings, meta, origin, preview, paginate, zoom, mode } = options;
  const css = buildDocumentCss(settings, { preview, mode });
  const cover = buildCoverHtml(settings, meta);
  const running = buildRunningTemplates(settings, meta);
  const title = typeof meta.title === "string" ? meta.title : "Document";

  const flowCss = paginate
    ? ""
    : `
    body{background:var(--mds-page-bg)}
    .mds-doc{max-width:${
      settings.page.size === "A4" ? "780px" : "800px"
    };margin:0 auto;padding:48px 32px 96px}
    .mds-cover{height:auto;min-height:70vh;padding:64px 0}
  `;

  // Preview-only scale. Print always renders at 100%.
  const zoomCss =
    preview && zoom && zoom !== 1
      ? `@media screen{.pagedjs_pages{zoom:${zoom}}}`
      : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
${fontLinks(settings, origin)}${
    // KaTeX declares ~60 font faces. Paged.js preloads every declared face
    // before laying out, so the stylesheet is only linked when the document
    // actually contains rendered math.
    // Match the rendered markup, not the word — a document that merely
    // *mentions* KaTeX must not pay for its 60 font faces.
    html.includes('class="katex')
      ? `\n<link rel="stylesheet" href="${origin}/vendor/katex/katex.min.css">`
      : ""
  }
<style>${css}${flowCss}${zoomCss}</style>
${
  paginate
    ? `<script>window.PagedConfig={auto:false};window.MDS=${JSON.stringify({
        running,
      })};</script>`
    : ""
}
</head>
<body>
<div class="mds-doc">${cover}${
    // The chart affordance only means something inside the app.
    paginate
      ? html
      : html.replace(/<button class="mds-chart-edit"[\s\S]*?<\/button>/g, "")
  }</div>
${
  paginate
    ? `<script src="${origin}/vendor/paged.polyfill.js"></script>
<script>${BOOTSTRAP}</script>`
    : ""
}
</body>
</html>`;
}
