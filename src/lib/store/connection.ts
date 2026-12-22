import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { secretKey } from "../session";

/**
 * The Google Drive connection made from Admin → Google Drive.
 *
 * Saved next to the local store as DATA_DIR/drive-connection.json, encrypted with a key derived
 * from AUTH_SECRET (AES-256-GCM), so the refresh token is never on disk in plain text.
 * Environment variables (GOOGLE_CLIENT_ID / _SECRET / _REFRESH_TOKEN) always win over this file:
 * hosts with a read-only disk (Vercel, Netlify…) set those instead.
 */
export type DriveConnection = {
  /** OAuth app keys entered in the admin (only used when they are not in the environment). */
  clientId?: string;
  clientSecret?: string;
  /** Set once the studio has signed in with Google. */
  refreshToken?: string;
  email?: string;
  connectedAt?: string;
  /** When the local content was last copied into this Drive. */
  migratedAt?: string;
};

export type DriveCredentials = {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  rootFolderId?: string;
  rootFolderName: string;
};

export const DEFAULT_ROOT_NAME = "Through My Iris — Website";

export function dataDir() {
  return process.env.DATA_DIR || path.join(process.cwd(), ".data");
}

const file = () => path.join(dataDir(), "drive-connection.json");
const shared = globalThis as typeof globalThis & { __tmiDriveConn?: DriveConnection };

function key() {
  return createHash("sha256").update("tmi-drive-connection:").update(secretKey()).digest();
}

function encrypt(data: DriveConnection) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
  return JSON.stringify({ v: 1, iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), data: body.toString("base64") });
}

function decrypt(raw: string): DriveConnection {
  const { iv, tag, data } = JSON.parse(raw) as { iv: string; tag: string; data: string };
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  const text = Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
  return JSON.parse(text) as DriveConnection;
}

/** The saved connection (read once per process; writes keep the copy in memory current). */
export function readConnection(): DriveConnection {
  if (shared.__tmiDriveConn) return shared.__tmiDriveConn;
  let conn: DriveConnection = {};
  try {
    conn = decrypt(readFileSync(file(), "utf8"));
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    // A missing file just means "not connected". Anything else (AUTH_SECRET changed, file edited)
    // also falls back to not connected, but is worth a line in the log.
    if (code !== "ENOENT") console.error("[drive] could not read drive-connection.json — reconnect from Admin → Google Drive", e);
  }
  shared.__tmiDriveConn = conn;
  return conn;
}

export async function writeConnection(patch: Partial<DriveConnection>) {
  const next: DriveConnection = { ...readConnection(), ...patch };
  for (const k of Object.keys(next) as (keyof DriveConnection)[]) if (next[k] === undefined || next[k] === "") delete next[k];
  try {
    await mkdir(dataDir(), { recursive: true });
    const tmp = file() + "." + randomBytes(4).toString("hex") + ".tmp";
    await writeFile(tmp, encrypt(next), { mode: 0o600 });
    await rename(tmp, file());
  } catch (e) {
    console.error("[drive] could not save drive-connection.json", e);
    throw new Error(
      "This server can't save files, so the connection can't be stored here. Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REFRESH_TOKEN as environment variables in your hosting dashboard instead.",
    );
  }
  shared.__tmiDriveConn = next;
  return next;
}

/** The Google OAuth app (client ID + secret) and where it comes from. */
export function driveApp(): { clientId: string; clientSecret: string; source: "env" | "admin" } | null {
  const envId = process.env.GOOGLE_CLIENT_ID;
  const envSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (envId && envSecret) return { clientId: envId, clientSecret: envSecret, source: "env" };
  const c = readConnection();
  if (c.clientId && c.clientSecret) return { clientId: c.clientId, clientSecret: c.clientSecret, source: "admin" };
  return null;
}

/** "env" when the environment holds the refresh token, "admin" when it was connected from /admin. */
export function driveSource(): "env" | "admin" | null {
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN) return "env";
  return driveApp() && readConnection().refreshToken ? "admin" : null;
}

/** Everything the Drive store needs, or null when the site should use local storage. */
export function driveCredentials(): DriveCredentials | null {
  const source = driveSource();
  if (!source) return null;
  const app = driveApp()!;
  return {
    clientId: app.clientId,
    clientSecret: app.clientSecret,
    refreshToken: source === "env" ? process.env.GOOGLE_REFRESH_TOKEN! : readConnection().refreshToken!,
    rootFolderId: process.env.DRIVE_ROOT_FOLDER_ID || undefined,
    rootFolderName: process.env.DRIVE_ROOT_FOLDER_NAME || DEFAULT_ROOT_NAME,
  };
}
