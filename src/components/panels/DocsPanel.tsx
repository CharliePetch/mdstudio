"use client";

import { useRef } from "react";
import type { Snapshot, StoredDoc } from "@/lib/doc/types";
import { Button, PanelSection } from "@/components/ui/controls";
import { IconPlus, IconTrash, IconUpload } from "@/components/ui/icons";

function timeAgo(timestamp: number): string {
  const seconds = Math.round((Date.now() - timestamp) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

export default function DocsPanel({
  docs,
  currentId,
  snapshots,
  onOpen,
  onNew,
  onDelete,
  onImport,
  onRestore,
  onSnapshot,
}: {
  docs: StoredDoc[];
  currentId: string | null;
  snapshots: Snapshot[];
  onOpen: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onImport: (file: File) => void;
  onRestore: (snapshot: Snapshot) => void;
  onSnapshot: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <div>
      <PanelSection
        title="Documents"
        action={
          <div className="flex gap-1">
            <Button
              variant="ghost"
              className="h-6 px-1.5 text-[11px]"
              onClick={() => fileRef.current?.click()}
            >
              <IconUpload width={12} height={12} /> Import
            </Button>
            <Button variant="ghost" className="h-6 px-1.5 text-[11px]" onClick={onNew}>
              <IconPlus width={12} height={12} /> New
            </Button>
          </div>
        }
      >
        <input
          ref={fileRef}
          type="file"
          accept=".md,.markdown,.mdown,.txt,text/markdown,text/plain"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onImport(file);
            event.target.value = "";
          }}
        />

        {docs.length === 0 ? (
          <p className="text-[11.5px] text-[var(--faint)]">
            Nothing saved yet. Documents live in this browser only.
          </p>
        ) : (
          <ul className="-mx-1 space-y-0.5">
            {docs.map((doc) => {
              const active = doc.id === currentId;
              return (
                <li key={doc.id}>
                  <div
                    className={`group flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors ${
                      active
                        ? "bg-[var(--surface-2)]"
                        : "hover:bg-[var(--surface-2)]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpen(doc.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <span
                        className={`block truncate text-[12.5px] ${
                          active ? "text-[var(--accent)]" : "text-[var(--text)]"
                        }`}
                      >
                        {doc.title}
                      </span>
                      <span className="block text-[10.5px] text-[var(--faint)]">
                        {timeAgo(doc.updatedAt)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(doc.id)}
                      aria-label={`Delete ${doc.title}`}
                      className="shrink-0 text-[var(--faint)] opacity-0 transition-opacity hover:text-[var(--danger)] group-hover:opacity-100 focus-visible:opacity-100"
                    >
                      <IconTrash width={13} height={13} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </PanelSection>

      <PanelSection
        title="History"
        action={
          <Button
            variant="ghost"
            className="h-6 px-1.5 text-[11px]"
            onClick={onSnapshot}
            disabled={!currentId}
          >
            Snapshot now
          </Button>
        }
      >
        {snapshots.length === 0 ? (
          <p className="text-[11.5px] text-[var(--faint)]">
            Snapshots are taken automatically as you work, and kept locally.
          </p>
        ) : (
          <ul className="-mx-1 space-y-0.5">
            {snapshots.map((snapshot) => (
              <li key={snapshot.id}>
                <button
                  type="button"
                  onClick={() => onRestore(snapshot)}
                  className="flex w-full items-baseline justify-between gap-2 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-[var(--surface-2)]"
                >
                  <span className="truncate text-[12px] text-[var(--text)]">
                    {snapshot.label}
                  </span>
                  <span className="shrink-0 text-[10.5px] text-[var(--faint)]">
                    {timeAgo(snapshot.createdAt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </PanelSection>

      <PanelSection title="Privacy">
        <p className="text-[11.5px] leading-relaxed text-[var(--faint)]">
          Documents, logos and images stay in this browser&rsquo;s storage. Nothing
          is uploaded, and there is no account to make. Export the raw{" "}
          <code className="font-mono">.md</code> at any time — the file carries its
          own styling.
        </p>
      </PanelSection>
    </div>
  );
}
