import { supabase } from './supabase';
import type { Itinerary } from '../data';

export type RowTable = 'itineraries' | 'budgets' | 'checklists';
export interface AccountRow {
  owner: string;
  table: RowTable;
  id: string;
  key: string;
}

const marker = ({ owner, key }: AccountRow) => `account-write:${owner}:${key}`;
export const pendingRow = (row: AccountRow) => localStorage.getItem(marker(row));
export const holdLocal = (row: AccountRow) => localStorage.setItem(marker(row), 'local');
const acknowledged = new Map<string, number>();
export function currentRevision(row: AccountRow, timestamp?: string) {
  const last = acknowledged.get(marker(row));
  return last === undefined || Boolean(timestamp && Date.parse(timestamp) >= last);
}

const writing = new Map<string, Promise<void>>();

export async function uploadRow(row: AccountRow, data: unknown) {
  const { id, owner: user_id, table } = row;
  const updated_at = new Date().toISOString();
  const result = await supabase.from(table).upsert({ id, user_id, data, updated_at });
  if (result.error) throw result.error;
  acknowledged.set(marker(row), Date.parse(updated_at));
  if (table === 'itineraries') {
    const trip = data as Itinerary;
    const registry = await supabase.from('trip_registry').upsert({
      id, user_id, title: trip.name || 'Untitled trip', description: trip.description,
      status: 'active', day_count: trip.days.length, city_count: trip.cities.length, updated_at,
    });
    if (registry.error) throw registry.error;
  }
}

// Serialize writes per account and dataset. Acknowledging one revision may never
// clear a newer one. The marker and primary copy survive a reload or tab change.
export function flushRow(row: AccountRow): Promise<void> {
  const key = marker(row);
  const running = writing.get(key);
  if (running) return running;
  const work = (async () => {
    for (;;) {
      const stamp = pendingRow(row);
      if (!stamp || stamp === 'local') return;
      const raw = localStorage.getItem(row.key);
      if (raw === null) throw new Error('Missing pending data');
      await uploadRow(row, JSON.parse(raw));
      if (pendingRow(row) === stamp) localStorage.removeItem(key);
    }
  })().finally(() => writing.delete(key));
  writing.set(key, work);
  return work;
}

export function queueRow(row: AccountRow, publishLocal = false) {
  if (!publishLocal && pendingRow(row) === 'local') return;
  localStorage.setItem(marker(row), crypto.randomUUID());
  void flushRow(row).catch(() => window.dispatchEvent(new Event('account-write-failed')));
}
