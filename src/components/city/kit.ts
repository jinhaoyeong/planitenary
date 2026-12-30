import { BufferAttribute, BufferGeometry, Euler, IcosahedronGeometry, Matrix3, Matrix4, Quaternion, ShapeUtils, Vector2, Vector3 } from 'three';

/**
 * The modelling kit: every landmark is put together with it into one mesh.
 * Each face carries what it is made of and its colour; materials.ts draws the
 * tiles, panes, stone courses and grain on it.
 */

/** What a face is made of. The numbers are what the shader goes by. */
export const STUFF = {
  plain: 0, windows: 1, tile: 2, glass: 3, stone: 4, wood: 5, metal: 6, leaves: 7,
  lamp: 8, water: 9, brick: 10, lattice: 11, skin: 12, ground: 13, screen: 14, thatch: 15, rock: 16, room: 17, cloth: 18, turf: 19,
} as const;
export type Stuff = keyof typeof STUFF;

export type P2 = [number, number];
export type P3 = [number, number, number];
/** How wide and how high one window is on its wall, and one pane of a wall of glass: see materials.ts. */
const BAYS: Partial<Record<number, P2>> = { [STUFF.windows]: [0.125, 0.165], [STUFF.glass]: [0.1, 0.13] };
export const TAU = Math.PI * 2;
export const vec = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Does something at even steps round a circle. */
export const around = (count: number, place: (x: number, z: number, angle: number, i: number) => unknown, start = 0) => {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * TAU + start;
    place(Math.cos(angle), Math.sin(angle), angle, i);
  }
};
/** Does something at each corner of a rectangle. */
export const corners = (x: number, z: number, place: (x: number, z: number, i: number) => unknown) =>
  ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).forEach(([sx, sz], i) => place(sx * x, sz * z, i));

const parsed = new Map<string, P3>();
const rgb = (hex: string): P3 => {
  let known = parsed.get(hex);
  if (!known) {
    const value = parseInt(hex.slice(1), 16);
    known = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
    parsed.set(hex, known);
  }
  return known;
};

/** An outline of a regular shape, corner first or side first. */
export const ring = (sides: number, radius: number, turn = Math.PI / sides, squash = 1): P2[] =>
  Array.from({ length: sides }, (_, i) => {
    const angle = (i / sides) * TAU + turn;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius * squash];
  });
export const rect = (w: number, d: number): P2[] => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
/** A rectangle with rounded corners. */
export const soft = (w: number, d: number, r: number, steps = 4): P2[] => {
  const out: P2[] = [];
  ([[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]] as const).forEach(([sx, sz, quarter]) => {
    for (let i = 0; i <= steps; i += 1) {
      const angle = ((quarter + i / steps) * Math.PI) / 2;
      out.push([sx * (w / 2 - r) + Math.cos(angle) * r, sz * (d / 2 - r) + Math.sin(angle) * r]);
    }
  });
  return out;
};

export interface RoofOptions {
  /** How long the ridge is; none for a roof that comes to a point. */
  ridge?: number;
  /** A gable on top of the slopes at the ends, as on most East Asian halls; or straight gables; or slopes all round. */
  ends?: 'half' | 'gable' | 'hip';
  /** How far the corners sweep up. */
  sweep?: number;
  /** 0 is a straight slope; 1 sags the way old temple roofs do. */
  sag?: number;
  tile?: string;
  under?: string;
  ridgeTone?: string;
  gable?: string;
  /** Ornaments at the ends of the ridge. */
  horns?: string | false;
  stuff?: Stuff;
}

export class Kit {
  private points: number[] = [];
  private normals: number[] = [];
  private flat: number[] = [];
  private paints: number[] = [];
  private marks: number[] = [];
  private stuff = 0;
  private tone: P3 = [240, 236, 232];
  private matrix = new Matrix4();
  private turned = new Matrix3();
  private readonly spot = new Vector3();

  /** How large one step is here, inside what is drawn smaller or larger. */
  get size() {
    return Math.cbrt(Math.abs(this.matrix.determinant()));
  }

  /** Ends one part of the model and starts the next: the shape remembers where, for what is put up part by part. */
  mark() {
    this.marks.push(this.points.length / 3);
    return this;
  }

  /** What everything after this is made of. */
  use(stuff: Stuff, tone?: string) {
    this.stuff = STUFF[stuff];
    if (tone) this.tone = rgb(tone);
    return this;
  }

  /** Draws something moved, turned against the clock and scaled. */
  at(x: number, y: number, z: number, turn: number, scale: number | P3, draw: (kit: this) => unknown) {
    const size = typeof scale === 'number' ? vec(scale, scale, scale) : vec(...scale);
    return this.under(new Matrix4().compose(vec(x, y, z), new Quaternion().setFromEuler(new Euler(0, turn, 0)), size), draw);
  }

  /** The same, leaning: turned about any axis. */
  lean(x: number, y: number, z: number, [rx, ry, rz]: P3, scale: number, draw: (kit: this) => unknown) {
    return this.under(new Matrix4().compose(vec(x, y, z), new Quaternion().setFromEuler(new Euler(rx, ry, rz)), vec(scale, scale, scale)), draw);
  }

  private under(inner: Matrix4, draw: (kit: this) => unknown) {
    const [matrix, stuff, tone] = [this.matrix, this.stuff, this.tone];
    this.matrix = matrix.clone().multiply(inner);
    this.turned.getNormalMatrix(this.matrix);
    draw(this);
    this.matrix = matrix;
    this.turned.getNormalMatrix(matrix);
    this.stuff = stuff;
    this.tone = tone;
    return this;
  }

  private point(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, tone = this.tone) {
    const { spot } = this;
    spot.set(x, y, z).applyMatrix4(this.matrix);
    this.points.push(spot.x, spot.y, spot.z);
    spot.set(nx, ny, nz).applyMatrix3(this.turned).normalize();
    this.normals.push(spot.x, spot.y, spot.z);
    this.flat.push(u, v);
    this.paints.push(tone[0], tone[1], tone[2], this.stuff);
  }

  /** A flat face with three or more corners, seen from the side they run against the clock. */
  face(spots: P3[]) {
    const [a, b, c] = spots;
    const normal = vec(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(vec(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize();
    const { x, y, z } = normal;
    const level = Math.hypot(x, z);
    // Across and up the face, so that courses and floors run level.
    const [ax, az] = level < 0.02 ? [1, 0] : [z / level, -x / level];
    const up: P3 = level < 0.02 ? [0, 0, -1] : [-y * az * 0 - (x / level) * y, level, -(z / level) * y];
    const flat = spots.map(([px, py, pz]): P2 => [px * ax + pz * az, px * up[0] + py * up[1] + pz * up[2]]);
    this.fit(flat);
    for (let i = 2; i < spots.length; i += 1) for (const each of [0, i - 1, i]) this.point(...spots[each], x, y, z, ...flat[each]);
    return this;
  }
  /** Whole windows and panes on every wall, none cut by a corner; what is too narrow for one has none. */
  private fit(flat: P2[]) {
    const bay = BAYS[this.stuff];
    if (!bay) return;
    for (const axis of [0, 1] as const) {
      const from = Math.min(...flat.map((at) => at[axis]));
      const long = Math.max(...flat.map((at) => at[axis])) - from;
      const share = long < bay[axis] * 0.7 ? 0 : (Math.round(long / bay[axis]) * bay[axis]) / long;
      flat.forEach((at) => { at[axis] = (at[axis] - from) * share; });
    }
  }

  /** A curved surface: `spot` gives each point of a grid, across and up. Its normals are worked out. */
  sheet(across: number, up: number, spot: (s: number, t: number) => P3, plan?: (s: number, t: number, at: P3) => P2, isFlipped = false) {
    const row = across + 1;
    const grid = Array.from({ length: row * (up + 1) }, (_, i) => spot((i % row) / across, Math.floor(i / row) / up));
    const flat = grid.map((at, i): P2 => plan?.((i % row) / across, Math.floor(i / row) / up, at) ?? [at[0], at[1]]);
    const wrapped = Math.hypot(...grid[0].map((value, i) => value - grid[across][i])) < 1e-4;
    const normals = grid.map((_, i) => {
      const [s, t] = [i % row, Math.floor(i / row)];
      const left = grid[t * row + (s > 0 ? s - 1 : wrapped ? across - 1 : s)];
      const right = grid[t * row + (s < across ? s + 1 : wrapped ? 1 : s)];
      const below = grid[Math.max(0, t - 1) * row + s];
      const above = grid[Math.min(up, t + 1) * row + s];
      const normal = vec(right[0] - left[0], right[1] - left[1], right[2] - left[2]).cross(vec(above[0] - below[0], above[1] - below[1], above[2] - below[2]));
      return normal.lengthSq() > 1e-14 ? normal.normalize() : null;
    });
    const put = (i: number, like: Vector3 | null) => {
      const normal = normals[i] ?? like ?? vec(0, 1, 0);
      const way = isFlipped ? -1 : 1;
      this.point(...grid[i], normal.x * way, normal.y * way, normal.z * way, ...flat[i]);
    };
    for (let t = 0; t < up; t += 1) {
      for (let s = 0; s < across; s += 1) {
        const [a, b, c, d] = [t * row + s, t * row + s + 1, (t + 1) * row + s + 1, (t + 1) * row + s];
        const like = normals[a] ?? normals[c] ?? normals[b] ?? normals[d];
        const same = (i: number, j: number) => Math.abs(grid[i][0] - grid[j][0]) + Math.abs(grid[i][1] - grid[j][1]) + Math.abs(grid[i][2] - grid[j][2]) < 1e-6;
        if (!same(a, b) && !same(b, c)) (isFlipped ? [a, c, b] : [a, b, c]).forEach((i) => put(i, like));
        if (!same(a, d) && !same(d, c)) (isFlipped ? [a, d, c] : [a, c, d]).forEach((i) => put(i, like));
      }
    }
    return this;
  }

  /** Any ready mesh, in the colour in hand or in colours of its own. */
  mesh(shape: BufferGeometry, toneAt?: (x: number, y: number, z: number) => string) {
    const [position, normal, index] = [shape.attributes.position, shape.attributes.normal, shape.index];
    const count = index?.count ?? position.count;
    for (let i = 0; i < count; i += 1) {
      const at = index ? index.getX(i) : i;
      const [x, y, z] = [position.getX(at), position.getY(at), position.getZ(at)];
      this.point(x, y, z, normal.getX(at), normal.getY(at), normal.getZ(at), x + z, y, toneAt ? rgb(toneAt(x, y, z)) : undefined);
    }
    return this;
  }

  /* ---------- Plain shapes ---------- */

  block(x: number, y: number, z: number, w: number, h: number, d: number, turn = 0): this {
    if (turn) return this.at(x, y, z, turn, 1, (k) => k.block(0, 0, 0, w, h, d));
    return this.stack([[rect(w, d), y], [rect(w, d), y + h]], x, z);
  }

  /** Outlines one above the other, joined up: towers that taper, step or twist. Closed at both ends. */
  stack(levels: [outline: P2[], y: number][], x = 0, z = 0, isSmooth = false, isOpen = false) {
    const place = ([px, pz]: P2, y: number): P3 => [px + x, y, pz + z];
    for (let i = 1; i < levels.length; i += 1) {
      const [[low, y0], [high, y1]] = [levels[i - 1], levels[i]];
      const count = low.length;
      const normalAt = (corner: number) => {
        const [before, after] = [low[(corner + count - 1) % count], low[(corner + 1) % count]];
        const [dx, dz] = [after[0] - before[0], after[1] - before[1]];
        const shrink = (Math.hypot(...low[corner]) - Math.hypot(...high[corner])) / (Math.abs(y1 - y0) || 1);
        return vec(dz, Math.hypot(dx, dz) * Math.max(-4, Math.min(4, shrink)), -dx).normalize();
      };
      let along = 0;
      for (let corner = 0; corner < count; corner += 1) {
        const next = (corner + 1) % count;
        const width = Math.hypot(low[next][0] - low[corner][0], low[next][1] - low[corner][1]);
        const spots: P3[] = [place(low[next], y0), place(low[corner], y0), place(high[corner], y1), place(high[next], y1)];
        if (isSmooth) {
          const [a, b] = [normalAt(next), normalAt(corner)];
          const put = (which: number, normal: Vector3, u: number, v: number) => this.point(...spots[which], normal.x, normal.y, normal.z, u, v);
          const quad: [number, Vector3, number, number][] = [[0, a, along + width, y0], [1, b, along, y0], [2, b, along, y1], [3, a, along + width, y1]];
          for (const each of [0, 1, 2, 0, 2, 3]) put(...quad[each]);
        } else if (Math.hypot(high[next][0] - high[corner][0], high[next][1] - high[corner][1]) < 1e-5) this.face(spots.slice(0, 3));
        else if (width < 1e-5) this.face([spots[0], spots[2], spots[3]]);
        else this.face(spots);
        along += width;
      }
    }
    return isOpen ? this : this.lid(levels[levels.length - 1][0], levels[levels.length - 1][1], x, z).lid(levels[0][0], levels[0][1], x, z, true);
  }

  /** A flat top, or underside, in any outline. */
  lid(outline: P2[], y: number, x = 0, z = 0, isUnder = false) {
    if (outline.every(([px, pz]) => Math.hypot(px, pz) < 1e-4)) return this;
    const flat = outline.map(([px, pz]) => new Vector2(px, pz));
    const turnsBack = ShapeUtils.area(flat) < 0;
    for (const [a, b, c] of ShapeUtils.triangulateShape(flat, [])) {
      for (const i of turnsBack === isUnder ? [a, c, b] : [a, b, c]) this.point(outline[i][0] + x, y, outline[i][1] + z, 0, isUnder ? -1 : 1, 0, outline[i][0], outline[i][1]);
    }
    return this;
  }

  /** An outline standing up, facing z, with this much depth: walls with arches, signs, gables. */
  slab(outline: P2[], depth: number, holes: P2[][] = []) {
    const flat = (points: P2[]) => points.map(([px, py]) => new Vector2(px, py));
    const [outer, inner] = [flat(outline), holes.map(flat)];
    if (ShapeUtils.area(outer) < 0) outer.reverse();
    inner.forEach((hole) => { if (ShapeUtils.area(hole) > 0) hole.reverse(); });
    const all = [outer, ...inner].flat();
    for (const face of ShapeUtils.triangulateShape(outer, inner)) {
      for (const i of face) this.point(all[i].x, all[i].y, depth / 2, 0, 0, 1, all[i].x, all[i].y);
      for (const i of [face[0], face[2], face[1]]) this.point(all[i].x, all[i].y, -depth / 2, 0, 0, -1, all[i].x, all[i].y);
    }
    for (const line of [outer, ...inner]) {
      line.forEach((a, i) => {
        const b = line[(i + 1) % line.length];
        this.face([[a.x, a.y, -depth / 2], [b.x, b.y, -depth / 2], [b.x, b.y, depth / 2], [a.x, a.y, depth / 2]]);
      });
    }
    return this;
  }

  /** A shape turned on a lathe: how wide it is at each height. */
  lathe(x: number, z: number, profile: [radius: number, y: number][], sides = 24) {
    let up = 0;
    const lengths = profile.map(([r, y], i) => { up += i ? Math.hypot(r - profile[i - 1][0], y - profile[i - 1][1]) : 0; return up; });
    const bay = BAYS[this.stuff]?.[0];
    const widest = Math.max(...profile.map(([r]) => r));
    const wide = bay ? (Math.max(1, Math.round((widest * TAU) / bay)) * bay) / TAU : widest;
    // Sharp where the outline turns sharply, smooth elsewhere.
    let start = 0;
    const turnAt = (i: number) => {
      const [a, b, c] = [profile[i - 1], profile[i], profile[i + 1]];
      return Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])));
    };
    for (let i = 1; i < profile.length; i += 1) {
      if (i < profile.length - 1 && turnAt(i) < 0.62) continue;
      const [from, count] = [start, i - start];
      this.sheet(sides, count, (s, t) => {
        const [r, y] = profile[from + Math.round(t * count)];
        const angle = -s * TAU;
        return [x + Math.cos(angle) * r, y, z + Math.sin(angle) * r];
      }, (s, t) => [s * TAU * wide, lengths[from + Math.round(t * count)]]);
      start = i;
    }
    const [bottom, top] = [profile[0], profile[profile.length - 1]];
    if (top[0] > 0.001) this.lid(ring(sides, top[0], 0), top[1], x, z);
    if (bottom[0] > 0.001) this.lid(ring(sides, bottom[0], 0), bottom[1], x, z, true);
    return this;
  }

  round(x: number, y: number, z: number, top: number, bottom: number, height: number, sides = 20) {
    if (sides <= 8) return this.stack([[ring(sides, bottom), y], [ring(sides, top), y + height]], x, z);
    return this.lathe(x, z, [[bottom, y], [top, y + height]], sides);
  }

  ball(x: number, y: number, z: number, w: number, h = w, d = w, detail = 14) {
    return this.sheet(detail, Math.round(detail * 0.6), (s, t) => {
      const [angle, tilt] = [-s * TAU, (t - 0.5) * Math.PI];
      return [x + Math.cos(angle) * Math.cos(tilt) * w, y + Math.sin(tilt) * h, z + Math.sin(angle) * Math.cos(tilt) * d];
    }, (s, t) => [s * TAU * w, t * Math.PI * h]);
  }

  /** The upper part of a ball, on a wall or on the ground. `point` draws its top up, as on an onion. */
  dome(x: number, y: number, z: number, radius: number, height = radius, point = 0, sides = 28) {
    const steps = 12;
    return this.lathe(x, z, Array.from({ length: steps + 1 }, (_, i): [number, number] => {
      const angle = ((i / steps) * Math.PI) / 2;
      const belly = point * 0.32 * Math.sin((i / steps) * Math.PI) * (1 - i / steps);
      return [Math.max(0, radius * (Math.cos(angle) + belly)), y + height * (Math.sin(angle) + point * (i / steps) ** 5 * 0.42)];
    }), sides);
  }

  /** A straight bar with square ends. */
  beam(from: Vector3, to: Vector3, thickness: number, wide = thickness) {
    const along = to.clone().sub(from);
    const length = along.length();
    if (length < 1e-5) return this;
    return this.under(new Matrix4().compose(from, new Quaternion().setFromUnitVectors(vec(0, 1, 0), along.normalize()), vec(1, 1, 1)), (k) =>
      k.stack([[rect(wide, thickness), 0], [rect(wide, thickness), length]]));
  }

  /** A pipe along a line. It can grow thinner or thicker on the way. */
  tube(line: Vector3[], radius: number | ((t: number) => number), sides = 8, isClosed = false) {
    const count = line.length;
    if (count < 2) return this;
    const wide = (i: number) => (typeof radius === 'number' ? radius : radius(i / (count - 1)));
    let side = vec(0, 0, 0);
    const rings = line.map((at, i) => {
      const before = line[isClosed ? (i + count - 2) % (count - 1) : Math.max(0, i - 1)];
      const after = line[isClosed ? (i + 1) % (count - 1 || 1) : Math.min(count - 1, i + 1)];
      const ahead = after.clone().sub(before).normalize();
      // Carried along from one ring to the next, so the pipe does not twist.
      side = side.lengthSq() ? side.addScaledVector(ahead, -side.dot(ahead)).normalize() : (Math.abs(ahead.y) > 0.9 ? vec(1, 0, 0) : vec(0, 1, 0)).cross(ahead).normalize();
      const up = ahead.clone().cross(side);
      return { at, side: side.clone(), up, r: wide(i) };
    });
    let along = 0;
    const lengths = line.map((at, i) => { along += i ? at.distanceTo(line[i - 1]) : 0; return along; });
    return this.sheet(sides, count - 1, (s, t) => {
      const { at, side: a, up: b, r } = rings[Math.round(t * (count - 1))];
      const angle = s * TAU;
      const [cos, sin] = [Math.cos(angle) * r, Math.sin(angle) * r];
      return [at.x + a.x * cos + b.x * sin, at.y + a.y * cos + b.y * sin, at.z + a.z * cos + b.z * sin];
    }, (s, t) => [s * TAU * rings[0].r, lengths[Math.round(t * (count - 1))]]);
  }

  /** A ring standing up, facing z. */
  hoop(x: number, y: number, z: number, radius: number, thickness: number, squash = 1, steps = 40) {
    return this.tube(Array.from({ length: steps + 1 }, (_, i) => vec(x + Math.cos((i / steps) * TAU) * radius, y + Math.sin((i / steps) * TAU) * radius * squash, z)), thickness, 6, true);
  }

  /** A cable hanging between two points; a negative sag throws it up, like a jet of water. */
  cable(from: Vector3, to: Vector3, sag: number, thickness: number, steps = 14) {
    return this.tube(Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      const at = from.clone().lerp(to, t);
      at.y -= 4 * t * (1 - t) * sag;
      return at;
    }), thickness, 5);
  }

  /** A clump of leaves or a rock: a ball with an uneven surface. */
  lump(x: number, y: number, z: number, w: number, h: number, d: number, rough = 0.18, seed = 0, detail = 2) {
    const shape = new IcosahedronGeometry(1, detail);
    const position = shape.attributes.position;
    const at = vec(0, 0, 0);
    for (let i = 0; i < position.count; i += 1) {
      at.fromBufferAttribute(position, i);
      const wave = Math.sin(at.x * 4.1 + seed * 1.7) * Math.sin(at.y * 3.7 + seed * 2.3) * Math.sin(at.z * 4.3 + seed) + 0.5 * Math.sin(at.x * 9.1 + seed * 3.1) * Math.sin(at.z * 8.3 + at.y * 6.1 + seed);
      at.multiplyScalar(1 + wave * rough);
      position.setXYZ(i, x + at.x * w, y + at.y * h, z + at.z * d);
    }
    shape.computeVertexNormals();
    this.mesh(smoothed(shape));
    shape.dispose();
    return this;
  }

  /* ---------- Roofs ---------- */

  /** A straight pitched roof with its ridge along x, and thickness at the edges. */
  gable(x: number, y: number, z: number, w: number, h: number, d: number, wall?: string) {
    return this.at(x, y, z, 0, 1, (k) => {
      const thick = Math.min(0.05, h * 0.16);
      for (const side of [1, -1]) {
        const [zEave, zTop] = [(d / 2) * side, 0];
        const top: P3[] = [[-w / 2, thick, zEave], [w / 2, thick, zEave], [w / 2, h + thick, zTop], [-w / 2, h + thick, zTop]];
        const edge: P3[] = [[-w / 2, 0, zEave], [w / 2, 0, zEave], [w / 2, thick, zEave], [-w / 2, thick, zEave]];
        const under: P3[] = [[-w / 2, 0, zEave], [-w / 2, h, 0], [w / 2, h, 0], [w / 2, 0, zEave]];
        for (const each of [top, edge, under]) k.face(side > 0 ? each : [...each].reverse());
        for (const end of [1, -1]) {
          const cap: P3[] = [[(w / 2) * end, 0, zEave], [(w / 2) * end, h, 0], [(w / 2) * end, h + thick, 0], [(w / 2) * end, thick, zEave]];
          k.face(end * side < 0 ? cap : [...cap].reverse());
        }
      }
      if (wall) {
        k.use('plain', wall);
        for (const end of [1, -1]) {
          const inset = (w / 2) * 0.93 * end;
          const triangle: P3[] = [[inset, 0, (d / 2) * 0.86], [inset, 0, (-d / 2) * 0.86], [inset, h * 0.88, 0]];
          k.face(end > 0 ? triangle : [...triangle].reverse());
        }
      }
    });
  }

  hip(x: number, y: number, z: number, w: number, h: number, d: number, ridge = Math.max(0, w - d)) {
    const [half, deep, top] = [w / 2, d / 2, ridge / 2];
    return this.at(x, y, z, 0, 1, (k) => {
      k.face([[-half, 0, deep], [half, 0, deep], [top, h, 0], [-top, h, 0]].filter((spot, i, all) => !i || Math.hypot(spot[0] - all[i - 1][0], spot[1] - all[i - 1][1]) > 1e-4) as P3[]);
      k.face([[half, 0, -deep], [-half, 0, -deep], [-top, h, 0], [top, h, 0]].filter((spot, i, all) => !i || Math.hypot(spot[0] - all[i - 1][0], spot[1] - all[i - 1][1]) > 1e-4) as P3[]);
      k.face([[half, 0, deep], [half, 0, -deep], [top, h, 0]]).face([[-half, 0, -deep], [-half, 0, deep], [-top, h, 0]]);
      k.lid(rect(w, d), 0, 0, 0, true);
    });
  }

  /** A swept roof of an East Asian hall: sagging slopes, corners that rise, ridges and ornaments. */
  swept(x: number, y: number, z: number, w: number, h: number, d: number, options: RoofOptions = {}) {
    const { ends = 'half', sweep = 0.16, sag = 0.62, tile = '#4d5660', under = '#7c4a3c', ridgeTone = '#5c646c', horns = ridgeTone, gable = '#e9e2d6', stuff = 'tile' } = options;
    const ridge = options.ridge ?? Math.max(0, w - d * (ends === 'hip' ? 0.95 : 0.72));
    const [half, deep, top] = [w / 2, d / 2, ridge / 2];
    /** Up to here the ends slope; above it there is a gable. */
    const turn = ends === 'half' ? 0.46 : ends === 'gable' ? 0 : 1;
    const rise = (t: number) => h * (t * (1 - sag * 0.55) + t * t * sag * 0.55);
    const lift = (s: number, t: number) => sweep * Math.abs(s) ** 4 * (1 - t) ** 2;
    const wide = (t: number) => (turn === 0 ? half : t < turn ? mix(half, top, t / turn) : top) + (turn === 1 ? 0 : 0.001);
    const [across, up] = [12, 6];
    return this.at(x, y, z, 0, 1, (k) => {
      const long = (side: number, drop: number, s: number, t: number): P3 => {
        const a = s * 2 - 1;
        const out = 1 + 0.05 * Math.abs(a) ** 6 * (1 - t) ** 2 * (sweep / 0.16);
        return [a * wide(t) * out, rise(t) + (turn === 0 ? sweep * 0.35 * Math.abs(a) ** 4 : lift(a, t)) - drop, side * deep * (1 - t) * out];
      };
      const short = (side: number, drop: number, s: number, t: number): P3 => {
        const a = s * 2 - 1;
        const at = t * turn;
        const out = 1 + 0.05 * Math.abs(a) ** 6 * (1 - at) ** 2 * (sweep / 0.16);
        return [side * wide(at) * out, rise(at) + lift(a, at) - drop, a * deep * (1 - at) * out];
      };
      const slope = (t: number) => t * Math.hypot(deep, h);
      const thick = 0.045;
      k.use(stuff, tile);
      for (const side of [1, -1]) {
        k.sheet(across, up, (s, t) => long(side, 0, s, t), (_, t, at) => [at[0], slope(t)], side < 0);
        if (turn > 0) k.sheet(across, turn === 1 ? up : 3, (s, t) => short(side, 0, s, t), (_, t, at) => [at[2], slope(t * turn)], side > 0);
      }
      k.use('wood', under);
      for (const side of [1, -1]) {
        k.sheet(across, 1, (s, t) => long(side, t ? 0 : thick, s, 0), undefined, side < 0);
        k.sheet(across, 3, (s, t) => long(side, thick, s, t * 0.55), undefined, side > 0);
        if (turn > 0) {
          k.sheet(across, 1, (s, t) => short(side, t ? 0 : thick, s, 0), undefined, side > 0);
          k.sheet(across, 3, (s, t) => short(side, thick, s, t * Math.min(1, 0.55 / turn)), undefined, side < 0);
        }
      }
      if (turn < 1) {
        k.use('plain', gable);
        for (const side of [1, -1]) {
          const at = (turn ? top : half) * side * (turn ? 0.94 : 0.95);
          const low = turn;
          const triangle: P3[] = [[at, rise(low), deep * (1 - low) * 0.96], [at, rise(low), -deep * (1 - low) * 0.96], [at, rise(mix(low, 1, 0.5)), -deep * (1 - mix(low, 1, 0.5)) * 0.9], [at, h * 0.97, 0], [at, rise(mix(low, 1, 0.5)), deep * (1 - mix(low, 1, 0.5)) * 0.9]];
          k.face(side > 0 ? triangle : [...triangle].reverse());
        }
      }
      // Ridges: along the top, down the gables, and out to the corners.
      const line = Math.max(0.016, Math.min(0.036, w * 0.015));
      k.use('plain', ridgeTone);
      const run = (from: number, to: number, spot: (t: number) => P3) => k.tube(Array.from({ length: 7 }, (_, i) => vec(...spot(mix(from, to, i / 6)))), line, 5);
      if (ridge > 0.02) k.block(0, h - line * 0.4, 0, (turn === 0 ? w : ridge) + line * 2, line * 3.2, line * 2.4);
      corners(1, 1, (sx, sz) => {
        if (turn > 0) run(0, turn, (t) => { const [px, py, pz] = long(sz, 0, sx > 0 ? 1 : 0, t); return [px, py + line * 0.5, pz]; });
        if (turn < 1) run(turn, 1, (t) => { const [px, py, pz] = long(sz, 0, sx > 0 ? 1 : 0, t); return [px * 0.985, py + line * 0.5, pz]; });
      });
      if (horns && ridge > 0.02) {
        k.use('metal', horns);
        for (const side of [1, -1]) k.tube([[0, 0.02], [0.05, 0.1], [0.02, 0.17], [-0.05, 0.19]].map(([dx, dy]) => vec(side * ((turn === 0 ? half : top) + dx * 0.5), h + dy * Math.min(1, w * 0.5), 0)), (t) => line * (1.7 - t * 1.2), 6);
      } else if (horns) k.use('metal', horns).lathe(0, 0, [[0.05, h - 0.02], [0.03, h + 0.04], [0.055, h + 0.09], [0.02, h + 0.14], [0.03, h + 0.18], [0, h + 0.26]].map(([r, py]) => [r * Math.min(1.2, w * 0.7), h + (py - h) * Math.min(1.3, w * 0.8)]), 10);
    });
  }

  /** A swept roof on six, eight or any number of sides, up to a point or to the floor above. */
  canopy(x: number, y: number, z: number, sides: number, radius: number, h: number, inner = 0, options: RoofOptions = {}) {
    const { sweep = 0.14, sag = 0.62, tile = '#4d5660', under = '#7c4a3c', ridgeTone = '#5c646c', stuff = 'tile' } = options;
    const rise = (t: number) => h * (t * (1 - sag * 0.55) + t * t * sag * 0.55);
    const start = Math.PI / sides;
    const corner = (i: number, r: number): P2 => [Math.cos((i / sides) * TAU + start) * r, Math.sin((i / sides) * TAU + start) * r];
    const [across, up] = [sides > 12 ? 2 : 8, 5];
    return this.at(x, y, z, 0, 1, (k) => {
      for (let i = 0; i < sides; i += 1) {
        const spot = (drop: number, s: number, t: number): P3 => {
          const r = mix(radius, inner, t);
          const [a, b] = [corner(i + 1, r), corner(i, r)];
          const bend = Math.abs(s * 2 - 1);
          const out = 1 + 0.05 * bend ** 6 * (1 - t) ** 2 * (sweep / 0.14);
          return [mix(a[0], b[0], s) * out, rise(t) + (sides > 12 ? 0 : sweep * bend ** 4 * (1 - t) ** 2) - drop, mix(a[1], b[1], s) * out];
        };
        const width = 2 * radius * Math.sin(Math.PI / sides);
        k.use(stuff, tile).sheet(across, up, (s, t) => spot(0, s, t), (s, t) => [(s - 0.5) * width * mix(1, inner / radius, t) + i * width, t * Math.hypot(radius - inner, h)]);
        k.use('wood', under).sheet(across, 1, (s, t) => spot(t ? 0 : 0.04, s, 0)).sheet(across, 2, (s, t) => spot(0.04, s, t * 0.6), undefined, true);
        if (sides <= 12) k.use('plain', ridgeTone).tube(Array.from({ length: 6 }, (_, step) => { const [px, py, pz] = spot(0, 1, step / 5); return vec(px, py + 0.01, pz); }), Math.min(0.026, radius * 0.03), 5);
      }
    });
  }

  build() {
    const { points, normals, flat, paints } = this;
    const all = points.length / 3;
    // Corners that are the same in every way are kept once: less than half as much to hold and to draw.
    const marks = new Int32Array(all * 7);
    for (let i = 0; i < all; i += 1) {
      const at = i * 7;
      for (let part = 0; part < 3; part += 1) marks[at + part] = Math.round(points[i * 3 + part] * 8192);
      marks[at + 3] = Math.round(flat[i * 2] * 4096);
      marks[at + 4] = Math.round(flat[i * 2 + 1] * 4096);
      marks[at + 5] = ((Math.round(normals[i * 3] * 127) & 255) << 16) | ((Math.round(normals[i * 3 + 1] * 127) & 255) << 8) | (Math.round(normals[i * 3 + 2] * 127) & 255);
      marks[at + 6] = (paints[i * 4] << 24) | (paints[i * 4 + 1] << 16) | (paints[i * 4 + 2] << 8) | paints[i * 4 + 3];
    }
    const slots = 2 ** Math.ceil(Math.log2(all * 2 + 2));
    const table = new Int32Array(slots).fill(-1);
    const from: number[] = [];
    const order = new Uint32Array(all);
    for (let i = 0; i < all; i += 1) {
      let hash = 17;
      for (let part = 0; part < 7; part += 1) hash = Math.imul(hash ^ marks[i * 7 + part], 0x5bd1e995) ^ (hash >>> 13);
      let slot = (hash >>> 0) & (slots - 1);
      for (;;) {
        const known = table[slot];
        if (known < 0) {
          table[slot] = from.length;
          order[i] = from.length;
          from.push(i);
          break;
        }
        const other = from[known] * 7;
        let part = 0;
        while (part < 7 && marks[other + part] === marks[i * 7 + part]) part += 1;
        if (part === 7) {
          order[i] = known;
          break;
        }
        slot = (slot + 1) & (slots - 1);
      }
    }
    const [position, normal, uv, paint] = [new Float32Array(from.length * 3), new Int8Array(from.length * 4), new Float32Array(from.length * 2), new Uint8Array(from.length * 4)];
    from.forEach((i, to) => {
      for (let part = 0; part < 3; part += 1) {
        position[to * 3 + part] = points[i * 3 + part];
        normal[to * 4 + part] = Math.round(normals[i * 3 + part] * 127);
      }
      for (let part = 0; part < 2; part += 1) uv[to * 2 + part] = flat[i * 2 + part];
      for (let part = 0; part < 4; part += 1) paint[to * 4 + part] = paints[i * 4 + part];
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(position, 3));
    geometry.setAttribute('normal', new BufferAttribute(normal, 4, true));
    geometry.setAttribute('uv', new BufferAttribute(uv, 2));
    geometry.setAttribute('paint', new BufferAttribute(paint, 4));
    geometry.setIndex(new BufferAttribute(from.length < 65536 ? new Uint16Array(order) : order, 1));
    if (this.marks.length) geometry.userData.marks = [...this.marks];
    return geometry;
  }
}

/** Shares the normals of points in the same place, which three's icosahedron leaves flat. */
const smoothed = (shape: BufferGeometry) => {
  const [position, normal] = [shape.attributes.position, shape.attributes.normal];
  const sums = new Map<string, Vector3>();
  const keys = Array.from({ length: position.count }, (_, i) => `${position.getX(i).toFixed(4)} ${position.getY(i).toFixed(4)} ${position.getZ(i).toFixed(4)}`);
  keys.forEach((key, i) => {
    const sum = sums.get(key) ?? vec(0, 0, 0);
    sums.set(key, sum.add(vec(normal.getX(i), normal.getY(i), normal.getZ(i))));
  });
  sums.forEach((sum) => sum.normalize());
  keys.forEach((key, i) => { const { x, y, z } = sums.get(key) as Vector3; normal.setXYZ(i, x, y, z); });
  return shape;
};

export type Builder = (kit: Kit) => unknown;
