"use client";

import { useRef, useState } from "react";
import type { DocMeta, DocSettings, HeaderFooterSettings } from "@/lib/doc/types";
import {
  Button,
  Field,
  NumberInput,
  PanelSection,
  Segmented,
  TextInput,
  ToggleRow,
} from "@/components/ui/controls";

const TOKENS = [
  { token: "{title}", label: "Title" },
  { token: "{subtitle}", label: "Subtitle" },
  { token: "{author}", label: "Author" },
  { token: "{date}", label: "Date" },
  { token: "{page}", label: "Page no." },
  { token: "{pages}", label: "Total" },
  { token: "{logo}", label: "Logo" },
];

const MAX_LOGO_BYTES = 1_500_000;

function ZoneEditor({
  which,
  conf,
  onPatch,
}: {
  which: "header" | "footer";
  conf: HeaderFooterSettings;
  onPatch: (patch: Record<string, unknown>) => void;
}) {
  const [focused, setFocused] = useState<"left" | "center" | "right">("left");
  const refs = {
    left: useRef<HTMLInputElement>(null),
    center: useRef<HTMLInputElement>(null),
    right: useRef<HTMLInputElement>(null),
  };

  const insertToken = (token: string) => {
    const input = refs[focused].current;
    const current = conf[focused];
    if (!input) {
      onPatch({ [which]: { [focused]: `${current}${token}` } });
      return;
    }
    const start = input.selectionStart ?? current.length;
    const end = input.selectionEnd ?? current.length;
    const next = current.slice(0, start) + token + current.slice(end);
    onPatch({ [which]: { [focused]: next } });
    requestAnimationFrame(() => {
      input.focus();
      const caret = start + token.length;
      input.setSelectionRange(caret, caret);
    });
  };

  return (
    <>
      {(["left", "center", "right"] as const).map((zone) => (
        <Field
          key={zone}
          label={zone === "center" ? "Centre" : zone === "left" ? "Left" : "Right"}
        >
          <TextInput
            ref={refs[zone]}
            value={conf[zone]}
            placeholder="—"
            onFocus={() => setFocused(zone)}
            onChange={(event) =>
              onPatch({ [which]: { [zone]: event.target.value } })
            }
          />
        </Field>
      ))}

      <div className="flex flex-wrap gap-1 pt-1.5">
        {TOKENS.map((entry) => (
          <button
            key={entry.token}
            type="button"
            onClick={() => insertToken(entry.token)}
            className="rounded border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10.5px] text-[var(--muted)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            {entry.token}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 pt-2">
        <Field label="Size">
          <NumberInput
            value={conf.size}
            min={5}
            max={16}
            step={0.5}
            suffix="pt"
            onValueChange={(value) => onPatch({ [which]: { size: value } })}
          />
        </Field>
        <Field label="Colour">
          <TextInput
            value={conf.color}
            spellCheck={false}
            className="font-mono text-[12px]"
            onChange={(event) =>
              onPatch({ [which]: { color: event.target.value } })
            }
          />
        </Field>
      </div>

      <ToggleRow
        label="Skip first page"
        checked={conf.skipFirst}
        onCheckedChange={(checked) =>
          onPatch({ [which]: { skipFirst: checked } })
        }
      />
      <ToggleRow
        label="Hairline rule"
        checked={conf.rule}
        onCheckedChange={(checked) => onPatch({ [which]: { rule: checked } })}
      />
    </>
  );
}

export default function RunningPanel({
  settings,
  meta,
  onPatch,
  onMetaPatch,
}: {
  settings: DocSettings;
  meta: DocMeta;
  onPatch: (patch: Record<string, unknown>) => void;
  onMetaPatch: (patch: DocMeta) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [logoError, setLogoError] = useState<string | null>(null);

  const onLogoFile = (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(png|svg\+xml|jpeg|webp)$/.test(file.type)) {
      setLogoError("Use a PNG, SVG, JPEG or WebP file.");
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setLogoError("Logo must be under 1.5 MB — it is embedded in the file.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setLogoError(null);
      onPatch({
        logo: { src: String(reader.result), alt: file.name.replace(/\.\w+$/, "") },
      });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div>
      <PanelSection title="Document details">
        <p className="mb-2 text-[11.5px] leading-snug text-[var(--faint)]">
          These fill the <code className="font-mono">{"{tokens}"}</code> below
          and are stored in the file&rsquo;s frontmatter.
        </p>
        <Field label="Title">
          <TextInput
            value={String(meta.title ?? "")}
            onChange={(event) => onMetaPatch({ title: event.target.value })}
          />
        </Field>
        <Field label="Subtitle">
          <TextInput
            value={String(meta.subtitle ?? "")}
            onChange={(event) => onMetaPatch({ subtitle: event.target.value })}
          />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Author">
            <TextInput
              value={String(meta.author ?? "")}
              onChange={(event) => onMetaPatch({ author: event.target.value })}
            />
          </Field>
          <Field label="Date">
            <TextInput
              value={String(meta.date ?? "")}
              placeholder="2026-07-25"
              onChange={(event) => onMetaPatch({ date: event.target.value })}
            />
          </Field>
        </div>
      </PanelSection>

      <PanelSection title="Logo">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)]">
            {settings.logo.src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.logo.src}
                alt="Logo preview"
                className="max-h-10 max-w-[70px] object-contain"
              />
            ) : (
              <span className="text-[10.5px] text-[var(--faint)]">None</span>
            )}
          </div>
          <div className="flex-1 space-y-1.5">
            <div className="flex gap-1.5">
              <Button onClick={() => fileRef.current?.click()}>
                {settings.logo.src ? "Replace" : "Upload"}
              </Button>
              {settings.logo.src ? (
                <Button
                  variant="danger"
                  onClick={() => onPatch({ logo: { src: null } })}
                >
                  Remove
                </Button>
              ) : null}
            </div>
            <p className="text-[10.5px] leading-snug text-[var(--faint)]">
              PNG or SVG, embedded in the document.
            </p>
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/svg+xml,image/jpeg,image/webp"
          className="hidden"
          onChange={(event) => onLogoFile(event.target.files?.[0])}
        />
        {logoError ? (
          <p className="pt-1 text-[11px] text-[var(--danger)]">{logoError}</p>
        ) : null}
        {settings.logo.src ? (
          <Field label="Height in running text">
            <NumberInput
              value={settings.logo.height}
              min={3}
              max={30}
              step={0.5}
              suffix="mm"
              onValueChange={(value) => onPatch({ logo: { height: value } })}
            />
          </Field>
        ) : null}
      </PanelSection>

      <PanelSection
        title="Header"
        action={
          <ToggleRow
            label=""
            checked={settings.header.enabled}
            onCheckedChange={(checked) =>
              onPatch({ header: { enabled: checked } })
            }
          />
        }
      >
        {settings.header.enabled ? (
          <ZoneEditor which="header" conf={settings.header} onPatch={onPatch} />
        ) : (
          <p className="text-[11.5px] text-[var(--faint)]">
            Off. Turn on to add running content at the top of every page.
          </p>
        )}
      </PanelSection>

      <PanelSection
        title="Footer"
        action={
          <ToggleRow
            label=""
            checked={settings.footer.enabled}
            onCheckedChange={(checked) =>
              onPatch({ footer: { enabled: checked } })
            }
          />
        }
      >
        {settings.footer.enabled ? (
          <ZoneEditor which="footer" conf={settings.footer} onPatch={onPatch} />
        ) : (
          <p className="text-[11.5px] text-[var(--faint)]">
            Off. Turn on for page numbers and running titles.
          </p>
        )}
      </PanelSection>

      <PanelSection
        title="Cover page"
        action={
          <ToggleRow
            label=""
            checked={settings.cover.enabled}
            onCheckedChange={(checked) =>
              onPatch({ cover: { enabled: checked } })
            }
          />
        }
      >
        {settings.cover.enabled ? (
          <>
            <Field label="Title">
              <TextInput
                value={settings.cover.title}
                onChange={(event) =>
                  onPatch({ cover: { title: event.target.value } })
                }
              />
            </Field>
            <Field label="Subtitle">
              <TextInput
                value={settings.cover.subtitle}
                onChange={(event) =>
                  onPatch({ cover: { subtitle: event.target.value } })
                }
              />
            </Field>
            <Field label="Meta line">
              <TextInput
                value={settings.cover.meta}
                onChange={(event) =>
                  onPatch({ cover: { meta: event.target.value } })
                }
              />
            </Field>
            <Field label="Alignment">
              <Segmented
                value={settings.cover.align}
                onValueChange={(value) => onPatch({ cover: { align: value } })}
                options={[
                  { value: "left", label: "Left" },
                  { value: "center", label: "Centre" },
                ]}
              />
            </Field>
            <ToggleRow
              label="Show logo"
              checked={settings.cover.logo}
              onCheckedChange={(checked) =>
                onPatch({ cover: { logo: checked } })
              }
            />
          </>
        ) : (
          <p className="text-[11.5px] text-[var(--faint)]">
            Off. A cover page has no header, footer or margins of its own.
          </p>
        )}
      </PanelSection>
    </div>
  );
}
