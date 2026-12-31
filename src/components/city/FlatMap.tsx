import { useEffect, useMemo, useState } from 'react';
import { clsx } from 'clsx';
import { Minus, Plus } from 'lucide-react';
import L from 'leaflet';
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { cityCentre } from '../../lib/askMap';
import { placesIn } from '../../lib/cityPlaces';
import type { ModelScene } from '../../lib/cityScenes';
import { UNNAMED_CITY } from '../../lib/cityPlaces';
import { cityCenters } from '../../lib/placeCoordinates';
import { numberedPin, tripPin } from '../../lib/tripPin';

type CityScene = Extract<ModelScene, { kind: 'city' }>;
type Spot = [number, number];

/** Out of town, like the airport or a day trip: it has its pin, but the map doesn't zoom out for it. */
const NEAR = 14_000;
const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/** Where a city is: from the app's own list, else looked up on the map. */
const useCentre = (name: string, country?: string): Spot | null => {
  const known = useMemo(() => cityCenters[name] ?? placesIn(name)[0]?.coords ?? null, [name]);
  const [asked, setAsked] = useState<{ name: string; at: Spot | null } | null>(null);
  useEffect(() => {
    if (known || name === UNNAMED_CITY) return;
    let isGone = false;
    cityCentre(name, country)
      .then((at) => { if (!isGone) setAsked({ name, at }); })
      .catch(() => { /* Without signal there is no street map either. */ });
    return () => { isGone = true; };
  }, [known, name, country]);
  return known ?? (asked?.name === name ? asked.at : null);
};

const Taps = ({ onSpot }: { onSpot: (coords: Spot) => void }) => {
  useMapEvents({ click: ({ latlng }) => onSpot([latlng.lat, latlng.lng]) });
  return null;
};

/** The streets with the same stops on them, for where the 3D model can't be drawn. */
export default function FlatMap({ scene, onPick, onSpot, isMain, under }: {
  scene: CityScene;
  onPick?: (key: string) => void;
  /** Set while a place is being chosen: the next tap says where. */
  onSpot?: (coords: Spot) => void;
  /** The page is mostly the map: one finger moves it instead of scrolling the page. */
  isMain: boolean;
  /** What stands along the bottom edge, for the buttons to keep clear of. */
  under: 'aiming' | 'notice' | null;
}) {
  const [map, setMap] = useState<L.Map | null>(null);
  const centre = useCentre(scene.city.name, scene.city.country);
  const stops = useMemo(() => scene.marks.flatMap(({ key, no }) => {
    const stop = scene.city.stops.find((entry) => entry.key === key);
    return stop?.coords ? [{ key, no, name: stop.name, at: stop.coords, isRough: Boolean(stop.isRough) }] : [];
  }), [scene]);
  const route = useMemo(() => (scene.route ? stops.filter(({ isRough }) => !isRough).map(({ at }) => at) : []), [scene.route, stops]);

  // It moves only when what it shows has changed, not whenever the page draws itself again.
  const focused = stops.find(({ key }) => key === scene.focus)?.at;
  const view = JSON.stringify({ focused, spots: stops.map(({ at }) => at), centre });
  useEffect(() => {
    if (!map) return;
    const { focused, spots, centre } = JSON.parse(view) as { focused?: Spot; spots: Spot[]; centre: Spot | null };
    if (focused) map.setView(focused, 15);
    else if (spots.length) {
      const heart = L.latLng(middle(spots.map(([lat]) => lat)), middle(spots.map(([, lng]) => lng)));
      const near = spots.filter((spot) => heart.distanceTo(spot) < NEAR);
      map.fitBounds(L.latLngBounds(near.length ? near : spots), { paddingTopLeft: [34, 70], paddingBottomRight: [34, 34], maxZoom: 15 });
    } else if (centre) map.setView(centre, 12);
  }, [map, view]);
  useEffect(() => {
    if (!map) return;
    const sizes = new ResizeObserver(() => map.invalidateSize());
    sizes.observe(map.getContainer());
    return () => sizes.disconnect();
  }, [map]);

  return (
    <>
      <div className={clsx('absolute inset-0 isolate', onSpot && 'is-aiming')}>
        <MapContainer
          ref={setMap}
          center={centre ?? [20, 0]}
          zoom={centre ? 12 : 2}
          zoomControl={false}
          // Leaflet's deferred zoom can fire after a tab switch removes the map.
          zoomAnimation={false}
          dragging={isMain || !window.matchMedia('(pointer: coarse)').matches}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {route.length > 1 && <Polyline positions={route} pathOptions={{ color: 'var(--accent)', weight: 4, dashArray: '2 9', lineCap: 'round' }} />}
          {stops.map(({ key, no, name, at }) => (
            <Marker key={key} position={at} icon={no ? numberedPin(no) : tripPin} alt={name} title={name} zIndexOffset={key === scene.focus ? 1000 : 0} eventHandlers={{ click: () => onPick?.(key) }}>
              {key === scene.focus && <Tooltip permanent direction="top">{name}</Tooltip>}
            </Marker>
          ))}
          {onSpot && <Taps onSpot={onSpot} />}
        </MapContainer>
      </div>
      <div className={clsx('city-zoom', under === 'aiming' && 'is-raised', under === 'notice' && 'is-over-notice')}>
        <button type="button" className="city-button" onClick={() => map?.zoomIn()} aria-label="Zoom in"><Plus className="w-5 h-5" aria-hidden="true" /></button>
        <button type="button" className="city-button" onClick={() => map?.zoomOut()} aria-label="Zoom out"><Minus className="w-5 h-5" aria-hidden="true" /></button>
      </div>
    </>
  );
}
