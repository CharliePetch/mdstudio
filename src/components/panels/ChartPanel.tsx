"use client";

import { useState } from "react";
import {
  CHART_TYPES,
  type ChartSpec,
  type ChartType,
} from "@/lib/chart/dsl";
import {
  Button,
  Field,
  NumberInput,
  PanelSection,
  TextInput,
  ToggleRow,
} from "@/components/ui/controls";
import { IconClose, IconPlus, IconTrash } from "@/components/ui/icons";

/** Splits a pasted CSV/TSV block into labels and numeric series. */
export function parseTabular(text: string): {
  labels: string[];
  series: { name: string; data: (number | null)[] }[];
} | null {
  const rows = text
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split(line.includes("\t") ? "\t" : ",").map((c) => c.trim()))
    .filter((cells) => cells.some((c) => c.length > 0));
  if (rows.length < 2) return null;

  const [head, ...body] = rows;
  const seriesNames = head.slice(1).map((name, i) => name || `Series ${i + 1}`);
  const labels = body.map((row) => row[0]);
  const series = seriesNames.map((name, col) => ({
    name,
    data: body.map((row) => {
      const raw = (row[col + 1] ?? "").replace(/[£$€,%\s]/g, "");
      const value = Number(raw);
      return Number.isFinite(value) && raw !== "" ? value : null;
    }),
  }));
  if (series.length === 0) return null;
  return { labels, series };
}

export default function ChartPanel({
  spec,
  onChange,
  onClose,
}: {
  spec: ChartSpec;
  onChange: (spec: ChartSpec) => void;
  onClose: () => void;
}) {
  const [pasting, setPasting] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteError, setPasteError] = useState<string | null>(null);

  const patch = (next: Partial<ChartSpec>) => onChange({ ...spec, ...next });
  const patchOptions = (next: Partial<ChartSpec["options"]>) =>
    onChange({ ...spec, options: { ...spec.options, ...next } });

  const setCell = (seriesIndex: number, rowIndex: number, raw: string) => {
    const value = raw.trim() === "" ? null : Number(raw);
    const series = spec.series.map((s, i) =>
      i === seriesIndex
        ? {
            ...s,
            data: spec.labels.map((_, r) =>
              r === rowIndex
                ? Number.isFinite(value as number)
                  ? (value as number)
                  : null
                : s.data[r] ?? null
            ),
          }
        : s
    );
    patch({ series });
  };

  const addRow = () =>
    patch({
      labels: [...spec.labels, `Item ${spec.labels.length + 1}`],
      series: spec.series.map((s) => ({ ...s, data: [...s.data, 0] })),
    });

  const removeRow = (index: number) =>
    patch({
      labels: spec.labels.filter((_, i) => i !== index),
      series: spec.series.map((s) => ({
        ...s,
        data: s.data.filter((_, i) => i !== index),
      })),
    });

  const addSeries = () =>
    patch({
      series: [
        ...spec.series,
        {
          name: `Series ${spec.series.length + 1}`,
          data: spec.labels.map(() => 0),
        },
      ],
      // A map-shaped source cannot hold more than one series.
      sourceForm: spec.sourceForm === "map" ? "series" : spec.sourceForm,
    });

  const removeSeries = (index: number) =>
    patch({ series: spec.series.filter((_, i) => i !== index) });

  const applyPaste = () => {
    const parsed = parseTabular(pasteText);
    if (!parsed) {
      setPasteError("Expected a header row plus at least one data row.");
      return;
    }
    setPasteError(null);
    setPasting(false);
    setPasteText("");
    patch({
      labels: parsed.labels,
      series: parsed.series,
      sourceForm: parsed.series.length === 1 ? spec.sourceForm : "series",
    });
  };

  const isPie = spec.type === "pie";

  return (
    <div>
      <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2.5">
        <h2 className="text-[13px] font-medium">Chart</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close chart editor"
          className="text-[var(--muted)] transition-colors hover:text-[var(--text)]"
        >
          <IconClose />
        </button>
      </div>

      <PanelSection title="Type">
        <div className="grid grid-cols-5 gap-1">
          {CHART_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => patch({ type: type as ChartType })}
              className={`rounded-md border py-1.5 text-[11.5px] capitalize transition-colors ${
                spec.type === type
                  ? "border-[var(--accent)] text-[var(--accent)]"
                  : "border-[var(--border)] text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </PanelSection>

      <PanelSection title="Labels">
        <Field label="Title">
          <TextInput
            value={spec.title}
            placeholder="Untitled chart"
            onChange={(event) => patch({ title: event.target.value })}
          />
        </Field>
        <Field label="Caption">
          <TextInput
            value={spec.caption}
            placeholder="Shown under the chart"
            onChange={(event) => patch({ caption: event.target.value })}
          />
        </Field>
        {!isPie ? (
          <div className="grid grid-cols-2 gap-2">
            <Field label="X axis">
              <TextInput
                value={spec.options.xLabel}
                onChange={(event) => patchOptions({ xLabel: event.target.value })}
              />
            </Field>
            <Field label="Y axis">
              <TextInput
                value={spec.options.yLabel}
                onChange={(event) => patchOptions({ yLabel: event.target.value })}
              />
            </Field>
          </div>
        ) : null}
      </PanelSection>

      <PanelSection
        title="Data"
        action={
          <div className="flex gap-1">
            <Button
              variant="ghost"
              className="h-6 px-1.5 text-[11px]"
              onClick={() => setPasting((v) => !v)}
            >
              Paste data
            </Button>
            {!isPie ? (
              <Button
                variant="ghost"
                className="h-6 px-1.5 text-[11px]"
                onClick={addSeries}
              >
                Add series
              </Button>
            ) : null}
          </div>
        }
      >
        {pasting ? (
          <div className="mb-2 space-y-1.5">
            <textarea
              value={pasteText}
              rows={5}
              spellCheck={false}
              placeholder={"Quarter,Revenue,Cost\nQ1,120,80\nQ2,145,92"}
              onChange={(event) => setPasteText(event.target.value)}
              className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 font-mono text-[11.5px] text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            />
            {pasteError ? (
              <p className="text-[11px] text-[var(--danger)]">{pasteError}</p>
            ) : null}
            <div className="flex gap-1.5">
              <Button onClick={applyPaste}>Replace data</Button>
              <Button variant="ghost" onClick={() => setPasting(false)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : null}

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr>
                <th className="w-24 px-1 pb-1 text-left text-[10.5px] font-medium uppercase tracking-wide text-[var(--faint)]">
                  Label
                </th>
                {spec.series.map((series, index) => (
                  <th key={index} className="px-1 pb-1">
                    <div className="flex items-center gap-1">
                      <input
                        value={series.name}
                        onChange={(event) =>
                          patch({
                            series: spec.series.map((s, i) =>
                              i === index ? { ...s, name: event.target.value } : s
                            ),
                          })
                        }
                        className="h-6 w-full min-w-16 rounded border border-transparent bg-transparent px-1 text-[11.5px] text-[var(--text)] hover:border-[var(--border)] focus:border-[var(--accent)] focus:outline-none"
                      />
                      {spec.series.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => removeSeries(index)}
                          aria-label={`Remove ${series.name}`}
                          className="shrink-0 text-[var(--faint)] transition-colors hover:text-[var(--danger)]"
                        >
                          <IconTrash width={12} height={12} />
                        </button>
                      ) : null}
                    </div>
                  </th>
                ))}
                <th className="w-6" />
              </tr>
            </thead>
            <tbody>
              {spec.labels.map((label, row) => (
                <tr key={row}>
                  <td className="px-1 py-0.5">
                    <input
                      value={label}
                      onChange={(event) =>
                        patch({
                          labels: spec.labels.map((l, i) =>
                            i === row ? event.target.value : l
                          ),
                        })
                      }
                      className="h-7 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[11.5px] focus:border-[var(--accent)] focus:outline-none"
                    />
                  </td>
                  {spec.series.map((series, col) => (
                    <td key={col} className="px-1 py-0.5">
                      <input
                        value={series.data[row] ?? ""}
                        inputMode="decimal"
                        onChange={(event) => setCell(col, row, event.target.value)}
                        className="h-7 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 text-right font-mono text-[11.5px] tabular-nums focus:border-[var(--accent)] focus:outline-none"
                      />
                    </td>
                  ))}
                  <td className="px-0.5">
                    <button
                      type="button"
                      onClick={() => removeRow(row)}
                      aria-label={`Remove ${label}`}
                      className="text-[var(--faint)] transition-colors hover:text-[var(--danger)]"
                    >
                      <IconTrash width={12} height={12} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Button variant="ghost" className="mt-1 h-7 px-1.5" onClick={addRow}>
          <IconPlus width={12} height={12} /> Add row
        </Button>
      </PanelSection>

      <PanelSection title="Options">
        <Field label="Height">
          <NumberInput
            value={spec.options.height}
            min={140}
            max={900}
            step={10}
            suffix="px"
            onValueChange={(value) => patchOptions({ height: value })}
          />
        </Field>

        <ToggleRow
          label="Legend"
          checked={spec.options.showLegend}
          onCheckedChange={(checked) => patchOptions({ showLegend: checked })}
        />
        <ToggleRow
          label="Value labels"
          checked={spec.options.showValues}
          onCheckedChange={(checked) => patchOptions({ showValues: checked })}
        />

        {isPie ? (
          <ToggleRow
            label="Donut"
            checked={spec.options.donut}
            onCheckedChange={(checked) => patchOptions({ donut: checked })}
          />
        ) : (
          <>
            <ToggleRow
              label="Grid lines"
              checked={spec.options.showGrid}
              onCheckedChange={(checked) => patchOptions({ showGrid: checked })}
            />
            {spec.type === "bar" ? (
              <ToggleRow
                label="Horizontal"
                checked={spec.options.horizontal}
                onCheckedChange={(checked) =>
                  patchOptions({ horizontal: checked })
                }
              />
            ) : null}
            {spec.type === "bar" || spec.type === "area" ? (
              <ToggleRow
                label="Stacked"
                checked={spec.options.stacked}
                onCheckedChange={(checked) => patchOptions({ stacked: checked })}
              />
            ) : null}
            {spec.type === "line" || spec.type === "area" ? (
              <ToggleRow
                label="Smooth curve"
                checked={spec.options.smooth}
                onCheckedChange={(checked) => patchOptions({ smooth: checked })}
              />
            ) : null}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Field label="Y min" hint="blank = auto">
                <TextInput
                  value={spec.options.yMin ?? ""}
                  inputMode="decimal"
                  onChange={(event) =>
                    patchOptions({
                      yMin:
                        event.target.value === ""
                          ? null
                          : Number(event.target.value),
                    })
                  }
                />
              </Field>
              <Field label="Y max" hint="blank = auto">
                <TextInput
                  value={spec.options.yMax ?? ""}
                  inputMode="decimal"
                  onChange={(event) =>
                    patchOptions({
                      yMax:
                        event.target.value === ""
                          ? null
                          : Number(event.target.value),
                    })
                  }
                />
              </Field>
            </div>
          </>
        )}
      </PanelSection>

      <PanelSection title="Colours">
        <p className="mb-2 text-[11.5px] leading-snug text-[var(--faint)]">
          Leave blank to follow the document accent.
        </p>
        <div className="space-y-1.5">
          {(isPie ? spec.labels : spec.series.map((s) => s.name)).map(
            (name, index) => {
              const value = spec.options.colors?.[index] ?? "";
              return (
                <div key={index} className="flex items-center gap-2">
                  <span className="w-20 shrink-0 truncate text-[11.5px] text-[var(--muted)]">
                    {name}
                  </span>
                  <TextInput
                    value={value}
                    placeholder="auto"
                    spellCheck={false}
                    className="font-mono text-[11.5px]"
                    onChange={(event) => {
                      const count = isPie ? spec.labels.length : spec.series.length;
                      const colors = Array.from(
                        { length: count },
                        (_, i) => spec.options.colors?.[i] ?? ""
                      );
                      colors[index] = event.target.value;
                      patchOptions({
                        colors: colors.some((c) => c) ? colors.map((c) => c || "") : null,
                      });
                    }}
                  />
                </div>
              );
            }
          )}
        </div>
        {spec.options.colors ? (
          <Button
            variant="ghost"
            className="mt-1.5 h-6 px-1.5 text-[11px]"
            onClick={() => patchOptions({ colors: null })}
          >
            Reset colours
          </Button>
        ) : null}
      </PanelSection>

      <div className="px-4 py-3 text-[11.5px] leading-snug text-[var(--faint)]">
        Every change here is written straight back into the{" "}
        <code className="font-mono">```chart</code> block. The Markdown stays the
        source of truth.
      </div>
    </div>
  );
}
