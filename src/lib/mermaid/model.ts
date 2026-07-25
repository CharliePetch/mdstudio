/**
 * A small, edit-preserving model of a Mermaid flowchart block.
 *
 * Mermaid re-runs its own auto-layout on every render, so node positions can
 * never be written back to the source. What the source *does* control is
 * direction, declaration order (which is what dagre ranks by), labels, shapes
 * and `style` lines — so those are what the GUI edits, and every operation here
 * rewrites only the lines it has to.
 */

export type Direction = "TD" | "LR" | "BT" | "RL";

export const DIRECTIONS: { value: Direction; label: string }[] = [
  { value: "TD", label: "Top → down" },
  { value: "LR", label: "Left → right" },
  { value: "BT", label: "Bottom → up" },
  { value: "RL", label: "Right → left" },
];

export type MermaidShape =
  | "rect"
  | "round"
  | "stadium"
  | "circle"
  | "rhombus"
  | "hexagon"
  | "subroutine"
  | "cylinder"
  | "parallelogram";

export const SHAPES: { value: MermaidShape; label: string }[] = [
  { value: "rect", label: "Rectangle" },
  { value: "round", label: "Rounded" },
  { value: "stadium", label: "Stadium" },
  { value: "circle", label: "Circle" },
  { value: "rhombus", label: "Diamond" },
  { value: "hexagon", label: "Hexagon" },
  { value: "subroutine", label: "Subroutine" },
  { value: "cylinder", label: "Database" },
  { value: "parallelogram", label: "Parallelogram" },
];

/** Longest opening delimiter first, so `((` wins over `(`. */
const DELIMS: { open: string; close: string; shape: MermaidShape }[] = [
  { open: "([", close: "])", shape: "stadium" },
  { open: "[[", close: "]]", shape: "subroutine" },
  { open: "[(", close: ")]", shape: "cylinder" },
  { open: "((", close: "))", shape: "circle" },
  { open: "{{", close: "}}", shape: "hexagon" },
  { open: "[/", close: "/]", shape: "parallelogram" },
  { open: "[", close: "]", shape: "rect" },
  { open: "(", close: ")", shape: "round" },
  { open: "{", close: "}", shape: "rhombus" },
];

const SHAPE_BY_KEY = new Map(DELIMS.map((d) => [d.shape, d]));

/** Lines that are directives rather than graph statements. */
const DIRECTIVE = /^\s*(style|classDef|class|click|linkStyle|subgraph|end|direction|%%)\b/i;
const HEADER = /^(\s*)(flowchart|graph)(\s+)(TB|TD|BT|RL|LR)?(.*)$/i;
/**
 * Hyphens are deliberately excluded: they belong to `-->` and `---` arrows, and
 * treating them as id characters turns every arrow into a phantom node.
 */
const IDENT = /[A-Za-z0-9_]/;

export interface MermaidNodeInfo {
  id: string;
  label: string;
  shape: MermaidShape;
  /** False when the node only ever appears as a bare edge endpoint. */
  defined: boolean;
  lineIndex: number;
}

export interface MermaidModel {
  /** Only flowcharts are editable; anything else renders but is left alone. */
  kind: "flowchart" | "other";
  diagramType: string;
  direction: Direction;
  nodes: MermaidNodeInfo[];
  styles: Record<string, Record<string, string>>;
  lines: string[];
}

interface Hit {
  id: string;
  start: number;
  end: number;
  label: string | null;
  shape: MermaidShape | null;
}

/** Finds node references in one statement line, in order of appearance. */
function scanLine(line: string): Hit[] {
  const hits: Hit[] = [];
  let i = 0;

  while (i < line.length) {
    // Edge labels (`-->|yes|`) and quoted text are not node ids.
    if (line[i] === "|") {
      const close = line.indexOf("|", i + 1);
      i = close === -1 ? line.length : close + 1;
      continue;
    }
    if (line[i] === '"') {
      const close = line.indexOf('"', i + 1);
      i = close === -1 ? line.length : close + 1;
      continue;
    }
    if (!IDENT.test(line[i])) {
      i += 1;
      continue;
    }

    const start = i;
    while (i < line.length && IDENT.test(line[i])) i += 1;
    const id = line.slice(start, i);

    // Arrow bodies like `--` or `==` are made of non-ident characters, so an
    // ident run here is always an id — unless it is purely an arrow length
    // marker such as the `x` in `--x`.
    const delim = DELIMS.find((d) => line.startsWith(d.open, i));
    if (!delim) {
      hits.push({ id, start, end: i, label: null, shape: null });
      continue;
    }

    const labelStart = i + delim.open.length;
    const closeAt = line.indexOf(delim.close, labelStart);
    if (closeAt === -1) {
      hits.push({ id, start, end: i, label: null, shape: null });
      continue;
    }

    const raw = line.slice(labelStart, closeAt);
    hits.push({
      id,
      start,
      end: closeAt + delim.close.length,
      label: unquote(raw),
      shape: delim.shape,
    });
    i = closeAt + delim.close.length;
  }

  return hits;
}

function unquote(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

/** Mermaid needs quotes around labels containing syntax characters. */
function quoteLabel(label: string): string {
  return /[[\]{}()<>|"#;]/.test(label) ? `"${label.replace(/"/g, "'")}"` : label;
}

export function parseMermaid(body: string): MermaidModel {
  const lines = body.split("\n");
  const first = lines.find((line) => line.trim().length > 0) ?? "";
  const headerMatch = first.match(HEADER);

  const model: MermaidModel = {
    kind: headerMatch ? "flowchart" : "other",
    diagramType: first.trim().split(/\s+/)[0] || "flowchart",
    direction: (headerMatch?.[4]?.toUpperCase() as Direction) || "TD",
    nodes: [],
    styles: {},
    lines,
  };
  if (model.direction === ("TB" as Direction)) model.direction = "TD";
  if (!headerMatch) return model;

  const seen = new Map<string, MermaidNodeInfo>();

  lines.forEach((line, lineIndex) => {
    const trimmed = line.trim();
    if (!trimmed) return;

    const styleMatch = trimmed.match(/^style\s+([A-Za-z0-9_]+)\s+(.*)$/i);
    if (styleMatch) {
      model.styles[styleMatch[1]] = parseStyleProps(styleMatch[2]);
      return;
    }
    if (DIRECTIVE.test(line) || line === first) return;

    for (const hit of scanLine(line)) {
      const existing = seen.get(hit.id);
      if (existing) {
        // A later definition wins over an earlier bare mention.
        if (hit.shape && !existing.defined) {
          existing.defined = true;
          existing.shape = hit.shape;
          existing.label = hit.label ?? existing.label;
          existing.lineIndex = lineIndex;
        }
        continue;
      }
      const node: MermaidNodeInfo = {
        id: hit.id,
        label: hit.label ?? hit.id,
        shape: hit.shape ?? "rect",
        defined: hit.shape !== null,
        lineIndex,
      };
      seen.set(hit.id, node);
      model.nodes.push(node);
    }
  });

  return model;
}

function parseStyleProps(text: string): Record<string, string> {
  const props: Record<string, string> = {};
  for (const part of text.split(",")) {
    const [key, ...rest] = part.split(":");
    if (!key || rest.length === 0) continue;
    props[key.trim()] = rest.join(":").trim();
  }
  return props;
}

function formatStyleProps(props: Record<string, string>): string {
  return Object.entries(props)
    .map(([key, value]) => `${key}:${value}`)
    .join(",");
}

/* ---- mutations --------------------------------------------------------- */

export function setDirection(body: string, direction: Direction): string {
  const lines = body.split("\n");
  const index = lines.findIndex((line) => line.trim().length > 0);
  if (index === -1) return body;
  const match = lines[index].match(HEADER);
  if (!match) return body;
  const [, indent, keyword, gap, , rest] = match;
  lines[index] = `${indent}${keyword}${gap || " "}${direction}${rest ?? ""}`;
  return lines.join("\n");
}

/**
 * Merges style properties for a node. A property set to null is removed, and
 * the `style` line disappears entirely once nothing is left on it.
 */
export function setNodeStyle(
  body: string,
  id: string,
  props: Record<string, string | null>
): string {
  const lines = body.split("\n");
  const index = lines.findIndex((line) =>
    new RegExp(`^\\s*style\\s+${escapeRe(id)}\\s`, "i").test(line)
  );

  const current =
    index === -1
      ? {}
      : parseStyleProps(
          lines[index].trim().replace(new RegExp(`^style\\s+${escapeRe(id)}\\s+`, "i"), "")
        );

  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === "") delete current[key];
    else current[key] = value;
  }

  const indent = detectIndent(lines);

  if (Object.keys(current).length === 0) {
    if (index === -1) return body;
    lines.splice(index, 1);
    return lines.join("\n");
  }

  const line = `${indent}style ${id} ${formatStyleProps(current)}`;
  if (index === -1) {
    while (lines.length > 0 && lines[lines.length - 1].trim() === "") lines.pop();
    lines.push(line);
  } else {
    lines[index] = line;
  }
  return lines.join("\n");
}

export function setNodeLabel(body: string, id: string, label: string): string {
  return rewriteNode(body, id, (hit, line) => {
    const shape = hit.shape ?? "rect";
    const delim = SHAPE_BY_KEY.get(shape)!;
    return (
      line.slice(0, hit.start) +
      `${id}${delim.open}${quoteLabel(label)}${delim.close}` +
      line.slice(hit.end)
    );
  });
}

export function setNodeShape(
  body: string,
  id: string,
  shape: MermaidShape
): string {
  return rewriteNode(body, id, (hit, line) => {
    const delim = SHAPE_BY_KEY.get(shape)!;
    const label = hit.label ?? id;
    return (
      line.slice(0, hit.start) +
      `${id}${delim.open}${quoteLabel(label)}${delim.close}` +
      line.slice(hit.end)
    );
  });
}

/**
 * Applies an edit at the node's definition site, creating one on the node's
 * first appearance if it has only ever been a bare edge endpoint.
 */
function rewriteNode(
  body: string,
  id: string,
  edit: (hit: Hit, line: string) => string
): string {
  const lines = body.split("\n");
  const first = lines.find((line) => line.trim().length > 0) ?? "";

  let fallback: { lineIndex: number; hit: Hit } | null = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim() || line === first || DIRECTIVE.test(line)) continue;
    for (const hit of scanLine(line)) {
      if (hit.id !== id) continue;
      if (hit.shape) {
        lines[i] = edit(hit, line);
        return lines.join("\n");
      }
      fallback ??= { lineIndex: i, hit };
    }
  }

  if (!fallback) return body;
  lines[fallback.lineIndex] = edit(fallback.hit, lines[fallback.lineIndex]);
  return lines.join("\n");
}

/**
 * Moves a node's statement relative to another node's. Dagre ranks siblings by
 * declaration order, so this is what "rearranging" actually means in Mermaid.
 */
export function moveNode(
  body: string,
  id: string,
  targetId: string,
  place: "before" | "after"
): string {
  if (id === targetId) return body;
  const lines = body.split("\n");
  const from = ownerLine(lines, id);
  const to = ownerLine(lines, targetId);
  if (from === -1 || to === -1 || from === to) return body;

  const [moved] = lines.splice(from, 1);
  // Removing the line shifts everything after it up by one.
  const adjusted = to > from ? to - 1 : to;
  lines.splice(place === "before" ? adjusted : adjusted + 1, 0, moved);
  return lines.join("\n");
}

/** The statement line that best "owns" a node: its definition, else its first mention. */
function ownerLine(lines: string[], id: string): number {
  const first = lines.find((line) => line.trim().length > 0) ?? "";
  let fallback = -1;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim() || line === first || DIRECTIVE.test(line)) continue;
    for (const hit of scanLine(line)) {
      if (hit.id !== id) continue;
      if (hit.shape) return i;
      if (fallback === -1) fallback = i;
    }
  }
  return fallback;
}

function detectIndent(lines: string[]): string {
  for (const line of lines.slice(1)) {
    const match = line.match(/^(\s+)\S/);
    if (match) return match[1];
  }
  return "    ";
}

function escapeRe(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Rebuilds the fenced block text for a new body. */
export function mermaidFenceText(body: string, indent: string): string {
  const lines = body.split("\n").map((line) => (line ? indent + line : line));
  return [`${indent}\`\`\`mermaid`, ...lines, `${indent}\`\`\``].join("\n");
}
