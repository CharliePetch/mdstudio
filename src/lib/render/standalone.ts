import { buildDocumentCss } from "./doc-css";
import { buildCoverHtml } from "./doc-html";
import { escapeHtml } from "@/lib/markdown/plugins";
import type { DocMeta, DocSettings } from "@/lib/doc/types";

/**
 * Fully self-contained standalone HTML: CSS inlined, fonts inlined as data
 * URIs, no network access required. Used by the CLI; the same document CSS
 * (and therefore the same dark-mode behaviour) as the app's render frame.
 *
 * With one document this is a plain page. With several, a hamburger menu
 * (top-left, keyboard accessible) switches between embedded documents —
 * all of them ship in the file, JS only toggles visibility.
 */

export interface StandaloneDoc {
  /** Menu label: first H1, falling back to the filename. */
  label: string;
  /** Rendered document HTML from the pipeline. */
  html: string;
}

export interface StandaloneOptions {
  docs: StandaloneDoc[];
  settings: DocSettings;
  meta: DocMeta;
  title: string;
  /** Inline @font-face CSS with base64 data URIs, or "" for system stacks. */
  fontCss: string;
  /** Inline KaTeX CSS (fonts inlined), or "" when the document has no math. */
  katexCss: string;
  /** Inline Mermaid runtime, or "" when there are no diagrams. */
  mermaidJs: string;
}

/** Chrome for the multi-document hamburger menu. Screen-only; print hides it. */
const MENU_CSS = `
.mds-menu-toggle{
  position:fixed;top:14px;left:14px;z-index:60;
  display:flex;flex-direction:column;justify-content:center;gap:4px;
  width:38px;height:38px;padding:0 9px;
  border:1px solid var(--mds-rule);border-radius:8px;
  background:var(--mds-page-bg);cursor:pointer;
}
.mds-menu-toggle span{display:block;height:2px;border-radius:1px;background:var(--mds-text)}
.mds-menu-toggle:hover,.mds-menu-toggle:focus-visible{border-color:var(--mds-accent);outline:none}
.mds-menu{
  position:fixed;top:58px;left:14px;z-index:60;
  min-width:220px;max-width:320px;max-height:70vh;overflow-y:auto;
  border:1px solid var(--mds-rule);border-radius:8px;
  background:var(--mds-page-bg);color:var(--mds-text);
  box-shadow:0 8px 24px rgba(0,0,0,0.18);
  padding:6px;margin:0;
}
.mds-menu ul{list-style:none;margin:0;padding:0}
.mds-menu button{
  display:block;width:100%;text-align:left;
  padding:7px 10px;border:0;border-radius:5px;
  background:none;color:inherit;font:inherit;font-size:0.92em;cursor:pointer;
}
.mds-menu button:hover,.mds-menu button:focus-visible{background:var(--mds-tint);outline:none}
.mds-menu button[aria-current="true"]{color:var(--mds-accent);font-weight:600}
@media print{.mds-menu-toggle,.mds-menu{display:none}}
`;

const MENU_JS = `
(function(){
  var toggle=document.querySelector(".mds-menu-toggle");
  var menu=document.getElementById("mds-menu");
  if(!toggle||!menu)return;
  function setOpen(open){
    menu.hidden=!open;
    toggle.setAttribute("aria-expanded",String(open));
  }
  toggle.addEventListener("click",function(){setOpen(menu.hidden);});
  document.addEventListener("keydown",function(e){
    if(e.key==="Escape"&&!menu.hidden){setOpen(false);toggle.focus();}
  });
  document.addEventListener("click",function(e){
    if(menu.hidden)return;
    if(!menu.contains(e.target)&&!toggle.contains(e.target))setOpen(false);
  });
  menu.addEventListener("click",function(e){
    var btn=e.target.closest("button[data-doc]");
    if(!btn)return;
    var index=btn.getAttribute("data-doc");
    document.querySelectorAll("[data-doc-section]").forEach(function(section){
      section.hidden=section.getAttribute("data-doc-section")!==index;
    });
    menu.querySelectorAll("button[data-doc]").forEach(function(other){
      other.setAttribute("aria-current",String(other===btn));
    });
    setOpen(false);
    window.scrollTo(0,0);
  });
})();
`;

const MERMAID_INIT = `
mermaid.initialize({startOnLoad:false,securityLevel:"strict"});
document.querySelectorAll(".mds-mermaid[data-mermaid]").forEach(function(el,i){
  var source=decodeURIComponent(el.getAttribute("data-mermaid"));
  mermaid.render("mds-mermaid-render-"+i,source).then(function(out){
    el.innerHTML=out.svg;
  }).catch(function(){/* keep the source fallback */});
});
`;

function stripEditAffordances(html: string): string {
  return html.replace(/<button class="mds-chart-edit"[\s\S]*?<\/button>/g, "");
}

export function buildStandaloneHtml(options: StandaloneOptions): string {
  const { docs, settings, meta, title, fontCss, katexCss, mermaidJs } = options;
  // Exported HTML always follows the reader's colour scheme; print stays
  // light because the dark rules are behind `@media screen`.
  const css = buildDocumentCss(settings, { preview: false, mode: "auto" });
  const cover = buildCoverHtml(settings, meta);
  const multi = docs.length > 1;

  const flowCss = `
body{background:var(--mds-page-bg)}
.mds-doc{max-width:${
    settings.page.size === "A4" ? "780px" : "800px"
  };margin:0 auto;padding:48px 32px 96px}
.mds-cover{height:auto;min-height:70vh;padding:64px 0}
${multi ? MENU_CSS : ""}`;

  const sections = docs
    .map(
      (doc, i) =>
        `<section class="mds-doc" data-doc-section="${i}"${
          i === 0 ? "" : " hidden"
        }>${i === 0 ? cover : ""}${stripEditAffordances(doc.html)}</section>`
    )
    .join("\n");

  const menu = multi
    ? `<button type="button" class="mds-menu-toggle" aria-expanded="false" aria-controls="mds-menu" aria-label="Documents menu">
<span></span><span></span><span></span>
</button>
<nav id="mds-menu" aria-label="Documents" hidden><ul>${docs
        .map(
          (doc, i) =>
            `<li><button type="button" data-doc="${i}" aria-current="${
              i === 0 ? "true" : "false"
            }">${escapeHtml(doc.label)}</button></li>`
        )
        .join("")}</ul></nav>`
    : "";

  const scripts = [
    mermaidJs ? `<script>${mermaidJs}</script>\n<script>${MERMAID_INIT}</script>` : "",
    multi ? `<script>${MENU_JS}</script>` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${escapeHtml(title)}</title>
<style>${fontCss}</style>
${katexCss ? `<style>${katexCss}</style>` : ""}
<style>${css}${flowCss}</style>
</head>
<body>
${menu}
${sections}
${scripts}
</body>
</html>`;
}
