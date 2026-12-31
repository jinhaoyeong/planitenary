import { pendingRow, holdLocal, flushRow, queueRow, type AccountRow } from './accountRows';
import { pushAlbum } from './photoStorage';
import { getTripStorageKeyMap, type RestoreDatasetId } from './storageResilience';
import { supabase } from './supabase';

async function publishDrafts(owner: string, id: string, key: string) {
  const items = JSON.parse(localStorage.getItem(key)!) as { id: string }[];
  const updated_at = new Date().toISOString();
  const { data, error } = await supabase.from('draft_items').select('id')
    .eq('user_id', owner).eq('itinerary_id', id);
  if (error) {
    if (!['42P01', '42703', 'PGRST205'].includes(error.code)) throw error;
    const fallback = await supabase.from('itineraries').upsert({
      id: key, user_id: owner, data: { items }, updated_at,
    });
    if (fallback.error) throw fallback.error;
    return;
  }
  if (items.length) {
    const result = await supabase.from('draft_items').upsert(items.map(item => ({
      user_id: owner, itinerary_id: id, id: item.id, data: item, updated_at, client_id: 'restore',
    })));
    if (result.error) throw result.error;
  }
  const retained = new Set(items.map(item => item.id));
  const removed = data.map(row => row.id).filter(item => !retained.has(item));
  if (removed.length) {
    const result = await supabase.from('draft_items').delete().eq('user_id', owner)
      .eq('itinerary_id', id).in('id', removed);
    if (result.error) throw result.error;
  }
}

function restoreTargets(owner: string, id: string, itineraryKey: string) {
  const keys = getTripStorageKeyMap(id, itineraryKey);
  const rows: Record<'itinerary' | 'budget' | 'checklist', AccountRow> = {
    itinerary: { owner, id, key: keys.itinerary, table: 'itineraries' },
    budget: { owner, id, key: keys.budget, table: 'budgets' },
    checklist: { owner, id: 'checklist-' + id, key: keys.checklist, table: 'checklists' },
  };
  return { keys, rows };
}

export function pausedRestores(owner: string, id: string, itineraryKey: string) {
  const { keys, rows } = restoreTargets(owner, id, itineraryKey);
  return (Object.keys(keys) as RestoreDatasetId[]).filter(dataset =>
    dataset === 'photos' || dataset === 'drafts'
      ? localStorage.getItem('local-restore:' + keys[dataset]) === '1'
      : pendingRow(rows[dataset]) === 'local');
}

export async function finishRestore(owner: string, id: string, itineraryKey: string, ids: RestoreDatasetId[], publish: boolean) {
  const { keys, rows } = restoreTargets(owner, id, itineraryKey);

  // Protect every restored dataset before starting any remote work.
  for (const dataset of ids) {
    if (dataset === 'photos' || dataset === 'drafts') localStorage.setItem('local-restore:' + keys[dataset], '1');
    else holdLocal(rows[dataset]);
  }
  if (!publish) return;
  for (const dataset of ids) {
    if (dataset === 'photos' || dataset === 'drafts') {
      if (dataset === 'photos') await pushAlbum(id, owner);
      else await publishDrafts(owner, id, keys.drafts);
      localStorage.removeItem('local-restore:' + keys[dataset]);
    } else {
      queueRow(rows[dataset], true);
      await flushRow(rows[dataset]);
    }
  }
}
