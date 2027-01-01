/**
 * Keeps both phones in step through the app's own server on Cloudflare.
 *
 * The app goes on saving to this phone's storage exactly as before, so it
 * works without signal. This module notices each save of a shared list,
 * sends it to the server shortly after, and every so often fetches what the
 * other phone saved. When both phones changed the same list in between, the
 * two are combined (see merge3) rather than one overwriting the other.
 *
 * What the other phone changed arrives here as an ordinary `storage` event,
 * the same one the app already listens for when another tab saves.
 */

import { mergeSaved } from './merge3';

const SHARED: RegExp[] = [
  /^trip-registry-demo-user$/,
  /^itinerary-demo-.+/,
  /^budget-(?!meta-).+/,
  /^checklist-data-.+/,
  /^drafts-.+/,
  /^documents-demo-.+/,
  /^photo-records-.+/,
];
// Extra copies the app keeps on each phone for "Restore", never shared.
const PHONE_ONLY = /(-backup|-history)$/;

/** A list both phones share. */
export const isSharedKey = (key: string) => !PHONE_ONLY.test(key) && SHARED.some((pattern) => pattern.test(key));

/** Lists where a phone's own entries are added to the shared ones the first time, not replaced. */
const JOIN_ON_FIRST_SYNC = /^trip-registry-/;

const META_KEY = 'cloud-sync:versions';
const PENDING_KEY = 'cloud-sync:pending';
const CURSOR_KEY = 'cloud-sync:cursor';
const BASE_PREFIX = 'cloud-sync:base:';
const UPLOADED_KEY = 'cloud-sync:uploaded';

const PUSH_DELAY_MS = 800;
const POLL_MS = 15_000;
const INLINE_FILE_LIMIT = 2048; // longer data: links become shared files

export type SyncState = 'off' | 'syncing' | 'synced' | 'offline' | 'locked' | 'error';

export interface SyncStatus {
  state: SyncState;
  lastSynced: number | null;
  /** Lists too big to share (a document or photo inside them, usually). */
  tooBig: string[];
}

/* ─── raw storage, bypassing the watch ─── */

const nativeSet = Storage.prototype.setItem;
const nativeRemove = Storage.prototype.removeItem;
const nativeGet = Storage.prototype.getItem;

const read = (key: string) => nativeGet.call(localStorage, key);
const write = (key: string, value: string) => nativeSet.call(localStorage, key, value);
const remove = (key: string) => nativeRemove.call(localStorage, key);

const readJson = <T>(key: string, fallback: T): T => {
  try {
    const raw = read(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

/* ─── what this phone knows ─── */

/** The server's version of each shared list, as last seen here. */
let versions: Record<string, number> = {};
/** Lists changed on this phone and not yet on the server. */
let pending = new Set<string>();
let uploaded = new Set<string>();

const saveVersions = () => write(META_KEY, JSON.stringify(versions));
const savePending = () => write(PENDING_KEY, JSON.stringify([...pending]));

/**
 * The list as it was before this phone's unsent changes: what the two phones
 * last agreed on. Undefined when not known, null when it wasn't saved yet.
 */
const readBase = (key: string): string | null | undefined => {
  const raw = read(BASE_PREFIX + key);
  if (raw === null) return undefined;
  try {
    return (JSON.parse(raw) as { value: string | null }).value;
  } catch {
    return undefined;
  }
};
const writeBase = (key: string, value: string | null) => {
  try {
    write(BASE_PREFIX + key, JSON.stringify({ value }));
  } catch {
    // Out of room: without it, a clash keeps this phone's copy.
    remove(BASE_PREFIX + key);
  }
};

let installed = false;
let applyingRemote = false;

/**
 * Start noticing saves. Runs before the app reads anything, so even changes
 * made while locked or offline are sent later.
 */
export function installCloudSync() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  versions = readJson<Record<string, number>>(META_KEY, {});
  pending = new Set(readJson<string[]>(PENDING_KEY, []));
  uploaded = new Set(readJson<string[]>(UPLOADED_KEY, []));

  const noteChange = (key: string, before: string | null) => {
    if (!pending.has(key)) {
      writeBase(key, before);
      pending.add(key);
      savePending();
    }
    schedulePush();
  };

  Storage.prototype.setItem = function setItem(this: Storage, key: string, value: string) {
    if (this !== localStorage || applyingRemote || !isSharedKey(key)) {
      nativeSet.call(this, key, value);
      return;
    }
    const before = nativeGet.call(this, key);
    nativeSet.call(this, key, value);
    if (before !== String(value)) noteChange(key, before);
  };

  Storage.prototype.removeItem = function removeItem(this: Storage, key: string) {
    if (this !== localStorage || applyingRemote || !isSharedKey(key)) {
      nativeRemove.call(this, key);
      return;
    }
    const before = nativeGet.call(this, key);
    nativeRemove.call(this, key);
    if (before !== null) noteChange(key, before);
  };
}

/* ─── status, for Settings ─── */

let status: SyncStatus = { state: 'off', lastSynced: null, tooBig: [] };
const statusListeners = new Set<(status: SyncStatus) => void>();

const setStatus = (next: Partial<SyncStatus>) => {
  status = { ...status, ...next };
  statusListeners.forEach((listener) => listener(status));
};

export const getSyncStatus = () => status;

export function onSyncStatus(listener: (status: SyncStatus) => void) {
  statusListeners.add(listener);
  return () => {
    statusListeners.delete(listener);
  };
}

/** Whether shared lists and files go through the server on this copy of the app. */
export const isCloudSyncOn = () => installed;

/* ─── talking to the server ─── */

class Locked extends Error {}

let onLocked: (() => void) | null = null;

/** What to do when the server no longer knows this phone (passcode changed, say). */
export function setLockedHandler(handler: (() => void) | null) {
  onLocked = handler;
}

async function api(path: string, init?: RequestInit) {
  const response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...init });
  if (response.status === 401) throw new Locked();
  return response;
}

/* ─── files: photos, documents, screenshots ─── */

const fileIdPattern = /^[A-Za-z0-9_-]{1,100}$/;
export const sharedFilePath = (id: string) => `/api/files/${id}`;
export const isSharedFilePath = (path: string) => path.startsWith('/api/files/');

const rememberUpload = (id: string) => {
  uploaded.add(id);
  try {
    write(UPLOADED_KEY, JSON.stringify([...uploaded].slice(-2000)));
  } catch {
    // only a shortcut; uploading again is harmless
  }
};

/**
 * Put a file on the server for both phones. Returns its address, or null
 * when it couldn't be sent (no signal, too big).
 */
export async function uploadSharedFile(file: Blob, id: string = crypto.randomUUID()): Promise<string | null> {
  if (!fileIdPattern.test(id)) return null;
  if (uploaded.has(id)) return sharedFilePath(id);
  try {
    const response = await api(sharedFilePath(id), {
      method: 'PUT',
      headers: { 'content-type': file.type || 'application/octet-stream' },
      body: file,
    });
    if (!response.ok) return null;
    rememberUpload(id);
    return sharedFilePath(id);
  } catch (error) {
    if (error instanceof Locked) handleLocked();
    return null;
  }
}

export async function deleteSharedFile(path: string) {
  if (!isSharedFilePath(path)) return;
  try {
    await api(path, { method: 'DELETE' });
  } catch {
    // stays on the server; nothing points at it any more
  }
}

const dataUrlToBlob = (dataUrl: string): Blob | null => {
  const comma = dataUrl.indexOf(',');
  if (comma === -1) return null;
  const header = dataUrl.slice(5, comma);
  const type = header.split(';')[0] || 'application/octet-stream';
  try {
    const body = dataUrl.slice(comma + 1);
    if (header.includes(';base64')) {
      const text = atob(body);
      const bytes = new Uint8Array(text.length);
      for (let i = 0; i < text.length; i += 1) bytes[i] = text.charCodeAt(i);
      return new Blob([bytes], { type });
    }
    return new Blob([decodeURIComponent(body)], { type });
  } catch {
    return null;
  }
};

const hashId = async (text: string) => {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return `x${Array.from(digest.slice(0, 20), (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
};

/**
 * Pictures and documents saved inside a list (as data: links) are sent as
 * files of their own, and the list keeps only their address. Keeps lists
 * small enough to share and to fit on the phone.
 */
async function moveInlineFiles(text: string): Promise<string> {
  if (!text.includes('data:')) return text;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return text;
  }
  let changed = false;
  const visit = async (node: unknown): Promise<unknown> => {
    if (typeof node === 'string') {
      // A list saved as text inside the list (Documents keeps each one's files so).
      if ((node.startsWith('{') || node.startsWith('[')) && node.includes('data:')) {
        try {
          const before = changed;
          changed = false;
          const inner = await visit(JSON.parse(node));
          const innerChanged = changed;
          changed = before || innerChanged;
          return innerChanged ? JSON.stringify(inner) : node;
        } catch {
          return node;
        }
      }
      if (!node.startsWith('data:') || node.length <= INLINE_FILE_LIMIT) return node;
      const blob = dataUrlToBlob(node);
      if (!blob) return node;
      const path = await uploadSharedFile(blob, await hashId(node));
      if (!path) return node;
      changed = true;
      return path;
    }
    if (Array.isArray(node)) {
      const out: unknown[] = [];
      for (const item of node) out.push(await visit(item));
      return out;
    }
    if (node && typeof node === 'object') {
      const out: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(node)) out[key] = await visit(item);
      return out;
    }
    return node;
  };
  const next = await visit(value);
  return changed ? JSON.stringify(next) : text;
}

/* ─── bringing the other phone's changes in ─── */

const announce = (key: string, oldValue: string | null, newValue: string | null) => {
  window.dispatchEvent(new StorageEvent('storage', { key, oldValue, newValue, storageArea: localStorage, url: location.href }));
};

/** Write without it counting as a change made on this phone. */
const writeQuietly = (key: string, value: string | null) => {
  applyingRemote = true;
  try {
    if (value === null) remove(key);
    else write(key, value);
  } finally {
    applyingRemote = false;
  }
};

const clearPending = (key: string) => {
  pending.delete(key);
  refused.delete(key);
  if (status.tooBig.includes(key)) setStatus({ tooBig: status.tooBig.filter(item => item !== key) });
  savePending();
  remove(BASE_PREFIX + key);
};

const keepSpareCopy = (key: string, value: string | null) => {
  if (value === null) return;
  try {
    write(`${key}-backup`, value);
  } catch {
    // no room for the spare copy
  }
};

/** Take in the server's copy of one list. */
function takeRemote(key: string, remote: string | null, version: number) {
  const local = read(key);
  const seenBefore = key in versions;
  const previous = versions[key];
  versions[key] = version;
  saveVersions();

  if (!pending.has(key)) {
    if (local === remote) return;
    if (!seenBefore && local !== null && JOIN_ON_FIRST_SYNC.test(key)) {
      // This phone's own entries join the shared ones, and go back up.
      const joined = mergeSaved(undefined, local, remote);
      if (joined !== remote) {
        writeBase(key, remote);
        pending.add(key);
        savePending();
      }
      if (joined !== local) {
        writeQuietly(key, joined);
        announce(key, local, joined);
      }
      return;
    }
    // The first time this phone hears of a list it already had, keep its own
    // copy where Restore can find it.
    if (!seenBefore) keepSpareCopy(key, local);
    try {
      writeQuietly(key, remote);
    } catch (error) {
      // No room on this phone: try again next time.
      if (previous === undefined) delete versions[key];
      else versions[key] = previous;
      saveVersions();
      console.warn(`Couldn't keep the other phone's ${key}`, error);
      return;
    }
    announce(key, local, remote);
    return;
  }

  // Changed on both phones since they last agreed.
  let merged: string | null;
  if (!seenBefore && !JOIN_ON_FIRST_SYNC.test(key)) {
    // Never shared from this phone before: the copy both phones already use
    // wins, and this phone's goes to Restore.
    keepSpareCopy(key, local);
    merged = remote;
  } else {
    merged = mergeSaved(seenBefore ? readBase(key) : undefined, local, remote);
  }

  if (merged === remote) clearPending(key);
  else writeBase(key, remote);
  if (merged !== local) {
    try {
      writeQuietly(key, merged);
    } catch {
      return; // no room: keep this phone's copy and send it
    }
    announce(key, local, merged);
  }
}

async function pull() {
  let after = Number(read(CURSOR_KEY) ?? '0') || 0;
  for (let page = 0; page < 50; page += 1) {
    const response = await api(`/api/docs?after=${after}`);
    if (!response.ok) throw new Error(`Fetching changes failed (${response.status})`);
    const body = (await response.json()) as { docs: { key: string; value: string | null; version: number }[]; last: number; more: boolean };
    for (const doc of body.docs) {
      if (!isSharedKey(doc.key)) continue;
      if ((versions[doc.key] ?? 0) >= doc.version) continue; // already have it, or sent it
      takeRemote(doc.key, doc.value, doc.version);
    }
    after = body.last;
    write(CURSOR_KEY, String(after));
    if (!body.more) break;
  }
}

/* ─── sending this phone's changes ─── */

/** What the server last turned down as too large: not sent again until it changes, or someone asks. */
const refused = new Map<string, string | null>();

async function pushOne(key: string) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const local = read(key);
    if (refused.has(key) && refused.get(key) === local) return;
    if (local === null && !(key in versions)) {
      clearPending(key); // made and removed before it was ever shared
      return;
    }
    const value = local === null ? null : await moveInlineFiles(local);
    const response = await api(`/api/docs/${encodeURIComponent(key)}`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ value, baseVersion: versions[key] ?? 0 }),
    });

    if (response.status === 413) {
      // Keep the unsent revision and its base for a later retry.
      refused.set(key, local);
      if (!status.tooBig.includes(key)) setStatus({ tooBig: [...status.tooBig, key] });
      return;
    }
    if (response.status === 409) {
      const remote = (await response.json()) as { value: string | null; version: number };
      takeRemote(key, remote.value, remote.version);
      if (!pending.has(key)) return;
      continue; // send the combined copy
    }
    if (!response.ok) throw new Error(`Saving ${key} failed (${response.status})`);

    const saved = (await response.json()) as { version: number };
    versions[key] = saved.version;
    saveVersions();
    if (status.tooBig.includes(key)) setStatus({ tooBig: status.tooBig.filter((item) => item !== key) });

    const now = read(key);
    if (now === local) {
      clearPending(key);
      // Use the addresses of the files just sent instead of their contents.
      if (value !== local) {
        try {
          writeQuietly(key, value);
          announce(key, local, value);
        } catch {
          // keep the bigger copy
        }
      }
    } else {
      // Changed again while sending: send that too, from what the server has now.
      writeBase(key, value);
    }
    return;
  }
}

/** Lists this phone has that the server has never heard of. */
function adoptLocalLists() {
  let added = false;
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (!key || !isSharedKey(key) || key in versions || pending.has(key)) continue;
    writeBase(key, null);
    pending.add(key);
    added = true;
  }
  if (added) savePending();
}

/* ─── the loop ─── */

let started = false;
let running: Promise<void> | null = null;
let again = false;
let pushTimer: ReturnType<typeof setTimeout> | undefined;
let pollTimer: ReturnType<typeof setInterval> | undefined;
const afterSync = new Set<() => Promise<void> | void>();

/** Run something (such as sending queued photos) after each round with the server. */
export function addSyncTask(task: () => Promise<void> | void) {
  afterSync.add(task);
  return () => {
    afterSync.delete(task);
  };
}

function handleLocked() {
  if (status.state === 'locked') return;
  setStatus({ state: 'locked' });
  onLocked?.();
}

async function round() {
  setStatus({ state: 'syncing' });
  try {
    await pull();
    adoptLocalLists();
    for (const key of [...pending]) await pushOne(key);
    for (const task of afterSync) {
      try {
        await task();
      } catch (error) {
        if (error instanceof Locked) throw error;
        console.warn('Sync task failed', error);
      }
    }
    if (pending.size || status.tooBig.length) setStatus({ state: 'error' });
    else setStatus({ state: 'synced', lastSynced: Date.now() });
  } catch (error) {
    if (error instanceof Locked) {
      handleLocked();
      return;
    }
    setStatus({ state: navigator.onLine === false || error instanceof TypeError ? 'offline' : 'error' });
  }
}

/** Swap changes with the server now (or right after the round under way). */
function sync(): Promise<void> {
  if (!started) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await round();
    } while (again && status.state !== 'locked');
  })().finally(() => {
    running = null;
  });
  return running;
}

/** The same, because someone asked: also tries again anything turned down as too large. */
export function syncNow(): Promise<void> {
  refused.clear();
  return sync();
}

function schedulePush() {
  if (!started) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void sync(), PUSH_DELAY_MS);
}

/** Begin swapping changes with the server. Call once the server knows this phone. */
export function startCloudSync() {
  installCloudSync();
  if (status.state === 'locked') setStatus({ state: 'syncing' });
  if (started) {
    void sync();
    return;
  }
  started = true;

  const wake = () => {
    if (document.visibilityState === 'visible') void sync();
  };
  window.addEventListener('online', wake);
  window.addEventListener('focus', wake);
  document.addEventListener('visibilitychange', () => {
    // Send what's waiting as the app goes to the background.
    if (document.visibilityState === 'hidden' && pending.size > 0) void sync();
    else wake();
  });
  pollTimer = setInterval(() => {
    if (document.visibilityState === 'visible' && status.state !== 'locked') void sync();
  }, POLL_MS);
  void sync();
}

/** For tests: stop the timers. */
export function stopCloudSync() {
  started = false;
  clearInterval(pollTimer);
  clearTimeout(pushTimer);
  setStatus({ state: 'off' });
}
