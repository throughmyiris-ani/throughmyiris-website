"use client";

import { useEffect, useState } from "react";
import { Check, Mail, Plus, Send, TriangleAlert, X } from "lucide-react";
import { Switch } from "@/components/liquid-glass/controls/Switch";
import { toast } from "@/components/liquid-glass/glass-toast";
import { AdminButton, AdminField } from "./glass";
import { loadMailSettings, saveMailSettings, sendMailTest, type MailSettingsView } from "@/app/admin/actions";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Admin → Email notifications: who gets an email for each enquiry, sent from the studio's Gmail. */
export function EmailSettings() {
  const [saved, setSaved] = useState<MailSettingsView | null>(null);
  const [form, setForm] = useState<MailSettingsView | null>(null);
  const [password, setPassword] = useState("");
  const [fallbackPassword, setFallbackPassword] = useState("");
  const [newRecipient, setNewRecipient] = useState("");
  const [busy, setBusy] = useState<"" | "save" | "test">("");

  useEffect(() => {
    // Ignore a load that finishes after this view went away (or after React re-ran the effect),
    // so it can never overwrite what has been typed since.
    let live = true;
    (async () => {
      const res = await loadMailSettings();
      if (!live) return;
      if (!res.ok) return toast.error(res.error);
      setSaved(res.data);
      setForm((f) => f ?? res.data);
    })();
    return () => {
      live = false;
    };
  }, []);

  if (!form || !saved) {
    return (
      <div className="grid h-72 place-items-center">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-black/10 border-t-black" />
      </div>
    );
  }

  const set = <K extends keyof MailSettingsView>(k: K, v: MailSettingsView[K]) => setForm({ ...form, [k]: v });
  const senderChanged = form.sender.trim().toLowerCase() !== saved.sender;
  const needsPassword = saved.password !== "ok" || senderChanged;
  const fallbackChanged = form.fallbackSender.trim().toLowerCase() !== saved.fallbackSender;
  const fallbackSaved = saved.fallbackPassword === "ok" && !fallbackChanged;
  const canSend = saved.password === "ok" || saved.fallbackPassword === "ok";
  const dirty = JSON.stringify(form) !== JSON.stringify(saved) || password !== "" || fallbackPassword !== "";

  const addRecipient = () => {
    const email = newRecipient.trim().toLowerCase();
    if (!email) return;
    if (!EMAIL_RE.test(email)) return toast.error("Please enter a valid email address.");
    if (!form.recipients.includes(email)) set("recipients", [...form.recipients, email]);
    setNewRecipient("");
  };

  const save = async () => {
    setBusy("save");
    const res = await saveMailSettings({ ...form, appPassword: password || undefined, fallbackAppPassword: fallbackPassword || undefined });
    setBusy("");
    if (!res.ok) return toast.error(res.error);
    setSaved(res.data);
    setForm(res.data);
    setPassword("");
    setFallbackPassword("");
    toast.success(res.data.enabled ? "Saved — enquiry emails are on" : "Saved");
  };

  return (
    <div className="space-y-5">
      {/* Status */}
      <div className={`admin-card flex items-start gap-4 p-5 ${saved.enabled ? "" : "ring-1 ring-amber-300"}`}>
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${saved.enabled ? "bg-[#e8f5e9] text-[#1b5e20]" : "bg-amber-50 text-amber-700"}`}>
          <Mail className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">{saved.enabled ? "Enquiry emails are on" : "Enquiry emails are off"}</p>
          <p className="mt-1 text-[14px] text-[#6e6e73]">
            {saved.enabled
              ? `Each new enquiry is emailed from ${saved.sender}${saved.fallbackPassword === "ok" ? ` (backup: ${saved.fallbackSender})` : ""} to ${saved.recipients.join(", ")}. Replying to the email answers the customer directly.`
              : "Enquiries are still saved and shown under Enquiries. Set up the Gmail below to also get an email for each one."}
          </p>
        </div>
      </div>

      {(saved.password === "unreadable" || saved.fallbackPassword === "unreadable") && (
        <div className="admin-card flex items-start gap-3 p-5 ring-1 ring-amber-300" role="note">
          <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <p className="text-[14px] text-[#424245]">
            A saved app password was set on a server with a different <code>AUTH_SECRET</code>, so it can&apos;t be used here. Enter it again below, or use the
            same <code>AUTH_SECRET</code> on both.
          </p>
        </div>
      )}

      {/* Sender */}
      <section className="admin-card space-y-4 p-5 sm:p-6">
        <div>
          <h2 className="text-[16px] font-semibold">Send from</h2>
          <p className="mt-1 text-[14px] text-[#6e6e73]">The studio&apos;s Gmail. Emails are sent from this account and appear in its Sent folder.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField label="Gmail address" type="email" value={form.sender} onText={(v) => set("sender", v)} autoComplete="off" required />
          <AdminField label="Name shown on emails" value={form.senderName} onText={(v) => set("senderName", v)} autoComplete="off" />
        </div>
        <div className="rounded-2xl bg-[#f5f5f7] p-4 text-[14px] text-[#424245]">
          <p className="font-medium text-[#1d1d1f]">
            Gmail app password{" "}
            {saved.password === "ok" && !senderChanged && (
              <span className="ml-1 inline-flex items-center gap-1 text-[13px] font-normal text-[#1b5e20]">
                <Check className="h-3.5 w-3.5" /> saved
              </span>
            )}
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>
              Sign in to <strong>{form.sender || "the Gmail account"}</strong> and turn on{" "}
              <a className="font-medium text-[#0066cc] hover:underline" href="https://myaccount.google.com/signinoptions/twosv" target="_blank" rel="noreferrer">
                2-Step Verification ↗
              </a>
              .
            </li>
            <li>
              Open{" "}
              <a className="font-medium text-[#0066cc] hover:underline" href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">
                App passwords ↗
              </a>
              , type a name such as <em>Website</em>, and click <strong>Create</strong>.
            </li>
            <li>Paste the 16-letter password here. It&apos;s checked with Gmail and saved encrypted.</li>
          </ol>
          <AdminField
            className="mt-3"
            label={needsPassword ? "App password" : "New app password (only to change it)"}
            type="password"
            value={password}
            onText={setPassword}
            placeholder="abcd efgh ijkl mnop"
            autoComplete="new-password"
          />
        </div>
      </section>

      {/* Backup sender */}
      <section className="admin-card space-y-4 p-5 sm:p-6">
        <div>
          <h2 className="flex items-center gap-2 text-[16px] font-semibold">
            Backup sender
            {fallbackSaved && (
              <span className="inline-flex items-center gap-1 text-[13px] font-normal text-[#1b5e20]">
                <Check className="h-3.5 w-3.5" /> ready
              </span>
            )}
          </h2>
          <p className="mt-1 text-[14px] text-[#6e6e73]">
            If the main Gmail can&apos;t send (for example, its storage is full), the same email goes out from this Gmail instead. Make its app password the same
            way, while signed in to this account. Leave the address empty for no backup.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField label="Backup Gmail address" type="email" value={form.fallbackSender} onText={(v) => set("fallbackSender", v)} autoComplete="off" />
          <AdminField
            label={fallbackSaved ? "New app password (only to change it)" : "Backup app password"}
            type="password"
            value={fallbackPassword}
            onText={setFallbackPassword}
            placeholder="abcd efgh ijkl mnop"
            autoComplete="new-password"
          />
        </div>
      </section>

      {/* Recipients */}
      <section className="admin-card space-y-4 p-5 sm:p-6">
        <div>
          <h2 className="text-[16px] font-semibold">Notify these addresses</h2>
          <p className="mt-1 text-[14px] text-[#6e6e73]">Everyone here gets an email for each new enquiry. Add as many as you need.</p>
        </div>
        <ul className="flex flex-wrap gap-2">
          {form.recipients.map((r) => (
            <li key={r} className="flex items-center gap-1.5 rounded-full bg-[#f5f5f7] py-1.5 pl-3.5 pr-1.5 text-[14px]">
              {r}
              <button
                type="button"
                aria-label={`Remove ${r}`}
                className="grid h-6 w-6 place-items-center rounded-full hover:bg-black/10"
                onClick={() => set("recipients", form.recipients.filter((x) => x !== r))}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
          {!form.recipients.length && <li className="text-[14px] text-[#6e6e73]">No one yet.</li>}
        </ul>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addRecipient();
          }}
        >
          <AdminField className="min-w-[240px] flex-1" label="Add an email" type="email" value={newRecipient} onText={setNewRecipient} placeholder="name@gmail.com" autoComplete="off" />
          <AdminButton type="submit">
            <Plus className="h-4 w-4" /> Add
          </AdminButton>
        </form>
      </section>

      {/* Options */}
      <section className="admin-card space-y-4 p-5 sm:p-6">
        <Switch
          label="Email me each new enquiry"
          description="Turn off to keep enquiries in the admin only."
          labelSide="left"
          color="#1d1d1f"
          checked={form.enabled}
          onChange={(v) => set("enabled", v)}
        />
        <div className="border-t border-black/5 pt-4">
          <Switch
            label="Send the customer a thank-you"
            description="A short reply from the studio's Gmail saying you'll be in touch within a day."
            labelSide="left"
            color="#1d1d1f"
            checked={form.autoReply}
            onChange={(v) => set("autoReply", v)}
          />
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        <AdminButton variant="primary" onClick={save} disabled={busy !== "" || !dirty}>
          {busy === "save" ? "Checking with Gmail…" : "Save"}
        </AdminButton>
        <AdminButton
          disabled={busy !== "" || !canSend || dirty}
          title={dirty ? "Save first" : undefined}
          onClick={async () => {
            setBusy("test");
            const res = await sendMailTest();
            setBusy("");
            if (!res.ok) return toast.error(res.error);
            const sent = res.data.results.filter((r) => r.ok).map((r) => r.sender);
            const failed = res.data.results.filter((r) => !r.ok).map((r) => r.sender);
            if (sent.length) toast.success(`Test sent from ${sent.join(" and ")} to ${res.data.recipients.join(", ")}`);
            if (failed.length) toast.error(`Gmail refused to send from ${failed.join(" and ")}. Create a new app password for it.`);
          }}
        >
          <Send className="h-4 w-4" /> {busy === "test" ? "Sending…" : "Send test email"}
        </AdminButton>
      </div>
    </div>
  );
}
