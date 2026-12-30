import { EXTENT } from '../../lib/cityMap/format';
import { Raster } from '../../lib/cityMap/shapes';
import type { Land, Spot } from './land';
import type { Streets } from './streets';
import { STOREY, type TownLook } from './townLooks';

/**
 * Where people live but nobody has drawn the houses on the map yet, houses
 * stand along the real streets: their fronts to the pavement, more rows
 * behind, and in the large blocks flats that face the sun. They never stand
 * on a road, in the water, in a park or on a house the map knows.
 */
export interface Lot {
  outline: Spot[];
  /** Storeys, and whether it is a long block of flats. */
  floors: number;
  isSlab: boolean;
  /** The street it looks out on: 0 for a motorway, 4 for a lane. */
  kind: number;
  /** The way its front faces. */
  front: Spot;
}

export interface Neighbourhood {
  lots: Lot[];
  /** Whether nothing stands or runs at a spot. */
  isFree: (x: number, z: number) => boolean;
  /** How thickly people live there: 0 in the country, 1 in town. */
  livedAt: (x: number, z: number) => number;
}

/** The size of the squares that say how thickly a part of the town is lived in. */
const CELL = 0.75;
const [FREE, TAKEN, LOT] = [0, 1, 2];

/** `known` are the outlines of the houses on the map that found room between the roads. */
export const layLots = (land: Land, streets: Streets, look: TownLook, known: Spot[][], most: number, random: () => number): Neighbourhood => {
  const { map, side } = land;
  const toMap = (value: number) => ((value + side) / (side * 2)) * EXTENT;
  const toSteps = EXTENT / (side * 2);
  const grid = new Raster(3072);
  map.green.forEach((rings) => grid.fill(rings, TAKEN));
  map.airfield.aprons.forEach((rings) => grid.fill(rings, TAKEN));
  known.forEach((outline) => grid.fill([outline.flatMap(([x, z]) => [toMap(x), toMap(z)])], TAKEN));
  map.water.forEach((rings) => grid.fill(rings, TAKEN));
  map.water.forEach(([bank]) => grid.stroke([...bank, bank[0], bank[1]], 0.05 * toSteps, TAKEN));
  [...map.rails, ...map.airfield.taxiways].forEach((line) => grid.stroke(line, 0.13 * toSteps, TAKEN));
  map.airfield.runways.forEach((line) => grid.stroke(line, 0.5 * toSteps, TAKEN));
  for (const { x, z, half, level } of streets.all) {
    let run: number[] = [];
    for (let i = 1; i <= x.length; i += 1) {
      if (i < x.length && level[i] >= 0) {
        if (!run.length) run.push(toMap(x[i - 1]), toMap(z[i - 1]));
        run.push(toMap(x[i]), toMap(z[i]));
      } else if (run.length) {
        grid.stroke(run, (half * 2 - 0.004) * toSteps, TAKEN);
        run = [];
      }
    }
  }
  const at = (x: number, z: number) => grid.at(toMap(x), toMap(z));

  /* How thickly each part is lived in, going by its streets and the houses that are known. */
  const wide = Math.ceil((side * 2) / CELL);
  const raw = new Float32Array(wide * wide);
  /** Four times the angle of the streets there, so that the two ways across a block count as one. */
  const lie = new Float32Array(wide * wide * 2);
  const cellOf = (x: number, z: number) => Math.max(0, Math.min(wide - 1, Math.floor((z + side) / CELL))) * wide + Math.max(0, Math.min(wide - 1, Math.floor((x + side) / CELL)));
  for (const { kind, x, z, gap, level } of streets.all) {
    if (kind < 2) continue;
    for (let i = 1; i < x.length; i += 1) {
      if (level[i] < 0) continue;
      const cell = cellOf(x[i], z[i]);
      raw[cell] += gap;
      const angle = Math.atan2(z[i] - z[i - 1], x[i] - x[i - 1]) * 4;
      lie[cell * 2] += Math.cos(angle) * gap;
      lie[cell * 2 + 1] += Math.sin(angle) * gap;
    }
  }
  map.buildings.forEach(({ rings: [ring], isGuess }) => { raw[cellOf((ring[0] / EXTENT) * side * 2 - side, (ring[1] / EXTENT) * side * 2 - side)] += isGuess ? 0.32 : 0.14; });
  const around = (values: Float32Array, stride: number, of: number) => {
    const next = new Float32Array(values.length);
    for (let row = 0; row < wide; row += 1) {
      for (let column = 0; column < wide; column += 1) {
        let [sum, count] = [0, 0];
        for (let dz = -1; dz <= 1; dz += 1) {
          for (let dx = -1; dx <= 1; dx += 1) {
            if (row + dz < 0 || column + dx < 0 || row + dz >= wide || column + dx >= wide) continue;
            sum += values[((row + dz) * wide + column + dx) * stride + of];
            count += 1;
          }
        }
        next[(row * wide + column) * stride + of] = sum / count;
      }
    }
    return next;
  };
  const near = around(raw, 1, 0);
  const [cosines, sines] = [around(lie, 2, 0), around(lie, 2, 1)];
  const livedAt = (x: number, z: number) => {
    // Smoothly from one square to the next.
    const [u, v] = [(x + side) / CELL - 0.5, (z + side) / CELL - 0.5];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const get = (a: number, b: number) => near[Math.max(0, Math.min(wide - 1, b)) * wide + Math.max(0, Math.min(wide - 1, a))];
    const [fx, fz] = [u - i, v - j];
    const value = (get(i, j) * (1 - fx) + get(i + 1, j) * fx) * (1 - fz) + (get(i, j + 1) * (1 - fx) + get(i + 1, j + 1) * fx) * fz;
    return Math.max(0, Math.min(1, (value / (CELL * CELL) - 0.9) / 1.5));
  };

  /* ---------- Placing ---------- */

  const lots: Lot[] = [];
  const isFree = (x: number, z: number) => at(x, z) === FREE;
  const middle = side * 0.42;
  const place = (x: number, z: number, angle: number, w: number, d: number, make: () => Pick<Lot, 'floors' | 'isSlab' | 'kind' | 'front'>) => {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const [long, deep] = [Math.max(2, Math.round(w / 0.03)), Math.max(2, Math.round(d / 0.03))];
    let [low, high] = [Infinity, -Infinity];
    for (let i = 0; i <= long; i += 1) {
      for (let j = 0; j <= deep; j += 1) {
        const [a, b] = [(i / long - 0.5) * w, (j / deep - 0.5) * d];
        const [px, pz] = [x + a * cos - b * sin, z + a * sin + b * cos];
        if (Math.max(Math.abs(px), Math.abs(pz)) > side - 0.05 || (land.isRound && !land.isOn(px, pz, 0.07)) || at(px, pz) !== FREE) return false;
        if (i % long || j % deep) continue;
        const height = land.heightAt(px, pz);
        low = Math.min(low, height);
        high = Math.max(high, height);
      }
    }
    // Not where the ground falls away under it.
    if (high - low > 0.1) return false;
    const corner = (a: number, b: number): Spot => [x + (a * w * cos - b * d * sin) / 2, z + (a * w * sin + b * d * cos) / 2];
    const outline = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    lots.push({ outline, ...make() });
    grid.fill([outline.flatMap(([px, pz]) => [toMap(px), toMap(pz)])], LOT);
    return true;
  };
  const between = ([low, high]: [number, number], share = random()) => low + (high - low) * share;
  const floorsAt = (x: number, z: number, kind: number) => {
    const central = Math.exp(-((Math.hypot(x, z) / middle) ** 2));
    const [low, high] = look.floors;
    return Math.max(1, Math.round((low + (high - low) * central * (0.35 + random() * 0.75) + (kind < 3 ? 0.9 : 0) + (random() - 0.5)) * 2) / 2);
  };

  // Fewer, larger houses where there is more street than houses to spare.
  const frontage = streets.all.reduce((sum, { kind, x, z, gap, level }) => {
    if (!kind) return sum;
    for (let i = 0; i < x.length; i += 1) if (level[i] === 0 && livedAt(x[i], z[i]) > 0.25) sum += gap * 2;
    return sum;
  }, 0);
  const usual = (look.wide[0] + look.wide[1] + look.gap[0] + look.gap[1]) / 2;
  const guess = (frontage / usual) * (0.62 + 0.3 * (look.rows - 1));
  const large = Math.max(1.45, Math.min(1.8, Math.sqrt(guess / most / 1.8)));
  /** Where a block is too small for that, smaller ones. */
  const sizes = [large, large * 0.8, large * 0.64, 0.75, 0.6].filter((size, i, all) => !i || size < all[i - 1]);
  const depth = (look.deep[0] + look.deep[1]) / 2;
  // Main streets first, then the lanes in no order: if the houses run out, that leaves gaps all over town and not one empty side.
  const order = streets.all.filter(({ kind }) => kind > 0).map((street) => ({ street, turn: Math.min(street.kind, 3) + random() * 0.9 })).sort((a, b) => a.turn - b.turn).map(({ street }) => street);

  /* The large blocks first: rows of flats, each with room for the sun, turned the way the streets run. */
  if (look.slabs) {
    const { slabs } = look;
    const step = 0.17 * large;
    for (let row = -side; row < side; row += step) {
      for (let x = -side + random() * 0.1; x < side; ) {
        const w = (0.15 + random() * 0.13) * large;
        const z = row + step / 2;
        const middleX = x + w / 2;
        x += w + 0.035 * large;
        if (lots.length > most * 0.3 || livedAt(middleX, z) < 0.45 || streets.offRoad(middleX, z, undefined, 0.3) < 0.16) continue;
        // A whole neighbourhood is built alike, and not every neighbourhood is flats.
        const [i, j] = [Math.floor(middleX / 1.5), Math.floor(z / 1.5)];
        const own = Math.abs(Math.sin(i * 127.1 + j * 311.7) * 43758.5453) % 1;
        if (own > 0.62) continue;
        const cell = cellOf(middleX, z);
        const angle = Math.atan2(sines[cell * 2 + 1], cosines[cell * 2]) / 4;
        const floors = Math.round(between(slabs, own / 0.62) + (random() - 0.5) * 1.2);
        place(middleX, z, angle, w, 0.05 * large, () => ({ floors, isSlab: true, kind: 4, front: [-Math.sin(angle), Math.cos(angle)] }));
      }
    }
  }
  for (let behind = 0; behind < look.rows && lots.length < most; behind += 1) {
    for (const { kind, x: xs, z: zs, half, gap, level } of order) {
      if (behind && kind < 2) continue;
      const last = xs.length - 1;
      for (const hand of [-1, 1]) {
        let along = 0.03;
        while (along < last * gap - 0.03 && lots.length < most) {
          const [usualWide, usualDeep] = [between(look.wide), between(look.deep)];
          const i = Math.min(last - 1, Math.max(0, Math.floor((along + (usualWide * large) / 2) / gap)));
          if (level[i] !== 0) {
            along += gap;
            continue;
          }
          const lived = livedAt(xs[i], zs[i]);
          if (lived < 0.12 || random() > 0.25 + lived * (behind ? 0.72 : 1)) {
            along += usualWide * large;
            continue;
          }
          const angle = Math.atan2(zs[i + 1] - zs[i], xs[i + 1] - xs[i]);
          const front: Spot = [Math.sin(angle) * hand, -Math.cos(angle) * hand];
          let step = 0.024;
          for (const size of sizes) {
            const [w, d] = [usualWide * size, usualDeep * size];
            const t = (along + w / 2) / gap - i;
            if (t > 1.5) continue;
            const off = half + 0.016 + (kind < 3 ? 0.012 : 0) + behind * (depth * large + 0.018) + d / 2 + (behind ? random() * 0.012 : 0);
            const [x, z] = [xs[i] + (xs[i + 1] - xs[i]) * t - front[0] * off, zs[i] + (zs[i + 1] - zs[i]) * t - front[1] * off];
            if (!place(x, z, angle, w, d, () => ({ floors: Math.min(floorsAt(x, z, behind ? 4 : kind), Math.max(1.5, (Math.min(w, d) * 1.9) / STOREY)), isSlab: false, kind: behind ? 4 : kind, front }))) continue;
            step = w + between(look.gap);
            break;
          }
          along += step;
        }
      }
    }
  }
  return { lots, isFree, livedAt };
};
