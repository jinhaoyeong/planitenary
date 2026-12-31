import { currentRevision, pendingRow } from '../lib/accountRows';
import { saveToStorage } from '../lib/storageResilience';
import { useCallback, useEffect, useState } from 'react';
import type { MouseEvent } from 'react';
import { ArrowRight, Archive, CalendarDays, MapPin, Pencil, Plus, RefreshCw } from 'lucide-react';
import { motion } from 'framer-motion';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { createBlankItinerary, defaultHomeCountry, toTripSummary, type TripSummary } from '../lib/trips';
import { tripWhen } from '../lib/tripCalendar';
import type { Itinerary } from '../data';
import { TripPlacesDialog, type TripPlacesValue } from './TripPlacesDialog';
import { usePlacePhoto } from '../hooks/usePlacePhoto';

interface TripDashboardProps {
  onOpenTrip: (trip: Itinerary) => void;
  /** Where a trip kept on this device is stored; the app reads it from the same place. */
  storageKeyFor: (tripId: string) => string;
  /** A trip always shown first, that cannot be renamed or archived here: the private edition's own. */
  pinnedTrip?: Itinerary;
  /** The photo a trip came with, when it has one. */
  coverFor?: (tripId: string) => string | undefined;
}

/** A trip's cover: the one you chose, else the one it came with, else one of the place it starts in. */
function TripCover({ trip, builtInCover }: { trip: TripSummary; builtInCover?: string }) {
  const chosen = trip.cover ?? builtInCover;
  const found = usePlacePhoto(chosen ? [] : trip.coverPlaces ?? []);
  const src = chosen ?? found?.url;
  return (
    <div className="relative aspect-[16/9] overflow-hidden" style={{ backgroundColor: 'var(--accent-soft)', borderBottom: '1px solid var(--outline)' }}>
      {src ? (
        <img src={src} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" />
      ) : (
        <MapPin className="absolute inset-0 m-auto w-8 h-8" style={{ color: 'var(--accent)' }} />
      )}
      {trip.when && (
        <span
          className="tag absolute left-3 top-3"
          style={trip.live ? { backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' } : undefined}
        >
          {trip.when}
        </span>
      )}
    </div>
  );
}

type KeyFor = TripDashboardProps['storageKeyFor'];

const localTripsKey = (userId: string) => `trip-registry-${userId}`;

const readStoredTrip = (keyFor: KeyFor, tripId: string): Itinerary | null => {
  try {
    const stored = JSON.parse(localStorage.getItem(keyFor(tripId)) || 'null') as Itinerary | null;
    return stored && Array.isArray(stored.days) ? stored : null;
  } catch {
    return null;
  }
};

/** A trip kept on this device, its card brought up to date from the trip itself. */
const withStoredDetails = (keyFor: KeyFor, summary: TripSummary, fallback?: Itinerary): TripSummary => {
  const itinerary = readStoredTrip(keyFor, summary.id) ?? fallback;
  if (!itinerary) return summary;
  const when = tripWhen(itinerary);
  return {
    ...toTripSummary(itinerary, summary.updatedAt),
    status: summary.status,
    ...(when ? { when: when.label, live: when.live } : {}),
  };
};

const readLocalTrips = (userId: string, keyFor: KeyFor): TripSummary[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(localTripsKey(userId)) || '[]');
    return Array.isArray(parsed) ? parsed.map((summary: TripSummary) => withStoredDetails(keyFor, summary)) : [];
  } catch {
    return [];
  }
};

export function TripDashboard({ onOpenTrip, storageKeyFor, pinnedTrip, coverFor }: TripDashboardProps) {
  const { user, isDemoUser, isLocalTestUser, signOut } = useAuth();
  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [askingPlaces, setAskingPlaces] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const localOnly = isDemoUser || isLocalTestUser || !isSupabaseConfigured();
  const pinned = pinnedTrip ? withStoredDetails(storageKeyFor, toTripSummary(pinnedTrip), pinnedTrip) : null;
  const shelf = pinned ? [pinned, ...trips.filter((trip) => trip.id !== pinned.id)] : trips;

  const persistLocalTrips = (next: TripSummary[]) => {
    if (!user) return;
    // Covers are read from each trip; the list only says which trips there are.
    const kept = next.map((summary) => {
      const copy = { ...summary };
      delete copy.cover;
      return copy;
    });
    localStorage.setItem(localTripsKey(user.id), JSON.stringify(kept));
  };

  const loadTrips = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    if (localOnly) {
      setTrips(readLocalTrips(user.id, storageKeyFor));
      setLoading(false);
      return;
    }

    const { data, error: queryError } = await supabase
      .from('trip_registry')
      .select('id,title,description,status,updated_at,day_count,city_count')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .order('updated_at', { ascending: false });

    if (queryError) {
      setError('Your trip dashboard could not load. Please try again.');
      console.error('Failed to load trip dashboard:', queryError);
    } else {
      setTrips((data || []).map((row) => ({
        id: row.id,
        title: row.title,
        description: row.description,
        status: row.status,
        updatedAt: row.updated_at,
        dayCount: row.day_count,
        cityCount: row.city_count,
      })));
    }
    setLoading(false);
  }, [user, localOnly, storageKeyFor]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadTrips(), 0);
    return () => window.clearTimeout(timer);
  }, [loadTrips]);

  // The other phone (or another tab) added, renamed or changed a trip.
  useEffect(() => {
    if (!localOnly || !user) return;
    const userId = user.id;
    const onStorage = (event: StorageEvent) => {
      if (event.key === localTripsKey(userId) || event.key?.startsWith('itinerary-')) {
        setTrips(readLocalTrips(userId, storageKeyFor));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [localOnly, user, storageKeyFor]);

  const openTrip = async (summary: TripSummary) => {
    if (!user) return;
    if (localOnly) {
      onOpenTrip(readStoredTrip(storageKeyFor, summary.id)
        ?? (summary.id === pinnedTrip?.id ? pinnedTrip : createBlankItinerary(summary.id)));
      return;
    }
    const key = storageKeyFor(summary.id);
    const local = readStoredTrip(storageKeyFor, summary.id);
    if (local && pendingRow({ owner: user.id, id: summary.id, table: 'itineraries', key })) {
      onOpenTrip(local);
      return;
    }
    const { data, error: queryError } = await supabase
      .from('itineraries')
      .select('data,updated_at')
      .eq('id', summary.id)
      .eq('user_id', user.id)
      .maybeSingle();
    const row = { owner: user.id, id: summary.id, table: 'itineraries' as const, key };
    if (pendingRow(row) || !currentRevision(row, data?.updated_at)) {
      const recent = readStoredTrip(storageKeyFor, summary.id);
      if (recent) return onOpenTrip(recent);
    }
    if (queryError || !Array.isArray(data?.data?.days)) {
      if (local) return onOpenTrip(local);
      setError('That trip could not be opened.');
      return;
    }
    saveToStorage(key, data.data);
    onOpenTrip(data.data as Itinerary);
  };

  const createTrip = async (places: TripPlacesValue) => {
    if (!user || creating) return;
    setAskingPlaces(false);
    setCreating(true);
    setError(null);
    const itinerary = createBlankItinerary(undefined, places);
    const summary = toTripSummary(itinerary);

    if (localOnly) {
      const next = [summary, ...readLocalTrips(user.id, storageKeyFor)];
      if (!saveToStorage(storageKeyFor(itinerary.id), itinerary)) {
        setCreating(false);
        setError('Could not save the trip on this device.');
        return;
      }
      persistLocalTrips(next);
      setTrips(next);
      onOpenTrip(itinerary);
      setCreating(false);
      return;
    }

    const { error: itineraryError } = await supabase.from('itineraries').insert({
      id: itinerary.id, user_id: user.id, data: itinerary,
    });
    if (itineraryError) {
      setCreating(false);
      setError('The new trip could not be saved. Please try again.');
      return;
    }
    const { error: registryError } = await supabase.from('trip_registry').insert({
      id: itinerary.id,
      user_id: user.id,
      title: itinerary.name,
      description: itinerary.description,
      status: 'active',
      day_count: 0,
      city_count: 0,
    });
    if (registryError) {
      setError('The new trip could not be saved. Please try again.');
      console.error('Failed to create trip:', registryError);
    } else {
      setTrips((current) => [summary, ...current]);
      onOpenTrip(itinerary);
    }
    setCreating(false);
  };

  const renameTrip = async (event: MouseEvent<HTMLElement>, trip: TripSummary) => {
    event.stopPropagation();
    if (!user) return;
    const title = window.prompt('Name this trip', trip.title)?.trim();
    if (!title || title === trip.title) return;
    const next = trips.map((item) => item.id === trip.id ? { ...item, title } : item);
    if (localOnly) {
      persistLocalTrips(next);
      const key = storageKeyFor(trip.id);
      const raw = localStorage.getItem(key);
      if (raw) {
        const itinerary = JSON.parse(raw) as Itinerary;
        localStorage.setItem(key, JSON.stringify({ ...itinerary, name: title }));
      }
      setTrips(next);
      return;
    }
    const { error: updateError } = await supabase.from('trip_registry').update({ title, updated_at: new Date().toISOString() }).eq('id', trip.id).eq('user_id', user.id);
    if (updateError) {
      setError('The trip name could not be updated.');
      return;
    }
    const { data } = await supabase.from('itineraries').select('data').eq('id', trip.id).eq('user_id', user.id).maybeSingle();
    if (data?.data) await supabase.from('itineraries').update({ data: { ...(data.data as Itinerary), name: title }, updated_at: new Date().toISOString() }).eq('id', trip.id).eq('user_id', user.id);
    setTrips(next);
  };

  const archiveTrip = async (event: MouseEvent<HTMLElement>, trip: TripSummary) => {
    event.stopPropagation();
    if (!user || !window.confirm(`Archive “${trip.title}”? It will leave your active trip shelf.`)) return;
    if (localOnly) {
      const next = trips.filter((item) => item.id !== trip.id);
      persistLocalTrips(next);
      setTrips(next);
      return;
    }
    const { error: archiveError } = await supabase.from('trip_registry').update({ status: 'archived', updated_at: new Date().toISOString() }).eq('id', trip.id).eq('user_id', user.id);
    if (archiveError) {
      setError('The trip could not be archived.');
      return;
    }
    setTrips((current) => current.filter((item) => item.id !== trip.id));
  };

  return (
    <main className="min-h-[70vh] max-w-6xl mx-auto px-4 sm:px-6 md:px-10 py-10 md:py-16" style={{ color: 'var(--ink)' }}>
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div>
          <h1 className="font-display text-[2.1rem] md:text-5xl leading-tight" style={{ fontWeight: 800 }}>Your trips</h1>
          <p className="mt-2 text-[15px] md:text-lg" style={{ color: 'var(--ink-muted)' }}>
            Open a trip, or start planning a new one.
          </p>
        </div>
        {!isDemoUser && <button className="pill-btn pill-ghost" onClick={() => void signOut()}>Sign out</button>}
        <button className="pill-btn pill-primary inline-flex items-center justify-center gap-2" onClick={() => setAskingPlaces(true)} disabled={creating}>
          {creating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          New trip
        </button>
      </div>

      {error && <div className="mb-6 rounded-2xl border px-4 py-3 text-sm" style={{ borderColor: 'var(--accent)', color: 'var(--ink)' }} role="alert">{error}</div>}

      {loading ? (
        <div className="flex items-center gap-3 py-16" style={{ color: 'var(--ink-muted)' }}><RefreshCw className="w-5 h-5 animate-spin" /> Loading your trips…</div>
      ) : shelf.length === 0 ? (
        <div className="editorial-card p-8 md:p-12 text-center" style={{ backgroundColor: 'var(--bg-elevated)' }}>
          <MapPin className="mx-auto w-8 h-8 mb-4" style={{ color: 'var(--accent)' }} />
          <h2 className="font-display text-2xl">No trips yet</h2>
          <p className="max-w-md mx-auto mt-2" style={{ color: 'var(--ink-muted)' }}>Say where you’re going and the app sets out a day for each date.</p>
          <button className="pill-btn pill-primary mt-6" onClick={() => setAskingPlaces(true)}>Plan a trip</button>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shelf.map((trip) => (
            <motion.article key={trip.id} whileTap={{ scale: 0.99 }} className="relative text-left editorial-card card-press overflow-hidden flex flex-col" style={{ boxShadow: 'var(--shadow-lift)' }}>
              <button aria-label={'Open trip ' + trip.title} className="absolute inset-0 z-10 focus-visible:outline-offset-[-4px]" onClick={() => void openTrip(trip)} />
              <TripCover trip={trip} builtInCover={coverFor?.(trip.id)} />
              <div className="p-5 flex-1 flex flex-col">
              <h2 className="font-display text-xl leading-snug">{trip.title}</h2>
              <p className="mt-1.5 text-[15px] line-clamp-2" style={{ color: 'var(--ink-muted)' }}>{trip.description}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-sm font-bold" style={{ color: 'var(--ink)' }}>
                <span className="inline-flex items-center gap-1"><CalendarDays className="w-4 h-4" aria-hidden="true" /> {trip.dayCount} {trip.dayCount === 1 ? 'day' : 'days'}</span>
                <span className="inline-flex items-center gap-1"><MapPin className="w-4 h-4" aria-hidden="true" /> {trip.cityCount} {trip.cityCount === 1 ? 'city' : 'cities'}</span>
              </div>
              <span className="mt-auto pt-4 inline-flex items-center gap-1.5 text-[15px] font-bold" style={{ color: 'var(--accent)' }}>
                Open trip <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </span>
              {trip.id !== pinned?.id && (
              <div className="flex gap-5 mt-3 pt-2" style={{ borderTop: '2px solid var(--border)' }}>
                <button type="button" onClick={(event) => void renameTrip(event, trip)} className="relative z-20 inline-flex items-center gap-1.5 min-h-10 text-sm font-semibold" style={{ color: 'var(--ink)' }}>
                  <Pencil className="w-4 h-4" aria-hidden="true" /> Rename
                </button>
                <button type="button" onClick={(event) => void archiveTrip(event, trip)} className="relative z-20 inline-flex items-center gap-1.5 min-h-10 text-sm font-semibold" style={{ color: 'var(--ink)' }}>
                  <Archive className="w-4 h-4" aria-hidden="true" /> Archive
                </button>
              </div>
              )}
              </div>
            </motion.article>
          ))}
        </div>
      )}

      <TripPlacesDialog
        open={askingPlaces}
        initial={{ homeCountry: defaultHomeCountry(pinnedTrip?.homeCountry), destinationCountries: [] }}
        title="Where to?"
        intro="Where you live and where you’re going. The budget, checklist and costs use these. You can change them later."
        confirmLabel="Create trip"
        onClose={() => setAskingPlaces(false)}
        onConfirm={(places) => void createTrip(places)}
      />

    </main>
  );
}
