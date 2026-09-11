import { buildFrameHtml } from "./doc-html";
import type { DocMeta, DocSettings } from "@/lib/doc/types";

function download(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoke on the next frame so Safari has finished reading the blob.
  requestAnimationFrame(() => URL.revokeObjectURL(url));
}

export function safeFilename(title: string, extension: string): string {
  const base =
    title
      .replace(/[^\p{L}\p{N} _-]/gu, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 60) || "document";
  return `${base}.${extension}`;
}

export function exportMarkdown(source: string, title: string) {
  download(
    safeFilename(title, "md"),
    new Blob([source], { type: "text/markdown;charset=utf-8" })
  );
}

/**
 * Standalone single-file HTML. Fonts and KaTeX still resolve against the app
 * origin, so the file is portable but not fully offline; the system font
 * pairing avoids webfonts entirely if that matters.
 */
export function exportHtml(
  html: string,
  settings: DocSettings,
  meta: DocMeta,
  title: string
) {
  const doc = buildFrameHtml({
    html,
    settings,
    meta,
    origin: window.location.origin,
    preview: false,
    paginate: false,
    // Exported HTML follows the reader's own colour scheme; printing the
    // file still comes out light because dark rules are screen-only.
    mode: "auto",
  });
  download(
    safeFilename(title, "html"),
    new Blob([doc], { type: "text/html;charset=utf-8" })
  );
}

/**
 * PDF export goes through the browser's own print pipeline against the very
 * frame being previewed, which is what keeps WYSIWYG honest.
 */
export function exportPdf(frame: HTMLIFrameElement | null) {
  const win = frame?.contentWindow;
  if (!win) return;
  win.postMessage({ type: "mds:print" }, "*");
}
