"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { rateLimit } from "@/lib/auth";
import { saveEnquiry } from "@/lib/cms";
import { notifyEnquiry } from "@/lib/notify";

export type EnquiryState = {
  ok: boolean;
  message?: string;
  errors?: Partial<Record<"name" | "email" | "phone" | "eventDate" | "message", string>>;
  values?: Record<string, string>;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function submitEnquiry(_prev: EnquiryState, formData: FormData): Promise<EnquiryState> {
  const get = (k: string, max = 200) => String(formData.get(k) ?? "").trim().slice(0, max);
  const values = {
    name: get("name", 100),
    email: get("email", 160),
    phone: get("phone", 30),
    eventType: get("eventType", 60),
    eventDate: get("eventDate", 10),
    location: get("location", 120),
    message: get("message", 2000),
  };

  // Honeypot: real people never fill this hidden field.
  if (get("company")) return { ok: true };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") || h.get("x-real-ip") || "local").split(",")[0].trim();
  if (!rateLimit(`enquiry:${ip}`, 5, 10 * 60_000)) {
    return { ok: false, values, message: "Too many enquiries from your connection. Please try again in a few minutes." };
  }

  const errors: EnquiryState["errors"] = {};
  if (values.name.length < 2) errors.name = "Please tell us your name.";
  if (!EMAIL.test(values.email)) errors.email = "Please enter a valid email address.";
  const digits = values.phone.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) errors.phone = "Please enter a valid phone number.";
  if (values.eventDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(values.eventDate) || Number.isNaN(Date.parse(values.eventDate))) {
      errors.eventDate = "Please choose a valid date.";
    } else if (Date.parse(values.eventDate) < Date.now() - 86_400_000) {
      errors.eventDate = "That date has already passed.";
    }
  }
  if (Object.keys(errors).length) return { ok: false, errors, values, message: "Please check the highlighted fields." };

  try {
    const enquiry = await saveEnquiry(values);
    after(() => notifyEnquiry(enquiry).catch((e) => console.error("Enquiry notification failed", e)));
    return { ok: true };
  } catch (e) {
    console.error("Failed to save enquiry", e);
    return { ok: false, values, message: "Something went wrong on our side. Please try again, or reach us by phone." };
  }
}
