import { BufferAttribute, BufferGeometry, CanvasTexture, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, ShapeUtils, Vector2 } from 'three';
import { EXTENT, GROUND, placeOn, realPlace, type CityMap, type Line } from '../../lib/cityMap/format';
import { Raster, joinUp, lengthOf } from '../../lib/cityMap/shapes';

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
const TOWERS_TALLER = 1.9;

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
export const paintGround = ({ map, side, metres }: Land, canvas: HTMLCanvasElement, patch: Patch = { x: 0, z: 0, half: side }) => {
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
  const roads = [3, 2, 1, 0].map((kind) => map.roads.filter((road) => road.kind === kind && isIn(road.line)).map(({ line }) => line));
  const looks: [number, number, string][] = [[17, 1.4, '#900000'], [26, 2, '#d00000'], [34, 2.6, '#f00000'], [42, 3.2, '#f00000']];
  if (isClose) roads.forEach((lines, i) => stroke(lines, '#3a0000', wide(looks[i][0] + 16, 3)));
  roads.forEach((lines, i) => stroke(lines, looks[i][2], wide(looks[i][0], looks[i][1])));
  const { runways, taxiways } = map.airfield;
  pen.lineCap = 'butt';
  stroke(taxiways.filter(isIn), '#8c0000', wide(38, 1.6));
  stroke(runways.filter(isIn), '#ff0000', wide(95, 4));
  if (isClose) {
    // Lines down the middle, in a little blue on the red.
    pen.globalCompositeOperation = 'lighter';
    [...roads[2], ...roads[3]].forEach((line) => stroke([line], '#00004c', wide(3, 1.4), [wide(26, 9), wide(20, 7)]));
    runways.filter(isIn).forEach((line) => stroke([line], '#00004c', wide(12, 1.6), [wide(110, 9), wide(80, 7)]));
    pen.setLineDash([]);
  }
  pen.globalCompositeOperation = 'lighter';
  fill(map.water, '#00f');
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
const drape = ({ heightAt, isWet, isOn }: Land, spots: Spot[], lift: number): { way: Way; over: [number, number][] } => {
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
  const over: [number, number][] = [];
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
    if (length > 0.3) over.push([from, to]);
    i = end;
  }
  return { way, over };
};

/** The road bridge at a spot, if one is that near: its middle, or for a very long one the piece around the spot, and which way it runs. */
export const bridgeNear = (land: Land, [x, z]: Spot, near: number, most: number): { at: Spot; length: number; turn: number } | null => {
  let best: { way: Way; at: number; distance: number } | null = null;
  for (const { line } of land.map.roads) {
    const { way, over } = drape(land, land.onBoard(line), 0);
    for (const [from, to] of over) {
      for (let at = from; at <= to; at += 1) {
        const distance = Math.hypot(way[at][0] - x, way[at][2] - z);
        if (distance < near && (!best || distance < best.distance)) best = { way: way.slice(from, to + 1), at: at - from, distance };
      }
    }
  }
  if (!best) return null;
  const { way, at } = best;
  let [from, to] = [0, way.length - 1];
  const lengthOver = () => Math.hypot(way[to][0] - way[from][0], way[to][2] - way[from][2]);
  // From the spot outwards as far as the model can reach.
  while (lengthOver() > most && to - from > 2) {
    if (to - at > at - from) to -= 1;
    else from += 1;
  }
  const [a, b] = [way[from], way[to]];
  return lengthOver() < 0.4 ? null : { at: [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2], length: lengthOver(), turn: -Math.atan2(b[2] - a[2], b[0] - a[0]) };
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

/** The roads cars take, and every bridge there really is, up to the landmarks that stand there. */
export const layRoads = (land: Land, isInTheWay: InTheWay) => {
  const crossings: Crossing[] = [];
  for (const { kind, line } of land.map.roads) {
    const { way, over } = drape(land, land.onBoard(line), 0.02);
    const width = Math.max([0.15, 0.13, 0.11, 0.08][kind], [42, 34, 26, 17][kind] / land.metres);
    for (const [from, to] of over) crossings.push(...clearOf(way.slice(from, to + 1), isInTheWay).map((points) => ({ points, width })));
  }
  const lanes = joinUp(land.map.roads.filter(({ kind }) => kind < 3).map(({ line }) => line))
    .sort((a, b) => lengthOf(b) - lengthOf(a))
    .slice(0, 90)
    .flatMap((line) => clearOf(drape(land, land.onBoard(line), 0.02).way, isInTheWay, 15));
  return { lanes, bridges: bridgeShape(land, crossings) };
};
/** The railways, up to the landmarks in their way. `lift` takes one up to a station high above the street. */
export const layRails = (land: Land, isInTheWay: InTheWay = () => false, lift?: (x: number, z: number, y: number) => number): Way[] =>
  land.map.rails.flatMap((line) => {
    const { way } = drape(land, land.onBoard(line), 0.05);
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
export const deckShape = (land: Land, crossings: Crossing[], thick = 0.05) => {
  const panels = new Panels();
  for (const { points, width } of crossings) {
    let walked = 0.3;
    for (let i = 1; i < points.length; i += 1) {
      const [[ax, ay, az], [bx, by, bz]] = [points[i - 1], points[i]];
      const length = Math.hypot(bx - ax, bz - az);
      if (length < 0.0001) continue;
      const [nx, nz] = [((bz - az) / length) * width * 0.5, ((ax - bx) / length) * width * 0.5];
      const [a, b, c, d] = [[ax + nx, ay, az + nz], [bx + nx, by, bz + nz], [bx - nx, by, bz - nz], [ax - nx, ay, az - nz]];
      const under = ([x, y, z]: number[]) => [x, y - thick, z];
      panels.add(a, b, c, d, [0, 1, 0]);
      panels.add(under(a), under(b), b, a, [nx / width * 2, 0, nz / width * 2]);
      panels.add(under(d), under(c), c, d, [-nx / width * 2, 0, -nz / width * 2]);
      walked += length;
      const foot = land.isWet(bx, bz) ? land.waterAt(bx, bz) - 0.03 : land.heightAt(bx, bz) - 0.03;
      if (walked < 0.7 || by - thick - foot < 0.06) continue;
      walked = 0;
      const half = Math.min(0.05, width * 0.3);
      for (const [px, pz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [ex, ez] = [bx + px * half, bz + pz * half];
        const [sx, sz] = [pz * half, px * half];
        panels.add([ex - sx, foot, ez - sz], [ex + sx, foot, ez + sz], [ex + sx, by - thick, ez + sz], [ex - sx, by - thick, ez - sz], [px, 0, pz]);
      }
    }
  }
  return panels.done();
};
const bridgeShape = (land: Land, crossings: Crossing[]) => deckShape(land, crossings);

/* ---------- The town ---------- */

export interface House {
  x: number;
  z: number;
  /** From its middle to its furthest corner. */
  reach: number;
  /** The ground it stands on, and its roof. */
  y: number;
  top: number;
  outline: Spot[];
}
export interface Town {
  shape: BufferGeometry;
  houses: House[];
  /** Takes away the houses standing where something else is to be, and puts back the rest. */
  clear: (isInTheWay: (house: House) => boolean) => void;
  /** Brings every house up or down to the land, after that was levelled. */
  settle: () => void;
}

/** How far an ordinary house goes on under the ground: deeper than the banks are high. */
const DEEP = BANK + 0.1;
/** What a house's height is saved as part of, for the shader that brings it up. */
export const TALLEST = 8;

type Put = (x: number, height: number, z: number, nx: number, ny: number, nz: number) => void;
/** A roof over four corners, its ridge the long way: with slopes at its ends, or gables. */
const pitch = (outline: Spot[], y: number, isHipped: boolean, put: Put) => {
  const long = (from: number) => Math.hypot(outline[(from + 1) % 4][0] - outline[from][0], outline[(from + 1) % 4][1] - outline[from][1]);
  const start = long(0) >= long(1) ? 0 : 1;
  const [a, b, c, d] = [0, 1, 2, 3].map((i) => outline[(start + i) % 4]);
  const short = long((start + 1) % 4);
  const top = y + Math.min(0.1, Math.max(0.018, short * 0.42));
  const between = (p: Spot, q: Spot, t: number): Spot => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const [one, two] = [between(b, c, 0.5), between(d, a, 0.5)];
  const inset = isHipped ? Math.min(0.42, (short * 0.45) / (long(start) || 1)) : 0;
  const [near, far] = [between(one, two, inset), between(two, one, inset)];
  const [cx, cz] = between(one, two, 0.5);
  const face = (corners: [Spot, number][]) => {
    const [p, q, r] = corners.map(([[x, z], height]) => [x, height, z]);
    const [u, v] = [[q[0] - p[0], q[1] - p[1], q[2] - p[2]], [r[0] - p[0], r[1] - p[1], r[2] - p[2]]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    // Facing up and away from the middle, whichever way round the corners came.
    const isOut = n[1] * 4 + n[0] * ((p[0] + q[0]) / 2 - cx) + n[2] * ((p[2] + q[2]) / 2 - cz) > 0;
    const size = (Math.hypot(...n) || 1) * (isOut ? 1 : -1);
    n = n.map((part) => part / size);
    for (const [[x, z], height] of isOut ? corners : [corners[0], corners[2], corners[1]]) put(x, height, z, n[0], n[1], n[2]);
  };
  face([[a, y], [b, y], [near, top]]);
  face([[a, y], [near, top], [far, top]]);
  face([[b, y], [c, y], [near, top]]);
  face([[c, y], [d, y], [far, top]]);
  face([[c, y], [far, top], [near, top]]);
  face([[d, y], [a, y], [far, top]]);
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
const BLOCK = 0.75;
/** Whole blocks drawn as one building, cut into pieces: each follows the land, and only the pieces a landmark stands on have to go. */
const inPieces = (outlines: Spot[][]): Spot[][][] => {
  const [outer, ...yards] = outlines;
  const reach = ([0, 1] as const).map((axis) => [Math.min(...outer.map((spot) => spot[axis])), Math.max(...outer.map((spot) => spot[axis]))]);
  const axis = reach[0][1] - reach[0][0] >= reach[1][1] - reach[1][0] ? 0 : 1;
  const [low, high] = reach[axis];
  if (high - low < BLOCK) return [outlines];
  // Beside a courtyard rather than through it, where that is possible.
  const at = [0.5, 0.42, 0.58, 0.34, 0.66].map((share) => low + (high - low) * share)
    .find((line) => yards.every((yard) => yard.every((spot) => spot[axis] < line) || yard.every((spot) => spot[axis] > line))) ?? (low + high) / 2;
  return ([1, -1] as const).flatMap((side) => {
    const [half, ...rest] = outlines.map((ring) => cutRing(ring, axis, at, side));
    return half.length ? inPieces([half, ...rest.filter((ring) => ring.length)]) : [];
  });
};

/** Every building at its own place, with its own outline and height. Tall ones get a narrower top or something on their roof; of the small ones this share has a pitched roof. */
export const buildTown = (land: Land, pitched = 0): Town => {
  const { map, metres, heightAt, onBoard, isRound, isOn } = land;
  const houses: (House & { start: number; count: number; isGone: boolean })[] = [];
  let total = 0;
  const known = map.buildings.flatMap(({ rings, height, isGuess }, id) => {
    const pieces = inPieces(rings.map(onBoard));
    return pieces.map((outlines) => ({ outlines, height, isGuess, id, isPiece: pieces.length > 1 }));
  });
  const parts = (isRound ? known.filter(({ outlines: [outer] }) => outer.every(([x, z]) => isOn(x, z, 0.06))) : known).map(({ outlines, height, isGuess, id: i, isPiece }) => {
    let roof: number[][];
    const [outer, ...yards] = outlines;
    if (outer.length === 4 && !yards.length) roof = [[0, 1, 2], [0, 2, 3]];
    else {
      const flat = (outline: Spot[]) => outline.map(([x, z]) => new Vector2(x, z));
      try { roof = ShapeUtils.triangulateShape(flat(outer), yards.map(flat)); } catch { roof = []; }
    }
    const [xs, zs] = [outer.map(([x]) => x), outer.map(([, z]) => z)];
    const x = (Math.min(...xs) + Math.max(...xs)) / 2;
    const z = (Math.min(...zs) + Math.max(...zs)) / 2;
    const grounds = outer.map(([px, pz]) => heightAt(px, pz));
    const y = Math.min(...grounds) - 0.05;
    // What stands all in the water is a pier or a moored ship: low, whatever the map says.
    const isAfloat = outer.every(([px, pz]) => land.isWet(px, pz));
    const top = Math.max(...grounds) + Math.max(0.05, ((isAfloat ? Math.min(6, height) : height) / metres) * TOWERS_TALLER);
    const reach = Math.max(...outer.map(([px, pz]) => Math.hypot(px - x, pz - z)));
    // The walls go on into the ground, and down to the water where one stands over the bank.
    const tiers = [{ outlines, roof, from: y - DEEP, to: top }];
    const tall = top - y;
    const isPitched = !isPiece && outer.length === 4 && !yards.length && tall < 0.5 && reach < 0.42 && ((i * 61) % 100) / 100 < pitched;
    if (isPitched) tiers[0].roof = [];
    else if (!isPiece && !yards.length && outer.length <= 6 && tall > 0.3 && roof.length) {
      const [cx, cz] = [outer.reduce((sum, [px]) => sum + px, 0) / outer.length, outer.reduce((sum, [, pz]) => sum + pz, 0) / outer.length];
      const inset = (share: number) => [outer.map(([px, pz]): Spot => [cx + (px - cx) * share, cz + (pz - cz) * share])];
      if (tall > 0.8 && i % 3) {
        const step = y + tall * (0.8 + (i % 4) * 0.04);
        tiers[0].to = step;
        tiers.push({ outlines: inset(0.72), roof, from: step, to: top });
      } else if (i % 4) tiers.push({ outlines: inset(0.4 + (i % 3) * 0.08), roof, from: top, to: top + 0.035 + (i % 5) * 0.012 });
    }
    const count = tiers.reduce((sum, tier) => sum + tier.outlines.reduce((corners, outline) => corners + outline.length, 0) * 6 + tier.roof.length * 3, 0);
    houses.push({ x, z, reach, y, top, outline: outer, start: total, count: count + (isPitched ? 18 : 0), isGone: false });
    total += count + (isPitched ? 18 : 0);
    return { tiers, isGuess, isPitched, id: i };
  });

  const points = new Float32Array(total * 3);
  const normals = new Int8Array(total * 4);
  // How tall it is, a number of its own, whether it is drawn on the map, and how far up this corner is.
  const kinds = new Uint8Array(total * 4);
  parts.forEach(({ tiers, isGuess, isPitched, id: i }, house) => {
    const { y, top, start } = houses[house];
    const tall = Math.min(255, Math.ceil(((top - y) / TALLEST) * 255));
    const own = (i * 97) % 256;
    let at = start;
    const put = (x: number, height: number, z: number, nx: number, ny: number, nz: number) => {
      points[at * 3] = x;
      points[at * 3 + 1] = height;
      points[at * 3 + 2] = z;
      normals[at * 4] = nx * 127;
      normals[at * 4 + 1] = ny * 127;
      normals[at * 4 + 2] = nz * 127;
      kinds.set([tall, own, isGuess ? 0 : 255, Math.max(0, Math.min(1, (height - y) / (top - y))) * 255], at * 4);
      at += 1;
    };
    for (const { outlines, roof, from, to } of tiers) {
      for (const outline of outlines) {
        for (let corner = 0; corner < outline.length; corner += 1) {
          const [ax, az] = outline[corner];
          const [bx, bz] = outline[(corner + 1) % outline.length];
          const length = Math.hypot(bx - ax, bz - az) || 1;
          // Outlines run clockwise seen from above, courtyards the other way: outside is always on the left.
          const [nx, nz] = [(bz - az) / length, (ax - bx) / length];
          put(ax, from, az, nx, 0, nz);
          put(ax, to, az, nx, 0, nz);
          put(bx, from, bz, nx, 0, nz);
          put(bx, from, bz, nx, 0, nz);
          put(ax, to, az, nx, 0, nz);
          put(bx, to, bz, nx, 0, nz);
        }
      }
      const corners = outlines.flat();
      for (const [a, b, c] of roof) {
        // Its face to the sky, whichever way round the corners came.
        const isUp = (corners[b][1] - corners[a][1]) * (corners[c][0] - corners[a][0]) - (corners[b][0] - corners[a][0]) * (corners[c][1] - corners[a][1]) > 0;
        for (const corner of isUp ? [a, b, c] : [a, c, b]) put(corners[corner][0], to, corners[corner][1], 0, 1, 0);
      }
    }
    if (isPitched) pitch(tiers[0].outlines[0], top, i % 5 < 3, put);
  });
  const heights = new Float32Array(total);
  for (let vertex = 0; vertex < total; vertex += 1) heights[vertex] = points[vertex * 3 + 1];
  const standing = houses.map(({ outline }) => Math.max(...outline.map(([x, z]) => heightAt(x, z))));
  /** How far down each house's walls go. */
  const feet = houses.map(({ y }) => y - DEEP);

  const shape = new BufferGeometry();
  const position = new BufferAttribute(points, 3);
  shape.setAttribute('position', position);
  shape.setAttribute('normal', new BufferAttribute(normals, 4, true));
  shape.setAttribute('kind', new BufferAttribute(kinds, 4, true));
  const below = FLOOR + 0.1;
  return {
    shape,
    houses,
    clear(isInTheWay) {
      let isChanged = false;
      for (const house of houses) {
        const isGone = isInTheWay(house);
        if (isGone === house.isGone) continue;
        house.isGone = isGone;
        isChanged = true;
        for (let vertex = house.start; vertex < house.start + house.count; vertex += 1) points[vertex * 3 + 1] = isGone ? below : heights[vertex];
      }
      if (isChanged) position.needsUpdate = true;
    },
    settle() {
      let isChanged = false;
      houses.forEach((house, i) => {
        const grounds = house.outline.map(([x, z]) => heightAt(x, z));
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
        isChanged = true;
        for (let vertex = house.start; vertex < house.start + house.count; vertex += 1) {
          // What goes into the ground still does, on the lowest side too.
          heights[vertex] = kinds[vertex * 4 + 3] ? heights[vertex] + up : Math.min(heights[vertex] + up, foot);
          if (!house.isGone) points[vertex * 3 + 1] = heights[vertex];
        }
      });
      if (isChanged) position.needsUpdate = true;
    },
  };
};

/** Spots for trees: in the parks and woods, thicker where they are large. */
export const treeSpots = (land: Land, most: number, random: () => number): Spot[] => {
  const { map, side, isWet } = land;
  const green = new Raster();
  map.green.forEach((rings) => green.fill(rings, 1));
  map.roads.forEach(({ line }) => green.stroke(line, 12, 0));
  const spots: Spot[] = [];
  for (let tries = 0; tries < most * 9 && spots.length < most; tries += 1) {
    const [u, v] = [random() * EXTENT, random() * EXTENT];
    if (green.at(u, v) !== 1) continue;
    const [x, z] = [(u / EXTENT) * side * 2 - side, (v / EXTENT) * side * 2 - side];
    if (!isWet(x, z) && (!land.isRound || land.isOn(x, z, 0.12))) spots.push([x, z]);
  }
  return spots;
};
