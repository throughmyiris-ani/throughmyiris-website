import "server-only";
import { DriveStore } from "./drive";
import { LocalStore } from "./local";
import { dataDir, driveCredentials } from "./connection";
import type { Store } from "./types";

/**
 * One store per server process, kept on `globalThis`. Next can load this module more than once
 * (page rendering, server actions and route handlers are separate bundles); a store in each would
 * keep its own write queue, and two writes arriving together through different ones could both
 * read the index and the later save would drop the other's change (a lost enquiry, upload or edit).
 *
 * The store follows the Drive connection: connecting or disconnecting Google Drive from the admin
 * changes the signature below, and the next call builds the matching store.
 */
const shared = globalThis as typeof globalThis & { __tmiStore?: Store; __tmiStoreSig?: string; __tmiLocal?: LocalStore };

/** True when Google Drive is connected (environment variables or Admin → Google Drive). */
export function driveConfigured() {
  return driveCredentials() !== null;
}

export function getStore(): Store {
  const cfg = driveCredentials();
  const sig = cfg ? `drive:${cfg.clientId}:${cfg.refreshToken}:${cfg.rootFolderId ?? cfg.rootFolderName}` : "local";
  if (shared.__tmiStore && shared.__tmiStoreSig === sig) return shared.__tmiStore;
  shared.__tmiStore = cfg ? new DriveStore(cfg) : localStore();
  shared.__tmiStoreSig = sig;
  return shared.__tmiStore;
}

/** The on-disk store (demo mode, and the source when copying existing content into Drive). */
export function localStore(): LocalStore {
  return (shared.__tmiLocal ??= new LocalStore(dataDir()));
}

export type { Store, StoreFile } from "./types";
