"use client";

import { AdminButton, AdminLink } from "./glass";
import { GlassActionButton } from "@/components/liquid-glass/glass-action-button";
import { GlassSelect } from "@/components/liquid-glass/glass-select";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Cloud,
  HardDrive,
  Images,
  Inbox,
  LayoutDashboard,
  Library,
  LogOut,
  Mail,
  Palette,
  Search,
  Shield,
  type LucideIcon,
  FileText,
  Phone,
  Menu,
  PanelBottom,
  Store,
} from "lucide-react";
import { getImageProps } from "next/image";
import { toast } from "@/components/liquid-glass/glass-toast";
import type { Content } from "@/lib/types";
import { SECTIONS } from "@/lib/schema";
import { loadContent, loadOverview, logout, saveContent } from "@/app/admin/actions";
import { FieldList } from "./Fields";
import { GalleryManager } from "./GalleryManager";
import { MediaLibrary } from "./MediaLibrary";
import { Enquiries } from "./Enquiries";
import { Security } from "./Security";
import { DriveSettings } from "./DriveSettings";
import { EmailSettings } from "./EmailSettings";

type View = "overview" | "gallery" | "media" | "enquiries" | "drive" | "email" | "security" | `section:${string}`;

const SECTION_ICONS: Record<string, LucideIcon> = {
  brand: Store,
  theme: Palette,
  seo: Search,
  contact: Phone,
  nav: Menu,
  footer: PanelBottom,
};

type Overview = {
  galleryCount: number;
  featuredCount: number;
  categoryCount: number;
  mediaCount: number;
  newEnquiries: number;
  totalEnquiries: number;
  rootId: string;
};

const TOOL_VIEWS = ["overview", "gallery", "media", "enquiries", "drive", "email", "security"] as const;

/** "#gallery" → the photo manager; "#edit-gallery" → the gallery page's text. */
function viewFromHash(): View | null {
  const h = decodeURIComponent(location.hash.slice(1));
  if (!h) return null;
  if ((TOOL_VIEWS as readonly string[]).includes(h)) return h as View;
  const id = h.startsWith("edit-") ? h.slice(5) : h;
  return SECTIONS.some((s) => s.id === id) ? `section:${id}` : null;
}

export function AdminApp({ email, storage }: { email: string; storage: "drive" | "local" }) {
  const [view, setViewState] = useState<View>("overview");
  const [content, setContent] = useState<Content | null>(null);
  const [savedJson, setSavedJson] = useState("");
  const [saving, setSaving] = useState(false);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [newEnquiries, setNewEnquiries] = useState(0);

  const dirty = content !== null && JSON.stringify(content) !== savedJson;

  const setView = useCallback((v: View) => {
    setViewState(v);
    // Page sections get an "edit-" prefix: the "gallery" page settings must
    // not share a URL with the Gallery photo manager.
    history.replaceState(null, "", `#${v.replace("section:", "edit-")}`);
    window.scrollTo({ top: 0 });
  }, []);

  // Follow the URL hash (deep links, back/forward).
  useEffect(() => {
    const sync = () => {
      const v = viewFromHash();
      if (v) setViewState(v);
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  // Restore the view from the URL hash on first load.
  useEffect(() => {
    const v = viewFromHash();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from URL hash after hydration
    if (v) setViewState(v);
  }, []);

  const refreshOverview = useCallback(async () => {
    const res = await loadOverview();
    if (res.ok) {
      setOverview(res.data);
      setNewEnquiries(res.data.newEnquiries);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const res = await loadContent();
      if (!res.ok) return toast.error(res.error);
      setContent(res.data);
      setSavedJson(JSON.stringify(res.data));
    })();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch on mount; state is set after await
    refreshOverview();
  }, [refreshOverview]);

  /** Publishes the draft. Resolves true when it is live. */
  const save = useCallback(async () => {
    if (!content || saving) return false;
    setSaving(true);
    const res = await saveContent(content);
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      return false;
    }
    setContent(res.data);
    setSavedJson(JSON.stringify(res.data));
    toast.success("Published — your changes are live");
    return true;
  }, [content, saving]);

  // ⌘/Ctrl + S to save; warn before leaving with unsaved changes.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [save, dirty]);

  const usedIds = useMemo(() => {
    const ids = new Set<string>();
    if (content) for (const m of JSON.stringify(content).matchAll(/"id":"([^"]+)"/g)) ids.add(m[1]);
    return ids;
  }, [content]);

  const section = view.startsWith("section:") ? SECTIONS.find((s) => `section:${s.id}` === view) : null;

  const nav: { group: string; items: { view: View; label: string; icon: LucideIcon; badge?: number }[] }[] = [
    {
      group: "",
      items: [
        { view: "overview", label: "Overview", icon: LayoutDashboard },
        { view: "gallery", label: "Gallery", icon: Images },
        { view: "media", label: "Media library", icon: Library },
        { view: "enquiries", label: "Enquiries", icon: Inbox, badge: newEnquiries },
      ],
    },
    {
      group: "Pages",
      items: SECTIONS.filter((s) => s.group === "Pages").map((s) => ({ view: `section:${s.id}` as View, label: s.label, icon: FileText })),
    },
    {
      group: "Site",
      items: [
        ...SECTIONS.filter((s) => s.group === "Site").map((s) => ({ view: `section:${s.id}` as View, label: s.label, icon: SECTION_ICONS[s.id] ?? FileText })),
        { view: "drive" as View, label: "Google Drive", icon: Cloud },
        { view: "email" as View, label: "Email notifications", icon: Mail },
        { view: "security" as View, label: "Login & security", icon: Shield },
      ],
    },
  ];
  const allItems = nav.flatMap((g) => g.items);
  const title = allItems.find((i) => i.view === view)?.label ?? "Overview";

  return (
    <div className="lg:grid lg:min-h-svh lg:grid-cols-[260px_1fr]">
      {/* Sidebar (desktop) */}
      <aside className="sticky top-0 hidden h-svh flex-col border-r border-black/5 bg-white lg:flex">
        <div className="flex items-center gap-3 px-5 py-5">
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- alt="" comes from getImageProps */}
          <img {...getImageProps({ src: "/brand/logo.png", alt: "", width: 36, height: 36, quality: 85 }).props} className="h-9 w-9" />
          <div className="min-w-0">
            <p className="font-display text-[19px] leading-none">Studio admin</p>
            <p className="mt-1 truncate text-[12px] text-[#6e6e73]">{email}</p>
          </div>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Admin">
          {nav.map((g) => (
            <div key={g.group} className="mt-4 first:mt-0">
              {g.group && <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6e6e73]">{g.group}</p>}
              <ul className="space-y-0.5">
                {g.items.map((item) => (
                  <li key={item.view}>
                    <button
                      type="button"
                      onClick={() => setView(item.view)}
                      aria-current={view === item.view ? "page" : undefined}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[14px] transition ${
                        view === item.view ? "bg-[#1d1d1f] text-white" : "text-[#1d1d1f] hover:bg-black/[0.04]"
                      }`}
                    >
                      <item.icon className="h-[18px] w-[18px] shrink-0 opacity-80" strokeWidth={1.75} />
                      <span className="flex-1 truncate">{item.label}</span>
                      {!!item.badge && <span className="rounded-full bg-[#0071e3] px-1.5 text-[11px] font-semibold leading-5 text-white">{item.badge}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="space-y-1 border-t border-black/5 p-3">
          <a href="/" target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] hover:bg-black/[0.04]">
            <ArrowUpRight className="h-[18px] w-[18px]" strokeWidth={1.75} /> View website
          </a>
          <form action={logout}>
            <button type="submit" className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[14px] hover:bg-black/[0.04]">
              <LogOut className="h-[18px] w-[18px]" strokeWidth={1.75} /> Sign out
            </button>
          </form>
        </div>
      </aside>

      {/* Top bar (mobile/tablet) */}
      <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-black/5 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- alt="" comes from getImageProps */}
        <img {...getImageProps({ src: "/brand/logo.png", alt: "", width: 32, height: 32, quality: 85 }).props} className="h-8 w-8" />
        <div className="min-w-0 flex-1">
          <GlassSelect
            label={<span className="sr-only">Section</span>}
            value={view}
            onValueChange={(v) => v && setView(v as View)}
            options={nav.flatMap((g) => g.items.map((i) => ({ value: i.view, label: `${i.label}${i.badge ? ` (${i.badge})` : ""}` })))}
            className="w-full"
          />
        </div>
        <AdminLink variant="plain" href="/" target="_blank" rel="noreferrer" aria-label="View website" className="w-10 !px-0">
          <ArrowUpRight />
        </AdminLink>
        <form action={logout}>
          <AdminButton variant="plain" type="submit" aria-label="Sign out" className="w-10 !px-0">
            <LogOut />
          </AdminButton>
        </form>
      </header>

      <main className="min-w-0 px-4 pb-32 pt-6 sm:px-8 lg:px-12 lg:pt-10">
        <div className="mx-auto max-w-5xl">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="font-display text-[clamp(30px,4vw,42px)] leading-none tracking-[-0.01em]">{title}</h1>
              {section && <p className="mt-2 text-[14px] text-[#6e6e73]">{section.description}</p>}
            </div>
            {section?.preview && (
              <AdminLink href={section.preview} target="_blank" rel="noreferrer" variant="secondary">
                Preview <ArrowUpRight className="h-4 w-4" />
              </AdminLink>
            )}
          </div>

          {view === "overview" && <OverviewPanel overview={overview} storage={storage} go={setView} />}
          {view === "gallery" && <GalleryManager onChanged={refreshOverview} />}
          {view === "media" && <MediaLibrary usedIds={usedIds} />}
          {view === "enquiries" && <Enquiries onCount={setNewEnquiries} />}
          {view === "drive" && <DriveSettings onChanged={refreshOverview} />}
          {view === "email" && <EmailSettings />}
          {view === "security" && <Security email={email} />}
          {section &&
            (content ? (
              <div className="admin-card p-5 sm:p-7">
                <FieldList
                  fields={section.fields}
                  value={(content as unknown as Record<string, Record<string, unknown>>)[section.path]}
                  onChange={(v) => setContent({ ...content, [section.path]: v } as Content)}
                />
              </div>
            ) : (
              <div className="grid h-72 place-items-center">
                <span className="h-6 w-6 animate-spin rounded-full border-2 border-black/10 border-t-black" />
              </div>
            ))}
        </div>
      </main>

      {/* Save bar */}
      <div
        className={`fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))] transition-transform duration-300 lg:pl-[260px] ${
          dirty ? "translate-y-0" : "translate-y-[130%]"
        }`}
        aria-hidden={!dirty}
      >
        <div className="flex w-full max-w-xl items-center justify-between gap-3 rounded-2xl bg-[#1d1d1f] py-2.5 pl-5 pr-2.5 text-white shadow-2xl">
          <span className="text-[14px]">You have unsaved changes</span>
          <div className="flex gap-2">
            <AdminButton variant="plain" className="!bg-white/10 !text-white" onClick={() => setContent(JSON.parse(savedJson))} tabIndex={dirty ? 0 : -1}>
              Discard
            </AdminButton>
            <GlassActionButton
              material="tinted"
              className="bg-white text-black"
              pendingLabel="Publishing"
              successLabel="Published"
              errorLabel="Try again"
              resetKey={savedJson}
              tabIndex={dirty ? 0 : -1}
              onAction={async () => {
                if (!(await save())) throw new Error("not published");
              }}
              onActionError={() => {}}
            >
              Publish
            </GlassActionButton>
          </div>
        </div>
      </div>
    </div>
  );
}

function OverviewPanel({ overview, storage, go }: { overview: Overview | null; storage: "drive" | "local"; go: (v: View) => void }) {
  const stats = [
    { label: "Gallery photos", value: overview?.galleryCount, view: "gallery" as View },
    { label: "Categories", value: overview?.categoryCount, view: "gallery" as View },
    { label: "Library files", value: overview?.mediaCount, view: "media" as View },
    { label: "New enquiries", value: overview?.newEnquiries, view: "enquiries" as View },
  ];
  return (
    <div className="space-y-5">
      <div className={`admin-card flex items-start gap-4 p-5 ${storage === "local" ? "ring-1 ring-amber-300" : ""}`}>
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${storage === "drive" ? "bg-[#e8f5e9] text-[#1b5e20]" : "bg-amber-50 text-amber-700"}`}>
          {storage === "drive" ? <Cloud className="h-5 w-5" /> : <HardDrive className="h-5 w-5" />}
        </span>
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">{storage === "drive" ? "Connected to Google Drive" : "Demo mode — local storage"}</p>
          <p className="mt-1 text-[14px] text-[#6e6e73]">
            {storage === "drive" ? (
              <>
                Everything — text, photos, videos and enquiries — is stored in your Google Drive. Photos you add to the <strong>Gallery</strong> folder in Drive appear on the site within about five minutes.{" "}
                {overview?.rootId && (
                  <a className="font-medium text-[#0066cc] hover:underline" href={`https://drive.google.com/drive/folders/${overview.rootId}`} target="_blank" rel="noreferrer">
                    Open the Drive folder ↗
                  </a>
                )}
              </>
            ) : (
              "Content is saved on this computer. Connect the studio's Google Drive to store everything there."
            )}
          </p>
          <button type="button" onClick={() => go("drive")} className="mt-2 text-[14px] font-medium text-[#0066cc] hover:underline">
            {storage === "drive" ? "Google Drive settings" : "Connect Google Drive"} →
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <button key={s.label} type="button" onClick={() => go(s.view)} className="admin-card p-5 text-left transition hover:-translate-y-0.5">
            <span className="block font-display text-[40px] leading-none">{s.value ?? "–"}</span>
            <span className="mt-2 block text-[13px] text-[#6e6e73]">{s.label}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {[
          { title: "Add photos", text: "Upload new work to the infinite gallery.", view: "gallery" as View },
          { title: "Edit the home page", text: "Hero, statement, services and more.", view: "section:home" as View },
          { title: "Change the look", text: "Colours, typeface and logo.", view: "section:theme" as View },
        ].map((q) => (
          <button key={q.title} type="button" onClick={() => go(q.view)} className="admin-card group p-5 text-left">
            <span className="flex items-center justify-between text-[15px] font-semibold">
              {q.title} <ArrowUpRight className="h-4 w-4 opacity-40 transition group-hover:opacity-100" />
            </span>
            <span className="mt-1 block text-[13px] text-[#6e6e73]">{q.text}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
