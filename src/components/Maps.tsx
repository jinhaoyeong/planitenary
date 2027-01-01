import { ParkButton, ParkMaps } from './parks/ParkButton';
import { useState, useMemo, useEffect } from 'react';
import type { Itinerary, Activity, ActivityType } from '../data';
import { MapPin, Utensils, Camera, Landmark, Footprints, Train, Search, Plus, X, Save, ExternalLink, ArrowRight, Edit2 } from 'lucide-react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { MapContainer, TileLayer, Marker, Popup, ZoomControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { googleMapsSearchUrl, packFor } from '../lib/destinationPacks';
import { useDayCountries } from '../hooks/useDayCountries';

import { PageHeader } from './ui/PageHeader';
import { dayPlaces } from '../lib/dayRoute';
import { cityCenters, knownCoordinates } from '../lib/placeCoordinates';
import { tripPin } from '../lib/tripPin';
import type { SearchResult } from '../lib/askMap';
import { daysWithPlace, isListed, stopKey, wholeCityScene, type ModelCity, type NewPlace } from '../lib/cityScenes';
import { useModelCities } from '../hooks/useModelCities';
import { CityStage, CitySwitch } from './city/CityStage';

L.Marker.prototype.options.icon = tripPin;

interface MapsProps {
  itinerary: Itinerary;
  onItineraryChange?: (itinerary: Itinerary) => void;
  /** Opens a stop's day, at the stop. */
  onOpenStop?: (key: string) => void;
  /** What to show while the trip has no days yet. */
  blankCities?: ModelCity[];
  /** Keeps a sight picked before there are days. */
  onWish?: (place: NewPlace, day: number | null, city: string) => void;
}

interface LocationItem {
  activity: Activity;
  day: number;
  city: string;
  date: string;
  coords: [number, number];
  dayIndex: number;
  activityIndex: number;
}

const ActivityIcon = ({ type }: { type: ActivityType }) => {
  switch (type) {
    case 'food': return <Utensils className="w-[18px] h-[18px]" />;
    case 'sight': return <Camera className="w-[18px] h-[18px]" />;
    case 'culture': return <Landmark className="w-[18px] h-[18px]" />;
    case 'walk': return <Footprints className="w-[18px] h-[18px]" />;
    case 'travel': return <Train className="w-[18px] h-[18px]" />;
    default: return <MapPin className="w-[18px] h-[18px]" />;
  }
};

const activityTypeLabels: Record<ActivityType, string> = {
  food: 'Restaurants',
  sight: 'Attractions',
  culture: 'Cultural Sites',
  walk: 'Walking Areas',
  nature: 'Nature & Parks',
  travel: 'Transport',
  flight: 'Flights',
  cafe: 'Cafes',
  shop: 'Shopping',
  nightlife: 'Nightlife',
  other: 'Other'
};

// Component to recenter map when locations change
const MapUpdater = ({ center }: { center: [number, number] }) => {
  const map = useMap();
  useEffect(() => {
    map.setView(center, 13);
  }, [center, map]);
  return null;
};

export const Maps = ({ itinerary, onItineraryChange, onOpenStop, blankCities, onWish }: MapsProps) => {
  const { options: dayCountries, countryOf } = useDayCountries(itinerary);
  /** The cities as a model, or the streets as they are. */
  const [view, setView] = useState<'model' | 'streets'>('model');
  const [modelCityName, setModelCityName] = useState<string | null>(null);
  /** The place picked on the map or in the list, by its stop's key. */
  const [pickedStop, setPickedStop] = useState<string | null>(null);
  /** The stop whose spot is being chosen on the model. */
  const [aimingAt, setAimingAt] = useState<string | null>(null);
  const [selectedCity, setSelectedCity] = useState<string>('All Cities');
  const [selectedType, setSelectedType] = useState<string>('All Locations');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  /** What to say when a search brought nothing. */
  const [searchNote, setSearchNote] = useState('');
  const [editSearchNote, setEditSearchNote] = useState('');
  const [editLocationQuery, setEditLocationQuery] = useState('');
  const [editLocationResults, setEditLocationResults] = useState<SearchResult[]>([]);
  const [isEditSearching, setIsEditSearching] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingLocation, setEditingLocation] = useState<LocationItem | null>(null);
  
  // Form state for adding activity
  const [newActivity, setNewActivity] = useState<Partial<Activity>>({
    type: 'sight',
    time: '10:00',
    description: '',
    cost: ''
  });
  const [selectedDay, setSelectedDay] = useState<number>(1);
  // Amap or Naver Map beside Google Maps, when the place is going on a day in China or Korea.
  const selectedDayPlan = itinerary.days.find((day) => day.day === selectedDay);
  const localMap = packFor(selectedDayPlan ? countryOf(selectedDayPlan) : dayCountries[0]).localMap;
  const [hasSelection, setHasSelection] = useState(false);
  const [editActivity, setEditActivity] = useState<Partial<Activity>>({
    type: 'sight',
    time: '10:00',
    description: '',
    cost: ''
  });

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
    return [...activities].sort((a, b) => {
      const aTime = normalizeTimeInput(a.time);
      const bTime = normalizeTimeInput(b.time);
      if (!aTime && !bTime) return 0;
      if (!aTime) return 1;
      if (!bTime) return -1;
      return aTime.localeCompare(bTime);
    });
  };

  const searchPlaces = async (query: string, limit = 5) => {
    const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=${limit}&addressdetails=1`);
    if (!response.ok) throw new Error(`The map did not answer (${response.status}).`);
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  };

  const noteFor = (query: string) => `Nothing found for “${query.trim()}”. Try a shorter name, or the name in English.`;
  const NO_ANSWER = 'The search didn’t work. Check your connection, then try again.';

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    
    setIsSearching(true);
    setSearchNote('');
    try {
      const data = await searchPlaces(searchQuery, 5);
      setSearchResults(data);
      if (!data.length) setSearchNote(noteFor(searchQuery));
    } catch (err) {
      console.error("Search failed", err);
      setSearchResults([]);
      setSearchNote(NO_ANSWER);
    } finally {
      setIsSearching(false);
    }
  };

  const handleEditLocationSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editLocationQuery.trim()) return;

    setIsEditSearching(true);
    setEditSearchNote('');
    try {
      const data = await searchPlaces(editLocationQuery, 5);
      setEditLocationResults(data);
      if (!data.length) setEditSearchNote(noteFor(editLocationQuery));
    } catch (err) {
      console.error("Search failed", err);
      setEditLocationResults([]);
      setEditSearchNote(NO_ANSWER);
    } finally {
      setIsEditSearching(false);
    }
  };

  const selectEditLocation = (place: SearchResult) => {
    setHasSelection(true);
    setEditActivity(prev => ({
      ...prev,
      name: !prev.name || prev.name === 'New Activity' ? place.display_name.split(',')[0] : prev.name,
      location: place.display_name.split(',').slice(1, 3).join(','),
      coordinates: [parseFloat(place.lat), parseFloat(place.lon)]
    }));
    setEditLocationResults([]);
    setEditLocationQuery('');
  };

  const openAddModal = (place: SearchResult) => {
    // With no days to put it on, it stands on the model until there are some.
    if (blankCities && onWish && modelCity) {
      onWish({ name: place.display_name.split(',')[0], type: 'sight', coords: [parseFloat(place.lat), parseFloat(place.lon)] }, null, modelCity.name);
      setSearchQuery('');
      setSearchResults([]);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setNewActivity({
      name: place.display_name.split(',')[0],
      location: place.display_name.split(',').slice(1, 3).join(','),
      type: 'sight',
      time: '10:00',
      description: '',
      cost: '',
      coordinates: [parseFloat(place.lat), parseFloat(place.lon)]
    });
    
    // Try to guess the day based on city if possible
    const city = place.address?.city || place.address?.town || place.address?.county || '';
    const dayMatch = itinerary.days.find(d => d.city.includes(city));
    if (dayMatch) setSelectedDay(dayMatch.day);
    
    setShowAddModal(true);
  };

  const confirmAddActivity = () => {
    if (!onItineraryChange || !newActivity.name) return;

    const activityToAdd: Activity = {
      name: newActivity.name!,
      type: newActivity.type as ActivityType || 'other',
      time: normalizeTimeInput(newActivity.time) || '10:00',
      description: newActivity.description || 'Added from Maps',
      location: newActivity.location || '',
      cost: newActivity.cost || '',
      coordinates: newActivity.coordinates
    };

    const updatedDays = itinerary.days.map(day => {
      if (day.day === selectedDay) {
        return {
          ...day,
          activities: sortActivitiesByTime([...day.activities, activityToAdd])
        };
      }
      return day;
    });

    onItineraryChange({ ...itinerary, days: updatedDays });
    // The model goes to it, so it is seen where it landed.
    const itsDay = updatedDays.find((day) => day.day === selectedDay);
    const itsPlace = itsDay?.activities.findIndex((activity) => activity.name === activityToAdd.name && activity.time === activityToAdd.time) ?? -1;
    if (itsDay && itsPlace >= 0) {
      setModelCityName(itsDay.city.trim());
      setPickedStop(stopKey(itsDay.day, itsPlace));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setShowAddModal(false);
    setSearchQuery('');
    setSearchResults([]);
  };

  const resolveCoordinates = async (activity: Partial<Activity>) => {
    const query = [activity.name, activity.location].filter(Boolean).join(' ').trim();
    if (!query) return undefined;
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1&addressdetails=1`);
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        return [parseFloat(data[0].lat), parseFloat(data[0].lon)] as [number, number];
      }
    } catch (err) {
      console.error("Coordinate lookup failed", err);
    }
    return undefined;
  };

  const openEditModal = (item: LocationItem) => {
    setHasSelection(false);
    setEditingLocation(item);
    setEditActivity({
      name: item.activity.name,
      location: item.activity.location || '',
      type: item.activity.type,
      time: normalizeTimeInput(item.activity.time) || '10:00',
      description: item.activity.description || '',
      cost: item.activity.cost || '',
      coordinates: item.activity.coordinates
    });
    setEditLocationQuery('');
    setEditLocationResults([]);
    setShowEditModal(true);
  };

  const confirmEditActivity = async () => {
    if (!onItineraryChange || !editingLocation || !editActivity.name) return;
    const originalActivity = itinerary.days[editingLocation.dayIndex]?.activities[editingLocation.activityIndex];
    if (!originalActivity) return;

    const mergedActivity: Activity = {
      ...originalActivity,
      name: editActivity.name,
      location: editActivity.location || '',
      type: editActivity.type as ActivityType || originalActivity.type,
      time: normalizeTimeInput(editActivity.time) || '10:00',
      description: editActivity.description || '',
      cost: editActivity.cost || '',
      coordinates: editActivity.coordinates
    };

    const locationChanged = mergedActivity.location !== originalActivity.location || mergedActivity.name !== originalActivity.name;
    if (locationChanged && !hasSelection) {
      const nextCoords = await resolveCoordinates(mergedActivity);
      mergedActivity.coordinates = nextCoords;
    }

    const updatedDays = itinerary.days.map((day, dayIdx) => {
      if (dayIdx !== editingLocation.dayIndex) return day;
      const updatedActivities = day.activities.map((activity, activityIdx) =>
        activityIdx === editingLocation.activityIndex ? mergedActivity : activity
      );
      return {
        ...day,
        activities: sortActivitiesByTime(updatedActivities)
      };
    });

    onItineraryChange({ ...itinerary, days: updatedDays });
    setShowEditModal(false);
    setEditingLocation(null);
  };

  const ownCities = useModelCities(itinerary);
  const coordsOf = useMemo(() => new Map(ownCities.flatMap(({ stops }) => stops.flatMap(({ key, coords }) => (coords ? [[key, coords] as const] : [])))), [ownCities]);

  // Extract all locations from the itinerary
  const everyStop = useMemo(() => {
    // Helper to get coordinates
    const getCoordinates = (city: string, activity: Activity, key: string): [number, number] => {
      // Where the model has it: the measured place, or the one that was saved.
      const stop = coordsOf.get(key);
      if (stop) return stop;
      const known = activity.coordinates ?? knownCoordinates(activity.name);
      if (known) return known;

      // Fallback to city center with offset
      const center = cityCenters[city] || [35.8617, 104.1954];
      // Deterministic offset based on name string length to keep markers stable but separated
      const offset = (activity.name.length % 10) * 0.002;
      return [center[0] + offset, center[1] + offset];
    };
    const locations: LocationItem[] = [];
    itinerary.days.forEach((day, dayIndex) => {
      // A day trip's stops are filed under the place they're in: Nara, not Osaka.
      const { placeOf } = dayPlaces(day, dayIndex > 0 ? itinerary.days[dayIndex - 1] : null);
      day.activities.forEach((activity, activityIndex) => {
        const city = placeOf[activityIndex] || day.city;
        locations.push({
          activity,
          day: day.day,
          city,
          date: day.date,
          coords: getCoordinates(city, activity, stopKey(day.day, activityIndex)),
          dayIndex,
          activityIndex
        });
      });
    });
    return locations;
  }, [itinerary, coordsOf]);
  // A check-in or a train without an address stands on the model, but is no place to list.
  const allLocations = useMemo(() => everyStop.filter(({ activity }) => activity.location || activity.type !== 'travel'), [everyStop]);

  // Extract unique cities
  const cities = ['All Cities', ...Array.from(new Set(allLocations.map(l => l.city)))];

  // Extract unique types present in the itinerary
  const availableTypes = Array.from(new Set(allLocations.map(l => l.activity.type)));
  
  const plannedCities = blankCities ?? ownCities;
  const modelCity = plannedCities.find((city) => city.name === modelCityName) ?? plannedCities[0];
  const scene = useMemo(() => (modelCity ? wholeCityScene(modelCity, pickedStop, 6) : null), [modelCity, pickedStop]);
  const showsModel = view === 'model' && scene !== null;
  const modelStops = useMemo(() => new Set(modelCity?.stops.map((stop) => stop.key)), [modelCity]);

  const keyOf = (item: LocationItem) => stopKey(item.day, item.activityIndex);
  // The model shows one city; the street map any of them, or all.
  const filteredLocations = allLocations.filter((item) => {
    const cityMatch = showsModel ? modelStops.has(keyOf(item)) : selectedCity === 'All Cities' || item.city === selectedCity;
    const typeMatch = selectedType === 'All Locations' || activityTypeLabels[item.activity.type] === selectedType;
    return cityMatch && typeMatch;
  });
  const adding = blankCities && onWish
    ? { days: [], add: onWish }
    : onItineraryChange && modelCity
      ? {
        days: itinerary.days.filter((day) => modelStops.size === 0 || day.city.trim().toLowerCase() === modelCity.name.toLowerCase()).map((day) => ({ day: day.day, label: `Day ${day.day}` })),
        add: (place: NewPlace, day: number | null) => { if (day !== null) onItineraryChange({ ...itinerary, days: daysWithPlace(itinerary.days, day, place) }); },
      }
      : undefined;
  const picked = everyStop.find((item) => keyOf(item) === pickedStop);
  const pick = (key: string) => { setAimingAt(null); setPickedStop((current) => (current === key ? null : key)); };
  const pickedOnModel = modelCity?.stops.find(({ key }) => key === pickedStop);
  /** Its spot can be chosen by hand when nobody knows it, and again afterwards. */
  const canMove = Boolean(onItineraryChange && pickedOnModel && (pickedOnModel.isRough || (picked?.activity.coordinates && !isListed(pickedOnModel.name, modelCity?.name ?? ''))));
  /* A stop the map can't find: its spot is tapped on the model. */
  const startAiming = () => {
    setAimingAt(pickedStop);
  };
  const putStopAt = (coordinates: [number, number]) => {
    onItineraryChange?.({ ...itinerary, days: itinerary.days.map((day) => ({ ...day, activities: day.activities.map((activity, index) => (stopKey(day.day, index) === aimingAt ? { ...activity, coordinates } : activity)) })) });
    setAimingAt(null);
  };

  // The picked place, else the first one listed, else the trip's first city.
  const centredOn = !showsModel && picked ? picked : filteredLocations[0];
  const [centreLat, centreLng] = centredOn?.coords ?? cityCenters[itinerary.cities[0]] ?? [20, 0];
  const mapCenter = useMemo((): [number, number] => [centreLat, centreLng], [centreLat, centreLng]);

  return (
    <div className="model-page">
      {showsModel ? (
        <CityStage scene={scene} onPick={pick} size="tall" tilts adding={adding} aiming={aimingAt && pickedOnModel ? { name: pickedOnModel.name, onSpot: putStopAt, onCancel: () => setAimingAt(null) } : null}>
          <CitySwitch cities={plannedCities.map((city) => city.name)} selected={modelCity.name} onSelect={(name) => { setModelCityName(name); setPickedStop(null); }} />
        </CityStage>
      ) : (
        <div className="city-stage is-tall z-0">
          <MapContainer
            zoomControl={false}
            // Avoid a pending Leaflet zoom callback after leaving this tab.
            zoomAnimation={false}
            center={mapCenter}
            zoom={allLocations.length > 0 || itinerary.cities.length > 0 ? 13 : 2}
            style={{ height: '100%', width: '100%' }}
          >
            {/* Out of the way of a pin's note, which opens towards the top. */}
            <ZoomControl position="bottomleft" />
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapUpdater center={mapCenter} />
            {filteredLocations.map((item) => (
              <Marker key={keyOf(item)} position={item.coords} alt={item.activity.name} title={item.activity.name}>
                <Popup>
                  <div className="min-w-[200px]">
                    <h3 className="font-bold text-[15px] mb-1" style={{ color: 'var(--ink)' }}>{item.activity.name}</h3>
                    <p className="text-[13px] !my-1" style={{ color: 'var(--ink-muted)' }}>{item.activity.description}</p>
                    <span className="text-[13px] font-semibold" style={{ color: 'var(--ink)' }}>Day {item.day} in {item.city}</span>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      )}

      <div className="model-body space-y-5">
      {/* What was picked, and where to go from it. */}
      {picked && showsModel && (
        <section aria-label="Picked place" className="editorial-card p-4" style={{ boxShadow: 'var(--shadow-soft)' }}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-bold leading-snug" style={{ color: 'var(--ink)', letterSpacing: '-0.02em' }}>{picked.activity.name}</h2>
              <p className="mt-0.5 text-[15px]" style={{ color: 'var(--ink-muted)' }}>
                Day {picked.day}{picked.activity.time ? ` at ${picked.activity.time}` : ''}{picked.activity.location ? `, ${picked.activity.location}` : ''}
              </p>
              {pickedOnModel?.isRough && (
                <p className="mt-1 text-[15px]" style={{ color: 'var(--ink-muted)' }}>
                  {pickedOnModel.isUnknown ? 'The map has no place with this name, so it stands close to your other stops.' : 'It has no place of its own yet, so it stands close to your other stops.'}
                </p>
              )}
            </div>
            <button type="button" onClick={() => setPickedStop(null)} aria-label="Show the whole city" className="w-11 h-11 -m-1.5 grid place-items-center shrink-0" style={{ color: 'var(--ink-muted)' }}>
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <ParkButton name={picked.activity.name} city={picked.city} />
            {onOpenStop && (
              <button type="button" onClick={() => onOpenStop(keyOf(picked))} className="pill-btn pill-sm pill-primary">Open day {picked.day}</button>
            )}
            {canMove && (
              <button type="button" onClick={startAiming} className="pill-btn pill-sm pill-ghost"><MapPin className="w-4 h-4" aria-hidden="true" /> {pickedOnModel?.isRough ? 'Show where it is' : 'Move it on the model'}</button>
            )}
            <a
              href={googleMapsSearchUrl([picked.activity.name, picked.activity.location, picked.city].filter(Boolean).join(' '))}
              target="_blank"
              rel="noopener noreferrer"
              className="pill-btn pill-sm pill-ghost"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" /> Google Maps
            </a>
          </div>
        </section>
      )}

      <PageHeader title="Map" subtitle={showsModel ? 'Tap a building to see what it is.' : 'Every place in the plan, on the real streets.'} />

      {scene && (
        <div className="flex p-1 gap-1 rounded-2xl" style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--outline)' }} role="group" aria-label="Kind of map">
          {([['model', 'Model'], ['streets', 'Street map']] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              aria-pressed={view === id}
              className="flex-1 min-h-11 px-3 rounded-xl text-[15px] font-semibold transition-colors"
              style={view === id ? { backgroundColor: 'var(--pick)', color: 'var(--pick-ink)' } : { color: 'var(--ink)' }}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <ParkMaps city={modelCity?.name ?? ''} stops={modelCity?.stops ?? []} />

      {/* Search Section */}
      <div className="relative z-20">
        <form onSubmit={handleSearch} className="relative">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setSearchNote(''); }}
            placeholder="Search for a place to add"
            aria-label="Search for a place to add"
            className="editorial-input" style={{ paddingLeft: '2.9rem', paddingRight: '3.4rem', minHeight: '3.1rem' }}
          />
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 pointer-events-none" aria-hidden="true" />
          <button 
            type="submit"
            aria-label="Search"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-lg"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)', border: '1px solid var(--outline)' }}
            disabled={isSearching}
          >
            {isSearching ? <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-lg animate-spin" /> : <ArrowRight className="w-4 h-4" />}
          </button>
        </form>
        <p role="status" className="text-sm text-slate-600 dark:text-slate-300 mt-3 empty:hidden">{searchNote}</p>

        <AnimatePresence>
          {searchResults.length > 0 && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="mt-4 grid grid-cols-1 gap-3 max-h-[400px] overflow-y-auto"
            >
              {searchResults.map((place, i) => (
                <div key={i} className="flex gap-4 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700/50 hover:border-emerald-200 dark:hover:border-emerald-500/30 transition-all group">
                  <div className="flex-1 flex flex-col justify-between">
                    <div onClick={() => openAddModal(place)} className="cursor-pointer">
                      <h4 className="font-bold text-slate-900 dark:text-white line-clamp-1 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">
                        {place.display_name.split(',')[0]}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">{place.display_name}</p>
                    </div>
                    
                    <div className="flex gap-2 mt-3">
                      <a 
                        href={`https://www.google.com/search?q=${encodeURIComponent(place.display_name)}&tbm=isch`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-2 bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600 flex items-center justify-center gap-2 transition-colors"
                      >
                        <Camera className="w-3.5 h-3.5" /> View photos
                      </a>
                      <button 
                        onClick={() => openAddModal(place)}
                        className="flex-1 py-2 bg-emerald-500 text-white text-xs font-bold rounded-xl hover:bg-emerald-600 flex items-center justify-center gap-2 transition-colors shadow-sm shadow-emerald-500/20"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Filters: the city is picked on the model itself. */}
      <div className="space-y-2.5">
        {!showsModel && cities.length > 2 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="City">
            {cities.map((city) => (
              <button key={city} type="button" onClick={() => { setSelectedCity(city); setPickedStop(null); }} aria-pressed={selectedCity === city} className="filter-chip">
                {city === 'All Cities' ? 'All cities' : city}
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-2 overflow-x-auto -mx-4 px-4 lg:mx-0 lg:px-0 lg:flex-wrap [scrollbar-width:none]" role="group" aria-label="Kind of place">
          <button type="button" onClick={() => setSelectedType('All Locations')} aria-pressed={selectedType === 'All Locations'} className="filter-chip shrink-0">Everything</button>
          {availableTypes.map((type) => (
            <button key={type} type="button" onClick={() => setSelectedType(activityTypeLabels[type])} aria-pressed={selectedType === activityTypeLabels[type]} className="filter-chip shrink-0">
              <ActivityIcon type={type} />
              {activityTypeLabels[type]}
            </button>
          ))}
        </div>
      </div>

      {/* The places, in the order of the trip */}
      <ul style={{ borderTop: '1px solid var(--border)' }}>
        {filteredLocations.map((item) => {
          const isPicked = keyOf(item) === pickedStop;
          return (
            <li key={keyOf(item)} className="flex items-center gap-2" style={{ borderBottom: '1px solid var(--border)' }}>
              <button
                type="button"
                onClick={() => {
                  pick(keyOf(item));
                  // On a phone the map is above the list: bring it back into view.
                  if (!isPicked && window.innerWidth < 1024) window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                aria-pressed={isPicked}
                className="flex-1 min-w-0 flex items-center gap-3.5 py-3 text-left"
              >
                <span
                  className="w-10 h-10 shrink-0 rounded-xl grid place-items-center"
                  style={isPicked ? { backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' } : { backgroundColor: 'var(--fill)', color: 'var(--ink-muted)' }}
                  aria-hidden="true"
                >
                  <ActivityIcon type={item.activity.type} />
                </span>
                <span className="min-w-0">
                  <span className="block font-bold leading-snug" style={{ color: 'var(--ink)', letterSpacing: '-0.01em' }}>{item.activity.name}</span>
                  <span className="block text-sm truncate" style={{ color: 'var(--ink-muted)' }}>Day {item.day}, {item.activity.location || item.city}</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => openEditModal(item)}
                aria-label={`Edit ${item.activity.name}`}
                className="w-11 h-11 shrink-0 grid place-items-center rounded-xl transition-colors hover:bg-[var(--fill)]"
                style={{ color: 'var(--ink-muted)' }}
              >
                <Edit2 className="w-4 h-4" />
              </button>
            </li>
          );
        })}
      </ul>

      {filteredLocations.length === 0 && (
        <div className="text-center py-20 bg-slate-50 dark:bg-slate-900 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
          <MapPin className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold" style={{ color: 'var(--ink)' }}>No places here</h3>
          <p className="text-slate-400 dark:text-slate-500">Try another kind of place, or search for one to add.</p>
        </div>
      )}
      </div>

      {/* Add Activity Modal */}
      {createPortal(<AnimatePresence>
        {showEditModal && editingLocation && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={() => setShowEditModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-place-title"
              className="bg-white dark:bg-slate-900 w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-xl shadow-2xl p-6 relative z-10 border border-slate-100 dark:border-slate-800"
            >
              <button
                onClick={() => setShowEditModal(false)}
                aria-label="Close"
                className="absolute top-3.5 right-3.5 w-11 h-11 grid place-items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <h3 id="edit-place-title" className="text-xl font-bold text-slate-900 dark:text-white mb-5 pr-10">Edit this place</h3>

              <div className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="edit-name" className="block text-[13px] font-bold text-slate-500 dark:text-slate-400">Name</label>
                  <input
                    id="edit-name"
                    type="text"
                    value={editActivity.name}
                    onChange={(e) => setEditActivity({ ...editActivity, name: e.target.value })}
                    className="editorial-input"
                  />
                </div>

                <div className="grid min-[420px]:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="edit-time" className="block text-[13px] font-bold text-slate-500 dark:text-slate-400">Time</label>
                    <input
                      id="edit-time"
                      type="time"
                      value={editActivity.time}
                      onChange={(e) => setEditActivity({ ...editActivity, time: e.target.value })}
                      className="editorial-input"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="edit-kind" className="block text-[13px] font-bold text-slate-500 dark:text-slate-400">Category</label>
                    <select
                      id="edit-kind"
                      value={editActivity.type}
                      onChange={(e) => setEditActivity({ ...editActivity, type: e.target.value as ActivityType })}
                      className="editorial-select"
                    >
                      <option value="sight">Sightseeing</option>
                      <option value="food">Food & Dining</option>
                      <option value="culture">Culture & History</option>
                      <option value="shop">Shopping</option>
                      <option value="nature">Nature & Parks</option>
                      <option value="nightlife">Nightlife</option>
                      <option value="cafe">Cafe</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="edit-address" className="block text-[13px] font-bold text-slate-500 dark:text-slate-400">Location</label>
                  <form onSubmit={handleEditLocationSearch} className="relative">
                    <input
                      type="text"
                      value={editLocationQuery}
                      onChange={(e) => { setEditLocationQuery(e.target.value); setEditSearchNote(''); }}
                      placeholder="Search for a place"
                      className="editorial-input" style={{ paddingLeft: '2.5rem', paddingRight: '2.5rem' }}
                    />
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" aria-hidden="true" />
                    <button
                      type="submit"
                      aria-label="Search"
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-lg"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)', border: '1px solid var(--outline)' }}
                      disabled={isEditSearching}
                    >
                      {isEditSearching ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-lg animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                    </button>
                  </form>
                  <p role="status" className="text-sm text-slate-600 dark:text-slate-300 empty:hidden">{editSearchNote}</p>
                  {editLocationResults.length > 0 && (
                    <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800">
                      {editLocationResults.map((place, i) => (
                        <button
                          key={i}
                          onClick={() => selectEditLocation(place)}
                          className="w-full text-left p-3 border-b border-slate-100 dark:border-slate-700 last:border-0 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                        >
                          <div className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">{place.display_name.split(',')[0]}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">{place.display_name}</div>
                        </button>
                      ))}
                    </div>
                  )}
                  <input
                    id="edit-address"
                    type="text"
                    value={(editActivity.location ?? '').trimStart()}
                    onChange={(e) => { setHasSelection(false); setEditActivity({ ...editActivity, location: e.target.value }); }}
                    className="editorial-input"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="edit-notes" className="block text-[13px] font-bold text-slate-500 dark:text-slate-400">Notes</label>
                  <textarea id="edit-notes"
                    value={editActivity.description}
                    onChange={(e) => setEditActivity({ ...editActivity, description: e.target.value })}
                    className="editorial-textarea" style={{ minHeight: '6rem', resize: 'none' }}
                  />
                </div>

                <button
                  onClick={confirmEditActivity}
                  className="pill-btn pill-primary w-full justify-center min-h-12"
                >
                  <Save className="w-5 h-5" />
                  Save changes
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {showAddModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={() => setShowAddModal(false)}
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="add-place-title"
              className="bg-white dark:bg-slate-900 w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain rounded-xl shadow-2xl p-6 relative z-10 border border-slate-100 dark:border-slate-800"
            >
              <button 
                onClick={() => setShowAddModal(false)}
                aria-label="Close"
                className="absolute top-3.5 right-3.5 w-11 h-11 grid place-items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <h3 id="add-place-title" className="text-xl font-bold text-slate-900 dark:text-white mb-5 pr-10">Add to the plan</h3>
              
              <div className="space-y-4">
                <div className="flex flex-col gap-3">
                  <div className="flex gap-3">
                    <MapPin className="w-5 h-5 text-rose-500 flex-shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{newActivity.name}</div>
                      <div className="text-[13px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{newActivity.location}</div>
                    </div>
                  </div>
                  
                  {/* Google Deep Links */}
                  <div className="flex gap-2">
                    <a 
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(newActivity.name + ' ' + newActivity.location)}`}
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex-auto flex items-center justify-center gap-2 px-2 min-h-11 whitespace-nowrap bg-white dark:bg-slate-700 rounded-xl text-[13px] font-bold text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/30 hover:bg-blue-50 dark:hover:bg-blue-900/50 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5 hidden min-[420px]:block" aria-hidden="true" /> Google Maps
                    </a>
                    {localMap && (
                      <a
                        href={localMap.url(`${newActivity.name} ${newActivity.location}`.trim())}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-auto flex items-center justify-center gap-2 px-2 min-h-11 whitespace-nowrap bg-white dark:bg-slate-700 rounded-xl text-[13px] font-bold text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/30 hover:bg-blue-50 dark:hover:bg-blue-900/50 transition-colors"
                      >
                        <MapPin className="w-3.5 h-3.5" /> {localMap.name}
                      </a>
                    )}
                    <a 
                      href={`https://www.google.com/search?q=${encodeURIComponent(newActivity.name + ' ' + newActivity.location)}&tbm=isch`}
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="flex-auto flex items-center justify-center gap-2 px-2 min-h-11 whitespace-nowrap bg-white dark:bg-slate-700 rounded-xl text-[13px] font-bold text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600 transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5" /> Photos
                    </a>
                  </div>
                </div>

                <div className="grid min-[420px]:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label htmlFor="add-day" className="block text-[13px] font-bold text-slate-500 dark:text-slate-400">Day</label>
                    <div className="relative">
                      <select
                        id="add-day"
                        value={selectedDay}
                        onChange={(e) => setSelectedDay(Number(e.target.value))}
                        className="editorial-select"
                      >
                        {itinerary.days.map(day => (
                          <option key={day.day} value={day.day}>Day {day.day}, {day.city}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="add-time" className="block text-[13px] font-bold text-slate-500 dark:text-slate-400">Time</label>
                    <div className="relative">
                      <input
                        id="add-time"
                        type="time"
                        value={newActivity.time}
                        onChange={(e) => setNewActivity({...newActivity, time: e.target.value})}
                        className="editorial-input"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="add-kind" className="block text-[13px] font-bold text-slate-500 dark:text-slate-400">Category</label>
                  <div className="relative">
                    <select
                      id="add-kind"
                      value={newActivity.type}
                      onChange={(e) => setNewActivity({...newActivity, type: e.target.value as ActivityType})}
                      className="editorial-select"
                    >
                      <option value="sight">Sightseeing</option>
                      <option value="food">Food & Dining</option>
                      <option value="culture">Culture & History</option>
                      <option value="shop">Shopping</option>
                      <option value="nature">Nature & Parks</option>
                      <option value="nightlife">Nightlife</option>
                      <option value="cafe">Cafe</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="add-notes" className="block text-[13px] font-bold text-slate-500 dark:text-slate-400">Notes (optional)</label>
                  <textarea
                    id="add-notes"
                    value={newActivity.description}
                    onChange={(e) => setNewActivity({...newActivity, description: e.target.value})}
                    placeholder="Add notes, costs, or details..."
                    className="editorial-textarea" style={{ minHeight: '4.5rem', resize: 'none' }}
                  />
                </div>

                <button
                  onClick={confirmAddActivity}
                  className="pill-btn pill-primary w-full justify-center min-h-12"
                >
                  <Save className="w-5 h-5" />
                  Save to Day {selectedDay}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>, document.body)}
    </div>
  );
};
