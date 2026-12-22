"use client";

// The enquiry form's select: the kit's GlassSelect, put together from the kit's own parts so its
// button can wear the same solid white glass as the form's text fields. `data-glass-fill` makes the
// glass take the button's CSS background whole; GlassSelect's clear button reads grey next to them.

import { Select, SelectContent, SelectItem, SelectLabel, SelectList, SelectTrigger, SelectValue } from "@ui-sdk/react/select";
import type { CSSProperties } from "react";
import { GlassPopupAnchor, GlassPopupSurface, useGlassPopup } from "@/components/liquid-glass/glass-popup";

type Props = {
  label: string;
  name: string;
  placeholder: string;
  options: string[];
  defaultValue?: string | null;
  className?: string;
};

export function FieldSelect({ label, name, placeholder, options, defaultValue, className = "" }: Props) {
  const popup = useGlassPopup({ matchWidth: true });
  return (
    <Select defaultValue={defaultValue ?? null} placeholder={placeholder} name={name}>
      <div className={`flex min-w-0 flex-col ${className}`}>
        <SelectLabel className="mb-2 block text-[13px] leading-5 font-medium">{label}</SelectLabel>
        <SelectTrigger
          data-glass-host=""
          data-glass-fill=""
          className="flex h-12 w-full cursor-pointer items-center justify-between rounded-full border border-black/10 bg-white pr-4 pl-[18px] text-[16px] font-medium text-ink outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF] data-[placeholder]:font-normal data-[placeholder]:text-ink/50"
        >
          <GlassPopupAnchor popup={popup} />
          <SelectValue />
          <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0 opacity-60">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </SelectTrigger>
      </div>
      <SelectContent
        data-glass-popup=""
        data-glass-skip=""
        sideOffset={12}
        className="rounded-3xl p-1.5 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
      >
        <GlassPopupSurface popup={popup} />
        <SelectList className="max-h-72 overflow-y-auto rounded-[18px] outline-none">
          {options.map((o, i) => (
            <SelectItem
              key={o}
              value={o}
              style={{ "--glass-i": i } as CSSProperties}
              className="relative flex h-10 cursor-pointer items-center rounded-2xl px-3.5 font-medium outline-none select-none data-[highlighted]:bg-black/8 data-[selected]:font-semibold"
            >
              {o}
            </SelectItem>
          ))}
        </SelectList>
      </SelectContent>
    </Select>
  );
}
