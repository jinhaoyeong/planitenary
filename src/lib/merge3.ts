/**
 * Combines two phones' edits to the same saved list.
 *
 * `base` is the copy both started from, `local` is this phone's, `remote` is
 * the other phone's. Whatever only one side changed is kept; when both
 * changed the very same thing, this phone's version wins. Lists of things
 * with an `id` (trips, expenses, checklist items, drafts, photos) are matched
 * by id, so both phones' additions survive. Older lists without IDs
 * are lined up by content, like a text merge.
 */

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

const isRecord = (value: unknown): value is Record<string, Json> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const idOf = (value: unknown): string | null => {
  if (!isRecord(value)) return null;
  const id = value.id;
  return typeof id === 'string' || typeof id === 'number' ? String(id) : null;
};

/** Every item has its own, unrepeated id. */
const hasIds = (list: unknown[]) => {
  const seen = new Set<string>();
  for (const item of list) {
    const id = idOf(item);
    if (id === null || seen.has(id)) return false;
    seen.add(id);
  }
  return true;
};

export function merge3(base: Json | undefined, local: Json, remote: Json): Json {
  if (same(local, remote)) return local;
  if (base !== undefined) {
    if (same(base, local)) return remote;
    if (same(base, remote)) return local;
  }
  if (isRecord(local) && isRecord(remote)) return mergeRecords(isRecord(base) ? base : undefined, local, remote);
  if (Array.isArray(local) && Array.isArray(remote)) {
    const baseList = Array.isArray(base) ? base : undefined;
    if (hasIds(local) && hasIds(remote) && (!baseList || hasIds(baseList))) {
      return mergeById(baseList, local, remote);
    }
    // Without the starting copy there's no telling an addition from a removal.
    return baseList ? mergeSequences(baseList, local, remote) : local;
  }
  return local;
}

function mergeRecords(base: Record<string, Json> | undefined, local: Record<string, Json>, remote: Record<string, Json>) {
  const out: Record<string, Json> = {};
  const keys = [...Object.keys(local), ...Object.keys(remote).filter((key) => !(key in local))];
  for (const key of keys) {
    const inLocal = key in local;
    const inRemote = key in remote;
    const inBase = base !== undefined && key in base;
    if (inLocal && inRemote) {
      out[key] = merge3(inBase ? base![key] : undefined, local[key], remote[key]);
    } else if (inLocal) {
      // Gone on the other phone: drop it, unless this phone changed it since.
      if (!(inBase && same(base![key], local[key]))) out[key] = local[key];
    } else if (!(inBase && same(base![key], remote[key]))) {
      out[key] = remote[key];
    }
  }
  return out;
}

function mergeById(base: Json[] | undefined, local: Json[], remote: Json[]): Json[] {
  const byId = (list: Json[]) => new Map(list.map((item) => [idOf(item)!, item]));
  const baseItems = base ? byId(base) : new Map<string, Json>();
  const localItems = byId(local);
  const remoteItems = byId(remote);

  // Follow the other phone's order if it moved things and this phone didn't.
  const order = (list: Json[]) => list.map((item) => idOf(item)!).filter((id) => baseItems.has(id) && localItems.has(id) && remoteItems.has(id));
  const baseOrder = base ? order(base) : [];
  const localMoved = !base || !same(order(local), baseOrder);
  const remoteMoved = base !== undefined && !same(order(remote), baseOrder);
  const [lead, follow] = remoteMoved && !localMoved ? [remote, local] : [local, remote];
  const leadItems = lead === local ? localItems : remoteItems;

  const keep = (id: string): Json | undefined => {
    const mine = localItems.get(id);
    const theirs = remoteItems.get(id);
    const was = baseItems.get(id);
    if (mine !== undefined && theirs !== undefined) return merge3(was, mine, theirs);
    const only = (mine ?? theirs)!;
    // Removed on one phone and left alone on the other: it goes.
    if (was !== undefined && same(was, only)) return undefined;
    return only;
  };

  const out: { id: string; item: Json }[] = [];
  for (const item of lead) {
    const id = idOf(item)!;
    const kept = keep(id);
    if (kept !== undefined) out.push({ id, item: kept });
  }
  // The other phone's additions go after whatever came before them there,
  // and after anything this phone added in the same place.
  const followIds = new Set(follow.map((item) => idOf(item)!));
  follow.forEach((item, index) => {
    const id = idOf(item)!;
    if (leadItems.has(id)) return;
    const kept = keep(id);
    if (kept === undefined) return;
    let at = 0;
    for (let back = index - 1; back >= 0; back -= 1) {
      const before = out.findIndex((entry) => entry.id === idOf(follow[back]));
      if (before !== -1) {
        at = before + 1;
        break;
      }
    }
    while (at < out.length && !followIds.has(out[at].id)) at += 1;
    out.splice(at, 0, { id, item: kept });
  });
  return out.map((entry) => entry.item);
}

/** Pairs of positions that line up in the longest common run of `a` and `b`. */
function lineUp(a: string[], b: string[]): [number, number][] {
  const rows = a.length;
  const cols = b.length;
  const table: Uint16Array[] = Array.from({ length: rows + 1 }, () => new Uint16Array(cols + 1));
  for (let i = rows - 1; i >= 0; i -= 1) {
    for (let j = cols - 1; j >= 0; j -= 1) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const pairs: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < rows && j < cols) {
    if (a[i] === b[j]) {
      pairs.push([i, j]);
      i += 1;
      j += 1;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return pairs;
}

function mergeSequences(base: Json[], local: Json[], remote: Json[]): Json[] {
  // Very long lists would be slow to line up: keep this phone's.
  if ((base.length + 1) * Math.max(local.length, remote.length, 1) > 200_000) return local;

  const text = (list: Json[]) => list.map((item) => JSON.stringify(item));
  const baseText = text(base);
  const toLocal = new Map(lineUp(baseText, text(local)));
  const toRemote = new Map(lineUp(baseText, text(remote)));

  const out: Json[] = [];
  const settle = (b: Json[], l: Json[], r: Json[]) => {
    if (same(l, b)) out.push(...r);
    else if (same(r, b)) out.push(...l);
    else if (same(l, r)) out.push(...l);
    else if (b.length === 0) out.push(...l, ...r); // both added something here: keep both
    // Legacy records may predate IDs. Match an unchanged prefix before
    // resolving the other side's edits, keeping any concurrently added tail.
    else if (l.length === b.length && r.length > b.length && same(r.slice(0, b.length), b)) out.push(...l, ...r.slice(b.length));
    else if (r.length === b.length && l.length > b.length && same(l.slice(0, b.length), b)) out.push(...r, ...l.slice(b.length));
    else if (l.length === r.length) l.forEach((item, k) => out.push(merge3(b.length === l.length ? b[k] : undefined, item, r[k])));
    else out.push(...l);
  };

  let b = 0;
  let l = 0;
  let r = 0;
  for (let i = 0; i < base.length; i += 1) {
    const li = toLocal.get(i);
    const ri = toRemote.get(i);
    if (li === undefined || ri === undefined || li < l || ri < r) continue;
    settle(base.slice(b, i), local.slice(l, li), remote.slice(r, ri));
    out.push(local[li]);
    b = i + 1;
    l = li + 1;
    r = ri + 1;
  }
  settle(base.slice(b), local.slice(l), remote.slice(r));
  return out;
}

/**
 * The same, for the saved text of a list. `base` is undefined when unknown;
 * null stands for "not saved" (removed) on any side.
 */
export function mergeSaved(base: string | null | undefined, local: string | null, remote: string | null): string | null {
  if (local === remote) return local;
  if (base !== undefined) {
    if (base === local) return remote;
    if (base === remote) return local;
  }
  if (local === null) return remote; // removed here but still wanted there
  if (remote === null) return local;
  try {
    const parse = (value: string) => JSON.parse(value) as Json;
    const before = base == null ? undefined : parse(base);
    const mine = parse(local);
    const theirs = parse(remote);
    // The first update from both upgraded clients may still have an older
    // common ancestor. Give that copy the same legacy IDs used on load.
    if (isRecord(before) && Array.isArray(before.days) &&
        isRecord(mine) && Array.isArray(mine.days) && hasIds(mine.days) &&
        isRecord(theirs) && Array.isArray(theirs.days) && hasIds(theirs.days)) {
      before.days.forEach((day, index) => {
        if (!isRecord(day) || !Array.isArray(day.activities)) return;
        day.id ??= 'day-' + index;
        day.activities.forEach((stop, position) => {
          if (isRecord(stop)) stop.id ??= 'stop-' + index + '-' + position;
        });
      });
    }
    const merged = merge3(before, mine, theirs);
    return JSON.stringify(merged);
  } catch {
    return local;
  }
}
