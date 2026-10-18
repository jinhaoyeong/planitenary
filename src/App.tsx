import { useState, useEffect, useRef, useMemo, useCallback, lazy, Suspense, type CSSProperties } from 'react';
import { itineraries } from './data';
import type {
  Itinerary,
  DayPhoto,
} from './data';
import { ItineraryView } from './components/ItineraryView';
import { Draft } from './components/Handbook';
import { Budget } from './components/Budget';
import { Maps } from './components/Maps';
import { Checklist } from './components/Checklist';
import { Documents } from './components/Documents';
import { PhotoWall } from './components/PhotoWall';
import { ProfilePanel } from './components/ProfilePanel';
import { AppSettingsPanel } from './components/AppSettingsPanel';
import { AskPlanitenaryPanel } from './components/AskPlanitenaryPanel';
import { PlanTripProposalPanel } from './components/PlanTripProposalPanel';
import { TripIntelligenceUiProvider } from './lib/tripIntelligenceUi';
import { surfaceFromAppTab } from '../supabase/functions/_shared/intelligenceContext';
import { TripDashboard } from './components/TripDashboard';
import { JourneyContextBar } from './components/JourneyContextBar';
import { InstallPrompt } from './components/InstallPrompt';
import { WelcomeScreen } from './components/WelcomeScreen';
import { Auth } from './components/Auth';
import { PasswordResetScreen } from './components/PasswordResetScreen';
import { ReloadPrompt } from './components/ReloadPrompt';
import { Map, BookOpen, Calendar, Wallet, Menu, X, CheckSquare, Moon, Sun, RefreshCw, FileText, Image as ImageIcon, LayoutDashboard, UserRound, Settings, Save, PencilLine } from 'lucide-react';
import { Wordmark } from './components/RouteMark';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { clsx } from 'clsx';


import { useTheme } from './contexts/ThemeContext';
import { useCurrency } from './contexts/CurrencyContext';
import { hasAuthCallbackUrl, useAuth } from './contexts/AuthContext';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { loadFromStorage, saveToStorage, writeRawToStorage, getRestorePreview, restoreSelectedTripData, createRestoreSnapshot, restoreLastSnapshot } from './lib/storageResilience';
import { saveTripBudget } from './lib/tripBudget';
import { sanitizeBudgetDocument } from '../supabase/functions/_shared/budgetDocument';
import type { RestoreDatasetId, RestoreDatasetPreview } from './lib/storageResilience';
import { getAllPhotosForItinerary, restorePhotosForItinerary } from './lib/photoStorage';

import { Pets } from './components/Pets';
import { hapticMedium, hapticTap } from './lib/haptics';
import { sanitizeTripProfile } from './lib/tripProfile';


/** Capture/QA boards are local/preview only — never free in production. */
const qaEnabled =
  import.meta.env.DEV ||
  import.meta.env.VITE_ENABLE_HANDBOOK_QA === 'true';

// Ternary keeps the dynamic imports out of production builds when qaEnabled is false.
const VisualIdentityQa = qaEnabled
  ? lazy(() =>
      import('./components/VisualIdentityQa').then((module) => ({
        default: module.VisualIdentityQa,
      })),
    )
  : null;

const HandbookCapture = qaEnabled
  ? lazy(() =>
      import('./components/HandbookCapture').then((module) => ({
        default: module.HandbookCapture,
      })),
    )
  : null;

import {
  markManualFieldEdits,
} from './lib/identityFields';
import {
  DEFAULT_MARQUEE_ITEMS,
  emptyItinerary,
  logItinerarySync,
  sanitizeItinerary,
} from './lib/itinerarySanitize';

import { createTripScopedItineraryStore } from './lib/tripScopedItinerary';
import { resolveTripCover } from './lib/verifiedImage';

import { useTripIdentityTheme } from './hooks/useTripIdentityTheme';
import { usePullToRefresh } from './hooks/usePullToRefresh';
import { useMediaQuery } from './hooks/useMediaQuery';
import { safeGetItem, safeSetItem } from './lib/safeLocalStorage';

interface CloudBackupSnapshot {
  kind: 'trip-backup-v1';
  itineraryId: string;
  createdAt: string;
  source: 'manual';
  summary: {
    dayCount: number;
    checklistCount: number;
    draftCount: number;
    photoCount: number;
  };
  datasets: {
    itinerary: Itinerary | null;
    budget: Record<string, unknown> | null;
    checklist: unknown[] | null;
    drafts: unknown[] | null;
    photos: Record<number, DayPhoto[]>;
  };
}

interface CloudBackupVersion {
  id: string;
  createdAt: string;
  summaryText: string;
}


function App() {
  const {
    user,
    isLoading,
    isDemoUser,
    isLocalTestUser,
    needsMfaVerification,
    mfaStatusReady,
    isPasswordRecovery,
  } = useAuth();
  const [selectedTripId, setSelectedTripId] = useState<string | null>(() => isDemoUser ? 'cq-cd' : null);
  const activeItineraryId = isDemoUser ? 'cq-cd' : (selectedTripId ?? 'pending-trip');
  const [activeTab, setActiveTab] = useState<'itinerary' | 'draft' | 'budget' | 'maps' | 'checklist' | 'documents' | 'photos' | 'profile' | 'settings'>('itinerary');
  const [showAccountSettings, setShowAccountSettings] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const menuPanelRef = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();
  // Below this width the tab bar is hidden, so anything it carries must be
  // mounted in the top bar instead (matches the 1023px rule in timetable.css).
  const isCompactNav = useMediaQuery('(max-width: 1023px)');
  // With one day open on a phone, the day leads and the route card steps aside.
  const [isDayOpen, setIsDayOpen] = useState(false);
  const [showWelcome, setShowWelcome] = useState(() => !safeGetItem('hasVisited'));
  const [showPets, setShowPets] = useState(() => {
    const stored = safeGetItem('showPets');
    return stored !== null ? stored === 'true' : false;
  });
  const [showRestoreModal, setShowRestoreModal] = useState(false);
  const [restorePreview, setRestorePreview] = useState<RestoreDatasetPreview[]>([]);
  const [selectedRestoreIds, setSelectedRestoreIds] = useState<RestoreDatasetId[]>([]);
  const [restorePushCloud, setRestorePushCloud] = useState(false);
  const [hasRestoreSnapshot, setHasRestoreSnapshot] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [cloudBackups, setCloudBackups] = useState<CloudBackupVersion[]>([]);
  const [selectedCloudBackupId, setSelectedCloudBackupId] = useState('');
  const [isCloudBackupsLoading, setIsCloudBackupsLoading] = useState(false);
  const [isCloudBackupSaving, setIsCloudBackupSaving] = useState(false);
  const [isCloudBackupRestoring, setIsCloudBackupRestoring] = useState(false);
  const [isHomeHeroEditing, setIsHomeHeroEditing] = useState(false);
  const [heroDraft, setHeroDraft] = useState({
    eyebrow: '', headline: '', description: '', marqueeItems: [] as string[],
    primaryLabel: '', primaryTab: 'itinerary' as typeof activeTab,
    secondaryLabel: '', secondaryTab: 'maps' as typeof activeTab,
    coverHeadline: '', coverLabel: '', coverYear: '', dayBadge: '',
  });

  const { theme, toggleTheme } = useTheme();
  const { bindTrip, currency } = useCurrency();
  const [customItinerary, setCustomItinerary] = useState<Itinerary | null>(null);
  /**
   * Persistence must wait until the current storage key has been read. On an
   * auth transition into Demo Mode, the previous account-scoped seed can
   * otherwise be saved to the new demo key before the load effect applies the
   * profile that is already there.
   */
  const [hydratedItineraryStorageKey, setHydratedItineraryStorageKey] = useState<string | null>(null);
  useTripIdentityTheme(customItinerary?.tripProfile, theme);

  // A trip carries its own home → destination currency pair.
  const activeTripProfile = useMemo(
    () => sanitizeTripProfile(customItinerary?.tripProfile),
    [customItinerary?.tripProfile],
  );


  // Currency edits are written back into the profile, which is the only place
  // the pair is stored. Opening a trip reads it; it never rewrites it.
  const persistTripCurrencies = useCallback(
    ({ homeCurrency, tripCurrency }: { homeCurrency: string; tripCurrency: string }) => {
      setCustomItinerary((previous) => {
        if (!previous) return previous;
        const profile = sanitizeTripProfile(previous.tripProfile);
        if (!profile) return previous;
        if (profile.homeCurrency === homeCurrency && profile.tripCurrency === tripCurrency) return previous;
        return { ...previous, tripProfile: { ...profile, homeCurrency, tripCurrency } };
      });
    },
    [],
  );

  useEffect(() => {
    if (!activeTripProfile) {
      bindTrip(null);
      return;
    }
    bindTrip({
      tripId: activeItineraryId,
      homeCurrency: activeTripProfile.homeCurrency,
      tripCurrency: activeTripProfile.tripCurrency,
      persist: persistTripCurrencies,
    });
  }, [
    activeTripProfile,
    activeItineraryId,
    bindTrip,
    persistTripCurrencies,
  ]);

  useEffect(() => {
    setSelectedTripId(isDemoUser ? 'cq-cd' : null);
    setCustomItinerary(null);
    setShowAccountSettings(false);
  }, [user?.id, isDemoUser]);

  const handleStart = () => {
    setShowWelcome(false);
    safeSetItem('hasVisited', 'true');
  };

  const togglePets = () => {
    setShowPets(prev => {
      const next = !prev;
      safeSetItem('showPets', next.toString());
      return next;
    });
  };

  const itinerarySyncReadyRef = useRef(false);
  const hasLocalItineraryRef = useRef(false);
  const remoteItineraryLoadedRef = useRef(false);
  /**
   * Which trip is open, and the newest itinerary held for it.
   *
   * The async sync callbacks are created by an effect that does not depend on
   * `customItinerary`, so their closures would otherwise hold whichever
   * itinerary existed when the subscription opened. The store is advanced
   * synchronously in `handleOpenTrip` — before React re-renders — so a response
   * still in flight for the previous trip cannot outrun the selection.
   */
  const tripStoreRef = useRef(createTripScopedItineraryStore(activeItineraryId));
  tripStoreRef.current.syncActiveTripId(activeItineraryId);

  const demoItinerary = itineraries.find((i) => i.id === activeItineraryId) ?? itineraries[0];
  const activeItinerary = useMemo(
    () => isDemoUser ? demoItinerary : { ...emptyItinerary, id: activeItineraryId },
    [isDemoUser, demoItinerary, activeItineraryId],
  );
  const displayItinerary = customItinerary || activeItinerary;
  const itineraryStorageKey = isDemoUser
    ? `itinerary-demo-${activeItineraryId}`
    : `itinerary-${user?.id ?? 'account'}-${activeItineraryId}`;
  const handleItineraryChange = (nextItinerary: Itinerary) => {
    setCustomItinerary((current) => {
      const next = sanitizeItinerary({
        ...nextItinerary,
        revision: Math.max(nextItinerary.revision || 0, (current?.revision || 0) + 1),
      }, activeItinerary);
      tripStoreRef.current.hold(next);
      logItinerarySync('local-edit', {
        applied: true,
        incomingRevision: next.revision,
        currentRevision: current?.revision,
        incomingDays: next.days.length,
        currentDays: current?.days.length,
      });
      return next;
    });
  };

  /**
   * Adopt an itinerary the server has already written.
   *
   * Deliberately not `handleItineraryChange`: that one bumps the revision for a
   * local edit, and doing so here would change the trip away from the exact
   * bytes the apply stored — the next autosave would write the altered version
   * and Undo would refuse, having been asked to restore over an itinerary it no
   * longer recognises. This is a write that already happened, so local state
   * copies it rather than re-deriving it.
   */
  const adoptWrittenItinerary = (written: Itinerary) => {
    setCustomItinerary(() => {
      tripStoreRef.current.hold(written);
      logItinerarySync('applied-proposal', {
        applied: true,
        incomingRevision: written.revision,
        incomingDays: written.days.length,
      });
      return written;
    });
  };

  const leaveTrip = () => {
    setSelectedTripId(null);
    setCustomItinerary(null);
  };

  const beginHomeHeroEditing = () => {
    setHeroDraft({
      eyebrow: displayItinerary.heroEyebrow || 'A personalized travel starter',
      headline: displayItinerary.name,
      description: displayItinerary.description,
      marqueeItems: [...(displayItinerary.marqueeItems || DEFAULT_MARQUEE_ITEMS)],
      primaryLabel: displayItinerary.primaryButtonLabel || 'Open the itinerary',
      primaryTab: displayItinerary.primaryButtonTab || 'itinerary',
      secondaryLabel: displayItinerary.secondaryButtonLabel || 'See the map',
      secondaryTab: displayItinerary.secondaryButtonTab || 'maps',
      coverHeadline: displayItinerary.coverHeadline || 'Add a cover when your story takes shape.',
      coverLabel: displayItinerary.coverLabel || 'Custom cover',
      coverYear: displayItinerary.coverYear || String(new Date().getFullYear()),
      dayBadge: String(displayItinerary.days.length),
    });
    setIsHomeHeroEditing(true);
    setActiveTab('itinerary');
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0);
  };

  const saveHomeHero = () => {
    // Only fields whose wording actually changed become "manual", so saving the
    // banner never locks copy the traveller left alone.
    const edited = markManualFieldEdits(displayItinerary, {
      name: heroDraft.headline,
      description: heroDraft.description,
      heroEyebrow: heroDraft.eyebrow,
      heroPrimaryButton: heroDraft.primaryLabel,
      heroSecondaryButton: heroDraft.secondaryLabel,
      coverHeadline: heroDraft.coverHeadline,
      coverLabel: heroDraft.coverLabel,
      coverYear: heroDraft.coverYear,
      dayBadge: heroDraft.dayBadge,
      marquee: heroDraft.marqueeItems.join('\n'),
    });
    const next = sanitizeItinerary({
      ...edited,
      primaryButtonTab: heroDraft.primaryTab,
      secondaryButtonTab: heroDraft.secondaryTab,
    }, activeItinerary);
    handleItineraryChange(next);
    setIsHomeHeroEditing(false);
  };


  const handleOpenTrip = (trip: Itinerary) => {
    setShowAccountSettings(false);
    tripStoreRef.current.select(trip.id, trip);
    setSelectedTripId(trip.id);
    setCustomItinerary(trip);
  };

  // Pull-to-refresh — re-fetch itinerary from Supabase on mobile
  const { pulling, pullDistance, refreshing, progress: pullProgress } = usePullToRefresh({
    onRefresh: async () => {
      if (!isSupabaseConfigured() || isDemoUser || !user) return;
      if (!selectedTripId) return;
      const { data } = await supabase
        .from('itineraries')
        .select('data')
        .eq('user_id', user.id)
        .eq('id', activeItineraryId)
        .single();
      if (data?.data) {
        const { outcome, itinerary } = tripStoreRef.current.consider({
          arrivedForTripId: activeItineraryId,
          raw: data.data,
          fallback: activeItinerary,
        });
        if (outcome !== 'adopted' || !itinerary) return;
        setCustomItinerary(itinerary);
        saveToStorage(itineraryStorageKey, itinerary);
      }
    },
  });

  useEffect(() => {
    itinerarySyncReadyRef.current = false;
    remoteItineraryLoadedRef.current = false;
    hasLocalItineraryRef.current = false;
    setHydratedItineraryStorageKey(null);
    const storageKey = itineraryStorageKey;
    try {
      const preferProfileRecovery = isDemoUser
        ? (primary: Itinerary, recovery: Itinerary) =>
          !sanitizeTripProfile(primary.tripProfile) && Boolean(sanitizeTripProfile(recovery.tripProfile))
        : undefined;
      /**
       * Storage is keyed by trip, but a key is an assertion, not proof. A
       * payload that names another trip is rejected here rather than adopted
       * under this trip's id — the blank trip is shown instead, which is
       * recoverable, where silently opening Phuket's plan as Bangkok is not.
       */
      const adopt = (raw: unknown): boolean => {
        const { outcome, itinerary } = tripStoreRef.current.consider({
          arrivedForTripId: activeItineraryId,
          raw,
          fallback: activeItinerary,
        });
        if (outcome !== 'adopted' || !itinerary) return false;
        setCustomItinerary(itinerary);
        hasLocalItineraryRef.current = true;
        return true;
      };
      /**
       * Nothing usable in storage. Keep whatever the store already holds for
       * this trip — the copy `handleOpenTrip` just validated and passed in —
       * and only fall back to the blank trip when there is genuinely nothing.
       */
      const fallBackToHeld = () => {
        const held = tripStoreRef.current.latest;
        const next = held && held.id === activeItineraryId ? held : activeItinerary;
        tripStoreRef.current.select(activeItineraryId, next);
        setCustomItinerary(next);
      };

      const recovered = loadFromStorage<Itinerary>(storageKey, { preferRecovery: preferProfileRecovery });
      if (recovered) {
        if (!adopt(recovered)) fallBackToHeld();
      } else if (isDemoUser) {
        // Keep edits made before account-scoped storage was introduced.
        const legacyDemoData = loadFromStorage<Itinerary>(`itinerary-${activeItineraryId}`, { preferRecovery: preferProfileRecovery });
        if (!legacyDemoData || !adopt(legacyDemoData)) fallBackToHeld();
      } else {
        fallBackToHeld();
      }
    } catch (e) {
      console.error("Failed to load itinerary", e);
      tripStoreRef.current.select(activeItineraryId, activeItinerary);
      setCustomItinerary(activeItinerary);
    }
    setHydratedItineraryStorageKey(storageKey);
  }, [activeItineraryId, activeItinerary, isDemoUser, itineraryStorageKey, selectedTripId]);

  useEffect(() => {
    if (!isSupabaseConfigured() || isDemoUser || !user) {
      itinerarySyncReadyRef.current = true;
      remoteItineraryLoadedRef.current = true;
      return;
    }
    if (!selectedTripId) return;
    let isMounted = true;
    itinerarySyncReadyRef.current = false;
    remoteItineraryLoadedRef.current = false;

    const fetchRemoteItinerary = async () => {
      const { data, error } = await supabase
        .from('itineraries')
        .select('data')
        .eq('user_id', user.id)
        .eq('id', activeItineraryId)
        .single();

      if (!isMounted) return;

      if (data?.data) {
        const current = tripStoreRef.current.latest;
        // A fetch that resolves after a local rebuild describes an older trip,
        // and must not be allowed to undo it.
        const { outcome, itinerary } = tripStoreRef.current.consider({
          arrivedForTripId: activeItineraryId,
          raw: data.data,
          fallback: activeItinerary,
        });
        if (outcome === 'stale-selection') return;
        logItinerarySync('remote-fetch', {
          applied: outcome === 'adopted',
          outcome,
          currentRevision: current?.revision,
          incomingRevision: itinerary?.revision,
          incomingDays: itinerary?.days.length,
          currentDays: current?.days.length,
        });
        hasLocalItineraryRef.current = true;
        if (outcome === 'adopted' && itinerary) {
          setCustomItinerary(itinerary);
          saveToStorage(itineraryStorageKey, itinerary);
        }
      } else if (error && error.code !== 'PGRST116') {
        console.error('Error fetching itinerary:', error);
      }
      remoteItineraryLoadedRef.current = true;
      itinerarySyncReadyRef.current = true;
    };

    fetchRemoteItinerary();

    const channel = supabase
      .channel(`itinerary-sync-${activeItineraryId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'itineraries', filter: `id=eq.${activeItineraryId}` },
        (payload) => {
          const nextData = payload.new && 'data' in payload.new ? (payload.new.data as Itinerary | undefined) : undefined;
          if (!nextData) return;
          const current = tripStoreRef.current.latest;
          /**
           * Most of these events are the echo of this client's own debounced
           * upsert. Applying one is at best a no-op and at worst a rollback,
           * because the echo describes whatever was written 800ms ago.
           */
          const { outcome, itinerary } = tripStoreRef.current.consider({
            arrivedForTripId: activeItineraryId,
            raw: nextData,
            fallback: activeItinerary,
          });
          if (outcome === 'stale-selection') return;
          hasLocalItineraryRef.current = true;
          const applied = outcome === 'adopted'
            && JSON.stringify(current) !== JSON.stringify(itinerary);
          logItinerarySync('realtime-echo', {
            applied,
            outcome,
            incomingRevision: itinerary?.revision,
            currentRevision: current?.revision,
            incomingDays: itinerary?.days.length,
            currentDays: current?.days.length,
          });
          if (!applied || !itinerary) return;
          const sanitized = itinerary;
          saveToStorage(itineraryStorageKey, sanitized);
          setCustomItinerary(sanitized);
        }
      )
      .subscribe();

    return () => {
      isMounted = false;
      channel.unsubscribe();
    };
  }, [activeItineraryId, activeItinerary, isDemoUser, itineraryStorageKey, user, selectedTripId]);

  // Keeps the store authoritative for writers other than handleItineraryChange.
  // Only for the open trip: a render still showing the previous trip's state
  // must not install it as what we hold for this one.
  useEffect(() => {
    if (tripStoreRef.current.canPersist(customItinerary)) tripStoreRef.current.hold(customItinerary!);
  }, [customItinerary]);

  useEffect(() => {
    const itineraryToSync = customItinerary;
    if (
      !itineraryToSync ||
      // Never write one trip's content under another trip's id.
      !tripStoreRef.current.canPersist(itineraryToSync) ||
      hydratedItineraryStorageKey !== itineraryStorageKey ||
      !itinerarySyncReadyRef.current ||
      !remoteItineraryLoadedRef.current
    ) return;

    saveToStorage(itineraryStorageKey, itineraryToSync);
    if (!hasLocalItineraryRef.current && JSON.stringify(itineraryToSync) === JSON.stringify(activeItinerary)) return;
    hasLocalItineraryRef.current = true;

    if (!isSupabaseConfigured() || isDemoUser || !user) return;

    const timeoutId = setTimeout(async () => {
      const { error } = await supabase
        .from('itineraries')
        .upsert({ id: itineraryToSync.id, user_id: user.id, data: itineraryToSync, updated_at: new Date().toISOString() });
      if (error) {
        console.error('Error syncing itinerary:', error);
        return;
      }
      const { error: registryError } = await supabase.from('trip_registry').upsert({
        id: itineraryToSync.id,
        user_id: user.id,
        title: itineraryToSync.name || 'Untitled trip',
        description: itineraryToSync.description || '',
        status: 'active',
        day_count: itineraryToSync.days.length,
        city_count: itineraryToSync.cities.length,
        cover_ref: resolveTripCover(itineraryToSync),
        updated_at: new Date().toISOString(),
      });
      if (registryError) console.error('Error syncing trip registry:', registryError);
    }, 800);

    return () => clearTimeout(timeoutId);
  }, [customItinerary, activeItinerary, activeItineraryId, hydratedItineraryStorageKey, itineraryStorageKey, isDemoUser, user]);

  useEffect(() => {
    const key = itineraryStorageKey;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== key || !event.newValue) return;
      try {
        const { outcome, itinerary } = tripStoreRef.current.consider({
          arrivedForTripId: activeItineraryId,
          raw: JSON.parse(event.newValue),
          fallback: activeItinerary,
        });
        if (outcome !== 'adopted' || !itinerary) return;
        setCustomItinerary((prev) => (
          prev && JSON.stringify(prev) === JSON.stringify(itinerary) ? prev : itinerary
        ));
      } catch (error) {
        console.error('Failed to sync itinerary from storage', error);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [activeItineraryId, activeItinerary, itineraryStorageKey]);

  const handleTabChange = (newTab: typeof activeTab, targetId?: string) => {
    hapticMedium();
    setActiveTab(newTab);

    // Every handbook section follows one navigation contract. Waiting for two
    // frames lets React and AnimatePresence mount the new section before its
    // position is measured; using one smooth path in both directions avoids
    // the snap/glitch that appeared when moving between long and empty tabs.
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      const mainContent = document.getElementById('main-content');
      const header = document.querySelector('[data-app-header]');
      const headerHeight = header ? header.getBoundingClientRect().height : 0;
      
      const targetElement = targetId ? document.getElementById(targetId) : null;
      const targetY = targetElement
        ? Math.max(0, targetElement.getBoundingClientRect().top + window.scrollY - headerHeight - 16)
        : mainContent
          ? Math.max(0, mainContent.getBoundingClientRect().top + window.scrollY - headerHeight - 8)
        : 0;
        
      const startY = window.scrollY;
      const distance = Math.abs(targetY - startY);

      if (distance < 2) return;

      const lenis = (window as unknown as { __lenis?: { scrollTo: (y: number, o?: object) => void } }).__lenis;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (lenis && typeof lenis.scrollTo === 'function') {
        lenis.scrollTo(targetY, {
          duration: reducedMotion ? 0 : 0.72,
          easing: (t: number) => 1 - Math.pow(1 - t, 4) 
        });
      } else {
        window.scrollTo({ top: targetY, behavior: reducedMotion ? 'auto' : 'smooth' });
      }
    }));
  };

  const tabs = [
    { id: 'itinerary', label: 'Itinerary', icon: Calendar },
    { id: 'maps', label: 'Maps', icon: Map },
    { id: 'draft', label: 'Draft', icon: BookOpen },
    { id: 'budget', label: 'Budget', icon: Wallet },
    { id: 'checklist', label: 'Checklist', icon: CheckSquare },
    { id: 'documents', label: 'Documents', icon: FileText },
    { id: 'photos', label: 'Photo Wall', icon: ImageIcon },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'profile', label: 'Profile', icon: UserRound },
  ] as const;

  /** Documents/settings/profile appear in the hamburger Quick Menu on small screens, not the bottom pill. */
  const tabsMobileBottom = tabs.filter((tab) => tab.id !== 'documents' && tab.id !== 'photos' && tab.id !== 'profile' && tab.id !== 'settings');
  /** The menu holds only what the bottom bar cannot; it never repeats a section the bar already shows. */
  const tabsMobileMenu = tabs.filter((tab) => !tabsMobileBottom.some((bottom) => bottom.id === tab.id));
  const desktopTabs = tabs.filter((tab) => tab.id !== 'settings' && tab.id !== 'profile');

  const buildCloudSnapshot = async (): Promise<CloudBackupSnapshot> => {
    const itineraryData = loadFromStorage<Itinerary>(itineraryStorageKey) || customItinerary || activeItinerary;
    const budgetData = loadFromStorage<Record<string, unknown>>(`budget-${activeItineraryId}`);
    const checklistData = loadFromStorage<unknown[]>(`checklist-data-${activeItineraryId}`);
    const draftsData = loadFromStorage<unknown[]>(`drafts-${activeItineraryId}`);
    const photosByDay = await getAllPhotosForItinerary(activeItineraryId);
    const photoCount = Object.values(photosByDay).reduce<number>((count, dayPhotos) => count + dayPhotos.length, 0);
    return {
      kind: 'trip-backup-v1',
      itineraryId: activeItineraryId,
      createdAt: new Date().toISOString(),
      source: 'manual',
      summary: {
        dayCount: itineraryData?.days?.length || 0,
        checklistCount: checklistData?.length || 0,
        draftCount: draftsData?.length || 0,
        photoCount,
      },
      datasets: {
        itinerary: itineraryData ? sanitizeItinerary(itineraryData, activeItinerary) : null,
        budget: budgetData || null,
        checklist: checklistData || null,
        drafts: draftsData || null,
        photos: photosByDay,
      }
    };
  };

  const saveCloudBackupVersion = async () => {
    if (!isSupabaseConfigured() || !user || isDemoUser || isLocalTestUser) {
      window.alert('Cloud backup needs Supabase to be configured.');
      return false;
    }
    setIsCloudBackupSaving(true);
    try {
      const snapshot = await buildCloudSnapshot();
      const backupId = `backup-${activeItineraryId}-${Date.now()}`;
      const { error } = await supabase
        .from('itineraries')
        .upsert({ id: backupId, user_id: user.id, data: snapshot, updated_at: snapshot.createdAt });
      if (error) {
        window.alert('Unable to save cloud backup version.');
        return false;
      }
      return true;
    } finally {
      setIsCloudBackupSaving(false);
    }
  };

  const loadCloudBackupVersions = async () => {
    if (!isSupabaseConfigured() || !user || isDemoUser || isLocalTestUser) {
      setCloudBackups([]);
      setSelectedCloudBackupId('');
      return;
    }
    setIsCloudBackupsLoading(true);
    try {
      const { data, error } = await supabase
        .from('itineraries')
        .select('id,data,updated_at')
        .eq('user_id', user.id)
        .like('id', `backup-${activeItineraryId}-%`)
        .order('updated_at', { ascending: false });
      if (error) {
        setCloudBackups([]);
        setSelectedCloudBackupId('');
        return;
      }
      const parsed = (data || [])
        .map((row) => {
          const payload = row.data as Partial<CloudBackupSnapshot> | null;
          if (!payload || payload.kind !== 'trip-backup-v1') return null;
          const createdAt = payload.createdAt || row.updated_at || '';
          const summary = payload.summary;
          const summaryText = summary
            ? `${summary.dayCount}d • ${summary.photoCount}p • ${summary.checklistCount}c • ${summary.draftCount}dr`
            : 'Backup snapshot';
          return {
            id: row.id as string,
            createdAt,
            summaryText,
          } satisfies CloudBackupVersion;
        })
        .filter((item): item is CloudBackupVersion => Boolean(item));
      setCloudBackups(parsed);
      setSelectedCloudBackupId((prev) => (prev && parsed.some((item) => item.id === prev) ? prev : parsed[0]?.id || ''));
    } finally {
      setIsCloudBackupsLoading(false);
    }
  };

  // Escape closes the restore dialog and the phone menu, as any sheet should.
  useEffect(() => {
    if (!showRestoreModal && !isMenuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setShowRestoreModal(false);
      setIsMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showRestoreModal, isMenuOpen]);

  // The phone menu belongs to the compact layout: widening the window (an iPad
  // turned to landscape) puts it away with the button that opened it.
  const showPhoneMenu = isMenuOpen && isCompactNav;

  // While the phone menu is open the page holds still and focus moves into the
  // menu; on close it returns to the button that opened it, unless the chosen
  // row has already sent it somewhere else.
  useEffect(() => {
    if (!showPhoneMenu) return;
    const panel = menuPanelRef.current;
    const trigger = menuTriggerRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      if (panel?.contains(document.activeElement)) trigger?.focus({ preventScroll: true });
    };
  }, [showPhoneMenu]);

  /** Each menu line eases in a beat after the one above it (see timetableMotion.css). */
  const menuStagger = (index: number) => ({ '--i': index } as CSSProperties);
  // The header is line 0, then the section rows, then the trip actions.
  const tripRowsStart = 1 + tabsMobileMenu.length + (isDemoUser ? 0 : 1);

  const toggleMenu = () => {
    if (!isMenuOpen) hapticTap();
    setIsMenuOpen((open) => !open);
  };

  const openRestoreModal = async () => {
    const preview = await getRestorePreview(activeItineraryId);
    setRestorePreview(preview);
    setSelectedRestoreIds(preview.filter((item) => item.hasBackup).map((item) => item.id));
    setRestorePushCloud(false);
    setHasRestoreSnapshot(Boolean(safeGetItem(`restore-snapshot-${activeItineraryId}`)));
    await loadCloudBackupVersions();
    setShowRestoreModal(true);
  };

  const toggleRestoreItem = (id: RestoreDatasetId) => {
    setSelectedRestoreIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const pushRestoredDataToCloud = async (datasetIds: RestoreDatasetId[]) => {
    if (!isSupabaseConfigured() || !user || isDemoUser || isLocalTestUser) return;
    if (datasetIds.includes('itinerary')) {
      const itineraryData = loadFromStorage<Itinerary>(itineraryStorageKey);
      if (itineraryData) {
        await supabase.from('itineraries').upsert({ id: activeItineraryId, user_id: user.id, data: itineraryData, updated_at: new Date().toISOString() });
        await supabase.from('trip_registry').upsert({
          id: activeItineraryId,
          user_id: user.id,
          title: itineraryData.name || 'Untitled trip',
          description: itineraryData.description || '',
          status: 'active',
          day_count: itineraryData.days?.length || 0,
          city_count: itineraryData.cities?.length || 0,
          cover_ref: resolveTripCover(itineraryData),
          updated_at: new Date().toISOString(),
        });
      }
    }
    if (datasetIds.includes('budget')) {
      const budgetData = loadFromStorage<Record<string, unknown>>(`budget-${activeItineraryId}`);
      const sanitized = sanitizeBudgetDocument(budgetData);
      if (sanitized) {
        await saveTripBudget({ tripId: activeItineraryId, budget: sanitized, mode: 'server' });
      }
    }
    if (datasetIds.includes('checklist')) {
      const checklistData = loadFromStorage<unknown[]>(`checklist-data-${activeItineraryId}`);
      if (checklistData) {
        await supabase.from('checklists').upsert({ id: `checklist-${activeItineraryId}`, user_id: user.id, data: checklistData, updated_at: new Date().toISOString() });
      }
    }
    if (datasetIds.includes('drafts')) {
      const draftsData = loadFromStorage<unknown[]>(`drafts-${activeItineraryId}`);
      if (draftsData) {
        await supabase
          .from('itineraries')
          .upsert({ id: `drafts-${activeItineraryId}`, user_id: user.id, data: { items: draftsData }, updated_at: new Date().toISOString() });
      }
    }
  };

  const handleRestoreBackup = async () => {
    if (selectedRestoreIds.length === 0) {
      window.alert('Select at least one dataset to restore.');
      return;
    }
    const confirmed = window.confirm(`Restore ${selectedRestoreIds.length} selected dataset(s)?`);
    if (!confirmed) return;
    const shouldCreateSnapshot = window.confirm('Create snapshot before restore so you can undo restore later?');
    setIsRestoring(true);
    try {
      if (shouldCreateSnapshot) {
        await createRestoreSnapshot(activeItineraryId);
      }
      const restoredCount = await restoreSelectedTripData(activeItineraryId, selectedRestoreIds);
      if (restoredCount === 0) {
        window.alert('No backup found for selected dataset(s).');
        setIsRestoring(false);
        return;
      }
      if (restorePushCloud) {
        await pushRestoredDataToCloud(selectedRestoreIds);
      }
      window.alert(`Restored ${restoredCount} dataset(s). Reloading now.`);
      window.location.reload();
    } finally {
      setIsRestoring(false);
    }
  };

  const handleCloudBackupNow = async () => {
    const ok = await saveCloudBackupVersion();
    if (!ok) return;
    await loadCloudBackupVersions();
    window.alert('Cloud backup version saved with timestamp.');
  };

  const handleRestoreCloudBackup = async () => {
    if (!selectedCloudBackupId) {
      window.alert('Select a cloud backup version first.');
      return;
    }
    if (!isSupabaseConfigured() || !user) {
      window.alert('Cloud restore needs Supabase to be configured.');
      return;
    }
    const confirmed = window.confirm('Restore selected cloud backup version to this device now?');
    if (!confirmed) return;
    setIsCloudBackupRestoring(true);
    try {
      await createRestoreSnapshot(activeItineraryId);
      const { data, error } = await supabase
        .from('itineraries')
        .select('data')
        .eq('user_id', user.id)
        .eq('id', selectedCloudBackupId)
        .single();
      if (error || !data?.data) {
        window.alert('Unable to load selected cloud backup.');
        return;
      }
      const snapshot = data.data as CloudBackupSnapshot;
      if (snapshot.kind !== 'trip-backup-v1' || snapshot.itineraryId !== activeItineraryId) {
        window.alert('Invalid backup version for this itinerary.');
        return;
      }
      const keyMap = {
        itinerary: itineraryStorageKey,
        budget: `budget-${activeItineraryId}`,
        checklist: `checklist-data-${activeItineraryId}`,
        drafts: `drafts-${activeItineraryId}`,
        photos: `photos-${activeItineraryId}`,
      };
      const writeRaw = (key: string, value: unknown) => {
        if (value === null || value === undefined) {
          writeRawToStorage(key, null);
          return;
        }
        const serialized = JSON.stringify(value);
        writeRawToStorage(key, serialized);
      };
      writeRaw(keyMap.itinerary, snapshot.datasets.itinerary);
      writeRaw(keyMap.budget, snapshot.datasets.budget);
      writeRaw(keyMap.checklist, snapshot.datasets.checklist);
      writeRaw(keyMap.drafts, snapshot.datasets.drafts);
      writeRaw(keyMap.photos, snapshot.datasets.photos);
      await restorePhotosForItinerary(activeItineraryId, snapshot.datasets.photos || {});
      window.alert('Cloud backup restored. Reloading now.');
      window.location.reload();
    } finally {
      setIsCloudBackupRestoring(false);
    }
  };

  const handleUndoRestore = async () => {
    const ok = await restoreLastSnapshot(activeItineraryId);
    if (!ok) {
      window.alert('No restore snapshot found yet.');
      return;
    }
    window.alert('Previous snapshot restored. Reloading now.');
    window.location.reload();
  };

  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg)' }}><div className="animate-spin w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full" /></div>;
  }

  if (isPasswordRecovery && user) {
    return <PasswordResetScreen />;
  }

  // Real handbook surfaces for visual acceptance screenshots.
  // Enabled only in DEV or when VITE_ENABLE_HANDBOOK_QA=true (preview builds).
  // ?handbookQa=japan&intensity=balanced&view=home&theme=light
  // Production ignores these params and continues through the normal app flow.
  if (
    qaEnabled &&
    HandbookCapture &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).has('handbookQa')
  ) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg)' }}>
            <div className="animate-spin w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full" />
          </div>
        }
      >
        <HandbookCapture />
      </Suspense>
    );
  }

  // Schematic token board (optional). Prefer handbookQa for acceptance evidence.
  if (
    qaEnabled &&
    VisualIdentityQa &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).has('visualQa')
  ) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg)' }}>
            <div className="animate-spin w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full" />
          </div>
        }
      >
        <VisualIdentityQa
          theme={theme}
          onClose={() => {
            const url = new URL(window.location.href);
            url.searchParams.delete('visualQa');
            window.history.replaceState({}, '', url.toString());
            window.location.reload();
          }}
        />
      </Suspense>
    );
  }

  // The welcome page is the public front door. Auth owns the next step until
  // a real, local-test, or demo session is available.
  if (showWelcome && !hasAuthCallbackUrl()) {
    return <WelcomeScreen onStart={handleStart} />;
  }

  if (!user || needsMfaVerification) {
    return <Auth />;
  }

  if (isSupabaseConfigured() && !isDemoUser && !isLocalTestUser && !mfaStatusReady) {
    return <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg)' }}><div className="animate-spin w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full" /></div>;
  }

  if (!selectedTripId) {
    if (showAccountSettings) {
      /*
       * `journey-trips-page` carries the journey tokens. Without it this page
       * sits outside every token root and `--accent` falls back to the legacy
       * pink, so Profile settings kept rendering in the old palette while the
       * rest of the app followed the chosen one. The class injects variables
       * only — no layout of its own.
       */
      return (
        <main className="journey-trips-page tt-entry tt-library">
          <header className="tt-entry-bar">
            <button type="button" className="tt-brand" onClick={() => setShowAccountSettings(false)} aria-label="All trips">
              <Wordmark />
            </button>
            <button type="button" className="tt-topbar-button" onClick={() => setShowAccountSettings(false)} aria-label="Back to trips">
              <LayoutDashboard aria-hidden="true" /><span>All trips</span>
            </button>
          </header>
          <div className="tt-library-body">
            <ProfilePanel />
          </div>
        </main>
      );
    }

    return (
      <TripDashboard
        onOpenTrip={handleOpenTrip}
        onOpenProfile={() => setShowAccountSettings(true)}
      />
    );
  }

  // The planning assistants, mounted once: in the tab bar on wide screens, in
  // the top bar where the tab bar is hidden. Each keeps its own panel state, so
  // two copies would hold two conversations.
  const assistants = !isDemoUser && !isLocalTestUser && user ? (
    <div className="tt-assist">
      <PlanTripProposalPanel tripId={activeItineraryId} tripName={displayItinerary.name} itinerary={customItinerary || activeItinerary} onApplied={adoptWrittenItinerary} onNavigate={(tab) => handleTabChange(tab)} />
      <AskPlanitenaryPanel tripId={activeItineraryId} tripName={displayItinerary.name} itinerary={displayItinerary} />
    </div>
  ) : null;

  return (
    <TripIntelligenceUiProvider key={activeItineraryId} tripId={activeItineraryId} surface={surfaceFromAppTab(activeTab)} selectedCurrency={currency}>
    <div
      className={clsx('adaptive-handbook-root tt-shell', activeTab === 'itinerary' && isDayOpen && 'is-day-open')}
      data-adaptive-handbook="true"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
    >

      {/* Pull-to-refresh indicator (mobile) */}
      {(pulling || refreshing) && (
        <div
          className="fixed left-1/2 z-[80] flex items-center justify-center"
          style={{
            top: Math.min(pullDistance, 100),
            transform: 'translateX(-50%)',
            transition: refreshing ? 'top 0.3s ease' : undefined,
          }}
        >
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              border: '1px solid var(--border)',
              boxShadow: 'var(--shadow-lift)',
              transform: `rotate(${pullProgress * 360}deg)`,
              transition: refreshing ? 'transform 0.3s ease' : undefined,
            }}
          >
            {refreshing ? (
              <RefreshCw className="w-4 h-4 animate-spin" style={{ color: 'var(--accent)' }} />
            ) : (
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ color: 'var(--accent)' }}>
                <path d="M8 2v10M4 8l4 4 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </div>
        </div>
      )}

      {/* Global Overlays */}
      <InstallPrompt />
      <ReloadPrompt />
      {showPets && <Pets />}
      <a className="tt-skip-link" href="#main-content">Skip to trip content</a>
      <header className="tt-header" data-app-header>
        <div className="tt-topbar">
          {isDemoUser ? (
            <span className="tt-brand"><Wordmark /></span>
          ) : (
            <button type="button" className="tt-brand" onClick={leaveTrip} aria-label="All trips" title="All trips"><Wordmark /></button>
          )}
          <div className="tt-topbar-trip">
            <span>Now planning</span>
            <strong>{displayItinerary.name || 'Your trip'}</strong>
          </div>
          <div className="tt-topbar-actions">
            {(isDemoUser || isLocalTestUser) && <span className="tt-mode-label">{isDemoUser ? 'Demo trip' : 'Local account'}</span>}
            {!isDemoUser && (
              <button type="button" className="tt-topbar-button tt-desktop-only" onClick={leaveTrip}>
                <LayoutDashboard aria-hidden="true" /><span>All trips</span>
              </button>
            )}
            <button type="button" className="tt-icon-button tt-desktop-only" onClick={beginHomeHeroEditing} aria-label="Edit trip details" title="Edit trip details"><PencilLine aria-hidden="true" /></button>
            {isCompactNav && assistants}
            <button type="button" className="tt-icon-button" onClick={toggleTheme} aria-label="Toggle theme" title="Toggle theme">{theme === 'dark' ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}</button>
            <button type="button" className="tt-icon-button tt-desktop-only" onClick={openRestoreModal} aria-label="Restore backup" title="Restore backup"><RefreshCw aria-hidden="true" /></button>
            <button type="button" className="tt-icon-button tt-desktop-only" onClick={() => handleTabChange('profile')} aria-label="My account" title="My account"><UserRound aria-hidden="true" /></button>
            <button ref={menuTriggerRef} type="button" className={clsx('tt-icon-button tt-menu-trigger', isMenuOpen && 'is-open')} onClick={toggleMenu} aria-label="Menu" aria-expanded={isMenuOpen} aria-controls="tt-phone-menu">{isMenuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}</button>
          </div>
        </div>
        <nav className="tt-tabs" aria-label="Trip navigation">
          {desktopTabs.map((tab, index) => (
            <button key={tab.id} type="button" className={clsx('tt-tab', activeTab === tab.id && 'is-active')} aria-current={activeTab === tab.id ? 'page' : undefined} onClick={() => handleTabChange(tab.id)}>
              <small>{String(index + 1).padStart(2, '0')}</small>{tab.label}
            </button>
          ))}
          <div className="tt-tabs-end">
            {!isCompactNav && assistants}
            <button type="button" className={clsx('tt-tab', activeTab === 'settings' && 'is-active')} aria-current={activeTab === 'settings' ? 'page' : undefined} onClick={() => handleTabChange('settings')}>
              <Settings className="w-4 h-4" aria-hidden="true" />Settings
            </button>
          </div>
        </nav>
      </header>

      {activeTab === 'itinerary' && <JourneyContextBar itinerary={displayItinerary} />}
      {isHomeHeroEditing && (
        <form className="tt-trip-editor" onSubmit={(event) => { event.preventDefault(); saveHomeHero(); }} aria-label="Edit trip details">
          <div><h2>Trip details</h2><p>The name on the front of the timetable, and a line of notes.</p></div>
          <label>Trip name<input autoFocus required value={heroDraft.headline} onChange={(event) => setHeroDraft(draft => ({ ...draft, headline: event.target.value }))} /></label>
          <label>Trip notes<textarea rows={3} value={heroDraft.description} onChange={(event) => setHeroDraft(draft => ({ ...draft, description: event.target.value }))} /></label>
          <div className="tt-editor-actions"><button type="button" className="tt-button" onClick={() => setIsHomeHeroEditing(false)}>Cancel</button><button type="submit" className="tt-button is-primary"><Save aria-hidden="true" /> Save details</button></div>
        </form>
      )}

      <main id="main-content" data-adaptive-handbook-content="true" className="tt-main">
        {/* Switching sections is instant: the new section fades in without
            waiting for the old one to animate out. */}
          <div key={activeTab} className="tt-tab-panel">
            {activeTab === 'itinerary' && (
              <ItineraryView 
                itinerary={customItinerary || activeItinerary} 
                onItineraryChange={handleItineraryChange}
                // Adding a destination changes the shape of the trip, so the
                // day header hands that decision to the settings screen that
                // already owns it rather than answering it in a dropdown.
                onOpenTripSettings={() => setActiveTab('settings')}
                onDayOpenChange={setIsDayOpen}
                onNavigate={(destination) => handleTabChange(destination)}
                rememberOpenDay
                planChanges={!isDemoUser && !isLocalTestUser && user
                  ? { tripId: activeItineraryId, tripName: displayItinerary.name }
                  : undefined}
              />
            )}
            {activeTab === 'maps' && <Maps itinerary={customItinerary || activeItinerary} onItineraryChange={handleItineraryChange} />}
            {activeTab === 'draft' && (
              <Draft
                itinerary={customItinerary || activeItinerary}
                onItineraryChange={handleItineraryChange}
              />
            )}
            {activeTab === 'budget' && <Budget itinerary={customItinerary || activeItinerary} />}
            {activeTab === 'checklist' && <Checklist itineraryId={activeItineraryId} />}
            {activeTab === 'documents' && <Documents itineraryId={activeItineraryId} />}
            {activeTab === 'photos' && <PhotoWall itinerary={customItinerary || activeItinerary} />}
            {activeTab === 'settings' && (
              <AppSettingsPanel
                showPets={showPets}
                onTogglePets={togglePets}
                itinerary={customItinerary || activeItinerary}
                onItineraryChange={handleItineraryChange}
              />
            )}
            {activeTab === 'profile' && <ProfilePanel />}
          </div>
      </main>

      <AnimatePresence>
        {showRestoreModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="tt-restore"
            data-lenis-prevent
          >
            <button type="button" className="tt-restore-backdrop" aria-label="Close restore" onClick={() => setShowRestoreModal(false)} />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="tt-restore-title"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
              className="tt-restore-dialog"
            >
              <header className="tt-restore-head">
                <div>
                  <h3 id="tt-restore-title">Restore a backup</h3>
                  <p>Pick what to bring back. Nothing changes until you confirm.</p>
                </div>
                <button type="button" className="tt-icon-button" aria-label="Close" onClick={() => setShowRestoreModal(false)}>
                  <X aria-hidden="true" />
                </button>
              </header>

              <div className="tt-restore-body">
                <section className="tt-restore-section" aria-labelledby="tt-restore-device">
                  <h4 id="tt-restore-device">On this device</h4>
                  <ul className="tt-restore-list">
                    {restorePreview.map((item) => (
                      <li key={item.id}>
                        <label className={clsx('tt-restore-item', !item.hasBackup && 'is-unavailable')}>
                          <input
                            type="checkbox"
                            checked={selectedRestoreIds.includes(item.id)}
                            disabled={!item.hasBackup}
                            onChange={() => toggleRestoreItem(item.id)}
                          />
                          <span className="tt-restore-item-text">
                            <strong>{item.label}</strong>
                            <small>
                              Now: {item.primarySummary} · Backup: {item.backupSummary}
                              {item.historyCount > 0 ? ` · ${item.historyCount} earlier` : ''}
                            </small>
                          </span>
                          <span className={clsx('tt-restore-state', item.hasBackup && item.changed && 'is-changed')}>
                            {!item.hasBackup ? 'No backup' : item.changed ? 'Differs' : 'Same'}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                  <label className="tt-restore-option">
                    <input
                      type="checkbox"
                      checked={restorePushCloud}
                      onChange={(e) => setRestorePushCloud(e.target.checked)}
                    />
                    <span>Also send what is restored to the cloud, so your other devices get it too</span>
                  </label>
                </section>

                <section className="tt-restore-section" aria-labelledby="tt-restore-cloud">
                  <h4 id="tt-restore-cloud">Cloud versions</h4>
                  <select
                    value={selectedCloudBackupId}
                    onChange={(e) => setSelectedCloudBackupId(e.target.value)}
                    disabled={isCloudBackupsLoading || cloudBackups.length === 0}
                    className="editorial-input is-compact"
                    aria-label="Cloud backup version"
                  >
                    {cloudBackups.length === 0 ? (
                      <option value="">No cloud backups yet</option>
                    ) : (
                      cloudBackups.map((version) => (
                        <option key={version.id} value={version.id}>
                          {new Date(version.createdAt).toLocaleString()} · {version.summaryText}
                        </option>
                      ))
                    )}
                  </select>
                  <div className="tt-restore-actions">
                    <button
                      type="button"
                      className="tt-button is-small"
                      onClick={handleCloudBackupNow}
                      disabled={isCloudBackupSaving || isCloudBackupRestoring || isRestoring}
                    >
                      {isCloudBackupSaving ? 'Backing up…' : 'Back up now'}
                    </button>
                    <button
                      type="button"
                      className="tt-button is-small"
                      onClick={handleRestoreCloudBackup}
                      disabled={!selectedCloudBackupId || isCloudBackupRestoring || isCloudBackupsLoading || isRestoring}
                    >
                      {isCloudBackupRestoring ? 'Restoring…' : 'Restore this version'}
                    </button>
                  </div>
                </section>
              </div>

              <footer className="tt-restore-foot">
                <button
                  type="button"
                  className="tt-button is-quiet"
                  onClick={handleUndoRestore}
                  disabled={!hasRestoreSnapshot || isRestoring}
                >
                  Undo last restore
                </button>
                <button
                  type="button"
                  className="tt-button is-primary"
                  onClick={handleRestoreBackup}
                  disabled={isRestoring || selectedRestoreIds.length === 0}
                >
                  {isRestoring ? 'Restoring…' : selectedRestoreIds.length ? `Restore ${selectedRestoreIds.length} selected` : 'Restore selected'}
                </button>
              </footer>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* The tab bar stays put while the menu is open: the menu only adds to it. */}
      <nav className="tt-mobile-nav" aria-label="Mobile trip navigation">
        {tabsMobileBottom.map(tab => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              className={clsx('tt-mobile-nav-item', active && 'is-active')}
              aria-label={tab.label}
              aria-current={active ? 'page' : undefined}
            >
              <tab.icon aria-hidden="true" strokeWidth={active ? 2.5 : 2} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* The phone menu is a pull-down from the menu button: a floating card
          that grows out of the button it was opened from, over a light dim
          that leaves the page readable. Label first and icon trailing, in two
          groups split by a wide rule, as an iOS menu is set.

          The card animates the whole `transform` string rather than `scale`
          and `y`: framer-motion hands only that to the browser (WAAPI), so
          the spring runs on the compositor and does not stutter while React
          mounts the menu. Its rows then ease in just behind it (CSS). */}
      <AnimatePresence>
        {showPhoneMenu && (
          <div key="phone-menu" className="tt-mobile-menu" data-lenis-prevent>
            <motion.button
              type="button"
              className="tt-mobile-menu-scrim"
              aria-label="Close menu"
              tabIndex={-1}
              onClick={() => setIsMenuOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.24, ease: 'easeOut' }}
            />
            <motion.nav
              ref={menuPanelRef}
              id="tt-phone-menu"
              className="tt-mobile-menu-panel"
              aria-label="More"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-6px) scale(0.84)' }}
              animate={reduceMotion ? { opacity: 1 } : { opacity: 1, transform: 'translateY(0px) scale(1)' }}
              exit={reduceMotion
                ? { opacity: 0, transition: { duration: 0 } }
                : { opacity: 0, transform: 'translateY(-4px) scale(0.92)', transition: { duration: 0.18, ease: [0.4, 0, 0.6, 1] } }}
              transition={reduceMotion
                ? { duration: 0 }
                : {
                    transform: { type: 'spring', visualDuration: 0.36, bounce: 0.12 },
                    opacity: { duration: 0.22, ease: [0.2, 0.8, 0.2, 1] },
                  }}
              onBlur={(event) => {
                // Tabbing out of the menu closes it, as tapping outside does.
                const next = event.relatedTarget as Node | null;
                if (next && !event.currentTarget.contains(next)) setIsMenuOpen(false);
              }}
            >
              <header className="tt-mobile-menu-head" style={menuStagger(0)}>
                <span>Now planning</span>
                <strong>{displayItinerary.name || 'Your trip'}</strong>
              </header>
              <div className="tt-mobile-menu-group">
                {tabsMobileMenu.map((tab, index) => (
                  <button
                    key={tab.id}
                    type="button"
                    className={clsx('tt-mobile-menu-row', activeTab === tab.id && 'is-active')}
                    style={menuStagger(1 + index)}
                    aria-current={activeTab === tab.id ? 'page' : undefined}
                    onClick={() => {
                      handleTabChange(tab.id);
                      setIsMenuOpen(false);
                    }}
                  >
                    <span>{tab.label}</span>
                    <tab.icon aria-hidden="true" />
                  </button>
                ))}
              </div>
              <div className="tt-mobile-menu-group">
                {!isDemoUser && (
                  <button type="button" className="tt-mobile-menu-row" style={menuStagger(tripRowsStart - 1)} onClick={() => { setIsMenuOpen(false); leaveTrip(); }}>
                    <span>All trips</span><LayoutDashboard aria-hidden="true" />
                  </button>
                )}
                <button type="button" className="tt-mobile-menu-row" style={menuStagger(tripRowsStart)} onClick={() => { setIsMenuOpen(false); beginHomeHeroEditing(); }}>
                  <span>Edit trip details</span><PencilLine aria-hidden="true" />
                </button>
                <button type="button" className="tt-mobile-menu-row" style={menuStagger(tripRowsStart + 1)} onClick={() => { openRestoreModal(); setIsMenuOpen(false); }}>
                  <span>Restore backup</span><RefreshCw aria-hidden="true" />
                </button>
              </div>
            </motion.nav>
          </div>
        )}
      </AnimatePresence>
    </div>
    </TripIntelligenceUiProvider>
  );
}

export default App;
