/**
 * The ground each model city stands on: its land, water, roads and parks.
 * Chongqing and Chengdu are drawn by hand; every other place gets a town of
 * its own, always the same one, worked out from its name.
 *
 * Plans are drawn on a sheet from (10, 165) to (750, 880), north at the top.
 */
export type Point = [number, number];

export const SHEET = { left: 10, right: 750, top: 165, bottom: 880 };

/** From the sheet to the 3D scene. */
export const toX = (x: number) => (x - 380) / 18;
export const toZ = (y: number) => (y - 520) / 18;

export interface View {
  x: number;
  z: number;
  /** How much of the scene fits, from its middle. */
  reach: number;
  /** Which side it is seen from, in radians. */
  turn: number;
  tilt: number;
}

export interface CityPlan {
  /** What shows between the pieces of land. */
  base: 'water' | 'land';
  land: { shape: Point[]; y: number; height: number }[];
  roads: Point[][];
  /** Middle and size of each park. */
  parks: [number, number, number, number][];
  rivers: { line: Point[]; width: number }[];
  bridges: { from: Point; to: Point; pylons: 0 | 1 | 2 }[];
  /** How much taller buildings are here: the skyline. */
  lift: (point: Point) => number;
  streets: { kind: 'rings' } | { kind: 'grid'; angle: number };
  /** Lines nothing is built under. */
  clear: Point[][];
  view: View;
  seed: number;
}

/** A repeatable stream of random numbers. */
export const randomFrom = (seed: number) => {
  let state = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
};

export const hashOf = (text: string) => {
  let hash = 7;
  for (const char of text.trim().toLowerCase()) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 1000000007;
  return hash;
};

/** A smooth line through Bézier handles: a start, then three points for each bend. */
export const curve = (handles: Point[]): Point[] => {
  const line: Point[] = [];
  for (let i = 0; i + 3 < handles.length; i += 3) {
    for (let step = i ? 1 : 0; step <= 26; step += 1) {
      const t = step / 26;
      const u = 1 - t;
      const at = (axis: 0 | 1) =>
        u * u * u * handles[i][axis] + 3 * u * u * t * handles[i + 1][axis] + 3 * u * t * t * handles[i + 2][axis] + t * t * t * handles[i + 3][axis];
      line.push([at(0), at(1)]);
    }
  }
  return line;
};

/** How far a point is from a line. */
export const distanceTo = (point: Point, line: Point[]) => {
  let nearest = Infinity;
  for (let i = 1; i < line.length; i += 1) {
    const [ax, ay] = line[i - 1];
    const dx = line[i][0] - ax;
    const dy = line[i][1] - ay;
    const t = Math.max(0, Math.min(1, ((point[0] - ax) * dx + (point[1] - ay) * dy) / (dx * dx + dy * dy || 1)));
    nearest = Math.min(nearest, Math.hypot(point[0] - ax - dx * t, point[1] - ay - dy * t));
  }
  return nearest;
};

export const isInside = (point: Point, shape: Point[]) => {
  let inside = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i, i += 1) {
    const [ax, ay] = shape[i];
    const [bx, by] = shape[j];
    if (ay > point[1] !== by > point[1] && point[0] < ((bx - ax) * (point[1] - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
};

const onSheet = ([x, y]: Point): Point => [
  Math.max(SHEET.left, Math.min(SHEET.right, x)),
  Math.max(SHEET.top, Math.min(SHEET.bottom, y)),
];

const WHOLE_SHEET: Point[] = [
  [SHEET.left, SHEET.top],
  [SHEET.right, SHEET.top],
  [SHEET.right, SHEET.bottom],
  [SHEET.left, SHEET.bottom],
];

/** A round, slightly uneven shape: one step of a hill. */
const hillStep = (x: number, y: number, radius: number, shape: number): Point[] =>
  Array.from({ length: 40 }, (_, i) => {
    const angle = (i / 40) * Math.PI * 2;
    const reach = radius * (1 + 0.13 * Math.sin(angle * 3 + shape) + 0.07 * Math.sin(angle * 5 + shape * 2));
    return onSheet([x + Math.cos(angle) * reach, y + Math.sin(angle) * reach * 0.86]);
  });

const ring = (x: number, y: number, radius: number): Point[] =>
  Array.from({ length: 97 }, (_, i) => [x + Math.cos((i / 96) * Math.PI * 2) * radius, y + Math.sin((i / 96) * Math.PI * 2) * radius]);

const straight = (from: Point, to: Point, steps = 40): Point[] =>
  Array.from({ length: steps }, (_, i) => [from[0] + ((to[0] - from[0]) * i) / (steps - 1), from[1] + ((to[1] - from[1]) * i) / (steps - 1)]);

const peak = (point: Point, x: number, y: number, spread: number) =>
  Math.exp(-((point[0] - x) ** 2 + (point[1] - y) ** 2) / (2 * spread * spread));

/* ---------- Chongqing: a hilly point of land where two rivers meet ---------- */

const chongqing = (): CityPlan => {
  const jialing = curve([[-20, 330], [90, 240], [160, 460], [290, 440], [420, 420], [450, 350], [540, 410]]);
  const yangtze = curve([[-20, 800], [110, 850], [210, 790], [330, 765], [450, 740], [520, 680], [542, 425]]);
  const joined = curve([[536, 420], [590, 360], [650, 340], [800, 310]]);
  const rivers: [Point[], number][] = [[jialing, 24], [yangtze, 32], [joined, 38]];

  /** One bank of a river, `inland` steps back from the water. */
  const bank = (river: number, side: 1 | -1, inland: number): Point[] => {
    const [line, half] = rivers[river];
    return line
      .map((point, i): Point => {
        const before = line[Math.max(0, i - 1)];
        const after = line[Math.min(line.length - 1, i + 1)];
        const dx = after[0] - before[0];
        const dy = after[1] - before[1];
        const length = Math.hypot(dx, dy) || 1;
        return [point[0] + (side * dy) / length * (half + inland), point[1] - (side * dx) / length * (half + inland)];
      })
      .filter((point) => rivers.every(([other, width], j) => j === river || distanceTo(point, other) >= width + inland - 1))
      .map(onSheet);
  };
  const north = (inland: number): Point[] => [[SHEET.left, SHEET.top], [SHEET.right, SHEET.top], ...bank(2, 1, inland).reverse(), ...bank(0, 1, inland).reverse()];
  const middle = (inland: number): Point[] => [...bank(0, -1, inland), ...bank(1, 1, inland).reverse()];
  const south = (inland: number): Point[] => [...bank(1, -1, inland), ...bank(2, -1, inland), [SHEET.right, SHEET.bottom], [SHEET.left, SHEET.bottom]];

  return {
    base: 'water',
    land: [
      { shape: north(0), y: 0, height: 1 },
      { shape: middle(0), y: 0, height: 1 },
      { shape: south(0), y: 0, height: 1 },
      { shape: north(24), y: 1, height: 0.35 },
      { shape: middle(20), y: 1, height: 0.35 },
      { shape: middle(40), y: 1.35, height: 0.35 },
      { shape: middle(62), y: 1.7, height: 0.35 },
      { shape: south(24), y: 1, height: 0.35 },
      ...[128, 104, 82, 60, 40].map((radius, i) => ({ shape: hillStep(654, 742, radius, 1 + i * 0.15), y: 1.35 + i * 0.42, height: 0.42 })),
      ...[84, 62, 42].map((radius, i) => ({ shape: hillStep(250, 218, radius, 2 + i * 0.2), y: 1.35 + i * 0.4, height: 0.4 })),
    ],
    roads: [
      curve([[10, 520], [150, 520], [250, 590], [340, 540], [420, 500], [460, 520], [498, 470]]),
      curve([[10, 640], [150, 610], [260, 680], [340, 640], [420, 610], [450, 570], [470, 520]]),
      curve([[320, 480], [330, 560], [300, 640], [310, 720]]),
      curve([[10, 215], [200, 300], [380, 300], [750, 215]]),
      curve([[640, 350], [610, 470], [560, 700], [590, 880]]),
      curve([[330, 880], [480, 800], [620, 860], [750, 800]]),
      curve([[430, 165], [400, 240], [430, 300], [470, 340]]),
    ],
    parks: [[240, 540, 46, 34], [654, 742, 120, 100], [250, 218, 70, 56]],
    rivers: [],
    bridges: [
      { from: [466, 398], to: [492, 318], pylons: 1 },
      { from: [500, 520], to: [592, 540], pylons: 2 },
      { from: [300, 472], to: [292, 392], pylons: 0 },
      { from: [110, 372], to: [132, 292], pylons: 0 },
      { from: [330, 722], to: [348, 812], pylons: 2 },
    ],
    lift: (p) => peak(p, 430, 505, 80) * 4.4 + peak(p, 560, 325, 58) * 4 + peak(p, 625, 540, 48) * 2.2 + peak(p, 200, 600, 70) * 1.6,
    streets: { kind: 'grid', angle: 0.22 },
    clear: [[[436, 650], [600, 664]]],
    view: { x: 2.2, z: 0.2, reach: 19, turn: 1.92, tilt: 0.62 },
    seed: 11,
  };
};

/* ---------- Chengdu: flat, with ring roads and a river that loops the old town ---------- */

const chengdu = (): CityPlan => ({
  base: 'land',
  land: [{ shape: WHOLE_SHEET, y: -0.02, height: 1.02 }],
  roads: [
    ...[92, 192, 330].map((radius) => ring(390, 520, radius)),
    ...Array.from({ length: 8 }, (_, i) => straight([390, 520], [390 + Math.cos((i * Math.PI) / 4) * 507, 520 + Math.sin((i * Math.PI) / 4) * 507])),
  ],
  parks: [[196, 540, 56, 46], [640, 262, 66, 52], [340, 548, 34, 28], [274, 632, 36, 28], [118, 790, 82, 64], [152, 238, 64, 50], [560, 770, 50, 36]],
  rivers: [
    { line: curve([[-60, 120], [60, 200], [180, 340], [290, 435], [330, 470], [470, 400], [525, 450], [580, 500], [545, 610], [505, 665], [465, 720], [560, 820], [600, 900]]), width: 13 },
    { line: curve([[290, 435], [225, 510], [240, 590], [340, 602], [420, 612], [460, 625], [505, 665]]), width: 8 },
  ],
  bridges: [],
  lift: (p) => peak(p, 410, 520, 105) * 2.6 + peak(p, 400, 850, 60) * 3.6 + peak(p, 580, 470, 60) * 1.2,
  streets: { kind: 'rings' },
  clear: [],
  view: { x: 0, z: 1, reach: 20, turn: 0.42, tilt: 0.66 },
  seed: 2029,
});

/* ---------- Everywhere else ---------- */

const townNamed = (name: string): CityPlan => {
  const seed = hashOf(name);
  const random = randomFrom(seed);
  const between = (low: number, high: number) => low + random() * (high - low);
  const rings = random() < 0.4;
  const angle = between(-0.35, 0.35);
  const middle: Point = [between(340, 430), between(480, 560)];

  const roads: Point[][] = [];
  if (rings) {
    [between(80, 105), between(180, 215), between(310, 345)].forEach((radius) => roads.push(ring(middle[0], middle[1], radius)));
    const spokes = 6 + Math.floor(random() * 3);
    for (let i = 0; i < spokes; i += 1) {
      const turn = (i / spokes) * Math.PI * 2 + angle;
      roads.push(straight(middle, [middle[0] + Math.cos(turn) * 560, middle[1] + Math.sin(turn) * 560]));
    }
  } else {
    const across: Point = [Math.cos(angle), Math.sin(angle)];
    const down: Point = [-across[1], across[0]];
    const lay = (along: Point, over: Point) => {
      for (let at = -480; at < 480; at += between(105, 165)) {
        const start: Point = [middle[0] + over[0] * at - along[0] * 620, middle[1] + over[1] * at - along[1] * 620];
        roads.push(straight(start, [start[0] + along[0] * 1240, start[1] + along[1] * 1240], 90));
      }
    };
    lay(across, down);
    lay(down, across);
  }

  const rivers: CityPlan['rivers'] = [];
  if (random() < 0.85) {
    // In at one side and out at the other, with a bend or two past the middle.
    const west = between(230, 420);
    const east = between(560, 800);
    const side = random() < 0.5 ? -1 : 1;
    const pass = middle[1] + side * between(70, 130);
    const upright = random() < 0.35;
    const line = curve([[-60, west], [90, west + between(-60, 90)], [220, pass + between(-70, 70)], [middle[0], pass], [middle[0] + 150, pass + between(-50, 50)], [620, east - between(0, 140)], [830, east]]);
    rivers.push({
      line: upright ? line.map(([x, y]): Point => [y - 130, x + 130]) : line,
      width: between(12, 22),
    });
  }

  const parks: CityPlan['parks'] = [];
  const parkCount = 4 + Math.floor(random() * 3);
  for (let i = 0; i < parkCount; i += 1) {
    const turn = (i / parkCount) * Math.PI * 2 + between(0, 0.8);
    const away = between(150, 330);
    parks.push([middle[0] + Math.cos(turn) * away, middle[1] + Math.sin(turn) * away * 0.9, between(34, 66), between(28, 50)]);
  }

  const land: CityPlan['land'] = [{ shape: WHOLE_SHEET, y: -0.02, height: 1.02 }];
  if (random() < 0.6) {
    // A hill in one corner, wooded.
    const x = random() < 0.5 ? between(110, 150) : between(610, 650);
    const y = random() < 0.5 ? between(260, 290) : between(745, 780);
    const size = between(78, 112);
    [1, 0.78, 0.57, 0.38].forEach((share, i) => land.push({ shape: hillStep(x, y, size * share, 1 + i * 0.2), y: 1 + i * 0.42, height: 0.42 }));
    parks.push([x, y, size * 0.95, size * 0.8]);
  }

  const peaks = Array.from({ length: 2 + Math.floor(random() * 2) }, (_, i) => ({
    x: middle[0] + (i ? between(-190, 190) : between(-30, 30)),
    y: middle[1] + (i ? between(-190, 190) : between(-30, 30)),
    spread: i ? between(40, 60) : between(75, 105),
    height: between(2, 4.2),
  }));

  return {
    base: 'land',
    land,
    roads,
    parks,
    rivers,
    bridges: [],
    lift: (p) => peaks.reduce((sum, { x, y, spread, height }) => sum + peak(p, x, y, spread) * height, 0),
    streets: rings ? { kind: 'rings' } : { kind: 'grid', angle },
    clear: [],
    view: { x: 0, z: 1, reach: 20, turn: 0.5, tilt: 0.66 },
    seed,
  };
};

/** The hand-made model a place has, if any. */
export const handMadeCity = (name: string): 'chongqing' | 'chengdu' | null => {
  if (/chong\s?qing|重庆/i.test(name)) return 'chongqing';
  if (/cheng\s?du|成都/i.test(name)) return 'chengdu';
  return null;
};

export const planOf = (name: string): CityPlan => {
  const known = handMadeCity(name);
  return known === 'chongqing' ? chongqing() : known === 'chengdu' ? chengdu() : townNamed(name);
};
