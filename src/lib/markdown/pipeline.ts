import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkRehype from "remark-rehype";
import rehypeRaw from "rehype-raw";
import rehypeSlug from "rehype-slug";
import rehypeKatex from "rehype-katex";
import rehypeStringify from "rehype-stringify";
import type { HighlighterGeneric, BundledLanguage, BundledTheme } from "shiki";

import { parseDoc } from "@/lib/doc/frontmatter";
import { fontStack } from "@/lib/doc/settings";
import type { DocMeta, DocSettings } from "@/lib/doc/types";
import type { ChartTheme } from "@/lib/chart/render";
import {
  remarkCharts,
  remarkPageBreaks,
  remarkToc,
  rehypeDocumentStructure,
  type ChartRef,
  type MermaidRef,
  type PipelineData,
} from "./plugins";

export interface RenderResult {
  html: string;
  charts: ChartRef[];
  mermaids: MermaidRef[];
  headings: PipelineData["headings"];
  meta: DocMeta;
  settings: DocSettings;
  body: string;
  /** Offset of the body within the full source, for source-range edits. */
  bodyOffset: number;
}

let highlighterPromise: Promise<
  HighlighterGeneric<BundledLanguage, BundledTheme>
> | null = null;

async function getHighlighter() {
  if (!highlighterPromise) {
    highlighterPromise = import("shiki").then((shiki) =>
      shiki.createHighlighter({
        themes: ["github-light", "github-dark"],
        langs: ["markdown", "javascript", "typescript", "json", "bash"],
      })
    );
  }
  return highlighterPromise;
}

const FENCE_LANG_RE = /^[ \t]*(?:`{3,}|~{3,})[ \t]*([A-Za-z0-9_+#.-]+)/gm;

/** Loads only the grammars a document actually uses. */
async function prepareLanguages(source: string) {
  const highlighter = await getHighlighter();
  const { bundledLanguages } = await import("shiki");
  const loaded = new Set(highlighter.getLoadedLanguages());
  const wanted = new Set<string>();

  FENCE_LANG_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = FENCE_LANG_RE.exec(source)) !== null) {
    const lang = match[1].toLowerCase();
    if (lang === "chart" || lang === "mermaid") continue;
    if (loaded.has(lang)) continue;
    if (lang in bundledLanguages) wanted.add(lang);
  }

  if (wanted.size > 0) {
    await highlighter.loadLanguage(...([...wanted] as BundledLanguage[]));
  }
  return highlighter;
}

function chartThemeFrom(settings: DocSettings): ChartTheme {
  return {
    accent: settings.type.accent,
    textColor: settings.type.textColor,
    fontStack: fontStack(settings.type.bodyFont),
    monoStack: fontStack(settings.type.monoFont),
  };
}

/**
 * Renders a full Markdown source (frontmatter included) to document HTML.
 * The same HTML is used for the live preview, the PDF and the HTML export, so
 * what you see really is what prints.
 */
export async function renderMarkdown(
  source: string,
  overrides?: { settings?: DocSettings }
): Promise<RenderResult> {
  const parsed = parseDoc(source);
  const settings = overrides?.settings ?? parsed.settings;
  const bodyOffset = source.length - parsed.body.length;

  const data: PipelineData = { charts: [], mermaids: [], headings: [] };
  const highlighter = await prepareLanguages(parsed.body);
  const { default: rehypeShikiFromHighlighter } = await import(
    "@shikijs/rehype/core"
  );

  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkPageBreaks)
    .use(remarkCharts(data, chartThemeFrom(settings), bodyOffset))
    .use(remarkToc(data))
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeSlug)
    // rehype-katex never throws; a bad expression renders in `errorColor`.
    .use(rehypeKatex, { errorColor: "#b91c1c" })
    .use(rehypeShikiFromHighlighter, highlighter, {
      // Dual themes: tokens carry `--shiki-dark` custom properties that the
      // document CSS switches on under dark mode. Light stays the default
      // inline colour, so print/PDF output is unchanged.
      themes: { light: "github-light", dark: "github-dark" },
      defaultColor: "light",
      fallbackLanguage: "text",
      defaultLanguage: "text",
    })
    .use(rehypeDocumentStructure)
    .use(rehypeStringify, { allowDangerousHtml: true })
    .process(parsed.body);

  return {
    html: String(file),
    charts: data.charts,
    mermaids: data.mermaids,
    headings: data.headings,
    meta: parsed.meta,
    settings,
    body: parsed.body,
    bodyOffset,
  };
}
