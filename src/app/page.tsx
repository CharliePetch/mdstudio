import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";

const FEATURES = [
  {
    title: "Real typography, not a preview",
    body: "Pick a font pairing, set sizes per element, choose an accent. The page you see is laid out with the same engine that makes the PDF.",
  },
  {
    title: "Charts you can edit by clicking",
    body: "Charts are plain fenced blocks in your Markdown. Click one to edit it in a panel; the block updates as you go. The file stays portable.",
  },
  {
    title: "Pages that behave",
    body: "Explicit page breaks, table headers that repeat, and keep-together rules for figures and headings. Page numbers, running titles and your logo.",
  },
  {
    title: "Nothing leaves your browser",
    body: "Documents are stored locally with IndexedDB. No account, no upload, no watermark. Export the raw .md whenever you like — it carries its own styling.",
  },
];

const STEPS = [
  { step: "1", text: "Paste or drop your Markdown." },
  { step: "2", text: "Set the theme, page and header." },
  { step: "3", text: "Export the PDF." },
];

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-[var(--border)]">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-6">
          <span className="text-[14px] font-medium tracking-tight">mdstudio</span>
          <nav className="flex items-center gap-1">
            <Link
              href="/templates"
              className="px-2 text-[13px] text-[var(--muted)] transition-colors hover:text-[var(--text)]"
            >
              Templates
            </Link>
            <Link
              href="/app"
              className="px-2 text-[13px] text-[var(--muted)] transition-colors hover:text-[var(--text)]"
            >
              Editor
            </Link>
            <ThemeToggle />
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-6">
        <section className="border-b border-[var(--border)] py-20">
          <h1 className="max-w-[19ch] text-[38px] font-medium leading-[1.12] tracking-[-0.02em]">
            Markdown into documents worth printing.
          </h1>
          <p className="mt-5 max-w-[52ch] text-[15px] leading-relaxed text-[var(--muted)]">
            Write on one side, watch a typeset, paginated document build itself on
            the other. Charts, themes, headers, page numbers, and a PDF that
            matches the preview exactly. Free, and it never leaves your browser.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/app"
              className="inline-flex h-9 items-center rounded-md bg-[var(--accent)] px-4 text-[13px] font-medium text-[var(--accent-contrast)] transition-opacity hover:opacity-90"
            >
              Open the editor →
            </Link>
            <Link
              href="/templates"
              className="inline-flex h-9 items-center rounded-md border border-[var(--border-strong)] px-4 text-[13px] font-medium transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              Start from a template
            </Link>
          </div>

          <ol className="mt-10 flex flex-wrap gap-x-8 gap-y-2">
            {STEPS.map((item) => (
              <li
                key={item.step}
                className="flex items-baseline gap-2 text-[13px] text-[var(--muted)]"
              >
                <span className="font-mono text-[11px] text-[var(--faint)]">
                  {item.step}
                </span>
                {item.text}
              </li>
            ))}
          </ol>
        </section>

        <section className="grid gap-x-10 gap-y-9 border-b border-[var(--border)] py-16 sm:grid-cols-2">
          {FEATURES.map((feature) => (
            <div key={feature.title}>
              <h2 className="text-[14px] font-medium">{feature.title}</h2>
              <p className="mt-2 text-[13.5px] leading-relaxed text-[var(--muted)]">
                {feature.body}
              </p>
            </div>
          ))}
        </section>

        <section className="border-b border-[var(--border)] py-16">
          <h2 className="text-[14px] font-medium">
            Your styling lives in the file
          </h2>
          <p className="mt-2 max-w-[56ch] text-[13.5px] leading-relaxed text-[var(--muted)]">
            Fonts, margins, page size and header content are written back into the
            document&rsquo;s YAML frontmatter. Move the{" "}
            <code className="font-mono text-[12.5px]">.md</code> anywhere and it
            renders the same.
          </p>
          <pre className="mt-5 overflow-x-auto rounded-md border border-[var(--border)] bg-[var(--surface)] p-4 font-mono text-[12px] leading-relaxed text-[var(--muted)]">
            {`---
title: Quarterly Business Review
author: Priya Raman
mdstudio:
  page:
    size: A4
  type:
    accent: "#0f766e"
  footer:
    right: "Page {page} of {pages}"
---`}
          </pre>
        </section>

        <section className="py-16">
          <h2 className="text-[14px] font-medium">What it does not do</h2>
          <ul className="mt-3 space-y-1.5 text-[13.5px] text-[var(--muted)]">
            <li>No accounts, no sync, no teams — at least not yet.</li>
            <li>No rich-text editing. Markdown stays the source of truth.</li>
            <li>No .docx export. PDF and HTML only.</li>
          </ul>
        </section>
      </main>

      <footer className="border-t border-[var(--border)]">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between px-6 py-6 text-[12px] text-[var(--faint)]">
          <span>Local-first. No tracking.</span>
          <Link href="/app" className="transition-colors hover:text-[var(--accent)]">
            Open the editor →
          </Link>
        </div>
      </footer>
    </div>
  );
}
