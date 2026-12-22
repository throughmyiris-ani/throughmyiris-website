import "server-only";
import type { Enquiry } from "./types";

/**
 * Optional email alert for new enquiries via Resend (https://resend.com).
 * Set RESEND_API_KEY and NOTIFY_EMAIL to enable; otherwise this is a no-op and
 * enquiries are still saved to Google Drive and shown in /admin.
 */
export async function notifyEnquiry(e: Enquiry) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.NOTIFY_EMAIL;
  if (!key || !to) return;
  const from = process.env.NOTIFY_FROM || "Website <onboarding@resend.dev>";
  const rows = [
    ["Name", e.name],
    ["Email", e.email],
    ["Phone", e.phone],
    ["Event", e.eventType],
    ["Date", e.eventDate],
    ["Location", e.location],
    ["Message", e.message],
  ].filter(([, v]) => v);
  const html = `<h2 style="font-family:Georgia,serif;font-weight:400">New enquiry</h2><table cellpadding="6" style="font-family:system-ui,sans-serif;font-size:14px">${rows
    .map(([k, v]) => `<tr><td style="color:#6e6e73;vertical-align:top">${k}</td><td>${escapeHtml(v)}</td></tr>`)
    .join("")}</table>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to: to.split(",").map((s) => s.trim()), reply_to: e.email, subject: `New enquiry — ${e.name}${e.eventType ? ` (${e.eventType})` : ""}`, html }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!).replace(/\n/g, "<br>");
}
