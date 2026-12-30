import { EXTENT, ROAD_WIDE, type Line, type MapRoad, type RoadKind } from './format';
import { lengthOf, simplify } from './shapes';

/**
 * Turns the map's road lines into one network. The map draws each direction of
 * a big road, every slip road and every lane of a junction as a line of its
 * own; at the size of the model those lie on top of each other. Here a road is
 * one line, roads meet in one point, and where one passes over another they do
 * not meet at all.
 */

/** A line as the map has it. */
export interface RawRoad {
  kind: RoadKind;
  /** A slip road. */
  isRamp: boolean;
  /** Only one direction of it. */
  isOneWay: boolean;
  /** -1 in a tunnel, 0 on the ground, 1 and up on a bridge. */
  level: number;
  line: Line;
}

interface Road { kind: RoadKind; isRamp: boolean; isOneWay: boolean; points: Line; /** Of each piece between two points. */ levels: number[] }
/** Under another road for a moment, not in a tunnel. */
const DIP = -0.5;

/* ---------- Finding what is near ---------- */

const CELL = 48;
class Near {
  private readonly cells = new Map<number, number[]>();
  private readonly roads: Road[] = [];
  constructor(roads: Road[] = []) { roads.forEach((road) => this.add(road)); }
  add(road: Road) {
    const id = this.roads.push(road) - 1;
    const { points } = road;
    for (let i = 2; i < points.length; i += 2) {
      const [ax, ay, bx, by] = [points[i - 2], points[i - 1], points[i], points[i + 1]];
      for (let column = Math.floor(Math.min(ax, bx) / CELL); column <= Math.floor(Math.max(ax, bx) / CELL); column += 1) {
        for (let row = Math.floor(Math.min(ay, by) / CELL); row <= Math.floor(Math.max(ay, by) / CELL); row += 1) {
          const key = column * 4096 + row;
          const cell = this.cells.get(key);
          if (cell) cell.push(id, i / 2 - 1);
          else this.cells.set(key, [id, i / 2 - 1]);
        }
      }
    }
  }
  /** Each piece of road within reach of a spot: the road, which piece of it, how far along that, and the nearest spot on it. */
  around(x: number, y: number, reach: number, take: (road: Road, piece: number, t: number, px: number, py: number, away: number) => void) {
    for (let column = Math.floor((x - reach) / CELL); column <= Math.floor((x + reach) / CELL); column += 1) {
      for (let row = Math.floor((y - reach) / CELL); row <= Math.floor((y + reach) / CELL); row += 1) {
        const cell = this.cells.get(column * 4096 + row);
        if (!cell) continue;
        for (let i = 0; i < cell.length; i += 2) {
          const road = this.roads[cell[i]];
          const at = cell[i + 1] * 2;
          const [ax, ay] = [road.points[at], road.points[at + 1]];
          const [dx, dy] = [road.points[at + 2] - ax, road.points[at + 3] - ay];
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
          const [px, py] = [ax + dx * t, ay + dy * t];
          const away = Math.hypot(px - x, py - y);
          if (away <= reach) take(road, cell[i + 1], t, px, py, away);
        }
      }
    }
  }
  /** Every two pieces that may cross. */
  pairs(take: (a: Road, i: number, b: Road, j: number) => void) {
    const done = new Set<number>();
    const start: number[] = [];
    let sum = 0;
    for (const { levels } of this.roads) {
      start.push(sum);
      sum += levels.length;
    }
    for (const cell of this.cells.values()) {
      for (let p = 0; p < cell.length; p += 2) {
        for (let q = p + 2; q < cell.length; q += 2) {
          if (cell[p] === cell[q]) continue;
          const [one, two] = [start[cell[p]] + cell[p + 1], start[cell[q]] + cell[q + 1]];
          const key = Math.min(one, two) * sum + Math.max(one, two);
          if (done.has(key)) continue;
          done.add(key);
          take(this.roads[cell[p]], cell[p + 1], this.roads[cell[q]], cell[q + 1]);
        }
      }
    }
  }
}

/* ---------- One line for each road ---------- */

const flip = <T extends Pick<Road, 'points' | 'levels'>>(road: T): T => {
  const { points, levels } = road;
  const back: Line = [];
  for (let i = points.length - 2; i >= 0; i -= 2) back.push(points[i], points[i + 1]);
  return { ...road, points: back, levels: [...levels].reverse() };
};

/** Follows each road from piece to piece: where several end in one spot, those that run straight on belong together. */
const follow = (raw: RawRoad[], near: number): Road[] => {
  const pieces = raw.map(({ kind, isRamp, isOneWay, level, line }): Road => ({ kind, isRamp, isOneWay, points: line, levels: Array.from({ length: line.length / 2 - 1 }, () => level) }));
  const cellOf = (value: number) => Math.floor(value / near);
  const ends = new Map<number, number[]>();
  /** An end is its piece's number twice, and one more for the far side. */
  const endOf = (end: number): [x: number, y: number, dx: number, dy: number] => {
    const { points } = pieces[end >> 1];
    const [at, next] = end & 1 ? [points.length - 2, points.length - 4] : [0, 2];
    const [dx, dy] = [points[next] - points[at], points[next + 1] - points[at + 1]];
    const length = Math.hypot(dx, dy) || 1;
    return [points[at], points[at + 1], dx / length, dy / length];
  };
  for (let end = 0; end < pieces.length * 2; end += 1) {
    const [x, y] = endOf(end);
    const key = cellOf(x) * 65536 + cellOf(y);
    ends.set(key, [...(ends.get(key) ?? []), end]);
  }
  const link = new Int32Array(pieces.length * 2).fill(-1);
  const wishes: [turn: number, a: number, b: number][] = [];
  for (let end = 0; end < link.length; end += 1) {
    const [x, y, dx, dy] = endOf(end);
    const { kind, isRamp } = pieces[end >> 1];
    for (const cx of [-1, 0, 1]) {
      for (const cy of [-1, 0, 1]) {
        for (const other of ends.get((cellOf(x) + cx) * 65536 + cellOf(y) + cy) ?? []) {
          if (other <= end || other >> 1 === end >> 1) continue;
          const { kind: otherKind, isRamp: otherRamp } = pieces[other >> 1];
          const [ox, oy, odx, ody] = endOf(other);
          if (kind !== otherKind || isRamp !== otherRamp || Math.hypot(ox - x, oy - y) > near) continue;
          const turn = dx * odx + dy * ody;
          if (turn < -0.7) wishes.push([turn, end, other]);
        }
      }
    }
  }
  for (const [, a, b] of wishes.sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    if (link[a] >= 0 || link[b] >= 0) continue;
    [link[a], link[b]] = [b, a];
  }
  const done = new Uint8Array(pieces.length);
  const roads: Road[] = [];
  const walk = (first: number) => {
    let end = first;
    const road: Road = { ...pieces[first >> 1], points: [], levels: [] };
    for (;;) {
      done[end >> 1] = 1;
      const { points, levels } = end & 1 ? flip(pieces[end >> 1]) : pieces[end >> 1];
      road.points.push(...(road.points.length ? points.slice(2) : points));
      road.levels.push(...levels);
      const next = link[end ^ 1];
      if (next < 0 || done[next >> 1]) break;
      end = next;
    }
    roads.push(road);
  };
  for (let end = 0; end < link.length; end += 1) if (link[end] < 0 && !done[end >> 1]) walk(end);
  for (let i = 0; i < pieces.length; i += 1) if (!done[i]) walk(i * 2);
  return roads;
};

/** Where a road is short under others, it only dips; the real tunnels stay. */
const dip = (road: Road, least: number) => {
  const { points, levels } = road;
  for (let i = 0; i < levels.length; i += 1) {
    if (levels[i] >= 0) continue;
    let end = i;
    let length = 0;
    for (; end < levels.length && levels[end] < 0; end += 1) length += Math.hypot(points[end * 2 + 2] - points[end * 2], points[end * 2 + 3] - points[end * 2 + 1]);
    if (length < least) levels.fill(DIP, i, end);
    i = end;
  }
  return road;
};

/** How far apart the two directions of a road may lie, in metres. */
const APART = 52;
/** Leaves out what runs along a road already there: its other direction, a slip road beside it, the street under a flyover. */
const single = (roads: Road[], metre: number): Road[] => {
  const kept: Road[] = [];
  const near = new Near();
  const keep = (road: Road) => {
    kept.push(road);
    near.add(road);
  };
  const step = 10 * metre;
  const order = [...roads].sort((a, b) => Number(a.isRamp) - Number(b.isRamp) || a.kind - b.kind || lengthOf(b.points) - lengthOf(a.points));
  for (const road of order) {
    const { kind, isRamp, isOneWay, points, levels } = road;
    const spots: { x: number; y: number; piece: number; hit: [number, number] | null }[] = [];
    for (let i = 0; i < levels.length; i += 1) {
      const [ax, ay, bx, by] = points.slice(i * 2, i * 2 + 4);
      const length = Math.hypot(bx - ax, by - ay);
      const [hx, hy] = [(bx - ax) / (length || 1), (by - ay) / (length || 1)];
      const count = Math.max(1, Math.round(length / step));
      for (let s = i ? 1 : 0; s <= count; s += 1) {
        const [x, y] = [ax + ((bx - ax) * s) / count, ay + ((by - ay) * s) / count];
        let hit: [number, number] | null = null;
        let best = Infinity;
        near.around(x, y, APART * metre, (other, piece, _, px, py, away) => {
          // The two directions of one road may lie further apart than two roads.
          const isOther = isOneWay && other.isOneWay && kind === other.kind && kind < 3 && !isRamp && !other.isRamp;
          if (away >= best || away > (isOther ? APART : ((ROAD_WIDE[kind] + ROAD_WIDE[other.kind]) / 2) * 0.95 + 3) * metre) return;
          if (other.levels[piece] <= -1 !== levels[i] <= -1) return;
          const [ox, oy] = [other.points[piece * 2 + 2] - other.points[piece * 2], other.points[piece * 2 + 3] - other.points[piece * 2 + 1]];
          if (Math.abs(hx * oy - hy * ox) > 0.5 * Math.hypot(ox, oy)) return;
          best = away;
          hit = [px, py];
        });
        spots.push({ x, y, piece: i, hit });
      }
    }
    // Short gaps and short touches do not count.
    const runs: { from: number; to: number; isHit: boolean }[] = [];
    spots.forEach(({ hit }, i) => {
      const last = runs[runs.length - 1];
      if (last && last.isHit === Boolean(hit)) last.to = i;
      else runs.push({ from: i, to: i, isHit: Boolean(hit) });
    });
    const merged: typeof runs = [];
    runs.forEach((run, i) => {
      const isInside = i > 0 && i < runs.length - 1;
      const isHit = isInside && run.to - run.from < (run.isHit ? 4 : 6) ? !run.isHit : run.isHit;
      const last = merged[merged.length - 1];
      if (last && last.isHit === isHit) last.to = run.to;
      else merged.push({ ...run, isHit });
    });
    const hitFrom = (from: number, way: 1 | -1, most: number) => {
      // A little further along, so that it runs into the other road rather than turning square onto it.
      let hit: [number, number] | null = null;
      for (let i = from, n = 0; n <= 5 && i !== most + way && spots[i]; i += way, n += 1) hit = spots[i].hit ?? hit;
      return hit;
    };
    merged.forEach(({ from, to, isHit }, i) => {
      if (isHit) return;
      const piece: Road = { kind, isRamp, isOneWay, points: [spots[from].x, spots[from].y], levels: [] };
      for (let s = from + 1; s <= to; s += 1) {
        const spot = spots[s];
        // Only its corners and its ends.
        if (s < to && spots[s + 1].piece === spot.piece) continue;
        piece.points.push(spot.x, spot.y);
        piece.levels.push(levels[spot.piece]);
      }
      const [before, after] = [merged[i - 1], merged[i + 1]];
      const [start, end] = [before && hitFrom(before.to, -1, before.from), after && hitFrom(after.from, 1, after.to)];
      if (start) {
        piece.points.unshift(...start);
        piece.levels.unshift(levels[spots[from].piece]);
      }
      if (end) {
        piece.points.push(...end);
        piece.levels.push(levels[spots[to].piece]);
      }
      if (piece.levels.length && lengthOf(piece.points) > (isRamp ? 220 : before || after ? 70 : 40) * metre) keep(piece);
    });
  }
  return kept;
};

/* ---------- Where roads meet ---------- */

interface Edge extends Omit<Road, 'isOneWay'> { a: number; b: number }

const isAtEdge = (x: number, y: number) => x < 3 || y < 3 || x > EXTENT - 3 || y > EXTENT - 3;

/** Cuts every road where it meets another, and gives each such spot one number. */
const meet = (roads: Road[], metre: number): { edges: Edge[]; spots: [number, number][] } => {
  // Ends that stop just short of a road reach it.
  const near = new Near(roads);
  for (const road of roads) {
    const { points, levels, kind } = road;
    for (const at of [0, points.length - 2]) {
      const [x, y] = [points[at], points[at + 1]];
      if (isAtEdge(x, y)) continue;
      const own = levels[at ? levels.length - 1 : 0];
      let best = Infinity;
      let goal: number[] = [];
      near.around(x, y, (ROAD_WIDE[0] + 5) * metre, (other, piece, _, px, py, away) => {
        if (other === road || away >= best || away > (ROAD_WIDE[other.kind] + 5) * metre) return;
        const level = other.levels[piece];
        if (level <= -1 !== own <= -1 ? away > 4 * metre : level > 0 && own <= 0 && away > 8 * metre) return;
        if (kind < other.kind && away > (ROAD_WIDE[other.kind] / 2 + 5) * metre) return;
        best = away;
        goal = [px, py];
      });
      if (goal.length) [points[at], points[at + 1]] = goal;
    }
  }

  const spots: [number, number][] = [];
  const named = new Map<number, number[]>();
  const spotAt = (x: number, y: number) => {
    const reach = 3 * metre;
    const [cx, cy] = [Math.floor(x / reach), Math.floor(y / reach)];
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) for (const id of named.get((cx + dx) * 65536 + cy + dy) ?? []) if (Math.hypot(spots[id][0] - x, spots[id][1] - y) < reach) return id;
    const id = spots.push([x, y]) - 1;
    const key = cx * 65536 + cy;
    named.set(key, [...(named.get(key) ?? []), id]);
    return id;
  };
  const cuts = new Map<Road, { at: number; spot: number }[]>(roads.map((road) => [road, []]));
  /** Pieces of a road that must pass over what is under them. */
  const raised = new Map<Road, { at: number; reach: number }[]>();
  const fresh = new Near(roads);
  for (const road of roads) {
    const { points, levels } = road;
    for (const at of [0, points.length - 2]) {
      const spot = spotAt(points[at], points[at + 1]);
      cuts.get(road)?.push({ at: at ? levels.length : 0, spot });
      fresh.around(spots[spot][0], spots[spot][1], 3 * metre, (other, piece, t) => {
        if (other !== road) cuts.get(other)?.push({ at: piece + t, spot });
      });
    }
  }
  fresh.pairs((a, i, b, j) => {
    const [ax, ay, bx, by] = a.points.slice(i * 2, i * 2 + 4);
    const [cx, cy, dx, dy] = b.points.slice(j * 2, j * 2 + 4);
    const across = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
    if (!across) return;
    const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / across;
    const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / across;
    if (t < 0 || t > 1 || u < 0 || u > 1) return;
    const [la, lb] = [a.levels[i], b.levels[j]];
    if (la === lb) {
      const spot = spotAt(ax + (bx - ax) * t, ay + (by - ay) * t);
      cuts.get(a)?.push({ at: i + t, spot });
      cuts.get(b)?.push({ at: j + u, spot });
    } else if (Math.min(la, lb) > -1 && Math.max(la, lb) < 1) {
      const [upper, at, lower] = la > lb ? [a, i + t, b] as const : [b, j + u, a] as const;
      raised.set(upper, [...(raised.get(upper) ?? []), { at, reach: (ROAD_WIDE[lower.kind] / 2 + 6) * metre }]);
    }
  });

  const edges: Edge[] = [];
  for (const road of roads) {
    // Over a road that dips, the upper one is a short bridge.
    for (const { at, reach } of raised.get(road) ?? []) {
      const piece = Math.min(road.levels.length - 1, Math.floor(at));
      if (reach) road.levels[piece] = Math.max(1, road.levels[piece]);
    }
    const all = (cuts.get(road) ?? []).sort((a, b) => a.at - b.at);
    for (let i = 1; i < all.length; i += 1) {
      const [from, to] = [all[i - 1], all[i]];
      if (from.spot === to.spot && to.at - from.at < 1) continue;
      const points: Line = [...spots[from.spot]];
      const levels: number[] = [];
      for (let corner = Math.floor(from.at) + 1; corner < to.at; corner += 1) {
        points.push(road.points[corner * 2], road.points[corner * 2 + 1]);
        levels.push(road.levels[corner - 1]);
      }
      points.push(...spots[to.spot]);
      levels.push(road.levels[Math.min(road.levels.length - 1, Math.ceil(to.at) - 1)]);
      edges.push({ kind: road.kind, isRamp: road.isRamp, points, levels, a: from.spot, b: to.spot });
    }
  }
  return { edges, spots };
};

/** Brings the corners of one big junction together in its middle, and clears up what is left between them. */
const tidyUp = (edges: Edge[], spots: [number, number][], metre: number): Edge[] => {
  const group = spots.map((_, i) => i);
  const find = (id: number): number => {
    while (group[id] !== id) id = group[id] = group[group[id]];
    return id;
  };
  const middle = spots.map(([x, y]): [number, number] => [x, y]);
  /** The largest road at a spot, and how many meet there. */
  const best = new Uint8Array(spots.length).fill(9);
  const count = new Uint16Array(spots.length);
  for (const { a, b, kind } of edges) {
    for (const id of [a, b]) {
      best[id] = Math.min(best[id], kind);
      count[id] += 1;
    }
  }
  const wideAt = (id: number) => ROAD_WIDE[Math.min(4, best[id]) as RoadKind];
  for (const { a, b, points, levels } of [...edges].sort((x, y) => lengthOf(x.points) - lengthOf(y.points))) {
    const [one, two] = [find(a), find(b)];
    if (one === two || levels.some((level) => level <= -1)) continue;
    const room = (wideAt(one) + wideAt(two)) * 0.5 * 1.15 * metre;
    if (lengthOf(points) > room * 1.6 || Math.hypot(middle[one][0] - middle[two][0], middle[one][1] - middle[two][1]) > room) continue;
    if (count[one] < 3 && count[two] < 3) continue;
    const [main, other] = best[one] < best[two] || (best[one] === best[two] && count[one] >= count[two]) ? [one, two] : [two, one];
    if (best[main] === best[other]) middle[main] = [(middle[main][0] + middle[other][0]) / 2, (middle[main][1] + middle[other][1]) / 2];
    group[other] = main;
    best[main] = Math.min(best[main], best[other]);
    count[main] += count[other] - 2;
  }
  let left = edges.flatMap((edge): Edge[] => {
    const [a, b] = [find(edge.a), find(edge.b)];
    const { points, levels } = edge;
    const length = lengthOf(points);
    if (a === b && length < 260 * metre) return [];
    // Corners inside the junction go.
    const [ra, rb] = [wideAt(a) * 0.55 * metre, wideAt(b) * 0.55 * metre];
    const inner: Line = [];
    const kept: number[] = [];
    for (let i = 1; i < levels.length; i += 1) {
      const [x, y] = [points[i * 2], points[i * 2 + 1]];
      if (Math.hypot(x - middle[a][0], y - middle[a][1]) < ra || Math.hypot(x - middle[b][0], y - middle[b][1]) < rb) continue;
      inner.push(x, y);
      kept.push(levels[i - 1]);
    }
    return [{ ...edge, a, b, points: [...middle[a], ...inner, ...middle[b]], levels: [...kept, levels[levels.length - 1]] }];
  });

  // Two ways between the same two spots, side by side, are one.
  const between = new Map<string, Edge[]>();
  left = left.sort((x, y) => x.kind - y.kind || lengthOf(x.points) - lengthOf(y.points)).filter((edge) => {
    const key = `${Math.min(edge.a, edge.b)},${Math.max(edge.a, edge.b)}`;
    const others = between.get(key) ?? [];
    const [mx, my] = halfWay(edge.points);
    if (others.some(({ points, kind }) => {
      const [ox, oy] = halfWay(points);
      return Math.hypot(ox - mx, oy - my) < ((ROAD_WIDE[kind] + ROAD_WIDE[edge.kind]) / 2 + 8) * metre;
    })) return false;
    between.set(key, [...others, edge]);
    return true;
  });

  return left;
};

/** Loose ends go, but not where a road really ends: at the rim, in a tunnel, or after a long way. */
const prune = (edges: Edge[], metre: number): Edge[] => {
  const least: Record<RoadKind, number> = { 0: 300, 1: 260, 2: 230, 3: 200, 4: 160 };
  let left = edges;
  for (let round = 0; round < 5; round += 1) {
    const meeting = new Map<number, number>();
    for (const { a, b } of left) for (const id of [a, b]) meeting.set(id, (meeting.get(id) ?? 0) + 1);
    const isLoose = (id: number, x: number, y: number) => meeting.get(id) === 1 && !isAtEdge(x, y);
    const before = left.length;
    left = left.filter(({ a, b, kind, isRamp, points, levels }) => {
      const loose = Number(isLoose(a, points[0], points[1])) + Number(isLoose(b, points[points.length - 2], points[points.length - 1]));
      if (!loose || (!isRamp && levels.some((level) => level <= -1))) return true;
      return !isRamp && lengthOf(points) > least[kind] * metre * (loose === 2 ? 2 : 1);
    });
    if (left.length === before) break;
  }
  return left;
};
const halfWay = (points: Line): [number, number] => {
  let rest = lengthOf(points) / 2;
  for (let i = 2; i < points.length; i += 2) {
    const length = Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]);
    if (length >= rest) return [points[i - 2] + ((points[i] - points[i - 2]) * rest) / (length || 1), points[i - 1] + ((points[i + 1] - points[i - 1]) * rest) / (length || 1)];
    rest -= length;
  }
  return [points[0], points[1]];
};

/** Where only two pieces of the same road meet, they are one again. */
const joinEdges = (edges: Edge[]): Edge[] => {
  const at = new Map<number, Set<Edge>>();
  const put = (edge: Edge) => [edge.a, edge.b].forEach((id) => at.set(id, (at.get(id) ?? new Set()).add(edge)));
  edges.forEach(put);
  const ends = new Map<number, number>();
  for (const { a, b } of edges) for (const id of [a, b]) ends.set(id, (ends.get(id) ?? 0) + 1);
  for (const [id, here] of at) {
    if (ends.get(id) !== 2 || here.size !== 2) continue;
    const [one, two] = [...here];
    if (one.kind !== two.kind) continue;
    const turned = (edge: Edge, isLast: boolean): Edge => ((isLast ? edge.b : edge.a) === id ? edge : { ...flip(edge), a: edge.b, b: edge.a });
    const [first, second] = [turned(one, true), turned(two, false)];
    const whole: Edge = { ...first, isRamp: one.isRamp && two.isRamp, points: [...first.points, ...second.points.slice(2)], levels: [...first.levels, ...second.levels], b: second.b };
    for (const edge of [one, two]) for (const end of [edge.a, edge.b]) at.get(end)?.delete(edge);
    put(whole);
  }
  return [...new Set([...at.values()].flatMap((here) => [...here]))];
};

/**
 * The whole network: roads that share a point at their ends are joined there,
 * and only there. At most so many points; streets near the `sights` stay longest.
 */
export const roadNetwork = (raw: RawRoad[], metre: number, most: number, sights: [number, number][] = [[EXTENT / 2, EXTENT / 2]]): MapRoad[] => {
  const all = follow(raw.filter(({ line }) => line.length >= 4).map((road) => (road.isRamp ? { ...road, kind: Math.max(3, road.kind) as RoadKind } : road)), 2.5 * metre).map((road) => dip(road, 170 * metre));
  const { edges, spots } = meet(single(all, metre), metre);
  const clear = (list: Edge[]) => joinEdges(prune(list, metre));
  let list = clear(clear(tidyUp(edges, spots, metre)));
  // When there are too many to draw, the small streets go first, those furthest out before those in the middle.
  const size = (edges: Edge[]) => edges.reduce((sum, edge) => sum + runsOf(edge, metre).reduce((part, { line }) => part + line.length / 2, 0), 0);
  if (size(list) > most) {
    const farOut = ({ points }: Edge) => {
      const [x, y] = halfWay(points);
      // Some of those in between go too, so that it thins out rather than ends.
      return Math.min(...sights.map(([sx, sy]) => Math.hypot(x - sx, y - sy))) * (0.65 + 0.7 * ((x * 0.137 + y * 0.291) % 1));
    };
    const all = list;
    const small = all.filter(({ kind }) => kind > 2).sort((one, two) => two.kind - one.kind || farOut(two) - farOut(one));
    // Without one street others lead nowhere and go as well, so how many must go is found by trying.
    let [few, many] = [0, small.length];
    for (let round = 0; round < 6; round += 1) {
      const count = Math.round((few + many) / 2);
      const gone = new Set(small.slice(0, count));
      const left = clear(clear(all.filter((edge) => !gone.has(edge))));
      if (size(left) > most) few = count;
      else {
        many = count;
        list = left;
      }
    }
  }
  return list.flatMap((edge) => runsOf(edge, metre).map(({ level, line }) => ({ kind: edge.kind, level, line })));
};
/** An edge as lines of one level each, with only the points it needs. */
const runsOf = ({ kind, points, levels }: Edge, metre: number): { level: number; line: Line }[] => {
  const runs: { level: number; line: Line }[] = [];
  const whole = (level: number) => (level <= -1 ? -1 : Math.max(0, Math.round(level)));
  for (let i = 0; i < levels.length; i += 1) {
    const last = runs[runs.length - 1];
    const next = [points[i * 2 + 2], points[i * 2 + 3]];
    if (last && last.level === whole(levels[i])) last.line.push(...next);
    else runs.push({ level: whole(levels[i]), line: [points[i * 2], points[i * 2 + 1], ...next] });
  }
  return runs.map(({ level, line }) => ({ level, line: simplify(line, (kind < 3 ? 3.5 : 5) * metre) }));
};
