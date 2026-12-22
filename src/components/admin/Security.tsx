"use client";

import { AdminButton, AdminField } from "./glass";
import { useState } from "react";
import { toast } from "@/components/liquid-glass/glass-toast";
import { changeCredentials } from "@/app/admin/actions";

export function Security({ email }: { email: string }) {
  const [form, setForm] = useState({ email, currentPassword: "", newPassword: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (value: string) => setForm({ ...form, [k]: value });

  return (
    <form
      className="admin-card max-w-xl space-y-5 p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        if (form.newPassword !== form.confirm) return toast.error("The new passwords don't match.");
        setBusy(true);
        const res = await changeCredentials(form);
        setBusy(false);
        if (res.ok) {
          toast.success("Login details updated");
          setForm({ ...form, currentPassword: "", newPassword: "", confirm: "" });
        } else toast.error(res.error);
      }}
    >
      <p className="text-[14px] text-[#6e6e73]">Change the email and password used to sign in to this admin. They&apos;re stored securely (hashed) in your Google Drive.</p>
      <AdminField label="Admin email" type="email" autoComplete="username" value={form.email} onText={set("email")} required />
      <AdminField label="Current password" type="password" autoComplete="current-password" value={form.currentPassword} onText={set("currentPassword")} required />
      <div className="grid gap-4 sm:grid-cols-2">
        <AdminField label="New password" type="password" autoComplete="new-password" minLength={10} value={form.newPassword} onText={set("newPassword")} required />
        <AdminField label="Confirm new password" type="password" autoComplete="new-password" minLength={10} value={form.confirm} onText={set("confirm")} required />
      </div>
      <AdminButton type="submit" variant="primary" disabled={busy}>
        {busy ? "Saving…" : "Update login"}
      </AdminButton>
    </form>
  );
}
