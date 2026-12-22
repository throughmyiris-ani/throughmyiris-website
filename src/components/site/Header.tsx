"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { useLenis } from "lenis/react";
import { Logo, type LogoImage } from "./Logo";
import { GlassButton } from "@/components/liquid-glass/glass-button";

export type NavItem = { href: string; label: string };

type Props = {
  items: NavItem[];
  cta: NavItem;
  brand: { name: string; tagline: string; logo: LogoImage; invertOnDark: boolean; showWordmark: boolean };
  contact: { phone: string; email: string; instagram: string };
};

/** Routes whose first section is a full-bleed dark image the header floats over. */
const OVERLAY_ROUTES = new Set(["/"]);

export function Header({ items, cta, brand, contact }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [overHero, setOverHero] = useState(OVERLAY_ROUTES.has(pathname));
  const lastY = useRef(0);
  const lenis = useLenis();

  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        setOverHero(OVERLAY_ROUTES.has(pathname) && y < window.innerHeight - 80);
        const delta = y - lastY.current;
        if (Math.abs(delta) > 6) setHidden(delta > 0 && y > 320);
        lastY.current = y;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [pathname]);

  // Let sticky page elements (e.g. the gallery filters) sit below the bar
  // while it is showing, and take its place while it is tucked away.
  const tucked = hidden && !open;
  // Before paint, so the bars that follow the header start moving in the same frame it does.
  useLayoutEffect(() => {
    document.documentElement.dataset.header = tucked ? "hidden" : "shown";
  }, [tucked]);

  // Close the menu on navigation (state adjusted during render, no effect needed).
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setOpen(false);
  }

  // Lock scrolling while the mobile menu is open.
  useEffect(() => {
    if (open) lenis?.stop();
    else lenis?.start();
    document.documentElement.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, lenis]);

  const onDark = overHero && !open;

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-paper"
      >
        Skip to content
      </a>
      <header
        data-on-dark={onDark}
        className={`fixed inset-x-0 top-0 z-50 transition-[translate,background-color,color,border-color] duration-500 ease-apple ${
          tucked ? "-translate-y-full focus-within:translate-y-0" : "translate-y-0"
        } ${open ? "border-b border-transparent" : onDark ? "glass-dark border-b border-white/10" : "glass border-b hairline"} ${onDark ? "text-white" : "text-ink"}`}
      >
        <div className="container-x flex h-[var(--header-h)] items-center justify-between gap-6">
          <Link href="/" className="relative z-10 flex items-center gap-3" aria-label={brand.showWordmark ? undefined : `${brand.name} — home`}>
            <Logo image={brand.logo} invert={brand.invertOnDark} className="h-9 w-9" />
            {brand.showWordmark && (
              <span className="flex flex-col leading-none">
                <span className="font-display text-[21px] tracking-[-0.01em]">{brand.name}</span>
                {brand.tagline && (
                  <span className="mt-[3px] text-[9.5px] font-medium uppercase tracking-[0.28em] opacity-60">
                    {brand.tagline}
                  </span>
                )}
              </span>
            )}
          </Link>

          <nav aria-label="Main" className="hidden md:block">
            <ul className="flex items-center gap-1 lg:gap-2">
              {items.map((item) => {
                const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`relative rounded-full px-3 py-2 text-[13px] tracking-[-0.01em] transition-opacity duration-300 hover:opacity-100 ${
                        active ? "opacity-100" : "opacity-70"
                      }`}
                    >
                      {item.label}
                      {active && (
                        <m.span
                          layoutId="nav-dot"
                          className="absolute bottom-0.5 left-1/2 h-[3px] w-[3px] -translate-x-1/2 rounded-full bg-current"
                        />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="relative z-10 flex items-center gap-2">
            <span className="hidden sm:contents">
              {onDark ? (
                <GlassButton asChild size="sm" className="text-white">
                  <Link href={cta.href}>{cta.label}</Link>
                </GlassButton>
              ) : (
                <GlassButton asChild size="sm" material="tinted" className="bg-ink text-paper">
                  <Link href={cta.href}>{cta.label}</Link>
                </GlassButton>
              )}
            </span>
            <span className="-mr-1 md:hidden">
            <GlassButton
              type="button"
              size="md"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              className={`w-10 !px-0 ${onDark ? "text-white" : "text-ink"}`}
            >
              <span className="relative block h-[10px] w-[22px]">
                <span
                  className={`absolute left-0 h-[1.5px] w-full bg-current transition-transform duration-500 ease-apple ${
                    open ? "top-1/2 -translate-y-1/2 rotate-45" : "top-0"
                  }`}
                />
                <span
                  className={`absolute left-0 h-[1.5px] w-full bg-current transition-transform duration-500 ease-apple ${
                    open ? "top-1/2 -translate-y-1/2 -rotate-45" : "bottom-0"
                  }`}
                />
              </span>
            </GlassButton>
            </span>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <m.div
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="fixed inset-0 z-40 flex flex-col bg-paper text-ink md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.3 } }}
            transition={{ duration: 0.35 }}
            data-lenis-prevent
          >
            <nav aria-label="Mobile" className="container-x flex flex-1 flex-col justify-center pt-[var(--header-h)]">
              <ul className="space-y-1">
                {items.map((item, i) => (
                  <m.li
                    key={item.href}
                    initial={{ opacity: 0, y: 24 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.06 + i * 0.05, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <Link
                      href={item.href}
                      className="block py-1.5 font-display text-[clamp(2.6rem,11vw,4rem)] leading-[1.05] tracking-[-0.02em]"
                    >
                      {item.label}
                    </Link>
                  </m.li>
                ))}
              </ul>
              <m.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.35, duration: 0.6 }}
                className="mt-10"
              >
                <GlassButton asChild size="lg" material="tinted" className="w-full bg-ink text-paper">
                  <Link href={cta.href}>{cta.label}</Link>
                </GlassButton>
              </m.div>
            </nav>
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.45, duration: 0.6 }}
              className="container-x space-y-1 pb-[max(2rem,env(safe-area-inset-bottom))] text-[15px] text-muted"
            >
              {contact.phone && (
                <a className="block" href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`}>
                  {contact.phone}
                </a>
              )}
              {contact.email && (
                <a className="block" href={`mailto:${contact.email}`}>
                  {contact.email}
                </a>
              )}
              {contact.instagram && (
                <a className="block" href={contact.instagram} target="_blank" rel="noreferrer">
                  Instagram
                </a>
              )}
            </m.div>
          </m.div>
        )}
      </AnimatePresence>
    </>
  );
}
