import "server-only";
import { randomBytes, scrypt as _scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { SignJWT } from "jose";
import { readAuth } from "./cms";
import { SESSION_COOKIE, secretKey, verifyToken } from "./session";

export { SESSION_COOKIE, verifyToken };

const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const SESSION_DAYS = 7;

// ---------------------------------------------------------------- passwords ---

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

async function verifyHash(password: string, stored: string) {
  const [alg, saltB64, hashB64] = stored.split("$");
  if (alg !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(password, Buffer.from(saltB64, "base64"), expected.length);
  return timingSafeEqual(actual, expected);
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  // Compare against itself on length mismatch to keep timing uniform.
  return ab.length === bb.length ? timingSafeEqual(ab, bb) : (timingSafeEqual(ab, ab), false);
}

/**
 * Credentials come from auth.json (set from the admin "Security" panel) when
 * present, otherwise from ADMIN_EMAIL / ADMIN_PASSWORD environment variables.
 */
export async function checkCredentials(email: string, password: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  const record = await readAuth().catch(() => null);
  if (record) {
    const emailOk = safeEqual(normalized, record.email.trim().toLowerCase());
    const pwOk = await verifyHash(password, record.passwordHash);
    return emailOk && pwOk;
  }
  const envEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const envPassword = process.env.ADMIN_PASSWORD || "";
  if (!envEmail || !envPassword) return false;
  return safeEqual(normalized, envEmail) && safeEqual(password, envPassword);
}

export async function currentAdminEmail() {
  const record = await readAuth().catch(() => null);
  return record?.email || process.env.ADMIN_EMAIL || "";
}

// ------------------------------------------------------------------ sessions ---

export async function createSession(email: string) {
  const token = await new SignJWT({ sub: email, role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secretKey());
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function getSession() {
  return verifyToken((await cookies()).get(SESSION_COOKIE)?.value);
}

/** Throws unless the current request carries a valid admin session. */
export async function requireAdmin() {
  const session = await getSession();
  if (!session) throw new Error("Unauthorized");
  return session;
}

// -------------------------------------------------------------- rate limits ---

const buckets = new Map<string, { count: number; reset: number }>();

/** Simple fixed-window limiter (per server instance). Returns true if allowed. */
export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    if (buckets.size > 10_000) buckets.clear();
    buckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  b.count++;
  return b.count <= limit;
}
