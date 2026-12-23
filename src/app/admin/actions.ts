"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import {
  checkCredentials,
  createSession,
  currentAdminEmail,
  destroySession,
  hashPassword,
  rateLimit,
  requireAdmin,
} from "@/lib/auth";
import {
  createCategory,
  deleteCategory,
  deleteEnquiry,
  deleteFile,
  folders,
  listEnquiries,
  listCarousel,
  listGallery,
  listMedia,
  readContent,
  renameCategory,
  setEnquiryStatus,
  sortGallery,
  updateGalleryItem,
  writeAuth,
  writeContent,
} from "@/lib/cms";
import { localSummary, type LocalSummary } from "@/lib/drive-sync";
import { revoke } from "@/lib/google-oauth";
import { driveApp, driveCredentials, driveSource, readConnection, writeConnection } from "@/lib/store/connection";
import type { Content, Enquiry } from "@/lib/types";

type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

async function guard<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    await requireAdmin();
    return { ok: true, data: await fn() };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Something went wrong";
    console.error("[admin]", message);
    return { ok: false, error: message === "Unauthorized" ? "Your session has expired — please sign in again." : message };
  }
}

// ----------------------------------------------------------------- session ---

export type LoginState = { error?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").slice(0, 200);
  const password = String(formData.get("password") ?? "").slice(0, 200);
  const next = String(formData.get("next") ?? "");
  const h = await headers();
  const ip = (h.get("x-forwarded-for") || h.get("x-real-ip") || "local").split(",")[0].trim();
  if (!rateLimit(`login:${ip}`, 8, 15 * 60_000)) {
    return { error: "Too many attempts. Please wait 15 minutes and try again." };
  }
  if (!email || !password || !(await checkCredentials(email, password))) {
    await new Promise((r) => setTimeout(r, 400));
    return { error: "That email and password don't match." };
  }
  await createSession(email.trim().toLowerCase());
  redirect(next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin");
}

export async function logout() {
  await destroySession();
  redirect("/admin/login");
}

// ----------------------------------------------------------------- content ---

export async function loadContent() {
  return guard(readContent);
}

export async function saveContent(content: Content) {
  return guard(async () => {
    if (!content || typeof content !== "object") throw new Error("Invalid content");
    const size = JSON.stringify(content).length;
    if (size > 2_000_000) throw new Error("Content is too large");
    const saved = await writeContent(content);
    updateTag("content");
    return saved;
  });
}

// ----------------------------------------------------------------- gallery ---

export async function loadGallery() {
  return guard(async () => {
    const { items, categories } = await listGallery();
    return { items: sortGallery(items, "newest"), categories };
  });
}

export async function publishGallery() {
  return guard(async () => {
    updateTag("gallery");
  });
}

function cleanName(name: string) {
  const n = String(name ?? "").trim().replace(/[\\/]/g, "-").slice(0, 60);
  if (!n) throw new Error("Please enter a name");
  return n;
}

export async function addCategory(name: string) {
  return guard(async () => {
    const f = await createCategory(cleanName(name));
    updateTag("gallery");
    return { id: f.id, name: f.name };
  });
}

export async function editCategory(id: string, name: string) {
  return guard(async () => {
    await renameCategory(id, cleanName(name));
    updateTag("gallery");
  });
}

export async function removeCategory(id: string) {
  return guard(async () => {
    await deleteCategory(id);
    updateTag("gallery");
  });
}

export async function updateItems(ids: string[], patch: { caption?: string; featured?: boolean; categoryId?: string }) {
  return guard(async () => {
    if (!Array.isArray(ids) || ids.length > 500) throw new Error("Invalid selection");
    const clean = {
      caption: typeof patch.caption === "string" ? patch.caption.slice(0, 500) : undefined,
      featured: typeof patch.featured === "boolean" ? patch.featured : undefined,
      categoryId: typeof patch.categoryId === "string" ? patch.categoryId : undefined,
    };
    for (const batch of chunk(ids, 8)) await Promise.all(batch.map((id) => updateGalleryItem(id, clean)));
    updateTag("gallery");
  });
}

export async function removeFiles(ids: string[]) {
  return guard(async () => {
    if (!Array.isArray(ids) || ids.length > 500) throw new Error("Invalid selection");
    for (const batch of chunk(ids, 8)) await Promise.all(batch.map((id) => deleteFile(id)));
    updateTag("gallery");
  });
}

// ------------------------------------------------------------------- media ---

export async function loadMedia() {
  return guard(listMedia);
}

// --------------------------------------------------------------- enquiries ---

export async function loadEnquiries() {
  return guard(listEnquiries);
}

export async function markEnquiry(fileId: string, status: Enquiry["status"]) {
  return guard(async () => {
    if (!["new", "read", "archived"].includes(status)) throw new Error("Invalid status");
    await setEnquiryStatus(fileId, status);
  });
}

export async function removeEnquiry(fileId: string) {
  return guard(() => deleteEnquiry(fileId));
}

// ---------------------------------------------------------------- security ---

export async function changeCredentials(input: { currentPassword: string; email: string; newPassword: string }) {
  return guard(async () => {
    const currentEmail = await currentAdminEmail();
    if (!(await checkCredentials(currentEmail, String(input.currentPassword ?? "")))) {
      throw new Error("Your current password is incorrect.");
    }
    const email = String(input.email ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Please enter a valid email.");
    const pw = String(input.newPassword ?? "");
    if (pw.length < 10) throw new Error("Use at least 10 characters for the new password.");
    await writeAuth({ email, passwordHash: await hashPassword(pw), updatedAt: new Date().toISOString() });
    await createSession(email);
  });
}

function chunk<T>(arr: T[], size: number) {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

// ------------------------------------------------------------ google drive ---

export type DriveStatus = {
  /** "env": keys in environment variables · "admin": connected from this page · null: local storage. */
  source: "env" | "admin" | null;
  /** Where the Google app keys come from (null: not entered yet). */
  app: { source: "env" | "admin"; clientId: string } | null;
  email: string;
  connectedAt: string;
  migratedAt: string;
  /** The site folder in Drive, its gallery folders, or why Drive could not be reached. */
  drive: { rootId: string; galleryId: string; carouselId: string; carouselCount: number; categories: { name: string; count: number }[] } | { error: string } | null;
  local: LocalSummary;
};

export async function loadDriveStatus() {
  return guard(async (): Promise<DriveStatus> => {
    const source = driveSource();
    const app = driveApp();
    const conn = readConnection();
    let drive: DriveStatus["drive"] = null;
    if (source) {
      try {
        const [f, g, carousel] = await Promise.all([folders(), listGallery(), listCarousel()]);
        drive = {
          rootId: f.root,
          galleryId: f.gallery,
          carouselId: f.carousel,
          carouselCount: carousel.length,
          categories: g.categories.map((c) => ({ name: c.name, count: c.count })),
        };
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        drive = {
          error: /invalid_grant/.test(msg)
            ? "Google no longer accepts the saved sign-in (it was removed, or expired while the Google app was in Testing). Please connect again."
            : msg.slice(0, 300),
        };
      }
    }
    return {
      source,
      app: app ? { source: app.source, clientId: app.clientId } : null,
      email: source === "admin" ? conn.email ?? "" : "",
      connectedAt: source === "admin" ? conn.connectedAt ?? "" : "",
      migratedAt: source === "admin" ? conn.migratedAt ?? "" : "",
      drive,
      local: await localSummary().catch(() => ({ files: 0, photos: 0, categories: [] })),
    };
  });
}

/** Saves the Google OAuth app keys (Client ID + secret) entered in the admin. */
export async function saveDriveApp(input: { clientId: string; clientSecret: string }) {
  return guard(async () => {
    if (driveApp()?.source === "env") throw new Error("The Google app keys are set by environment variables on this server.");
    const clientId = String(input.clientId ?? "").trim();
    const clientSecret = String(input.clientSecret ?? "").trim();
    if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(clientId)) throw new Error("The Client ID ends with .apps.googleusercontent.com — please paste it again.");
    if (clientSecret.length < 10 || /\s/.test(clientSecret)) throw new Error("Please paste the Client secret.");
    const changed = readConnection().clientId !== clientId;
    // A sign-in belongs to one app: new app keys mean connecting again.
    await writeConnection(changed ? { clientId, clientSecret, refreshToken: undefined, email: undefined, connectedAt: undefined, migratedAt: undefined } : { clientId, clientSecret });
    updateTag("content");
    updateTag("gallery");
  });
}

/** Stops using Google Drive (the files stay in Drive). The site goes back to local storage. */
export async function disconnectDrive() {
  return guard(async () => {
    if (driveSource() === "env") throw new Error("Drive is set by environment variables. Remove GOOGLE_REFRESH_TOKEN from the server to disconnect.");
    const token = readConnection().refreshToken;
    await writeConnection({ refreshToken: undefined, email: undefined, connectedAt: undefined, migratedAt: undefined });
    if (token) await revoke(token);
    updateTag("content");
    updateTag("gallery");
  });
}

/** The environment variables that put this same connection on a host with a read-only disk. */
export async function driveHostingKeys() {
  return guard(async () => {
    const creds = driveCredentials();
    if (!creds) throw new Error("Connect Google Drive first.");
    const { root } = await folders();
    return [
      `GOOGLE_CLIENT_ID=${creds.clientId}`,
      `GOOGLE_CLIENT_SECRET=${creds.clientSecret}`,
      `GOOGLE_REFRESH_TOKEN=${creds.refreshToken}`,
      `DRIVE_ROOT_FOLDER_ID=${root}`,
    ].join("\n");
  });
}

// ---------------------------------------------------------------- overview ---

export async function loadOverview() {
  return guard(async () => {
    const [g, m, e, f] = await Promise.all([listGallery(), listMedia(), listEnquiries(), folders()]);
    return {
      galleryCount: g.items.length,
      featuredCount: g.items.filter((i) => i.featured).length,
      categoryCount: g.categories.length,
      mediaCount: m.length,
      newEnquiries: e.filter((x) => x.status === "new").length,
      totalEnquiries: e.length,
      rootId: f.root,
    };
  });
}
