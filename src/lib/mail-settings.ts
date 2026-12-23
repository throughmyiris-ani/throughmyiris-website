import "server-only";
import { folders } from "./cms";
import { open, seal } from "./secret-box";
import { getStore } from "./store";

/**
 * Enquiry email settings (Admin → Email notifications), saved in the site's Drive folder as
 * notifications.json — so they work on any host, including ones with a read-only disk.
 * That file is never served publicly; the Gmail app password in it is encrypted.
 */
const FILE = "notifications.json";
const PURPOSE = "gmail-app-password";

export type MailSettings = {
  /** Send an email for each new enquiry. */
  enabled: boolean;
  /** The Gmail account emails are sent from. */
  sender: string;
  /** Display name on sent emails. */
  senderName: string;
  /** Who gets the enquiry alerts. */
  recipients: string[];
  /** Also send the customer a short thank-you from the studio's Gmail. */
  autoReply: boolean;
  /** Encrypted Gmail app password. */
  appPassword?: string;
  /** Backup Gmail, used when sending from the main one fails (e.g. its storage is full). */
  fallbackSender: string;
  /** Encrypted app password of the backup Gmail. */
  fallbackAppPassword?: string;
  updatedAt?: string;
};

export const DEFAULT_MAIL: MailSettings = {
  enabled: false,
  sender: "throughmyirisoffice@gmail.com",
  senderName: "Through My Iris",
  recipients: ["throughmyirisoffice@gmail.com"],
  autoReply: false,
  fallbackSender: "",
};

export async function readMailSettings(): Promise<MailSettings> {
  const { root } = await folders();
  const store = getStore();
  const file = await store.findChild(root, FILE, false);
  if (!file) return { ...DEFAULT_MAIL };
  try {
    return { ...DEFAULT_MAIL, ...(JSON.parse(await store.readText(file.id)) as Partial<MailSettings>) };
  } catch {
    return { ...DEFAULT_MAIL };
  }
}

export async function writeMailSettings(settings: MailSettings) {
  const { root } = await folders();
  const store = getStore();
  const file = await store.findChild(root, FILE, false);
  const next = { ...settings, updatedAt: new Date().toISOString() };
  await store.writeText(root, FILE, JSON.stringify(next, null, 2), file?.id);
  return next;
}

export const sealPassword = (password: string) => seal(PURPOSE, password);

/** The app password in plain text, or null when missing or saved with a different AUTH_SECRET. */
export const openPassword = (s: MailSettings) => (s.appPassword ? open(PURPOSE, s.appPassword) : null);
export const openFallbackPassword = (s: MailSettings) => (s.fallbackAppPassword ? open(PURPOSE, s.fallbackAppPassword) : null);

/** The Gmail accounts that can send, main one first. */
export function senders(s: MailSettings): { user: string; pass: string; backup: boolean }[] {
  const out: { user: string; pass: string; backup: boolean }[] = [];
  const main = openPassword(s);
  if (s.sender && main) out.push({ user: s.sender, pass: main, backup: false });
  const backup = openFallbackPassword(s);
  if (s.fallbackSender && backup && s.fallbackSender !== s.sender) out.push({ user: s.fallbackSender, pass: backup, backup: true });
  return out;
}
