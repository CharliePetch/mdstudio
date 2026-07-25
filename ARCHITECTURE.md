---
title: mdstudio — Architecture
subtitle: How the Markdown visualizer works
author: Engineering
date: 2026-07-25
mdstudio:
  type:
    preset: report
    bodyFont: Source Serif 4
    headingFont: IBM Plex Sans
  cover:
    enabled: true
  footer:
    left: "mdstudio Architecture"
    right: "Page {page} of {pages}"
---

# mdstudio — Architecture

mdstudio turns Markdown into paginated, print-ready documents entirely in the
browser. There is no server, no database and no account: the app is a static
Next.js build, and every document lives in the user's own browser storage.

[[toc]]

## The one idea

**The Markdown string is the only source of truth.** Not just the prose — the
theme, the page size, the header content, the chart data and the diagram colours
are all stored in the file, either in YAML frontmatter or inside fenced blocks.

Every GUI control in the app is a text editor in disguise. Dragging the base
font-size slider rewrites `mdstudio.type.baseSize` in the frontmatter; recolouring a
diagram node appends a `style A fill:#fef3c7` line to a fenced `mermaid` block. There
is no parallel state to keep in sync, and no way for the preview to drift from
the file.

That single decision is what makes the rest of the design fall out:

- Undo is just text undo.
- Autosave is one `put()` of one string.
- "Export the raw `.md`" is a complete, lossless export — the file renders
  identically anywhere.
- The GUI can never produce something the user could not have typed.

\pagebreak

## System shape

```mermaid
flowchart TD
    S[Markdown source] --> P[Pipeline]
    P --> H[Document HTML]
    H --> F[Render frame]
    F --> PDF[PDF / HTML export]
    S --> DB[(IndexedDB)]
    F --> G[GUI panels]
    G --> S
    style S fill:#e7f6f4
    style F fill:#fef3c7
```

The loop is deliberately circular. The panels do not write to a settings object;
they write to `S`, which re-enters the pipeline like any other edit.

## The parts

| Module | Responsibility |
|---|---|
| `lib/doc` | Frontmatter parse/serialize, the settings schema and its defaults |
| `lib/markdown` | The unified pipeline and the custom remark/rehype plugins |
| `lib/chart` | Chart DSL parser/serializer and a dependency-free SVG renderer |
| `lib/mermaid` | An edit-preserving model of a Mermaid flowchart |
| `lib/render` | Document CSS, the render frame, Mermaid rendering, exports |
| `lib/storage` | IndexedDB documents and snapshots |
| `components` | Workspace shell, CodeMirror editor, preview, GUI panels |

Roughly how the code is distributed:

```chart
type: bar
title: Source lines by area
labels: [components, chart, render, doc, markdown, mermaid, app, storage]
series:
  - name: Lines
    data: [3680, 1078, 999, 524, 420, 407, 324, 98]
options:
  horizontal: true
  showValues: true
  showLegend: false
  height: 280
caption: Excluding templates and vendor assets.
```

## The pipeline

`renderMarkdown()` in `lib/markdown/pipeline.ts` is the whole transform, and it
runs on every edit (debounced by 220 ms).

1. **Split frontmatter.** `parseDoc()` returns the metadata, the merged settings
   and the body — plus a `bodyOffset`, which matters later.
2. **Parse and transform** with remark: GFM, math, then four custom plugins.
3. **Convert to HTML** with rehype: raw HTML passthrough, heading slugs, KaTeX,
   Shiki highlighting, then structural touch-ups.

### The custom plugins

- **`remarkPageBreaks`** — turns `\pagebreak`, `\newpage` or
  `<!-- pagebreak -->` on their own line into a `break-after: page` element.
- **`remarkToc`** — collects headings and expands `[[toc]]` into a nav list with
  empty page-number slots, filled in later once pagination knows the answer.
- **`remarkCharts`** — renders fenced `chart` blocks to inline SVG, and
  tags `mermaid` blocks for the second pass.
- **`rehypeDocumentStructure`** — wraps tables, promotes lone images to figures
  with captions.

### Why charts are SVG strings

The chart renderer is a pure function: spec in, SVG string out, no DOM and no
charting library. That means charts exist as real markup before the browser sees
them — no hydration flash, crisp vectors in the PDF, and the standalone HTML
export carries its charts inline with no scripts at all.

### Why Mermaid is a second pass

Mermaid needs a live DOM to measure text, so it cannot run inside the pipeline.
`renderMermaidBlocks()` runs afterwards in the app, replaces each tagged block
with finished SVG, and caches by source. Diagrams render under a canonical id
that is swapped per block, so the cache stays reusable while every diagram keeps
unique, stable element ids.

\pagebreak

## The render frame

The preview is an `iframe` with a `srcdoc`, and it is the most load-bearing
choice in the app.

```mermaid
flowchart LR
    A[App] -->|srcdoc| B[Frame]
    B --> C[Paged.js]
    C --> D[Pages]
    D -->|postMessage| A
    B --> E[window.print]
    style B fill:#fef3c7
```

The frame contains only the user's document: generated CSS, the rendered HTML,
and Paged.js, which paginates the document against real `@page` rules. Nothing
from the app's own stylesheet can reach it.

This buys three things at once:

1. **Isolation.** The app's chrome cannot leak into the document being designed.
2. **WYSIWYG that is true by construction.** "Export PDF" prints *that frame*.
   The preview and the PDF are not two renderers that agree — they are one
   renderer, used twice.
3. **A clean export.** The same builder, with `paginate: false`, produces the
   standalone HTML file.

### Headers, footers and page numbers

Paged.js creates margin boxes for any `@page` margin rule that declares
`content`. The frame declares empty content for the enabled zones, then a
handler fills each box with real HTML after layout — which is what allows a logo
image in a footer, not just a CSS string.

Page numbers can only be known after layout, so tokens like `{page}` and
`{pages}` become empty spans that the same handler fills. Cover pages are
excluded from the count, and `[[toc]]` leaders are resolved by asking each
heading which page it landed on.

### The frame protocol

| Direction | Message | Meaning |
|---|---|---|
| frame → app | `mds:rendered` | Pagination finished; carries the page count |
| frame → app | `mds:chart-click` | A chart was clicked; open its editor |
| frame → app | `mds:mermaid-click` | A diagram node was selected |
| frame → app | `mds:mermaid-move` | A node was dragged onto another |
| frame → app | `mds:scroll` | Reading position, for scroll sync |
| frame → app | `mds:error` | Pagination failed |
| app → frame | `mds:print` | Open the print dialog |
| app → frame | `mds:scroll-to` | Restore or sync scroll position |
| app → frame | `mds:select-node` | Re-apply node selection after a re-render |

## Round-tripping GUI edits

The hard requirement is that a GUI edit changes *only* what the user touched.
Reformatting someone's hand-written Markdown would break trust in the whole
premise.

The mechanism is source ranges taken from the AST, never from a text scan:

1. While rendering, each `chart` and `mermaid` node records its byte range in
   the document (its position, plus the frontmatter `bodyOffset`).
2. A GUI edit serializes the block and splices it into exactly that range.
3. The range is advanced by the length change, so consecutive keystrokes keep
   editing the right span before the next render lands.

Using AST positions rather than a regex matters: a `chart` fence shown *inside*
another fence — documentation about the format, like this file — is a code
example, not a chart, and the AST knows the difference.

### Charts

The chart serializer preserves the shape of what it read. A block written in the
shorthand `data:` map form stays a map; unknown keys are echoed back untouched;
only values that differ from defaults are written.

### Diagrams

Mermaid re-runs its own auto-layout on every render, so node positions can never
be persisted — there is nowhere in the syntax to put them. What the source *does*
control is direction, declaration order (which is what the layout ranks by),
labels, shapes and `style` lines, so those are what the GUI edits.

Dragging a node onto another therefore reorders their statements rather than
setting coordinates. It is a real rearrangement, just not a free-form one, and
the panel says so rather than pretending otherwise.

## Storage and privacy

Documents and snapshots live in IndexedDB. Autosave is debounced at 700 ms;
snapshots are taken every five minutes and on demand, capped at 30 per document.
Logos and dropped images are embedded as data URIs, which keeps a document
genuinely self-contained.

Nothing is uploaded, because there is nowhere to upload to. That is a
consequence of the architecture, not a policy on top of it.

## Build and assets

The frame is a plain document, so it loads Paged.js, KaTeX and the document
fonts as static files rather than through the bundler.
`scripts/copy-assets.mjs` stages them into `public/vendor/` before `dev` and
`build`, generating an `@font-face` sheet for the self-hosted fonts.

Everything else is a standard static Next.js build: three prerendered routes,
no server runtime, no environment variables.

## Known limits

| Limit | Why | Where it bites |
|---|---|---|
| Full re-pagination per change | Paged.js has no incremental layout | Long documents feel sluggish while editing |
| Mermaid layout is not positional | The syntax cannot store coordinates | Node placement is influenced, not pinned |
| Only flowcharts are GUI-editable | Other diagram types have no node model | Sequence and Gantt open read-only |
| Fonts resolve against the app origin | The HTML export is one file, not a bundle | Exported HTML needs the network unless the System pairing is used |

The first is the one that will need architectural work: incremental
repagination, or moving pagination into a worker, before very long documents
feel right.
