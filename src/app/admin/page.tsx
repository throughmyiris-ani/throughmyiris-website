import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { driveConfigured } from "@/lib/store";
import { AdminApp } from "@/components/admin/AdminApp";

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AdminGate />
    </Suspense>
  );
}

async function AdminGate() {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  return <AdminApp email={session.email} storage={driveConfigured() ? "drive" : "local"} />;
}

function AdminSkeleton() {
  return (
    <div className="flex min-h-svh items-center justify-center">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-black/10 border-t-black" />
    </div>
  );
}
