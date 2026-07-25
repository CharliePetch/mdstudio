"use client";

import { useState } from "react";
import {
  ACCENT_SWATCHES,
  ELEMENT_KEYS,
  FONTS,
  FONT_PAIRINGS,
} from "@/lib/doc/settings";
import type { DocSettings, ElementKey, ElementStyle } from "@/lib/doc/types";
import {
  ColorInput,
  Field,
  NumberInput,
  PanelSection,
  Segmented,
  Select,
  Slider,
  ToggleRow,
  Button,
} from "@/components/ui/controls";

const fontOptions = (kind: "sans" | "serif" | "mono" | "any") =>
  FONTS.filter((f) => kind === "any" || f.kind === kind || kind !== "mono").map(
    (f) => ({ value: f.id, label: f.label })
  );

export default function ThemePanel({
  settings,
  onPatch,
}: {
  settings: DocSettings;
  onPatch: (patch: Record<string, unknown>) => void;
}) {
  const [element, setElement] = useState<ElementKey>("h2");
  const type = settings.type;
  const style: ElementStyle = type.elements[element] ?? {};

  const patchType = (patch: Record<string, unknown>) =>
    onPatch({ type: patch });

  const patchElement = (patch: ElementStyle) =>
    patchType({ elements: { [element]: { ...style, ...patch } } });

  return (
    <div>
      <PanelSection title="Font pairing">
        <div className="grid grid-cols-2 gap-1.5">
          {FONT_PAIRINGS.map((pairing) => {
            const active = type.preset === pairing.id;
            return (
              <button
                key={pairing.id}
                type="button"
                title={pairing.description}
                onClick={() =>
                  patchType({
                    preset: pairing.id,
                    bodyFont: pairing.body,
                    headingFont: pairing.heading,
                    monoFont: pairing.mono,
                  })
                }
                className={`rounded-md border px-2.5 py-2 text-left transition-colors ${
                  active
                    ? "border-[var(--accent)] text-[var(--accent)]"
                    : "border-[var(--border)] text-[var(--text)] hover:border-[var(--border-strong)]"
                }`}
              >
                <span className="block text-[12.5px] font-medium">
                  {pairing.label}
                </span>
                <span className="mt-0.5 block text-[10.5px] leading-tight text-[var(--faint)]">
                  {pairing.body} · {pairing.heading}
                </span>
              </button>
            );
          })}
        </div>
      </PanelSection>

      <PanelSection title="Fonts">
        <Field label="Body">
          <Select
            value={type.bodyFont}
            options={fontOptions("any")}
            onChange={(event) =>
              patchType({ bodyFont: event.target.value, preset: "custom" })
            }
          />
        </Field>
        <Field label="Headings">
          <Select
            value={type.headingFont}
            options={fontOptions("any")}
            onChange={(event) =>
              patchType({ headingFont: event.target.value, preset: "custom" })
            }
          />
        </Field>
        <Field label="Monospace">
          <Select
            value={type.monoFont}
            options={FONTS.filter((f) => f.kind === "mono").map((f) => ({
              value: f.id,
              label: f.label,
            }))}
            onChange={(event) =>
              patchType({ monoFont: event.target.value, preset: "custom" })
            }
          />
        </Field>
      </PanelSection>

      <PanelSection title="Base text">
        <Field label="Size">
          <Slider
            value={type.baseSize}
            min={7}
            max={18}
            step={0.5}
            onValueChange={(value) => patchType({ baseSize: value })}
            format={(v) => `${v}pt`}
          />
        </Field>
        <Field label="Line height">
          <Slider
            value={type.baseLineHeight}
            min={1.1}
            max={2.2}
            step={0.05}
            onValueChange={(value) => patchType({ baseLineHeight: value })}
            format={(v) => v.toFixed(2)}
          />
        </Field>
        <Field label="Text colour">
          <ColorInput
            value={type.textColor}
            onValueChange={(value) => patchType({ textColor: value })}
            swatches={["#1c1917", "#0f172a", "#292524", "#374151"]}
          />
        </Field>
      </PanelSection>

      <PanelSection title="Accent">
        <p className="mb-2 text-[11.5px] leading-snug text-[var(--faint)]">
          Links, rules, blockquote bars and the first chart series.
        </p>
        <ColorInput
          value={type.accent}
          onValueChange={(value) => patchType({ accent: value })}
          swatches={ACCENT_SWATCHES}
        />
      </PanelSection>

      <PanelSection
        title="Per-element"
        action={
          style && Object.keys(style).length > 0 ? (
            <Button
              variant="ghost"
              className="h-6 px-1.5 text-[11px]"
              onClick={() =>
                patchType({ elements: { [element]: undefined } })
              }
            >
              Reset
            </Button>
          ) : null
        }
      >
        <Field label="Element">
          <Select
            value={element}
            options={ELEMENT_KEYS.map((e) => ({
              value: e.key,
              label: e.label,
            }))}
            onChange={(event) => setElement(event.target.value as ElementKey)}
          />
        </Field>

        <div className="grid grid-cols-2 gap-2">
          <Field label="Size">
            <NumberInput
              value={style.size ?? 0}
              min={0}
              max={96}
              step={0.5}
              suffix="pt"
              onValueChange={(value) =>
                patchElement({ size: value || undefined })
              }
            />
          </Field>
          <Field label="Weight">
            <Select
              value={String(style.weight ?? "")}
              options={[
                { value: "", label: "Default" },
                { value: "300", label: "Light" },
                { value: "400", label: "Regular" },
                { value: "500", label: "Medium" },
                { value: "600", label: "Semibold" },
                { value: "700", label: "Bold" },
              ]}
              onChange={(event) =>
                patchElement({
                  weight: event.target.value
                    ? Number(event.target.value)
                    : undefined,
                })
              }
            />
          </Field>
          <Field label="Space before">
            <NumberInput
              value={style.spaceBefore ?? 0}
              min={0}
              max={120}
              suffix="px"
              onValueChange={(value) => patchElement({ spaceBefore: value })}
            />
          </Field>
          <Field label="Space after">
            <NumberInput
              value={style.spaceAfter ?? 0}
              min={0}
              max={120}
              suffix="px"
              onValueChange={(value) => patchElement({ spaceAfter: value })}
            />
          </Field>
        </div>

        <Field label="Colour">
          <ColorInput
            value={style.color ?? type.textColor}
            onValueChange={(value) => patchElement({ color: value })}
            swatches={[type.accent, type.textColor, "#78716c"]}
          />
        </Field>

        <Field label="Alignment">
          <Segmented
            value={style.align ?? "left"}
            onValueChange={(value) => patchElement({ align: value })}
            options={[
              { value: "left", label: "Left" },
              { value: "center", label: "Centre" },
              { value: "right", label: "Right" },
              { value: "justify", label: "Justify" },
            ]}
          />
        </Field>

        <ToggleRow
          label="Uppercase"
          checked={Boolean(style.uppercase)}
          onCheckedChange={(checked) =>
            patchElement({ uppercase: checked || undefined })
          }
        />
        <ToggleRow
          label="Italic"
          checked={Boolean(style.italic)}
          onCheckedChange={(checked) =>
            patchElement({ italic: checked || undefined })
          }
        />
      </PanelSection>

      <PanelSection title="Custom CSS">
        <p className="mb-2 text-[11.5px] leading-snug text-[var(--faint)]">
          Applied last, scoped to the document. Target{" "}
          <code className="font-mono">.mds-doc</code>.
        </p>
        <textarea
          value={settings.customCss}
          spellCheck={false}
          rows={5}
          placeholder={".mds-doc h2 { border-bottom: 1px solid #ddd }"}
          onChange={(event) => onPatch({ customCss: event.target.value })}
          className="w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 font-mono text-[11.5px] leading-relaxed text-[var(--text)] transition-colors hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none"
        />
      </PanelSection>
    </div>
  );
}
