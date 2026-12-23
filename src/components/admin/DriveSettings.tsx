"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Check, Cloud, Copy, Folder, FolderOpen, HardDrive, KeyRound, RefreshCw, TriangleAlert, Upload } from "lucide-react";
import { toast } from "@/components/liquid-glass/glass-toast";
import { AdminButton, AdminField, AdminLink, confirmAction } from "./glass";
import { disconnectDrive, driveHostingKeys, loadDriveStatus, saveDriveApp, type DriveStatus } from "@/app/admin/actions";

const CALLBACK = "/api/admin/drive/callback";

/** Google OAuth accepts http redirects only on localhost; anywhere else it must be https. */
function googleAllowsOrigin(origin: string) {
  const u = new URL(origin);
  return u.protocol === "https:" || u.hostname === "localhost" || u.hostname === "127.0.0.1";
}

/** Admin → Google Drive: connect the studio's Drive, set up its folders and copy the site into it. */
export function DriveSettings({ onChanged }: { onChanged?: () => void }) {
  const [status, setStatus] = useState<DriveStatus | null>(null);
  const [origin, setOrigin] = useState("");

  const refresh = useCallback(async () => {
    const res = await loadDriveStatus();
    if (res.ok) setStatus(res.data);
    else toast.error(res.error);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only value, read once after hydration
    setOrigin(location.origin);
    refresh();
    // Result of the Google sign-in (see /api/admin/drive/callback).
    const q = new URLSearchParams(location.search);
    const result = q.get("drive");
    if (result === "connected") toast.success("Google Drive connected");
    if (result === "error") {
      const reason = q.get("reason");
      toast.error(
        q.get("message") ||
          (reason === "no-app" ? "Save the Google app keys first (step 1)." : reason === "env" ? "Drive is set by environment variables on this server." : "Could not connect Google Drive."),
      );
    }
    if (result) history.replaceState(null, "", "/admin#drive");
  }, [refresh]);

  if (!status) {
    return (
      <div className="grid h-72 place-items-center">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-black/10 border-t-black" />
      </div>
    );
  }

  const connected = status.source !== null;
  const driveOk = status.drive && "rootId" in status.drive ? status.drive : null;
  const driveError = status.drive && "error" in status.drive ? status.drive.error : "";

  return (
    <div className="space-y-5">
      <StatusCard status={status} driveOk={driveOk} driveError={driveError} />

      {status.source !== "env" && origin && !googleAllowsOrigin(origin) && (
        <div className="admin-card flex items-start gap-3 p-5 ring-1 ring-amber-300" role="note">
          <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
          <p className="text-[14px] text-[#424245]">
            Google only allows sign-in from <strong>localhost</strong> or an <strong>https://</strong> website address, not from a network address like{" "}
            <code className="text-[13px]">{new URL(origin).host}</code>. To connect Drive, open{" "}
            <code className="text-[13px]">http://localhost:{new URL(origin).port || "3000"}/admin#drive</code> on the computer running the site.
          </p>
        </div>
      )}

      {status.source !== "env" && (
        <>
          <AppKeys
            status={status}
            redirectUri={origin && (googleAllowsOrigin(origin) ? origin : `http://localhost:${new URL(origin).port || "3000"}`) + CALLBACK}
            onSaved={refresh}
          />
          <Step n={2} title={connected ? "Google account" : "Sign in with Google"} done={connected && !driveError}>
            <p className="text-[14px] text-[#6e6e73]">
              {connected
                ? "To use a different Google account's Drive, sign in again and choose it."
                : "Choose the studio's Google account and allow access to Google Drive. The site then creates its folder in that Drive."}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {status.app ? (
                <AdminLink href="/api/admin/drive/connect" variant={connected && !driveError ? "secondary" : "primary"}>
                  {connected ? <RefreshCw className="h-4 w-4" /> : <Cloud className="h-4 w-4" />}
                  {connected ? (driveError ? "Connect again" : "Switch account") : "Connect Google Drive"}
                </AdminLink>
              ) : (
                <p className="text-[13px] text-amber-700">Save the Google app keys in step 1 first.</p>
              )}
            </div>
          </Step>
        </>
      )}

      {driveOk && <CopyLocal status={status} onDone={() => (refresh(), onChanged?.())} />}
      {driveOk && <FolderMap status={status} drive={driveOk} />}
      {connected && <Advanced status={status} onChanged={() => (refresh(), onChanged?.())} />}
    </div>
  );
}

function StatusCard({ status, driveOk, driveError }: { status: DriveStatus; driveOk: { rootId: string } | null; driveError: string }) {
  const tone = driveOk ? "bg-[#e8f5e9] text-[#1b5e20]" : driveError ? "bg-red-50 text-[#d70015]" : "bg-amber-50 text-amber-700";
  return (
    <div className={`admin-card flex items-start gap-4 p-5 ${driveOk ? "" : "ring-1 ring-amber-300"}`}>
      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${tone}`}>
        {driveOk ? <Cloud className="h-5 w-5" /> : driveError ? <TriangleAlert className="h-5 w-5" /> : <HardDrive className="h-5 w-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold">
          {driveOk ? "Google Drive is the website's storage" : driveError ? "Google Drive can't be reached" : "Not connected: content is saved on this computer"}
        </p>
        <p className="mt-1 text-[14px] text-[#6e6e73]">
          {driveOk ? (
            <>
              {status.email ? (
                <>
                  Signed in as <strong className="text-[#1d1d1f]">{status.email}</strong>.{" "}
                </>
              ) : status.source === "env" ? (
                "Connected with the keys in this server's environment variables. "
              ) : null}
              Photos, videos, page text and enquiries are all saved in Drive.
            </>
          ) : driveError ? (
            driveError
          ) : (
            "Follow the two steps below to connect the studio's Google Drive."
          )}
        </p>
        {driveOk && (
          <div className="mt-3">
            <AdminLink href={`https://drive.google.com/drive/folders/${driveOk.rootId}`} target="_blank" rel="noreferrer" size="sm">
              <FolderOpen className="h-4 w-4" /> Open the folder in Drive <ArrowUpRight className="h-3.5 w-3.5" />
            </AdminLink>
          </div>
        )}
      </div>
    </div>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) {
  return (
    <section className="admin-card p-5 sm:p-6">
      <h2 className="flex items-center gap-3 text-[16px] font-semibold">
        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] ${done ? "bg-[#1b5e20] text-white" : "bg-[#1d1d1f] text-white"}`}>
          {done ? <Check className="h-4 w-4" /> : n}
        </span>
        {title}
      </h2>
      <div className="mt-3 sm:pl-10">{children}</div>
    </section>
  );
}

function CopyText({ text, label }: { text: string; label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-xl bg-[#f5f5f7] py-1.5 pl-3 pr-1.5">
      <code className="min-w-0 flex-1 truncate text-[13px]">{text}</code>
      <AdminButton
        size="sm"
        variant="secondary"
        aria-label={label}
        onClick={async () => {
          await navigator.clipboard.writeText(text);
          toast.success("Copied");
        }}
      >
        <Copy className="h-4 w-4" />
      </AdminButton>
    </div>
  );
}

function AppKeys({ status, redirectUri, onSaved }: { status: DriveStatus; redirectUri: string; onSaved: () => void }) {
  const [editing, setEditing] = useState(!status.app);
  const [form, setForm] = useState({ clientId: "", clientSecret: "" });
  const [busy, setBusy] = useState(false);
  const fromEnv = status.app?.source === "env";

  return (
    <Step n={1} title="Google app keys" done={Boolean(status.app)}>
      {status.app && !editing ? (
        <div className="space-y-3">
          <p className="text-[14px] text-[#6e6e73]">
            {fromEnv ? "Set by this server's environment variables." : "Saved (encrypted) on this server."} Client ID:{" "}
            <code className="break-all text-[13px] text-[#1d1d1f]">{status.app.clientId}</code>
          </p>
          {!fromEnv && (
            <AdminButton size="sm" onClick={() => setEditing(true)}>
              <KeyRound className="h-4 w-4" /> Change keys
            </AdminButton>
          )}
        </div>
      ) : (
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            const res = await saveDriveApp(form);
            setBusy(false);
            if (!res.ok) return toast.error(res.error);
            toast.success("Google app keys saved");
            setForm({ clientId: "", clientSecret: "" });
            setEditing(false);
            onSaved();
          }}
        >
          <ol className="list-decimal space-y-1.5 pl-5 text-[14px] text-[#424245]">
            <li>
              Open{" "}
              <a className="font-medium text-[#0066cc] hover:underline" href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noreferrer">
                Google Cloud Console ↗
              </a>{" "}
              with the studio&apos;s Google account, create a project and <strong>Enable</strong> the Google Drive API.
            </li>
            <li>
              <strong>Google Auth platform → Branding/Audience</strong>: fill in the app name, add yourself as a user, then <strong>Publish app</strong> (in
              Testing, Google signs the site out after 7 days).
            </li>
            <li>
              <strong>Clients → Create client → Web application</strong>. Under <em>Authorised redirect URIs</em> add this address (and the same path on your live
              domain):
            </li>
          </ol>
          {redirectUri && <CopyText text={redirectUri} label="Copy redirect URI" />}
          <p className="text-[14px] text-[#424245]">4. Paste the client&apos;s keys here:</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <AdminField label="Client ID" value={form.clientId} onText={(v) => setForm({ ...form, clientId: v })} placeholder="….apps.googleusercontent.com" autoComplete="off" required />
            <AdminField label="Client secret" type="password" value={form.clientSecret} onText={(v) => setForm({ ...form, clientSecret: v })} placeholder="GOCSPX-…" autoComplete="off" required />
          </div>
          <div className="flex flex-wrap gap-2">
            <AdminButton type="submit" variant="primary" disabled={busy}>
              {busy ? "Saving…" : "Save keys"}
            </AdminButton>
            {status.app && (
              <AdminButton variant="plain" onClick={() => setEditing(false)}>
                Cancel
              </AdminButton>
            )}
          </div>
        </form>
      )}
    </Step>
  );
}

function CopyLocal({ status, onDone }: { status: DriveStatus; onDone: () => void }) {
  const [progress, setProgress] = useState<{ done: number; total: number; name: string } | null>(null);
  const { local } = status;
  if (!local.files && !status.migratedAt) return null;

  const run = async () => {
    const ok = await confirmAction({
      title: "Copy the website into Google Drive?",
      message: `${local.files} files (${local.photos} gallery photos) will be uploaded. The page text in Drive is replaced with this site's. Files already copied are skipped.`,
      action: "Copy to Drive",
    });
    if (!ok) return;
    setProgress({ done: 0, total: local.files, name: "" });
    try {
      const res = await fetch("/api/admin/drive/copy", { method: "POST" });
      if (!res.ok || !res.body) throw new Error(res.status === 401 ? "Your session has expired — please sign in again." : `Copy failed (${res.status})`);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines.filter(Boolean)) {
          const msg = JSON.parse(line);
          if (msg.type === "start") setProgress({ done: 0, total: msg.total, name: "" });
          if (msg.type === "file") setProgress({ done: msg.done, total: msg.total, name: msg.name });
          if (msg.type === "error") throw new Error(msg.message);
          if (msg.type === "done") toast.success(msg.copied ? `Copied ${msg.copied} files to Google Drive` : "Everything was already in Google Drive");
        }
      }
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Copy failed");
    } finally {
      setProgress(null);
    }
  };

  const pct = progress && progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
  return (
    <Step n={3} title="Copy the existing website into Drive" done={Boolean(status.migratedAt) && !progress}>
      <p className="text-[14px] text-[#6e6e73]">
        {status.migratedAt
          ? `Copied on ${new Date(status.migratedAt).toLocaleString()}. Run it again to copy anything added locally since then.`
          : `This computer holds ${local.files} files: ${local.photos} gallery photos in ${local.categories.length} categories, plus page images, text and enquiries. Copy them so the site looks the same on Drive.`}
      </p>
      {progress ? (
        <div className="mt-4" role="status" aria-live="polite">
          <div className="h-2 overflow-hidden rounded-full bg-black/[0.06]">
            <div className="h-full rounded-full bg-[#1d1d1f] transition-[width]" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 truncate text-[13px] text-[#6e6e73]">
            {progress.done} / {progress.total} {progress.name && `· ${progress.name}`}
          </p>
        </div>
      ) : (
        <AdminButton className="mt-4" variant={status.migratedAt ? "secondary" : "primary"} onClick={run}>
          <Upload className="h-4 w-4" /> {status.migratedAt ? "Copy again" : "Copy to Google Drive"}
        </AdminButton>
      )}
    </Step>
  );
}

type DriveOk = Extract<NonNullable<DriveStatus["drive"]>, { rootId: string }>;

function FolderMap({ status, drive }: { status: DriveStatus; drive: DriveOk }) {
  const link = (id: string) => `https://drive.google.com/drive/folders/${id}`;
  const [refreshing, setRefreshing] = useState(false);
  return (
    <section className="admin-card p-5 sm:p-6">
      <h2 className="text-[16px] font-semibold">Folders in Drive</h2>
      <p className="mt-1 text-[14px] text-[#6e6e73]">
        Each folder inside <strong>Gallery</strong> is a filter on the gallery page. Upload photos (JPG, PNG, WebP) into one in Google Drive and they appear on
        the site within about 5 minutes, or right away with <strong>Refresh from Drive</strong>. A new folder becomes a new filter once it has a photo.
      </p>
      <AdminButton
        className="mt-3"
        size="sm"
        disabled={refreshing}
        onClick={async () => {
          setRefreshing(true);
          const res = await fetch("/api/admin/drive/refresh", { method: "POST" }).catch(() => null);
          setRefreshing(false);
          if (res?.ok) toast.success("The website now shows what's in Drive");
          else toast.error("Could not refresh. Please try again.");
        }}
      >
        <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} /> {refreshing ? "Refreshing…" : "Refresh from Drive"}
      </AdminButton>
      <ul className="mt-4 space-y-1 text-[14px]">
        <li className="flex items-center gap-2 font-medium">
          <FolderOpen className="h-4 w-4 opacity-70" /> {status.source === "env" ? "Website folder" : "Through My Iris — Website"}
        </li>
        <li className="ml-6">
          <a className="flex items-center gap-2 font-medium text-[#0066cc] hover:underline" href={link(drive.galleryId)} target="_blank" rel="noreferrer">
            <FolderOpen className="h-4 w-4" /> Gallery
          </a>
          <ul className="ml-6 mt-1 space-y-1">
            {drive.categories.length ? (
              drive.categories.map((c) => (
                <li key={c.name} className="flex items-center gap-2 text-[#424245]">
                  <Folder className="h-4 w-4 opacity-60" /> {c.name} <span className="text-[12px] text-[#6e6e73]">· {c.count} photos</span>
                </li>
              ))
            ) : (
              <li className="text-[13px] text-[#6e6e73]">No category folders yet: add them in Admin → Gallery or in Drive.</li>
            )}
          </ul>
        </li>
        <li className="ml-6">
          <a className="flex items-center gap-2 font-medium text-[#0066cc] hover:underline" href={link(drive.carouselId)} target="_blank" rel="noreferrer">
            <FolderOpen className="h-4 w-4" /> Home carousel
          </a>
          <span className="ml-6 block text-[12px] text-[#6e6e73]">
            {drive.carouselCount} photos · the home page slideshow, in file-name order (1.jpg, 2.jpg…)
          </span>
        </li>
        <li className="ml-6 flex items-center gap-2 text-[#424245]">
          <Folder className="h-4 w-4 opacity-60" /> Media <span className="text-[12px] text-[#6e6e73]">· hero slides, portraits, videos</span>
        </li>
        <li className="ml-6 flex items-center gap-2 text-[#424245]">
          <Folder className="h-4 w-4 opacity-60" /> Enquiries <span className="text-[12px] text-[#6e6e73]">· contact form messages</span>
        </li>
      </ul>
    </section>
  );
}

function Advanced({ status, onChanged }: { status: DriveStatus; onChanged: () => void }) {
  const [keys, setKeys] = useState("");
  return (
    <section className="admin-card space-y-4 p-5 sm:p-6">
      <h2 className="text-[16px] font-semibold">Hosting &amp; disconnect</h2>
      {status.source === "admin" && (
        <div className="space-y-3">
          <p className="text-[14px] text-[#6e6e73]">
            Hosts like Vercel can&apos;t keep this connection on disk. Add these values as environment variables there, so the live site uses the same Drive.
          </p>
          {keys ? (
            <pre className="overflow-x-auto rounded-xl bg-[#f5f5f7] p-3 text-[12px] leading-relaxed">{keys}</pre>
          ) : (
            <AdminButton
              size="sm"
              onClick={async () => {
                const res = await driveHostingKeys();
                if (res.ok) setKeys(res.data);
                else toast.error(res.error);
              }}
            >
              <KeyRound className="h-4 w-4" /> Show environment variables
            </AdminButton>
          )}
          {keys && (
            <AdminButton
              size="sm"
              onClick={async () => {
                await navigator.clipboard.writeText(keys);
                toast.success("Copied. Keep these private.");
              }}
            >
              <Copy className="h-4 w-4" /> Copy
            </AdminButton>
          )}
        </div>
      )}
      {status.source === "admin" ? (
        <div className="border-t border-black/5 pt-4">
          <AdminButton
            variant="danger"
            onClick={async () => {
              const ok = await confirmAction({
                title: "Disconnect Google Drive?",
                message: "The files stay in Drive. The website goes back to the copy saved on this computer, which won't include anything added in Drive since.",
                action: "Disconnect",
              });
              if (!ok) return;
              const res = await disconnectDrive();
              if (!res.ok) return toast.error(res.error);
              toast.success("Google Drive disconnected");
              onChanged();
            }}
          >
            Disconnect Google Drive
          </AdminButton>
        </div>
      ) : (
        <p className="text-[14px] text-[#6e6e73]">This connection comes from the server&apos;s environment variables. Change or remove them in your hosting dashboard.</p>
      )}
    </section>
  );
}
