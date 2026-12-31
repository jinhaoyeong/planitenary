import { snapshot } from './snapshots';
import type { DayPhoto, Itinerary } from '../data';

const HISTORY_LIMIT = 30;

interface LocalTripEntry {
  id: string;
  updatedAt: string;
}

const getLocalTripsKey = (userId: string) => `local-trips-${userId}`;

const readLocalTrips = (userId: string): LocalTripEntry[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(getLocalTripsKey(userId)) || '[]') as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is LocalTripEntry =>
      Boolean(entry && typeof entry === 'object' && typeof (entry as LocalTripEntry).id === 'string')
    );
  } catch {
    return [];
  }
};

export const listLocalTrips = (userId: string): LocalTripEntry[] =>
  readLocalTrips(userId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

export const upsertLocalTrip = (userId: string, itinerary: Pick<Itinerary, 'id'>) => {
  const entries = readLocalTrips(userId).filter((entry) => entry.id !== itinerary.id);
  entries.push({ id: itinerary.id, updatedAt: new Date().toISOString() });
  localStorage.setItem(getLocalTripsKey(userId), JSON.stringify(entries));
};

export const removeLocalTrip = (userId: string, tripId: string) => {
  const entries = readLocalTrips(userId).filter((entry) => entry.id !== tripId);
  localStorage.setItem(getLocalTripsKey(userId), JSON.stringify(entries));
};

interface StorageHistoryEntry {
  savedAt: string;
  raw: string;
}

const getHistoryKey = (key: string) => `${key}-history`;

const parseHistory = (key: string): StorageHistoryEntry[] => {
  const raw = localStorage.getItem(getHistoryKey(key));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as StorageHistoryEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry) => entry && typeof entry.raw === 'string' && typeof entry.savedAt === 'string');
  } catch {
    return [];
  }
};

// A long voice note or inline attachment should never crowd out the live record.
function keepPrevious(key: string, raw: string) {
  try {
    localStorage.setItem(`${key}-backup`, raw);
    const entries = [{ savedAt: new Date().toISOString(), raw }, ...parseHistory(key).filter(entry => entry.raw !== raw)];
    let remaining = 200_000;
    const history = entries.slice(0, HISTORY_LIMIT).filter(entry => {
      if (entry.raw.length > remaining) return false;
      remaining -= entry.raw.length;
      return true;
    });
    localStorage.setItem(getHistoryKey(key), JSON.stringify(history));
  } catch {
    localStorage.removeItem(getHistoryKey(key));
  }
}

const getRestoreCandidateRaw = (key: string): string | null => {
  const candidates = [localStorage.getItem(`${key}-backup`), ...parseHistory(key).map(entry => entry.raw)];
  for (const raw of candidates) {
    if (!raw) continue;
    try {
      if (JSON.parse(raw) !== null) return raw;
    } catch { /* try the next older copy */ }
  }
  return null;
};

export const loadFromStorage = <T>(key: string): T | null => {
  const parse = (raw: string | null): T | null => {
    if (!raw) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  };

  const primary = parse(localStorage.getItem(key));
  if (primary) return primary;

  const backupRaw = getRestoreCandidateRaw(key);
  const backup = parse(backupRaw);
  if (!backup) return null;

  localStorage.setItem(key, backupRaw as string);
  return backup;
};

export const saveToStorage = <T>(key: string, value: T): boolean => {
  try {
    writeRawToStorage(key, JSON.stringify(value));
    return true;
  } catch {
    window.dispatchEvent(new Event('local-write-failed'));
    return false;
  }
};

export const writeRawToStorage = (key: string, raw: string | null, options?: { preserveCurrent?: boolean }) => {
  const previous = localStorage.getItem(key);
  if (previous === raw) return;
  if (raw === null) localStorage.removeItem(key);
  else {
    try {
      localStorage.setItem(key, raw);
    } catch {
      localStorage.removeItem(getHistoryKey(key));
      try {
        localStorage.setItem(key, raw);
      } catch {
        // Reclaim the redundant backup only if there is still a live copy.
        if (previous === null) throw new Error('Storage is full');
        const backup = localStorage.getItem(key + '-backup');
        localStorage.removeItem(key + '-backup');
        try {
          localStorage.setItem(key, raw);
        } catch (error) {
          if (backup !== null) localStorage.setItem(key + '-backup', backup);
          throw error;
        }
      }
    }
  }
  if (options?.preserveCurrent !== false && previous) keepPrevious(key, previous);
};

export const forceRestoreFromBackup = (key: string) => {
  const backupRaw = getRestoreCandidateRaw(key);
  if (!backupRaw) return false;
  localStorage.setItem(key, backupRaw);
  return true;
};

export const forceRestoreTripData = (itineraryId: string) => {
  const keys = [
    `itinerary-${itineraryId}`,
    `budget-${itineraryId}`,
    `checklist-data-${itineraryId}`,
    `drafts-${itineraryId}`
  ];
  return keys.reduce((count, key) => count + (forceRestoreFromBackup(key) ? 1 : 0), 0);
};

export type RestoreDatasetId = 'itinerary' | 'budget' | 'checklist' | 'drafts' | 'photos';

export interface RestoreDatasetPreview {
  id: RestoreDatasetId;
  label: string;
  key: string;
  hasBackup: boolean;
  hasPrimary: boolean;
  changed: boolean;
  backupSummary: string;
  primarySummary: string;
  historyCount: number;
}

/**
 * Where each part of a trip is kept. The itinerary's key depends on who is
 * signed in (see App's tripStorageKey), so callers pass it; the rest are by trip.
 */
export const getTripStorageKeyMap = (itineraryId: string, itineraryKey = `itinerary-${itineraryId}`): Record<RestoreDatasetId, string> => ({
  itinerary: itineraryKey,
  budget: `budget-${itineraryId}`,
  checklist: `checklist-data-${itineraryId}`,
  drafts: `drafts-${itineraryId}`,
  photos: `photos-${itineraryId}`
});

const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`;

const summarizeRaw = (raw: string | null): string => {
  if (!raw) return 'Nothing';
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) return plural(parsed.length, 'item');
    if (parsed && typeof parsed === 'object') {
      const objectValue = parsed as Record<string, unknown>;
      if (Array.isArray(objectValue.days)) return plural(objectValue.days.length, 'day');
      if (Array.isArray(objectValue.items)) return plural(objectValue.items.length, 'item');
      return 'Saved';
    }
    return 'Saved';
  } catch {
    return 'Damaged';
  }
};

const summarizePhotosSnapshot = (raw: string | null): string => {
  if (!raw) return 'Nothing';
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const days = Object.values(parsed);
    const photoCount = days.reduce<number>((count, value) => count + (Array.isArray(value) ? value.length : 0), 0);
    const dayCount = days.filter((value) => Array.isArray(value) && value.length > 0).length;
    return `${plural(photoCount, 'photo')} on ${plural(dayCount, 'day')}`;
  } catch {
    return 'Damaged';
  }
};


type Album = Record<number, DayPhoto[]>;
type PhotoCopy = { at: string; photos: Album };
type Undo = { data: Record<string, string | null>; photos?: Album; ids: RestoreDatasetId[] };

export async function backupAlbum(id: string, photos: Album) {
  await snapshot<PhotoCopy>(`album-${id}`, { at: new Date().toISOString(), photos });
}

export async function createLatestBackup(id: string, itineraryKey?: string) {
  const keys = getTripStorageKeyMap(id, itineraryKey);
  const { getAllPhotosForItinerary } = await import('./photoStorage');
  await backupAlbum(id, await getAllPhotosForItinerary(id));
  for (const [dataset, key] of Object.entries(keys)) {
    const current = localStorage.getItem(key);
    if (dataset !== 'photos' && current !== null) {
      keepPrevious(key, current);
      if (localStorage.getItem(key + '-backup') !== current) throw new Error('Backup storage is full');
    }
  }
}

export async function getRestorePreview(id: string, itineraryKey?: string): Promise<RestoreDatasetPreview[]> {
  const keys = getTripStorageKeyMap(id, itineraryKey);
  const labels = { itinerary: 'Itinerary', budget: 'Budget', checklist: 'Checklist', drafts: 'Ideas', photos: 'Photo Wall' };
  const { getAllPhotosForItinerary } = await import('./photoStorage');
  const album = await getAllPhotosForItinerary(id);
  const copy = await snapshot<PhotoCopy>(`album-${id}`);
  return (Object.keys(keys) as RestoreDatasetId[]).map(dataset => {
    const key = keys[dataset];
    const photo = dataset === 'photos';
    const primary = photo ? JSON.stringify(album) : localStorage.getItem(key);
    const backup = photo && copy ? JSON.stringify(copy.photos) : getRestoreCandidateRaw(key);
    const history = parseHistory(key);
    const at = photo ? copy?.at : history.find(item => item.raw === backup)?.savedAt;
    const summarize = photo ? summarizePhotosSnapshot : summarizeRaw;
    return {
      id: dataset, label: labels[dataset], key, hasBackup: !!backup, hasPrimary: !!primary,
      changed: primary !== backup, primarySummary: summarize(primary), historyCount: history.length,
      backupSummary: summarize(backup) + (at ? ' · ' + new Date(at).toLocaleString() : ''),
    };
  });
}

export async function createRestoreSnapshot(id: string, itineraryKey: string, ids: RestoreDatasetId[]) {
  const keys = getTripStorageKeyMap(id, itineraryKey);
  const data: Undo['data'] = {};
  const undo: Undo = { data, ids };
  for (const dataset of ids) {
    if (dataset === 'photos') {
      const { getAllPhotosForItinerary } = await import('./photoStorage');
      undo.photos = await getAllPhotosForItinerary(id);
    } else {
      const key = keys[dataset];
      for (const name of [key, key + '-backup', getHistoryKey(key)]) data[name] = localStorage.getItem(name);
    }
  }
  await snapshot('undo-' + id, undo);
}

export async function hasUndo(id: string) {
  return Boolean(await snapshot('undo-' + id) || localStorage.getItem('restore-snapshot-' + id));
}

export async function restoreSelectedTripData(id: string, datasets: RestoreDatasetId[], itineraryKey: string) {
  const keys = getTripStorageKeyMap(id, itineraryKey);
  const values = await Promise.all(datasets.map(async dataset => {
    const copy = dataset === 'photos' ? await snapshot<PhotoCopy>('album-' + id) : null;
    const raw = copy ? JSON.stringify(copy.photos) : getRestoreCandidateRaw(keys[dataset]);
    if (!raw) throw new Error('Missing backup for ' + dataset);
    return { dataset, raw };
  }));
  await createRestoreSnapshot(id, itineraryKey, datasets);
  for (const { dataset, raw } of values) {
    if (dataset === 'photos') {
      const { restorePhotosForItinerary } = await import('./photoStorage');
      await restorePhotosForItinerary(id, JSON.parse(raw));
    } else writeRawToStorage(keys[dataset], raw);
  }
}

export async function restoreLastSnapshot(id: string): Promise<RestoreDatasetId[]> {
  const legacy = localStorage.getItem('restore-snapshot-' + id);
  const undo: Undo | undefined = await snapshot<Undo>('undo-' + id) ?? (legacy ? JSON.parse(legacy) : undefined);
  if (!undo) throw new Error('No undo copy');
  const oldPhotos = undo.data['photos-' + id];
  const photos = undo.photos ?? (oldPhotos ? JSON.parse(oldPhotos) : null);
  if (photos) {
    const { restorePhotosForItinerary } = await import('./photoStorage');
    await restorePhotosForItinerary(id, photos);
  }
  const entries = Object.entries(undo.data).filter(([key]) => !key.startsWith('photos-'));
  const history = (key: string) => /-(backup|history)$/.test(key);
  for (const [key] of entries) if (history(key)) localStorage.removeItem(key);
  for (const [key, value] of entries) {
    if (!history(key)) writeRawToStorage(key, value, { preserveCurrent: false });
  }
  for (const [key, value] of entries) {
    if (!history(key) || value === null) continue;
    try { localStorage.setItem(key, value); } catch { /* the live copy takes priority */ }
  }
  return undo.ids ?? ['itinerary', 'checklist', 'budget', 'drafts', 'photos'];
}
