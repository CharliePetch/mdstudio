"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { buildFrameHtml } from "@/lib/render/doc-html";
import type { DocMeta, DocSettings } from "@/lib/doc/types";

/**
 * Mirrors the app chrome theme (`data-theme` on <html>, set by ThemeToggle and
 * the pre-paint script) so the rendered document follows dark mode too.
 * Print/PDF is unaffected: the dark document rules are `@media screen` only.
 */
function useAppTheme(): "light" | "dark" {
  const [mode, setMode] = useState<"light" | "dark">(() =>
    typeof document !== "undefined" &&
    document.documentElement.dataset.theme === "dark"
      ? "dark"
      : "light"
  );
  useEffect(() => {
    const root = document.documentElement;
    const read = () => setMode(root.dataset.theme === "dark" ? "dark" : "light");
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);
  return mode;
}

export interface PreviewProps {
  html: string;
  settings: DocSettings;
  meta: DocMeta;
  zoom: number;
  frameRef: React.RefObject<HTMLIFrameElement | null>;
  onChartClick?: (index: number) => void;
  onMermaidClick?: (block: number, nodeId: string | null) => void;
  onMermaidMove?: (
    block: number,
    id: string,
    targetId: string,
    place: "before" | "after"
  ) => void;
  onPagesChange?: (pages: number) => void;
  onScrollRatio?: (ratio: number) => void;
  /** Bumped by the parent to push a scroll position into the frame. */
  scrollTo?: { ratio: number; token: number } | null;
}

/**
 * The document renders inside an isolated frame that paginates itself with
 * Paged.js. Printing that same frame is what makes the PDF match the preview,
 * and it keeps the app's own stylesheet from ever touching the document.
 */
export default function Preview({
  html,
  settings,
  meta,
  zoom,
  frameRef,
  onChartClick,
  onMermaidClick,
  onMermaidMove,
  onPagesChange,
  onScrollRatio,
  scrollTo,
}: PreviewProps) {
  const mode = useAppTheme();

  // Rebuild the frame when the document or its styling changes. Paged.js has
  // no incremental re-layout, so this is a fresh pagination pass each time —
  // debounced upstream in the workspace.
  const srcDoc = useMemo(() => {
    if (typeof window === "undefined") return "";
    return buildFrameHtml({
      html,
      settings,
      meta,
      origin: window.location.origin,
      preview: true,
      paginate: true,
      zoom,
      mode,
    });
  }, [html, settings, meta, zoom, mode]);

  // Progress is tracked against the document that produced it, so a new build
  // is "paginating" again without an effect having to reset any flags.
  const [settled, setSettled] = useState<{
    doc: string;
    error: string | null;
  } | null>(null);
  const paginating = settled?.doc !== srcDoc;
  const error = settled?.doc === srcDoc ? settled.error : null;

  const lastRatio = useRef(0);
  const suppressScrollEcho = useRef(false);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.source !== frameRef.current?.contentWindow) return;
      const data = event.data as { type?: string; [key: string]: unknown };
      switch (data?.type) {
        case "mds:rendered": {
          setSettled({ doc: srcDoc, error: null });
          onPagesChange?.(Number(data.pages) || 0);
          // Restore the reading position across the re-render.
          const win = frameRef.current?.contentWindow;
          if (win && lastRatio.current > 0) {
            suppressScrollEcho.current = true;
            win.postMessage(
              { type: "mds:scroll-to", ratio: lastRatio.current },
              "*"
            );
            setTimeout(() => (suppressScrollEcho.current = false), 120);
          }
          break;
        }
        case "mds:chart-click":
          onChartClick?.(Number(data.index));
          break;
        case "mds:mermaid-click":
          onMermaidClick?.(
            Number(data.block),
            data.id === null ? null : String(data.id)
          );
          break;
        case "mds:mermaid-move":
          onMermaidMove?.(
            Number(data.block),
            String(data.id),
            String(data.targetId),
            data.place === "before" ? "before" : "after"
          );
          break;
        case "mds:scroll":
          lastRatio.current = Number(data.ratio) || 0;
          if (!suppressScrollEcho.current) {
            onScrollRatio?.(lastRatio.current);
          }
          break;
        case "mds:error":
          setSettled({ doc: srcDoc, error: String(data.message) });
          break;
      }
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [
    srcDoc,
    frameRef,
    onChartClick,
    onMermaidClick,
    onMermaidMove,
    onPagesChange,
    onScrollRatio,
  ]);

  useEffect(() => {
    if (!scrollTo) return;
    const win = frameRef.current?.contentWindow;
    if (!win) return;
    suppressScrollEcho.current = true;
    win.postMessage({ type: "mds:scroll-to", ratio: scrollTo.ratio }, "*");
    const timer = setTimeout(() => (suppressScrollEcho.current = false), 120);
    return () => clearTimeout(timer);
  }, [scrollTo, frameRef]);

  return (
    <div className="relative h-full w-full bg-[var(--surface-2)]">
      <iframe
        ref={frameRef}
        title="Document preview"
        srcDoc={srcDoc}
        className="h-full w-full border-0 bg-[var(--surface-2)]"
      />

      {paginating ? (
        <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[11px] text-[var(--muted)]">
          Paginating…
        </div>
      ) : null}

      {error ? (
        <div className="absolute inset-x-6 top-6 rounded-md border border-[var(--danger)] bg-[var(--surface)] p-3 text-[12px] text-[var(--danger)]">
          {error}
        </div>
      ) : null}
    </div>
  );
}
