import type { Metadata } from "next";
import { GlassToaster } from "@/components/liquid-glass/glass-toast";
import { ConfirmHost, PromptHost } from "@/components/admin/glass";

export const metadata: Metadata = {
  title: "Studio admin",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin min-h-svh overflow-x-clip bg-[#f5f5f7] text-[#1d1d1f] [color-scheme:light]">
      {children}
      <GlassToaster side="bottom" align="center" title="Notifications" />
      <ConfirmHost />
      <PromptHost />
    </div>
  );
}
