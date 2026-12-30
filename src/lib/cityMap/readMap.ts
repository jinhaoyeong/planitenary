import { EXTENT, GROUND, ROAD_WIDE, placeOn, squareOf, type CityMap, type Line, type MapBuilding, type MapFrame, type MapSight, type MapStop, type RoadKind } from './format';
import { CITY } from './frame';
import { roadNetwork, type RawRoad } from './roads';
import { Raster, areaOf, joinUp, lengthOf, simplify } from './shapes';
import { readTile, type TileFeature } from './tile';

/** How to fetch the open map; the app and the baking script each have their own way. */
export interface MapSources {
  /** A vector tile, or null where the map has none. */
  tile: (z: number, x: number, y: number) => Promise<Uint8Array | null>;
  /** A height tile's pixels: red, green, blue (and so on), 256 by 256. */
  ground: (z: number, x: number, y: number) => Promise<{ pixels: Uint8Array | Uint8ClampedArray; channels: number } | null>;
}

export interface MapDetail {
  fine: number;
  most: number;
  single?: boolean;
  wantsSights?: boolean;
  /** Real places whose streets matter most. */
  sightsAt?: [number, number][];
}

interface Box { left: number; top: number; right: number; bottom: number }

/* ---------- Lines and shapes ---------- */

/** The part of a shape inside a box. */
const clipRing = (ring: Line, box: Box): Line => {
  let shape = ring;
  for (const [axis, edge, sign] of [[0, box.left, 1], [0, box.right, -1], [1, box.top, 1], [1, box.bottom, -1]] as const) {
    const kept: Line = [];
    for (let i = 0; i < shape.length; i += 2) {
      const next = (i + 2) % shape.length;
      const here = (shape[i + axis] - edge) * sign;
      const there = (shape[next + axis] - edge) * sign;
      if (here >= 0) kept.push(shape[i], shape[i + 1]);
      if (here >= 0 !== there >= 0) {
        const t = here / (here - there);
        kept.push(shape[i] + (shape[next] - shape[i]) * t, shape[i + 1] + (shape[next + 1] - shape[i + 1]) * t);
      }
    }
    shape = kept;
    if (shape.length < 6) return [];
  }
  return shape;
};

/** The stretches of a line inside a box. */
const clipLine = (line: Line, box: Box): Line[] => {
  const pieces: Line[] = [];
  let piece: Line = [];
  for (let i = 2; i < line.length; i += 2) {
    const [ax, ay, bx, by] = [line[i - 2], line[i - 1], line[i], line[i + 1]];
    let [from, to] = [0, 1];
    for (const [change, room] of [[ax - bx, ax - box.left], [bx - ax, box.right - ax], [ay - by, ay - box.top], [by - ay, box.bottom - ay]]) {
      if (change === 0) {
        if (room < 0) to = -1;
      } else if (change < 0) from = Math.max(from, room / change);
      else to = Math.min(to, room / change);
    }
    if (from >= to) {
      if (piece.length) pieces.push(piece);
      piece = [];
      continue;
    }
    if (!piece.length || from > 0) {
      if (piece.length) pieces.push(piece);
      piece = [ax + (bx - ax) * from, ay + (by - ay) * from];
    }
    piece.push(ax + (bx - ax) * to, ay + (by - ay) * to);
    if (to < 1) {
      pieces.push(piece);
      piece = [];
    }
  }
  if (piece.length) pieces.push(piece);
  return pieces.filter((part) => part.length > 3);
};

const simplifyRing = (ring: Line, slack: number): Line => {
  // Opened at its two furthest corners, so neither gets lost.
  let far = 0;
  let furthest = 0;
  for (let i = 2; i < ring.length; i += 2) {
    const off = (ring[i] - ring[0]) ** 2 + (ring[i + 1] - ring[1]) ** 2;
    if (off > furthest) {
      furthest = off;
      far = i;
    }
  }
  if (!far) return [];
  const there = simplify(ring.slice(0, far + 2), slack);
  const back = simplify([...ring.slice(far), ring[0], ring[1]], slack);
  return [...there, ...back.slice(2, -2)];
};

/** Leaves out lines that run beside one already kept: the other track, the way back. */
const apart = (lines: Line[], gap: number, most: number): Line[] => {
  const kept: Line[] = [];
  const near = new Set<string>();
  const cell = (x: number, y: number) => `${Math.round(x / gap)},${Math.round(y / gap)}`;
  for (const line of [...lines].sort((a, b) => lengthOf(b) - lengthOf(a))) {
    const steps: [number, number][] = [];
    for (let i = 2; i < line.length; i += 2) {
      const count = Math.max(1, Math.ceil(Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]) / gap));
      for (let step = 0; step < count; step += 1) steps.push([line[i - 2] + ((line[i] - line[i - 2]) * step) / count, line[i - 1] + ((line[i + 1] - line[i - 1]) * step) / count]);
    }
    if (steps.filter(([x, y]) => near.has(cell(x, y))).length > steps.length * 0.5) continue;
    kept.push(line);
    if (kept.length >= most) break;
    for (const [x, y] of steps) for (const dx of [-gap, 0, gap]) for (const dy of [-gap, 0, gap]) near.add(cell(x + dx, y + dy));
  }
  return kept;
};

/* ---------- Reading ---------- */

const ROADS: Record<string, RoadKind> = { motorway: 0, trunk: 0, primary: 1, secondary: 2, tertiary: 3, minor: 4 };
const GREEN = new Set(['wood', 'grass', 'wetland', 'farmland']);
const BUILT = new Set(['residential', 'commercial', 'retail', 'industrial', 'suburb', 'quarter', 'neighbourhood', 'school', 'university', 'college', 'hospital', 'railway']);
/** The map gives buildings without a known height this one. */
const NO_HEIGHT = 5;

/** In how many languages the map names it: the more, the better known it is. */
const fameOf = (props: TileFeature['props']) => Object.keys(props).filter((key) => key.startsWith('name:')).length;
/** What a named place is, if it is one to go and see. */
const sightOf = (props: TileFeature['props']): MapSight['kind'] | null => {
  const { class: group, subclass } = props;
  if (group === 'place_of_worship') return subclass === 'christian' ? 'church' : subclass === 'muslim' ? 'mosque' : subclass === 'buddhist' || subclass === 'shinto' || subclass === 'taoist' || subclass === 'hindu' ? 'temple' : null;
  if (group === 'railway') return subclass === 'station' ? 'station' : null;
  if (group === 'attraction') return subclass === 'viewpoint' ? 'viewpoint' : 'sight';
  if (subclass === 'marketplace') return 'market';
  // A bookshop or library people come from far away for.
  if (group === 'library') return fameOf(props) > 14 ? 'sight' : null;
  if (group === 'castle') return subclass === 'castle' ? 'castle' : null;
  return ({ museum: 'museum', park: 'park', theatre: 'theatre', stadium: 'stadium', zoo: 'zoo' } as const)[String(group)] ?? null;
};
/** What each kind gives away in fame: people travel for a castle sooner than for a stadium. */
const LESS: Partial<Record<MapSight['kind'], number>> = { castle: -4, sight: -3, museum: 0, station: 14, zoo: 3, market: -5, stadium: 14, church: 2, mosque: 2, temple: 0, theatre: 8, park: 3, viewpoint: 0 };

/** Whether people get on and off there. */
const stopOf = ({ class: group, subclass }: TileFeature['props']): MapStop['kind'] | null =>
  group === 'railway' ? 'station' : group === 'entrance' && String(subclass).endsWith('entrance') ? 'entrance' : group === 'bus' && subclass === 'bus_stop' ? 'bus' : null;
/** How many metres lie between two of a kind at the least, and how many there may be. */
const APART: Record<MapStop['kind'], [metres: number, most: number]> = { station: [140, 150], entrance: [150, 130], bus: [260, 170] };
/** One for each place: the map has every platform and both sides of the street. The nearest to the middle come first. */
const fewStops = (stops: MapStop[], metre: number): MapStop[] => {
  const away = ({ x, y }: MapStop) => Math.hypot(x - EXTENT / 2, y - EXTENT / 2);
  const kept: MapStop[] = [];
  for (const stop of stops.sort((a, b) => away(a) - away(b) || a.x - b.x || a.y - b.y)) {
    const [metres, most] = APART[stop.kind];
    const same = kept.filter(({ kind }) => kind === stop.kind);
    if (same.length < most && same.every(({ x, y }) => Math.hypot(x - stop.x, y - stop.y) > metres * metre)) kept.push(stop);
  }
  return kept;
};

/** The same steps every time, so a city looks the same however often it is read. */
const rolls = () => {
  let state = 20260907;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
};

/** Splits a map area into shapes, each an outline and its courtyards. */
const shapesOf = (rings: Line[]): Line[][] => {
  const shapes: Line[][] = [];
  for (const ring of rings) {
    const area = areaOf(ring);
    if (area > 0) shapes.push([ring]);
    else if (area < 0 && shapes.length) shapes[shapes.length - 1].push(ring);
  }
  return shapes;
};

/**
 * Reads a square of the real map. Blocks of houses come as one, with the tall
 * buildings standing out of them up to `fine` metres from the middle; or,
 * with `single`, every building comes on its own that far. `wantsSights`
 * also notes the places to see that the map names there.
 */
export const readCityMap = async (frame: MapFrame, sources: MapSources, { fine, most, single = false, wantsSights = false, sightsAt = [] }: MapDetail): Promise<CityMap> => {
  const square = squareOf(frame);
  /** Sheet steps in a metre. */
  const metre = EXTENT / (frame.half * 2);
  const whole: Box = { left: 0, top: 0, right: EXTENT, bottom: EXTENT };
  // A city always comes from the sheets that have its buildings, also far north, where a sheet covers less.
  const zoom = Math.min(13, Math.floor(Math.log2((frame.half <= CITY ? 9 : 4.6) / square.width)));

  const water: Line[][] = [];
  const green: Line[][] = [];
  const built: Line[][] = [];
  const roads: RawRoad[] = [];
  const rails: Line[] = [];
  const cables: Line[] = [];
  const boats: Line[] = [];
  const runways: Line[] = [];
  const taxiways: Line[] = [];
  const aprons: Line[][] = [];
  const found: { height: number; rings: Line[]; area: number }[] = [];
  const named: (MapSight & { fame: number })[] = [];
  const stops: MapStop[] = [];

  const open = (bytes: Uint8Array, z: number, x: number, y: number, wants: { all: boolean; buildings: boolean; tallest?: boolean }) => {
    const layers = readTile(bytes);
    const size = EXTENT / (square.width * 2 ** z);
    const [left, top] = [(x / 2 ** z - square.x) / square.width * EXTENT, (y / 2 ** z - square.y) / square.width * EXTENT];
    const box: Box = { left: Math.max(0, left), top: Math.max(0, top), right: Math.min(EXTENT, left + size), bottom: Math.min(EXTENT, top + size) };
    if (box.left >= box.right || box.top >= box.bottom) return;
    const each = (name: string, take: (feature: TileFeature, parts: Line[]) => void) => {
      const layer = layers[name];
      const scale = size / (layer?.extent ?? 1);
      for (const feature of layer?.features ?? []) take(feature, feature.parts.map((part) => part.map((value, i) => value * scale + (i % 2 ? top : left))));
    };
    const areas = (parts: Line[], least: number, slack: number): Line[][] =>
      shapesOf(parts).flatMap((rings) => {
        const kept = rings.map((ring) => simplifyRing(clipRing(ring, box), slack * metre)).map((ring) => (ring.length < 6 || Math.abs(areaOf(ring)) < least * metre * metre ? [] : ring));
        return kept[0].length ? [kept.filter((ring) => ring.length)] : [];
      });

    if (wants.buildings) {
      each('building', ({ props }, parts) => {
        if (props.hide_3d) return;
        const height = Number(props.render_height ?? 0);
        if (wants.tallest && height < 26) return;
        for (const rings of areas(parts, 90, 2.5)) found.push({ height: height > NO_HEIGHT ? height : 0, rings, area: rings.reduce((sum, ring) => sum + areaOf(ring), 0) / (metre * metre) });
      });
    }
    const lines = (parts: Line[]) => parts.flatMap((part) => clipLine(part, box));
    if (z > 13) {
      // The metro's lines above ground, and the names of places, are only on the closest map.
      each('transportation', ({ type, props }, parts) => { if (type === 2 && props.class === 'transit' && props.brunnel !== 'tunnel' && !props.service) rails.push(...lines(parts)); });
      each('poi', ({ props }, parts) => {
        const kind = stopOf(props);
        const [x, y] = parts[0] ?? [];
        if (kind && x >= box.left && x < box.right && y >= box.top && y < box.bottom) stops.push({ kind, x: Math.round(x), y: Math.round(y) });
      });
      if (wantsSights) {
        each('poi', ({ props }, parts) => {
          const kind = sightOf(props);
          const name = String(props['name:en'] ?? props.name_en ?? props['name:latin'] ?? props.name ?? '').trim();
          const [x, y] = parts[0] ?? [];
          if (!kind || name.length < 3 || name.length > 44 || x < box.left || x >= box.right || y < box.top || y >= box.bottom) return;
          named.push({ kind, name, x, y, fame: fameOf(props) - (LESS[kind] ?? 0) });
        });
      }
    }
    if (!wants.all) return;
    each('water', ({ props }, parts) => {
      if (props.brunnel === 'tunnel' || props.intermittent === 1 || props.class === 'swimming_pool') return;
      water.push(...areas(parts, 1500, 3));
    });
    each('landcover', ({ props }, parts) => { if (GREEN.has(String(props.class))) green.push(...areas(parts, 9000, 9)); });
    each('park', ({ type }, parts) => { if (type === 3) green.push(...areas(parts, 9000, 9)); });
    each('landuse', ({ props }, parts) => {
      if (BUILT.has(String(props.class))) built.push(...areas(parts, 4000, 12));
      else if (props.class === 'cemetery') green.push(...areas(parts, 9000, 9));
    });
    each('transportation', ({ type, props }, parts) => {
      if (type !== 2) return;
      const name = String(props.class);
      if (name in ROADS) {
        // What the map keeps from the public or calls a service road is no street.
        if (props.service || (props.access === 'no' && ROADS[name] === 4)) return;
        const level = props.brunnel === 'tunnel' ? -1 : props.brunnel === 'bridge' ? Math.max(1, Math.min(4, Number(props.layer ?? 1))) : 0;
        roads.push(...lines(parts).map((line) => ({ kind: ROADS[name], isRamp: props.ramp === 1, isOneWay: Boolean(props.oneway), level, line })));
      } else if (props.brunnel === 'tunnel') return;
      else if ((name === 'rail' || name === 'transit') && !props.service) rails.push(...lines(parts));
      else if (name === 'aerialway') cables.push(...lines(parts));
      else if (name === 'ferry') boats.push(...lines(parts));
    });
    each('aeroway', ({ type, props }, parts) => {
      if (type === 2 && props.class === 'runway') runways.push(...lines(parts));
      else if (type === 2 && props.class === 'taxiway') taxiways.push(...lines(parts));
      else if (type === 3 && props.class === 'apron') aprons.push(...areas(parts, 9000, 6));
    });
    each('waterway', ({ type, props }, parts) => { if (type === 2 && (props.class === 'river' || props.class === 'canal') && props.brunnel !== 'tunnel') boats.push(...lines(parts)); });
  };

  /** Fetched all at once, but read one after the other, so that a city comes out the same every time. */
  const jobs: Promise<() => void>[] = [];
  const fetchTile = (z: number, x: number, y: number, wants: Parameters<typeof open>[4]) =>
    jobs.push(sources.tile(z, x, y).then((bytes) => () => { if (bytes) open(bytes, z, x, y, wants); }));
  const count = 2 ** zoom;
  for (let x = Math.floor(square.x * count); x <= Math.floor((square.x + square.width) * count); x += 1) {
    for (let y = Math.floor(square.y * count); y <= Math.floor((square.y + square.width) * count); y += 1) {
      // The nearest point of this tile to the middle, in metres.
      const nearest = (at: number, start: number) => Math.max(0, start - at, at - start - 1 / count) / square.width * frame.half * 2;
      const isFine = zoom === 13 && Math.hypot(nearest(square.x + square.width / 2, x / count), nearest(square.y + square.width / 2, y / count)) < fine;
      fetchTile(zoom, x, y, { all: true, buildings: zoom === 13 && !(isFine && single) });
      if (isFine) for (const dx of [0, 1]) for (const dy of [0, 1]) fetchTile(zoom + 1, x * 2 + dx, y * 2 + dy, { all: false, buildings: true, tallest: !single });
    }
  }
  const heights = readGround(frame, sources);
  (await Promise.all(jobs)).forEach((read) => read());

  /* ---------- Lines ---------- */

  const tidy = (lines: Line[], slack: number, least: number) => joinUp(lines).map((line) => simplify(line, slack * metre)).filter((line) => lengthOf(line) > least * metre);
  const streets = roadNetwork(roads, metre, 30000, sightsAt.length ? sightsAt.map(placeOn(frame)) : undefined);

  const wet = new Raster();
  water.forEach((rings) => wet.fill(rings, 1));
  const isAfloat = (line: Line) => {
    let inside = 0;
    for (let i = 0; i < line.length; i += 2) inside += wet.at(line[i], line[i + 1]);
    return inside > line.length * 0.3;
  };

  /* The best of the named places: a few of each kind, not on top of each other. */
  const sights: MapSight[] = [];
  for (const { kind, name, x, y } of named.sort((a, b) => b.fame - a.fame)) {
    if (sights.length >= 12) break;
    if (sights.filter((sight) => sight.kind === kind).length >= (kind === 'station' ? 1 : 3)) continue;
    if (sights.some((sight) => sight.name === name || Math.hypot(sight.x - x, sight.y - y) < 230 * metre)) continue;
    sights.push({ kind, name, x, y });
  }

  /* ---------- Buildings ---------- */

  const known = found.filter(({ height }) => height);
  const KNOWN_CELL = EXTENT / 24;
  const heightAt = new Map<string, [sum: number, count: number]>();
  for (const { height, rings: [ring] } of known) {
    const key = `${Math.floor(ring[0] / KNOWN_CELL)},${Math.floor(ring[1] / KNOWN_CELL)}`;
    const cell = heightAt.get(key) ?? [0, 0];
    heightAt.set(key, [cell[0] + Math.min(height, 90), cell[1] + 1]);
  }
  const random = rolls();
  /** About how tall the houses round here are, going by those whose height is known. */
  const usualHeight = (x: number, y: number) => {
    let [sum, total] = [36, 3];
    for (const dx of [-1, 0, 1]) {
      for (const dy of [-1, 0, 1]) {
        const cell = heightAt.get(`${Math.floor(x / KNOWN_CELL) + dx},${Math.floor(y / KNOWN_CELL) + dy}`);
        if (cell) [sum, total] = [sum + cell[0], total + cell[1]];
      }
    }
    return Math.max(8, (sum / total) * (0.45 + random() * 0.5));
  };
  // The largest first, but every quarter keeps some of its own: by size alone, old towns of small houses would be left bare.
  found.sort((a, b) => b.area * (b.height + 12) - a.area * (a.height + 12));
  const share = Math.ceil(most / 1100);
  const counted = new Map<string, number>();
  const [first, rest]: (typeof found)[] = [[], []];
  for (const building of found) {
    const key = `${Math.floor(building.rings[0][0] / KNOWN_CELL)},${Math.floor(building.rings[0][1] / KNOWN_CELL)}`;
    const count = counted.get(key) ?? 0;
    counted.set(key, count + 1);
    (count < share ? first : rest).push(building);
  }
  const kept = [...first, ...rest].slice(0, most);

  /* Built-up areas nobody has drawn the houses of yet: plain blocks along the streets stand for them. */
  const taken = new Raster();
  green.forEach((rings) => taken.fill(rings, 1));
  water.forEach((rings) => taken.fill(rings, 1));
  streets.forEach(({ kind, level, line }) => { if (level >= 0) taken.stroke(line, (ROAD_WIDE[kind] + 22) * metre, 1); });
  rails.forEach((line) => taken.stroke(line, 30 * metre, 1));
  kept.forEach(({ rings }) => taken.fill([rings[0]], 1));
  /** How far apart they stand. */
  const step = Math.max(62, (frame.half * 2) / 185) * metre;
  const ways = new Map<string, { x: number; y: number; angle: number; count: number }>();
  const STREET_CELL = Math.max(230 * metre, step * 2.4);
  for (const { level, line } of streets) {
    if (level < 0) continue;
    for (let i = 2; i < line.length; i += 2) {
      const [dx, dy] = [line[i] - line[i - 2], line[i + 1] - line[i - 1]];
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (90 * metre)));
      for (let step = 0; step < steps; step += 1) {
        const [x, y] = [line[i - 2] + (dx * step) / steps, line[i - 1] + (dy * step) / steps];
        const key = `${Math.floor(x / STREET_CELL)},${Math.floor(y / STREET_CELL)}`;
        ways.set(key, { x, y, angle: Math.atan2(dy, dx), count: (ways.get(key)?.count ?? 0) + 1 });
      }
    }
  }
  const drawnHere = new Float32Array(48 * 48);
  const cellOf = (x: number, y: number) => Math.min(47, Math.max(0, Math.floor((y / EXTENT) * 48))) * 48 + Math.min(47, Math.max(0, Math.floor((x / EXTENT) * 48)));
  for (const { area, rings: [ring] } of kept) drawnHere[cellOf(ring[0], ring[1])] += area;
  const cellArea = ((frame.half * 2) / 48) ** 2;
  const lived = new Raster();
  built.forEach((rings) => lived.fill(rings, 1));
  const guesses: MapBuilding[] = [];
  for (let y = step / 2; y < EXTENT; y += step) {
    for (let x = step / 2; x < EXTENT; x += step) {
      const [px, py] = [x + (random() - 0.5) * step * 0.4, y + (random() - 0.5) * step * 0.4];
      if (drawnHere[cellOf(px, py)] > cellArea * 0.055) continue;
      let near: { angle: number; count: number } | null = null;
      let crowd = 0;
      for (const dx of [-1, 0, 1]) {
        for (const dy of [-1, 0, 1]) {
          const street = ways.get(`${Math.floor(px / STREET_CELL) + dx},${Math.floor(py / STREET_CELL) + dy}`);
          crowd += street?.count ?? 0;
          if (street && (!near || (!dx && !dy))) near = street;
        }
      }
      const isLived = lived.at(px, py) === 1;
      if (!near || (!isLived && crowd < 22) || random() > (isLived ? 0.82 : 0.62)) continue;
      const [w, d] = [step * (0.26 + random() * 0.16), step * (0.18 + random() * 0.13)];
      const [cos, sin] = [Math.cos(near.angle), Math.sin(near.angle)];
      const ring = [[-w, -d], [w, -d], [w, d], [-w, d]].flatMap(([a, b]) => [px + a * cos - b * sin, py + a * sin + b * cos]);
      if (taken.at(px, py) || [0, 2, 4, 6].some((i) => taken.at(ring[i], ring[i + 1]) || ring[i] < 0 || ring[i] > EXTENT || ring[i + 1] < 0 || ring[i + 1] > EXTENT)) continue;
      guesses.push({ height: usualHeight(px, py), rings: [ring], isGuess: true });
    }
  }
  const room = Math.max(most - kept.length, Math.round(most * 0.3));
  const thin = guesses.length > room ? room / guesses.length : 1;
  const filled = guesses.filter(() => random() < thin);
  const buildings: MapBuilding[] = kept
    .slice(0, Math.max(0, most - filled.length))
    .map(({ height, rings }) => ({ height: height || usualHeight(rings[0][0], rings[0][1]), rings, isGuess: false }));

  return {
    ...frame,
    ground: (await heights)((x, y) => wet.at(x, y) === 1),
    water,
    green: green.sort((a, b) => areaOf(b[0]) - areaOf(a[0])).slice(0, 700),
    roads: streets,
    rails: apart(tidy(rails, 6, 900), 45 * metre, 14),
    cables: apart(joinUp(cables).filter((line) => lengthOf(line) > 250 * metre), 60 * metre, 6),
    boats: apart(tidy(boats.flatMap((line) => clipLine(line, whole)), 20, 900).filter(isAfloat), 120 * metre, 14),
    buildings: [...buildings, ...filled],
    sights,
    airfield: { runways: tidy(runways, 6, 500), taxiways: tidy(taxiways, 8, 150), aprons },
    stops: fewStops(stops, metre),
  };
};

/** The lie of the land: heights over the square, evened out a little. */
const readGround = async (frame: MapFrame, sources: MapSources) => {
  const square = squareOf(frame);
  const gap = square.width / (GROUND - 1);
  // A height every pixel or so for each corner of the grid.
  const zoom = Math.max(6, Math.min(12, Math.ceil(Math.log2(1 / (gap * 256)))));
  const count = 2 ** zoom;
  const tiles = new Map<string, Awaited<ReturnType<MapSources['ground']>>>();
  const jobs: Promise<void>[] = [];
  for (let x = Math.floor((square.x - gap * 2) * count); x <= Math.floor((square.x + square.width + gap * 2) * count); x += 1) {
    for (let y = Math.floor((square.y - gap * 2) * count); y <= Math.floor((square.y + square.width + gap * 2) * count); y += 1) {
      jobs.push(sources.ground(zoom, x, y).then((tile) => { tiles.set(`${x},${y}`, tile); }));
    }
  }
  await Promise.all(jobs);
  const pixel = (px: number, py: number) => {
    const tile = tiles.get(`${Math.floor(px / 256)},${Math.floor(py / 256)}`);
    if (!tile) return 0;
    const at = ((py & 255) * 256 + (px & 255)) * tile.channels;
    return tile.pixels[at] * 256 + tile.pixels[at + 1] + tile.pixels[at + 2] / 256 - 32768;
  };
  const sample = (x: number, y: number) => {
    const [px, py] = [x * count * 256 - 0.5, y * count * 256 - 0.5];
    const [left, top] = [Math.floor(px), Math.floor(py)];
    const [tx, ty] = [px - left, py - top];
    return (pixel(left, top) * (1 - tx) + pixel(left + 1, top) * tx) * (1 - ty) + (pixel(left, top + 1) * (1 - tx) + pixel(left + 1, top + 1) * tx) * ty;
  };
  return (isWet: (x: number, y: number) => boolean) => {
    const raw = new Float32Array(GROUND * GROUND);
    for (let row = 0; row < GROUND; row += 1) {
      for (let column = 0; column < GROUND; column += 1) {
        const around: number[] = [];
        for (const dx of [-0.35, 0, 0.35]) for (const dy of [-0.35, 0, 0.35]) around.push(sample(square.x + (column + dx) * gap, square.y + (row + dy) * gap));
        const [x, y] = [(column / (GROUND - 1)) * EXTENT, (row / (GROUND - 1)) * EXTENT];
        const wet = isWet(Math.min(EXTENT - 1, x), Math.min(EXTENT - 1, y));
        // Water lies at its lowest; below the sea is not land.
        raw[row * GROUND + column] = wet ? Math.max(0, Math.min(...around)) : Math.max(-6, around.reduce((sum, value) => sum + value, 0) / around.length);
      }
    }
    return Array.from(raw, (value, i) => {
      const [row, column] = [Math.floor(i / GROUND), i % GROUND];
      let [sum, total] = [value * 4, 4];
      for (const [dx, dy, weight] of [[1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 1], [-1, 1, 1], [1, -1, 1], [-1, -1, 1]]) {
        if (row + dy < 0 || row + dy >= GROUND || column + dx < 0 || column + dx >= GROUND) continue;
        sum += raw[(row + dy) * GROUND + column + dx] * weight;
        total += weight;
      }
      return sum / total;
    });
  };
};
