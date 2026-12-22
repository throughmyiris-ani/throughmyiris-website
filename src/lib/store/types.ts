/** A Drive-like file system abstraction implemented by Google Drive and a local disk store. */

export type StoreFile = {
  id: string;
  name: string;
  mimeType: string;
  isFolder: boolean;
  size: number;
  createdTime: string;
  modifiedTime: string;
  description: string;
  appProperties: Record<string, string>;
  parents: string[];
  width: number;
  height: number;
};

export type FilePatch = {
  name?: string;
  description?: string;
  appProperties?: Record<string, string | null>;
  moveTo?: string;
};

export type DownloadResult = {
  status: number;
  headers: Headers;
  body: ReadableStream<Uint8Array> | null;
};

export type UploadInit = {
  parentId: string;
  name: string;
  mimeType: string;
  size: number;
  appProperties?: Record<string, string>;
  description?: string;
};

export interface Store {
  readonly kind: "drive" | "local";
  rootId(): Promise<string>;
  get(id: string): Promise<StoreFile | null>;
  list(parentId: string, opts?: { folders?: boolean }): Promise<StoreFile[]>;
  findChild(parentId: string, name: string, folder?: boolean): Promise<StoreFile | null>;
  createFolder(parentId: string, name: string): Promise<StoreFile>;
  readText(id: string): Promise<string>;
  /** Create (or overwrite when `id` is given) a small text file. */
  writeText(parentId: string, name: string, text: string, id?: string): Promise<StoreFile>;
  update(id: string, patch: FilePatch): Promise<StoreFile>;
  /** Moves to trash where supported (recoverable), otherwise deletes. */
  remove(id: string): Promise<void>;
  download(id: string, range?: string | null): Promise<DownloadResult>;
  /** Start a resumable upload. Returns an opaque session string. */
  beginUpload(init: UploadInit): Promise<string>;
  /** Upload one chunk. Chunks must be sent in order. */
  uploadChunk(
    session: string,
    chunk: Uint8Array,
    start: number,
    total: number,
  ): Promise<{ done: boolean; file?: StoreFile }>;
}
