import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Castle,
  ChevronDown,
  Crosshair,
  ExternalLink,
  FerrisWheel,
  List,
  LocateFixed,
  Map,
  MapPin,
  MapPinOff,
  Minus,
  Moon,
  Move,
  Plus,
  Rotate3d,
  Search,
  Sun,
  Theater,
  X,
} from 'lucide-react';
import { useTheme } from '../../contexts/ThemeContext';
import { googleMapsSearchUrl } from '../../lib/destinationPacks';
import { PARKS, parkIds, type ParkId, type Place } from '../../lib/parks';
import { parkView } from './parkView';
import './explorer.css';

const icons = { Rides: FerrisWheel, Landmarks: Castle, Shows: Theater };
const filters = ['All', 'Rides', 'Shows', 'Landmarks'] as const;
const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f’']/g, '')
    .trim();

export default function ParkExplorer({ initial, close }: { initial: ParkId; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [id, setId] = useState(initial);
  const { theme } = useTheme();
  const [night, setNight] = useState(theme === 'dark');
  useLayoutEffect(() => {
    const box = dialog.current!;
    const before = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    box.showModal();
    document.dispatchEvent(new Event('park-open'));
    return () => {
      box.close();
      document.documentElement.style.overflow = before;
      document.dispatchEvent(new Event('park-close'));
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="park-explorer"
      data-night={night}
      aria-label="Explore park maps"
      onCancel={close}
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.stopPropagation();
      }}
    >
      <header>
        <button type="button" aria-label="Close park map" onClick={close}>
          <X />
        </button>
        <label>
          <span>{PARKS[id].city} · Park map</span>
          <strong>
            {PARKS[id].name} <ChevronDown />
          </strong>
          <select aria-label="Choose a park" value={id} onChange={(e) => setId(e.target.value as ParkId)}>
            {parkIds.map((key) => (
              <option key={key} value={key}>
                {PARKS[key].name} · {PARKS[key].city}
              </option>
            ))}
          </select>
        </label>
        <button type="button" aria-label={night ? 'Day view' : 'Night view'} onClick={() => setNight((v) => !v)}>
          {night ? <Sun /> : <Moon />}
        </button>
      </header>
      <ParkMap key={id} id={id} night={night} />
    </dialog>
  );
}

function ParkMap({ id, night }: { id: ParkId; night: boolean }) {
  const park = PARKS[id];
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<ReturnType<typeof parkView> | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [list, setList] = useState(false);
  const [filter, setFilter] = useState<(typeof filters)[number]>('All');
  const [search, setSearch] = useState('');
  const [pins, setPins] = useState(true);
  const [turn, setTurn] = useState(false);
  const [selected, setSelected] = useState<Place>();
  const matches = park.places.filter(
    (p) => (filter === 'All' || p.kind === filter) && normalize(p.name + ' ' + p.area).includes(normalize(search)),
  );
  const showList = list || status === 'failed';
  function choose(p: Place) {
    setSelected(p);
    setSearch('');
    setList(false);
    view.current?.focus(p);
  }
  function reset() {
    setSelected(undefined);
    view.current?.reset();
  }
  useEffect(() => {
    // Let the native dialog take focus and paint before setting up the GPU.
    const frame = requestAnimationFrame(() => {
      const failed = () => setStatus('failed');
      try {
        view.current = parkView(host.current!, id, false, choose, () => setStatus('ready'), failed);
        view.current.setNight(host.current!.closest('dialog')?.dataset.night === 'true');
      } catch {
        failed();
      }
    });
    return () => {
      cancelAnimationFrame(frame);
      view.current?.dispose();
      view.current = null;
    };
  }, [id]);
  useEffect(() => {
    view.current?.setNight(night);
  }, [night]);
  useEffect(() => {
    if (status === 'failed') {
      view.current?.dispose();
      view.current = null;
    }
  }, [status]);
  const link = (p: Place) => googleMapsSearchUrl([p.name, park.name, park.city].join(' '));
  return (
    <>
      <div className="park-filter">
        <div role="group" aria-label="Attraction type">
          {filters
            .filter((f) => f === 'All' || park.places.some((p) => p.kind === f))
            .map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => {
                  setFilter(f);
                  setPins(true);
                  reset();
                }}
              >
                {f}
              </button>
            ))}
        </div>
        {status !== 'failed' && (
          <button
            type="button"
            onClick={() => {
              setList(!list);
              setSearch('');
            }}
          >
            {list ? (
              <>
                <Map />
                Map
              </>
            ) : (
              <>
                <List />
                List
              </>
            )}
          </button>
        )}
      </div>
      <div className="park-body">
        <div className="park-stage" aria-hidden={showList} ref={host}>
          {park.places.map((p, i) => {
            const Icon = icons[p.kind];
            return (
              <button
                type="button"
                key={p.name}
                data-park-pin={i}
                aria-label={p.name}
                title={p.name}
                hidden={status !== 'ready' || !pins || !matches.includes(p) || !!selected}
                onClick={() => choose(p)}
              >
                <span>
                  <Icon />
                </span>
              </button>
            );
          })}
        </div>
        {showList ? (
          <section className="park-list" aria-label="Attractions">
            {status === 'failed' && <p role="status">3D is unavailable here. Use the list to find places in Google Maps.</p>}
            <label>
              <Search />
              <input
                type="search"
                aria-label="Search attractions or areas"
                placeholder="Search attractions or areas"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            {!matches.length && <p>No matches. Try another name or filter.</p>}
            {matches.map((p) => {
              const Icon = icons[p.kind];
              const row = (
                <>
                  <Icon />
                  <span>
                    <strong>{p.name}</strong>
                    <small>{p.area}</small>
                  </span>
                </>
              );
              return status === 'failed' ? (
                <a key={p.name} target="_blank" rel="noopener noreferrer" href={link(p)}>
                  {row}
                  <ExternalLink />
                </a>
              ) : (
                <button type="button" key={p.name} onClick={() => choose(p)}>
                  {row}
                  <LocateFixed />
                </button>
              );
            })}
          </section>
        ) : status === 'loading' ? (
          <div className="park-loading" role="status">
            Building {park.name}…
          </div>
        ) : (
          <>
            <div className="park-tools">
              <button
                type="button"
                aria-label="Show markers"
                aria-pressed={pins && !selected}
                onClick={() => {
                  if (selected) reset();
                  setPins(!pins || !!selected);
                }}
              >
                {pins && !selected ? <MapPin /> : <MapPinOff />}
              </button>
              <button type="button" aria-label="Show whole park" onClick={reset}>
                <Crosshair />
              </button>
              <button type="button" aria-label="Zoom in" onClick={() => view.current?.zoom(1.44)}>
                <Plus />
              </button>
              <button type="button" aria-label="Zoom out" onClick={() => view.current?.zoom(1 / 1.44)}>
                <Minus />
              </button>
            </div>
            {selected && (
              <section aria-live="polite" className="park-detail">
                <div>
                  <small>
                    {selected.area} · {selected.kind}
                  </small>
                  <strong>{selected.name}</strong>
                </div>
                <a aria-label="Open attraction in Google Maps" href={link(selected)} target="_blank" rel="noopener noreferrer">
                  <ExternalLink />
                </a>
                <button type="button" aria-label="Back to park" onClick={reset}>
                  <X />
                </button>
              </section>
            )}
          </>
        )}
      </div>
      {!showList && (
        <footer>
          <div role="group" aria-label="Drag controls">
            <button
              type="button"
              aria-pressed={!turn}
              onClick={() => {
                setTurn(false);
                view.current?.turn(false);
              }}
            >
              <Move />
              Move
            </button>
            <button
              type="button"
              aria-pressed={turn}
              onClick={() => {
                setTurn(true);
                view.current?.turn(true);
              }}
            >
              <Rotate3d />
              Turn
            </button>
          </div>
          <small>Illustrated map · {park.places.length} highlights</small>
        </footer>
      )}
    </>
  );
}
