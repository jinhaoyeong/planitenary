import { TAU, around, mix, rect, ring, soft, vec, type Builder, type Kit, type P2, type P3 } from '../kit';
import { warrior } from './figures';
import { LOOKS, TONE, arcade, arch, box, bush, cloudPine, cornice, flag, gazebo, hall, hill, lantern, lanternString, merlons, pagoda, paifang, pane, people, plot, pond, railing, rockAt, slopeOff, stairs, streetLamp, tree, type HallLook, type LookName } from './parts';

/** China: palaces, gardens, the wall, and the towers along the Huangpu. */

const GREY: HallLook = { ...LOOKS.cn, wall: '#b3b1ac', door: '#8f2f24', pillar: '#a33327', tile: '#666d73', ridge: '#535a60', gable: '#a9a7a2', bracket: '#3f8780', horns: '#535a60', sweep: 0.08 };
export const willow = (k: Kit, x: number, z: number, h = 0.7, y = 0) => {
  k.use('thatch', '#6f543f').tube([vec(x, y - 0.02, z), vec(x + h * 0.06, y + h * 0.4, z), vec(x - h * 0.03, y + h * 0.75, z)], (t) => h * mix(0.05, 0.025, t), 6);
  k.use('leaves', '#96b562').lump(x, y + h * 0.84, z, h * 0.27, h * 0.17, h * 0.27, 0.16, x * 5, 1);
  around(19, (cx, cz, _, i) => { const out = 0.2 + (i % 3) * 0.06; k.tube([vec(x + cx * h * 0.12, y + h * 0.9, z + cz * h * 0.12), vec(x + cx * h * out, y + h * 0.8, z + cz * h * out), vec(x + cx * h * (out + 0.05), y + h * 0.52, z + cz * h * (out + 0.05)), vec(x + cx * h * (out + 0.03), y + h * (0.2 + ((i * 5) % 4) * 0.07), z + cz * h * (out + 0.03))], (t) => h * mix(0.034, 0.012, t), 4); });
};
/** A wall in the traditional way: plaster under a ridge of tiles. */
export const gardenWall = (k: Kit, x: number, z: number, long: number, turn = 0, h = 0.28, tone = '#f0ebe0', tile = '#59616a', y = 0) => k.at(x, y, z, turn, 1, (a) => a.use('plain', tone).block(0, -0.05, 0, long, h + 0.05, 0.06).use('tile', tile).gable(0, h, 0, long + 0.02, 0.065, 0.16));
/** A terrace of white marble with a balustrade. */
export const terrace = (k: Kit, w: number, d: number, y: number, h: number, x = 0, z = 0) => {
  k.use('skin', '#f0ebe1').stack([[rect(w, d), y - 0.06], [rect(w, d), y + h * 0.3], [rect(w - 0.05, d - 0.05), y + h * 0.4], [rect(w - 0.05, d - 0.05), y + h * 0.78], [rect(w + 0.02, d + 0.02), y + h * 0.88], [rect(w + 0.02, d + 0.02), y + h]], x, z);
  const line = rect(w - 0.03, d - 0.03).map(([px, pz]): P2 => [px + x, pz + z]);
  railing(k, [...line, line[0]], y + h, 0.075, 0.11);
};
export const incense = (k: Kit, x: number, z: number, y = 0) => { k.use('metal', '#8f7a45').lathe(x, z, [[0.07, y], [0.04, y + 0.05], [0.09, y + 0.09], [0.1, y + 0.17], [0.075, y + 0.2]], 12); k.canopy(x, y + 0.27, z, 6, 0.12, 0.08, 0, { tile: '#8f7a45', under: '#7a6538', ridgeTone: '#a98f52', sweep: 0.03, stuff: 'metal' }); around(4, (cx, cz) => k.use('metal', '#8f7a45').round(x + cx * 0.07, y + 0.18, z + cz * 0.07, 0.008, 0.008, 0.1, 5)); };

export const forbiddenCity: Builder = (k) => {
  plot(k, rect(3.9, 3.8), '#c9c1b5', 0.03, 'stone');
  terrace(k, 2.75, 1.75, 0.03, 0.13, 0, -0.55);
  terrace(k, 2.4, 1.45, 0.16, 0.13, 0, -0.58);
  terrace(k, 2.1, 1.2, 0.29, 0.13, 0, -0.6);
  for (const [i, z] of [[0, 0.32], [1, 0.145], [2, 0]]) for (const x of [-0.42, 0, 0.42]) stairs(k, x, z, x ? 0.2 : 0.34, 0.13, 0.17, 0.03 + i * 0.13, '#f3efe6');
  hall(k, 0, -0.6, 1.7, 0.8, { look: 'palace', floors: 2, h: 0.46, shrink: 0.82, base: 0.05, bays: 9, eave: 0.22, roof: 0.5, ends: 'hip', y: 0.42, steps: false });
  for (const side of [-1, 1]) {
    hall(k, side * 1.62, 0.32, 0.92, 0.36, { look: 'palace', h: 0.3, base: 0.07, eave: 0.13, turn: Math.PI / 2, steps: false, y: 0.03 });
    hall(k, side * 1.6, -1.55, 0.44, 0.44, { look: 'palace', floors: 2, h: 0.26, base: 0.26, eave: 0.13, ridge: 0, ends: 'hip', steps: false, y: 0.03 });
    k.use('plain', '#a63a2b').block(side * 1.82, 0, -0.62, 0.09, 0.32, 1.7).use('tile', '#e0a02c').at(side * 1.82, 0.32, -0.62, Math.PI / 2, 1, (g) => g.gable(0, 0, 0, 1.72, 0.07, 0.19));
    k.use('metal', '#a78b45').lathe(side * 0.62, 0.42, [[0.05, 0.03], [0.03, 0.06], [0.07, 0.1], [0.075, 0.16], [0.05, 0.19]], 10);
  }
  // The gate, with the golden water in front of it.
  k.use('plain', '#a63a2b').at(0, 0.03, 1.32, 0, 1, (g) => g.slab(box(0, 0, 1.72, 0.42), 0.5, [-0.4, 0, 0.4].map((x) => arch(0.2, 0.32, x, 0.004))));
  k.use('plain', '#ece6db').block(0, 0.42, 1.32, 1.78, 0.035, 0.56);
  hall(k, 0, 1.32, 1.24, 0.34, { look: 'palace', floors: 1, h: 0.28, base: 0.03, bays: 7, eave: 0.16, roof: 0.3, ends: 'hip', steps: false, y: 0.45 });
  people(k, 12, 0, 0.72, 2, 0.5, 0.035);
};
export const tiananmen: Builder = (k) => {
  plot(k, rect(3.8, 2.7), '#cfc8bc', 0.03, 'stone');
  k.use('plain', '#a93a2a').at(0, 0.03, -0.3, 0, 1, (g) => g.stack([[rect(2.7, 0.8), 0], [rect(2.62, 0.74), 0.74]]));
  k.use('plain', '#2d2422');
  for (const [x, w, h] of [[0, 0.26, 0.5], [-0.46, 0.21, 0.42], [0.46, 0.21, 0.42], [-0.9, 0.19, 0.38], [0.9, 0.19, 0.38]]) k.at(x, 0.034, 0.092, 0, 1, (a) => a.use('plain', '#ead9b8').slab(arch(w * 1.24, h * 1.08), 0.03).use('plain', '#2d2422').slab(arch(w, h), 0.045));
  k.use('skin', '#f0ebe1').block(0, 0.77, -0.3, 2.68, 0.04, 0.82);
  railing(k, [...rect(2.62, 0.76), rect(2.62, 0.76)[0]].map(([x, z]): P2 => [x, z - 0.3]), 0.8, 0.07, 0.11);
  hall(k, 0, -0.3, 1.95, 0.52, { look: 'palace', floors: 2, h: 0.4, shrink: 0.8, base: 0.03, bays: 9, eave: 0.2, roof: 0.42, y: 0.8, steps: false });
  for (let i = 0; i < 6; i += 1) lantern(k, (i - 2.5) * 0.3, 1.02, 0.02, 0.062);
  // Five marble bridges over the stream.
  k.use('water', TONE.water).block(0, 0.025, 0.62, 3.7, 0.02, 0.26);
  for (const x of [-1.05, -0.52, 0, 0.52, 1.05]) {
    k.use('skin', '#f0ebe1').sheet(1, 8, (s, t) => [x + (s - 0.5) * 0.24, 0.05 + 0.055 * Math.sin(t * Math.PI), mix(0.86, 0.36, t)]);
    for (const side of [-1, 1]) k.tube(Array.from({ length: 7 }, (_, i) => vec(x + side * 0.12, 0.1 + 0.055 * Math.sin((i / 6) * Math.PI), mix(0.86, 0.36, i / 6))), 0.014, 5);
  }
  for (const side of [-1, 1]) {
    k.use('skin', '#f3eee4').lathe(side * 1.55, 0.95, [[0.1, 0.03], [0.08, 0.1], [0.045, 0.13], [0.04, 0.72], [0.06, 0.76], [0.02, 0.8], [0.03, 0.86], [0, 0.9]], 10).block(side * 1.55, 0.6, 0.95, 0.24, 0.06, 0.03);
    for (let i = 0; i < 3; i += 1) flag(k, side * (1.42 + i * 0.16), 0.03, 0.2 - i * 0.12, 0.72, '#d6332a');
    tree(k, side * 1.62, -0.75, 0.62, '#5d8a4d', 0.02);
  }
  people(k, 14, 0, 1.08, 2.6, 0.4, 0.035);
};
export const templeOfHeaven: Builder = (k) => {
  plot(k, ring(40, 1.75, 0), '#a9b783', 0.03);
  for (let i = 0; i < 3; i += 1) {
    const [r, y, h] = [1.42 - i * 0.22, 0.03 + i * 0.15, 0.15];
    k.use('skin', '#f1ece2').lathe(0, 0, [[r, y - 0.05], [r, y + h * 0.35], [r - 0.025, y + h * 0.45], [r - 0.025, y + h * 0.8], [r + 0.012, y + h * 0.9], [r + 0.012, y + h]], 48);
    const edge = ring(32, r - 0.012, 0);
    railing(k, [...edge, edge[0]], y + h, 0.08, 0.14);
    for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) k.at(0, 0, 0, turn, 1, (a) => stairs(a, 0, r - 0.02, 0.34, h, 0.17, y, '#f3efe6'));
  }
  let y = 0.48;
  k.use('stone', '#e4ddd0').round(0, y, 0, 0.76, 0.78, 0.04, 40);
  y += 0.04;
  for (let i = 0; i < 3; i += 1) {
    const [r, h] = [[0.62, 0.44], [0.49, 0.2], [0.36, 0.2]][i];
    k.use('lattice', '#a93226').round(0, y, 0, r * 0.9, r * 0.9, h, 36).use('wood', '#2f6f8a').round(0, y + h - 0.08, 0, r * 0.97, r * 0.97, 0.08, 36).use('wood', '#c0392b');
    around(12, (x, z) => k.round(x * r * 0.96, y, z * r * 0.96, 0.022, 0.024, h, 8), 0.13);
    k.use('wood', '#3f8780').stack([[ring(36, r * 0.98), y + h], [ring(36, r + 0.11), y + h + 0.06]], 0, 0, true).use('wood', TONE.gold);
    around(36, (x, z, angle) => k.block(x * (r + 0.05), y + h - 0.01, z * (r + 0.05), 0.02, 0.055, 0.08, Math.PI / 2 - angle));
    y += h + 0.05;
    const inner = [[0.49, 0.36], [0.36, 0.36], [0.02, 0]][i][0] * 0.88;
    k.canopy(0, y, 0, 36, r + 0.24, i < 2 ? 0.2 : 0.46, i < 2 ? inner : 0.03, { tile: '#2d5f9e', under: '#3f8780', sag: 0.75 });
    k.use('metal', TONE.gold).lathe(0, 0, [[r + 0.235, y - 0.022], [r + 0.25, y - 0.01], [r + 0.235, y + 0.006]], 40);
    y += i < 2 ? 0.185 : 0.45;
  }
  k.use('metal', '#f0c052').lathe(0, 0, [[0.05, y - 0.02], [0.07, y + 0.02], [0.05, y + 0.06], [0.085, y + 0.13], [0.07, y + 0.2], [0, y + 0.25]], 18);
  around(9, (x, z, _, i) => tree(k, x * 1.58, z * 1.58, 0.44 + (i % 3) * 0.06, '#557f4b', 0.02), 0.35);
  people(k, 7, 0, 1.52, 1.1, 0.24, 0.03);
};
export const greatWall: Builder = (k) => {
  const [w, d] = [5.3, 3.6];
  const way = (x: number) => 0.52 * Math.sin(x * 1.35 + 0.5) + 0.12 * Math.sin(x * 3.1);
  const ridge = (x: number) => 0.78 + 0.34 * Math.sin(x * 1.9 + 0.9) + 0.2 * Math.cos(x * 0.8 - 0.4) - Math.max(0, Math.abs(x) - 1.7) * 0.7;
  const height = (x: number, z: number) => {
    const off = Math.abs(z - way(x));
    const rough = 0.05 * Math.sin(x * 7.3 + z * 4.1) + 0.04 * Math.sin(z * 9.7 - x * 3.3);
    return Math.max(-0.14, (ridge(x) * Math.exp(-((Math.max(0, off - 0.13) / 0.62) ** 1.35)) + rough * Math.min(1, off * 3)) * Math.min(1, slopeOff(x, z, w, d) * 2.6) - 0.1);
  };
  hill(k, 0, 0, w, d, height, '#7f9a57', 'leaves', 40);
  const steps = 44;
  const at = (i: number): P3 => { const x = mix(-2.3, 2.3, i / steps); return [x, height(x, way(x)), way(x)]; };
  const towers = [5, 17, 28, 39];
  for (let i = 0; i < steps; i += 1) {
    const [a, b] = [at(i), at(i + 1)];
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
    const long = Math.hypot(dx, dz);
    k.at((a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 0.12, (a[2] + b[2]) / 2, -Math.atan2(dz, dx), 1, (s) => {
      const h = 0.32 + Math.abs(a[1] - b[1]) * 0.6;
      s.use('stone', '#b8a88f').block(0, 0, 0, long + 0.02, h, 0.24).use('stone', '#cdbfa7').block(0, h, 0, long + 0.02, 0.012, 0.18);
      s.use('stone', '#ac9c83');
      for (const side of [-1, 1]) { s.block(0, h, side * 0.105, long + 0.02, 0.05, 0.03); s.block(0, h + 0.05, side * 0.105, long * 0.52, 0.045, 0.03); }
    });
  }
  for (const i of towers) {
    const [x, y, z] = at(i);
    const [nx, , nz] = at(i + 1);
    k.at(x, y - 0.1, z, -Math.atan2(nz - z, nx - x), 1, (t) => {
      t.use('stone', '#b5a58c').stack([[rect(0.45, 0.45), 0], [rect(0.4, 0.4), 0.62]]);
      t.use('stone', '#c6b79e').block(0, 0.62, 0, 0.46, 0.035, 0.46);
      for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) t.at(0, 0, 0, turn, 1, (a) => { a.use('plain', '#3b322b'); for (const px of [-0.1, 0.1]) a.at(px, 0.33, 0.206, 0, 1, (b) => b.slab(arch(0.09, 0.17), 0.014)); });
      t.use('stone', '#ac9c83');
      merlons(t, 0.45, 0.45, 0.655, 0, 0, 0.065);
      t.use('stone', '#b5a58c').block(0, 0.65, 0, 0.23, 0.16, 0.2).use('tile', '#666d73').gable(0, 0.81, 0, 0.3, 0.09, 0.3, '#b5a58c');
    });
  }
  for (let i = 0; i < 46; i += 1) {
    const [a, b] = [(i * 0.618) % 1, (i * 0.381 + 0.17) % 1];
    const [x, z] = [(a - 0.5) * 4.5, (b - 0.5) * 3.1];
    const y = height(x, z);
    if (Math.abs(z - way(x)) < 0.34 || y < 0.02) continue;
    tree(k, x, z, 0.26 + (i % 4) * 0.035, ['#5d8a4d', '#c9723a', '#7ba055', '#d99a42', '#4f7d4a'][i % 5], y - 0.02);
  }
  people(k, 6, 0.3, way(0.3), 0.5, 0.05, height(0.3, way(0.3)) + 0.22);
};
export const summerPalace: Builder = (k) => {
  const [w, d] = [4, 2.3];
  const height = (x: number, z: number) => 0.85 * slopeOff(x, z, w, d) - 0.12;
  k.at(0, 0, -0.72, 0, 1, (a) => hill(a, 0, 0, w, d, height, '#7f9f5c', 'leaves', 24));
  pond(k, 0, 1, 4, 1.5, 0.02, 0.04);
  // The tower of incense on its great stone base.
  k.use('stone', '#cfc4b0').stack([[rect(1.2, 0.95), 0], [rect(1.02, 0.8), 0.82]], 0, -0.55);
  k.use('stone', '#bfb39e');
  for (const side of [-1, 1]) for (let i = 0; i < 9; i += 1) k.block(side * mix(0.55, 0.12, i / 8), 0, 0.02, 0.07, 0.1 + i * 0.085, 0.14);
  k.use('skin', '#efe9de');
  const line = rect(1.02, 0.8).map(([x, z]): P2 => [x, z - 0.55]);
  railing(k, [...line, line[0]], 0.82, 0.07, 0.1);
  pagoda(k, 0, -0.55, { look: { ...LOOKS.palace, ridge: '#3c8468' }, sides: 8, r: 0.38, floors: 4, h: 0.3, shrink: 0.88, eave: 0.18, roof: 0.13, base: 0.05, y: 0.82 });
  hall(k, 0, 0.17, 0.82, 0.32, { look: 'palace', h: 0.26, base: 0.06, eave: 0.14, y: 0.02, steps: false });
  for (const side of [-1, 1]) {
    hall(k, side * 0.98, -0.02, 0.5, 0.32, { look: 'green', h: 0.24, base: 0.06, eave: 0.12, y: 0.06, steps: false });
    gazebo(k, side * 1.3, -0.62, 0.17, { look: 'green', y: height(side * 1.3, 0.1) - 0.02, h: 0.26 });
    k.use('wood', '#3f8780');
    for (let i = 0; i < 8; i += 1) k.round(side * (0.48 + i * 0.17), 0, 0.32, 0.012, 0.012, 0.2, 6);
    k.use('tile', '#5b636a').gable(side * 1.07, 0.2, 0.32, 1.25, 0.08, 0.2);
  }
  for (const [x, z, h] of [[-0.72, -0.7, 0.42], [0.72, -0.75, 0.42], [-1.1, -0.95, 0.44], [1.12, -1, 0.42], [-0.35, -1.18, 0.44], [0.4, -1.2, 0.42], [-1.55, -0.55, 0.4], [1.58, -0.5, 0.4]]) tree(k, x, z, h, '#567f4a', Math.max(0, height(x, z + 0.72)) - 0.02);
  // The bridge of seventeen arches.
  const bridge = (t: number) => 0.06 + 0.17 * Math.sin(t * Math.PI);
  k.at(0.72, 0.03, 1.2, 0.16, 1, (b) => {
    const top = Array.from({ length: 21 }, (_, i): P2 => [mix(-0.88, 0.88, i / 20), bridge(i / 20) + 0.05]);
    b.use('skin', '#efe9de').slab([[-0.88, 0], [0.88, 0], ...top.reverse()], 0.15, Array.from({ length: 13 }, (_, i) => { const t = (i + 1) / 14; return arch(0.082, bridge(t) - 0.02, mix(-0.88, 0.88, t), 0.004, 'round', 4); }));
    for (const side of [-1, 1]) for (let i = 0; i <= 20; i += 1) b.block(mix(-0.88, 0.88, i / 20), bridge(i / 20) + 0.04, side * 0.066, 0.014, 0.06, 0.014);
  });
  gazebo(k, -0.22, 1.05, 0.17, { look: 'green', sides: 8, y: 0.03, h: 0.24, floors: 2 });
  k.at(-1.1, 0.06, 1.15, 0.3, 1, (b) => { b.use('skin', '#efe9de').stack([[[[-0.25, 0], [-0.18, -0.06], [0.2, -0.06], [0.3, 0], [0.2, 0.06], [-0.18, 0.06]], 0], [[[-0.27, 0], [-0.2, -0.075], [0.22, -0.075], [0.33, 0], [0.22, 0.075], [-0.2, 0.075]], 0.07]]).use('lattice', '#8f3020').block(-0.02, 0.07, 0, 0.3, 0.1, 0.1); b.swept(-0.02, 0.17, 0, 0.36, 0.09, 0.18, { tile: '#e0a02c', horns: false, sweep: 0.03 }); });
  willow(k, -1.55, 0.72, 0.6);
  willow(k, 1.62, 0.62, 0.55);
};
/** A bowl of crossing steel. */
export const birdsNest: Builder = (k) => {
  plot(k, ring(44, 1.98, 0, 0.82), '#c9cbc4', 0.03, 'stone');
  const wall = (a: number, v: number): P3 => { const r = mix(0.95, 1.16, Math.sin(v * 1.35)); return [Math.cos(a) * 1.42 * r, 0.03 + v * (0.68 + 0.17 * Math.cos(a * 2)), Math.sin(a) * 1.08 * r]; };
  const over = (a: number, v: number): P3 => { const r = mix(1.13, 0.55, v); return [Math.cos(a) * 1.42 * r, 0.71 + 0.17 * Math.cos(a * 2) * (1 - v * 0.55) + 0.05 * Math.sin(v * Math.PI) - v * 0.02, Math.sin(a) * 1.08 * r]; };
  // The red stands inside, and the field.
  k.use('plain', '#b83a34').sheet(48, 5, (s, t) => { const a = -s * TAU; const r = mix(0.62, 1.06, t); return [Math.cos(a) * 1.32 * r, 0.08 + Math.floor(t * 5) * 0.105, Math.sin(a) * 1 * r]; }, undefined, true);
  k.use('plain', '#a33530').sheet(48, 1, (s, t) => { const a = -s * TAU; return [Math.cos(a) * 1.29, 0.04 + t * 0.56, Math.sin(a) * 0.98]; });
  k.use('ground', '#b9563f').lid(ring(40, 0.84, 0, 0.75), 0.09).use('leaves', '#7fa55a').lid(ring(40, 0.68, 0, 0.7), 0.095);
  k.use('metal', '#b4b8ba');
  const strand = (a0: number, slant: number, thick: number) => {
    const line = [0, 0.35, 0.7, 1].map((v) => vec(...wall(a0 + slant * v, v)));
    const roof = [0.12, 0.4, 0.7, 1].map((v) => vec(...over(a0 + slant * (1 + v * 0.9), v)));
    k.tube([...line, ...roof], thick, 5);
  };
  for (let i = 0; i < 26; i += 1) { strand((i / 26) * TAU, 0.42, 0.026); strand((i / 26) * TAU + 0.07, -0.42, 0.026); }
  for (let i = 0; i < 18; i += 1) strand(i * 2.399, (i % 2 ? 1 : -1) * (0.75 + (i % 5) * 0.12), 0.02);
  const hoopAt = (spot: (a: number) => P3, thick: number) => k.tube(Array.from({ length: 49 }, (_, i) => vec(...spot((i / 48) * TAU))), thick, 6, true);
  hoopAt((a) => over(a, 1), 0.034);
  hoopAt((a) => wall(a, 1), 0.03);
  hoopAt((a) => over(a, 0.45), 0.02);
  around(12, (x, z, _, i) => tree(k, x * 1.86, z * 1.5, 0.3 + (i % 3) * 0.04, '#6f9d55', 0.02), 0.2);
  people(k, 9, 0, 1.45, 2, 0.12, 0.03);
};
/** Two leaning towers that meet in the air. */
export const cctv: Builder = (k) => {
  plot(k, rect(2.5, 2.5), '#c7ccb2', 0.04);
  const [a, b] = [0.56, 0.4];
  const size = 0.54;
  const lean = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, w = size, d = size): [P2[], number][] => [[rect(w, d).map(([x, z]): P2 => [x + x0, z + z0]), y0], [rect(w, d).map(([x, z]): P2 => [x + x1, z + z1]), y1]];
  k.use('glass', '#7c94a6');
  k.stack(lean(-a, -a, -b, -b, 0.04, 2.62)).stack(lean(a, a, b, b, 0.04, 2.45));
  k.stack([[[[-a, -a - size / 2], [a + size / 2, -a - size / 2], [a + size / 2, a], [a - size / 2, a], [a - size / 2, -a + size / 2], [-a, -a + size / 2]], 0.04], [[[-a, -a - size / 2], [a + size / 2, -a - size / 2], [a + size / 2, a], [a - size / 2, a], [a - size / 2, -a + size / 2], [-a, -a + size / 2]], 0.62]]);
  const top: P2[] = [[-b - size / 2, -b - size / 2], [-b + size / 2, -b - size / 2], [-b + size / 2, b - size / 2], [b + size / 2, b - size / 2], [b + size / 2, b + size / 2], [-b - size / 2, b + size / 2]];
  k.stack([[top, 2.35], [top, 3.05]]);
  // The steel net on its skin shows how the forces run.
  k.use('metal', '#d5dadd');
  const net = (from: P3, across: P3, up: P3, n: number, m: number) => { const at = (s: number, t: number) => vec(from[0] + across[0] * s + up[0] * t, from[1] + across[1] * s + up[1] * t, from[2] + across[2] * s + up[2] * t); for (let i = 0; i < n; i += 1) for (let j = 0; j < m; j += 1) k.beam(at(i / n, j / m), at((i + 1) / n, (j + 1) / m), 0.013).beam(at((i + 1) / n, j / m), at(i / n, (j + 1) / m), 0.013); };
  const h = size / 2 + 0.004;
  net([a - h, 0.04, a + h], [size, 0, 0], [b - a, 2.4, b - a], 2, 7);
  net([a + h, 0.04, a - h], [0, 0, size], [b - a, 2.4, b - a], 2, 7);
  net([-a - h, 0.04, -a - h], [0, 0, size], [a - b, 2.6, a - b], 2, 7);
  net([-b - h, 2.35, b + h], [size + b * 2, 0, 0], [0, 0.7, 0], 5, 2);
  net([-b - h, 2.35, -b - h], [0, 0, size + b * 2], [0, 0.7, 0], 5, 2);
  net([b + h, 2.35, b - h], [0, 0, size], [0, 0.7, 0], 2, 2);
  net([a + h, 0.04, -a - h], [0, 0, a + h + size / 2], [0, 0.58, 0], 3, 2);
  for (const [x, z] of [[-0.95, 0.85], [-0.4, 0.95], [-1, 0.2], [0.2, 0.35], [1.02, -1.02]]) tree(k, x, z, 0.38, '#6f9d55', 0.03);
  people(k, 5, -0.4, 0.6, 0.8, 0.4, 0.04);
};

/** A temple with its gate, burner, courtyard and hall. */
export const chineseTemple = (look: LookName | HallLook = 'cn', floors = 2, withPagoda = false): Builder => (k) => {
  plot(k, rect(3.1, 3.3), '#cdc4b5', 0.03, 'stone');
  const l = typeof look === 'object' ? look : LOOKS[look];
  hall(k, 0, -0.75, 1.65, 0.95, { look, floors, h: 0.42, shrink: 0.76, base: 0.18, eave: 0.26, y: 0.02, rails: true });
  for (const side of [-1, 1]) {
    hall(k, side * 1.12, 0.32, 0.9, 0.42, { look, h: 0.3, base: 0.07, eave: 0.15, turn: side * -Math.PI / 2, y: 0.02, steps: false });
    gardenWall(k, side * 1.02, 1.42, 0.9, 0, 0.28, l.wall === '#e9dcc6' ? '#d9a13c' : l.wall, l.tile, 0.02);
    lantern(k, side * 0.3, 0.42, 1.55, 0.05);
    tree(k, side * 0.52, 0.72, 0.6, '#5d8a4d', 0.02);
  }
  hall(k, 0, 1.36, 0.95, 0.36, { look, h: 0.34, base: 0.05, eave: 0.16, roof: 0.28, bays: 3, y: 0.02, steps: false });
  incense(k, 0, 0.42, 0.03);
  if (withPagoda) pagoda(k, 1.12, -1.05, { look, sides: 8, r: 0.3, floors: 7, h: 0.27, shrink: 0.93, eave: 0.12, roof: 0.085, base: 0.08, y: 0.02 });
  lanternString(k, [-0.72, 0.66, 0.1], [0.72, 0.66, 0.1], 7);
  people(k, 8, 0, 0.72, 0.8, 0.7, 0.03);
};
export const jingAn = chineseTemple({ ...LOOKS.cn, tile: '#dba637', stuff: 'metal', ridge: '#e8bd52', horns: '#efc65a', pillar: '#7c4a30', wall: '#e6d3ae', door: '#7a4a30', bracket: '#8f5a3a', under: '#7c4a30', sweep: 0.24 }, 2);
export const lamaTemple = chineseTemple({ ...LOOKS.palace, wall: '#a63a2b' }, 2);
export const wenshu = chineseTemple('cn', 1, true);
export const lingyin = chineseTemple({ ...LOOKS.cn, wall: '#e2b34f', sweep: 0.24 }, 3);

/** The five heritage fronts of the Bund, and the promenade by the river. */
export const bund: Builder = (k) => {
  plot(k, rect(4.1, 2.3), '#cfc8bc', 0.05, 'stone');
  k.use('water', '#5b8d9c').block(0, 0, 1.02, 4.1, 0.055, 0.28);
  const front = (x: number, w: number, d: number, h: number, tone: string, floors: number, columns = 0) => k.at(x, 0.05, -0.45, 0, 1, (a) => {
    a.use('stone', tone).block(0, 0, 0, w, h, d);
    const across = Math.max(3, Math.round(w / 0.16));
    for (let f = 0; f < floors; f += 1) for (let i = 0; i < across; i += 1) {
      const [px, py] = [((i + 0.5) / across - 0.5) * w * 0.94, h * (0.05 + (f * 0.88) / floors)];
      if (f === 0) a.at(px, py, d / 2, 0, 1, (b) => b.use('glass', '#4f6676').slab(arch(0.09, (h * 0.68) / floors), 0.02).use('plain', TONE.marble).block(0, (h * 0.68) / floors, 0, 0.12, 0.016, 0.03));
      else pane(a, px, py, d / 2, 0.075, (h * 0.52) / floors, '#ece5d8');
    }
    // The street behind sees these.
    const behind = Math.max(3, Math.round(w / 0.2));
    a.at(0, 0, -d / 2, Math.PI, 1, (b) => { for (let f = 0; f < floors; f += 1) for (let i = 0; i < behind; i += 1) { const px = ((i + 0.5) / behind - 0.5) * w * 0.94; if (f || i !== 1) pane(b, px, h * (0.05 + (f * 0.88) / floors), 0, 0.08, (h * 0.5) / floors, '#ece5d8'); else b.use('wood', '#5b4636').block(px, 0, 0, 0.12, (h * 0.66) / floors, 0.02); } });
    a.use('stone', '#ded6c7');
    cornice(a, w, d, h - 0.02, 0.05, 0.07);
    cornice(a, w, d, h * (0.05 + 0.8 / floors), 0.025, 0.035);
    if (columns) for (let i = 0; i < columns; i += 1) a.round(((i + 0.5) / columns - 0.5) * w * 0.6, h * 0.3, d / 2 + 0.04, 0.026, 0.03, h * 0.46, 9);
  });
  // The bank with its dome.
  front(-0.62, 1.15, 0.95, 0.95, '#d6cbb6', 4, 6);
  k.use('stone', '#ded6c7').block(-0.62, 1.04, -0.45, 0.56, 0.12, 0.56).round(-0.62, 1.16, -0.45, 0.24, 0.24, 0.18, 24);
  around(12, (x, z) => k.round(-0.62 + x * 0.25, 1.16, -0.45 + z * 0.25, 0.013, 0.014, 0.17, 6));
  k.use('skin', '#cfc9bb').dome(-0.62, 1.34, -0.45, 0.25, 0.23).use('plain', '#ded6c7').round(-0.62, 1.56, -0.45, 0.05, 0.055, 0.1, 10).dome(-0.62, 1.66, -0.45, 0.055, 0.06);
  // The customs house and its clock.
  front(0.36, 0.72, 0.95, 1.18, '#c9bfae', 5, 4);
  k.at(0.36, 1.25, -0.45, 0, 1, (t) => {
    t.use('stone', '#cfc5b4').block(0, 0, 0, 0.42, 0.3, 0.42).block(0, 0.3, 0, 0.36, 0.44, 0.36);
    for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) t.at(0, 0, 0, turn, 1, (a) => { a.use('lamp', '#fff1d0').lean(0, 0.5, 0.182, [Math.PI / 2, 0, 0], 1, (c) => c.round(0, 0, 0, 0.12, 0.12, 0.012, 22)); a.use('plain', '#2e2b2c').hoop(0, 0.5, 0.194, 0.122, 0.01, 1, 22).block(0, 0.5, 0.198, 0.011, 0.085, 0.008).beam(vec(0, 0.5, 0.2), vec(0.06, 0.47, 0.2), 0.011); });
    t.use('stone', '#ded6c7'); cornice(t, 0.36, 0.36, 0.72, 0.04, 0.05);
    t.use('stone', '#cfc5b4').block(0, 0.77, 0, 0.28, 0.12, 0.28).stack([[rect(0.2, 0.2), 0.89], [rect(0.16, 0.16), 1.04], [rect(0.02, 0.02), 1.22]]);
  });
  flag(k, 0.36, 2.44, -0.45, 0.3, '#d6332a');
  // The hotel with its green pyramid.
  front(1.18, 0.72, 0.9, 1.28, '#b9ada0', 6);
  k.use('stone', '#c4b9ab').block(1.18, 1.36, -0.45, 0.52, 0.14, 0.62).use('metal', '#5f9e86').stack([[rect(0.5, 0.58), 1.5], [rect(0.36, 0.4), 1.66], [rect(0.03, 0.03), 2.12]], 1.18, -0.45);
  front(-1.58, 0.62, 0.9, 0.78, '#c79a80', 4);
  k.use('tile', '#7d5a4c').at(-1.58, 0.9, -0.45, 0, 1, (r) => r.hip(0, 0, 0, 0.72, 0.24, 1));
  front(1.8, 0.4, 0.85, 0.86, '#d9cfbf', 4);
  for (let i = 0; i < 6; i += 1) { streetLamp(k, -1.75 + i * 0.7, 0.78, 0.34, 0.05); if (i % 2 === 0) tree(k, -1.42 + i * 0.7, 0.42, 0.36, '#6f9d55', 0.05); }
  k.use('metal', '#6a7076');
  railing(k, [[-2.02, 0.86], [2.02, 0.86]], 0.05, 0.09, 0.12);
  people(k, 16, 0, 0.62, 3.6, 0.3, 0.05);
};
/** The three giants of Lujiazui: the twisting one, the bottle opener, the pagoda. */
export const shanghaiTower: Builder = (k) => {
  plot(k, soft(3, 2.6, 0.6, 5), '#b9c4a0', 0.04);
  const levels = 34;
  const outline = (t: number, grow = 1): P2[] => {
    const [r, turn] = [mix(0.52, 0.27, t ** 0.9) * grow, t * 2.09 + 0.3];
    return Array.from({ length: 42 }, (_, i) => {
      const a = (i / 42) * TAU;
      const notch = 0.13 * Math.exp(-(((a - 0.52) / 0.1) ** 2));
      const out = r * (1 + 0.11 * Math.cos(3 * a) - notch);
      return [Math.cos(a + turn) * out, Math.sin(a + turn) * out];
    });
  };
  k.use('stone', '#d5d2ca').round(-0.42, 0.04, -0.25, 0.66, 0.68, 0.14, 36);
  k.use('glass', '#93b6c6').stack(Array.from({ length: levels + 1 }, (_, i): [P2[], number] => [outline(i / levels), 0.18 + (i / levels) * 4.75]), -0.42, -0.25, true);
  k.use('metal', '#dbe0e2');
  for (let i = 1; i < 9; i += 1) k.stack([[outline(i / 9, 1.012), 0.18 + (i / 9) * 4.75], [outline(i / 9 + 0.004, 1.012), 0.205 + (i / 9) * 4.75]], -0.42, -0.25, true);
  // Its open crown.
  k.use('metal', '#cfd6d9').tube([...outline(1), outline(1)[0]].map(([x, z], i) => vec(x - 0.42, 4.95 + 0.17 * Math.sin((i / 42) * TAU + 0.6), z - 0.25)), 0.018, 5, true);
  k.use('glass', '#93b6c6').sheet(42, 1, (s, t) => { const o = outline(1); const i = Math.round(s * 42); const [x, z] = o[(42 - i) % 42]; const j = (42 - i) % 42; return [x - 0.42, t ? 4.95 + 0.17 * Math.sin((j / 42) * TAU + 0.6) : 4.92, z - 0.25]; });
  k.at(0.62, 0.04, -0.38, 0.5, 1, (a) => {
    a.use('stone', '#cfccc4').block(0, 0, 0, 0.72, 0.12, 0.72).use('glass', '#86a3b8').stack([[rect(0.58, 0.58), 0.12], [rect(0.58, 0.5), 1.3], [rect(0.58, 0.34), 2.5], [rect(0.58, 0.22), 3.12]]);
    a.at(0, 3.12, 0, 0, 1, (b) => b.slab([[-0.29, 0], [0.29, 0], [0.29, 0.72], [-0.29, 0.72]], 0.21, [[[-0.13, 0.14], [0.13, 0.14], [0.2, 0.56], [-0.2, 0.56]]]));
    a.use('metal', '#dbe0e2').block(0, 3.82, 0, 0.6, 0.035, 0.23).block(0, 3.225, 0, 0.6, 0.03, 0.23);
  });
  k.at(0.55, 0.04, 0.62, 0.2, 1, (a) => {
    a.use('stone', '#cfccc4').block(0, 0, 0, 0.72, 0.12, 0.72);
    let [y, s, h] = [0.12, 0.56, 0.66];
    for (let i = 0; i < 9; i += 1) {
      const cut = s * 0.2;
      const outlineOf = (r: number): P2[] => [[-r / 2 + cut, -r / 2], [r / 2 - cut, -r / 2], [r / 2, -r / 2 + cut], [r / 2, r / 2 - cut], [r / 2 - cut, r / 2], [-r / 2 + cut, r / 2], [-r / 2, r / 2 - cut], [-r / 2, -r / 2 + cut]];
      a.use('glass', '#b4b7ab').stack([[outlineOf(s), y], [outlineOf(s * 1.03), y + h]]).use('metal', '#dcdccf').stack([[outlineOf(s * 1.05), y + h - 0.02], [outlineOf(s * 1.09), y + h + 0.02]]);
      y += h + 0.02; h = Math.max(0.09, h * 0.74); s *= 0.925;
    }
    a.use('metal', '#d5d8d5').stack([[ring(8, s * 0.42), y], [ring(8, s * 0.3), y + 0.16], [ring(8, 0.02), y + 0.62]]);
  });
  for (const [x, z] of [[-1.15, 0.65], [-0.7, 0.95], [-0.15, 1], [-1.25, 0.15], [1.2, 0.1], [1.15, 0.85]]) tree(k, x, z, 0.36, '#6f9d55', 0.03);
  people(k, 7, -0.3, 0.72, 1, 0.3, 0.045);
};
export const orientalPearl: Builder = (k) => {
  plot(k, ring(36, 1.45, 0), '#b9c4a0', 0.04);
  k.use('stone', '#d8d3c9').lathe(0, 0, [[1.02, 0.03], [1, 0.1], [0.82, 0.12], [0.78, 0.2]], 36).use('glass', '#7f9fb0').lathe(0, 0, [[0.62, 0.2], [0.56, 0.36], [0.4, 0.42]], 28);
  const legs = 0.2;
  k.use('stone', '#d9d6cf');
  around(3, (x, z) => k.round(x * legs, 0.2, z * legs, 0.072, 0.082, 2.95, 14).tube([vec(x * 0.98, 0.04, z * 0.98), vec(x * legs * 1.2, 1.02, z * legs * 1.2)], 0.062, 10), 0.5);
  const jewel = (y: number, r: number) => {
    k.use('glass', '#a43b66').ball(0, y, 0, r, r, r, 30).use('metal', '#d9b7c4').lean(0, y, 0, [Math.PI / 2, 0, 0], 1, (a) => a.hoop(0, 0, 0, r * 1.012, r * 0.045, 1, 36)).lean(0, y + r * 0.34, 0, [Math.PI / 2, 0, 0], 1, (a) => a.hoop(0, 0, 0, r * 0.955, r * 0.022, 1, 32)).lean(0, y - r * 0.34, 0, [Math.PI / 2, 0, 0], 1, (a) => a.hoop(0, 0, 0, r * 0.955, r * 0.022, 1, 32));
    for (let i = 0; i < 6; i += 1) k.at(0, y, 0, (i / 6) * Math.PI, 1, (a) => a.hoop(0, 0, 0, r * 1.004, r * 0.014, 1, 30));
  };
  jewel(1.12, 0.47);
  jewel(2.95, 0.33);
  k.use('glass', '#b04a74');
  for (let i = 0; i < 5; i += 1) k.ball(0, 1.78 + i * 0.19, 0, 0.115, 0.085, 0.115, 14);
  k.use('metal', '#cfd3d5').round(0, 3.24, 0, 0.07, 0.1, 0.36, 12);
  k.use('glass', '#a43b66').ball(0, 3.68, 0, 0.13, 0.13, 0.13, 18).use('metal', '#cfd3d5').lathe(0, 0, [[0.05, 3.78], [0.03, 4.1], [0.018, 4.12], [0.014, 4.5], [0.006, 4.52], [0.003, 4.95]], 8);
  k.use('glass', '#a43b66');
  around(9, (x, z, _, i) => { if (i % 3) k.ball(x * 0.88, 0.2, z * 0.88, 0.085, 0.085, 0.085, 12); }, 0.5);
  around(10, (x, z, _, i) => tree(k, x * 1.25, z * 1.25, 0.34 + (i % 3) * 0.04, '#6f9d55', 0.03), 0.2);
  people(k, 7, 0, 1.14, 0.9, 0.14, 0.04);
};
/** A tea house on a pond, reached by a crooked bridge. */
export const yuGarden: Builder = (k) => {
  plot(k, rect(3.5, 3), '#c5bcab', 0.03, 'stone');
  pond(k, 0, 0.4, 3, 1.9, 0.02, 0.05);
  const look: HallLook = { ...LOOKS.cn, pillar: '#a13426', sweep: 0.42, wall: '#ead9bd', door: '#8a3525' };
  k.use('stone', '#b9b0a1').stack([[rect(1.25, 1), -0.05], [rect(1.25, 1), 0.12]], 0.1, 0.28);
  hall(k, 0.1, 0.28, 0.92, 0.72, { look, floors: 2, h: 0.36, shrink: 0.8, base: 0.05, eave: 0.22, y: 0.1, steps: false });
  hall(k, 0.78, 0.5, 0.36, 0.36, { look, floors: 2, h: 0.3, shrink: 0.74, base: 0.05, eave: 0.18, y: 0.08, ends: 'hip', ridge: 0, steps: false });
  const zig: P2[] = [[-1.55, 1.3], [-1.05, 1.05], [-1.28, 0.72], [-0.82, 0.52], [-0.52, 0.36]];
  for (let i = 1; i < zig.length; i += 1) k.use('stone', '#cbc2b2').beam(vec(zig[i - 1][0], 0.1, zig[i - 1][1]), vec(zig[i][0], 0.1, zig[i][1]), 0.17, 0.035);
  for (const side of [-0.085, 0.085]) { k.use('wood', '#a13426'); railing(k, zig.map(([x, z]): P2 => [x + side * 0.9, z + side]), 0.11, 0.09, 0.1); }
  hall(k, 0, -1.05, 2.1, 0.55, { look, floors: 2, h: 0.34, shrink: 0.72, base: 0.08, eave: 0.24, y: 0.02, steps: false });
  // A wall whose ridge is a dragon.
  gardenWall(k, 1.62, 0.1, 2.1, Math.PI / 2, 0.34, '#f3eee3', '#59616a', 0.02);
  k.use('tile', '#59616a').tube(Array.from({ length: 22 }, (_, i) => vec(1.62, 0.46 + 0.05 * Math.sin(i * 0.75), mix(-0.9, 1.05, i / 21))), (t) => 0.045 * (0.6 + t * 0.6), 8).lump(1.62, 0.52, 1.14, 0.07, 0.07, 0.11, 0.15, 3, 1);
  for (const side of [-1, 1]) k.use('metal', TONE.gold).beam(vec(1.62 + side * 0.03, 0.57, 1.12), vec(1.62 + side * 0.07, 0.69, 1.02), 0.014);
  for (const [x, z, r] of [[-1.15, -0.15, 0.24], [-1.35, 0.1, 0.17], [1.15, 1.2, 0.18]]) k.use('rock', '#a8a196').lump(x, 0.12, z, r * 0.7, r * 1.5, r * 0.6, 0.32, x * 4);
  willow(k, -1.45, -0.45, 0.78);
  willow(k, 1.25, -0.42, 0.7);
  cloudPine(k, 0.55, 1.25, 0.5, 0.02);
  for (const [x, z] of [[-0.4, 0.95], [-0.2, 1.12], [0.05, 0.98], [0.6, 0.98]]) k.use('leaves', '#7fa55a').round(x, 0.055, z, 0.07, 0.07, 0.006, 10).use('leaves', '#f2a9c0').lump(x, 0.075, z, 0.026, 0.024, 0.026, 0.2, x, 1);
  people(k, 7, -1.1, 0.85, 0.4, 0.35, 0.12);
  lanternString(k, [-0.85, 0.62, -0.62], [0.85, 0.62, -0.62], 8);
};
/** Grey courtyard houses along a lane. */
export const hutong: Builder = (k) => {
  plot(k, rect(3.3, 3.1), '#b9b4aa', 0.03, 'stone');
  for (const side of [-1, 1]) {
    k.at(side * 0.95, 0.02, 0, 0, 1, (c) => {
      hall(c, 0, -0.95, 0.98, 0.42, { look: GREY, h: 0.28, base: 0.06, eave: 0.12, ends: 'gable', steps: false });
      hall(c, 0, 0.98, 0.98, 0.36, { look: GREY, h: 0.26, base: 0.03, eave: 0.11, ends: 'gable', steps: false });
      hall(c, side * 0.42, 0, 0.92, 0.32, { look: GREY, h: 0.25, base: 0.03, eave: 0.1, ends: 'gable', turn: Math.PI / 2, steps: false });
      c.use('brick', '#a3a19c').block(-side * 0.46, 0, 0, 0.06, 0.34, 1.6).use('tile', '#666d73').at(-side * 0.46, 0.34, 0, Math.PI / 2, 1, (g) => g.gable(0, 0, 0, 1.62, 0.06, 0.15));
      // The red door onto the lane.
      c.at(-side * 0.5, 0, 0.35, -side * Math.PI / 2, 1, (g) => { g.use('brick', '#8f8d88').block(0, 0, 0, 0.34, 0.42, 0.1).use('wood', '#b0342a').block(0, 0.02, 0.05, 0.2, 0.28, 0.02).use('metal', TONE.gold).ball(-0.03, 0.15, 0.065, 0.012, 0.012, 0.01, 6).ball(0.03, 0.15, 0.065, 0.012, 0.012, 0.01, 6); g.swept(0, 0.42, 0, 0.46, 0.11, 0.24, { tile: '#666d73', ends: 'gable', horns: '#535a60', sweep: 0.05 }); lantern(g, -0.14, 0.28, 0.1, 0.036); lantern(g, 0.14, 0.28, 0.1, 0.036); });
      tree(c, 0, 0.12, 0.72, side > 0 ? '#7ba055' : '#d3a244', 0);
    });
  }
  streetLamp(k, 0.3, -0.7, 0.42, 0.03);
  k.use('metal', '#4b5157').at(-0.22, 0.03, 0.75, 0.5, 1, (b) => { for (const x of [-0.07, 0.07]) b.hoop(x, 0.05, 0, 0.045, 0.005, 1, 16); b.beam(vec(-0.07, 0.05, 0), vec(0, 0.11, 0), 0.008).beam(vec(0, 0.11, 0), vec(0.06, 0.12, 0), 0.008).beam(vec(0.07, 0.05, 0), vec(0.05, 0.14, 0), 0.008); });
  people(k, 8, 0, 0, 0.45, 2.6, 0.035);
};
/** A great city gate with its tower. */
export const cityGate: Builder = (k) => {
  plot(k, rect(4, 2.5), '#a9b783', 0.03);
  k.use('water', TONE.water).block(0, 0.02, 1.02, 4, 0.025, 0.34);
  k.use('brick', '#a19a8f').at(0, 0.02, -0.3, 0, 1, (g) => {
    g.stack([[rect(3.9, 0.86), 0], [rect(3.8, 0.74), 0.72]]);
    g.use('brick', '#97907f').at(0, 0, 0.1, 0, 1, (b) => b.slab([[-0.98, 0], [0.98, 0], [0.92, 0.84], [-0.92, 0.84]], 0.95, [arch(0.42, 0.56, 0, 0.004)]));
    g.use('plain', '#2d2623').block(0, 0.004, 0, 0.42, 0.42, 0.5);
    g.use('brick', '#a19a8f'); merlons(g, 3.8, 0.74, 0.72, 0, 0, 0.085); merlons(g, 1.84, 0.92, 0.84, 0, 0.1, 0.085);
  });
  hall(k, 0, -0.22, 1.35, 0.52, { look: { ...LOOKS.green, tile: '#5b636a', ridge: '#474f56', horns: '#474f56' }, floors: 3, h: 0.32, shrink: 0.88, base: 0.02, eave: 0.2, y: 0.86, steps: false });
  for (const side of [-1, 1]) {
    hall(k, side * 1.68, -0.3, 0.38, 0.38, { look: { ...LOOKS.green, tile: '#5b636a' }, floors: 1, h: 0.22, base: 0.02, eave: 0.12, ridge: 0, ends: 'hip', y: 0.76, steps: false });
    for (let i = 0; i < 4; i += 1) lantern(k, side * (0.32 + i * 0.16), 0.93, 0.36, 0.045);
    for (let i = 0; i < 3; i += 1) tree(k, side * (0.75 + i * 0.5), 0.6, 0.42, '#6f9d55', 0.02);
  }
  k.use('stone', '#beb5a6').sheet(1, 8, (s, t) => [(s - 0.5) * 0.42, 0.045 + 0.05 * Math.sin(t * Math.PI), mix(1.24, 0.24, t)]);
  people(k, 8, 0, 0.7, 0.36, 0.8, 0.09);
};
/** A drum or bell tower on its brick block. */
export const bellTower: Builder = (k) => {
  plot(k, ring(36, 1.65, 0), '#a9b783', 0.03);
  k.use('ground', '#cfc6b8').lid(ring(36, 1.42, 0), 0.034);
  k.use('brick', '#aca492').at(0, 0.03, 0, 0, 1, (g) => { for (const turn of [0, Math.PI / 2]) g.at(0, 0, 0, turn, 1, (a) => a.slab([[-0.86, 0], [0.86, 0], [0.8, 0.62], [-0.8, 0.62]], 1.62, [arch(0.38, 0.44, 0, 0.004)])); });
  k.use('stone', '#d5cdbd').block(0, 0.65, 0, 1.7, 0.04, 1.7);
  railing(k, [...rect(1.62, 1.62), rect(1.62, 1.62)[0]], 0.69, 0.08, 0.12);
  hall(k, 0, 0, 1.12, 1.12, { look: { ...LOOKS.green, horns: TONE.gold }, floors: 2, h: 0.42, shrink: 0.8, base: 0.04, eave: 0.24, y: 0.68, ends: 'hip', ridge: 0, roof: 0.5, steps: false });
  around(8, (x, z) => { streetLamp(k, x * 1.2, z * 1.2, 0.36, 0.03); }, 0.4);
  around(6, (x, z) => bush(k, x * 1.5, z * 1.5, 0.12, '#7fa55a', 0.02), 0.2);
  people(k, 9, 0, 1.15, 1.5, 0.2, 0.035);
};
/** The brick pagoda of the wild goose. */
export const goosePagoda: Builder = (k) => {
  plot(k, rect(2.9, 2.9), '#cdc4b5', 0.03, 'stone');
  k.use('stone', '#beb39f').stack([[rect(1.65, 1.65), 0], [rect(1.65, 1.65), 0.16]]);
  let y = 0.16;
  for (let i = 0; i < 7; i += 1) {
    const [s, h] = [1.18 - i * 0.12, 0.44 - i * 0.026];
    k.use('brick', '#c6a67e').stack([[rect(s, s), y], [rect(s * 0.95, s * 0.95), y + h]]);
    for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) k.at(0, 0, 0, turn, 1, (a) => { a.use('plain', '#4b382b').at(0, y + 0.05, s * 0.482, 0, 1, (b) => b.slab(arch(0.13, h * 0.62), 0.03)); a.use('brick', '#b8966d'); const n = 6 - Math.floor(i / 2); for (let j = 0; j <= n; j += 1) a.block((j / n - 0.5) * s * 0.94, y, s * 0.482, 0.024, h, 0.022); });
    k.use('brick', '#b8966d').stack([[rect(s * 0.95, s * 0.95), y + h], [rect(s * 1.08, s * 1.08), y + h + 0.055], [rect(s * 0.92, s * 0.92), y + h + 0.075]]);
    y += h + 0.07;
  }
  k.use('brick', '#b8966d').stack([[rect(0.44, 0.44), y], [rect(0.06, 0.06), y + 0.2]]).use('metal', '#8f7a45').lathe(0, 0, [[0.05, y + 0.17], [0.07, y + 0.24], [0.03, y + 0.3], [0.05, y + 0.34], [0, y + 0.48]], 10);
  for (const side of [-1, 1]) { hall(k, side * 1.12, 0.85, 0.62, 0.36, { look: 'cn', h: 0.28, base: 0.05, eave: 0.13, y: 0.02, turn: side * -Math.PI / 2, steps: false }); tree(k, side * 1.12, -0.95, 0.6, '#5d8a4d', 0.02); tree(k, side * 1.15, 0, 0.55, '#7ba055', 0.02); }
  people(k, 7, 0, 1.12, 1.1, 0.4, 0.035);
};
/** The rows of the buried army under their vault. */
export const terracotta: Builder = (k) => {
  plot(k, rect(3.3, 2.7), '#cbbfa8', 0.05);
  k.use('ground', '#b08c64').block(0, 0, 0.18, 2.5, 0.07, 1.75);
  for (let i = 0; i < 5; i += 1) k.use('ground', '#c4a27a').block(-1 + i * 0.5, 0, 0.18, 0.12, 0.26, 1.7);
  for (let row = 0; row < 4; row += 1) for (let i = 0; i < 6; i += 1) k.use('ground', ['#b7946d', '#a98560', '#bd9c78'][(row + i) % 3]).at(-0.75 + row * 0.5 + (i % 2 ? 0.075 : -0.075), 0.07, 0.86 - i * 0.24, 0, 0.36, warrior);
  k.use('metal', '#9aa2a7');
  for (let i = 0; i <= 5; i += 1) k.tube(Array.from({ length: 11 }, (_, j) => { const a = (j / 10) * Math.PI; return vec(Math.cos(a) * 1.42, 0.05 + Math.sin(a) * 1.05, 1.08 - i * 0.36); }), 0.026, 6);
  for (let j = 0; j <= 6; j += 1) { const a = (j / 6) * Math.PI; k.beam(vec(Math.cos(a) * 1.42, 0.05 + Math.sin(a) * 1.05, 1.08), vec(Math.cos(a) * 1.42, 0.05 + Math.sin(a) * 1.05, -0.72), 0.022); }
  k.use('metal', '#c3c9cc').sheet(16, 1, (s, t) => { const a = mix(0.95, Math.PI, s); return [Math.cos(a) * 1.44, 0.05 + Math.sin(a) * 1.07, mix(-0.74, 0.3, t)]; }).sheet(16, 1, (s, t) => { const a = mix(0.95, Math.PI, s); return [Math.cos(a) * 1.41, 0.05 + Math.sin(a) * 1.04, mix(-0.74, 0.3, t)]; }, undefined, true);
  k.use('metal', '#6a7076'); railing(k, [[-1.3, 1.12], [1.3, 1.12]], 0.05, 0.13, 0.16);
  people(k, 8, 0, 1.24, 2.3, 0.12, 0.05);
};
/** A lake with willows, a pavilion and an arched bridge. */
export const chineseGarden: Builder = (k) => {
  plot(k, ring(34, 1.9, 0, 0.94), '#a3b677', 0.03);
  pond(k, 0, 0.25, 3, 2.2, 0.02, 0.09);
  gazebo(k, -0.55, 0.1, 0.36, { look: 'cn', floors: 2, y: 0.03, h: 0.38 });
  k.use('stone', '#c9c0b1').at(0.75, 0.02, 0.35, 0.5, 1, (b) => {
    const top = Array.from({ length: 13 }, (_, i): P2 => [mix(-0.62, 0.62, i / 12), 0.06 + 0.32 * Math.sin((i / 12) * Math.PI)]);
    b.slab([[-0.62, 0], [0.62, 0], ...top.reverse()], 0.22, [arch(0.48, 0.27, 0, 0.004)]);
    for (const side of [-1, 1]) { b.tube(top.map(([x, y]) => vec(x, y + 0.09, side * 0.1)), 0.012, 5); for (const [x, y] of top) b.block(x, y - 0.01, side * 0.1, 0.018, 0.11, 0.018); }
  });
  for (const [x, z] of [[0.15, 0.95], [-0.2, 1.1], [0.42, 1.12]]) k.use('stone', '#b5aea2').lathe(x, z, [[0.05, 0.02], [0.035, 0.06], [0.06, 0.1], [0.06, 0.15], [0.075, 0.17], [0.02, 0.22], [0, 0.28]], 10).use('lamp', '#ffd48a').ball(x, 0.125, z, 0.052, 0.022, 0.052, 8);
  pagoda(k, 0.95, -1, { look: 'cn', sides: 8, r: 0.3, floors: 5, h: 0.3, shrink: 0.92, eave: 0.14, roof: 0.1, base: 0.08, y: 0.02 });
  for (const [x, z, h] of [[-1.5, 0.35, 0.78], [-1.2, 1.05, 0.7], [1.55, 0.6, 0.74], [1.2, 1.2, 0.6]]) willow(k, x, z, h, 0.02);
  for (const [x, z] of [[-0.95, -1.05], [-0.45, -1.35], [0.25, -1.3]]) tree(k, x, z, 0.62, x < -0.6 ? TONE.blossom : '#5d8a4d', 0.02);
  for (const [x, z] of [[-1.05, 0.62], [-0.95, 0.75], [0.15, -0.35], [0.35, -0.4]]) k.use('leaves', '#7fa55a').round(x, 0.055, z, 0.085, 0.085, 0.006, 10).use('leaves', '#f2a9c0').lump(x, 0.08, z, 0.03, 0.028, 0.03, 0.2, x, 1);
  rockAt(k, -0.2, -0.75, 0.16, 0.02);
};
/** An old hall of the south behind its gate: guild halls, clan halls, shrines to poets. */
export const clanHall: Builder = (k) => {
  plot(k, rect(3.3, 2.7), '#c5bcab', 0.03, 'stone');
  const look: HallLook = { ...LOOKS.cn, wall: '#dfc89e', sweep: 0.3 };
  hall(k, 0, -0.72, 1.8, 0.72, { look, floors: 2, h: 0.36, shrink: 0.76, base: 0.12, eave: 0.24, y: 0.02 });
  for (const side of [-1, 1]) {
    hall(k, side * 1.15, 0.18, 0.72, 0.42, { look, h: 0.3, base: 0.05, eave: 0.14, turn: side * -Math.PI / 2, y: 0.02, steps: false });
    // The stepped fire walls at the ends.
    k.use('plain', '#efe6d4').at(side * 1.5, 0.02, 0.1, Math.PI / 2, 1, (g) => g.slab([[-1.2, 0], [1.2, 0], [1.2, 0.42], [0.8, 0.42], [0.8, 0.58], [0.4, 0.58], [0.4, 0.74], [-0.4, 0.74], [-0.4, 0.58], [-0.8, 0.58], [-0.8, 0.42], [-1.2, 0.42]], 0.07));
    k.use('tile', '#59616a'); for (const [z, y] of [[-0.9, 0.44], [-0.5, 0.6], [0.1, 0.76], [0.7, 0.6], [1.1, 0.44]]) k.at(side * 1.5, y, z, Math.PI / 2, 1, (g) => g.gable(0, 0, 0, z === 0.1 ? 0.84 : 0.42, 0.05, 0.17));
  }
  paifang(k, 0, 1.08, 1.7, 1.05, { look: 'cn', y: 0.02 });
  incense(k, 0, 0.35, 0.03);
  lanternString(k, [-0.95, 0.72, 0.35], [0.95, 0.72, 0.35], 9);
  tree(k, -0.52, 0.55, 0.5, '#5d8a4d', 0.02); tree(k, 0.52, 0.55, 0.5, '#5d8a4d', 0.02);
  people(k, 9, 0, 0.7, 1.3, 0.5, 0.035);
};
/** A water town: white houses on both sides of a canal. */
export const waterTown: Builder = (k) => {
  plot(k, rect(3.4, 2.8), '#c5bcab', 0.05, 'stone');
  k.use('water', '#5d9490').block(0, 0.02, 0.05, 3.42, 0.045, 0.66).use('stone', '#a8a096').block(0, 0, -0.3, 3.4, 0.1, 0.05).block(0, 0, 0.4, 3.4, 0.1, 0.05);
  const white: HallLook = { ...LOOKS.cn, wall: '#f5f1e8', gable: '#f5f1e8', door: '#6b4433', pillar: '#6b4433', bracket: '#6b4433', under: '#6b4433', sweep: 0.1 };
  for (let i = 0; i < 5; i += 1) for (const side of [-1, 1]) { if (side > 0 && i === 2) continue; hall(k, (i - 2) * 0.66, side > 0 ? 0.86 : -0.78, 0.56, 0.48, { look: white, floors: 1 + ((i + (side > 0 ? 1 : 0)) % 2), h: 0.3, shrink: 0.98, base: 0.03, eave: 0.1, ends: 'gable', turn: side > 0 ? Math.PI : 0, y: 0.04, walls: 'solid', steps: false }); }
  k.use('stone', '#c9c0b1').at(0, 0.04, 0.05, Math.PI / 2, 1, (b) => {
    const top = Array.from({ length: 13 }, (_, i): P2 => [mix(-0.66, 0.66, i / 12), 0.03 + 0.42 * Math.sin((i / 12) * Math.PI) ** 0.9]);
    b.slab([[-0.66, 0], [0.66, 0], ...top.reverse()], 0.28, [arch(0.56, 0.36, 0, 0.004)]);
    for (const side of [-1, 1]) b.tube(top.map(([x, y]) => vec(x, y + 0.07, side * 0.125)), 0.018, 5);
  });
  for (const x of [-1.15, 0.85]) k.at(x, 0.07, 0.05, 0.05, 1, (b) => { b.use('wood', '#6b4a36').stack([[[[-0.24, 0], [-0.15, -0.05], [0.15, -0.05], [0.24, 0], [0.15, 0.05], [-0.15, 0.05]], 0], [[[-0.3, 0], [-0.18, -0.07], [0.18, -0.07], [0.3, 0], [0.18, 0.07], [-0.18, 0.07]], 0.05]]).use('thatch', '#4a4038').sheet(8, 1, (s, t) => { const a = s * Math.PI; return [mix(-0.12, 0.12, t), 0.05 + Math.sin(a) * 0.1, Math.cos(a) * 0.065]; }, undefined, true).sheet(8, 1, (s, t) => { const a = s * Math.PI; return [mix(-0.12, 0.12, t), 0.05 + Math.sin(a) * 0.1, Math.cos(a) * 0.065]; }); });
  willow(k, -1.52, 0.52, 0.62, 0.04); willow(k, 1.5, -0.38, 0.6, 0.04);
  lanternString(k, [-1.5, 0.42, -0.5], [1.5, 0.42, -0.5], 13);
  people(k, 9, 0, -0.42, 2.8, 0.1, 0.05);
};
/** A bronze vessel turned into a building: the museum in Shanghai. */
export const dingMuseum: Builder = (k) => {
  plot(k, rect(2.9, 2.6), '#b9c4a0', 0.04);
  k.use('stone', '#d3c2a4').block(0, 0.02, 0, 1.75, 0.3, 1.75);
  arcade(k, 0, 0.04, 0.89, 1.7, 0.26, 9, { behind: '#4b5b66', behindStuff: 'glass' });
  k.use('stone', '#d9c9ac').block(0, 0.32, 0, 1.45, 0.1, 1.45).round(0, 0.42, 0, 0.86, 0.78, 0.3, 44).use('stone', '#cbb998').round(0, 0.72, 0, 0.9, 0.9, 0.05, 44);
  for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) k.at(0, 0.72, 0, turn, 1, (a) => a.use('stone', '#d9c9ac').tube(Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * Math.PI; return vec(Math.cos(t) * 0.36, Math.sin(t) * 0.3, 0.76); }), 0.055, 8));
  k.use('glass', '#8fb3c4').dome(0, 0.77, 0, 0.42, 0.2);
  stairs(k, 0, 0.94, 0.6, 0.1, 0.18, 0.03, '#cbc2b4');
  for (const [x, z] of [[-1.15, 0.95], [1.15, 0.95], [-1.15, -0.95], [1.15, -0.95], [1.18, 0], [-1.18, 0]]) tree(k, x, z, 0.46, '#6f9d55', 0.03);
  people(k, 9, 0, 1.15, 1.4, 0.2, 0.045);
};
