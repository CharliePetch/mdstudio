"use client";

import { useId } from "react";

/* Shared form primitives for the styling panels. Everything is a hairline
   outline; the single solid-accent button in the app is Export PDF. */

export function Button({
  variant = "default",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "primary" | "ghost" | "danger";
}) {
  const base =
    "inline-flex items-center justify-center gap-1.5 rounded-md text-[13px] font-medium h-8 px-3 transition-colors disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap";
  const variants = {
    default:
      "border border-[var(--border-strong)] text-[var(--text)] hover:border-[var(--accent)] hover:text-[var(--accent)]",
    primary:
      "bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90",
    ghost: "text-[var(--muted)] hover:text-[var(--text)]",
    danger:
      "border border-[var(--border-strong)] text-[var(--muted)] hover:border-[var(--danger)] hover:text-[var(--danger)]",
  };
  return (
    <button className={`${base} ${variants[variant]} ${className}`} {...props} />
  );
}

export function IconButton({
  label,
  active,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  active?: boolean;
}) {
  return (
    <button
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
        active
          ? "text-[var(--accent)]"
          : "text-[var(--muted)] hover:text-[var(--text)]"
      } ${className}`}
      {...props}
    />
  );
}

export function Field({
  label,
  hint,
  children,
  inline,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  inline?: boolean;
}) {
  return (
    <label
      className={
        inline
          ? "flex items-center justify-between gap-3 py-1"
          : "block space-y-1.5 py-1"
      }
    >
      <span className="block text-[12px] text-[var(--muted)]">
        {label}
        {hint ? (
          <span className="ml-1 text-[var(--faint)]">{hint}</span>
        ) : null}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  "w-full h-8 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[13px] text-[var(--text)] transition-colors hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none";

export function TextInput(props: React.ComponentPropsWithRef<"input">) {
  return <input {...props} className={`${inputClass} ${props.className ?? ""}`} />;
}

export function TextArea(
  props: React.TextareaHTMLAttributes<HTMLTextAreaElement>
) {
  return (
    <textarea
      {...props}
      className={`w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-2 font-mono text-[12px] leading-relaxed text-[var(--text)] transition-colors hover:border-[var(--border-strong)] focus:border-[var(--accent)] focus:outline-none ${
        props.className ?? ""
      }`}
    />
  );
}

export function Select({
  options,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  options: { value: string; label: string }[];
}) {
  return (
    <select {...props} className={`${inputClass} pr-6 ${props.className ?? ""}`}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function NumberInput({
  value,
  onValueChange,
  min,
  max,
  step = 1,
  suffix,
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & {
  value: number;
  onValueChange: (value: number) => void;
  suffix?: string;
}) {
  return (
    <span className="relative block">
      <input
        {...props}
        type="number"
        value={Number.isFinite(value) ? value : ""}
        min={min}
        max={max}
        step={step}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (Number.isFinite(next)) onValueChange(next);
        }}
        className={`${inputClass} ${suffix ? "pr-8" : ""}`}
      />
      {suffix ? (
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[var(--faint)]">
          {suffix}
        </span>
      ) : null}
    </span>
  );
}

export function Slider({
  value,
  onValueChange,
  min,
  max,
  step = 1,
  format,
}: {
  value: number;
  onValueChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  format?: (value: number) => string;
}) {
  return (
    <span className="flex items-center gap-3">
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(event) => onValueChange(Number(event.target.value))}
        className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-[var(--border)] accent-[var(--accent)]"
        style={{ accentColor: "var(--accent)" }}
      />
      <span className="w-11 shrink-0 text-right font-mono text-[11px] text-[var(--muted)] tabular-nums">
        {format ? format(value) : value}
      </span>
    </span>
  );
}

export function Toggle({
  checked,
  onCheckedChange,
  label,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onCheckedChange(!checked)}
      className={`relative h-[18px] w-8 shrink-0 rounded-full border transition-colors ${
        checked
          ? "border-[var(--accent)] bg-[var(--accent)]"
          : "border-[var(--border-strong)] bg-transparent"
      }`}
    >
      <span
        className={`absolute top-[2px] h-3 w-3 rounded-full transition-all ${
          checked
            ? "left-[15px] bg-[var(--accent-contrast)]"
            : "left-[2px] bg-[var(--border-strong)]"
        }`}
      />
    </button>
  );
}

export function ToggleRow({
  label,
  hint,
  checked,
  onCheckedChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-[12px] text-[var(--muted)]">
        {label}
        {hint ? <span className="ml-1 text-[var(--faint)]">{hint}</span> : null}
      </span>
      <Toggle checked={checked} onCheckedChange={onCheckedChange} label={label} />
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onValueChange,
  options,
}: {
  value: T;
  onValueChange: (value: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="flex rounded-md border border-[var(--border)] p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onValueChange(option.value)}
          aria-pressed={value === option.value}
          className={`flex-1 rounded-[5px] px-2 py-1 text-[12px] transition-colors ${
            value === option.value
              ? "bg-[var(--surface-2)] text-[var(--text)]"
              : "text-[var(--muted)] hover:text-[var(--text)]"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function ColorInput({
  value,
  onValueChange,
  swatches,
}: {
  value: string;
  onValueChange: (value: string) => void;
  swatches?: string[];
}) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-md border border-[var(--border)]">
          <input
            id={id}
            type="color"
            value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"}
            onChange={(event) => onValueChange(event.target.value)}
            className="absolute -left-1 -top-1 h-10 w-10 cursor-pointer border-0 bg-transparent p-0"
          />
        </span>
        <input
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          spellCheck={false}
          className={`${inputClass} font-mono text-[12px]`}
        />
      </div>
      {swatches ? (
        <div className="flex flex-wrap gap-1.5">
          {swatches.map((swatch) => (
            <button
              key={swatch}
              type="button"
              onClick={() => onValueChange(swatch)}
              aria-label={`Use ${swatch}`}
              className="h-4 w-4 rounded-full border border-[var(--border)] transition-transform hover:scale-110"
              style={{ background: swatch }}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function PanelSection({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="border-b border-[var(--border)] px-4 py-3.5 last:border-b-0">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-[11px] font-medium uppercase tracking-[0.08em] text-[var(--faint)]">
          {title}
        </h3>
        {action}
      </div>
      <div className="space-y-0.5">{children}</div>
    </section>
  );
}
