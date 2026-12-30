import { TAU, around, corners, mix, rect, ring, soft, vec, type Builder, type Kit, type P2 } from '../kit';
import { limb, melted, orb, sculpt, slabOf } from '../sculpt';
import { relief } from './nature';
import { arcade, arch, box, bush, column, cornice, fir, flag, hill, palm, pane, pediment, people, plot, railing, rockAt, slopeOff, stairs, tree } from './parts';

/** Famous sights in countries the app has no city list for. */

/** The Treasury at Petra, cut into a rose-red cliff. */
export const petra: Builder = (k) => {
  plot(k, soft(3.7, 3.1, 0.4), '#dcb48a', 0.05);
  const rough = (x: number, y: number) => 0.09 * Math.sin(x * 5 + y * 3) + 0.06 * Math.sin(x * 11 + y * 2) + 0.05 * Math.sin(y * 9 + x);
  const tones = ['#c98263', '#d6946f', '#bd7356', '#dda07c'];
  // The rock stands round the front on three sides, and leans over it.
  k.use('rock', tones[0]).mesh(sculpt((x, y, z) => {
    const outer = Math.max(Math.abs(x) - 1.68 + 0.7 * rough(z, y), z - 0.02 - 0.16 * Math.min(1, Math.abs(x) * 0.7) + 0.7 * rough(x, y), -1.4 - z, y - 2.95 - 0.22 * Math.sin(x * 2.2 + 1) + rough(x, z));
    const niche = Math.max(Math.abs(x) - 0.93, y - 2.7 + 0.12 * Math.abs(x), -0.4 - z);
    return Math.max(outer, -niche);
  }, [-2, -0.1, -1.7], [2, 3.5, 1.1], 0.075), (_, y) => tones[Math.floor(y * 6 + 0.5) % 4]);
  k.at(0, 0, 0.16, 0, 1, () => {
    const front = '#eeb994';
    k.use('stone', front).block(0, 0.04, -0.3, 1.66, 2.35, 0.2).block(0, 0.05, -0.12, 1.7, 0.1, 0.36);
    k.use('plain', '#4e2f28').at(0, 0.15, -0.195, 0, 1, (d) => d.slab(box(0, 0, 0.25, 0.62), 0.02)); k.use('stone', '#f6cba8').block(-0.15, 0.15, -0.18, 0.04, 0.68, 0.05).block(0.15, 0.15, -0.18, 0.04, 0.68, 0.05).block(0, 0.8, -0.18, 0.38, 0.05, 0.07);
    k.use('stone', front); for (const x of [-0.72, -0.45, -0.24, 0.24, 0.45, 0.72]) column(k, x, -0.03, 0.96, 0.052, 0.15);
    k.block(0, 1.11, -0.09, 1.66, 0.14, 0.28); cornice(k, 1.64, 0.26, 1.24, 0.04, 0.06, 0, -0.1); pediment(k, 0, 1.32, -0.08, 1.02, 0.2, 0.2);
    // Above: a round shrine between two halves of a broken gable.
    for (const s of [-1, 1]) { for (const x of [0.42, 0.68]) column(k, s * x, -0.05, 0.56, 0.044, 1.46); k.use('stone', front).block(s * 0.56, 2.02, -0.1, 0.46, 0.09, 0.24).slab([[s * 0.33, 2.11], [s * 0.8, 2.11], [s * 0.33, 2.34]], 0.03); k.at(0, 0, -0.1, 0, 1, (g) => g.slab([[s * 0.33, 2.11], [s * 0.8, 2.11], [s * 0.33, 2.33]], 0.22)); }
    k.use('stone', front).round(0, 1.46, -0.08, 0.17, 0.17, 0.56, 20); around(6, (x, z) => column(k, x * 0.2, -0.05 + z * 0.17, 0.54, 0.032, 1.46)); k.use('stone', front).round(0, 2.0, -0.05, 0.26, 0.25, 0.08, 22).lathe(0, -0.05, [[0.24, 2.08], [0.14, 2.22], [0.05, 2.32], [0.05, 2.36], [0.075, 2.42], [0.05, 2.49], [0, 2.52]], 22);
  });
  for (const [x, z, r] of [[-1.35, 0.95, 0.12], [1.3, 1.05, 0.15], [1.52, 0.75, 0.1]]) rockAt(k, x, z, r, 0.05, '#c98a68');
  k.at(-0.75, 0.05, 0.95, 0.5, 0.62, (c) => { c.use('skin', '#c99a62').mesh(sculpt(melted(0.045, orb(0, 0.36, 0, 0.22, 0.12, 0.1), orb(-0.02, 0.48, 0, 0.085, 0.1, 0.06), limb([0.18, 0.36, 0], [0.3, 0.36, 0], 0.055, 0.04), limb([0.3, 0.36, 0], [0.35, 0.58, 0], 0.04, 0.034), limb([0.34, 0.59, 0], [0.45, 0.57, 0], 0.042, 0.03), ...[0.14, -0.15].flatMap((x) => [0.055, -0.055].map((z) => limb([x, 0.3, z], [x + 0.01, 0.01, z], 0.034, 0.02)))), [-0.3, -0.03, -0.17], [0.54, 0.7, 0.17], 0.03)).use('plain', '#c23a5a').block(-0.02, 0.43, 0, 0.2, 0.05, 0.215); });
  people(k, 9, 0.35, 0.85, 1.6, 0.6, 0.055);
};

/** Machu Picchu: terraces and roofless houses on a saddle, a green horn behind. */
export const machuPicchu: Builder = (k) => {
  const steps = (v: number, n: number) => (Math.floor(v * n) + Math.min(1, (v * n - Math.floor(v * n)) * 2.4)) / n;
  const height = (x: number, z: number) => {
    const horn = 2.35 * Math.max(0, 1 - Math.hypot((x - 0.35) / 0.95, (z + 1.05) / 0.62)) ** 0.85 + 0.95 * Math.max(0, 1 - Math.hypot((x + 0.75) / 0.6, (z + 1.2) / 0.42));
    const saddle = steps(Math.max(0, 1 - Math.hypot(x / 1.95, (z - 0.35) / 1.45) ** 1.7), 6) * 0.62;
    return Math.max(horn, saddle) + 0.03 - (Math.abs(x) > 1.9 || Math.abs(z) > 1.65 ? 0.2 : 0);
  };
  k.use('leaves', '#7fa055'); relief(k, 3.9, 3.4, height, (_y, steep, _x, z) => (z < -0.55 ? (steep > 2.6 ? '#7d8070' : '#5f8a4a') : steep > 0.75 ? '#b8ae9a' : '#8fb562'), 70);
  const y = 0.62;
  const ruin = (x: number, z: number, w: number, d: number, turn = 0, gables = true) => k.at(x, y, z, turn, 1, (r) => { r.use('stone', '#b7b0a2'); for (const s of [-1, 1]) { r.at(0, 0, s * d / 2, 0, 1, (g) => g.slab(box(0, 0, w, 0.13), 0.035, s > 0 ? [box(0, 0.002, 0.06, 0.1)] : [])); r.at(s * w / 2, 0, 0, Math.PI / 2, 1, (g) => g.slab(gables ? [[-d / 2, 0], [d / 2, 0], [d / 2, 0.13], [0, 0.26], [-d / 2, 0.13]] : box(0, 0, d, 0.13), 0.035)); } });
  for (const [x, z, t] of [[-0.95, 0.08, 0.05], [-0.62, 0.02, 0.02], [-0.98, 0.42, 0], [-0.62, 0.4, 0.04], [0.55, 0.02, -0.06], [0.88, 0.1, -0.1], [0.6, 0.38, 0], [0.95, 0.45, -0.05], [-0.42, 0.72, 0.05], [0.5, 0.74, -0.04]]) ruin(x, z, 0.27, 0.22, t);
  k.at(-0.2, y, -0.12, 0, 1, (r) => { r.use('stone', '#c4bdae').stack([[ring(18, 0.17), 0], [ring(18, 0.15), 0.2]], 0, 0, false, false); });
  k.use('leaves', '#9cc06a').block(0, y - 0.01, 0.35, 0.68, 0.018, 0.42);
  for (const [x, z] of [[-0.12, 0.3], [0.05, 0.42], [0.15, 0.27]]) k.use('skin', '#f1e6d2').lump(x, y + 0.055, z, 0.045, 0.028, 0.022, 0.1, x, 1).lump(x + 0.045, y + 0.1, z, 0.012, 0.035, 0.012, 0.05, x, 0).ball(x + 0.056, y + 0.135, z, 0.018, 0.011, 0.01, 6);
  for (const [x, z, r] of [[0.12, 1.1, 0.07], [-1.45, 0.3, 0.06], [1.5, 0.3, 0.07]]) bush(k, x, z, r, '#6f9850', height(x, z)); people(k, 8, 0.02, 0.6, 0.9, 0.2, y);
};

/** One great rock with sheer sides and a flat top: Sigiriya out of its jungle and water gardens, or Uluru out of the red desert. */
const greatRock = ({ wide, deep, high, sheer, foot, tones, top }: { wide: number; deep: number; high: number; sheer: number; foot: string; tones: string[]; top: string }) => (k: Kit) => {
  const height = (x: number, z: number) => {
    const wave = 0.05 * Math.sin(Math.atan2(z, x) * 7 + 1) + 0.03 * Math.sin(Math.atan2(z, x) * 15 + x * 2) + 0.05 * Math.sin(Math.atan2(z, x) * 3);
    const off = Math.hypot(x / wide, z / deep) + wave;
    const wall = 1 - 1 / (1 + Math.exp((1 - off) * sheer));
    const crown = 1 - 0.05 * Math.sin(x * 4 + 1) * Math.cos(z * 5) - 0.12 * Math.max(0, x * 0.35);
    return 0.05 + high * wall * crown + 0.16 * Math.max(0, 1 - (off - 1) / 0.5) * (off > 1 ? 1 : 0) - (Math.abs(x) > 1.86 || Math.abs(z) > 1.61 ? 0.2 : 0);
  };
  k.use('rock', tones[0]); relief(k, 3.8, 3.3, height, (y, steep, x, z) => (y < 0.2 && steep < 1.4 ? foot : steep < 0.9 && y > high * 0.7 ? top : tones[Math.abs(Math.floor((Math.atan2(z, x) + 3.2) * 6 + y * 1.6 + 0.6 * Math.sin(y * 6))) % tones.length]), 84);
  return height;
};
export const lionRock: Builder = (k) => {
  const height = greatRock({ wide: 1.05, deep: 0.72, high: 1.95, sheer: 17, foot: '#7fa352', tones: ['#a8765a', '#b98a66', '#8f6a55', '#c39a74', '#9b6f58'], top: '#8fb060' })(k);
  // The walls of the palace on the top, the paws of the lion and the stairs between them.
  const y = height(-0.3, 0);
  for (const [x, z, w, d] of [[-0.45, -0.1, 0.36, 0.26], [0.02, 0.08, 0.3, 0.2], [0.36, -0.14, 0.26, 0.22]]) k.use('stone', '#b5684a').at(x, y - 0.06, z, 0.1, 1, (r) => { for (const s of [-1, 1]) r.block(0, 0, (s * d) / 2, w, 0.13, 0.035).block((s * w) / 2, 0, 0, 0.035, 0.13, d); });
  k.at(0, 0.03, 1.02, 0, 1, (gate) => { for (const s of [-1, 1]) { gate.use('rock', '#c08a62').lump(s * 0.27, 0.1, 0.02, 0.13, 0.12, 0.2, 0.12, s + 2, 2); for (const c of [-1, 0, 1]) gate.use('stone', '#e2c9a4').round(s * 0.27 + c * 0.065, 0.02, 0.2, 0.026, 0.05, 0.05, 8); } gate.use('stone', '#d8c6a4'); stairs(gate, 0, 0.12, 0.27, 0.3, 0.38); });
  k.use('metal', '#7d7468').tube([vec(0.05, 0.4, 0.86), vec(0.32, 0.85, 0.75), vec(0.12, 1.3, 0.71), vec(0.3, 1.75, 0.66)], 0.012, 6);
  for (const s of [-1, 1]) k.use('stone', '#cdb793').block(s * 0.72, 0.04, 1.38, 0.52, 0.045, 0.3).use('water', '#6fa8a0').block(s * 0.72, 0.075, 1.38, 0.44, 0.02, 0.22);
  k.use('stone', '#d8c09a').block(0, 0.03, 1.42, 0.3, 0.035, 0.42);
  for (const [x, z, h] of [[-1.6, 0.9, 0.5], [-1.45, 0.35, 0.58], [-1.65, -0.3, 0.52], [-1.3, -0.95, 0.6], [-0.65, -1.3, 0.55], [0.1, -1.35, 0.6], [0.8, -1.25, 0.52], [1.4, -0.85, 0.6], [1.62, -0.2, 0.5], [1.5, 0.45, 0.58], [1.62, 1, 0.48], [-1.25, 1.3, 0.42], [1.28, 1.35, 0.42]]) tree(k, x, z, h, x * z > 0 ? '#5f8f46' : '#4f7f42', height(x, z) - 0.02);
  for (const [x, z] of [[-1.05, 0.95], [1.1, 0.9], [-1.7, 0.1]]) palm(k, x, z, 0.62, height(x, z) - 0.02);
  people(k, 9, 0, 1.45, 0.5, 0.2, 0.065);
};
export const uluru: Builder = (k) => {
  const height = greatRock({ wide: 1.42, deep: 0.86, high: 1.05, sheer: 13, foot: '#c9744a', tones: ['#b5502e', '#c4603a', '#a84a2c', '#cf6f45', '#bb5733'], top: '#c9683f' })(k);
  for (const [x, z, r] of [[-1.55, 1.05, 0.08], [-1.1, 1.3, 0.06], [-0.4, 1.42, 0.07], [0.5, 1.35, 0.06], [1.2, 1.2, 0.08], [1.65, 0.6, 0.07], [-1.7, -0.4, 0.07], [1.6, -0.8, 0.08], [-1.2, -1.3, 0.07], [0.3, -1.4, 0.07], [-0.75, 1.15, 0.05], [0.95, 1.45, 0.05]]) bush(k, x, z, r, x > 0 ? '#9aa35c' : '#b0ac66', height(x, z));
  for (const [x, z, h] of [[-1.5, 0.75, 0.42], [1.45, 0.95, 0.46], [-0.95, -1.35, 0.4]]) tree(k, x, z, h, '#7f9a55', height(x, z) - 0.02);
  for (let i = 0; i < 5; i += 1) rockAt(k, -1.2 + i * 0.55, 1.02 + 0.08 * Math.sin(i * 4), 0.05 + 0.02 * Math.sin(i * 7), height(-1.2 + i * 0.55, 1.05), '#a84a2c');
  people(k, 8, 0.1, 1.3, 0.9, 0.15, 0.05);
};

/** The stone heads of Easter Island on their platform. */
export const moai: Builder = (k) => {
  plot(k, soft(3.9, 2.6, 0.6), '#a5b06a', 0.05, 'leaves'); k.use('ground', '#b89a70').block(0, 0, 0.35, 3.1, 0.056, 0.6);
  k.use('stone', '#8f867a').stack([[rect(3.5, 0.72), 0], [rect(3.35, 0.58), 0.24]], 0, -0.42); for (let i = 0; i < 24; i += 1) rockAt(k, -1.68 + i * 0.146, -0.02 + 0.05 * Math.sin(i * 3), 0.055 + 0.018 * Math.sin(i * 5), 0.04, i % 3 ? '#857c70' : '#9b9184');
  const head = sculpt(melted(0.045, slabOf(0, 0.42, 0, 0.34, 0.84, 0.2, 0.08), slabOf(0, 1.06, 0.01, 0.27, 0.56, 0.2, 0.06), slabOf(0, 1.2, 0.1, 0.27, 0.05, 0.1, 0.02), limb([0, 1.19, 0.12], [0, 0.99, 0.18], 0.026, 0.044), slabOf(0, 0.9, 0.12, 0.14, 0.022, 0.05, 0.008), slabOf(0, 0.855, 0.12, 0.13, 0.022, 0.045, 0.008), slabOf(0, 0.8, 0.09, 0.2, 0.07, 0.1, 0.03), limb([0.15, 1.18, 0], [0.155, 0.9, 0.01], 0.022, 0.028), limb([-0.15, 1.18, 0], [-0.155, 0.9, 0.01], 0.022, 0.028), limb([0.17, 0.62, 0], [0.14, 0.12, 0.1], 0.04, 0.032), limb([-0.17, 0.62, 0], [-0.14, 0.12, 0.1], 0.04, 0.032)), [-0.3, -0.05, -0.2], [0.3, 1.45, 0.32], 0.028);
  for (let i = 0; i < 7; i += 1) k.at(-1.38 + i * 0.46, 0.22, -0.42, 0.03 * Math.sin(i * 4), [1, [0.98, 1.08, 0.9, 1.16, 1.02, 0.94, 1.05][i], 1], (m) => { m.use('rock', ['#8b8378', '#968d80', '#81796f'][i % 3]).mesh(head.clone()); if (i === 1 || i === 4) m.use('rock', '#a5553f').round(0, 1.33, 0, 0.12, 0.14, 0.2, 14).round(0, 1.53, 0, 0.055, 0.07, 0.05, 10); });
  for (const [x, z] of [[-1.7, 0.95], [1.72, 0.9]]) palm(k, x, z, 0.75, 0.04); for (const [x, z, r] of [[-1.2, 0.9, 0.09], [0.9, 0.95, 0.07], [1.35, 0.75, 0.1]]) rockAt(k, x, z, r, 0.05, '#7d766c'); people(k, 9, 0, 0.62, 2.4, 0.4, 0.055);
};

/** Paro Taktsang: white halls with gold roofs clinging to a cliff. */
export const tigersNest: Builder = (k) => {
  plot(k, soft(3.2, 2.8, 0.6), '#7f9f5c', 0.05, 'leaves');
  k.use('rock', '#8f8a80').mesh(sculpt((x, y, z) => Math.max(Math.abs(x) - 1.45 + 0.12 * y + 0.09 * Math.sin(y * 4 + z * 3), z - 0.72 + 0.27 * y + 0.08 * Math.sin(x * 6 + y * 2) + 0.05 * Math.sin(x * 13), -1.25 - z + 0.1 * y, y - 2.9 - 0.3 * Math.sin(x * 2 + 2)) * 0.8, [-1.7, -0.1, -1.4], [1.7, 3.4, 1.1], 0.08), (x, y) => ((Math.sin(x * 7 + y) + Math.sin(y * 5)) > 1 ? '#a09a8c' : y > 2.75 ? '#7a9455' : '#8b857a'));
  const ledge = (x: number, y: number, z: number, w: number, d: number) => k.use('rock', '#968f83').lump(x, y - 0.12, z - 0.08, w * 0.62, 0.17, d * 0.85, 0.16, x * 5 + y, 2);
  const house = (x: number, y: number, z: number, w: number, d: number, h: number, floors = 1) => k.at(x, y, z, 0, 1, (b) => {
    b.use('stone', '#f6f1e6').stack([[rect(w + 0.06, d + 0.06), -0.2], [rect(w, d), h]]).use('plain', '#9c3b2c').block(0, h * 0.8, 0, w + 0.02, h * 0.12, d + 0.02);
    for (let i = 0; i < Math.max(2, Math.round(w / 0.17)); i += 1) { const n = Math.max(2, Math.round(w / 0.17)); pane(b, (i - (n - 1) / 2) * (w / n), h * 0.42, d / 2, 0.055, 0.12, '#8a5a34', '#3f332c'); }
    for (let f = 0; f < floors; f += 1) b.use('metal', '#d9a83c').hip(0, h + f * 0.16, 0, (w + 0.24) * (1 - f * 0.42), 0.13, (d + 0.24) * (1 - f * 0.42)).use('plain', '#a8432f').block(0, h + 0.09 + f * 0.16, 0, w * 0.5, f === floors - 1 ? 0.01 : 0.1, d * 0.5);
    b.use('metal', '#e8bd4e').lathe(0, 0, [[0.03, h + 0.1 + (floors - 1) * 0.16], [0.04, h + 0.18 + (floors - 1) * 0.16], [0.012, h + 0.24 + (floors - 1) * 0.16], [0, h + 0.33 + (floors - 1) * 0.16]], 8);
  });
  for (const [x, y, z, w, d, h, f] of [[-0.62, 1.32, 0.42, 0.52, 0.36, 0.4, 2], [0.02, 1.5, 0.4, 0.56, 0.36, 0.46, 2], [0.6, 1.36, 0.42, 0.4, 0.32, 0.34, 1], [-0.2, 1.12, 0.58, 0.42, 0.26, 0.26, 1], [0.38, 2.06, 0.18, 0.4, 0.28, 0.3, 1]] as const) { ledge(x, y - 0.02, z, w, d); house(x, y, z, w, d, h, f); }
  k.use('stone', '#cfc8ba'); for (let i = 0; i < 26; i += 1) { const t = i / 25; const x = mix(1.32, 0.72, t); k.block(x, mix(0.05, 1.32, t), mix(1.02, 0.5, t), 0.14, 0.05, 0.09); if (i % 2) k.block(x, mix(-0.4, 1.0, t), mix(0.92, 0.42, t), 0.1, 0.4, 0.09); }
  const line = Array.from({ length: 15 }, (_, i) => vec(mix(-1.28, 1.2, i / 14), 1.02 + 0.6 * Math.abs(i / 14 - 0.5) ** 1.5 * 2, 0.92)); k.use('metal', '#8a7c66').tube(line, 0.005, 4); line.forEach((p, i) => i % 1 === 0 && k.use('plain', ['#3f6fb0', '#f6f1e6', '#c8433b', '#4a8a5a', '#e8bd4e'][i % 5]).block(p.x, p.y - 0.09, p.z, 0.1, 0.085, 0.006));
  k.use('wood', '#8a623f').round(-1.28, 0, 0.92, 0.014, 0.018, 1.45, 5).round(1.2, 0, 0.92, 0.014, 0.018, 1.45, 5);
  for (const [x, z, h] of [[-1.3, 0.75, 0.7], [-1.05, 1.1, 0.62], [-0.55, 1.15, 0.55], [0.35, 1.18, 0.55], [0.85, 1.12, 0.6]]) fir(k, x, z, h, '#4c7550', 0.04); people(k, 4, 0.9, 1.15, 0.7, 0.15, 0.055);
};

/** Standing stones in a ring on a green plain. */
export const stonehenge: Builder = (k) => {
  plot(k, ring(44, 1.8), '#93b56b', 0.05, 'leaves'); k.use('leaves', '#86a860').lathe(0, 0, [[1.5, 0.05], [1.56, 0.085], [1.66, 0.085], [1.72, 0.05]], 44); k.use('leaves', '#a3bd74').lid(ring(36, 1.22), 0.054);
  const stone = (x: number, z: number, h: number, w: number, turn: number, i: number, lean = 0) => k.lean(x, 0.03, z, [lean, turn, lean * 0.6], 1, (s) => s.use('rock', ['#a39d92', '#97918a', '#aea79a'][i % 3]).stack([[soft(w, 0.12, 0.035, 2), -0.04], [soft(w * 1.03, 0.13, 0.04, 2), h * 0.5], [soft(w * 0.9, 0.11, 0.035, 2), h]], 0, 0, false));
  const n = 30; for (let i = 0; i < n; i += 1) { if ([5, 6, 11, 17, 18, 19, 24].includes(i)) continue; const a = (i / n) * TAU; stone(Math.cos(a) * 1.08, Math.sin(a) * 1.08, 0.62, 0.155, -a + Math.PI / 2, i, i % 7 === 3 ? 0.05 : 0); if (i < n - 1 && ![4, 5, 10, 11, 16, 17, 18, 19, 23, 24, 26, 13].includes(i)) { const b = a + TAU / n / 2; k.use('rock', '#a8a196').block(Math.cos(b) * 1.065, 0.645, Math.sin(b) * 1.065, 0.235, 0.1, 0.13, -b + Math.PI / 2); } }
  for (let i = 0; i < 5; i += 1) { const a = -Math.PI / 2 + (i - 2) * 0.72; const [x, z] = [Math.cos(a) * 0.6, Math.sin(a) * 0.6]; const h = 0.82 + (2 - Math.abs(i - 2)) * 0.07; for (const s of [-1, 1]) if (!(i === 4 && s > 0)) stone(x - Math.sin(a) * s * 0.115, z + Math.cos(a) * s * 0.115, h, 0.17, -a + Math.PI / 2, i + s); if (i < 4) k.use('rock', '#a8a196').block(x, 0.03 + h, z, 0.44, 0.115, 0.15, -a + Math.PI / 2); }
  for (const [x, z, t] of [[0.25, 0.45, 0.4], [-0.35, 0.62, 1.2], [0.05, 0.05, 0.2]]) k.use('rock', '#9b958b').block(x, 0.04, z, 0.42, 0.09, 0.15, t); people(k, 8, 0, 1.48, 1.3, 0.14, 0.06);
};

/** Three great portals round a square, all blue tile: Samarkand's Registan. */
export const registan: Builder = (k) => {
  plot(k, rect(3.9, 3.5), '#d9c7a4', 0.05, 'stone'); const [sand, blue, deep] = ['#d9b98a', '#3f86b0', '#2a5f96'];
  const portal = (x: number, z: number, turn: number, w: number, h: number, dome: boolean) => k.at(x, 0.05, z, turn, 1, (p) => {
    p.use('stone', sand).block(0, 0, -0.3, w * 2, h * 0.5, 0.5); for (const s of [-1, 1]) arcade(p.use('stone', sand) as Kit, s * w * 0.76, 0, -0.03, w * 0.46, h * 0.5, 2, { kind: 'pointed', behind: deep, open: 0.7, depth: 0.08 });
    p.use('plain', blue).at(0, 0, 0.04, 0, 1, (f) => f.slab(box(0, 0, w, h), 0.26, [arch(w * 0.6, h * 0.8, 0, 0.004, 'pointed', 8)])).use('plain', sand).at(0, 0, 0.175, 0, 1, (f) => f.slab(box(0, 0, w * 0.86, h * 0.93), 0.012, [arch(w * 0.66, h * 0.84, 0, 0.004, 'pointed', 8)])); p.use('plain', '#e8c25a').at(0, 0, 0.18, 0, 1, (f) => { for (let i = 0; i < 9; i += 1) f.block((i - 4) * w * 0.1, h * 0.875, 0, w * 0.045, h * 0.03, 0.015); for (const s of [-1, 1]) for (let i = 0; i < 9; i += 1) f.block(s * w * 0.385, h * (0.06 + i * 0.09), 0, w * 0.03, h * 0.045, 0.015); });
    p.use('plain', deep).block(0, 0, -0.07, w * 0.62, h * 0.8, 0.04).use('plain', '#4a3a34').at(0, 0, -0.04, 0, 1, (d) => d.slab(arch(w * 0.2, h * 0.34, 0, 0, 'pointed', 6), 0.02));
    for (const s of [-1, 1]) { p.use('stone', sand).round(s * w * 0.99, 0, 0, 0.062, 0.085, h * 1.08, 14); for (let i = 0; i < 6; i += 1) p.use('plain', i % 2 ? deep : blue).round(s * w * 0.99, h * (0.12 + i * 0.16), 0, 0.077 - i * 0.003, 0.079 - i * 0.003, h * 0.05, 14); p.use('plain', blue).lathe(s * w * 0.99, 0, [[0.06, h * 1.06], [0.1, h * 1.12], [0.1, h * 1.16], [0, h * 1.17]], 14); }
    if (dome) for (const s of [-1, 1]) p.use('stone', sand).round(s * w * 0.62, h * 0.5, -0.32, 0.17, 0.17, h * 0.2, 18).use('plain', '#3f9ab8').dome(s * w * 0.62, h * 0.7, -0.32, 0.2, 0.27, 0.05, 24); 
  });
  portal(0, -1.05, 0, 0.92, 1.3, false); k.use('stone', sand).round(-0.72, 0.6, -1.35, 0.24, 0.24, 0.28, 20).use('plain', '#3f9ab8').dome(-0.72, 0.88, -1.35, 0.29, 0.38, 0.06, 26); portal(-1.4, 0.3, Math.PI / 2, 0.82, 1.22, false); portal(1.4, 0.3, -Math.PI / 2, 0.82, 1.22, true);
  k.use('stone', '#efe0c2').block(0, 0, 0.45, 1.35, 0.062, 1.25); people(k, 14, 0, 0.6, 1.5, 1.2, 0.065); for (const [x, z] of [[-0.75, 1.45], [0.75, 1.45]]) tree(k, x, z, 0.42, '#6f9850', 0.05);
};

/** Hallgrimskirkja: a church whose sides rise in steps like columns of basalt. */
export const basaltChurch: Builder = (k) => {
  plot(k, rect(2.8, 3.6), '#c9c4ba', 0.05, 'stone'); k.use('leaves', '#93b56b').block(-1.05, 0, -0.2, 0.6, 0.056, 2.7).block(1.05, 0, -0.2, 0.6, 0.056, 2.7); const wall = '#e6e1d6';
  k.use('stone', wall).block(0, 0, -0.55, 0.78, 0.86, 1.7); for (let i = 0; i < 6; i += 1) for (const s of [-1, 1]) { k.use('stone', wall).block(s * 0.42, 0, -1.25 + i * 0.27, 0.12, 0.74, 0.07); k.use('glass', '#6d8494').at(s * 0.392, 0.2, -1.115 + i * 0.27, Math.PI / 2, 1, (g) => g.slab(arch(0.09, 0.5, 0, 0, 'pointed', 4), 0.012)); }
  k.use('metal', '#8f999c').at(0, 0.86, -0.55, Math.PI / 2, 1, (r) => r.gable(0, 0, 0, 1.76, 0.42, 0.92, wall)); k.use('stone', wall).round(0, 0, -1.42, 0.38, 0.38, 0.8, 20).use('metal', '#7d9a8f').dome(0, 0.8, -1.42, 0.41, 0.4, 0, 22);
  // The front: pillars that climb towards the tower from both sides.
  for (let i = 0; i < 9; i += 1) for (const s of [-1, 1]) { const x = 0.21 + i * 0.088; const h = 2.05 * Math.exp(-i * 0.29) + 0.1; k.use('stone', i % 2 ? '#ddd8cc' : wall).stack([[ring(6, 0.054), 0], [ring(6, 0.05), h - 0.05], [ring(6, 0.018), h + 0.03]], s * x, 0.5 - i * 0.022); }
  k.use('stone', wall).block(0, 0, 0.42, 0.4, 2.35, 0.34); for (const x of [-0.17, -0.085, 0.085, 0.17]) k.use('stone', '#ddd8cc').stack([[ring(6, 0.036), 0], [ring(6, 0.034), 2.36], [ring(6, 0.012), 2.44]], x, 0.6);
  k.use('stone', wall).stack([[rect(0.38, 0.32), 2.35], [rect(0.24, 0.22), 2.6], [rect(0.2, 0.18), 2.76], [rect(0.02, 0.02), 3.12]], 0, 0.42).use('metal', '#d9b04a').block(0, 3.1, 0.42, 0.014, 0.17, 0.014).block(0, 3.2, 0.42, 0.08, 0.014, 0.014); k.use('glass', '#5d7382').at(0, 0.62, 0.62, 0, 1, (g) => g.slab(arch(0.11, 1.0, 0, 0, 'pointed', 5), 0.014)); k.use('lamp', '#ffdf9e').at(0, 2.1, 0.595, 0, 1, (g) => g.slab(ring(18, 0.075, 0), 0.012)); k.use('wood', '#7d5a3e').at(0, 0.05, 0.62, 0, 1, (g) => g.slab(arch(0.18, 0.36, 0, 0, 'pointed', 5), 0.02));
  k.use('stone', '#a7a097').block(0, 0, 1.32, 0.24, 0.2, 0.2).use('metal', '#6f8a7a').at(0, 0.2, 1.32, 0, 0.55, (m) => m.mesh(sculpt(melted(0.04, limb([0.05, 0, 0], [0.04, 0.3, 0], 0.05, 0.05), limb([-0.05, 0, 0], [-0.04, 0.3, 0], 0.05, 0.05), orb(0, 0.42, 0, 0.1, 0.16, 0.07), limb([0.1, 0.5, 0], [0.16, 0.3, 0.08], 0.03, 0.025), limb([-0.1, 0.5, 0], [-0.15, 0.3, 0.02], 0.03, 0.025), orb(0, 0.66, 0, 0.055, 0.07, 0.055)), [-0.25, -0.05, -0.15], [0.25, 0.78, 0.2], 0.03)));
  stairs(k, 0, 0.82, 0.6, 0.05, 0.12, 0.05); people(k, 10, 0, 1.2, 1.7, 0.6, 0.055); for (const [x, z] of [[-1.15, 0.95], [1.15, 0.95], [-1.15, -1.2], [1.15, -1.2]]) tree(k, x, z, 0.42, '#7ba055', 0.05);
};

/** Neuschwanstein: white towers and blue roofs on a wooded crag. */
export const fairyCastle: Builder = (k) => {
  const top = 0.78; const height = (x: number, z: number) => Math.min(top, 1.35 * Math.max(0, 1 - Math.hypot(x / 1.85, z / 1.5) ** 1.7)) + 0.03 + 0.03 * Math.sin(x * 9 + z * 7) * (Math.hypot(x / 1.4, z / 0.9) > 1 ? 1 : 0) - (Math.abs(x) > 1.86 || Math.abs(z) > 1.56 ? 0.2 : 0);
  k.use('rock', '#9a958b'); relief(k, 3.8, 3.2, height, (y, steep) => (steep > 1.35 ? '#9d978c' : y > top - 0.05 ? '#a9b487' : '#6f9850'), 48);
  for (const [x, z, h] of [[-1.5, 0.55, 0.5], [-1.25, 0.95, 0.55], [-0.8, 1.15, 0.5], [-0.25, 1.25, 0.52], [0.35, 1.22, 0.55], [0.9, 1.1, 0.5], [1.35, 0.75, 0.52], [1.62, 0.1, 0.45], [-1.65, -0.1, 0.45], [-1.3, -0.95, 0.5], [1.2, -0.95, 0.5], [0, -1.3, 0.45]]) fir(k, x, z, h, z > 0.8 ? '#4c7550' : '#5a8258', height(x, z) - 0.02);
  const [wall, roof] = ['#f4f0e7', '#5b7690']; const windowsOn = (x: number, z: number, w: number, y: number, rows: number, count: number) => { for (let r = 0; r < rows; r += 1) for (let i = 0; i < count; i += 1) k.use('glass', '#5a6a76').at(x + (i - (count - 1) / 2) * (w / count), y + r * 0.2, z, 0, 1, (g) => g.slab(arch(0.045, 0.11, 0, 0, 'round', 4), 0.012)); };
  const y = top - 0.04; k.use('stone', wall).block(-0.35, y, -0.12, 1.15, 0.92, 0.46).use('tile', roof).gable(-0.35, y + 0.92, -0.12, 1.2, 0.36, 0.54, wall); windowsOn(-0.35, 0.115, 1.0, y + 0.2, 4, 7);
  const tower = (x: number, z: number, r: number, h: number, cone: number) => { k.use('stone', wall).lathe(x, z, [[r, y - 0.2], [r, y + h], [r * 1.22, y + h + 0.05], [r * 1.22, y + h + 0.14]], 18).use('tile', roof).lathe(x, z, [[r * 1.36, y + h + 0.13], [r * 0.6, y + h + cone * 0.55], [0, y + h + cone]], 18).use('metal', '#d9b04a').round(x, y + h + cone - 0.02, z, 0.004, 0.008, 0.09, 5); around(6, (cx, cz) => k.use('glass', '#5a6a76').block(x + cx * r, y + h - 0.12, z + cz * r, 0.03, 0.08, 0.03)); };
  tower(-0.98, 0.1, 0.1, 1.02, 0.42); tower(0.28, 0.12, 0.095, 1.18, 0.42); tower(0.2, -0.36, 0.13, 1.62, 0.52); tower(-0.98, -0.34, 0.09, 0.98, 0.36); tower(0.72, 0.2, 0.075, 0.5, 0.26);
  k.use('stone', wall).block(0.55, y, -0.18, 0.62, 0.46, 0.34).use('tile', roof).gable(0.55, y + 0.46, -0.18, 0.66, 0.2, 0.42, wall); windowsOn(0.55, 0.0, 0.5, y + 0.14, 1, 4);
  k.use('brick', '#c07a5c').block(1.1, y - 0.1, 0.02, 0.34, 0.48, 0.42).use('plain', '#4a3a34').at(1.275, y - 0.05, 0.02, Math.PI / 2, 1, (g) => g.slab(arch(0.14, 0.26, 0, 0, 'round', 6), 0.02)); for (const z of [-0.2, 0.24]) k.use('brick', '#c07a5c').round(1.25, y - 0.1, z, 0.07, 0.07, 0.6, 12).use('tile', roof).lathe(1.25, z, [[0.1, y + 0.49], [0, y + 0.72]], 12);
  k.use('stone', '#cfc7b8').stack([[rect(0.42, 0.14), y - 0.3], [rect(0.42, 0.14), y - 0.08]], 1.44, 0.02); people(k, 5, 0.62, 0.32, 0.6, 0.12, y + 0.02);
};

/** Brussels' Atomium: nine steel balls joined by tubes. */
export const atomium: Builder = (k) => {
  plot(k, ring(40, 1.7), '#93b56b', 0.05, 'leaves'); k.use('stone', '#cfc8bc').lid(ring(36, 0.95), 0.056).block(0, 0, 1.25, 0.4, 0.057, 0.9);
  // A cube on one corner: the middle ball, one below, one above, and three on each side between.
  const r = 0.235; const ringAt = (turn: number, y: number) => Array.from({ length: 3 }, (_, i) => vec(Math.cos(turn + (i / 3) * TAU) * 0.92, y, Math.sin(turn + (i / 3) * TAU) * 0.92)); const [low, high] = [ringAt(Math.PI / 6, 1.02), ringAt(Math.PI / 2, 1.68)]; const [foot, mid, top] = [vec(0, 0.36, 0), vec(0, 1.35, 0), vec(0, 2.34, 0)];
  const tubes: [typeof foot, typeof foot][] = [[foot, top], ...low.map((p): [typeof foot, typeof foot] => [foot, p]), ...high.map((p): [typeof foot, typeof foot] => [top, p]), ...low.flatMap((p) => high.filter((q) => p.distanceTo(q) < 1.25).map((q): [typeof foot, typeof foot] => [p, q])), ...[...low, ...high].map((p): [typeof foot, typeof foot] => [mid, p])];
  for (const [a, b] of tubes) k.use('metal', '#c4ccd2').tube([a, b], 0.045, 10);
  for (const p of [foot, mid, top, ...low, ...high]) { k.use('metal', '#dbe1e6').ball(p.x, p.y, p.z, r, r, r, 26); k.use('glass', '#4f6474').lathe(p.x, p.z, [[r * 1.004, p.y - 0.022], [r * 1.008, p.y + 0.022]], 26); }
  for (const p of low) { const out = 1.12; k.use('metal', '#a9b2b9').beam(vec(p.x, p.y - r * 0.7, p.z), vec(p.x * out, 0.05, p.z * out), 0.035).beam(vec(p.x, p.y - r * 0.7, p.z), vec(p.x * 0.88, 0.05, p.z * 0.88), 0.035); k.use('stone', '#bdb6aa').block(p.x, 0, p.z, 0.34, 0.08, 0.3); }
  k.use('stone', '#e6e0d5').round(0, 0.04, 0, 0.42, 0.44, 0.14, 26).use('glass', '#6d8a98').round(0, 0.07, 0, 0.445, 0.445, 0.07, 26); for (const [x, z] of [[-1.25, 0.6], [1.3, 0.55], [-1.1, -0.85], [1.15, -0.8]]) tree(k, x, z, 0.5, '#6f9c55', 0.05); for (const x of [-0.42, 0.42]) flag(k, x, 0.05, 1.32, 0.42, x < 0 ? '#e8c23a' : '#d2374f'); people(k, 11, 0, 1.15, 1, 0.6, 0.06);
};

/** A church cut down into the rock, Lalibela's Saint George. */
export const rockChurch: Builder = (k) => {
  const cross = (a: number, b: number): P2[] => [[-b, -a], [b, -a], [b, -b], [a, -b], [a, b], [b, b], [b, a], [-b, a], [-b, b], [-a, b], [-a, -b], [-b, -b]];
  // The ground is the top of the rock: its middle is the pit, with the church standing in it.
  const [half, pit, up] = [1.62, 0.96, 1.0]; k.use('ground', '#b8745a').lid(rect(pit * 2, pit * 2), 0.03);
  k.use('rock', '#c07a5c'); for (const [x, z, w, d] of [[-(half + pit) / 2, 0, half - pit, half * 2], [(half + pit) / 2, 0, half - pit, half * 2], [0, -(half + pit) / 2, pit * 2, half - pit]]) k.block(x, 0, z, w, up, d); k.block(-0.62, 0, (half + pit) / 2, pit * 2 - 1.24, up, half - pit).block(0.62, 0, (half + pit) / 2, pit * 2 - 1.24, up, half - pit);
  k.use('leaves', '#a5ad66'); for (const [x, z, w, d] of [[-(half + pit) / 2, 0, half - pit, half * 2], [(half + pit) / 2, 0, half - pit, half * 2], [0, -(half + pit) / 2, pit * 2, half - pit]]) k.block(x, up, z, w, 0.03, d);
  const [a, b] = [0.62, 0.225]; k.use('rock', '#cf8f6c').stack([[cross(a + 0.08, b + 0.08), 0.02], [cross(a + 0.08, b + 0.08), 0.12]]).stack([[cross(a, b), 0.12], [cross(a - 0.015, b - 0.012), 1.18]]); for (const y of [0.42, 0.78]) k.use('rock', '#dba27e').stack([[cross(a + 0.018, b + 0.018), y], [cross(a + 0.018, b + 0.018), y + 0.035]]); k.stack([[cross(a + 0.015, b + 0.015), 1.17], [cross(a + 0.015, b + 0.015), 1.21]]); for (const s of [0.98, 0.68, 0.38]) k.use('rock', '#dba27e').stack([[cross(a * s, b * s), 1.2], [cross(a * s, b * s), 1.235]]).use('rock', '#c07f5e').lid(cross(a * s - 0.05, b * s - 0.045), 1.237);
  for (let i = 0; i < 4; i += 1) k.at(0, 0, 0, (i * Math.PI) / 2, 1, (f) => { f.use('plain', '#4a2f28').at(0, 0.12, a - 0.004, 0, 1, (d) => d.slab(box(0, 0, 0.13, 0.27), 0.014)); for (const x of [-0.12, 0, 0.12]) for (const y of [0.52, 0.86]) f.at(x, y, a - 0.008, 0, 1, (d) => d.slab(arch(0.055, 0.15, 0, 0, 'pointed', 4), 0.014)); });
  k.use('ground', '#c98f6a').block(0, 0.02, 1.3, 0.26, 0.03, 0.62); for (const [x, z] of [[-1.3, -1.25], [1.32, -1.2], [-1.35, 1.1]]) tree(k, x, z, 0.5, '#7f9a50', up + 0.02); for (const [x, z] of [[1.3, 0.2], [-1.3, -0.2]]) people(k, 4, x, z, 0.35, 0.9, up + 0.03); people(k, 4, 0, 0.8, 0.9, 0.12, 0.04);
};

/** The salt flats of Uyuni: a white crust that mirrors the sky, and an island of cactus. */
export const saltFlats: Builder = (k) => {
  k.use('skin', '#f2f1ee').stack([[soft(3.9, 3.4, 0.7), -0.1], [soft(3.9, 3.4, 0.7), 0.04]]); k.use('water', '#a9d3ea').lid(soft(3.3, 1.45, 0.65).map(([x, z]): P2 => [x, z + 0.75]), 0.046);
  for (let row = 0; row < 7; row += 1) for (let i = 0; i < 9; i += 1) { const [x, z] = [(i - 4 + (row % 2) * 0.5) * 0.42, -1.45 + row * 0.23]; if (Math.abs(x) > 1.8 || z > 0.05) continue; const line = ring(6, 0.215, 0, 0.62).map(([px, pz]) => vec(x + px, 0.044, z + pz * 0.86)); k.use('plain', '#ffffff').tube(line, 0.011, 4, true); }
  k.use('rock', '#a58a70'); hill(k, 0.75, -0.85, 1.7, 1.15, (x, z) => 0.5 * slopeOff(x, z, 1.7, 1.15) + 0.03 * Math.sin(x * 13 + z * 9) * slopeOff(x, z, 1.7, 1.15) - 0.01, '#a58a70', 'ground', 24);
  const cactus = (x: number, z: number, h: number) => { const y = 0.5 * slopeOff(x - 0.75, z + 0.85, 1.7, 1.15) - 0.02; k.use('leaves', '#6f9058').round(x, y, z, 0.03, 0.034, h, 9).dome(x, y + h, z, 0.03, 0.03, 0, 9); for (const s of [-1, 1]) if (h > 0.3 || s > 0) k.tube([vec(x, y + h * 0.42, z), vec(x + s * 0.08, y + h * 0.46, z), vec(x + s * 0.095, y + h * 0.78, z)], 0.02, 7); }; for (const [x, z, h] of [[0.4, -0.85, 0.42], [0.7, -0.7, 0.5], [0.98, -0.92, 0.45], [1.22, -0.75, 0.3], [0.58, -1.08, 0.34], [0.85, -1.15, 0.38], [0.2, -0.7, 0.26]]) cactus(x, z, h);
  for (let i = 0; i < 6; i += 1) k.use('skin', '#fbfaf7').lathe(-1.5 + (i % 3) * 0.36, -0.95 + Math.floor(i / 3) * 0.38, [[0.14, 0.03], [0.07, 0.13], [0, 0.2]], 14);
  k.at(-0.55, 0.045, 0.55, 0.35, 1, (c) => { c.use('metal', '#d2374f').block(0, 0.07, 0, 0.44, 0.1, 0.2).use('glass', '#4f6474').stack([[rect(0.32, 0.19), 0.17], [rect(0.27, 0.17), 0.26]], -0.03, 0).use('metal', '#d2374f').block(-0.03, 0.26, 0, 0.28, 0.015, 0.175).use('wood', '#a87d56').block(-0.03, 0.28, 0, 0.24, 0.035, 0.14); for (const [x, z] of [[-0.14, 0.1], [0.14, 0.1], [-0.14, -0.1], [0.14, -0.1]]) c.use('plain', '#26282b').ball(x, 0.055, z, 0.055, 0.055, 0.022, 10); }); people(k, 6, 0.55, 0.65, 1.1, 0.4, 0.046);
};

/** Borobudur: terraces of stone with rows of bells. */
export const borobudur: Builder = (k) => {
  plot(k, rect(3.8, 3.8), '#93b56b', 0.05, 'leaves'); const grey = '#8f887d'; const redented = (w: number): P2[] => { const [h, a, b] = [w / 2, w * 0.36, w * 0.43]; return [[-a, -h], [a, -h], [a, -b], [b, -b], [b, -a], [h, -a], [h, a], [b, a], [b, b], [a, b], [a, h], [-a, h], [-a, b], [-b, b], [-b, a], [-h, a], [-h, -a], [-b, -a], [-b, -b], [-a, -b]]; };
  let y = 0.04; [3.2, 2.86, 2.52, 2.2, 1.9].forEach((w, i) => { const h = 0.15; k.use('stone', i % 2 ? '#978f84' : grey).stack([[redented(w), y - 0.05], [redented(w), y + h * 0.75], [redented(w + 0.05), y + h * 0.82], [redented(w + 0.05), y + h]]); for (let j = 0; j < 4; j += 1) k.at(0, y + h, 0, (j * Math.PI) / 2, 1, (s) => { const n = 9 - i; for (let c = 0; c < n; c += 1) if (Math.abs(c - (n - 1) / 2) > 0.6) s.use('stone', '#a0988c').lathe((c - (n - 1) / 2) * ((w * 0.7) / n), w / 2 - 0.03, [[0.035, 0], [0.035, 0.045], [0.02, 0.07], [0, 0.11]], 7); }); y += h; });
  [0.86, 0.68, 0.5].forEach((r, i) => { k.use('stone', i % 2 ? '#978f84' : grey).round(0, y, 0, r - 0.01, r, 0.08, 40); y += 0.08; const n = 24 - i * 6; around(n, (x, z) => k.use('stone', '#a0988c').lathe(x * (r - 0.08), z * (r - 0.08), [[0.062, y], [0.066, y + 0.03], [0.058, y + 0.085], [0.026, y + 0.115], [0.014, y + 0.12], [0.008, y + 0.18], [0, y + 0.19]], 10)); });
  k.use('stone', '#a0988c').lathe(0, 0, [[0.26, y], [0.28, y + 0.05], [0.25, y + 0.2], [0.17, y + 0.3], [0.08, y + 0.33], [0.075, y + 0.38], [0.035, y + 0.4], [0.02, y + 0.62], [0, y + 0.66]], 26);
  for (let j = 0; j < 4; j += 1) k.at(0, 0, 0, (j * Math.PI) / 2, 1, (s) => { s.use('stone', '#aaa296'); for (let i = 0; i < 15; i += 1) s.block(0, 0.04 + i * 0.05, 1.66 - i * 0.052, 0.24, 0.055, 0.075); }); for (const [x, z, h] of [[-1.7, 1.7, 0.6], [1.7, 1.7, 0.65], [-1.72, -1.7, 0.7], [1.7, -1.72, 0.62]]) palm(k, x, z, h, 0.04); people(k, 8, 0, 1.78, 1.6, 0.12, 0.055);
};

/** The Leaning Tower of Pisa beside its cathedral. */
export const leaningTower: Builder = (k) => {
  plot(k, rect(3.7, 3), '#93b56b', 0.05, 'leaves'); k.use('stone', '#ded5c4').block(0, 0, 0.98, 3.6, 0.056, 0.5).round(1.05, 0, 0.1, 0.62, 0.64, 0.06, 30); const white = '#f3eee3';
  k.lean(1.05, 0.04, 0.1, [0.02, 0, -0.085], 1, (t) => { t.use('stone', white).round(0, 0, 0, 0.36, 0.37, 0.4, 30); around(14, (x, z, a) => t.at(x * 0.372, 0.04, z * 0.372, Math.PI / 2 - a, 1, (w) => w.use('plain', '#cfc6b4').slab(arch(0.1, 0.3, 0, 0, 'round', 5), 0.012))); for (let f = 0; f < 6; f += 1) { const y = 0.4 + f * 0.27; t.use('stone', white).round(0, y, 0, 0.27, 0.27, 0.27, 26).round(0, y, 0, 0.375, 0.375, 0.03, 30); around(20, (x, z) => t.round(x * 0.345, y + 0.03, z * 0.345, 0.012, 0.013, 0.17, 6)); t.lathe(0, 0, [[0.325, y + 0.2], [0.362, y + 0.2], [0.365, y + 0.27], [0.325, y + 0.27], [0.325, y + 0.2]], 30); } t.use('stone', white).round(0, 2.02, 0, 0.38, 0.38, 0.03, 30).round(0, 2.05, 0, 0.255, 0.255, 0.26, 24).round(0, 2.31, 0, 0.275, 0.275, 0.03, 24); around(7, (x, z, a) => t.use('plain', '#4a4440').at(x * 0.256, 2.08, z * 0.256, Math.PI / 2 - a, 1, (w) => w.slab(arch(0.09, 0.18, 0, 0, 'round', 5), 0.012))); flag(t, 0, 2.33, 0, 0.3, '#c8433b'); });
  k.at(-0.75, 0.05, -0.35, 0, 1, (c) => { c.use('stone', white).block(0, 0, 0, 1.75, 0.62, 0.62).block(0, 0.62, 0, 1.75, 0.26, 0.34).block(0.3, 0, 0, 0.5, 0.84, 1.2); c.use('tile', '#9a8f86').gable(0, 0.88, 0, 1.8, 0.17, 0.4, white).at(0.3, 0.84, 0, Math.PI / 2, 1, (g) => g.gable(0, 0, 0, 1.26, 0.18, 0.56, white)); c.use('stone', white).round(0.3, 0.92, 0, 0.26, 0.26, 0.17, 24).use('tile', '#8f9a96').dome(0.3, 1.09, 0, 0.28, 0.36, 0.05, 28); for (const s of [-1, 1]) arcade(c.use('stone', white) as Kit, -0.42, 0.02, s * 0.32, 0.85, 0.5, 7, { turn: s > 0 ? 0 : Math.PI, depth: 0.04, behind: '#d9d0be' }); c.use('plain', '#c9bfae'); for (let i = 0; i < 6; i += 1) c.block(0, 0.09 + i * 0.09, 0, 1.76, 0.012, 0.63); });
  people(k, 13, 0.1, 0.98, 3, 0.36, 0.06); for (const [x, z] of [[-1.6, 0.55], [0.35, -1.2], [1.65, -1.15]]) tree(k, x, z, 0.5, '#6f9850', 0.05);
};

/** Mont-Saint-Michel: a village climbing to an abbey, sand all round. */
export const abbeyIsland: Builder = (k) => {
  k.use('water', '#8fb9bd').lid(soft(3.9, 3.5, 0.9), 0.02); k.use('ground', '#dccba4').stack([[ring(34, 1.5, 0, 0.88), -0.1], [ring(34, 1.36, 0, 0.88), 0.07]]); const height = (x: number, z: number) => 1.12 * Math.max(0, 1 - Math.hypot(x / 1.18, z / 1.0) ** 1.5) + 0.04 - (Math.hypot(x / 1.2, z / 1.03) > 1 ? 0.2 : 0);
  k.use('rock', '#9a9184'); relief(k, 2.4, 2.1, height, (y, steep, _, z) => (z < 0.1 && y > 0.2 ? '#76975a' : steep > 1.3 ? '#958c7f' : '#a39a86'), 40);
  k.use('stone', '#c4b79f').stack([[ring(26, 1.17, 0, 0.88), 0.02], [ring(26, 1.14, 0, 0.88), 0.24]], 0, 0, false, true); around(9, (x, z) => k.use('stone', '#c9bca4').round(x * 1.16, 0.02, z * 1.02, 0.085, 0.09, 0.3, 12).use('tile', '#6b747a').lathe(x * 1.16, z * 1.02, [[0.11, 0.31], [0, 0.45]], 12), 0.2);
  for (let row = 0; row < 3; row += 1) for (let i = 0; i < 9 - row * 2; i += 1) { const a = Math.PI * (0.12 + (0.76 * (i + 0.5)) / (9 - row * 2)); const r = 0.96 - row * 0.2; const [x, z] = [Math.cos(a) * r * 1.04, Math.sin(a) * r * 0.9]; const y = height(x, z) - 0.05; k.at(x, y, z, Math.PI / 2 - a, 1, (h) => { h.use('stone', ['#d6c9b0', '#c9baa0', '#e0d5bf'][(i + row) % 3]).block(0, -0.12, 0, 0.17, 0.33, 0.15).use('tile', '#5f6a72').gable(0, 0.21, 0, 0.19, 0.11, 0.18, '#d6c9b0').use('glass', '#5a6a76').block(-0.04, 0.09, 0.076, 0.03, 0.05, 0.006).block(0.04, 0.09, 0.076, 0.03, 0.05, 0.006); }); }
  const y = 0.92; k.use('stone', '#cdbfa6').stack([[rect(0.95, 0.68), y - 0.45], [rect(0.9, 0.62), y + 0.14]]); for (const s of [-1, 1]) for (let i = 0; i < 6; i += 1) k.use('stone', '#bfb198').block(-0.36 + i * 0.145, y - 0.4, s * 0.33, 0.035, 0.6, 0.06); k.use('stone', '#d6c9b0').block(0, y + 0.14, 0, 0.8, 0.4, 0.24).use('tile', '#5f6a72').gable(0, y + 0.54, 0, 0.84, 0.17, 0.29, '#d6c9b0'); for (let i = 0; i < 5; i += 1) for (const s of [-1, 1]) k.use('glass', '#5a6a76').at(-0.29 + i * 0.145, y + 0.22, s * 0.122, s > 0 ? 0 : Math.PI, 1, (g) => g.slab(arch(0.05, 0.24, 0, 0, 'pointed', 4), 0.01)); k.use('stone', '#d6c9b0').block(0.02, y + 0.14, 0, 0.24, 0.72, 0.24).use('tile', '#5f6a72').stack([[ring(4, 0.18), y + 0.86], [ring(4, 0.05), y + 1.15], [ring(4, 0.012), y + 1.6]], 0.02, 0).use('metal', '#e4b34c').ball(0.02, y + 1.62, 0, 0.022, 0.04, 0.022, 8);
  k.use('wood', '#a58a6c').block(0, 0.09, 1.42, 0.16, 0.025, 0.75); for (let i = 0; i < 6; i += 1) for (const s of [-0.06, 0.06]) k.use('wood', '#7d6a52').round(s, -0.02, 1.12 + i * 0.13, 0.01, 0.012, 0.12, 5); people(k, 6, 0, 1.4, 0.1, 0.6, 0.115);
};

/** The Potala in Lhasa: white walls below, red above, gold roofs, on its hill. */
export const potala: Builder = (k) => {
  plot(k, rect(4, 3), '#cfc3aa', 0.05, 'stone'); const height = (x: number, z: number) => 0.72 * slopeOff(x, z + 0.35, 4.1, 2.9) + 0.03; hill(k, 0, -0.1, 3.9, 2.5, (x, z) => height(x, z) - (Math.abs(x) > 1.9 || Math.abs(z) > 1.2 ? 0.05 : 0), '#a89a78', 'ground', 30); const [white, red] = ['#f4eee1', '#8f3a2f'];
  const wing = (x: number, z: number, w: number, d: number, y: number, h: number, tone: string, rows: number) => k.at(x, 0, z, 0, 1, (b) => { b.use('stone', tone).stack([[rect(w + 0.18, d + 0.16), y - 0.45], [rect(w, d), y + h]]); b.use('plain', tone === white ? '#7d3a30' : '#5f2620').stack([[rect(w + 0.02, d + 0.02), y + h - 0.07], [rect(w + 0.03, d + 0.03), y + h]]).use('plain', '#f0e4c8').stack([[rect(w + 0.05, d + 0.05), y + h], [rect(w + 0.05, d + 0.05), y + h + 0.022]]); const n = Math.round(w / 0.125); for (let r = 0; r < rows; r += 1) for (let i = 0; i < n; i += 1) { const wy = y + 0.05 + r * ((h - 0.14) / rows); const out = (d + 0.16 * (1 - (wy - y + 0.45) / (h + 0.45))) / 2; b.use('plain', '#4a332a').block((i - (n - 1) / 2) * (w / n), wy, out, 0.05, 0.075, 0.018).use('plain', '#d9b04a').block((i - (n - 1) / 2) * (w / n), wy + 0.078, out + 0.004, 0.065, 0.014, 0.03); } });
  wing(-1.12, -0.25, 0.95, 0.6, 0.55, 0.5, white, 3); wing(1.12, -0.25, 0.95, 0.6, 0.55, 0.52, white, 3); wing(-0.42, -0.22, 0.6, 0.66, 0.62, 0.72, white, 4); wing(0.62, -0.22, 0.5, 0.66, 0.62, 0.68, white, 4); wing(0.12, -0.24, 0.78, 0.74, 0.66, 1.05, red, 6); wing(-1.62, -0.2, 0.3, 0.4, 0.42, 0.34, white, 2); wing(1.65, -0.2, 0.3, 0.4, 0.42, 0.34, white, 2);
  for (const [x, z, w] of [[-0.08, -0.3, 0.34], [0.32, -0.3, 0.28], [-0.45, -0.3, 0.26]]) { const y = Math.abs(x) < 0.4 ? 1.73 : 1.36; k.use('metal', '#c9962f').block(x, y, z, w * 0.72, 0.09, 0.2).use('metal', '#e4b34c').hip(x, y + 0.09, z, w, 0.13, 0.32, w * 0.55).use('metal', '#f0c860').block(x, y + 0.215, z, w * 0.56, 0.018, 0.02).lathe(x, z, [[0.022, y + 0.22], [0.028, y + 0.26], [0.008, y + 0.3], [0, y + 0.36]], 8); }
  // The stairs go up the front in long zigzags.
  const legs: [number, number, number, number, number, number][] = [[0.0, 0.05, 1.08, -0.95, 0.26, 0.82], [-0.95, 0.26, 0.82, 0.25, 0.44, 0.58], [0.25, 0.44, 0.58, -0.35, 0.58, 0.36], [0.0, 0.05, 1.1, 0.95, 0.28, 0.82], [0.95, 0.28, 0.82, 0.45, 0.5, 0.45]]; for (const [ax, ay, az, bx, by, bz] of legs) for (let i = 0; i < 18; i += 1) { const t = i / 17; const [x, z] = [mix(ax, bx, t), mix(az, bz, t)]; k.use('stone', '#ece4d4').block(x, mix(ay, by, t) - 0.28, z, 0.09, 0.33, 0.13).use('plain', '#8f3a2f').block(x, mix(ay, by, t) + 0.05, z + 0.06, 0.09, 0.03, 0.022); }
  people(k, 13, 0, 1.3, 3.2, 0.24, 0.055); for (const x of [-1.6, -1.2, 1.2, 1.6]) tree(k, x, 1.2, 0.4, '#7f9f5c', 0.05); railing(k.use('stone', '#d9cfbc') as Kit, [[-1.9, 1.45], [1.9, 1.45]], 0.05, 0.07, 0.2);
};

/** A timber hall on stilts of rock by a lake, an island church in Bled's manner. */
export const islandChurch: Builder = (k) => {
  k.use('water', '#5fa8b0').lid(soft(3.9, 3.3, 0.9), 0.02); k.use('rock', '#a39c8e').stack([[ring(30, 0.98, 0, 0.8), -0.08], [ring(30, 0.92, 0, 0.8), 0.13]], 0, -0.1).use('leaves', '#86a860'); hill(k, 0, -0.1, 1.86, 1.5, (x, z) => 0.13 + 0.16 * slopeOff(x, z, 1.86, 1.5) - (Math.hypot(x / 0.93, z / 0.75) > 0.99 ? 0.3 : 0), '#86a860');
  const y = 0.24; k.use('stone', '#f4efe4').block(-0.05, y - 0.1, -0.2, 0.7, 0.48, 0.34).use('tile', '#a5573f').gable(-0.05, y + 0.38, -0.2, 0.74, 0.22, 0.42, '#f4efe4').use('stone', '#f4efe4').block(0.46, y - 0.1, -0.12, 0.2, 1.05, 0.2).use('tile', '#6b5a50').stack([[ring(4, 0.17), y + 0.95], [ring(4, 0.06), y + 1.15], [ring(4, 0.05), y + 1.2], [ring(4, 0.01), y + 1.62]], 0.46, -0.12); for (let i = 0; i < 4; i += 1) pane(k, -0.3 + i * 0.17, y + 0.1, -0.03, 0.05, 0.16, '#d9d0bf', '#5a6a76'); pane(k, 0.46, y + 0.7, -0.02, 0.07, 0.14, '#d9d0bf', '#4a5a66');
  stairs(k, 0.1, 0.62, 0.22, 0.2, 0.36, 0.06, '#d9d1c2'); for (const [x, z, h] of [[-0.62, 0.12, 0.5], [-0.5, -0.5, 0.55], [0.05, -0.58, 0.5], [0.72, -0.35, 0.48], [0.7, 0.15, 0.42], [-0.28, 0.32, 0.4]]) tree(k, x, z, h, '#6f9850', 0.17);
  for (const [x, z, t] of [[-1.25, 0.75, 0.4], [1.2, 0.95, -0.5], [0.35, 1.25, 0.1]]) k.at(x, 0.02, z, t, 1, (b) => { const hull = (g: number): P2[] => [[-0.26 * g, 0], [-0.17 * g, -0.09 * g], [0.17 * g, -0.09 * g], [0.27 * g, 0], [0.17 * g, 0.09 * g], [-0.17 * g, 0.09 * g]]; b.use('wood', '#8a5a3a').stack([[hull(0.85), -0.02], [hull(1), 0.07]]); corners(0.12, 0.06, (px, pz) => b.use('metal', '#e9e6de').round(px, 0.07, pz, 0.006, 0.006, 0.13, 4)); b.use('plain', '#f0e2c0').gable(0, 0.2, 0, 0.32, 0.04, 0.18); people(b, 3, 0, 0, 0.24, 0.05, 0.05); });
};

/* ---------- The Himalayas ---------- */

const GOLD = '#e4b34c';
/** A white house whose walls lean in, with dark timber windows, a red band and a wide low roof. */
const whiteHouse = (k: Kit, x: number, z: number, w: number, d: number, h: number, { y = 0.05, rows = 2, eave = 0.15, rise = 0.15, gold = false } = {}) => k.at(x, y, z, 0, 1, (b) => {
  const lean = 0.1 * h;
  const out = (at: number) => (lean * (h - at)) / h / 2;
  b.use('stone', '#f5efe2').stack([[rect(w + lean, d + lean), -0.04], [rect(w, d), h]]);
  b.use('plain', '#9c3b2c').stack([[rect(w + 0.03, d + 0.03), h - 0.13], [rect(w + 0.024, d + 0.024), h - 0.05]]);
  for (const [long, deep, turn] of [[w, d, 0], [d, w, Math.PI / 2], [w, d, Math.PI], [d, w, -Math.PI / 2]] as const) b.at(0, 0, 0, turn, 1, (side) => {
    const count = Math.max(1, Math.round(long / 0.19));
    for (let row = 0; row < rows; row += 1) for (let i = 0; i < count; i += 1) {
      const at = h * 0.16 + ((h - 0.3) * row) / rows;
      const [px, pz] = [((i + 0.5) / count - 0.5) * (long - 0.06), deep / 2 + out(at + 0.06)];
      side.use('wood', '#5b3626').block(px, at, pz, 0.075, 0.115, 0.03).use('lamp', '#ffdf9e').block(px, at + 0.02, pz + 0.004, 0.042, 0.07, 0.028).use('plain', '#e9b64e').block(px, at + 0.115, pz + 0.004, 0.095, 0.014, 0.036);
    }
  });
  b.use('wood', '#a8672f').stack([[rect(w + 0.02, d + 0.02), h - 0.01], [rect(w + eave * 1.5, d + eave * 1.5), h + 0.05]]);
  b.use('tile', gold ? '#d9a63c' : '#8f4b34').hip(0, h + 0.05, 0, w + eave * 2, rise, d + eave * 2).use('plain', GOLD).stack([[rect(w + eave * 2 + 0.01, d + eave * 2 + 0.01), h + 0.035], [rect(w + eave * 2 + 0.01, d + eave * 2 + 0.01), h + 0.055]]);
});
const pinnacle = (k: Kit, x: number, y: number, z: number, size: number) => k.use('metal', '#f0c25a').lathe(x, z, [[0.07, 0], [0.085, 0.04], [0.04, 0.08], [0.06, 0.13], [0.022, 0.18], [0.03, 0.22], [0, 0.36]].map(([r, h]) => [r * size, y + h * size]), 14);
/** Tall poles, each with one long flag down its side. */
const prayerPoles = (k: Kit, list: [x: number, z: number, h: number][], y = 0.05) => list.forEach(([x, z, h], i) => k.use('wood', '#d9cdb8').round(x, y, z, 0.01, 0.014, h, 6).use('plain', ['#f7f4ec', '#3f7fc0', '#f0c23c', '#d8483c', '#4f9a5a'][i % 5]).block(x + 0.045, y + h * 0.16, z, 0.075, h * 0.8, 0.006).use('metal', GOLD).ball(x, y + h, z, 0.02, 0.025, 0.02, 8));

/** A dzong: a white fortress and monastery in one, built round a court with a tall tower in it. */
export const dzong: Builder = (k) => {
  plot(k, soft(3.9, 3.3, 0.5), '#8fae66', 0.05, 'leaves'); k.use('stone', '#d3c7b0').block(0, 0.02, -0.12, 2.7, 0.05, 1.9).block(0, 0.02, 1.15, 0.5, 0.045, 0.85);
  whiteHouse(k, 0, -0.95, 2.5, 0.4, 0.66, { rows: 3 });
  for (const s of [-1, 1]) whiteHouse(k, s * 1.12, -0.12, 0.38, 1.3, 0.56);
  for (const s of [-1, 1]) whiteHouse(k, s * 0.76, 0.72, 1.06, 0.38, 0.5);
  whiteHouse(k, 0, 0.76, 0.52, 0.5, 0.72);
  // The gate, and wide steps up to it.
  k.use('wood', '#4f2f20').block(0, 0.05, 1.03, 0.26, 0.32, 0.06).use('plain', '#e9b64e').block(0, 0.37, 1.035, 0.32, 0.03, 0.075).use('lamp', '#ffd98a').block(0, 0.09, 1.045, 0.15, 0.24, 0.045); stairs(k, 0, 1.2, 0.42, 0.1, 0.28, 0.04, '#d9cdb8');
  whiteHouse(k, 0, -0.16, 0.7, 0.66, 1.22, { rows: 4, eave: 0.2, rise: 0.12 }); whiteHouse(k, 0, -0.16, 0.42, 0.4, 0.24, { y: 1.44, rows: 1, eave: 0.16, rise: 0.17, gold: true }); pinnacle(k, 0, 1.87, -0.16, 0.8);
  for (const [x, z] of [[0, -0.95], [-1.12, -0.12], [1.12, -0.12], [0, 0.76]]) pinnacle(k, x, x ? 0.79 : z > 0 ? 0.95 : 0.89, z, 0.34);
  prayerPoles(k, [[-1.65, 0.75, 0.95], [-1.45, 1.05, 1.05], [-1.2, 1.3, 0.92], [1.3, 1.25, 1], [1.62, 0.9, 0.95]]);
  for (const [x, z, h] of [[-1.72, -0.3, 0.6], [-1.7, -1, 0.7], [-1.25, -1.42, 0.62], [1.7, -0.95, 0.68], [1.72, -0.2, 0.58], [1.1, -1.42, 0.64]]) fir(k, x, z, h, '#4f7a4a', 0.04);
  people(k, 11, 0, 1.28, 1.4, 0.3, 0.06);
};

/** A brick temple of the Kathmandu valley: a stepped base and three square roofs on carved struts. */
export const tieredTemple: Builder = (k) => {
  plot(k, rect(3.3, 3.3), '#c98f6c', 0.05, 'stone');
  for (let i = 0; i < 4; i += 1) { const w = 2.5 - i * 0.38; k.use('stone', i % 2 ? '#a8573c' : '#b5654a').block(0, 0.04 + i * 0.13, 0, w, 0.13, w).use('stone', '#e0c9a8').block(0, 0.155 + i * 0.13, 0, w + 0.03, 0.02, w + 0.03); }
  stairs(k, 0, 1.12, 0.46, 0.54, 0.72, 0.05, '#dcc6a6');
  // The guardians either side of the steps.
  for (let i = 0; i < 3; i += 1) for (const s of [-1, 1]) k.at(s * 0.33, 0.18 + i * 0.13, 1.14 - i * 0.19, 0, 0.9, (g) => g.use('stone', '#d8c6a8').block(0, 0, 0, 0.12, 0.06, 0.12).use('rock', '#b59a78').lump(0, 0.12, 0, 0.045, 0.07, 0.05, 0.1, i + s, 2).ball(0, 0.21, 0.02, 0.036, 0.036, 0.036, 8));
  let y = 0.58;
  k.use('stone', '#a34f38').block(0, y - 0.02, 0, 0.72, 0.5, 0.72);
  corners(0.46, 0.46, (x, z) => k.use('wood', '#5b3626').block(x, y - 0.02, z, 0.06, 0.42, 0.06)); for (const s of [-0.16, 0.16]) for (const [a, b] of [[s, 0.46], [s, -0.46], [0.46, s], [-0.46, s]]) k.use('wood', '#6b4230').block(a, y - 0.02, b, 0.045, 0.42, 0.045);
  for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) k.at(0, y, 0, turn, 1, (d) => d.use('wood', '#4a2c1e').block(0, -0.02, 0.36, 0.26, 0.34, 0.03).use('metal', '#e0a93c').block(0, 0, 0.372, 0.17, 0.27, 0.02).use('wood', '#8a5a3a').block(0, 0.32, 0.372, 0.36, 0.035, 0.04));
  const tiers: [wall: number, eave: number, high: number][] = [[0.72, 1.72, 0.42], [0.54, 1.24, 0.4], [0.36, 0.82, 0.32]];
  tiers.forEach(([wall, eave, high], i) => {
    if (i) { k.use('stone', '#a34f38').block(0, y - 0.12, 0, wall, high + 0.12, wall); for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) k.at(0, y, 0, turn, 1, (d) => { for (const s of i === 1 ? [-0.14, 0.14] : [0]) d.use('wood', '#4a2c1e').block(s, 0.06, wall / 2, 0.13, 0.16, 0.025).use('lamp', '#ffd98a').block(s, 0.09, wall / 2 + 0.006, 0.07, 0.1, 0.02); }); }
    y += high;
    // Struts from the wall out to the eaves.
    for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) k.at(0, y, 0, turn, 1, (d) => { for (let n = 0; n < 5; n += 1) { const s = (n / 4 - 0.5) * wall * 1.05; d.use('wood', ['#c4783c', '#a5563a'][n % 2]).beam(vec(s, -0.16, wall / 2), vec(s * 1.45, 0.01, eave * 0.44), 0.017); } });
    k.use('wood', '#7a4a2e').block(0, y, 0, eave * 0.95, 0.03, eave * 0.95).use('tile', '#9a5238').hip(0, y + 0.03, 0, eave, 0.3 - i * 0.02, eave, 0.02).use('plain', '#e9b64e').stack([[rect(eave + 0.01, eave + 0.01), y + 0.018], [rect(eave + 0.01, eave + 0.01), y + 0.036]]);
    y += 0.17 - i * 0.015;
  });
  pinnacle(k, 0, y + 0.13, 0, 0.9);
  corners(1.35, 1.35, (x, z) => k.use('stone', '#cbb594').block(x, 0.04, z, 0.12, 0.05, 0.12).use('metal', '#c9962f').round(x, 0.09, z, 0.014, 0.018, 0.3, 6).use('lamp', '#ffd98a').ball(x, 0.42, z, 0.04, 0.05, 0.04, 8));
  people(k, 14, 0, 1.45, 2.6, 0.2, 0.055); people(k, 5, 1.4, 0, 0.2, 1.8, 0.055);
};

/** A great white dome with the eyes of the Buddha over it, and lines of prayer flags. */
export const stupa: Builder = (k) => {
  plot(k, ring(40, 1.95), '#d8c8ae', 0.05, 'stone');
  for (const [w, y] of [[2.9, 0.04], [2.45, 0.16], [2.05, 0.28]]) k.use('plain', '#f6f1e6').block(0, y, 0, w, 0.12, w * 0.62).block(0, y, 0, w * 0.62, 0.12, w).use('plain', '#e6d9bf').block(0, y + 0.105, 0, w + 0.02, 0.018, w * 0.62 + 0.02).block(0, y + 0.105, 0, w * 0.62 + 0.02, 0.018, w + 0.02);
  k.use('plain', '#f8f4ea').lathe(0, 0, [[0.96, 0.38], [0.98, 0.46], [0.95, 0.5]], 40).dome(0, 0.48, 0, 0.93, 0.68, 0, 40);
  k.use('metal', '#dfae48').block(0, 1.1, 0, 0.46, 0.3, 0.46).use('metal', '#f0c868').block(0, 1.39, 0, 0.56, 0.035, 0.56);
  for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) k.at(0, 1.16, 0, turn, 1, (f) => {
    for (const s of [-1, 1]) f.use('plain', '#fffaf0').lump(s * 0.105, 0.105, 0.228, 0.075, 0.026, 0.012, 0, 1, 2).use('plain', '#2f58a0').lump(s * 0.105, 0.108, 0.238, 0.026, 0.024, 0.008, 0, 1, 2).use('plain', '#38405f').block(s * 0.105, 0.148, 0.231, 0.16, 0.014, 0.01);
    f.use('plain', '#c8433a').block(0, 0.03, 0.232, 0.018, 0.055, 0.01).ball(0, 0.17, 0.233, 0.014, 0.014, 0.008, 8);
  });
  for (let i = 0; i < 13; i += 1) k.use('metal', i % 2 ? '#e4b34c' : '#f2cf74').stack([[ring(4, 0.27 - i * 0.017), 1.425 + i * 0.043], [ring(4, 0.262 - i * 0.017), 1.462 + i * 0.043]]);
  k.use('metal', '#f0c868').lathe(0, 0, [[0.05, 1.98], [0.17, 2.0], [0.15, 2.05], [0.04, 2.07]], 20); pinnacle(k, 0, 2.06, 0, 0.8);
  const tones = ['#3f7fc0', '#f7f4ec', '#d8483c', '#4f9a5a', '#f0c23c'];
  around(8, (x, z) => { const [from, to] = [vec(x * 0.12, 2.0, z * 0.12), vec(x * 1.62, 0.42, z * 1.62)]; k.use('metal', '#d9cfbc').round(to.x, 0.04, to.z, 0.012, 0.016, 0.4, 6).use('plain', '#efe7d6').cable(from, to, 0.16, 0.004, 14); for (let i = 1; i < 15; i += 1) { const t = i / 15; const p = from.clone().lerp(to, t); k.use('plain', tones[i % 5]).at(p.x, p.y - 0.16 * 4 * t * (1 - t) - 0.062, p.z, Math.atan2(x, z) + Math.PI / 2, 1, (f) => f.block(0, 0, 0, 0.062, 0.058, 0.004)); } }, Math.PI / 8);
  around(28, (x, z) => k.use('metal', '#c9862f').round(x * 1.72, 0.06, z * 1.72, 0.028, 0.028, 0.08, 8)); people(k, 16, 0, 1.55, 2.2, 0.24, 0.055);
};
