"use client";

import { useState, useSyncExternalStore } from "react";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { GlassButton, type GlassButtonProps } from "@/components/liquid-glass/glass-button";
import { GlassInput, GlassInputError } from "@/components/liquid-glass/glass-input";
import {
  createConfirm,
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from "@/components/liquid-glass/glass-dialog";

/* ------------------------------------------------------------------ Buttons */

export type AdminVariant = "primary" | "secondary" | "danger" | "plain";

// The admin page is a flat light grey, so its glass is tinted (clear glass
// over one flat colour reads as a grey pill).
const LOOK: Record<AdminVariant, string> = {
  primary: "bg-[#1d1d1f] text-white",
  secondary: "bg-white text-[#1d1d1f]",
  danger: "bg-white text-[#d70015]",
  plain: "bg-[#e8e8ed] text-[#1d1d1f]",
};

type ButtonProps = Omit<GlassButtonProps, "material" | "tint" | "asChild"> & {
  variant?: AdminVariant;
};

export function AdminButton({ variant = "secondary", size = "md", className = "", type = "button", ...rest }: ButtonProps) {
  return <GlassButton material="tinted" size={size} type={type} className={`${LOOK[variant]} ${className}`} {...rest} />;
}

type LinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  variant?: AdminVariant;
  size?: "sm" | "md" | "lg";
};

export function AdminLink({ variant = "secondary", size = "md", className = "", children, ...rest }: LinkProps) {
  return (
    <GlassButton asChild material="tinted" size={size} className={`${LOOK[variant]} ${className}`}>
      <a {...rest}>{children}</a>
    </GlassButton>
  );
}

/* ------------------------------------------------------------------ Fields */

type AdminFieldProps = Omit<React.ComponentProps<typeof GlassInput>, "onValueChange"> & {
  label: string;
  onText?: (value: string) => void;
};

/** A labelled single-line field on tinted glass (admin surfaces are flat white). */
export function AdminField({ label, onText, name, className = "", ...rest }: AdminFieldProps) {
  return (
    <Field name={name} className="block">
      <FieldLabel className="mb-1.5 block text-[13px] font-semibold">{label}</FieldLabel>
      <GlassInput
        material="tinted"
        size="lg"
        clearable={false}
        className={`w-full bg-[#f5f5f7] ${className}`}
        onValueChange={onText ? (v) => onText(String(v ?? "")) : undefined}
        {...rest}
      />
      <GlassInputError match="valueMissing">Please fill this in.</GlassInputError>
      <GlassInputError match="typeMismatch">Enter a valid email address.</GlassInputError>
      <GlassInputError match="tooShort">Use at least 10 characters.</GlassInputError>
    </Field>
  );
}

/* ----------------------------------------------------------- Confirmations */

type Question = { title: string; message?: string; action: string };

const ask = createConfirm();
let question: Question = { title: "", action: "Delete" };
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => (listeners.add(fn), () => void listeners.delete(fn));

/**
 * Asks before something that can't be undone from the admin, on the glass
 * alert dialog. Resolves `true` only when the visitor chose the action.
 */
export function confirmAction(q: Question): Promise<boolean> {
  question = q;
  listeners.forEach((fn) => fn());
  return ask();
}

/** Mount once (in the admin layout): the dialog every `confirmAction` opens. */
export function ConfirmHost() {
  const q = useSyncExternalStore(subscribe, () => question, () => question);
  return (
    <GlassDialog alert controller={ask.controller}>
      <GlassDialogContent>
        <GlassDialogTitle>{q.title}</GlassDialogTitle>
        {q.message && <GlassDialogDescription>{q.message}</GlassDialogDescription>}
        <GlassDialogFooter>
          <GlassDialogClose>Cancel</GlassDialogClose>
          <GlassDialogClose variant="solid" value="confirm">
            {q.action}
          </GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  );
}

/* ----------------------------------------------------------------- Prompts */

type Prompt = { title: string; label: string; value: string; action: string; resolve: (v: string | null) => void } | null;

let prompting: Prompt = null;
const promptListeners = new Set<() => void>();
const onPrompt = (fn: () => void) => (promptListeners.add(fn), () => void promptListeners.delete(fn));
const emitPrompt = () => promptListeners.forEach((fn) => fn());

/** Asks for a short piece of text (a name) on a glass dialog. Resolves null on Cancel. */
export function promptText(q: { title: string; label: string; value?: string; action: string }): Promise<string | null> {
  prompting?.resolve(null);
  return new Promise((resolve) => {
    prompting = { ...q, value: q.value ?? "", resolve };
    emitPrompt();
  });
}

/** Mount once (in the admin layout): the dialog every `promptText` opens. */
export function PromptHost() {
  const q = useSyncExternalStore(onPrompt, () => prompting, () => null);
  return q ? <PromptDialog key={q.title + q.value} q={q} /> : null;
}

function PromptDialog({ q }: { q: NonNullable<Prompt> }) {
  const [text, setText] = useState(q.value);
  const finish = (value: string | null) => {
    if (prompting !== q) return;
    prompting = null;
    q.resolve(value);
    emitPrompt();
  };
  return (
    // A valid submit also closes the dialog, and that close can be reported before onSubmit runs:
    // cancel a tick later so a submitted name always wins.
    <GlassDialog open onOpenChange={(open) => !open && setTimeout(() => finish(null), 0)}>
      <GlassDialogContent>
        <GlassDialogTitle>{q.title}</GlassDialogTitle>
        <form
          method="dialog"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) finish(text.trim());
          }}
        >
          <Field name="value" className="mt-4 block">
            <FieldLabel className="mb-1.5 block text-[13px] font-semibold">{q.label}</FieldLabel>
            <GlassInput material="tinted" size="lg" required autoFocus className="w-full bg-[#f5f5f7]" value={text} onValueChange={(v) => setText(String(v ?? ""))} />
            <GlassInputError match="valueMissing">Please enter a name.</GlassInputError>
          </Field>
          <GlassDialogFooter>
            <GlassDialogClose>Cancel</GlassDialogClose>
            <GlassDialogClose type="submit" variant="solid">
              {q.action}
            </GlassDialogClose>
          </GlassDialogFooter>
        </form>
      </GlassDialogContent>
    </GlassDialog>
  );
}
