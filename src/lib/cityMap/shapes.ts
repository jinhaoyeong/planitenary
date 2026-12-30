import { EXTENT, type Line } from './format';

export const areaOf = (ring: Line) => {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 2) {
    const next = (i + 2) % ring.length;
    sum += ring[i] * ring[next + 1] - ring[next] * ring[i + 1];
  }
  return sum / 2;
};
export const lengthOf = (line: Line) => {
  let sum = 0;
  for (let i = 2; i < line.length; i += 2) sum += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]);
  return sum;
};

/** Drops the points that hardly matter. */
export const simplify = (line: Line, slack: number): Line => {
  const points = line.length / 2;
  if (points < 3) return line;
  const keep = new Uint8Array(points);
  keep[0] = 1;
  keep[points - 1] = 1;
  const spans: [number, number][] = [[0, points - 1]];
  while (spans.length) {
    const [from, to] = spans.pop() as [number, number];
    const [ax, ay, bx, by] = [line[from * 2], line[from * 2 + 1], line[to * 2], line[to * 2 + 1]];
    const [dx, dy] = [bx - ax, by - ay];
    const size = dx * dx + dy * dy;
    let worst = 0;
    let furthest = slack * slack;
    for (let i = from + 1; i < to; i += 1) {
      const [px, py] = [line[i * 2] - ax, line[i * 2 + 1] - ay];
      const t = size ? Math.max(0, Math.min(1, (px * dx + py * dy) / size)) : 0;
      const off = (px - dx * t) ** 2 + (py - dy * t) ** 2;
      if (off > furthest) {
        furthest = off;
        worst = i;
      }
    }
    if (!worst) continue;
    keep[worst] = 1;
    spans.push([from, worst], [worst, to]);
  }
  return line.filter((_, i) => keep[i >> 1]);
};

/** Joins lines that meet end to end, so a road cut up by the map's tiles is one road again. */
export const joinUp = (lines: Line[]): Line[] => {
  const nameOf = (x: number, y: number) => `${Math.round(x / 3)},${Math.round(y / 3)}`;
  const ends = new Map<string, number[]>();
  const all = lines.map((line) => line);
  const endsOf = (line: Line) => [nameOf(line[0], line[1]), nameOf(line[line.length - 2], line[line.length - 1])];
  all.forEach((line, i) => endsOf(line).forEach((end) => ends.set(end, [...(ends.get(end) ?? []), i])));
  const flipped = (line: Line) => {
    const back: Line = [];
    for (let i = line.length - 2; i >= 0; i -= 2) back.push(line[i], line[i + 1]);
    return back;
  };
  const gone = new Set<number>();
  for (let i = 0; i < all.length; i += 1) {
    if (gone.has(i)) continue;
    for (let side = 0; side < 2; side += 1) {
      for (;;) {
        const end = endsOf(all[i])[1];
        const meets = (ends.get(end) ?? []).filter((other) => !gone.has(other));
        const other = meets.find((entry) => entry !== i);
        // A crossroads is where a line ends.
        if (other === undefined || meets.length !== 2) break;
        const next = endsOf(all[other])[0] === end ? all[other] : flipped(all[other]);
        all[i] = [...all[i], ...next.slice(2)];
        gone.add(other);
        const last = endsOf(all[i])[1];
        ends.set(last, [...(ends.get(last) ?? []).filter((entry) => entry !== other), i]);
        if (last === endsOf(all[i])[0]) break;
      }
      all[i] = flipped(all[i]);
    }
  }
  return all.filter((_, i) => !gone.has(i));
};

/** A picture of what is where: a number for each small square of the map. */
export class Raster {
  readonly across: number;
  readonly cells: Uint8Array;
  constructor(across = 1024) {
    this.across = across;
    this.cells = new Uint8Array(across * across);
  }
  /** Fills a shape; its inner rings stay empty. */
  fill(rings: Line[], value: number) {
    const CELLS = this.across;
    const scale = CELLS / EXTENT;
    let [top, bottom] = [CELLS, 0];
    for (const ring of rings) {
      for (let i = 1; i < ring.length; i += 2) {
        top = Math.min(top, ring[i] * scale);
        bottom = Math.max(bottom, ring[i] * scale);
      }
    }
    for (let row = Math.max(0, Math.floor(top)); row < Math.min(CELLS, Math.ceil(bottom)); row += 1) {
      const y = (row + 0.5) / scale;
      const cuts: number[] = [];
      for (const ring of rings) {
        for (let i = 0; i < ring.length; i += 2) {
          const next = (i + 2) % ring.length;
          if (ring[i + 1] > y === ring[next + 1] > y) continue;
          cuts.push((ring[i] + ((y - ring[i + 1]) / (ring[next + 1] - ring[i + 1])) * (ring[next] - ring[i])) * scale);
        }
      }
      cuts.sort((a, b) => a - b);
      for (let i = 1; i < cuts.length; i += 2) {
        this.cells.fill(value, row * CELLS + Math.max(0, Math.round(cuts[i - 1])), row * CELLS + Math.min(CELLS, Math.round(cuts[i])));
      }
    }
    return this;
  }
  /** Marks a line, this wide. */
  stroke(line: Line, width: number, value: number) {
    const CELLS = this.across;
    const scale = CELLS / EXTENT;
    const reach = Math.max(0.5, (width * scale) / 2);
    // The square a pen of this width covers, and what it covered a step ago: only what is new is filled.
    let [left, right, top, bottom] = [0, -1, 0, -1];
    for (let i = 2; i < line.length; i += 2) {
      const steps = Math.max(1, Math.ceil(Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]) * scale));
      for (let step = 0; step <= steps; step += 1) {
        const x = (line[i - 2] + ((line[i] - line[i - 2]) * step) / steps) * scale;
        const y = (line[i - 1] + ((line[i + 1] - line[i - 1]) * step) / steps) * scale;
        const [x0, x1] = [Math.max(0, Math.floor(x - reach)), Math.min(CELLS - 1, Math.floor(x + reach))];
        const [y0, y1] = [Math.max(0, Math.floor(y - reach)), Math.min(CELLS - 1, Math.floor(y + reach))];
        if (x0 === left && x1 === right && y0 === top && y1 === bottom) continue;
        if (x0 <= x1) {
          for (let row = y0; row <= y1; row += 1) {
            const start = row * CELLS;
            if (row < top || row > bottom || x0 > right || x1 < left) this.cells.fill(value, start + x0, start + x1 + 1);
            else {
              if (x0 < left) this.cells.fill(value, start + x0, start + left);
              if (x1 > right) this.cells.fill(value, start + right + 1, start + x1 + 1);
            }
          }
        }
        [left, right, top, bottom] = [x0, x1, y0, y1];
      }
    }
    return this;
  }
  at(x: number, y: number) {
    const CELLS = this.across;
    const column = Math.floor((x * CELLS) / EXTENT);
    const row = Math.floor((y * CELLS) / EXTENT);
    return column < 0 || row < 0 || column >= CELLS || row >= CELLS ? 0 : this.cells[row * CELLS + column];
  }
}
