/** The document settings that live in `mdv:` frontmatter. */

export type PageSize = "Letter" | "A4" | "Legal";
export type Orientation = "portrait" | "landscape";

export interface Margins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface PageSettings {
  size: PageSize;
  orientation: Orientation;
  /** Millimetres. */
  margin: Margins;
}

export interface ElementStyle {
  size?: number;
  weight?: number;
  color?: string;
  lineHeight?: number;
  spaceBefore?: number;
  spaceAfter?: number;
  letterSpacing?: number;
  italic?: boolean;
  uppercase?: boolean;
  align?: "left" | "center" | "right" | "justify";
  borderColor?: string;
  background?: string;
}

export type ElementKey =
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "body"
  | "code"
  | "blockquote"
  | "table"
  | "caption"
  | "list";

export interface TypeSettings {
  /** Id of a font pairing preset; `custom` when the families are set by hand. */
  preset: string;
  bodyFont: string;
  headingFont: string;
  monoFont: string;
  /** Base body size in pt. */
  baseSize: number;
  baseLineHeight: number;
  textColor: string;
  accent: string;
  elements: Partial<Record<ElementKey, ElementStyle>>;
}

export type ZoneToken = string;

export interface HeaderFooterZones {
  left: ZoneToken;
  center: ZoneToken;
  right: ZoneToken;
}

export interface HeaderFooterSettings extends HeaderFooterZones {
  enabled: boolean;
  skipFirst: boolean;
  /** Point size for the running text. */
  size: number;
  color: string;
  /** Hairline rule between the running content and the page body. */
  rule: boolean;
}

export interface LogoSettings {
  /** Data URI (PNG/SVG) so the document stays self-contained. */
  src: string | null;
  /** Rendered height in millimetres. */
  height: number;
  alt: string;
}

export interface CoverSettings {
  enabled: boolean;
  title: string;
  subtitle: string;
  meta: string;
  logo: boolean;
  align: "left" | "center";
}

export interface BreakSettings {
  keepTables: boolean;
  keepCharts: boolean;
  keepHeadings: boolean;
  repeatTableHeaders: boolean;
  /** Minimum lines left behind / carried over at a page break. */
  orphans: number;
  widows: number;
}

export interface DocSettings {
  page: PageSettings;
  type: TypeSettings;
  header: HeaderFooterSettings;
  footer: HeaderFooterSettings;
  logo: LogoSettings;
  cover: CoverSettings;
  breaks: BreakSettings;
  /** E8 escape hatch — appended last so it wins. */
  customCss: string;
}

/** Frontmatter fields the header/footer tokens can reference. */
export interface DocMeta {
  title?: string;
  subtitle?: string;
  author?: string;
  date?: string;
  [key: string]: unknown;
}

export interface StoredDoc {
  id: string;
  title: string;
  markdown: string;
  createdAt: number;
  updatedAt: number;
}

export interface Snapshot {
  id: string;
  docId: string;
  markdown: string;
  createdAt: number;
  label: string;
}
