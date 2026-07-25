"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";

import Editor, { type EditorHandle } from "./Editor";
import Preview from "./Preview";
import ThemePanel from "./panels/ThemePanel";
import LayoutPanel from "./panels/LayoutPanel";
import RunningPanel from "./panels/RunningPanel";
import ChartPanel from "./panels/ChartPanel";
import MermaidPanel from "./panels/MermaidPanel";
import DocsPanel from "./panels/DocsPanel";
import ThemeToggle from "./ThemeToggle";
import { Button, IconButton } from "./ui/controls";
import { IconDownload, IconPanelLeft, IconUpload } from "./ui/icons";

import { parseDoc, serializeDoc, inferTitle } from "@/lib/doc/frontmatter";
import { patchSettings } from "@/lib/doc/settings";
import { renderMarkdown } from "@/lib/markdown/pipeline";
import { chartFenceText } from "@/lib/markdown/plugins";
import { mermaidFenceText, moveNode } from "@/lib/mermaid/model";
import { renderMermaidBlocks } from "@/lib/render/mermaid";
import { exportHtml, exportMarkdown, exportPdf } from "@/lib/render/export";
import { replaceRange, type ChartSpec } from "@/lib/chart/dsl";
import * as db from "@/lib/storage/db";
import { TEMPLATES, WELCOME_DOC } from "@/lib/templates";
import type { DocMeta, Snapshot, StoredDoc } from "@/lib/doc/types";

type TabId =
  | "source"
  | "theme"
  | "layout"
  | "running"
  | "docs"
  | "chart"
  | "diagram";

const TABS: { id: TabId; label: string }[] = [
  { id: "source", label: "Source" },
  { id: "theme", label: "Theme" },
  { id: "layout", label: "Layout" },
  { id: "running", label: "Header & footer" },
  { id: "docs", label: "Documents" },
];

const RENDER_DEBOUNCE = 220;
const SAVE_DEBOUNCE = 700;
const SNAPSHOT_INTERVAL = 5 * 60 * 1000;
const MAX_IMAGE_BYTES = 3_000_000;

const NEW_DOC = `# Untitled

Start writing.
`;

export default function Workspace() {
  const [source, setSource] = useState(WELCOME_DOC);
  const [docId, setDocId] = useState<string | null>(null);
  const [docs, setDocs] = useState<StoredDoc[]>([]);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [ready, setReady] = useState(false);

  const [rendered, setRendered] = useState<{
    html: string;
    charts: Awaited<ReturnType<typeof renderMarkdown>>["charts"];
    mermaids: Awaited<ReturnType<typeof renderMarkdown>>["mermaids"];
    settings: Awaited<ReturnType<typeof renderMarkdown>>["settings"];
    meta: DocMeta;
  } | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);

  const [tab, setTab] = useState<TabId>("source");
  const [paneOpen, setPaneOpen] = useState(true);
  /** Undefined until the divider is dragged, so the default stays responsive. */
  const [paneWidth, setPaneWidth] = useState<number | undefined>(undefined);
  const [zoom, setZoom] = useState(0.85);
  const [pages, setPages] = useState(0);
  const [status, setStatus] = useState<string | null>(null);

  const [mermaidBlock, setMermaidBlock] = useState<number | null>(null);
  const [mermaidNode, setMermaidNode] = useState<string | null>(null);
  const [mermaidDraft, setMermaidDraft] = useState<string | null>(null);
  const mermaidRange = useRef<{ start: number; end: number; indent: string } | null>(
    null
  );

  const [chartIndex, setChartIndex] = useState<number | null>(null);
  const [chartDraft, setChartDraft] = useState<ChartSpec | null>(null);
  const chartRange = useRef<{ start: number; end: number; indent: string } | null>(
    null
  );

  const editorRef = useRef<EditorHandle | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const mdInputRef = useRef<HTMLInputElement>(null);
  const syncLock = useRef(0);
  const lastSnapshot = useRef(0);
  const [previewScroll, setPreviewScroll] = useState<{
    ratio: number;
    token: number;
  } | null>(null);

  const parsed = useMemo(() => parseDoc(source), [source]);
  const title = useMemo(() => inferTitle(source), [source]);

  /* ---- load: template from the gallery, or the most recent document ----- */

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const params = new URLSearchParams(window.location.search);
      const templateId = params.get("template");
      const list = await db.listDocs();
      if (cancelled) return;
      setDocs(list);

      if (templateId) {
        const template = TEMPLATES.find((t) => t.id === templateId);
        if (template) {
          const id = db.newId();
          const now = Date.now();
          const doc: StoredDoc = {
            id,
            title: inferTitle(template.markdown),
            markdown: template.markdown,
            createdAt: now,
            updatedAt: now,
          };
          await db.putDoc(doc);
          setDocs(await db.listDocs());
          setDocId(id);
          setSource(template.markdown);
          window.history.replaceState({}, "", "/app");
          setReady(true);
          return;
        }
      }

      if (list.length > 0) {
        setDocId(list[0].id);
        setSource(list[0].markdown);
      } else {
        const id = db.newId();
        const now = Date.now();
        await db.putDoc({
          id,
          title: inferTitle(WELCOME_DOC),
          markdown: WELCOME_DOC,
          createdAt: now,
          updatedAt: now,
        });
        setDocId(id);
        setDocs(await db.listDocs());
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /* ---- render (debounced) ---------------------------------------------- */

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const result = await renderMarkdown(source);
        const html = await renderMermaidBlocks(result.html, result.settings);
        if (cancelled) return;
        setRendered({
          html,
          charts: result.charts,
          mermaids: result.mermaids,
          settings: result.settings,
          meta: result.meta,
        });
        setRenderError(null);
      } catch (error) {
        if (!cancelled) setRenderError((error as Error).message);
      }
    }, RENDER_DEBOUNCE);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [source]);

  /* ---- autosave + snapshots -------------------------------------------- */

  useEffect(() => {
    if (!ready || !docId) return;
    const timer = setTimeout(async () => {
      const existing = await db.getDoc(docId);
      await db.putDoc({
        id: docId,
        title: inferTitle(source),
        markdown: source,
        createdAt: existing?.createdAt ?? Date.now(),
        updatedAt: Date.now(),
      });
      setDocs(await db.listDocs());

      if (Date.now() - lastSnapshot.current > SNAPSHOT_INTERVAL) {
        lastSnapshot.current = Date.now();
        await db.saveSnapshot(docId, source, "Autosave");
        setSnapshots(await db.listSnapshots(docId));
      }
    }, SAVE_DEBOUNCE);
    return () => clearTimeout(timer);
  }, [source, docId, ready]);

  useEffect(() => {
    if (!docId) return;
    db.listSnapshots(docId).then(setSnapshots);
  }, [docId]);

  /* ---- settings and metadata write straight back to the frontmatter ----- */

  const patchDocSettings = useCallback(
    (patch: Record<string, unknown>) => {
      setSource((current) => {
        const doc = parseDoc(current);
        return serializeDoc(current, {
          settings: patchSettings(doc.settings, patch),
        });
      });
    },
    []
  );

  const patchMeta = useCallback((patch: DocMeta) => {
    setSource((current) => {
      const doc = parseDoc(current);
      return serializeDoc(current, { meta: { ...doc.meta, ...patch } });
    });
  }, []);

  /* ---- chart round-trip -------------------------------------------------- */

  const openChart = useCallback(
    (index: number) => {
      const chart = rendered?.charts[index];
      if (!chart) return;
      chartRange.current = {
        start: chart.start,
        end: chart.end,
        indent: chart.indent,
      };
      setChartIndex(index);
      setChartDraft(chart.spec);
      setPaneOpen(true);
      setTab("chart");
    },
    [rendered]
  );

  const onChartChange = useCallback((spec: ChartSpec) => {
    setChartDraft(spec);
    const range = chartRange.current;
    if (!range) return;
    const text = chartFenceText(spec, range.indent);
    setSource((current) => {
      const next = replaceRange(current, range.start, range.end, text);
      // The block just changed length; keep the range in step so the next
      // keystroke edits the right span.
      chartRange.current = { ...range, end: range.start + text.length };
      return next;
    });
  }, []);

  const closeChart = useCallback(() => {
    setChartIndex(null);
    setChartDraft(null);
    chartRange.current = null;
    setTab("source");
  }, []);

  // Keep the open chart pointing at the right block after a re-render. If the
  // block was deleted the tab simply stops being offered (see `openTab`), so
  // there is no state to unwind here.
  useEffect(() => {
    if (chartIndex === null || !rendered) return;
    const chart = rendered.charts[chartIndex];
    if (!chart) return;
    chartRange.current = {
      start: chart.start,
      end: chart.end,
      indent: chart.indent,
    };
  }, [rendered, chartIndex]);

  const flash = useCallback((message: string) => {
    setStatus(message);
    setTimeout(() => setStatus(null), 2200);
  }, []);

  /* ---- mermaid: click to style, drag to reorder --------------------------- */

  const writeMermaid = useCallback((body: string) => {
    setMermaidDraft(body);
    const range = mermaidRange.current;
    if (!range) return;
    const text = mermaidFenceText(body, range.indent);
    setSource((current) => {
      const next = replaceRange(current, range.start, range.end, text);
      mermaidRange.current = { ...range, end: range.start + text.length };
      return next;
    });
  }, []);

  const openMermaid = useCallback(
    (block: number, nodeId: string | null) => {
      const ref = rendered?.mermaids[block];
      if (!ref) return;
      mermaidRange.current = {
        start: ref.start,
        end: ref.end,
        indent: ref.indent,
      };
      setMermaidBlock(block);
      setMermaidDraft(ref.source);
      setMermaidNode(nodeId);
      setPaneOpen(true);
      setTab("diagram");
    },
    [rendered]
  );

  const moveMermaidNode = useCallback(
    (block: number, id: string, targetId: string, place: "before" | "after") => {
      const ref = rendered?.mermaids[block];
      if (!ref) return;
      mermaidRange.current = {
        start: ref.start,
        end: ref.end,
        indent: ref.indent,
      };
      setMermaidBlock(block);
      setMermaidNode(id);
      const body = mermaidDraft && block === mermaidBlock ? mermaidDraft : ref.source;
      writeMermaid(moveNode(body, id, targetId, place));
      flash("Reordered — Mermaid lays out from declaration order");
    },
    [rendered, mermaidDraft, mermaidBlock, writeMermaid, flash]
  );

  const closeMermaid = useCallback(() => {
    setMermaidBlock(null);
    setMermaidNode(null);
    setMermaidDraft(null);
    mermaidRange.current = null;
    setTab("source");
  }, []);

  // Keep the open diagram pointed at the right block, and re-apply the node
  // highlight that the re-render cleared.
  useEffect(() => {
    if (mermaidBlock === null || !rendered) return;
    const ref = rendered.mermaids[mermaidBlock];
    if (!ref) return;
    mermaidRange.current = {
      start: ref.start,
      end: ref.end,
      indent: ref.indent,
    };
  }, [rendered, mermaidBlock]);

  const onPagesRendered = useCallback(
    (count: number) => {
      setPages(count);
      if (mermaidBlock === null) return;
      frameRef.current?.contentWindow?.postMessage(
        { type: "mds:select-node", block: mermaidBlock, id: mermaidNode },
        "*"
      );
    },
    [mermaidBlock, mermaidNode]
  );

  /* ---- document management ---------------------------------------------- */

  const openDoc = useCallback(async (id: string) => {
    const doc = await db.getDoc(id);
    if (!doc) return;
    setDocId(id);
    setSource(doc.markdown);
    setChartIndex(null);
    setChartDraft(null);
  }, []);

  const newDoc = useCallback(async () => {
    const id = db.newId();
    const now = Date.now();
    await db.putDoc({
      id,
      title: "Untitled",
      markdown: NEW_DOC,
      createdAt: now,
      updatedAt: now,
    });
    setDocs(await db.listDocs());
    setDocId(id);
    setSource(NEW_DOC);
    setPaneOpen(true);
    setTab("source");
  }, []);

  const removeDoc = useCallback(
    async (id: string) => {
      await db.deleteDoc(id);
      const list = await db.listDocs();
      setDocs(list);
      if (id === docId) {
        if (list[0]) {
          setDocId(list[0].id);
          setSource(list[0].markdown);
        } else {
          await newDoc();
        }
      }
      flash("Document deleted");
    },
    [docId, newDoc, flash]
  );

  const importFile = useCallback(
    async (file: File) => {
      const text = await file.text();
      const id = db.newId();
      const now = Date.now();
      await db.putDoc({
        id,
        title: inferTitle(text),
        markdown: text,
        createdAt: now,
        updatedAt: now,
      });
      setDocs(await db.listDocs());
      setDocId(id);
      setSource(text);
      flash(`Opened ${file.name}`);
    },
    [flash]
  );

  const restoreSnapshot = useCallback(
    async (snapshot: Snapshot) => {
      if (docId) await db.saveSnapshot(docId, source, "Before restore");
      setSource(snapshot.markdown);
      if (docId) setSnapshots(await db.listSnapshots(docId));
      flash("Restored");
    },
    [docId, source, flash]
  );

  const takeSnapshot = useCallback(async () => {
    if (!docId) return;
    await db.saveSnapshot(docId, source, "Manual");
    setSnapshots(await db.listSnapshots(docId));
    flash("Snapshot saved");
  }, [docId, source, flash]);

  /* ---- insertions -------------------------------------------------------- */

  const insert = useCallback((text: string) => {
    setPaneOpen(true);
    setTab("source");
    // The editor is kept mounted behind the tabs, so it can take the text
    // immediately even when another tab was showing.
    editorRef.current?.insert(text, { block: true });
  }, []);

  const insertImageFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith("image/")) return;
      if (file.size > MAX_IMAGE_BYTES) {
        flash("Image is larger than 3 MB — link to it instead");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const alt = file.name.replace(/\.\w+$/, "");
        insert(`![${alt}](${String(reader.result)})`);
      };
      reader.readAsDataURL(file);
    },
    [insert, flash]
  );

  /* ---- scroll sync ------------------------------------------------------- */

  const onEditorScroll = useCallback((ratio: number) => {
    if (Date.now() < syncLock.current) return;
    syncLock.current = Date.now() + 90;
    setPreviewScroll({ ratio, token: Date.now() });
  }, []);

  const onPreviewScroll = useCallback((ratio: number) => {
    if (Date.now() < syncLock.current) return;
    syncLock.current = Date.now() + 90;
    editorRef.current?.scrollToRatio(ratio);
  }, []);

  /* ---- exports ----------------------------------------------------------- */

  const doExportPdf = useCallback(() => {
    exportPdf(frameRef.current);
  }, []);

  const doExportHtml = useCallback(() => {
    if (!rendered) return;
    exportHtml(rendered.html, rendered.settings, rendered.meta, title);
  }, [rendered, title]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === "p") {
        event.preventDefault();
        doExportPdf();
      }
      if (mod && event.key.toLowerCase() === "s") {
        event.preventDefault();
        exportMarkdown(source, title);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doExportPdf, source, title]);

  /* ---- whole-window file drop -------------------------------------------- */

  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    let depth = 0;
    const onEnter = (event: DragEvent) => {
      if (!event.dataTransfer?.types.includes("Files")) return;
      depth += 1;
      setDragging(true);
    };
    const onLeave = () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const onOver = (event: DragEvent) => event.preventDefault();
    const onDrop = (event: DragEvent) => {
      event.preventDefault();
      depth = 0;
      setDragging(false);
      const file = event.dataTransfer?.files[0];
      if (!file) return;
      if (file.type.startsWith("image/")) insertImageFile(file);
      else importFile(file);
    };
    window.addEventListener("dragenter", onEnter);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("dragover", onOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onEnter);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("drop", onDrop);
    };
  }, [importFile, insertImageFile]);

  /* ---- render ------------------------------------------------------------ */

  // A chart or diagram tab is only offered while its block still exists in the
  // rendered document, so deleting the block quietly retires its tab.
  const chartOpen =
    chartDraft !== null && chartIndex !== null && !!rendered?.charts[chartIndex];
  const diagramOpen =
    mermaidDraft !== null &&
    mermaidBlock !== null &&
    !!rendered?.mermaids[mermaidBlock];
  const openTab: TabId =
    (tab === "chart" && !chartOpen) || (tab === "diagram" && !diagramOpen)
      ? "source"
      : tab;

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-[var(--border)] px-3">
        <Link
          href="/"
          className="mr-1 text-[13px] font-medium tracking-tight text-[var(--text)] transition-colors hover:text-[var(--accent)]"
        >
          mdstudio
        </Link>

        <span className="hidden max-w-56 truncate text-[12.5px] text-[var(--muted)] sm:block">
          {title}
        </span>

        <div className="mx-2 hidden h-4 w-px bg-[var(--border)] sm:block" />

        <IconButton
          label={paneOpen ? "Hide side pane" : "Show side pane"}
          active={paneOpen}
          onClick={() => setPaneOpen((v) => !v)}
        >
          <IconPanelLeft />
        </IconButton>

        <Button variant="ghost" onClick={() => mdInputRef.current?.click()}>
          <IconUpload width={14} height={14} />
          Open file
        </Button>

        <InsertMenu
          onInsert={insert}
          onPickImage={() => imageInputRef.current?.click()}
        />

        <div className="flex-1" />

        {status ? (
          <span className="hidden text-[11.5px] text-[var(--muted)] md:block">
            {status}
          </span>
        ) : null}

        {pages > 0 ? (
          <span className="hidden text-[11.5px] tabular-nums text-[var(--faint)] md:block">
            {pages} page{pages === 1 ? "" : "s"}
          </span>
        ) : null}

        <ZoomControl zoom={zoom} onZoom={setZoom} />

        <div className="mx-1 h-4 w-px bg-[var(--border)]" />

        <Button variant="ghost" onClick={() => exportMarkdown(source, title)}>
          .md
        </Button>
        <Button variant="ghost" onClick={doExportHtml}>
          HTML
        </Button>
        <Button variant="primary" onClick={doExportPdf}>
          <IconDownload width={14} height={14} />
          Export PDF
        </Button>

        <ThemeToggle />
      </header>

      <div className="flex min-h-0 flex-1">
        {paneOpen ? (
          <section
            className="flex w-[46%] min-w-[340px] max-w-[760px] shrink-0 flex-col border-r border-[var(--border)]"
            style={{ width: paneWidth }}
          >
            <div
              role="tablist"
              aria-label="Editor and settings"
              className="flex h-9 shrink-0 items-stretch gap-0.5 overflow-x-auto border-b border-[var(--border)] px-2"
            >
              {TABS.map((entry) => (
                <TabButton
                  key={entry.id}
                  active={openTab === entry.id}
                  onClick={() => setTab(entry.id)}
                >
                  {entry.label}
                </TabButton>
              ))}
              {chartOpen ? (
                <TabButton
                  active={openTab === "chart"}
                  onClick={() => setTab("chart")}
                >
                  Chart
                </TabButton>
              ) : null}
              {diagramOpen ? (
                <TabButton
                  active={openTab === "diagram"}
                  onClick={() => setTab("diagram")}
                >
                  Diagram
                </TabButton>
              ) : null}
            </div>

            <div className="relative min-h-0 flex-1">
              {/* The editor stays mounted behind the other tabs so switching
                  away and back keeps the cursor, scroll and undo history. */}
              <div className={openTab === "source" ? "h-full" : "hidden"}>
                <Editor
                  value={source}
                  onChange={setSource}
                  onScrollRatio={onEditorScroll}
                  handleRef={editorRef}
                />
              </div>

              {openTab !== "source" ? (
                <div className="h-full overflow-y-auto bg-[var(--surface)]">
                  {openTab === "theme" ? (
                    <ThemePanel
                      settings={parsed.settings}
                      onPatch={patchDocSettings}
                    />
                  ) : null}
                  {openTab === "layout" ? (
                    <LayoutPanel
                      settings={parsed.settings}
                      onPatch={patchDocSettings}
                      onInsertPageBreak={() => insert("\\pagebreak")}
                    />
                  ) : null}
                  {openTab === "running" ? (
                    <RunningPanel
                      settings={parsed.settings}
                      meta={parsed.meta}
                      onPatch={patchDocSettings}
                      onMetaPatch={patchMeta}
                    />
                  ) : null}
                  {openTab === "docs" ? (
                    <DocsPanel
                      docs={docs}
                      currentId={docId}
                      snapshots={snapshots}
                      onOpen={openDoc}
                      onNew={newDoc}
                      onDelete={removeDoc}
                      onImport={importFile}
                      onRestore={restoreSnapshot}
                      onSnapshot={takeSnapshot}
                    />
                  ) : null}
                  {openTab === "chart" && chartDraft ? (
                    <ChartPanel
                      spec={chartDraft}
                      onChange={onChartChange}
                      onClose={closeChart}
                    />
                  ) : null}
                  {openTab === "diagram" && mermaidDraft !== null ? (
                    <MermaidPanel
                      source={mermaidDraft}
                      selectedId={mermaidNode}
                      accent={parsed.settings.type.accent}
                      onSelect={setMermaidNode}
                      onChange={writeMermaid}
                      onClose={closeMermaid}
                    />
                  ) : null}
                </div>
              ) : null}
            </div>

            {renderError ? (
              <div className="shrink-0 border-t border-[var(--border)] px-3 py-1.5 text-[11.5px] text-[var(--danger)]">
                {renderError}
              </div>
            ) : null}
          </section>
        ) : null}

        {paneOpen ? <PaneResizer onResize={setPaneWidth} /> : null}

        <div className="min-w-0 flex-1">
          {rendered ? (
            <Preview
              html={rendered.html}
              settings={rendered.settings}
              meta={rendered.meta}
              zoom={zoom}
              frameRef={frameRef}
              onChartClick={openChart}
              onMermaidClick={openMermaid}
              onMermaidMove={moveMermaidNode}
              onPagesChange={onPagesRendered}
              onScrollRatio={onPreviewScroll}
              scrollTo={previewScroll}
            />
          ) : (
            <div className="flex h-full items-center justify-center bg-[var(--surface-2)] text-[12px] text-[var(--faint)]">
              Rendering…
            </div>
          )}
        </div>
      </div>

      <input
        ref={mdInputRef}
        type="file"
        accept=".md,.markdown,.mdown,.mkd,.txt,text/markdown,text/plain"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) importFile(file);
          event.target.value = "";
        }}
      />

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) insertImageFile(file);
          event.target.value = "";
        }}
      />

      {dragging ? (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg)]/80">
          <div className="rounded-lg border border-dashed border-[var(--accent)] px-8 py-6 text-[13px] text-[var(--accent)]">
            Drop a .md file to open it, or an image to insert it
          </div>
        </div>
      ) : null}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`relative shrink-0 whitespace-nowrap px-2.5 text-[12.5px] transition-colors ${
        active
          ? "text-[var(--text)] after:absolute after:inset-x-2.5 after:bottom-0 after:h-px after:bg-[var(--accent)]"
          : "text-[var(--muted)] hover:text-[var(--text)]"
      }`}
    >
      {children}
    </button>
  );
}

/** Hairline divider that drags the side pane wider or narrower. */
function PaneResizer({ onResize }: { onResize: (width: number) => void }) {
  const dragging = useRef(false);

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (!dragging.current) return;
      event.preventDefault();
      onResize(Math.max(340, Math.min(event.clientX, window.innerWidth - 360)));
    };
    const onUp = () => {
      dragging.current = false;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [onResize]);

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize pane"
      onPointerDown={() => {
        dragging.current = true;
        document.body.style.cursor = "col-resize";
        document.body.style.userSelect = "none";
      }}
      className="w-1 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-[var(--accent)]"
    />
  );
}

function ZoomControl({
  zoom,
  onZoom,
}: {
  zoom: number;
  onZoom: (zoom: number) => void;
}) {
  return (
    <label className="hidden items-center gap-1.5 lg:flex">
      <span className="sr-only">Preview zoom</span>
      <select
        value={String(zoom)}
        onChange={(event) => onZoom(Number(event.target.value))}
        className="h-8 rounded-md border-0 bg-transparent px-1 text-[12px] text-[var(--muted)] transition-colors hover:text-[var(--text)] focus:outline-none"
      >
        {[0.5, 0.65, 0.75, 0.85, 1, 1.25, 1.5].map((value) => (
          <option key={value} value={value}>
            {Math.round(value * 100)}%
          </option>
        ))}
      </select>
    </label>
  );
}

const SNIPPETS: { label: string; text: string }[] = [
  { label: "Page break", text: "\\pagebreak" },
  { label: "Table of contents", text: "[[toc]]" },
  {
    label: "Chart",
    text: [
      "```chart",
      "type: bar",
      "title: Untitled chart",
      "data:",
      "  Q1: 120",
      "  Q2: 145",
      "  Q3: 180",
      "```",
    ].join("\n"),
  },
  {
    label: "Table",
    text: ["| Column | Value |", "|---|---:|", "| Row | 0 |"].join("\n"),
  },
  {
    label: "Mermaid diagram",
    text: ["```mermaid", "flowchart LR", "    A[Start] --> B[Finish]", "```"].join(
      "\n"
    ),
  },
  { label: "Math block", text: "$$\n\\int_0^1 x^2 \\, dx = \\frac{1}{3}\n$$" },
];

function InsertMenu({
  onInsert,
  onPickImage,
}: {
  onInsert: (text: string) => void;
  onPickImage: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <Button variant="ghost" onClick={() => setOpen((v) => !v)}>
        Insert
      </Button>
      {open ? (
        <div className="absolute left-0 top-9 z-40 w-52 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)] py-1 shadow-[var(--shadow)]">
          {SNIPPETS.map((snippet) => (
            <button
              key={snippet.label}
              type="button"
              onClick={() => {
                onInsert(snippet.text);
                setOpen(false);
              }}
              className="block w-full px-3 py-1.5 text-left text-[12.5px] text-[var(--text)] transition-colors hover:bg-[var(--surface-2)]"
            >
              {snippet.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              onPickImage();
              setOpen(false);
            }}
            className="block w-full px-3 py-1.5 text-left text-[12.5px] text-[var(--text)] transition-colors hover:bg-[var(--surface-2)]"
          >
            Image…
          </button>
        </div>
      ) : null}
    </div>
  );
}
