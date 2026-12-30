import { BufferAttribute, BufferGeometry, CanvasTexture, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, NoColorSpace } from 'three';
import { EXTENT, GROUND, placeOn, realPlace, type CityMap, type Line } from '../../lib/cityMap/format';
import { Raster } from '../../lib/cityMap/shapes';
import { CONCRETE, Slabs, Streets, TWO_LANES, TRACK, type Street } from './streets';

/**
 * A piece of the real map as something to look at. One step in the model is
 * about 300 metres, east is +x and south is +z. Everything stands where it
 * really is; only heights are drawn taller than life, so hills and towers
 * still show from above.
 */
export type Spot = [x: number, z: number];

export interface Land {
  map: CityMap;
  /** From the middle to each side of the board. */
  side: number;
  /** Metres in one step of the model. */
  metres: number;
  /** A round piece of the map, for a place far from its city. */
  isRound: boolean;
  /** The land's height; over water, where its bank would be. */
  heightAt: (x: number, z: number) => number;
  /** The water's surface, where there is water. Levelling the land leaves it as it was. */
  waterAt: (x: number, z: number) => number;
  /** Makes the ground level under what is to stand there, with an even slope around it. Lays the land anew: what was levelled before is forgotten. */
  level: (pads: Pad[]) => void;
  /** What one stands on or floats on. */
  surfaceAt: (x: number, z: number) => number;
  isWet: (x: number, z: number) => boolean;
  isOn: (x: number, z: number, margin?: number) => boolean;
  /** Where a real place is on the board, or beyond its edge. */
  spotOf: (coords: [number, number]) => Spot;
  /** The real place at a spot on the board. */
  placeAt: (x: number, z: number) => [number, number];
  /** From the map's own steps to the board's. */
  onBoard: (line: Line) => Spot[];
}

/** Ground to make level: how far a spot is outside it, and its height. At the waterside it may go down to the water. */
export interface Pad { off: (x: number, z: number) => number; height: number; atWater: boolean; at: Spot; reach: number }

/** How far the water lies under its banks. */
export const BANK = 0.17;
/** The underside of the board. */
export const FLOOR = -0.95;
const HILLS_TALLER = 1.7;
const TALLEST_HILL = 4.6;

/** A whole city; or, with `round`, the piece around a far place, that wide and level where the place itself stands. */
export const layLand = (map: CityMap, round?: { radius: number; level: number }): Land => {
  const side = round?.radius ?? Math.max(18, Math.min(28, map.half / 300));
  const metres = map.half / side;
  const sorted = [...map.ground].sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length * 0.01)];
  const high = sorted[sorted.length - 1];
  const taller = Math.min(HILLS_TALLER, ((round ? side * 0.2 : TALLEST_HILL) * metres) / Math.max(1, high - low)) / metres;
  const bed = Float32Array.from(map.ground, (height) => Math.max(0, height - low) * taller);

  const wet = new Raster();
  map.water.forEach((rings) => wet.fill(rings, 1));
  const step = (side * 2) / (GROUND - 1);
  const toMap = (value: number) => ((value + side) / (side * 2)) * EXTENT;
  const lieAt = (x: number, z: number, heights: Float32Array) => {
    const column = Math.max(0, Math.min(GROUND - 1.001, (x + side) / step));
    const row = Math.max(0, Math.min(GROUND - 1.001, (z + side) / step));
    const [left, top] = [Math.floor(column), Math.floor(row)];
    const [tx, tz] = [column - left, row - top];
    const at = top * GROUND + left;
    const [a, b, c, d] = [heights[at], heights[at + 1], heights[at + GROUND], heights[at + GROUND + 1]];
    // On the very triangles the land is drawn with, so nothing sinks in or floats.
    return tx + tz < 1 ? a + (b - a) * tx + (c - a) * tz : d + (c - d) * (1 - tx) + (b - d) * (1 - tz);
  };
  if (round) {
    // Flat in the middle, where the place itself stands, and into the real land from there.
    const middle = lieAt(0, 0, bed);
    for (let i = 0; i < bed.length; i += 1) {
      const off = Math.max(0, Math.min(1, (Math.hypot((i % GROUND) * step - side, Math.floor(i / GROUND) * step - side) - round.level) / (side * 0.4)));
      bed[i] = middle + (bed[i] - middle) * off * off * (3 - 2 * off);
    }
  }
  const heights = bed.slice();
  const heightAt = (x: number, z: number) => lieAt(x, z, heights);
  const waterAt = (x: number, z: number) => lieAt(x, z, bed) - BANK;
  const isWet = (x: number, z: number) => wet.at(toMap(x), toMap(z)) === 1;
  const level = (pads: Pad[]) => {
    heights.set(bed);
    // A corner of the land's own squares beyond the edge, so the whole of it is flat, then down or up to what was there.
    const [flat, slope] = [step * 1.42, step * 2.4];
    const near = new Map<number, { off: number; height: number; share: number; sum: number; weight: number; atWater: boolean }>();
    for (const { off, height, atWater, at, reach } of pads) {
      const far = reach + flat + slope;
      const from = (value: number) => Math.max(0, Math.ceil((value - far + side) / step));
      const to = (value: number) => Math.min(GROUND - 1, Math.floor((value + far + side) / step));
      for (let row = from(at[1]); row <= to(at[1]); row += 1) {
        for (let column = from(at[0]); column <= to(at[0]); column += 1) {
          const away = off(column * step - side, row * step - side);
          const share = 1 - Math.max(0, Math.min(1, (away - flat) / slope));
          if (share <= 0) continue;
          const i = row * GROUND + column;
          const known = near.get(i) ?? { off: Infinity, height, share: 0, sum: 0, weight: 0, atWater };
          if (away < known.off) Object.assign(known, { off: away, height, atWater });
          known.share = Math.max(known.share, share);
          known.sum += height * share;
          known.weight += share;
          near.set(i, known);
        }
      }
    }
    // Between two of them the ground runs from one to the other.
    for (const [i, { off, height, share, sum, weight, atWater }] of near) {
      const next = off <= flat ? height : bed[i] + (sum / weight - bed[i]) * share * share * (3 - 2 * share);
      // Land stays above the water, if only just: a beach may be low, but nothing is flooded.
      heights[i] = Math.max(next, bed[i] - BANK + (atWater ? 0.014 : 0.05));
    }
  };
  const place = placeOn(map);
  const toBoard = (value: number) => (value / EXTENT) * side * 2 - side;
  return {
    map,
    side,
    metres,
    isRound: Boolean(round),
    heightAt,
    waterAt,
    level,
    surfaceAt: (x, z) => (isWet(x, z) ? waterAt(x, z) : heightAt(x, z)),
    isWet,
    isOn: round ? (x, z, margin = 0) => Math.hypot(x, z) < side - margin : (x, z, margin = 0) => Math.abs(x) < side - margin && Math.abs(z) < side - margin,
    placeAt: (x, z) => realPlace(map, ((x + side) / (side * 2)) * EXTENT, ((z + side) / (side * 2)) * EXTENT),
    spotOf: (coords) => {
      const [x, z] = place(coords);
      return [toBoard(x), toBoard(z)];
    },
    onBoard: (line) => {
      const spots: Spot[] = [];
      for (let i = 0; i < line.length; i += 2) spots.push([toBoard(line[i]), toBoard(line[i + 1])]);
      return spots;
    },
  };
};

/** Rings and spokes of a round piece of land. */
const RINGS = 30;
const SPOKES = 96;
const roundShape = ({ side }: Land, heightAt: Land['heightAt']) => {
  const points = [0, heightAt(0, 0), 0];
  const order: number[] = [];
  for (let ring = 1; ring <= RINGS; ring += 1) {
    for (let spoke = 0; spoke < SPOKES; spoke += 1) {
      const angle = (spoke / SPOKES) * Math.PI * 2;
      const [x, z] = [(Math.cos(angle) * side * ring) / RINGS, (Math.sin(angle) * side * ring) / RINGS];
      points.push(x, heightAt(x, z), z);
      const at = (row: number, turn: number) => (row ? 1 + (row - 1) * SPOKES + (turn % SPOKES) : 0);
      order.push(at(ring - 1, spoke), at(ring, spoke + 1), at(ring, spoke));
      if (ring > 1) order.push(at(ring - 1, spoke), at(ring - 1, spoke + 1), at(ring, spoke + 1));
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(points, 3));
  shape.setIndex(order);
  shape.computeVertexNormals();
  return shape;
};

/** The lie of the land; or of its water, as it is before anything is levelled. */
export const landShape = (land: Land, isWater = false) => {
  const heightAt = isWater ? land.waterAt : land.heightAt;
  if (land.isRound) return roundShape(land, heightAt);
  const { side } = land;
  const points = new Float32Array(GROUND * GROUND * 3);
  const step = (side * 2) / (GROUND - 1);
  for (let row = 0; row < GROUND; row += 1) {
    for (let column = 0; column < GROUND; column += 1) {
      const [x, z] = [column * step - side, row * step - side];
      points.set([x, heightAt(x, z), z], (row * GROUND + column) * 3);
    }
  }
  const order: number[] = [];
  for (let row = 0; row < GROUND - 1; row += 1) {
    for (let column = 0; column < GROUND - 1; column += 1) {
      const at = row * GROUND + column;
      order.push(at, at + GROUND, at + 1, at + 1, at + GROUND, at + GROUND + 1);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(points, 3));
  shape.setIndex(order);
  shape.computeVertexNormals();
  return shape;
};

/** Gathers flat four-sided pieces into one shape. */
class Panels {
  private points: number[] = [];
  private normals: number[] = [];
  /** Corners in order round the piece, either way: it is laid with its face to the normal. */
  add(a: number[], b: number[], c: number[], d: number[], normal: [number, number, number], isRound = false) {
    const [ux, uy, uz, vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2], d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    const faces = (uy * vz - uz * vy) * normal[0] + (uz * vx - ux * vz) * normal[1] + (ux * vy - uy * vx) * normal[2];
    const corners = faces > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
    for (const [x, y, z] of corners) {
      this.points.push(x, y, z);
      // Round the middle, so that a circle's side shows no corners.
      const away = Math.hypot(x, z) || 1;
      this.normals.push(...(isRound ? [x / away, 0, z / away] : normal));
    }
  }
  done() {
    const shape = new BufferGeometry();
    shape.setAttribute('position', new Float32BufferAttribute(this.points, 3));
    shape.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    return shape;
  }
}

/** The banks along the water and the four sides of the board. */
export const edgeShape = (land: Land) => {
  const { map, side, heightAt, waterAt, isWet, isOn, onBoard } = land;
  const panels = new Panels();
  for (const rings of map.water) {
    for (const ring of rings) {
      const spots = onBoard(ring);
      for (let i = 0; i < spots.length; i += 1) {
        const [ax, az] = spots[i];
        const [bx, bz] = spots[(i + 1) % spots.length];
        const length = Math.hypot(bx - ax, bz - az);
        if (length < 0.001) continue;
        const [nx, nz] = [(bz - az) / length, (ax - bx) / length];
        const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
        // Between two pieces of the same water, or along the board's edge, there is no bank.
        if (!isOn(mx, mz, 0.05) || isWet(mx + nx * 0.09, mz + nz * 0.09) === isWet(mx - nx * 0.09, mz - nz * 0.09)) continue;
        const pieces = Math.max(1, Math.ceil(length / 0.5));
        for (let piece = 0; piece < pieces; piece += 1) {
          const [px, pz] = [ax + ((bx - ax) * piece) / pieces, az + ((bz - az) * piece) / pieces];
          const [qx, qz] = [ax + ((bx - ax) * (piece + 1)) / pieces, az + ((bz - az) * (piece + 1)) / pieces];
          const [py, qy] = [heightAt(px, pz), heightAt(qx, qz)];
          panels.add([px, Math.min(py, waterAt(px, pz)) - 0.05, pz], [qx, Math.min(qy, waterAt(qx, qz)) - 0.05, qz], [qx, qy, qz], [px, py, pz], [nx, 0, nz]);
        }
      }
    }
  }
  if (land.isRound) {
    for (let i = 0; i < SPOKES; i += 1) {
      const [from, to] = [(i / SPOKES) * Math.PI * 2, ((i + 1) / SPOKES) * Math.PI * 2];
      const [px, pz, qx, qz] = [Math.cos(from) * side, Math.sin(from) * side, Math.cos(to) * side, Math.sin(to) * side];
      const [nx, nz] = [Math.cos((from + to) / 2), Math.sin((from + to) / 2)];
      const drop = isWet(nx * (side - 0.04), nz * (side - 0.04)) ? BANK : 0;
      panels.add([px, FLOOR, pz], [qx, FLOOR, qz], [qx, heightAt(qx, qz) - drop, qz], [px, heightAt(px, pz) - drop, pz], [nx, 0, nz], true);
    }
    return panels.done();
  }
  const steps = (GROUND - 1) * 2;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    for (let i = 0; i < steps; i += 1) {
      const [from, to] = [(i / steps) * side * 2 - side, ((i + 1) / steps) * side * 2 - side];
      const [px, pz, qx, qz] = dx ? [dx * side, from, dx * side, to] : [from, dz * side, to, dz * side];
      const inset = 0.04;
      const topAt = isWet((px + qx) / 2 - dx * inset, (pz + qz) / 2 - dz * inset) ? waterAt : heightAt;
      panels.add([px, FLOOR, pz], [qx, FLOOR, qz], [qx, topAt(qx, qz), qz], [px, topAt(px, pz), pz], [dx, 0, dz]);
    }
  }
  return panels.done();
};

/** A square piece of the board: its middle and how far it reaches to each side. */
export interface Patch { x: number; z: number; half: number }

/**
 * Paints the land into one picture, for its shader to colour: roads and
 * runways in the red, parks in the green with the shade around buildings
 * below them, water in the blue. Drawn for a small patch it is sharp enough
 * to look at from close by, with kerbs and lines on the roads.
 */
export const paintGround = ({ map, side, metres }: Land, streets: Streets, canvas: HTMLCanvasElement, patch: Patch = { x: 0, z: 0, half: side }) => {
  const pen = canvas.getContext('2d');
  if (!pen) return;
  const size = canvas.width;
  const isClose = patch.half < side * 0.75 || side < 8;
  /** Picture dots in one step of the map. */
  const scale = (size / EXTENT) * (side / patch.half);
  const toMap = (value: number) => ((value + side) / (side * 2)) * EXTENT;
  const [left, top] = [toMap(patch.x - patch.half), toMap(patch.z - patch.half)];
  const [right, bottom] = [toMap(patch.x + patch.half), toMap(patch.z + patch.half)];
  const isIn = (line: Line) => {
    let [west, east, north, south] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < line.length; i += 2) {
      west = Math.min(west, line[i]);
      east = Math.max(east, line[i]);
      north = Math.min(north, line[i + 1]);
      south = Math.max(south, line[i + 1]);
    }
    return east > left && west < right && south > top && north < bottom;
  };
  /** Picture dots for a width in metres, and never too thin to see. */
  const wide = (width: number, least: number) => Math.max(least, (width / metres / (patch.half * 2)) * size);
  const trace = (line: Line) => {
    pen.moveTo((line[0] - left) * scale, (line[1] - top) * scale);
    for (let i = 2; i < line.length; i += 2) pen.lineTo((line[i] - left) * scale, (line[i + 1] - top) * scale);
  };
  const fill = (shapes: Line[][], colour: string) => {
    pen.fillStyle = colour;
    for (const rings of shapes) {
      if (!isIn(rings[0])) continue;
      pen.beginPath();
      rings.forEach((ring) => { trace(ring); pen.closePath(); });
      pen.fill('evenodd');
    }
  };
  const stroke = (lines: Line[], colour: string, width: number, dash: number[] = []) => {
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.setLineDash(dash);
    pen.beginPath();
    lines.forEach(trace);
    pen.stroke();
  };
  pen.setLineDash([]);
  pen.globalCompositeOperation = 'source-over';
  pen.fillStyle = '#000';
  pen.fillRect(0, 0, size, size);
  // Lighten keeps what overlaps no brighter than the brightest of it.
  pen.globalCompositeOperation = 'lighten';
  pen.lineJoin = 'round';
  pen.lineCap = 'round';
  // The shade where buildings meet the ground.
  const feet = map.buildings.flatMap(({ rings: [ring] }) => (isIn(ring) ? [[...ring, ring[0], ring[1]]] : []));
  if (isClose) stroke(feet, '#001c00', wide(46, 6));
  stroke(feet, '#003800', wide(22, 2));
  fill(map.green, '#0f0');
  fill(map.airfield.aprons, '#5a0000');
  paintStreets(pen, streets, patch, size, isClose);
  const { runways, taxiways } = map.airfield;
  pen.lineCap = 'butt';
  stroke(taxiways.filter(isIn), '#8c0000', wide(38, 1.6));
  stroke(runways.filter(isIn), '#ff0000', wide(95, 4));
  if (isClose) {
    // Lines, in a little blue on the red.
    pen.globalCompositeOperation = 'lighter';
    runways.filter(isIn).forEach((line) => stroke([line], '#00004c', wide(12, 1.6), [wide(110, 9), wide(80, 7)]));
    pen.setLineDash([]);
  }
  pen.globalCompositeOperation = 'lighter';
  fill(map.water, '#00f');
};

/** Roads with their kerbs, their lanes, and the crossings at the junctions. Bridges are built, not painted: only their shade lies on the ground. */
const paintStreets = (pen: CanvasRenderingContext2D, streets: Streets, patch: Patch, size: number, isClose: boolean) => {
  const scale = size / (patch.half * 2);
  const [left, top] = [patch.x - patch.half, patch.z - patch.half];
  const reach = patch.half * 1.03;
  const isIn = (x: number, z: number) => Math.abs(x - patch.x) < reach && Math.abs(z - patch.z) < reach;
  /** Its steps in view: on the ground, or up on a deck. */
  const runs = streets.all.flatMap((street) => {
    const { x, z, deck, level } = street;
    const last = x.length - 1;
    const found: { street: Street; from: number; to: number; isDeck: boolean }[] = [];
    let from = -1;
    for (let i = 0; i <= last; i += 1) {
      if (level[i] < 0 || !isIn(x[i], z[i])) {
        if (from >= 0 && i - 1 > from) found.push({ street, from, to: i - 1, isDeck: deck[from] === 1 });
        from = -1;
      } else if (from < 0) from = i;
      else if (deck[i] !== deck[from]) {
        found.push({ street, from, to: i, isDeck: deck[from] === 1 });
        from = i;
      }
    }
    if (from >= 0 && last > from) found.push({ street, from, to: last, isDeck: deck[from] === 1 });
    return found;
  });
  /** Follows a street, this far to its right, from one distance along it to another. */
  const trace = ({ x, z, gap }: Street, off: number, start: number, end: number) => {
    const spot = (i: number): Spot => {
      if (!off) return [x[i], z[i]];
      const [nx, nz] = Streets.across({ x, z } as Street, i);
      return [x[i] + nx * off, z[i] + nz * off];
    };
    const at = (distance: number): Spot => {
      const step = Math.max(0, Math.min(x.length - 1.0001, distance / gap));
      const [a, b] = [spot(Math.floor(step)), spot(Math.floor(step) + 1)];
      const t = step % 1;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    };
    const draw = ([px, pz]: Spot, isFirst: boolean) => pen[isFirst ? 'moveTo' : 'lineTo']((px - left) * scale, (pz - top) * scale);
    draw(at(start), true);
    for (let i = Math.floor(start / gap) + 1; i * gap < end; i += 1) draw(spot(i), false);
    draw(at(end), false);
  };
  const stroke = (list: typeof runs, colour: string, width: (street: Street) => number) => {
    pen.strokeStyle = colour;
    for (const { street, from, to } of list) {
      pen.lineWidth = width(street) * scale;
      pen.beginPath();
      trace(street, 0, from * street.gap, to * street.gap);
      pen.stroke();
    }
  };
  /** Never too thin to see. */
  const wide = (width: number) => Math.max(1.5 / scale, width);
  const ground = runs.filter(({ isDeck }) => !isDeck);
  const corners = streets.junctions.filter(({ x, z, arms }) => arms.length > 2 && isIn(x, z) && !arms.some(({ street, isEnd }) => street.deck[isEnd ? street.deck.length - 1 : 0]));
  const discs = (colour: string, more: number) => {
    pen.fillStyle = colour;
    pen.beginPath();
    for (const { x, z, half } of corners) {
      const radius = (half * 1.12 + more) * scale;
      pen.moveTo((x - left) * scale + radius, (z - top) * scale);
      pen.arc((x - left) * scale, (z - top) * scale, radius, 0, Math.PI * 2);
    }
    pen.fill();
  };
  pen.setLineDash([]);
  pen.lineJoin = 'round';
  pen.lineCap = 'round';
  stroke(runs.filter(({ isDeck }) => isDeck), '#003c00', ({ half }) => half * 2 + 0.05);
  // The pavement on both sides, then the road over it.
  if (isClose || scale > 30) {
    stroke(ground, '#3a0000', ({ kind, half }) => half * 2 + (kind > 3 ? 0.014 : 0.038));
    discs('#3a0000', 0.019);
  }
  for (const kind of [4, 3, 2, 1, 0]) stroke(ground.filter(({ street }) => street.kind === kind), kind > 3 ? '#b40000' : '#f00000', ({ half }) => wide(half * 2));
  discs('#f00000', 0);
  if (!isClose) return;

  pen.globalCompositeOperation = 'lighter';
  pen.lineCap = 'butt';
  pen.strokeStyle = '#00004c';
  const thin = Math.max(0.0075, 1.1 / scale);
  for (const { street, from, to } of ground) {
    const { kind, half, gap } = street;
    if (kind > 3) continue;
    // As far as the line where cars wait, before a crossing.
    const [first, last] = [false, true].map((isEnd) => streets.stopAt(street, isEnd) + (streets.armOf(street, isEnd).zebra === null ? 0 : 0.018));
    const start = Math.max(from * gap, first);
    const end = Math.min(to * gap, (street.x.length - 1) * gap - last);
    if (end - start < 0.12) continue;
    for (const { off, dash, bold } of LANES[kind]) {
      if (kind < 1 && Math.abs(off) === 0.5 && half < TWO_LANES) continue;
      pen.lineWidth = thin * bold * scale;
      pen.setLineDash(dash.map((part) => part * scale));
      pen.beginPath();
      trace(street, off * half, start, end);
      pen.stroke();
    }
  }
  // Zebra crossings, where larger roads meet.
  pen.setLineDash([0.0115 * scale, 0.0115 * scale]);
  pen.lineWidth = 0.031 * scale;
  pen.beginPath();
  for (const { arms } of corners) {
    for (const { street, isEnd } of arms) {
      const { x, z, gap, half } = street;
      const back = streets.armOf(street, isEnd).zebra;
      if (back === null) continue;
      const step = Math.round(back / gap);
      const i = isEnd ? x.length - 1 - step : step;
      const [nx, nz] = Streets.across(street, i);
      const wayIn = isEnd ? 1 : -1;
      const more = step * gap - back;
      const [cx, cz] = [x[i] + nz * wayIn * more * -1, z[i] - nx * wayIn * more * -1];
      const far = half * 0.9;
      pen.moveTo((cx - nx * far - left) * scale, (cz - nz * far - top) * scale);
      pen.lineTo((cx + nx * far - left) * scale, (cz + nz * far - top) * scale);
    }
  }
  pen.stroke();
  pen.setLineDash([]);
  // Where cars wait: at the lights, across the half they come on.
  pen.lineWidth = Math.max(0.009, 1.2 / scale) * scale;
  pen.beginPath();
  for (const { arms } of streets.signals) {
    for (const { street, isEnd, line } of arms) {
      const { x, z, gap, half, deck } = street;
      const at = isEnd ? x.length - 1 - (line - 0.008) / gap : (line - 0.008) / gap;
      const i = Math.max(0, Math.min(x.length - 2, Math.floor(at)));
      if (deck[i] || !isIn(x[i], z[i])) continue;
      const t = at - i;
      const [nx, nz] = Streets.across(street, i);
      const own = (isEnd ? 1 : -1) * (streets.isLeft ? -1 : 1) * half;
      const [cx, cz] = [x[i] + (x[i + 1] - x[i]) * t, z[i] + (z[i + 1] - z[i]) * t];
      pen.moveTo((cx + nx * own * 0.08 - left) * scale, (cz + nz * own * 0.08 - top) * scale);
      pen.lineTo((cx + nx * own * 0.92 - left) * scale, (cz + nz * own * 0.92 - top) * scale);
    }
  }
  pen.stroke();
};
/** The lines on each kind of road: how far from the middle, as a share of its half; the dashes; and how bold. */
const LANES: Record<number, { off: number; dash: number[]; bold: number }[]> = {
  0: [{ off: 0, dash: [], bold: 1.5 }, { off: 0.5, dash: [0.07, 0.07], bold: 1 }, { off: -0.5, dash: [0.07, 0.07], bold: 1 }, { off: 0.93, dash: [], bold: 0.8 }, { off: -0.93, dash: [], bold: 0.8 }],
  1: [{ off: 0.05, dash: [], bold: 0.8 }, { off: -0.05, dash: [], bold: 0.8 }, { off: 0.9, dash: [], bold: 0.7 }, { off: -0.9, dash: [], bold: 0.7 }],
  2: [{ off: 0, dash: [0.075, 0.055], bold: 1 }],
  3: [{ off: 0, dash: [0.05, 0.055], bold: 0.8 }],
};

export const pictureOf = (canvas: HTMLCanvasElement) => {
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = NoColorSpace;
  picture.flipY = false;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.magFilter = LinearFilter;
  picture.anisotropy = 8;
  return picture;
};
export const squareCanvas = (size: number) => Object.assign(document.createElement('canvas'), { width: size, height: size });

/* ---------- Ways: what drives, and what it drives over ---------- */

export type Way = [x: number, y: number, z: number][];
/** Pieces of a way that lie over water. */
interface Crossing { points: Way; width: number }

/** Lays a line over the land and, where it meets water, over a bridge. */
const drape = ({ heightAt, isWet, isOn }: Land, spots: Spot[], lift: number): Way => {
  const way: Way = [];
  const wet: boolean[] = [];
  for (let i = 0; i < spots.length; i += 1) {
    const [bx, bz] = spots[i];
    const [ax, az] = spots[Math.max(0, i - 1)];
    const steps = i ? Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.16)) : 1;
    for (let step = i ? 1 : 0; step <= (i ? steps : 0); step += 1) {
      const [x, z] = [ax + ((bx - ax) * step) / steps, az + ((bz - az) * step) / steps];
      if (!isOn(x, z)) continue;
      way.push([x, heightAt(x, z) + lift, z]);
      wet.push(isWet(x, z));
    }
  }
  for (let i = 0; i < way.length; i += 1) {
    if (!wet[i]) continue;
    let end = i;
    while (end + 1 < way.length && wet[end + 1]) end += 1;
    const [from, to] = [Math.max(0, i - 1), Math.min(way.length - 1, end + 1)];
    const length = (to - from) * 0.16;
    const [start, stop] = [way[from][1], way[to][1]];
    for (let at = from; at <= to; at += 1) {
      const t = (at - from) / Math.max(1, to - from);
      way[at][1] = Math.max(way[at][1], start + (stop - start) * t + Math.sin(t * Math.PI) * Math.min(0.24, length * 0.07) + 0.02);
    }
    i = end;
  }
  return way;
};

type InTheWay = (x: number, z: number) => boolean;
/** The pieces of a way that nothing stands on. */
const clearOf = (way: Way, isInTheWay: InTheWay, least = 2): Way[] => {
  const pieces: Way[] = [[]];
  for (const spot of way) {
    if (isInTheWay(spot[0], spot[2])) pieces.push([]);
    else pieces[pieces.length - 1].push(spot);
  }
  return pieces.filter((piece) => piece.length >= least);
};

/** The railways, over every road they cross and up to the landmarks in their way. `lift` takes one up to a station high above the street. */
export const layRails = (land: Land, streets: Streets, isInTheWay: InTheWay = () => false, lift?: (x: number, z: number, y: number) => number): Way[] =>
  land.map.rails.flatMap((line) => {
    const way = streets.liftOver(drape(land, land.onBoard(line), 0.05));
    return clearOf(lift ? way.map(([x, y, z]) => [x, lift(x, z, y), z]) : way, isInTheWay, 20);
  });
const ROOM = 0.13;
export const layBoats = (land: Land, isInTheWay: InTheWay): Way[] =>
  land.map.boats.flatMap((line) => {
    // Only where there really is water: boats do not cross the quay.
    const ways: Way[] = [];
    let way: Way = [];
    const spots = land.onBoard(line);
    for (let i = 1; i < spots.length; i += 1) {
      const [[ax, az], [bx, bz]] = [spots[i - 1], spots[i]];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2));
      for (let step = 0; step < steps; step += 1) {
        const [x, z] = [ax + ((bx - ax) * step) / steps, az + ((bz - az) * step) / steps];
        // With room on both sides, so no bow runs into the quay.
        if (land.isOn(x, z, 0.3) && !isInTheWay(x, z) && [[0, 0], [ROOM, 0], [-ROOM, 0], [0, ROOM], [0, -ROOM]].every(([dx, dz]) => land.isWet(x + dx, z + dz))) way.push([x, land.waterAt(x, z), z]);
        else {
          ways.push(way);
          way = [];
        }
      }
    }
    return [...ways, way].filter((piece) => piece.length > 16);
  });

/** A thin road or rail standing clear of the ground, with its piers. */
export const deckShape = (land: Land, streets: Streets, crossings: Crossing[], thick = 0.05) => {
  const slabs = new Slabs();
  const flat: Spot[] = [[0, 0], [0, 0], [0, 0], [0, 0]];
  for (const { points, width } of crossings) {
    const half = width / 2;
    // Across the line at each point, halfway between the pieces before and after it, so that no gap opens in a bend.
    const rows = points.map(([x, y, z], i) => {
      const [[ax, , az], [bx, , bz]] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
      const length = Math.hypot(bx - ax, bz - az) || 1;
      const [nx, nz] = [(bz - az) / length, (ax - bx) / length];
      return { x, y, z, nx, nz, at: (far: number, height: number) => [x + nx * far, height, z + nz * far] };
    });
    let along = 0;
    let walked = 0.3;
    for (let i = 1; i < rows.length; i += 1) {
      const [p, q] = [rows[i - 1], rows[i]];
      const length = Math.hypot(q.x - p.x, q.z - p.z);
      if (length < 0.0001) continue;
      const next = along + length;
      slabs.add([p.at(half, p.y), q.at(half, q.y), q.at(-half, q.y), p.at(-half, p.y)], [0, 1, 0], [[1, along], [1, next], [-1, next], [-1, along]], TRACK);
      for (const s of [1, -1]) slabs.add([p.at(half * s, p.y - thick), q.at(half * s, q.y - thick), q.at(half * s, q.y), p.at(half * s, p.y)], [p.nx * s, 0, p.nz * s], flat, CONCRETE);
      along = next;
      walked += length;
      const foot = land.isWet(q.x, q.z) ? land.waterAt(q.x, q.z) - 0.03 : land.heightAt(q.x, q.z) - 0.03;
      if (walked < 0.7 || q.y - thick - foot < 0.06 || streets.offRoad(q.x, q.z, undefined, 0.1) < 0.03) continue;
      walked = 0;
      slabs.post(q.x, q.z, [q.nx, q.nz], Math.min(0.05, width * 0.3), Math.min(0.03, width * 0.24), foot, q.y - thick + 0.002);
      slabs.post(q.x, q.z, [q.nx, q.nz], half * 0.9, Math.min(0.035, width * 0.28), q.y - thick - 0.022, q.y - thick + 0.002);
    }
  }
  return slabs.done();
};

/* ---------- The woods ---------- */

/** Spots for trees: in the parks and woods, thicker where they are large. */
export const treeSpots = (land: Land, streets: Streets, most: number, random: () => number): Spot[] => {
  const { map, side, isWet } = land;
  const green = new Raster();
  map.green.forEach((rings) => green.fill(rings, 1));
  const spots: Spot[] = [];
  for (let tries = 0; tries < most * 9 && spots.length < most; tries += 1) {
    const [u, v] = [random() * EXTENT, random() * EXTENT];
    if (green.at(u, v) !== 1) continue;
    const [x, z] = [(u / EXTENT) * side * 2 - side, (v / EXTENT) * side * 2 - side];
    // They stand in groves, with open grass between those.
    const grove = Math.sin(x * 1.9 + Math.sin(z * 1.3) * 1.7) * Math.sin(z * 2.1 + Math.sin(x * 1.1) * 1.4);
    if (random() > 0.5 + grove * 0.62) continue;
    if (!isWet(x, z) && streets.offRoad(x, z, undefined, 0.12) > 0.05 && (!land.isRound || land.isOn(x, z, 0.12))) spots.push([x, z]);
  }
  return spots;
};

/** Smaller trees where people live and farm: along the streets, in the yards between the houses, and by the fields. */
export const streetTrees = (land: Land, streets: Streets, { isFree, livedAt }: { isFree: (x: number, z: number) => boolean; livedAt: (x: number, z: number) => number }, most: number, random: () => number): Spot[] => {
  const { side, isWet, isRound, isOn } = land;
  const isGood = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) < side - 0.06 && !isWet(x, z) && (!isRound || isOn(x, z, 0.1));
  const beside: Spot[] = [];
  for (const street of streets.all) {
    const { kind, half, gap, x: xs, z: zs, level, deck } = street;
    if (kind > 3) continue;
    // One side of a street may have them and the next not, but the main streets always do.
    if (kind === 3 && random() < 0.55) continue;
    const every = Math.max(1, Math.round((kind < 2 ? 0.15 : 0.19) / gap));
    for (let i = 1; i < xs.length - 1; i += every) {
      if (level[i] !== 0 || deck[i]) continue;
      const [ax, az] = [xs[i + 1] - xs[i - 1], zs[i + 1] - zs[i - 1]];
      const far = (half + 0.012) / Math.max(1e-6, Math.hypot(ax, az));
      for (const hand of [-1, 1]) {
        const [x, z] = [xs[i] - az * far * hand, zs[i] + ax * far * hand];
        if (random() < 0.85 && isGood(x, z) && streets.offRoad(x, z, street, 0.12) > 0.02) beside.push([x, z]);
      }
    }
  }
  const spots: Spot[] = [];
  const keep = Math.min(1, (most * 0.55) / Math.max(1, beside.length));
  for (const spot of beside) if (random() < keep) spots.push(spot);
  for (let tries = 0; tries < most * 8 && spots.length < most; tries += 1) {
    const [x, z] = [(random() * 2 - 1) * side, (random() * 2 - 1) * side];
    const lived = livedAt(x, z);
    // By the fields they stand in rows and clumps.
    const clump = Math.sin(x * 3.1 + z * 1.7) * Math.sin(z * 2.7 - x * 1.3);
    if (lived < 0.12 ? random() > 0.1 + Math.max(0, clump - 0.35) : !isFree(x, z)) continue;
    if (isGood(x, z) && streets.offRoad(x, z, undefined, 0.15) > 0.03) spots.push([x, z]);
  }
  return spots;
};
