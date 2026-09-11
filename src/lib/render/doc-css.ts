import { fontStack, pageDimensions } from "@/lib/doc/settings";
import type { DocSettings, ElementKey, ElementStyle } from "@/lib/doc/types";

const ELEMENT_SELECTORS: Record<ElementKey, string> = {
  h1: ".mds-doc h1",
  h2: ".mds-doc h2",
  h3: ".mds-doc h3",
  h4: ".mds-doc h4",
  h5: ".mds-doc h5",
  h6: ".mds-doc h6",
  body: ".mds-doc p",
  list: ".mds-doc ul, .mds-doc ol",
  blockquote: ".mds-doc blockquote",
  code: ".mds-doc pre, .mds-doc :not(pre) > code",
  table: ".mds-doc table",
  caption: ".mds-doc .mds-caption",
};

function elementRule(key: ElementKey, style: ElementStyle): string {
  const decls: string[] = [];
  if (style.size !== undefined) decls.push(`font-size:${style.size}pt`);
  if (style.weight !== undefined) decls.push(`font-weight:${style.weight}`);
  if (style.color) decls.push(`color:${style.color}`);
  if (style.lineHeight !== undefined) decls.push(`line-height:${style.lineHeight}`);
  if (style.spaceBefore !== undefined) decls.push(`margin-top:${style.spaceBefore}px`);
  if (style.spaceAfter !== undefined) decls.push(`margin-bottom:${style.spaceAfter}px`);
  if (style.letterSpacing !== undefined)
    decls.push(`letter-spacing:${style.letterSpacing / 10}em`);
  if (style.italic) decls.push("font-style:italic");
  if (style.uppercase) decls.push("text-transform:uppercase");
  if (style.align) decls.push(`text-align:${style.align}`);
  if (style.borderColor) decls.push(`border-color:${style.borderColor}`);
  if (style.background) decls.push(`background:${style.background}`);
  if (decls.length === 0) return "";
  return `${ELEMENT_SELECTORS[key]}{${decls.join(";")}}`;
}

/** Extra millimetres of page margin reserved for running header/footer text. */
function runningSpace(enabled: boolean, size: number): number {
  return enabled ? Math.max(7, size * 0.6 + 4) : 0;
}

export interface CssOptions {
  /** Screen-only page chrome (shadow, gap). Off for print and HTML export. */
  preview?: boolean;
  /**
   * Colour scheme for on-screen rendering. `"dark"` forces dark, `"auto"`
   * follows `prefers-color-scheme`. Print always stays light: the dark
   * variables only ever apply inside `@media screen`.
   */
  mode?: "light" | "dark" | "auto";
}

/**
 * Screen-only dark variant. Everything downstream (rules, tints, soft text)
 * derives from these custom properties, so overriding them re-themes the
 * whole document. Shiki emits `--shiki-dark` per token when the pipeline is
 * configured with dual themes, which is what the `pre.shiki` overrides use.
 */
const DARK_VARS = `
:root{
  --mds-text:#e7e5e4;
  --mds-page-bg:#1c1917;
  --mds-code-bg:#292524;
  --mds-h2:#2dd4bf;
}
.mds-doc pre.shiki{background-color:var(--shiki-dark-bg,#24292e)!important;color:var(--shiki-dark,#e1e4e8)!important}
.mds-doc pre.shiki span{color:var(--shiki-dark)!important}
.mds-mermaid svg{background:#fafaf9;border-radius:4px}
`;

export function buildDocumentCss(
  settings: DocSettings,
  options: CssOptions = {}
): string {
  const { page, type, header, footer, breaks } = settings;
  const dims = pageDimensions(page.size, page.orientation);

  const headerSpace = runningSpace(header.enabled, header.size);
  const footerSpace = runningSpace(footer.enabled, footer.size);

  const marginTop = page.margin.top + headerSpace;
  const marginBottom = page.margin.bottom + footerSpace;

  const boxes: string[] = [];
  const zone = (
    name: string,
    enabled: boolean,
    align: "left" | "center" | "right",
    vAlign: "top" | "bottom",
    conf: { size: number; color: string }
  ) => {
    if (!enabled) return;
    boxes.push(
      `@${name}{content:"";font-family:${fontStack(type.bodyFont)};` +
        `font-size:${conf.size}pt;color:${conf.color};` +
        `text-align:${align};vertical-align:${vAlign};` +
        `white-space:nowrap;overflow:hidden}`
    );
  };

  zone("top-left", header.enabled, "left", "bottom", header);
  zone("top-center", header.enabled, "center", "bottom", header);
  zone("top-right", header.enabled, "right", "bottom", header);
  zone("bottom-left", footer.enabled, "left", "top", footer);
  zone("bottom-center", footer.enabled, "center", "top", footer);
  zone("bottom-right", footer.enabled, "right", "top", footer);

  const accent = type.accent;
  const bodyStack = fontStack(type.bodyFont);
  const headingStack = fontStack(type.headingFont);
  const monoStack = fontStack(type.monoFont);

  const elementRules = (Object.keys(ELEMENT_SELECTORS) as ElementKey[])
    .map((key) => {
      const style = type.elements[key];
      return style ? elementRule(key, style) : "";
    })
    .filter(Boolean)
    .join("\n");

  return `
:root{
  --mds-accent:${accent};
  --mds-text:${type.textColor};
  --mds-page-bg:#ffffff;
  --mds-code-bg:#f8f8f7;
  --mds-h2:#0f766e;
  --mds-rule:color-mix(in srgb, var(--mds-text) 16%, transparent);
  --mds-soft:color-mix(in srgb, var(--mds-text) 62%, transparent);
  --mds-tint:color-mix(in srgb, ${accent} 7%, transparent);
}
${
  options.mode === "dark"
    ? `@media screen{${DARK_VARS}}`
    : options.mode === "auto"
      ? `@media screen and (prefers-color-scheme: dark){${DARK_VARS}}`
      : ""
}

@page{
  size:${dims.width}mm ${dims.height}mm;
  margin:${marginTop}mm ${page.margin.right}mm ${marginBottom}mm ${page.margin.left}mm;
  ${boxes.join("\n  ")}
}

/* The cover fills the sheet and carries no running content. */
@page cover{
  margin:0;
  @top-left{content:none}
  @top-center{content:none}
  @top-right{content:none}
  @bottom-left{content:none}
  @bottom-center{content:none}
  @bottom-right{content:none}
}

*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:transparent;color:var(--mds-text)}

.mds-doc{
  font-family:${bodyStack};
  font-size:${type.baseSize}pt;
  line-height:${type.baseLineHeight};
  color:var(--mds-text);
  orphans:${breaks.orphans};
  widows:${breaks.widows};
  hyphens:auto;
  -webkit-hyphens:auto;
}

.mds-doc > *:first-child{margin-top:0}

.mds-doc h1,.mds-doc h2,.mds-doc h3,.mds-doc h4,.mds-doc h5,.mds-doc h6{
  font-family:${headingStack};
  line-height:1.25;
  font-weight:600;
  ${breaks.keepHeadings ? "break-after:avoid;page-break-after:avoid;" : ""}
  break-inside:avoid;
}

.mds-doc h2{color:var(--mds-h2)}

.mds-doc p{margin:0 0 0.75em}
.mds-doc a{color:var(--mds-accent);text-decoration:none;border-bottom:1px solid color-mix(in srgb, var(--mds-accent) 35%, transparent)}
.mds-doc strong{font-weight:600}
.mds-doc hr{border:0;border-top:1px solid var(--mds-rule);margin:1.6em 0}

.mds-doc ul,.mds-doc ol{margin:0 0 0.75em;padding-left:1.35em}
.mds-doc li{margin:0.18em 0}
.mds-doc li::marker{color:var(--mds-soft)}
.mds-doc li > p{margin:0}
.mds-doc .contains-task-list{list-style:none;padding-left:0.1em}
.mds-doc .task-list-item{padding-left:1.5em;position:relative}
.mds-doc .task-list-item input{position:absolute;left:0;top:0.28em;accent-color:var(--mds-accent)}

.mds-doc blockquote{
  margin:1.1em 0;
  padding:0.15em 0 0.15em 1.1em;
  border-left:2px solid var(--mds-accent);
  color:var(--mds-soft);
  font-style:italic;
}
.mds-doc blockquote p:last-child{margin-bottom:0}

.mds-doc :not(pre) > code{
  font-family:${monoStack};
  font-size:0.88em;
  background:var(--mds-tint);
  padding:0.1em 0.32em;
  border-radius:3px;
}
.mds-doc pre{
  font-family:${monoStack};
  font-size:0.82em;
  line-height:1.55;
  background:var(--mds-code-bg);
  border:1px solid var(--mds-rule);
  border-radius:4px;
  padding:0.85em 1em;
  margin:1.1em 0;
  overflow:visible;
  white-space:pre-wrap;
  word-break:break-word;
}
.mds-doc pre code{font-family:inherit;background:none;padding:0}

.mds-table-wrap{margin:1.2em 0}
.mds-doc table{
  width:100%;
  border-collapse:collapse;
  font-size:0.92em;
  ${breaks.keepTables ? "break-inside:avoid;" : ""}
}
.mds-doc thead{
  ${breaks.repeatTableHeaders ? "display:table-header-group;" : ""}
  break-inside:avoid;
  break-after:avoid;
}
.mds-doc tbody tr{break-inside:avoid}
.mds-doc th,.mds-doc td{
  text-align:left;
  padding:0.42em 0.6em;
  border-bottom:1px solid var(--mds-rule);
  vertical-align:top;
}
.mds-doc th{
  font-family:${headingStack};
  font-weight:600;
  font-size:0.92em;
  letter-spacing:0.02em;
  border-bottom:1px solid var(--mds-soft);
}
.mds-doc tbody tr:last-child td{border-bottom:0}

.mds-figure{margin:1.3em 0;${breaks.keepCharts ? "break-inside:avoid;" : ""}}
.mds-figure img{max-width:100%;height:auto;display:block}
.mds-caption{
  margin-top:0.5em;
  font-size:0.82em;
  color:var(--mds-soft);
  text-align:center;
}

.mds-chart-figure{position:relative}

/* Screen-only editing affordance — never part of the document itself. */
.mds-chart-edit{
  position:absolute;
  top:0;
  right:0;
  font-family:${bodyStack};
  font-size:9pt;
  line-height:1;
  padding:0.35em 0.6em;
  border:1px solid var(--mds-rule);
  border-radius:4px;
  background:var(--mds-page-bg);
  color:var(--mds-soft);
  cursor:pointer;
  opacity:0;
  transition:opacity 0.12s ease, color 0.12s ease, border-color 0.12s ease;
}
.mds-chart-figure:hover .mds-chart-edit,
.mds-chart-figure:focus-within .mds-chart-edit{opacity:1}
.mds-chart-edit:hover{color:var(--mds-accent);border-color:var(--mds-accent)}
@media print{.mds-chart-edit{display:none}}
.mds-chart{width:100%}
.mds-chart svg{display:block;width:100%;height:auto}
.mds-chart-error{
  border:1px solid #dc2626;
  color:#b91c1c;
  border-radius:4px;
  padding:0.7em 0.9em;
  font-size:0.85em;
  margin:1.2em 0;
}

.mds-pagebreak{break-after:page;page-break-after:always;height:0}

/* Mermaid editing affordances — screen only, never printed. */
@media screen{
  .mds-mermaid g.node{cursor:grab}
  .mds-mermaid g.node:hover > :is(rect,circle,polygon,path){
    stroke:var(--mds-accent);
    stroke-width:1.6px;
  }
  .mds-mermaid g.node.mds-node-selected > :is(rect,circle,polygon,path){
    stroke:var(--mds-accent);
    stroke-width:2px;
  }
  .mds-mermaid g.node.mds-node-drag{opacity:0.5;cursor:grabbing}
  .mds-mermaid g.node.mds-node-drop > :is(rect,circle,polygon,path){
    stroke:var(--mds-accent);
    stroke-width:2.5px;
    stroke-dasharray:4 3;
  }
}

.mds-toc{margin:1.2em 0 1.8em}
.mds-toc-list{list-style:none;margin:0;padding:0}
.mds-toc-item{margin:0.3em 0}
.mds-toc-item a{
  display:flex;
  align-items:baseline;
  gap:0.4em;
  text-decoration:none;
  border:0;
  color:inherit;
}
.mds-toc-l3{padding-left:1.2em;font-size:0.94em;color:var(--mds-soft)}
.mds-toc-dots{
  flex:1;
  border-bottom:1px dotted var(--mds-rule);
  transform:translateY(-0.18em);
}
.mds-toc-page{color:var(--mds-soft);font-variant-numeric:tabular-nums;font-size:0.9em}

.mds-cover{
  page:cover;
  break-after:page;
  page-break-after:always;
  height:${dims.height}mm;
  padding:${Math.max(24, page.margin.top + 14)}mm ${page.margin.right + 6}mm;
  display:flex;
  flex-direction:column;
  justify-content:center;
  gap:0.6em;
}
.mds-cover-title{
  font-family:${headingStack};
  font-size:${Math.round(type.baseSize * 3.1)}pt;
  font-weight:600;
  line-height:1.1;
  margin:0;
  letter-spacing:-0.015em;
}
.mds-cover-subtitle{
  font-family:${headingStack};
  font-size:${Math.round(type.baseSize * 1.45)}pt;
  font-weight:400;
  color:var(--mds-soft);
  margin:0;
}
.mds-cover-rule{width:64px;border-top:2px solid var(--mds-accent);margin:1.2em 0}
.mds-cover-meta{font-size:${type.baseSize}pt;color:var(--mds-soft)}
.mds-cover-logo{margin-bottom:auto}
.mds-cover-logo img{height:${settings.logo.height * 1.8}mm;width:auto}
.mds-cover[data-align="center"]{align-items:center;text-align:center}
.mds-cover[data-align="center"] .mds-cover-rule{margin-left:auto;margin-right:auto}

/* Running header/footer content injected by the pagination handler. */
.mds-running{display:flex;align-items:center;gap:0.4em;width:100%}
.mds-running img{height:${settings.logo.height}mm;width:auto;display:block}
.mds-running[data-rule="top"]{border-bottom:1px solid var(--mds-rule);padding-bottom:2px}
.mds-running[data-rule="bottom"]{border-top:1px solid var(--mds-rule);padding-top:2px}

.katex{font-size:1.03em}
.katex-display{margin:1.1em 0;break-inside:avoid}

.footnotes{
  font-size:0.85em;
  color:var(--mds-soft);
  border-top:1px solid var(--mds-rule);
  margin-top:2em;
  padding-top:0.8em;
}
.footnotes h2{font-size:1em;font-family:${headingStack}}
.data-footnote-backref{border:0}

${elementRules}

${
  options.preview
    ? `
.pagedjs_pages{display:flex;flex-direction:column;align-items:center;gap:18px;padding:18px 0 28px}
.pagedjs_page{
  background:var(--mds-page-bg);
  box-shadow:0 1px 2px rgba(0,0,0,0.06),0 8px 24px rgba(0,0,0,0.08);
  border-radius:2px;
}
`
    : ""
}

@media print{
  .pagedjs_pages{display:block;padding:0;gap:0}
  .pagedjs_page{box-shadow:none;border-radius:0;margin:0}
}

${settings.customCss}
`.trim();
}
