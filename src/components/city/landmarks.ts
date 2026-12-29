import { TorusGeometry, Vector3 } from 'three';
import type { ActivityType } from '../../data';
import type { LandmarkShape } from '../../lib/cityPlaces';
import { Kit, type Builder } from './buildings';

/** How a landmark is built, how much room it takes (18 to a step of the model), and what of it moves. */
export interface ShapePlan {
  build: Builder;
  radius: number;
  /** A big wheel: it turns by itself. */
  wheel?: { build: Builder; at: [number, number, number] };
  /** A bridge: it runs along x, from one bank to the other. */
  spans?: boolean;
}

const at = (x: number, y: number, z: number) => new Vector3(x, y, z);
const TAU = Math.PI * 2;

/** Does something at even steps round a circle. */
const around = (count: number, place: (x: number, z: number, angle: number, i: number) => unknown, start = 0) => {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * TAU + start;
    place(Math.cos(angle), Math.sin(angle), angle, i);
  }
};
const tree = (k: Kit, x: number, z: number, height = 0.8) => k.round(x, 0, z, 0.05, 0.07, height * 0.4, 6).ball(x, height * 0.7, z, height * 0.34, height * 0.42, height * 0.34);
const pine = (k: Kit, x: number, z: number, height = 0.9) => k.round(x, 0, z, 0.01, height * 0.28, height, 7);
const palm = (k: Kit, x: number, z: number, height = 1.3) => {
  k.round(x, 0, z, 0.04, 0.07, height, 6);
  around(6, (cx, cz) => k.beam(at(x, height, z), at(x + cx * 0.5, height - 0.12, z + cz * 0.5), 0.06));
};
/** A half ball on the ground or on a wall. */
const dome = (k: Kit, x: number, y: number, z: number, size: number, height = size) => k.ball(x, y, z, size, height, size);
const minaret = (k: Kit, x: number, z: number, height: number, y = 0) =>
  k.round(x, y, z, 0.08, 0.12, height, 10).round(x, y + height * 0.7, z, 0.17, 0.17, 0.07, 10).round(x, y + height, z, 0.01, 0.1, 0.45, 10);
/** A cable hanging between two points, as a run of short beams. */
const cable = (k: Kit, from: Vector3, to: Vector3, sag: number, thickness = 0.05) => {
  let before = from;
  for (let i = 1; i <= 10; i += 1) {
    const t = i / 10;
    const next = from.clone().lerp(to, t);
    next.y -= Math.sin(t * Math.PI) * sag;
    k.beam(before, next, thickness);
    before = next;
  }
  return k;
};
/** An outline round a circle standing up, facing z. */
const hoop = (k: Kit, x: number, y: number, z: number, radius: number, thickness: number) =>
  k.add(new TorusGeometry(radius, thickness, 6, 40).toNonIndexed(), x, y, z, 1, 1, 1);
const gate = (k: Kit, x: number, z: number, size: number, turn = 0) => {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  for (const side of [-0.42, 0.42]) k.round(x + side * size * cos, 0, z - side * size * sin, 0.055 * size, 0.07 * size, size, 8);
  k.block(x, size * 0.74, z, size * 0.98, 0.08 * size, 0.08 * size, false, turn);
  return k.block(x, size, z, size * 1.36, 0.13 * size, 0.17 * size, false, turn);
};
const stall = (k: Kit, x: number, z: number, turn = 0) => k.block(x, 0, z, 0.42, 0.26, 0.34, true, turn).house(x, z, 0.5, 0.42, 0.42, turn);

export const SHAPES: Record<LandmarkShape, ShapePlan> = {
  /* ---------- Towers ---------- */
  lattice: { radius: 34, build: (k) => {
    const levels: [number, number][] = [[0, 1.25], [1.5, 0.66], [3, 0.32], [5, 0.1]];
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      for (let i = 1; i < levels.length; i += 1) {
        const [y0, r0] = levels[i - 1];
        const [y1, r1] = levels[i];
        k.beam(at(sx * r0, y0, sz * r0), at(sx * r1, y1, sz * r1), 0.2 - i * 0.035);
        // Bracing across each face.
        k.beam(at(sx * r0, y0, sz * r0), at(-sx * r1, y1, sz * r1), 0.06).beam(at(sx * r0, y0, sz * r0), at(sx * r1, y1, -sz * r1), 0.06);
      }
    }
    k.block(0, 1.45, 0, 1.6, 0.16, 1.6).block(0, 2.95, 0, 0.92, 0.24, 0.92, true).block(0, 4.5, 0, 0.42, 0.2, 0.42).round(0, 5, 0, 0.02, 0.09, 1.1, 6);
  } },
  needle: { radius: 26, build: (k) => {
    k.round(0, 0, 0, 0.8, 0.95, 0.3, 20).round(0, 0.3, 0, 0.17, 0.4, 4, 14);
    k.round(0, 4.1, 0, 0.62, 0.3, 0.34, 20).round(0, 4.44, 0, 0.56, 0.62, 0.26, 20).round(0, 4.7, 0, 0.2, 0.5, 0.24, 20);
    k.round(0, 4.94, 0, 0.11, 0.15, 0.7, 10).round(0, 5.64, 0, 0.01, 0.06, 1, 6);
  } },
  pearl: { radius: 30, build: (k) => {
    around(3, (x, z) => k.beam(at(x * 1.15, 0, z * 1.15), at(x * 0.2, 1.7, z * 0.2), 0.17).round(x * 0.22, 0, z * 0.22, 0.12, 0.12, 4.2, 10));
    k.round(0, 0, 0, 0.9, 1.05, 0.2, 20).ball(0, 1.6, 0, 0.62).ball(0, 4.1, 0, 0.44);
    for (let i = 0; i < 4; i += 1) k.ball(0, 2.4 + i * 0.4, 0, 0.17);
    k.round(0, 4.5, 0, 0.06, 0.12, 0.8, 8).ball(0, 5.2, 0, 0.16).round(0, 5.3, 0, 0.01, 0.04, 1, 6);
  } },
  hourglass: { radius: 26, build: (k) => {
    const width = (t: number) => 0.27 + 0.42 * (t - 0.58) ** 2 * 3.2;
    around(14, (_, __, angle) => {
      let before = at(Math.cos(angle) * width(0), 0, Math.sin(angle) * width(0));
      for (let i = 1; i <= 10; i += 1) {
        const t = i / 10;
        const next = at(Math.cos(angle + t * 0.9) * width(t), t * 5.4, Math.sin(angle + t * 0.9) * width(t));
        k.beam(before, next, 0.05);
        before = next;
      }
    });
    k.round(0, 0, 0, 0.14, 0.14, 5.4, 10).round(0, 0, 0, 0.8, 0.86, 0.16, 20);
    for (const t of [0.12, 0.34, 0.8, 0.98]) k.round(0, t * 5.4, 0, width(t) * 0.94, width(t) * 0.94, 0.24, 16);
    k.round(0, 5.4, 0, 0.02, 0.1, 1.5, 8);
  } },
  spire: { radius: 28, build: (k) => {
    k.block(0, 0, 0, 1.9, 0.35, 1.9, true);
    ([[1.15, 2], [0.95, 1.4], [0.72, 1.1], [0.48, 0.9], [0.28, 0.6]] as const).reduce((y, [w, h], i) => {
      k.block(0, y, 0, w, h, w, true, i * 0.16);
      if (i < 3) k.block(w * 0.62, 0.35, 0, w * 0.42, y + h * 0.4, w * 0.5, true).block(-w * 0.62, 0.35, 0, w * 0.42, y + h * 0.25, w * 0.5, true);
      return y + h;
    }, 0.35);
    k.round(0, 6.35, 0, 0.01, 0.09, 1.3, 8);
  } },
  taipei: { radius: 28, build: (k) => {
    k.block(0, 0, 0, 1.9, 0.6, 1.9, true).round(0, 0.6, 0, 0.62, 0.86, 1.1, 4);
    for (let i = 0; i < 8; i += 1) k.round(0, 1.7 + i * 0.46, 0, 0.8, 0.6, 0.42, 4).round(0, 2.1 + i * 0.46, 0, 0.84, 0.84, 0.06, 4);
    k.block(0, 5.4, 0, 0.6, 0.4, 0.6, true).block(0, 5.8, 0, 0.34, 0.3, 0.34).round(0, 6.1, 0, 0.01, 0.07, 1, 8);
  } },
  twins: { radius: 32, build: (k) => {
    k.block(0, 0, 0.2, 2.9, 0.4, 1.6, true);
    for (const x of [-0.78, 0.78]) {
      k.round(x, 0, 0, 0.5, 0.54, 3.4, 12).round(x, 3.4, 0, 0.42, 0.46, 0.7, 12).round(x, 4.1, 0, 0.32, 0.36, 0.55, 12).round(x, 4.65, 0, 0.2, 0.28, 0.4, 12).round(x, 5.05, 0, 0.02, 0.13, 1.1, 8);
      for (let i = 1; i < 9; i += 1) k.round(x, i * 0.42, 0, 0.555, 0.555, 0.05, 12);
      k.round(x * 1.75, 0, -0.35, 0.28, 0.3, 2.3, 10);
    }
    k.block(0, 2.3, 0, 1.2, 0.18, 0.2, true).beam(at(0, 2.3, 0), at(-0.45, 1.6, 0), 0.05).beam(at(0, 2.3, 0), at(0.45, 1.6, 0), 0.05);
  } },
  sands: { radius: 40, build: (k) => {
    for (const x of [-1.45, 0, 1.45]) {
      k.block(x, 0, 0.16, 0.7, 3.3, 0.24, true).beam(at(x, 0, -0.5), at(x, 3.3, -0.06), 0.24).block(x, 0, -0.42, 0.7, 1.1, 0.26, true);
    }
    k.block(0, 3.3, 0, 4.3, 0.16, 0.62).ball(-2.15, 3.42, 0, 0.42, 0.13, 0.3).ball(2.15, 3.42, 0, 0.62, 0.13, 0.3);
    for (let i = 0; i < 7; i += 1) k.ball(-1.8 + i * 0.6, 3.54, 0.1, 0.12);
    k.block(0, 0, 1, 4.3, 0.42, 0.7, true).ball(2.6, 0.2, 1, 0.5, 0.6, 0.5);
  } },
  supertrees: { radius: 34, build: (k) => {
    ([[0, 0, 2.7], [1.15, 0.5, 2], [-1.1, 0.6, 2.2], [0.5, -1.15, 1.7], [-0.7, -1, 1.9], [1.7, -0.6, 1.4]] as const).forEach(([x, z, h]) => {
      k.round(x, 0, z, 0.13, 0.24, h * 0.8, 10).round(x, h * 0.72, z, h * 0.27, 0.1, h * 0.28, 14).round(x, h, z, h * 0.29, h * 0.27, 0.05, 14);
    });
    k.beam(at(-1.1, 1.3, 0.6), at(1.15, 1.3, 0.5), 0.07);
    dome(k, -2, 0, -0.1, 0.8, 0.62);
  } },
  sail: { radius: 32, build: (k) => {
    k.round(0, 0, 0, 1.1, 1.15, 0.14, 24);
    for (let i = 0; i < 11; i += 1) {
      const t = i / 11;
      k.block(-0.35 + Math.sin(t * 1.5) * 0.42, 0.14 + t * 3.9, 0, 1.25 * (1 - t ** 2.2) + 0.12, 0.37, 0.8 - t * 0.35, true);
    }
    k.beam(at(-0.75, 0.1, 0), at(-0.1, 5.1, 0), 0.12).round(-0.1, 4.2, 0, 0.02, 0.06, 1.2, 6).round(0.62, 3.1, 0, 0.32, 0.22, 0.08, 16);
  } },
  frame: { radius: 28, build: (k) => k.block(-1, 0, 0, 0.62, 3.9, 0.62, true).block(1, 0, 0, 0.62, 3.9, 0.62, true).block(0, 3.6, 0, 2.62, 0.46, 0.7, true).block(0, 0, 0, 2.62, 0.4, 0.8, true) },
  obelisk: { radius: 28, build: (k) => k.block(0, 0, 0, 2.2, 0.16, 2.2).block(0, 0.16, 0, 1.3, 0.3, 1.3).round(0, 0.46, 0, 0.17, 0.36, 3.9, 4).round(0, 4.36, 0, 0.42, 0.24, 0.2, 12).round(0, 4.56, 0, 0.02, 0.2, 0.55, 8) },
  roundtower: { radius: 24, build: (k) => k.round(0, 0, 0, 0.56, 0.66, 2.7, 18).round(0, 2.7, 0, 0.72, 0.66, 0.2, 18).round(0, 2.9, 0, 0.5, 0.52, 0.42, 18).round(0, 3.32, 0, 0.02, 0.62, 1, 18) },
  clock: { radius: 30, build: (k) => {
    k.block(0, 0, 0, 0.72, 3.5, 0.72).block(0, 2.75, 0, 0.86, 0.86, 0.86);
    for (const [x, z] of [[0, 0.46], [0, -0.46]]) k.add(new TorusGeometry(0.27, 0.05, 6, 24).toNonIndexed(), x, 3.18, z, 1, 1, 1);
    k.hip(0, 3.6, 0, 0.9, 0.5, 0.9).block(0, 4.05, 0, 0.36, 0.3, 0.36).round(0, 4.35, 0, 0.01, 0.24, 0.9, 4);
    k.block(1.55, 0, 0, 2.3, 0.95, 0.85, true).add(Kit.gable, 1.55, 0.95, 0, 2.3, 0.35, 0.9);
    for (let i = 0; i < 6; i += 1) k.round(0.55 + i * 0.4, 0.95, 0.42, 0.01, 0.05, 0.36, 5);
  } },

  /* ---------- Asia ---------- */
  torii: { radius: 30, build: (k) => {
    gate(k, 0, 0.7, 1.9);
    k.temple(0, -0.8, 1.5, 0.9, 1);
    for (const [x, z, h] of [[-1.2, 0.2, 1.1], [1.25, 0.1, 1.3], [-1.3, -0.8, 1.4], [1.35, -0.9, 1.1], [-1, 1.2, 0.8], [1.05, 1.2, 0.9]] as const) tree(k, x, z, h);
  } },
  gates: { radius: 34, build: (k) => {
    for (let i = 0; i < 11; i += 1) gate(k, Math.sin(i * 0.35) * 0.5, 1.5 - i * 0.24, 0.86, Math.cos(i * 0.35) * -0.2);
    gate(k, 0, 1.95, 1.5);
    k.temple(0.4, -1.6, 1.5, 0.8, 1);
    for (const [x, z, h] of [[-0.9, 0.6, 1.2], [1.2, 0.3, 1.3], [-1.1, -0.5, 1], [1.4, -0.7, 1.2]] as const) pine(k, x, z, h);
  } },
  castle: { radius: 34, build: (k) => {
    k.round(0, 0, 0, 1.35, 1.75, 0.9, 4);
    ([[1.7, 0.62], [1.36, 0.56], [1.02, 0.52], [0.7, 0.5]] as const).reduce((y, [w, h]) => {
      k.block(0, y, 0, w, h, w * 0.86, true).hip(0, y + h * 0.86, 0, w + 0.44, 0.3, w * 0.86 + 0.44);
      return y + h + 0.1;
    }, 0.9);
    k.hip(0, 3.5, 0, 0.9, 0.42, 0.8);
    for (const [x, z] of [[-1.7, 1.3], [1.7, 1.3], [1.7, -1.3]]) k.block(x, 0, z, 0.55, 0.62, 0.55).hip(x, 0.6, z, 0.85, 0.28, 0.85);
  } },
  palace: { radius: 40, build: (k) => {
    k.block(0, 0, 0, 3.9, 0.14, 3.2).block(0, 0.14, -0.35, 2.5, 0.16, 1.5).temple(0, -0.4, 2.1, 1.1, 2, 0.3);
    k.temple(-1.45, 0.65, 0.8, 0.9, 1, 0.14).temple(1.45, 0.65, 0.8, 0.9, 1, 0.14).temple(0, 1.4, 1.3, 0.42, 1, 0.14);
    for (const [x, z, w, d] of [[-1.3, 1.55, 1.3, 0.09], [1.3, 1.55, 1.3, 0.09], [-1.92, 0, 0.09, 3.1], [1.92, 0, 0.09, 3.1], [0, -1.55, 3.8, 0.09]]) k.block(x, 0.14, z, w, 0.32, d);
  } },
  pavilion: { radius: 32, build: (k) => {
    k.round(0, 0, 0, 1.75, 1.8, 0.06, 28).block(0, 0.06, -0.1, 1.5, 0.16, 1.3);
    ([[1.15, 0.5], [0.95, 0.5], [0.6, 0.42]] as const).reduce((y, [w, h]) => {
      k.block(0, y, -0.1, w, h, w * 0.86).hip(0, y + h * 0.8, -0.1, w + 0.5, 0.26, w * 0.86 + 0.5);
      return y + h + 0.12;
    }, 0.22);
    k.round(0, 2.2, -0.1, 0.01, 0.06, 0.4, 6);
    for (const [x, z, h] of [[-1.3, -0.9, 1.1], [1.35, -0.7, 1.3], [-1.5, 0.4, 0.8], [1.2, 0.9, 0.7]] as const) pine(k, x, z, h);
  } },
  temple: { radius: 34, build: (k) => {
    k.temple(-0.2, -0.5, 2.1, 1.3, 2).temple(-0.2, 1.1, 1.2, 0.5, 1).pagoda(1.55, -0.6, 0.85, 5, 0.5);
    k.round(-0.2, 0, 0.45, 0.16, 0.12, 0.26, 10);
  } },
  pagoda: { radius: 30, build: (k) => k.block(0, 0, 0, 2.1, 0.22, 2.1).pagoda(0, 0, 1.35, 7, 0.56, 0.22).temple(-1.35, 0.9, 0.7, 0.5, 1) },
  stilts: { radius: 32, build: (k) => {
    for (let x = -1.3; x <= 1.3; x += 0.43) for (const z of [-0.45, 0, 0.45]) k.block(x, 0, z, 0.08, 1, 0.08);
    for (const y of [0.35, 0.68]) for (const z of [-0.45, 0.45]) k.block(0, y, z, 2.8, 0.05, 0.05);
    k.block(0, 1, 0, 3, 0.1, 1.25).block(-0.2, 1.1, -0.1, 1.9, 0.5, 0.8).hip(-0.2, 1.55, -0.1, 2.7, 0.75, 1.5);
    k.pagoda(1.85, -0.9, 0.7, 3, 0.52);
    for (const [x, z] of [[-1.9, 0.5], [-1.7, -0.7], [1.9, 0.6]]) tree(k, x, z, 1);
  } },
  stupa: { radius: 32, build: (k) => {
    for (let i = 0; i < 5; i += 1) k.round(0, i * 0.26, 0, 1.25 - i * 0.2, 1.36 - i * 0.2, 0.26, i < 3 ? 4 : 20);
    k.round(0, 1.3, 0, 0.36, 0.6, 0.7, 20).round(0, 2, 0, 0.13, 0.32, 0.7, 16).round(0, 2.7, 0, 0.01, 0.13, 1.3, 10);
    around(4, (x, z) => k.round(x * 1.55, 0, z * 1.55, 0.2, 0.34, 0.6, 10).round(x * 1.55, 0.6, z * 1.55, 0.01, 0.18, 1.1, 10), Math.PI / 4);
  } },
  angkor: { radius: 38, build: (k) => {
    k.block(0, 0, 0, 3.7, 0.2, 2.9).block(0, 0.2, 0, 2.7, 0.3, 2.1).block(0, 0.5, 0, 1.8, 0.3, 1.5);
    const lotus = (x: number, z: number, y: number, h: number) => k.round(x, y, z, 0.2 * h, 0.27 * h, h * 0.5, 10).round(x, y + h * 0.5, z, 0.12 * h, 0.24 * h, h * 0.4, 10).round(x, y + h * 0.9, z, 0.01, 0.13 * h, h * 0.36, 10);
    lotus(0, 0, 0.8, 2);
    for (const [x, z] of [[-0.8, -0.6], [0.8, -0.6], [-0.8, 0.6], [0.8, 0.6]]) lotus(x, z, 0.5, 1.3);
    k.block(0, 0, 1.75, 0.4, 0.14, 1);
  } },
  heaven: { radius: 32, build: (k) => {
    for (let i = 0; i < 3; i += 1) k.round(0, i * 0.16, 0, 1.62 - i * 0.24, 1.7 - i * 0.24, 0.16, 28);
    ([[0.86, 0.6], [0.68, 0.42], [0.48, 0.36]] as const).reduce((y, [r, h]) => {
      k.round(0, y, 0, r * 0.82, r * 0.82, h, 20).round(0, y + h, 0, r * 0.56, r * 1.18, 0.3, 24);
      return y + h + 0.24;
    }, 0.48);
    k.round(0, 2.6, 0, 0.02, 0.32, 0.42, 20).ball(0, 3.05, 0, 0.09);
  } },
  buddha: { radius: 32, build: (k) => {
    k.round(0, 0, 0, 1.3, 1.5, 0.3, 28).round(0, 0.3, 0, 0.95, 1.1, 0.5, 24);
    around(12, (x, z) => k.ball(x * 0.98, 0.85, z * 0.98, 0.2, 0.17, 0.2));
    k.ball(0, 1.05, 0.16, 0.95, 0.3, 0.72).round(0, 1, 0, 0.36, 0.62, 1.15, 16).ball(-0.42, 1.7, 0.08, 0.2, 0.5, 0.24).ball(0.42, 1.7, 0.08, 0.2, 0.5, 0.24).ball(0, 1.42, 0.55, 0.36, 0.13, 0.2);
    k.ball(0, 2.52, 0.03, 0.34, 0.42, 0.35).ball(0, 2.94, -0.02, 0.15);
  } },
  bamboo: { radius: 32, build: (k) => {
    for (let i = 0; i < 84; i += 1) {
      const side = i % 2 ? 1 : -1;
      const x = side * (0.34 + ((i * 7) % 11) * 0.11);
      const z = -1.6 + ((i * 13) % 42) * 0.078;
      const h = 1.6 + ((i * 5) % 7) * 0.13;
      k.beam(at(x, 0, z), at(x - side * 0.1, h, z), 0.05);
      if (i % 3 === 0) k.ball(x - side * 0.1, h, z, 0.17, 0.3, 0.17);
    }
    gate(k, 0, 1.7, 0.7);
  } },
  market: { radius: 30, build: (k) => {
    for (let row = 0; row < 3; row += 1) for (let i = 0; i < 5; i += 1) stall(k, (i - 2) * 0.62, (row - 1) * 0.84);
    for (const x of [-1.55, 1.55]) k.round(x, 0, 1.45, 0.04, 0.05, 1.15, 6);
    cable(k, at(-1.55, 1.1, 1.45), at(1.55, 1.1, 1.45), 0.2, 0.025);
    for (let i = 1; i < 8; i += 1) k.ball(-1.55 + i * 0.3875, 1 - Math.sin((i / 8) * Math.PI) * 0.2, 1.45, 0.075);
  } },
  neon: { radius: 34, build: (k) => {
    ([[-1.35, -0.8, 1, 2.9], [-0.25, -1, 0.9, 3.7], [0.85, -0.85, 1, 2.6], [1.5, 0.35, 0.8, 2], [-1.6, 0.4, 0.75, 1.7]] as const).forEach(([x, z, w, h], i) => {
      k.block(x, 0, z, w, h, w * 0.85, true);
      // The screens, standing off the walls.
      k.block(x, h * 0.42, z + w * 0.47, w * 0.72, h * 0.36, 0.07).block(x + w * 0.55, h * 0.3, z, 0.07, h * 0.5, 0.26);
      if (i % 2) k.block(x, h, z, w * 0.6, 0.4, 0.09);
    });
    for (let i = 0; i < 7; i += 1) k.block((i - 3) * 0.26, 0, 0.85, 0.13, 0.03, 0.9);
    for (let i = 0; i < 9; i += 1) k.round(-0.9 + ((i * 5) % 9) * 0.22, 0, 0.5 + ((i * 7) % 8) * 0.1, 0.03, 0.045, 0.17, 6);
  } },
  shophouses: { radius: 32, build: (k) => {
    for (const side of [-1, 1]) for (let i = 0; i < 5; i += 1) {
      const [x, z, h] = [(i - 2) * 0.68, side * 0.72, 0.72 + ((i * 3 + side + 1) % 3) * 0.14];
      k.block(x, 0, z, 0.62, h, 0.72, true).add(Kit.gable, x, h, z, 0.7, 0.34, 0.92).block(x, 0.36, z - side * 0.45, 0.62, 0.05, 0.24);
    }
    for (const x of [-1.2, 0, 1.2]) cable(k, at(x, 0.95, -0.36), at(x, 0.95, 0.36), 0.12, 0.02).ball(x, 0.8, 0, 0.09);
  } },
  street: { radius: 32, build: (k) => {
    for (let i = 0; i < 5; i += 1) k.house((i - 2) * 0.72, 0.56, 0.62, 0.5 + (i % 2) * 0.16, 0.68).house((i - 2) * 0.72, -0.56, 0.62, 0.62 - (i % 2) * 0.12, 0.68);
    for (const x of [-1.05, 0.35, 1.5]) tree(k, x, 0, 0.7);
  } },
  terraces: { radius: 44, build: (k) => {
    for (let i = 0; i < 8; i += 1) k.ball(Math.sin(i) * 0.16 - i * 0.07, i * 0.2, i * 0.09, 2.1 - i * 0.22, 0.16, 1.7 - i * 0.18).round(Math.sin(i) * 0.16 - i * 0.07, i * 0.2 - 0.1, i * 0.09, 1.9 - i * 0.21, 2 - i * 0.21, 0.2, 26);
    k.house(-0.6, 0.7, 0.42, 0.3, 0.36);
    for (const [x, z] of [[1.9, 0.9], [-2, -0.6], [1.6, -1.2]]) palm(k, x, z, 1.1);
  } },

  /* ---------- Domes and spires ---------- */
  dome: { radius: 34, build: (k) => {
    k.block(0, 0, 0, 2.3, 1, 1.7, true).block(0, 0, 1, 1.5, 0.16, 0.5);
    for (let i = 0; i < 6; i += 1) k.round((i - 2.5) * 0.25, 0.16, 1.05, 0.05, 0.06, 0.8, 8);
    k.block(0, 0.96, 0.98, 1.55, 0.1, 0.34).add(Kit.gable, 0, 1.06, 0.98, 1.55, 0.26, 0.4);
    k.round(0, 1, 0, 0.72, 0.74, 0.66, 24);
    around(16, (x, z) => k.round(x * 0.78, 1, z * 0.78, 0.03, 0.03, 0.6, 5));
    dome(k, 0, 1.66, 0, 0.74, 0.86).round(0, 2.45, 0, 0.11, 0.13, 0.32, 10).round(0, 2.77, 0, 0.01, 0.1, 0.4, 8);
    for (const x of [-1, 1]) k.round(x, 1, 0.65, 0.17, 0.17, 0.4, 12).ball(x, 1.4, 0.65, 0.2, 0.24, 0.2);
  } },
  taj: { radius: 40, build: (k) => {
    k.block(0, 0, 0, 3.4, 0.26, 3.4).block(0, 0.26, 0, 1.7, 1.15, 1.7).block(0, 0.26, 0.82, 0.72, 1.35, 0.14).block(0, 0.26, -0.82, 0.72, 1.35, 0.14).block(0.82, 0.26, 0, 0.14, 1.35, 0.72).block(-0.82, 0.26, 0, 0.14, 1.35, 0.72);
    k.round(0, 1.41, 0, 0.54, 0.56, 0.36, 24).ball(0, 2.08, 0, 0.68, 0.72, 0.68).round(0, 2.72, 0, 0.01, 0.12, 0.55, 10);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      minaret(k, x * 1.5, z * 1.5, 2.1, 0.26);
      k.round(x * 0.6, 1.41, z * 0.6, 0.18, 0.18, 0.18, 10).ball(x * 0.6, 1.64, z * 0.6, 0.21, 0.24, 0.21);
    }
  } },
  mosque: { radius: 38, build: (k) => {
    k.block(0, 0, 0, 2.3, 0.85, 2, true).round(0, 0.85, 0, 0.88, 0.92, 0.26, 24);
    dome(k, 0, 1.1, 0, 0.9, 0.78).round(0, 1.84, 0, 0.01, 0.06, 0.45, 8);
    around(4, (x, z) => dome(k, x * 0.95, 0.82, z * 0.85, 0.42, 0.36));
    for (const [x, z] of [[-1.35, -1.15], [1.35, -1.15], [-1.35, 1.15], [1.35, 1.15]]) minaret(k, x, z, 2.7);
    for (let i = 0; i < 5; i += 1) k.round((i - 2) * 0.42, 0, 1.3, 0.05, 0.05, 0.5, 6);
    k.block(0, 0.5, 1.28, 2.2, 0.08, 0.36);
  } },
  cathedral: { radius: 34, build: (k) => {
    k.block(0, 0, -0.4, 1.05, 1.25, 2.5, true).add(Kit.gable, 0, 1.25, -0.4, 2.5, 0.62, 1.1, false, Math.PI / 2).block(0, 0, -0.7, 2.1, 1, 0.75, true);
    for (const x of [-0.46, 0.46]) k.block(x, 0, 1, 0.52, 2.3, 0.55).round(x, 2.3, 1, 0.01, 0.36, 1.2, 4);
    k.round(0, 1.8, -0.7, 0.01, 0.16, 1.7, 8);
    for (let i = 0; i < 5; i += 1) for (const side of [-1, 1]) k.beam(at(side * 0.95, 0, -1.4 + i * 0.44), at(side * 0.52, 1.05, -1.4 + i * 0.44), 0.07);
    hoop(k, 0, 1.4, 1.28, 0.2, 0.04);
  } },
  spires: { radius: 34, build: (k) => {
    k.block(0, 0, 0, 1.7, 1.2, 2.2, true);
    const cone = (x: number, z: number, h: number, r: number) => k.round(x, 0, z, r * 0.62, r, h * 0.62, 12).round(x, h * 0.62, z, 0.03, r * 0.62, h * 0.38, 12).ball(x, h, z, 0.07);
    for (const z of [-1.1, 1.1]) for (const x of [-0.62, -0.22, 0.22, 0.62]) cone(x, z, Math.abs(x) < 0.4 ? 3.7 : 3.2, 0.21);
    cone(0, 0, 4.9, 0.4);
    for (const [x, z] of [[-0.55, -0.4], [0.55, -0.4], [-0.55, 0.4], [0.55, 0.4]]) cone(x, z, 3.5, 0.22);
  } },
  facade: { radius: 28, build: (k) => {
    for (let i = 0; i < 5; i += 1) k.block(0, 0, 1.4 - i * 0.22, 2.5, 0.1 + i * 0.12, 0.24);
    ([[2.3, 0.8], [2.1, 0.7], [1.5, 0.62], [1, 0.5]] as const).reduce((y, [w, h]) => {
      k.block(0, y, 0, w, h, 0.26);
      for (let i = 0; i < 6; i += 1) k.round((i / 5 - 0.5) * w * 0.9, y, 0.18, 0.045, 0.05, h, 7);
      k.block(0, y + h, 0.05, w + 0.12, 0.08, 0.42);
      return y + h + 0.08;
    }, 0.6);
    k.add(Kit.gable, 0, 3.5, 0, 1.1, 0.42, 0.3, false, Math.PI / 2).block(0, 3.9, 0, 0.06, 0.42, 0.06).block(0, 4.1, 0, 0.24, 0.06, 0.06);
  } },
  columns: { radius: 34, build: (k) => {
    k.block(0, 0, 0, 3.2, 0.14, 2.2).block(0, 0.14, 0, 2.9, 0.14, 1.9).block(0, 0.28, 0, 1.9, 1.05, 1);
    for (let i = 0; i < 8; i += 1) for (const z of [-0.78, 0.78]) k.round((i / 7 - 0.5) * 2.5, 0.28, z, 0.085, 0.1, 1.15, 10);
    for (let i = 1; i < 5; i += 1) for (const x of [-1.25, 1.25]) k.round(x, 0.28, -0.78 + i * 0.312, 0.085, 0.1, 1.15, 10);
    k.block(0, 1.43, 0, 2.8, 0.18, 1.86).add(Kit.gable, 0, 1.61, 0, 2.9, 0.5, 1.95);
  } },
  museum: { radius: 32, build: (k) => {
    k.block(0, 0, 0, 2.7, 0.18, 2).block(0, 0.18, -0.3, 2.3, 1, 1.2, true);
    for (let i = 0; i < 6; i += 1) k.round((i - 2.5) * 0.42, 0.18, 0.6, 0.07, 0.08, 1, 8);
    k.block(0, 1.18, 0.1, 2.5, 0.14, 1.7).hip(0, 1.32, 0.1, 2.4, 0.4, 1.6);
  } },

  /* ---------- One of a kind ---------- */
  arena: { radius: 36, build: (k) => {
    for (let floor = 0; floor < 3; floor += 1) {
      around(26, (x, z, angle) => {
        // Two sides have lost their top floor.
        if (floor === 2 && x > 0.35 && z > -0.2) return;
        k.block(x * 1.6, floor * 0.52, z * 1.3, 0.16, 0.42, 0.2, false, -angle);
        k.block(x * 1.6, floor * 0.52 + 0.42, z * 1.3, 0.3, 0.1, 0.42, false, -angle);
      });
    }
    around(22, (x, z, angle) => k.block(x * 1.15, 0, z * 0.9, 0.24, 0.62, 0.36, false, -angle));
  } },
  arch: { radius: 28, build: (k) => {
    k.round(0, 0, 0, 1.6, 1.65, 0.06, 28);
    for (const x of [-0.68, 0.68]) k.block(x, 0.06, 0, 0.62, 1.75, 0.9);
    k.add(new TorusGeometry(0.4, 0.09, 6, 16, Math.PI).toNonIndexed(), 0, 1.45, 0, 1, 1, 4.6);
    k.block(0, 1.8, 0, 2, 0.62, 0.92).block(0, 2.42, 0, 2.14, 0.12, 1.04).block(0, 2.54, 0, 1.7, 0.2, 0.8);
  } },
  pyramids: { radius: 50, build: (k) => {
    k.round(-0.9, 0, -0.5, 0.01, 1.85, 1.9, 4).round(1.4, 0, 0.3, 0.01, 1.4, 1.45, 4).round(2.4, 0, 1.6, 0.01, 0.75, 0.75, 4);
    k.block(-0.1, 0, 1.75, 1.15, 0.26, 0.36).block(0.42, 0.2, 1.75, 0.3, 0.42, 0.3).ball(0.46, 0.68, 1.75, 0.19);
  } },
  glass: { radius: 38, build: (k) => {
    k.round(0, 0, 0.45, 0.01, 1.05, 1.05, 4);
    for (const [x, z] of [[-1.15, 0.45], [1.15, 0.45]]) k.round(x, 0, z, 0.01, 0.28, 0.28, 4);
    for (const x of [-1.75, 1.75]) k.block(x, 0, 0.2, 0.55, 0.95, 2.7, true).hip(x, 0.95, 0.2, 0.62, 0.3, 2.7);
    k.block(0, 0, -1.35, 4.05, 0.95, 0.6, true).hip(0, 0.95, -1.35, 4.05, 0.3, 0.66);
    for (const x of [-1.75, 0, 1.75]) k.block(x, 0, -1.35, 0.76, 1.25, 0.76, true).hip(x, 1.25, -1.35, 0.86, 0.42, 0.86);
  } },
  opera: { radius: 38, build: (k) => {
    k.block(0, 0, 0, 2.7, 0.34, 2.5).block(0, 0, 1.5, 2, 0.17, 0.7);
    // Shells one behind the other: quarter balls, tall and narrow.
    const shell = (x: number, z: number, size: number, lean: number) => {
      for (let i = 0; i < 6; i += 1) {
        const t = i / 5;
        k.beam(at(x, 0.34, z - lean * size * 0.9), at(x + (t - 0.5) * size * 1.1, 0.34 + size * (0.75 + Math.sin(t * Math.PI) * 0.75), z + lean * size * 0.28), 0.1);
      }
      k.ball(x, 0.34, z - lean * size * 0.18, size * 0.5, size * 1.32, size * 0.62);
    };
    for (const [x, scale] of [[-0.62, 1], [0.66, 0.86]]) {
      shell(x, 0.75, 0.75 * scale, 1);
      shell(x, 0.05, 1.05 * scale, 1);
      shell(x, -0.75, 0.72 * scale, -1);
    }
  } },
  statue: { radius: 26, build: (k) => {
    k.round(0, 0, 0, 1.15, 1.25, 0.24, 8).block(0, 0.24, 0, 0.95, 0.24, 0.95).round(0, 0.48, 0, 0.32, 0.5, 1.2, 4);
    k.round(0, 1.68, 0, 0.17, 0.32, 1.4, 12).ball(0, 3.02, 0, 0.2, 0.2, 0.16).ball(0, 3.32, 0, 0.13, 0.16, 0.14);
    k.beam(at(0.15, 3.05, 0), at(0.36, 3.85, 0.05), 0.1).ball(0.38, 3.95, 0.05, 0.1, 0.16, 0.1).block(-0.24, 2.55, 0.14, 0.2, 0.34, 0.07);
    around(7, (x, z, _, i) => { if (z > -0.6 || i % 2) k.beam(at(0, 3.42, 0), at(x * 0.26, 3.56, z * 0.12), 0.03); });
  } },
  wheel: { radius: 30, build: (k) => {
    for (const z of [-0.34, 0.34]) for (const x of [-0.95, 0.95]) k.beam(at(x, 0, z * 2.2), at(0, 1.95, z), 0.09);
    k.block(0, 0, 0, 2.2, 0.14, 1.7).block(0, 1.87, 0, 0.16, 0.16, 0.86);
  }, wheel: { at: [0, 1.95, 0], build: (k) => {
    hoop(k, 0, 0, 0.13, 1.6, 0.04);
    hoop(k, 0, 0, -0.13, 1.6, 0.04);
    around(16, (x, y) => k.beam(at(0, 0, 0), at(x * 1.6, y * 1.6, 0), 0.022).ball(x * 1.72, y * 1.72, 0, 0.13));
  } } },
  funfair: { radius: 40, build: (k) => {
    const turret = (x: number, z: number, h: number, r: number) => k.round(x, 0, z, r, r * 1.08, h, 12).round(x, h, z, 0.01, r * 1.35, h * 0.55, 12);
    k.block(0, 0, 0, 1.6, 1.1, 1, true).block(0, 1.1, -0.1, 0.9, 0.8, 0.7, true);
    turret(0, -0.1, 2.6, 0.24);
    for (const [x, z, h, r] of [[-0.8, 0.45, 1.5, 0.21], [0.8, 0.45, 1.5, 0.21], [-0.8, -0.5, 1.8, 0.19], [0.8, -0.5, 1.8, 0.19], [-0.36, 0.25, 2, 0.13], [0.36, 0.25, 2, 0.13]]) turret(x, z, h, r);
    // A coaster going round the back.
    let before = at(1.9, 0.5, 0);
    for (let i = 1; i <= 30; i += 1) {
      const angle = (i / 30) * TAU;
      const next = at(Math.cos(angle) * 1.95, 0.75 + Math.sin(angle * 3) * 0.42, Math.sin(angle) * 1.6);
      k.beam(before, next, 0.07);
      if (i % 3 === 0) k.block(next.x, 0, next.z, 0.05, next.y, 0.05);
      before = next;
    }
  } },
  globe: { radius: 34, build: (k) => {
    k.round(0, 0, 0, 1.25, 1.35, 0.14, 28).round(0, 0.14, 0, 0.2, 0.5, 0.4, 12).ball(0, 1.45, 0, 0.92);
    k.add(new TorusGeometry(1.18, 0.09, 6, 40).toNonIndexed(), 0, 1.45, 0, 1, 1, 1.6, false, 0.3, 0.2);
    k.block(0, 0, -1.7, 2.9, 0.9, 0.5, true).block(-1.1, 0, -1.65, 0.42, 1.6, 0.6, true).block(1.1, 0, -1.65, 0.42, 1.6, 0.6, true).round(-1.1, 1.6, -1.65, 0.01, 0.34, 0.5, 4).round(1.1, 1.6, -1.65, 0.01, 0.34, 0.5, 4);
  } },
  windmill: { radius: 32, build: (k) => {
    const mill = (x: number, z: number, s: number, turn: number) => {
      k.round(x, 0, z, 0.34 * s, 0.56 * s, 1.7 * s, 8).ball(x, 1.7 * s, z, 0.36 * s, 0.32 * s, 0.36 * s).round(x, 0.6 * s, z, 0.78 * s, 0.78 * s, 0.05, 16);
      around(4, (cx, cy) => {
        k.beam(at(x, 1.75 * s, z + 0.44 * s), at(x + cx * 1.35 * s, (1.75 + cy * 1.35) * s, z + 0.44 * s), 0.05);
        k.beam(at(x + cx * 0.4 * s, (1.75 + cy * 0.4) * s, z + 0.46 * s), at(x + (cx * 1.3 - cy * 0.13) * s, (1.75 + cy * 1.3 + cx * 0.13) * s, z + 0.46 * s), 0.13);
      }, turn);
    };
    mill(-0.75, 0.1, 1.15, 0.4);
    mill(1.15, -0.6, 0.85, 0.9);
    k.house(1, 0.9, 0.6, 0.42, 0.5).house(-1.9, 0.9, 0.5, 0.36, 0.5);
  } },
  wall: { radius: 54, build: (k) => {
    let before = at(-2.9, 0.3, 1.1);
    const heights = [0.5, 0.9, 1.4, 1.7, 1.45, 1.1, 1.3, 1.75, 2];
    heights.forEach((y, i) => {
      const next = at(-2.2 + i * 0.64, y, Math.sin(i * 1.1) * 0.7);
      const middle = before.clone().lerp(next, 0.5);
      const turn = -Math.atan2(next.z - before.z, next.x - before.x);
      const length = Math.hypot(next.x - before.x, next.z - before.z) + 0.1;
      // The hill under it, then the wall itself.
      k.ball(middle.x, 0, middle.z, 0.85, middle.y * 0.98, 1.05).block(middle.x, middle.y - 0.24, middle.z, length, 0.5, 0.3, false, turn);
      if (i % 3 === 1) k.block(next.x, y - 0.3, next.z, 0.52, 0.95, 0.52, true, turn).block(next.x, y + 0.65, next.z, 0.62, 0.1, 0.62, false, turn);
      before = next;
    });
  } },
  fort: { radius: 38, build: (k) => {
    for (const [x, z, w, d] of [[0, -1.3, 3.2, 0.24], [-1.6, 0, 0.24, 2.6], [1.6, 0, 0.24, 2.6], [-1.05, 1.3, 1.2, 0.24], [1.05, 1.3, 1.2, 0.24]]) k.block(x, 0, z, w, 0.82, d);
    for (const [x, z] of [[-1.6, -1.3], [1.6, -1.3], [-1.6, 1.3], [1.6, 1.3]]) k.round(x, 0, z, 0.34, 0.38, 1.15, 10).round(x, 1.15, z, 0.4, 0.34, 0.14, 10);
    k.block(0, 0, 1.3, 1, 1.15, 0.5).block(0, 1.15, 1.3, 1.2, 0.5, 0.6, true).hip(0, 1.6, 1.3, 1.6, 0.42, 1);
    k.house(-0.5, -0.4, 0.9, 0.5, 0.7).house(0.6, -0.3, 0.8, 0.44, 0.8);
  } },
  gables: { radius: 32, build: (k) => {
    for (let i = 0; i < 6; i += 1) {
      const [x, h] = [(i - 2.5) * 0.56, 1.25 + ((i * 5) % 4) * 0.2];
      k.block(x, 0, -0.45, 0.52, h, 0.8, true).add(Kit.gable, x, h, -0.45, 0.82, 0.44, 0.54, false, Math.PI / 2);
      if (i < 5) k.block(x + 0.2, 0, 0.95, 0.52, h * 0.72, 0.66, true).add(Kit.gable, x + 0.2, h * 0.72, 0.95, 0.68, 0.36, 0.54, false, Math.PI / 2);
    }
    for (const x of [-1.2, 0, 1.2]) tree(k, x, 0.28, 0.62);
  } },
  fountain: { radius: 30, build: (k) => {
    k.round(0, 0, 0, 1.6, 1.65, 0.14, 32).round(0, 0.14, 0, 0.9, 0.95, 0.14, 24).round(0, 0.28, 0, 0.14, 0.24, 0.62, 12).round(0, 0.9, 0, 0.55, 0.2, 0.18, 20).round(0, 1.08, 0, 0.08, 0.13, 0.42, 10).round(0, 1.5, 0, 0.27, 0.1, 0.12, 16);
    around(10, (x, z) => cable(k, at(0, 1.62, 0), at(x * 0.95, 0.24, z * 0.95), -0.42, 0.028));
    around(6, (x, z) => tree(k, x * 1.95, z * 1.95, 0.7));
  } },
  garden: { radius: 34, build: (k) => {
    k.round(0.3, 0, 0.35, 1.1, 1.15, 0.05, 28).block(-0.7, 0, -0.7, 1, 0.1, 1);
    for (const x of [-1.05, -0.35]) for (const z of [-1.05, -0.35]) k.round(x, 0.1, z, 0.05, 0.05, 0.62, 6);
    k.hip(-0.7, 0.7, -0.7, 1.3, 0.42, 1.3).round(-0.7, 1.1, -0.7, 0.01, 0.06, 0.3, 6);
    // A bowed bridge over the pond.
    for (let i = 0; i < 7; i += 1) k.block(-0.45 + i * 0.25, 0.08 + Math.sin((i / 6) * Math.PI) * 0.3, 0.35, 0.27, 0.07, 0.34);
    around(11, (x, z, _, i) => tree(k, x * 1.7, z * 1.65, 0.7 + (i % 3) * 0.24));
  } },

  /* ---------- Bridges: they run along x, one bank to the other ---------- */
  towerbridge: { radius: 34, spans: true, build: (k) => {
    k.block(0, 0.42, 0, 5.6, 0.12, 0.5);
    for (const x of [-0.85, 0.85]) {
      k.block(x, -1.2, 0, 0.8, 1.6, 0.95).block(x, 0.3, 0, 0.62, 2.1, 0.68, true).hip(x, 2.4, 0, 0.78, 0.4, 0.84).round(x, 2.75, 0, 0.01, 0.1, 0.5, 6);
      for (const [cx, cz] of [[-0.3, -0.33], [0.3, -0.33], [-0.3, 0.33], [0.3, 0.33]]) k.round(x + cx, 0.3, cz, 0.09, 0.09, 2.25, 8).round(x + cx, 2.55, cz, 0.01, 0.12, 0.42, 8);
    }
    for (const z of [-0.18, 0.18]) k.block(0, 1.85, z, 1.2, 0.14, 0.1);
    for (const z of [-0.24, 0.24]) for (const side of [-1, 1]) cable(k, at(side * 1.1, 1.75, z), at(side * 2.7, 0.6, z), 0.36, 0.06);
  } },
  suspension: { radius: 34, spans: true, build: (k) => {
    k.block(0, 0.62, 0, 6.4, 0.12, 0.52);
    for (const x of [-1.45, 1.45]) {
      for (const z of [-0.27, 0.27]) k.block(x, -1.2, z, 0.2, 4.2, 0.13);
      for (const y of [1.15, 1.85, 2.8]) k.block(x, y, 0, 0.18, 0.15, 0.6);
    }
    for (const z of [-0.27, 0.27]) {
      cable(k, at(-1.45, 2.95, z), at(1.45, 2.95, z), 2.05, 0.05);
      for (const side of [-1, 1]) cable(k, at(side * 1.45, 2.95, z), at(side * 3.15, 0.7, z), 0.4, 0.05);
      for (let i = 1; i < 10; i += 1) k.beam(at(-1.45 + i * 0.29, 0.7, z), at(-1.45 + i * 0.29, 2.95 - Math.sin((i / 10) * Math.PI) * 2.05, z), 0.018);
    }
  } },
  archbridge: { radius: 34, spans: true, build: (k) => {
    k.block(0, 0.6, 0, 6, 0.12, 0.56);
    for (const z of [-0.28, 0.28]) {
      let [low, high] = [at(-2.2, 0.2, z), at(-2.2, 0.75, z)];
      for (let i = 1; i <= 14; i += 1) {
        const t = i / 14;
        const [nextLow, nextHigh] = [at(-2.2 + t * 4.4, 0.2 + Math.sin(t * Math.PI) * 1.75, z), at(-2.2 + t * 4.4, 0.75 + Math.sin(t * Math.PI) * 1.75, z)];
        k.beam(low, nextLow, 0.07).beam(high, nextHigh, 0.07).beam(low, nextHigh, 0.035).beam(nextLow, nextHigh, 0.035);
        if (nextLow.y > 0.8) k.beam(at(nextLow.x, 0.7, z), nextLow, 0.03);
        [low, high] = [nextLow, nextHigh];
      }
    }
    for (const x of [-2.35, 2.35]) for (const z of [-0.4, 0.4]) k.block(x, -1.1, z, 0.36, 2.6, 0.3);
  } },
  dragon: { radius: 34, spans: true, build: (k) => {
    k.block(0, 0.5, 0, 6, 0.12, 0.62);
    let before = at(-2.9, 0.75, 0);
    for (let i = 1; i <= 26; i += 1) {
      const t = i / 26;
      const next = at(-2.9 + t * 5.8, 0.75 + Math.abs(Math.sin(t * Math.PI * 2.5)) * 0.95, 0);
      k.beam(before, next, 0.17);
      before = next;
    }
    k.ball(2.95, 1.75, 0, 0.36, 0.24, 0.2).beam(at(2.9, 1.9, 0.08), at(2.6, 2.3, 0.12), 0.06).beam(at(2.9, 1.9, -0.08), at(2.6, 2.3, -0.12), 0.06);
    for (const x of [-1.5, 0, 1.5]) k.block(x, -1.1, 0, 0.3, 1.6, 0.5);
  } },

  /* ---------- Land and sea ---------- */
  mountain: { radius: 52, build: (k) => {
    k.round(0, 0, 0, 0.42, 2.7, 3.3, 11).round(0, 3.3, 0, 0.3, 0.42, 0.16, 11).round(1.5, 0, 1, 0.1, 1.35, 1.25, 8).round(-1.7, 0, 0.7, 0.1, 1.2, 1, 8);
    // The snow, a little proud of the slope.
    k.round(0, 2.3, 0, 0.45, 1.14, 1.02, 11);
    around(13, (x, z, _, i) => pine(k, x * (2.35 + (i % 3) * 0.2), z * (2.25 + (i % 2) * 0.25), 0.5 + (i % 3) * 0.14));
  } },
  volcano: { radius: 50, build: (k) => {
    k.round(0, 0, 0, 0.95, 2.6, 1.9, 13).round(0, 1.9, 0, 0.82, 0.95, 0.1, 13);
    around(9, (x, z, _, i) => k.round(x * 0.86, 1.85, z * 0.86, 0.04, 0.28, 0.24 + (i % 3) * 0.12, 5));
    around(14, (x, z, _, i) => pine(k, x * (2.3 + (i % 3) * 0.18), z * 2.3, 0.45 + (i % 3) * 0.14));
  } },
  cave: { radius: 44, build: (k) => {
    for (const [x, z, w, h] of [[-1.5, -0.9, 1.1, 2.5], [-0.5, -1.2, 1.2, 3.1], [0.7, -1.1, 1.2, 2.8], [1.7, -0.8, 1, 2.1], [-2.1, -0.4, 0.8, 1.6], [2.2, -0.3, 0.7, 1.3]]) k.round(x, 0, z, w * 0.5, w, h, 7).ball(x, h, z, w * 0.52, 0.34, w * 0.52);
    for (let i = 0; i < 9; i += 1) k.block(0.1, 0, 0.75 - i * 0.16, 0.7, 0.12 + i * 0.13, 0.18);
    k.round(-0.75, 0, 0.75, 0.3, 0.34, 0.3, 12).round(-0.75, 0.3, 0.75, 0.14, 0.24, 1.3, 10).ball(-0.75, 1.75, 0.75, 0.17, 0.2, 0.17).round(-0.75, 1.88, 0.75, 0.02, 0.13, 0.3, 8).beam(at(-0.55, 0.3, 0.8), at(-0.5, 2, 0.8), 0.05);
  } },
  beach: { radius: 38, build: (k) => {
    k.ball(0, -0.02, 0, 2.1, 0.09, 1.4);
    for (const [x, z] of [[-1.2, 0.5], [-0.4, 0.75], [0.5, 0.7], [1.3, 0.45], [0, 0.15]]) k.round(x, 0, z, 0.02, 0.025, 0.5, 5).round(x, 0.46, z, 0.02, 0.34, 0.16, 10).block(x + 0.28, 0.06, z, 0.16, 0.06, 0.42);
    for (const [x, z, h] of [[-1.6, -0.5, 1.5], [-0.9, -0.8, 1.2], [0.9, -0.75, 1.6], [1.7, -0.4, 1.25]]) palm(k, x, z, h);
    k.house(0, -0.8, 0.8, 0.42, 0.55);
  } },
  mall: { radius: 34, build: (k) => {
    k.block(0, 0, 0.35, 3, 0.72, 1.4, true).vault(0, 0.72, 0.35, 2.6, 0.3, 0.42).block(-0.95, 0, -0.75, 0.85, 3.1, 0.8, true).block(0.55, 0, -0.75, 1.3, 1.9, 0.8, true);
    for (const x of [-1.15, -0.4, 0.4, 1.15]) tree(k, x, 1.4, 0.6);
  } },
  station: { radius: 46, build: (k) => {
    k.block(0, 0, 0, 4, 0.55, 2, true);
    for (let i = 0; i < 4; i += 1) k.vault(i - 1.5, 0.5, 0, 1, 0.42, 1.15);
    k.block(0, 0, 1.5, 5, 0.08, 0.6).block(-0.3, 0.08, 1.5, 3.6, 0.3, 0.26, true).ball(1.5, 0.23, 1.5, 0.4, 0.15, 0.13);
    k.block(-1.6, 0, -0.9, 0.5, 1.9, 0.5, true).hip(-1.6, 1.9, -0.9, 0.72, 0.36, 0.72);
  } },
  cafe: { radius: 28, build: (k) => {
    k.house(-0.8, -0.4, 0.9, 0.75, 0.9).house(0.2, -0.45, 0.8, 0.95, 0.85).house(1.1, -0.35, 0.8, 0.7, 0.85);
    for (const [x, z] of [[-0.8, 0.55], [0, 0.75], [0.8, 0.55]]) k.round(x, 0, z, 0.03, 0.03, 0.55, 6).round(x, 0.5, z, 0.02, 0.4, 0.18, 10).round(x, 0, z, 0.16, 0.16, 0.2, 10);
    tree(k, -1.5, 0.3, 0.8);
    tree(k, 1.6, 0.4, 0.9);
  } },
};

/** What a stop is called often says what stands there. */
const BY_NAME: [RegExp, LandmarkShape][] = [
  [/theme park|disney|universal studios|amusement|legoland/i, 'funfair'],
  [/ferris|big wheel/i, 'wheel'],
  [/\b(market|bazaar|souk|mercado|pasar)\b|市场|市場/i, 'market'],
  [/\b(mosque|masjid)\b|清真寺/i, 'mosque'],
  [/\b(cathedral|church|basilica|chapel)\b|教堂/i, 'cathedral'],
  [/\b(museum|gallery)\b|博物馆|博物館|美术馆/i, 'museum'],
  [/\b(castle|fort|fortress|citadel)\b/i, 'fort'],
  [/\bpalace\b/i, 'palace'],
  [/\b(stadium|arena)\b/i, 'arena'],
  [/\bbeach\b|海滩/i, 'beach'],
  [/\b(park|gardens?)\b|公园|公園/i, 'garden'],
  [/\b(mall|outlets?|department store)\b/i, 'mall'],
];
/** The shape for a stop without a landmark of its own, when its name gives one away. */
export const shapeNamed = (name: string, type: ActivityType) =>
  (/^(sight|culture|walk|nature|shop|other)$/.test(type) && !/hotel|hostel|check.?in|check.?out/i.test(name) ? BY_NAME.find(([words]) => words.test(name)) : undefined)?.[1];
