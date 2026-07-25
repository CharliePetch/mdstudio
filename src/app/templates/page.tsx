import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";
import { TEMPLATES } from "@/lib/templates";

export const metadata = {
  title: "Templates — mdstudio",
  description:
    "Business and technical starting points: reports, proposals, invoices, résumés, design docs, READMEs, runbooks and changelogs.",
};

const GROUPS = [
  {
    id: "business" as const,
    title: "Business",
    blurb: "Documents that go to clients, boards and finance.",
  },
  {
    id: "technical" as const,
    title: "Technical",
    blurb: "Documents that go to engineers.",
  },
];

export default function TemplatesPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-[var(--border)]">
        <div className="mx-auto flex h-14 w-full max-w-3xl items-center justify-between px-6">
          <Link
            href="/"
            className="text-[14px] font-medium tracking-tight transition-colors hover:text-[var(--accent)]"
          >
            mdstudio
          </Link>
          <nav className="flex items-center gap-1">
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

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-14">
        <h1 className="text-[28px] font-medium leading-tight tracking-[-0.02em]">
          Templates
        </h1>
        <p className="mt-3 max-w-[54ch] text-[14px] leading-relaxed text-[var(--muted)]">
          Each one opens as a new local document, styled and ready to export.
          Change anything — the styling is stored in the file&rsquo;s frontmatter.
        </p>

        {GROUPS.map((group) => (
          <section key={group.id} className="mt-12">
            <div className="flex items-baseline gap-3 border-b border-[var(--border)] pb-2">
              <h2 className="text-[13px] font-medium uppercase tracking-[0.08em]">
                {group.title}
              </h2>
              <span className="text-[12px] text-[var(--faint)]">
                {group.blurb}
              </span>
            </div>

            <ul className="mt-3">
              {TEMPLATES.filter((t) => t.category === group.id).map(
                (template) => (
                  <li key={template.id}>
                    <Link
                      href={`/app?template=${template.id}`}
                      className="group flex items-baseline justify-between gap-6 border-b border-[var(--border)] py-3.5 transition-colors hover:bg-[var(--surface-2)]"
                    >
                      <span className="min-w-0">
                        <span className="block text-[14px] text-[var(--text)] transition-colors group-hover:text-[var(--accent)]">
                          {template.name}
                        </span>
                        <span className="mt-0.5 block text-[12.5px] text-[var(--muted)]">
                          {template.description}
                        </span>
                      </span>
                      <span className="shrink-0 text-[12px] text-[var(--faint)] transition-colors group-hover:text-[var(--accent)]">
                        Use →
                      </span>
                    </Link>
                  </li>
                )
              )}
            </ul>
          </section>
        ))}

        <p className="mt-12 text-[12.5px] text-[var(--faint)]">
          Prefer a blank page?{" "}
          <Link
            href="/app"
            className="text-[var(--muted)] transition-colors hover:text-[var(--accent)]"
          >
            Open the editor
          </Link>
          .
        </p>
      </main>
    </div>
  );
}
