import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { getSession } from "@/lib/auth";
import { ensureStructure } from "@/lib/drive-sync";
import { CALLBACK_PATH, DRIVE_SCOPE, STATE_COOKIE, accountEmail, exchangeCode } from "@/lib/google-oauth";
import { driveApp, driveSource, writeConnection } from "@/lib/store/connection";

export const maxDuration = 60;

/** Google sends the studio back here after they chose an account and allowed access. */
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const back = (q: string) => {
    const res = NextResponse.redirect(new URL(`/admin?${q}#drive`, origin));
    res.cookies.set(STATE_COOKIE, "", { path: "/api/admin/drive", maxAge: 0 });
    return res;
  };
  const fail = (message: string) => back(`drive=error&message=${encodeURIComponent(message)}`);

  if (!(await getSession())) return NextResponse.redirect(new URL("/admin/login", origin));
  const params = request.nextUrl.searchParams;
  if (params.get("error")) return fail(params.get("error") === "access_denied" ? "Google access was not allowed." : String(params.get("error")));

  const expected = request.cookies.get(STATE_COOKIE)?.value ?? "";
  const state = params.get("state") ?? "";
  if (!expected || expected.length !== state.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(state))) {
    return fail("The sign-in link expired. Please click Connect again.");
  }
  const code = params.get("code");
  const app = driveApp();
  if (!code || !app) return fail("Something was missing from Google's reply. Please try again.");
  if (driveSource() === "env") return fail("Drive is set by environment variables on this server.");

  try {
    const tokens = await exchangeCode({ code, clientId: app.clientId, clientSecret: app.clientSecret, redirectUri: new URL(CALLBACK_PATH, origin).toString() });
    if (!tokens.scope?.split(" ").includes(DRIVE_SCOPE)) {
      return fail("Please tick the Google Drive permission on Google's screen, so the site can store photos in Drive.");
    }
    if (!tokens.refresh_token) {
      return fail("Google didn't send a long-lived key. Remove the app at myaccount.google.com/permissions and connect again.");
    }
    await writeConnection({
      refreshToken: tokens.refresh_token,
      email: await accountEmail(tokens.access_token!),
      connectedAt: new Date().toISOString(),
      migratedAt: undefined,
    });
    // Folders: Gallery/<each gallery filter>, Media, Enquiries.
    await ensureStructure();
  } catch (e) {
    console.error("[drive] connect failed", e);
    return fail(e instanceof Error ? e.message : "Could not connect Google Drive.");
  }
  revalidateTag("content", { expire: 0 });
  revalidateTag("gallery", { expire: 0 });
  return back("drive=connected");
}
