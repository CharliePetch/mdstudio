/**
 * mdstudio CLI — converts Markdown to fully self-contained HTML using the
 * exact same render pipeline as the app.
 *
 *   mdstudio convert notes.md      -> notes.html (same directory)
 *   mdstudio convert ./docs/       -> docs.html (beside the folder, one file,
 *                                     hamburger menu switches documents)
 *
 * Output is offline-capable: CSS, fonts (base64 woff2), KaTeX styles and the
 * Mermaid runtime (only when diagrams exist) are all inlined. If inlining
 * fonts would push the file past 5 MB they are dropped in favour of system
 * font stacks, with a note on stderr.
 */
import { readFile, writeFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";

import { renderMarkdown } from "@/lib/markdown/pipeline";
import { buildStandaloneHtml, type StandaloneDoc } from "@/lib/render/standalone";
import type { DocMeta, DocSettings } from "@/lib/doc/types";

const require = createRequire(import.meta.url);

const SIZE_LIMIT = 5 * 1024 * 1024;

/** Same family -> woff2 mapping the app's copy-assets script stages. */
const FONT_FILES: Record<string, [pkg: string, file: string, weight: string, style: string][]> = {
  Inter: [
    ["@fontsource-variable/inter", "inter-latin-wght-normal.woff2", "100 900", "normal"],
    ["@fontsource-variable/inter", "inter-latin-wght-italic.woff2", "100 900", "italic"],
  ],
  "Source Serif 4": [
    ["@fontsource-variable/source-serif-4", "source-serif-4-latin-wght-normal.woff2", "200 900", "normal"],
    ["@fontsource-variable/source-serif-4", "source-serif-4-latin-wght-italic.woff2", "200 900", "italic"],
  ],
  "EB Garamond": [
    ["@fontsource-variable/eb-garamond", "eb-garamond-latin-wght-normal.woff2", "400 800", "normal"],
    ["@fontsource-variable/eb-garamond", "eb-garamond-latin-wght-italic.woff2", "400 800", "italic"],
  ],
  "JetBrains Mono": [
    ["@fontsource-variable/jetbrains-mono", "jetbrains-mono-latin-wght-normal.woff2", "100 800", "normal"],
    ["@fontsource-variable/jetbrains-mono", "jetbrains-mono-latin-wght-italic.woff2", "100 800", "italic"],
  ],
  "IBM Plex Sans": [
    ["@fontsource/ibm-plex-sans", "ibm-plex-sans-latin-400-normal.woff2", "400", "normal"],
    ["@fontsource/ibm-plex-sans", "ibm-plex-sans-latin-400-italic.woff2", "400", "italic"],
    ["@fontsource/ibm-plex-sans", "ibm-plex-sans-latin-600-normal.woff2", "600", "normal"],
    ["@fontsource/ibm-plex-sans", "ibm-plex-sans-latin-700-normal.woff2", "700", "normal"],
  ],
  "IBM Plex Mono": [
    ["@fontsource/ibm-plex-mono", "ibm-plex-mono-latin-400-normal.woff2", "400", "normal"],
    ["@fontsource/ibm-plex-mono", "ibm-plex-mono-latin-600-normal.woff2", "600", "normal"],
  ],
};

function resolvePackageFile(pkg: string, rel: string): string {
  const pkgJson = require.resolve(`${pkg}/package.json`);
  return path.join(path.dirname(pkgJson), rel);
}

/** @font-face CSS with the woff2 payloads embedded as base64 data URIs. */
async function inlineFontCss(settings: DocSettings): Promise<string> {
  const families = new Set(
    [settings.type.bodyFont, settings.type.headingFont, settings.type.monoFont].filter(
      (f) => f in FONT_FILES
    )
  );
  const faces: string[] = [];
  for (const family of families) {
    for (const [pkg, file, weight, style] of FONT_FILES[family]) {
      try {
        const data = await readFile(resolvePackageFile(pkg, `files/${file}`));
        faces.push(
          `@font-face{font-family:'${family}';font-style:${style};font-display:swap;` +
            `font-weight:${weight};src:url(data:font/woff2;base64,${data.toString(
              "base64"
            )}) format('woff2');}`
        );
      } catch {
        // Missing file: the system stack in the font-family list covers it.
      }
    }
  }
  return faces.join("\n");
}

/** KaTeX stylesheet with its font payloads inlined. */
async function inlineKatexCss(): Promise<string> {
  const cssPath = require.resolve("katex/dist/katex.min.css");
  const fontsDir = path.join(path.dirname(cssPath), "fonts");
  let css = await readFile(cssPath, "utf8");
  const refs = [...new Set(css.match(/fonts\/[\w-]+\.woff2/g) ?? [])];
  for (const ref of refs) {
    const data = await readFile(path.join(fontsDir, path.basename(ref)));
    css = css.replaceAll(
      `url(${ref})`,
      `url(data:font/woff2;base64,${data.toString("base64")})`
    );
  }
  // Drop the woff/ttf fallback sources; every modern engine takes woff2.
  css = css.replace(/,url\(fonts\/[\w-]+\.(woff|ttf)\) format\("[^"]+"\)/g, "");
  return css;
}

interface RenderedFile {
  file: string;
  html: string;
  label: string;
  settings: DocSettings;
  meta: DocMeta;
}

async function renderFile(file: string): Promise<RenderedFile> {
  const source = await readFile(file, "utf8");
  const result = await renderMarkdown(source);
  const h1 = result.headings.find((h) => h.depth === 1);
  return {
    file,
    html: result.html,
    label: h1?.text || path.basename(file, path.extname(file)),
    settings: result.settings,
    meta: result.meta,
  };
}

async function assemble(
  docs: RenderedFile[],
  outFile: string,
  title: string
): Promise<void> {
  // First file's frontmatter drives styling, same as opening it in the app.
  const { settings, meta } = docs[0];
  const anyHtml = docs.map((d) => d.html).join("");

  const fontCss = await inlineFontCss(settings);
  const katexCss = anyHtml.includes('class="katex') ? await inlineKatexCss() : "";
  const mermaidJs = anyHtml.includes("data-mermaid=")
    ? await readFile(require.resolve("mermaid/dist/mermaid.min.js"), "utf8")
    : "";

  const standaloneDocs: StandaloneDoc[] = docs.map((d) => ({
    label: d.label,
    html: d.html,
  }));

  let output = buildStandaloneHtml({
    docs: standaloneDocs,
    settings,
    meta,
    title,
    fontCss,
    katexCss,
    mermaidJs,
  });

  if (Buffer.byteLength(output) > SIZE_LIMIT && fontCss) {
    console.error(
      "[mdstudio] output exceeds 5 MB with fonts inlined — falling back to system font stacks"
    );
    output = buildStandaloneHtml({
      docs: standaloneDocs,
      settings,
      meta,
      title,
      fontCss: "",
      katexCss,
      mermaidJs,
    });
  }

  await writeFile(outFile, output);
  const kb = Math.round(Buffer.byteLength(output) / 1024);
  console.log(`${outFile} (${kb} kB, ${docs.length} document${docs.length === 1 ? "" : "s"})`);
}

async function convertSingle(file: string): Promise<void> {
  const abs = path.resolve(file);
  const doc = await renderFile(abs);
  const outFile = path.join(
    path.dirname(abs),
    path.basename(abs, path.extname(abs)) + ".html"
  );
  const title =
    typeof doc.meta.title === "string" && doc.meta.title ? doc.meta.title : doc.label;
  await assemble([doc], outFile, title);
}

async function convertFolder(dir: string): Promise<void> {
  const abs = path.resolve(dir).replace(/[/\\]+$/, "");
  const entries = await readdir(abs);
  const mdFiles = entries
    .filter((name) => /\.(md|markdown)$/i.test(name))
    .sort((a, b) => a.localeCompare(b));
  if (mdFiles.length === 0) {
    throw new Error(`no .md files in ${abs}`);
  }
  const docs = await Promise.all(
    mdFiles.map((name) => renderFile(path.join(abs, name)))
  );
  const outFile = path.join(path.dirname(abs), path.basename(abs) + ".html");
  await assemble(docs, outFile, path.basename(abs));
}

const USAGE = `Usage: mdstudio [convert] <file.md | folder>

  mdstudio convert notes.md    write notes.html next to the file
  mdstudio convert ./docs/     write docs.html beside the folder, containing
                               every .md in it (menu switches documents)
`;

export async function main(argv: string[]): Promise<void> {
  const args = argv.filter((a) => a !== "convert");
  const target = args[0];
  if (!target || target === "-h" || target === "--help") {
    console.log(USAGE);
    process.exitCode = target ? 0 : 1;
    return;
  }
  const info = await stat(target).catch(() => null);
  if (!info) throw new Error(`not found: ${target}`);
  if (info.isDirectory()) await convertFolder(target);
  else await convertSingle(target);
}

main(process.argv.slice(2)).catch((error: Error) => {
  console.error(`[mdstudio] ${error.message}`);
  process.exit(1);
});
