import { useState, useEffect, useRef, useMemo, lazy, Suspense } from 'react';
import { itineraries } from './data';
import type { Itinerary, DayPhoto, Activity, ActivityType, DayPlan } from './data';
import { ItineraryView } from './components/ItineraryView';
import { TripDashboard } from './components/TripDashboard';
import { InstallPrompt } from './components/InstallPrompt';
import { WelcomeScreen } from './components/WelcomeScreen';
import { ReloadPrompt } from './components/ReloadPrompt';
import { Map, BookOpen, Calendar, Wallet, Menu, X, CheckSquare, Moon, Sun, RefreshCw, FileText, Image as ImageIcon, LogOut, LayoutDashboard, UserRound, Save, Settings as SettingsIcon } from 'lucide-react';
import { motion, AnimatePresence, animate } from 'framer-motion';
import { clsx } from 'clsx';
import { useTheme } from './contexts/ThemeContext';
import { hasAuthCallbackUrl, useAuth } from './contexts/AuthContext';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { loadFromStorage, saveToStorage, writeRawToStorage, getRestorePreview, restoreSelectedTripData, createRestoreSnapshot, restoreLastSnapshot } from './lib/storageResilience';
import type { RestoreDatasetId, RestoreDatasetPreview } from './lib/storageResilience';
import { getAllPhotosForItinerary, restorePhotosForItinerary } from './lib/photoStorage';
import { Marquee } from './components/ui/Marquee';
import { hapticMedium } from './lib/haptics';
import { usePullToRefresh } from './hooks/usePullToRefresh';
import cqCdHero from './assets/6-DayIn-DepthPureTourofChongqingChengdu.jpg';
import { AccentText } from './components/ui/AccentText';
import { EDITION, isPrivateEdition } from './edition';
import { BLANK_TRIP_DESCRIPTION, coverPlacesOf, currentDescription, PLAN_FORM_ID, sanitizeTripPlaces, stripWords, tripDescription, tripPlaces } from './lib/trips';
import { tripMoment, tripWhen } from './lib/tripCalendar';
import { usePlacePhoto } from './hooks/usePlacePhoto';
import { countryName } from './lib/countries';
import { forgetCover, isCoverAddress } from './lib/coverPhoto';
import { CoverMenu } from './components/CoverMenu';

// The sample trip in Demo Mode, and the one trip the private edition opens.
// Each tab's code loads the first time it's opened, so the trip itself shows sooner.
const Draft = lazy(() => import('./components/Handbook').then((module) => ({ default: module.Draft })));
const Budget = lazy(() => import('./components/Budget').then((module) => ({ default: module.Budget })));
const Maps = lazy(() => import('./components/Maps').then((module) => ({ default: module.Maps })));
const Checklist = lazy(() => import('./components/Checklist').then((module) => ({ default: module.Checklist })));
const Documents = lazy(() => import('./components/Documents').then((module) => ({ default: module.Documents })));
const PhotoWall = lazy(() => import('./components/PhotoWall').then((module) => ({ default: module.PhotoWall })));
const ProfilePanel = lazy(() => import('./components/ProfilePanel').then((module) => ({ default: module.ProfilePanel })));
const SettingsPage = lazy(() => import('./components/SettingsPage').then((module) => ({ default: module.SettingsPage })));
const Auth = lazy(() => import('./components/Auth').then((module) => ({ default: module.Auth })));
const PasswordResetScreen = lazy(() => import('./components/PasswordResetScreen').then((module) => ({ default: module.PasswordResetScreen })));
const Pets = lazy(() => import('./components/Pets').then((module) => ({ default: module.Pets })));

/** Shown for the moment a tab's code is loading. */
const TabLoading = () => (
  <div className="flex justify-center py-24" role="status" aria-label="Loading">
    <div className="w-7 h-7 rounded-full border-[3px] animate-spin" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--accent)' }} />
  </div>
);

const SHARED_TRIP_ID = EDITION.sharedTripId;

const heroImages: Record<string, string> = {
  'cq-cd': cqCdHero
};

/** Eyebrows that came with a template rather than from the travellers; the trip's own dates and places show instead. */
const TEMPLATE_EYEBROWS = ['A personalized travel starter', 'A generic trip guide'];
/** The cover caption new trips start with, replaced by the trip's places until someone writes their own. */
const TEMPLATE_COVER_LABELS = ['Custom cover'];
/** What the cover says with no photo; older trips saved a longer line that is shown as this too. */
const NO_COVER_TEXT = 'No cover photo yet';
const coverText = (text: string | undefined) => (!text || text === 'Add a cover when your story takes shape.' ? NO_COVER_TEXT : text);

/** The app's name in the browser tab and on the home screen. */
const APP_NAME = EDITION.appName;

/** The private edition remembers the trip last opened on this device. */
const LAST_TRIP_KEY = 'private-last-trip';

/** Where the private edition keeps a trip on this device. */
const privateTripKey = (tripId: string) => `itinerary-demo-${tripId}`;

const readPrivateTrip = (tripId: string): Itinerary | null => {
  try {
    const stored = JSON.parse(localStorage.getItem(privateTripKey(tripId)) || 'null') as Itinerary | null;
    return stored && Array.isArray(stored.days) ? stored : itineraries.find((trip) => trip.id === tripId) ?? null;
  } catch {
    return null;
  }
};

/**
 * The trip the private edition opens into: one happening today, else the
 * last one opened, else the shared trip.
 */
const privateOpeningTripId = (): string => {
  let listed: string[] = [];
  try {
    const registry = JSON.parse(localStorage.getItem('trip-registry-demo-user') || '[]') as { id?: unknown }[];
    listed = Array.isArray(registry) ? registry.map((trip) => trip.id).filter((id): id is string => typeof id === 'string') : [];
  } catch {
    listed = [];
  }
  const known = [SHARED_TRIP_ID, ...listed];
  const happeningNow = known.find((id) => {
    const trip = readPrivateTrip(id);
    return trip ? tripMoment(trip).phase === 'during' : false;
  });
  if (happeningNow) return happeningNow;
  const last = localStorage.getItem(LAST_TRIP_KEY);
  return last && known.includes(last) ? last : SHARED_TRIP_ID;
};

// Regular accounts start from a genuinely blank handbook. Demo Mode alone
// receives the rich sample itinerary from data.ts.
const emptyItinerary: Itinerary = {
  id: 'pending-trip',
  name: 'New Trip',
  cities: [],
  description: BLANK_TRIP_DESCRIPTION,
  marqueeItems: [],
  heroEyebrow: 'A personalized travel starter',
  primaryButtonLabel: 'Open the itinerary',
  primaryButtonTab: 'itinerary',
  secondaryButtonLabel: 'See the map',
  secondaryButtonTab: 'maps',
  coverHeadline: NO_COVER_TEXT,
  coverLabel: 'Custom cover',
  coverYear: String(new Date().getFullYear()),
  heroDayBadge: '0',
  days: [],
};

const VALID_HOME_TABS = ['itinerary', 'maps', 'draft', 'budget', 'checklist', 'documents', 'photos', 'profile'] as const;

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

const VALID_ACTIVITY_TYPES: ActivityType[] = ['food', 'sight', 'culture', 'walk', 'nature', 'travel', 'flight', 'cafe', 'shop', 'nightlife', 'other'];

const normalizeStoredTime = (value: unknown, fallback = '09:00') => {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return fallback;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (Number.isNaN(hours) || Number.isNaN(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return fallback;
  }
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
};

const sanitizeActivity = (value: unknown, fallback: Activity): Activity => {
  const source = value && typeof value === 'object' ? value as Partial<Activity> : {};
  const type = typeof source.type === 'string' && VALID_ACTIVITY_TYPES.includes(source.type as ActivityType)
    ? source.type as ActivityType
    : fallback.type;
  const coordinates = Array.isArray(source.coordinates)
    && source.coordinates.length === 2
    && source.coordinates.every((coord) => typeof coord === 'number' && Number.isFinite(coord))
      ? [source.coordinates[0], source.coordinates[1]] as [number, number]
      : undefined;
  const rating = typeof source.rating === 'number' && Number.isFinite(source.rating)
    ? Math.max(0, Math.min(10, Math.round(source.rating)))
    : undefined;
  const moodVotes = source.moodVotes && typeof source.moodVotes === 'object'
    ? {
        ahhao: source.moodVotes.ahhao,
        belle: source.moodVotes.belle,
        comment: typeof source.moodVotes.comment === 'string' && source.moodVotes.comment.trim() ? source.moodVotes.comment.trim() : undefined,
        commentBy: source.moodVotes.commentBy,
      }
    : undefined;
  const voiceNote = source.voiceNote
    && typeof source.voiceNote === 'object'
    && typeof source.voiceNote.dataUrl === 'string'
    && source.voiceNote.dataUrl
    && typeof source.voiceNote.durationSec === 'number'
    && Number.isFinite(source.voiceNote.durationSec)
    && typeof source.voiceNote.createdAt === 'string'
      ? {
          dataUrl: source.voiceNote.dataUrl,
          durationSec: Math.max(1, Math.min(300, Math.round(source.voiceNote.durationSec))),
          createdAt: source.voiceNote.createdAt,
        }
      : undefined;

  return {
    time: normalizeStoredTime(source.time, fallback.time),
    name: typeof source.name === 'string' && source.name.trim() ? source.name.trim() : fallback.name,
    description: typeof source.description === 'string' ? source.description : fallback.description,
    type,
    location: typeof source.location === 'string' ? source.location : undefined,
    ...(typeof source.place === 'string' && source.place.trim() ? { place: source.place.trim() } : {}),
    cost: typeof source.cost === 'string' ? source.cost : undefined,
    rating,
    coordinates,
    moodVotes,
    voiceNote,
  };
};

const sanitizeDay = (value: unknown, givenFallback: DayPlan | undefined, index: number): DayPlan => {
  const source = value && typeof value === 'object' ? value as Partial<DayPlan> : {};
  // A trip that started blank has no built-in days to fall back on.
  const fallback: DayPlan = givenFallback ?? { day: index + 1, date: '', city: '', title: `Day ${index + 1}`, activities: [] };
  const activityFallbacks = fallback.activities.length > 0
    ? fallback.activities
    : [{ time: '09:00', name: 'Untitled activity', description: '', type: 'other' as ActivityType }];
  // A day with nothing planned yet stays empty; only a missing list falls back.
  const sourceActivities = Array.isArray(source.activities) ? source.activities : fallback.activities;

  return {
    day: index + 1,
    // An empty date means "not decided yet", not "use the built-in one".
    date: typeof source.date === 'string' ? source.date : fallback.date,
    city: typeof source.city === 'string' && source.city.trim() ? source.city : fallback.city,
    ...(typeof source.country === 'string' && /^[A-Z]{2}$/.test(source.country) ? { country: source.country } : {}),
    title: typeof source.title === 'string' && source.title.trim() ? source.title : fallback.title,
    activities: sourceActivities.map((activity, activityIndex) =>
      sanitizeActivity(activity, activityFallbacks[activityIndex] || activityFallbacks[activityFallbacks.length - 1])
    ),
    photos: Array.isArray(source.photos) ? source.photos : fallback.photos,
  };
};

const sanitizeItinerary = (value: unknown, fallback: Itinerary): Itinerary => {
  const source = value && typeof value === 'object' ? value as Partial<Itinerary> : {};
  const sourceDays = Array.isArray(source.days) && source.days.length > 0 ? source.days : fallback.days;
  const sanitizedDays = sourceDays.map((day, index) => sanitizeDay(day, fallback.days[index] || fallback.days[fallback.days.length - 1], index));
  const sanitizedCities = Array.isArray(source.cities)
    ? source.cities.filter((city): city is string => typeof city === 'string' && city.trim().length > 0)
    : [];
  const sanitizedMarqueeItems = Array.isArray(source.marqueeItems)
    ? Array.from(new Set(source.marqueeItems.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).map((item) => item.trim())))
    : undefined;
  const primaryButtonTab = typeof source.primaryButtonTab === 'string' && VALID_HOME_TABS.includes(source.primaryButtonTab as typeof VALID_HOME_TABS[number])
    ? source.primaryButtonTab as typeof VALID_HOME_TABS[number]
    : fallback.primaryButtonTab || 'itinerary';
  const secondaryButtonTab = typeof source.secondaryButtonTab === 'string' && VALID_HOME_TABS.includes(source.secondaryButtonTab as typeof VALID_HOME_TABS[number])
    ? source.secondaryButtonTab as typeof VALID_HOME_TABS[number]
    : fallback.secondaryButtonTab || 'maps';

  return {
    id: fallback.id,
    name: typeof source.name === 'string' && source.name.trim() ? source.name : fallback.name,
    description: typeof source.description === 'string' && source.description.trim() ? currentDescription(source.description) : fallback.description,
    // The old "field guide" headline came with the app, not from the travellers; the trip's name shows instead.
    heroHeadline: typeof source.heroHeadline === 'string' && source.heroHeadline.trim() && !source.heroHeadline.includes('field guide') ? source.heroHeadline : fallback.heroHeadline,
    ...sanitizeTripPlaces(source, fallback),
    marqueeItems: sanitizedMarqueeItems ?? fallback.marqueeItems ?? [],
    heroEyebrow: typeof source.heroEyebrow === 'string' && source.heroEyebrow.trim() ? source.heroEyebrow.trim() : (fallback.heroEyebrow || 'A personalized travel starter'),
    primaryButtonLabel: typeof source.primaryButtonLabel === 'string' && source.primaryButtonLabel.trim() ? source.primaryButtonLabel.trim() : (fallback.primaryButtonLabel || 'Open the itinerary'),
    primaryButtonTab,
    secondaryButtonLabel: typeof source.secondaryButtonLabel === 'string' && source.secondaryButtonLabel.trim() ? source.secondaryButtonLabel.trim() : (fallback.secondaryButtonLabel || 'See the map'),
    secondaryButtonTab,
    coverHeadline: typeof source.coverHeadline === 'string' && source.coverHeadline.trim() ? source.coverHeadline.trim() : (fallback.coverHeadline || NO_COVER_TEXT),
    // Only the travellers choose a cover: a trip without one keeps the automatic photo.
    ...(isCoverAddress(source.coverPhoto) ? { coverPhoto: source.coverPhoto } : {}),
    coverLabel: typeof source.coverLabel === 'string' && source.coverLabel.trim() ? source.coverLabel.trim() : (fallback.coverLabel || 'Custom cover'),
    coverYear: typeof source.coverYear === 'string' && source.coverYear.trim() ? source.coverYear.trim() : (fallback.coverYear || String(new Date().getFullYear())),
    heroDayBadge: typeof source.heroDayBadge === 'string' && source.heroDayBadge.trim() ? source.heroDayBadge.trim() : (fallback.heroDayBadge || String(sanitizedDays.length)),
    ...(typeof source.startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(source.startDate) ? { startDate: source.startDate } : {}),
    cities: sanitizedCities.length > 0 ? Array.from(new Set(sanitizedCities)) : Array.from(new Set(sanitizedDays.map((day) => day.city).filter(Boolean))),
    days: sanitizedDays,
  };
};

function App() {
  const {
    user,
    isLoading,
    isDemoUser,
    isLocalTestUser,
    needsMfaVerification,
    mfaStatusReady,
    isPasswordRecovery,
    signInDemo,
    signOut,
  } = useAuth();
  // The demo of the open edition shows only the sample trip; the private
  // edition and accounts keep a list of trips.
  const hasTripList = !isDemoUser || isPrivateEdition;
  const openingTripId = () => (isDemoUser ? (isPrivateEdition ? privateOpeningTripId() : SHARED_TRIP_ID) : null);
  const [selectedTripId, setSelectedTripId] = useState<string | null>(openingTripId);
  const activeItineraryId = hasTripList ? (selectedTripId ?? 'pending-trip') : SHARED_TRIP_ID;
  const [activeTab, setActiveTab] = useState<'itinerary' | 'draft' | 'budget' | 'maps' | 'checklist' | 'documents' | 'photos' | 'profile' | 'settings'>('itinerary');
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showWelcome, setShowWelcome] = useState(() => !localStorage.getItem('hasVisited'));
  const [showPets, setShowPets] = useState(() => {
    const stored = localStorage.getItem('showPets');
    return stored !== null ? stored === 'true' : true;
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
    eyebrow: '', headline: '', heroHeadline: '', description: '', marqueeItems: [] as string[],
    primaryLabel: '', primaryTab: 'itinerary' as typeof activeTab,
    secondaryLabel: '', secondaryTab: 'maps' as typeof activeTab,
    coverHeadline: '', coverLabel: '', coverYear: '', dayBadge: '',
  });

  const { theme, toggleTheme } = useTheme();


  // The private edition has no sign-in. Past the passcode and the welcome
  // page, it opens the shared trip, kept on this device.
  useEffect(() => {
    if (isPrivateEdition && !isLoading && !user && !showWelcome) signInDemo();
  }, [isLoading, user, showWelcome, signInDemo]);

  const handleStart = () => {
    setShowWelcome(false);
    localStorage.setItem('hasVisited', 'true');
  };

  const togglePets = () => {
    setShowPets(prev => {
      const next = !prev;
      localStorage.setItem('showPets', next.toString());
      return next;
    });
  };

  const [customItinerary, setCustomItinerary] = useState<Itinerary | null>(null);

  // Whoever is signed in decides which trip opens. Settled while rendering,
  // so there is never a moment with no trip chosen.
  const signedInAs = `${user?.id ?? ''}|${isDemoUser}`;
  const [tripsChosenFor, setTripsChosenFor] = useState(signedInAs);
  if (tripsChosenFor !== signedInAs) {
    setTripsChosenFor(signedInAs);
    setSelectedTripId(openingTripId());
    setCustomItinerary(null);
  }
  const itinerarySyncReadyRef = useRef(false);
  const hasLocalItineraryRef = useRef(false);
  const remoteItineraryLoadedRef = useRef(false);

  // The sample trips in data.ts belong to the demo and the private edition;
  // every other trip starts blank.
  const builtInItinerary = isDemoUser ? itineraries.find((i) => i.id === activeItineraryId) : undefined;
  const activeItinerary = useMemo(
    () => builtInItinerary ?? { ...emptyItinerary, id: activeItineraryId },
    [builtInItinerary, activeItineraryId],
  );
  const displayItinerary = customItinerary || activeItinerary;

  // The cover the travellers chose; else the photo the trip came with; else
  // one of its first place, else of its main country.
  const ownCover = displayItinerary.coverPhoto;
  const builtInCover = heroImages[activeItineraryId];
  const coverPlaces = ownCover || builtInCover ? [] : coverPlacesOf(displayItinerary);
  const placeCover = usePlacePhoto(coverPlaces);
  const cover = ownCover
    ? { src: ownCover, alt: `${displayItinerary.name || 'Trip'} cover`, credit: null }
    : builtInCover
      ? { src: builtInCover, alt: displayItinerary.cities.join(' & '), credit: null }
      : placeCover
        ? { src: placeCover.url, alt: placeCover.title, credit: placeCover.page }
        : null;

  /** "Dec 8 – 14, 2026 · Japan · South Korea": when and where, for the top of the home page. */
  const tripLine = (() => {
    const { home, destinations } = tripPlaces(displayItinerary);
    const away = destinations.filter((code) => code !== home);
    const where = (away.length ? away : [home]).map(countryName).join(' · ');
    return [tripWhen(displayItinerary)?.label, where].filter(Boolean).join(' · ');
  })();
  const heroEyebrow = !displayItinerary.heroEyebrow || TEMPLATE_EYEBROWS.includes(displayItinerary.heroEyebrow)
    ? tripLine
    : displayItinerary.heroEyebrow;
  const coverCaption = !displayItinerary.coverLabel || TEMPLATE_COVER_LABELS.includes(displayItinerary.coverLabel)
    ? Array.from(new Set(displayItinerary.days.map((day) => day.city.trim()).filter(Boolean))).slice(0, 3).join(' · ') || displayItinerary.cities.slice(0, 3).join(' · ')
    : displayItinerary.coverLabel;

  useEffect(() => {
    document.title = selectedTripId && displayItinerary.name ? `${displayItinerary.name} · ${APP_NAME}` : APP_NAME;
  }, [selectedTripId, displayItinerary.name]);

  const tripStorageKey = (tripId: string) => (isDemoUser ? privateTripKey(tripId) : `itinerary-${user?.id ?? 'account'}-${tripId}`);
  const itineraryStorageKey = tripStorageKey(activeItineraryId);
  const handleItineraryChange = (nextItinerary: Itinerary) => {
    setCustomItinerary(sanitizeItinerary(nextItinerary, activeItinerary));
  };

  /** Sets the trip's own cover, or goes back to the automatic one with null. */
  const changeCover = (next: string | null) => {
    const previous = displayItinerary.coverPhoto;
    if ((previous ?? null) === next) return;
    handleItineraryChange({ ...displayItinerary, coverPhoto: next ?? undefined });
    forgetCover(previous);
  };

  const commitHeroText = (field: keyof Itinerary, value: string) => {
    if (!isHomeHeroEditing) return;
    const draftField = field === 'name' ? 'headline' : field === 'heroHeadline' ? 'heroHeadline' : field === 'heroEyebrow' ? 'eyebrow' : field === 'coverHeadline' ? 'coverHeadline' : field === 'coverLabel' ? 'coverLabel' : field === 'coverYear' ? 'coverYear' : field === 'heroDayBadge' ? 'dayBadge' : field === 'description' ? 'description' : field === 'primaryButtonLabel' ? 'primaryLabel' : field === 'secondaryButtonLabel' ? 'secondaryLabel' : null;
    if (draftField) setHeroDraft((draft) => ({ ...draft, [draftField]: value }));
  };

  const commitMarqueeItem = (index: number, value: string) => {
    if (!isHomeHeroEditing) return;
    const items = [...heroDraft.marqueeItems];
    items[index] = value.trim() || items[index];
    setHeroDraft((draft) => ({ ...draft, marqueeItems: items }));
  };

  const beginHomeHeroEditing = () => {
    setHeroDraft({
      eyebrow: displayItinerary.heroEyebrow || 'A personalized travel starter',
      headline: displayItinerary.name,
      heroHeadline: displayItinerary.heroHeadline || '',
      description: displayItinerary.description,
      marqueeItems: stripWords(displayItinerary),
      primaryLabel: displayItinerary.primaryButtonLabel || 'Open the itinerary',
      primaryTab: displayItinerary.primaryButtonTab || 'itinerary',
      secondaryLabel: displayItinerary.secondaryButtonLabel || 'See the map',
      secondaryTab: displayItinerary.secondaryButtonTab || 'maps',
      coverHeadline: displayItinerary.coverHeadline || NO_COVER_TEXT,
      coverLabel: displayItinerary.coverLabel || 'Custom cover',
      coverYear: displayItinerary.coverYear || String(new Date().getFullYear()),
      dayBadge: String(displayItinerary.days.length),
    });
    setIsHomeHeroEditing(true);
    setActiveTab('itinerary');
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 0);
  };

  const saveHomeHero = () => {
    const next = sanitizeItinerary({
      ...displayItinerary,
      name: heroDraft.headline,
      heroHeadline: heroDraft.heroHeadline,
      description: heroDraft.description,
      marqueeItems: heroDraft.marqueeItems,
      heroEyebrow: heroDraft.eyebrow,
      primaryButtonLabel: heroDraft.primaryLabel,
      primaryButtonTab: heroDraft.primaryTab,
      secondaryButtonLabel: heroDraft.secondaryLabel,
      secondaryButtonTab: heroDraft.secondaryTab,
      coverHeadline: heroDraft.coverHeadline,
      coverLabel: heroDraft.coverLabel,
      coverYear: heroDraft.coverYear,
      heroDayBadge: heroDraft.dayBadge,
    }, activeItinerary);
    handleItineraryChange(next);
    setIsHomeHeroEditing(false);
  };


  /**
   * Takes people down to the form a trip with no days starts from, which is
   * otherwise out of sight below the home page's banner, and shows them it.
   */
  const goToPlanForm = () => {
    setActiveTab('itinerary');
    let tries = 0;
    const reach = () => {
      const form = document.getElementById(PLAN_FORM_ID);
      // The itinerary may still be loading.
      if (!form) {
        tries += 1;
        if (tries < 40) window.setTimeout(reach, 100);
        return;
      }
      const header = document.querySelector('header');
      const top = Math.max(0, form.getBoundingClientRect().top + window.scrollY - (header?.getBoundingClientRect().height ?? 0) - 16);
      const lenis = (window as unknown as { __lenis?: { scrollTo: (y: number, o?: object) => void } }).__lenis;
      if (lenis && typeof lenis.scrollTo === 'function') lenis.scrollTo(top, { duration: 1, easing: (t: number) => 1 - Math.pow(1 - t, 4) });
      else window.scrollTo({ top, behavior: 'smooth' });
      // A glow once it's in view, so it's clear this is the place to start.
      form.animate(
        [
          { boxShadow: '0 0 0 0 color-mix(in srgb, var(--accent) 45%, transparent)' },
          { boxShadow: '0 0 0 16px color-mix(in srgb, var(--accent) 0%, transparent)' },
        ],
        { duration: 1100, delay: 700, iterations: 2, easing: 'ease-out' },
      );
      // With a mouse, start them typing; on a phone the keyboard would cover the form.
      if (window.matchMedia('(pointer: fine)').matches) {
        window.setTimeout(() => form.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true }), 900);
      }
    };
    window.setTimeout(reach, 300);
  };

  const handleOpenTrip = (trip: Itinerary) => {
    setSelectedTripId(trip.id);
    setCustomItinerary(trip);
    if (isPrivateEdition) localStorage.setItem(LAST_TRIP_KEY, trip.id);
    // A new trip starts by saying where it goes.
    if (trip.days.length === 0) goToPlanForm();
  };

  // Scroll-driven motion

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
        const sanitized = sanitizeItinerary(data.data, activeItinerary);
        setCustomItinerary(sanitized);
        saveToStorage(itineraryStorageKey, sanitized);
      }
    },
  });

  useEffect(() => {
    itinerarySyncReadyRef.current = false;
    remoteItineraryLoadedRef.current = false;
    hasLocalItineraryRef.current = false;
    const storageKey = itineraryStorageKey;
    try {
      const recovered = loadFromStorage<Itinerary>(storageKey);
      if (recovered) {
        setCustomItinerary(sanitizeItinerary(recovered, activeItinerary));
        hasLocalItineraryRef.current = true;
      } else if (isDemoUser) {
        // Keep edits made before account-scoped storage was introduced.
        const legacyDemoData = loadFromStorage<Itinerary>(`itinerary-${activeItineraryId}`);
        if (legacyDemoData) {
          setCustomItinerary(sanitizeItinerary(legacyDemoData, activeItinerary));
          hasLocalItineraryRef.current = true;
        } else {
          setCustomItinerary(activeItinerary);
        }
      } else {
        setCustomItinerary(activeItinerary);
      }
    } catch (e) {
      console.error("Failed to load itinerary", e);
      setCustomItinerary(activeItinerary);
    }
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
        const sanitized = sanitizeItinerary(data.data, activeItinerary);
        setCustomItinerary(sanitized);
        hasLocalItineraryRef.current = true;
        saveToStorage(itineraryStorageKey, sanitized);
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
          const sanitized = sanitizeItinerary(nextData, activeItinerary);
          hasLocalItineraryRef.current = true;
          setCustomItinerary((prev) => {
            if (prev && JSON.stringify(prev) === JSON.stringify(sanitized)) return prev;
            saveToStorage(itineraryStorageKey, sanitized);
            return sanitized;
          });
        }
      )
      .subscribe();

    return () => {
      isMounted = false;
      channel.unsubscribe();
    };
  }, [activeItineraryId, activeItinerary, isDemoUser, itineraryStorageKey, user, selectedTripId]);

  useEffect(() => {
    const itineraryToSync = customItinerary;
    if (!itineraryToSync || !itinerarySyncReadyRef.current || !remoteItineraryLoadedRef.current) return;
    // When the trip changes, this runs once with the previous trip still in
    // state; writing it now would file it under the new trip's key.
    if (itineraryToSync.id !== activeItineraryId) return;
    // No trip is open, only the trip list.
    if (!selectedTripId) return;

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
        updated_at: new Date().toISOString(),
      });
      if (registryError) console.error('Error syncing trip registry:', registryError);
    }, 800);

    return () => clearTimeout(timeoutId);
  }, [customItinerary, activeItinerary, activeItineraryId, itineraryStorageKey, isDemoUser, user, selectedTripId]);

  useEffect(() => {
    const key = itineraryStorageKey;
    const onStorage = (event: StorageEvent) => {
      if (event.key !== key || !event.newValue) return;
      try {
        const incoming = sanitizeItinerary(JSON.parse(event.newValue), activeItinerary);
        setCustomItinerary((prev) => {
          if (prev && JSON.stringify(prev) === JSON.stringify(incoming)) return prev;
          return incoming;
        });
      } catch (error) {
        console.error('Failed to sync itinerary from storage', error);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [activeItineraryId, activeItinerary, itineraryStorageKey]);

  const handleTabChange = (newTab: typeof activeTab) => {
    hapticMedium();
    setActiveTab(newTab);
    
    // Defer scroll until React has committed the DOM changes and Framer Motion has begun its mount
    setTimeout(() => {
      const mainContent = document.getElementById('main-content');
      const header = document.querySelector('header');
      const headerHeight = header ? header.getBoundingClientRect().height : 0;
      
      const targetY = mainContent
        ? Math.max(0, mainContent.getBoundingClientRect().top + window.scrollY - headerHeight - 8)
        : 0;
        
      const startY = window.scrollY;
      const distance = Math.abs(targetY - startY);

      if (distance < 2) return;

      const lenis = (window as unknown as { __lenis?: { scrollTo: (y: number, o?: object) => void } }).__lenis;
      
      // Determine how we want to scroll based on current position
      const isNearTop = startY < targetY - 100;

      if (lenis && typeof lenis.scrollTo === 'function') {
        lenis.scrollTo(targetY, { 
          duration: isNearTop ? 0.8 : 0, 
          easing: (t: number) => 1 - Math.pow(1 - t, 4) 
        });
      } else {
        // Detect if the user is on a mobile device
        const isMobile = window.matchMedia('(max-width: 768px)').matches || ('ontouchstart' in window);
        
        if (isNearTop) {
          if (isMobile) {
            // Mobile devices natively handle CSS smooth scrolling beautifully with momentum
            window.scrollTo({
              top: targetY,
              behavior: 'smooth'
            });
          } else {
            // Framer Motion's animate function creates a buttery smooth, 
            // perfectly-eased JS scroll that bypasses the choppy native CSS smooth scrolling on PC browsers.
            animate(startY, targetY, {
              duration: 0.6,
              ease: [0.22, 1, 0.36, 1], // Premium easing curve
              onUpdate: (v) => window.scrollTo(0, v)
            });
          }
        } else {
          // If we are deep in the content, instantly snap to the top of the tab
          window.scrollTo({
            top: targetY,
            behavior: 'instant'
          });
        }
      }
    }, 50); // 50ms delay lets the new tab's DOM render first so heights are accurate
  };

  // The private edition has no account, so it has no profile page either.
  const tabs = ([
    { id: 'itinerary', label: 'Itinerary', icon: Calendar },
    { id: 'maps', label: 'Maps', icon: Map },
    { id: 'draft', label: 'Draft', icon: BookOpen },
    { id: 'budget', label: 'Budget', icon: Wallet },
    { id: 'checklist', label: 'Checklist', icon: CheckSquare },
    { id: 'documents', label: 'Documents', icon: FileText },
    { id: 'photos', label: 'Photo Wall', icon: ImageIcon },
    { id: 'profile', label: 'Profile', icon: UserRound },
  ] as const).filter((tab) => !(isPrivateEdition && tab.id === 'profile'));

  /** Documents only appear in the hamburger Quick Menu on small screens, not the bottom pill. */
  const tabsMobileBottom = tabs.filter((tab) => tab.id !== 'documents' && tab.id !== 'photos' && tab.id !== 'profile');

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

  const openRestoreModal = async () => {
    const preview = await getRestorePreview(activeItineraryId, itineraryStorageKey);
    setRestorePreview(preview);
    // Nothing ticked to start with, so nothing is rolled back by accident.
    setSelectedRestoreIds([]);
    setRestorePushCloud(false);
    setHasRestoreSnapshot(Boolean(localStorage.getItem(`restore-snapshot-${activeItineraryId}`)));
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
          updated_at: new Date().toISOString(),
        });
      }
    }
    if (datasetIds.includes('budget')) {
      const budgetData = loadFromStorage<Record<string, unknown>>(`budget-${activeItineraryId}`);
      if (budgetData) {
        await supabase.from('budgets').upsert({ id: activeItineraryId, user_id: user.id, data: budgetData, updated_at: new Date().toISOString() });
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

  const canUseCloud = isSupabaseConfigured() && Boolean(user) && !isDemoUser && !isLocalTestUser;

  const handleRestoreBackup = async () => {
    if (selectedRestoreIds.length === 0) {
      window.alert('Tick at least one thing to restore.');
      return;
    }
    const confirmed = window.confirm('Bring back what you ticked from the backup? What is here now is kept aside, so you can undo it.');
    if (!confirmed) return;
    setIsRestoring(true);
    try {
      await createRestoreSnapshot(activeItineraryId, itineraryStorageKey);
      const restoredCount = await restoreSelectedTripData(activeItineraryId, selectedRestoreIds, itineraryStorageKey);
      if (restoredCount === 0) {
        window.alert('There was no backup for what you ticked.');
        setIsRestoring(false);
        return;
      }
      if (restorePushCloud && canUseCloud) {
        await pushRestoredDataToCloud(selectedRestoreIds);
      }
      window.alert('Restored. The app will reload now.');
      window.location.reload();
    } finally {
      setIsRestoring(false);
    }
  };

  const handleCloudBackupNow = async () => {
    const ok = await saveCloudBackupVersion();
    if (!ok) return;
    await loadCloudBackupVersions();
    window.alert('Cloud copy saved.');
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
      await createRestoreSnapshot(activeItineraryId, itineraryStorageKey);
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
      window.alert('Nothing to undo yet.');
      return;
    }
    window.alert('Undone. The app will reload now.');
    window.location.reload();
  };

  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg)' }}><div className="animate-spin w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full" /></div>;
  }

  if (isPasswordRecovery && user) {
    return <Suspense fallback={<TabLoading />}><PasswordResetScreen /></Suspense>;
  }

  // The welcome page is the public front door. Auth owns the next step until
  // a real, local-test, or demo session is available.
  if (showWelcome && !hasAuthCallbackUrl()) {
    return <WelcomeScreen onStart={handleStart} />;
  }

  if (!user || needsMfaVerification) {
    return isPrivateEdition ? <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg)' }}><div className="animate-spin w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full" /></div> : <Suspense fallback={<TabLoading />}><Auth /></Suspense>;
  }

  if (isSupabaseConfigured() && !isDemoUser && !isLocalTestUser && !mfaStatusReady) {
    return <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: 'var(--bg)' }}><div className="animate-spin w-8 h-8 border-4 border-rose-500 border-t-transparent rounded-full" /></div>;
  }

  if (!selectedTripId) {
    return (
      <TripDashboard
        onOpenTrip={handleOpenTrip}
        storageKeyFor={tripStorageKey}
        pinnedTrip={isPrivateEdition && isDemoUser ? itineraries.find((trip) => trip.id === SHARED_TRIP_ID) : undefined}
        coverFor={(tripId) => heroImages[tripId]}
      />
    );
  }

  return (
    <div className="min-h-screen font-sans pb-24 md:pb-0 overflow-x-hidden" style={{ backgroundColor: 'var(--bg)', color: 'var(--ink)' }}>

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

      {/* Grain + Custom cursor — desktop only, self-gated */}

      {/* Global Overlays */}
      <InstallPrompt />
      <ReloadPrompt />
      {showPets && <Suspense fallback={null}><Pets /></Suspense>}
      {/* Top Nav — editorial minimal */}
      <header
        className="sticky top-0 z-40 backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg) 85%, transparent)',
          borderBottom: '1px solid var(--border)',
          paddingTop: 'env(safe-area-inset-top)',
          willChange: 'transform',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 pt-3 pb-3 md:pb-0 2xl:pb-4 md:pt-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex items-center gap-3 shrink min-w-0">
            {hasTripList && (
              <button
                onClick={() => { setSelectedTripId(null); setCustomItinerary(null); }}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-full text-xs font-semibold shrink-0"
                style={{ color: 'var(--ink)', border: '1px solid var(--border)' }}
                aria-label="Back to trips"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">All trips</span>
              </button>
            )}
            <span className="inline-flex items-center gap-2 min-w-0">
              <img src="/favicon.svg" alt="" aria-hidden="true" className="w-8 h-8 md:w-9 md:h-9 shrink-0 -rotate-6" />
              <span className="font-display text-xl sm:text-2xl md:text-3xl leading-none tracking-tight truncate" style={{ color: 'var(--ink)' }}>
                {APP_NAME.split(' ').slice(0, -1).join(' ')}{' '}
                <span style={{ color: 'var(--accent)' }}>{APP_NAME.split(' ').slice(-1)[0]}</span>
              </span>
            </span>
          </div>

          <motion.nav 
            initial="hidden"
            animate="visible"
            variants={{
              hidden: { opacity: 0 },
              visible: {
                opacity: 1,
                transition: { staggerChildren: 0.05, delayChildren: 0.1 }
              }
            }}
            // Its own row under the header until the screen is wide enough for one row.
            className="hidden md:flex order-last 2xl:order-none w-full 2xl:w-auto items-center gap-1 overflow-x-auto -mx-2 2xl:mx-0"
          >
            {tabs.map(tab => (
              <motion.button
                key={tab.id}
                variants={{
                  hidden: { opacity: 0, y: -10 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] } }
                }}
                onClick={() => handleTabChange(tab.id as any)}
                className="relative my-1.5 px-3 lg:px-4 py-2 font-display text-[0.95rem] tracking-tight whitespace-nowrap transition-colors"
                style={{ color: activeTab === tab.id ? 'var(--ink)' : 'var(--ink-muted)' }}
              >
                {activeTab === tab.id && (
                  <motion.span
                    layoutId="nav-underline"
                    className="absolute inset-0 rounded-full"
                    style={{ backgroundColor: 'var(--accent-soft)', boxShadow: 'inset 0 -2px 0 color-mix(in srgb, var(--accent) 35%, transparent)' }}
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="relative">{tab.label}</span>
              </motion.button>
            ))}
          </motion.nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <motion.button
              onClick={toggleTheme}
              className="p-2 rounded-full"
              style={{ color: 'var(--ink)', border: '1px solid var(--border)' }}
              aria-label="Toggle theme"
              whileTap={{ scale: 0.9, rotate: -12 }}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </motion.button>
            <motion.button
              onClick={() => handleTabChange('settings')}
              className="p-2 rounded-full"
              style={{
                color: activeTab === 'settings' ? 'var(--accent-ink)' : 'var(--ink)',
                backgroundColor: activeTab === 'settings' ? 'var(--accent)' : 'transparent',
                border: '1px solid',
                borderColor: activeTab === 'settings' ? 'var(--accent)' : 'var(--border)',
              }}
              whileTap={{ scale: 0.9 }}
              aria-label="Settings"
              title="Settings"
            >
              <SettingsIcon className="w-4 h-4" />
            </motion.button>
            {!isPrivateEdition && (<>
            <motion.button
              onClick={() => handleTabChange('profile')}
              className="hidden sm:inline-flex p-2 rounded-full"
              style={{ color: activeTab === 'profile' ? 'var(--accent)' : 'var(--ink)', border: '1px solid var(--border)' }}
              whileTap={{ scale: 0.9 }}
              aria-label="Open profile settings"
              title="Profile settings"
            >
              <UserRound className="w-4 h-4" />
            </motion.button>
            <motion.button
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold"
              style={{ color: 'var(--ink)', border: '1px solid var(--border)' }}
              whileTap={{ scale: 0.95 }}
              aria-label={isDemoUser ? 'Exit Demo Mode' : 'Sign out'}
              title={isDemoUser ? 'Exit Demo Mode' : 'Sign out'}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isDemoUser ? 'Exit demo' : 'Sign out'}</span>
            </motion.button>
            </>)}
            <motion.button
              className="md:hidden p-2 rounded-full"
              style={{ color: 'var(--ink)', border: '1px solid var(--border)' }}
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              whileTap={{ scale: 0.9 }}
              aria-label="Menu"
            >
              {isMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </motion.button>
          </div>
        </div>
      </header>

      {/* Hero — split editorial layout */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 md:px-10 pt-8 md:pt-12 pb-6 md:pb-8">
        {isHomeHeroEditing && (
          <div className="flex justify-end gap-2 mb-5">
            <button type="button" onClick={() => setIsHomeHeroEditing(false)} className="pill-btn pill-ghost">Cancel</button>
            <button type="button" onClick={saveHomeHero} className="pill-btn pill-primary"><Save className="w-4 h-4" /> Save banner</button>
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-9 md:gap-12 items-center">
          {/* Left copy */}
          <div className="md:col-span-7">
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
              <span
                className={`eyebrow cursor-text rounded ${isHomeHeroEditing ? 'px-1' : ''} outline-none focus:bg-white/10`}
                contentEditable={isHomeHeroEditing}
                suppressContentEditableWarning
                onBlur={(event) => commitHeroText('heroEyebrow', event.currentTarget.textContent || '')}
                title="Click to edit"
              >{isHomeHeroEditing ? (displayItinerary.heroEyebrow || tripLine) : heroEyebrow}</span>
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="mt-4 font-display text-5xl sm:text-6xl md:text-7xl lg:text-[5.25rem] leading-[1.02] tracking-tight"
              style={{ color: 'var(--ink)' }}
            >
              <span
                contentEditable={isHomeHeroEditing}
                suppressContentEditableWarning
                className={`cursor-text rounded ${isHomeHeroEditing ? 'px-1' : ''} outline-none focus:bg-white/10`}
                style={isHomeHeroEditing ? { whiteSpace: 'pre-line' } : undefined}
                onBlur={(event) => commitHeroText(displayItinerary.heroHeadline ? 'heroHeadline' : 'name', event.currentTarget.textContent || '')}
                title={displayItinerary.heroHeadline ? 'Click to edit. Wrap a word in *stars* to colour it.' : 'Click to edit'}
              >{displayItinerary.heroHeadline
                  ? (isHomeHeroEditing ? displayItinerary.heroHeadline : <AccentText text={displayItinerary.heroHeadline} />)
                  : (displayItinerary.name || 'Your next trip')}</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="mt-4 md:mt-5 max-w-xl text-base md:text-lg leading-relaxed"
              style={{ color: 'var(--ink-muted)' }}
            >
              <span
                contentEditable={isHomeHeroEditing}
                suppressContentEditableWarning
                className={`cursor-text rounded ${isHomeHeroEditing ? 'px-1' : ''} outline-none focus:bg-white/10`}
                onBlur={(event) => commitHeroText('description', event.currentTarget.textContent || '')}
                title="Click to edit"
              >{isHomeHeroEditing ? displayItinerary.description : tripDescription(displayItinerary)}</span>
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="mt-6 md:mt-7 flex flex-wrap items-center gap-3"
            >
              {(() => {
                // A trip with no days yet: the main button takes people to where they plan them.
                const label = displayItinerary.primaryButtonLabel || 'Open the itinerary';
                const startsPlan = displayItinerary.days.length === 0 && !isHomeHeroEditing
                  && (displayItinerary.primaryButtonTab || 'itinerary') === 'itinerary' && label === 'Open the itinerary';
                return (
                  <button onClick={() => (startsPlan ? goToPlanForm() : handleTabChange(displayItinerary.primaryButtonTab || 'itinerary'))} className="pill-btn pill-primary">
                    <span
                      contentEditable={isHomeHeroEditing}
                      suppressContentEditableWarning
                      className={`${isHomeHeroEditing ? 'cursor-text px-1' : ''} rounded outline-none focus:bg-black/10`}
                      // While the words are being edited, a click edits them instead of pressing the button.
                      onClick={(event) => { if (isHomeHeroEditing) event.stopPropagation(); }}
                      onBlur={(event) => commitHeroText('primaryButtonLabel', event.currentTarget.textContent || '')}
                      title={isHomeHeroEditing ? 'Click text to edit' : undefined}
                    >{startsPlan ? 'Plan your days' : label}</span>
                  </button>
                );
              })()}
              <button onClick={() => handleTabChange(displayItinerary.secondaryButtonTab || 'maps')} className="pill-btn pill-ghost">
                <span
                  contentEditable={isHomeHeroEditing}
                  suppressContentEditableWarning
                  className={`${isHomeHeroEditing ? 'cursor-text px-1' : ''} rounded outline-none focus:bg-white/10`}
                  onClick={(event) => { if (isHomeHeroEditing) event.stopPropagation(); }}
                  onBlur={(event) => commitHeroText('secondaryButtonLabel', event.currentTarget.textContent || '')}
                  title={isHomeHeroEditing ? 'Click text to edit' : undefined}
                >{displayItinerary.secondaryButtonLabel || 'See the map'}</span>
              </button>
            </motion.div>
          </div>

          {/* Right photo card */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="md:col-span-5 relative"
          >
            {/* The cover as a holiday snap: a print with a strip of tape on top. */}
            <div
              className="editorial-card relative p-3 pb-2 md:p-3.5 md:pb-2.5 rotate-[1.2deg]"
              style={{ backgroundColor: 'var(--bg-elevated)' }}
            >
              <span
                aria-hidden="true"
                className="absolute -top-3.5 left-1/2 z-10 w-28 h-7 -ml-14 -rotate-[4deg] rounded-[3px]"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--sun) 60%, transparent)',
                  boxShadow: '0 1px 2px rgba(0,0,0,0.12)',
                  backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 6px, rgba(255,255,255,0.16) 6px 8px)',
                }}
              />
              <div className="relative overflow-hidden rounded-lg">
                {cover ? (
                  <>
                    <img
                      src={cover.src}
                      alt={cover.alt}
                      className="w-full h-[260px] md:h-[380px] object-cover"
                    />
                    {cover.credit && (
                      <a
                        href={cover.credit}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-semibold"
                        style={{ backgroundColor: 'rgba(0,0,0,0.45)', color: '#fff' }}
                      >
                        Photo · Wikipedia
                      </a>
                    )}
                  </>
                ) : (
                  <div className="w-full h-[260px] md:h-[380px] flex items-center justify-center text-center px-8" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--ink-muted)' }}>
                    <span
                      className={`font-display-italic text-4xl cursor-text rounded ${isHomeHeroEditing ? 'px-1' : ''} outline-none focus:bg-white/10`}
                      contentEditable={isHomeHeroEditing}
                      suppressContentEditableWarning
                      onBlur={(event) => commitHeroText('coverHeadline', event.currentTarget.textContent || '')}
                      title="Click to edit"
                    >{isHomeHeroEditing ? (displayItinerary.coverHeadline || NO_COVER_TEXT) : coverText(displayItinerary.coverHeadline)}</span>
                  </div>
                )}
                <CoverMenu
                  key={activeItineraryId}
                  tripId={activeItineraryId}
                  hasOwnCover={Boolean(ownCover)}
                  resetLabel={builtInCover ? 'Use the original photo' : 'Use the automatic photo'}
                  onChange={changeCover}
                />
              </div>
              <div className="flex items-center justify-between gap-3 px-1.5 pt-2.5 pb-0.5">
                <span className="font-display-italic text-2xl md:text-[1.7rem] leading-tight min-w-0" style={{ color: 'var(--ink)' }}>
                  <span
                    contentEditable={isHomeHeroEditing}
                    suppressContentEditableWarning
                    className={`cursor-text rounded ${isHomeHeroEditing ? 'px-1' : ''} outline-none focus:bg-white/10`}
                    onBlur={(event) => commitHeroText('coverLabel', event.currentTarget.textContent || '')}
                    title="Click to edit"
                  >{isHomeHeroEditing ? (displayItinerary.coverLabel || coverCaption) : coverCaption}</span>
                </span>
                <span className="font-display text-sm tracking-widest shrink-0" style={{ color: 'var(--ink-muted)' }}>
                  <span
                    contentEditable={isHomeHeroEditing}
                    suppressContentEditableWarning
                    className={`cursor-text rounded ${isHomeHeroEditing ? 'px-1' : ''} outline-none focus:bg-white/10`}
                    onBlur={(event) => commitHeroText('coverYear', event.currentTarget.textContent || '')}
                    title="Click to edit"
                  >{displayItinerary.coverYear || new Date().getFullYear()}</span>
                </span>
              </div>
            </div>
            {/* Day count, a stamp on the corner of the photo */}
            <motion.div
              initial={{ opacity: 0, scale: 0.6, rotate: -30 }}
              animate={{ opacity: 1, scale: 1, rotate: -10 }}
              transition={{ delay: 0.45, type: 'spring', stiffness: 260, damping: 16 }}
              className="absolute -top-4 -left-2 md:-top-6 md:-left-6 z-20 w-[4.75rem] h-[4.75rem] md:w-24 md:h-24 rounded-full flex flex-col items-center justify-center text-center"
              style={{
                backgroundColor: 'var(--sun)',
                color: '#1F2A44',
                border: '2.5px dashed rgba(31, 42, 68, 0.4)',
                boxShadow: '0 0 0 4px var(--sun), 0 10px 22px -8px rgba(0,0,0,0.35)',
              }}
            >
              <span
                className={`font-display text-[1.75rem] md:text-4xl leading-none cursor-text rounded ${isHomeHeroEditing ? 'px-1' : ''} outline-none focus:bg-black/10`}
                contentEditable={isHomeHeroEditing}
                suppressContentEditableWarning
                onBlur={(event) => commitHeroText('heroDayBadge', event.currentTarget.textContent || '')}
                title={isHomeHeroEditing ? 'Click to edit' : undefined}
              >{displayItinerary.heroDayBadge || displayItinerary.days.length}</span>
              <span className="font-display text-[0.65rem] md:text-xs uppercase tracking-[0.18em] mt-0.5">days</span>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Marquee strip */}
      {stripWords(displayItinerary).length > 0 && (
        <Marquee
          items={stripWords(displayItinerary)}
          onItemChange={isHomeHeroEditing ? (index, value) => commitMarqueeItem(index, value) : undefined}
        />
      )}

      {/* Main Content Area */}
      <main id="main-content" className="max-w-7xl mx-auto px-4 md:px-10 pt-5 md:pt-8 pb-24 md:pb-20 relative z-10">
        
        {/* Tab Content Wrapper with Glass Effect for overlapping sections */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="w-full"
          >
            <Suspense fallback={<TabLoading />}>
            {activeTab === 'itinerary' && (
              <ItineraryView
                itinerary={customItinerary || activeItinerary}
                onItineraryChange={handleItineraryChange}
              />
            )}
            {activeTab === 'maps' && <Maps itinerary={customItinerary || activeItinerary} onItineraryChange={handleItineraryChange} />}
            {activeTab === 'draft' && (
              <Draft
                itinerary={customItinerary || activeItinerary}
                onItineraryChange={handleItineraryChange}
              />
            )}
            {activeTab === 'budget' && <Budget itinerary={customItinerary || activeItinerary} onItineraryChange={handleItineraryChange} />}
            {activeTab === 'checklist' && <Checklist itineraryId={activeItineraryId} itinerary={customItinerary || activeItinerary} />}
            {activeTab === 'documents' && <Documents itineraryId={activeItineraryId} />}
            {activeTab === 'photos' && <PhotoWall itinerary={customItinerary || activeItinerary} />}
            {activeTab === 'profile' && <ProfilePanel onEditHomeHero={beginHomeHeroEditing} />}
            {activeTab === 'settings' && (
              <SettingsPage
                tripName={displayItinerary.name}
                theme={theme}
                onToggleTheme={toggleTheme}
                showPets={showPets}
                onTogglePets={togglePets}
                onEditFrontPage={() => {
                  beginHomeHeroEditing();
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenRestore={() => void openRestoreModal()}
                onOpenProfile={isPrivateEdition ? undefined : () => handleTabChange('profile')}
              />
            )}
            </Suspense>
          </motion.div>
        </AnimatePresence>
      </main>

      <AnimatePresence>
        {showRestoreModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center sm:p-4"
          >
            <button className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setShowRestoreModal(false)} aria-label="Close" />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="restore-title"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="relative w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border)', boxShadow: 'var(--shadow-lift)' }}
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <h3 id="restore-title" className="text-lg font-bold" style={{ color: 'var(--ink)' }}>Restore from a backup</h3>
                  <p className="text-sm mt-1" style={{ color: 'var(--ink-muted)' }}>
                    Tick what to bring back for {displayItinerary.name || 'this trip'}. Everything else stays as it is.
                  </p>
                </div>
                <button onClick={() => setShowRestoreModal(false)} className="p-2 -m-1 rounded-full shrink-0" style={{ color: 'var(--ink-muted)' }} aria-label="Close">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2">
                {restorePreview.map((item) => {
                  const ticked = selectedRestoreIds.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className={clsx('flex items-start gap-3 rounded-2xl border p-3 transition-colors', item.hasBackup ? 'cursor-pointer' : 'opacity-50')}
                      style={{ borderColor: ticked ? 'var(--accent)' : 'var(--border)' }}
                    >
                      <input
                        type="checkbox"
                        checked={ticked}
                        disabled={!item.hasBackup}
                        onChange={() => toggleRestoreItem(item.id)}
                        className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-sm" style={{ color: 'var(--ink)' }}>{item.label}</span>
                          <span
                            className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                            style={item.hasBackup && item.changed
                              ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }
                              : { backgroundColor: 'var(--bg)', color: 'var(--ink-muted)' }}
                          >
                            {!item.hasBackup ? 'No backup' : item.changed ? 'Differs' : 'Same as now'}
                          </span>
                        </div>
                        <div className="text-xs mt-1 break-words" style={{ color: 'var(--ink-muted)' }}>
                          Now: {item.primarySummary} · Backup: {item.backupSummary}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>

              {canUseCloud && (
                <div className="mt-4 rounded-2xl border p-3 space-y-2.5" style={{ borderColor: 'var(--border)' }}>
                  <label className="flex items-start gap-2.5 text-sm cursor-pointer" style={{ color: 'var(--ink)' }}>
                    <input
                      type="checkbox"
                      checked={restorePushCloud}
                      onChange={(e) => setRestorePushCloud(e.target.checked)}
                      className="mt-0.5 w-4 h-4 shrink-0 accent-[var(--accent)]"
                    />
                    <span>Also send the restored copy to the cloud, so your other devices get it too</span>
                  </label>
                  <div className="text-xs font-semibold pt-1" style={{ color: 'var(--ink-muted)' }}>Cloud copies</div>
                  <select
                    value={selectedCloudBackupId}
                    onChange={(e) => setSelectedCloudBackupId(e.target.value)}
                    disabled={isCloudBackupsLoading || cloudBackups.length === 0}
                    className="editorial-input is-compact"
                    aria-label="Cloud copy"
                  >
                    {cloudBackups.length === 0 ? (
                      <option value="">No cloud copies yet</option>
                    ) : (
                      cloudBackups.map((version) => (
                        <option key={version.id} value={version.id}>
                          {new Date(version.createdAt).toLocaleString()} · {version.summaryText}
                        </option>
                      ))
                    )}
                  </select>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      onClick={handleCloudBackupNow}
                      disabled={isCloudBackupSaving || isCloudBackupRestoring || isRestoring}
                      className="pill-btn pill-ghost flex-1 justify-center !py-2 text-sm disabled:opacity-40"
                    >
                      {isCloudBackupSaving ? 'Saving…' : 'Save a cloud copy now'}
                    </button>
                    <button
                      onClick={handleRestoreCloudBackup}
                      disabled={!selectedCloudBackupId || isCloudBackupRestoring || isCloudBackupsLoading || isRestoring}
                      className="pill-btn pill-ghost flex-1 justify-center !py-2 text-sm disabled:opacity-40"
                    >
                      {isCloudBackupRestoring ? 'Restoring…' : 'Restore this cloud copy'}
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-5 flex flex-col-reverse sm:flex-row gap-2">
                <button
                  onClick={handleUndoRestore}
                  disabled={!hasRestoreSnapshot || isRestoring}
                  className="pill-btn pill-ghost flex-1 justify-center disabled:opacity-40"
                >
                  Undo last restore
                </button>
                <button
                  onClick={handleRestoreBackup}
                  disabled={isRestoring || selectedRestoreIds.length === 0}
                  className="pill-btn pill-primary flex-1 justify-center disabled:opacity-40"
                >
                  {isRestoring ? 'Restoring…' : 'Restore selected'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Phone tab bar */}
      {!isMenuOpen && (
      <div className="md:hidden fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] left-4 right-4 z-50">
        <nav
          className="flex justify-between items-center p-2 rounded-full"
          style={{ backgroundColor: 'var(--bg-elevated)', border: '1.5px solid var(--border)', boxShadow: '0 4px 0 var(--border), var(--shadow-lift)' }}
        >
          {tabsMobileBottom.map(tab => {
            const active = activeTab === tab.id;
            return (
              <motion.button
                key={tab.id}
                onClick={() => handleTabChange(tab.id as any)}
                className="relative flex-1 flex flex-col items-center justify-center py-1.5 rounded-full min-w-0"
                whileTap={{ scale: 0.9 }}
                aria-label={tab.label}
              >
                <div
                  className="w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-colors shrink-0"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'transparent',
                    color: active ? 'var(--accent-ink)' : 'var(--ink-muted)',
                  }}
                >
                  <tab.icon className="w-5 h-5" strokeWidth={active ? 2.5 : 2} />
                </div>
              </motion.button>
            );
          })}
        </nav>
      </div>
      )}
      
      {/* Phone menu: every page, Settings included */}
      <AnimatePresence>
        {isMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-30 md:hidden flex items-start justify-center px-4 pt-[calc(4.25rem+env(safe-area-inset-top))] bg-black/30"
            onClick={() => setIsMenuOpen(false)}
          >
            <motion.nav
              aria-label="Pages"
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="w-full max-w-sm rounded-3xl border p-2.5 backdrop-blur-xl"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--bg-elevated) 94%, transparent)',
                borderColor: 'var(--border)',
                boxShadow: 'var(--shadow-lift)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="grid grid-cols-2 gap-2">
                {[...tabs, { id: 'settings', label: 'Settings', icon: SettingsIcon } as const].map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => {
                        handleTabChange(tab.id);
                        setIsMenuOpen(false);
                      }}
                      aria-current={active ? 'page' : undefined}
                      className="flex items-center gap-2.5 px-3.5 py-3 rounded-2xl text-sm font-semibold text-left transition-colors"
                      style={active
                        ? { backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }
                        : { backgroundColor: 'var(--bg)', color: 'var(--ink)' }}
                    >
                      <tab.icon className="w-[18px] h-[18px] shrink-0" style={active ? undefined : { color: 'var(--accent)' }} />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
