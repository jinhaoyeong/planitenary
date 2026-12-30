import { TAU, around, corners, mix, rect, ring, soft, vec, type Builder, type Kit, type P2 } from '../kit';
import { TONE, box, cornice, palm, people, plot, pond, rockAt, tree } from './parts';

/** Towers: lattices, needles with a room at the top, and skyscrapers that can be told apart. */

type Levels = [half: number, y: number][];
/** The half width of a tapering tower at some height. */
const halfAt = (levels: Levels, y: number) => {
  for (let i = 1; i < levels.length; i += 1) {
    const [[a, y0], [b, y1]] = [levels[i - 1], levels[i]];
    if (y <= y1) return mix(a, b, (y - y0) / (y1 - y0));
  }
  return levels[levels.length - 1][0];
};
const SIDES = [[1, 0, 0, 1], [1, 0, 0, -1], [0, 1, 1, 0], [0, 1, -1, 0]] as const;
/** Four legs with crossed bracing between them. */
export const lattice = (k: Kit, levels: Levels, options: { tone?: string; other?: string; leg?: number; brace?: number; panels?: number; bands?: number } = {}) => {
  const { tone = '#b9bfc4', other = tone, leg = 0.05, brace = 0.02, panels = 14, bands = 6 } = options;
  const [low, high] = [levels[0][1], levels[levels.length - 1][1]];
  // Panels are about as tall as they are wide.
  const cuts = [low];
  let y = low;
  const share = Array.from({ length: panels }, (_, i) => halfAt(levels, mix(low, high, i / panels)) + 0.04);
  const all = share.reduce((sum, value) => sum + value, 0);
  share.forEach((value) => cuts.push((y += ((high - low) * value) / all)));
  for (let i = 0; i < panels; i += 1) {
    const [y0, y1] = [cuts[i], cuts[i + 1]];
    const [a, b] = [halfAt(levels, y0), halfAt(levels, y1)];
    k.use('metal', Math.floor((i / panels) * bands) % 2 ? other : tone);
    const thick = mix(leg, leg * 0.4, i / panels);
    const thin = mix(brace, brace * 0.6, i / panels);
    corners(1, 1, (sx, sz) => k.beam(vec(sx * a, y0, sz * a), vec(sx * b, y1, sz * b), thick));
    for (const [dx, dz, ox, oz] of SIDES) {
      k.beam(vec(-dx * a + ox * a, y0, -dz * a + oz * a), vec(dx * b + ox * b, y1, dz * b + oz * b), thin).beam(vec(dx * a + ox * a, y0, dz * a + oz * a), vec(-dx * b + ox * b, y1, -dz * b + oz * b), thin);
      k.block(ox * b, y1 - thin / 2, oz * b, dx ? b * 2 : thin, thin, dz ? b * 2 : thin);
    }
  }
};
const greens = (k: Kit, r: number, count: number, h = 0.36, tone = '#6f9d55', start = 0.2) => around(count, (x, z, _, i) => tree(k, x * r, z * r, h * (0.9 + (i % 3) * 0.12), tone, 0.03), start);

export const tokyoTower: Builder = (k) => {
  plot(k, rect(2.6, 2.6), '#b9c4a0', 0.04);
  const levels: Levels = [[0.72, 0.03], [0.46, 0.62], [0.29, 1.3], [0.2, 2.1], [0.13, 2.95], [0.07, 3.75]];
  lattice(k, levels, { tone: '#e2502e', other: '#f4efe6', leg: 0.075, brace: 0.026, panels: 18, bands: 7 });
  // Arches between its feet, and the building under it.
  k.use('metal', '#e2502e');
  for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) k.at(0, 0, 0, turn, 1, (a) => a.tube(Array.from({ length: 11 }, (_, i) => { const t = (i / 10) * Math.PI; return vec(Math.cos(t) * 0.56, 0.05 + Math.sin(t) * 0.5, 0.7 - Math.sin(t) * 0.2); }), 0.022, 6));
  k.use('windows', '#e9e4da').block(0, 0.03, 0, 0.72, 0.34, 0.72).use('plain', '#f3efe7').block(0, 0.37, 0, 0.76, 0.03, 0.76);
  k.use('plain', '#f6f2ea').block(0, 1.5, 0, 0.66, 0.05, 0.66).use('glass', '#7fa2b8').block(0, 1.55, 0, 0.62, 0.19, 0.62).use('plain', '#f6f2ea').block(0, 1.74, 0, 0.68, 0.05, 0.68);
  k.use('glass', '#7fa2b8').round(0, 2.7, 0, 0.2, 0.18, 0.13, 16).use('plain', '#f6f2ea').round(0, 2.83, 0, 0.21, 0.21, 0.03, 16);
  k.use('metal', '#f4efe6').round(0, 3.75, 0, 0.03, 0.05, 0.3, 8).use('metal', '#e2502e').round(0, 4.05, 0, 0.018, 0.026, 0.3, 8).use('metal', '#f4efe6').round(0, 4.35, 0, 0.004, 0.014, 0.4, 6);
  greens(k, 1.12, 9);
  people(k, 6, 0, 1.08, 1.4, 0.2, 0.045);
};
export const eiffel: Builder = (k) => {
  plot(k, rect(2.9, 2.9), '#a9bd80', 0.03);
  k.use('ground', '#ddd1ba').block(0, 0, 0, 0.62, 0.036, 2.9).block(0, 0, 0, 2.9, 0.036, 0.62);
  const iron = '#8c6b50';
  const curve = (y: number) => 0.9 * Math.exp(-y * 0.86) + 0.035;
  k.use('metal', iron);
  // Each foot is a lattice of its own up to the second floor.
  const width = (y: number) => 0.3 * Math.exp(-y * 0.55);
  const cuts = [0.03, 0.22, 0.42, 0.62, 0.84, 1.06, 1.28, 1.5];
  corners(1, 1, (sx, sz) => {
    k.use('stone', '#cfc3ae').block(sx * (curve(0) - 0.15), 0, sz * (curve(0) - 0.15), 0.42, 0.07, 0.42).use('metal', iron);
    for (let i = 1; i < cuts.length; i += 1) {
      const [y0, y1] = [cuts[i - 1], cuts[i]];
      const at = (y: number, u: number, v: number) => vec(sx * (curve(y) - u * width(y)), y, sz * (curve(y) - v * width(y)));
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) k.beam(at(y0, u, v), at(y1, u, v), 0.03);
      for (const [a, b] of [[[0, 0], [1, 0]], [[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 1], [1, 1]]]) k.beam(at(y0, a[0], a[1]), at(y1, b[0], b[1]), 0.013).beam(at(y0, b[0], b[1]), at(y1, a[0], a[1]), 0.013).beam(at(y1, a[0], a[1]), at(y1, b[0], b[1]), 0.013);
    }
  });
  for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) k.at(0, 0, 0, turn, 1, (a) => {
    for (const r of [0.5, 0.45]) a.tube(Array.from({ length: 15 }, (_, i) => { const t = (i / 14) * Math.PI; const y = 0.1 + Math.sin(t) * (r + 0.02); return vec(Math.cos(t) * r, y, curve(y) - 0.03); }), 0.015, 5);
    for (let i = 1; i < 14; i += 1) { const t = (i / 14) * Math.PI; const [y0, y1] = [0.1 + Math.sin(t) * 0.47, 0.1 + Math.sin(t) * 0.52]; a.beam(vec(Math.cos(t) * 0.45, y0, curve(y0) - 0.03), vec(Math.cos(t) * 0.5, y1, curve(y1) - 0.03), 0.01); }
  });
  for (const [y, out] of [[0.66, 0.1], [1.5, 0.06]]) { const s = curve(y) * 2 + out; k.use('metal', '#7c5e46').block(0, y, 0, s, 0.05, s).use('metal', iron).block(0, y + 0.05, 0, s + 0.05, 0.025, s + 0.05); const n = Math.round(s / 0.07); for (const [dx, dz, ox, oz] of SIDES) for (let i = 0; i <= n; i += 1) k.block((dx * (i / n - 0.5) + ox * 0.5) * s, y + 0.075, (dz * (i / n - 0.5) + oz * 0.5) * s, 0.01, 0.055, 0.01); }
  lattice(k, [[curve(1.55), 1.57], [curve(2.1), 2.1], [curve(2.8), 2.8], [0.075, 3.6]], { tone: iron, leg: 0.05, brace: 0.018, panels: 13 });
  k.use('metal', '#7c5e46').block(0, 3.58, 0, 0.27, 0.035, 0.27).use('glass', '#6d7f88').block(0, 3.615, 0, 0.2, 0.09, 0.2).use('metal', iron).dome(0, 3.7, 0, 0.085, 0.09).round(0, 3.78, 0, 0.008, 0.02, 0.42, 6);
  for (let i = 0; i < 5; i += 1) for (const side of [-1, 1]) tree(k, side * 0.98, -1.2 + i * 0.6, 0.4, '#6c9853', 0.03);
  people(k, 11, 0, 0.8, 0.8, 1.1, 0.04);
};
/** A lattice tower over a park, with the time on it. */
export const tvTower: Builder = (k) => {
  plot(k, rect(2.6, 2.4), '#a9bd80', 0.03);
  lattice(k, [[0.58, 0.03], [0.34, 0.7], [0.2, 1.7], [0.1, 3]], { tone: '#d8583a', other: '#4f7f68', leg: 0.06, brace: 0.022, panels: 15, bands: 1 });
  k.use('windows', '#e6e0d5').block(0, 0.05, 0, 0.9, 0.3, 0.9).use('plain', '#f2eee6').block(0, 0.35, 0, 0.96, 0.03, 0.96);
  k.use('plain', '#e9e4da').block(0, 1.92, 0, 0.52, 0.05, 0.52).use('glass', '#7fa2b8').block(0, 1.97, 0, 0.48, 0.2, 0.48).use('plain', '#e9e4da').block(0, 2.17, 0, 0.54, 0.05, 0.54);
  k.use('metal', '#33363b').block(0, 1.42, 0.27, 0.42, 0.18, 0.03).use('lamp', '#ff8a5a');
  for (const x of [-0.13, -0.05, 0.05, 0.13]) k.block(x, 1.46, 0.286, 0.045, 0.1, 0.012);
  k.use('metal', '#d8583a').round(0, 3, 0, 0.02, 0.05, 0.3, 8).round(0, 3.3, 0, 0.004, 0.014, 0.5, 6);
  k.use('ground', '#e0d4bd').block(0, 0, 0.9, 0.42, 0.036, 0.6);
  pond(k, 0.75, 0.85, 0.6, 0.42);
  greens(k, 1.12, 8);
  for (let i = 0; i < 5; i += 1) k.use('leaves', ['#e07a9a', '#f0c25a', '#e2643f', '#f2a9c0', '#b98ad0'][i]).block(-0.95 + i * 0.12, 0.03, 0.85, 0.1, 0.05, 0.42);
};

interface Pod { y: number; r: number; h: number; glass?: string; shape?: 'drum' | 'cup' | 'disc' | 'ball' | 'octagon'; tone?: string }
interface NeedleOptions { height: number; r?: [top: number, bottom: number]; tone?: string; pods: Pod[]; mast?: number; mastTone?: string; foot?: 'legs' | 'dome' | 'hall' | 'hill' | 'none'; ribs?: number; sides?: number; stuff?: 'stone' | 'plain' | 'glass' | 'metal' }
/** A slender tower with a room to look out from. */
export const needle = ({ height, r = [0.09, 0.2], tone = '#dcd8d0', pods, mast = 1, mastTone = '#d9dcdd', foot = 'hall', ribs = 0, sides = 20, stuff = 'plain' }: NeedleOptions): Builder => (k) => {
  const ground = foot === 'hill' ? 0.42 : 0.04;
  if (foot === 'hill') { k.use('leaves', '#7f9f5c').lathe(0, 0, [[1.55, -0.12], [1.4, 0.06], [1, 0.27], [0.55, 0.42], [0.4, 0.44]], 30); around(16, (x, z, _, i) => tree(k, x * (0.75 + (i % 3) * 0.24), z * (0.75 + (i % 3) * 0.24), 0.4, i % 4 ? '#567f4a' : TONE.blossom, 0.34 - (i % 3) * 0.13)); }
  else plot(k, ring(34, 1.35, 0), '#b9c4a0', 0.04);
  const at = (t: number) => mix(r[1], r[0], 1 - (1 - t) ** 2.4);
  k.use(stuff, tone).lathe(0, 0, Array.from({ length: 11 }, (_, i): [number, number] => [at(i / 10), ground + ((height - ground) * i) / 10]), sides);
  if (ribs) { k.use('metal', '#b9c0c4'); around(ribs, (x, z) => k.tube(Array.from({ length: 9 }, (_, i) => vec(x * at(i / 8) * 1.02, mix(ground, height, i / 8), z * at(i / 8) * 1.02)), 0.014, 5)); }
  if (foot === 'legs') { k.use(stuff, tone); around(3, (x, z) => k.tube([vec(x * 0.85, 0.02, z * 0.85), vec(x * 0.4, 0.42, z * 0.4), vec(x * r[1] * 0.8, 1.05, z * r[1] * 0.8)], (t) => mix(0.11, 0.05, t), 10), 0.5); }
  if (foot === 'dome') k.use('glass', '#7f9fb0').lathe(0, 0, [[0.72, 0.03], [0.68, 0.17], [0.5, 0.29], [0.24, 0.34]], 30).use('stone', '#d5d0c6').lathe(0, 0, [[0.86, 0.03], [0.86, 0.08], [0.72, 0.09]], 30);
  if (foot === 'hall') { k.use('glass', '#8aa7b5').round(0, 0.04, 0, 0.58, 0.58, 0.24, 28).use('plain', '#efebe3').round(0, 0.28, 0, 0.66, 0.66, 0.035, 28); around(12, (x, z) => k.round(x * 0.61, 0.04, z * 0.61, 0.014, 0.014, 0.24, 6)); }
  for (const { y, r: wide, h, glass = '#7299b0', shape = 'drum', tone: own = '#efebe3' } of pods) {
    const facets = shape === 'octagon' ? 8 : 32;
    if (shape === 'ball') k.use('glass', glass).ball(0, y + h / 2, 0, wide, h / 2, wide, 26).use('metal', '#cfd4d6').lean(0, y + h / 2, 0, [Math.PI / 2, 0, 0], 1, (a) => a.hoop(0, 0, 0, wide * 1.01, wide * 0.05));
    else {
      const under: [number, number][] = shape === 'cup' ? [[at(1) * 1.1, y - h * 0.7], [wide * 0.55, y - h * 0.35], [wide * 0.96, y]] : shape === 'disc' ? [[wide * 0.4, y - h * 0.4], [wide, y]] : [[wide * 0.62, y - h * 0.32], [wide * 0.98, y]];
      k.use('plain', own).lathe(0, 0, under, facets).use('glass', glass).lathe(0, 0, [[wide * 0.98, y], [wide * 1.02, y + h * 0.55], [wide * 0.96, y + h * 0.78]], facets);
      k.use('plain', own).lathe(0, 0, [[wide * 1.04, y + h * 0.36], [wide * 1.075, y + h * 0.4], [wide * 1.04, y + h * 0.44]], facets).lathe(0, 0, [[wide * 1.04, y + h * 0.78], [wide * 1.04, y + h * 0.86], [wide * 0.6, y + h], [at(1), y + h * 1.12]], facets);
      k.use('lamp', '#ffd9a0').lathe(0, 0, [[wide * 1.045, y + h * 0.8], [wide * 1.05, y + h * 0.83], [wide * 1.045, y + h * 0.85]], facets);
    }
  }
  if (mast) {
    const y = height - 0.02;
    k.use('metal', mastTone).lathe(0, 0, [[0.055, y], [0.045, y + mast * 0.3], [0.03, y + mast * 0.31], [0.026, y + mast * 0.6], [0.014, y + mast * 0.61], [0.01, y + mast * 0.86], [0.003, y + mast]], 8);
    for (let i = 0; i < 3; i += 1) k.use('metal', i % 2 ? '#d85a44' : mastTone).round(0, y + mast * (0.12 + i * 0.17), 0, 0.055 - i * 0.012, 0.055 - i * 0.012, 0.03, 8);
  }
  if (foot !== 'hill') greens(k, 1.12, 8, 0.36);
  people(k, 5, 0, foot === 'hill' ? 0.4 : 0.95, 0.9, 0.16, foot === 'hill' ? 0.42 : 0.045);
};
export const seoulTower = needle({ height: 2.9, r: [0.1, 0.15], pods: [{ y: 2.05, r: 0.33, h: 0.42 }, { y: 1.6, r: 0.24, h: 0.2, shape: 'disc' }], mast: 1.5, foot: 'hill', mastTone: '#e9e6e0' });
export const cnTower = needle({ height: 3.4, r: [0.075, 0.24], pods: [{ y: 2.35, r: 0.38, h: 0.32, shape: 'cup' }, { y: 3.05, r: 0.15, h: 0.13, shape: 'disc' }], mast: 1.3, foot: 'legs', tone: '#d2cec6' });
export const klTower = needle({ height: 2.95, r: [0.12, 0.23], pods: [{ y: 2.2, r: 0.4, h: 0.44, shape: 'cup', glass: '#8b6f86' }], mast: 1.25, foot: 'dome', ribs: 12 });
export const macauTower = needle({ height: 3.1, r: [0.1, 0.25], pods: [{ y: 2.45, r: 0.31, h: 0.36, shape: 'cup' }, { y: 2.12, r: 0.2, h: 0.12, shape: 'disc' }], mast: 1.15, foot: 'legs' });
export const pandaTower = needle({ height: 3.05, r: [0.11, 0.24], pods: [{ y: 2.25, r: 0.4, h: 0.5, shape: 'ball', glass: '#8a6fa0' }, { y: 1.78, r: 0.22, h: 0.14, shape: 'disc' }], mast: 1.2, foot: 'dome', ribs: 8 });
export const skyTower = needle({ height: 2.95, r: [0.09, 0.17], pods: [{ y: 2.1, r: 0.32, h: 0.24 }, { y: 2.42, r: 0.25, h: 0.18 }, { y: 2.75, r: 0.14, h: 0.12, shape: 'disc' }], mast: 1.35, foot: 'legs' });
export const sydneyTower = needle({ height: 2.85, r: [0.07, 0.1], pods: [{ y: 2.12, r: 0.36, h: 0.56, glass: '#d8a94a', tone: '#d9b566' }], mast: 0.95, foot: 'hall', tone: '#c8b27c', ribs: 14 });
export const kyotoTower: Builder = (k) => {
  plot(k, rect(2.4, 2.2), '#c9c0b2', 0.04, 'stone');
  k.use('windows', '#eae5db').block(0, 0.04, 0, 1.7, 0.95, 1.35).use('plain', '#f5f1e9');
  cornice(k, 1.7, 1.35, 0.97, 0.04, 0.06);
  for (let i = 0; i < 4; i += 1) k.block(0, 0.24 + i * 0.2, 0, 1.74, 0.022, 1.39);
  k.use('plain', '#f7f4ee').lathe(0, 0, [[0.36, 1.03], [0.28, 1.12], [0.2, 1.3], [0.165, 1.6], [0.15, 2.2], [0.17, 2.7], [0.24, 2.84]], 30);
  k.use('plain', '#d9452f').lathe(0, 0, [[0.26, 2.84], [0.3, 2.88], [0.3, 2.91]], 30).use('glass', '#7ba0b5').lathe(0, 0, [[0.3, 2.91], [0.31, 3.05]], 30).use('plain', '#f7f4ee').lathe(0, 0, [[0.33, 3.05], [0.33, 3.09], [0.2, 3.13]], 30).use('plain', '#d9452f').round(0, 3.12, 0, 0.17, 0.19, 0.1, 24).use('plain', '#f7f4ee').lathe(0, 0, [[0.14, 3.22], [0.07, 3.3], [0.035, 3.4], [0.02, 3.8], [0.004, 4.1]], 12);
  for (const [x, z] of [[-1, 0.92], [-0.35, 0.95], [0.35, 0.95], [1, 0.92]]) tree(k, x, z, 0.36, TONE.blossom, 0.03);
  people(k, 7, 0, 0.82, 1.7, 0.12, 0.045);
};
export const skytree: Builder = (k) => {
  plot(k, ring(34, 1.4, 0), '#b9c4a0', 0.04);
  k.use('glass', '#8aa7b5').block(0, 0.04, 0, 1.45, 0.24, 0.95).use('plain', '#efebe3').block(0, 0.28, 0, 1.52, 0.035, 1.02);
  const at = (y: number) => mix(0.4, 0.13, Math.min(1, y / 2.7) ** 0.72);
  k.use('metal', '#e3e8eb');
  // A triangle at its foot that turns into a circle on the way up.
  const spot = (a: number, y: number) => { const t = Math.min(1, y / 1.6); const r = at(y) * (1 + 0.16 * (1 - t) * Math.cos(a * 3)); return vec(Math.cos(a) * r, y, Math.sin(a) * r); };
  const [turns, rows] = [15, 17];
  for (let i = 0; i < turns; i += 1) for (let j = 0; j < rows; j += 1) {
    const [a, b, y0, y1] = [(i / turns) * TAU, ((i + 1) / turns) * TAU, 0.05 + (j / rows) * 3.05, 0.05 + ((j + 1) / rows) * 3.05];
    k.beam(spot(a, y0), spot(a, y1), 0.016);
    if (j % 2) k.beam(spot(a, y0), spot(b, y1), 0.012).beam(spot(a, y1), spot(b, y1), 0.013);
    else k.beam(spot(b, y0), spot(a, y1), 0.012).beam(spot(a, y1), spot(b, y1), 0.013);
  }
  k.use('plain', '#cfd6da').lathe(0, 0, [[0.09, 0.05], [0.075, 3.1]], 12);
  for (const [y, r, h] of [[2.18, 0.31, 0.3], [2.82, 0.22, 0.2]]) k.use('plain', '#eef1f2').lathe(0, 0, [[r * 0.5, y - h * 0.5], [r * 0.92, y]], 30).use('glass', '#7299b0').lathe(0, 0, [[r * 0.92, y], [r * 1.05, y + h * 0.7]], 30).use('plain', '#eef1f2').lathe(0, 0, [[r * 1.09, y + h * 0.7], [r * 1.09, y + h * 0.8], [r * 0.5, y + h]], 30);
  k.use('metal', '#dfe4e7').lathe(0, 0, [[0.07, 3.1], [0.065, 3.6], [0.05, 3.62], [0.045, 4.05], [0.028, 4.07], [0.022, 4.5], [0.004, 4.8]], 10);
  greens(k, 1.18, 9, 0.38);
  people(k, 6, 0, 0.8, 1.3, 0.2, 0.045);
};
/** A lattice in the shape of a lotus stem. */
export const cairoTower: Builder = (k) => {
  plot(k, ring(32, 1.2, 0), '#b4bd86', 0.04);
  k.use('stone', '#d9c7a4').round(0, 0.04, 0, 0.42, 0.46, 0.18, 24).use('plain', '#c9b48e').round(0, 0.2, 0, 0.12, 0.14, 2.9, 14);
  const at = (t: number) => mix(0.27, 0.18, Math.sin(t * Math.PI * 0.62)) + 0.14 * Math.max(0, t - 0.82) * 5;
  k.use('stone', '#e0cfae');
  for (const way of [-1, 1]) around(12, (_, __, a) => k.tube(Array.from({ length: 15 }, (___, i) => { const t = i / 14; return vec(Math.cos(a + way * t * 2.2) * at(t), 0.2 + t * 2.75, Math.sin(a + way * t * 2.2) * at(t)); }), 0.017, 5));
  k.use('stone', '#d9c7a4').lathe(0, 0, [[0.3, 2.92], [0.42, 3], [0.42, 3.05]], 28).use('glass', '#7299b0').round(0, 3.05, 0, 0.36, 0.36, 0.16, 26).use('stone', '#d9c7a4').lathe(0, 0, [[0.41, 3.21], [0.41, 3.26], [0.2, 3.3], [0.12, 3.42], [0.05, 3.44]], 28).use('metal', '#d9dcdd').round(0, 3.44, 0, 0.006, 0.02, 0.6, 6);
  around(9, (x, z) => palm(k, x * 0.95, z * 0.95, 0.62, 0.03));
  people(k, 5, 0, 0.75, 0.9, 0.2, 0.045);
};
/** A mirrored sail by the sea. */
export const fukuokaTower: Builder = (k) => {
  plot(k, ring(32, 1.35, 0, 0.9), '#b9c4a0', 0.04);
  k.use('stone', '#d5d0c6').block(0, 0.04, 0, 1.2, 0.2, 0.8).use('glass', '#8fb0c4').stack([[[[-0.42, -0.24], [0.42, -0.24], [0, 0.4]], 0.24], [[[-0.42, -0.24], [0.42, -0.24], [0, 0.4]], 2.9]]);
  k.use('metal', '#d8dee1');
  for (const [x, z] of [[-0.42, -0.24], [0.42, -0.24], [0, 0.4]]) k.beam(vec(x, 0.24, z), vec(x, 2.95, z), 0.035);
  k.use('metal', '#c3c9cd').stack([[[[-0.45, -0.26], [0.45, -0.26], [0, 0.43]], 2.05], [[[-0.45, -0.26], [0.45, -0.26], [0, 0.43]], 2.09]]);
  lattice(k, [[0.08, 2.9], [0.02, 4.3]], { tone: '#e2e6e8', other: '#d85a44', leg: 0.02, brace: 0.01, panels: 12, bands: 6 });
  for (let i = 0; i < 7; i += 1) palm(k, -0.95 + i * 0.32, 0.82 - Math.abs(i - 3) * 0.05, 0.5, 0.03);
  people(k, 5, 0, 0.6, 1.2, 0.14, 0.045);
};
/** The slim-waisted tower of Guangzhou. */
export const cantonTower: Builder = (k) => {
  plot(k, ring(36, 1.35, 0), '#b9c4a0', 0.04);
  k.use('stone', '#d8d3c9').lathe(0, 0, [[0.78, 0.03], [0.76, 0.12], [0.6, 0.16]], 34);
  const [height, low, top] = [3.75, 0.52, 0.36];
  const line = (a: number, twist: number, y: number) => { const t = y / height; const [b, c] = [a, a + twist]; return vec(mix(Math.cos(b) * low, Math.cos(c) * top, t), 0.14 + y, mix(Math.sin(b) * low * 0.86, Math.sin(c) * top * 0.86, t)); };
  k.use('metal', '#dfe3e5');
  around(24, (_, __, a) => k.beam(line(a, 1.95, 0), line(a, 1.95, height), 0.024));
  for (let i = 1; i < 22; i += 1) { const y = (i / 22) * height; k.tube(Array.from({ length: 25 }, (_, j) => line((j / 24) * TAU, 1.95, y)), 0.012, 5, true); }
  k.use('metal', '#b9a4d0');
  around(24, (_, __, a) => { for (let i = 0; i < 11; i += 1) k.beam(line(a, 1.95, (i / 11) * height), line(a + TAU / 24, 1.95, ((i + 1) / 11) * height), 0.01); });
  k.use('glass', '#8db0c0').round(0, 0.14, 0, 0.13, 0.15, height, 18);
  for (const [y, h, r] of [[0.14, 0.42, 0.4], [1.2, 0.3, 0.2], [2.5, 0.36, 0.19], [3.35, 0.5, 0.27]]) k.use('glass', '#8a7fb0').round(0, y, 0, r, r, h, 24);
  k.use('metal', '#e6e9ea').lathe(0, 0, [[0.09, 3.9], [0.07, 4.2], [0.045, 4.22], [0.04, 4.55], [0.02, 4.57], [0.004, 5]], 10);
  greens(k, 1.1, 10, 0.36);
  people(k, 7, 0, 0.98, 1.1, 0.14, 0.045);
};

/* ---------- Skyscrapers ---------- */

export const petronas: Builder = (k) => {
  plot(k, soft(3.1, 2.3, 0.5), '#a9bd80', 0.04);
  k.use('stone', '#d5d0c6').block(0, 0.04, -0.1, 2.3, 0.26, 1.2).use('glass', '#7d94a3').block(0, 0.06, 0.5, 1.2, 0.18, 0.04);
  const star = (r: number): P2[] => Array.from({ length: 32 }, (_, i) => { const a = (i / 32) * TAU; const out = r * (i % 4 === 0 ? 1 : i % 4 === 2 ? 0.9 : 0.86); return [Math.cos(a) * out, Math.sin(a) * out]; });
  for (const side of [-1, 1]) {
    let y = 0.3;
    const tiers: [number, number][] = [[0.44, 2.2], [0.39, 0.52], [0.32, 0.4], [0.24, 0.3], [0.16, 0.22]];
    tiers.forEach(([r, h], i) => {
      k.use('glass', '#a9b8bf').stack([[star(r), y], [star(r), y + h]], side * 0.66, -0.1);
      k.use('metal', '#e2e6e8');
      const rows = Math.round(h / 0.13);
      for (let j = 1; j <= rows; j += 1) k.lathe(side * 0.66, -0.1, [[r * 1.02, y + (j / rows) * h - 0.016], [r * 1.045, y + (j / rows) * h - 0.008], [r * 1.02, y + (j / rows) * h]], 24);
      if (i) around(16, (x, z) => k.beam(vec(side * 0.66 + x * r, y + h, -0.1 + z * r), vec(side * 0.66 + x * (tiers[i + 1]?.[0] ?? 0.06), y + h + 0.05, -0.1 + z * (tiers[i + 1]?.[0] ?? 0.06)), 0.01));
      y += h;
    });
    k.use('metal', '#e2e6e8').lathe(side * 0.66, -0.1, [[0.13, y], [0.05, y + 0.12], [0.022, y + 0.16], [0.02, y + 0.42], [0.055, y + 0.46], [0.02, y + 0.52], [0.004, y + 0.95]], 14);
    k.use('glass', '#a9b8bf').lathe(side * 1.17, 0.2, [[0.2, 0.3], [0.2, 1.75], [0.15, 1.8]], 20);
  }
  // The bridge between them, on its two slender legs.
  k.use('metal', '#e2e6e8').block(0, 1.55, -0.1, 0.5, 0.045, 0.16).block(0, 1.68, -0.1, 0.5, 0.03, 0.16).use('glass', '#8fa6b2').block(0, 1.59, -0.1, 0.5, 0.09, 0.13).use('metal', '#e2e6e8');
  for (const side of [-1, 1]) k.beam(vec(side * 0.03, 1.55, -0.1), vec(side * 0.27, 1.08, -0.1), 0.028);
  pond(k, 0, 0.82, 1.3, 0.42);
  k.use('metal', '#eef4f6');
  for (const x of [-0.35, 0, 0.35]) k.lathe(x, 0.82, [[0.02, 0.08], [0.012, 0.2], [0.022, 0.26], [0, 0.29]], 7);
  for (const [x, z] of [[-1.3, 0.7], [-0.9, 0.92], [0.9, 0.92], [1.3, 0.7], [1.32, -0.75], [-1.32, -0.75]]) palm(k, x, z, 0.46, 0.03);
  people(k, 9, 0, 0.55, 1.5, 0.1, 0.045);
};
interface SpireOptions { levels: [w: number, d: number, y: number][]; glass?: string; crown?: Builder; mast?: number; stone?: string; ribs?: string; twist?: number; round?: boolean }
/** A tall building that steps or tapers. */
export const skyscraper = ({ levels, glass = '#86a8bf', crown, mast = 0, stone, ribs = '#d8dee1', twist = 0, round = false }: SpireOptions): Builder => (k) => {
  plot(k, soft(2.4, 2.2, 0.4), '#b9c4a0', 0.04);
  const [w0, d0] = levels[0];
  k.use('stone', '#d8d3c9').block(0, 0.03, 0, w0 + 0.6, 0.09, d0 + 0.5).use('glass', '#7f97a5').block(0, 0.12, 0, w0 + 0.34, 0.2, d0 + 0.3).use('plain', '#efebe3').block(0, 0.32, 0, w0 + 0.4, 0.03, d0 + 0.36);
  const outline = (w: number, d: number, y: number): P2[] => {
    const turn = twist * (y / levels[levels.length - 1][2]);
    return (round ? soft(w, d, Math.min(w, d) * 0.3, 4) : rect(w, d)).map(([x, z]) => [x * Math.cos(turn) - z * Math.sin(turn), x * Math.sin(turn) + z * Math.cos(turn)]);
  };
  k.use(stone ? 'windows' : 'glass', stone ?? glass).stack(levels.map(([w, d, y]): [P2[], number] => [outline(w, d, y), y + 0.3]), 0, 0, round);
  k.use('metal', ribs);
  for (let i = 1; i < levels.length; i += 1) {
    const [[a, b, y0], [c, e, y1]] = [levels[i - 1], levels[i]];
    if (y1 - y0 < 0.03) { k.use(stone ? 'stone' : 'metal', stone ?? ribs); cornice(k, a, b, y0 + 0.27, 0.015, 0.04); k.use('metal', ribs); continue; }
    if (!round) corners(1, 1, (sx, sz) => { const [p, q] = [outline(a, b, y0), outline(c, e, y1)]; const at = (o: P2[], y: number) => { const [x, z] = o[sx < 0 ? (sz < 0 ? 0 : 3) : sz < 0 ? 1 : 2]; return vec(x, y + 0.3, z); }; k.beam(at(p, y0), at(q, y1), 0.022); });
  }
  const [w, , top] = levels[levels.length - 1];
  if (crown) k.at(0, top + 0.3, 0, twist, 1, crown);
  if (mast) k.use('metal', '#dfe3e5').lathe(0, 0, [[Math.min(0.07, w * 0.4), top + 0.3], [0.03, top + 0.3 + mast * 0.25], [0.018, top + 0.3 + mast * 0.6], [0.003, top + 0.3 + mast]], 8);
  greens(k, 1, 7, 0.34);
  people(k, 6, 0, w0 * 0.5 + 0.42, 1.1, 0.12, 0.045);
};
export const empireState = skyscraper({ stone: '#d6cbb8', levels: [[1.15, 0.8, 0], [1.15, 0.8, 0.5], [0.92, 0.66, 0.51], [0.92, 0.66, 0.95], [0.7, 0.54, 0.96], [0.7, 0.54, 2.6], [0.58, 0.44, 2.61], [0.58, 0.44, 3.05], [0.42, 0.34, 3.06], [0.42, 0.34, 3.25]], crown: (k) => {
  k.use('metal', '#cfd5d8').stack([[ring(8, 0.17), 0], [ring(8, 0.13), 0.3], [ring(8, 0.1), 0.34], [ring(8, 0.07), 0.46]]).use('lamp', '#ffe2b0').round(0, 0.1, 0, 0.145, 0.15, 0.14, 8).use('metal', '#cfd5d8').lathe(0, 0, [[0.05, 0.46], [0.03, 0.52], [0.016, 0.54], [0.012, 0.85], [0.003, 1.1]], 8);
  for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) k.at(0, 0, 0, turn, 1, (a) => a.block(0, 0, 0.15, 0.05, 0.26, 0.05));
} });
export const lotteTower = skyscraper({ round: true, glass: '#9fbccb', levels: [[0.86, 0.86, 0], [0.82, 0.82, 1.2], [0.7, 0.7, 2.6], [0.5, 0.5, 3.7], [0.36, 0.36, 4.2]], crown: (k) => { for (const side of [-1, 1]) k.use('glass', '#9fbccb').stack([[[[side * 0.03, -0.16], [side * 0.18, -0.12], [side * 0.18, 0.12], [side * 0.03, 0.16]], -0.02], [[[side * 0.08, -0.06], [side * 0.12, -0.05], [side * 0.12, 0.05], [side * 0.08, 0.06]], 0.55]]); } });
export const landmark81: Builder = (k) => {
  plot(k, soft(2.4, 2.2, 0.4), '#a9bd80', 0.04);
  k.use('stone', '#d8d3c9').block(0, 0.03, 0, 1.5, 0.3, 1.3);
  const tops = [[1.9, 2.5, 2.1], [3.1, 4.1, 3.4], [2.3, 3.6, 2.7], [1.6, 2.4, 1.8]];
  for (let i = 0; i < 3; i += 1) for (let j = 0; j < 4; j += 1) {
    const [x, z, h] = [(i - 1) * 0.25, (j - 1.5) * 0.23, tops[j][i]];
    k.use('glass', (i + j) % 2 ? '#8fb0c4' : '#a5c0cf').block(x, 0.3, z, 0.24, h, 0.22).use('metal', '#e2e6e8').block(x, 0.3 + h, z, 0.25, 0.025, 0.23);
  }
  k.use('metal', '#e2e6e8').lathe(0, -0.115, [[0.05, 4.42], [0.025, 4.6], [0.003, 5.1]], 8);
  greens(k, 1, 8, 0.36);
  people(k, 6, 0, 0.88, 1.2, 0.12, 0.045);
};
export const merdeka118: Builder = (k) => {
  plot(k, soft(2.4, 2.2, 0.4), '#a9bd80', 0.04);
  k.use('stone', '#d8d3c9').block(0, 0.03, 0, 1.3, 0.12, 1.2).use('glass', '#8ba6b4').stack([[ring(7, 0.62, 0.2), 0.15], [ring(7, 0.55, 0.4), 0.42]]);
  const facet = (r: number, turn: number, squash = 1): P2[] => ring(8, r, turn, squash).map(([x, z], i) => (i % 2 ? [x * 0.86, z * 0.86] : [x, z]));
  k.use('glass', '#9ab7c4').stack([[facet(0.44, 0.1), 0.42], [facet(0.42, 0.24), 1.5], [facet(0.37, 0.38), 2.6], [facet(0.29, 0.52), 3.5], [facet(0.17, 0.64), 3.95]]);
  k.use('metal', '#e6eaeb').stack([[facet(0.13, 0.66), 3.9], [facet(0.07, 0.7), 4.4], [facet(0.006, 0.74), 5.35]]);
  for (let i = 0; i < 8; i += 1) k.beam(vec(facet(0.44, 0.1)[i][0], 0.42, facet(0.44, 0.1)[i][1]), vec(facet(0.42, 0.24)[i][0], 1.5, facet(0.42, 0.24)[i][1]), 0.014).beam(vec(facet(0.42, 0.24)[i][0], 1.5, facet(0.42, 0.24)[i][1]), vec(facet(0.37, 0.38)[i][0], 2.6, facet(0.37, 0.38)[i][1]), 0.014).beam(vec(facet(0.37, 0.38)[i][0], 2.6, facet(0.37, 0.38)[i][1]), vec(facet(0.29, 0.52)[i][0], 3.5, facet(0.29, 0.52)[i][1]), 0.014);
  around(8, (x, z) => palm(k, x, z, 0.44, 0.03), 0.3);
  people(k, 6, 0, 0.8, 1.2, 0.12, 0.045);
};
export const pingAn: Builder = skyscraper({ glass: '#8d9da8', ribs: '#eef0ef', levels: [[0.82, 0.82, 0], [0.76, 0.76, 1.1], [0.66, 0.66, 2.9], [0.46, 0.46, 3.55]], crown: (k) => k.use('glass', '#8d9da8').stack([[rect(0.46, 0.46), 0], [rect(0.2, 0.2), 0.5], [rect(0.01, 0.01), 1]]).use('metal', '#eef0ef').beam(vec(0.23, 0, 0.23), vec(0, 1, 0), 0.02).beam(vec(-0.23, 0, 0.23), vec(0, 1, 0), 0.02).beam(vec(-0.23, 0, -0.23), vec(0, 1, 0), 0.02).beam(vec(0.23, 0, -0.23), vec(0, 1, 0), 0.02) });
export const harukas = skyscraper({ glass: '#9db8c8', levels: [[1.2, 0.8, 0], [1.2, 0.8, 1], [0.9, 0.72, 1.01], [0.9, 0.72, 2.3], [0.62, 0.62, 2.31], [0.62, 0.62, 3.5]], crown: (k) => k.use('metal', '#d8dee1').block(0, 0, 0, 0.36, 0.05, 0.36).use('metal', '#d85a44').round(0, 0.05, 0, 0.04, 0.04, 0.02, 8) });
export const glassTower = skyscraper({ round: true, twist: 0.5, levels: [[0.78, 0.66, 0], [0.74, 0.62, 1.2], [0.64, 0.54, 2.3], [0.52, 0.44, 3.1]], mast: 0.7 });
export const burjKhalifa: Builder = (k) => {
  plot(k, ring(40, 1.6, 0), '#c9c6a0', 0.04);
  pond(k, 0, 1, 1.9, 0.75);
  k.use('metal', '#eef4f6');
  for (let i = 0; i < 9; i += 1) k.lathe(-0.6 + i * 0.15, 1 + Math.sin(i * 0.8) * 0.12, [[0.016, 0.08], [0.01, 0.16 + (i % 3) * 0.07], [0.018, 0.2 + (i % 3) * 0.07], [0, 0.24 + (i % 3) * 0.07]], 6);
  k.use('stone', '#ddd6c6').lathe(0, -0.2, [[0.95, 0.03], [0.93, 0.1], [0.7, 0.12]], 36);
  // Three wings that step back in a spiral.
  const steps = 8;
  for (let wing = 0; wing < 3; wing += 1) {
    const a = (wing / 3) * TAU + 0.5;
    for (let i = 0; i < steps; i += 1) {
      const long = 0.72 - i * 0.082;
      const top = 0.75 + i * 0.4 + wing * 0.135;
      const from = i ? 0.75 + (i - 1) * 0.4 + wing * 0.135 - 0.02 : 0.1;
      const wide = 0.25 - i * 0.012;
      const nose: P2[] = [[0, -wide / 2], [long - wide / 2, -wide / 2], ...Array.from({ length: 7 }, (_, j): P2 => { const t = (j / 6 - 0.5) * Math.PI; return [long - wide / 2 + Math.cos(t) * wide * 0.5, Math.sin(t) * wide * 0.5]; }), [long - wide / 2, wide / 2], [0, wide / 2]];
      k.at(0, 0, -0.2, -a, 1, (b) => { b.use('glass', '#a3bccb').stack([[nose, from], [nose, top]]).use('metal', '#e2e6e8').stack([[nose.map(([x, z]): P2 => [x * 1.02, z * 1.04]), top - 0.02], [nose.map(([x, z]): P2 => [x * 1.02, z * 1.04]), top + 0.01]]); });
    }
  }
  k.use('glass', '#a3bccb').lathe(0, -0.2, [[0.16, 0.1], [0.15, 3.7], [0.11, 3.75], [0.1, 4.2], [0.07, 4.22], [0.06, 4.55]], 14).use('metal', '#e2e6e8').lathe(0, -0.2, [[0.05, 4.55], [0.035, 4.95], [0.02, 4.97], [0.004, 5.6]], 8);
  around(12, (x, z) => { if (z < 0.4) palm(k, x * 1.32, z * 1.32, 0.42, 0.03); });
  people(k, 8, 0, 0.56, 1.3, 0.08, 0.045);
};
/** The hotel in the shape of a sail, on its island. */
export const burjAlArab: Builder = (k) => {
  k.use('water', TONE.water).lid(ring(36, 1.75, 0, 0.92), 0.02);
  k.use('ground', '#e8d5ac').stack([[ring(26, 0.98, 0, 0.86), -0.1], [ring(26, 0.94, 0, 0.86), 0.1]], 0, -0.1);
  around(26, (x, z, _, i) => rockAt(k, x * 0.98, -0.1 + z * 0.84, 0.07 + (i % 3) * 0.01, 0.02, '#c9b490'));
  k.use('stone', '#e6ddcc').block(0, 0.1, -0.1, 0.95, 0.22, 0.8);
  const belly = (t: number) => 0.5 * Math.sin(Math.min(1, t * 0.92 + 0.12) * Math.PI) ** 0.75;
  // The cloth, blown out towards the shore.
  const cloth = (s: number, t: number, out = 0): [number, number, number] => { const a = (s - 0.5) * 2; const wide = mix(0.62, 0.06, t ** 1.7); return [a * wide, 0.32 + t * 3.1, -0.42 + (belly(t) + out) * (1 - a * a) + 0.12]; };
  k.use('skin', '#f8f6f0').sheet(14, 20, (s, t) => cloth(s, t)).sheet(14, 20, (s, t) => cloth(s, t, -0.02), undefined, true);
  k.use('metal', '#cfd6d9');
  for (let i = 1; i < 9; i += 1) k.tube(Array.from({ length: 11 }, (_, j) => vec(...cloth(j / 10, i / 9.5, 0.012))), 0.012, 5);
  for (const side of [-1, 1]) {
    k.use('glass', '#7fa9c0').sheet(3, 20, (s, t) => { const u = side > 0 ? s : 1 - s; return [side * mix(0.62, 0.06, t ** 1.7) * (1 - u * 0.98), 0.32 + t * 3.1, mix(-0.3, -0.72, u)]; });
    k.use('metal', '#f3f1ea').tube(Array.from({ length: 16 }, (_, i) => { const t = i / 15; return vec(side * (mix(0.62, 0.06, t ** 1.7) + 0.015), 0.32 + t * 3.12, -0.3); }), 0.032, 7);
  }
  k.use('metal', '#f3f1ea').tube([vec(0, 0.3, -0.74), vec(0, 3.44, -0.74), vec(0, 3.5, -0.32)], 0.04, 8).round(0, 3.44, -0.5, 0.004, 0.02, 0.9, 6);
  k.use('plain', '#f3f1ea').round(0, 2.75, -0.92, 0.2, 0.14, 0.05, 22).use('plain', '#4f9a6b').round(0, 2.8, -0.92, 0.19, 0.19, 0.012, 22);
  k.use('metal', '#cfd6d9').beam(vec(0, 2.45, -0.72), vec(0, 2.75, -0.92), 0.03);
  k.use('stone', '#ddd2bc').block(0.35, 0.02, 1.02, 0.17, 0.08, 1.2);
  around(9, (x, z) => { if (z < 0.75) palm(k, x * 0.76, -0.1 + z * 0.66, 0.34, 0.09); }, 0.2);
};
export const taipei101: Builder = (k) => {
  plot(k, soft(2.5, 2.3, 0.4), '#a9bd80', 0.04);
  k.use('stone', '#cfd0c6').block(0.55, 0.04, 0.2, 1, 0.42, 1.2).use('glass', '#7f9f98').stack([[rect(0.95, 0.95), 0.04], [rect(0.72, 0.72), 1.05]], -0.15, -0.1);
  let y = 1.05;
  for (let i = 0; i < 8; i += 1) {
    k.use('glass', '#7fa79c').stack([[rect(0.58, 0.58), y], [rect(0.75, 0.75), y + 0.29]], -0.15, -0.1).use('metal', '#cfd6cc').stack([[rect(0.79, 0.79), y + 0.285], [rect(0.79, 0.79), y + 0.315]], -0.15, -0.1);
    k.use('metal', '#d9c27a');
    for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) k.at(-0.15, y + 0.24, -0.1, turn, 1, (a) => a.lean(0, 0, 0.385, [Math.PI / 2, 0, 0], 1, (b) => b.round(0, 0, 0, 0.045, 0.045, 0.02, 10)));
    y += 0.31;
  }
  k.use('glass', '#7fa79c').stack([[rect(0.46, 0.46), y], [rect(0.4, 0.4), y + 0.2]], -0.15, -0.1).use('metal', '#cfd6cc').stack([[rect(0.3, 0.3), y + 0.2], [rect(0.26, 0.26), y + 0.38]], -0.15, -0.1).lathe(-0.15, -0.1, [[0.1, y + 0.38], [0.05, y + 0.5], [0.03, y + 0.52], [0.024, y + 0.85], [0.004, y + 1.12]], 10);
  for (const [x, z] of [[-1, 0.8], [-0.5, 0.88], [0.05, 0.92], [0.7, 0.98], [-1.02, 0.2], [-1, -0.75], [0.95, -0.7]]) tree(k, x, z, 0.38, '#6f9d55', 0.03);
  people(k, 8, -0.2, 0.62, 1, 0.12, 0.045);
};
/** Three towers carrying a ship of gardens. */
export const marinaBay: Builder = (k) => {
  plot(k, soft(3.9, 2.3, 0.4), '#c4c4ae', 0.04);
  k.use('water', TONE.water).block(0, 0.02, 0.95, 3.7, 0.028, 0.45);
  k.use('glass', '#8fa9b7').block(0, 0.04, 0.35, 3, 0.2, 0.5).use('metal', '#dfe2e0').sheet(18, 3, (s, t) => [mix(-1.55, 1.55, s), 0.25 + 0.05 * Math.sin(s * Math.PI * 6) + 0.08 * Math.sin(t * Math.PI), mix(0.66, 0.08, t)]);
  for (const x of [-1.1, 0, 1.1]) {
    for (const lean of [-1, 1]) {
      const side = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return -0.28 + lean * (0.085 + 0.26 * (1 - t) ** 2.2); });
      k.use('glass', lean > 0 ? '#8db1c4' : '#a5bcc4').stack(side.map((z, i): [P2[], number] => [rect(0.68, 0.17).map(([px, pz]): P2 => [px + x, pz + z]), 0.04 + (i / 8) * 2.7]));
      k.use('plain', '#eceae4');
      for (let i = 1; i < 14; i += 1) { const t = i / 14; k.block(x, 0.04 + t * 2.7, -0.28 + lean * (0.085 + 0.26 * (1 - t) ** 2.2), 0.7, 0.018, 0.19); }
    }
    k.use('metal', '#d5d9da').round(x, 2.72, -0.28, 0.2, 0.14, 0.14, 12);
  }
  const deck = (grow: number): P2[] => Array.from({ length: 36 }, (_, i) => { const a = (i / 36) * TAU; const c = Math.cos(a); return [0.18 + c * 2.02 * grow, -0.28 + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.7 * 0.27 * grow * (1 - 0.18 * c)]; });
  k.use('plain', '#efece5').stack([[deck(0.8), 2.84], [deck(1), 2.96], [deck(1), 3.02]]).use('water', '#6bc0d4').block(-0.35, 3.02, -0.17, 1.9, 0.012, 0.12).use('wood', '#c69a6c').block(-0.35, 3.02, -0.34, 1.9, 0.01, 0.14);
  for (let i = 0; i < 14; i += 1) palm(k, -1.45 + i * 0.22, -0.42 + (i % 2) * 0.05, 0.2, 3.02);
  k.use('metal', '#dfe2e0').round(1.55, 3.02, -0.28, 0.13, 0.15, 0.1, 18);
  // The museum that opens like a lotus.
  k.at(1.5, 0.04, 0.78, 0, 1, (m) => around(9, (cx, cz, _, i) => m.use('skin', '#f6f3ec').sheet(3, 5, (s, t) => { const [w, r] = [(s - 0.5) * 0.17 * Math.sin((t * 0.7 + 0.3) * Math.PI), 0.06 + t * 0.26]; return [cx * r - cz * w, 0.05 + t * t * (0.24 + (i % 3) * 0.07), cz * r + cx * w]; }).sheet(3, 5, (s, t) => { const [w, r] = [(s - 0.5) * 0.17 * Math.sin((t * 0.7 + 0.3) * Math.PI), 0.06 + t * 0.26]; return [cx * r - cz * w, 0.045 + t * t * (0.24 + (i % 3) * 0.07), cz * r + cx * w]; }, undefined, true)));
  for (let i = 0; i < 8; i += 1) palm(k, -1.75 + i * 0.4, 0.68, 0.32, 0.03);
  people(k, 10, -0.4, 0.68, 2.6, 0.06, 0.045);
};
/** Trees of steel with real plants on them. */
export const supertrees: Builder = (k) => {
  plot(k, ring(36, 1.8, 0, 0.95), '#8fae66', 0.04);
  k.use('ground', '#ddd3c0').sheet(1, 24, (s, t) => { const a = t * TAU; const r = 0.72 + (s - 0.5) * 0.2; return [Math.cos(a) * r, 0.048, -Math.sin(a) * r]; }, undefined, true);
  const steel = (x: number, z: number, h: number, wide: number) => {
    k.use('leaves', '#6b9550').lathe(x, z, [[0.13, 0], [0.085, h * 0.22], [0.07, h * 0.6], [0.085, h * 0.74]], 12);
    k.use('leaves', '#c2608c'); for (let i = 0; i < 5; i += 1) k.lump(x + Math.cos(i * 2.4) * 0.085, h * (0.14 + i * 0.12), z + Math.sin(i * 2.4) * 0.085, 0.03, 0.04, 0.03, 0.2, i, 1);
    k.use('metal', '#a86aa8');
    around(18, (cx, cz, a) => { k.tube([vec(x + cx * 0.09, h * 0.35, z + cz * 0.09), vec(x + cx * 0.1, h * 0.72, z + cz * 0.1), vec(x + cx * wide * 0.5, h * 0.9, z + cz * wide * 0.5), vec(x + cx * wide, h, z + cz * wide)], 0.0095, 4); k.beam(vec(x + cx * wide * 0.55, h * 0.915, z + cz * wide * 0.55), vec(x + Math.cos(a + 0.35) * wide, h, z + Math.sin(a + 0.35) * wide), 0.007); });
    for (const r of [0.55, 0.78, 1]) k.at(x, mix(h * 0.9, h, (r - 0.5) * 2), z, 0, 1, (b) => b.lean(0, 0, 0, [Math.PI / 2, 0, 0], 1, (c) => c.hoop(0, 0, 0, wide * r, 0.008, 1, 26)));
    k.use('lamp', '#d9a6ff').lathe(x, z, [[0.075, h * 0.75], [0.12, h * 0.8], [0.075, h * 0.84]], 12);
  };
  for (const [x, z, h, r] of [[0, 0, 1.95, 0.56], [-0.78, 0.35, 1.45, 0.42], [0.8, 0.28, 1.6, 0.46], [-0.5, -0.72, 1.35, 0.4], [0.6, -0.72, 1.42, 0.42], [0.05, 0.95, 1.1, 0.34]]) steel(x, z, h, r);
  // The walk in the air between them.
  k.use('metal', '#e2b04a').tube(Array.from({ length: 21 }, (_, i) => { const t = i / 20; return vec(mix(-0.78, 0.8, t), 0.95, mix(0.35, 0.28, t) + Math.sin(t * Math.PI) * 0.28); }), 0.024, 6);
  around(12, (x, z, _, i) => (i % 2 ? palm(k, x * 1.45, z * 1.42, 0.5, 0.03) : tree(k, x * 1.45, z * 1.42, 0.42, '#5d8a4d', 0.03)));
  people(k, 9, 0, 0.62, 1.4, 0.18, 0.05);
};
/** A frame as tall as a tower, with the city in it. */
export const dubaiFrame: Builder = (k) => {
  plot(k, soft(3, 2, 0.4), '#b7c08a', 0.04);
  k.use('stone', '#ded5c2').block(0, 0.04, 0, 2.3, 0.18, 0.75);
  k.use('metal', '#dcb454').slab([[-1.02, 0.22], [1.02, 0.22], [1.02, 3.35], [-1.02, 3.35]], 0.42, [box(0, 0.62, 1.42, 2.32)]);
  k.use('glass', '#8fb0c0').block(0, 2.98, 0, 1.4, 0.3, 0.435).block(-0.86, 0.6, 0, 0.13, 2.3, 0.435).block(0.86, 0.6, 0, 0.13, 2.3, 0.435);
  k.use('metal', '#c49a3c');
  for (let i = 0; i < 13; i += 1) for (const side of [-1, 1]) for (const face of [-1, 1]) k.at(side * 0.865, 0.34 + i * 0.235, face * 0.216, 0, 1, (a) => a.hoop(0, 0, 0, 0.1, 0.0085, 1, 14));
  for (let i = 0; i < 8; i += 1) for (const face of [-1, 1]) k.at(-0.77 + i * 0.22, 3.13, face * 0.224, 0, 1, (a) => a.hoop(0, 0, 0, 0.1, 0.0085, 1, 14));
  pond(k, 0, 0.72, 1.7, 0.36);
  for (const x of [-1.3, -0.95, 0.95, 1.3]) { palm(k, x, 0.65, 0.5, 0.03); palm(k, x, -0.7, 0.48, 0.03); }
  people(k, 7, 0, 0.48, 1.7, 0.08, 0.045);
};
/** A stone or concrete tower with a balcony round the top. */
export const roundTower = (tone = '#d9cdb6', roof: string | false = '#5d7f99', fluted = false): Builder => (k) => {
  plot(k, ring(30, 1.25, 0), '#a9bd80', 0.04);
  k.use('stone', '#cfc5b3').block(0, 0.03, 0, 1.1, 0.12, 1.1);
  k.use(roof ? 'stone' : 'plain', tone).lathe(0, 0, [[0.52, 0.15], [0.5, 0.3], [0.46, 0.34], [0.43, 1.9]], fluted ? 18 : 28);
  if (fluted) around(18, (x, z) => k.round(x * 0.44, 0.34, z * 0.44, 0.03, 0.034, 1.58, 7));
  k.use('plain', '#3b332d');
  around(8, (x, z, a) => { for (const y of [0.75, 1.3]) k.at(x * 0.45, y, z * 0.45, Math.PI / 2 - a, 1, (b) => b.slab([[-0.035, 0], [0.035, 0], [0.035, 0.14], [0, 0.19], [-0.035, 0.14]], 0.03)); });
  k.use('stone', tone).lathe(0, 0, [[0.44, 1.88], [0.54, 1.98], [0.54, 2.04]], 28);
  around(18, (x, z) => k.block(x * 0.49, 1.9, z * 0.49, 0.045, 0.09, 0.045, 0));
  around(14, (x, z) => k.round(x * 0.4, 2.04, z * 0.4, 0.024, 0.026, 0.34, 8));
  k.use('plain', '#4a4038').round(0, 2.04, 0, 0.32, 0.32, 0.34, 22);
  around(22, (x, z) => k.use('metal', '#4b4f54').block(x * 0.52, 2.04, z * 0.52, 0.01, 0.11, 0.01));
  k.use('metal', '#4b4f54').lean(0, 2.15, 0, [Math.PI / 2, 0, 0], 1, (a) => a.hoop(0, 0, 0, 0.52, 0.01));
  k.use('stone', tone).lathe(0, 0, [[0.44, 2.38], [0.47, 2.42], [0.47, 2.46]], 28);
  if (roof) k.use('tile', roof).lathe(0, 0, [[0.5, 2.46], [0.26, 2.86], [0.06, 3.22], [0.02, 3.26]], 28).use('metal', TONE.gold).lathe(0, 0, [[0.02, 3.24], [0.045, 3.3], [0.015, 3.36], [0.006, 3.56]], 10);
  else k.use('plain', tone).round(0, 2.46, 0, 0.36, 0.4, 0.16, 26);
  greens(k, 1.02, 8, 0.4);
  people(k, 6, 0, 0.85, 0.9, 0.14, 0.045);
};
/** A lighthouse on its rocks. */
export const lighthouse: Builder = (k) => {
  k.use('water', TONE.water).lid(ring(34, 1.6, 0, 0.94), 0.02);
  k.use('rock', '#a69a8b').lump(0, 0.06, 0, 1.05, 0.42, 0.9, 0.14, 3, 3);
  k.use('leaves', '#8fae66').lump(0, 0.3, -0.05, 0.75, 0.2, 0.62, 0.1, 5, 2);
  for (let i = 0; i < 6; i += 1) k.use('plain', i % 2 ? '#d8482f' : '#f6f2ea').lathe(0, 0, [[0.27 - i * 0.018, 0.4 + i * 0.27], [0.252 - i * 0.018, 0.67 + i * 0.27]], 26);
  k.use('metal', '#4b4f54').round(0, 2.02, 0, 0.25, 0.22, 0.05, 24); around(16, (x, z) => k.block(x * 0.235, 2.07, z * 0.235, 0.008, 0.1, 0.008)); k.lean(0, 2.17, 0, [Math.PI / 2, 0, 0], 1, (a) => a.hoop(0, 0, 0, 0.235, 0.009));
  k.use('lamp', '#ffe6a8').round(0, 2.07, 0, 0.115, 0.115, 0.2, 14).use('plain', '#d8482f').lathe(0, 0, [[0.17, 2.27], [0.1, 2.37], [0.03, 2.42], [0.02, 2.5], [0, 2.54]], 20);
  k.use('plain', '#f6f2ea').block(0.52, 0.42, 0.05, 0.42, 0.22, 0.34).use('tile', '#c0604a').gable(0.52, 0.64, 0.05, 0.46, 0.17, 0.42, '#f6f2ea');
  k.use('glass', '#5a7286').block(0.42, 0.5, 0.222, 0.07, 0.09, 0.01).block(0.62, 0.5, 0.222, 0.07, 0.09, 0.01);
  around(13, (x, z, _, i) => rockAt(k, x * 1.15, z * 0.98, 0.1 + (i % 3) * 0.035, 0.01, '#948879'));
  people(k, 3, 0.1, 0.42, 0.5, 0.1, 0.44);
};
/** A deck to look out from, at the edge of a hill. */
export const lookout: Builder = (k) => {
  k.use('leaves', '#86a663').lathe(0, 0, [[1.5, -0.12], [1.36, 0.1], [1.05, 0.42], [0.72, 0.72], [0.5, 0.8]], 30);
  k.use('stone', '#cfc6b6').round(0, 0.72, 0, 0.62, 0.66, 0.12, 30);
  k.use('wood', '#a87d56').block(0, 0.84, 0.55, 0.62, 0.035, 0.8).use('wood', '#7d5a3e');
  corners(0.27, 0.1, (x, z) => k.beam(vec(x, 0.84, 0.78 + z), vec(x * 0.8, 0.28, 0.7), 0.035));
  k.use('metal', '#4b5157');
  for (const x of [-0.3, 0.3]) for (let i = 0; i < 5; i += 1) k.block(x, 0.87, 0.22 + i * 0.18, 0.012, 0.13, 0.012);
  k.beam(vec(-0.3, 1, 0.2), vec(-0.3, 1, 0.95), 0.014).beam(vec(0.3, 1, 0.2), vec(0.3, 1, 0.95), 0.014).beam(vec(-0.3, 1, 0.94), vec(0.3, 1, 0.94), 0.014);
  k.use('metal', '#3f6f8f').round(0.14, 0.875, 0.8, 0.012, 0.02, 0.13, 7).lean(0.14, 1.03, 0.8, [Math.PI / 2 - 0.1, 0, 0], 1, (t) => t.round(0, -0.07, 0, 0.032, 0.026, 0.16, 10));
  k.use('wood', '#8a5f42'); around(6, (x, z) => k.round(x * 0.3, 0.84, -0.12 + z * 0.3, 0.018, 0.02, 0.42, 7)); k.canopy(0, 1.25, -0.12, 6, 0.44, 0.27, 0, { tile: '#b5654a', under: '#8a5f42', ridgeTone: '#8a4a38', sweep: 0 });
  for (const [x, z, h] of [[-0.95, 0.35, 0.5], [1, 0.25, 0.46], [-0.75, -0.7, 0.56], [0.8, -0.72, 0.54], [0, -1.05, 0.5], [-1.15, -0.25, 0.44], [0.75, 0.85, 0.36]]) tree(k, x, z, h, '#5f8a4d', 0.72 - Math.hypot(x, z) * 0.34);
  people(k, 5, 0, 0.55, 0.42, 0.5, 0.875);
};
