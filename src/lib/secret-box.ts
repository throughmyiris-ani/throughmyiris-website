import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { secretKey } from "./session";

/**
 * Small AES-256-GCM helper for secrets kept in storage (e.g. the Gmail app password in Drive).
 * The key comes from AUTH_SECRET, so a value sealed on one server opens only where AUTH_SECRET is
 * the same — use the same AUTH_SECRET locally and on the host.
 */
function key(purpose: string) {
  return createHash("sha256").update(`tmi-secret:${purpose}:`).update(secretKey()).digest();
}

export function seal(purpose: string, text: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(purpose), iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), body.toString("base64")].join(".");
}

/** The original text, or null when it was sealed with a different AUTH_SECRET (or is damaged). */
export function open(purpose: string, sealed: string): string | null {
  try {
    const [v, iv, tag, body] = sealed.split(".");
    if (v !== "v1") return null;
    const decipher = createDecipheriv("aes-256-gcm", key(purpose), Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(body, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
