import { BufferAttribute, BufferGeometry, Float32BufferAttribute } from 'three';
import { EXTENT, ROAD_WIDE, type RoadKind } from '../../lib/cityMap/format';
import type { Land, Spot, Way } from './land';

/**
 * The city's streets as they lie on the model: one network, which the ground
 * is painted from, the bridges are built from and the cars drive on, so all
 * three always agree. A street runs from one junction to the next in even
 * steps. Where it passes over water or over another road it is a deck on
 * piers, with ramps that lead up to it; where it goes into a hill it has a
 * mouth.
 */

/** The distance from step to step. */
const GAP = 0.09;
/** How far a road passes above the one below it. */
const CLEAR = 0.17;
/** How much a ramp climbs in one step of the model's own measure. */
const CLIMB = 0.26;
/** At most, where it has to come down in time for a junction on the ground. */
const STEEP = 0.5;
/** How thick a deck is, and how high its walls stand. */
const THICK = 0.045;
/** A motorway of this half has two lanes each way; on a narrower one, as on the maps of wide regions, two cars side by side would drive through each other. */
export const TWO_LANES = 0.087;
/** The least there is between two levels, from road to road: the thickness of the upper one and a car. */
const APART = 0.08;
const WALL = 0.026;

export interface Street {
  kind: RoadKind;
  /** From its middle to its kerb. */
  half: number;
  /** The junctions at its ends. */
  a: number;
  b: number;
  /** Steps along it, and the distance between two. */
  x: Float32Array;
  z: Float32Array;
  gap: number;
  /** -1 in a tunnel, 0 on the ground, 1 and up on a bridge. */
  level: Int8Array;
  /** How far over the ground it is taken. */
  lift: Float32Array;
  /** 1 over water, 2 with only an edge over it. */
  wet: Uint8Array;
  /** Whether it is a deck there rather than paint on the ground. */
  deck: Uint8Array;
  /** The height of its surface; set when the land is final. */
  y: Float32Array;
  /** Something stands on it there. */
  isTaken: boolean;
}
export interface Junction {
  x: number;
  z: number;
  /** The streets that meet here, and whether each ends here rather than starts. */
  arms: { street: Street; isEnd: boolean }[];
  /** Half the width of the widest. */
  half: number;
  /** At the edge of the board. */
  isRim: boolean;
}

/** Where a street comes to a junction, and how one gets over there. */
export interface Arm {
  junction: Junction;
  street: Street;
  isEnd: boolean;
  /** From the end of the street back to where cars wait. */
  line: number;
  /** ... and to the middle of its zebra crossing, if it has one. */
  zebra: number | null;
  signal: Signal | null;
  /** Which of the two turns of the signal is its own. */
  turn: 0 | 1;
  /** How many people are on the crossing now. */
  people: number;
}
/** Traffic lights: two roads take turns. */
export interface Signal { junction: Junction; arms: Arm[]; offset: number }

const cross = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number): [t: number, u: number] | null => {
  const across = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx);
  if (Math.abs(across) < 1e-9) return null;
  const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / across;
  const u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / across;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
};

/** Rounds the corners of a line, then walks it in even steps. */
const walk = (spots: Spot[], levels: number[]): Pick<Street, 'x' | 'z' | 'gap' | 'level'> => {
  const round: Spot[] = [spots[0]];
  const own: number[] = [];
  for (let i = 1; i < spots.length; i += 1) {
    const [a, b, c] = [spots[i - 1], spots[i], spots[i + 1]];
    if (!c) {
      round.push(b);
      own.push(levels[i - 1]);
      break;
    }
    const [before, after] = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1])];
    const cut = Math.min(before / 2, after / 2, 0.24);
    const [from, to]: Spot[] = [
      [b[0] + ((a[0] - b[0]) / (before || 1)) * cut, b[1] + ((a[1] - b[1]) / (before || 1)) * cut],
      [b[0] + ((c[0] - b[0]) / (after || 1)) * cut, b[1] + ((c[1] - b[1]) / (after || 1)) * cut],
    ];
    for (let step = 0; step <= 4; step += 1) {
      const t = step / 4;
      round.push([0, 1].map((axis) => from[axis] * (1 - t) ** 2 + 2 * b[axis] * t * (1 - t) + to[axis] * t * t) as Spot);
      own.push(levels[step < 3 ? i - 1 : i]);
    }
  }
  const lengths = own.map((_, i) => Math.hypot(round[i + 1][0] - round[i][0], round[i + 1][1] - round[i][1]));
  const length = lengths.reduce((sum, part) => sum + part, 0);
  const count = Math.max(1, Math.round(length / GAP));
  const gap = length / count;
  const [x, z, level] = [new Float32Array(count + 1), new Float32Array(count + 1), new Int8Array(count + 1)];
  let piece = 0;
  let gone = 0;
  for (let step = 0; step <= count; step += 1) {
    const at = step * gap;
    while (piece < lengths.length - 1 && gone + lengths[piece] < at) {
      gone += lengths[piece];
      piece += 1;
    }
    const t = Math.max(0, Math.min(1, (at - gone) / (lengths[piece] || 1)));
    x[step] = round[piece][0] + (round[piece + 1][0] - round[piece][0]) * t;
    z[step] = round[piece][1] + (round[piece + 1][1] - round[piece][1]) * t;
    level[step] = own[piece];
  }
  return { x, z, gap, level };
};

/** Every run of steps that has something. */
const runsOf = (count: number, has: (i: number) => boolean): [from: number, to: number][] => {
  const runs: [number, number][] = [];
  for (let i = 0; i < count; i += 1) {
    if (!has(i)) continue;
    let end = i;
    while (end + 1 < count && has(end + 1)) end += 1;
    runs.push([i, end]);
    i = end;
  }
  return runs;
};

/** How far a spot is from a shape; nothing inside it. */
const awayFrom = (outline: Spot[], x: number, z: number): number => {
  let away = Infinity;
  let isIn = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i, i += 1) {
    const [[ax, az], [bx, bz]] = [outline[j], outline[i]];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) isIn = !isIn;
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    away = Math.min(away, Math.hypot(ax + dx * t - x, az + dz * t - z));
  }
  return isIn ? 0 : away;
};

const CELL = 0.3;
const cellOf = (x: number, z: number) => Math.floor(x / CELL) * 8192 + Math.floor(z / CELL);

/** One road over another: between two steps of each. */
interface Crossing { upper: Street; i: number; lower: Street; j: number }

export class Streets {
  readonly all: Street[] = [];
  readonly junctions: Junction[] = [];
  /** Where one goes over another. */
  private crossings: Crossing[] = [];
  /** Whether cars keep left there. */
  isLeft = false;
  readonly signals: Signal[] = [];
  /** For each street, how it comes to the junctions at its start and at its end. */
  private readonly ends = new Map<Street, [Arm, Arm]>();
  /** Two on the same level that cross without a junction on the map: they meet. */
  private meetings: Crossing[] = [];
  private readonly land: Land;
  /** The steps in each small square, as street and step by turns; tunnels are left out. */
  private readonly near = new Map<number, number[]>();

  constructor(land: Land) {
    this.land = land;
    this.lay();
    this.all.forEach((street, id) => {
      for (let i = 0; i < street.x.length; i += 1) {
        if (street.level[i] < 0) continue;
        const key = cellOf(street.x[i], street.z[i]);
        const cell = this.near.get(key);
        if (cell) cell.push(id, i);
        else this.near.set(key, [id, i]);
      }
    });
    this.lift();
    this.rule();
  }

  /** The way across a street at a step, to its right. */
  static across({ x, z }: Street, i: number): Spot {
    const [from, to] = [Math.max(0, i - 1), Math.min(x.length - 1, i + 1)];
    const [dx, dz] = [x[to] - x[from], z[to] - z[from]];
    const length = Math.hypot(dx, dz) || 1;
    return [-dz / length, dx / length];
  }

  /* ---------- The network ---------- */

  private lay() {
    const { land } = this;
    const { map, metres, side } = land;
    const least = [0.05, 0.042, 0.034, 0.027, 0.017];
    const nameOf = (x: number, y: number) => Math.round(x) * (EXTENT * 2) + Math.round(y);
    const pieces = map.roads.map(({ kind, level, line }) => ({ kind, level, line, a: nameOf(line[0], line[1]), b: nameOf(line[line.length - 2], line[line.length - 1]), isDone: false }));
    const at = new Map<number, number[]>();
    pieces.forEach(({ a, b }, i) => [a, b].forEach((end) => at.set(end, [...(at.get(end) ?? []), i])));
    const ids = new Map<string | number, number>();
    const junctionAt = (name: string | number, x: number, z: number, isRim: boolean) => {
      const known = ids.get(name);
      if (known !== undefined) return known;
      const id = this.junctions.push({ x, z, arms: [], half: 0, isRim }) - 1;
      ids.set(name, id);
      return id;
    };
    /** Goes through where only two pieces of one road meet. */
    const passesOn = (end: number, from: number) => {
      const here = at.get(end) ?? [];
      const other = here.length === 2 ? here.find((i) => i !== from) : undefined;
      return other !== undefined && pieces[other].kind === pieces[from].kind && !pieces[other].isDone ? other : undefined;
    };
    const follow = (first: number, start: number) => {
      const { kind } = pieces[first];
      const spots: Spot[] = [];
      const levels: number[] = [];
      let [piece, end] = [first, start];
      for (;;) {
        const { a, b, level, line } = pieces[piece];
        pieces[piece].isDone = true;
        const own = land.onBoard(line);
        const isTurned = a !== end;
        if (isTurned) own.reverse();
        spots.push(...(spots.length ? own.slice(1) : own));
        for (let i = 1; i < own.length; i += 1) levels.push(level);
        end = isTurned ? a : b;
        const next = passesOn(end, piece);
        if (next === undefined) break;
        piece = next;
      }
      this.put(kind, Math.max(least[kind], ROAD_WIDE[kind] / 2 / metres), walk(spots, levels), (isStart, x, z) => junctionAt(isStart ? start : end, x, z, Math.max(Math.abs(x), Math.abs(z)) > side - 0.05), junctionAt);
    };
    pieces.forEach(({ a, b }, i) => {
      if (pieces[i].isDone) return;
      const isEnd = (end: number) => {
        const here = at.get(end) ?? [];
        return here.length !== 2 || here[0] === here[1] || pieces[here[0]].kind !== pieces[here[1]].kind;
      };
      if (isEnd(a)) follow(i, a);
      else if (isEnd(b)) follow(i, b);
    });
    // What is left goes round in a ring.
    pieces.forEach(({ a, isDone }, i) => { if (!isDone && !pieces[i].isDone) follow(i, a); });
  }

  /** Adds a street; on a round board only what lies on it. */
  private put(kind: RoadKind, half: number, path: ReturnType<typeof walk>, endAt: (isStart: boolean, x: number, z: number) => number, junctionAt: (name: string, x: number, z: number, isRim: boolean) => number) {
    const { land } = this;
    const last = path.x.length - 1;
    for (const [from, to] of land.isRound ? runsOf(last + 1, (i) => land.isOn(path.x[i], path.z[i])) : [[0, last]]) {
      if (to <= from) continue;
      const cut = <T extends Float32Array | Int8Array>(list: T) => list.slice(from, to + 1) as T;
      const [x, z, level] = [cut(path.x), cut(path.z), cut(path.level)];
      const count = x.length;
      const id = this.all.length;
      const a = from ? junctionAt(`rim ${id} a`, x[0], z[0], true) : endAt(true, x[0], z[0]);
      const b = to < last ? junctionAt(`rim ${id} b`, x[count - 1], z[count - 1], true) : endAt(false, x[count - 1], z[count - 1]);
      const street: Street = { kind, half, a, b, x, z, level, gap: path.gap, lift: new Float32Array(count), wet: new Uint8Array(count), deck: new Uint8Array(count), y: new Float32Array(count), isTaken: false };
      this.all.push(street);
      for (const [junction, isEnd] of [[this.junctions[a], false], [this.junctions[b], true]] as const) {
        junction.arms.push({ street, isEnd });
        junction.half = Math.max(junction.half, half);
      }
    }
  }

  /* ---------- What passes over what ---------- */

  /** Each step near a spot. */
  around(x: number, z: number, reach: number, take: (street: Street, i: number) => void) {
    for (let column = Math.floor((x - reach) / CELL); column <= Math.floor((x + reach) / CELL); column += 1) {
      for (let row = Math.floor((z - reach) / CELL); row <= Math.floor((z + reach) / CELL); row += 1) {
        const cell = this.near.get(column * 8192 + row);
        if (cell) for (let i = 0; i < cell.length; i += 2) take(this.all[cell[i]], cell[i + 1]);
      }
    }
  }

  private lift() {
    const { land, all, junctions } = this;
    /* Over water: the whole width of the road counts, so none hangs half over a quay. */
    for (const { x, z, half, level, wet } of all) {
      for (let i = 0; i < x.length; i += 1) {
        if (level[i] < 0) continue;
        if (land.isWet(x[i], z[i])) wet[i] = 1;
        else {
          const [nx, nz] = Streets.across({ x, z } as Street, i);
          if ([0.95, -0.95].some((far) => land.isWet(x[i] + nx * half * far, z[i] + nz * half * far))) wet[i] = 2;
        }
      }
    }
    const needs = new Map<Street, Float32Array>();
    const needOf = (street: Street) => {
      let need = needs.get(street);
      if (!need) needs.set(street, need = new Float32Array(street.x.length));
      return need;
    };
    /** Takes a road up at a step and a little to both sides, so it is level over all that is under it. */
    const raise = (street: Street, i: number, height: number, reach: number) => {
      const need = needOf(street);
      const steps = Math.ceil(reach / street.gap);
      for (let at = Math.max(0, i - steps); at <= Math.min(need.length - 1, i + steps); at += 1) need[at] = Math.max(need[at], height);
    };
    /** Roads in a knot, where a ramp crosses the very road it joins: with gentle slopes it would take that one up with it. */
    const tight = new Set<Street>();
    /** How high a junction may go: where ordinary streets meet, everything comes down to them, unless there is no room for that. */
    const lowest = junctions.map(({ arms }) => (arms.some(({ street, isEnd }) => street.kind > 2 && street.level[isEnd ? street.level.length - 1 : 0] === 0) ? 0 : Infinity));
    let ceiling = [...lowest];
    /** Ramps down from there on every road that is joined to it. */
    const spread = () => {
      const heights = new Map<number, number>();
      const queue = new Set(needs.keys());
      for (const street of queue) {
        queue.delete(street);
        const need = needOf(street);
        const last = need.length - 1;
        const drop = (tight.has(street) ? STEEP : CLIMB) * street.gap;
        // Too short to come down all the way: the next junction takes the rest.
        for (const [from, to] of [[street.a, street.b], [street.b, street.a]]) {
          const least = (heights.get(from) ?? 0) - last * street.gap * STEEP;
          if (least <= ceiling[to] + 1e-4) continue;
          ceiling[to] = least;
          for (const arm of junctions[to].arms) if (arm.street !== street) queue.add(arm.street);
        }
        need[0] = Math.max(need[0], heights.get(street.a) ?? 0);
        need[last] = Math.max(need[last], heights.get(street.b) ?? 0);
        for (let i = 1; i <= last; i += 1) need[i] = Math.max(need[i], need[i - 1] - drop);
        for (let i = last - 1; i >= 0; i -= 1) need[i] = Math.max(need[i], need[i + 1] - drop);
        for (let i = 0; i <= last; i += 1) {
          need[i] = Math.min(need[i], ceiling[street.a] + i * street.gap * STEEP, ceiling[street.b] + (last - i) * street.gap * STEEP);
        }
        for (const [id, height] of [[street.a, need[0]], [street.b, need[last]]] as const) {
          if (height <= (heights.get(id) ?? 0) + 1e-4) continue;
          heights.set(id, height);
          for (const arm of junctions[id].arms) if (arm.street !== street || street.a === street.b) queue.add(arm.street);
        }
      }
    };

    /* Long bridges over land are roads on stilts. */
    const runs = all.flatMap((street) => runsOf(street.x.length, (i) => street.level[i] > 0).map(([from, to]) => ({ street, from, to })));
    const group = runs.map((_, i) => i);
    const find = (id: number): number => (group[id] === id ? id : (group[id] = find(group[id])));
    const touching = new Map<number, number>();
    runs.forEach(({ street, from, to }, i) => {
      for (const id of [from === 0 ? street.a : -1, to === street.x.length - 1 ? street.b : -1]) {
        if (id < 0) continue;
        const other = touching.get(id);
        if (other === undefined) touching.set(id, i);
        else group[find(i)] = find(other);
      }
    });
    const lengths = new Map<number, number>();
    runs.forEach(({ street, from, to }, i) => {
      let dry = 0;
      for (let at = from; at <= to; at += 1) dry += Number(street.wet[at] !== 1);
      lengths.set(find(i), (lengths.get(find(i)) ?? 0) + dry * street.gap);
    });
    runs.forEach(({ street, from, to }, i) => {
      if (street.kind > 1 || (lengths.get(find(i)) ?? 0) < 1.6) return;
      const need = needOf(street);
      const inset = (end: number, junction: number) => (junctions[junction].arms.some((arm) => arm.street !== street && arm.street.level[arm.isEnd ? arm.street.level.length - 1 : 0] > 0) ? 0 : end);
      const [start, stop] = [from + (from ? 5 : inset(5, street.a)), to - (to < need.length - 1 ? 5 : inset(5, street.b))];
      for (let at = start; at <= stop; at += 1) need[at] = CLEAR;
    });
    spread();

    /* Where two cross without meeting, the higher one goes over. */
    const { crossings } = this;
    const { meetings } = this;
    for (const upper of all) {
      for (let i = 0; i < upper.x.length - 1; i += 1) {
        const level = Math.max(upper.level[i], upper.level[i + 1]);
        if (level < 0) continue;
        const seen = new Set<Street>();
        this.around((upper.x[i] + upper.x[i + 1]) / 2, (upper.z[i] + upper.z[i + 1]) / 2, GAP * 1.6, (lower, j) => {
          if (lower === upper || seen.has(lower) || j >= lower.x.length - 1) return;
          const below = Math.max(lower.level[j], lower.level[j + 1]);
          if (below < 0 || below > level) return;
          if (!cross(upper.x[i], upper.z[i], upper.x[i + 1], upper.z[i + 1], lower.x[j], lower.z[j], lower.x[j + 1], lower.z[j + 1])) return;
          // At a junction of theirs they meet.
          const isShared = [upper.a, upper.b].some((id) => (id === lower.a || id === lower.b) && Math.hypot(junctions[id].x - upper.x[i], junctions[id].z - upper.z[i]) < upper.half + lower.half + GAP);
          if (isShared) return;
          seen.add(lower);
          (below < level ? crossings : meetings).push({ upper, i, lower, j });
        });
      }
    }
    crossings.sort((a, b) => a.upper.level[a.i] - b.upper.level[b.i]);
    const start = new Map([...needs].map(([street, need]) => [street, need.slice()]));
    /** In a knot where three levels cross within a few steps, they lie closer above each other. */
    let close = CLEAR;
    const clearOf = ({ upper, lower }: Crossing) => (tight.has(upper) && tight.has(lower) ? close : CLEAR);
    const isLow = (crossing: Crossing) => (needs.get(crossing.upper)?.[crossing.i] ?? 0) - (needs.get(crossing.lower)?.[crossing.j] ?? 0) < Math.min(clearOf(crossing), CLEAR * 0.75) - 0.004;
    /** The shortest way by road from one that goes over to the one below it. */
    const loosen = ({ upper, lower }: Crossing) => {
      const from = new Map<Street, Street | null>([[upper, null]]);
      const way = new Map<Street, number>([[upper, 0]]);
      for (const street of from.keys()) {
        if (street === lower) break;
        const far = way.get(street) ?? 0;
        if (far > 3) continue;
        for (const id of [street.a, street.b]) {
          for (const { street: next } of junctions[id].arms) {
            if (from.has(next)) continue;
            from.set(next, street);
            way.set(next, far + (next === lower ? 0 : (next.x.length - 1) * next.gap));
          }
        }
      }
      tight.add(upper).add(lower);
      if (from.has(lower)) for (let at: Street | null = lower; at; at = from.get(at) ?? null) tight.add(at);
    };
    const solve = () => {
      for (let round = 0; round < 5; round += 1) {
        for (const crossing of crossings) {
          const { upper, i, lower, j } = crossing;
          const under = needs.get(lower)?.[j] ?? 0;
          // Too close to a junction to get over in time: then that one goes up as well.
          if (round > 1 && isLow(crossing)) {
            const far = [i * upper.gap, (upper.x.length - 1 - i) * upper.gap];
            [upper.a, upper.b].forEach((id, end) => { ceiling[id] = Math.max(ceiling[id], under + clearOf(crossing) - Math.max(0, far[end] - lower.half - 0.1) * STEEP); });
          }
          raise(upper, i, Math.min(CLEAR * 3.4, under + clearOf(crossing)), lower.half + 0.1);
        }
        spread();
      }
    };
    solve();
    for (const next of [CLEAR, 0.13, 0.1, 0.085]) {
      const low = crossings.filter(isLow);
      if (!low.length) break;
      low.forEach(loosen);
      close = next;
      needs.clear();
      for (const [street, need] of start) needs.set(street, need.slice());
      ceiling = [...lowest];
      solve();
    }

    for (const need of needs.values()) {
      // Ramps start and end gently.
      for (let round = 0; round < 6; round += 1) {
        let before = need[0];
        for (let i = 1; i < need.length - 1; i += 1) {
          const here = need[i];
          need[i] = here * 0.5 + (before + need[i + 1]) * 0.25;
          before = here;
        }
      }
    }
    for (const [street, need] of needs) for (let i = 0; i < need.length; i += 1) street.lift[i] = street.level[i] < 0 ? 0 : need[i];
    for (const street of all) {
      const { deck, wet, lift, level } = street;
      for (let i = 0; i < deck.length; i += 1) deck[i] = Number(level[i] >= 0 && (wet[i] > 0 || lift[i] > 0.022));
      // No scraps of ground between two bridges.
      for (const [from, to] of runsOf(deck.length, (i) => !deck[i] && level[i] >= 0)) if (from && to < deck.length - 1 && to - from < 3) deck.fill(1, from, to + 1);
    }
  }

  /**
   * Where levels still touch, in the tightest knots, they push each other
   * apart: the upper one goes up, the lower one down, and the bridges joined
   * to them give way as far as a road may slope. What lies on the ground stays.
   */
  private pushApart(ground: (street: Street, i: number) => number) {
    const { land, junctions, crossings, meetings } = this;
    const between = ({ upper, i, lower, j }: Crossing) => (upper.y[i] + upper.y[i + 1] - lower.y[j] - lower.y[j + 1]) / 2;
    const isOut = ({ upper, i, lower, j }: Crossing) => upper.level[i] >= 0 && upper.level[i + 1] >= 0 && lower.level[j] >= 0 && lower.level[j + 1] >= 0;
    const near = new Set<Street>();
    for (const crossing of crossings) if (isOut(crossing) && between(crossing) < APART) near.add(crossing.upper).add(crossing.lower);
    for (const crossing of meetings) if (isOut(crossing) && Math.abs(between(crossing)) > 0.004) near.add(crossing.upper).add(crossing.lower);
    if (!near.size) return;
    // The roads around them give way as well.
    for (let ring = 0; ring < 3; ring += 1) for (const { a, b } of [...near]) for (const id of [a, b]) for (const { street } of junctions[id].arms) near.add(street);
    /** How low each step may go; what is no bridge cannot move at all. */
    const floors = new Map([...near].map((street) => [street, street.y.map((y, i) => (!street.deck[i] ? y : street.wet[i] === 1 ? land.waterAt(street.x[i], street.z[i]) + 0.1 : Math.min(y, ground(street, i))))]));
    const isFixed = (street: Street, i: number) => !street.deck[i] || !floors.has(street);
    const move = (street: Street, i: number, by: number) => {
      if (isFixed(street, i)) return;
      street.y[i] = Math.max(floors.get(street)?.[i] ?? street.y[i], street.y[i] + by);
    };
    const inside = ({ upper, lower }: Crossing) => near.has(upper) && near.has(lower);
    const over = crossings.filter((crossing) => isOut(crossing) && inside(crossing));
    const level = meetings.filter((crossing) => isOut(crossing) && inside(crossing));
    const joints = [...new Set([...near].flatMap(({ a, b }) => [a, b]))];
    for (let round = 0; round < 120; round += 1) {
      for (const street of near) {
        const { y, gap } = street;
        const most = STEEP * gap;
        for (let step = 1; step < y.length * 2 - 1; step += 1) {
          const i = step < y.length ? step : y.length * 2 - 1 - step;
          const rise = y[i] - y[i - 1];
          if (Math.abs(rise) <= most) continue;
          const give = rise - Math.sign(rise) * most;
          const [here, there] = [isFixed(street, i), isFixed(street, i - 1)];
          if (!here) move(street, i, there ? -give : -give / 2);
          if (!there) move(street, i - 1, here ? give : give / 2);
        }
      }
      for (const id of joints) {
        const ends = junctions[id].arms.map(({ street, isEnd }) => ({ street, at: isEnd ? street.y.length - 1 : 0 }));
        const fixed = ends.filter(({ street, at }) => isFixed(street, at));
        const of = fixed.length ? fixed : ends;
        const height = of.reduce((sum, { street, at }) => sum + street.y[at], 0) / of.length;
        for (const { street, at } of ends) if (!isFixed(street, at)) street.y[at] = height;
      }
      for (const crossing of level) {
        const { upper, i, lower, j } = crossing;
        const apart = between(crossing) / 2;
        for (const at of [i, i + 1]) move(upper, at, -apart);
        for (const at of [j, j + 1]) move(lower, at, apart);
      }
      for (const crossing of over) {
        const { upper, i, lower, j } = crossing;
        const short = APART + 0.004 - between(crossing);
        if (short <= 0) continue;
        for (const at of [j, j + 1]) move(lower, at, -short / 2);
        const left = APART + 0.004 - between(crossing);
        for (const at of [i, i + 1]) move(upper, at, left);
      }
    }
  }

  /** How far a spot is from the kerb of the nearest road, up to a third of a step away; less than nothing on the road itself. */
  offRoad = (x: number, z: number, but?: Street, reach = 0.3): number => {
    let off = reach;
    this.around(x, z, reach + 0.07, (street, i) => {
      if (street === but) return;
      off = Math.min(off, Math.hypot(street.x[i] - x, street.z[i] - z) - street.half);
    });
    return off;
  };

  /**
   * Makes room for the roads, which are drawn wider than they are: how far a
   * building has to move to stand clear of them, or nothing when no small
   * step helps.
   */
  roomFor(outline: Spot[], x: number, z: number, reach: number, margin = 0.012): Spot | null {
    const moved: Spot = [0, 0];
    const most = Math.min(0.11, 0.05 + reach * 0.4);
    for (let round = 0; round < 6; round += 1) {
      let worst = 0.002;
      let push: Spot = [0, 0];
      const [cx, cz] = [x + moved[0], z + moved[1]];
      this.around(cx, cz, reach + 0.08, (street, i) => {
        const [sx, sz] = [street.x[i], street.z[i]];
        // An alley may be as narrow as it really is: nobody drives there.
        const room = street.kind > 3 ? street.half * 0.62 : street.half + margin;
        if (street.lift[i] > 0.1 || Math.hypot(sx - cx, sz - cz) > reach + room || awayFrom(outline, sx - moved[0], sz - moved[1]) > room) return;
        const [nx, nz] = Streets.across(street, i);
        const side = (cx - sx) * nx + (cz - sz) * nz >= 0 ? 1 : -1;
        const near = Math.min(...outline.map(([px, pz]) => ((px + moved[0] - sx) * nx + (pz + moved[1] - sz) * nz) * side));
        const deep = room - near;
        if (deep <= worst) return;
        worst = deep;
        push = [nx * side * deep, nz * side * deep];
      });
      if (!push[0] && !push[1]) return moved;
      moved[0] += push[0];
      moved[1] += push[1];
      if (Math.hypot(...moved) > most) return null;
    }
    return null;
  }

  /* ---------- On the land as it is now ---------- */

  /** Works out how high every street lies, and which are closed because something stands on them. */
  settle(isInTheWay: (x: number, z: number) => boolean) {
    const { land, all, junctions } = this;
    const ground = (street: Street, i: number) => {
      const { x, z, half, deck } = street;
      const middle = land.heightAt(x[i], z[i]);
      if (!deck[i]) return middle;
      const [nx, nz] = Streets.across(street, i);
      return Math.max(middle, ...[half, -half].map((far) => (land.isWet(x[i] + nx * far, z[i] + nz * far) ? middle : land.heightAt(x[i] + nx * far, z[i] + nz * far))));
    };
    /* Junctions over water hang between the banks they are joined to. */
    const afloat = new Map<number, number>();
    for (const { a, b, wet, x, z } of all) for (const [id, i] of [[a, 0], [b, wet.length - 1]]) if (wet[i] === 1) afloat.set(id, land.waterAt(x[i], z[i]) + 0.22);
    const ties = new Map<number, { distance: number; height?: number; id?: number }[]>();
    for (const street of all) {
      const last = street.x.length - 1;
      for (const [id, other, start, way] of [[street.a, street.b, 0, 1], [street.b, street.a, last, -1]] as const) {
        if (!afloat.has(id)) continue;
        let i: number = start;
        while (i >= 0 && i <= last && street.wet[i] === 1) i += way;
        const isAcross = i < 0 || i > last;
        ties.set(id, [...(ties.get(id) ?? []), { distance: Math.max(1, Math.abs(i - start)) * street.gap, ...(isAcross ? { id: other } : { height: ground(street, i) }) }]);
      }
    }
    for (let round = 0; round < 50 && ties.size; round += 1) {
      for (const [id, list] of ties) {
        let [sum, weight] = [0, 0];
        for (const { distance, height, id: other } of list) {
          sum += (height ?? afloat.get(other as number) ?? 0) / distance;
          weight += 1 / distance;
        }
        afloat.set(id, sum / weight);
      }
    }
    for (const street of all) {
      const { x, z, y, wet, lift, deck, level, gap } = street;
      const last = x.length - 1;
      street.isTaken = false;
      for (let i = 0; i <= last; i += 1) {
        if (level[i] >= 0 && isInTheWay(x[i], z[i])) street.isTaken = true;
        y[i] = wet[i] === 1 ? 0 : ground(street, i);
      }
      for (const [from, to] of runsOf(last + 1, (i) => wet[i] === 1)) {
        const [start, stop] = [from ? y[from - 1] : afloat.get(street.a) ?? 0, to < last ? y[to + 1] : afloat.get(street.b) ?? 0];
        const length = (to - from + 2) * gap;
        // A long bridge rises a little towards its middle.
        const rise = from && to < last ? Math.min(0.24, length * 0.07) : 0;
        for (let i = from; i <= to; i += 1) {
          const t = (i - from + (from ? 1 : 0)) / Math.max(1, to - from + (from ? 1 : 0) + (to < last ? 1 : 0));
          y[i] = Math.max(land.waterAt(x[i], z[i]) + 0.1, start + (stop - start) * t + Math.sin(t * Math.PI) * rise);
        }
      }
      for (let i = 0; i <= last; i += 1) y[i] += lift[i];
      // Bridges do not follow every bump under them.
      for (const [from, to] of runsOf(last + 1, (i) => deck[i] === 1)) {
        for (let round = 0; round < 10; round += 1) {
          let before = y[Math.max(0, from - 1)];
          for (let i = Math.max(1, from); i <= Math.min(last - 1, to); i += 1) {
            const here = y[i];
            const floor = wet[i] === 1 ? here - 0.004 : here - lift[i] * 0.05;
            y[i] = Math.max(floor, here * 0.4 + (before + y[i + 1]) * 0.3);
            before = here;
          }
        }
      }
      // Into a hill it goes on level.
      for (const [from, to] of runsOf(last + 1, (i) => level[i] < 0)) {
        for (let n = 0; n < 4; n += 1) {
          if (from && from + n <= to) y[from + n] = y[from - 1];
          if (to < last && to - n >= from + (from ? 4 : 0)) y[to - n] = y[to + 1];
        }
      }
    }
    // All that meet in one spot meet at one height.
    for (const { arms } of junctions) {
      if (arms.length < 2) continue;
      const heights = arms.map(({ street, isEnd }) => street.y[isEnd ? street.y.length - 1 : 0]);
      const top = Math.max(...heights);
      arms.forEach(({ street, isEnd }, n) => {
        const { y, deck } = street;
        const more = top - heights[n];
        for (let k = 0; k < 6 && more > 0.001 && k < y.length; k += 1) {
          const i = isEnd ? y.length - 1 - k : k;
          if (deck[i] || k === 0) y[i] += more * (1 - k / 6);
        }
      });
    }
    this.pushApart(ground);
  }

  /** Where a road comes out of a hill: the spot, the way it faces, and how wide it is. */
  mouths(): { street: Street; at: Spot; y: number; out: Spot; half: number }[] {
    return this.all.flatMap((street) => {
      const { x, z, y, level, half } = street;
      const found: ReturnType<Streets['mouths']> = [];
      for (let i = 1; i < x.length; i += 1) {
        if (level[i] < 0 === level[i - 1] < 0) continue;
        const [inside, outside] = level[i] < 0 ? [i, i - 1] : [i - 1, i];
        const [dx, dz] = [x[outside] - x[inside], z[outside] - z[inside]];
        const length = Math.hypot(dx, dz) || 1;
        found.push({ street, at: [x[outside], z[outside]], y: y[outside], out: [dx / length, dz / length], half });
      }
      return found;
    });
  }

  /** The bridge at a spot, if one is that near: its middle, or for a very long one the piece around the spot, and which way it runs. */
  bridgeNear([x, z]: Spot, near: number, most: number): { at: Spot; length: number; turn: number } | null {
    let best: { street: Street; from: number; to: number; at: number; distance: number } | null = null;
    for (const street of this.all) {
      const last = street.x.length - 1;
      for (const [start, end] of runsOf(last + 1, (i) => street.wet[i] === 1)) {
        const [from, to] = [Math.max(0, start - 1), Math.min(last, end + 1)];
        for (let at = from; at <= to; at += 1) {
          const distance = Math.hypot(street.x[at] - x, street.z[at] - z) + street.kind * 0.02;
          if (distance < near && (!best || distance < best.distance)) best = { street, from, to, at, distance };
        }
      }
    }
    if (!best) return null;
    const { street, at } = best;
    let { from, to } = best;
    const lengthOver = () => Math.hypot(street.x[to] - street.x[from], street.z[to] - street.z[from]);
    // From the spot outwards as far as the model can reach.
    while (lengthOver() > most && to - from > 2) {
      if (to - at > at - from) to -= 1;
      else from += 1;
    }
    const [ax, az, bx, bz] = [street.x[from], street.z[from], street.x[to], street.z[to]];
    return lengthOver() < 0.4 ? null : { at: [(ax + bx) / 2, (az + bz) / 2], length: lengthOver(), turn: -Math.atan2(bz - az, bx - ax) };
  }

  armOf(street: Street, isEnd: boolean): Arm { return this.ends.get(street)![isEnd ? 1 : 0]; }

  /** Lays down, once and for all who go by it, where cars wait, where people cross and where there are lights. */
  private rule() {
    const corners = new Map<Junction, Arm[]>();
    for (const street of this.all) {
      const long = (street.x.length - 1) * street.gap;
      const ends = [false, true].map((isEnd): Arm => {
        const junction = this.junctions[isEnd ? street.b : street.a];
        const { arms, half } = junction;
        const isOnGround = arms.length > 2 && !arms.some((arm) => arm.street.deck[arm.isEnd ? arm.street.deck.length - 1 : 0]);
        const stop = this.stopAt(street, isEnd);
        const back = Math.round((stop - 0.02) / street.gap);
        const isZebra = isOnGround && street.kind > 0 && street.kind < 4 && arms.filter((arm) => arm.street.kind < 4).length > 2
          && back + 1 < street.x.length && !street.deck[isEnd ? street.x.length - 1 - back : back] && long > stop * 1.4;
        const arm: Arm = { junction, street, isEnd, line: Math.min(long * 0.45, Math.max(stop, half + 0.035) + 0.026), zebra: isZebra ? stop - 0.02 : null, signal: null, turn: 0, people: 0 };
        if (isOnGround && street.kind < 4) corners.set(junction, [...(corners.get(junction) ?? []), arm]);
        return arm;
      });
      this.ends.set(street, ends as [Arm, Arm]);
    }
    // Lights stand where larger roads meet, and never two close together.
    const busy = [...corners].filter(([{ isRim }, arms]) => !isRim && arms.length > 2 && arms.filter(({ street }) => street.kind < 3).length > 1 && arms.every(({ street }) => (street.x.length - 1) * street.gap > 0.34));
    const weigh = (arms: Arm[]) => arms.reduce((sum, { street }) => sum + street.half, 0);
    for (const [junction, arms] of busy.sort((a, b) => weigh(b[1]) - weigh(a[1]))) {
      if (this.signals.some(({ junction: other }) => Math.hypot(other.x - junction.x, other.z - junction.z) < 0.62)) continue;
      const wayOf = ({ street: { x, z }, isEnd }: Arm) => {
        const [from, to] = isEnd ? [x.length - 1, Math.max(0, x.length - 5)] : [0, Math.min(x.length - 1, 4)];
        return Math.atan2(z[to] - z[from], x[to] - x[from]);
      };
      const main = wayOf(arms.reduce((best, arm) => (arm.street.kind < best.street.kind ? arm : best)));
      const off = arms.map((arm) => Math.abs(Math.sin(wayOf(arm) - main)));
      if (Math.max(...off) < 0.35) continue;
      // Along the river of traffic they turn green one after the other.
      const signal: Signal = { junction, arms, offset: (junction.x + junction.z) * 2.6 };
      arms.forEach((arm, i) => Object.assign(arm, { signal, turn: off[i] > Math.max(0.35, Math.max(...off) * 0.7) ? 1 : 0 }));
      this.signals.push(signal);
    }
  }

  /** How far from a junction the lines of a street stop; not at all where only a small street joins. */
  stopAt(street: Street, isEnd: boolean): number {
    const { arms } = this.junctions[isEnd ? street.b : street.a];
    const large = arms.filter(({ street: other }) => other.kind < 4);
    if (street.kind > 3 || large.length < 3) return arms.length > 2 && street.kind > 3 ? street.half : 0;
    return Math.max(...large.filter((arm) => arm.street !== street).map((arm) => arm.street.half)) + 0.035;
  }

  /** Railways pass over every road they cross. */
  liftOver(way: Way, clear = CLEAR): Way {
    const need = new Float32Array(way.length);
    for (let i = 0; i < way.length - 1; i += 1) {
      const [[ax, , az], [bx, , bz]] = [way[i], way[i + 1]];
      this.around((ax + bx) / 2, (az + bz) / 2, 0.2, (street, j) => {
        if (j >= street.x.length - 1 || !cross(ax, az, bx, bz, street.x[j], street.z[j], street.x[j + 1], street.z[j + 1])) return;
        const height = street.y[j] + clear - Math.min(way[i][1], way[i + 1][1]);
        for (let at = Math.max(0, i - 1); at <= Math.min(way.length - 1, i + 2); at += 1) need[at] = Math.max(need[at], height);
      });
    }
    const lengthAt = (i: number) => Math.hypot(way[i][0] - way[i - 1][0], way[i][2] - way[i - 1][2]);
    // Rails climb more gently than roads.
    for (let i = 1; i < way.length; i += 1) need[i] = Math.max(need[i], need[i - 1] - lengthAt(i) * CLIMB * 0.6);
    for (let i = way.length - 2; i >= 0; i -= 1) need[i] = Math.max(need[i], need[i + 1] - lengthAt(i + 1) * CLIMB * 0.6);
    return way.map(([x, y, z], i) => [x, y + need[i], z]);
  }
}

/* ---------- Decks, piers and tunnel mouths ---------- */

/** What a face of a road's building work is: the road itself, concrete, the dark inside a tunnel, a railway, or turf. */
export const [ROAD, CONCRETE, DARK, TRACK, TURF] = [0, 1, 2, 3, 4];

export class Slabs {
  private points: number[] = [];
  private normals: number[] = [];
  /** Across the road and along it; what it is; its kind and half its width in one number, or -1 where it has no lines. */
  private ways: number[] = [];
  add(corners: number[][], normal: number[], ways: [number, number][], stuff: number, kind = -1) {
    const [a, b, c, d] = corners;
    const [ux, uy, uz, vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2], d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    const faces = (uy * vz - uz * vy) * normal[0] + (uz * vx - ux * vz) * normal[1] + (ux * vy - uy * vx) * normal[2];
    for (const i of faces > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
      this.points.push(...corners[i]);
      this.normals.push(...normal);
      this.ways.push(...ways[i], stuff, kind);
    }
  }
  /** Four sides and a top, standing on a foot. */
  post(x: number, z: number, [ux, uz]: Spot, wide: number, deep: number, foot: number, top: number) {
    const at = (s: number, t: number, y: number) => [x + ux * wide * s - uz * deep * t, y, z + uz * wide * s + ux * deep * t];
    const flat: [number, number][] = [[0, 0], [0, 0], [0, 0], [0, 0]];
    for (const [s, t] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [p, q] = s ? [[s, -1], [s, 1]] : [[-1, t], [1, t]];
      this.add([at(p[0], p[1], foot), at(q[0], q[1], foot), at(q[0], q[1], top), at(p[0], p[1], top)], [ux * s - uz * t, 0, uz * s + ux * t], flat, CONCRETE);
    }
    this.add([at(-1, -1, top), at(1, -1, top), at(1, 1, top), at(-1, 1, top)], [0, 1, 0], flat, CONCRETE);
  }
  done() {
    const shape = new BufferGeometry();
    shape.setAttribute('position', new Float32BufferAttribute(this.points, 3));
    shape.setAttribute('normal', new BufferAttribute(Int8Array.from(this.normals, (value) => Math.round(value * 127)), 3, true));
    shape.setAttribute('way', new Float32BufferAttribute(this.ways, 4));
    return shape;
  }
}

/** Everything that is built for the roads: decks with their walls and piers, and the mouths of tunnels. */
export const buildRoads = (land: Land, streets: Streets, isInTheWay: (x: number, z: number) => boolean) => {
  const slabs = new Slabs();
  const flat: [number, number][] = [[0, 0], [0, 0], [0, 0], [0, 0]];
  for (const street of streets.all) {
    const { x, z, y, deck, half, gap, kind, a, b } = street;
    const last = x.length - 1;
    const isOpen = (i: number) => deck[i] === 1 && !isInTheWay(x[i], z[i]);
    const [stopA, stopB] = [streets.stopAt(street, false), streets.stopAt(street, true)];
    /** Walls leave the way open where another road joins. */
    const roomAt = (id: number) => (streets.junctions[id].arms.length > 2 ? streets.junctions[id].half + 0.02 : 0);
    const [roomA, roomB] = [roomAt(a), roomAt(b)];
    for (const [first, final] of runsOf(last + 1, isOpen)) {
      // One step further, into the ground where the paint takes over.
      const [from, to] = [Math.max(0, first - 1), Math.min(last, final + 1)];
      const rows = Array.from({ length: to - from + 1 }, (_, n) => {
        const i = from + n;
        const [nx, nz] = Streets.across(street, i);
        const isLow = !deck[i];
        const top = isLow ? land.heightAt(x[i], z[i]) + 0.003 : y[i] + 0.01;
        const sides = [-1, 1].map((s) => {
          const [ex, ez] = [x[i] + nx * half * s, z[i] + nz * half * s];
          const under = land.isWet(ex, ez) ? land.waterAt(ex, ez) : land.heightAt(ex, ez);
          // A low ramp is solid down to the ground; a deck over water or far above it is only as thick as it is.
          return { s, foot: !land.isWet(ex, ez) && top - under < 0.085 ? under - 0.03 : top - THICK };
        });
        return { i, x: x[i], z: z[i], nx, nz, top, sides, isLow };
      });
      const at = (row: (typeof rows)[number], far: number, height: number) => [row.x + row.nx * far, height, row.z + row.nz * far];
      let walked = 0.42;
      for (let n = 1; n < rows.length; n += 1) {
        const [p, q] = [rows[n - 1], rows[n]];
        const [along, next] = [p.i * gap, q.i * gap];
        const hasLines = along > stopA && next < last * gap - stopB;
        slabs.add([at(p, -half, p.top), at(q, -half, q.top), at(q, half, q.top), at(p, half, p.top)], [0, 1, 0], [[-half, along], [-half, next], [half, next], [half, along]], ROAD, hasLines ? kind + half : -1);
        slabs.add([at(p, -half, p.top - THICK), at(q, -half, q.top - THICK), at(q, half, q.top - THICK), at(p, half, p.top - THICK)], [0, -1, 0], flat, CONCRETE);
        const isWalled = !p.isLow && !q.isLow && along >= roomA && next <= last * gap - roomB;
        for (const side of [0, 1]) {
          const s = p.sides[side].s;
          const [out, inn] = [half * s, (half - 0.011) * s];
          const wall = isWalled ? WALL : 0;
          slabs.add([at(p, out, p.sides[side].foot), at(q, out, q.sides[side].foot), at(q, out, q.top + wall), at(p, out, p.top + wall)], [p.nx * s, 0, p.nz * s], flat, CONCRETE);
          if (!isWalled) continue;
          slabs.add([at(p, inn, p.top), at(q, inn, q.top), at(q, inn, q.top + wall), at(p, inn, p.top + wall)], [-p.nx * s, 0, -p.nz * s], flat, CONCRETE);
          slabs.add([at(p, inn, p.top + wall), at(q, inn, q.top + wall), at(q, out, q.top + wall), at(p, out, p.top + wall)], [0, 1, 0], flat, CONCRETE);
        }
        walked += gap;
        const isWet = land.isWet(q.x, q.z);
        const foot = (isWet ? land.waterAt(q.x, q.z) : land.heightAt(q.x, q.z)) - 0.05;
        if (walked < 0.62 || q.top - THICK - foot < 0.11) continue;
        // Never on a road below.
        if (!isWet && streets.offRoad(q.x, q.z, street, 0.1) < 0.045) continue;
        walked = 0;
        const [thin, wide] = [Math.min(0.026, half * 0.42), half * 0.86];
        slabs.post(q.x, q.z, [q.nx, q.nz], thin * 1.5, thin, foot, q.top - THICK - 0.025);
        slabs.post(q.x, q.z, [q.nx, q.nz], wide, thin * 1.15, q.top - THICK - 0.028, q.top - THICK + 0.004);
      }
    }
  }
  for (const { street, at: [mx, mz], y, out: [ox, oz], half } of streets.mouths()) {
    if (isInTheWay(mx, mz)) continue;
    const [wide, high] = [half + 0.035, 0.135];
    // Across, up, and into the hill.
    const at = (s: number, h: number, into: number) => [mx + oz * s - ox * into, y + h, mz - ox * s - oz * into];
    const [front, back] = [[ox, 0, oz], [oz, 0, -ox]];
    // The face round the opening.
    slabs.add([at(-wide, -0.06, 0), at(-half, -0.06, 0), at(-half, high, 0), at(-wide, high, 0)], front, flat, CONCRETE);
    slabs.add([at(half, -0.06, 0), at(wide, -0.06, 0), at(wide, high, 0), at(half, high, 0)], front, flat, CONCRETE);
    slabs.add([at(-half, 0.098, 0), at(half, 0.098, 0), at(half, high, 0), at(-half, high, 0)], front, flat, CONCRETE);
    slabs.add([at(-half, 0.098, 0), at(half, 0.098, 0), at(half, 0.098, 0.1), at(-half, 0.098, 0.1)], [0, -1, 0], flat, DARK);
    slabs.add([at(-half, -0.05, 0.05), at(half, -0.05, 0.05), at(half, 0.1, 0.05), at(-half, 0.1, 0.05)], front, flat, DARK);
    for (const s of [-1, 1]) {
      slabs.add([at(half * s, -0.05, 0), at(half * s, -0.05, 0.06), at(half * s, 0.1, 0.06), at(half * s, 0.1, 0)], back.map((value) => -value * s), flat, DARK);
      slabs.add([at(wide * s, -0.08, 0), at(wide * s, -0.08, 0.07), at(wide * s, high, 0.07), at(wide * s, high, 0)], back.map((value) => value * s), flat, CONCRETE);
    }
    // Behind it the road goes on under a mound of turf, which is all inside the hill where there is one.
    // It ends before the next road that runs over it.
    let long = 0.12;
    const isFree = (into: number) => [-wide - 0.05, 0, wide + 0.05].every((s) => {
      const [x, , z] = at(s, 0, into);
      return streets.offRoad(x, z, street, 0.12) > 0.03;
    });
    while (long < 0.68 && isFree(long + 0.06)) long += 0.04;
    const isShort = long < 0.24;
    const rows = Array.from({ length: 9 }, (_, n) => {
      const into = 0.03 + (n / 8) * long;
      // As high as the opening is deep, then down to the ground; or, without room for that, a wall at its back.
      const share = isShort ? 0 : Math.max(0, into - 0.12) / (long - 0.09);
      const [x, , z] = at(0, 0, into);
      const ground = land.heightAt(x, z);
      const top = ground - 0.02 + Math.max(0, y + high - 0.008 - ground + 0.02) * (1 - share * share * (3 - 2 * share));
      return [-1, -0.45, 0.45, 1].map((s) => {
        const isFoot = Math.abs(s) > 0.9;
        const off = isFoot ? Math.sign(s) * (wide + 0.02 + Math.max(0, top - ground) * 1.1 * Math.min(1, 0.2 + share * 1.8)) : Math.sign(s) * wide * 0.86;
        const [px, , pz] = at(off, 0, into);
        return [px, isFoot ? Math.min(top, land.heightAt(px, pz) - 0.015) : top, pz];
      });
    });
    for (let n = 1; n < rows.length; n += 1) {
      const [near, far] = [rows[n - 1], rows[n]];
      for (const [i, side] of [[0, -1], [1, 0], [2, 1]] as const) {
        const normal = side ? [oz * side * 0.6 - ox * 0.12, 0.78, -ox * side * 0.6 - oz * 0.12] : [-ox * 0.2, 0.97, -oz * 0.2];
        slabs.add([near[i], near[i + 1], far[i + 1], far[i]], normal, flat, TURF);
      }
    }
    if (isShort) {
      const end = rows[8];
      const down = ([x, , z]: number[]) => [x, land.heightAt(x, z) - 0.04, z];
      for (const i of [0, 1, 2]) slabs.add([end[i], end[i + 1], down(end[i + 1]), down(end[i])], [-ox, 0, -oz], flat, CONCRETE);
    }
    // Its first row closes against the wall.
    slabs.add([rows[0][0], rows[0][1], rows[0][2], rows[0][3]], front, flat, CONCRETE);
    // A cap on top.
    slabs.add([at(-wide - 0.012, high, -0.012), at(wide + 0.012, high, -0.012), at(wide + 0.012, high + 0.02, -0.012), at(-wide - 0.012, high + 0.02, -0.012)], front, flat, CONCRETE);
    slabs.add([at(-wide - 0.012, high + 0.02, -0.012), at(wide + 0.012, high + 0.02, -0.012), at(wide + 0.012, high + 0.02, 0.04), at(-wide - 0.012, high + 0.02, 0.04)], [0, 1, 0], flat, CONCRETE);
  }
  return slabs.done();
};
