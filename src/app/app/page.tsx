import dynamic from "next/dynamic";

// The workspace is entirely client-side: CodeMirror, IndexedDB, Paged.js and
// the render frame all need the browser.
const Workspace = dynamic(() => import("@/components/Workspace"), {
  loading: () => (
    <div className="flex h-dvh items-center justify-center text-[13px] text-[var(--faint)]">
      Loading workspace…
    </div>
  ),
});

export const metadata = {
  title: "Editor — mdstudio",
};

export default function AppPage() {
  return <Workspace />;
}
