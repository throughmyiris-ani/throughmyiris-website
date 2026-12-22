import "server-only";

/** Google sign-in for connecting the studio's Drive from the admin (OAuth 2.0, web server flow). */

export const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive";
export const STATE_COOKIE = "tmi_drive_state";
export const CALLBACK_PATH = "/api/admin/drive/callback";

export function authUrl(opts: { clientId: string; redirectUri: string; state: string }) {
  return (
    "https://accounts.google.com/o/oauth2/v2/auth?" +
    new URLSearchParams({
      client_id: opts.clientId,
      redirect_uri: opts.redirectUri,
      response_type: "code",
      // Full Drive access: photos the studio adds straight in Google Drive must be visible to the site.
      scope: `${DRIVE_SCOPE} openid email`,
      access_type: "offline",
      // Always show the account chooser, and always return a refresh token.
      prompt: "select_account consent",
      state: opts.state,
    })
  );
}

export async function exchangeCode(opts: { code: string; clientId: string; clientSecret: string; redirectUri: string }) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: opts.code,
      client_id: opts.clientId,
      client_secret: opts.clientSecret,
      redirect_uri: opts.redirectUri,
      grant_type: "authorization_code",
    }),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    scope?: string;
    error?: string;
    error_description?: string;
  };
  if (!res.ok || !json.access_token) {
    throw new Error(`Google sign-in failed: ${json.error_description || json.error || res.status}`);
  }
  return json;
}

export async function accountEmail(accessToken: string) {
  const res = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });
  if (!res.ok) return "";
  const json = (await res.json()) as { email?: string };
  return json.email ?? "";
}

/** Best effort: tells Google to forget the site's access when the admin disconnects. */
export async function revoke(token: string) {
  await fetch("https://oauth2.googleapis.com/revoke", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token }),
    cache: "no-store",
  }).catch(() => undefined);
}
