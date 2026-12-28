import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Geist, Instrument_Serif } from "next/font/google";
import { getContent } from "@/lib/data";
import { mediaUrl } from "@/lib/schema";
import { photoFile } from "@/lib/photo-loader";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"], display: "swap" });
const instrument = Instrument_Serif({
  variable: "--font-instrument",
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
});
const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  weight: ["400", "500"],
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

const DISPLAY_FONT = {
  instrument: "var(--font-instrument)",
  cormorant: "var(--font-cormorant)",
  geist: "var(--font-geist)",
} as const;

export async function generateMetadata(): Promise<Metadata> {
  const { seo, brand } = await getContent();
  const base = seo.siteUrl || process.env.SITE_URL || "http://localhost:3000";
  const og = seo.ogImage ? photoFile(mediaUrl(seo.ogImage.id), 1200) : "/brand/og.jpg";
  return {
    metadataBase: new URL(base),
    title: { default: seo.title, template: `%s — ${brand.name}` },
    description: seo.description,
    keywords: seo.keywords.split(",").map((k) => k.trim()).filter(Boolean),
    applicationName: brand.name,
    openGraph: {
      type: "website",
      siteName: brand.name,
      title: seo.title,
      description: seo.description,
      images: [{ url: og, width: seo.ogImage?.w || 1200, height: seo.ogImage?.h || 630 }],
    },
    twitter: { card: "summary_large_image", title: seo.title, description: seo.description, images: [og] },
    formatDetection: { telephone: false },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const { theme } = await getContent();
  return { themeColor: theme.paper, width: "device-width", initialScale: 1, viewportFit: "cover" };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { theme } = await getContent();
  const css = `:root{--paper:${safeColor(theme.paper)};--ink:${safeColor(theme.ink)};--muted:${safeColor(theme.muted)};--surface:${safeColor(theme.surface)};--font-display-active:${DISPLAY_FONT[theme.displayFont] ?? DISPLAY_FONT.instrument};}`;
  const dark = isDark(theme.paper);
  return (
    <html
      lang="en"
      data-tone={dark ? "dark" : "light"}
      className={`${geist.variable} ${instrument.variable} ${cormorant.variable}`}
      suppressHydrationWarning
    >
      <head>
        <style dangerouslySetInnerHTML={{ __html: css }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

function safeColor(c: string) {
  return /^#[0-9a-f]{3,8}$/i.test(c) ? c : "#000";
}

function isDark(hex: string) {
  const m = /^#?([0-9a-f]{6})/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
}
