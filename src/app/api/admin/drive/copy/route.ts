import { revalidateTag } from "next/cache";
import { getSession } from "@/lib/auth";
import { copyLocalToDrive } from "@/lib/drive-sync";

export const maxDuration = 300;

/**
 * POST: copies the local content (.data/) into the connected Google Drive.
 * The reply is a stream of JSON lines: {type:"start"|"file"|"done"|"error", …}.
 */
export async function POST() {
  if (!(await getSession())) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: unknown) => controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
      try {
        await copyLocalToDrive(send);
        revalidateTag("content", { expire: 0 });
        revalidateTag("gallery", { expire: 0 });
      } catch (e) {
        console.error("[drive] copy failed", e);
        send({ type: "error", message: e instanceof Error ? e.message : "Copy failed" });
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } });
}
