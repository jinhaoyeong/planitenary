import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useEffect, useMemo, useState } from 'react';
import type { Itinerary } from '../data';
import { useAuth } from '../contexts/AuthContext';
import { defaultChecklistFor, type ChecklistItem } from '../lib/checklistPacks';
import { loadFromStorage } from '../lib/storageResilience';
import { LEGACY_BUDGET_CURRENCY } from '../lib/trips';
import { useTripMoney } from './useTripMoney';

export interface TripCounts {
  /** Stops with a place on the map. */
  places: number;
  ideas: number;
  documents: number;
  checklistDone: number;
  checklistTotal: number;
  /** The low end of the budget in the currency on show, e.g. "RM4,700"; null until there is one. */
  budgetFrom: string | null;
}

const listLength = (key: string) => {
  const list = loadFromStorage<unknown>(key);
  return Array.isArray(list) ? list.length : 0;
};

type SavedBudget = { currency?: string } & Partial<Record<(typeof BUDGET_PARTS)[number], { min?: number }>>;
const BUDGET_PARTS = ['flights', 'accommodation', 'transportation', 'food', 'activities', 'misc'] as const;

/** What each part of the trip holds right now, for the trip's front page. Follows changes from the other phone. */
export function useTripCounts(itinerary: Itinerary): TripCounts {
  const { user, isDemoUser, isLocalTestUser } = useAuth();
  const { id } = itinerary;
  const documentsKey = `documents-${isDemoUser ? 'demo' : user?.id ?? 'local'}-${id}`;
  const owner = isSupabaseConfigured() && !isDemoUser && !isLocalTestUser ? user?.id : undefined;
  const [remoteDocs, setRemoteDocs] = useState<{ key: string; count: number }>();
  useEffect(() => {
    if (!owner) return;
    let active = true;
    void supabase.from('trip_documents').select('id', { count: 'exact', head: true })
      .eq('user_id', owner).eq('trip_id', id).then(({ count, error }) => {
        if (active && !error && count !== null) setRemoteDocs({ key: documentsKey, count });
      });
    return () => { active = false; };
  }, [owner, id, documentsKey]);
  const keys = useMemo(
    () => [`checklist-data-${id}`, `drafts-${id}`, `budget-${id}`, documentsKey],
    [id, documentsKey],
  );
  const [changes, setChanges] = useState(0);
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || keys.includes(event.key)) setChanges((count) => count + 1);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [keys]);

  const saved = useMemo(() => {
    const checklist = loadFromStorage<ChecklistItem[]>(`checklist-data-${id}`) ?? defaultChecklistFor(itinerary);
    return {
      ideas: listLength(`drafts-${id}`),
      documents: listLength(documentsKey),
      checklistDone: checklist.filter((item) => item.completed).length,
      checklistTotal: checklist.length,
      budget: loadFromStorage<SavedBudget>(`budget-${id}`),
    };
    // `changes` is here to read storage again when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, documentsKey, itinerary, changes]);

  const budgetCurrency = saved.budget?.currency ?? LEGACY_BUDGET_CURRENCY;
  const money = useTripMoney(itinerary, [budgetCurrency]);
  const mins = saved.budget ? BUDGET_PARTS.map((part) => saved.budget?.[part]?.min) : [];
  // A part with no figure yet is worked out on the Budget page; without it the sum would be too low.
  const total = mins.length > 0 && mins.every((min) => typeof min === 'number' && min > 0)
    ? (mins as number[]).reduce((sum, min) => sum + min, 0)
    : null;

  return {
    places: itinerary.days.reduce((count, day) => count + day.activities.filter((activity) => activity.location || activity.type !== 'travel').length, 0),
    ideas: saved.ideas,
    documents: owner && remoteDocs?.key === documentsKey ? remoteDocs.count : saved.documents,
    checklistDone: saved.checklistDone,
    checklistTotal: saved.checklistTotal,
    budgetFrom: total === null ? null : `${money.label(money.display)}${money.amount(money.convert(total, budgetCurrency))}`,
  };
}
