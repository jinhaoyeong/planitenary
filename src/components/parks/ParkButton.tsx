import { lazy, Suspense, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Map as MapIcon } from 'lucide-react';
import { PARKS, parkFor, parkIds, type ParkId } from '../../lib/parks';
import { cityFile } from '../../lib/cityPlaces';

const ParkExplorer = lazy(() => import('./ParkExplorer'));

/** Open from a specific landmark, or browse from the Map tab even before planning a visit. */
export function ParkButton({ city, name, park }: { city?: string; name?: string; park?: ParkId }) {
  const [open, setOpen] = useState(false);
  const id = park ?? (name ? parkFor(city ?? '', name) : undefined);
  const current = id ?? 'tokyoDisneyland';
  if (name && !id) return null;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className={name ? 'pill-btn pill-sm pill-primary' : 'pill-btn pill-ghost min-h-11'}
        onClick={() => setOpen(true)}
      >
        <MapIcon className="w-4 h-4" aria-hidden="true" />
        {name ? 'Explore park' : id ? PARKS[id].name : 'Explore park maps'}
        {!name && <ChevronRight className="w-4 h-4" aria-hidden="true" />}
      </button>
      {open &&
        createPortal(
          <Suspense
            fallback={
              <button className="fixed inset-0 z-[999] bg-[var(--surface)]" onClick={() => setOpen(false)}>
                Opening park map… Tap to cancel
              </button>
            }
          >
            <ParkExplorer initial={current} close={() => setOpen(false)} />
          </Suspense>,
          document.body,
        )}
    </>
  );
}

export function ParkMaps({ city, stops }: { city: string; stops: { name: string }[] }) {
  const local = useMemo(() => {
    const region = cityFile(city);
    const planned = new Set(stops.map((stop) => parkFor(city, stop.name)));
    return parkIds.filter((id) => {
      const place = PARKS[id].city;
      return place === city || (region && cityFile(place) === region) || planned.has(id);
    });
  }, [city, stops]);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {local.length ? local.map((id) => <ParkButton key={id} park={id} />) : <ParkButton />}
    </div>
  );
}
