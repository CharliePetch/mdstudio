/**
 * Copies the vendor assets that must be reachable as plain static files:
 * the render frame is a sandboxed document, so it loads Paged.js, KaTeX and
 * the document fonts over HTTP rather than through the bundler.
 *
 * Run automatically before `dev` and `build`.
 */
import { cp, mkdir, writeFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const vendor = path.join(root, "public", "vendor");

const FONTS = [
  // [package, file, family, weightRange, style, variable?]
  ["@fontsource-variable/inter", "inter-latin-wght-normal.woff2", "Inter", "100 900", "normal"],
  ["@fontsource-variable/inter", "inter-latin-wght-italic.woff2", "Inter", "100 900", "italic"],
  ["@fontsource-variable/source-serif-4", "source-serif-4-latin-wght-normal.woff2", "Source Serif 4", "200 900", "normal"],
  ["@fontsource-variable/source-serif-4", "source-serif-4-latin-wght-italic.woff2", "Source Serif 4", "200 900", "italic"],
  ["@fontsource-variable/eb-garamond", "eb-garamond-latin-wght-normal.woff2", "EB Garamond", "400 800", "normal"],
  ["@fontsource-variable/eb-garamond", "eb-garamond-latin-wght-italic.woff2", "EB Garamond", "400 800", "italic"],
  ["@fontsource-variable/jetbrains-mono", "jetbrains-mono-latin-wght-normal.woff2", "JetBrains Mono", "100 800", "normal"],
  ["@fontsource-variable/jetbrains-mono", "jetbrains-mono-latin-wght-italic.woff2", "JetBrains Mono", "100 800", "italic"],
  ["@fontsource/ibm-plex-sans", "ibm-plex-sans-latin-400-normal.woff2", "IBM Plex Sans", "400", "normal"],
  ["@fontsource/ibm-plex-sans", "ibm-plex-sans-latin-400-italic.woff2", "IBM Plex Sans", "400", "italic"],
  ["@fontsource/ibm-plex-sans", "ibm-plex-sans-latin-600-normal.woff2", "IBM Plex Sans", "600", "normal"],
  ["@fontsource/ibm-plex-sans", "ibm-plex-sans-latin-700-normal.woff2", "IBM Plex Sans", "700", "normal"],
  ["@fontsource/ibm-plex-mono", "ibm-plex-mono-latin-400-normal.woff2", "IBM Plex Mono", "400", "normal"],
  ["@fontsource/ibm-plex-mono", "ibm-plex-mono-latin-600-normal.woff2", "IBM Plex Mono", "600", "normal"],
];

/** Family name to stylesheet slug, matching `fontSlug()` in lib/doc/settings. */
function slug(family) {
  return family.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

async function main() {
  await rm(vendor, { recursive: true, force: true });
  await mkdir(vendor, { recursive: true });

  // Paged.js — loaded inside the render frame, which paginates itself.
  await cp(
    path.join(root, "node_modules/pagedjs/dist/paged.polyfill.js"),
    path.join(vendor, "paged.polyfill.js")
  );

  // KaTeX stylesheet + its fonts.
  await mkdir(path.join(vendor, "katex"), { recursive: true });
  await cp(
    path.join(root, "node_modules/katex/dist/katex.min.css"),
    path.join(vendor, "katex/katex.min.css")
  );
  await cp(
    path.join(root, "node_modules/katex/dist/fonts"),
    path.join(vendor, "katex/fonts"),
    { recursive: true }
  );

  // Document fonts, self-hosted so documents render identically offline.
  //
  // One stylesheet per family, not one big sheet: Paged.js preloads every
  // @font-face declared in the document before it lays out a single page, so a
  // frame must only ever declare the two or three families it actually uses.
  const fontDir = path.join(vendor, "fonts");
  await mkdir(path.join(fontDir, "files"), { recursive: true });

  const byFamily = new Map();
  for (const [pkg, file, family, weight, style] of FONTS) {
    const src = path.join(root, "node_modules", pkg, "files", file);
    if (!existsSync(src)) {
      console.warn(`[copy-assets] missing font file: ${pkg}/files/${file}`);
      continue;
    }
    await cp(src, path.join(fontDir, "files", file));
    const face = `@font-face{font-family:'${family}';font-style:${style};font-display:swap;font-weight:${weight};src:url('./files/${file}') format('woff2');}`;
    if (!byFamily.has(family)) byFamily.set(family, []);
    byFamily.get(family).push(face);
  }

  for (const [family, faces] of byFamily) {
    await writeFile(
      path.join(fontDir, `${slug(family)}.css`),
      faces.join("\n") + "\n"
    );
  }

  console.log(
    `[copy-assets] wrote ${byFamily.size} font families + paged.js + katex`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
