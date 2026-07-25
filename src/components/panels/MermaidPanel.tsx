"use client";

import { useState } from "react";
import {
  DIRECTIONS,
  SHAPES,
  moveNode,
  parseMermaid,
  setDirection,
  setNodeLabel,
  setNodeShape,
  setNodeStyle,
  type Direction,
  type MermaidShape,
} from "@/lib/mermaid/model";
import {
  Button,
  ColorInput,
  Field,
  PanelSection,
  Segmented,
  Select,
  TextInput,
} from "@/components/ui/controls";
import { IconClose } from "@/components/ui/icons";

const FILL_SWATCHES = [
  "#ffffff",
  "#f5f5f4",
  "#e7f6f4",
  "#fef3c7",
  "#dbeafe",
  "#fee2e2",
  "#dcfce7",
  "#ede9fe",
];

export default function MermaidPanel({
  source,
  selectedId,
  onSelect,
  onChange,
  onClose,
  accent,
}: {
  source: string;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onChange: (source: string) => void;
  onClose: () => void;
  accent: string;
}) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropId, setDropId] = useState<string | null>(null);

  const model = parseMermaid(source);
  const selected = model.nodes.find((node) => node.id === selectedId) ?? null;
  const style = selectedId ? model.styles[selectedId] ?? {} : {};

  const patchStyle = (props: Record<string, string | null>) => {
    if (!selectedId) return;
    onChange(setNodeStyle(source, selectedId, props));
  };

  if (model.kind !== "flowchart") {
    return (
      <div>
        <PanelHeader onClose={onClose} />
        <PanelSection title="Diagram">
          <p className="text-[11.5px] leading-relaxed text-[var(--faint)]">
            This is a <code className="font-mono">{model.diagramType}</code>{" "}
            diagram. Visual editing is available for{" "}
            <code className="font-mono">flowchart</code> and{" "}
            <code className="font-mono">graph</code> blocks; edit this one in the
            Source tab.
          </p>
        </PanelSection>
      </div>
    );
  }

  return (
    <div>
      <PanelHeader onClose={onClose} />

      <PanelSection title="Direction">
        <p className="mb-2 text-[11.5px] leading-snug text-[var(--faint)]">
          Mermaid lays diagrams out automatically. Direction and the order of
          nodes are what control the arrangement.
        </p>
        <Segmented<Direction>
          value={model.direction}
          onValueChange={(value) => onChange(setDirection(source, value))}
          options={DIRECTIONS.map((d) => ({
            value: d.value,
            label: d.value,
          }))}
        />
        <p className="pt-1.5 text-[11px] text-[var(--faint)]">
          {DIRECTIONS.find((d) => d.value === model.direction)?.label}
        </p>
      </PanelSection>

      <PanelSection title="Nodes">
        <p className="mb-2 text-[11.5px] leading-snug text-[var(--faint)]">
          Drag to reorder — earlier nodes are placed first. You can also drag a
          node onto another directly in the preview.
        </p>
        <ul className="-mx-1 space-y-0.5">
          {model.nodes.map((node) => {
            const isSelected = node.id === selectedId;
            const fill = model.styles[node.id]?.fill;
            return (
              <li
                key={node.id}
                draggable
                onDragStart={() => setDragId(node.id)}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (node.id !== dragId) setDropId(node.id);
                }}
                onDragLeave={() => setDropId((v) => (v === node.id ? null : v))}
                onDrop={(event) => {
                  event.preventDefault();
                  const box = event.currentTarget.getBoundingClientRect();
                  const before = event.clientY < box.top + box.height / 2;
                  if (dragId && dragId !== node.id) {
                    onChange(
                      moveNode(source, dragId, node.id, before ? "before" : "after")
                    );
                  }
                  setDragId(null);
                  setDropId(null);
                }}
                onDragEnd={() => {
                  setDragId(null);
                  setDropId(null);
                }}
                className={
                  dropId === node.id
                    ? "rounded-md ring-1 ring-[var(--accent)]"
                    : undefined
                }
              >
                <button
                  type="button"
                  onClick={() => onSelect(node.id)}
                  className={`flex w-full cursor-grab items-center gap-2 rounded-md px-2 py-1.5 text-left transition-colors ${
                    isSelected
                      ? "bg-[var(--surface-2)]"
                      : "hover:bg-[var(--surface-2)]"
                  } ${dragId === node.id ? "opacity-50" : ""}`}
                >
                  <span
                    aria-hidden
                    className="h-3 w-3 shrink-0 rounded-[3px] border border-[var(--border-strong)]"
                    style={fill ? { background: fill } : undefined}
                  />
                  <span
                    className={`min-w-0 flex-1 truncate text-[12.5px] ${
                      isSelected ? "text-[var(--accent)]" : "text-[var(--text)]"
                    }`}
                  >
                    {node.label || node.id}
                  </span>
                  <span className="shrink-0 font-mono text-[10.5px] text-[var(--faint)]">
                    {node.id}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {model.nodes.length === 0 ? (
          <p className="text-[11.5px] text-[var(--faint)]">
            No nodes found in this diagram yet.
          </p>
        ) : null}
      </PanelSection>

      {selected ? (
        <>
          <PanelSection title={`Node · ${selected.id}`}>
            <Field label="Label">
              <TextInput
                value={selected.label}
                onChange={(event) =>
                  onChange(setNodeLabel(source, selected.id, event.target.value))
                }
              />
            </Field>
            <Field label="Shape">
              <Select
                value={selected.shape}
                options={SHAPES.map((s) => ({ value: s.value, label: s.label }))}
                onChange={(event) =>
                  onChange(
                    setNodeShape(
                      source,
                      selected.id,
                      event.target.value as MermaidShape
                    )
                  )
                }
              />
            </Field>
          </PanelSection>

          <PanelSection
            title="Colour"
            action={
              Object.keys(style).length > 0 ? (
                <Button
                  variant="ghost"
                  className="h-6 px-1.5 text-[11px]"
                  onClick={() =>
                    patchStyle({
                      fill: null,
                      stroke: null,
                      color: null,
                      "stroke-width": null,
                    })
                  }
                >
                  Reset
                </Button>
              ) : null
            }
          >
            <Field label="Fill">
              <ColorInput
                value={style.fill ?? "#ffffff"}
                onValueChange={(value) => patchStyle({ fill: value })}
                swatches={FILL_SWATCHES}
              />
            </Field>
            <Field label="Border">
              <ColorInput
                value={style.stroke ?? accent}
                onValueChange={(value) => patchStyle({ stroke: value })}
                swatches={[accent, "#1c1917", "#78716c", "#b91c1c"]}
              />
            </Field>
            <Field label="Text">
              <ColorInput
                value={style.color ?? "#1c1917"}
                onValueChange={(value) => patchStyle({ color: value })}
                swatches={["#1c1917", "#ffffff", accent, "#78716c"]}
              />
            </Field>
            <Field label="Border width">
              <Segmented
                value={style["stroke-width"] ?? "1px"}
                onValueChange={(value) => patchStyle({ "stroke-width": value })}
                options={[
                  { value: "1px", label: "Hairline" },
                  { value: "2px", label: "Medium" },
                  { value: "3px", label: "Heavy" },
                ]}
              />
            </Field>
          </PanelSection>
        </>
      ) : (
        <PanelSection title="Node">
          <p className="text-[11.5px] leading-relaxed text-[var(--faint)]">
            Select a node — in the list above or by clicking it in the preview —
            to change its label, shape and colours.
          </p>
        </PanelSection>
      )}

      <div className="px-4 py-3 text-[11.5px] leading-snug text-[var(--faint)]">
        Edits are written back into the{" "}
        <code className="font-mono">```mermaid</code> block as ordinary Mermaid
        syntax, so the diagram stays portable.
      </div>
    </div>
  );
}

function PanelHeader({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-2.5">
      <h2 className="text-[13px] font-medium">Diagram</h2>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close diagram editor"
        className="text-[var(--muted)] transition-colors hover:text-[var(--text)]"
      >
        <IconClose />
      </button>
    </div>
  );
}
