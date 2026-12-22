// One-time helper: obtain a Google OAuth refresh token for the Drive account
// that will store the website's content.
//
//   1. Put GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local
//      (an OAuth client of type "Desktop app" — see README).
//   2. npm run drive:auth
//   3. Sign in with the studio's Google account in the browser window.
//   4. Copy the printed GOOGLE_REFRESH_TOKEN into .env.local / your host.
import http from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { exec } from "node:child_process";

if (existsSync(".env.local")) {
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const clientId = process.env.GOOGLE_CLIENT_ID;
const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
if (!clientId || !clientSecret) {
  console.error("Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local first.");
  process.exit(1);
}

const PORT = 53682;
const redirectUri = `http://127.0.0.1:${PORT}/callback`;
// Full Drive scope: needed so photos the studio adds directly in Google Drive
// (not only through the admin) are visible to the website.
const scope = "https://www.googleapis.com/auth/drive";
const state = Math.random().toString(36).slice(2);

const authUrl =
  "https://accounts.google.com/o/oauth2/v2/auth?" +
  new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope,
    access_type: "offline",
    prompt: "consent",
    state,
  });

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, redirectUri);
  if (url.pathname !== "/callback") return res.writeHead(404).end();
  if (url.searchParams.get("state") !== state) return res.writeHead(400).end("State mismatch");
  const code = url.searchParams.get("code");
  if (!code) return res.writeHead(400).end(url.searchParams.get("error") || "No code");

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: "authorization_code" }),
  });
  const json = await tokenRes.json();
  if (!json.refresh_token) {
    res.writeHead(500, { "content-type": "text/plain" }).end("No refresh token returned: " + JSON.stringify(json));
    console.error(json);
    process.exit(1);
  }
  res.writeHead(200, { "content-type": "text/html" }).end("<h2 style='font-family:system-ui'>Done — you can close this tab and return to the terminal.</h2>");
  console.log("\nSuccess! Add this to .env.local (and your hosting environment variables):\n");
  console.log(`GOOGLE_REFRESH_TOKEN=${json.refresh_token}\n`);
  server.close();
});

server.listen(PORT, "127.0.0.1", () => {
  console.log("Opening Google sign-in…  If it doesn't open, visit:\n\n" + authUrl + "\n");
  const opener = process.platform === "win32" ? `start "" "${authUrl}"` : process.platform === "darwin" ? `open "${authUrl}"` : `xdg-open "${authUrl}"`;
  exec(opener);
});
