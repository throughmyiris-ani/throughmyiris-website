import "server-only";
import nodemailer, { type SendMailOptions } from "nodemailer";
import { readMailSettings, senders, type MailSettings } from "./mail-settings";
import type { Enquiry } from "./types";

/**
 * Email for new enquiries, sent from the studio's own Gmail (Admin → Email notifications):
 *   - an alert to every address in the recipients list (reply goes straight to the customer),
 *   - optionally, a short thank-you to the customer.
 * If the main Gmail can't send (wrong password, storage full, daily limit…), the same email goes
 * out from the backup Gmail instead.
 * Falls back to Resend (RESEND_API_KEY + NOTIFY_EMAIL) when Gmail isn't set up. Enquiries are
 * always saved to Drive and shown in /admin, whether or not an email goes out.
 */

type Transport = Pick<ReturnType<typeof nodemailer.createTransport>, "sendMail" | "verify" | "close">;

/** How a Gmail connection is made. Tests swap `create` for a fake, so no real email goes out. */
export const mailer: { create: (user: string, pass: string) => Transport } = {
  create: (user, pass) =>
    nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user, pass },
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 20_000,
    }),
};

export function gmailTransport(user: string, pass: string) {
  return mailer.create(user, pass);
}

const fromHeader = (s: MailSettings, address: string) => ({ name: oneLine(s.senderName) || "Website", address });

type Message = Omit<SendMailOptions, "from">;

/** Sends from the main Gmail, or from the backup when the main one fails. Returns who sent it. */
async function sendWithFallback(settings: MailSettings, build: (from: string) => Message[]) {
  const accounts = senders(settings);
  if (!accounts.length) throw new Error("No Gmail sender is set up");
  let lastError: unknown;
  for (const acc of accounts) {
    const mail = gmailTransport(acc.user, acc.pass);
    try {
      for (const msg of build(acc.user)) await mail.sendMail({ ...msg, from: fromHeader(settings, acc.user) });
      if (acc.backup) console.warn(`[mail] main Gmail failed; sent from backup ${acc.user}`);
      return acc.user;
    } catch (e) {
      lastError = e;
      console.error(`[mail] sending from ${acc.user} failed`, e);
    } finally {
      mail.close();
    }
  }
  throw lastError;
}

export async function notifyEnquiry(e: Enquiry) {
  const settings = await readMailSettings();
  if (settings.enabled && settings.recipients.length && senders(settings).length) {
    // The alert matters most: send it first (with fallback), then the optional thank-you.
    const sentFrom = await sendWithFallback(settings, () => [
      {
        to: settings.recipients,
        replyTo: { name: oneLine(e.name), address: e.email },
        subject: alertSubject(e),
        html: alertHtml(e),
        text: alertText(e),
      },
    ]);
    if (settings.autoReply) {
      await sendWithFallback({ ...settings, ...preferFirst(settings, sentFrom) }, () => [
        {
          to: { name: oneLine(e.name), address: e.email },
          subject: `Thank you for your enquiry — ${oneLine(settings.senderName) || "us"}`,
          html: thanksHtml(e, settings),
          text: thanksText(e, settings),
        },
      ]).catch((err) => console.error("[mail] thank-you email failed", err));
    }
    return;
  }
  await viaResend(e);
}

/** After a fallback, send the thank-you from the account that just worked. */
function preferFirst(s: MailSettings, user: string): Partial<MailSettings> {
  if (user !== s.fallbackSender) return {};
  return { sender: s.fallbackSender, appPassword: s.fallbackAppPassword, fallbackSender: s.sender, fallbackAppPassword: s.appPassword };
}

/** Sends a sample alert from each set-up Gmail separately, to check both. */
export async function sendTestEmail(settings: MailSettings) {
  const results: { sender: string; backup: boolean; ok: boolean }[] = [];
  for (const acc of senders(settings)) {
    const mail = gmailTransport(acc.user, acc.pass);
    try {
      const note = acc.backup ? "the BACKUP sender (used only if the main Gmail fails)" : "the main sender";
      await mail.sendMail({
        from: fromHeader(settings, acc.user),
        to: settings.recipients,
        subject: `Test from ${acc.user}: website enquiry emails are working`,
        html: `<p style="font-family:system-ui,sans-serif;font-size:14px">This is a test from your website, sent from <strong>${escapeHtml(acc.user)}</strong>, ${note}. New enquiries will be emailed to: <strong>${escapeHtml(settings.recipients.join(", "))}</strong>.</p>${alertHtml(SAMPLE)}`,
        text: `This is a test from your website, sent from ${acc.user}, ${note}. New enquiries will be emailed to: ${settings.recipients.join(", ")}\n\n${alertText(SAMPLE)}`,
      });
      results.push({ sender: acc.user, backup: acc.backup, ok: true });
    } catch (e) {
      console.error(`[mail] test from ${acc.user} failed`, e);
      results.push({ sender: acc.user, backup: acc.backup, ok: false });
    } finally {
      mail.close();
    }
  }
  return results;
}

const SAMPLE: Enquiry = {
  id: "test",
  name: "Sample Customer",
  email: "customer@example.com",
  phone: "+91 90000 00000",
  eventType: "Wedding",
  eventDate: "2027-02-14",
  location: "Chennai",
  message: "Hi! We'd love to know your packages for our wedding.",
  createdAt: new Date().toISOString(),
  status: "new",
};

// ------------------------------------------------------------- templates ---

function rows(e: Enquiry) {
  return [
    ["Name", e.name],
    ["Email", e.email],
    ["Phone", e.phone],
    ["Event", e.eventType],
    ["Date", e.eventDate],
    ["Location", e.location],
    ["Message", e.message],
  ].filter(([, v]) => v);
}

const alertSubject = (e: Enquiry) => `New enquiry — ${oneLine(e.name)}${e.eventType ? ` (${oneLine(e.eventType)})` : ""}`;

function alertHtml(e: Enquiry) {
  const wa = e.phone.replace(/\D/g, "");
  return `<h2 style="font-family:Georgia,serif;font-weight:400">New enquiry</h2>
<table cellpadding="6" style="font-family:system-ui,sans-serif;font-size:14px">${rows(e)
    .map(([k, v]) => `<tr><td style="color:#6e6e73;vertical-align:top">${k}</td><td>${escapeHtml(v)}</td></tr>`)
    .join("")}</table>
<p style="font-family:system-ui,sans-serif;font-size:14px">Reply to this email to answer ${escapeHtml(e.name)} directly${
    wa ? `, or <a href="https://wa.me/${wa}">message on WhatsApp</a>` : ""
  }.</p>`;
}

const alertText = (e: Enquiry) => rows(e).map(([k, v]) => `${k}: ${v}`).join("\n");

function thanksHtml(e: Enquiry, s: MailSettings) {
  return `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.6;color:#1d1d1f">
<p>Hi ${escapeHtml(firstName(e.name))},</p>
<p>Thank you for getting in touch${e.eventType ? ` about your ${escapeHtml(e.eventType.toLowerCase())}` : ""}. We've received your enquiry and will reply within a day.</p>
<p>Warm regards,<br>${escapeHtml(s.senderName)}</p></div>`;
}

const thanksText = (e: Enquiry, s: MailSettings) =>
  `Hi ${firstName(e.name)},\n\nThank you for getting in touch${e.eventType ? ` about your ${e.eventType.toLowerCase()}` : ""}. We've received your enquiry and will reply within a day.\n\nWarm regards,\n${s.senderName}`;

// --------------------------------------------------------------- resend ---

async function viaResend(e: Enquiry) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.NOTIFY_EMAIL;
  if (!key || !to) return;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: process.env.NOTIFY_FROM || "Website <onboarding@resend.dev>",
      to: to.split(",").map((s) => s.trim()),
      reply_to: e.email,
      subject: alertSubject(e),
      html: alertHtml(e),
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}

// -------------------------------------------------------------- helpers ---

const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").trim().slice(0, 120);
const firstName = (s: string) => oneLine(s).split(/\s+/)[0] || "there";

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!).replace(/\n/g, "<br>");
}
