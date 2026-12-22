"use client";

import Link from "next/link";
import { GlassButton, type GlassButtonProps } from "@/components/liquid-glass/glass-button";

type Props = {
  href: string;
  children: React.ReactNode;
  size?: GlassButtonProps["size"];
  material?: GlassButtonProps["material"];
  /** Clear glass: how much tint covers the backdrop (0–1). */
  tint?: number;
  className?: string;
  /** Opens in a new tab (WhatsApp, Instagram…). */
  external?: boolean;
};

/**
 * A link drawn as a Liquid Glass button. The link element is created here, in
 * the client, because `asChild` needs a real element child, which a Server
 * Component cannot hand across the boundary.
 */
export function GlassLink({ href, children, size = "lg", material = "clear", tint, className, external }: Props) {
  const isExternal = external ?? /^(https?:|mailto:|tel:)/.test(href);
  return (
    <GlassButton asChild size={size} material={material} tint={tint} className={className}>
      {isExternal ? (
        <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
          {children}
        </a>
      ) : (
        <Link href={href}>{children}</Link>
      )}
    </GlassButton>
  );
}
