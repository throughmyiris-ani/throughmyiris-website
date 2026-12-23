import { revalidateTag } from "next/cache";
import { getSession } from "@/lib/auth";

/**
 * POST: re-reads Google Drive now. Photos added straight in Drive otherwise appear within
 * about 5 minutes (see the "site" cache life in next.config.ts).
 */
export async function POST() {
  if (!(await getSession())) return Response.json({ error: "Unauthorized" }, { status: 401 });
  revalidateTag("content", { expire: 0 });
  revalidateTag("gallery", { expire: 0 });
  return Response.json({ ok: true });
}
