import { useEffect, useState } from 'react';
import type { MouseEvent } from 'react';
import { Archive, ArrowRight, FolderOpen, MapPin, Pencil, Plus, RefreshCw, RotateCcw, Route, Search, Trash2, UserRound, X } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useCurrency } from '../contexts/CurrencyContext';
import { createBlankItinerary, createItineraryFromProfile, toTripSummary, type TripSummary } from '../lib/trips';
import { TripCreateWizard } from './TripCreateWizard';
import type { TripProfile } from '../lib/tripProfile';
import type { Itinerary } from '../data';
import { tripStorageCleanupKeys } from '../lib/tripDeletion';
import { pruneOrphanTripStorage } from '../lib/tripStorageOrphans';
import { safeGetItem, safeRemoveItem, safeSetItem } from '../lib/safeLocalStorage';
import { parseTripCoverRef, resolveTripCover } from '../lib/verifiedImage';
import { resolveCountryIdentity, resolveTripCountry } from '../lib/tripCountry';
import { Wordmark } from './RouteMark';
import '../timetableEntry.css';
import '../timetableLibrary.css';
import { currentTripFirst, currentTripStorageKey, itineraryMatchesTrip } from '../lib/tripSelection';

interface TripDashboardProps {
  onOpenTrip: (trip: Itinerary) => void;
  onOpenProfile: () => void;
}

const localTripsKey = (userId: string) => `trip-registry-${userId}`;
const recentFirst = (a: TripSummary, b: TripSummary) =>
  new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime();

const readLocalTrips = (userId: string): TripSummary[] => {
  try {
    const parsed = JSON.parse(safeGetItem(localTripsKey(userId)) || '[]');
    return Array.isArray(parsed)
      ? parsed
        .map((trip) => {
          const cover = parseTripCoverRef(trip.cover) ?? {
            type: 'generated-surface' as const,
            selectedAt: new Date(0).toISOString(),
          };
          // As on the signed-in path, the stored plan is only opened for trips
          // saved before covers began carrying the country.
          let country = resolveCountryIdentity(
            trip.countryCode || cover.countryCode,
            trip.countryName || cover.countryName,
          );
          if (!country) {
            try {
              const stored = safeGetItem(`itinerary-${userId}-${trip.id}`);
              country = stored ? resolveTripCountry(JSON.parse(stored) as Itinerary) : undefined;
            } catch {
              country = undefined;
            }
          }
          return {
            ...trip,
            status: trip.status === 'archived' ? 'archived' : 'active',
            countryCode: country?.code,
            countryName: country?.name,
            cover,
          };
        })
        .sort(recentFirst)
      : [];
  } catch {
    return [];
  }
};

export function TripDashboard({ onOpenTrip, onOpenProfile }: TripDashboardProps) {
  const { user, isDemoUser, isLocalTestUser } = useAuth();
  const { homeCurrency } = useCurrency();
  const [trips, setTrips] = useState<TripSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shelf, setShelf] = useState<'active' | 'archived'>('active');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [deletingTripId, setDeletingTripId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'recent' | 'name'>('recent');

  const localOnly = isDemoUser || isLocalTestUser || !isSupabaseConfigured();

  const persistLocalTrips = (next: TripSummary[]) => {
    if (!user) return;
    safeSetItem(localTripsKey(user.id), JSON.stringify(next));
  };

  const loadTrips = async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    if (localOnly) {
      setTrips(readLocalTrips(user.id));
      setLoading(false);
      return;
    }

    const { data, error: queryError } = await supabase
      .from('trip_registry')
      .select('id,title,description,status,updated_at,day_count,city_count,cover_ref')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false });

    if (queryError) {
      setError('Your trip dashboard could not load. Please try again.');
      console.error('Failed to load trip dashboard:', queryError);
    } else {
      const registryRows = data || [];
      // A cover saved since country art shipped already names the country, so
      // only the rows still missing it need their plan fetched. Reading every
      // trip's full itinerary here would pull megabytes to fill one field.
      const parsedRows = registryRows.map((row) => {
        const cover = parseTripCoverRef(row.cover_ref) ?? {
          type: 'generated-surface' as const,
          selectedAt: new Date(0).toISOString(),
        };
        return { row, cover, coverCountry: resolveCountryIdentity(cover.countryCode, cover.countryName) };
      });
      const unresolvedIds = parsedRows.filter((entry) => !entry.coverCountry).map((entry) => entry.row.id);
      const itineraryById = new Map<string, Itinerary>();
      if (unresolvedIds.length > 0) {
        const { data: itineraryRows, error: itineraryQueryError } = await supabase
          .from('itineraries')
          .select('id,data')
          .eq('user_id', user.id)
          .in('id', unresolvedIds);
        if (itineraryQueryError) {
          console.warn('Trip country artwork could not be hydrated from itineraries:', itineraryQueryError);
        } else {
          (itineraryRows || []).forEach((row) => {
            if (row.id && row.data) itineraryById.set(row.id, row.data as Itinerary);
          });
        }
      }
      const rows = parsedRows.map(({ row, cover, coverCountry }) => {
        const country = coverCountry || resolveTripCountry(itineraryById.get(row.id));
        return {
          id: row.id,
          title: row.title,
          description: row.description,
          status: (row.status === 'archived' ? 'archived' : 'active') as TripSummary['status'],
          updatedAt: row.updated_at,
          dayCount: row.day_count,
          cityCount: row.city_count,
          countryCode: country?.code,
          countryName: country?.name,
          cover,
        };
      });
      setTrips(rows);
      // The registry is authoritative here, and it lists archived trips too, so
      // anything trip-scoped left in this browser for an id outside it belongs
      // to a trip this account no longer has. Deleting a trip on another device
      // is what strands those snapshots. Only runs on a successful load — a
      // failed query must never be mistaken for "owns nothing".
      pruneOrphanTripStorage(user.id, rows.map((row) => row.id));
    }
    setLoading(false);
  };

  useEffect(() => { void loadTrips(); }, [user?.id, localOnly]);

  const openTrip = async (summary: TripSummary) => {
    if (!user) return;
    const openedAt = new Date().toISOString();
    if (localOnly) {
      const stored = safeGetItem(`itinerary-${user.id}-${summary.id}`);
      let itinerary: Itinerary;
      if (stored) {
        try {
          const parsed = JSON.parse(stored) as unknown;
          if (!itineraryMatchesTrip(summary.id, parsed)) {
            setError('That trip could not be opened because its saved identity does not match.');
            return;
          }
          itinerary = parsed;
        } catch {
          setError('That trip could not be opened because its saved data is invalid.');
          return;
        }
      } else {
        itinerary = createBlankItinerary(summary.id);
      }
      const next = trips
        .map((trip) => trip.id === summary.id ? { ...trip, updatedAt: openedAt } : trip)
        .sort(recentFirst);
      persistLocalTrips(next);
      safeSetItem(currentTripStorageKey(user.id), summary.id);
      onOpenTrip(itinerary);
      return;
    }
    const { data, error: queryError } = await supabase
      .from('itineraries')
      .select('data')
      .eq('id', summary.id)
      .eq('user_id', user.id)
      .maybeSingle();
    if (queryError) {
      setError('That trip could not be opened.');
      return;
    }
    const opened = data?.data as unknown;
    if (opened && !itineraryMatchesTrip(summary.id, opened)) {
      setError('That trip could not be opened because its saved identity does not match.');
      return;
    }
    const { error: recentError } = await supabase
      .from('trip_registry')
      .update({ updated_at: openedAt })
      .eq('id', summary.id)
      .eq('user_id', user.id);
    if (recentError) console.error('Failed to mark the trip as current:', recentError);
    safeSetItem(currentTripStorageKey(user.id), summary.id);
    onOpenTrip((opened as Itinerary | undefined) ?? createBlankItinerary(summary.id));
  };

  const createTrip = async (profile?: TripProfile) => {
    if (!user || creating) return;
    setCreating(true);
    setError(null);
    const itinerary = profile ? createItineraryFromProfile(profile) : createBlankItinerary();
    const usedImageKeys = new Set(trips.flatMap((trip) => trip.cover.asset?.imageKey ? [trip.cover.asset.imageKey] : []));
    const summary = { ...toTripSummary(itinerary), cover: resolveTripCover(itinerary, usedImageKeys) };
    // Cache locally either way so the handbook opens with its identity intact
    // before any cloud round trip completes.
    safeSetItem(`itinerary-${user.id}-${itinerary.id}`, JSON.stringify(itinerary));

    if (localOnly) {
      const next = [summary, ...readLocalTrips(user.id)];
      persistLocalTrips(next);
      setTrips(next);
      setWizardOpen(false);
      safeSetItem(currentTripStorageKey(user.id), itinerary.id);
      onOpenTrip(itinerary);
      setCreating(false);
      return;
    }

    const { error: registryError } = await supabase.from('trip_registry').insert({
      id: itinerary.id,
      user_id: user.id,
      title: summary.title,
      description: summary.description,
      status: 'active',
      day_count: summary.dayCount,
      city_count: summary.cityCount,
      cover_ref: summary.cover,
    });
    const { error: itineraryError } = await supabase.from('itineraries').insert({
      id: itinerary.id,
      user_id: user.id,
      data: itinerary,
    });
    if (registryError || itineraryError) {
      setError('The new trip could not be saved. Please try again.');
      console.error('Failed to create trip:', registryError || itineraryError);
    } else {
      setTrips((current) => [summary, ...current]);
      setWizardOpen(false);
      safeSetItem(currentTripStorageKey(user.id), itinerary.id);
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
      const key = `itinerary-${user.id}-${trip.id}`;
      const raw = safeGetItem(key);
      if (raw) {
        const itinerary = JSON.parse(raw) as Itinerary;
        safeSetItem(key, JSON.stringify({ ...itinerary, name: title }));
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
      const next = trips.map((item) => item.id === trip.id ? { ...item, status: 'archived' as const, updatedAt: new Date().toISOString() } : item);
      persistLocalTrips(next);
      setTrips(next);
      return;
    }
    const { error: archiveError } = await supabase.from('trip_registry').update({ status: 'archived', updated_at: new Date().toISOString() }).eq('id', trip.id).eq('user_id', user.id);
    if (archiveError) {
      setError('The trip could not be archived.');
      return;
    }
    setTrips((current) => current.map((item) => item.id === trip.id ? { ...item, status: 'archived' as const, updatedAt: new Date().toISOString() } : item));
  };

  const restoreTrip = async (event: MouseEvent<HTMLElement>, trip: TripSummary) => {
    event.stopPropagation();
    if (!user) return;
    if (localOnly) {
      const next = trips.map((item) => item.id === trip.id ? { ...item, status: 'active' as const, updatedAt: new Date().toISOString() } : item);
      persistLocalTrips(next);
      setTrips(next);
      setShelf('active');
      return;
    }
    const { error: restoreError } = await supabase
      .from('trip_registry')
      .update({ status: 'active', updated_at: new Date().toISOString() })
      .eq('id', trip.id)
      .eq('user_id', user.id);
    if (restoreError) {
      setError('The trip could not be restored. Please try again.');
      return;
    }
    setTrips((current) => current.map((item) => item.id === trip.id ? { ...item, status: 'active' as const, updatedAt: new Date().toISOString() } : item));
    setShelf('active');
  };

  const deleteTrip = async (event: MouseEvent<HTMLElement>, trip: TripSummary) => {
    event.stopPropagation();
    if (!user || deletingTripId) return;
    if (!window.confirm(`Delete “${trip.title}”? This permanently removes the trip and its handbook data.`)) return;

    setDeletingTripId(trip.id);
    setError(null);
    try {
      if (!localOnly) {
        const results = await Promise.all([
          supabase.from('draft_items').delete().eq('itinerary_id', trip.id).eq('user_id', user.id),
          supabase.from('budgets').delete().eq('id', trip.id).eq('user_id', user.id),
          supabase.from('checklists').delete().eq('id', `checklist-${trip.id}`).eq('user_id', user.id),
          supabase.from('trip_documents').delete().eq('trip_id', trip.id).eq('user_id', user.id),
          supabase.from('day_photos').delete().eq('itinerary_id', trip.id).eq('user_id', user.id),
          supabase.from('itineraries').delete().eq('id', trip.id).eq('user_id', user.id),
          supabase.from('trip_registry').delete().eq('id', trip.id).eq('user_id', user.id),
        ]);
        const failed = results.find((result) => result.error);
        if (failed?.error) throw failed.error;
      }

      for (const key of tripStorageCleanupKeys(user.id, trip.id)) {
        safeRemoveItem(key);
      }
      const next = trips.filter((item) => item.id !== trip.id);
      persistLocalTrips(next);
      setTrips(next);
    } catch (deleteError) {
      console.error('Failed to delete trip:', deleteError);
      setError('The trip could not be fully deleted from the cloud. Your local copy was kept. Please try again.');
    } finally {
      setDeletingTripId(null);
    }
  };

  // The remembered identity remains authoritative even while the library is
  // filtered or sorted. Searching must never switch the trip we continue.
  const rememberedTripId = user ? safeGetItem(currentTripStorageKey(user.id)) : null;
  const activeTrips = currentTripFirst(
    trips.filter((trip) => trip.status === 'active').sort(recentFirst),
    rememberedTripId,
  );
  const archivedTrips = trips.filter((trip) => trip.status === 'archived').sort(recentFirst);
  const currentTrip = activeTrips[0];
  const shelfTrips = shelf === 'active' ? activeTrips : archivedTrips;
  const query = search.trim().toLocaleLowerCase();
  const visibleTrips = shelfTrips.filter((trip) =>
    [trip.title, trip.description, trip.countryName, trip.cover.city]
      .some((value) => value?.toLocaleLowerCase().includes(query)),
  );
  if (sort === 'name') visibleTrips.sort((a, b) => a.title.localeCompare(b.title));
  const updatedDate = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Not recorded' : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  };

  return (
    <main className="tt-entry tt-library">
      <header className="tt-entry-bar">
        <button type="button" className="tt-brand" onClick={() => { setShelf('active'); setSearch(''); }} aria-label="Planitenary trip list">
          <Wordmark />
        </button>
        <button type="button" onClick={onOpenProfile} className="tt-topbar-button" aria-label="Open profile settings" title="Profile settings">
          <UserRound aria-hidden="true" /><span>Account</span>
        </button>
      </header>

      <div className="tt-library-body">
        <header className="tt-page-header">
          <div className="tt-page-heading">
            <div className="tt-page-title">
              <span className="tt-label">{localOnly ? 'Saved on this device' : 'Your account'} · {homeCurrency}</span>
              <h2>Your trips</h2>
              <p>Each trip is its own timetable. Open one to carry on, or draw a new route.</p>
            </div>
            <div className="tt-page-actions">
              <button type="button" className="tt-button is-signal" onClick={() => setWizardOpen(true)} disabled={creating}>
                {creating ? <RefreshCw className="animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />} New trip
              </button>
            </div>
          </div>
        </header>

        {error && <div className="tt-library-alert" role="alert"><span>{error}</span><button type="button" className="tt-button is-small" onClick={() => void loadTrips()}>Try again</button></div>}

        {!loading && shelf === 'active' && currentTrip && (
          <section className="tt-next journey-current-trip" aria-label="Current trip">
            <div className="tt-next-copy">
              <span className="tt-next-label">Next departure</span>
              <h2>{currentTrip.title}</h2>
              <p>
                {currentTrip.dayCount} {currentTrip.dayCount === 1 ? 'day' : 'days'}
                <span aria-hidden="true"> · </span>
                {currentTrip.cityCount} {currentTrip.cityCount === 1 ? 'city' : 'cities'}
                {(currentTrip.countryName || currentTrip.cover.city) && <><span aria-hidden="true"> · </span>{currentTrip.countryName || currentTrip.cover.city}</>}
              </p>
            </div>
            <span className="tt-next-code" aria-hidden="true">{currentTrip.countryCode || <MapPin />}</span>
            <button type="button" className="tt-button is-signal tt-next-go" onClick={() => void openTrip(currentTrip)}>
              Continue planning <ArrowRight aria-hidden="true" />
            </button>
          </section>
        )}

        <section className="tt-library-register" id="tt-trip-list" aria-label={shelf === 'active' ? 'Active trips' : 'Archived trips'}>
          <div className="tt-library-tools">
            <div className="tt-segmented" role="tablist" aria-label="Trip shelf filter">
              <button type="button" role="tab" aria-selected={shelf === 'active'} aria-controls="tt-trip-list" className={shelf === 'active' ? 'is-active' : undefined} onClick={() => setShelf('active')}>
                <FolderOpen aria-hidden="true" />Active<small>{activeTrips.length}</small>
              </button>
              <button type="button" role="tab" aria-selected={shelf === 'archived'} aria-controls="tt-trip-list" className={shelf === 'archived' ? 'is-active' : undefined} onClick={() => setShelf('archived')}>
                <Archive aria-hidden="true" />Archived<small>{archivedTrips.length}</small>
              </button>
            </div>
            <label className="tt-library-search">
              <Search aria-hidden="true" />
              <input type="search" aria-label="Search trips" placeholder="Find a trip or destination" value={search} onChange={(event) => setSearch(event.target.value)} />
              {search && <button type="button" aria-label="Clear search" onClick={() => setSearch('')}><X aria-hidden="true" /></button>}
            </label>
            <label className="tt-library-sort"><span>Sort</span><select value={sort} onChange={(event) => setSort(event.target.value as 'recent' | 'name')} aria-label="Sort trips"><option value="recent">Recent activity</option><option value="name">Trip name</option></select></label>
            <button type="button" className="tt-button is-quiet tt-library-refresh" onClick={() => void loadTrips()} disabled={loading} aria-label="Refresh trips" title="Refresh trips"><RefreshCw className={loading ? 'animate-spin' : ''} aria-hidden="true" /></button>
          </div>

          {loading ? (
            <div className="tt-empty" role="status"><RefreshCw className="animate-spin" aria-hidden="true" />Loading your trips…</div>
          ) : shelfTrips.length === 0 ? (
            <div className="tt-empty">
              {shelf === 'active' ? <Route aria-hidden="true" /> : <Archive aria-hidden="true" />}
              <strong>{shelf === 'active' ? 'Where are you heading?' : 'No archived trips yet'}</strong>
              <p>{shelf === 'active' ? 'Add a destination and your travel dates to draw the first line.' : 'Archive a trip when you are done planning. You can restore it here anytime.'}</p>
              {shelf === 'active' && <button type="button" className="tt-button is-signal" onClick={() => setWizardOpen(true)}><Plus aria-hidden="true" />Plan a new trip</button>}
            </div>
          ) : visibleTrips.length === 0 ? (
            <div className="tt-empty" role="status">
              <Search aria-hidden="true" /><strong>No matching trips</strong><p>Try another trip name or destination.</p>
              <button type="button" className="tt-button" onClick={() => setSearch('')}>Clear search</button>
            </div>
          ) : (
            <div className="tt-library-table">
              <div className="tt-library-row tt-library-columns" aria-hidden="true"><span>Code</span><span>Trip</span><span>Length</span><span>Updated</span><span /></div>
              <div role="list">
                {visibleTrips.map((trip) => (
                  <article className="tt-library-row" key={trip.id} role="listitem">
                    <button type="button" className="tt-library-open" onClick={() => void openTrip(trip)} aria-label={`Open ${trip.title}`}>
                      <span className="tt-library-code" aria-hidden="true">{trip.countryCode || <MapPin />}</span>
                      <span className="tt-library-trip">
                        <strong>{trip.title}</strong>
                        <span>{trip.countryName || trip.cover.city || 'Destination not set'}{shelf === 'active' && trip.id === currentTrip?.id && <em>Current</em>}</span>
                      </span>
                    </button>
                    <span className="tt-library-length">{trip.dayCount} {trip.dayCount === 1 ? 'day' : 'days'} / {trip.cityCount} {trip.cityCount === 1 ? 'city' : 'cities'}</span>
                    <time className="tt-library-date" dateTime={trip.updatedAt}>{updatedDate(trip.updatedAt)}</time>
                    <div className="tt-library-actions">
                      <button type="button" onClick={(event) => void renameTrip(event, trip)} aria-label={`Rename ${trip.title}`} title="Rename trip"><Pencil aria-hidden="true" /></button>
                      {shelf === 'active' ? <button type="button" onClick={(event) => void archiveTrip(event, trip)} aria-label={`Archive ${trip.title}`} title="Archive trip"><Archive aria-hidden="true" /></button> : <button type="button" onClick={(event) => void restoreTrip(event, trip)} aria-label={`Restore ${trip.title}`} title="Restore trip"><RotateCcw aria-hidden="true" /></button>}
                      <button type="button" className="is-danger" onClick={(event) => void deleteTrip(event, trip)} disabled={deletingTripId === trip.id} aria-label={`Delete ${trip.title}`} title="Delete trip">{deletingTripId === trip.id ? <RefreshCw className="animate-spin" aria-hidden="true" /> : <Trash2 aria-hidden="true" />}</button>
                    </div>
                  </article>
                ))}
              </div>
              <div className="tt-library-foot"><span>{visibleTrips.length} {visibleTrips.length === 1 ? 'trip' : 'trips'}{query ? ` matching “${search.trim()}”` : ''}</span></div>
            </div>
          )}
        </section>
      </div>
      <TripCreateWizard open={wizardOpen} busy={creating} defaultHomeCurrency={homeCurrency} onCancel={() => setWizardOpen(false)} onCreate={(profile) => void createTrip(profile)} />
    </main>
  );
}
