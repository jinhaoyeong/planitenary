import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { P3 } from './kit';

/**
 * Sculpting: figures are described as soft shapes melted together, and the
 * surface where they end is turned into a mesh. A statue comes out with
 * shoulders and folds instead of a pile of balls.
 */

/** `Math.hypot` guards against numbers far larger than any here, and takes many times as long for it. */
const far3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);

/** How far a point is from the surface; less than nothing inside. */
export type Solid = (x: number, y: number, z: number) => number;

export const orb = (cx: number, cy: number, cz: number, rx: number, ry = rx, rz = rx): Solid => {
  const least = Math.min(rx, ry, rz);
  return (x, y, z) => (far3((x - cx) / rx, (y - cy) / ry, (z - cz) / rz) - 1) * least;
};
/** A limb: thick at one end, thinner at the other. */
export const limb = (a: P3, b: P3, ra: number, rb = ra): Solid => {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const length = dx * dx + dy * dy + dz * dz || 1;
  return (x, y, z) => {
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / length));
    return far3(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - (ra + (rb - ra) * t);
  };
};
export const slabOf = (cx: number, cy: number, cz: number, w: number, h: number, d: number, soft = 0.04): Solid => (x, y, z) => {
  const [qx, qy, qz] = [Math.abs(x - cx) - w / 2 + soft, Math.abs(y - cy) - h / 2 + soft, Math.abs(z - cz) - d / 2 + soft];
  return far3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - soft;
};
/** Melts shapes together; `melt` is how far round each other they flow. */
export const melted = (melt: number, ...solids: Solid[]): Solid => (x, y, z) => {
  let nearest = Infinity;
  for (const solid of solids) {
    const next = solid(x, y, z);
    if (nearest === Infinity) { nearest = next; continue; }
    const h = Math.max(0, melt - Math.abs(nearest - next)) / melt;
    nearest = Math.min(nearest, next) - h * h * melt * 0.25;
  }
  return nearest;
};
export const without = (solid: Solid, hole: Solid, melt = 0.02): Solid => (x, y, z) => {
  const [a, b] = [solid(x, y, z), -hole(x, y, z)];
  const h = Math.max(0, melt - Math.abs(a - b)) / melt;
  return Math.max(a, b) + h * h * melt * 0.25;
};
/** The same on both sides. */
export const mirrored = (solid: Solid): Solid => (x, y, z) => solid(Math.abs(x), y, z);
/** Folds, ridges or roughness on the surface. */
export const textured = (solid: Solid, bump: Solid): Solid => (x, y, z) => solid(x, y, z) + bump(x, y, z);

/** How many points a side are looked at together at first; and how far a corner is from the middle for each half side, with room for rough solids, far steeper than a true distance. */
const [LUMP, REACH] = [16, Math.sqrt(3) * 2.8];

/** Turns a solid into a smooth mesh: one point in every cell the surface passes through. */
export const sculpt = (solid: Solid, [x0, y0, z0]: P3, [x1, y1, z1]: P3, cell: number): BufferGeometry => {
  const [nx, ny, nz] = [Math.ceil((x1 - x0) / cell) + 1, Math.ceil((y1 - y0) / cell) + 1, Math.ceil((z1 - z0) / cell) + 1];
  const field = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  // Most of the block is thin air or solid stone. Where the middle of a lump is further from the surface than its corners can reach, all of it is on that side; else its eight parts are looked at.
  const fill = (i: number, j: number, k: number, size: number) => {
    if (i >= nx || j >= ny || k >= nz) return;
    const half = (size - 1) / 2;
    const middle = solid(x0 + (i + half) * cell, y0 + (j + half) * cell, z0 + (k + half) * cell);
    if (size === 1) field[at(i, j, k)] = middle;
    else if (Math.abs(middle) > half * REACH * cell) {
      const [toX, toY, toZ] = [Math.min(nx, i + size), Math.min(ny, j + size), Math.min(nz, k + size)];
      for (let c = k; c < toZ; c += 1) for (let b = j; b < toY; b += 1) for (let a = i; a < toX; a += 1) field[at(a, b, c)] = middle;
    } else {
      const next = size / 2;
      for (let part = 0; part < 8; part += 1) fill(i + (part & 1) * next, j + ((part >> 1) & 1) * next, k + (part >> 2) * next, next);
    }
  };
  for (let k = 0; k < nz; k += LUMP) for (let j = 0; j < ny; j += LUMP) for (let i = 0; i < nx; i += LUMP) fill(i, j, k, LUMP);
  const which = new Int32Array(nx * ny * nz).fill(-1);
  const points: number[] = [];
  const normals: number[] = [];
  const tiny = cell * 0.4;
  for (let k = 0; k < nz - 1; k += 1) {
    for (let j = 0; j < ny - 1; j += 1) {
      for (let i = 0; i < nx - 1; i += 1) {
        let [sx, sy, sz, crossings] = [0, 0, 0, 0];
        const cross = (a: number, b: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
          if (a < 0 === b < 0) return;
          const t = a / (a - b);
          sx += ax + (bx - ax) * t;
          sy += ay + (by - ay) * t;
          sz += az + (bz - az) * t;
          crossings += 1;
        };
        const v = [field[at(i, j, k)], field[at(i + 1, j, k)], field[at(i, j + 1, k)], field[at(i + 1, j + 1, k)], field[at(i, j, k + 1)], field[at(i + 1, j, k + 1)], field[at(i, j + 1, k + 1)], field[at(i + 1, j + 1, k + 1)]];
        const inside = v.reduce((sum, value) => sum + (value < 0 ? 1 : 0), 0);
        if (!inside || inside === 8) continue;
        for (let e = 0; e < 4; e += 1) {
          const [p, q] = [e & 1, e >> 1];
          cross(v[p * 2 + q * 4], v[1 + p * 2 + q * 4], 0, p, q, 1, p, q);
          cross(v[p + q * 4], v[p + 2 + q * 4], p, 0, q, p, 1, q);
          cross(v[p + q * 2], v[p + q * 2 + 4], p, q, 0, p, q, 1);
        }
        const [px, py, pz] = [x0 + (i + sx / crossings) * cell, y0 + (j + sy / crossings) * cell, z0 + (k + sz / crossings) * cell];
        which[at(i, j, k)] = points.length / 3;
        points.push(px, py, pz);
        const [gx, gy, gz] = [solid(px + tiny, py, pz) - solid(px - tiny, py, pz), solid(px, py + tiny, pz) - solid(px, py - tiny, pz), solid(px, py, pz + tiny) - solid(px, py, pz - tiny)];
        const long = far3(gx, gy, gz) || 1;
        normals.push(gx / long, gy / long, gz / long);
      }
    }
  }
  const index: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, isTurned: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (isTurned) index.push(a, c, b, a, d, c);
    else index.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k += 1) {
    for (let j = 1; j < ny - 1; j += 1) {
      for (let i = 1; i < nx - 1; i += 1) {
        const here = field[at(i, j, k)] < 0;
        if (here !== field[at(i + 1, j, k)] < 0) quad(which[at(i, j - 1, k - 1)], which[at(i, j, k - 1)], which[at(i, j, k)], which[at(i, j - 1, k)], !here);
        if (here !== field[at(i, j + 1, k)] < 0) quad(which[at(i - 1, j, k - 1)], which[at(i - 1, j, k)], which[at(i, j, k)], which[at(i, j, k - 1)], !here);
        if (here !== field[at(i, j, k + 1)] < 0) quad(which[at(i - 1, j - 1, k)], which[at(i, j - 1, k)], which[at(i, j, k)], which[at(i - 1, j, k)], !here);
      }
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(points, 3));
  shape.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  shape.setIndex(index);
  return shape;
};
