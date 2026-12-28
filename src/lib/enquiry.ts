export type EnquiryState = {
  ok: boolean;
  message?: string;
  errors?: Partial<Record<"name" | "email" | "phone" | "eventDate" | "message", string>>;
  values?: Record<string, string>;
};

const NOT_SENT = "Your message could not be sent. Please call or WhatsApp us instead.";

/** Posts the contact form to the enquiry function. Only a clear "ok" from it counts as sent. */
export async function submitEnquiry(formData: FormData): Promise<EnquiryState> {
  const values = Object.fromEntries([...formData].map(([k, v]) => [k, String(v)]));
  try {
    const res = await fetch("/api/enquiry", { method: "POST", body: formData });
    const data = (await res.json()) as EnquiryState;
    if (res.ok && data.ok === true) return { ok: true };
    return { ok: false, values, errors: data.errors, message: data.message || NOT_SENT };
  } catch {
    return { ok: false, values, message: NOT_SENT };
  }
}
