import { BufferAttribute, BufferGeometry, CanvasTexture, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, NoColorSpace } from 'three';
import { EXTENT, GROUND, placeOn, realPlace, type CityMap, type Line } from '../../lib/cityMap/format';
import { Raster } from '../../lib/cityMap/shapes';
import { CONCRETE, SUNK, Slabs, Streets, TWO_LANES, TRACK, archOf, buildCut, type Cut, type Street } from './streets';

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
export const BANK = 0.1;
/** The underside of the land, and of the plinth it stands on. */
export const FLOOR = -0.4;
export const FOOT = FLOOR - 0.13;
/** How far the plinth stands out from the land. */
const PLINTH = 0.13;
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
  /** Whether a corner of the land's own squares touches the water anywhere around it. */
  const atShore = new Map<number, boolean>();
  const isAtShore = (i: number) => {
    let is = atShore.get(i);
    if (is === undefined) {
      const [x, z] = [(i % GROUND) * step - side, Math.floor(i / GROUND) * step - side];
      is = false;
      for (let k = 0; k < 81 && !is; k += 1) is = isWet(x + ((k % 9) / 4 - 1) * step * 1.05, z + (Math.floor(k / 9) / 4 - 1) * step * 1.05);
      atShore.set(i, is);
    }
    return is;
  };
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
      // On dry land the uphill side is cut away as far as it takes, or what stands there would need a table.
      heights[i] = isAtShore(i) ? Math.max(next, bed[i] - BANK + (atWater ? 0.014 : 0.05)) : next;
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
const roundShape = ({ side }: Land, heightAt: Land['heightAt'], isNeeded: (corners: number[][]) => boolean) => {
  const points = [0, heightAt(0, 0), 0];
  const order: number[] = [];
  for (let ring = 1; ring <= RINGS; ring += 1) {
    for (let spoke = 0; spoke < SPOKES; spoke += 1) {
      const angle = (spoke / SPOKES) * Math.PI * 2;
      const [x, z] = [(Math.cos(angle) * side * ring) / RINGS, (Math.sin(angle) * side * ring) / RINGS];
      points.push(x, heightAt(x, z), z);
      const at = (row: number, turn: number) => (row ? 1 + (row - 1) * SPOKES + (turn % SPOKES) : 0);
      const next = ((spoke + 1) / SPOKES) * Math.PI * 2;
      const inner = (side * (ring - 1)) / RINGS;
      if (!isNeeded([[x, z], [(Math.cos(next) * side * ring) / RINGS, (Math.sin(next) * side * ring) / RINGS], [Math.cos(angle) * inner, Math.sin(angle) * inner], [Math.cos(next) * inner, Math.sin(next) * inner]])) continue;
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
  /** There is no water under dry land, or it would show in whatever is dug there. */
  const isNeeded = (corners: number[][]) => {
    if (!isWater) return true;
    const [xs, zs] = [corners.map(([x]) => x), corners.map(([, z]) => z)];
    const [west, east, north, south] = [Math.min(...xs) - 0.05, Math.max(...xs) + 0.05, Math.min(...zs) - 0.05, Math.max(...zs) + 0.05];
    const [across, down] = [Math.ceil((east - west) / 0.05), Math.ceil((south - north) / 0.05)];
    for (let i = 0; i <= across; i += 1) for (let j = 0; j <= down; j += 1) if (land.isWet(west + ((east - west) * i) / across, north + ((south - north) * j) / down)) return true;
    return false;
  };
  if (land.isRound) return roundShape(land, heightAt, isNeeded);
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
      const [x, z] = [column * step - side, row * step - side];
      if (!isNeeded([[x, z], [x + step, z + step]])) continue;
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
  private kinds: number[] = [];
  /** Corners in order round the piece, either way, the lower two first: it is laid with its face to the normal. `kind` is what it is made of. */
  add(a: number[], b: number[], c: number[], d: number[], normal: number[], kind = EARTH, isRound = false) {
    const [ux, uy, uz, vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2], d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    const faces = (uy * vz - uz * vy) * normal[0] + (uz * vx - ux * vz) * normal[1] + (ux * vy - uy * vx) * normal[2];
    const corners = faces > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c];
    for (const corner of corners) {
      const [x, y, z] = corner;
      this.points.push(x, y, z);
      // Round the middle, so that a circle's side shows no corners.
      const away = Math.hypot(x, z) || 1;
      this.normals.push(...(isRound ? [(x / away) * Math.hypot(normal[0], normal[2]), normal[1], (z / away) * Math.hypot(normal[0], normal[2])] : normal));
      this.kinds.push(kind, Number(corner === c || corner === d));
    }
  }
  done() {
    const shape = new BufferGeometry();
    shape.setAttribute('position', new Float32BufferAttribute(this.points, 3));
    shape.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    shape.setAttribute('made', new Float32BufferAttribute(this.kinds, 2));
    return shape;
  }
}
/** What the sides of the land are: layers of earth, a quay of cut stone, a grassy bank, the water cut through, or the plinth. */
const [EARTH, QUAY, SLOPE, WATER, BASE] = [0, 1, 2, 3, 4];

/** The banks along the water, the sides of the board, and the plinth it stands on. */
export const edgeShape = (land: Land, streets: Streets) => {
  const { map, side, heightAt, waterAt, isWet, isOn, onBoard } = land;
  const panels = new Panels();
  for (const rings of map.water) {
    for (const ring of rings) {
      const spots = onBoard(ring).filter(([x, z], i, all) => Math.hypot(x - all[(i + 1) % all.length][0], z - all[(i + 1) % all.length][1]) > 0.001);
      const count = spots.length;
      if (count < 3) continue;
      const normals = spots.map(([ax, az], i): Spot => {
        const [bx, bz] = spots[(i + 1) % count];
        const length = Math.hypot(bx - ax, bz - az);
        return [(bz - az) / length, (ax - bx) / length];
      });
      /** Halfway between the two sides of a corner, so that no gap opens there. */
      const corner = (i: number): Spot => {
        const [[ax, az], [bx, bz]] = [normals[(i + count - 1) % count], normals[i % count]];
        const [x, z] = [ax + bx, az + bz];
        const length = Math.hypot(x, z);
        return length < 0.12 ? [az, -ax] : [x / length, z / length];
      };
      const sides = spots.map(([ax, az], i) => {
        const [bx, bz] = spots[(i + 1) % count];
        return { x: (ax + bx) / 2, z: (az + bz) / 2, length: Math.hypot(bx - ax, bz - az) };
      });
      const isWetBeside = (i: number, out: number) => isWet(sides[i].x + normals[i][0] * out, sides[i].z + normals[i][1] * out);
      /** Which way the water lies, the same all the way round. */
      const way = sides.reduce((sum, { length }, i) => sum + length * (Number(isWetBeside(i, 0.07)) - Number(isWetBeside(i, -0.07))), 0) >= 0 ? 1 : -1;
      // Between two pieces of the same water, or along the board's edge, there is no bank.
      const hasBank = sides.map(({ x, z }, i) => isOn(x, z, 0.05) && !(isWetBeside(i, -way * 0.05) && isWetBeside(i, -way * 0.1)));
      sides.forEach(({ x, z, length }, i) => {
        if (!hasBank[i] && length < 0.2 && isOn(x, z, 0.05) && hasBank[(i + count - 1) % count] && hasBank[(i + 1) % count]) hasBank[i] = true;
      });
      /** How far a bank can reach out before it would meet the other side. */
      const roomAt = (x: number, z: number, ox: number, oz: number) => {
        let room = 0;
        while (room < 0.26 && isWet(x + ox * (room + 0.03), z + oz * (room + 0.03))) room += 0.02;
        return Math.max(0.012, Math.min(0.11, room * 0.42));
      };
      // Cut stone where a street runs near or the water is narrow; elsewhere grass, down to the water. No short bits of either.
      const isQuay = sides.map(({ x, z }, i) => streets.offRoad(x, z, undefined, 0.26) < 0.24 || roomAt(x, z, normals[i][0] * way, normals[i][1] * way) < 0.04);
      for (let i = 0; i < count; i += 1) {
        if (isQuay[i] === isQuay[(i + count - 1) % count]) continue;
        let [to, length] = [i, 0];
        while (to < i + count && isQuay[to % count] === isQuay[i]) length += sides[to++ % count].length;
        if (length < 0.45) for (let j = i; j < to; j += 1) isQuay[j % count] = !isQuay[j % count];
      }
      for (let i = 0; i < count; i += 1) {
        if (!hasBank[i]) continue;
        const [ax, az] = spots[i];
        const [bx, bz] = spots[(i + 1) % count];
        const [nx, nz] = normals[i];
        const [from, to] = [corner(i), corner(i + 1)];
        const pieces = Math.max(1, Math.ceil(sides[i].length / 0.35));
        const ribs = Array.from({ length: pieces + 1 }, (_, piece) => {
          const t = piece / pieces;
          const [x, z] = [ax + (bx - ax) * t, az + (bz - az) * t];
          const [ox, oz] = [(from[0] + (to[0] - from[0]) * t) * way, (from[1] + (to[1] - from[1]) * t) * way];
          const y = heightAt(x, z);
          return { y, low: Math.min(y, waterAt(x, z)), wide: isQuay[i] ? 0 : roomAt(x, z, ox, oz), at: (out: number, height: number) => [x + ox * out, height, z + oz * out] };
        });
        const face = [nx * way, 0, nz * way];
        for (let piece = 0; piece < pieces; piece += 1) {
          const [p, q] = [ribs[piece], ribs[piece + 1]];
          if (isQuay[i]) {
            const [lip, thick, wide] = [0.005, 0.011, 0.02];
            panels.add(p.at(0, p.low - 0.05), q.at(0, q.low - 0.05), q.at(0, q.y), p.at(0, p.y), face, QUAY);
            panels.add(p.at(lip, p.y - thick * 0.5), q.at(lip, q.y - thick * 0.5), q.at(lip, q.y + thick * 0.6), p.at(lip, p.y + thick * 0.6), face, BASE);
            panels.add(p.at(lip, p.y + thick * 0.6), q.at(lip, q.y + thick * 0.6), q.at(-wide, q.y + thick * 0.6), p.at(-wide, p.y + thick * 0.6), [0, 1, 0], BASE);
            panels.add(p.at(-wide, p.y + thick * 0.6), q.at(-wide, q.y + thick * 0.6), q.at(-wide, q.y - 0.01), p.at(-wide, p.y - 0.01), face.map((part) => -part), BASE);
          } else {
            panels.add(p.at(p.wide, p.low - 0.03), q.at(q.wide, q.low - 0.03), q.at(-0.004, q.y + 0.001), p.at(-0.004, p.y + 0.001), [face[0] * 0.62, 0.78, face[2] * 0.62], SLOPE);
          }
        }
        if (isQuay[i]) continue;
        // Where the grass ends against stone, its side is closed.
        const along = [bx - ax, 0, bz - az].map((part) => part / sides[i].length);
        for (const [rib, beside, turn] of [[ribs[0], (i + count - 1) % count, -1], [ribs[pieces], (i + 1) % count, 1]] as const) {
          if (hasBank[beside] && !isQuay[beside]) continue;
          panels.add(rib.at(0, rib.low - 0.05), rib.at(rib.wide, rib.low - 0.03), rib.at(0, rib.y), rib.at(-0.004, rib.y), along.map((part) => part * turn), SLOPE);
        }
      }
    }
  }
  const isRound = land.isRound;
  const steps = isRound ? SPOKES : (GROUND - 1) * 2;
  /** A piece of the side: down through the land, or through the water and the bed under it. */
  const wall = (px: number, pz: number, qx: number, qz: number, normal: number[], inside: Spot) => {
    const isWater = isWet(...inside);
    const topAt = isWater ? waterAt : heightAt;
    const [py, qy] = [topAt(px, pz), topAt(qx, qz)];
    const deep = isWater ? 0.12 : 0;
    if (deep) panels.add([px, py - deep, pz], [qx, qy - deep, qz], [qx, qy, qz], [px, py, pz], normal, WATER, isRound);
    panels.add([px, FLOOR, pz], [qx, FLOOR, qz], [qx, qy - deep, qz], [px, py - deep, pz], normal, EARTH, isRound);
  };
  /** The plinth, with its upper edge taken off. */
  const plinth = (at: (out: number, y: number, isTo: boolean) => number[], normal: number[]) => {
    const slope = [normal[0] * 0.6, 0.8, normal[2] * 0.6];
    const band = (a: [number, number], b: [number, number], way: number[]) => panels.add(at(...a, false), at(...a, true), at(...b, true), at(...b, false), way, BASE, isRound);
    band([PLINTH - 0.03, FLOOR], [-0.02, FLOOR], [0, 1, 0]);
    band([PLINTH, FLOOR - 0.025], [PLINTH - 0.03, FLOOR], slope);
    band([PLINTH, FOOT], [PLINTH, FLOOR - 0.025], normal);
  };
  if (isRound) {
    for (let i = 0; i < SPOKES; i += 1) {
      const [from, to] = [(i / SPOKES) * Math.PI * 2, ((i + 1) / SPOKES) * Math.PI * 2];
      const [nx, nz] = [Math.cos((from + to) / 2), Math.sin((from + to) / 2)];
      wall(Math.cos(from) * side, Math.sin(from) * side, Math.cos(to) * side, Math.sin(to) * side, [nx, 0, nz], [nx * (side - 0.04), nz * (side - 0.04)]);
      plinth((out, y, isTo) => [Math.cos(isTo ? to : from) * (side + out), y, Math.sin(isTo ? to : from) * (side + out)], [nx, 0, nz]);
    }
    return panels.done();
  }
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    for (let i = 0; i < steps; i += 1) {
      const [from, to] = [(i / steps) * side * 2 - side, ((i + 1) / steps) * side * 2 - side];
      const [px, pz, qx, qz] = dx ? [dx * side, from, dx * side, to] : [from, dz * side, to, dz * side];
      wall(px, pz, qx, qz, [dx, 0, dz], [(px + qx) / 2 - dx * 0.04, (pz + qz) / 2 - dz * 0.04]);
    }
    plinth((out, y, isTo) => { const far = side + out; const along = (isTo ? 1 : -1) * far; return dx ? [dx * far, y, along] : [along, y, dz * far]; }, [dx, 0, dz]);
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
export const paintGround = ({ map, side, metres, heightAt }: Land, streets: Streets, canvas: HTMLCanvasElement, patch: Patch = { x: 0, z: 0, half: side }) => {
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
  // Water puts out what lies under it, and red over blue is a hole: a ramp that leads under ground.
  pen.globalCompositeOperation = 'source-over';
  fill(map.water, '#00f');
  pen.fillStyle = '#f0f';
  for (const { rows, half } of streets.cuts) {
    const wide = half + 0.007;
    // Only from where it is lower than the ground beside it.
    const first = Math.max(1, rows.findIndex(({ x, y, z }) => y < heightAt(x, z) - 0.004));
    const ribs = rows.slice(first - 1).map((row, n) => {
      if (n) return row;
      const { x, z, nx, nz } = rows[first];
      return { ...row, x: row.x + (x - row.x) * 0.2, z: row.z + (z - row.z) * 0.2, nx, nz };
    });
    const line = [...ribs.map(({ x, z, nx, nz }) => [x - nx * wide, z - nz * wide]), ...ribs.reverse().map(({ x, z, nx, nz }) => [x + nx * wide, z + nz * wide])].flatMap(([x, z]) => [toMap(x), toMap(z)]);
    if (!isIn(line)) continue;
    pen.beginPath();
    trace(line);
    pen.closePath();
    pen.fill();
  }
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
      way[at][1] = Math.max(way[at][1], start + (stop - start) * t + Math.sin(t * Math.PI) * archOf(length) + 0.02);
    }
    i = end;
  }
  return way;
};

type InTheWay = (x: number, z: number) => boolean;
/** A railway: its way, how far along it the piece in the open runs, and how far the piece that is level enough for a station. */
export interface Rail { way: Way; open: [number, number]; level: [number, number]; cuts: Cut[]; sheds: Shed[] }
/** A house over the end of a line that has no room to go under ground. Without a foot it stands on the piers of the line, over the street. */
export interface Shed { x: number; y: number; z: number; foot: number | null; turn: number }
export const TRACK_WIDE = 0.07;
export const SHED = { long: 0.4, wide: 0.17 };
/** How far a ramp for trains takes to go under ground, and how much steeper they come down to it than they usually do. */
const [DIVE, DROP] = [0.42, 0.28];

const lengthOf = (way: Way) => way.slice(1).reduce((sum, [x, , z], i) => sum + Math.hypot(x - way[i][0], z - way[i][2]), 0);

/** Lines that the map only breaks for a moment go on. */
const joined = (lines: Spot[][], isAtRim: (spot: Spot) => boolean): Spot[][] => {
  const all = lines.map((line) => [...line]);
  const way = (line: Spot[]) => { const [[ax, az], [bx, bz]] = [line[Math.max(0, line.length - 3)], line[line.length - 1]]; const length = Math.hypot(bx - ax, bz - az) || 1; return [(bx - ax) / length, (bz - az) / length]; };
  for (let isChanged = true; isChanged; ) {
    isChanged = false;
    for (let i = 0; i < all.length && !isChanged; i += 1) {
      for (let j = 0; j < all.length && !isChanged; j += 1) {
        if (i === j) continue;
        for (const [one, other] of [[all[i], all[j]], [[...all[i]].reverse(), all[j]], [all[i], [...all[j]].reverse()]]) {
          const [end, start] = [one[one.length - 1], other[0]];
          const gap = Math.hypot(end[0] - start[0], end[1] - start[1]);
          if (gap > 0.6 || isAtRim(end)) continue;
          const [[ax, az], [bx, bz]] = [way(one), way([...other].reverse())];
          if (ax * -bx + az * -bz < 0.86 || (gap > 0.05 && ((start[0] - end[0]) * ax + (start[1] - end[1]) * az) / gap < 0.8)) continue;
          all[i] = [...one, ...other];
          all.splice(j, 1);
          isChanged = true;
          break;
        }
      }
    }
  }
  return all;
};

/**
 * The end of a line, where it does not run off the board: it comes down to the
 * ground and goes under it, as near to where the map loses it as there is room
 * between the roads. Without any, it ends in a house of its own.
 */
const endOf = (land: Land, streets: Streets, way: Way, need: number[], isInTheWay: InTheWay): { way: Way; open: number; level: number; cut?: Cut; shed?: Shed } => {
  const last = way.length - 1;
  const far = new Array<number>(way.length).fill(0);
  for (let i = last - 1; i >= 0; i -= 1) far[i] = far[i + 1] + Math.hypot(way[i][0] - way[i + 1][0], way[i][2] - way[i + 1][2]);
  /** The spot this far from the end; before nothing it goes straight on. */
  const at = (distance: number): Spot => {
    let i = last;
    while (i > 1 && far[i - 1] < distance) i -= 1;
    const t = (distance - far[i]) / (far[i - 1] - far[i] || 1);
    return [way[i][0] + (way[i - 1][0] - way[i][0]) * t, way[i][2] + (way[i - 1][2] - way[i][2]) * t];
  };
  const isClear = ([x, z]: Spot, room: number) => land.isOn(x, z, room) && !isInTheWay(x, z) && streets.offRoad(x, z, undefined, room + 0.05) > room
    && [[0, 0], [room, 0], [-room, 0], [0, room], [0, -room]].every(([dx, dz]) => !land.isWet(x + dx, z + dz));
  const most = Math.min(6, far[0] * 0.55);
  const half = TRACK_WIDE / 2;
  for (let mouth = 0; mouth < most; mouth += 0.08) {
    const start = mouth + DIVE;
    if (far[0] - start < 2.4) break;
    const spots = Array.from({ length: 7 }, (_, n) => at(start - (DIVE * n) / 6));
    if (!spots.every((spot) => isClear(spot, half + 0.028)) || [0.08, 0.17].some((more) => { const [x, z] = at(mouth - more); return [[0, 0], [0.06, 0], [-0.06, 0], [0, 0.06], [0, -0.06]].some(([dx, dz]) => land.isWet(x + dx, z + dz)); })) continue;
    if (way.some((_, i) => far[i] > start - 0.2 && far[i] < start + 1.2 && need[i] > Math.max(0, far[i] - start) * DROP)) continue;
    const kept = way.filter((_, i) => far[i] > start + 0.03).map(([x, y, z], i): Way[number] => [x, Math.min(y, land.heightAt(x, z) + 0.012 + (far[i] - start) * DROP), z]);
    const rows = spots.map(([x, z], n) => {
      const [[ax, az], [bx, bz]] = [spots[Math.max(0, n - 1)], spots[Math.min(6, n + 1)]];
      const length = Math.hypot(bx - ax, bz - az) || 1;
      const t = n / 6;
      return { x, z, y: land.heightAt(x, z) + 0.012 - (SUNK + 0.012) * (t * 0.35 + t * t * (3 - 2 * t) * 0.65), nx: (bz - az) / length, nz: (ax - bx) / length };
    });
    const under = [0.16, 0.32, 0.5].map((more, n): Way[number] => {
      const [x, z] = at(mouth - more);
      return [x, rows[6].y - [0.02, 0.06, 0.09][n], z];
    });
    return { way: [...kept, ...rows.map(({ x, y, z }): Way[number] => [x, y, z]), ...under], open: 0.5 + DIVE, level: 0.5 + DIVE + 0.55, cut: { rows, half, isTrack: true } };
  }
  for (let end = 0; end < most * 1.4; end += 0.08) {
    if (far[0] - end < 2.4) break;
    const spots = [0, 0.33, 0.66, 1].map((t) => at(end + SHED.long * t));
    const isHigh = way.every(([x, y, z], i) => far[i] < end - 0.2 || far[i] > end + SHED.long + 0.2 || (!isInTheWay(x, z) && land.isOn(x, z, 0.1) && y > land.surfaceAt(x, z) + 0.15 && spots.every(([px, pz]) => land.heightAt(px, pz) < y - 0.13)));
    if (!isHigh && !spots.every((spot) => isClear(spot, SHED.wide / 2 + 0.012))) continue;
    const kept = way.filter((_, i) => far[i] > end + 0.02);
    const [x, z] = at(end + 0.02);
    const y = kept[kept.length - 1][1];
    const [mx, mz] = at(end + SHED.long / 2);
    const [[ax, az], [bx, bz]] = [spots[0], spots[3]];
    return { way: [...kept, [x, y, z]], open: 0, level: SHED.long + 0.1, shed: { x: mx, y, z: mz, foot: isHigh ? null : Math.min(...spots.map(([px, pz]) => land.heightAt(px, pz))), turn: -Math.atan2(bz - az, bx - ax) } };
  }
  return { way, open: 0, level: 0 };
};

/** The railways, over every road they cross, and at their ends under ground. `lift` takes one up to a station high above the street. */
export const layRails = (land: Land, streets: Streets, isInTheWay: InTheWay = () => false, lift?: (x: number, z: number, y: number) => number): Rail[] => {
  const isAtRim = ([x, z]: Spot) => !land.isOn(x, z, 0.25);
  /** Lines that end side by side share one house. */
  const sheds: Shed[] = [];
  return joined(land.map.rails.map(land.onBoard), isAtRim).flatMap((line) => {
    const low = drape(land, line, 0.05);
    const raise = (way: Way) => (lift ? way.map(([x, y, z]): Way[number] => [x, lift(x, z, y), z]) : way);
    const [way, least] = [raise(streets.liftOver(low)), raise(streets.liftOver(low, undefined, 99))];
    const need = least.map(([x, y, z]) => (land.isWet(x, z) ? 1 : y - land.heightAt(x, z) - 0.05));
    // The pieces that nothing stands on.
    const pieces: [number, number][] = [];
    for (let i = 0, from = 0; i <= way.length; i += 1) {
      if (i < way.length && !isInTheWay(way[i][0], way[i][2])) continue;
      if (i - from >= 20) pieces.push([from, i]);
      from = i + 1;
    }
    return pieces.map(([from, to]): Rail => {
      const rail: Rail = { way: way.slice(from, to), open: [0, 0], level: [0, 0], cuts: [], sheds: [] };
      let own = need.slice(from, to);
      for (const isEnd of [true, false]) {
        const forward = isEnd ? rail.way : [...rail.way].reverse();
        const [x, , z] = forward[forward.length - 1];
        if (isAtRim([x, z])) continue;
        const end = endOf(land, streets, forward, isEnd ? own : [...own].reverse(), isInTheWay);
        // What was cut off or put on has no say in the other end any more.
        own = isEnd ? [...own.slice(0, end.way.length), ...new Array<number>(Math.max(0, end.way.length - own.length)).fill(0)] : own;
        rail.way = isEnd ? end.way : [...end.way].reverse();
        rail.open[isEnd ? 1 : 0] = end.open;
        rail.level[isEnd ? 1 : 0] = end.level;
        if (end.cut) rail.cuts.push(end.cut);
        const { shed } = end;
        if (!shed || sheds.some((other) => Math.hypot(other.x - shed.x, other.z - shed.z) < 0.25)) continue;
        sheds.push(shed);
        rail.sheds.push(shed);
      }
      const length = lengthOf(rail.way);
      return { ...rail, open: [rail.open[0], length - rail.open[1]], level: [rail.level[0], length - rail.level[1]] };
    });
  });
};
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

/** The tracks, standing clear of the ground on their piers, and the ramps at their ends. */
export const trackShape = (land: Land, streets: Streets, rails: Rail[], thick = 0.03) => {
  const slabs = new Slabs();
  for (const { cuts } of rails) for (const cut of cuts) buildCut(slabs, land, cut);
  const flat: Spot[] = [[0, 0], [0, 0], [0, 0], [0, 0]];
  const width = TRACK_WIDE;
  const half = width / 2;
  for (const { way, open: [start, stop] } of rails) {
    let gone = 0;
    const points = way.filter(([x, , z], i) => {
      if (i) gone += Math.hypot(x - way[i - 1][0], z - way[i - 1][2]);
      return gone > start - 0.01 && gone < stop + 0.01;
    });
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
export const streetTrees = (land: Land, streets: Streets, { isFree, livedAt }: { isFree: (x: number, z: number) => boolean; livedAt: (x: number, z: number) => number }, most: number, random: () => number, hasRoom: (x: number, z: number) => boolean): Spot[] => {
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
  // Sample both sides without replacement. When a wall blocks a tree, try
  // another stretch of pavement before spending the remaining budget in yards.
  for (let i = 0; i < Math.min(most, beside.length) && spots.length < most * 0.55; i++) {
    const j = i + Math.floor(random() * (beside.length - i));
    const spot = beside[j];
    beside[j] = beside[i];
    if (hasRoom(...spot)) spots.push(spot);
  }
  for (let tries = 0; tries < most * 8 && spots.length < most; tries += 1) {
    const [x, z] = [(random() * 2 - 1) * side, (random() * 2 - 1) * side];
    const lived = livedAt(x, z);
    // By the fields they stand in rows and clumps.
    const clump = Math.sin(x * 3.1 + z * 1.7) * Math.sin(z * 2.7 - x * 1.3);
    if (lived < 0.12 ? random() > 0.1 + Math.max(0, clump - 0.35) : !isFree(x, z)) continue;
    if (isGood(x, z) && streets.offRoad(x, z, undefined, 0.15) > 0.03 && hasRoom(x, z)) spots.push([x, z]);
  }
  return spots;
};
