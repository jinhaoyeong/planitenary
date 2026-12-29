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

const CELLS = 1024;
/** A picture of what is where: a number for each small square of the map. */
export class Raster {
  readonly cells = new Uint8Array(CELLS * CELLS);
  /** Fills a shape; its inner rings stay empty. */
  fill(rings: Line[], value: number) {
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
    const scale = CELLS / EXTENT;
    const reach = Math.max(0.5, (width * scale) / 2);
    for (let i = 2; i < line.length; i += 2) {
      const steps = Math.max(1, Math.ceil(Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]) * scale));
      for (let step = 0; step <= steps; step += 1) {
        const x = (line[i - 2] + ((line[i] - line[i - 2]) * step) / steps) * scale;
        const y = (line[i - 1] + ((line[i + 1] - line[i - 1]) * step) / steps) * scale;
        for (let row = Math.max(0, Math.floor(y - reach)); row <= Math.min(CELLS - 1, y + reach); row += 1) {
          for (let column = Math.max(0, Math.floor(x - reach)); column <= Math.min(CELLS - 1, x + reach); column += 1) this.cells[row * CELLS + column] = value;
        }
      }
    }
    return this;
  }
  at(x: number, y: number) {
    const column = Math.floor((x * CELLS) / EXTENT);
    const row = Math.floor((y * CELLS) / EXTENT);
    return column < 0 || row < 0 || column >= CELLS || row >= CELLS ? 0 : this.cells[row * CELLS + column];
  }
}
