import "server-only";
import type { DownloadResult, FilePatch, Store, StoreFile, UploadInit } from "./types";

/**
 * Google Drive store using the Drive v3 REST API directly (no SDK — keeps cold
 * starts fast). Authenticates as the site owner with an OAuth refresh token, so
 * files live in the owner's own Drive and count against their quota.
 */
const API = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";
const FOLDER = "application/vnd.google-apps.folder";
const FIELDS =
  "id,name,mimeType,size,createdTime,modifiedTime,description,appProperties,parents,trashed," +
  "imageMediaMetadata(width,height,rotation),videoMediaMetadata(width,height)";

type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  createdTime: string;
  modifiedTime: string;
  description?: string;
  appProperties?: Record<string, string>;
  parents?: string[];
  trashed?: boolean;
  imageMediaMetadata?: { width?: number; height?: number; rotation?: number };
  videoMediaMetadata?: { width?: number; height?: number };
};

export type DriveConfig = {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  rootFolderId?: string;
  rootFolderName: string;
};

export class DriveStore implements Store {
  readonly kind = "drive" as const;
  private token: { value: string; expires: number } | null = null;
  private tokenPromise: Promise<string> | null = null;
  private root: Promise<string> | null = null;

  constructor(private cfg: DriveConfig) {}

  // ---------------------------------------------------------------- auth ---
  private async accessToken(force = false): Promise<string> {
    if (!force && this.token && this.token.expires > Date.now() + 60_000) return this.token.value;
    if (!this.tokenPromise) {
      this.tokenPromise = (async () => {
        const res = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "content-type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: this.cfg.clientId,
            client_secret: this.cfg.clientSecret,
            refresh_token: this.cfg.refreshToken,
            grant_type: "refresh_token",
          }),
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`Google token refresh failed (${res.status}): ${await res.text()}`);
        const json = (await res.json()) as { access_token: string; expires_in: number };
        this.token = { value: json.access_token, expires: Date.now() + json.expires_in * 1000 };
        return json.access_token;
      })().finally(() => {
        this.tokenPromise = null;
      });
    }
    return this.tokenPromise;
  }

  /** fetch() with auth, retry on 401 (once) and on 429/5xx (exponential backoff). */
  private async call(url: string, init: RequestInit = {}, attempt = 0, reauthed = false): Promise<Response> {
    const token = await this.accessToken(reauthed);
    const headers = new Headers(init.headers);
    headers.set("authorization", `Bearer ${token}`);
    const res = await fetch(url, { ...init, headers, cache: "no-store" });
    if (res.status === 401 && !reauthed) return this.call(url, init, attempt, true);
    if ((res.status === 429 || res.status >= 500) && attempt < 3 && !(init.body instanceof ReadableStream)) {
      await new Promise((r) => setTimeout(r, 400 * 2 ** attempt + Math.random() * 200));
      return this.call(url, init, attempt + 1, reauthed);
    }
    return res;
  }

  private async json<T>(url: string, init: RequestInit = {}): Promise<T> {
    const res = await this.call(url, init);
    if (!res.ok) throw new Error(`Drive API ${res.status}: ${await res.text()}`);
    return (await res.json()) as T;
  }

  // ------------------------------------------------------------- helpers ---
  private toFile(f: DriveFile): StoreFile {
    let width = Number(f.appProperties?.w) || 0;
    let height = Number(f.appProperties?.h) || 0;
    if (!width || !height) {
      const im = f.imageMediaMetadata;
      const vm = f.videoMediaMetadata;
      if (im?.width && im?.height) {
        const rotated = im.rotation === 1 || im.rotation === 3;
        width = rotated ? im.height : im.width;
        height = rotated ? im.width : im.height;
      } else if (vm?.width && vm?.height) {
        width = vm.width;
        height = vm.height;
      }
    }
    return {
      id: f.id,
      name: f.name,
      mimeType: f.mimeType,
      isFolder: f.mimeType === FOLDER,
      size: Number(f.size) || 0,
      createdTime: f.createdTime,
      modifiedTime: f.modifiedTime,
      description: f.description ?? "",
      appProperties: f.appProperties ?? {},
      parents: f.parents ?? [],
      width,
      height,
    };
  }

  // ---------------------------------------------------------------- API ---
  rootId(): Promise<string> {
    if (!this.root) {
      this.root = (async () => {
        if (this.cfg.rootFolderId) return this.cfg.rootFolderId;
        const q = `name = '${esc(this.cfg.rootFolderName)}' and mimeType = '${FOLDER}' and 'root' in parents and trashed = false`;
        const found = await this.json<{ files: DriveFile[] }>(
          `${API}/files?${new URLSearchParams({ q, fields: "files(id)", pageSize: "1" })}`,
        );
        if (found.files[0]) return found.files[0].id;
        const created = await this.json<DriveFile>(`${API}/files?fields=id`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: this.cfg.rootFolderName, mimeType: FOLDER }),
        });
        return created.id;
      })().catch((e) => {
        this.root = null;
        throw e;
      });
    }
    return this.root;
  }

  async get(id: string) {
    const res = await this.call(`${API}/files/${encodeURIComponent(id)}?fields=${FIELDS}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Drive API ${res.status}: ${await res.text()}`);
    const f = (await res.json()) as DriveFile;
    return f.trashed ? null : this.toFile(f);
  }

  async list(parentId: string, opts?: { folders?: boolean }) {
    let q = `'${esc(parentId)}' in parents and trashed = false`;
    if (opts?.folders === true) q += ` and mimeType = '${FOLDER}'`;
    if (opts?.folders === false) q += ` and mimeType != '${FOLDER}'`;
    const out: StoreFile[] = [];
    let pageToken: string | undefined;
    do {
      const params = new URLSearchParams({
        q,
        fields: `nextPageToken,files(${FIELDS})`,
        pageSize: "1000",
        orderBy: "createdTime desc",
      });
      if (pageToken) params.set("pageToken", pageToken);
      const page = await this.json<{ files: DriveFile[]; nextPageToken?: string }>(`${API}/files?${params}`);
      out.push(...page.files.map((f) => this.toFile(f)));
      pageToken = page.nextPageToken;
    } while (pageToken);
    return out;
  }

  async findChild(parentId: string, name: string, folder?: boolean) {
    let q = `'${esc(parentId)}' in parents and name = '${esc(name)}' and trashed = false`;
    if (folder === true) q += ` and mimeType = '${FOLDER}'`;
    if (folder === false) q += ` and mimeType != '${FOLDER}'`;
    const r = await this.json<{ files: DriveFile[] }>(
      `${API}/files?${new URLSearchParams({ q, fields: `files(${FIELDS})`, pageSize: "1", orderBy: "createdTime" })}`,
    );
    return r.files[0] ? this.toFile(r.files[0]) : null;
  }

  async createFolder(parentId: string, name: string) {
    const f = await this.json<DriveFile>(`${API}/files?fields=${FIELDS}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, mimeType: FOLDER, parents: [parentId] }),
    });
    return this.toFile(f);
  }

  async readText(id: string) {
    const res = await this.call(`${API}/files/${encodeURIComponent(id)}?alt=media`);
    if (!res.ok) throw new Error(`Drive API ${res.status}: ${await res.text()}`);
    return res.text();
  }

  async writeText(parentId: string, name: string, text: string, id?: string) {
    if (id) {
      const f = await this.json<DriveFile>(`${UPLOAD}/files/${encodeURIComponent(id)}?uploadType=media&fields=${FIELDS}`, {
        method: "PATCH",
        headers: { "content-type": "application/json; charset=utf-8" },
        body: text,
      });
      return this.toFile(f);
    }
    const boundary = "tmi" + Math.random().toString(36).slice(2);
    const body =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      JSON.stringify({ name, parents: [parentId], mimeType: "application/json" }) +
      `\r\n--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
      text +
      `\r\n--${boundary}--`;
    const f = await this.json<DriveFile>(`${UPLOAD}/files?uploadType=multipart&fields=${FIELDS}`, {
      method: "POST",
      headers: { "content-type": `multipart/related; boundary=${boundary}` },
      body,
    });
    return this.toFile(f);
  }

  async update(id: string, patch: FilePatch) {
    const params = new URLSearchParams({ fields: FIELDS });
    if (patch.moveTo) {
      const current = await this.get(id);
      params.set("addParents", patch.moveTo);
      if (current?.parents.length) params.set("removeParents", current.parents.join(","));
    }
    const body: Record<string, unknown> = {};
    if (patch.name !== undefined) body.name = patch.name;
    if (patch.description !== undefined) body.description = patch.description;
    if (patch.appProperties) body.appProperties = patch.appProperties;
    const f = await this.json<DriveFile>(`${API}/files/${encodeURIComponent(id)}?${params}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return this.toFile(f);
  }

  async remove(id: string) {
    // Trash rather than delete — the owner can still restore it from Drive for 30 days.
    await this.json(`${API}/files/${encodeURIComponent(id)}?fields=id`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ trashed: true }),
    });
  }

  async download(id: string, range?: string | null): Promise<DownloadResult> {
    const headers: Record<string, string> = {};
    if (range) headers.range = range;
    const res = await this.call(`${API}/files/${encodeURIComponent(id)}?alt=media`, { headers });
    const out = new Headers();
    for (const h of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
      const v = res.headers.get(h);
      if (v) out.set(h, v);
    }
    if (!out.has("accept-ranges")) out.set("accept-ranges", "bytes");
    return { status: res.status, headers: out, body: res.ok ? res.body : null };
  }

  async beginUpload(init: UploadInit) {
    const res = await this.call(`${UPLOAD}/files?uploadType=resumable&fields=${encodeURIComponent(FIELDS)}`, {
      method: "POST",
      headers: {
        "content-type": "application/json; charset=UTF-8",
        "x-upload-content-type": init.mimeType,
        "x-upload-content-length": String(init.size),
      },
      body: JSON.stringify({
        name: init.name,
        parents: [init.parentId],
        mimeType: init.mimeType,
        description: init.description,
        appProperties: init.appProperties,
      }),
    });
    const location = res.headers.get("location");
    if (!res.ok || !location) throw new Error(`Could not start upload (${res.status}): ${await res.text()}`);
    return location;
  }

  async uploadChunk(session: string, chunk: Uint8Array, start: number, total: number) {
    if (!session.startsWith(UPLOAD + "/")) throw new Error("Invalid upload session");
    const end = start + chunk.byteLength - 1;
    const res = await this.call(session, {
      method: "PUT",
      headers: {
        "content-length": String(chunk.byteLength),
        "content-range": `bytes ${start}-${end}/${total}`,
      },
      body: chunk as unknown as BodyInit,
    });
    if (res.status === 308) return { done: false };
    if (!res.ok) throw new Error(`Upload failed (${res.status}): ${await res.text()}`);
    return { done: true, file: this.toFile((await res.json()) as DriveFile) };
  }
}

function esc(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}
