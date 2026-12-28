import { connect as tlsConnect } from "node:tls";
import nodemailer from "nodemailer";

/**
 * POST /api/enquiry: checks the contact form, keeps a private copy in KV, then emails it.
 *
 * Settings are Cloudflare secrets (Worker → Settings → Variables and Secrets), never in this public repo:
 *   MAIL_TO                         who gets enquiries, separated by commas
 *   MAIL_USER, MAIL_PASS            the studio Gmail and its app password
 *   MAIL_BACKUP_USER, MAIL_BACKUP_PASS   used when the studio Gmail cannot send
 *
 * The visitor sees "sent" only when a mail server has accepted the email.
 */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const KEEP_COPY_DAYS = 180;
const NOT_SENT = "Your message could not be sent. Please call or WhatsApp us instead.";

export async function handleEnquiry(request, env) {
  if (request.method !== "POST") return json({ ok: false, message: "Method not allowed" }, 405);
  // Browsers always send Origin with a form post; other websites may not post here.
  if (request.headers.get("origin") !== new URL(request.url).origin) return json({ ok: false, message: NOT_SENT }, 403);
  if (Number(request.headers.get("content-length") ?? 0) > 20_000) return json({ ok: false, message: NOT_SENT }, 413);

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ ok: false, message: NOT_SENT }, 400);
  }
  if (String(form.get("company") ?? "").trim()) return json({ ok: true }); // honeypot: only bots fill it

  const enquiry = readForm(form);
  const errors = validate(enquiry);
  if (Object.keys(errors).length) return json({ ok: false, errors, message: "Please check the highlighted fields." }, 400);

  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  if (env.ENQUIRY_LIMIT && !(await env.ENQUIRY_LIMIT.limit({ key: ip })).success) {
    return json({ ok: false, message: "Too many enquiries from your connection. Please try again in a minute." }, 429);
  }

  const recipients = String(env.MAIL_TO ?? "").split(",").map((s) => s.trim()).filter((s) => EMAIL.test(s));
  const senders = [
    [env.MAIL_USER, env.MAIL_PASS],
    [env.MAIL_BACKUP_USER, env.MAIL_BACKUP_PASS],
  ].filter(([user, pass]) => user && pass);
  if (!recipients.length || !senders.length) {
    console.error("[enquiry] email is not set up: MAIL_TO and one sender are needed");
    return json({ ok: false, message: NOT_SENT }, 503);
  }

  const createdAt = new Date().toISOString();
  try {
    await env.ENQUIRIES.put(`${createdAt}_${crypto.randomUUID()}`, JSON.stringify({ ...enquiry, createdAt }), {
      expirationTtl: KEEP_COPY_DAYS * 86400,
    });
  } catch (e) {
    console.error("[enquiry] could not keep a copy", e); // the email below still goes out
  }

  for (const [user, pass] of senders) {
    if (await send(env, user, pass, recipients, enquiry)) return json({ ok: true });
  }
  return json({ ok: false, message: NOT_SENT }, 502);
}

async function send(env, user, pass, recipients, e) {
  const mail = nodemailer.createTransport({
    host: env.SMTP_HOST || "smtp.gmail.com",
    port: Number(env.SMTP_PORT || 465),
    secure: !env.SMTP_HOST, // SMTP_HOST is for local tests with a fake mail server only
    ignoreTLS: Boolean(env.SMTP_HOST),
    auth: { user, pass: pass.replace(/\s/g, "") }, // Google shows app passwords with spaces
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    ...(env.SMTP_HOST ? {} : { getSocket: gmailSocket }),
  });
  try {
    await mail.sendMail({
      from: { name: "Through My Iris", address: user },
      to: recipients,
      replyTo: { name: oneLine(e.name), address: e.email },
      subject: `New enquiry — ${oneLine(e.name)}${e.eventType ? ` (${oneLine(e.eventType)})` : ""}`,
      html: html(e),
      text: rows(e).map(([k, v]) => `${k}: ${v}`).join("\n"),
    });
    return true;
  } catch (err) {
    console.error("[enquiry] a sender failed:", err?.code ?? "", err?.responseCode ?? "", err?.message ?? err);
    return false;
  } finally {
    mail.close();
  }
}

/**
 * Opens the Gmail connection by name. Left alone, nodemailer looks up the IP address and connects to
 * that, which Cloudflare refuses for secure connections.
 */
function gmailSocket(_options, done) {
  const finish = (err, result) => {
    clearTimeout(timer);
    socket.removeListener("error", finish);
    done(err, result);
  };
  const socket = tlsConnect({ host: "smtp.gmail.com", port: 465, servername: "smtp.gmail.com" }, () =>
    finish(null, { connection: socket, secured: true }),
  );
  socket.once("error", finish);
  const timer = setTimeout(() => {
    finish(new Error("Gmail did not answer in time"));
    socket.on("error", () => {});
    socket.destroy();
  }, 10_000);
}

function readForm(form) {
  const text = (k, max) => String(form.get(k) ?? "").trim().slice(0, max);
  const get = (k, max) => text(k, max).replace(/[\r\n]+/g, " ");
  return {
    name: get("name", 100),
    email: get("email", 160),
    phone: get("phone", 30),
    eventType: get("eventType", 60),
    eventDate: get("eventDate", 10),
    location: get("location", 120),
    message: text("message", 2000),
  };
}

function validate(v) {
  const errors = {};
  if (v.name.length < 2) errors.name = "Please tell us your name.";
  if (!EMAIL.test(v.email)) errors.email = "Please enter a valid email address.";
  const digits = v.phone.replace(/\D/g, "").length;
  if (digits < 7 || digits > 15) errors.phone = "Please enter a valid phone number.";
  if (v.eventDate) {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(v.eventDate) ? Date.parse(v.eventDate) : NaN;
    if (Number.isNaN(date)) errors.eventDate = "Please choose a valid date.";
    else if (date < Date.now() - 86_400_000) errors.eventDate = "That date has already passed.";
  }
  return errors;
}

const rows = (e) =>
  [
    ["Name", e.name],
    ["Email", e.email],
    ["Phone", e.phone],
    ["Event", e.eventType],
    ["Date", e.eventDate],
    ["Location", e.location],
    ["Message", e.message],
  ].filter(([, v]) => v);

function html(e) {
  const font = "font-family:system-ui,sans-serif;font-size:14px";
  const table = rows(e)
    .map(([k, v]) => `<tr><td style="color:#6e6e73;vertical-align:top">${k}</td><td>${escapeHtml(v)}</td></tr>`)
    .join("");
  return `<h2 style="font-family:Georgia,serif;font-weight:400">New enquiry</h2>
<table cellpadding="6" style="${font}">${table}</table>
<p style="${font}">Reply to this email to answer ${escapeHtml(e.name)} directly, or <a href="https://wa.me/${e.phone.replace(/\D/g, "")}">message on WhatsApp</a>.</p>`;
}

const oneLine = (s) => s.replace(/[\r\n]+/g, " ").trim().slice(0, 120);
const escapeHtml = (s) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]).replace(/\n/g, "<br>");

const json = (body, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
