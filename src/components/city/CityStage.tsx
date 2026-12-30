import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, ExternalLink, Minus, Moon, Navigation2, Plus, RotateCw, Sun, X } from 'lucide-react';
import { clsx } from 'clsx';
import { useTheme } from '../../contexts/ThemeContext';
import type { ModelScene, NewPlace } from '../../lib/cityScenes';
import { googleMapsSearchUrl } from '../../lib/destinationPacks';
import type { CityEngine, CityState, OfferedPlace } from './engine';

const FlatMap = lazy(() => import('./FlatMap'));

/** Whether it was read that there is no model; the other pages don't say it again. */
let wasTold = false;

/** Said once, until the model has been turned. */
const TURNED_KEY = 'model-turned';
const hasTurned = () => {
  try { return localStorage.getItem(TURNED_KEY) === 'true'; } catch { return true; }
};

/** What to do with a sight that is not in the plan yet. */
export interface Adding {
  /** The days it can go on; without any, it is kept until there are some. */
  days: { day: number; label: string }[];
  /** The day chosen to begin with. */
  day?: number;
  add: (place: NewPlace, day: number | null, city: string) => void;
  /** What it says once a sight is kept without a day. */
  kept?: string;
  /** Goes to the day it was put on. */
  open?: (day: number) => void;
}

/** Asks for a tap on the model, to say where something is. */
export interface Aiming { name: string; onSpot: (coords: [number, number]) => void; onCancel: () => void }

const distanceText = (metres: number) => (metres < 9500 ? `${(metres / 1000).toFixed(1)} km` : `${Math.round(metres / 1000)} km`);

/** A sight that was tapped: what it is, and a way to put it into the plan. */
function PlaceCard({ offered: { place, far }, city, adding, onClose }: { offered: OfferedPlace; city: string; adding?: Adding; onClose: () => void }) {
  const [day, setDay] = useState(adding?.day ?? adding?.days[0]?.day);
  const [isAdded, setIsAdded] = useState(false);
  const hasDays = Boolean(adding?.days.length);
  const add = () => {
    if (!adding) return;
    adding.add({ name: place.name, type: place.type, coords: place.coords }, hasDays ? day ?? null : null, city);
    setIsAdded(true);
  };
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-snug" style={{ letterSpacing: '-0.02em' }}>{place.name}</h2>
          <p className="text-[15px]" style={{ color: 'var(--ink-muted)' }} aria-live="polite">
            {isAdded
              ? hasDays ? `Added to day ${day}` : adding?.kept ?? 'Saved. It goes into your days once you make them.'
              : far ? `${distanceText(far)} from the middle of ${city}` : `In ${city}`}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="w-11 h-11 -m-2 grid place-items-center shrink-0" style={{ color: 'var(--ink-muted)' }}>
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {adding && !isAdded && (
          <>
            {adding.days.length > 1 && (
              <select aria-label="Which day" value={day} onChange={(event) => setDay(Number(event.target.value))} className="editorial-select is-compact !w-auto max-w-[9.5rem] min-h-11">
                {adding.days.map((option) => <option key={option.day} value={option.day}>{option.label}</option>)}
              </select>
            )}
            <button type="button" onClick={add} className="pill-btn pill-sm pill-primary min-h-11">
              <Plus className="w-4 h-4" aria-hidden="true" /> {hasDays ? adding.days.length > 1 ? 'Add' : `Add to day ${day}` : 'I want to go here'}
            </button>
          </>
        )}
        {isAdded && (hasDays && adding?.open && day !== undefined
          ? <button type="button" onClick={() => adding.open?.(day)} className="pill-btn pill-sm pill-primary min-h-11"><Check className="w-4 h-4" aria-hidden="true" /> Open day {day}</button>
          : <span className="inline-flex items-center gap-1.5 min-h-11 pr-2 text-[15px] font-semibold" style={{ color: 'var(--accent-deep)' }}><Check className="w-4 h-4" aria-hidden="true" /> Added</span>)}
        <a href={googleMapsSearchUrl(`${place.name} ${city}`)} target="_blank" rel="noopener noreferrer" className="pill-btn pill-sm pill-ghost min-h-11">
          <ExternalLink className="w-4 h-4" aria-hidden="true" /> Google Maps
        </a>
      </div>
    </>
  );
}

/**
 * The 3D model at the top of a page (beside it on a wide screen). It shows the
 * scene it is given and says which building was tapped. Its code loads on its
 * own; where it can't be drawn the streets stand in for it, with why.
 */
export function CityStage({ scene, onPick, adding, aiming, size = 'normal', stays = false, tilts = false, children }: {
  scene: ModelScene;
  onPick?: (key: string) => void;
  /** Lets sights that are not in the plan be put there. */
  adding?: Adding;
  /** Set while somebody is choosing where a place goes: the next tap says where. */
  aiming?: Aiming | null;
  /** How tall it is on a phone; `front` is the trip's front page, where it stands beside the title. */
  size?: 'short' | 'normal' | 'tall' | 'front';
  /** Stays in view on a phone while the page scrolls beneath it. */
  stays?: boolean;
  /** A page that is mostly the model: dragging up and down tilts it instead of scrolling. */
  tilts?: boolean;
  /** Controls along the top. */
  children?: ReactNode;
}) {
  const { theme, toggleTheme } = useTheme();
  const hostRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLElement | null>(null);
  const [engine, setEngine] = useState<CityEngine | null>(null);
  /** Why there is no model: its code didn't arrive, or the device can't draw it. */
  const [trouble, setTrouble] = useState<'code' | 'graphics' | null>(null);
  const [starts, setStarts] = useState(0);
  const [isTold, setIsTold] = useState(() => wasTold);
  const [showsHint, setShowsHint] = useState(() => !hasTurned());
  const [state, setState] = useState<CityState>('ready');
  /** The sight up close, for the city it is in. */
  const [offer, setOffer] = useState<{ key: string; city: string; offered: OfferedPlace } | null>(null);

  const city = scene.kind === 'city' ? scene.city.name : null;
  const focus = scene.kind === 'checklist' ? null : scene.focus;
  // Another city, something else looked at on the page, or days made just now: the card has had its turn.
  const seenKey = `${city} ${focus} ${adding?.days.length}`;
  const [seen, setSeen] = useState(seenKey);
  if (seen !== seenKey) {
    setSeen(seenKey);
    setOffer(null);
  }
  const shown = useMemo(() => (offer && scene.kind === 'city' ? { ...scene, focus: offer.key } : scene), [scene, offer]);

  const pick = useCallback((key: string) => {
    const offered = key.startsWith('offer:') ? engine?.offered(key) : null;
    if (offered && city) setOffer((current) => (current?.key === key ? null : { key, city, offered }));
    else {
      setOffer(null);
      onPick?.(key);
    }
  }, [engine, city, onPick]);
  const pickRef = useRef(pick);
  useEffect(() => { pickRef.current = pick; }, [pick]);

  useEffect(() => {
    let isGone = false;
    const giveUp = (why: 'code' | 'graphics') => (error: unknown) => {
      console.error('The 3D model could not start:', error);
      if (!isGone) setTrouble(why);
    };
    import('./engine').then((module) => {
      if (isGone) return;
      try { setEngine(module.cityEngine()); } catch (error) { giveUp('graphics')(error); }
    }, giveUp('code'));
    return () => { isGone = true; };
  }, [starts]);

  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!engine || !host) return;
    const turned = () => {
      setShowsHint(false);
      try { localStorage.setItem(TURNED_KEY, 'true'); } catch { /* It is said again next time. */ }
    };
    host.addEventListener('model-turned', turned);
    const detach = engine.attach(host, {
      onPick: (key) => pickRef.current(key),
      tilts,
      onState: setState,
      onLost: () => { setEngine(null); setStarts((count) => count + 1); },
    });
    return () => {
      host.removeEventListener('model-turned', turned);
      detach();
    };
  }, [engine, tilts]);

  useEffect(() => { engine?.setNight(theme === 'dark'); }, [engine, theme]);
  useEffect(() => { engine?.show(shown); }, [engine, shown]);
  const isAiming = Boolean(aiming);
  const aimingRef = useRef(aiming);
  useEffect(() => { aimingRef.current = aiming; }, [aiming]);
  useEffect(() => {
    if (!engine || !isAiming) return;
    engine.aim((coords) => aimingRef.current?.onSpot(coords));
    return () => engine.aim(null);
  }, [engine, isAiming]);
  // The card covers the lower part of the stage: what was tapped moves up, clear of it.
  useEffect(() => { engine?.inset(offer ? (cardRef.current?.offsetHeight ?? 0) + 12 : 0); }, [engine, offer]);

  const isCity = scene.kind === 'city';
  const name = isCity ? scene.city.name : '';
  // The streets can stand in for a city; the towers of the budget and the checklist's houses are only gone.
  if (trouble && !isCity && isTold) return null;

  return (
    <div className={clsx('city-stage', `is-${size}`, stays && (isCity || !trouble) && 'is-staying', trouble && !isCity && 'is-gone')}>
      <div ref={hostRef} className="absolute inset-0" />
      {trouble && isCity && (
        <Suspense fallback={null}>
          <FlatMap scene={scene} onPick={onPick} onSpot={aiming?.onSpot} isMain={tilts} under={isAiming ? 'aiming' : isTold ? null : 'notice'} />
        </Suspense>
      )}
      <div className={clsx('city-controls', trouble && !isCity && 'hidden')}>
        <div className="min-w-0">{children}</div>
        <button
          type="button"
          onClick={toggleTheme}
          className="city-button md:hidden"
          aria-label={theme === 'dark' ? 'Turn on the day' : 'Turn on the night'}
        >
          {theme === 'dark' ? <Sun className="w-5 h-5" aria-hidden="true" /> : <Moon className="w-5 h-5" aria-hidden="true" />}
        </button>
      </div>

      {trouble && !isAiming && !isTold && (
        <section aria-label="About the 3D model" className={isCity ? 'city-card is-over-streets' : 'px-4 py-4'}>
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 text-[15px] leading-snug" role="status">
              <span className="block font-bold">{trouble === 'code' ? 'The 3D model didn’t load' : 'This browser can’t draw 3D right now'}</span>
              <span style={{ color: 'var(--ink-muted)' }}>{isCity && 'Here is the street map instead. '}{trouble === 'graphics' && 'To get the model back, close the browser fully and open it again.'}</span>
            </p>
            <button type="button" onClick={() => { wasTold = true; setIsTold(true); }} aria-label="Close" className="w-11 h-11 -m-2 grid place-items-center shrink-0" style={{ color: 'var(--ink-muted)' }}>
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
          <button type="button" onClick={() => window.location.reload()} className="mt-2.5 pill-btn pill-sm pill-primary min-h-11"><RotateCw className="w-4 h-4" aria-hidden="true" /> Try again</button>
        </section>
      )}

      {isCity && !trouble && state !== 'ready' && (
        <div className="city-note" role="status">
          {state === 'loading' && <p>Building {name} from the map…</p>}
          {state === 'nowhere' && <p>The map has no place called {name}. Check how it is spelled.</p>}
          {state === 'failed' && (
            <>
              <p>The map of {name} didn’t load.</p>
              <button type="button" onClick={() => engine?.retry()} className="pill-btn pill-sm pill-primary min-h-11"><RotateCw className="w-4 h-4" aria-hidden="true" /> Try again</button>
            </>
          )}
        </div>
      )}

      {showsHint && engine && !offer && !aiming && state === 'ready' && <p className="city-hint">{isCity && scene.offers > 0 ? 'Drag to turn, tap a place' : 'Drag to turn the model'}</p>}
      {engine && !offer && (
        <div className={clsx('city-zoom', aiming && 'is-raised')}>
          {isCity && size === 'tall' && <button type="button" className="city-button is-compass" onClick={() => engine.faceNorth()} aria-label="Turn north to the top"><Navigation2 className="w-5 h-5" aria-hidden="true" /></button>}
          <button type="button" className="city-button" onClick={() => engine.zoom(0.78)} aria-label="Zoom in"><Plus className="w-5 h-5" aria-hidden="true" /></button>
          <button type="button" className="city-button" onClick={() => engine.zoom(1.28)} aria-label="Zoom out"><Minus className="w-5 h-5" aria-hidden="true" /></button>
        </div>
      )}
      {isCity && !trouble && !offer && !aiming && (
        <p className="city-credit">
          Map © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>, <a href="https://openmaptiles.org/" target="_blank" rel="noopener noreferrer">OpenMapTiles</a>
        </p>
      )}
      {aiming && !offer && (
        <section aria-label="Choose the spot" className={clsx('city-card flex items-center justify-between gap-3', trouble && 'is-over-streets')}>
          <p className="min-w-0 text-[15px] leading-snug" role="status">
            <span className="block font-bold line-clamp-2">Where is {aiming.name}?</span>
            <span style={{ color: 'var(--ink-muted)' }}>Tap its spot. You can {trouble ? 'move the map' : 'turn the model'} or zoom in first.</span>
          </p>
          <button type="button" onClick={aiming.onCancel} className="pill-btn pill-sm pill-ghost min-h-11 shrink-0">Cancel</button>
        </section>
      )}
      {offer && (
        <section ref={cardRef} aria-label="Picked sight" className="city-card">
          <PlaceCard key={offer.key} offered={offer.offered} city={offer.city} adding={adding} onClose={() => setOffer(null)} />
        </section>
      )}
    </div>
  );
}

/** Which of the trip's cities the model shows. Nothing to choose with only one. */
export function CitySwitch({ cities, selected, onSelect }: { cities: string[]; selected: string; onSelect: (city: string) => void }) {
  if (cities.length < 2) return null;
  return (
    <div className="city-switch" role="group" aria-label="City">
      {cities.map((city) => (
        <button key={city} type="button" aria-pressed={city === selected} onClick={() => onSelect(city)}>{city}</button>
      ))}
    </div>
  );
}
