import type { Steps } from './steps';
import { BufferAttribute, BufferGeometry, DataTexture, LinearFilter, RGBAFormat, ShapeUtils, Sphere, Vector2, Vector3 } from 'three';
import { BANK, FLOOR, type Land, type Spot } from './land';
import { layLots, type Neighbourhood } from './lots';
import type { Streets } from './streets';
import { STOREY, type Roof, type TownLook } from './townLooks';

/** The ordinary buildings: every one the map knows with its own outline and height, and houses in the style of the place where it only knows the streets. */

/** What a building is used for, which is what its walls show: see townMaterial. */
export const [HOME, SHOP, FLATS, OFFICE, HALL, BLOCK] = [0, 1, 2, 3, 4, 5];

export interface House {
  x: number;
  z: number;
  /** From its middle to its furthest corner. */
  reach: number;
  /** The ground it stands on, its eaves, and its roof. */
  y: number;
  top: number;
  /** Where its walls step back, or its eaves. */
  low: number;
  outline: Spot[];
  courtyards?: Spot[][];
  use: number;
  roof: Roof;
  /** A number of its own, from 0 to 1. */
  own: number;
  /** The way its front faces, where that is known, and the street in front: 0 for a motorway, 4 for a lane. */
  front?: Spot;
  kind: number;
  isGone: boolean;
}
export interface Town {
  shape: BufferGeometry;
  /** The same, in pieces of the town that can be left out when they are not in the picture. */
  pieces: BufferGeometry[];
  houses: House[];
  around: Neighbourhood;
  /** Takes away the houses standing where something else is to be, and puts back the rest. */
  clear: (isInTheWay: (house: House) => boolean) => void;
  /** Brings every house up or down to the land, after that was levelled. */
  settle: () => void;
}

const TOWERS_TALLER = 1.9;
/** Up to this many houses are sent to the graphics chip one by one. */
const FEW = 60;
/** How far an ordinary house goes on under the ground: deeper than the banks are high. */
const DEEP = BANK + 0.1;
/** What a house's height is saved as part of, for the shader that brings it up. */
export const TALLEST = 8;
/** What a spot on a wall is saved as part of: along it, and up it from half a step below the ground. */
export const [LONG_WALL, TALL_WALL] = [2, 9];
/** How far a roof reaches over the walls. */
const EAVES = 0.0085;
/** How wide the low wall round a flat roof is, and how far the roof lies below it. */
const [RIM, SUNK] = [0.0075, 0.006];

type P3 = [x: number, y: number, z: number];

const alongWall = (length: number) => Math.min(65535, (length / LONG_WALL) * 65535);
const upWall = (up: number) => Math.max(0, Math.min(65535, ((up + 0.5) / TALL_WALL) * 65535));

/** Triangles, as they come. How far up its house a corner is goes along: `UP` for the low wall round a flat roof, `ROOF` for what lies inside that. */
const [UP, ROOF] = [255, 254];
class Faces {
  points = new Float32Array(3 * 200_000);
  normals = new Int8Array(4 * 200_000);
  kinds = new Uint8Array(4 * 200_000);
  /** For walls: how far along, how long the wall is, how far up from the pavement, and how high the house. */
  sides = new Uint16Array(4 * 200_000);
  count = 0;
  /** Of the house that is being built. */
  house = { y: 0, top: 1, tall: 0, own: 0, use: 0, ground: 0 };
  put(x: number, y: number, z: number, nx: number, ny: number, nz: number, up?: number) {
    const at = this.count;
    if (at * 3 >= this.points.length) {
      const more = <T extends Float32Array | Int8Array | Uint8Array | Uint16Array>(old: T): T => {
        const next = new (old.constructor as new (size: number) => T)(Math.ceil(old.length / 12) * 18);
        next.set(old);
        return next;
      };
      [this.points, this.normals, this.kinds, this.sides] = [more(this.points), more(this.normals), more(this.kinds), more(this.sides)];
    }
    const { house } = this;
    this.points.set([x, y, z], at * 3);
    this.normals.set([nx * 127, ny * 127, nz * 127], at * 4);
    this.kinds.set([house.tall, house.own, house.use, up ?? Math.max(0, Math.min(1, (y - house.y) / (house.top - house.y))) * UP], at * 4);
    this.count += 1;
  }
  /** A flat piece with three or four corners, its face away from `inside`. */
  face(corners: P3[], inside: P3, up = UP) {
    const [p, q, r] = corners;
    const [u, v] = [[q[0] - p[0], q[1] - p[1], q[2] - p[2]], [r[0] - p[0], r[1] - p[1], r[2] - p[2]]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const middle = [0, 1, 2].map((axis) => corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length - inside[axis]);
    const isOut = n[0] * middle[0] + n[1] * middle[1] + n[2] * middle[2] > 0;
    const size = (Math.hypot(...n) || 1) * (isOut ? 1 : -1);
    n = n.map((part) => part / size);
    const order = isOut ? corners : [...corners].reverse();
    for (let i = 2; i < order.length; i += 1) for (const [x, y, z] of [order[0], order[i - 1], order[i]]) this.put(x, y, z, n[0], n[1], n[2], up);
  }
  /** Upright walls round an outline. */
  walls(outline: Spot[], from: number, to: number) {
    for (let corner = 0; corner < outline.length; corner += 1) {
      const [ax, az] = outline[corner];
      const [bx, bz] = outline[(corner + 1) % outline.length];
      const length = Math.hypot(bx - ax, bz - az) || 1;
      // Outlines run clockwise seen from above, courtyards the other way: outside is always on the left.
      const [nx, nz] = [(bz - az) / length, (ax - bx) / length];
      for (const [isFar, y] of [[false, from], [false, to], [true, from], [true, from], [false, to], [true, to]] as const) {
        this.put(isFar ? bx : ax, y, isFar ? bz : az, nx, 0, nz);
        this.sides.set([isFar ? alongWall(length) : 0, alongWall(length), upWall(y - this.house.ground), Math.min(65535, Math.max(0, (this.house.top - this.house.ground) / TALL_WALL) * 65535)], (this.count - 1) * 4);
      }
    }
  }
  /** A small box on a roof, turned like the house. */
  box(x: number, y: number, z: number, [ux, uz]: Spot, wide: number, deep: number, high: number) {
    const corner = (a: number, b: number): Spot => [x + (a * wide * ux - b * deep * uz) / 2, z + (a * wide * uz + b * deep * ux) / 2];
    const outline = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    const before = this.count;
    this.walls(outline, y, y + high);
    // No windows in it.
    for (let i = before; i < this.count; i += 1) this.kinds[i * 4 + 3] = UP;
    this.lid(outline, y + high, UP);
  }
  /** A level piece over an outline without corners that go in. */
  lid(outline: Spot[], y: number, up: number) {
    for (let i = 2; i < outline.length; i += 1) for (const [x, z] of [outline[0], outline[i], outline[i - 1]]) this.put(x, y, z, 0, 1, 0, up);
  }
}

/** A house with four corners by its own two directions: the long one first. */
const framed = (outline: Spot[]) => {
  const length = (from: number) => Math.hypot(outline[(from + 1) % 4][0] - outline[from][0], outline[(from + 1) % 4][1] - outline[from][1]);
  const start = length(0) + length(2) >= length(1) + length(3) ? 0 : 1;
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => outline[(start + i) % 4]);
  const [long, short] = [length(start), length((start + 1) % 4)];
  const u: Spot = [(b[0] - a[0]) / (long || 1), (b[1] - a[1]) / (long || 1)];
  return { corners: [a, b, c, d] as [Spot, Spot, Spot, Spot], long, short, u, v: [-u[1], u[0]] as Spot, x: (a[0] + b[0] + c[0] + d[0]) / 4, z: (a[1] + b[1] + c[1] + d[1]) / 4 };
};
type Framed = ReturnType<typeof framed>;

const putRoof = (faces: Faces, roof: Roof, { corners, long, short, u, v, x, z }: Framed, y: number, steep: number) => {
  const inside: P3 = [x, y - 0.05, z];
  /** The outline moved in or out, at a height. */
  const ring = (out: number, height: number, outLong = out) => corners.map(([px, pz], i): P3 => {
    const [a, b] = [i === 1 || i === 2 ? 1 : -1, i > 1 ? 1 : -1];
    return [px + u[0] * a * outLong + v[0] * b * out, height, pz + u[1] * a * outLong + v[1] * b * out];
  });
  const half = ([ax, ay, az]: P3, [bx, by, bz]: P3): P3 => [(ax + bx) / 2, (ay + by) / 2, (az + bz) / 2];
  const up = ([px, , pz]: P3, height: number): P3 => [px, height, pz];
  const eaves = Math.min(EAVES, short * 0.14);
  const rise = Math.min(0.1, Math.max(0.014, short * steep));
  if (roof === 'gable') {
    const [a, b, c, d] = ring(eaves, y - eaves * steep, eaves * 0.7);
    const [near, far] = [up(half(b, c), y + rise), up(half(d, a), y + rise)];
    faces.face([a, b, near, far], inside);
    faces.face([c, d, far, near], inside);
    const [wa, wb, wc, wd] = ring(0, y);
    faces.face([wb, wc, up(half(wb, wc), y + rise * 0.97)], inside);
    faces.face([wd, wa, up(half(wd, wa), y + rise * 0.97)], inside);
  } else if (roof === 'hip') {
    const [a, b, c, d] = ring(eaves, y - eaves * steep);
    const inset = Math.min(long * 0.42, short * 0.46);
    const [near, far] = ([[half(b, c), -1], [half(d, a), 1]] as [P3, number][]).map(([[px, , pz], way]): P3 => [px + u[0] * way * inset, y + rise, pz + u[1] * way * inset]);
    faces.face([a, b, near, far], inside);
    faces.face([c, d, far, near], inside);
    faces.face([b, c, near], inside);
    faces.face([d, a, far], inside);
  } else if (roof === 'temple') {
    // Slopes all round below, flatter towards the eaves, and gables above.
    const low = ring(eaves * 1.5, y - eaves * 0.35);
    const high = ring(-short * 0.24, y + rise * 0.42, -Math.min(long * 0.2, short * 0.24));
    for (let i = 0; i < 4; i += 1) faces.face([low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i]], inside);
    const [a, b, c, d] = high;
    const [near, far] = [up(half(b, c), y + rise * 1.05), up(half(d, a), y + rise * 1.05)];
    faces.face([a, b, near, far], inside);
    faces.face([c, d, far, near], inside);
    faces.face([b, c, near], inside);
    faces.face([d, a, far], inside);
  } else {
    const low = ring(0.002, y);
    const inset = Math.min(short * 0.2, 0.016);
    const high = ring(-inset, y + inset * 1.9);
    for (let i = 0; i < 4; i += 1) faces.face([low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i]], inside);
    const [a, b, c, d] = high;
    const top = y + inset * 1.9 + short * 0.09;
    const [near, far] = ([[half(b, c), -1], [half(d, a), 1]] as [P3, number][]).map(([[px, , pz], way]): P3 => [px + u[0] * way * short * 0.25, top, pz + u[1] * way * short * 0.25]);
    faces.face([a, b, near, far], inside);
    faces.face([c, d, far, near], inside);
    faces.face([b, c, near], inside);
    faces.face([d, a, far], inside);
  }
};

/** The outline this much further in; nothing where it is too narrow for that. */
const inside = (outline: Spot[], by: number): Spot[] | null => {
  const count = outline.length;
  const ways = outline.map(([ax, az], i): Spot => {
    const [bx, bz] = outline[(i + 1) % count];
    const length = Math.hypot(bx - ax, bz - az) || 1;
    return [(bz - az) / length, (ax - bx) / length];
  });
  const next: Spot[] = [];
  for (let i = 0; i < count; i += 1) {
    const [one, two] = [ways[(i + count - 1) % count], ways[i]];
    const share = 1 + one[0] * two[0] + one[1] * two[1];
    const length = Math.min(Math.hypot(outline[(i + 1) % count][0] - outline[i][0], outline[(i + 1) % count][1] - outline[i][1]), Math.hypot(outline[(i + count - 1) % count][0] - outline[i][0], outline[(i + count - 1) % count][1] - outline[i][1]));
    if (share < 0.3 || length < by * 2.6) return null;
    next.push([outline[i][0] - ((one[0] + two[0]) / share) * by, outline[i][1] - ((one[1] + two[1]) / share) * by]);
  }
  return next;
};

/** Cuts a ring along one line and keeps one side of it. */
const cutRing = (ring: Spot[], axis: 0 | 1, at: number, side: 1 | -1): Spot[] => {
  const kept: Spot[] = [];
  ring.forEach((to, i) => {
    const from = ring[(i + ring.length - 1) % ring.length];
    const [a, b] = [(from[axis] - at) * side, (to[axis] - at) * side];
    if (a * b < 0) {
      const t = a / (a - b);
      kept.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]);
    }
    if (b >= 0) kept.push(to);
  });
  return kept.length > 2 ? kept : [];
};
const LONGEST = 0.75;
/** Whole blocks drawn as one building, cut into pieces: each follows the land, and only the pieces a landmark stands on have to go. */
const inPieces = (outlines: Spot[][]): Spot[][][] => {
  const [outer, ...yards] = outlines;
  const reach = ([0, 1] as const).map((axis) => [Math.min(...outer.map((spot) => spot[axis])), Math.max(...outer.map((spot) => spot[axis]))]);
  const axis = reach[0][1] - reach[0][0] >= reach[1][1] - reach[1][0] ? 0 : 1;
  const [low, high] = reach[axis];
  if (high - low < LONGEST) return [outlines];
  // Beside a courtyard rather than through it, where that is possible.
  const at = [0.5, 0.42, 0.58, 0.34, 0.66].map((share) => low + (high - low) * share)
    .find((line) => yards.every((yard) => yard.every((spot) => spot[axis] < line) || yard.every((spot) => spot[axis] > line))) ?? (low + high) / 2;
  return ([1, -1] as const).flatMap((side) => {
    const [half, ...rest] = outlines.map((ring) => cutRing(ring, axis, at, side));
    return half.length ? inPieces([half, ...rest.filter((ring) => ring.length)]) : [];
  });
};

interface Plan { outlines: Spot[][]; height: number; isPiece: boolean; use?: number; front?: Spot; kind?: number; isLot?: boolean }

/** Leaves out corners that would not be seen. */
const plain = (outline: Spot[]): Spot[] => {
  const kept = [...outline];
  for (let i = 0; i < kept.length && kept.length > 4; ) {
    const [[ax, az], [px, pz], [bx, bz]] = [kept[(i + kept.length - 1) % kept.length], kept[i], kept[(i + 1) % kept.length]];
    const length = Math.hypot(bx - ax, bz - az) || 1;
    const off = Math.abs((px - ax) * (bz - az) - (pz - az) * (bx - ax)) / length;
    if (off < 0.011) kept.splice(i, 1);
    else i += 1;
  }
  return kept;
};
/** Fits the houses the map knows between the roads, which are drawn wider than they are. */
const fitKnown = (land: Land, streets: Streets): Plan[] => land.map.buildings.flatMap(({ rings, height, isGuess }) => {
  if (isGuess) return [];
  const pieces = inPieces(rings.map((ring) => plain(land.onBoard(ring))));
  return pieces.flatMap((outlines) => {
    const [outer] = outlines;
    const [xs, zs] = [outer.map(([x]) => x), outer.map(([, z]) => z)];
    const [x, z] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
    const reach = Math.max(...outer.map(([px, pz]) => Math.hypot(px - x, pz - z)));
    const wetCorners = (outline: Spot[]) => outline.filter(([px, pz]) => land.isWet(px, pz)).length;
    const wasWet = wetCorners(outer);
    // Where a step back is not enough, it is built a little smaller. It never steps into the water.
    for (const share of [1, 0.82, 0.66, 0.5]) {
      const own = share < 1 ? outlines.map((outline) => outline.map(([px, pz]): Spot => [x + (px - x) * share, z + (pz - z) * share])) : outlines;
      const step = streets.roomFor(own[0], x, z, reach * share);
      if (!step) continue;
      const moved = step[0] || step[1] ? own.map((outline) => outline.map(([px, pz]): Spot => [px + step[0], pz + step[1]])) : own;
      if (wetCorners(moved[0]) > wasWet) continue;
      return [{ outlines: moved, height: height * (0.4 + share * 0.6), isPiece: pieces.length > 1 }];
    }
    return [];
  });
});

/** Every building of a city, and as many more houses along its streets as there is room for, up to `most`. */
export const buildTown = function* (land: Land, streets: Streets, look: TownLook, most: number, random: () => number): Steps<Town> {
  const { metres, heightAt, isOn } = land;
  // None hangs over the edge of the board.
  const known = fitKnown(land, streets).filter(({ outlines: [outer] }) => outer.every(([x, z]) => isOn(x, z, 0.06)));
  yield;
  const around = layLots(land, streets, look, known.map(({ outlines: [outer] }) => outer), most, random);
  const plans: Plan[] = [
    ...known,
    ...around.lots.map(({ outline, floors, isSlab, kind, front }): Plan => ({
      outlines: [outline], height: ((floors * STOREY) / TOWERS_TALLER) * metres, isPiece: false, isLot: true, front, kind,
      use: isSlab ? FLATS : kind < 4 && random() < look.shops * (kind < 3 ? 1 : 0.6) ? SHOP : floors > 4.4 ? FLATS : HOME,
    })),
  ];
  // Neighbours next to each other in the lists too, so that what is out of the picture can be left out.
  const across = 6;
  const tileOf = ({ outlines: [[[x, z]]] }: Plan) => {
    const cell = (value: number) => Math.max(0, Math.min(across - 1, Math.floor(((value + land.side) / (land.side * 2)) * across)));
    return cell(z) * across + cell(x);
  };
  const sorted = plans.map((plan) => ({ plan, tile: tileOf(plan) })).sort((a, b) => a.tile - b.tile);

  const faces = new Faces();
  const houses: (House & { start: number; count: number })[] = [];
  const tiles: { from: number; to: number; ball: Sphere }[] = [];
  let tileNow = -1;
  const pickRoof = (): Roof => {
    let pick = random();
    return (look.tops.find(([, share]) => (pick -= share) <= 0) ?? look.tops[0])[0];
  };
  yield;
  let built = 0;
  for (const { plan, tile } of sorted) {
    if ((built += 1) % 400 === 0) yield;
    const { outlines, height, isPiece, front, kind = 4, isLot = false } = plan;
    const [outer, ...yards] = outlines;
    const [xs, zs] = [outer.map(([x]) => x), outer.map(([, z]) => z)];
    const x = (Math.min(...xs) + Math.max(...xs)) / 2;
    const z = (Math.min(...zs) + Math.max(...zs)) / 2;
    // What stands all in the water is a pier or a moored ship: it lies low on the water, whatever the map says.
    const isAfloat = outer.every(([px, pz]) => land.isWet(px, pz));
    const grounds = outer.map(([px, pz]) => (isAfloat ? land.waterAt(px, pz) : heightAt(px, pz)));
    const y = Math.min(...grounds) - 0.05;
    const top = Math.max(...grounds) + Math.max(0.045, ((isAfloat ? Math.min(6, height) : height) / metres) * TOWERS_TALLER);
    const reach = Math.max(...outer.map(([px, pz]) => Math.hypot(px - x, pz - z)));
    const tall = top - y;
    const own = random();
    const box = outer.length === 4 && !yards.length ? framed(outer) : null;
    const slim = box ? box.long / (box.short || 1) : 1;
    const use = plan.use ?? (tall > 0.62 ? (own < 0.45 ? FLATS : OFFICE) : reach > 0.24 ? (tall < 0.13 && !yards.length ? HALL : BLOCK) : tall > 0.24 || slim > 2.6 ? FLATS : tall > 0.12 && own < look.shops ? SHOP : HOME);
    // Long flats and large halls are mostly flat on top.
    const roof: Roof = !box || isPiece || isAfloat || tall > 0.5 || reach > 0.42 ? 'flat' : use === FLATS ? (own < 0.2 ? 'hip' : 'flat') : use === HALL ? (own < 0.6 ? 'gable' : 'flat') : pickRoof();
    const start = faces.count;
    faces.house = { y, top, tall: Math.min(255, Math.ceil((tall / TALLEST) * 255)), own: Math.floor(own * 256), use, ground: y + 0.05 };
    const from = y - DEEP;
    let low = top;
    if (box && roof !== 'flat') {
      faces.walls(outer, from, top);
      putRoof(faces, roof, box, top, use === HALL ? 0.14 : roof === 'gable' ? 0.46 : 0.42);
    } else {
      let roofs: number[][] = [];
      if (yards.length || outer.length > 4) {
        const flat = (outline: Spot[]) => outline.map(([px, pz]) => new Vector2(px, pz));
        try { roofs = ShapeUtils.triangulateShape(flat(outer), yards.map(flat)); } catch { roofs = []; }
      }
      const steps = !isPiece && !yards.length && outer.length <= 6 && tall > 0.8 && own < 0.66;
      const step = steps ? y + tall * (0.8 + own * 0.18) : top;
      low = step;
      outlines.forEach((outline) => faces.walls(outline, from, step));
      /** The top of an outline: a low wall round it with the roof inside, or just the roof where there is no room for one. */
      const cap = (outline: Spot[], height: number) => {
        const inner = yards.length || isAfloat || outline.length > 9 ? null : inside(outline, RIM);
        if (inner) {
          outline.forEach((p, i) => {
            const [q, a, b] = [outline[(i + 1) % outline.length], inner[i], inner[(i + 1) % outline.length]];
            for (const [px, pz] of [p, b, q, p, a, b]) faces.put(px, height, pz, 0, 1, 0, UP);
          });
        }
        const corners = inner ?? outlines.flat();
        const level = inner ? height - SUNK : height;
        if (outline.length === 4 && !yards.length) faces.lid(corners, level, ROOF);
        else {
          for (const [a, b, c] of roofs) {
            // Its face to the sky, whichever way round the corners came.
            const isUp = (corners[b][1] - corners[a][1]) * (corners[c][0] - corners[a][0]) - (corners[b][0] - corners[a][0]) * (corners[c][1] - corners[a][1]) > 0;
            for (const corner of isUp ? [a, b, c] : [a, c, b]) faces.put(corners[corner][0], level, corners[corner][1], 0, 1, 0, ROOF);
          }
        }
      };
      cap(outer, step);
      const [cx, cz] = [outer.reduce((sum, [px]) => sum + px, 0) / outer.length, outer.reduce((sum, [, pz]) => sum + pz, 0) / outer.length];
      if (steps) {
        const upper = outer.map(([px, pz]): Spot => [cx + (px - cx) * 0.72, cz + (pz - cz) * 0.72]);
        faces.walls(upper, step - SUNK, top);
        cap(upper, top);
      }
      // Stairs and lifts come out on the roof: one for each entrance along a block of flats.
      if (box && !isAfloat && box.short > 0.034) {
        const heads = use === FLATS || tall > 0.3 ? Math.max(1, Math.min(4, Math.round(box.long / 0.085))) : own < 0.5 ? 1 : 0;
        for (let i = 0; i < heads; i += 1) {
          const at = heads > 1 ? (i + 0.5) / heads - 0.5 : (own - 0.25) * 0.8;
          const size = Math.min(0.03, box.short * 0.36) * (steps ? 0.7 : 1);
          faces.box(box.x + box.u[0] * at * box.long * (steps ? 0.6 : 0.9) + box.v[0] * box.short * 0.1, top - SUNK, box.z + box.u[1] * at * box.long * (steps ? 0.6 : 0.9) + box.v[1] * box.short * 0.1, box.u, size * 1.25, size, 0.016 + own * 0.01 + (tall > 0.6 ? 0.02 : 0));
        }
      } else if (!steps && !yards.length && tall > 0.3 && own < 0.7 && outer.length <= 8 && roofs.length) {
        const upper = outer.map(([px, pz]): Spot => [cx + (px - cx) * 0.42, cz + (pz - cz) * 0.42]);
        faces.walls(upper, top - SUNK, top + 0.03 + own * 0.04);
        for (const [a, b, c] of roofs) {
          const isUp = (upper[b][1] - upper[a][1]) * (upper[c][0] - upper[a][0]) - (upper[b][0] - upper[a][0]) * (upper[c][1] - upper[a][1]) > 0;
          for (const corner of isUp ? [a, b, c] : [a, c, b]) faces.put(upper[corner][0], top + 0.03 + own * 0.04, upper[corner][1], 0, 1, 0, ROOF);
        }
      }
    }
    if (tile !== tileNow) {
      tiles.push({ from: start, to: start, ball: new Sphere() });
      tileNow = tile;
    }
    tiles[tiles.length - 1].to = faces.count;
    houses.push({ x, z, reach, y, top, low, outline: outer, courtyards: yards.length ? yards : undefined, use, roof, own, front, kind: isLot ? kind : -1, start, count: faces.count - start, isGone: false });
  }

  yield;
  const total = faces.count;
  const points = faces.points.slice(0, total * 3);
  const kinds = faces.kinds.slice(0, total * 4);
  const sides = faces.sides.slice(0, total * 4);
  const heights = new Float32Array(total);
  for (let vertex = 0; vertex < total; vertex += 1) heights[vertex] = points[vertex * 3 + 1];
  const floating = houses.map(({ outline }) => outline.every(([x, z]) => land.isWet(x, z)));
  const groundsOf = ({ outline }: House, i: number) => outline.map(([x, z]) => (floating[i] ? land.waterAt(x, z) : heightAt(x, z)));
  const standing = houses.map((house, i) => Math.max(...groundsOf(house, i)));
  /** How far down each house's walls go. */
  const feet = houses.map(({ y }) => y - DEEP);

  const position = new BufferAttribute(points, 3);
  const normal = new BufferAttribute(faces.normals.slice(0, total * 4), 4, true);
  const kind = new BufferAttribute(kinds, 4, true);
  const side = new BufferAttribute(sides, 4, true);
  const made = () => new BufferGeometry().setAttribute('position', position).setAttribute('normal', normal).setAttribute('kind', kind).setAttribute('side', side);
  const shape = made();
  const size = (land.side * 2) / across;
  const pieces = tiles.map(({ from, to }) => {
    const piece = made();
    piece.setDrawRange(from, to - from);
    const [x, , z] = points.subarray(from * 3, from * 3 + 3);
    const middle = (value: number) => (Math.max(0, Math.min(across - 1, Math.floor((value + land.side) / size))) + 0.5) * size - land.side;
    piece.boundingSphere = new Sphere(new Vector3(middle(x), 2, middle(z)), size * 0.75 + 6);
    return piece;
  });
  const below = FLOOR + 0.1;
  return {
    shape,
    pieces,
    houses,
    around,
    clear(isInTheWay) {
      const changed: typeof houses = [];
      for (const house of houses) {
        const isGone = isInTheWay(house);
        if (isGone === house.isGone) continue;
        house.isGone = isGone;
        changed.push(house);
        for (let vertex = house.start; vertex < house.start + house.count; vertex += 1) points[vertex * 3 + 1] = isGone ? below : heights[vertex];
      }
      if (!changed.length) return;
      // A few houses are sent to the graphics chip on their own; the whole town takes far longer.
      if (changed.length > FEW) position.addUpdateRange(0, points.length);
      else for (const { start, count } of changed) position.addUpdateRange(start * 3, count * 3);
      position.needsUpdate = true;
    },
    settle() {
      let isChanged = false;
      houses.forEach((house, i) => {
        const grounds = groundsOf(house, i);
        const next = Math.max(...grounds);
        // Ground raised for a landmark lifts what is beside it, but never the water: a wall over it still reaches down.
        const waters = house.outline.filter(([x, z]) => land.isWet(x, z)).map(([x, z]) => land.waterAt(x, z) - 0.05);
        const [up, foot] = [next - standing[i], Math.min(Math.min(...grounds) - 0.05 - DEEP, ...waters)];
        // One corner may be lower now though the house itself stays where it was.
        if (Math.abs(up) < 0.002 && foot > feet[i] - 0.002) return;
        standing[i] = next;
        feet[i] = Math.min(feet[i] + up, foot);
        house.y += up;
        house.top += up;
        house.low += up;
        isChanged = true;
        for (let vertex = house.start; vertex < house.start + house.count; vertex += 1) {
          // What goes into the ground still does, on the lowest side too.
          heights[vertex] = kinds[vertex * 4 + 3] ? heights[vertex] + up : Math.min(heights[vertex] + up, foot);
          if (!kinds[vertex * 4 + 3] && sides[vertex * 4 + 1]) sides[vertex * 4 + 2] = upWall(heights[vertex] - house.y - 0.05);
          if (!house.isGone) points[vertex * 3 + 1] = heights[vertex];
        }
      });
      if (isChanged) {
        position.addUpdateRange(0, points.length);
        position.needsUpdate = true;
        side.needsUpdate = true;
      }
    },
  };
};

/** Where people live and where it is open country, for the ground between the houses. */
export const coverOf = (land: Land, { houses, around }: Town): DataTexture => {
  const across = 192;
  const cells = new Uint8Array(across * across * 4);
  const built = new Float32Array(across * across);
  const step = (land.side * 2) / across;
  for (const { x, z, outline } of houses) {
    const [column, row] = [x, z].map((value) => Math.floor((value + land.side) / step));
    if (column < 0 || row < 0 || column >= across || row >= across) continue;
    const area = outline.reduce((sum, [ax, az], i) => sum + ax * outline[(i + 1) % outline.length][1] - outline[(i + 1) % outline.length][0] * az, 0) / 2;
    built[row * across + column] += Math.abs(area) / (step * step);
  }
  for (let row = 0; row < across; row += 1) {
    for (let column = 0; column < across; column += 1) {
      let near = 0;
      for (let dz = -2; dz <= 2; dz += 1) for (let dx = -2; dx <= 2; dx += 1) near += built[Math.max(0, Math.min(across - 1, row + dz)) * across + Math.max(0, Math.min(across - 1, column + dx))] / 25;
      const lived = around.livedAt((column + 0.5) * step - land.side, (row + 0.5) * step - land.side);
      cells.set([Math.max(lived * 0.6, Math.min(1, near * 5) * (0.35 + lived * 0.65)) * 255, Math.min(1, near) * 255, 0, 255], (row * across + column) * 4);
    }
  }
  const cover = new DataTexture(cells, across, across, RGBAFormat);
  cover.magFilter = LinearFilter;
  cover.minFilter = LinearFilter;
  cover.needsUpdate = true;
  return cover;
};
