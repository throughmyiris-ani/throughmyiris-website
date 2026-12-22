"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, m } from "motion/react";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { GlassButton } from "@/components/liquid-glass/glass-button";
import { GlassActionButton } from "@/components/liquid-glass/glass-action-button";
import { GlassInput, GlassInputError } from "@/components/liquid-glass/glass-input";
import { Checkbox } from "@/components/liquid-glass/controls/Checkbox";
import { FieldSelect } from "./FieldSelect";
import { FORM_GLASS, GlassTextarea } from "./GlassTextarea";
import { submitEnquiry, type EnquiryState } from "@/app/(site)/contact/actions";


type Props = {
  eventTypes: string[];
  submitLabel: string;
  successTitle: string;
  successText: string;
  privacyNote: string;
  whatsapp: string;
};

const noop = () => () => {};
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function ContactForm({ eventTypes, submitLabel, successTitle, successText, privacyNote, whatsapp }: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const sendRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<EnquiryState>({ ok: false });
  const [done, setDone] = useState(false);
  const [dateUnknown, setDateUnknown] = useState(false);
  // An empty date field shows its format (dd-mm-yyyy) in grey, as the other fields show their placeholders.
  const [datePicked, setDatePicked] = useState(false);
  // The earliest date is today, which only the visitor's browser knows: it is set after
  // hydration, never in the prerendered page.
  const inBrowser = useSyncExternalStore(noop, () => true, () => false);

  const v = state.values ?? {};
  const err = state.errors ?? {};

  // The glass button shows the real work: pending while the server saves the
  // enquiry, a tick once it has, and the message under it if it could not.
  const send = async () => {
    const form = formRef.current;
    if (!form) return;
    if (!form.checkValidity()) {
      form.requestSubmit(); // lets each field shake and show its message
      throw new Error("invalid");
    }
    const result = await submitEnquiry(state, new FormData(form));
    setState(result);
    if (!result.ok) throw new Error(result.message || "Not sent");
    setTimeout(() => setDone(true), 1100); // let the tick land first
  };


  return (
    <AnimatePresence mode="wait">
      {done ? (
        <m.div
          key="done"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="flex min-h-[28rem] flex-col items-start justify-center"
          role="status"
        >
          <span className="mb-8 grid h-14 w-14 place-items-center rounded-full bg-ink text-paper">
            <svg width="22" height="16" viewBox="0 0 22 16" aria-hidden>
              <path d="M1 8l6.5 6.5L21 1" fill="none" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </span>
          <h2 className="t-h2">{successTitle}</h2>
          <p className="t-lead mt-5 max-w-md text-muted">{successText}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <GlassButton asChild material="tinted" size="lg" className="bg-ink text-paper">
              <Link href="/gallery">Browse the gallery</Link>
            </GlassButton>
            {whatsapp && (
              <GlassButton asChild size="lg">
                <a href={`https://wa.me/${whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">
                  Message on WhatsApp
                </a>
              </GlassButton>
            )}
          </div>
        </m.div>
      ) : (
        <m.form
          key="form"
          ref={formRef}
          onSubmit={(e) => {
            e.preventDefault();
            sendRef.current?.querySelector("button")?.click(); // Enter in a field sends, through the glass button
          }}
          className="relative grid gap-x-5 gap-y-7 sm:grid-cols-2"
          exit={{ opacity: 0, y: -12 }}
        >
          <TextField label="Your name" name="name" required autoComplete="name" placeholder="Your full name" defaultValue={v.name} error={err.name}
            messages={{ valueMissing: "Please tell us your name.", tooShort: "Please tell us your full name." }} minLength={2} />
          <TextField label="Email" name="email" type="email" required autoComplete="email" inputMode="email" placeholder="you@example.com" defaultValue={v.email} error={err.email}
            messages={{ valueMissing: "Enter your email address.", typeMismatch: "Enter a valid email address." }} />
          <TextField label="Phone / WhatsApp" name="phone" type="tel" required autoComplete="tel" inputMode="tel" placeholder="+91 98765 43210" defaultValue={v.phone} error={err.phone}
            pattern="[+0-9 ()\-]{7,20}" messages={{ valueMissing: "Enter a number we can reach you on.", patternMismatch: "Enter a valid phone number." }} />

          <FieldSelect label="Occasion" name="eventType" placeholder="Choose one" defaultValue={v.eventType} options={eventTypes} />

          <div className="relative min-w-0">
          {/* Beside the label but outside the Field, so it is read as "Not fixed yet", not as the field's own label. */}
          <div className="absolute top-0 right-0 flex h-5 items-center">
            <Checkbox label="Not fixed yet" size="sm" color="#1d1d1f" checked={dateUnknown} onChange={setDateUnknown} />
          </div>
          <Field name="eventDate" invalid={err.eventDate ? true : undefined} className="min-w-0">
            <FieldLabel className="mb-2 block text-[13px] leading-5 font-medium">Event date</FieldLabel>
            {/* A date field like the others: the phone's or browser's own calendar opens from it.
                "Not fixed yet" switches it off, and a switched-off field is not sent. */}
            <GlassInput
              size="lg"
              type="date"
              clearable={false}
              disabled={dateUnknown}
              defaultValue={v.eventDate}
              onValueChange={(value) => setDatePicked(Boolean(value))}
              min={inBrowser ? iso(new Date()) : undefined}
              max={inBrowser ? iso(new Date(new Date().getFullYear() + 3, 11, 31)) : undefined}
              material="tinted"
              optics={FORM_GLASS}
              className="form-field w-full border border-black/10 bg-white text-ink"
              inputClassName={`[&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-60 ${datePicked || v.eventDate ? "" : "font-normal text-ink/50"}`}
            />
            <GlassInputError match="rangeUnderflow">That date has already passed.</GlassInputError>
            {err.eventDate && <GlassInputError match={true}>{err.eventDate}</GlassInputError>}
          </Field>
          </div>

          <TextField label="Location / venue" name="location" autoComplete="address-level2" defaultValue={v.location} placeholder="City or venue" />

          <div className="sm:col-span-2">
            <label htmlFor="message" className="mb-2 block text-[13px] leading-5 font-medium">
              Tell us about your plans
            </label>
            <GlassTextarea
              id="message"
              name="message"
              rows={5}
              maxLength={2000}
              defaultValue={v.message}
              placeholder="Guest count, the feel you're after, anything you'd love us to know…"
            />
          </div>

          {/* Honeypot */}
          <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>
              Company <input name="company" tabIndex={-1} autoComplete="off" />
            </label>
          </div>

          <div className="flex flex-col gap-4 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[13px] text-muted">{privacyNote}</p>
            <div ref={sendRef} className="shrink-0">
            <GlassActionButton
              material="tinted"
              size="lg"
              className="bg-ink text-paper"
              pendingLabel="Sending"
              successLabel="Sent"
              errorLabel="Try again"
              onAction={send}
              onActionError={() => {}}
            >
              {submitLabel}
            </GlassActionButton>
            </div>
          </div>
          {state.message && !state.ok && (
            <p role="alert" className="text-[14px] text-red-600 sm:col-span-2">
              {state.message}
            </p>
          )}
        </m.form>
      )}
    </AnimatePresence>
  );
}

type TextFieldProps = Omit<React.ComponentProps<typeof GlassInput>, "name"> & {
  label: string;
  name: string;
  error?: string;
  messages?: Partial<Record<"valueMissing" | "typeMismatch" | "patternMismatch" | "tooShort", string>>;
};

function TextField({ label, name, error, required, messages = {}, className = "", ...rest }: TextFieldProps) {
  return (
    <Field name={name} invalid={error ? true : undefined} className={`min-w-0 ${className}`}>
      <FieldLabel className="mb-2 block text-[13px] leading-5 font-medium">
        {label}
        {required && <span className="text-muted"> *</span>}
      </FieldLabel>
      <GlassInput size="lg" required={required} clearLabel={`Clear ${label.toLowerCase()}`} material="tinted" optics={FORM_GLASS} className="form-field w-full border border-black/10 bg-white text-ink" {...rest} />
      {Object.entries(messages).map(([match, text]) => (
        <GlassInputError key={match} match={match as "valueMissing"}>
          {text}
        </GlassInputError>
      ))}
      {error && <GlassInputError match={true}>{error}</GlassInputError>}
    </Field>
  );
}
