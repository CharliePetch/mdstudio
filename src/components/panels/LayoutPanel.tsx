"use client";

import type { DocSettings, Orientation, PageSize } from "@/lib/doc/types";
import {
  Field,
  NumberInput,
  PanelSection,
  Segmented,
  Select,
  ToggleRow,
  Button,
} from "@/components/ui/controls";

const MARGIN_PRESETS: { label: string; value: number }[] = [
  { label: "Narrow", value: 12 },
  { label: "Normal", value: 18 },
  { label: "Wide", value: 28 },
];

export default function LayoutPanel({
  settings,
  onPatch,
  onInsertPageBreak,
}: {
  settings: DocSettings;
  onPatch: (patch: Record<string, unknown>) => void;
  onInsertPageBreak: () => void;
}) {
  const { page, breaks } = settings;

  const patchMargin = (patch: Partial<typeof page.margin>) =>
    onPatch({ page: { margin: { ...page.margin, ...patch } } });

  return (
    <div>
      <PanelSection title="Page">
        <Field label="Size">
          <Select
            value={page.size}
            options={[
              { value: "Letter", label: "Letter — 8.5 × 11 in" },
              { value: "A4", label: "A4 — 210 × 297 mm" },
              { value: "Legal", label: "Legal — 8.5 × 14 in" },
            ]}
            onChange={(event) =>
              onPatch({ page: { size: event.target.value as PageSize } })
            }
          />
        </Field>
        <Field label="Orientation">
          <Segmented<Orientation>
            value={page.orientation}
            onValueChange={(value) => onPatch({ page: { orientation: value } })}
            options={[
              { value: "portrait", label: "Portrait" },
              { value: "landscape", label: "Landscape" },
            ]}
          />
        </Field>
      </PanelSection>

      <PanelSection
        title="Margins"
        action={
          <div className="flex gap-1">
            {MARGIN_PRESETS.map((preset) => (
              <Button
                key={preset.label}
                variant="ghost"
                className="h-6 px-1.5 text-[11px]"
                onClick={() =>
                  patchMargin({
                    top: preset.value + 2,
                    right: preset.value,
                    bottom: preset.value + 2,
                    left: preset.value,
                  })
                }
              >
                {preset.label}
              </Button>
            ))}
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-2">
          <Field label="Top">
            <NumberInput
              value={page.margin.top}
              min={0}
              max={80}
              suffix="mm"
              onValueChange={(value) => patchMargin({ top: value })}
            />
          </Field>
          <Field label="Bottom">
            <NumberInput
              value={page.margin.bottom}
              min={0}
              max={80}
              suffix="mm"
              onValueChange={(value) => patchMargin({ bottom: value })}
            />
          </Field>
          <Field label="Left">
            <NumberInput
              value={page.margin.left}
              min={0}
              max={80}
              suffix="mm"
              onValueChange={(value) => patchMargin({ left: value })}
            />
          </Field>
          <Field label="Right">
            <NumberInput
              value={page.margin.right}
              min={0}
              max={80}
              suffix="mm"
              onValueChange={(value) => patchMargin({ right: value })}
            />
          </Field>
        </div>
      </PanelSection>

      <PanelSection
        title="Page breaks"
        action={
          <Button
            variant="ghost"
            className="h-6 px-1.5 text-[11px]"
            onClick={onInsertPageBreak}
          >
            Insert break
          </Button>
        }
      >
        <ToggleRow
          label="Keep tables whole"
          hint="never split"
          checked={breaks.keepTables}
          onCheckedChange={(checked) =>
            onPatch({ breaks: { keepTables: checked } })
          }
        />
        <ToggleRow
          label="Keep charts and figures whole"
          checked={breaks.keepCharts}
          onCheckedChange={(checked) =>
            onPatch({ breaks: { keepCharts: checked } })
          }
        />
        <ToggleRow
          label="Headings stay with their text"
          checked={breaks.keepHeadings}
          onCheckedChange={(checked) =>
            onPatch({ breaks: { keepHeadings: checked } })
          }
        />
        <ToggleRow
          label="Repeat table headers"
          hint="across pages"
          checked={breaks.repeatTableHeaders}
          onCheckedChange={(checked) =>
            onPatch({ breaks: { repeatTableHeaders: checked } })
          }
        />
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Field label="Orphans" hint="min lines">
            <NumberInput
              value={breaks.orphans}
              min={1}
              max={6}
              onValueChange={(value) => onPatch({ breaks: { orphans: value } })}
            />
          </Field>
          <Field label="Widows" hint="min lines">
            <NumberInput
              value={breaks.widows}
              min={1}
              max={6}
              onValueChange={(value) => onPatch({ breaks: { widows: value } })}
            />
          </Field>
        </div>
        <p className="pt-1 text-[11.5px] leading-snug text-[var(--faint)]">
          Insert a manual break anywhere with{" "}
          <code className="font-mono">\pagebreak</code> on its own line.
        </p>
      </PanelSection>
    </div>
  );
}
