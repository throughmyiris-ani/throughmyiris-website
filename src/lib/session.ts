import { jwtVerify } from "jose";

/** Minimal session verification, safe to import from proxy.ts. */
export const SESSION_COOKIE = "tmi_admin";

export function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET must be set (32+ characters)");
    return new TextEncoder().encode("dev-only-secret-change-me-dev-only-secret-change-me");
  }
  return new TextEncoder().encode(secret);
}

export async function verifyToken(token: string | undefined | null) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    return payload.role === "admin" && typeof payload.sub === "string" ? { email: payload.sub } : null;
  } catch {
    return null;
  }
}
