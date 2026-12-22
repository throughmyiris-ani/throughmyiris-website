"use client";

import { AdminButton, AdminField } from "./glass";
import { useActionState } from "react";
import { login, type LoginState } from "@/app/admin/actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="space-y-4 rounded-[22px] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_32px_rgba(0,0,0,0.06)] sm:p-8">
      <input type="hidden" name="next" value={next} />
      <AdminField label="Email" name="email" type="email" autoComplete="username" required autoFocus />
      <AdminField label="Password" name="password" type="password" autoComplete="current-password" required />
      {state.error && (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-[14px] text-red-700">
          {state.error}
        </p>
      )}
      <AdminButton type="submit" disabled={pending} variant="primary" size="lg" className="w-full">
        {pending ? "Signing in…" : "Sign in"}
      </AdminButton>
    </form>
  );
}
