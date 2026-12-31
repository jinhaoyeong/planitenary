import { useState, useMemo, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { setTravellerLabels } from '../edition';
import { useTravellerLabels } from '../hooks/useTravellerLabels';
import { currencyLabels, detectCurrency, distinctSymbol } from '../lib/currency';
import { BLANK_TRIP_DESCRIPTION, isAutoDescription, PLAN_FORM_ID, TEMPLATE_STRIP_WORDS, tripCurrencies, tripDescription } from '../lib/trips';
import { countryFlag, countryInSentence, countryName, currencyOfCountry } from '../lib/countries';
import { useDayCountries } from '../hooks/useDayCountries';
import { setFocusedCountry } from '../hooks/useFocusedCountry';
import { useMinuteClock } from '../hooks/useMinuteClock';
import { addDays, fromIsoDate, toIsoDate, activityMoment, dayAfterTrip, insertDayAfter, longDayDate, movePlan, removeDayAt, setDayCity, tripDates, tripMoment, withDays, withStarterTitles } from '../lib/tripCalendar';
import type { SearchResult } from '../lib/askMap';
import { TodayCard } from './TodayCard';
import { TripHome, type TripTab } from './TripHome';
import { DayPlanner } from './DayPlanner';
import { RouteEditor, RouteSentence } from './RouteEditor';
import { DayStrip } from './DayStrip';
import { DayCard } from './DayCard';
import { DateTile } from './ui/DateTile';
import { placeColours } from '../lib/placeColours';
import { dayBefore, dayPlaces, timeValue, tripPlaceList, withDayTrip, type DayTripPlan } from '../lib/dayRoute';
import { DayTripDialog } from './DayTripDialog';
import { packFor, type DestinationPack } from '../lib/destinationPacks';
import { motion, AnimatePresence } from 'framer-motion';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { MapPin, Utensils, Camera, Landmark, Footprints, Train, Search, ChevronLeft, ChevronRight, Edit2, Plus, Save, Plane, Coffee, ShoppingBag, Music, RefreshCw, Loader2, ExternalLink, X, GripVertical, Image as ImageIcon, Heart, MessageSquare, AlertTriangle, Mic, Square, Trash2, Star, CalendarPlus, ArrowRight, Check, type LucideIcon } from 'lucide-react';
import { itineraries } from '../data';
import type { Itinerary, Activity, ActivityType, DayPhoto, DayPlan } from '../data';
import { clsx } from 'clsx';
import { getAllPhotosForItinerary, subscribeToPhotoChanges, syncAllPhotosFromRemote } from '../lib/photoStorage';
import { PhotoGallery } from './PhotoGallery';
import { hapticSuccess } from '../lib/haptics';
import { useSwipe } from '../hooks/useSwipe';
import { CityStage } from './city/CityStage';
import { cityOfDay, dayOfKey, dayScene, daysWithPlace, daysWithWishes, isStillThere, isWorthAsking, stopKey, type NewPlace, type Wish } from '../lib/cityScenes';
import { useModelCities } from '../hooks/useModelCities';

const ICON_OPTIONS: { id: ActivityType, icon: LucideIcon, label: string }[] = [
  { id: 'sight', icon: Camera, label: 'Sightseeing' },
  { id: 'food', icon: Utensils, label: 'Food' },
  { id: 'culture', icon: Landmark, label: 'Culture' },
  { id: 'walk', icon: Footprints, label: 'Walking' },
  { id: 'travel', icon: Train, label: 'Transport' },
  { id: 'flight', icon: Plane, label: 'Flight' },
  { id: 'cafe', icon: Coffee, label: 'Cafe' },
  { id: 'shop', icon: ShoppingBag, label: 'Shopping' },
  { id: 'nightlife', icon: Music, label: 'Nightlife' },
  { id: 'other', icon: MapPin, label: 'Other' },
];

type MoodReaction = 'see_first' | 'must_go' | 'maybe' | 'skip' | 'love' | 'funny' | 'surprised' | 'pray';
type MoodVoter = 'ahhao' | 'belle';

const REACTION_OPTIONS: { id: MoodReaction; label: string }[] = [
  { id: 'see_first', label: 'See First' },
  { id: 'must_go', label: 'Must Go' },
  { id: 'maybe', label: 'Maybe' },
  { id: 'skip', label: 'Skip' },
  { id: 'love', label: 'Love' },
  { id: 'funny', label: 'Funny' },
  { id: 'surprised', label: 'Surprised' },
  { id: 'pray', label: 'Pray' },
];

const REACTION_EMOJI: Record<MoodReaction, string> = {
  see_first: '👀',
  must_go: '🔥',
  maybe: '🤔',
  skip: '⛔',
  love: '❤️',
  funny: '😂',
  surprised: '😮',
  pray: '🙏',
};

const RATING_OPTIONS = Array.from({ length: 11 }, (_, index) => index);

const normalizeActivityRating = (rating?: number) => {
  if (typeof rating !== 'number' || Number.isNaN(rating)) return undefined;
  return Math.max(0, Math.min(10, Math.round(rating)));
};

const getMoodReactionTone = (reaction: MoodReaction) => {
  switch (reaction) {
    case 'see_first':
      return 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300';
    case 'must_go':
      return 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300';
    case 'maybe':
      return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';
    case 'love':
      return 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300';
    case 'funny':
      return 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300';
    case 'surprised':
      return 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300';
    case 'pray':
      return 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300';
    default:
      return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
  }
};

const getTimeSortValue = (time?: string) => {
  if (!time) return Number.MAX_SAFE_INTEGER;
  const normalized = normalizeTimeInput(time);
  if (!normalized) return Number.MAX_SAFE_INTEGER;
  const match = normalized.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return Number.MAX_SAFE_INTEGER;
  return (hours * 60) + minutes;
};

const normalizeTimeInput = (time?: string) => {
  if (!time) return '';
  const value = time.trim();
  const fullMatch = value.match(/^(\d{1,2}):(\d{2})\s*([AaPp][Mm])$/);
  if (fullMatch) {
    const rawHour = Number(fullMatch[1]);
    const minutes = fullMatch[2];
    const period = fullMatch[3].toUpperCase();
    if (Number.isNaN(rawHour) || rawHour < 1 || rawHour > 12) return '';
    let hour24 = rawHour % 12;
    if (period === 'PM') hour24 += 12;
    return `${String(hour24).padStart(2, '0')}:${minutes}`;
  }

  const simpleMatch = value.match(/^(\d{1,2}):(\d{2})$/);
  if (!simpleMatch) return '';
  const hours = Number(simpleMatch[1]);
  const minutes = Number(simpleMatch[2]);
  if (Number.isNaN(hours) || Number.isNaN(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return '';
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
};

const sortActivitiesByTime = (activities: Activity[]) => {
  return [...activities].sort((a, b) => getTimeSortValue(a.time) - getTimeSortValue(b.time));
};

const haversineDistanceKm = (from: [number, number], to: [number, number]) => {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const [lat1, lon1] = from;
  const [lat2, lon2] = to;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return earthRadiusKm * c;
};

type LocalMapLink = NonNullable<DestinationPack['localMap']>;

/** What kind of stop it is, as a quiet mark beside its time. */
const ActivityIcon = ({ type }: { type: ActivityType }) => {
  const { icon: Icon, label } = ICON_OPTIONS.find((option) => option.id === type) ?? ICON_OPTIONS[ICON_OPTIONS.length - 1];
  return <Icon className="w-[18px] h-[18px]" style={{ color: 'var(--ink-muted)' }} aria-label={label} />;
};

/**
 * The money sign for a cost written on a trip: the currency the text names,
 * else the main destination's ("150 RMB" → ¥, "Metro: 6" in Tokyo → ¥).
 */
const tripCostSign = (itinerary: Pick<Itinerary, 'homeCountry' | 'destinationCountries'>) => {
  const { home, local } = tripCurrencies(itinerary);
  const main = local[0] ?? home;
  const candidates = [main, ...local, home];
  const labels = currencyLabels(candidates);
  /** `dayLocal` is the money of the day's own country on a trip to several. */
  return (cost: string, dayLocal: string = main) => {
    const code = detectCurrency(cost, [dayLocal, ...candidates]) ?? dayLocal;
    return labels[code] ?? distinctSymbol(code);
  };
};

const ActivityItem = ({ activity, number, isUpClose, onLook, spot, onPlace, isEditing, onEdit, onCancel, onDelete, costSign = () => '¥', localMap }: { 
  activity: Activity; 
  /** Its place in the day, as on the model. */
  number: number;
  /** The model is showing it up close. */
  isUpClose: boolean;
  /** Shows it on the model, or the whole day again. */
  onLook: () => void;
  /** Set while its place on the model is only near enough: it is being looked up, or the map has no such name. */
  spot?: 'looking' | 'unknown' | null;
  /** Lets its place be pointed out on the model. */
  onPlace?: () => void;
  isEditing: boolean;
  onEdit?: (updated: Activity) => void;
  onCancel?: () => void;
  onDelete?: () => void;
  costSign?: (cost: string) => string;
  /** The map app locals use where Google Maps is weak (Amap in China, Naver Map in Korea). */
  localMap?: LocalMapLink;
}) => {
  const [editedActivity, setEditedActivity] = useState(activity);
  const original = useRef(activity);
  const saveEdit = () => {
    const changes = Object.fromEntries(Object.entries(editedActivity).filter(
      ([field, value]) => value !== original.current[field as keyof Activity],
    ));
    onEdit?.({ ...activity, ...changes });
  };
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isMoodOpen, setIsMoodOpen] = useState(false);
  const [isRatingOpen, setIsRatingOpen] = useState(false);
  const [isMobileActionsOpen, setIsMobileActionsOpen] = useState(false);
  const [activeVoter, setActiveVoter] = useState<MoodVoter>('ahhao');
  const voterNames = useTravellerLabels();
  const [renamingVoters, setRenamingVoters] = useState<typeof voterNames | null>(null);
  const [moodDraft, setMoodDraft] = useState<NonNullable<Activity['moodVotes']>>({
    ahhao: activity.moodVotes?.ahhao,
    belle: activity.moodVotes?.belle,
    comment: activity.moodVotes?.comment,
    commentBy: activity.moodVotes?.commentBy,
  });
  const cardRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const voiceMimeTypeRef = useRef('');
  const recordingTimerRef = useRef<number | null>(null);
  const recordingSecondsRef = useRef(0);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState('');
  const recordingTimeLabel = `${Math.floor(recordingSeconds / 60)
    .toString()
    .padStart(2, '0')}:${(recordingSeconds % 60).toString().padStart(2, '0')}`;

  const searchLocation = async (query: string) => {
    if (!query || query.length < 3) {
      setSearchResults([]);
      return;
    }
    setIsSearching(true);
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5`);
      const data = await response.json();
      setSearchResults(data);
    } catch (e) {
      console.error("Search failed", e);
    } finally {
      setIsSearching(false);
    }
  };

  const selectLocation = (result: {display_name: string, lat: string, lon: string}) => {
    setEditedActivity({
      ...editedActivity,
      location: result.display_name.split(',')[0], // Use first part of address for brevity
      coordinates: [parseFloat(result.lat), parseFloat(result.lon)]
    });
    setSearchResults([]);
  };

  const updateMoodVotes = (next: NonNullable<Activity['moodVotes']>) => {
    const normalizedComment = next.comment?.trim();
    const normalizedVotes: NonNullable<Activity['moodVotes']> = {
      ahhao: next.ahhao,
      belle: next.belle,
      comment: normalizedComment || undefined,
      commentBy: normalizedComment ? next.commentBy : undefined,
    };
    const hasMoodValue = Boolean(normalizedVotes.ahhao || normalizedVotes.belle || normalizedVotes.comment);
    onEdit?.({
      ...activity,
      moodVotes: hasMoodValue ? normalizedVotes : undefined,
    });
  };

  const openMoodBoard = () => {
    setMoodDraft({
      ahhao: activity.moodVotes?.ahhao,
      belle: activity.moodVotes?.belle,
      comment: activity.moodVotes?.comment,
      commentBy: activity.moodVotes?.commentBy,
    });
    setIsMobileActionsOpen(false);
    setIsMoodOpen(true);
  };

  const setVoterReaction = (voter: MoodVoter, reaction?: MoodReaction) => {
    setMoodDraft((current) => ({
      ...current,
      [voter]: reaction,
    }));
  };

  const selectMoodReaction = (reaction: MoodReaction) => {
    const currentReaction = moodDraft[activeVoter];
    setVoterReaction(activeVoter, currentReaction === reaction ? undefined : reaction);
  };

  const saveMoodBoard = () => {
    updateMoodVotes({
      ...moodDraft,
      commentBy: moodDraft.comment?.trim() ? (moodDraft.commentBy || activeVoter) : undefined,
    });
    setIsMoodOpen(false);
  };

  const updateActivityRating = (nextRating?: number) => {
    onEdit?.({
      ...activity,
      rating: normalizeActivityRating(nextRating),
    });
    setIsRatingOpen(false);
  };

  const clearLongPressTimer = () => {
    if (!longPressTimerRef.current) return;
    window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = null;
  };

  const isInteractiveTarget = (target: EventTarget | null) => {
    return target instanceof HTMLElement && Boolean(target.closest('a,button,input,textarea,audio,select'));
  };

  /** Pressing the card anywhere looks at the stop on the model. */
  const handleCardClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!isInteractiveTarget(event.target)) onLook();
  };

  const stopVoiceRecording = () => {
    if (recordingTimerRef.current) {
      window.clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecordingVoice(false);
  };

  const startVoiceRecording = async () => {
    if (isRecordingVoice) return;
    if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined') {
      window.alert('Voice recording is not supported on this device/browser.');
      return;
    }
    try {
      setVoiceError('');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mimeCandidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const supportedMimeType = mimeCandidates.find(
        (mimeType) => typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mimeType)
      );
      let recorder: MediaRecorder;
      try {
        recorder = supportedMimeType
          ? new MediaRecorder(stream, { mimeType: supportedMimeType, audioBitsPerSecond: 64000 })
          : new MediaRecorder(stream, { audioBitsPerSecond: 64000 });
      } catch {
        recorder = new MediaRecorder(stream);
      }
      voiceMimeTypeRef.current = recorder.mimeType || supportedMimeType || 'audio/webm';
      mediaRecorderRef.current = recorder;
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };

      recorder.onerror = () => {
        setVoiceError('Recording failed. Please try again.');
      };

      recorder.onstop = () => {
        if (chunks.length === 0) {
          setVoiceError('No audio captured. Try recording again.');
          if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach((track) => track.stop());
            mediaStreamRef.current = null;
          }
          return;
        }
        const firstChunk = chunks[0];
        const fallbackType = typeof firstChunk === 'object' && 'type' in firstChunk ? String((firstChunk as Blob).type || '') : '';
        const blobType = voiceMimeTypeRef.current || fallbackType || 'audio/webm';
        const blob = new Blob(chunks, { type: blobType });
        if (blob.size < 256) {
          setVoiceError('Recorded audio is too short. Please try again.');
          if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach((track) => track.stop());
            mediaStreamRef.current = null;
          }
          return;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = reader.result as string;
          if (!dataUrl) {
            setVoiceError('Failed to save audio. Please try again.');
            return;
          }
          onEdit?.({
            ...activity,
            voiceNote: {
              dataUrl,
              durationSec: Math.max(1, Math.min(recordingSecondsRef.current || 0, 300)),
              createdAt: new Date().toISOString(),
            },
          });
          setVoiceError('');
        };
        reader.readAsDataURL(blob);
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((track) => track.stop());
          mediaStreamRef.current = null;
        }
      };

      setRecordingSeconds(0);
      recordingSecondsRef.current = 0;
      setIsRecordingVoice(true);
      recorder.start();
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((current) => {
          if (current >= 299) {
            recordingSecondsRef.current = 300;
            stopVoiceRecording();
            return 300;
          }
          recordingSecondsRef.current = current + 1;
          return current + 1;
        });
      }, 1000);
    } catch (error) {
      console.error('Failed to start voice recording', error);
      setVoiceError('Microphone permission is required for voice notes.');
    }
  };

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('a,button,input,textarea')) return;
    clearLongPressTimer();
    longPressTimerRef.current = window.setTimeout(() => {
      openMoodBoard();
    }, 420);
  };

  const moodVotes = activity.moodVotes || {};
  const reactionA = moodVotes.ahhao;
  const reactionB = moodVotes.belle;
  const hasConflict = Boolean(reactionA && reactionB && reactionA !== reactionB);
  const activityRating = normalizeActivityRating(activity.rating);
  const editedActivityRating = normalizeActivityRating(editedActivity.rating);

  useEffect(() => {
    if (!isMoodOpen && !isRatingOpen && !isMobileActionsOpen) return;
    const onDocumentPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!cardRef.current || !target) return;
      if (!cardRef.current.contains(target)) {
        setIsMoodOpen(false);
        setIsRatingOpen(false);
        setIsMobileActionsOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDocumentPointerDown);
    return () => {
      document.removeEventListener('pointerdown', onDocumentPointerDown);
    };
  }, [isMoodOpen, isRatingOpen, isMobileActionsOpen]);

  useEffect(() => {
    setIsMobileActionsOpen(false);
  }, [isEditing]);

  useEffect(() => {
    return () => {
      clearLongPressTimer();
      stopVoiceRecording();
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      recordingSecondsRef.current = 0;
    };
  }, []);

  if (isEditing) {
    const labelClass = 'block text-[13px] font-bold mb-1';
    return (
      <div className="editorial-card p-4 md:p-5 space-y-4">
        <div className="grid grid-cols-[6rem_1fr] gap-3">
          <label className="min-w-0">
            <span className={labelClass}>Time</span>
            <input
              value={editedActivity.time}
              onChange={(e) => setEditedActivity({...editedActivity, time: e.target.value})}
              className="editorial-input"
              placeholder="09:00"
            />
          </label>
          <label className="min-w-0">
            <span className={labelClass}>Name</span>
            <input
              value={editedActivity.name}
              onChange={(e) => setEditedActivity({...editedActivity, name: e.target.value})}
              className="editorial-input"
              placeholder="Where or what"
            />
          </label>
        </div>

        <label className="block">
          <span className={labelClass}>Notes</span>
          <textarea
            value={editedActivity.description}
            onChange={(e) => setEditedActivity({...editedActivity, description: e.target.value})}
            className="editorial-textarea"
            rows={2}
            placeholder="Anything to remember"
          />
        </label>

        <div className="relative">
          <label className="block">
            <span className={labelClass}>Location</span>
            <span className="relative block">
              <input
                value={editedActivity.location || ''}
                onChange={(e) => {
                  setEditedActivity({...editedActivity, location: e.target.value});
                  searchLocation(e.target.value);
                }}
                className="editorial-input"
                placeholder="Start typing an address or area"
              />
              {isSearching && (
                <Loader2 className="absolute right-3 top-1/2 -mt-2 w-4 h-4 animate-spin" style={{ color: 'var(--ink-muted)' }} aria-hidden="true" />
              )}
            </span>
          </label>
          {searchResults.length > 0 && (
            <div className="editorial-card absolute top-full left-0 right-0 mt-1 z-30 max-h-48 overflow-y-auto">
              {searchResults.map((result, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => selectLocation(result)}
                  className="w-full text-left px-3 py-2.5 text-sm border-b last:border-0"
                  style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
                >
                  {result.display_name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="min-w-0">
            <span className={labelClass}>Kind</span>
            <select
              value={editedActivity.type}
              onChange={(e) => setEditedActivity({...editedActivity, type: e.target.value as ActivityType})}
              className="editorial-select"
            >
              {!ICON_OPTIONS.some((option) => option.id === editedActivity.type) && (
                <option value={editedActivity.type}>Other</option>
              )}
              {ICON_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>{option.label}</option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            <span className={labelClass}>Cost</span>
            <input
              value={editedActivity.cost || ''}
              onChange={(e) => setEditedActivity({...editedActivity, cost: e.target.value})}
              className="editorial-input"
              placeholder="Optional"
            />
          </label>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-2 mb-1.5">
            <span className="text-[13px] font-bold">Rating</span>
            <span className="text-[13px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
              {editedActivityRating !== undefined ? `${editedActivityRating} out of 10` : 'Not rated yet'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {RATING_OPTIONS.map((rating) => (
              <button
                key={rating}
                type="button"
                aria-pressed={editedActivityRating === rating}
                onClick={() => setEditedActivity({ ...editedActivity, rating })}
                className="filter-chip !min-h-10 !px-0 w-10"
              >
                {rating}
              </button>
            ))}
            {editedActivityRating !== undefined && (
              <button
                type="button"
                onClick={() => setEditedActivity({ ...editedActivity, rating: undefined })}
                className="px-2 text-sm font-bold underline underline-offset-4"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={saveEdit}
            className="pill-btn pill-primary"
          >
            <Check className="w-4 h-4" aria-hidden="true" /> Save
          </button>
          <button
            type="button"
            onClick={() => {
              setEditedActivity(activity);
              setSearchResults([]);
              onCancel?.();
            }}
            className="pill-btn pill-soft"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="ml-auto inline-flex items-center gap-1.5 min-h-11 px-1 text-sm font-bold text-red-600 dark:text-red-400"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" /> Delete
          </button>
        </div>
      </div>
    );
  }

  const actionButtonClass = 'filter-chip !text-[13px]';
  const mapLink = (
      <a
        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(activity.name + ' ' + (activity.location || ''))}`}
        target="_blank"
        rel="noopener noreferrer"
        className={actionButtonClass}
        onClick={(e) => e.stopPropagation()}
      >
        <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="whitespace-nowrap">Open map</span>
      </a>
  );
  const renderActionButtons = () => (
    <>
      {localMap && (
        <a
          href={localMap.url(`${activity.name} ${activity.location || ''}`.trim())}
          target="_blank"
          rel="noopener noreferrer"
          className={actionButtonClass}
          onClick={(e) => e.stopPropagation()}
        >
          <MapPin className="w-4 h-4 shrink-0" />
          <span className="whitespace-nowrap">
            {localMap.name}
          </span>
        </a>
      )}
      <a
        href={`https://www.google.com/search?q=${encodeURIComponent(activity.name + ' ' + (activity.location || ''))}&tbm=isch`}
        target="_blank"
        rel="noopener noreferrer"
        className={actionButtonClass}
        onClick={(e) => e.stopPropagation()}
      >
        <Camera className="w-4 h-4 shrink-0" />
        <span className="whitespace-nowrap">
          Photos
        </span>
      </a>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsMobileActionsOpen(false);
          setIsMoodOpen(false);
          setIsRatingOpen((current) => !current);
        }}
        className={actionButtonClass}
      >
        <Star className="w-4 h-4 shrink-0" />
        <span className="whitespace-nowrap">
          {activityRating !== undefined ? `${activityRating}/10` : 'Rate'}
        </span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsMobileActionsOpen(false);
          if (isMoodOpen) {
            setIsMoodOpen(false);
            return;
          }
          setIsRatingOpen(false);
          openMoodBoard();
        }}
        className={actionButtonClass}
      >
        <Heart className="w-4 h-4 shrink-0" />
        <span className="whitespace-nowrap">
          Mood
        </span>
      </button>
      {!isRecordingVoice ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsMobileActionsOpen(false);
            startVoiceRecording();
          }}
          className={actionButtonClass}
        >
          <Mic className="w-4 h-4 shrink-0" />
          <span className="whitespace-nowrap">
            Voice note (5 min max)
          </span>
        </button>
      ) : null}
    </>
  );

  return (
    <motion.div
      ref={cardRef}
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="editorial-card flex gap-3 md:gap-4 p-4 relative cursor-pointer"
      style={isUpClose ? { borderColor: 'var(--accent)', boxShadow: 'inset 0 0 0 1px var(--accent)' } : undefined}
      onTouchStart={handleTouchStart}
      onTouchEnd={clearLongPressTimer}
      onTouchCancel={clearLongPressTimer}
      onClick={handleCardClick}
    >
      <div className="flex flex-col items-center gap-2 w-12 shrink-0">
        <button
          type="button"
          onClick={onLook}
          aria-pressed={isUpClose}
          aria-label={isUpClose ? 'Show the whole day on the model' : `Show ${activity.name} on the model`}
          className="stop-number relative after:absolute after:-inset-2"
        >
          {number}
        </button>
        <span className="text-[15px] font-semibold tabular-nums" style={{ color: 'var(--ink)' }}>{activity.time}</span>
        <ActivityIcon type={activity.type} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="mb-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-bold text-lg leading-snug text-slate-800 dark:text-white">{activity.name}</h4>
            {activityRating !== undefined && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                <Star className="w-3 h-3 fill-current" />
                {activityRating}/10
              </span>
            )}
          </div>
        </div>
        {activity.description && <p className="text-[15px] text-slate-500 dark:text-slate-400 leading-relaxed mb-3">{activity.description}</p>}
        {spot && (
          <p className="text-[15px] leading-relaxed mb-3" style={{ color: 'var(--ink-muted)' }} role="status">
            {spot === 'looking' ? 'Looking up its spot on the map…' : 'The map doesn’t know this name, so it stands near your other stops.'}
            {spot === 'unknown' && onPlace && (
              <button type="button" onClick={onPlace} className="filter-chip !text-[13px] mt-2 flex">
                <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" /> Show where it is
              </button>
            )}
          </p>
        )}

        {(reactionA || reactionB) && (
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-slate-100/90 dark:bg-slate-800/90 px-2 py-1">
            {reactionA && (
              <span className={clsx("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold", getMoodReactionTone(reactionA))}>
                <span>{REACTION_EMOJI[reactionA]}</span>
                <span>{voterNames.ahhao}</span>
              </span>
            )}
            {reactionB && (
              <span className={clsx("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold", getMoodReactionTone(reactionB))}>
                <span>{REACTION_EMOJI[reactionB]}</span>
                <span>{voterNames.belle}</span>
              </span>
            )}
            {reactionA && reactionB && (
              <span className={clsx("inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold", hasConflict ? "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300")}>
                {hasConflict ? 'Needs talk' : 'In sync'}
              </span>
            )}
            {activity.moodVotes?.comment && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white/90 dark:bg-slate-700 text-slate-700 dark:text-slate-200 max-w-[220px]">
                <MessageSquare className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  {voterNames[activity.moodVotes.commentBy === 'belle' ? 'belle' : 'ahhao']}: {activity.moodVotes.comment}
                </span>
              </span>
            )}
          </div>
        )}

        {activity.screenshotUrls?.map((url, index) => (
          <img key={url} src={url} alt={`Saved screenshot ${index + 1}`} loading="lazy" className="my-2 max-h-80 rounded-lg object-contain" />
        ))}
        {activity.voiceNote?.dataUrl && (
          <div className="mb-3 flex flex-col sm:flex-row sm:items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 px-2.5 py-2">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-300 whitespace-nowrap">Voice note ({activity.voiceNote.durationSec}s)</span>
            <audio controls src={activity.voiceNote.dataUrl} className="w-full h-8" />
            <button
              type="button"
              onClick={() => {
                onEdit?.({ ...activity, voiceNote: undefined });
                setVoiceError('');
              }}
              className="inline-flex items-center justify-center gap-1 rounded-xl px-2 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-900/30"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Remove
            </button>
          </div>
        )}

        {(activity.location || activity.cost) && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm mb-3">
            {activity.location && (
              <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--ink)' }}>
                <MapPin className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} aria-hidden="true" /> {activity.location}
              </span>
            )}
            {activity.cost && (
              <span className="font-bold" style={{ color: 'var(--ink)' }}>
                {costSign(activity.cost)} {activity.cost}
              </span>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {/* While recording, Stop stays in view instead of inside the closed list. */}
          {isRecordingVoice && (
            <button
              type="button"
              onClick={stopVoiceRecording}
              className={actionButtonClass}
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <Square className="w-4 h-4 shrink-0" aria-hidden="true" />
              Stop recording ({recordingTimeLabel})
            </button>
          )}
          {mapLink}
          <button
            type="button"
            onClick={() => {
              setIsMoodOpen(false);
              setIsRatingOpen(false);
              setIsMobileActionsOpen((current) => !current);
            }}
            aria-expanded={isMobileActionsOpen}
            aria-pressed={isMobileActionsOpen}
            className={actionButtonClass}
          >
            {isMobileActionsOpen ? <X className="w-4 h-4" aria-hidden="true" /> : <Star className="w-4 h-4" aria-hidden="true" />}
            {isMobileActionsOpen ? 'Close' : 'Rate & more'}
          </button>
        </div>
        <AnimatePresence>
          {isMobileActionsOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0, y: -6 }}
              animate={{ opacity: 1, height: 'auto', y: 0 }}
              exit={{ opacity: 0, height: 0, y: -6 }}
              transition={{ duration: 0.18, ease: 'easeOut' }}
              className="overflow-hidden"
            >
              <div className="mt-2 flex flex-wrap gap-2 rounded-xl p-2.5" style={{ backgroundColor: 'var(--fill)' }}>
                {renderActionButtons()}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {voiceError && (
          <div className="mt-2 text-[11px] font-semibold text-rose-600 dark:text-rose-300">
            {voiceError}
          </div>
        )}
        <AnimatePresence>
          {isRatingOpen && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="mt-3 rounded-2xl border border-amber-200/70 bg-amber-50/80 p-3 dark:border-amber-700/50 dark:bg-amber-950/20"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Rate this activity</span>
                <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  {activityRating !== undefined ? `${activityRating}/10 saved` : 'Pick 0 to 10'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {RATING_OPTIONS.map((rating) => (
                  <button
                    key={rating}
                    type="button"
                    onClick={() => updateActivityRating(rating)}
                    className={clsx(
                      "min-w-9 rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors",
                      activityRating === rating
                        ? "bg-amber-500 text-white shadow-sm shadow-amber-500/20"
                        : "bg-white text-slate-600 hover:bg-amber-100 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    )}
                  >
                    {rating}
                  </button>
                ))}
                {activityRating !== undefined && (
                  <button
                    type="button"
                    onClick={() => updateActivityRating(undefined)}
                    className="rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Clear
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
      {isMoodOpen && (
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.97 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="absolute left-3 right-3 top-3 z-30 rounded-2xl border border-rose-200/70 dark:border-rose-700/60 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-3 shadow-xl"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Votes</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setRenamingVoters((current) => (current ? null : voterNames))}
                className="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              >
                {renamingVoters ? 'Cancel' : 'Rename'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMoodOpen(false);
                  setRenamingVoters(null);
                }}
                aria-label="Close votes"
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          {renamingVoters && (
            <form
              className="mb-2 grid grid-cols-[1fr_1fr_auto] gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                setTravellerLabels(renamingVoters);
                setRenamingVoters(null);
              }}
            >
              <input
                aria-label="First traveller's label"
                value={renamingVoters.ahhao}
                maxLength={24}
                onChange={(event) => setRenamingVoters({ ...renamingVoters, ahhao: event.target.value })}
                className="editorial-input is-compact"
              />
              <input
                aria-label="Second traveller's label"
                value={renamingVoters.belle}
                maxLength={24}
                onChange={(event) => setRenamingVoters({ ...renamingVoters, belle: event.target.value })}
                className="editorial-input is-compact"
              />
              <button type="submit" className="px-2.5 py-1.5 rounded-lg text-xs font-semibold" style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}>
                Save
              </button>
            </form>
          )}
          <div className="grid grid-cols-2 gap-2 mb-2">
            <button
              type="button"
              onClick={() => setActiveVoter('ahhao')}
              className={clsx("px-2 py-1.5 rounded-lg text-xs font-semibold", activeVoter === 'ahhao' ? "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300")}
            >
              {voterNames.ahhao}
            </button>
            <button
              type="button"
              onClick={() => setActiveVoter('belle')}
              className={clsx("px-2 py-1.5 rounded-lg text-xs font-semibold", activeVoter === 'belle' ? "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300")}
            >
              {voterNames.belle}
            </button>
          </div>
          <div className="mb-2 rounded-2xl bg-slate-100 dark:bg-slate-800 px-2 py-1.5 flex flex-wrap items-center gap-1.5">
            {REACTION_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => selectMoodReaction(option.id)}
                className={clsx(
                  "w-10 h-10 rounded-full text-base border inline-flex items-center justify-center",
                  moodDraft[activeVoter] === option.id
                    ? "border-rose-400 bg-gradient-to-br from-rose-50 to-pink-50 shadow-sm shadow-rose-200/60 dark:border-rose-500 dark:bg-rose-900/30"
                    : "border-transparent bg-transparent hover:bg-white/80 dark:hover:bg-slate-700"
                )}
                title={option.label}
              >
                {REACTION_EMOJI[option.id]}
              </button>
            ))}
            {moodDraft[activeVoter] && (
              <button
                type="button"
                onClick={() => setVoterReaction(activeVoter, undefined)}
                className="px-2.5 py-1.5 rounded-full text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-700"
              >
                Remove
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <input
              value={moodDraft.comment || ''}
              onChange={(e) => setMoodDraft((current) => ({ ...current, comment: e.target.value, commentBy: activeVoter }))}
              placeholder={`Note from ${voterNames[activeVoter]}`}
              className="editorial-input is-compact flex-1"
            />
            <button
              type="button"
              onClick={saveMoodBoard}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white dark:bg-rose-600"
            >
              Save
            </button>
          </div>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <MessageSquare className="w-3 h-3" /> Tap a reaction again to take it back
          </div>
        </motion.div>
      )}
      </AnimatePresence>
    </motion.div>
  );
};

export const ItineraryView = ({ itinerary: initialItinerary, onItineraryChange, homeSignal = 0, openStop = null, onDayOpenChange, onOpenTab, cover, wishes = [], onPlacesTyped }: { 
  itinerary: Itinerary;
  onItineraryChange?: (itinerary: Itinerary) => void;
  /** Changes whenever the plan should go back to showing all its days. */
  homeSignal?: number;
  /** A stop picked on the front page's model: its day opens at it. */
  openStop?: { key: string } | null;
  /** Told when a day opens or closes, and how far down the page the days were left. */
  onDayOpenChange?: (open: boolean, returnTo: number) => void;
  /** Opens another part of the trip: its map, budget and so on. */
  onOpenTab?: (tab: TripTab) => void;
  /** Sights picked before the trip had days; they go into the first plan. */
  wishes?: Wish[];
  /** Hears the places on a new trip's form as they are typed. */
  onPlacesTyped?: (places: string[]) => void;
  /** The trip's photo, after all its days. */
  cover?: ReactNode;
}) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [newActivity, setNewActivity] = useState<Partial<Activity>>({
    type: 'sight',
    time: '10:00',
    description: '',
    cost: ''
  });
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [placeQuery, setPlaceQuery] = useState('');
  const searchVersion = useRef(0);
  const closeAdd = () => {
    searchVersion.current++;
    setShowAddModal(false);
    setPlaceQuery('');
    setSearchResults([]);
    setIsSearching(false);
  };
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  /** Where the page was when a day was opened, to come back to. */
  const overviewScrollRef = useRef(0);
  /** The stop looked at up close on the model. */
  const [focusedStop, setFocusedStop] = useState<string | null>(null);
  const openDay = (day: number) => {
    overviewScrollRef.current = window.scrollY;
    showDay(day);
  };
  const isDayOpen = selectedDay !== null;
  useLayoutEffect(() => {
    if (!isDayOpen) return;
    onDayOpenChange?.(true, 0);
    return () => onDayOpenChange?.(false, overviewScrollRef.current);
  }, [isDayOpen, onDayOpenChange]);
  const [dayForModal, setDayForModal] = useState<number>(1); // Separate state for modal day selection

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!placeQuery.trim()) return;
    const version = ++searchVersion.current;
    
    setIsSearching(true);
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(placeQuery)}&limit=5&addressdetails=1`);
      const data = await response.json();
      if (version === searchVersion.current) setSearchResults(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Search failed", err);
    } finally {
      if (version === searchVersion.current) setIsSearching(false);
    }
  };

  const [isEditingMode, setIsEditingMode] = useState(false);
  const [editingActivityIndex, setEditingActivityIndex] = useState<number | null>(null);
  const [isTitleEditing, setIsTitleEditing] = useState(false);
  const [seenHomeSignal, setSeenHomeSignal] = useState(homeSignal);
  if (seenHomeSignal !== homeSignal) {
    setSeenHomeSignal(homeSignal);
    overviewScrollRef.current = 0;
    setIsTitleEditing(false);
    setSelectedDay(null);
    setIsEditingMode(false);
    setEditingActivityIndex(null);
  }
  const [seenStop, setSeenStop] = useState<typeof openStop>(null);
  if (seenStop !== openStop) {
    setSeenStop(openStop);
    if (openStop) {
      overviewScrollRef.current = 0;
      setIsTitleEditing(false);
      setIsEditingMode(false);
      setEditingActivityIndex(null);
      setSelectedDay(dayOfKey(openStop.key));
      setFocusedStop(openStop.key);
    }
  }
  const [editedTitle, setEditedTitle] = useState('');
  const [editedName, setEditedName] = useState('');
  const [editedDescription, setEditedDescription] = useState('');
  const [editedCities, setEditedCities] = useState('');
  const [editedMarqueeItems, setEditedMarqueeItems] = useState('');
  const [editingDateIndex, setEditingDateIndex] = useState<number | null>(null);
  const [editedDate, setEditedDate] = useState('');
  const [editingCityIndex, setEditingCityIndex] = useState<number | null>(null);
  const [editedCity, setEditedCity] = useState('');
  /** The day whose title is being typed on its card in the overview. */
  const [editingTitleDay, setEditingTitleDay] = useState<number | null>(null);
  const [editedDayTitle, setEditedDayTitle] = useState('');
  // Photo Gallery State
  const [galleryDay, setGalleryDay] = useState<number | null>(null);
  const [dayPhotos, setDayPhotos] = useState<Record<number, DayPhoto[]>>({});

  // Use the prop as the source of truth; parent handles persistence and Supabase sync
  const [customItinerary, setCustomItinerary] = useState<Itinerary>(initialItinerary);
  const [isAddingDays, setIsAddingDays] = useState(false);
  const [isPlanningDayTrip, setIsPlanningDayTrip] = useState(false);
  const costSign = useMemo(
    () => tripCostSign(initialItinerary),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [initialItinerary.homeCountry, initialItinerary.destinationCountries?.join(',')],
  );

  // Sync internal state when parent prop changes (from Supabase realtime or other sources)
  useEffect(() => {
    setCustomItinerary(initialItinerary);
  }, [initialItinerary]);

  // Another trip: start at its front page.
  const [seenTrip, setSeenTrip] = useState(initialItinerary.id);
  if (seenTrip !== initialItinerary.id) {
    setSeenTrip(initialItinerary.id);
    setIsTitleEditing(false);
    setSelectedDay(null);
    setFocusedStop(null);
    setEditingActivityIndex(null);
    setGalleryDay(null);
    setDayPhotos({});
  }

  // One album read per refresh, even on a long itinerary.
  useEffect(() => {
    let request = 0;
    const id = customItinerary.id;
    const load = async () => {
      const current = ++request;
      try {
        await syncAllPhotosFromRemote(id);
        const photos = await getAllPhotosForItinerary(id);
        if (current === request) setDayPhotos(photos);
      } catch (error) {
        console.error('Could not load trip photos', error);
      }
    };
    void load();
    const unsubscribe = subscribeToPhotoChanges(id, load);
    return () => {
      request++;
      unsubscribe();
    };
  }, [customItinerary.id]);

  const getDayIndexByNumber = (dayNumber: number | null) => {
    if (dayNumber === null) return -1;
    return customItinerary.days.findIndex((day) => day.day === dayNumber);
  };

  const handleUpdateActivity = (dayNumber: number, activityIndex: number, updated: Activity) => {
    const dayIndex = getDayIndexByNumber(dayNumber);
    if (dayIndex < 0) {
      setEditingActivityIndex(null);
      return;
    }

    const targetDay = customItinerary.days[dayIndex];
    if (!targetDay || activityIndex < 0 || activityIndex >= targetDay.activities.length) {
      setEditingActivityIndex(null);
      return;
    }

    const updatedTime = updated.time === '' ? '' : normalizeTimeInput(updated.time) || '09:00';
    // Another place now: the spot of the one before is not its own.
    const before = targetDay.activities[activityIndex];
    if (updated.coordinates && String(updated.coordinates) === String(before.coordinates) && !isStillThere(before.name, updated.name)) updated = { ...updated, coordinates: undefined };
    const updatedDays = customItinerary.days.map((day, idx) => {
      if (idx !== dayIndex) return day;
      const updatedActivities = day.activities.map((activity, activityIdx) =>
        activityIdx === activityIndex ? { ...updated, time: updatedTime } : activity
      );
      return {
        ...day,
        activities: sortActivitiesByTime(updatedActivities)
      };
    });
    const updatedItinerary = { ...customItinerary, days: updatedDays };
    setCustomItinerary(updatedItinerary);
    onItineraryChange?.(updatedItinerary);
    setEditingActivityIndex(null);
  };

  const confirmAddActivity = () => {
    if (!newActivity.name) return;
    const targetDayNumber = customItinerary.days.some((day) => day.day === dayForModal)
      ? dayForModal
      : (customItinerary.days[0]?.day ?? null);
    if (targetDayNumber === null) {
      setShowAddModal(false);
      return;
    }

    const normalizedTime = normalizeTimeInput(newActivity.time) || '09:00';

    const activityToAdd: Activity = {
      name: newActivity.name!,
      type: newActivity.type as ActivityType || 'other',
      time: normalizedTime,
      description: newActivity.description || 'Added manually',
      location: newActivity.location || '',
      cost: newActivity.cost || '',
      coordinates: newActivity.coordinates, // Include coordinates if available
      ...(newActivity.place ? { place: newActivity.place } : {}),
    };

    const updatedDays = customItinerary.days.map(day => {
      if (day.day === targetDayNumber) {
        return {
          ...day,
          activities: sortActivitiesByTime([...day.activities, activityToAdd])
        };
      }
      return day;
    });

    const updatedItinerary = { ...customItinerary, days: updatedDays };
    setCustomItinerary(updatedItinerary);
    onItineraryChange?.(updatedItinerary); // Ensure this propagates up
    // The model goes to it, so it is seen where it landed.
    const placed = updatedDays.find((day) => day.day === targetDayNumber)?.activities.findIndex((activity) => activity.name === activityToAdd.name && activity.time === activityToAdd.time) ?? -1;
    if (placed >= 0 && targetDayNumber === selectedDay) {
      const key = stopKey(targetDayNumber, placed);
      setFocusedStop(key);
      window.setTimeout(() => showStopCard(key), 450);
    }
    closeAdd();
  };

  const handleDeleteActivity = (dayNumber: number, activityIndex: number) => {
    const dayIndex = getDayIndexByNumber(dayNumber);
    if (dayIndex < 0) {
      setEditingActivityIndex(null);
      return;
    }

    const targetDay = customItinerary.days[dayIndex];
    if (!targetDay || activityIndex < 0 || activityIndex >= targetDay.activities.length) {
      setEditingActivityIndex(null);
      return;
    }

    if (window.confirm('Delete this activity?')) {
      const updatedDays = customItinerary.days.map((day, idx) => {
        if (idx !== dayIndex) return day;
        return {
          ...day,
          activities: day.activities.filter((_, activityIdx) => activityIdx !== activityIndex)
        };
      });
      const updatedItinerary = { ...customItinerary, days: updatedDays };
      setCustomItinerary(updatedItinerary);
      onItineraryChange?.(updatedItinerary);
      setEditingActivityIndex(null);
    }
  };

  const handleAddActivity = (dayNumber: number) => {
    // Open modal with default values for this day
    const targetDayNumber = customItinerary.days.some((day) => day.day === dayNumber)
      ? dayNumber
      : (customItinerary.days[0]?.day ?? 1);
    setDayForModal(targetDayNumber);
    setNewActivity({
      name: '',
      location: '',
      type: 'sight',
      time: '09:00',
      description: '',
      cost: ''
    });
    setShowAddModal(true);
  };

  const template = itineraries.find(i => i.id === initialItinerary.id);
  const resetToDefault = () => {
    if (!template) return;
    if (window.confirm('Reset all changes to default itinerary? This cannot be undone.')) {
      const defaultItinerary = template;
      setCustomItinerary(defaultItinerary);
      onItineraryChange?.(defaultItinerary);
      setIsEditingMode(false);
    }
  };

  // Filter days based on search query
  const filteredDays = useMemo(() => {
    if (!searchQuery) return customItinerary.days;
    const lowerQuery = searchQuery.toLowerCase();
    return customItinerary.days.filter(day => 
      day.title.toLowerCase().includes(lowerQuery) ||
      day.city.toLowerCase().includes(lowerQuery) ||
      day.activities.some(act => 
        act.name.toLowerCase().includes(lowerQuery) || 
        act.place?.toLowerCase().includes(lowerQuery) ||
        act.description.toLowerCase().includes(lowerQuery)
      )
    );
  }, [customItinerary, searchQuery]);

  const currentDayIndex = getDayIndexByNumber(selectedDay);
  const currentDay = currentDayIndex >= 0 ? customItinerary.days[currentDayIndex] : null;
  const totalDays = customItinerary.days.length;

  useEffect(() => {
    const firstDayNumber = customItinerary.days[0]?.day ?? null;
    const missing = (day: number | null) => !customItinerary.days.some(item => item.day === day);

    if (selectedDay !== null && missing(selectedDay)) {
      setSelectedDay(firstDayNumber);
      setEditingActivityIndex(null);
    }

    if (missing(dayForModal) && firstDayNumber !== null) {
      setDayForModal(firstDayNumber);
    }

    if (galleryDay !== null && missing(galleryDay)) {
      setGalleryDay(firstDayNumber);
    }
  }, [customItinerary.days, selectedDay, dayForModal, galleryDay]);

  useEffect(() => {
    if (!currentDay || editingActivityIndex === null) return;
    if (editingActivityIndex < 0 || editingActivityIndex >= currentDay.activities.length) {
      setEditingActivityIndex(null);
    }
  }, [currentDay, editingActivityIndex]);

  /** Another day, seen whole. */
  const showDay = (day: number | null) => {
    setIsTitleEditing(false);
    setEditingActivityIndex(null);
    setIsEditingMode(false);
    setIsPlanningDayTrip(false);
    setEditingDateIndex(null);
    setEditingCityIndex(null);
    setSelectedDay(day);
    setFocusedStop(null);
  };
  const swipeHandlers = useSwipe({
    onSwipeLeft: () => {
      if (currentDayIndex >= 0 && currentDayIndex < totalDays - 1) {
        showDay(customItinerary.days[currentDayIndex + 1].day);
      }
    },
    onSwipeRight: () => {
      if (currentDayIndex > 0) {
        showDay(customItinerary.days[currentDayIndex - 1].day);
      }
    },
  });
  const sortedCurrentActivities = useMemo(() => currentDay
    ? currentDay.activities
      .map((activity, originalIndex) => ({ activity, originalIndex }))
      .sort((a, b) => getTimeSortValue(a.activity.time) - getTimeSortValue(b.activity.time))
    : [], [currentDay]);

  const routeRealityChecks = useMemo(() => {
    const visitingActivities = sortedCurrentActivities
      .map((item) => item.activity)
      .filter((activity) => activity.type !== 'food' && activity.type !== 'cafe');
    const result: Array<{
      fromName: string;
      toName: string;
      distanceKm: number;
      gapMinutes: number | null;
      estimatedTravelMinutes: number;
      isWarning: boolean;
    }> = [];

    for (let i = 0; i < visitingActivities.length - 1; i += 1) {
      const from = visitingActivities[i];
      const to = visitingActivities[i + 1];
      const fromTime = getTimeSortValue(from.time);
      const toTime = getTimeSortValue(to.time);
      const gapMinutes =
        Number.isFinite(fromTime) && Number.isFinite(toTime) && toTime > fromTime
          ? toTime - fromTime
          : null;

      // Without both places on the map there is nothing useful to say.
      if (!from.coordinates || !to.coordinates) continue;

      const distanceKm = haversineDistanceKm(from.coordinates, to.coordinates);
      const estimatedTravelMinutes = Math.max(5, Math.round(distanceKm * 3));
      const isWarning = gapMinutes !== null && gapMinutes < estimatedTravelMinutes + 15;

      result.push({
        fromName: from.name,
        toName: to.name,
        distanceKm,
        gapMinutes,
        estimatedTravelMinutes,
        isWarning,
      });
    }

    return result;
  }, [sortedCurrentActivities]);

  /** The trip's countries (home for a trip at home) and which one each day is in. */
  const { options: tripCountries, countryOf, isMultiCountry } = useDayCountries(customItinerary);
  /** The open day's country, or the trip's main one on the overview. */
  const currentDayCountry = currentDay ? countryOf(currentDay) : tripCountries[0];
  /** Amap or Naver Map beside Google Maps, on days in China or Korea. */
  const dayLocalMap = packFor(currentDayCountry).localMap;
  /** Bare plan costs are read in the money of the day's country. */
  const dayCostSign = (cost: string) => costSign(cost, currencyOfCountry(currentDayCountry));
  /** Where the open day goes: Osaka → Nara → Osaka on a day trip. */
  const currentPlaces = currentDay ? dayPlaces(currentDay, dayBefore(customItinerary.days, currentDay)) : null;

  // Where today falls in the trip, refreshed every minute for the Today card.
  const now = useMinuteClock();
  const moment = useMemo(() => tripMoment(customItinerary, now), [customItinerary, now]);
  const dayDates = useMemo(() => tripDates(customItinerary, now), [customItinerary, now]);
  const todayDayNumber = moment.today?.day ?? null;
  /** On today's day, which stop is on now and which is next (indexes into its activities). */
  const todayStops = currentDay && currentDay.day === todayDayNumber
    ? activityMoment(currentDay.activities, now)
    : { current: null, next: null };

  /* The open day on the model: its stops numbered in order, the one picked up close. */
  const cities = useModelCities(customItinerary);
  const openDayScene = useMemo(() => {
    const city = currentDay && cityOfDay(cities, currentDay);
    return currentDay && city ? dayScene(city, currentDay, focusedStop) : null;
  }, [cities, currentDay, focusedStop]);
  /** What there is to say about where a stop stands, when that isn't its real place. */
  const spotOf = (key: string) => {
    for (const { name, stops } of cities) {
      const stop = stops.find((entry) => entry.key === key);
      if (stop) return stop.isRough && isWorthAsking(stop, name) ? (stop.isUnknown ? 'unknown' as const : 'looking' as const) : null;
    }
    return null;
  };
  /* A stop the map can't find: its spot is tapped on the model. */
  const [placingStop, setPlacingStop] = useState<string | null>(null);
  const placingName = currentDay?.activities.find((_, index) => stopKey(currentDay.day, index) === placingStop)?.name;
  const putStopAt = (coordinates: [number, number]) => {
    hapticSuccess();
    saveDays(customItinerary.days.map((day) => ({ ...day, activities: day.activities.map((activity, index) => (stopKey(day.day, index) === placingStop ? { ...activity, coordinates } : activity)) })));
    setFocusedStop(placingStop);
    setPlacingStop(null);
  };
  /** Flies to a stop, or back to the whole day when it is the one already up close. */
  const lookAtStop = (key: string) => setFocusedStop((current) => (current === key ? null : key));
  const showStopCard = (key: string) => document.getElementById(`stop-${key}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  const pickOnModel = (key: string) => {
    lookAtStop(key);
    showStopCard(key);
  };
  // Opened from the front page's model: the day comes up at that stop, once its page is in place.
  useEffect(() => {
    if (!openStop) return;
    const wait = window.setTimeout(() => showStopCard(openStop.key), 700);
    return () => window.clearTimeout(wait);
  }, [openStop]);

  // The local guide follows the day being looked at, or today's on the overview.
  useEffect(() => {
    const focusDay = currentDay ?? moment.today;
    setFocusedCountry(focusDay ? countryOf(focusDay) : null);
  }, [currentDay, moment.today, countryOf]);

  const handleTitleEdit = (newTitle: string) => {
    if (!newTitle.trim()) return;
    
    // Check if we are editing the plan name (Overview) or a specific day title (Detail)
    if (selectedDay === null) {
      // Editing Plan Name
      const updatedItinerary = { ...customItinerary, name: newTitle };
      setCustomItinerary(updatedItinerary);
      // Itinerary name is not in the 'itineraries' array in data.ts structure directly as a mutable field for the list, 
      // but here we are editing the 'customItinerary' object which is what's displayed.
      // We also need to update the parent if possible, but 'onItineraryChange' expects an Itinerary object.
      onItineraryChange?.(updatedItinerary);
    } else {
      // Editing Day Title
      const updatedDays = customItinerary.days.map(day => 
        day.day === selectedDay ? { ...day, title: newTitle } : day
      );
      const updatedItinerary = { ...customItinerary, days: updatedDays };
      setCustomItinerary(updatedItinerary);
      onItineraryChange?.(updatedItinerary);
    }
    setIsTitleEditing(false);
  };

  const handleOverviewDetailsSave = () => {
    const name = editedName.trim() || customItinerary.name.trim() || 'Untitled trip';
    // Left empty, the trip describes itself from its days.
    const description = editedDescription.trim() || BLANK_TRIP_DESCRIPTION;
    // Places that have days stay on the list, even if they were left out here.
    const cities = Array.from(new Set([
      ...editedCities.split(',').map((city) => city.trim()).filter(Boolean),
      ...customItinerary.days.map((day) => day.city.trim()).filter(Boolean),
    ]));
    const marqueeItems = Array.from(new Set(
      editedMarqueeItems
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    ));
    const updatedItinerary = {
      ...customItinerary,
      name,
      description,
      cities,
      marqueeItems,
    };
    setCustomItinerary(updatedItinerary);
    onItineraryChange?.(updatedItinerary);
  };

  const handleDateEdit = (dayIndex: number) => {
    setEditingDateIndex(null);
    const targetDay = customItinerary.days[dayIndex];
    if (!targetDay) return;
    if (!editedDate.trim()) return;
    if (targetDay.date === editedDate) return;
    
    const updatedDays = customItinerary.days.map((day, idx) => 
      idx === dayIndex ? { ...day, date: editedDate } : day
    );
    const updatedItinerary = { ...customItinerary, days: updatedDays };
    setCustomItinerary(updatedItinerary);
    onItineraryChange?.(updatedItinerary);
  };

  /** Saves a day's own title; left empty, the day gets the app's title for where it is. */
  const handleDayTitleSave = (dayNumber: number) => {
    setEditingTitleDay(null);
    const day = customItinerary.days.find((entry) => entry.day === dayNumber);
    const title = editedDayTitle.trim();
    if (!day || title === day.title) return;
    saveDays(customItinerary.days.map((entry) => (entry.day === dayNumber ? { ...entry, title } : entry)));
  };

  const handleCityEdit = (dayIndex: number) => {
    setEditingCityIndex(null);
    handleSetPlace(dayIndex, editedCity);
  };

  /**
   * Puts a day in another place. On a trip to several countries it takes the
   * country that place has on its other days.
   */
  const handleSetPlace = (dayIndex: number, place: string) => {
    const targetDay = customItinerary.days[dayIndex];
    const name = place.trim();
    if (!targetDay || !name || targetDay.city.trim() === name) return;
    const sameplace = customItinerary.days.find((day, index) => index !== dayIndex && day.city.trim().toLowerCase() === name.toLowerCase());
    const country = isMultiCountry ? (sameplace ? countryOf(sameplace) : countryOf(targetDay)) : undefined;
    hapticSuccess();
    saveDays(setDayCity(customItinerary.days, dayIndex, name, country));
  };

  /** Sets which country a day is in, on a trip to several. */
  const handleDayCountryEdit = (dayNumber: number, country: string) => {
    const updatedDays = customItinerary.days.map((day) => (day.day === dayNumber ? { ...day, country } : day));
    const updatedItinerary = { ...customItinerary, days: updatedDays };
    setCustomItinerary(updatedItinerary);
    onItineraryChange?.(updatedItinerary);
  };

  /** Puts a new list of days in place and saves it. */
  const saveDays = (days: DayPlan[], extra: Partial<Itinerary> = {}) => {
    const updatedItinerary = { ...withDays(customItinerary, withStarterTitles(days)), ...extra };
    setCustomItinerary(updatedItinerary);
    onItineraryChange?.(updatedItinerary);
  };

  /** A sight tapped on the model goes on the day. */
  const addPlaceToDay = (place: NewPlace, day: number) => {
    hapticSuccess();
    saveDays(daysWithPlace(customItinerary.days, day, place));
  };

  /** Days from the planner: a trip's first plan, or more days at its end. */
  const handlePlannedDays = (newDays: DayPlan[], startDate: string | null) => {
    hapticSuccess();
    if (customItinerary.days.length === 0) {
      const places = Array.from(new Set(newDays.map((day) => day.city)));
      const hasOwnName = customItinerary.name.trim() && customItinerary.name !== 'New Trip';
      const coverYearIsYear = !customItinerary.coverYear || /^\d{4}$/.test(customItinerary.coverYear.trim());
      saveDays(daysWithWishes(newDays, wishes), {
        ...(startDate ? { startDate } : {}),
        ...(startDate && coverYearIsYear ? { coverYear: startDate.slice(0, 4) } : {}),
        ...(hasOwnName ? {} : { name: places.slice(0, 3).join(' & ') }),
      });
      // The days appear where the form was, partway down; show them from the top, route first.
      window.setTimeout(() => {
        const main = document.getElementById('main-content');
        if (!main) return;
        const header = document.querySelector('header');
        const top = main.getBoundingClientRect().top + window.scrollY - (header?.getBoundingClientRect().height ?? 0) - 8;
        window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
      }, 120);
      return;
    }
    saveDays([...customItinerary.days, ...newDays]);
    setIsAddingDays(false);
  };

  const lastDay = customItinerary.days[customItinerary.days.length - 1];
  /** Every place on the trip, in the order it's first reached. */
  const tripPlaceNames = Array.from(new Set([...tripPlaceList(customItinerary.days), ...customItinerary.cities].filter(Boolean)));
  const colourOfPlace = placeColours(customItinerary.days);

  /** Out for the day from the open day's place, with plans to go and come back. */
  const handleAddDayTrip = (plan: DayTripPlan) => {
    if (!currentDay) return;
    const before = dayBefore(customItinerary.days, currentDay);
    hapticSuccess();
    saveDays(customItinerary.days.map((day) => (day.day === currentDay.day ? withDayTrip(day, before, plan) : day)));
    setIsPlanningDayTrip(false);
  };

  /** How many of the open day's plans fall between two times. */
  const plansBetween = (from: string, to: string) =>
    (currentDay?.activities ?? []).filter((activity) => {
      const at = timeValue(activity.time);
      return at > timeValue(from) && at < timeValue(to);
    }).length;

  /** The day the add-a-plan form is for, with the places it goes. */
  const modalDay = customItinerary.days.find((day) => day.day === dayForModal) ?? null;
  const modalPlaces = modalDay ? dayPlaces(modalDay, dayBefore(customItinerary.days, modalDay)) : null;
  const modalChoices = modalPlaces
    ? modalPlaces.route.filter((place, index, all) => all.findIndex((other) => other.toLowerCase() === place.toLowerCase()) === index)
    : [];
  /** Where a new plan at the chosen time would be, going by the day's other plans. */
  const modalInferredPlace = modalDay
    ? dayPlaces(
        { city: modalDay.city, activities: [...modalDay.activities, { time: newActivity.time || '09:00', name: '', description: '', type: 'other' }] },
        dayBefore(customItinerary.days, modalDay),
      ).placeOf[modalDay.activities.length]
    : '';
  /** A searched place's address names one of the day's day-trip places: it's there. */
  const placeFromAddress = (address: string) =>
    modalPlaces?.visits.find((place) => address.toLowerCase().includes(place.toLowerCase()));

  /**
   * Takes a day's plan out. The plans after it move one date earlier and the
   * trip ends a day sooner; photos stay on the dates they were taken.
   */
  const handleRemoveDay = (dayNumber: number) => {
    const index = customItinerary.days.findIndex((entry) => entry.day === dayNumber);
    const day = customItinerary.days[index];
    if (!day) return;
    if (customItinerary.days.length === 1) {
      window.alert('A trip needs at least one day. Change this one instead.');
      return;
    }
    const finalDay = customItinerary.days[customItinerary.days.length - 1];
    if ((dayPhotos[finalDay.day]?.length ?? 0) > 0) {
      window.alert(`Removing a day ends the trip a day sooner, and day ${finalDay.day}, the last one, has photos. Move this day’s plans somewhere else instead, or delete those photos first.`);
      return;
    }
    const plans = day.activities.length;
    const what = plans ? ` and its ${plans} ${plans === 1 ? 'plan' : 'plans'}` : '';
    const after = index < customItinerary.days.length - 1 ? ' The plans after it move one day earlier.' : '';
    if (!window.confirm(`Remove day ${dayNumber}, “${day.title}”${what}?${after}`)) return;
    saveDays(removeDayAt(customItinerary.days, index));
  };

  /** A blank day straight after this one, in the same place; later plans move one day on. */
  const handleInsertDayAfter = (index: number) => {
    hapticSuccess();
    saveDays(insertDayAfter(customItinerary.days, index, customItinerary));
  };

  /** Swaps a day's plan with the day before or after it. The dates stay where they are. */
  const handleMovePlan = (index: number, by: -1 | 1) => {
    const target = index + by;
    if (target < 0 || target >= customItinerary.days.length) return;
    hapticSuccess();
    saveDays(movePlan(customItinerary.days, index, target));
  };

  /** A day's plan dragged to another day. Dates stay in order; the plans in between shift along. */
  const onDragEnd = (result: { source: { index: number }; destination?: { index: number } | null }) => {
    if (!result.destination || result.source.index === result.destination.index) return;
    hapticSuccess();
    saveDays(movePlan(customItinerary.days, result.source.index, result.destination.index));
  };

  /** Opens the plan for changing, with the trip's details filled in as they are. */
  const startEditingPlan = () => {
    setEditedName(customItinerary.name);
    setEditedDescription(isAutoDescription(customItinerary.description) ? '' : customItinerary.description);
    setEditedCities(customItinerary.cities.join(', '));
    setEditedMarqueeItems((customItinerary.marqueeItems ?? []).filter((item) => !TEMPLATE_STRIP_WORDS.includes(item)).join(', '));
    setEditingDateIndex(null);
    setEditingCityIndex(null);
    setIsEditingMode(true);
  };

  // Overview Mode (Default)
  if (selectedDay === null) {
    // Until a trip has days, the form to plan them is all there is to see here.
    const showOverviewTop = customItinerary.days.length > 0 || isEditingMode;
    return (
      <div className="space-y-6 md:space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <TodayCard
          itinerary={customItinerary}
          countryOf={countryOf}
          showCountry={isMultiCountry}
          onOpenDay={openDay}
          now={now}
        />

        {onOpenTab && customItinerary.days.length > 0 && !isEditingMode && (
          <TripHome itinerary={customItinerary} now={now} onOpenTab={onOpenTab} onOpenDay={openDay} onEditPlan={startEditingPlan} />
        )}

        {showOverviewTop && (<>
        {/* The days, at a glance: where the trip goes, and the way to change it. */}
        <div id="day-by-day" className="scroll-mt-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 !mt-9 md:!mt-14">
          <div className="min-w-0">
            <h2 className="font-display text-[1.7rem] md:text-[2rem] leading-tight" style={{ color: 'var(--ink)' }}>
              Day by day
            </h2>
            <p className="mt-1.5 text-[15px] md:text-base leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              {customItinerary.cities.length > 0 && customItinerary.days.length > 0 ? (
                <RouteSentence days={customItinerary.days} places={customItinerary.cities} onOpenDay={openDay} />
              ) : (
                <>Tell it where you’re going and for how long, and it lays out a day for each.</>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              onClick={() => (isEditingMode ? setIsEditingMode(false) : startEditingPlan())}
              className={clsx('pill-btn pill-sm', isEditingMode ? 'pill-primary' : 'pill-ghost')}
            >
              {isEditingMode ? <Save className="w-4 h-4" /> : <Edit2 className="w-4 h-4" />}
              {isEditingMode ? 'Done' : 'Edit plan'}
            </button>
            
            {isEditingMode && template && (
              <button
                onClick={resetToDefault}
                className="pill-btn pill-sm pill-ghost"
              >
                <RefreshCw className="w-4 h-4" />
                Reset
              </button>
            )}
          </div>
        </div>

          {isEditingMode && selectedDay === null && (
            <div className="editorial-card max-w-2xl p-4 sm:p-5 text-left">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="sm:col-span-2 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                  Trip name
                  <input
                    value={editedName}
                    onChange={(event) => setEditedName(event.target.value)}
                    className="editorial-input mt-1 w-full text-sm normal-case tracking-normal"
                    placeholder={`${customItinerary.days.length}-Day Adventure`}
                  />
                </label>
                <label className="sm:col-span-2 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                  Trip description
                  <textarea
                    value={editedDescription}
                    onChange={(event) => setEditedDescription(event.target.value)}
                    rows={3}
                    className="editorial-input mt-1 w-full resize-y text-sm normal-case tracking-normal"
                    placeholder={tripDescription({ ...customItinerary, description: '' })}
                  />
                </label>
                <label className="sm:col-span-2 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                  Cities or regions
                  <input
                    value={editedCities}
                    onChange={(event) => setEditedCities(event.target.value)}
                    className="editorial-input mt-1 w-full text-sm normal-case tracking-normal"
                    placeholder="Lisbon, Porto, Sintra"
                  />
                  <span className="mt-1 block text-xs normal-case tracking-normal" style={{ color: 'var(--ink-muted)' }}>Separate multiple places with commas.</span>
                </label>
                <label className="sm:col-span-2 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
                  Words in the scrolling strip
                  <input
                    value={editedMarqueeItems}
                    onChange={(event) => setEditedMarqueeItems(event.target.value)}
                    className="editorial-input mt-1 w-full text-sm normal-case tracking-normal"
                    placeholder="Street food, Old town, Sunsets"
                  />
                  <span className="mt-1 block text-xs normal-case tracking-normal" style={{ color: 'var(--ink-muted)' }}>Separate with commas. Leave empty for no strip.</span>
                </label>
                <label className="sm:col-span-2 text-sm font-semibold">
                  Set consecutive dates starting on
                  <input type="date" className="editorial-input mt-1" onChange={(event) => {
                    const start = fromIsoDate(event.target.value);
                    if (!start) return;
                    if (dayDates.size && !window.confirm('Replace all day dates with consecutive dates?')) {
                      event.target.value = '';
                      return;
                    }
                    saveDays(customItinerary.days.map((day, index) => ({
                      ...day, date: toIsoDate(addDays(start, index)),
                    })), { startDate: toIsoDate(start), coverYear: String(start.getFullYear()) });
                  }} />
                </label>
                <button
                  type="button"
                  onClick={handleOverviewDetailsSave}
                  className="pill-btn pill-primary sm:col-span-2 justify-self-center"
                >
                  Save trip details
                </button>
              </div>
            </div>
          )}
          

        {/* Search */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <Search className="h-[18px] w-[18px]" style={{ color: 'var(--ink-muted)' }} />
          </div>
          <input
            type="search"
            className="search-field block w-full"
            placeholder="Search days, places, phrases…"
            aria-label="Search the itinerary"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        </>)}

        {isEditingMode && customItinerary.days.length > 0 && !searchQuery.trim() && (
          <RouteEditor
            days={customItinerary.days}
            dates={dayDates}
            places={tripPlaceNames}
            onSetPlace={handleSetPlace}
          />
        )}

        {customItinerary.days.length === 0 ? (
          <section id={PLAN_FORM_ID} className="max-w-xl mx-auto editorial-card p-5 sm:p-7 scroll-mt-24" style={{ backgroundColor: 'var(--bg-elevated)' }}>
            <span className="eyebrow">Plan your days</span>
            <h3 className="font-display text-3xl md:text-4xl mt-3" style={{ color: 'var(--ink)' }}>
              {tripCountries.length === 1 ? `Where in ${countryInSentence(tripCountries[0])} are you going?` : 'Where are you going?'}
            </h3>
            <p className="mt-2 mb-6 text-sm leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              Add each place you’ll stay, in order, and how many days there. You get a day for each, ready to fill in, and can change it all later.
            </p>
            <DayPlanner
              mode="start"
              firstDayNumber={1}
              defaultStart={null}
              firstCities={customItinerary.cities}
              knownPlaces={customItinerary.cities}
              countries={tripCountries}
              onPlan={handlePlannedDays}
              onPlacesTyped={onPlacesTyped}
            />
          </section>
        ) : (
        /* Days Grid - Overview */
        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="itinerary-days">
            {(provided) => (
              <div 
                {...provided.droppableProps}
                ref={provided.innerRef}
                className={isEditingMode
                  ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5 md:gap-6'
                  : 'grid grid-cols-1 lg:grid-cols-2 gap-x-14 !mt-2'}
              >
                {filteredDays.map((day, index) => (
                  <Draggable 
                    key={`day-${day.day}`} 
                    draggableId={`day-${day.day}`} 
                    index={index}
                    isDragDisabled={!isEditingMode || filteredDays.length !== customItinerary.days.length}
                  >
                    {(provided, snapshot) => (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05, duration: 0.3, ease: 'easeOut' }}
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                        className={clsx(
                          "w-full h-full",
                          snapshot.isDragging && "z-50"
                        )}
                        style={provided.draggableProps.style}
                      >
                        {!isEditingMode ? (
                          <DayCard
                            day={day}
                            before={dayBefore(customItinerary.days, day)}
                            date={dayDates.get(day.day)}
                            today={day.day === todayDayNumber}
                            colour={colourOfPlace(day.city)}
                            photo={dayPhotos[day.day]?.[0]?.dataUrl}
                            flag={isMultiCountry ? { symbol: countryFlag(countryOf(day)), name: countryName(countryOf(day)) } : undefined}
                            onOpen={() => openDay(day.day)}
                          />
                        ) : (
                        <div
                          className={clsx(
                            "editorial-card w-full h-full p-4 sm:p-5 md:p-6 group flex flex-col relative overflow-hidden",
                            snapshot.isDragging && "ring-2 ring-[var(--accent)] shadow-2xl"
                          )}
                        >
                          <div className="flex justify-between items-start mb-2.5 md:mb-4 gap-2">
                            <div className="flex items-start md:items-center gap-2 md:gap-3 flex-wrap">
                              {isEditingMode && (
                                <div 
                                  {...provided.dragHandleProps}
                                  className="p-1 md:p-1.5 -ml-1 md:-ml-2 text-slate-300 hover:text-slate-500 cursor-grab active:cursor-grabbing rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 self-start mt-0.5 md:mt-0"
                                >
                                  <GripVertical className="w-4 h-4 md:w-5 md:h-5" />
                                </div>
                              )}
                              <div
                                className={clsx("flex items-center gap-3", !isEditingMode && "cursor-pointer")}
                                onClick={() => !isEditingMode && openDay(day.day)}
                              >
                                <DateTile date={dayDates.get(day.day)} dayNumber={day.day} colour={colourOfPlace(day.city)} />
                                <span className="flex flex-col gap-0.5">
                                  <span className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>Day {day.day}</span>
                                  {day.day === todayDayNumber && (
                                    <span className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>Today</span>
                                  )}
                                </span>
                              </div>
                            </div>
                            
                            {isEditingMode && editingDateIndex === day.day ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  autoFocus
                                  type="text"
                                  value={editedDate}
                                  onChange={(e) => setEditedDate(e.target.value)}
                                  onKeyDown={(e) => e.key === 'Enter' && handleDateEdit(getDayIndexByNumber(day.day))}
                                  placeholder="e.g. Apr 23"
                                  className="editorial-input is-compact w-24" style={{ fontWeight: 700 }}
                                />
                                <button 
                                  onClick={() => handleDateEdit(getDayIndexByNumber(day.day))}
                                  aria-label="Save the date"
                                  className="w-10 h-10 grid place-items-center rounded-xl"
                                  style={{ color: 'var(--accent)' }}
                                >
                                  <Save className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (isEditingMode || (!dayDates.get(day.day) && day.date)) ? (
                              // The date is on the tile; written out only to change it, or when it can't be read as a date.
                              <div 
                                className={clsx(
                                  "text-xs font-semibold text-right shrink-0 mt-1",
                                  isEditingMode && "cursor-pointer hover:text-rose-500 flex items-center gap-1"
                                )}
                                style={{ color: 'var(--ink-muted)' }}
                                onClick={() => {
                                  if (isEditingMode) {
                                    setEditedDate(day.date);
                                    setEditingDateIndex(day.day);
                                  }
                                }}
                              >
                                {day.date || (isEditingMode ? 'Add date' : '')}
                                {isEditingMode && <Edit2 className="w-3 h-3 opacity-50" />}
                              </div>
                            ) : null}
                          </div>
                          
                          {isEditingMode && editingTitleDay === day.day ? (
                            <input
                              autoFocus
                              type="text"
                              value={editedDayTitle}
                              onChange={(event) => setEditedDayTitle(event.target.value)}
                              onFocus={(event) => event.currentTarget.select()}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') {
                                  event.preventDefault();
                                  event.currentTarget.blur();
                                } else if (event.key === 'Escape') {
                                  // Leaves the title as it was.
                                  event.preventDefault();
                                  event.stopPropagation();
                                  event.currentTarget.dataset.cancelled = 'yes';
                                  event.currentTarget.blur();
                                }
                              }}
                              onBlur={(event) => {
                                if (event.currentTarget.dataset.cancelled) setEditingTitleDay(null);
                                else handleDayTitleSave(day.day);
                              }}
                              enterKeyHint="done"
                              aria-label={`Title of day ${day.day}`}
                              placeholder="Name this day"
                              maxLength={80}
                              className="editorial-input font-display mb-2 -mx-1"
                              style={{ fontSize: '1.35rem', lineHeight: 1.25, paddingTop: '0.5rem', paddingBottom: '0.5rem' }}
                            />
                          ) : isEditingMode ? (
                            <h3 className="mb-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditedDayTitle(day.title);
                                  setEditingTitleDay(day.day);
                                }}
                                className="group/title w-full text-left font-display text-[1.375rem] md:text-3xl leading-tight rounded-xl -mx-1 px-1 hover:bg-[var(--accent-soft)] focus-visible:bg-[var(--accent-soft)] transition-colors"
                                style={{ color: 'var(--ink)' }}
                                aria-label={`Change the title of day ${day.day}: ${day.title}`}
                              >
                                <span className="line-clamp-2">
                                  <span className="underline decoration-dashed decoration-2 underline-offset-[6px]" style={{ textDecorationColor: 'var(--border)' }}>
                                    {day.title || 'Name this day'}
                                  </span>
                                  <Edit2 className="inline-block w-4 h-4 ml-2 -mt-1 opacity-50" aria-hidden />
                                </span>
                              </button>
                            </h3>
                          ) : (
                            <h3
                              className="font-display text-[1.375rem] md:text-3xl leading-tight mb-2 line-clamp-2 transition-colors cursor-pointer"
                              style={{ color: 'var(--ink)' }}
                              onClick={() => openDay(day.day)}
                            >
                              {day.title}
                            </h3>
                          )}
                          {(() => {
                            const { route, isDayTrip } = dayPlaces(day, dayBefore(customItinerary.days, day));
                            if (route.length < 2) return null;
                            return (
                              <p className="mb-2 flex flex-wrap items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--ink-muted)' }}>
                                <Train className="w-3.5 h-3.5 shrink-0" />
                                {isDayTrip && <span className="px-1.5 py-0.5 rounded-full" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>Day trip</span>}
                                {route.map((place, step) => (
                                  <span key={`${place}-${step}`} className="inline-flex items-center gap-1.5">
                                    {step > 0 && <ArrowRight className="w-3 h-3" />}
                                    {place}
                                  </span>
                                ))}
                              </p>
                            );
                          })()}

                          {isEditingMode && isMultiCountry && (
                            <div className="flex items-center gap-2 mb-2" onClick={(event) => event.stopPropagation()}>
                              <label htmlFor={`day-country-${day.day}`} className="text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--ink-muted)' }}>
                                Country
                              </label>
                              <select
                                id={`day-country-${day.day}`}
                                value={countryOf(day)}
                                onChange={(event) => handleDayCountryEdit(day.day, event.target.value)}
                                className="editorial-input is-compact"
                              >
                                {tripCountries.map((code) => (
                                  <option key={code} value={code}>{countryFlag(code)} {countryName(code)}</option>
                                ))}
                              </select>
                            </div>
                          )}

                          <div 
                            className={clsx(
                              "mt-auto pt-3 md:pt-4 flex items-center justify-between text-sm text-slate-500 dark:text-slate-400 border-t border-slate-50 dark:border-slate-800",
                              !isEditingMode && "cursor-pointer"
                            )}
                            onClick={() => !isEditingMode && openDay(day.day)}
                          >
                            {isEditingMode && editingCityIndex === day.day ? (
                              <div className="flex items-center gap-1.5">
                                <MapPin className="w-4 h-4 text-slate-400" />
                                <input
                                  autoFocus
                                  type="text"
                                  value={editedCity}
                                  onChange={(e) => setEditedCity(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleCityEdit(getDayIndexByNumber(day.day));
                                    }
                                  }}
                                  onBlur={() => handleCityEdit(getDayIndexByNumber(day.day))}
                                  className="editorial-input is-compact w-24"
                                  onClick={(e) => e.stopPropagation()}
                                />
                              </div>
                            ) : (
                              <div 
                                className={clsx(
                                  "flex items-center gap-1.5 min-w-0",
                                  isEditingMode && "cursor-pointer hover:text-rose-500"
                                )}
                                onClick={(e) => {
                                  if (isEditingMode) {
                                    e.stopPropagation();
                                    setEditedCity(day.city);
                                    setEditingCityIndex(day.day);
                                  }
                                }}
                              >
                                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: colourOfPlace(day.city) }} aria-hidden />
                                <span className="truncate">{day.city}</span>
                                {isMultiCountry && (
                                  <span title={countryName(countryOf(day))} aria-label={countryName(countryOf(day))}>{countryFlag(countryOf(day))}</span>
                                )}
                                {isEditingMode && <Edit2 className="w-3 h-3 opacity-50" />}
                              </div>
                            )}
                            <div className="text-[11px] md:text-xs bg-slate-50 dark:bg-slate-800 px-2 py-1 rounded-lg group-hover:bg-rose-50 dark:group-hover:bg-rose-900/30 group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors shrink-0 flex items-center gap-1.5">
                              <Utensils className="w-3 h-3" />
                              {day.activities.length} {day.activities.length === 1 ? 'spot' : 'spots'}
                            </div>
                          </div>

                          {isEditingMode && (() => {
                            const position = customItinerary.days.findIndex((entry) => entry.day === day.day);
                            const actionClass = 'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold disabled:opacity-35';
                            const actionStyle = { borderColor: 'var(--outline)', color: 'var(--ink)' };
                            return (
                              <div className="mt-3 flex flex-wrap gap-1.5" onClick={(event) => event.stopPropagation()}>
                                <button type="button" className={actionClass} style={actionStyle} disabled={position <= 0} onClick={() => handleMovePlan(position, -1)} aria-label={`Move day ${day.day}'s plan a day earlier`}>
                                  <ChevronLeft className="w-3.5 h-3.5" /> Earlier
                                </button>
                                <button type="button" className={actionClass} style={actionStyle} disabled={position >= customItinerary.days.length - 1} onClick={() => handleMovePlan(position, 1)} aria-label={`Move day ${day.day}'s plan a day later`}>
                                  Later <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                                <button type="button" className={actionClass} style={actionStyle} onClick={() => handleInsertDayAfter(position)} aria-label={`Add a day after day ${day.day}`}>
                                  <Plus className="w-3.5 h-3.5" /> Day after
                                </button>
                                <button type="button" className={actionClass} style={{ ...actionStyle, color: 'var(--ink-muted)' }} onClick={() => handleRemoveDay(day.day)} aria-label={`Remove day ${day.day}`}>
                                  <Trash2 className="w-3.5 h-3.5" /> Remove
                                </button>
                              </div>
                            );
                          })()}
                        </div>
                        )}
                      </motion.div>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </DragDropContext>
        )}

        {isEditingMode && customItinerary.days.length > 0 && (
          <div className="flex justify-center">
            <button type="button" onClick={() => setIsAddingDays(true)} className="pill-btn pill-soft inline-flex items-center gap-2">
              <CalendarPlus className="w-4 h-4" /> Add days
            </button>
          </div>
        )}

        {createPortal(
          <AnimatePresence>
            {isAddingDays && (
              <div className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center p-3 sm:p-4 pt-10 sm:pt-4 overflow-y-auto">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
                  onClick={() => setIsAddingDays(false)}
                />
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="add-days-title"
                  initial={{ opacity: 0, scale: 0.95, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 20 }}
                  className="editorial-card w-full max-w-md p-5 sm:p-6 relative z-10 my-auto"
                  style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--ink)' }}
                >
                  <button onClick={() => setIsAddingDays(false)} aria-label="Close" className="absolute top-2.5 right-2.5 w-11 h-11 grid place-items-center" style={{ color: 'var(--ink-muted)' }}>
                    <X className="w-5 h-5" />
                  </button>
                  <h3 id="add-days-title" className="font-display text-3xl pr-8">Add days</h3>
                  <p className="mt-2 mb-5 text-sm" style={{ color: 'var(--ink-muted)' }}>They go after day {customItinerary.days.length}.</p>
                  <DayPlanner
                    mode="add"
                    firstDayNumber={Math.max(0, ...customItinerary.days.map((day) => day.day)) + 1}
                    defaultStart={dayAfterTrip(customItinerary)}
                    firstCities={[]}
                    knownPlaces={tripPlaceNames}
                    countries={tripCountries}
                    defaultCountry={lastDay ? countryOf(lastDay) : undefined}
                    onPlan={handlePlannedDays}
                    onCancel={() => setIsAddingDays(false)}
                  />
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body,
        )}
        
        {filteredDays.length === 0 && customItinerary.days.length > 0 && (
          <div className="text-center py-20 text-slate-400">
            No days found matching "{searchQuery}"
          </div>
        )}

        {cover && customItinerary.days.length > 0 && !isEditingMode && !searchQuery && <div className="!mt-10 md:!mt-14">{cover}</div>}
      </div>
    );
  }

  if (!currentDay) {
    return (
      <div className="space-y-4 rounded-3xl border p-6 text-center" style={{ borderColor: 'var(--outline)', backgroundColor: 'var(--bg-elevated)' }}>
        <div className="text-sm font-medium" style={{ color: 'var(--ink-muted)' }}>
          This day is no longer available. Returning to the overview keeps the itinerary safe.
        </div>
        <div className="flex justify-center">
          <button
            onClick={() => showDay(null)}
            className="px-4 py-2 rounded-3xl text-sm font-medium"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
          >
            Back to Overview
          </button>
        </div>
      </div>
    );
  }

  const dayPhotoCount = dayPhotos[currentDay.day]?.length ?? 0;

  return (
    <div className="model-page">
      {openDayScene && <CityStage scene={openDayScene} onPick={pickOnModel} size={openDayScene.kind === 'city' && openDayScene.offers ? 'normal' : 'short'} stays={!isEditingMode && currentDay.activities.length > 0} aiming={placingName ? { name: placingName, onSpot: putStopAt, onCancel: () => setPlacingStop(null) } : null} adding={{ days: [{ day: currentDay.day, label: `Day ${currentDay.day}` }], add: (place) => addPlaceToDay(place, currentDay.day) }} />}
      <div className="model-body space-y-5">
      {/* Back to all days, edit, photos; then every day in one swipeable row */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => showDay(null)}
            className="pill-btn pill-sm pill-ghost !pl-2"
          >
            <ChevronLeft className="w-4 h-4" /> All days
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={() => { setIsTitleEditing(false); setEditingActivityIndex(null); setIsEditingMode(!isEditingMode); }}
              aria-pressed={isEditingMode}
              className={clsx('pill-btn pill-sm', isEditingMode ? 'pill-primary' : 'pill-ghost')}
            >
              {isEditingMode ? <Check className="w-4 h-4" /> : <Edit2 className="w-4 h-4" />}
              {isEditingMode ? 'Done' : 'Edit day'}
            </button>
            <button
              onClick={() => setGalleryDay(selectedDay)}
              aria-label={dayPhotoCount ? `Photos, ${dayPhotoCount}` : 'Photos'}
              className="pill-btn pill-sm pill-ghost"
            >
              <ImageIcon className="w-4 h-4" />
              Photos
              {dayPhotoCount > 0 && (
                <span
                  className="min-w-5 h-5 px-1 rounded-full text-[11px] font-bold flex items-center justify-center"
                  style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                >
                  {dayPhotoCount}
                </span>
              )}
            </button>
          </div>
        </div>
        <DayStrip
          days={customItinerary.days}
          dates={dayDates}
          selectedDay={currentDay.day}
          todayDay={todayDayNumber}
          onSelect={showDay}
        />
      </div>

      {/* Day Details — swipe left/right to change day on mobile */}
      <AnimatePresence mode="wait">
        <motion.div
          key={customItinerary.id + selectedDay}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="space-y-4 md:space-y-6"
          {...swipeHandlers}
        >
          <div>
            <div className="min-w-0">
              <div className="eyebrow mb-1">
                {currentDay.day === todayDayNumber ? 'Today · ' : ''}Day {currentDay.day}
                {dayDates.get(currentDay.day) ? ` · ${longDayDate(dayDates.get(currentDay.day)!)}` : currentDay.date ? ` · ${currentDay.date}` : ''}
              </div>
              
              {isEditingMode && isTitleEditing ? (
                <div className="flex items-center gap-2 mb-2 md:mb-3">
                  <input
                    autoFocus
                    type="text"
                    value={editedTitle}
                    onChange={(e) => setEditedTitle(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleTitleEdit(editedTitle)}
                    className="editorial-input w-full" style={{ fontSize: '1.5rem', fontWeight: 800 }}
                  />
                  <button 
                    onClick={() => handleTitleEdit(editedTitle)}
                    aria-label="Save the title"
                    className="w-11 h-11 shrink-0 grid place-items-center rounded-xl"
                    style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
                  >
                    <Save className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <h2 
                  className={clsx(
                    "font-display text-[1.75rem] md:text-[2rem] leading-[1.1] mb-2 flex items-center gap-3",
                    isEditingMode && "cursor-pointer hover:text-[var(--accent)] transition-colors"
                  )}
                  style={{ color: 'var(--ink)' }}
                  onClick={() => {
                    if (isEditingMode) {
                      setEditedTitle(currentDay.title);
                      setIsTitleEditing(true);
                    }
                  }}
                >
                  {currentDay.title}
                  {isEditingMode && <Edit2 className="w-5 h-5 opacity-50" />}
                </h2>
              )}

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium text-[15px]" style={{ color: 'var(--ink-muted)' }}>
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: colourOfPlace(currentDay.city) }} aria-hidden="true" />
                {currentPlaces && currentPlaces.route.length > 1
                  ? currentPlaces.route.map((place, step) => (
                      <span key={`${place}-${step}`} className="inline-flex items-center gap-1.5">
                        {step > 0 && <ArrowRight className="w-3.5 h-3.5" aria-label="then" />}
                        {place}
                      </span>
                    ))
                  : currentDay.city}
                {currentPlaces?.isDayTrip && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>Day trip</span>
                )}
                {isMultiCountry && (
                  <span>· {countryFlag(currentDayCountry)} {countryName(currentDayCountry)}</span>
                )}
              </div>
            </div>
          </div>

          {routeRealityChecks.length > 0 && (
            <div
              className="rounded-3xl border p-4 md:p-5 space-y-2"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--outline)',
              }}
            >
              <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
                <div className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800">
                  <Train className="w-4 h-4 text-rose-500" />
                </div>
                <h3 className="font-bold text-sm md:text-base">Getting between stops</h3>
              </div>
              <div className="space-y-2">
                {routeRealityChecks.map((check, index) => (
                  <div
                    key={`${check.fromName}-${check.toName}-${index}`}
                    className={clsx("rounded-2xl border px-3 py-2 text-xs md:text-sm")}
                    style={check.isWarning
                      ? {
                          borderColor: 'color-mix(in srgb, var(--warn) 40%, var(--border))',
                          backgroundColor: 'color-mix(in srgb, var(--warn) 10%, var(--bg-elevated))',
                        }
                      : {
                          borderColor: 'var(--outline)',
                          backgroundColor: 'color-mix(in srgb, var(--bg) 70%, var(--bg-elevated))',
                        }}
                  >
                    <div className="font-semibold text-slate-700 dark:text-slate-200">
                      {check.fromName} → {check.toName}
                    </div>
                    <div className="text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span>{check.distanceKm.toFixed(1)} km apart</span>
                      <span>about {check.estimatedTravelMinutes} min to get there</span>
                      {check.gapMinutes !== null && <span>{check.gapMinutes} min between them</span>}
                    </div>
                    {check.isWarning && (
                      <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        That may not be enough time to get there.
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {!isEditingMode && currentDay.activities.length === 0 && (
            <div className="editorial-card p-5">
              <p className="text-lg font-bold" style={{ letterSpacing: '-0.02em' }}>Nothing planned yet</p>
              <p className="mt-1 text-[15px]" style={{ color: 'var(--ink-muted)' }}>
                {openDayScene?.kind === 'city' && openDayScene.offers > 0 ? `Tap a place on the model to put it on day ${currentDay.day}, or add your own.` : 'Add the first place you want to go.'}
              </p>
              <button type="button" onClick={() => handleAddActivity(currentDay.day)} className="pill-btn pill-primary mt-4 min-h-11">
                <Plus className="w-4 h-4" aria-hidden="true" /> Add a stop
              </button>
            </div>
          )}

          <div className="space-y-4">
            {sortedCurrentActivities.map(({ activity, originalIndex }, idx) => (
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.08, duration: 0.4, ease: 'easeOut' }}
                key={activity.id || `${activity.name}-${activity.time}-${originalIndex}`}
                id={`stop-${stopKey(currentDay.day, originalIndex)}`}
                className={clsx('relative clears-stage', isEditingMode && '[&_h4]:pr-11')}
              >
                {currentPlaces && currentPlaces.route.length > 1 && (() => {
                  const here = currentPlaces.placeOf[originalIndex];
                  const previous = idx > 0 ? currentPlaces.placeOf[sortedCurrentActivities[idx - 1].originalIndex] : null;
                  if (previous !== null && previous.toLowerCase() === here.toLowerCase()) return null;
                  return (
                    <div className="mb-2 mt-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: colourOfPlace(here) }}>
                      <MapPin className="w-3.5 h-3.5" /> {here}
                      <span className="flex-1 h-px" style={{ backgroundColor: 'var(--border)' }} aria-hidden />
                    </div>
                  );
                })()}
                {(originalIndex === todayStops.current || originalIndex === todayStops.next) && (
                  <div className="tag mb-1.5 ml-1">
                    {originalIndex === todayStops.current ? 'Now' : 'Next'}
                  </div>
                )}
                <div className="relative">
                <ActivityItem
                  key={isEditingMode && editingActivityIndex === originalIndex ? 'editor' : 'view'}
                  activity={activity}
                  number={idx + 1}
                  isUpClose={focusedStop === stopKey(currentDay.day, originalIndex)}
                  onLook={() => pickOnModel(stopKey(currentDay.day, originalIndex))}
                  spot={spotOf(stopKey(currentDay.day, originalIndex))}
                  onPlace={() => setPlacingStop(stopKey(currentDay.day, originalIndex))}
                  costSign={dayCostSign}
                  localMap={dayLocalMap}
                  isEditing={isEditingMode && editingActivityIndex === originalIndex}
                  onEdit={(updated) => handleUpdateActivity(currentDay.day, originalIndex, updated)}
                  onCancel={() => setEditingActivityIndex(null)}
                  onDelete={() => handleDeleteActivity(currentDay.day, originalIndex)}
                />
                
                {isEditingMode && editingActivityIndex !== originalIndex && (
                  <button 
                    onClick={() => setEditingActivityIndex(originalIndex)}
                    aria-label={`Edit ${activity.name}`}
                    className="absolute top-3 right-3 w-11 h-11 flex items-center justify-center rounded-xl" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-deep)' }}
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                )}
                </div>
              </motion.div>
            ))}

            {!isEditingMode && currentDay.activities.length > 0 && (
              <button type="button" onClick={() => handleAddActivity(currentDay.day)} className="pill-btn pill-ghost w-full justify-center min-h-12">
                <Plus className="w-4 h-4" aria-hidden="true" /> Add a stop
              </button>
            )}

            {isEditingMode && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  onClick={() => handleAddActivity(currentDay.day)}
                  className="w-full py-4 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-3xl flex items-center justify-center gap-2 text-slate-400 dark:text-slate-500 hover:border-rose-300 hover:text-rose-500 transition-all"
                >
                  <Plus className="w-5 h-5" />
                  Add a plan
                </button>
                <button
                  onClick={() => setIsPlanningDayTrip(true)}
                  className="w-full py-4 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-3xl flex items-center justify-center gap-2 text-slate-400 dark:text-slate-500 hover:border-rose-300 hover:text-rose-500 transition-all"
                >
                  <Train className="w-5 h-5" />
                  Day trip from {currentPlaces?.start || currentDay.city}
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
      </div>

      {currentDay && currentPlaces && (
        <DayTripDialog
          open={isPlanningDayTrip}
          from={currentPlaces.start}
          endsIn={currentPlaces.end}
          suggestions={tripPlaceNames.filter((place) => place.toLowerCase() !== currentPlaces.start.toLowerCase())}
          plansBetween={plansBetween}
          onConfirm={handleAddDayTrip}
          onClose={() => setIsPlanningDayTrip(false)}
        />
      )}

      {/* Add Activity Modal, on top of the page (and the phone tab bar) */}
      {createPortal(<AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={closeAdd}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl p-6 relative z-10 border border-slate-100 dark:border-slate-800"
            >
              <button 
                onClick={closeAdd}
                aria-label="Close"
                className="absolute top-2.5 right-2.5 w-11 h-11 grid place-items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-6 pr-8">Add a place or plan</h3>
              
              {/* Search Integration */}
                <div className="mb-6 relative">
                  <form onSubmit={handleSearch} className="relative">
                    <input
                      type="text"
                      value={placeQuery}
                      onChange={(e) => setPlaceQuery(e.target.value)}
                      placeholder="Search for a place"
                      className="editorial-input w-full" style={{ paddingLeft: '2.5rem' }}
                    />
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" aria-hidden="true" />
                    <button 
                      type="submit"
                      aria-label="Search"
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-lg"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)', border: '1px solid var(--outline)' }}
                      disabled={isSearching}
                    >
                      {isSearching ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-xl animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                    </button>
                  </form>

                {/* Search Results Dropdown */}
                {searchResults.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-100 dark:border-slate-700 max-h-64 overflow-y-auto z-20">
                    {searchResults.map((place, i) => (
                      <div key={i} className="p-3 border-b dark:border-slate-700 last:border-0 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors">
                        <div 
                          className="cursor-pointer mb-3"
                          onClick={() => {
                            setNewActivity((prev) => ({
                              ...prev,
                              name: place.display_name.split(',')[0],
                              location: place.display_name.split(',').slice(1, 3).join(','),
                              coordinates: [parseFloat(place.lat), parseFloat(place.lon)],
                              place: placeFromAddress(place.display_name) ?? prev.place
                            }));
                            setSearchResults([]);
                            setPlaceQuery('');
                          }}
                        >
                          <h4 className="font-bold text-slate-900 dark:text-white text-sm line-clamp-1">{place.display_name.split(',')[0]}</h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">{place.display_name}</p>
                        </div>
                        
                        <div className="flex gap-2">
                          <a 
                            href={`https://www.google.com/search?q=${encodeURIComponent(place.display_name)}&tbm=isch`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 min-h-10 bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[13px] font-bold rounded-xl border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600 flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <Camera className="w-3 h-3" /> View photos
                          </a>
                          <button 
                            onClick={() => {
                              setNewActivity((prev) => ({
                                ...prev,
                                name: place.display_name.split(',')[0],
                                location: place.display_name.split(',').slice(1, 3).join(','),
                                coordinates: [parseFloat(place.lat), parseFloat(place.lon)],
                                place: placeFromAddress(place.display_name) ?? prev.place
                              }));
                              setSearchResults([]);
                              setPlaceQuery('');
                            }}
                            className="flex-1 min-h-10 bg-emerald-700 text-white text-[13px] font-bold rounded-xl hover:bg-emerald-800 flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <Plus className="w-3 h-3" /> Add
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {modalChoices.length > 1 && (
                <div className="mb-4 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>Where</div>
                  <div className="flex flex-wrap gap-1.5">
                    {modalChoices.map((place) => {
                      const chosen = (newActivity.place || modalInferredPlace).toLowerCase() === place.toLowerCase();
                      return (
                        <button
                          key={place}
                          type="button"
                          aria-pressed={chosen}
                          onClick={() => setNewActivity((prev) => ({
                            ...prev,
                            // The place its time already puts it in needs no saying.
                            place: place.toLowerCase() === modalInferredPlace.toLowerCase() ? undefined : place,
                          }))}
                          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold border transition-colors"
                          style={chosen
                            ? { backgroundColor: 'var(--accent)', color: 'var(--accent-ink)', borderColor: 'var(--accent)' }
                            : { borderColor: 'var(--outline)', color: 'var(--ink)' }}
                        >
                          <MapPin className="w-3.5 h-3.5" /> {place}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Form Fields */}
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="add-name" className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Name</label>
                    <input id="add-name"
                      type="text"
                      value={newActivity.name}
                      onChange={(e) => setNewActivity({...newActivity, name: e.target.value})}
                      placeholder="e.g. Museum"
                      className="editorial-input w-full"
                    />
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="add-time" className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Time</label>
                    <div className="relative">
                      <input id="add-time"
                        type="time"
                        value={newActivity.time}
                        onChange={(e) => setNewActivity({...newActivity, time: e.target.value})}
                        className="editorial-input w-full"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="add-address" className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Location</label>
                  <div className="relative">
                    <input id="add-address"
                      type="text"
                      value={newActivity.location}
                      onChange={(e) => setNewActivity({...newActivity, location: e.target.value})}
                      placeholder="Address or area"
                      className="editorial-input w-full" style={{ paddingLeft: '2.5rem' }}
                    />
                    <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" aria-hidden="true" />
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="add-kind" className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Category</label>
                  <div className="relative">
                    <select id="add-kind"
                      value={newActivity.type}
                      onChange={(e) => setNewActivity({...newActivity, type: e.target.value as ActivityType})}
                      className="editorial-select w-full"
                    >
                      {ICON_OPTIONS.map(opt => (
                        <option key={opt.id} value={opt.id}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="add-notes" className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Description</label>
                  <textarea id="add-notes"
                    value={newActivity.description}
                    onChange={(e) => setNewActivity({...newActivity, description: e.target.value})}
                    placeholder="Add details..."
                    className="editorial-textarea w-full" style={{ resize: 'none', minHeight: '5rem' }}
                  />
                </div>

                {/* Google Links Preview if location set */}
                {newActivity.name && (
                  <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <a 
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(newActivity.name + ' ' + (newActivity.location || ''))}`}
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold transition-colors"
                      style={{
                        backgroundColor: 'var(--bg)',
                        color: 'var(--accent)',
                      }}
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> See it on Google Maps
                    </a>
                    {dayLocalMap && (
                      <a
                        href={dayLocalMap.url(`${newActivity.name} ${newActivity.location || ''}`.trim())}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold transition-colors"
                        style={{ backgroundColor: 'var(--bg)', color: 'var(--accent)' }}
                      >
                        <MapPin className="w-3.5 h-3.5" /> {dayLocalMap.name}
                      </a>
                    )}
                    <a 
                      href={`https://www.google.com/search?q=${encodeURIComponent(newActivity.name + ' ' + (newActivity.location || ''))}&tbm=isch`}
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex-1 flex items-center justify-center gap-2 py-2 bg-slate-50 dark:bg-slate-800 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5" /> View photos
                    </a>
                  </div>
                )}

                <button
                  onClick={confirmAddActivity}
                  disabled={!newActivity.name}
                  className="pill-btn pill-primary w-full justify-center min-h-12 mt-4"
                >
                  <Save className="w-5 h-5" />
                  Save to this day
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>, document.body)}

      {/* Photo Gallery Modal */}
      <PhotoGallery
        itineraryId={customItinerary.id}
        dayNumber={galleryDay!}
        dayTitle={customItinerary.days.find(d => d.day === galleryDay)?.title || ''}
        isOpen={galleryDay !== null}
        onClose={() => setGalleryDay(null)}
      />
    </div>
  );
};





