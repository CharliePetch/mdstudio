import type { ChartSpec, ChartSeries } from "./dsl";

export interface ChartTheme {
  accent: string;
  textColor: string;
  fontStack: string;
  monoStack: string;
}

const BASE_PALETTE = [
  "#b45309",
  "#1d4ed8",
  "#be123c",
  "#15803d",
  "#7c3aed",
  "#0891b2",
  "#a16207",
  "#4d7c0f",
];

const VIEW_WIDTH = 760;

function esc(text: string): string {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function palette(spec: ChartSpec, theme: ChartTheme): string[] {
  if (spec.options.colors?.length) return spec.options.colors;
  return [theme.accent, ...BASE_PALETTE];
}

function seriesColor(
  spec: ChartSpec,
  theme: ChartTheme,
  series: ChartSeries,
  index: number
): string {
  if (series.color) return series.color;
  const p = palette(spec, theme);
  return p[index % p.length];
}

function fmt(value: number): string {
  if (!Number.isFinite(value)) return "";
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return trim(value / 1_000_000_000) + "B";
  if (abs >= 1_000_000) return trim(value / 1_000_000) + "M";
  if (abs >= 10_000) return trim(value / 1000) + "k";
  if (Number.isInteger(value)) return String(value);
  return trim(value);
}

function trim(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** Rounded "nice" axis bounds and tick step. */
function niceScale(min: number, max: number, ticks = 5) {
  if (min === max) {
    if (min === 0) return { min: 0, max: 1, step: 0.25 };
    const pad = Math.abs(min) * 0.2;
    min -= pad;
    max += pad;
  }
  const range = max - min;
  const rawStep = range / ticks;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const stepMult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  const step = stepMult * mag;
  return {
    min: Math.floor(min / step) * step,
    max: Math.ceil(max / step) * step,
    step,
  };
}

/** Rough advance width; good enough to reserve gutters without a DOM. */
function textWidth(text: string, size: number): number {
  return text.length * size * 0.55;
}

interface Frame {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function renderChartSVG(spec: ChartSpec, theme: ChartTheme): string {
  const height = Math.max(140, Math.min(1200, spec.options.height || 300));
  const parts: string[] = [];
  const muted = "color-mix(in srgb, currentColor 55%, transparent)";
  const hairline = "color-mix(in srgb, currentColor 15%, transparent)";

  let top = 12;
  if (spec.title) top += 26;

  const legendItems = spec.series.filter((s) => s.name);
  const showLegend =
    spec.options.showLegend &&
    (spec.type === "pie" ? spec.labels.length > 1 : legendItems.length > 1);
  const legendHeight = showLegend ? 24 : 0;

  if (spec.title) {
    parts.push(
      `<text x="0" y="18" class="mds-chart-title" font-size="14" font-weight="600" fill="currentColor">${esc(
        spec.title
      )}</text>`
    );
  }

  const body =
    spec.type === "pie"
      ? renderPie(spec, theme, { top, height, legendHeight })
      : renderCartesian(spec, theme, { top, height, legendHeight, muted, hairline });

  parts.push(body.markup);

  if (showLegend) {
    parts.push(
      renderLegend(body.legend, height - legendHeight + 14)
    );
  }

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW_WIDTH} ${height}"`,
    ` width="100%" height="${height}" role="img"`,
    spec.title ? ` aria-label="${esc(spec.title)}"` : ` aria-label="Chart"`,
    ` style="font-family:${theme.fontStack};color:${theme.textColor};overflow:visible">`,
    parts.join(""),
    `</svg>`,
  ].join("");

  return svg;
}

interface LegendEntry {
  label: string;
  color: string;
}

function renderLegend(entries: LegendEntry[], y: number): string {
  if (entries.length === 0) return "";
  const size = 10;
  let x = 0;
  const out: string[] = [];
  for (const entry of entries) {
    out.push(
      `<rect x="${x}" y="${y - 8}" width="9" height="9" rx="1.5" fill="${esc(
        entry.color
      )}"/>`,
      `<text x="${x + 14}" y="${y}" font-size="${size}" fill="currentColor" opacity="0.75">${esc(
        entry.label
      )}</text>`
    );
    x += 14 + textWidth(entry.label, size) + 18;
  }
  return out.join("");
}

function renderPie(
  spec: ChartSpec,
  theme: ChartTheme,
  ctx: { top: number; height: number; legendHeight: number }
): { markup: string; legend: LegendEntry[] } {
  const series = spec.series[0];
  const values = spec.labels.map((_, i) => Math.max(0, series?.data[i] ?? 0));
  const total = values.reduce((a, b) => a + b, 0);
  const legend: LegendEntry[] = spec.labels.map((label, i) => ({
    label,
    color: palette(spec, theme)[i % palette(spec, theme).length],
  }));

  if (total <= 0) {
    return { markup: emptyState(ctx.height), legend };
  }

  const available = ctx.height - ctx.top - ctx.legendHeight - 8;
  const radius = Math.max(20, Math.min(available / 2, 130));
  const cx = VIEW_WIDTH / 2;
  const cy = ctx.top + available / 2;
  const inner = spec.options.donut ? radius * 0.58 : 0;

  const out: string[] = [];
  let angle = -Math.PI / 2;
  values.forEach((value, i) => {
    if (value <= 0) return;
    const sweep = (value / total) * Math.PI * 2;
    const end = angle + sweep;
    const color = legend[i].color;
    out.push(
      `<path d="${arcPath(cx, cy, radius, inner, angle, end)}" fill="${esc(
        color
      )}" stroke="var(--mds-page-bg,#fff)" stroke-width="1.25"/>`
    );

    if (spec.options.showValues) {
      const mid = angle + sweep / 2;
      const lr = inner > 0 ? (radius + inner) / 2 : radius * 0.68;
      const lx = cx + Math.cos(mid) * lr;
      const ly = cy + Math.sin(mid) * lr;
      const pct = Math.round((value / total) * 100);
      if (pct >= 5) {
        out.push(
          `<text x="${lx.toFixed(1)}" y="${(ly + 3.5).toFixed(
            1
          )}" font-size="10" text-anchor="middle" fill="#fff" font-weight="600">${pct}%</text>`
        );
      }
    }
    angle = end;
  });

  if (spec.options.donut) {
    out.push(
      `<text x="${cx}" y="${cy + 2}" text-anchor="middle" font-size="15" font-weight="600" fill="currentColor">${esc(
        fmt(total)
      )}</text>`,
      `<text x="${cx}" y="${cy + 17}" text-anchor="middle" font-size="9" fill="currentColor" opacity="0.55">Total</text>`
    );
  }

  return { markup: out.join(""), legend };
}

function arcPath(
  cx: number,
  cy: number,
  r: number,
  inner: number,
  start: number,
  end: number
): string {
  const large = end - start > Math.PI ? 1 : 0;
  const x0 = cx + Math.cos(start) * r;
  const y0 = cy + Math.sin(start) * r;
  const x1 = cx + Math.cos(end) * r;
  const y1 = cy + Math.sin(end) * r;
  // A full circle cannot be expressed as a single arc.
  if (end - start >= Math.PI * 2 - 1e-6) {
    const half = start + Math.PI;
    const xh = cx + Math.cos(half) * r;
    const yh = cy + Math.sin(half) * r;
    const outer = `M ${x0} ${y0} A ${r} ${r} 0 1 1 ${xh} ${yh} A ${r} ${r} 0 1 1 ${x0} ${y0} Z`;
    if (inner <= 0) return outer;
    const ix0 = cx + Math.cos(start) * inner;
    const iy0 = cy + Math.sin(start) * inner;
    const ixh = cx + Math.cos(half) * inner;
    const iyh = cy + Math.sin(half) * inner;
    return `${outer} M ${ix0} ${iy0} A ${inner} ${inner} 0 1 0 ${ixh} ${iyh} A ${inner} ${inner} 0 1 0 ${ix0} ${iy0} Z`;
  }
  if (inner <= 0) {
    return `M ${cx} ${cy} L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(
      2
    )} ${y1.toFixed(2)} Z`;
  }
  const ix1 = cx + Math.cos(end) * inner;
  const iy1 = cy + Math.sin(end) * inner;
  const ix0 = cx + Math.cos(start) * inner;
  const iy0 = cy + Math.sin(start) * inner;
  return [
    `M ${x0.toFixed(2)} ${y0.toFixed(2)}`,
    `A ${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `L ${ix1.toFixed(2)} ${iy1.toFixed(2)}`,
    `A ${inner} ${inner} 0 ${large} 0 ${ix0.toFixed(2)} ${iy0.toFixed(2)}`,
    "Z",
  ].join(" ");
}

function emptyState(height: number): string {
  return `<text x="${VIEW_WIDTH / 2}" y="${
    height / 2
  }" text-anchor="middle" font-size="12" fill="currentColor" opacity="0.5">No data</text>`;
}

function renderCartesian(
  spec: ChartSpec,
  theme: ChartTheme,
  ctx: {
    top: number;
    height: number;
    legendHeight: number;
    muted: string;
    hairline: string;
  }
): { markup: string; legend: LegendEntry[] } {
  const legend: LegendEntry[] = spec.series.map((s, i) => ({
    label: s.name,
    color: seriesColor(spec, theme, s, i),
  }));

  const isScatter = spec.type === "scatter";
  const usePoints = isScatter && spec.series.some((s) => s.points?.length);
  const horizontal = spec.options.horizontal && spec.type === "bar";
  const stacked = spec.options.stacked && (spec.type === "bar" || spec.type === "area");

  // ---- value range -------------------------------------------------------
  let vMin = 0;
  let vMax = 0;
  if (usePoints) {
    const ys = spec.series.flatMap((s) => (s.points ?? []).map((p) => p[1]));
    vMin = Math.min(0, ...ys);
    vMax = Math.max(...ys, 0);
  } else if (stacked) {
    spec.labels.forEach((_, i) => {
      let pos = 0;
      let neg = 0;
      for (const s of spec.series) {
        const v = s.data[i] ?? 0;
        if (v >= 0) pos += v;
        else neg += v;
      }
      vMax = Math.max(vMax, pos);
      vMin = Math.min(vMin, neg);
    });
  } else {
    const all = spec.series.flatMap((s) =>
      s.data.filter((v): v is number => typeof v === "number")
    );
    vMin = Math.min(0, ...all);
    vMax = Math.max(...all, 0);
    if (all.length === 0) return { markup: emptyState(ctx.height), legend };
    if (spec.type === "line" || spec.type === "scatter") {
      vMin = Math.min(...all);
      vMax = Math.max(...all);
      if (vMin > 0) vMin = Math.min(vMin, vMin - (vMax - vMin) * 0.15);
    }
  }
  if (spec.options.yMin !== null) vMin = spec.options.yMin;
  if (spec.options.yMax !== null) vMax = spec.options.yMax;

  const scale = niceScale(vMin, vMax);
  if (spec.options.yMin !== null) scale.min = spec.options.yMin;
  if (spec.options.yMax !== null) scale.max = spec.options.yMax;

  const tickValues: number[] = [];
  for (let v = scale.min; v <= scale.max + scale.step / 1000; v += scale.step) {
    tickValues.push(Math.round(v * 1e6) / 1e6);
  }

  // ---- frame -------------------------------------------------------------
  const tickLabelWidth = Math.max(
    ...tickValues.map((v) => textWidth(fmt(v), 10)),
    12
  );
  const categoryLabels = spec.labels;
  const longestCategory = Math.max(
    ...categoryLabels.map((l) => textWidth(l, 10)),
    0
  );

  const gutterLeft = horizontal
    ? Math.min(160, longestCategory + 14)
    : tickLabelWidth + 12 + (spec.options.yLabel ? 16 : 0);
  const gutterRight = 8;
  const xLabelSlots = horizontal ? tickValues.length : categoryLabels.length;
  const slotWidth =
    (VIEW_WIDTH - gutterLeft - gutterRight) / Math.max(1, xLabelSlots);
  const rotate = !horizontal && longestCategory > slotWidth * 0.95;
  const bottomLabels = rotate
    ? Math.min(70, longestCategory * 0.72 + 14)
    : 20;
  const gutterBottom =
    bottomLabels + (spec.options.xLabel ? 16 : 0) + ctx.legendHeight;

  const frame: Frame = {
    x: gutterLeft,
    y: ctx.top,
    w: VIEW_WIDTH - gutterLeft - gutterRight,
    h: Math.max(40, ctx.height - ctx.top - gutterBottom),
  };

  const valueToPx = (v: number) => {
    const t = (v - scale.min) / (scale.max - scale.min || 1);
    return horizontal ? frame.x + t * frame.w : frame.y + (1 - t) * frame.h;
  };

  const out: string[] = [];

  // ---- grid + value axis -------------------------------------------------
  for (const v of tickValues) {
    const p = valueToPx(v);
    if (horizontal) {
      if (spec.options.showGrid) {
        out.push(
          `<line x1="${p.toFixed(1)}" y1="${frame.y}" x2="${p.toFixed(1)}" y2="${
            frame.y + frame.h
          }" stroke="${ctx.hairline}" stroke-width="1"/>`
        );
      }
      out.push(
        `<text x="${p.toFixed(1)}" y="${
          frame.y + frame.h + 14
        }" font-size="10" text-anchor="middle" fill="currentColor" opacity="0.55">${esc(
          fmt(v)
        )}</text>`
      );
    } else {
      if (spec.options.showGrid) {
        out.push(
          `<line x1="${frame.x}" y1="${p.toFixed(1)}" x2="${
            frame.x + frame.w
          }" y2="${p.toFixed(1)}" stroke="${ctx.hairline}" stroke-width="1"/>`
        );
      }
      out.push(
        `<text x="${frame.x - 8}" y="${(p + 3.5).toFixed(
          1
        )}" font-size="10" text-anchor="end" fill="currentColor" opacity="0.55">${esc(
          fmt(v)
        )}</text>`
      );
    }
  }

  // Zero line, when the range straddles it.
  if (scale.min < 0 && scale.max > 0) {
    const z = valueToPx(0);
    out.push(
      horizontal
        ? `<line x1="${z.toFixed(1)}" y1="${frame.y}" x2="${z.toFixed(1)}" y2="${
            frame.y + frame.h
          }" stroke="${ctx.muted}" stroke-width="1"/>`
        : `<line x1="${frame.x}" y1="${z.toFixed(1)}" x2="${
            frame.x + frame.w
          }" y2="${z.toFixed(1)}" stroke="${ctx.muted}" stroke-width="1"/>`
    );
  }

  // ---- category axis -----------------------------------------------------
  const band = horizontal
    ? frame.h / Math.max(1, categoryLabels.length)
    : frame.w / Math.max(1, categoryLabels.length);

  if (!usePoints) {
    categoryLabels.forEach((label, i) => {
      if (horizontal) {
        const y = frame.y + band * (i + 0.5);
        out.push(
          `<text x="${frame.x - 8}" y="${(y + 3.5).toFixed(
            1
          )}" font-size="10" text-anchor="end" fill="currentColor" opacity="0.7">${esc(
            label
          )}</text>`
        );
      } else {
        const x = frame.x + band * (i + 0.5);
        const y = frame.y + frame.h + 14;
        out.push(
          rotate
            ? `<text x="${x.toFixed(1)}" y="${y}" font-size="10" text-anchor="end" fill="currentColor" opacity="0.7" transform="rotate(-40 ${x.toFixed(
                1
              )} ${y})">${esc(label)}</text>`
            : `<text x="${x.toFixed(
                1
              )}" y="${y}" font-size="10" text-anchor="middle" fill="currentColor" opacity="0.7">${esc(
                label
              )}</text>`
        );
      }
    });
  }

  // Axis lines.
  out.push(
    `<line x1="${frame.x}" y1="${frame.y + frame.h}" x2="${
      frame.x + frame.w
    }" y2="${frame.y + frame.h}" stroke="${ctx.muted}" stroke-width="1"/>`
  );

  if (spec.options.yLabel) {
    const cy = frame.y + frame.h / 2;
    out.push(
      `<text x="10" y="${cy}" font-size="10" text-anchor="middle" fill="currentColor" opacity="0.6" transform="rotate(-90 10 ${cy})">${esc(
        spec.options.yLabel
      )}</text>`
    );
  }
  if (spec.options.xLabel) {
    out.push(
      `<text x="${frame.x + frame.w / 2}" y="${
        frame.y + frame.h + bottomLabels + 12
      }" font-size="10" text-anchor="middle" fill="currentColor" opacity="0.6">${esc(
        spec.options.xLabel
      )}</text>`
    );
  }

  // ---- marks -------------------------------------------------------------
  if (spec.type === "bar") {
    out.push(
      renderBars(spec, legend, frame, band, valueToPx, {
        horizontal,
        stacked,
        zero: valueToPx(Math.max(scale.min, Math.min(0, scale.max))),
      })
    );
  } else if (spec.type === "scatter") {
    out.push(
      renderScatter(spec, legend, frame, band, valueToPx, scale, usePoints)
    );
  } else {
    out.push(
      renderLines(spec, legend, frame, band, valueToPx, {
        area: spec.type === "area",
        smooth: spec.options.smooth,
        stacked,
        showValues: spec.options.showValues,
        baseline: valueToPx(Math.max(scale.min, Math.min(0, scale.max))),
      })
    );
  }

  return { markup: out.join(""), legend };
}

function renderBars(
  spec: ChartSpec,
  legend: LegendEntry[],
  frame: Frame,
  band: number,
  valueToPx: (v: number) => number,
  opts: { horizontal: boolean; stacked: boolean; zero: number }
): string {
  const out: string[] = [];
  const count = opts.stacked ? 1 : spec.series.length;
  const groupPad = Math.min(band * 0.22, 14);
  const inner = (band - groupPad) / count;
  const barSize = Math.max(2, inner * (opts.stacked ? 1 : 0.86));

  spec.labels.forEach((_, i) => {
    let posOffset = 0;
    let negOffset = 0;
    spec.series.forEach((s, si) => {
      const value = s.data[i];
      if (typeof value !== "number") return;
      const color = legend[si].color;

      if (opts.stacked) {
        const base = value >= 0 ? posOffset : negOffset;
        const end = base + value;
        const p0 = valueToPx(base);
        const p1 = valueToPx(end);
        if (value >= 0) posOffset = end;
        else negOffset = end;
        out.push(
          barRect(frame, band, i, groupPad, barSize, 0, 1, p0, p1, color, opts.horizontal)
        );
      } else {
        const p0 = opts.zero;
        const p1 = valueToPx(value);
        out.push(
          barRect(frame, band, i, groupPad, barSize, si, count, p0, p1, color, opts.horizontal)
        );
        if (spec.options.showValues) {
          const center =
            (opts.horizontal ? frame.y : frame.x) +
            band * i +
            groupPad / 2 +
            inner * si +
            inner / 2;
          out.push(
            opts.horizontal
              ? `<text x="${(p1 + (value >= 0 ? 5 : -5)).toFixed(1)}" y="${(
                  center + 3.5
                ).toFixed(1)}" font-size="9.5" text-anchor="${
                  value >= 0 ? "start" : "end"
                }" fill="currentColor" opacity="0.75">${esc(fmt(value))}</text>`
              : `<text x="${center.toFixed(1)}" y="${(
                  p1 + (value >= 0 ? -5 : 12)
                ).toFixed(
                  1
                )}" font-size="9.5" text-anchor="middle" fill="currentColor" opacity="0.75">${esc(
                  fmt(value)
                )}</text>`
          );
        }
      }
    });
  });
  return out.join("");
}

function barRect(
  frame: Frame,
  band: number,
  i: number,
  groupPad: number,
  barSize: number,
  si: number,
  count: number,
  p0: number,
  p1: number,
  color: string,
  horizontal: boolean
): string {
  const inner = (band - groupPad) / count;
  const offset = band * i + groupPad / 2 + inner * si + (inner - barSize) / 2;
  const lo = Math.min(p0, p1);
  const len = Math.max(1, Math.abs(p1 - p0));
  if (horizontal) {
    return `<rect x="${lo.toFixed(1)}" y="${(frame.y + offset).toFixed(
      1
    )}" width="${len.toFixed(1)}" height="${barSize.toFixed(
      1
    )}" fill="${esc(color)}" rx="1.5"/>`;
  }
  return `<rect x="${(frame.x + offset).toFixed(1)}" y="${lo.toFixed(
    1
  )}" width="${barSize.toFixed(1)}" height="${len.toFixed(1)}" fill="${esc(
    color
  )}" rx="1.5"/>`;
}

function renderLines(
  spec: ChartSpec,
  legend: LegendEntry[],
  frame: Frame,
  band: number,
  valueToPx: (v: number) => number,
  opts: {
    area: boolean;
    smooth: boolean;
    stacked: boolean;
    showValues: boolean;
    baseline: number;
  }
): string {
  const out: string[] = [];
  const xAt = (i: number) =>
    spec.labels.length === 1
      ? frame.x + frame.w / 2
      : frame.x + band * (i + 0.5);

  const stackTotals = spec.labels.map(() => 0);

  spec.series.forEach((s, si) => {
    const color = legend[si].color;
    const points: [number, number][] = [];
    spec.labels.forEach((_, i) => {
      const raw = s.data[i];
      if (typeof raw !== "number") return;
      const value = opts.stacked ? (stackTotals[i] += raw) : raw;
      points.push([xAt(i), valueToPx(value)]);
    });
    if (points.length === 0) return;

    const d = opts.smooth ? smoothPath(points) : linePath(points);

    if (opts.area) {
      const areaD = `${d} L ${points[points.length - 1][0].toFixed(1)} ${
        opts.baseline
      } L ${points[0][0].toFixed(1)} ${opts.baseline} Z`;
      out.push(
        `<path d="${areaD}" fill="${esc(color)}" fill-opacity="${
          spec.series.length > 1 ? 0.18 : 0.12
        }"/>`
      );
    }

    out.push(
      `<path d="${d}" fill="none" stroke="${esc(
        color
      )}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>`
    );

    if (points.length <= 40) {
      for (const [px, py] of points) {
        out.push(
          `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(
            1
          )}" r="2.6" fill="var(--mds-page-bg,#fff)" stroke="${esc(
            color
          )}" stroke-width="1.6"/>`
        );
      }
    }

    if (opts.showValues) {
      spec.labels.forEach((_, i) => {
        const raw = s.data[i];
        if (typeof raw !== "number") return;
        out.push(
          `<text x="${xAt(i).toFixed(1)}" y="${(
            valueToPx(opts.stacked ? stackTotals[i] : raw) - 8
          ).toFixed(
            1
          )}" font-size="9.5" text-anchor="middle" fill="currentColor" opacity="0.75">${esc(
            fmt(raw)
          )}</text>`
        );
      });
    }
  });
  return out.join("");
}

function linePath(points: [number, number][]): string {
  return points
    .map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`)
    .join(" ");
}

/** Catmull-Rom converted to cubic beziers, clamped so it never overshoots wildly. */
function smoothPath(points: [number, number][]): string {
  if (points.length < 3) return linePath(points);
  const d: string[] = [`M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d.push(
      `C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(
        1
      )}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
    );
  }
  return d.join(" ");
}

function renderScatter(
  spec: ChartSpec,
  legend: LegendEntry[],
  frame: Frame,
  band: number,
  valueToPx: (v: number) => number,
  scale: { min: number; max: number },
  usePoints: boolean
): string {
  const out: string[] = [];
  if (usePoints) {
    const xs = spec.series.flatMap((s) => (s.points ?? []).map((p) => p[0]));
    const xMin = Math.min(...xs);
    const xMax = Math.max(...xs);
    const xToPx = (x: number) =>
      frame.x + ((x - xMin) / (xMax - xMin || 1)) * frame.w;

    // x tick labels for the numeric axis
    const xs5 = niceScale(xMin, xMax);
    for (let v = xs5.min; v <= xs5.max + xs5.step / 1000; v += xs5.step) {
      if (v < xMin || v > xMax) continue;
      out.push(
        `<text x="${xToPx(v).toFixed(1)}" y="${
          frame.y + frame.h + 14
        }" font-size="10" text-anchor="middle" fill="currentColor" opacity="0.55">${esc(
          fmt(v)
        )}</text>`
      );
    }

    spec.series.forEach((s, si) => {
      const color = legend[si].color;
      for (const [x, y] of s.points ?? []) {
        if (y < scale.min || y > scale.max) continue;
        out.push(
          `<circle cx="${xToPx(x).toFixed(1)}" cy="${valueToPx(y).toFixed(
            1
          )}" r="3.4" fill="${esc(color)}" fill-opacity="0.75"/>`
        );
      }
    });
    return out.join("");
  }

  spec.series.forEach((s, si) => {
    const color = legend[si].color;
    spec.labels.forEach((_, i) => {
      const value = s.data[i];
      if (typeof value !== "number") return;
      out.push(
        `<circle cx="${(frame.x + band * (i + 0.5)).toFixed(
          1
        )}" cy="${valueToPx(value).toFixed(1)}" r="3.4" fill="${esc(
          color
        )}" fill-opacity="0.75"/>`
      );
    });
  });
  return out.join("");
}
