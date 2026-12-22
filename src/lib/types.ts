/**
 * Shared types. This file is imported by both server and client code, so it must
 * stay free of Node-only imports.
 */

/** A file stored in the CMS (Google Drive or the local store). */
export type MediaRef = {
  id: string;
  /** Intrinsic pixel width (images & videos). */
  w: number;
  /** Intrinsic pixel height. */
  h: number;
  mime: string;
  alt?: string;
};

export type Link = { label: string; href: string };

export type Person = {
  name: string;
  role: string;
  bio: string;
  photo: MediaRef | null;
  instagram: string;
};

export type TeamMember = { name: string; role: string; photo: MediaRef | null };

export type Service = {
  title: string;
  description: string;
  image: MediaRef | null;
  href: string;
};

export type Testimonial = {
  name: string;
  event: string;
  location: string;
  date: string;
  quote: string;
  photo: MediaRef | null;
  /** Uploaded testimonial video. */
  video: MediaRef | null;
  /** Alternative: a YouTube / Vimeo link. */
  videoUrl: string;
  featured: boolean;
};

export type ThemePreset = "monochrome" | "ivory" | "beige" | "noir";
export type DisplayFont = "instrument" | "cormorant" | "geist";

export type Content = {
  brand: {
    name: string;
    tagline: string;
    logo: MediaRef | null;
    /** Invert the logo to white over dark imagery (for dark logos). */
    invertLogoOnDark: boolean;
    showWordmark: boolean;
  };
  theme: {
    preset: ThemePreset;
    paper: string;
    ink: string;
    muted: string;
    surface: string;
    displayFont: DisplayFont;
  };
  seo: {
    title: string;
    description: string;
    keywords: string;
    ogImage: MediaRef | null;
    siteUrl: string;
  };
  contact: {
    phone: string;
    whatsapp: string;
    email: string;
    instagram: string;
    facebook: string;
    youtube: string;
    address: string;
    hours: string;
    mapUrl: string;
  };
  nav: {
    home: string;
    gallery: string;
    about: string;
    testimonials: string;
    contact: string;
    cta: string;
  };
  home: {
    hero: {
      eyebrow: string;
      title: string;
      subtitle: string;
      primaryCta: Link;
      secondaryCta: Link;
      media: MediaRef[];
      overlay: number;
    };
    statement: { eyebrow: string; text: string; signature: string };
    flow: {
      eyebrow: string;
      title: string;
      subtitle: string;
      cta: Link;
      /** "featured" = gallery items marked featured; "latest" = newest; "custom" = images below. */
      source: "featured" | "latest" | "custom";
      images: MediaRef[];
    };
    services: { eyebrow: string; title: string; subtitle: string; items: Service[] };
    stats: { items: { value: string; label: string }[] };
    about: { eyebrow: string; title: string; text: string; image: MediaRef | null; cta: Link };
    testimonials: { eyebrow: string; title: string; cta: Link };
    cta: { title: string; text: string; button: Link; image: MediaRef | null };
  };
  gallery: {
    eyebrow: string;
    title: string;
    intro: string;
    allLabel: string;
    /** Keep the gallery flowing forever by cycling through the collection. */
    infinite: boolean;
    showCaptions: boolean;
    sort: "newest" | "oldest" | "name";
    pageSize: number;
  };
  about: {
    hero: { eyebrow: string; title: string; text: string; image: MediaRef | null };
    peopleTitle: string;
    people: Person[];
    story: { eyebrow: string; title: string; text: string; images: MediaRef[] };
    values: { eyebrow: string; title: string; items: { title: string; text: string }[] };
    showTeam: boolean;
    cta: { title: string; text: string; button: Link };
  };
  testimonials: {
    hero: { eyebrow: string; title: string; text: string };
    videosTitle: string;
    videosSubtitle: string;
    quotesTitle: string;
    items: Testimonial[];
    showTeam: boolean;
  };
  team: { eyebrow: string; title: string; subtitle: string; members: TeamMember[] };
  contactPage: {
    eyebrow: string;
    title: string;
    text: string;
    image: MediaRef | null;
    formTitle: string;
    eventTypes: string[];
    submitLabel: string;
    successTitle: string;
    successText: string;
    privacyNote: string;
  };
  footer: { headline: string; text: string; copyright: string };
};

export type GalleryItem = {
  id: string;
  w: number;
  h: number;
  mime: string;
  caption: string;
  category: string;
  categoryId: string;
  featured: boolean;
  createdTime: string;
  name: string;
};

export type GalleryCategory = { id: string; name: string; count: number };

export type Enquiry = {
  id: string;
  name: string;
  email: string;
  phone: string;
  eventType: string;
  eventDate: string;
  location: string;
  message: string;
  createdAt: string;
  status: "new" | "read" | "archived";
};

export type MediaFile = {
  id: string;
  name: string;
  mime: string;
  w: number;
  h: number;
  size: number;
  createdTime: string;
};
