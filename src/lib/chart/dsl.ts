import { load as yamlLoad, dump as yamlDump } from "js-yaml";

export const CHART_TYPES = ["bar", "line", "area", "pie", "scatter"] as const;
export type ChartType = (typeof CHART_TYPES)[number];

export interface ChartSeries {
  name: string;
  data: (number | null)[];
  /** Scatter only: explicit x/y pairs. */
  points?: [number, number][];
  color?: string;
}

export interface ChartOptions {
  height: number;
  showGrid: boolean;
  showLegend: boolean;
  showValues: boolean;
  stacked: boolean;
  horizontal: boolean;
  smooth: boolean;
  donut: boolean;
  xLabel: string;
  yLabel: string;
  yMin: number | null;
  yMax: number | null;
  colors: string[] | null;
}

export interface ChartSpec {
  type: ChartType;
  title: string;
  caption: string;
  labels: string[];
  series: ChartSeries[];
  options: ChartOptions;
  /** Keys the app does not understand, echoed back on serialize. */
  extra: Record<string, unknown>;
  /** How the source expressed its data, so serializing keeps the same shape. */
  sourceForm: "map" | "series" | "seriesMap";
}

export const DEFAULT_OPTIONS: ChartOptions = {
  height: 300,
  showGrid: true,
  showLegend: true,
  showValues: false,
  stacked: false,
  horizontal: false,
  smooth: false,
  donut: false,
  xLabel: "",
  yLabel: "",
  yMin: null,
  yMax: null,
  colors: null,
};

const KNOWN_KEYS = new Set([
  "type",
  "title",
  "caption",
  "labels",
  "data",
  "series",
  "options",
]);

function toNumber(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v.replace(/[, ]/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function emptySpec(type: ChartType = "bar"): ChartSpec {
  return {
    type,
    title: "",
    caption: "",
    labels: ["Q1", "Q2", "Q3", "Q4"],
    series: [{ name: "Series 1", data: [120, 145, 180, 210] }],
    options: { ...DEFAULT_OPTIONS },
    extra: {},
    sourceForm: "map",
  };
}

export interface ParseResult {
  spec: ChartSpec | null;
  error: string | null;
}

/** Parses the YAML body of a ```chart fence. */
export function parseChart(source: string): ParseResult {
  let doc: unknown;
  try {
    doc = yamlLoad(source);
  } catch (err) {
    return { spec: null, error: (err as Error).message.split("\n")[0] };
  }
  if (!isPlainObject(doc)) {
    return { spec: null, error: "Chart block must be a YAML mapping." };
  }

  const rawType = String(doc.type ?? "bar").toLowerCase();
  const type = (CHART_TYPES as readonly string[]).includes(rawType)
    ? (rawType as ChartType)
    : "bar";

  let labels: string[] = Array.isArray(doc.labels)
    ? doc.labels.map((l) => String(l))
    : [];
  let series: ChartSeries[] = [];
  let sourceForm: ChartSpec["sourceForm"] = "series";

  if (isPlainObject(doc.data)) {
    // Shorthand: `data: {Q1: 120, Q2: 145}`
    const entries = Object.entries(doc.data);
    labels = entries.map(([k]) => k);
    series = [
      {
        name: String(doc.title ?? "Series 1") || "Series 1",
        data: entries.map(([, v]) => toNumber(v)),
      },
    ];
    sourceForm = "map";
  } else if (Array.isArray(doc.data)) {
    series = [{ name: "Series 1", data: doc.data.map(toNumber) }];
    sourceForm = "series";
  }

  if (Array.isArray(doc.series)) {
    series = doc.series.map((entry, i) => normalizeSeries(entry, i));
    sourceForm = "series";
  } else if (isPlainObject(doc.series)) {
    // `series: {Revenue: [1,2,3], Cost: [4,5,6]}`
    series = Object.entries(doc.series).map(([name, values]) => ({
      name,
      data: Array.isArray(values) ? values.map(toNumber) : [],
    }));
    sourceForm = "seriesMap";
  }

  if (series.length === 0) {
    series = [{ name: "Series 1", data: [] }];
  }

  if (labels.length === 0) {
    const longest = Math.max(...series.map((s) => s.data.length), 0);
    labels = Array.from({ length: longest }, (_, i) => String(i + 1));
  }

  const options: ChartOptions = { ...DEFAULT_OPTIONS };
  if (isPlainObject(doc.options)) {
    for (const [key, value] of Object.entries(doc.options)) {
      if (!(key in options)) continue;
      const k = key as keyof ChartOptions;
      const current = DEFAULT_OPTIONS[k];
      if (typeof current === "boolean") {
        (options[k] as boolean) = Boolean(value);
      } else if (typeof current === "number") {
        const n = toNumber(value);
        if (n !== null) (options[k] as number) = n;
      } else if (typeof current === "string") {
        (options[k] as string) = String(value);
      } else if (k === "colors") {
        options.colors = Array.isArray(value) ? value.map(String) : null;
      } else if (k === "yMin" || k === "yMax") {
        options[k] = toNumber(value);
      }
    }
    // yMin/yMax default to null, so the numeric branch above skips them.
    options.yMin = toNumber(doc.options.yMin);
    options.yMax = toNumber(doc.options.yMax);
  }

  const extra: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(doc)) {
    if (!KNOWN_KEYS.has(key)) extra[key] = value;
  }

  return {
    spec: {
      type,
      title: doc.title === undefined ? "" : String(doc.title),
      caption: doc.caption === undefined ? "" : String(doc.caption),
      labels,
      series,
      options,
      extra,
      sourceForm,
    },
    error: null,
  };
}

function normalizeSeries(entry: unknown, index: number): ChartSeries {
  if (Array.isArray(entry)) {
    return { name: `Series ${index + 1}`, data: entry.map(toNumber) };
  }
  if (!isPlainObject(entry)) {
    return { name: `Series ${index + 1}`, data: [] };
  }
  const points = Array.isArray(entry.points)
    ? (entry.points
        .map((p) =>
          Array.isArray(p) ? [toNumber(p[0]), toNumber(p[1])] : null
        )
        .filter(
          (p): p is [number, number] =>
            p !== null && p[0] !== null && p[1] !== null
        ) as [number, number][])
    : undefined;
  return {
    name: String(entry.name ?? `Series ${index + 1}`),
    data: Array.isArray(entry.data) ? entry.data.map(toNumber) : [],
    ...(points && points.length ? { points } : {}),
    ...(entry.color ? { color: String(entry.color) } : {}),
  };
}

/**
 * Serializes a spec back to the YAML body of a chart fence. Unknown keys are
 * restored and the original data shape is preserved, so a GUI edit does not
 * reformat a hand-written block beyond the values that actually changed.
 */
export function serializeChart(spec: ChartSpec): string {
  const out: Record<string, unknown> = { type: spec.type };
  if (spec.title) out.title = spec.title;

  const singleSeries = spec.series.length === 1;
  if (spec.sourceForm === "map" && singleSeries) {
    const map: Record<string, number | null> = {};
    spec.labels.forEach((label, i) => {
      map[label] = spec.series[0].data[i] ?? null;
    });
    out.data = map;
  } else if (spec.sourceForm === "seriesMap") {
    out.labels = spec.labels;
    const map: Record<string, (number | null)[]> = {};
    for (const s of spec.series) map[s.name] = s.data;
    out.series = map;
  } else {
    out.labels = spec.labels;
    out.series = spec.series.map((s) => {
      const entry: Record<string, unknown> = { name: s.name, data: s.data };
      if (s.points?.length) entry.points = s.points;
      if (s.color) entry.color = s.color;
      return entry;
    });
  }

  const options: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(spec.options)) {
    const k = key as keyof ChartOptions;
    if (JSON.stringify(value) !== JSON.stringify(DEFAULT_OPTIONS[k])) {
      options[key] = value;
    }
  }
  if (Object.keys(options).length > 0) out.options = options;
  if (spec.caption) out.caption = spec.caption;
  Object.assign(out, spec.extra);

  return yamlDump(out, { lineWidth: 100, noRefs: true, flowLevel: 2, quoteStyle: "double" })
    .trimEnd();
}

/**
 * Replaces an exact source range with new text. Chart ranges come from the
 * Markdown AST rather than a text scan, so a ```chart fence shown *inside*
 * another fence (documentation about the format) is never mistaken for a real
 * chart.
 */
export function replaceRange(
  source: string,
  start: number,
  end: number,
  text: string
): string {
  return source.slice(0, start) + text + source.slice(end);
}
