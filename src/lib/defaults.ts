import type { Content, ThemePreset } from "./types";

export const THEME_PRESETS: Record<
  ThemePreset,
  { label: string; paper: string; ink: string; muted: string; surface: string }
> = {
  monochrome: { label: "Monochrome", paper: "#ffffff", ink: "#0b0b0c", muted: "#6e6e73", surface: "#f5f5f7" },
  ivory: { label: "Ivory", paper: "#fbfaf7", ink: "#111110", muted: "#6f6c66", surface: "#f2f0ea" },
  beige: { label: "Warm beige", paper: "#f4efe6", ink: "#1c1a17", muted: "#756d62", surface: "#ebe3d6" },
  noir: { label: "Noir", paper: "#0b0b0c", ink: "#f5f5f7", muted: "#a1a1a6", surface: "#161617" },
};

/**
 * The default site content. Every value here can be changed from /admin; it is
 * also used to fill in any field missing from the stored content.json.
 */
export const DEFAULT_CONTENT: Content = {
  brand: {
    name: "Through My Iris",
    tagline: "Photography",
    logo: null,
    invertLogoOnDark: true,
    showWordmark: true,
  },
  theme: { preset: "monochrome", ...pickTheme("monochrome"), displayFont: "instrument" },
  seo: {
    title: "Through My Iris — Wedding & Portrait Photography",
    description:
      "Through My Iris is a photography studio capturing weddings, portraits and celebrations with a quiet, timeless eye.",
    keywords: "wedding photography, candid photography, portrait photographer, pre-wedding shoot, Through My Iris",
    ogImage: null,
    siteUrl: "",
  },
  contact: {
    phone: "+91 93618 72983",
    whatsapp: "919361872983",
    email: "throughmyirisoffice@gmail.com",
    instagram: "https://www.instagram.com/throughmyiris___",
    facebook: "https://www.facebook.com/219188118177554",
    youtube: "",
    address: "Tamil Nadu, India — available worldwide",
    hours: "Mon – Sat, 10am – 7pm",
    mapUrl: "",
  },
  nav: {
    home: "Home",
    gallery: "Gallery",
    about: "About",
    testimonials: "Stories",
    contact: "Contact",
    cta: "Enquire",
  },
  home: {
    hero: {
      eyebrow: "Through My Iris Photography",
      title: "Moments, kept honestly.",
      subtitle: "Weddings, portraits and celebrations — photographed with patience, light and a quiet eye.",
      primaryCta: { label: "View the gallery", href: "/gallery" },
      secondaryCta: { label: "Check your date", href: "/contact" },
      media: [],
      overlay: 35,
    },
    statement: {
      eyebrow: "Our approach",
      text: "We don't direct your day. We watch it closely — the glance before the vows, the laugh nobody planned, the hands that held on a little longer — and we keep it, exactly as it felt.",
      signature: "— Through My Iris",
    },
    flow: {
      eyebrow: "Selected work",
      title: "An endless reel of real moments.",
      subtitle: "A living collection, updated after every story we tell.",
      cta: { label: "Enter the gallery", href: "/gallery" },
      source: "featured",
      images: [],
    },
    services: {
      eyebrow: "What we do",
      title: "Every kind of beautiful.",
      subtitle: "From intimate portraits to three-day celebrations.",
      items: [
        { title: "Weddings", description: "Candid, unhurried coverage of your whole celebration.", image: null, href: "/gallery" },
        { title: "Pre-wedding", description: "Relaxed sessions in places that mean something to you.", image: null, href: "/gallery" },
        { title: "Portraits", description: "Editorial portraits for individuals, families and brands.", image: null, href: "/gallery" },
        { title: "Celebrations", description: "Birthdays, baby showers, engagements and everything between.", image: null, href: "/gallery" },
      ],
    },
    stats: {
      items: [
        { value: "250+", label: "Stories told" },
        { value: "8 yrs", label: "Behind the lens" },
        { value: "40+", label: "Cities travelled" },
        { value: "100%", label: "Heart, every time" },
      ],
    },
    about: {
      eyebrow: "The studio",
      title: "Two friends, one way of seeing.",
      text: "Through My Iris began with a borrowed camera and a habit of noticing. Today we are a small, close-knit team photographing people we come to care about.",
      image: null,
      cta: { label: "Meet us", href: "/about" },
    },
    testimonials: {
      eyebrow: "Kind words",
      title: "In their words.",
      cta: { label: "Read their stories", href: "/testimonials" },
    },
    cta: {
      title: "Let's tell your story.",
      text: "Share your date and a little about your plans. We reply within a day.",
      button: { label: "Start an enquiry", href: "/contact" },
      image: null,
    },
  },
  gallery: {
    eyebrow: "Portfolio",
    title: "The gallery",
    intro: "Keep scrolling — the collection keeps flowing.",
    allLabel: "All",
    infinite: true,
    showCaptions: true,
    sort: "newest",
    pageSize: 24,
  },
  about: {
    hero: {
      eyebrow: "About us",
      title: "We photograph feelings, not poses.",
      text: "A small studio built on friendship, curiosity and the belief that the best photographs are the ones you didn't see coming.",
      image: null,
    },
    peopleTitle: "The people behind the lens",
    people: [
      {
        name: "Anirudhan",
        role: "Founder & Lead Photographer",
        bio: "Anirudhan started Through My Iris to make photographs that feel like memories rather than productions. He leads every wedding personally and obsesses over light.",
        photo: null,
        instagram: "",
      },
      {
        name: "Partner Name",
        role: "Co-founder & Creative Director",
        bio: "Our creative director shapes the look of every story — from the first call to the final album — and makes sure each couple feels completely at ease.",
        photo: null,
        instagram: "",
      },
    ],
    story: {
      eyebrow: "Our story",
      title: "Started with a borrowed camera.",
      text: "What began as photographing friends' weddings on weekends slowly became a calling.\n\nWe stayed small on purpose. It means we can say yes to the details, travel with you, and treat every gallery as if it were our own family's.",
      images: [],
    },
    values: {
      eyebrow: "What we believe",
      title: "Quietly, carefully, honestly.",
      items: [
        { title: "Unposed", text: "We guide gently, then step back and let real moments happen." },
        { title: "Timeless", text: "Natural colour and honest edits that will still feel right in thirty years." },
        { title: "Personal", text: "A small team, so the people you meet are the people who show up." },
      ],
    },
    showTeam: true,
    cta: { title: "We'd love to hear from you.", text: "Tell us about your day.", button: { label: "Get in touch", href: "/contact" } },
  },
  testimonials: {
    hero: {
      eyebrow: "Stories",
      title: "Told by the people who lived them.",
      text: "Every gallery is a relationship. Here is what our couples and families say about working with us.",
    },
    videosTitle: "On film",
    videosSubtitle: "Couples sharing their experience, in their own words.",
    quotesTitle: "Notes we treasure",
    items: [
      {
        name: "Priya & Karthik",
        event: "Wedding",
        location: "Coimbatore",
        date: "2026",
        quote: "We barely noticed them all day — and then the photos arrived and we cried at every single one. They caught moments we didn't even know happened.",
        photo: null,
        video: null,
        videoUrl: "",
        featured: true,
      },
      {
        name: "Divya & Arun",
        event: "Pre-wedding",
        location: "Ooty",
        date: "2026",
        quote: "Calm, kind and incredibly patient. It felt like a day out with friends who happened to be brilliant photographers.",
        photo: null,
        video: null,
        videoUrl: "",
        featured: true,
      },
      {
        name: "The Raghavan Family",
        event: "Family portraits",
        location: "Chennai",
        date: "2025",
        quote: "Three generations, one afternoon, zero stress. These portraits are now on every wall of our home.",
        photo: null,
        video: null,
        videoUrl: "",
        featured: true,
      },
    ],
    showTeam: true,
  },
  team: {
    eyebrow: "The team",
    title: "Small team. Big hearts.",
    subtitle: "The photographers, filmmakers and editors who bring every story home.",
    members: [
      { name: "Anirudhan", role: "Lead Photographer", photo: null },
      { name: "Partner Name", role: "Creative Director", photo: null },
      { name: "Team Member", role: "Cinematographer", photo: null },
      { name: "Team Member", role: "Editor", photo: null },
    ],
  },
  contactPage: {
    eyebrow: "Contact",
    title: "Tell us about your day.",
    text: "Share a few details and we'll get back within 24 hours with availability and a tailored quote.",
    image: null,
    formTitle: "Enquiry",
    eventTypes: ["Wedding", "Pre-wedding", "Engagement", "Portraits", "Birthday / Celebration", "Other"],
    submitLabel: "Send enquiry",
    successTitle: "Thank you — we've got it.",
    successText: "We'll be in touch within 24 hours. In the meantime, feel free to browse the gallery.",
    privacyNote: "We'll only use your details to reply to your enquiry.",
  },
  footer: {
    headline: "Through My Iris",
    text: "Wedding, portrait and celebration photography.",
    copyright: "All rights reserved.",
  },
};

export function pickTheme(preset: ThemePreset) {
  const { paper, ink, muted, surface } = THEME_PRESETS[preset];
  return { paper, ink, muted, surface };
}

/**
 * Deep-merge stored content over the defaults so that new fields added in code
 * never crash older content.json files. Arrays from storage always win.
 */
export function normalizeContent(stored: unknown): Content {
  return mergeDeep(DEFAULT_CONTENT, stored) as Content;
}

/** An "empty" copy of a value with the same shape (used as a list-item template). */
export function blankOf(v: unknown): unknown {
  if (Array.isArray(v)) return [];
  if (isPlainObject(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, blankOf(x)]));
  if (typeof v === "string") return "";
  if (typeof v === "number") return 0;
  if (typeof v === "boolean") return false;
  return null;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function mergeDeep(base: unknown, over: unknown): unknown {
  if (over === undefined) return structuredClone(base);
  if (Array.isArray(base)) {
    if (!Array.isArray(over)) return structuredClone(base);
    const template = base[0];
    if (isPlainObject(template)) {
      const blank = blankOf(template);
      return over.filter(isPlainObject).map((item) => mergeDeep(blank, item));
    }
    if (typeof template === "string") return over.filter((x) => typeof x === "string");
    // Arrays of media references (empty by default).
    return over.filter((x) => isPlainObject(x) && typeof x.id === "string");
  }
  if (isPlainObject(base)) {
    // `null` is a legitimate value for optional media fields only.
    if (!isPlainObject(over)) return structuredClone(base);
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(base)) out[key] = mergeDeep(base[key], over[key]);
    return out;
  }
  if (base === null) {
    // Optional media slot: accept an object that looks like a MediaRef, or null.
    return isPlainObject(over) && typeof over.id === "string" ? over : null;
  }
  return typeof over === typeof base ? over : base;
}
