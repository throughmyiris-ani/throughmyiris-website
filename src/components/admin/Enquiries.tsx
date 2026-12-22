"use client";

import { AdminButton, AdminLink, confirmAction } from "./glass";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";
import { useCallback, useEffect, useState } from "react";
import { Archive, Inbox, Mail, MessageCircle, Phone, Trash2 } from "lucide-react";
import { toast } from "@/components/liquid-glass/glass-toast";
import type { Enquiry } from "@/lib/types";
import { loadEnquiries, markEnquiry, removeEnquiry } from "@/app/admin/actions";

type Row = Enquiry & { fileId: string };

export function Enquiries({ onCount }: { onCount?: (n: number) => void }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<"inbox" | "archived">("inbox");
  const [open, setOpen] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const res = await loadEnquiries();
    if (!res.ok) return toast.error(res.error);
    setRows(res.data);
    onCount?.(res.data.filter((r) => r.status === "new").length);
  }, [onCount]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch on mount; state is set after await
    refresh();
  }, [refresh]);

  const setStatus = async (r: Row, status: Enquiry["status"]) => {
    setRows((rs) => rs?.map((x) => (x.fileId === r.fileId ? { ...x, status } : x)) ?? null);
    const res = await markEnquiry(r.fileId, status);
    if (!res.ok) toast.error(res.error);
    refresh();
  };

  const visible = (rows ?? []).filter((r) => (filter === "archived" ? r.status === "archived" : r.status !== "archived"));

  return (
    <div>
      <div className="mb-5">
        <GlassTabs
          aria-label="Show"
          value={filter}
          onValueChange={(v) => v && setFilter(v as typeof filter)}
          options={[
            { value: "inbox", label: "Inbox" },
            { value: "archived", label: "Archived" },
          ]}
        />
      </div>
      {!rows ? (
        <div className="grid h-60 place-items-center">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-black/10 border-t-black" />
        </div>
      ) : visible.length === 0 ? (
        <div className="admin-card grid h-60 place-items-center text-center text-[14px] text-[#6e6e73]">
          <div>
            <Inbox className="mx-auto mb-3 h-7 w-7" />
            {filter === "inbox" ? "No enquiries yet. They'll appear here when someone fills in the contact form." : "Nothing archived."}
          </div>
        </div>
      ) : (
        <ul className="space-y-2">
          {visible.map((r) => {
            const isOpen = open === r.fileId;
            const wa = r.phone.replace(/\D/g, "");
            return (
              <li key={r.fileId} className="admin-card overflow-hidden">
                <button
                  type="button"
                  className="flex w-full items-center gap-4 p-4 text-left"
                  onClick={() => {
                    setOpen(isOpen ? null : r.fileId);
                    if (r.status === "new") setStatus(r, "read");
                  }}
                  aria-expanded={isOpen}
                >
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${r.status === "new" ? "bg-[#0071e3]" : "bg-transparent"}`} aria-label={r.status === "new" ? "New" : undefined} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-[15px] ${r.status === "new" ? "font-semibold" : "font-medium"}`}>{r.name}</span>
                    <span className="block truncate text-[13px] text-[#6e6e73]">
                      {[r.eventType, r.eventDate && formatDate(r.eventDate), r.location].filter(Boolean).join(" · ") || r.email}
                    </span>
                  </span>
                  <span className="shrink-0 text-[12px] text-[#6e6e73]">{timeAgo(r.createdAt)}</span>
                </button>
                {isOpen && (
                  <div className="border-t border-[#f0f0f2] p-4 sm:p-5">
                    <dl className="grid gap-x-6 gap-y-3 text-[14px] sm:grid-cols-2">
                      <Item label="Email" value={r.email} />
                      <Item label="Phone" value={r.phone} />
                      <Item label="Occasion" value={r.eventType} />
                      <Item label="Date" value={r.eventDate ? formatDate(r.eventDate) : ""} />
                      <Item label="Location" value={r.location} />
                      <Item label="Received" value={new Date(r.createdAt).toLocaleString()} />
                    </dl>
                    {r.message && <p className="mt-4 whitespace-pre-wrap rounded-xl bg-[#f5f5f7] p-4 text-[14px] leading-relaxed">{r.message}</p>}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <AdminLink variant="primary" href={`mailto:${r.email}?subject=${encodeURIComponent("Your enquiry")}`}>
                        <Mail className="h-4 w-4" /> Reply by email
                      </AdminLink>
                      {wa && (
                        <AdminLink variant="secondary" href={`https://wa.me/${wa.length === 10 ? "91" + wa : wa}`} target="_blank" rel="noreferrer">
                          <MessageCircle className="h-4 w-4" /> WhatsApp
                        </AdminLink>
                      )}
                      <AdminLink variant="secondary" href={`tel:${r.phone}`}>
                        <Phone className="h-4 w-4" /> Call
                      </AdminLink>
                      <AdminButton variant="secondary" onClick={() => setStatus(r, r.status === "archived" ? "read" : "archived")}>
                        <Archive className="h-4 w-4" /> {r.status === "archived" ? "Move to inbox" : "Archive"}
                      </AdminButton>
                      <AdminButton
                        variant="danger"
                        onClick={async () => {
                          if (!(await confirmAction({ title: "Delete this enquiry?", message: "It goes to Google Drive's trash for 30 days.", action: "Delete" }))) return;
                          const res = await removeEnquiry(r.fileId);
                          if (!res.ok) toast.error(res.error);
                          refresh();
                        }}
                      >
                        <Trash2 className="h-4 w-4" /> Delete
                      </AdminButton>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-[12px] text-[#6e6e73]">{label}</dt>
      <dd className="break-words">{value}</dd>
    </div>
  );
}

function formatDate(d: string) {
  const t = Date.parse(d);
  return Number.isNaN(t) ? d : new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function timeAgo(iso: string) {
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}
