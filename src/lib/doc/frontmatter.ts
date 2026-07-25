import { load as yamlLoad, dump as yamlDump } from "js-yaml";
import type { DocMeta, DocSettings } from "./types";
import { defaultSettings, mergeSettings } from "./settings";

export interface ParsedDoc {
  /** Everything before the body, verbatim (empty when there is no frontmatter). */
  raw: Record<string, unknown>;
  meta: DocMeta;
  settings: DocSettings;
  body: string;
  hadFrontmatter: boolean;
}

const FM_RE = /^﻿?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

export function parseDoc(source: string): ParsedDoc {
  const match = source.match(FM_RE);
  if (!match) {
    return {
      raw: {},
      meta: {},
      settings: defaultSettings(),
      body: source,
      hadFrontmatter: false,
    };
  }

  let raw: Record<string, unknown> = {};
  try {
    const loaded = yamlLoad(match[1]);
    if (loaded && typeof loaded === "object" && !Array.isArray(loaded)) {
      raw = loaded as Record<string, unknown>;
    }
  } catch {
    // Malformed YAML: treat the document as unstyled rather than blowing up the
    // editor mid-keystroke.
    raw = {};
  }

  const { mdstudio, mdv, ...meta } = raw;
  return {
    raw,
    meta: meta as DocMeta,
    // `mdv:` was the key before the app was renamed; still read, never written.
    settings: mergeSettings(mdstudio ?? mdv),
    body: source.slice(match[0].length),
    hadFrontmatter: true,
  };
}

type Plain = Record<string, unknown>;

function isPlainObject(v: unknown): v is Plain {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * Reduces settings to what differs from the defaults, so a document's
 * frontmatter stays short and readable instead of dumping 60 lines of YAML on
 * top of every file.
 */
function diff(value: Plain, base: Plain): Plain {
  const out: Plain = {};
  for (const [key, v] of Object.entries(value)) {
    const b = base[key];
    if (isPlainObject(v) && isPlainObject(b)) {
      const nested = diff(v, b);
      if (Object.keys(nested).length > 0) out[key] = nested;
    } else if (JSON.stringify(v) !== JSON.stringify(b)) {
      out[key] = v;
    }
  }
  return out;
}

/**
 * Rewrites the frontmatter of `source` with new settings and/or meta, keeping
 * the body byte-identical and preserving any frontmatter keys the app does not
 * know about.
 */
export function serializeDoc(
  source: string,
  next: { settings?: DocSettings; meta?: DocMeta }
): string {
  const parsed = parseDoc(source);
  const settings = next.settings ?? parsed.settings;
  const meta = next.meta ?? parsed.meta;

  // Unknown settings keys are carried over untouched.
  const stored = parsed.raw.mdstudio ?? parsed.raw.mdv;
  const previousSettings = isPlainObject(stored) ? stored : {};
  const known = diff(
    settings as unknown as Plain,
    defaultSettings() as unknown as Plain
  );
  const unknown = unknownKeys(previousSettings, settings as unknown as Plain);
  const mdstudio = mergeDeep(unknown, known);

  const record: Plain = { ...meta };
  for (const key of Object.keys(record)) {
    if (record[key] === "" || record[key] === undefined) delete record[key];
  }
  if (Object.keys(mdstudio).length > 0) record.mdstudio = mdstudio;

  if (Object.keys(record).length === 0) return parsed.body;

  const dumped = yamlDump(record, {
    lineWidth: 100,
    noRefs: true,
    quoteStyle: "double",
  });
  return `---\n${dumped}---\n\n${parsed.body.replace(/^\n+/, "")}`;
}

/** Keys present in `stored` that the settings schema has no slot for. */
function unknownKeys(stored: Plain, schema: Plain): Plain {
  const out: Plain = {};
  for (const [key, value] of Object.entries(stored)) {
    if (!(key in schema)) {
      out[key] = value;
    } else if (isPlainObject(value) && isPlainObject(schema[key])) {
      const nested = unknownKeys(value, schema[key] as Plain);
      if (Object.keys(nested).length > 0) out[key] = nested;
    }
  }
  return out;
}

function mergeDeep(a: Plain, b: Plain): Plain {
  const out: Plain = { ...a };
  for (const [key, value] of Object.entries(b)) {
    const current = out[key];
    out[key] =
      isPlainObject(current) && isPlainObject(value)
        ? mergeDeep(current, value)
        : value;
  }
  return out;
}

/** First `# heading` or frontmatter title, used to name documents in the list. */
export function inferTitle(source: string): string {
  const parsed = parseDoc(source);
  if (typeof parsed.meta.title === "string" && parsed.meta.title.trim()) {
    return parsed.meta.title.trim();
  }
  const heading = parsed.body.match(/^#{1,6}[ \t]+(.+)$/m);
  if (heading) return heading[1].replace(/[#*_`]/g, "").trim();
  const firstLine = parsed.body.split("\n").find((l) => l.trim().length > 0);
  return firstLine ? firstLine.slice(0, 60).trim() : "Untitled document";
}
