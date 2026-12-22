import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { CALLBACK_PATH, STATE_COOKIE, authUrl } from "@/lib/google-oauth";
import { driveApp, driveSource } from "@/lib/store/connection";

/** Admin → Google Drive → "Connect": sends the studio to Google's account chooser. */
export async function GET(request: NextRequest) {
  const back = (q: string) => NextResponse.redirect(new URL(`/admin?${q}#drive`, request.nextUrl.origin));
  if (!(await getSession())) return NextResponse.redirect(new URL("/admin/login", request.nextUrl.origin));
  if (driveSource() === "env") return back("drive=error&reason=env");
  const app = driveApp();
  if (!app) return back("drive=error&reason=no-app");

  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(
    authUrl({ clientId: app.clientId, redirectUri: new URL(CALLBACK_PATH, request.nextUrl.origin).toString(), state }),
  );
  res.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: request.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/api/admin/drive",
    maxAge: 600,
  });
  return res;
}
