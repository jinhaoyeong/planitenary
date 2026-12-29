import { BufferAttribute, BufferGeometry, CanvasTexture, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, ShapeUtils, Vector2 } from 'three';
import { EXTENT, GROUND, placeOn, type CityMap, type Line, type RoadKind } from '../../lib/cityMap/format';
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
  /** The land's height; over water, where its bank would be. */
  heightAt: (x: number, z: number) => number;
  isWet: (x: number, z: number) => boolean;
  isOn: (x: number, z: number, margin?: number) => boolean;
  /** Where a real place is on the board, or beyond its edge. */
  spotOf: (coords: [number, number]) => Spot;
  /** From the map's own steps to the board's. */
  onBoard: (line: Line) => Spot[];
}

/** How far the water lies under its banks. */
export const BANK = 0.17;
/** The underside of the board. */
export const FLOOR = -0.95;
const HILLS_TALLER = 1.7;
const TALLEST_HILL = 4.6;
const TOWERS_TALLER = 1.9;

export const layLand = (map: CityMap): Land => {
  const side = Math.max(18, Math.min(28, map.half / 300));
  const metres = map.half / side;
  const sorted = [...map.ground].sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length * 0.01)];
  const high = sorted[sorted.length - 1];
  const taller = Math.min(HILLS_TALLER, (TALLEST_HILL * metres) / Math.max(1, high - low)) / metres;
  const heights = Float32Array.from(map.ground, (height) => Math.max(0, height - low) * taller);

  const wet = new Raster();
  map.water.forEach((rings) => wet.fill(rings, 1));
  const step = (side * 2) / (GROUND - 1);
  const toMap = (value: number) => ((value + side) / (side * 2)) * EXTENT;
  const heightAt = (x: number, z: number) => {
    const column = Math.max(0, Math.min(GROUND - 1.001, (x + side) / step));
    const row = Math.max(0, Math.min(GROUND - 1.001, (z + side) / step));
    const [left, top] = [Math.floor(column), Math.floor(row)];
    const [tx, tz] = [column - left, row - top];
    const at = top * GROUND + left;
    const [a, b, c, d] = [heights[at], heights[at + 1], heights[at + GROUND], heights[at + GROUND + 1]];
    // On the very triangles the land is drawn with, so nothing sinks in or floats.
    return tx + tz < 1 ? a + (b - a) * tx + (c - a) * tz : d + (c - d) * (1 - tx) + (b - d) * (1 - tz);
  };
  const place = placeOn(map);
  const toBoard = (value: number) => (value / EXTENT) * side * 2 - side;
  return {
    map,
    side,
    metres,
    heightAt,
    isWet: (x, z) => wet.at(toMap(x), toMap(z)) === 1,
    isOn: (x, z, margin = 0) => Math.abs(x) < side - margin && Math.abs(z) < side - margin,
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

/** The lie of the land. The water uses it too, a little lower. */
export const landShape = ({ side, heightAt }: Land) => {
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
  add(a: number[], b: number[], c: number[], d: number[], normal: [number, number, number]) {
    const [ux, uy, uz, vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2], d[0] - b[0], d[1] - b[1], d[2] - b[2]];
    const faces = (uy * vz - uz * vy) * normal[0] + (uz * vx - ux * vz) * normal[1] + (ux * vy - uy * vx) * normal[2];
    if (faces > 0) this.points.push(...a, ...b, ...c, ...a, ...c, ...d);
    else this.points.push(...a, ...c, ...b, ...a, ...d, ...c);
    for (let i = 0; i < 6; i += 1) this.normals.push(...normal);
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
  const { map, side, heightAt, isWet, isOn, onBoard } = land;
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
          panels.add([px, py - BANK - 0.05, pz], [qx, qy - BANK - 0.05, qz], [qx, qy, qz], [px, py, pz], [nx, 0, nz]);
        }
      }
    }
  }
  const steps = (GROUND - 1) * 2;
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    for (let i = 0; i < steps; i += 1) {
      const [from, to] = [(i / steps) * side * 2 - side, ((i + 1) / steps) * side * 2 - side];
      const [px, pz, qx, qz] = dx ? [dx * side, from, dx * side, to] : [from, dz * side, to, dz * side];
      const inset = 0.04;
      const drop = isWet((px + qx) / 2 - dx * inset, (pz + qz) / 2 - dz * inset) ? BANK : 0;
      panels.add([px, FLOOR, pz], [qx, FLOOR, qz], [qx, heightAt(qx, qz) - drop, qz], [px, heightAt(px, pz) - drop, pz], [dx, 0, dz]);
    }
  }
  return panels.done();
};

/** Roads in the red, parks in the green and water in the blue of one picture, for the land's paint. */
export const groundPicture = (land: Land, most: number) => {
  const { map, side, metres } = land;
  const size = Math.min(2048, most);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext('2d');
  if (pen) {
    const scale = size / EXTENT;
    /** Picture dots for a width in metres, and never too thin to see. */
    const wide = (width: number, least: number) => Math.max(least, (width / metres / (side * 2)) * size);
    const trace = (line: Line) => {
      pen.moveTo(line[0] * scale, line[1] * scale);
      for (let i = 2; i < line.length; i += 2) pen.lineTo(line[i] * scale, line[i + 1] * scale);
    };
    const fill = (shapes: Line[][], colour: string) => {
      pen.fillStyle = colour;
      for (const rings of shapes) {
        pen.beginPath();
        rings.forEach((ring) => { trace(ring); pen.closePath(); });
        pen.fill('evenodd');
      }
    };
    pen.fillStyle = '#000';
    pen.fillRect(0, 0, size, size);
    pen.globalCompositeOperation = 'lighter';
    fill(map.green, '#0f0');
    fill(map.water, '#00f');
    pen.lineJoin = 'round';
    pen.lineCap = 'round';
    // Lighten keeps crossings no brighter than the roads themselves.
    pen.globalCompositeOperation = 'lighten';
    ([[3, 17, 1.4, '#900'], [2, 26, 2, '#d00'], [1, 34, 2.6, '#f00'], [0, 42, 3.2, '#f00']] as [RoadKind, number, number, string][]).forEach(([kind, width, least, colour]) => {
      pen.strokeStyle = colour;
      pen.lineWidth = wide(width, least);
      pen.beginPath();
      map.roads.forEach((road) => { if (road.kind === kind) trace(road.line); });
      pen.stroke();
    });
  }
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = NoColorSpace;
  picture.flipY = false;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.magFilter = LinearFilter;
  picture.anisotropy = 4;
  return picture;
};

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

/** The roads cars take, and every bridge there really is, but for the ones that stand there as a landmark. */
export const layRoads = (land: Land, isLandmark: (x: number, z: number) => boolean) => {
  const crossings: Crossing[] = [];
  for (const { kind, line } of land.map.roads) {
    const { way, over } = drape(land, land.onBoard(line), 0.02);
    for (const [from, to] of over) {
      const [x, , z] = way[Math.floor((from + to) / 2)];
      if (isLandmark(x, z)) continue;
      crossings.push({ points: way.slice(from, to + 1), width: Math.max([0.15, 0.13, 0.11, 0.08][kind], ([42, 34, 26, 17][kind] / land.metres)) });
    }
  }
  const lanes = joinUp(land.map.roads.filter(({ kind }) => kind < 3).map(({ line }) => line))
    .sort((a, b) => lengthOf(b) - lengthOf(a))
    .slice(0, 90)
    .map((line) => drape(land, land.onBoard(line), 0.02).way)
    .filter((way) => way.length > 14);
  return { lanes, bridges: bridgeShape(land, crossings) };
};
export const layRails = (land: Land) => land.map.rails.map((line) => drape(land, land.onBoard(line), 0.05)).filter(({ way }) => way.length > 20);
export const layBoats = (land: Land): Way[] =>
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
        if (land.isOn(x, z, 0.3) && land.isWet(x, z)) way.push([x, land.heightAt(x, z) - BANK, z]);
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
      const foot = land.heightAt(bx, bz) - (land.isWet(bx, bz) ? BANK : 0);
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
}
export interface Town {
  shape: BufferGeometry;
  houses: House[];
  /** Takes away the houses standing where something else is to be, and puts back the rest. */
  clear: (rooms: { x: number; z: number; radius: number }[]) => void;
}

/** What a house's height is saved as part of, for the shader that brings it up. */
export const TALLEST = 8;

/** Every building at its own place, with its own outline and height. */
export const buildTown = (land: Land): Town => {
  const { map, metres, heightAt, onBoard } = land;
  const houses: (House & { start: number; walls: number; count: number; isGone: boolean })[] = [];
  let total = 0;
  const parts = map.buildings.map(({ rings, height, isGuess }) => {
    const outlines = rings.map(onBoard);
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
    const grounds = outer.length > 24 ? outer.filter((_, i) => i % 4 === 0).map(([px, pz]) => heightAt(px, pz)) : outer.map(([px, pz]) => heightAt(px, pz));
    const y = Math.min(...grounds) - 0.05;
    const top = Math.max(...grounds) + Math.max(0.05, (height / metres) * TOWERS_TALLER);
    const walls = outlines.reduce((sum, outline) => sum + outline.length, 0) * 6;
    houses.push({ x, z, reach: Math.max(...outer.map(([px, pz]) => Math.hypot(px - x, pz - z))), y, top, start: total, walls, count: walls + roof.length * 3, isGone: false });
    total += walls + roof.length * 3;
    return { outlines, roof, isGuess };
  });

  const points = new Float32Array(total * 3);
  const normals = new Int8Array(total * 4);
  // How tall it is, a shade of its own, and whether it has windows.
  const kinds = new Uint8Array(total * 4);
  parts.forEach(({ outlines, roof, isGuess }, i) => {
    const { y, top, start, count } = houses[i];
    let at = start;
    const put = (x: number, height: number, z: number, nx: number, ny: number, nz: number) => {
      points[at * 3] = x;
      points[at * 3 + 1] = height;
      points[at * 3 + 2] = z;
      normals[at * 4] = nx * 127;
      normals[at * 4 + 1] = ny * 127;
      normals[at * 4 + 2] = nz * 127;
      at += 1;
    };
    outlines.forEach((outline) => {
      for (let corner = 0; corner < outline.length; corner += 1) {
        const [ax, az] = outline[corner];
        const [bx, bz] = outline[(corner + 1) % outline.length];
        const length = Math.hypot(bx - ax, bz - az) || 1;
        // Outlines run clockwise seen from above, courtyards the other way: outside is always on the left.
        const [nx, nz] = [(bz - az) / length, (ax - bx) / length];
        put(ax, y, az, nx, 0, nz);
        put(ax, top, az, nx, 0, nz);
        put(bx, y, bz, nx, 0, nz);
        put(bx, y, bz, nx, 0, nz);
        put(ax, top, az, nx, 0, nz);
        put(bx, top, bz, nx, 0, nz);
      }
    });
    const corners = outlines.flat();
    for (const [a, b, c] of roof) {
      // Its face to the sky, whichever way round the corners came.
      const isUp = (corners[b][1] - corners[a][1]) * (corners[c][0] - corners[a][0]) - (corners[b][0] - corners[a][0]) * (corners[c][1] - corners[a][1]) > 0;
      for (const corner of isUp ? [a, b, c] : [a, c, b]) put(corners[corner][0], top, corners[corner][1], 0, 1, 0);
    }
    const tall = Math.min(255, Math.ceil(((top - y) / TALLEST) * 255));
    const shade = (i * 97) % 256;
    for (let vertex = start; vertex < start + count; vertex += 1) kinds.set([tall, shade, isGuess ? 0 : 255, 0], vertex * 4);
  });

  const shape = new BufferGeometry();
  const position = new BufferAttribute(points, 3);
  shape.setAttribute('position', position);
  shape.setAttribute('normal', new BufferAttribute(normals, 4, true));
  shape.setAttribute('kind', new BufferAttribute(kinds, 4, true));
  const below = FLOOR + 0.1;
  return {
    shape,
    houses,
    clear(rooms) {
      let isChanged = false;
      for (const house of houses) {
        const isGone = rooms.some(({ x, z, radius }) => Math.abs(house.x - x) < radius + house.reach && Math.hypot(house.x - x, house.z - z) < radius + Math.min(house.reach, 0.16) * 0.8);
        if (isGone === house.isGone) continue;
        house.isGone = isGone;
        isChanged = true;
        for (let vertex = 0; vertex < house.count; vertex += 1) {
          const isLow = vertex < house.walls && [0, 2, 3].includes(vertex % 6);
          points[(house.start + vertex) * 3 + 1] = isGone ? below : isLow ? house.y : house.top;
        }
      }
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
    if (!isWet(x, z)) spots.push([x, z]);
  }
  return spots;
};
