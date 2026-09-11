import type {
  DocSettings,
  ElementKey,
  PageSize,
  Orientation,
} from "./types";

export const FONTS = [
  { id: "Inter", label: "Inter", stack: "'Inter', system-ui, sans-serif", kind: "sans" },
  { id: "IBM Plex Sans", label: "IBM Plex Sans", stack: "'IBM Plex Sans', system-ui, sans-serif", kind: "sans" },
  { id: "Source Serif 4", label: "Source Serif 4", stack: "'Source Serif 4', Georgia, serif", kind: "serif" },
  { id: "EB Garamond", label: "EB Garamond", stack: "'EB Garamond', Garamond, serif", kind: "serif" },
  { id: "JetBrains Mono", label: "JetBrains Mono", stack: "'JetBrains Mono', ui-monospace, monospace", kind: "mono" },
  { id: "IBM Plex Mono", label: "IBM Plex Mono", stack: "'IBM Plex Mono', ui-monospace, monospace", kind: "mono" },
  { id: "System Sans", label: "System Sans", stack: "system-ui, -apple-system, 'Segoe UI', sans-serif", kind: "sans" },
  { id: "System Serif", label: "System Serif", stack: "Georgia, 'Times New Roman', serif", kind: "serif" },
  { id: "System Mono", label: "System Mono", stack: "ui-monospace, SFMono-Regular, Menlo, monospace", kind: "mono" },
] as const;

export function fontStack(id: string): string {
  return FONTS.find((f) => f.id === id)?.stack ?? `'${id}', system-ui, sans-serif`;
}

/**
 * Stylesheet slug for a webfont family, or null for system stacks that need no
 * download. Each family has its own sheet because Paged.js preloads every
 * `@font-face` a document declares before it can lay out a page.
 */
export function fontSlug(id: string): string | null {
  const font = FONTS.find((f) => f.id === id);
  if (!font || font.id.startsWith("System")) return null;
  return font.id.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

export interface FontPairing {
  id: string;
  label: string;
  description: string;
  body: string;
  heading: string;
  mono: string;
}

export const FONT_PAIRINGS: FontPairing[] = [
  {
    id: "modern",
    label: "Modern",
    description: "Inter throughout — neutral and screen-native.",
    body: "Inter",
    heading: "Inter",
    mono: "JetBrains Mono",
  },
  {
    id: "editorial",
    label: "Editorial",
    description: "Serif body, sans headings. Long-form reports.",
    body: "Source Serif 4",
    heading: "Inter",
    mono: "IBM Plex Mono",
  },
  {
    id: "classic",
    label: "Classic",
    description: "Garamond throughout — book-like and quiet.",
    body: "EB Garamond",
    heading: "EB Garamond",
    mono: "IBM Plex Mono",
  },
  {
    id: "technical",
    label: "Technical",
    description: "Plex Sans and Plex Mono. Specs and runbooks.",
    body: "IBM Plex Sans",
    heading: "IBM Plex Sans",
    mono: "IBM Plex Mono",
  },
  {
    id: "report",
    label: "Report",
    description: "Serif body with Plex Sans headings.",
    body: "Source Serif 4",
    heading: "IBM Plex Sans",
    mono: "JetBrains Mono",
  },
  {
    id: "system",
    label: "System",
    description: "No webfonts — fastest, always offline.",
    body: "System Sans",
    heading: "System Sans",
    mono: "System Mono",
  },
];

/** Page dimensions in millimetres, portrait. */
export const PAGE_SIZES: Record<PageSize, { width: number; height: number }> = {
  Letter: { width: 215.9, height: 279.4 },
  A4: { width: 210, height: 297 },
  Legal: { width: 215.9, height: 355.6 },
};

export function pageDimensions(size: PageSize, orientation: Orientation) {
  const { width, height } = PAGE_SIZES[size];
  return orientation === "landscape"
    ? { width: height, height: width }
    : { width, height };
}

export const ELEMENT_KEYS: { key: ElementKey; label: string }[] = [
  { key: "h1", label: "Heading 1" },
  { key: "h2", label: "Heading 2" },
  { key: "h3", label: "Heading 3" },
  { key: "h4", label: "Heading 4" },
  { key: "h5", label: "Heading 5" },
  { key: "h6", label: "Heading 6" },
  { key: "body", label: "Body text" },
  { key: "list", label: "Lists" },
  { key: "blockquote", label: "Blockquote" },
  { key: "code", label: "Code" },
  { key: "table", label: "Table" },
  { key: "caption", label: "Caption" },
];

export const ACCENT_SWATCHES = [
  "#0f766e",
  "#1d4ed8",
  "#7c3aed",
  "#be123c",
  "#b45309",
  "#15803d",
  "#0f172a",
  "#525252",
];

export function defaultSettings(): DocSettings {
  return {
    page: {
      size: "Letter",
      orientation: "portrait",
      // "Narrow" preset — matches MARGIN_PRESETS in the layout panel.
      margin: { top: 12, right: 12, bottom: 12, left: 12 },
    },
    type: {
      preset: "technical",
      bodyFont: "IBM Plex Sans",
      headingFont: "IBM Plex Sans",
      monoFont: "IBM Plex Mono",
      baseSize: 11,
      baseLineHeight: 1.6,
      textColor: "#1c1917",
      accent: "#0f766e",
      elements: {
        h1: { size: 26, weight: 600, spaceBefore: 0, spaceAfter: 12 },
        h2: { size: 19, weight: 600, spaceBefore: 22, spaceAfter: 8 },
        h3: { size: 15, weight: 600, spaceBefore: 18, spaceAfter: 6 },
        h4: { size: 12, weight: 600, spaceBefore: 14, spaceAfter: 4 },
        h5: { size: 11, weight: 600, spaceBefore: 12, spaceAfter: 4 },
        h6: { size: 10, weight: 600, spaceBefore: 12, spaceAfter: 4, uppercase: true, letterSpacing: 0.6 },
      },
    },
    header: {
      enabled: false,
      skipFirst: true,
      left: "",
      center: "",
      right: "",
      size: 8,
      color: "#78716c",
      rule: false,
    },
    footer: {
      enabled: true,
      skipFirst: true,
      left: "{title}",
      center: "",
      right: "Page {page} of {pages}",
      size: 8,
      color: "#78716c",
      rule: false,
    },
    logo: { src: null, height: 8, alt: "" },
    cover: {
      enabled: false,
      title: "{title}",
      subtitle: "{subtitle}",
      meta: "{author} · {date}",
      logo: true,
      align: "left",
    },
    breaks: {
      keepTables: false,
      keepCharts: true,
      keepHeadings: true,
      repeatTableHeaders: true,
      orphans: 2,
      widows: 2,
    },
    customCss: "",
  };
}

type Plain = Record<string, unknown>;

function isPlainObject(v: unknown): v is Plain {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * Deep-merges stored settings onto the defaults. Unknown keys are dropped on
 * read but preserved on write (see `frontmatter.ts`), so hand-edited files keep
 * whatever the app does not understand yet.
 */
export function mergeSettings(raw: unknown): DocSettings {
  const base = defaultSettings() as unknown as Plain;
  if (!isPlainObject(raw)) return base as unknown as DocSettings;
  return deepMerge(base, raw) as unknown as DocSettings;
}

function deepMerge(base: Plain, patch: Plain): Plain {
  const out: Plain = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    const current = out[key];
    if (isPlainObject(current) && isPlainObject(value)) {
      out[key] = deepMerge(current, value);
    } else if (key in base || isPlainObject(current)) {
      out[key] = value;
    } else {
      out[key] = value;
    }
  }
  return out;
}

/** Immutably applies a patch to settings. */
export function patchSettings(
  settings: DocSettings,
  patch: Record<string, unknown>
): DocSettings {
  return deepMerge(
    settings as unknown as Plain,
    patch
  ) as unknown as DocSettings;
}
