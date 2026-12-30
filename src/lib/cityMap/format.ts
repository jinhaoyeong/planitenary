/**
 * A piece of the real map, as the 3D model needs it: the lie of the land, the
 * water, the roads and the buildings, from OpenStreetMap. Well-known cities
 * come with the app, ready made (see scripts/bake-cities.ts); any other place
 * is read from the map the first time it is shown (see readMap.ts).
 *
 * Positions run from 0 to EXTENT over the square, west to east and north to
 * south, as x, y, x, y…
 */
export const EXTENT = 8192;
/** Corners of the height grid along each side. */
export const GROUND = 129;

export type Line = number[];

/** Which square of the world. */
export interface MapFrame {
  lat: number;
  lng: number;
  /** Metres from the middle to each side. */
  half: number;
}

/** 0 motorway, 1 main road, 2 through road, 3 local road, 4 street. */
export type RoadKind = 0 | 1 | 2 | 3 | 4;
/** How wide each kind is drawn, in metres: wider than life, so it can be seen, but never as wide as the next kind up. */
export const ROAD_WIDE: Record<RoadKind, number> = { 0: 38, 1: 31, 2: 25, 3: 19, 4: 12 };

/** A piece of road from one spot where roads meet to the next: those that end in the very same point are joined there, any others only cross. */
export interface MapRoad {
  kind: RoadKind;
  /** -1 in a tunnel, 0 on the ground, 1 and up on a bridge: what is higher passes over what is lower. */
  level: number;
  line: Line;
}

export interface MapBuilding {
  /** Metres. */
  height: number;
  /** Its outline, then any courtyards. */
  rings: Line[];
  /** Not drawn on the map yet: stands for the houses of a built-up area. */
  isGuess: boolean;
}

/** What a named place on the map is; its number is what gets saved, so new ones go last. */
export const SIGHTS = [
  'sight', 'museum', 'castle', 'church', 'mosque', 'temple', 'park', 'market', 'station', 'theatre', 'stadium', 'zoo', 'viewpoint',
  'aquarium', 'themePark', 'wheel', 'pagoda', 'fort', 'gate', 'arch', 'palace', 'synagogue', 'shrine', 'hindu', 'cathedral', 'opera', 'clockTower', 'tower', 'bridge', 'lighthouse', 'windmill', 'fountain',
  'mausoleum', 'ruins', 'observatory', 'monument', 'botanic', 'garden', 'square', 'mall', 'townHall', 'library', 'waterfall', 'cave', 'beach', 'hill', 'lake', 'skyscraper', 'quarter', 'street', 'mansion', 'hotel',
] as const;
export type SightKind = (typeof SIGHTS)[number];
export interface MapSight {
  kind: SightKind;
  name: string;
  x: number;
  y: number;
  /** What it is, in a few words. */
  about?: string;
  /** Its article on Wikipedia, when that has another name. */
  title?: string;
  /** In how many languages people write about it; none for one that only the map names. */
  fame?: number;
  /** The app knows this place by itself, and only takes over what is said about it. */
  isListed?: boolean;
}

/** An airport's ground: what planes land on, roll along and stand on. */
export interface Airfield { runways: Line[]; taxiways: Line[]; aprons: Line[][] }

/** Where people get on and off: stations, the ways down to the metro, and bus stops. */
export const STOPS = ['station', 'entrance', 'bus'] as const;
export interface MapStop { kind: (typeof STOPS)[number]; x: number; y: number }

export interface CityMap extends MapFrame {
  /** Metres above the sea, row by row from the north-west. */
  ground: number[];
  water: Line[][];
  green: Line[][];
  roads: MapRoad[];
  rails: Line[];
  cables: Line[];
  /** Ferry routes and the middles of rivers. */
  boats: Line[];
  buildings: MapBuilding[];
  /** Places to see, best first. */
  sights: MapSight[];
  airfield: Airfield;
  stops: MapStop[];
}

/* ---------- Where things are ---------- */

const EARTH = 40075016.686;
/** Web Mercator, 0 to 1 over the world. */
const mercator = (lat: number, lng: number): [number, number] => [
  (lng + 180) / 360,
  (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2,
];

/** The square as a piece of the world map: its north-west corner and its width. */
export const squareOf = ({ lat, lng, half }: MapFrame) => {
  const [x, y] = mercator(lat, lng);
  const width = (half * 2) / (EARTH * Math.cos((lat * Math.PI) / 180));
  return { x: x - width / 2, y: y - width / 2, width };
};

/** The real place at a spot on the square. */
export const realPlace = (frame: MapFrame, x: number, y: number): [number, number] => {
  const square = squareOf(frame);
  const [east, south] = [square.x + (x / EXTENT) * square.width, square.y + (y / EXTENT) * square.width];
  return [(Math.atan(Math.sinh(Math.PI * (1 - 2 * south))) * 180) / Math.PI, east * 360 - 180];
};
/** A real place on the square, 0 to EXTENT; outside that when it is further away. */
export const placeOn = (frame: MapFrame) => {
  const square = squareOf(frame);
  return ([lat, lng]: [number, number]): [number, number] => {
    const [x, y] = mercator(lat, lng);
    return [((x - square.x) / square.width) * EXTENT, ((y - square.y) / square.width) * EXTENT];
  };
};

/**
 * The real building at a place: the one it stands in, else the largest close by.
 * Its outline is in metres from its own middle, east and south by turns.
 */
export const buildingAt = (map: CityMap, at: [number, number]): { ring: number[]; height: number } | undefined => {
  const [x, y] = placeOn(map)(at);
  const metre = (map.half * 2) / EXTENT;
  let best: { line: Line; height: number } | undefined;
  let most = 0;
  for (const { rings: [line], height, isGuess } of map.buildings) {
    if (isGuess || !line || line.length < 6 || Math.hypot(line[0] - x, line[1] - y) * metre > 400) continue;
    let [area, away, isIn] = [0, Infinity, false];
    for (let i = 0, j = line.length - 2; i < line.length; j = i, i += 2) {
      const [ax, ay, bx, by] = [line[j], line[j + 1], line[i], line[i + 1]];
      area += ax * by - bx * ay;
      away = Math.min(away, Math.hypot(bx - x, by - y) * metre);
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) isIn = !isIn;
    }
    const size = (Math.abs(area) / 2) * metre * metre;
    if (isIn ? size < 40 : away > 80 || size < 400) continue;
    const worth = isIn ? 1e9 : size / (1 + away / 30);
    if (worth > most) [best, most] = [{ line, height }, worth];
  }
  if (!best) return undefined;
  const { line, height } = best;
  const [xs, ys] = [line.filter((_, i) => i % 2 === 0), line.filter((_, i) => i % 2)];
  const [midX, midY] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  return { ring: line.map((value, i) => Math.round((value - (i % 2 ? midY : midX)) * metre * 10) / 10), height };
};

/** Metres between two real places. */
export const metresBetween = ([aLat, aLng]: [number, number], [bLat, bLng]: [number, number]) => {
  const rad = Math.PI / 180;
  const half = Math.sin(((bLat - aLat) * rad) / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLng - aLng) * rad) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(half)));
};

/* ---------- Saved small ---------- *
 * Whole numbers, each as the step from the one before, in as few bytes as it
 * takes: a city is about as big as a photo.
 * ------------------------------------------------------------------ */
export const VERSION = 3;

class Writer {
  private bytes: number[] = [];
  count(value: number) {
    let rest = Math.round(value);
    while (rest > 127) {
      this.bytes.push((rest % 128) + 128);
      rest = Math.floor(rest / 128);
    }
    this.bytes.push(rest);
    return this;
  }
  signed(value: number) {
    const whole = Math.round(value);
    return this.count(whole < 0 ? -whole * 2 - 1 : whole * 2);
  }
  line(line: Line) {
    this.count(line.length / 2);
    let [x, y] = [0, 0];
    for (let i = 0; i < line.length; i += 2) {
      const [nextX, nextY] = [Math.round(line[i]), Math.round(line[i + 1])];
      this.signed(nextX - x).signed(nextY - y);
      [x, y] = [nextX, nextY];
    }
    return this;
  }
  lines(lines: Line[]) {
    this.count(lines.length);
    lines.forEach((line) => this.line(line));
    return this;
  }
  text(text: string) {
    const letters = new TextEncoder().encode(text);
    this.count(letters.length);
    letters.forEach((byte) => this.bytes.push(byte));
    return this;
  }
  done = () => Uint8Array.from(this.bytes);
}

class Reader {
  private at = 0;
  private readonly bytes: Uint8Array;
  constructor(bytes: Uint8Array) { this.bytes = bytes; }
  count = (): number => {
    let value = 0;
    let scale = 1;
    let byte: number;
    do {
      if (this.at >= this.bytes.length) throw new Error('The city map ends too soon.');
      byte = this.bytes[this.at];
      this.at += 1;
      value += (byte & 127) * scale;
      scale *= 128;
    } while (byte > 127);
    return value;
  };
  signed = (): number => {
    const value = this.count();
    return value % 2 ? -(value + 1) / 2 : value / 2;
  };
  line = (): Line => {
    const points = this.count();
    const line: Line = new Array(points * 2);
    let [x, y] = [0, 0];
    for (let i = 0; i < points; i += 1) {
      x += this.signed();
      y += this.signed();
      line[i * 2] = x;
      line[i * 2 + 1] = y;
    }
    return line;
  };
  text = (): string => {
    const length = this.count();
    this.at += length;
    return new TextDecoder().decode(this.bytes.subarray(this.at - length, this.at));
  };
  hasMore = () => this.at < this.bytes.length;
  list = <T>(read: () => T): T[] => Array.from({ length: this.count() }, read);
}

export const packCityMap = (map: CityMap): Uint8Array => {
  const out = new Writer().count(VERSION).signed(map.lat * 1e6).signed(map.lng * 1e6).count(map.half);
  let before = 0;
  map.ground.forEach((height) => {
    const whole = Math.round(height);
    out.signed(whole - before);
    before = whole;
  });
  for (const shapes of [map.water, map.green]) {
    out.count(shapes.length);
    shapes.forEach((rings) => out.lines(rings));
  }
  out.count(map.roads.length);
  map.roads.forEach(({ kind, level, line }) => out.count((level + 1) * 5 + kind).line(line));
  out.lines(map.rails).lines(map.cables).lines(map.boats);
  out.count(map.buildings.length);
  map.buildings.forEach(({ height, isGuess, rings }) => out.count(Math.round(height) * 2 + Number(isGuess)).lines(rings));
  out.count(map.sights.length);
  map.sights.forEach(({ kind, name, x, y, about = '', title = '', fame = 0, isListed }) =>
    out.count(SIGHTS.indexOf(kind) * 2 + Number(Boolean(isListed))).text(name).count(Math.max(0, x)).count(Math.max(0, y)).text(about).text(title).count(fame));
  // Came later: left off when there is none, and skipped by older versions of the app.
  const { runways, taxiways, aprons } = map.airfield;
  if (runways.length || taxiways.length || aprons.length || map.stops.length) {
    out.lines(runways).lines(taxiways).count(aprons.length);
    aprons.forEach((rings) => out.lines(rings));
  }
  // These came later still.
  if (map.stops.length) {
    out.count(map.stops.length);
    map.stops.forEach(({ kind, x, y }) => out.count(STOPS.indexOf(kind)).count(x).count(y));
  }
  return out.done();
};

export const unpackCityMap = (bytes: Uint8Array): CityMap => {
  const from = new Reader(bytes);
  if (from.count() !== VERSION) throw new Error('This city map is from another version.');
  const [lat, lng, half] = [from.signed() / 1e6, from.signed() / 1e6, from.count()];
  let height = 0;
  const ground = Array.from({ length: GROUND * GROUND }, () => (height += from.signed()));
  const shapes = () => from.list(() => from.list(from.line));
  const [water, green] = [shapes(), shapes()];
  const roads = from.list((): MapRoad => {
    const code = from.count();
    return { kind: (code % 5) as RoadKind, level: Math.floor(code / 5) - 1, line: from.line() };
  });
  const [rails, cables, boats] = [from.list(from.line), from.list(from.line), from.list(from.line)];
  const buildings = from.list((): MapBuilding => {
    const code = from.count();
    return { height: Math.floor(code / 2), isGuess: code % 2 === 1, rings: from.list(from.line) };
  });
  const sights = from.list((): MapSight => {
    const code = from.count();
    const [name, x, y, about, title, fame] = [from.text(), from.count(), from.count(), from.text(), from.text(), from.count()];
    return { kind: SIGHTS[code >> 1], name, x, y, ...(about ? { about } : {}), ...(title ? { title } : {}), ...(fame ? { fame } : {}), ...(code & 1 ? { isListed: true } : {}) };
  });
  const airfield: Airfield = from.hasMore() ? { runways: from.list(from.line), taxiways: from.list(from.line), aprons: shapes() } : { runways: [], taxiways: [], aprons: [] };
  const stops = from.hasMore() ? from.list((): MapStop => { const [kind, x, y] = [from.count(), from.count(), from.count()]; return { kind: STOPS[kind], x, y }; }) : [];
  return { lat, lng, half, ground, water, green, roads, rails, cables, boats, buildings, sights, airfield, stops };
};
