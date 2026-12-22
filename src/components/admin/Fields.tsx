"use client";

import { AdminButton, confirmAction } from "./glass";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { GlassSelect } from "@/components/liquid-glass/glass-select";
import { Switch } from "@/components/liquid-glass/controls/Switch";
import { RangeSlider } from "@/components/liquid-glass/controls/RangeSlider";
import { useId, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Copy, ImagePlus, Plus, Trash2, X } from "lucide-react";
import type { Field } from "@/lib/schema";
import type { MediaRef, ThemePreset } from "@/lib/types";
import { THEME_PRESETS, blankOf } from "@/lib/defaults";
import { MediaPicker, Thumb } from "./MediaPicker";

type Value = unknown;
type OnChange = (value: Value) => void;
type Obj = Record<string, Value>;

export function FieldList({ fields, value, onChange }: { fields: Field[]; value: Obj; onChange: (v: Obj) => void }) {
  return (
    <div className="space-y-6">
      {fields.map((f) => (
        <FieldView
          key={f.key}
          field={f}
          value={value?.[f.key]}
          parent={value}
          onChange={(v) => {
            // Picking a theme preset also fills in its colours.
            if (f.type === "themePreset") {
              const p = THEME_PRESETS[v as ThemePreset];
              onChange({ ...value, preset: v, paper: p.paper, ink: p.ink, muted: p.muted, surface: p.surface });
            } else onChange({ ...value, [f.key]: v });
          }}
        />
      ))}
    </div>
  );
}

function Label({ field, htmlFor }: { field: Field; htmlFor?: string }) {
  return (
    <div className="mb-2">
      <label htmlFor={htmlFor} className="block text-[13px] font-semibold tracking-[-0.01em]">
        {field.label}
      </label>
      {"help" in field && field.help && <p className="mt-0.5 text-[12.5px] leading-snug text-[#6e6e73]">{field.help}</p>}
    </div>
  );
}

function FieldView({ field, value, onChange, parent }: { field: Field; value: Value; onChange: OnChange; parent: Obj }) {
  const id = useId();
  switch (field.type) {
    case "text":
      return (
        <div>
          <Label field={field} htmlFor={id} />
          <TextInput id={id} value={String(value ?? "")} placeholder={field.placeholder} onChange={onChange} />
        </div>
      );
    case "textarea":
      return (
        <div>
          <Label field={field} htmlFor={id} />
          <textarea id={id} className="admin-input" rows={field.rows ?? 3} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />
        </div>
      );
    case "toggle":
      return (
        <div className="flex w-full [&>*]:max-w-full">
          <Switch label={field.label} description={field.help} labelSide="left" color="#1d1d1f" checked={Boolean(value)} onChange={(v) => onChange(v)} />
        </div>
      );
    case "select":
      return (
        <div>
          <Label field={field} htmlFor={id} />
          <GlassSelect
            label={<span className="sr-only">{field.label}</span>}
            value={String(value ?? "")}
            onValueChange={(v) => v !== null && onChange(v)}
            options={field.options.map((o) => ({ value: o.value, label: o.label }))}
            className="w-full max-w-sm"
          />
        </div>
      );
    case "number":
      return (
        <div>
          <Label field={field} htmlFor={id} />
          <div className="flex items-center gap-4">
            <div className="min-w-0 flex-1">
              <RangeSlider
                label={field.label}
                min={field.min}
                max={field.max}
                step={field.step ?? 1}
                value={Number(value ?? field.min)}
                onChange={(n) => onChange(n)}
                color="#1d1d1f"
                startIcon="none"
                endIcon="none"
              />
            </div>
            <span className="w-14 shrink-0 text-right text-[14px] tabular-nums">
              {Number(value ?? field.min)}
              {field.suffix}
            </span>
          </div>
        </div>
      );
    case "color":
      return (
        <div>
          <Label field={field} htmlFor={id} />
          <div className="flex items-center gap-3">
            <input id={id} type="color" value={String(value || "#000000")} onChange={(e) => onChange(e.target.value)} className="h-11 w-14 cursor-pointer rounded-xl border border-[#d2d2d7] bg-white p-1" />
            <TextInput className="max-w-[10rem]" inputClassName="font-mono text-[13px]" value={String(value ?? "")} onChange={onChange} aria-label={`${field.label} hex`} />
          </div>
        </div>
      );
    case "themePreset":
      return (
        <div>
          <Label field={field} />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(Object.keys(THEME_PRESETS) as ThemePreset[]).map((key) => {
              const p = THEME_PRESETS[key];
              const active = value === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onChange(key)}
                  className={`rounded-2xl border p-3 text-left transition ${active ? "border-[#1d1d1f] ring-1 ring-[#1d1d1f]" : "border-[#d2d2d7] hover:border-[#1d1d1f]"}`}
                >
                  <span className="mb-3 flex h-12 items-end gap-1 overflow-hidden rounded-lg p-2" style={{ background: p.paper }}>
                    <span className="font-display text-[22px] leading-none" style={{ color: p.ink }}>
                      Aa
                    </span>
                    <span className="mb-1 h-2 w-6 rounded-full" style={{ background: p.muted }} />
                  </span>
                  <span className="text-[13px] font-medium">{p.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      );
    case "link": {
      const v = (value as { label?: string; href?: string }) ?? {};
      return (
        <div>
          <Label field={field} />
          <div className="grid gap-2 sm:grid-cols-2">
            <TextInput placeholder="Label" value={v.label ?? ""} onChange={(t) => onChange({ ...v, label: t })} aria-label={`${field.label} label`} />
            <TextInput placeholder="/contact" value={v.href ?? ""} onChange={(t) => onChange({ ...v, href: t })} aria-label={`${field.label} link`} />
          </div>
        </div>
      );
    }
    case "media":
      return (
        <div>
          <Label field={field} />
          <MediaField accept={field.accept} value={(value as MediaRef | null) ?? null} onChange={onChange} />
        </div>
      );
    case "mediaList":
      return (
        <div>
          <Label field={field} />
          <MediaListField accept={field.accept} value={(value as MediaRef[]) ?? []} onChange={onChange} />
        </div>
      );
    case "tags":
      return (
        <div>
          <Label field={field} />
          <TagsField value={(value as string[]) ?? []} onChange={onChange} />
        </div>
      );
    case "group":
      return (
        <fieldset className="rounded-2xl border border-[#e5e5ea] p-4 sm:p-5">
          <legend className="px-1.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-[#6e6e73]">{field.label}</legend>
          {field.help && <p className="-mt-1 mb-4 text-[12.5px] text-[#6e6e73]">{field.help}</p>}
          <FieldList fields={field.fields} value={(value as Obj) ?? {}} onChange={onChange} />
        </fieldset>
      );
    case "list":
      return <ListField field={field} value={(value as Obj[]) ?? []} onChange={onChange} />;
  }
  void parent;
  return null;
}

function MediaField({ accept, value, onChange }: { accept: "image" | "video" | "any"; value: MediaRef | null; onChange: OnChange }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl border border-dashed border-[#c7c7cc] bg-[#fafafa] text-[#6e6e73] transition hover:border-[#1d1d1f]"
        aria-label={value ? "Change" : "Choose"}
      >
        {value ? <Thumb item={value} sizes="96px" /> : <ImagePlus className="h-6 w-6" />}
      </button>
      <div className="flex flex-wrap gap-2">
        <AdminButton variant="secondary" onClick={() => setOpen(true)}>
          {value ? "Change" : "Choose"}
        </AdminButton>
        {value && (
          <AdminButton variant="danger" onClick={() => onChange(null)}>
            Remove
          </AdminButton>
        )}
      </div>
      {open && (
        <MediaPicker
          accept={accept}
          onClose={() => setOpen(false)}
          onSelect={(refs) => {
            onChange(refs[0] ?? null);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function MediaListField({ accept, value, onChange }: { accept: "image" | "video" | "any"; value: MediaRef[]; onChange: OnChange }) {
  const [open, setOpen] = useState(false);
  const move = (i: number, d: number) => {
    const next = [...value];
    const [x] = next.splice(i, 1);
    next.splice(Math.max(0, Math.min(next.length, i + d)), 0, x);
    onChange(next);
  };
  return (
    <div>
      <ul className="flex flex-wrap gap-2">
        {value.map((m, i) => (
          <li key={`${m.id}-${i}`} className="group relative h-24 w-24 overflow-hidden rounded-2xl">
            <Thumb item={m} sizes="96px" />
            <div className="absolute inset-0 flex items-end justify-between gap-1 bg-gradient-to-t from-black/60 to-transparent p-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
              <div className="flex gap-1">
                <IconBtn label="Move left" onClick={() => move(i, -1)} disabled={i === 0}>
                  <ArrowUp className="h-3.5 w-3.5 -rotate-90" />
                </IconBtn>
                <IconBtn label="Move right" onClick={() => move(i, 1)} disabled={i === value.length - 1}>
                  <ArrowDown className="h-3.5 w-3.5 -rotate-90" />
                </IconBtn>
              </div>
              <IconBtn label="Remove" onClick={() => onChange(value.filter((_, j) => j !== i))}>
                <X className="h-3.5 w-3.5" />
              </IconBtn>
            </div>
          </li>
        ))}
        <li>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="grid h-24 w-24 place-items-center rounded-2xl border border-dashed border-[#c7c7cc] bg-[#fafafa] text-[#6e6e73] transition hover:border-[#1d1d1f]"
            aria-label="Add media"
          >
            <Plus className="h-6 w-6" />
          </button>
        </li>
      </ul>
      {open && (
        <MediaPicker
          accept={accept}
          multiple
          onClose={() => setOpen(false)}
          onSelect={(refs) => {
            onChange([...value, ...refs]);
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

function TagsField({ value, onChange }: { value: string[]; onChange: OnChange }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const t = draft.trim();
    if (t && !value.includes(t)) onChange([...value, t]);
    setDraft("");
  };
  return (
    <div className="rounded-xl border border-[#d2d2d7] bg-white p-2">
      <ul className="flex flex-wrap gap-1.5">
        {value.map((t) => (
          <li key={t} className="flex items-center gap-1 rounded-full bg-[#f5f5f7] py-1 pl-3 pr-1 text-[13px]">
            {t}
            <button type="button" className="relative grid h-6 w-6 place-items-center rounded-full after:absolute after:-inset-2.5 after:content-[''] hover:bg-black/10" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`Remove ${t}`}>
              <X className="h-3 w-3" />
            </button>
          </li>
        ))}
        <li className="min-w-[10rem] flex-1">
          <input
            className="w-full bg-transparent px-2 py-1 text-[14px] outline-none"
            placeholder="Add and press Enter"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                add();
              }
            }}
            onBlur={add}
          />
        </li>
      </ul>
    </div>
  );
}

function ListField({ field, value, onChange }: { field: Extract<Field, { type: "list" }>; value: Obj[]; onChange: OnChange }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const template = () => Object.fromEntries(field.fields.map((f) => [f.key, blankForField(f)]));
  const move = (i: number, d: number) => {
    const next = [...value];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x);
    onChange(next);
    setOpenIndex(i + d);
  };
  return (
    <div>
      <div className="mb-2 flex items-end justify-between gap-3">
        <Label field={field} />
        <span className="mb-2 text-[12px] text-[#6e6e73]">{value.length}</span>
      </div>
      <ul className="space-y-2">
        {value.map((item, i) => {
          const open = openIndex === i;
          const title = String(item?.[field.itemTitleKey] || "") || `Untitled ${field.itemLabel}`;
          return (
            <li key={i} className="overflow-hidden rounded-2xl border border-[#e5e5ea] bg-white">
              <div className="flex items-center gap-2 pl-4 pr-2">
                <button type="button" onClick={() => setOpenIndex(open ? null : i)} className="flex min-h-12 flex-1 items-center gap-3 text-left" aria-expanded={open}>
                  <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
                  <span className="truncate text-[14px] font-medium">{title}</span>
                </button>
                <IconBtn label="Move up" onClick={() => move(i, -1)} disabled={i === 0} light>
                  <ArrowUp className="h-4 w-4" />
                </IconBtn>
                <IconBtn label="Move down" onClick={() => move(i, 1)} disabled={i === value.length - 1} light>
                  <ArrowDown className="h-4 w-4" />
                </IconBtn>
                <IconBtn label="Duplicate" onClick={() => onChange([...value.slice(0, i + 1), structuredClone(item), ...value.slice(i + 1)])} light>
                  <Copy className="h-4 w-4" />
                </IconBtn>
                <IconBtn
                  label="Delete"
                  light
                  onClick={async () => {
                    if (await confirmAction({ title: `Delete this ${field.itemLabel}?`, message: "Nothing changes on the site until you publish.", action: "Delete" })) {
                      onChange(value.filter((_, j) => j !== i));
                      setOpenIndex(null);
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </IconBtn>
              </div>
              {open && (
                <div className="border-t border-[#f0f0f2] p-4 sm:p-5">
                  <FieldList fields={field.fields} value={item} onChange={(v) => onChange(value.map((x, j) => (j === i ? v : x)))} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <AdminButton
        variant="secondary" className="mt-3"
        onClick={() => {
          onChange([...value, template()]);
          setOpenIndex(value.length);
        }}
      >
        <Plus className="h-4 w-4" /> Add {field.itemLabel}
      </AdminButton>
    </div>
  );
}

function blankForField(f: Field): unknown {
  switch (f.type) {
    case "toggle":
      return false;
    case "number":
      return f.min;
    case "media":
      return null;
    case "mediaList":
    case "tags":
    case "list":
      return [];
    case "link":
      return { label: "", href: "" };
    case "group":
      return Object.fromEntries(f.fields.map((x) => [x.key, blankForField(x)]));
    case "select":
      return f.options[0]?.value ?? "";
    default:
      return blankOf("");
  }
}

function IconBtn({ children, label, onClick, disabled, light }: { children: React.ReactNode; label: string; onClick: () => void; disabled?: boolean; light?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full transition disabled:opacity-30 ${light ? "text-[#6e6e73] hover:bg-black/5 hover:text-black" : "bg-white/90 text-black hover:bg-white"}`}
    >
      {children}
    </button>
  );
}


/** A single-line admin field on tinted glass (the admin cards are flat white). */
function TextInput({
  onChange,
  className = "",
  inputClassName = "",
  ...rest
}: Omit<React.ComponentProps<typeof GlassInput>, "onChange" | "onValueChange" | "value"> & { value: string; onChange: (value: string) => void }) {
  return (
    <GlassInput
      material="tinted"
      size="md"
      clearable={false}
      shake={false}
      className={`w-full bg-[#f5f5f7] ${className}`}
      inputClassName={`text-[15px] ${inputClassName}`}
      onValueChange={(v) => onChange(String(v ?? ""))}
      {...rest}
    />
  );
}
