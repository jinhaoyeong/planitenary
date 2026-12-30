import { around, corners, mix, ring, soft, vec, type Builder, type Kit, type P2, type P3 } from '../kit';
import { WALKERS, folk, folkModel, someone, worker } from './folk';
import { TONE, bush, flag, house, streetLamp, tree } from './parts';
import { REGIONS, type Region } from './regions';

/**
 * The checklist as a small town. A thing still to do is a building site with
 * people at work on it; ticked, it is built in a few seconds, and then it is a
 * home with a garden and somebody in it.
 */

/** From one plot to the next. */
export const STEP = 2.15;
const WIDE = 1.66;
const TALL = 0.28;
const EARTH = '#b08e70';

export const HOUSE_KINDS = 9;
export const SITE_KINDS = 6;
/** The one with a crane. */
export const CRANE_SITE = 4;
/** The site that stands where this house will: a park is planted, the rest are built. */
export const siteFor = (kind: number, roll: number) => (kind === 7 ? 5 : roll % 5);

/* ---------- Done ---------- */

const picket = (k: Kit, tone: string) => {
  const half = WIDE / 2 - 0.05;
  k.use('skin', tone);
  const post = (x: number, z: number) => k.stack([[[[-0.017, -0.012], [0.017, -0.012], [0.017, 0.012], [-0.017, 0.012]], 0.03], [[[-0.017, -0.012], [0.017, -0.012], [0.017, 0.012], [-0.017, 0.012]], 0.15]], x, z);
  const count = 11;
  for (let i = 0; i <= count; i += 1) {
    const at = mix(-half, half, i / count);
    post(at, -half);
    post(-half, at);
    post(half, at);
    if (Math.abs(at - 0.05) > 0.17) post(at, half);
  }
  for (const y of [0.06, 0.115]) {
    k.block(0, y, -half, WIDE - 0.1, 0.016, 0.01).block(-half, y, 0, 0.01, 0.016, WIDE - 0.1).block(half, y, 0, 0.01, 0.016, WIDE - 0.1);
    k.block((-half - 0.12) / 2, y, half, half - 0.12, 0.016, 0.01).block((half + 0.22) / 2, y, half, half - 0.22, 0.016, 0.01);
  }
};
const flowers = (k: Kit, x: number, z: number, w: number, count: number, seed = 0) => {
  k.use('ground', '#8a6a50').block(x, 0.03, z, w, 0.014, 0.12);
  for (let i = 0; i < count; i += 1) {
    const at = x + ((i + 0.5) / count - 0.5) * w * 0.94;
    k.use('leaves', '#6f9a4c').lump(at, 0.06, z, 0.035, 0.035, 0.04, 0.2, i, 0);
    k.use('plain', ['#f27aa0', '#fbd14a', '#ffffff', '#b48ae0', '#ee6a4a'][(i + seed) % 5]).ball(at, 0.105, z + ((i % 2) - 0.5) * 0.03, 0.024, 0.02, 0.024, 5);
  }
};
const washing = (k: Kit, x: number, z: number, long: number, turn: number) => k.at(x, 0.03, z, turn, 1, (w) => {
  w.use('wood', '#c9a57a').round(-long / 2, 0, 0, 0.012, 0.014, 0.3, 5).round(long / 2, 0, 0, 0.012, 0.014, 0.3, 5).use('plain', '#efe9de').cable(vec(-long / 2, 0.285, 0), vec(long / 2, 0.285, 0), 0.02, 0.004, 5);
  for (let i = 0; i < 4; i += 1) w.use('plain', ['#f0a8b8', '#ffffff', '#7fb0c8', '#f2d25c'][i]).block(((i + 0.5) / 4 - 0.5) * long * 0.86, 0.15 + (i % 2) * 0.03, 0, long * 0.16, 0.12 - (i % 2) * 0.03, 0.008);
});

/** Where the house itself stands on its plot: its middle, and how wide and deep it is. A park has none. */
export const houseSpot = (kind: number): [x: number, z: number, wide: number, deep: number] =>
  (kind === 6 ? [0, 0.02, 1.08, 0.98] : kind === 4 ? [0.07, -0.12, 1.28, 0.76] : [-0.06, -0.12, 1.02, 0.76]);
/** A home on its own plot, about a step and a half wide. It comes in three parts: the lawn, the house and the garden. */
export const plotHouse = (region: Region, kind: number): Builder => (k) => {
  const { houses, cloth, tree: local } = REGIONS[region];
  const look = houses[kind % houses.length];
  k.use('leaves', '#8fae5f').stack([[soft(WIDE, WIDE, 0.1, 3), 0], [soft(WIDE, WIDE, 0.1, 3), 0.03]]).mark();
  if (kind === 7) {
    // A park.
    k.mark();
    k.use('ground', '#e0d3bb').stack([[ring(24, 0.46, 0), 0.03], [ring(24, 0.46, 0), 0.04]]).block(0, 0.03, 0.62, 0.22, 0.009, 0.42).block(0.62, 0.03, 0, 0.42, 0.009, 0.2);
    k.use('stone', '#e4dccf').lathe(0, 0, [[0.27, 0.03], [0.27, 0.11], [0.23, 0.11], [0.23, 0.07], [0, 0.07]], 20).lathe(0, 0, [[0.05, 0.06], [0.03, 0.2], [0.12, 0.25], [0.12, 0.27], [0, 0.27]], 14).use('water', '#6fc0cc').lathe(0, 0, [[0.23, 0.09], [0, 0.095]], 20).use('skin', '#eaf7f8');
    around(6, (x, z) => k.cable(vec(0, 0.28, 0), vec(x * 0.18, 0.1, z * 0.18), -0.06, 0.006, 6));
    for (const [x, z, h] of [[-0.62, -0.6, 0.78], [0.6, -0.62, 0.66], [-0.62, 0.58, 0.6], [0.12, -0.68, 0.5]]) local(k, x, z, h, 0.03);
    flowers(k, -0.6, 0.02, 0.3, 4); flowers(k, 0.56, 0.62, 0.4, 5, 2);
    // Two on a bench, a child with a balloon.
    k.at(-0.02, 0.04, -0.4, 0, 1, (b) => { b.use('wood', '#b98a5a').block(0, 0.1, 0, 0.36, 0.018, 0.1).lean(0, 0.13, -0.05, [-0.15, 0, 0], 1, (s) => s.block(0, 0, 0, 0.36, 0.09, 0.014)); for (const x of [-0.15, 0.15]) b.use('metal', '#4a4f55').block(x, 0, 0, 0.018, 0.1, 0.09); });
    folk(k, -0.07, 0.035, -0.38, TALL, { ...someone(3), holds: undefined }, { legs: 'sit', arms: [0.8, 0.9] }); folk(k, 0.08, 0.035, -0.38, TALL, { ...someone(4), cut: 'long' }, { legs: 'sit', arms: [0.8, 0.9], turn: -0.2 });
    folk(k, 0.4, 0.03, 0.34, TALL * 0.72, { ...someone(8), cut: 'bob', holds: 'balloon', tone: '#dc4a7c' }, { turn: -2.2, arms: [0.1, 1.8] });
    folk(k, -0.34, 0.03, 0.38, TALL, { ...someone(6), holds: 'camera' }, { turn: 2.4, arms: [1.4, 1.4] });
    return;
  }
  const path = () => k.mark().use('stone', '#dccfba').block(0.05, 0.03, 0.62, 0.22, 0.008, 0.42);
  if (kind === 6) {
    k.use('stone', '#dccfba').block(0, 0.03, 0, 1.16, 0.012, 1.02);
    k.use('windows', look.wall).stack([[soft(1, 0.86, 0.08, 2), 0], [soft(1, 0.86, 0.08, 2), 1.75]]).use('stone', '#ece3d4').stack([[soft(1.06, 0.92, 0.1, 2), 1.75], [soft(1.06, 0.92, 0.1, 2), 1.81]]).use('windows', look.wall).stack([[soft(0.66, 0.56, 0.06, 2), 1.81], [soft(0.66, 0.56, 0.06, 2), 2.14]]).use('stone', '#ece3d4').stack([[soft(0.72, 0.62, 0.06, 2), 2.14], [soft(0.72, 0.62, 0.06, 2), 2.19]]);
    for (let floor = 1; floor < 5; floor += 1) for (const x of [-0.27, 0.27]) k.use('skin', '#fbf3e6').block(x, floor * 0.34, 0.47, 0.34, 0.025, 0.12).use('metal', '#6a7076').block(x, floor * 0.34 + 0.09, 0.525, 0.34, 0.01, 0.01).block(x - 0.16, floor * 0.34, 0.525, 0.01, 0.1, 0.01).block(x + 0.16, floor * 0.34, 0.525, 0.01, 0.1, 0.01).use('leaves', '#7fa556').lump(x + (floor % 2 ? 0.09 : -0.09), floor * 0.34 + 0.05, 0.5, 0.05, 0.04, 0.03, 0.2, floor, 0);
    k.use('lamp', '#ffe0a0').block(0.05, 0.04, 0.434, 0.18, 0.24, 0.012).use('skin', cloth[0]).block(0.05, 0.3, 0.5, 0.34, 0.03, 0.18);
    k.use('wood', '#8a5a42').round(0.2, 2.19, 0, 0.1, 0.1, 0.2, 10).use('metal', '#6a7076').round(0.2, 2.39, 0, 0.01, 0.11, 0.09, 10);
    path();
    for (const x of [-0.6, 0.62]) tree(k, x, 0.62, 0.5, '#7ba055', 0.03);
    folk(k, 0.3, 0.03, 0.66, TALL, someone(14), { turn: 0.5, legs: 'step', arms: [0.35, -0.3] });
    return;
  }
  const floors = 1 + (kind % 3);
  const shop = kind % 2 ? cloth[kind % cloth.length] : false;
  house(k, -0.06, -0.12, 0.98, 0.72, floors, { ...look, shop }, 0, 0.03, 0.32);
  if (kind === 4) house(k, 0.5, 0.02, 0.4, 0.46, 1, houses[(kind + 1) % houses.length], 0, 0.03, 0.3);
  path();
  picket(k, kind % 2 ? '#fdf8f0' : '#e6cda4');
  local(k, 0.62, kind === 4 ? 0.55 : 0.5, 0.56, 0.03);
  if (kind % 2 === 0) local(k, -0.64, 0.5, 0.42, 0.03);
  flowers(k, -0.33, 0.36, 0.46, 6, kind);
  bush(k, 0.32, 0.37, 0.07, '#7fa556', 0.03);
  // The letterbox by the gate.
  k.use('wood', '#c9a57a').round(0.26, 0.03, 0.74, 0.01, 0.012, 0.17, 5).use('skin', cloth[(kind + 1) % cloth.length]).block(0.26, 0.19, 0.74, 0.05, 0.045, 0.08);
  if (shop) {
    k.use('wood', '#b98a5a').round(-0.58, 0.16, 0.56, 0.085, 0.085, 0.012, 10).round(-0.58, 0.03, 0.56, 0.01, 0.03, 0.13, 6);
    k.use('wood', '#8a623f').round(-0.7, 0.03, 0.56, 0.04, 0.035, 0.1, 8);
    folk(k, -0.7, 0.012, 0.56, TALL, someone(kind * 3 + 20), { turn: Math.PI / 2, legs: 'sit', arms: [0.9, 1.1] });
    folk(k, -0.36, 0.03, 0.57, TALL, { ...someone(kind + 24), has: 'apron', tone: cloth[0], holds: 'tray', cut: 'bun' }, { turn: -Math.PI / 2, arms: [0.1, 1.3] });
  } else {
    if (kind !== 4) washing(k, 0.62, -0.35, 0.56, Math.PI / 2);
    // Somebody at the door who waves, or waters the flowers.
    folk(k, 0.13, 0.036, 0.52, TALL, { ...someone(kind * 5 + 31), holds: undefined }, { turn: 0.35, arms: [0.1, 2.7], out: 0.5 });
    if (kind % 4 === 0) { folk(k, -0.42, 0.03, 0.62, TALL, { ...someone(kind + 37), cut: 'sunhat', hat: '#e3c78c', holds: undefined }, { turn: Math.PI, arms: [0.5, 1] }); k.use('metal', '#58b0ba').round(-0.48, 0.15, 0.52, 0.028, 0.03, 0.05, 8).beam(vec(-0.48, 0.17, 0.5), vec(-0.48, 0.2, 0.44), 0.01); }
  }
};

/* ---------- Still to do ---------- */

const bricks = (k: Kit, x: number, z: number, y = 0.04, turn = 0, tone = '#c46a4c') => k.at(x, y, z, turn, 1, (b) => {
  b.use('wood', '#c9a57a').block(0, 0, 0, 0.27, 0.02, 0.2);
  for (let row = 0; row < 3; row += 1) for (let i = 0; i < 3; i += 1) b.use('plain', ['#c46a4c', '#d17c5c', tone][(row + i) % 3]).block((i - 1) * 0.083, 0.02 + row * 0.042, 0, 0.078, 0.038, 0.17);
  b.block(0.02, 0.146, 0.02, 0.078, 0.038, 0.11);
});
const planks = (k: Kit, x: number, z: number, turn: number, y = 0.04) => k.at(x, y, z, turn, 1, (p) => { for (let i = 0; i < 7; i += 1) p.use('wood', ['#d9b07c', '#c99a64', '#e3c090'][i % 3]).block(0, Math.floor(i / 3) * 0.028, (i % 3 - 1) * 0.062 + (i === 6 ? 0.06 : 0), 0.62 - (i % 4) * 0.03, 0.024, 0.055); });
const barrow = (k: Kit, x: number, z: number, turn: number, load = EARTH) => k.at(x, 0.04, z, turn, 1, (b) => {
  b.use('skin', '#3f9ab0').stack([[[[-0.05, -0.05], [0.05, -0.05], [0.05, 0.05], [-0.05, 0.05]], 0.05], [[[-0.09, -0.08], [0.1, -0.08], [0.1, 0.08], [-0.09, 0.08]], 0.13]]).use('ground', load).lump(0, 0.13, 0, 0.08, 0.045, 0.065, 0.2, 2, 1);
  for (const z1 of [-0.055, 0.055]) b.use('metal', '#6a7076').beam(vec(0.12, 0.035, z1 * 0.3), vec(-0.22, 0.13, z1 * 1.2), 0.012);
  b.use('plain', '#2b282e').lean(0.12, 0.035, 0.012, [Math.PI / 2, 0, 0], 1, (w) => w.round(0, -0.024, 0, 0.036, 0.036, 0.024, 10));
});
const cone = (k: Kit, x: number, z: number) => k.use('plain', '#ee6a2c').block(x, 0.035, z, 0.06, 0.008, 0.06).lathe(x, z, [[0.024, 0.043], [0.016, 0.075]], 7).use('plain', '#ffffff').lathe(x, z, [[0.0165, 0.073], [0.011, 0.093]], 7).use('plain', '#ee6a2c').lathe(x, z, [[0.0115, 0.091], [0.004, 0.115]], 7);
const digger = (k: Kit, x: number, z: number, turn: number) => k.at(x, 0.04, z, turn, 1, (d) => {
  for (const s of [-1, 1]) { d.use('plain', '#35333a').stack([[soft(0.42, 0.085, 0.03, 2), 0], [soft(0.44, 0.085, 0.03, 2), 0.045], [soft(0.36, 0.085, 0.03, 2), 0.09]], 0, s * 0.12); for (let i = 0; i < 5; i += 1) d.use('metal', '#6a676f').lean(-0.15 + i * 0.075, 0.042, s * 0.165, [Math.PI / 2, 0, 0], 1, (w) => w.round(0, -0.005, 0, 0.024, 0.024, 0.01, 8)); }
  d.use('metal', '#4a474f').round(0, 0.07, 0, 0.09, 0.09, 0.05, 12).at(0, 0.12, 0, 0.32, 1, (b) => {
    b.use('skin', '#f6b52c').stack([[soft(0.38, 0.27, 0.05, 3), 0], [soft(0.38, 0.27, 0.05, 3), 0.09], [soft(0.34, 0.25, 0.05, 3), 0.11]], -0.04).block(-0.16, 0.1, 0, 0.12, 0.07, 0.24).use('plain', '#35333a').block(-0.1, 0.02, 0.137, 0.2, 0.035, 0.004);
    b.use('glass', '#7fa9b8').block(0.04, 0.1, 0.06, 0.15, 0.17, 0.12).use('skin', '#f6b52c').block(0.04, 0.27, 0.06, 0.18, 0.02, 0.15).use('lamp', '#ff9a3a').round(0, 0.29, 0.06, 0.018, 0.018, 0.024, 8);
    for (const [sx, sz] of [[-0.035, 0], [0.115, 0], [-0.035, 0.12], [0.115, 0.12]]) b.use('skin', '#f6b52c').block(sx, 0.1, sz, 0.014, 0.17, 0.014);
    const [a, c, e] = [vec(0.12, 0.1, -0.06), vec(0.36, 0.34, -0.06), vec(0.56, 0.1, -0.06)];
    b.beam(a, c, 0.05, 0.045).beam(c, e, 0.04, 0.036).use('metal', '#c9ccd0').beam(vec(0.15, 0.13, -0.095), vec(0.29, 0.24, -0.095), 0.014);
    b.use('metal', '#5a575f').at(0.54, -0.02, -0.06, 0, 1, (s) => s.slab([[-0.07, 0.11], [-0.09, 0.03], [-0.02, -0.03], [0.06, -0.01], [0.03, 0.05], [0.03, 0.12]], 0.13)); for (let i = 0; i < 4; i += 1) b.block(0.585, -0.035, -0.11 + i * 0.034, 0.03, 0.016, 0.014);
  });
});
const crane = (k: Kit, x: number, z: number) => k.at(x, 0.04, z, 0.35, 1, (c) => {
  c.use('stone', '#b9b2a7').block(0, 0, 0, 0.26, 0.06, 0.26).use('metal', '#f6b52c');
  const h = 1.72;
  corners(0.045, 0.045, (px, pz) => c.block(px, 0.06, pz, 0.014, h, 0.014));
  for (let i = 0; i < 12; i += 1) { const [y, s] = [0.06 + i * (h / 12), i % 2 ? 1 : -1]; for (const [a, b] of [[[-0.045 * s, 0.045], [0.045 * s, 0.045]], [[0.045, 0.045 * s], [0.045, -0.045 * s]], [[-0.045, -0.045 * s], [-0.045, 0.045 * s]]] as [P2, P2][]) c.beam(vec(a[0], y, a[1]), vec(b[0], y + h / 12, b[1]), 0.008); }
  c.use('skin', '#fdf8f0').block(0.05, h + 0.02, 0.055, 0.12, 0.13, 0.1).use('glass', '#7fa9b8').block(0.085, h + 0.05, 0.062, 0.065, 0.08, 0.1).use('metal', '#f6b52c').beam(vec(0, h + 0.06, 0), vec(0, h + 0.32, 0), 0.03);
  for (const s of [-0.03, 0.03]) c.beam(vec(-0.42, h + 0.1, s), vec(0.98, h + 0.1, s), 0.012); c.beam(vec(0, h + 0.17, 0), vec(0.95, h + 0.15, 0), 0.012);
  for (let i = 0; i < 12; i += 1) c.beam(vec(0.04 + i * 0.078, h + 0.1, i % 2 ? 0.03 : -0.03), vec(0.08 + i * 0.078, h + 0.16, 0), 0.007).beam(vec(0.08 + i * 0.078, h + 0.16, 0), vec(0.118 + i * 0.078, h + 0.1, i % 2 ? -0.03 : 0.03), 0.007);
  c.use('stone', '#8f8a90').block(-0.36, h - 0.03, 0, 0.13, 0.14, 0.09).use('metal', '#6a676f').beam(vec(0, h + 0.38, 0), vec(0.7, h + 0.16, 0), 0.006).beam(vec(0, h + 0.38, 0), vec(-0.38, h + 0.11, 0), 0.006).beam(vec(0.66, h + 0.1, 0), vec(0.66, h - 0.62, 0), 0.006);
  c.use('metal', '#6a676f').beam(vec(0.66, h - 0.62, 0), vec(0.55, h - 0.74, 0), 0.005).beam(vec(0.66, h - 0.62, 0), vec(0.77, h - 0.74, 0), 0.005).use('wood', '#d9b07c').block(0.66, h - 0.8, 0, 0.32, 0.05, 0.1).use('lamp', '#ff5a4a').ball(0, h + 0.4, 0, 0.018, 0.018, 0.018, 6);
});
/** Boards round it, with a gap to get in, and a sign that something is coming. */
const hoarding = (k: Kit) => {
  const half = WIDE / 2 - 0.05;
  k.use('wood', '#e9dcc6');
  corners(half, half, (x, z) => k.block(x, 0, z, 0.045, 0.26, 0.045));
  for (const s of [-1, 1]) k.block(0, 0, -half, 0.035, 0.24, 0.035).block(s * half, 0, 0, 0.035, 0.24, 0.035);
  k.block(-0.18, 0, half, 0.035, 0.24, 0.035).block(0.3, 0, half, 0.035, 0.24, 0.035);
  // Red and white, or in this case pink.
  const rail = (from: P2, to: P2) => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.max(2, Math.round(long / 0.11));
    for (const y of [0.1, 0.19]) for (let i = 0; i < count; i += 1) {
      const [a, b] = [i / count, (i + 1) / count];
      k.use('skin', i % 2 ? '#fdf8f2' : '#dc4a7c').beam(vec(mix(from[0], to[0], a), y, mix(from[1], to[1], a)), vec(mix(from[0], to[0], b), y, mix(from[1], to[1], b)), 0.014, 0.036);
    }
  };
  rail([-half, -half], [half, -half]); rail([-half, -half], [-half, half]); rail([half, -half], [half, half]); rail([-half, half], [-0.18, half]); rail([0.3, half], [half, half]);
};
const mixer = (k: Kit, x: number, z: number, turn: number) => k.at(x, 0.035, z, turn, 1, (m) => { m.use('metal', '#6a676f').beam(vec(-0.09, 0, 0.06), vec(0, 0.16, 0), 0.016).beam(vec(0.09, 0, 0.06), vec(0, 0.16, 0), 0.016).beam(vec(0, 0, -0.1), vec(0, 0.16, 0), 0.016).lean(0, 0.18, 0, [0.7, 0, 0], 1, (d) => d.use('skin', '#ee7a3a').lathe(0, 0, [[0.05, -0.08], [0.095, -0.03], [0.095, 0.05], [0.055, 0.13], [0.045, 0.125]], 14)); });
const footing = (k: Kit, x: number, z: number, w: number, d: number) => k.use('stone', '#cfcac0').block(x, 0.03, z, w, 0.045, d);

const SITES: Builder[] = [
  // Walls going up, brick by brick.
  (k) => {
    footing(k, -0.08, -0.14, 1.08, 0.82);
    const y = 0.075;
    k.use('brick', '#c8705a').block(-0.08, y, -0.5, 1.0, 0.3, 0.07).block(-0.55, y, -0.14, 0.07, 0.24, 0.7).block(0.39, y, -0.28, 0.07, 0.16, 0.4).block(-0.4, y, 0.2, 0.36, 0.16, 0.07).block(0.24, y, 0.2, 0.3, 0.1, 0.07);
    for (let i = 0; i < 5; i += 1) k.block(-0.5 + i * 0.13, y + 0.3, -0.5, 0.11, 0.04 + (4 - i) * 0.03, 0.07);
    k.use('wood', '#d9b07c').block(-0.3, y + 0.16, 0.2, 0.05, 0.17, 0.06).block(-0.16, y + 0.16, 0.2, 0.05, 0.17, 0.06).block(-0.23, y + 0.31, 0.2, 0.2, 0.03, 0.06);
    bricks(k, 0.58, -0.55); bricks(k, 0.58, 0.18, 0.04, 0.4); barrow(k, 0.2, 0.52, 2.6, '#cfcac0');
    folk(k, 0.14, 0.035, 0.36, TALL, worker(1, 'brick'), { turn: Math.PI, arms: [1.1, 1.1] });
    folk(k, -0.25, 0.075, -0.32, TALL, worker(2), { turn: Math.PI + 0.3, arms: [0.3, 1.3] });
    folk(k, 0.62, 0.035, 0.5, TALL, worker(3), { turn: -2.4, legs: 'step', arms: [0.4, 0.4] });
  },
  // The digger, a hole and the heap from it.
  (k) => {
    k.use('ground', '#8a694f').stack([[soft(0.62, 0.52, 0.16, 3), 0.036], [soft(0.62, 0.52, 0.16, 3), 0.042]], -0.4, 0.28).use('ground', '#6d513d').lid(soft(0.5, 0.4, 0.14, 3), 0.045, -0.4, 0.28);
    k.use('ground', '#a27d5e').lump(-0.42, 0.05, -0.44, 0.33, 0.27, 0.27, 0.13, 3, 2).lump(-0.14, 0.04, -0.56, 0.2, 0.15, 0.17, 0.16, 5, 1);
    digger(k, 0.3, -0.06, Math.PI - 0.55);
    folk(k, 0.36, 0.2, 0.0, TALL * 0.8, worker(4), { few: true, turn: -1.2, legs: 'sit', arms: [1, 1] });
    folk(k, -0.1, 0.035, 0.6, TALL, worker(5), { turn: 2.4, arms: [0.1, 2.7], out: 0.4 });
    folk(k, 0.56, 0.035, 0.52, TALL, worker(6, 'papers'), { turn: -2.2, arms: [1.1, 1.1] });
    for (const [x, z] of [[-0.68, 0.02], [-0.04, 0.24], [-0.7, 0.6]]) cone(k, x, z);
    k.use('stone', '#cfcac0'); for (let i = 0; i < 5; i += 1) k.lean(0.42 + (i % 3) * 0.095 + (i > 2 ? 0.05 : 0), 0.08 + (i > 2 ? 0.075 : 0), -0.62, [Math.PI / 2, 0, 0], 1, (p) => p.lathe(0, 0, [[0.045, -0.14], [0.045, 0.14], [0.03, 0.14]], 10));
  },
  // A timber frame, with the rafters on.
  (k) => {
    footing(k, -0.06, -0.12, 1.06, 0.8);
    const [w, d, h] = [0.94, 0.68, 0.36];
    const wood = (a: P3, b: P3, thick = 0.032) => k.use('wood', '#e0b67e').beam(vec(a[0] - 0.06, a[1] + 0.075, a[2] - 0.12), vec(b[0] - 0.06, b[1] + 0.075, b[2] - 0.12), thick);
    for (let i = 0; i <= 5; i += 1) { const x = (i / 5 - 0.5) * w; for (const s of [-1, 1]) wood([x, 0, (s * d) / 2], [x, h, (s * d) / 2]); wood([x, h, d / 2 + 0.05], [x, h + 0.33, 0]); wood([x, h, -d / 2 - 0.05], [x, h + 0.33, 0]); }
    for (let i = 1; i <= 2; i += 1) for (const s of [-1, 1]) wood([(s * w) / 2, 0, (i / 3 - 0.5) * d], [(s * w) / 2, h, (i / 3 - 0.5) * d]);
    for (const s of [-1, 1]) { wood([-w / 2, h, (s * d) / 2], [w / 2, h, (s * d) / 2], 0.036); wood([(s * w) / 2, h, -d / 2], [(s * w) / 2, h, d / 2], 0.036); wood([(s * w) / 2, 0.01, -d / 2], [(s * w) / 2, h, -d / 2 + 0.24], 0.022); }
    wood([-w / 2 - 0.03, h + 0.33, 0], [w / 2 + 0.03, h + 0.33, 0], 0.036); wood([-w / 2, 0.16, d / 2], [-w / 2 + 0.38, 0.16, d / 2], 0.026);
    // Boards on part of the back.
    for (let i = 0; i < 5; i += 1) k.use('wood', i % 2 ? '#d9b07c' : '#e8c592').block(-0.24, 0.075 + i * 0.062, -0.49, 0.6, 0.056, 0.014);
    k.use('wood', '#c98a5a').beam(vec(0.5, 0.04, 0.42), vec(0.34, 0.5, 0.24), 0.018).beam(vec(0.64, 0.04, 0.36), vec(0.48, 0.5, 0.18), 0.018); for (let i = 1; i < 6; i += 1) { const t = i / 6; k.beam(vec(mix(0.5, 0.34, t), mix(0.04, 0.5, t), mix(0.42, 0.24, t)), vec(mix(0.64, 0.48, t), mix(0.04, 0.5, t), mix(0.36, 0.18, t)), 0.012); }
    planks(k, -0.38, 0.56, 0.12);
    k.use('wood', '#c9a57a').block(0.18, 0.15, 0.6, 0.36, 0.02, 0.1); for (const x of [0.05, 0.31]) k.beam(vec(x, 0.15, 0.6), vec(x - 0.03, 0.035, 0.66), 0.014).beam(vec(x, 0.15, 0.6), vec(x + 0.03, 0.035, 0.54), 0.014);
    folk(k, 0.17, 0.035, 0.48, TALL, worker(7, 'hammer'), { turn: 0.2, arms: [0.7, 1.35] });
    folk(k, -0.2, 0.075, -0.06, TALL, worker(8, 'hammer'), { turn: Math.PI - 0.5, arms: [0.2, 2.1] });
  },
  // Walls and windows in, scaffolding round them, the mixer turning.
  (k) => {
    footing(k, -0.08, -0.16, 1.04, 0.78);
    k.use('plain', '#e9d9c0').block(-0.08, 0.075, -0.16, 0.92, 0.62, 0.64).use('stone', '#cfcac0').block(-0.08, 0.695, -0.16, 0.96, 0.03, 0.68);
    for (const x of [-0.38, -0.08, 0.22]) for (const y of [0.16, 0.44]) k.use('plain', '#6d5a50').block(x, y, 0.158, 0.13, 0.17, 0.01).use('wood', '#d9b07c').block(x, y - 0.018, 0.166, 0.17, 0.018, 0.02);
    k.use('brick', '#c8705a'); for (let i = 0; i < 4; i += 1) k.block(-0.42 + i * 0.2, 0.725, -0.44, 0.18, 0.06 + (i % 2) * 0.05, 0.07);
    k.use('metal', '#b9c0c4');
    for (const x of [-0.58, -0.25, 0.08, 0.42]) for (const z of [0.24, 0.4]) k.round(x, 0.035, z, 0.01, 0.01, 0.98, 6);
    for (const y of [0.36, 0.7]) { k.use('wood', '#d9b07c').block(-0.08, y, 0.32, 1.04, 0.018, 0.17).use('metal', '#b9c0c4').block(-0.08, y + 0.14, 0.4, 1.02, 0.01, 0.01).block(-0.08, y + 0.23, 0.4, 1.02, 0.01, 0.01); }
    k.beam(vec(-0.58, 0.04, 0.41), vec(-0.25, 0.36, 0.41), 0.01).beam(vec(0.42, 0.36, 0.41), vec(0.08, 0.7, 0.41), 0.01).use('plain', '#dc4a7c').block(0.25, 0.74, 0.41, 0.3, 0.18, 0.006);
    folk(k, -0.3, 0.378, 0.32, TALL, worker(9), { turn: Math.PI, arms: [0.2, 1.7] }); folk(k, 0.0, 0.718, 0.32, TALL, worker(10, 'brick'), { turn: 1.2, legs: 'step', arms: [1.1, 1.1] });
    mixer(k, 0.58, 0.34, 0.5);
    folk(k, 0.38, 0.035, 0.58, TALL, worker(11), { turn: 1.9, arms: [0.8, 1.1] }); bricks(k, 0.6, -0.5); barrow(k, -0.3, 0.62, 0.2, '#e0d3bb');
  },
  // A tall one: columns, floors and a crane.
  (k) => {
    footing(k, -0.14, -0.12, 0.96, 0.86);
    for (const [y, w] of [[0.075, 0.86], [0.42, 0.86]] as const) { for (const x of [-0.5, -0.14, 0.22]) for (const z of [-0.44, 0.2]) k.use('stone', '#d9d3c8').block(x, y, z, 0.07, 0.31, 0.07); k.use('stone', '#e2ddd2').block(-0.14, y + 0.31, -0.12, w, 0.04, 0.78); }
    k.use('metal', '#a8603a'); for (const x of [-0.5, -0.14, 0.22]) for (const z of [-0.44, 0.2]) for (const s of [-0.015, 0.015]) k.block(x + s, 0.77, z + s, 0.008, 0.14, 0.008);
    k.use('metal', '#b9c0c4').block(-0.14, 0.9, 0.26, 0.86, 0.01, 0.01).block(-0.14, 0.52, 0.26, 0.86, 0.01, 0.01); for (const x of [-0.56, -0.14, 0.28]) k.block(x, 0.43, 0.26, 0.01, 0.16, 0.01).block(x, 0.77, 0.26, 0.01, 0.14, 0.01);
    crane(k, 0.54, -0.5);
    folk(k, -0.32, 0.77, 0.02, TALL, worker(12), { turn: 0.9, arms: [0.1, 2.7], out: 0.4 }); folk(k, 0.05, 0.425, 0.08, TALL, worker(13), { turn: 0.4, legs: 'step', arms: [0.35, -0.3] });
    folk(k, 0.46, 0.035, 0.38, TALL, worker(14, 'papers'), { turn: -2.5, arms: [1.1, 1.1] }); folk(k, 0.26, 0.035, 0.52, TALL, worker(15), { turn: 2.1, arms: [0.1, 1.9] });
    planks(k, -0.42, 0.58, -0.08); for (const x of [0.62, 0.44]) cone(k, x, 0.66);
  },
  // Trees in their sacks, turf in rolls: a park being planted.
  (k) => {
    k.use('leaves', '#8fae5f').block(-0.42, 0.035, -0.3, 0.68, 0.012, 0.86).use('ground', '#8a6a50').stack([[ring(18, 0.24, 0), 0.036], [ring(18, 0.24, 0), 0.046]], 0.34, 0.1).use('stone', '#d9d2c6'); around(9, (x, z, a) => k.at(0.34 + x * 0.25, 0.036, 0.1 + z * 0.25, -a, 1, (b) => b.block(0, 0, 0, 0.06, 0.05, 0.13)));
    for (const [x, z, h] of [[-0.58, -0.55, 0.6], [-0.2, -0.5, 0.5], [-0.58, -0.02, 0.46]]) { tree(k, x, z, h, '#86ad55', 0.04); k.use('wood', '#d9b07c').beam(vec(x - 0.09, 0.035, z), vec(x - 0.01, 0.26, z), 0.013).beam(vec(x + 0.09, 0.035, z), vec(x + 0.01, 0.26, z), 0.013); }
    for (let i = 0; i < 5; i += 1) k.use('leaves', '#7f9f55').lean(0.32 + (i % 3) * 0.12 + (i > 2 ? 0.06 : 0), 0.09 + (i > 2 ? 0.1 : 0), -0.55, [Math.PI / 2, 0, 0], 1, (r) => r.round(0, -0.12, 0, 0.056, 0.056, 0.24, 12)).use('ground', '#8a6a50').lean(0.32 + (i % 3) * 0.12 + (i > 2 ? 0.06 : 0), 0.09 + (i > 2 ? 0.1 : 0), -0.427, [Math.PI / 2, 0, 0], 1, (r) => r.round(0, 0, 0, 0.04, 0.04, 0.004, 10));
    for (const [x, z] of [[-0.4, 0.5], [-0.24, 0.6]]) { k.use('thatch', '#c9a57a').ball(x, 0.09, z, 0.07, 0.065, 0.07, 9); tree(k, x, z, 0.36, TONE.blossom, 0.08); }
    barrow(k, 0.12, 0.52, 0.5, '#6d513d');
    folk(k, -0.12, 0.035, 0.32, TALL, { ...someone(41), cut: 'sunhat', hat: '#e3c78c', has: 'apron', tone: '#4f8a5f', holds: undefined }, { turn: 0.9, arms: [0.8, 0.9] });
    folk(k, -0.36, 0.045, -0.16, TALL, { ...someone(43), cut: 'cap', hat: '#4f8a5f', holds: undefined }, { turn: -2.4, arms: [0.5, 1.1] }); k.use('wood', '#a87a4e').beam(vec(-0.42, 0.05, -0.24), vec(-0.46, 0.27, -0.22), 0.014).use('metal', '#8a8f96').block(-0.417, 0.035, -0.245, 0.05, 0.07, 0.012);
    folk(k, 0.6, 0.035, 0.42, TALL, { ...someone(46), cut: 'bun', holds: 'papers' }, { turn: -1.9, arms: [1.1, 1.1] });
  },
];
/** Bare earth, uneven, with tracks and stones, and boards round it. */
const yard = (k: Kit) => {
  k.use('ground', EARTH).stack([[soft(WIDE, WIDE, 0.1, 2), 0], [soft(WIDE, WIDE, 0.1, 2), 0.035]]);
  k.use('ground', '#a07e61'); for (let i = 0; i < 4; i += 1) k.at(-0.55 + i * 0.36, 0.0355, 0.7 - (i % 2) * 0.05, i * 0.7, 1, (t) => t.block(0, 0, 0, 0.3, 0.003, 0.035).block(0, 0, 0.09, 0.3, 0.003, 0.035));
  for (let i = 0; i < 6; i += 1) k.use('rock', '#c0a88e').lump(Math.sin(i * 7.3) * 0.7, 0.04, Math.cos(i * 4.1) * 0.7, 0.026, 0.02, 0.024, 0.2, i, 0);
  hoarding(k);
};
export const plotSite = (kind: number): Builder => (k) => {
  yard(k);
  SITES[kind](k);
};

/* ---------- Being built ---------- */

/** One storey of scaffolding, about a unit wide and deep: more are put on top of it as the walls go up. */
export const LEVEL = 0.32;
export const scaffold: Builder = (k) => {
  const half = 0.5;
  k.use('metal', '#b9c0c4');
  for (const x of [-half, -0.17, 0.17, half]) for (const z of [-half, half]) k.round(x, 0, z, 0.011, 0.011, LEVEL + 0.02, 6);
  for (const x of [-half, half]) k.round(x, 0, 0, 0.011, 0.011, LEVEL + 0.02, 6);
  for (const s of [-1, 1]) {
    // Boards to walk on, a rail, and one across to keep it straight.
    for (const [y, tone] of [[LEVEL - 0.02, '#d9b07c'], [LEVEL - 0.02, '#e3c090']] as const) k.use('wood', tone).block(0, y, s * (half - (tone === '#d9b07c' ? 0.03 : 0.085)), 1, 0.018, 0.05);
    k.use('wood', '#d9b07c').block(s * (half - 0.03), LEVEL - 0.02, 0, 0.05, 0.018, 0.86);
    k.use('metal', '#b9c0c4').block(0, 0.15, s * half, 1, 0.011, 0.011).block(s * half, 0.15, 0, 0.011, 0.011, 1);
    k.beam(vec(-half, 0.01, s * half), vec(-0.17, LEVEL - 0.02, s * half), 0.01).beam(vec(half, 0.01, s * half), vec(0.17, LEVEL - 0.02, s * half), 0.01);
  }
  k.use('plain', '#dc4a7c').block(0, 0.17, half + 0.008, 0.3, 0.11, 0.005);
};
/** What lies about while a house is put up; a tall one needs a crane. */
export const buildingYard = (isTall: boolean): Builder => (k) => {
  yard(k);
  const [x, z, w, d] = houseSpot(isTall ? 6 : 0);
  footing(k, x, z, w + 0.06, d + 0.06);
  bricks(k, 0.58, 0.62, 0.04, 0.3); planks(k, -0.36, 0.68, 0.06);
  if (isTall) k.at(0.63, 0, -0.63, 0, 1.36, (c) => crane(c, 0, 0));
  else { mixer(k, 0.64, -0.5, 2.2); barrow(k, 0.62, 0.16, 1.9, '#cfcac0'); }
};
/** The three who build it, each at two moments of the same movement. */
export const CREW: [Builder, Builder][] = [
  [folkModel(worker(21, 'hammer'), { arms: [0.7, 2.5] }), folkModel(worker(21, 'hammer'), { arms: [0.7, 1.15] })],
  [folkModel(worker(22, 'hammer'), { arms: [0.3, 2.6] }), folkModel(worker(22, 'hammer'), { arms: [0.3, 1.0] })],
  [folkModel(worker(23, 'brick'), { arms: [1.1, 1.1], legs: 'step' }), folkModel(worker(23, 'brick'), { arms: [1.15, 1.15] })],
];
export const PERSON = TALL;
/** A puff of dust. */
export const puff: Builder = (k) => {
  k.use('skin', '#efe4d6').ball(0, 0, 0, 0.5, 0.42, 0.5, 9).ball(0.36, -0.06, 0.1, 0.32, 0.27, 0.32, 8).ball(-0.32, -0.08, 0.16, 0.34, 0.28, 0.34, 8).ball(0.02, -0.04, -0.34, 0.36, 0.3, 0.34, 8);
};

/* ---------- The ground between them ---------- */

const swings = (k: Kit) => {
  for (const x of [-0.24, 0.24]) k.use('metal', '#dc4a7c').tube([vec(x, 0, -0.14), vec(x, 0.42, 0), vec(x, 0, 0.14)], 0.014, 6);
  k.beam(vec(-0.27, 0.42, 0), vec(0.27, 0.42, 0), 0.022);
  for (const [x, lean] of [[-0.12, 0.08], [0.12, -0.05]]) { k.use('metal', '#8a8f96').beam(vec(x - 0.035, 0.42, 0), vec(x - 0.035, 0.13, lean), 0.005).beam(vec(x + 0.035, 0.42, 0), vec(x + 0.035, 0.13, lean), 0.005).use('wood', '#c98a5a').block(x, 0.12, lean, 0.09, 0.012, 0.045); }
  folk(k, -0.12, 0.045, 0.075, TALL * 0.74, { ...someone(52), holds: undefined }, { legs: 'sit', arms: [2, 2] });
};
/** What the plots nobody needs are used for. */
const GREENS: ((k: Kit) => void)[] = [
  // A playground.
  (k) => {
    k.use('ground', '#e6cfa4').stack([[soft(1.5, 1.4, 0.3, 4), 0], [soft(1.5, 1.4, 0.3, 4), 0.012]]); k.at(-0.38, 0.01, -0.3, 0.2, 1, swings);
    k.at(0.36, 0.01, -0.12, 0.4, 1, (s) => { for (const [x, z] of [[-0.09, -0.32], [0.09, -0.32], [-0.09, -0.14], [0.09, -0.14]]) s.use('wood', '#c98a5a').round(x, 0, z, 0.014, 0.014, 0.52, 6); s.block(0, 0.32, -0.23, 0.2, 0.02, 0.2).use('tile', '#3f9ab0').hip(0, 0.52, -0.23, 0.28, 0.14, 0.28, 0).use('skin', '#f6c445').sheet(10, 2, (u, t) => [mix(-0.075, 0.075, t), 0.335 * (1 - u) ** 1.35 + 0.02, -0.13 + u * 0.48]).sheet(10, 2, (u, t) => [mix(-0.075, 0.075, t), 0.33 * (1 - u) ** 1.35 + 0.012, -0.13 + u * 0.48], undefined, true); for (const e of [-0.08, 0.08]) s.tube(Array.from({ length: 9 }, (_, i) => vec(e, 0.36 * (1 - i / 8) ** 1.35 + 0.03, -0.13 + (i / 8) * 0.48)), 0.012, 5); folk(s, 0, 0.1, 0.02, TALL * 0.7, someone(55), { legs: 'sit', arms: [2.7, 2.7], out: 0.5 }); });
    k.use('wood', '#d9b07c').block(-0.4, 0, 0.42, 0.46, 0.05, 0.4).use('ground', '#f2dfb8').block(-0.4, 0.03, 0.42, 0.4, 0.026, 0.34).lump(-0.44, 0.06, 0.42, 0.07, 0.06, 0.07, 0.1, 1, 1); folk(k, -0.3, 0.035, 0.44, TALL * 0.62, someone(58), { turn: -1.4, legs: 'sit', arms: [1, 1] });
    folk(k, 0.1, 0.012, 0.5, TALL, { ...someone(61), cut: 'long' }, { turn: -2.2, arms: [0.1, 0.2] });
  },
  // A pond with ducks.
  (k) => {
    k.use('rock', '#c9bda9').lathe(0, -0.08, [[0.62, 0], [0.6, 0.05], [0.52, 0.045], [0.5, 0.0]], 22).use('water', '#5fb4c4').lid(ring(22, 0.53, 0), 0.022, 0, -0.08);
    for (const [x, z, a] of [[-0.15, -0.2, 0.6], [0.1, 0.02, 2], [0.24, -0.25, 1.1]]) k.at(x, 0.02, z, a, 1, (d) => d.use('skin', '#fffaf0').ball(0, 0.02, 0, 0.032, 0.025, 0.05, 8).ball(0, 0.062, 0.035, 0.019, 0.02, 0.02, 7).use('plain', '#f39a2c').block(0, 0.055, 0.06, 0.016, 0.008, 0.02));
    for (const [x, z] of [[-0.32, 0.12], [0.3, 0.14], [0.0, -0.42]]) k.use('leaves', '#6f9a4c').lathe(x, z, [[0.06, 0.026], [0, 0.028]], 9).use('plain', '#f27aa0').ball(x, 0.036, z, 0.018, 0.016, 0.018, 6);
    tree(k, -0.66, -0.62, 0.72, TONE.blossom); tree(k, 0.68, -0.6, 0.6, '#7ba055'); folk(k, 0.1, 0, 0.62, TALL, someone(64), { turn: Math.PI, arms: [0.1, 1.2] }); folk(k, 0.28, 0, 0.64, TALL * 0.7, { ...someone(67), cut: 'bob' }, { turn: Math.PI + 0.2, arms: [0.1, 1.3] });
    k.use('wood', '#b98a5a').block(-0.52, 0.1, 0.56, 0.34, 0.018, 0.1).block(-0.64, 0, 0.56, 0.02, 0.1, 0.08).block(-0.4, 0, 0.56, 0.02, 0.1, 0.08);
  },
  // Vegetables in rows.
  (k) => {
    for (let row = 0; row < 5; row += 1) { const z = -0.55 + row * 0.24; k.use('ground', '#8a6a50').stack([[soft(1.2, 0.17, 0.05, 2), 0], [soft(1.14, 0.12, 0.04, 2), 0.035]], -0.08, z); for (let i = 0; i < 8; i += 1) { const x = -0.6 + i * 0.148; k.use('leaves', ['#7fa84c', '#9cc25a', '#5f8f4a', '#8fb04a', '#6f9a4c'][row]).lump(x, 0.06, z, 0.045, row === 2 ? 0.075 : 0.042, 0.045, 0.24, i + row, 0); if (row % 2) k.use('plain', row === 1 ? '#e2483a' : '#f0932c').ball(x + 0.02, 0.07, z + 0.035, 0.022, 0.022, 0.022, 5); } }
    folk(k, 0.66, 0, -0.1, TALL, { ...someone(70), cut: 'sunhat', hat: '#e3c78c', has: 'apron', tone: '#4f7f9a' }, { turn: -1.3, arms: [0.6, 0.9] }); k.at(0.62, 0, 0.5, 0, 1, (s) => s.use('wood', '#c98a5a').block(0, 0, 0, 0.36, 0.3, 0.3).use('tile', '#8a5a4a').gable(0, 0.3, 0, 0.42, 0.14, 0.38, '#c98a5a').use('plain', '#5b3a2a').block(0, 0, 0.152, 0.12, 0.2, 0.01));
    k.use('wood', '#8a623f').beam(vec(-0.72, 0, 0.62), vec(-0.72, 0.34, 0.62), 0.016).beam(vec(-0.86, 0.23, 0.62), vec(-0.58, 0.23, 0.62), 0.014).use('plain', '#dc4a7c').block(-0.72, 0.13, 0.62, 0.13, 0.13, 0.05).use('thatch', '#e3c78c').ball(-0.72, 0.31, 0.62, 0.045, 0.045, 0.045, 8).lathe(-0.72, 0.62, [[0.085, 0.34], [0.04, 0.35], [0, 0.42]], 9);
  },
  // Lunch on the grass.
  (k) => {
    k.at(-0.12, 0.004, 0.12, 0.3, 1, (b) => { for (let i = 0; i < 6; i += 1) for (let j = 0; j < 5; j += 1) b.use('plain', (i + j) % 2 ? '#fdf8f2' : '#dc4a7c').block((i - 2.5) * 0.12, 0, (j - 2) * 0.12, 0.12, 0.008, 0.12); b.use('thatch', '#c9a57a').block(0.18, 0.008, -0.12, 0.17, 0.09, 0.11).use('plain', '#fdf8f0').round(-0.05, 0.008, 0.02, 0.05, 0.04, 0.012, 9).use('plain', '#e2483a').ball(-0.05, 0.034, 0.02, 0.024, 0.024, 0.024, 6); });
    folk(k, -0.36, -0.085, 0.14, TALL, { ...someone(73), cut: 'long' }, { turn: 1.2, legs: 'sit', arms: [0.5, 1.1] }); folk(k, 0.08, -0.085, 0.3, TALL, someone(76), { turn: -2.3, legs: 'sit', arms: [0.5, 1] });
    tree(k, -0.5, -0.48, 0.95, '#7ba055'); tree(k, 0.55, -0.55, 0.78, TONE.blossom); k.at(0.52, 0, 0.42, -0.5, 1, (d) => { d.use('skin', '#c98a4a').ball(0, 0.09, 0, 0.035, 0.04, 0.08, 9).ball(0, 0.15, 0.09, 0.034, 0.034, 0.036, 8).ball(0, 0.14, 0.125, 0.016, 0.014, 0.022, 6).ball(0, 0.145, 0.146, 0.008, 0.007, 0.006, 5); for (const [x, z] of [[-0.02, 0.05], [0.02, 0.05], [-0.02, -0.05], [0.02, -0.05]]) d.beam(vec(x, 0.08, z), vec(x, 0, z), 0.014); d.beam(vec(0, 0.11, -0.07), vec(0, 0.17, -0.11), 0.012); for (const s of [-1, 1]) d.use('plain', '#8a5a34').ball(s * 0.03, 0.17, 0.08, 0.01, 0.024, 0.014, 5); });
    folk(k, 0.74, 0, 0.62, TALL * 0.75, someone(79), { turn: -2.2, arms: [0.2, 1.4] });
  },
];

/** The lawn and lanes the town stands on. */
export const townGround = (across: number, rows: number, count: number, region: Region): Builder => (k) => {
  const [w, d] = [across * STEP + 1.5, rows * STEP + 1.5];
  const { tree: local, cloth } = REGIONS[region];
  k.use('leaves', '#87a35e').stack([[soft(w, d, 0.5, 5), 0], [soft(w, d, 0.5, 5), 0.06]]);
  const lane = (x: number, z: number, long: number, wide: number, turned: boolean, y: number) => {
    k.use('stone', '#c9bfb0').block(x, y - 0.004, z, turned ? wide + 0.06 : long, 0.02, turned ? long : wide + 0.06).use('ground', '#e2d6c4').block(x, y, z, turned ? wide : long, 0.02, turned ? long : wide);
  };
  for (let row = 0; row <= rows; row += 1) lane(0, (row - rows / 2) * STEP, across * STEP + 0.34, 0.34, false, 0.05);
  for (let column = 0; column <= across; column += 1) lane((column - across / 2) * STEP, 0, rows * STEP + 0.34, 0.3, true, 0.049);
  for (let i = count; i < across * rows; i += 1) k.at(((i % across) - (across - 1) / 2) * STEP, 0.06, (Math.floor(i / across) - (rows - 1) / 2) * STEP, 0, 1, GREENS[(i - count) % GREENS.length]);
  // A lamp at every other crossing, a square with a flag at each corner of the town.
  for (let row = 0; row <= rows; row += 1) for (let column = row % 2; column <= across; column += 2) streetLamp(k, (column - across / 2) * STEP + 0.21, (row - rows / 2) * STEP + 0.23, 0.46, 0.06);
  corners(w / 2 - 0.42, d / 2 - 0.42, (x, z, i) => flag(k, x, 0.06, z, 0.85, cloth[i % cloth.length]));
  // Trees, flowers and benches along the edge.
  for (let i = 0; i < across * 2; i += 1) {
    const side = i % 2 ? 1 : -1;
    const x = (Math.floor(i / 2) - (across - 1) / 2) * STEP;
    const z = side * (d / 2 - 0.3);
    local(k, x + 0.42, z, 0.6 + (i % 3) * 0.12, 0.05);
    for (let j = 0; j < 4; j += 1) k.use('leaves', ['#f0a8b8', '#7fa556', '#f6c9d4', '#93b05e'][(i + j) % 4]).lump(x - 0.55 + j * 0.13, 0.09, z + Math.sin(j * 2) * 0.05, 0.075, 0.06, 0.07, 0.24, i + j, 0);
    if (i % 3 === 0) { k.use('wood', '#b98a5a').block(x + 0.02, 0.15, z, 0.34, 0.018, 0.1).block(x - 0.1, 0.05, z, 0.02, 0.1, 0.08).block(x + 0.14, 0.05, z, 0.02, 0.1, 0.08); folk(k, x + 0.05, 0.085, z, TALL, someone(i * 3 + 82), { turn: side > 0 ? Math.PI : 0, legs: 'sit', arms: [0.8, 1] }); }
  }
  for (let i = 0; i < rows * 2; i += 1) { const side = i % 2 ? 1 : -1; const z = (Math.floor(i / 2) - (rows - 1) / 2) * STEP; local(k, side * (w / 2 - 0.3), z + 0.4, 0.56 + (i % 3) * 0.1, 0.05); bush(k, side * (w / 2 - 0.3), z - 0.35, 0.12, '#7fa556', 0.05); }
};

/** Who walks about, and along which rectangles: middle, half its size, how high. */
export interface Stroll { look: number; x: number; z: number; w: number; d: number; y: number; from: number; pace: number; tall: number }
const some = (seed: number) => { const roll = Math.sin(seed * 127.1 + 3.7) * 43758.5453; return roll - Math.floor(roll); };
export const townStrolls = (across: number, rows: number, y: number): Stroll[] => Array.from({ length: Math.min(26, Math.max(8, Math.round(across * rows * 0.6))) }, (_, i) => {
  const [c, r] = [Math.floor(some(i) * across), Math.floor(some(i + 50) * rows)];
  const [long, deep] = [1 + Math.floor(some(i + 90) * Math.min(2, across - c)), 1 + Math.floor(some(i + 130) * Math.min(2, rows - r))];
  const side = i % 2 ? 0.075 : -0.075;
  return { look: i % WALKERS.length, x: (c + long / 2 - across / 2) * STEP, z: (r + deep / 2 - rows / 2) * STEP, w: (long * STEP) / 2 + side, d: (deep * STEP) / 2 + side, y, from: some(i + 170), pace: (i % 2 ? 1 : -1) * (0.2 + some(i + 210) * 0.07), tall: TALL * (0.95 + some(i + 250) * 0.12) };
});
export const streetStrolls = (y: number, lotAt: (i: number) => P2): Stroll[] => Array.from({ length: 18 }, (_, i) => {
  const [x, z] = lotAt(i % 6);
  return { look: (i * 5 + Math.floor(i / 6)) % WALKERS.length, x, z, w: 2.27, d: 2.22, y, from: ((i * 0.37) % 1 + 0.05 * Math.floor(i / 6)) % 1, pace: (i % 2 ? 1 : -1) * (0.26 + some(i) * 0.08), tall: 0.31 * (0.95 + some(i + 20) * 0.12) };
});
