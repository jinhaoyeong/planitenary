import { TAU, around, corners, mix, rect, ring, soft, vec, type Builder, type Kit, type P2, type P3 } from '../kit';
import { keep, machiya } from './japan';
import { relief, rough } from './nature';
import { FRUIT, LOOKS, TONE, arch, awning, box, bush, cloudPine, column, cypress, fir, flag, hall, hill, house, lantern, lanternString, pagoda, pane, people, plot, pond, railing, rockAt, sign, slopeOff, stairs, stall, stoneLantern, streetLamp, torii, tree, type HallLook } from './parts';

/** More of Japan: what people go to see from Sapporo to Okinawa. */

const MAPLE = ['#d2532f', '#e07b2c', '#b93b32', '#e8a03a'];
const CEDAR = '#3f6249';
/** A sheet seen from both sides. */
const cloth = (k: Kit, across: number, up: number, spot: (s: number, t: number) => P3) => k.sheet(across, up, spot).sheet(across, up, spot, undefined, true);
/** A clock face on a wall that faces z. */
const clock = (k: Kit, x: number, y: number, z: number, r: number, turn = 0, face = '#fbf7ea') => k.at(x, y, z, turn, 1, (c) => {
  c.lean(0, 0, 0, [Math.PI / 2, 0, 0], 1, (d) => d.use('metal', '#2e2b2c').round(0, -0.01, 0, r * 1.14, r * 1.14, 0.03, 24).use('lamp', face).round(0, 0.012, 0, r, r, 0.018, 24));
  c.use('plain', '#26242a').block(0, -r * 0.05, 0.034, r * 0.1, r * 0.72, 0.006).at(0, 0, 0.036, 0, 1, (h) => h.use('plain', '#26242a').block(r * 0.24, -r * 0.05, 0, r * 0.5, r * 0.1, 0.006));
});
const blossoms = (k: Kit, spots: [x: number, z: number][], h = 0.6, y = 0.02) => spots.forEach(([x, z], i) => tree(k, x, z, h * (0.9 + (i % 3) * 0.12), TONE.blossom, y));
const maples = (k: Kit, spots: [x: number, z: number][], h = 0.6, y = 0.02) => spots.forEach(([x, z], i) => tree(k, x, z, h * (0.85 + (i % 3) * 0.14), MAPLE[i % 4], y));

/* ---------- Tokyo ---------- */

export const tokyoStation: Builder = (k) => {
  plot(k, rect(4.2, 2.7), '#d3cabd', 0.04, 'stone');
  k.use('leaves', '#93ad6b').block(0, 0.03, 1.02, 0.95, 0.025, 0.5);
  const wing = (x: number, w: number, d: number, h: number, z = -0.35) => {
    k.use('brick', '#a9513b').block(x, 0, z, w, h, d);
    for (let f = 0; f < 3; f += 1) k.use('plain', '#f1ebdd').block(x, h * (0.3 + f * 0.33), z, w + 0.02, 0.03, d + 0.02);
    const count = Math.max(2, Math.round(w / 0.19));
    for (let f = 0; f < 3; f += 1) for (let i = 0; i < count; i += 1) for (const side of [1, -1]) k.at(x + ((i + 0.5) / count - 0.5) * w * 0.95, h * (0.06 + f * 0.33), z + side * (d / 2), side > 0 ? 0 : Math.PI, 1, (a) => a.use('plain', '#f3eee2').slab(arch(0.1, h * 0.235, 0, 0, 'round', 4), 0.03).use('glass', '#50646f').slab(arch(0.066, h * 0.2, 0, 0.004, 'round', 4), 0.045));
    k.use('tile', '#515a63').stack([[rect(w + 0.05, d + 0.08), h], [rect(w + 0.02, d * 0.62), h + 0.17], [rect(w, d * 0.4), h + 0.2]], x, z);
  };
  wing(-0.62, 1.05, 0.62, 0.62); wing(0.62, 1.05, 0.62, 0.62); wing(0, 0.42, 0.76, 0.76);
  k.use('plain', '#f1ebdd').at(0, 0.76, 0.03, 0, 1, (a) => a.slab([[-0.21, 0], [0.21, 0], [0, 0.2]], 0.05));
  for (const x of [-1.42, 1.42]) {
    k.use('brick', '#a9513b').stack([[ring(8, 0.52), 0], [ring(8, 0.52), 0.78]], x, -0.35);
    for (let f = 0; f < 3; f += 1) k.use('plain', '#f1ebdd').stack([[ring(8, 0.535), 0.22 + f * 0.26], [ring(8, 0.535), 0.25 + f * 0.26]], x, -0.35);
    around(8, (cx, cz, angle) => { for (let f = 0; f < 3; f += 1) k.at(x + cx * 0.482, 0.04 + f * 0.26, -0.35 + cz * 0.482, Math.PI / 2 - angle, 1, (a) => a.use('plain', '#f3eee2').slab(arch(0.15, 0.18, 0, 0, 'round', 4), 0.03).use('glass', '#50646f').slab(arch(0.1, 0.15, 0, 0.004, 'round', 4), 0.045)); });
    k.use('tile', '#515a63').stack([[ring(8, 0.56), 0.78], [ring(8, 0.52), 0.92], [ring(8, 0.4), 1.12], [ring(8, 0.24), 1.24], [ring(8, 0.1), 1.28]], x, -0.35);
    around(4, (cx, cz, angle) => k.at(x + cx * 0.42, 0.84, -0.35 + cz * 0.42, Math.PI / 2 - angle, 1, (a) => { a.use('plain', '#f3eee2').slab(arch(0.18, 0.22, 0, 0), 0.12); clock(a, 0, 0.12, 0.055, 0.055); }), Math.PI / 4 + Math.PI / 4);
    k.use('metal', TONE.gold).lathe(x, -0.35, [[0.06, 1.26], [0.035, 1.34], [0.05, 1.38], [0.008, 1.42], [0, 1.62]], 8);
  }
  for (const [x, z] of [[-1.1, 0.7], [-0.7, 0.72], [0.7, 0.72], [1.1, 0.7], [-1.7, 0.75], [1.7, 0.75]]) tree(k, x, z, 0.42, '#7ba055', 0.03);
  for (const x of [-0.35, 0.35]) streetLamp(k, x, 0.62, 0.36, 0.04);
  k.use('plain', '#e8c14a').stack([[soft(0.26, 0.11, 0.03), 0.06], [soft(0.26, 0.11, 0.03), 0.13]], -1.2, 1.1).stack([[soft(0.26, 0.11, 0.03), 0.06], [soft(0.26, 0.11, 0.03), 0.13]], 1.3, 1.15);
  people(k, 16, 0, 0.78, 2.4, 0.5, 0.045);
};
export const imperialPalace: Builder = (k) => {
  plot(k, rect(4, 3.4), '#8fae66', 0.03, 'leaves');
  k.use('water', '#5c8f94').block(0, 0.02, 0.62, 4, 0.03, 1.05);
  k.use('stone', '#a9a094').stack([[rect(4, 1.75), -0.1], [rect(3.86, 1.6), 0.62]], 0, -0.82).use('leaves', '#86a85e').block(0, 0.62, -0.82, 3.82, 0.03, 1.56);
  k.use('stone', '#cfc8bb').at(0, 0.03, 0.62, Math.PI / 2, 1, (b) => b.slab([[-0.6, 0.18], [-0.6, 0], [0.6, 0], [0.6, 0.18], [0.3, 0.3], [0, 0.34], [-0.3, 0.3]], 0.36, [arch(0.42, 0.24, -0.27, 0.004), arch(0.42, 0.24, 0.27, 0.004)]));
  for (const side of [-1, 1]) railing(k, [[side * 0.16, 0.05], [side * 0.16, 0.62], [side * 0.16, 1.2]], 0.32, 0.09, 0.12);
  k.at(-0.95, 0.62, -0.75, 0, 1, (a) => keep(a, 0, 0, { floors: [[0.62, 0.62, 0.26], [0.48, 0.48, 0.24]], stone: 0.02, tile: '#59626b', ridge: '#454d55', wall: '#f7f3e8' }));
  hall(k, 0.75, -0.95, 1.7, 0.72, { look: { ...LOOKS.jp, tile: '#6f9c8a', ridge: '#5b8474' }, h: 0.34, base: 0.08, y: 0.63, eave: 0.24, ends: 'half' });
  k.use('plain', '#f7f3e8').block(0.2, 0.62, -0.1, 3.4, 0.14, 0.06).use('tile', '#59626b').gable(0.2, 0.76, -0.1, 3.44, 0.06, 0.16);
  for (const [x, z] of [[-1.7, -1.2], [-1.6, -0.35], [1.75, -0.4], [-0.35, -1.35], [1.8, -1.35], [-0.3, -0.45]]) cloudPine(k, x, z, 0.5, 0.64);
  for (const x of [-1.6, -1.1, 1.1, 1.65]) cloudPine(k, x, 1.42, 0.46, 0.02);
  k.use('ground', '#d8cdb8').block(0, 0.03, 1.42, 0.7, 0.02, 0.5);
  people(k, 9, 0, 1.4, 0.6, 0.4, 0.05); people(k, 4, 0, 0.7, 0.2, 0.6, 0.37);
};
export const animeTown: Builder = (k) => {
  plot(k, rect(3.6, 3.2), '#c9c4bd', 0.05, 'stone');
  k.use('ground', '#6f6d74').block(0, 0, 0.55, 3.6, 0.056, 0.95);
  for (let i = 0; i < 9; i += 1) k.use('plain', '#f6f3ec').block(-0.44 + i * 0.11, 0.05, 0.55, 0.06, 0.009, 0.8);
  const tones = ['#f0447a', '#3aa7e8', '#ffcf3a', '#7b61f0', '#36c78f', '#ff7a3c', '#e85fc0', '#4b7df2'];
  /** A poster several floors tall: a big-eyed face with bright hair. */
  const poster = (x: number, y: number, z: number, w: number, h: number, hair: string, back: string) => k.at(x, y, z, 0, 1, (p) => {
    p.use('metal', '#34363d').block(0, 0, 0, w + 0.04, h + 0.04, 0.04).use('screen', back).block(0, 0.02, 0.006, w, h, 0.04);
    const [cy, r] = [h * 0.42, w * 0.29];
    p.at(0, cy, 0.03, 0, [1, 1, 0.16], (f) => f.use('plain', hair).ball(0, r * 0.24, -0.02, r * 1.26, r * 1.28, 0.12, 12).use('plain', '#ffe3d0').ball(0, 0, 0.04, r * 0.92, r, 0.12, 12).use('plain', hair).ball(0, r * 0.82, 0.12, r * 0.98, r * 0.36, 0.1, 10).ball(-r * 1.15, -r * 0.6, 0, r * 0.24, r * 0.95, 0.08, 8).ball(r * 1.15, -r * 0.6, 0, r * 0.24, r * 0.95, 0.08, 8).use('plain', '#2f3f7a').ball(-r * 0.38, r * 0.02, 0.14, r * 0.17, r * 0.27, 0.04, 8).ball(r * 0.38, r * 0.02, 0.14, r * 0.17, r * 0.27, 0.04, 8).use('plain', '#ffffff').ball(-r * 0.32, r * 0.13, 0.17, r * 0.07, r * 0.08, 0.03, 6).ball(r * 0.44, r * 0.13, 0.17, r * 0.07, r * 0.08, 0.03, 6));
    p.use('plain', hair).block(0, h * 0.06, 0.03, w * 0.62, h * 0.12, 0.012);
  });
  ([[-1.45, 0.62, 2.35], [-0.8, 0.6, 1.8], [0, 0.88, 2.9], [0.82, 0.62, 2.05], [1.47, 0.6, 2.55]] as const).forEach(([x, w, h], i) => {
    k.use(i % 2 ? 'glass' : 'windows', i % 2 ? '#8fb0c0' : ['#e6e2dc', '', '#d6d9e0', '', '#eadfd6'][i]).block(x, 0, -0.55, w - 0.03, h, 1.15).use('plain', '#f2eee6').block(x, h, -0.55, w, 0.04, 1.18).use('metal', '#8f979c').block(x - w * 0.2, h + 0.04, -0.6, 0.16, 0.11, 0.2).round(x + 0.1, h + 0.04, -0.8, 0.07, 0.07, 0.17, 10);
    k.use('lamp', '#fff0c8').block(x, 0.06, 0.035, w * 0.86, 0.2, 0.02); awning(k, x, 0.29, 0.03, w * 0.9, 0.1, 0.05, tones[i]);
    poster(x, 0.42 + (i % 2) * 0.12, 0.05, w * 0.78, h * 0.42, tones[(i * 3 + 1) % 8], tones[(i * 3 + 4) % 8]);
    for (let j = 0; j < 3; j += 1) sign(k, x + (i % 2 ? 1 : -1) * w * 0.4, h * 0.62 + j * 0.22, 0.1, 0.1, 0.18, tones[(i + j * 2) % 8]);
    sign(k, x - (i % 2 ? 1 : -1) * w * 0.06, h * 0.68 + 0.1, 0.035, w * 0.5, 0.2, tones[(i + 5) % 8]);
  });
  for (let i = 0; i < 5; i += 1) { house(k, -1.45 + i * 0.72, 1.35, 0.6, 0.36, 2, { wall: '#e9e2d8', roof: '#6b6f78', gable: 'flat', shop: tones[(i + 2) % 8] }, Math.PI, 0.05, 0.24); sign(k, -1.45 + i * 0.72, 0.42, 1.15, 0.4, 0.13, tones[(i + 6) % 8], Math.PI); }
  for (const x of [-1.6, -0.55, 0.55, 1.6]) streetLamp(k, x, 0.1, 0.42, 0.05);
  people(k, 24, 0, 0.55, 1.2, 0.8, 0.06); people(k, 10, 0, 0.12, 3.2, 0.06, 0.05);
};
export const tocho: Builder = (k) => {
  plot(k, soft(3, 2.6, 0.3), '#cfc9be', 0.05, 'stone');
  k.use('stone', '#c9c5bf').block(0, 0.03, -0.1, 2.2, 0.16, 1.3);
  k.use('windows', '#c3c2c0').block(0, 0.19, -0.2, 1.5, 1.85, 0.68).block(0, 0.19, -0.2, 1.75, 1.25, 0.6);
  for (const side of [-1, 1]) {
    k.at(side * 0.5, 2.04, -0.2, 0, 1, (t) => {
      t.use('windows', '#c8c7c4').block(0, -0.02, 0, 0.5, 0.75, 0.5);
      t.at(0, 0.73, 0, Math.PI / 4, 1, (a) => a.use('windows', '#bdbcbb').block(0, 0, 0, 0.42, 0.42, 0.42));
      t.use('glass', '#7d93a0').round(0, 0.98, 0, 0.27, 0.27, 0.09, 20).use('stone', '#d9d6d1').block(0, 1.14, 0, 0.36, 0.14, 0.36).use('metal', '#8f979c').round(0, 1.28, 0, 0.09, 0.12, 0.12, 12).round(0.05, 1.38, 0, 0.004, 0.006, 0.3, 5);
    });
  }
  for (let i = 0; i < 7; i += 1) k.use('stone', '#aaa8a6').block((i - 3) * 0.235, 0.19, 0.146, 0.035, 1.85, 0.03);
  k.use('glass', '#7d93a0').block(0, 0.19, 0.16, 0.42, 1.95, 0.05);
  // The half-round square in front of it.
  for (let i = 0; i < 13; i += 1) { const a = Math.PI * (i / 12); column(k, Math.cos(a) * 1.18, 0.42 + Math.sin(a) * 0.68, 0.24, 0.03, 0.05, 8); }
  k.use('stone', '#d3cfc8').tube(Array.from({ length: 21 }, (_, i) => { const a = Math.PI * (i / 20); return vec(Math.cos(a) * 1.18, 0.31, 0.42 + Math.sin(a) * 0.68); }), 0.035, 5);
  for (const [x, z] of [[-1.3, -0.7], [1.3, -0.7], [-1.35, 0], [1.35, 0]]) tree(k, x, z, 0.44, '#6f9d55', 0.04);
  people(k, 12, 0, 0.72, 1.5, 0.5, 0.055);
};
export const lanternAlley: Builder = (k) => {
  plot(k, rect(3.1, 3.4), '#a49c94', 0.04, 'stone');
  k.use('stone', '#8f8880'); for (let i = 0; i < 12; i += 1) for (let j = -1; j <= 1; j += 1) k.block(j * 0.27, 0.035, 1.55 - i * 0.28, 0.24, 0.014, 0.24);
  const reds = ['#e8402c', '#f2a02c', '#e8402c', '#fff0d0', '#e8402c'];
  for (const side of [-1, 1]) for (let i = 0; i < 5; i += 1) {
    const [z, h, w] = [1.32 - i * 0.66, 0.56 + ((i * 7 + (side > 0 ? 3 : 0)) % 3) * 0.07, 0.62];
    k.at(side * 1.08, 0.02, z, side > 0 ? -Math.PI / 2 : Math.PI / 2, 1, (s) => {
      s.use('lamp', '#ffd08a').block(0, 0.1, -0.452, w * 0.5, 0.16, 0.012).use('wood', '#3b2a22').block(0, 0.1, -0.46, 0.014, 0.16, 0.01).block(0, 0.17, -0.46, w * 0.5, 0.012, 0.01); lantern(s, w * 0.4, 0.26, -0.52, 0.04, '#e8402c');
      s.use('wood', ['#5b4032', '#6d4b36', '#4a372d'][i % 3]).block(0, 0, 0, w, 0.36, 0.9).use(i % 2 ? 'plain' : 'wood', i % 2 ? '#d9ccb6' : '#7a5840').block(0, 0.36, -0.03, w - 0.02, h - 0.36, 0.84);
      s.use('lamp', '#ffd08a').block(-0.03, 0.05, 0.446, w * 0.72, 0.24, 0.02).use('wood', '#3b2a22'); for (let j = 0; j < 5; j += 1) s.block((j / 4 - 0.5) * w * 0.84, 0.03, 0.46, 0.016, 0.28, 0.016);
      s.use('plain', reds[(i + 2) % 5]); for (let j = 0; j < 4; j += 1) s.block((j - 1.5) * 0.12, 0.22, 0.475, 0.105, 0.1, 0.008);
      s.use('tile', '#565d65').face([[-w / 2, 0.36, 0.62], [w / 2, 0.36, 0.62], [w / 2, 0.45, 0.4], [-w / 2, 0.45, 0.4]]).use('wood', '#3b2a22').block(0, 0.34, 0.53, w, 0.02, 0.2);
            s.use('tile', '#535a62').gable(0, h, -0.03, w + 0.05, 0.22, 1, '#d9ccb6');
      sign(s, w * 0.36, 0.42, 0.56, 0.11, 0.3, ['#f2a51f', '#e2385e', '#2f9ad0', '#fff1d8', '#7a55e0'][(i + (side > 0 ? 2 : 0)) % 5], Math.PI / 2);
      for (let j = 0; j < 3; j += 1) lantern(s, (j - 1) * 0.17, 0.29, 0.6, 0.045, reds[(i + j) % 5]);
      s.use('wood', '#8a623f').block(-0.12, 0.03, 0.62, 0.22, 0.1, 0.1).use('plain', '#d9a23a').round(0.12, 0.03, 0.64, 0.035, 0.035, 0.09, 8).round(0.2, 0.03, 0.62, 0.035, 0.035, 0.09, 8);
      s.use('metal', '#8f979c').block(-w * 0.3, h - 0.09, 0.42, 0.14, 0.07, 0.06);
    });
  }
  for (let i = 0; i < 4; i += 1) lanternString(k, [-0.62, 0.66 + (i % 2) * 0.05, 1.2 - i * 0.72], [0.62, 0.66, 0.95 - i * 0.72], 8, i % 2 ? '#ffd48a' : '#e8402c', 0.034);
  k.at(0, 0, 1.6, 0, 1, (g) => { for (const side of [-1, 1]) g.use('wood', '#a8352a').round(side * 0.56, 0, 0, 0.03, 0.036, 0.95, 8); g.use('wood', '#a8352a').block(0, 0.9, 0, 1.36, 0.06, 0.08); sign(g, 0, 0.68, 0, 0.84, 0.2, '#ffd98a'); for (let j = 0; j < 7; j += 1) lantern(g, (j - 3) * 0.19, 0.62, 0.05, 0.05, '#e8402c'); g.use('tile', '#565d65').gable(0, 0.98, 0, 1.44, 0.1, 0.26); });
  people(k, 20, 0, -0.1, 0.5, 2.8, 0.05);
};
/** A robot as tall as a house, on its stand in front of a shopping centre. */
export const bigRobot: Builder = (k) => {
  plot(k, rect(3.4, 2.8), '#cdc8c0', 0.05, 'stone');
  k.use('glass', '#93b4c4').block(0, 0, -0.95, 3.1, 1.25, 0.7).use('plain', '#f3f0ea').block(0, 1.25, -0.95, 3.2, 0.07, 0.8); for (let i = 0; i < 9; i += 1) k.block((i - 4) * 0.36, 0, -0.59, 0.03, 1.25, 0.03);
  sign(k, -1, 0.86, -0.56, 0.7, 0.24, '#f0447a'); sign(k, 1, 0.86, -0.56, 0.7, 0.24, '#3aa7e8');
  k.use('stone', '#8f9298').stack([[ring(8, 0.72), 0.04], [ring(8, 0.68), 0.14]], 0, 0.3).use('lamp', '#bfe8ff'); around(8, (x, z) => k.ball(x * 0.6, 0.15, 0.3 + z * 0.6, 0.025, 0.015, 0.025, 6));
  const [white, blue, red, gold, dark] = ['#f5f3f0', '#2f8f9c', '#e0567c', '#f0c04a', '#4b4f59'];
  k.at(0, 0.14, 0.3, 0, 1, (r) => {
    const part = (tone: string, x: number, y: number, z: number, w: number, h: number, d: number, taper = 0.86) => r.use('metal', tone).stack([[soft(w * taper, d * taper, 0.02, 2), y], [soft(w, d, 0.03, 2), y + h * 0.35], [soft(w * 0.94, d * 0.94, 0.03, 2), y + h]], x, z);
    for (const s of [-1, 1]) {
      part(red, s * 0.17, 0, 0.05, 0.19, 0.1, 0.36); part(white, s * 0.16, 0.1, 0, 0.2, 0.44, 0.24, 1.15); part(dark, s * 0.15, 0.5, 0, 0.12, 0.08, 0.14); part(white, s * 0.14, 0.55, 0, 0.19, 0.42, 0.21, 0.82);
      r.use('metal', blue).block(s * 0.16, 0.44, 0.13, 0.11, 0.13, 0.05); part(white, s * 0.17, 0.93, 0.02, 0.17, 0.2, 0.26, 1.2); r.use('metal', gold).block(s * 0.17, 1, 0.155, 0.07, 0.06, 0.01);
      part(white, s * 0.43, 1.33, 0, 0.25, 0.27, 0.29, 0.9); part(dark, s * 0.42, 1.16, 0, 0.12, 0.2, 0.12); part(white, s * 0.43, 0.84, 0.03, 0.17, 0.34, 0.19, 0.86); part(dark, s * 0.43, 0.74, 0.04, 0.12, 0.12, 0.12);
      r.use('metal', gold).block(s * 0.13, 1.32, 0.215, 0.13, 0.07, 0.02); r.use('metal', white).beam(vec(s * 0.2, 1.5, -0.2), vec(s * 0.3, 2.02, -0.3), 0.035);
    }
    part(dark, 0, 0.95, 0, 0.2, 0.14, 0.2); part(red, 0, 1.07, 0, 0.3, 0.15, 0.26); part(blue, 0, 1.2, 0, 0.54, 0.32, 0.38, 0.72); r.use('metal', red).block(0, 1.2, 0.17, 0.12, 0.13, 0.06); r.use('metal', dark).block(0, 1.2, -0.25, 0.4, 0.34, 0.14);
    part(white, 0, 1.55, 0.01, 0.17, 0.2, 0.2, 0.8); r.use('metal', red).block(0, 1.55, 0.1, 0.05, 0.04, 0.04).use('lamp', '#ffe25a').block(-0.04, 1.64, 0.1, 0.045, 0.02, 0.02).block(0.04, 1.64, 0.1, 0.045, 0.02, 0.02);
    r.use('metal', gold); for (const s of [-1, 1]) r.beam(vec(0, 1.7, 0.11), vec(s * 0.17, 1.86, 0.09), 0.02); r.use('metal', red).block(0, 1.69, 0.11, 0.045, 0.05, 0.03).use('metal', white).block(0, 1.74, -0.02, 0.05, 0.08, 0.14);
    r.use('metal', red).at(0.6, 0.72, 0.06, 0.35, 1, (s) => s.stack([[[[-0.17, -0.02], [0.17, -0.02], [0.17, 0.02], [-0.17, 0.02]], 0.1], [[[-0.2, -0.02], [0.2, -0.02], [0.2, 0.02], [-0.2, 0.02]], 0.55], [[[-0.1, -0.02], [0.1, -0.02], [0.1, 0.02], [-0.1, 0.02]], 0.78]]).use('metal', gold).block(0, 0.3, 0.025, 0.07, 0.28, 0.012).block(0, 0.4, 0.026, 0.2, 0.06, 0.012));
  });
  for (const [x, z] of [[-1.35, 0.4], [1.35, 0.4], [-1.35, 1.05], [1.35, 1.05]]) palm(k, x, z);
  people(k, 20, 0, 1.12, 2.1, 0.3, 0.055);
};
const palm = (k: Kit, x: number, z: number) => tree(k, x, z, 0.46, '#6f9d55', 0.04);
/** A garden to stroll through: a pond with an island, a bridge, a tea house and trimmed pines. */
export const strollGarden: Builder = (k) => {
  plot(k, soft(3.9, 3.5, 0.6), '#86a85e', 0.04, 'leaves');
  hill(k, -1.05, -1.05, 1.5, 1.1, (x, z) => 0.04 + 0.42 * slopeOff(x, z, 1.5, 1.1), '#7fa257'); hill(k, 1.15, -1.1, 1.2, 0.9, (x, z) => 0.04 + 0.26 * slopeOff(x, z, 1.2, 0.9), '#86a85e');
  pond(k, 0.05, 0.12, 2.75, 1.75, 0.045, 0.14);
  k.use('ground', '#d9ccb0').tube(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU; return vec(0.05 + Math.cos(a) * 1.68, 0.035, 0.12 + Math.sin(a) * 1.22); }), 0.07, 4, true);
  k.use('leaves', '#7fa257').lump(0.45, 0.06, -0.12, 0.38, 0.1, 0.27, 0.12, 3, 2); cloudPine(k, 0.45, -0.12, 0.62, 0.12); rockAt(k, 0.72, 0.05, 0.12, 0.06); rockAt(k, 0.2, 0.02, 0.09, 0.06);
  // The curved bridge.
  const line = Array.from({ length: 13 }, (_, i) => vec(mix(-1.02, 0.12, i / 12), 0.08 + 0.2 * Math.sin((i / 12) * Math.PI), 0.14));
  k.use('wood', '#c04a34'); for (let i = 1; i < 13; i += 1) k.beam(line[i - 1], line[i], 0.022, 0.26);
  for (const z of [0.02, 0.26]) { k.tube(line.map(({ x, y }) => vec(x, y + 0.12, z)), 0.012, 5); line.forEach(({ x, y }, i) => i % 2 || k.block(x, y, z, 0.018, 0.13, 0.018)); }
  hall(k, 1.05, -0.62, 0.72, 0.56, { look: { ...LOOKS.jp, tile: '#7a6552', ridge: '#5d4a3a', stuff: 'thatch' }, h: 0.3, base: 0.06, eave: 0.18, y: 0.05, steps: false });
  k.use('wood', '#6d4931').block(0.72, 0.09, -0.2, 0.46, 0.02, 0.3);
  // The lantern that stands with one leg in the water.
  k.use('stone', '#aca69b').tube([vec(-0.62, 0.05, 0.78), vec(-0.56, 0.22, 0.76), vec(-0.5, 0.29, 0.75)], 0.018, 6).tube([vec(-0.36, 0.05, 0.72), vec(-0.43, 0.22, 0.74), vec(-0.5, 0.29, 0.75)], 0.018, 6); stoneLantern(k, -0.5, 0.75, 0.26, 0.24);
  for (let i = 0; i < 7; i += 1) k.use('stone', '#b7b0a4').lump(0.55 + i * 0.13, 0.085, 0.72 + Math.sin(i) * 0.06, 0.055, 0.02, 0.05, 0.1, i, 1);
  for (const [x, z, h] of [[-1.62, -0.4, 0.62], [-1.5, 0.75, 0.7], [1.6, 0.5, 0.66], [-0.35, -1.02, 0.6], [0.2, 1.42, 0.52]]) cloudPine(k, x, z, h, 0.03, x > 0 ? -1 : 1);
  k.use('metal', '#e8c98a'); // ropes that hold the branches up in winter
  around(8, (x, z) => k.cable(vec(-1.5, 0.85, 0.75), vec(-1.5 + x * 0.32, 0.36, 0.75 + z * 0.32), 0.01, 0.003, 3));
  maples(k, [[-1.05, -1.1], [-0.55, -1.35], [1.55, -1.15]], 0.52, 0.2); blossoms(k, [[1.45, 1.1], [-1, 1.35]], 0.55);
  [[-1.25, -0.72], [0.62, -1.3], [1.7, -0.3], [-1.78, 0.2], [0.85, 1.38], [-0.3, 1.45]].forEach(([x, z], i) => bush(k, x, z, 0.13 + (i % 2) * 0.04, ['#7ba055', '#5f8a49', '#d86f8f'][i % 3], 0.04));
  stoneLantern(k, 1.5, -0.55, 0.34, 0.04); for (const [x, z] of [[-0.2, 0.45], [0.2, 0.62], [-0.45, 0.35]]) k.use('plain', x > 0 ? '#f4f0e8' : '#e8623a').ball(x, 0.08, z, 0.05, 0.012, 0.018, 7);
  people(k, 5, -1.2, 1.2, 1, 0.2, 0.05); people(k, 2, -0.45, 0.14, 0.3, 0.05, 0.28);
};
export const cocoonTower: Builder = (k) => {
  plot(k, soft(2.4, 2.2, 0.4), '#c6c8b2', 0.04);
  k.use('stone', '#d8d3c9').round(0, 0.03, 0, 0.92, 0.95, 0.1, 36).use('glass', '#8fa9b8').dome(0.72, 0.1, 0.42, 0.32, 0.24);
  const wide = (t: number) => 0.62 * Math.sin(Math.PI * (0.2 + 0.72 * t)) ** 0.72;
  const [low, high] = [0.13, 3.35];
  const at = (angle: number, t: number, out = 1): P3 => { const r = wide(t) * out * (1 - 0.06 * Math.cos(angle * 3)); return [Math.cos(angle) * r, mix(low, high, t), Math.sin(angle) * r * 0.92]; };
  k.use('glass', '#7291a8').sheet(36, 30, (s, t) => at(-s * TAU, t)).lid(ring(24, wide(1) * 0.95, 0), high);
  k.use('plain', '#f5f5f2');
  for (let i = 0; i < 15; i += 1) for (const way of [-1, 1]) k.tube(Array.from({ length: 24 }, (_, j) => { const t = j / 23; return vec(...at((i / 15) * TAU + way * t * 2.5, t, 1.012)); }), 0.0125, 4);
  k.tube(Array.from({ length: 30 }, (_, i) => vec(...at((i / 30) * TAU, 1, 1.01))), 0.02, 5, true);
  around(7, (x, z, _, i) => tree(k, x * 1, z * 0.95, 0.34 + (i % 3) * 0.04, '#6f9d55', 0.03), 0.3); people(k, 7, 0, 0.98, 1, 0.1, 0.045);
};

/* ---------- Kyoto, Nara and Osaka ---------- */

export const heianShrine: Builder = (k) => {
  plot(k, rect(3.8, 3.7), '#e6dcc6', 0.04);
  const look: HallLook = { ...LOOKS.shrine, tile: '#4f8f78', ridge: '#3d7562', horns: TONE.gold, stuff: 'tile' };
  hall(k, 0, -0.55, 1.5, 0.62, { look, floors: 2, h: 0.46, base: 0.16, eave: 0.27, shrink: 0.92, rails: true, y: 0.03, bays: 5 });
  for (const side of [-1, 1]) {
    k.use('wood', '#d6472b').block(side * 1.18, 0.03, -0.62, 0.72, 0.06, 0.3).use('tile', '#4f8f78').gable(side * 1.18, 0.42, -0.62, 0.78, 0.16, 0.5, '#f5eee1');
    for (let i = 0; i < 4; i += 1) for (const z of [-0.74, -0.5]) k.use('wood', '#d6472b').round(side * (0.9 + i * 0.19), 0.05, z, 0.016, 0.018, 0.38, 7);
    hall(k, side * 1.62, -0.62, 0.42, 0.42, { look, floors: 2, h: 0.34, base: 0.1, eave: 0.18, shrink: 0.75, ends: 'hip', ridge: 0, y: 0.03, steps: false });
    stoneLantern(k, side * 0.55, 0.12, 0.36, 0.04); cloudPine(k, side * 1.35, 0.35, 0.56, 0.04, side);
  }
  torii(k, 0, 1.1, 1.55, 1.5, { y: 0.04 });
  blossoms(k, [[-1.6, -1.4], [-0.9, -1.5], [0.9, -1.5], [1.6, -1.4], [0, -1.55], [1.7, 1.3], [-1.7, 1.3]], 0.66, 0.03);
  people(k, 14, 0, 0.6, 1.4, 1.3, 0.05);
};
export const nanzenji: Builder = (k) => {
  plot(k, rect(3.7, 3.4), '#cfc5ae', 0.04);
  k.use('leaves', '#8dab62').block(-1.35, 0.03, 0.3, 0.9, 0.025, 2.4).block(1.35, 0.03, 0.3, 0.9, 0.025, 2.4);
  hall(k, 0, 0.15, 1.65, 0.74, { look: { ...LOOKS.jp, pillar: '#6a4c39', door: '#7a5a44', wall: '#d9ccb4' }, floors: 2, h: 0.62, base: 0.2, eave: 0.3, shrink: 0.95, walls: 'open', bays: 5, y: 0.03 });
  k.use('wood', '#5c4231').block(0, 0.24, -0.04, 1.3, 0.58, 0.05).use('plain', '#2c211b'); for (const x of [-0.4, 0, 0.4]) k.block(x, 0.24, -0.01, 0.24, 0.44, 0.04);
  for (const side of [-1, 1]) hall(k, side * 1.22, 0.05, 0.34, 0.4, { look: 'jp', h: 0.44, base: 0.08, eave: 0.12, ends: 'gable', walls: 'solid', y: 0.03, steps: false });
  // The brick aqueduct in the woods behind.
  k.use('brick', '#a5614a').at(0, 0.03, -1.2, 0, 1, (a) => { a.slab(box(0, 0, 3.6, 0.72), 0.26, Array.from({ length: 6 }, (_, i) => arch(0.42, 0.56, (i - 2.5) * 0.6, 0.004))); a.use('stone', '#b9a894').block(0, 0.72, 0, 3.62, 0.05, 0.32).use('water', TONE.water).block(0, 0.772, 0, 3.6, 0.006, 0.14); });
  maples(k, [[-1.6, 0.95], [1.62, 0.9], [-1.55, -0.55], [1.5, -0.55], [-0.9, -1.5], [0.9, -1.52], [1.1, 1.35], [-1.05, 1.4]], 0.66, 0.04); fir(k, -1.7, -1.5, 0.95, CEDAR); fir(k, 1.7, -1.5, 1.05, CEDAR);
  for (const side of [-1, 1]) stoneLantern(k, side * 0.42, 1.05, 0.32, 0.04);
  people(k, 11, 0, 1.15, 0.7, 0.8, 0.05);
};
export const mapleTemple: Builder = (k) => {
  const height = (x: number, z: number) => 0.44 - 0.4 * Math.exp(-(((x + 0.15 * Math.sin(z * 2)) / 0.62) ** 2)) + rough(x, z, 5) * 0.02;
  k.use('leaves', '#8aa45a'); relief(k, 3.8, 3.4, (x, z) => (Math.abs(x) > 1.88 || Math.abs(z) > 1.68 ? 0.02 : height(x, z)), (y) => (y < 0.12 ? '#b9a77c' : '#8aa45a'), 34);
  k.use('water', TONE.water).sheet(1, 14, (s, t) => { const z = mix(1.66, -1.66, t); return [(s - 0.5) * 0.26 - 0.15 * Math.sin(z * 2), 0.085, z]; });
  // The covered bridge of wood, high over the leaves.
  k.use('wood', '#6d4b36').block(0, 0.6, 0.1, 2.5, 0.05, 0.42);
  for (let i = 0; i < 9; i += 1) for (const z of [-0.08, 0.28]) { const x = (i / 8 - 0.5) * 2.4; k.use('wood', '#5a3d2c').block(x, height(x, z) - 0.05, z, 0.035, 1.02 - height(x, z), 0.035); if (i < 8) k.beam(vec(x, 0.58, z), vec(x + 0.3, Math.max(0.12, height(x + 0.3, z)), z), 0.016); }
  for (const z of [-0.1, 0.3]) railing(k, [[-1.24, z], [1.24, z]], 0.65, 0.1, 0.12);
  k.use('tile', '#5a5550').gable(0, 1, 0.1, 2.72, 0.22, 0.68, '#d9ccb4');
  hall(k, 0, 0.1, 0.5, 0.5, { look: 'jp', h: 0.34, base: 0, walls: 'open', y: 0.72, steps: false, eave: 0.16 });
  hall(k, -1.35, -0.85, 0.85, 0.7, { look: 'jp', h: 0.4, base: 0.1, y: 0.42, eave: 0.2 }); hall(k, 1.38, 0.95, 0.72, 0.56, { look: 'jp', h: 0.34, base: 0.08, y: 0.42, turn: Math.PI });
  for (let i = 0; i < 26; i += 1) { const [x, z] = [(((i * 0.618) % 1) - 0.5) * 3.5, (((i * 0.383 + 0.2) % 1) - 0.5) * 3.1]; if (Math.abs(z - 0.1) < 0.32 || Math.hypot(x + 1.35, z + 0.85) < 0.72 || Math.hypot(x - 1.38, z - 0.95) < 0.62) continue; tree(k, x, z, 0.46 + (i % 4) * 0.06, MAPLE[i % 4], height(x, z) - 0.02); }
  people(k, 7, 0, 0.1, 2.1, 0.2, 0.65);
};
export const longHall: Builder = (k) => {
  plot(k, rect(4.1, 2.6), '#e2d8c2', 0.04);
  hall(k, 0, -0.4, 3.35, 0.72, { look: { ...LOOKS.jp, door: '#6b4a38' }, h: 0.44, base: 0.12, eave: 0.28, bays: 17, y: 0.03, ends: 'half', roof: 0.46 });
  k.use('ground', '#ece4d2').block(0, 0.035, 0.72, 3.6, 0.012, 0.85); for (let i = 0; i < 12; i += 1) k.use('ground', '#dcd2bd').block(0, 0.047, 0.34 + i * 0.07, 3.5, 0.006, 0.02);
  for (const x of [-1.5, -0.5, 0.5, 1.5]) stoneLantern(k, x, 0.2, 0.3, 0.04);
  for (const [x, z] of [[-1.75, 1.05], [1.75, 1.05], [-1.8, -1.05]]) cloudPine(k, x, z, 0.56, 0.04, x > 0 ? -1 : 1);
  blossoms(k, [[1.75, -1.05], [0.6, -1.1], [-0.6, -1.12]], 0.56); k.use('plain', '#f1e8d8').block(0, 0, 1.24, 4, 0.18, 0.05).use('tile', '#5a626a').gable(0, 0.18, 1.24, 4.04, 0.055, 0.14);
  people(k, 8, 0, 0.7, 2.6, 0.5, 0.05);
};
export const woodBridge: Builder = (k) => {
  k.use('water', '#5d9aa0').lid(soft(4, 3.2, 0.5), 0.025);
  for (const [x, z, w, d, h] of [[-0.9, -1.35, 2.2, 0.9, 0.85], [0.9, -1.4, 2.1, 0.85, 1.05], [0.1, -1.55, 1.8, 0.7, 0.7]]) hill(k, x, z, w, d, (px, pz) => 0.01 + h * slopeOff(px, pz, w, d), '#5f8a49');
  for (let i = 0; i < 22; i += 1) { const x = (((i * 0.618) % 1) - 0.5) * 3.4; const z = -1.02 - ((i * 0.37) % 0.5); tree(k, x, z, 0.36 + (i % 3) * 0.05, ['#d86a34', '#6f9c55', TONE.blossom, '#e29a3c', '#5d8a4d'][i % 5], 0.1 + ((i * 0.29) % 0.4)); }
  k.use('stone', '#b7ae9d').block(-1.85, 0, 0.25, 0.3, 0.2, 0.7).block(1.85, 0, 0.25, 0.3, 0.2, 0.7);
  const deck = (x: number) => 0.25 + 0.07 * (1 - (x / 1.9) ** 2);
  for (let i = 0; i < 24; i += 1) { const x = (i / 23 - 0.5) * 3.7; k.use('stone', '#cfc8b8').block(x, deck(x), 0.25, 0.17, 0.035, 0.42); if (i % 2 === 0) { k.use('wood', '#7d5a42'); for (const z of [0.1, 0.4]) k.round(x, -0.05, z, 0.022, 0.026, deck(x) + 0.04, 7); k.block(x, deck(x) - 0.04, 0.25, 0.04, 0.035, 0.46); } }
  for (const z of [0.05, 0.45]) { k.use('wood', '#8a644a'); for (const lift of [0.09, 0.15]) k.tube(Array.from({ length: 13 }, (_, i) => { const x = (i / 12 - 0.5) * 3.74; return vec(x, deck(x) + lift, z); }), 0.011, 5); for (let i = 0; i < 25; i += 1) { const x = (i / 24 - 0.5) * 3.7; k.block(x, deck(x), z, 0.02, 0.17, 0.02); } }
  k.at(-0.7, 0.02, 1.05, 0.2, 1, (b) => { b.use('wood', '#8a623f').stack([[[[-0.32, 0], [-0.2, -0.07], [0.22, -0.07], [0.36, 0], [0.22, 0.07], [-0.2, 0.07]], 0], [[[-0.38, 0], [-0.22, -0.09], [0.24, -0.09], [0.42, 0], [0.24, 0.09], [-0.22, 0.09]], 0.06]]); people(b, 4, 0, 0, 0.4, 0.05, 0.05); });
  for (let i = 0; i < 5; i += 1) k.use('water', '#e6f3f4').block(-1.2 + i * 0.6, 0.03, 0.72, 0.42, 0.012, 0.03);
  people(k, 12, 0, 0.25, 3.2, 0.25, 0.32);
};
export const arcadeStreet: Builder = (k) => {
  plot(k, rect(3.1, 3.6), '#d6cdc2', 0.04, 'stone');
  for (let i = 0; i < 9; i += 1) k.use('plain', i % 2 ? '#efe7da' : '#d9b9a4').block(0, 0.035, 1.55 - i * 0.39, 0.92, 0.01, 0.37);
  const tones = ['#e2385e', '#f2a51f', '#2f9ad0', '#22b890', '#a45fe0', '#f05a28'];
  for (const side of [-1, 1]) for (let i = 0; i < 5; i += 1) k.at(side * 0.98, 0.02, 1.4 - i * 0.7, side > 0 ? -Math.PI / 2 : Math.PI / 2, 1, (s) => {
    const h = 1 + ((i * 3 + (side > 0 ? 1 : 0)) % 3) * 0.14;
    s.use('windows', ['#e9dfd0', '#d9d4cb', '#e3cfc0', '#cfd3d6'][i % 4]).block(0, 0, -0.06, 0.68, h, 0.86).use('plain', '#efe9de').block(0, h, -0.06, 0.7, 0.05, 0.9);
    s.use('lamp', '#fff0cc').block(0, 0.04, 0.375, 0.6, 0.27, 0.02); awning(s, 0, 0.36, 0.38, 0.62, 0.13, 0.06, tones[(i + (side > 0 ? 3 : 0)) % 6]); sign(s, 0, 0.5, 0.39, 0.52, 0.13, tones[(i * 2 + (side > 0 ? 1 : 4)) % 6]); sign(s, 0.27, 0.68, 0.45, 0.09, 0.22, tones[(i + 2) % 6], Math.PI / 2);
    for (let j = 0; j < 4; j += 1) s.use('plain', FRUIT[(i + j) % 6]).block(-0.2 + j * 0.13, 0.02, 0.44, 0.1, 0.09, 0.08);
  });
  // The glass roof on its white ribs.
  const r = 0.62; const roof = (s: number, z: number): P3 => { const a = Math.PI * s; return [Math.cos(a) * r, 1.02 + Math.sin(a) * 0.4, z]; };
  cloth(k.use('glass', '#bcd8e2'), 12, 1, (s, t) => roof(s, mix(1.7, -1.7, t)));
  k.use('metal', '#f4f2ec'); for (let i = 0; i <= 9; i += 1) k.tube(Array.from({ length: 13 }, (_, j) => vec(...roof(j / 12, 1.7 - i * 0.378))), i % 9 ? 0.013 : 0.03, 5); for (const s of [0, 0.25, 0.5, 0.75, 1]) k.beam(vec(...roof(s, 1.7)), vec(...roof(s, -1.7)), s === 0.5 ? 0.02 : 0.014);
  for (const side of [-1, 1]) for (let i = 0; i < 6; i += 1) k.use('metal', '#f4f2ec').round(side * r, 0.03, 1.66 - i * 0.66, 0.016, 0.02, 1, 7);
  sign(k, 0, 1.02, 1.74, 1.02, 0.24, '#f0447a'); lanternString(k, [-0.55, 1, 0.8], [0.55, 1, 0.8], 7); lanternString(k, [-0.55, 1, -0.4], [0.55, 1, -0.4], 7, '#ffd48a');
  people(k, 26, 0, 0, 0.75, 3.1, 0.05);
};
export const aquarium: Builder = (k) => {
  plot(k, soft(3.8, 3, 0.4), '#cfd3d2', 0.04, 'stone');
  k.use('water', '#4f9db4').block(0, 0.03, 1.12, 3.6, 0.025, 0.7);
  k.use('windows', '#dfe5e8').block(0, 0, -0.35, 2.5, 0.72, 1.25).use('plain', '#f6f4f0').block(0, 0.72, -0.35, 2.56, 0.05, 1.3);
  k.use('metal', '#2f6fae').block(-0.72, 0.4, -0.4, 0.85, 1, 0.95).use('metal', '#d8503c').block(0.82, 0.5, -0.45, 0.7, 0.62, 0.85).use('metal', '#58b0c8').stack([[ring(26, 0.5, 0, 1), 0.7], [ring(26, 0.42, 0, 1), 1.5]], 0.12, -0.35, true).use('glass', '#a9d6e4').dome(0.12, 1.5, -0.35, 0.42, 0.3);
  // A wall of sea, with fish and a ray in it.
  k.use('glass', '#2d7fa6').block(0, 0.1, 0.29, 1.5, 0.52, 0.05).use('lamp', '#3fb3dd').block(0, 0.12, 0.31, 1.44, 0.48, 0.012);
  const fish = (x: number, y: number, z: number, s: number, tone: string, way = 1) => k.at(x, y, z, way > 0 ? 0 : Math.PI, s, (f) => f.use('plain', tone).ball(0, 0, 0, 0.1, 0.05, 0.025, 9).face([[-0.08, 0, 0], [-0.16, -0.05, 0], [-0.16, 0.05, 0]]).face([[-0.08, 0, 0], [-0.16, 0.05, 0], [-0.16, -0.05, 0]]));
  ([[-0.5, 0.3, 1, '#f2c53a', 1], [-0.2, 0.45, 0.7, '#ff7a3c', -1], [0.45, 0.24, 0.8, '#ff7a3c', 1], [0.62, 0.46, 0.7, '#f2f5f6', -1], [-0.6, 0.5, 0.6, '#f0447a', 1]] as const).forEach(([x, y, s, tone, way]) => fish(x, y, 0.335, s, tone, way)); fish(0.12, 0.34, 0.34, 2.3, '#4d6b86', -1);
  // The tail of a whale out of the basin.
  k.use('skin', '#4d6b86').at(-1.05, 0.02, 1.15, 0.3, 1, (w) => { w.tube([vec(0, -0.05, 0), vec(0, 0.22, 0.02), vec(0.02, 0.42, -0.04), vec(0.02, 0.52, -0.12)], (t) => mix(0.13, 0.045, t), 12); for (const s of [-1, 1]) cloth(w, 8, 3, (a, b) => { const r = a * 0.42; return [0.02 + s * r, 0.52 + 0.13 * Math.sin(a * 2.2) - (b - 0.5) * 0.24 * Math.sin((1 - a * 0.92) * 1.5), -0.12 - 0.1 * a + (b - 0.5) * 0.06]; }); });
  for (const [x, z] of [[0.3, 1.1], [0.85, 1.2]]) k.at(x, 0.05, z, 0.4, 1, (d) => d.use('skin', '#6f8ca3').tube([vec(-0.2, -0.05, 0), vec(-0.08, 0.13, 0), vec(0.08, 0.16, 0), vec(0.2, 0.02, 0)], (t) => 0.055 * Math.sin(Math.PI * (0.14 + t * 0.76)) + 0.006, 9).face([[-0.03, 0.18, 0], [0.05, 0.19, 0], [-0.04, 0.27, 0]]).face([[0.05, 0.19, 0], [-0.03, 0.18, 0], [-0.04, 0.27, 0]]));
  stairs(k, 1.15, 0.28, 0.6, 0.1, 0.2, 0.03, '#c5c2bc'); sign(k, 1.05, 0.3, 0.3, 0.4, 0.16, '#3aa7e8'); for (const [x, z] of [[-1.6, 0.35], [1.62, 0.35], [-1.55, -0.6], [1.55, -0.6], [-1.55, -1.1], [1.55, -1.1]]) tree(k, x, z, 0.44, '#6f9d55', 0.03);
  for (const x of [-0.6, 0, 0.6]) flag(k, x, 0.05, 0.6, 0.5, ['#3aa7e8', '#f4f0e8', '#ff7a3c'][Math.round(x / 0.6 + 1)]);
  people(k, 14, 0, 0.56, 2.6, 0.2, 0.045);
};
/** A red-brick hall with pale bands, corner towers and a copper dome. */
export const brickHall: Builder = (k) => {
  plot(k, rect(3.6, 2.8), '#8fae66', 0.03, 'leaves'); k.use('ground', '#d8cdb8').block(0, 0.02, 0.92, 0.8, 0.022, 0.95);
  const wall = (x: number, z: number, w: number, h: number, d: number) => {
    k.use('brick', '#a9503a').block(x, 0, z, w, h, d); for (const y of [0.02, h * 0.36, h * 0.68, h - 0.03]) k.use('plain', '#efe6d4').block(x, y, z, w + 0.025, 0.026, d + 0.025);
    for (const [turn, half, long] of [[0, d / 2, w], [Math.PI, d / 2, w], [Math.PI / 2, w / 2, d], [-Math.PI / 2, w / 2, d]] as const) { const count = Math.max(1, Math.round(long / 0.24)); k.at(x + Math.sin(turn) * half, 0, z + Math.cos(turn) * half, turn, 1, (a) => { for (let i = 0; i < count; i += 1) for (const y of [h * 0.07, h * 0.42]) { const px = ((i + 0.5) / count - 0.5) * long * 0.94; a.use('plain', '#efe6d4').slab(arch(0.125, h * 0.25, px, y, 'round', 4), 0.03).use('glass', '#4d606b').slab(arch(0.086, h * 0.21, px, y + 0.006, 'round', 4), 0.045); } }); }
  };
  wall(0, -0.3, 2.3, 0.78, 0.85); k.use('tile', '#4e565e').stack([[rect(2.4, 0.95), 0.78], [rect(2.1, 0.5), 1.06], [rect(2.05, 0.4), 1.08]], 0, -0.3);
  for (const x of [-0.95, 0.95]) { wall(x, -0.18, 0.55, 0.98, 0.75); k.use('metal', '#74a891').stack([[rect(0.62, 0.62), 0.98], [rect(0.5, 0.5), 1.1], [rect(0.16, 0.16), 1.42], [rect(0.05, 0.05), 1.46]], x, -0.1); }
  wall(0, 0.05, 0.72, 0.9, 0.55); k.at(0, 0.9, 0.29, 0, 1, (a) => a.use('brick', '#a9503a').slab([[-0.38, 0], [0.38, 0], [0.38, 0.06], [0, 0.32], [-0.38, 0.06]], 0.07).use('plain', '#efe6d4').tube([vec(-0.4, 0.06, 0.03), vec(0, 0.34, 0.03), vec(0.4, 0.06, 0.03)], 0.02, 5));
  k.use('plain', '#efe6d4').stack([[ring(8, 0.3), 0.98], [ring(8, 0.3), 1.22]], 0, -0.28).use('metal', '#74a891').dome(0, 1.22, -0.28, 0.32, 0.34, 0.12, 24).use('plain', '#efe6d4').stack([[ring(8, 0.07), 1.55], [ring(8, 0.07), 1.68]], 0, -0.28).use('metal', '#74a891').dome(0, 1.68, -0.28, 0.085, 0.09).use('metal', TONE.gold).round(0, 1.76, -0.28, 0.005, 0.008, 0.2, 6);
  k.use('stone', '#e6dcc8').block(0, 0.02, 0.42, 0.6, 0.05, 0.24); for (const x of [-0.24, 0.24]) column(k, x, 0.48, 0.34, 0.028, 0.07, 10); k.use('stone', '#e6dcc8').block(0, 0.41, 0.43, 0.62, 0.05, 0.22); k.use('wood', '#5b3a2a').block(0, 0.07, 0.33, 0.2, 0.28, 0.02);
  flag(k, 0.95, 1.44, -0.1, 0.4, '#d8482c'); for (const [x, z] of [[-1.45, 0.75], [1.45, 0.75], [-1.45, -0.95], [1.45, -0.95], [-0.75, 1.05], [0.75, 1.05]]) tree(k, x, z, 0.52, x < 0 ? '#7ba055' : '#e0b03c', 0.02);
  [[-0.55, 0.62], [0.55, 0.62], [-1.1, 0.5], [1.1, 0.5]].forEach(([x, z]) => bush(k, x, z, 0.09, '#d86f8f', 0.03)); people(k, 9, 0, 0.95, 0.6, 0.7, 0.05);
};

/* ---------- The north ---------- */

export const woodClock: Builder = (k) => {
  plot(k, rect(2.9, 2.6), '#8fae66', 0.03, 'leaves'); k.use('ground', '#d8cdb8').block(0, 0.02, 0.85, 0.6, 0.022, 0.85);
  const [white, red] = ['#f6f4ec', '#b4483a'];
  k.use('stone', '#b7ae9f').block(0, 0, -0.25, 1.75, 0.08, 1.0); k.use('wood', white).block(0, 0.08, -0.25, 1.7, 0.72, 0.95);
  for (let i = 0; i < 7; i += 1) k.use('plain', '#dcd9cf').block(0, 0.14 + i * 0.095, -0.25, 1.712, 0.008, 0.962);
  for (let f = 0; f < 2; f += 1) { for (let i = 0; i < 6; i += 1) if (Math.abs(i - 2.5) > 0.9 || f) for (const [turn, z] of [[0, 0.225], [Math.PI, -0.725]]) k.at((i - 2.5) * 0.28, 0.14 + f * 0.34, z, turn, 1, (a) => pane(a, 0, 0, 0, 0.11, 0.2, '#b4483a')); for (const side of [-1, 1]) k.at(side * 0.85, 0.14 + f * 0.34, -0.25, (side * Math.PI) / 2, 1, (a) => { for (const x of [-0.26, 0.02, 0.3]) pane(a, x, 0, 0, 0.11, 0.2, '#b4483a'); }); }
  k.use('tile', red).gable(0, 0.8, -0.25, 1.82, 0.42, 1.12, white);
  k.use('wood', white).block(0, 0.08, 0.22, 0.42, 1.32, 0.42).use('plain', '#dcd9cf').block(0, 0.84, 0.22, 0.46, 0.03, 0.46).block(0, 1.36, 0.22, 0.48, 0.04, 0.48);
  for (const turn of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) k.at(Math.sin(turn) * 0.215, 1.12, 0.22 + Math.cos(turn) * 0.215, turn, 1, (a) => clock(a, 0, 0, 0, 0.13));
  k.use('tile', red).stack([[rect(0.56, 0.56), 1.4], [rect(0.3, 0.3), 1.56], [rect(0.26, 0.26), 1.58]], 0, 0.22).use('wood', white).block(0, 1.57, 0.22, 0.2, 0.14, 0.2).use('tile', red).stack([[rect(0.28, 0.28), 1.71], [rect(0.02, 0.02), 1.92]], 0, 0.22).use('metal', '#3b3d42').round(0, 1.9, 0.22, 0.005, 0.007, 0.18, 5).ball(0, 1.96, 0.22, 0.018);
  k.use('wood', '#b4483a').block(0, 0.08, 0.432, 0.18, 0.3, 0.02); stairs(k, 0, 0.42, 0.34, 0.08, 0.14, 0.02, '#b7ae9f');
  for (const [x, z] of [[-1.15, 0.6], [1.15, 0.6], [-1.2, -0.8], [1.2, -0.8], [-1.1, 0], [1.15, -0.1]]) tree(k, x, z, 0.72, ['#6f9d55', '#7ba055', '#5f8a49'][Math.round(Math.abs(x * 3 + z)) % 3], 0.02);
  people(k, 7, 0, 0.95, 0.5, 0.5, 0.045);
};
export const skiJump: Builder = (k) => {
  const height = (x: number, z: number) => Math.max(0, 1.9 * Math.exp(-(((z + 1.1) / 0.9) ** 2)) * Math.exp(-((x / 1.2) ** 4)) * Math.min(1, slopeOff(x, z, 3.9, 3.8) * 5)) + 0.02;
  k.use('leaves', '#6f9250'); relief(k, 3.8, 3.7, (x, z) => (Math.max(Math.abs(x) / 1.88, Math.abs(z) / 1.83) > 1 ? -0.1 : height(x, z)), (_, __, x, z) => (Math.abs(x) < 0.3 + Math.max(0, z) * 0.28 && z > -1.15 ? '#f4f8fa' : '#6f9250'), 46);
  const run = (t: number): P3 => { const z = mix(-1.42, 0.02, t); return [0, 2.75 - 1.72 * t ** 0.86 + 0.18 * t * t, z]; };
  k.use('metal', '#e3e8ea').sheet(2, 20, (s, t) => { const [, y, z] = run(1 - t); return [(s - 0.5) * 0.24, y, z]; }).sheet(2, 20, (s, t) => { const [, y, z] = run(1 - t); return [(s - 0.5) * 0.24, y - 0.05, z]; }, undefined, true);
  for (const side of [-1, 1]) { k.use('metal', '#d8503c').tube(Array.from({ length: 16 }, (_, i) => { const [, y, z] = run(i / 15); return vec(side * 0.13, y + 0.03, z); }), 0.022, 5); k.use('metal', '#c3cacd'); for (let i = 0; i < 6; i += 1) { const [, y, z] = run(i / 5.6); k.beam(vec(side * 0.11, height(side * 0.11, z) - 0.05, z), vec(side * 0.11, y - 0.03, z), 0.03); } }
  k.use('windows', '#e7eaea').block(0, height(0, -1.45) - 0.1, -1.55, 0.4, 2.95 - height(0, -1.45), 0.3).use('glass', '#7f9fb0').block(0, 2.72, -1.5, 0.52, 0.24, 0.42).use('metal', '#d8503c').block(0, 2.96, -1.5, 0.56, 0.05, 0.46);
  for (let i = 0; i < 5; i += 1) for (const c of [0, 1, 2]) k.use('metal', ['#3b62b5', '#e8c14a', '#2e2b2c', '#36a06a', '#d23b36'][i]).hoop((i - 2) * 0.075, 2.84 - (i % 2) * 0.045, -1.28 + c * 0.001, 0.04, 0.007, 1, 14);
  for (let i = 0; i < 26; i += 1) { const [x, z] = [(((i * 0.618) % 1) - 0.5) * 3.4, (((i * 0.383 + 0.1) % 1) - 0.5) * 3.2]; if (Math.abs(x) < 0.5 + Math.max(0, z) * 0.3) continue; fir(k, x, z, 0.4 + (i % 3) * 0.08, CEDAR, height(x, z) - 0.02); }
  k.use('windows', '#e6e2da').block(1.25, 0, 1.25, 0.7, 0.26, 0.34).use('tile', '#d8503c').gable(1.25, 0.26, 1.25, 0.76, 0.13, 0.42); people(k, 10, 0, 1.55, 1.4, 0.2, 0.03);
  k.use('plain', '#d23b36').lean(0.02, 1.22, 0.42, [-0.6, 0, 0], 1, (p) => p.lathe(0, 0, [[0.02, 0], [0.035, 0.06], [0.02, 0.14]], 7).ball(0, 0.165, 0, 0.022).use('plain', '#f2c53a').block(0.02, -0.01, 0.04, 0.016, 0.008, 0.26).block(-0.02, -0.01, 0.04, 0.016, 0.008, 0.26));
};
/** Castle walls without their keep: ramparts, a turret and cherry trees. */
export const stoneCastle: Builder = (k) => {
  plot(k, soft(3.9, 3.3, 0.4), '#8fae66', 0.03, 'leaves'); k.use('water', '#5c8f94').block(0, 0.02, 1.25, 3.7, 0.026, 0.55);
  k.use('stone', '#a9a094').stack([[rect(3.2, 2), -0.1], [rect(3, 1.8), 0.45]], 0, -0.3).stack([[rect(1.7, 1.2), 0.4], [rect(1.5, 1.02), 1.02]], -0.45, -0.5).use('leaves', '#86a85e').block(0, 0.45, -0.3, 2.98, 0.02, 1.78).block(-0.45, 1.02, -0.5, 1.48, 0.02, 1);
  stairs(k, 0.85, -0.25, 0.42, 0.55, 0.6, 0.46, '#b7ae9f'); stairs(k, 0.55, 0.55, 0.5, 0.42, 0.45, 0.03);
  k.at(-0.95, 0.46, 0.38, 0, 1, (a) => keep(a, 0, 0, { floors: [[0.6, 0.48, 0.28], [0.44, 0.34, 0.24]], stone: 0.04, tile: '#59626b', ridge: '#454d55', wall: '#f7f3e8' }));
  k.use('plain', '#f7f3e8').block(0.1, 0.46, 0.55, 1.2, 0.15, 0.06).use('tile', '#59626b').gable(0.1, 0.61, 0.55, 1.24, 0.06, 0.16);
  hall(k, 0.55, 0.62, 0.6, 0.24, { look: 'jp', h: 0.34, base: 0, walls: 'open', ends: 'gable', steps: false, eave: 0.12, roof: 0.18, y: 0.45 });
  blossoms(k, [[-0.95, -0.75], [-0.1, -0.85], [-0.5, -0.45]], 0.55, 1.03); blossoms(k, [[1.25, -0.9], [1.3, 0.2], [0.75, -1], [-1.35, -0.2]], 0.62, 0.46); blossoms(k, [[-1.7, 0.85], [1.72, 0.85], [-1.75, -1.2], [1.75, -1.25]], 0.6);
  people(k, 7, -0.4, -0.35, 1.1, 0.5, 1.04); people(k, 7, 0.9, 0.3, 0.8, 0.3, 0.47);
};

/* ---------- Hiroshima and the west ---------- */

export const atomicDome: Builder = (k) => {
  plot(k, rect(3.3, 2.9), '#8fae66', 0.03, 'leaves'); k.use('water', '#5c8f94').block(0, 0.02, 1.2, 3.3, 0.026, 0.5).use('stone', '#b7ae9f').block(0, 0, 0.92, 3.3, 0.09, 0.07); k.use('ground', '#cbbfa9').block(0, 0.025, -0.2, 2.5, 0.014, 1.5);
  const ruin = '#b9a48e';
  /** A wall with empty windows, broken off along the top. */
  const wall = (x: number, z: number, w: number, h: number, turn: number, seed: number) => k.at(x, 0.02, z, turn, 1, (a) => {
    const steps = Math.max(5, Math.round(w / 0.1)); const top = Array.from({ length: steps + 1 }, (_, i): P2 => [w / 2 - (i / steps) * w, h * (0.8 + 0.2 * Math.sin(i * 2.4 + seed) * Math.sin(i * 0.9 + seed * 2))]);
    const count = Math.max(1, Math.round(w / 0.24)); const holes: P2[][] = []; for (let i = 0; i < count; i += 1) for (let f = 0; f < Math.floor(h / 0.27); f += 1) if (f * 0.26 + 0.24 < h * 0.6) holes.push(arch(0.1, 0.16, ((i + 0.5) / count - 0.5) * w * 0.9, 0.06 + f * 0.26, 'round', 3));
    a.use('brick', ruin).slab([[-w / 2, 0], [w / 2, 0], ...top], 0.055, holes); a.use('plain', '#cdbda8').block(0, h * 0.3, 0, w, 0.02, 0.075);
  });
  wall(-0.85, 0.35, 0.8, 0.62, 0, 1); wall(0.85, 0.35, 0.8, 0.66, 0, 2.2); wall(-1.22, -0.1, 0.9, 0.56, Math.PI / 2, 3); wall(1.22, -0.1, 0.9, 0.5, Math.PI / 2, 4.1); wall(-0.85, -0.55, 0.75, 0.42, 0, 5); wall(0.85, -0.55, 0.75, 0.38, 0, 6);
  around(8, (x, z, angle) => wall(x * 0.4, -0.05 + z * 0.4, 0.33, 1.15, Math.PI / 2 - angle, angle * 3), 0); k.use('plain', '#cdbda8').stack([[ring(8, 0.47, 0), 0.92], [ring(8, 0.47, 0), 0.96]], 0, -0.05, false, true);
  // What is left of the dome: bare ribs.
  k.use('metal', '#6b5f58'); around(12, (x, z) => k.tube(Array.from({ length: 8 }, (_, i) => { const a = (i / 7) * (Math.PI / 2) * 0.97; return vec(x * 0.4 * Math.cos(a), 1.14 + Math.sin(a) * 0.4, -0.05 + z * 0.4 * Math.cos(a)); }), 0.0105, 5));
  for (const t of [0.05, 0.35, 0.62, 0.82]) { const a = (t * Math.PI) / 2; k.tube(Array.from({ length: 24 }, (_, i) => vec(Math.cos((i / 24) * TAU) * 0.4 * Math.cos(a), 1.14 + Math.sin(a) * 0.4, -0.05 + Math.sin((i / 24) * TAU) * 0.4 * Math.cos(a))), 0.0085, 5, true); }
  for (let i = 0; i < 14; i += 1) k.use('brick', ruin).lump(Math.sin(i * 2.7) * 1, 0.05, -0.05 + Math.cos(i * 1.9) * 0.4, 0.05 + (i % 3) * 0.02, 0.035, 0.05, 0.3, i, 1);
  k.use('metal', '#4b4f55'); railing(k, [[-1.5, 0.62], [1.5, 0.62], [1.5, -0.95], [-1.5, -0.95], [-1.5, 0.62]], 0.03, 0.08, 0.14);
  blossoms(k, [[-1.4, 0.76], [1.4, 0.76], [0.55, -1.2], [-0.5, -1.2]], 0.5); for (const [x, z] of [[-1.35, -1.2], [1.35, -1.2]]) tree(k, x, z, 0.62, '#6f9d55', 0.02);
  people(k, 9, 0, 0.77, 2.2, 0.1, 0.04);
};
export const itsukushima: Builder = (k) => {
  k.use('water', '#5b9aa6').lid(soft(4.2, 3.7, 0.6), 0.02);
  for (const [x, z, w, d, h] of [[-0.75, -1.4, 2.2, 0.85, 0.75], [0.8, -1.4, 2, 0.85, 0.95]]) hill(k, x, z, w, d, (px, pz) => 0.01 + h * slopeOff(px, pz, w, d), '#4f7a48'); for (let i = 0; i < 16; i += 1) { const x = (i / 15 - 0.5) * 3.5; tree(k, x * 0.86, -1.3 - (i % 3) * 0.1, 0.36, i % 4 ? '#5d8a4d' : MAPLE[i % 3], 0.18 + (i % 3) * 0.12); }
  // The great gate, standing free on six legs.
  k.at(0, 0, 0.75, 0, 1, (g) => {
    const red = '#dc4a2c'; for (const s of [-1, 1]) { g.use('wood', red).tube([vec(s * 0.62, -0.05, 0), vec(s * 0.6, 0.6, 0), vec(s * 0.56, 1.32, 0)], 0.075, 12).use('stone', '#8b8377').round(s * 0.62, -0.04, 0, 0.1, 0.11, 0.1, 10); for (const z of [-0.3, 0.3]) { g.use('wood', red).tube([vec(s * 0.62, -0.05, z), vec(s * 0.61, 0.72, z * 0.94)], 0.042, 9).use('tile', '#5b5048').block(s * 0.61, 0.72, z * 0.94, 0.15, 0.04, 0.15); } g.use('wood', red).block(s * 0.61, 0.58, 0, 0.05, 0.07, 0.72).block(s * 0.61, 0.26, 0, 0.05, 0.06, 0.72); }
    g.use('wood', red).block(0, 1.0, 0, 1.5, 0.09, 0.09); const line = (low: number, high: number, wide: number): P2[] => { const row = Array.from({ length: 13 }, (_, i) => (i / 12) * 2 - 1); return [...row.map((s): P2 => [s * wide * 0.97, low + 0.13 * Math.abs(s) ** 2.4]), ...row.reverse().map((s): P2 => [s * wide, high + 0.13 * Math.abs(s) ** 2.4])]; };
    g.at(0, 0, 0, 0, 1, (a) => a.slab(line(1.28, 1.4, 0.92), 0.16)).use('thatch', '#6e5a48').slab(line(1.4, 1.47, 0.98), 0.3).use('wood', red).block(0, 1.09, 0, 0.17, 0.2, 0.06).use('plain', TONE.gold).block(0, 1.11, 0.034, 0.12, 0.16, 0.01);
  });
  // The shrine and its long galleries over the water.
  k.use('wood', '#c4553c').block(0, 0.13, -0.75, 3.4, 0.03, 0.26).block(0, 0.13, -0.42, 0.9, 0.03, 0.62); for (let i = 0; i < 16; i += 1) for (const z of [-0.86, -0.64]) { const x = (i / 15 - 0.5) * 3.3; k.use('wood', '#d6472b').round(x, -0.04, z, 0.018, 0.02, 0.5, 6); }
  k.use('thatch', '#75604c').gable(0, 0.44, -0.75, 3.5, 0.14, 0.46, '#f5eee1'); hall(k, 0, -0.95, 1.25, 0.66, { look: 'shrine', h: 0.36, base: 0, y: 0.15, eave: 0.24, steps: false });
  hall(k, -1.3, -0.98, 0.62, 0.42, { look: 'shrine', h: 0.3, base: 0, y: 0.15, eave: 0.18, steps: false }); hall(k, 1.3, -0.98, 0.62, 0.42, { look: 'shrine', h: 0.3, base: 0, y: 0.15, eave: 0.18, steps: false });
  for (const x of [-0.4, 0.4]) { k.use('metal', '#7a6a4a').lathe(x, -0.16, [[0.03, 0.16], [0.012, 0.2], [0.012, 0.3], [0.045, 0.33], [0.045, 0.4], [0.06, 0.41], [0, 0.46]], 8); } for (let i = 0; i < 8; i += 1) lantern(k, (i / 7 - 0.5) * 3.1, 0.38, -0.53, 0.026, '#ffcf7a');
  pagoda(k, 1.32, -1.38, { look: 'shrine', sides: 4, r: 0.24, floors: 5, h: 0.2, shrink: 0.92, eave: 0.14, roof: 0.08, base: 0.05, spire: 'rings', y: 0.42, rails: false });
  k.at(-1.25, 0.03, 0.9, 0.5, 1, (b) => { b.use('wood', '#8a623f').stack([[[[-0.22, 0], [-0.13, -0.05], [0.15, -0.05], [0.26, 0], [0.15, 0.05], [-0.13, 0.05]], 0], [[[-0.26, 0], [-0.15, -0.065], [0.17, -0.065], [0.3, 0], [0.17, 0.065], [-0.15, 0.065]], 0.05]]); people(b, 3, 0, 0, 0.24, 0.03, 0.04); });
  people(k, 8, 0, -0.34, 0.7, 0.4, 0.165);
};
export const peaceArch: Builder = (k) => {
  plot(k, rect(3, 3.4), '#93b06a', 0.03, 'leaves'); k.use('stone', '#d9d3c7').block(0, 0.02, 0.35, 1.5, 0.03, 2.5); k.use('water', '#6fa9bb').block(0, 0.045, -0.72, 0.62, 0.012, 0.9).use('stone', '#bdb6a9'); for (const s of [-1, 1]) k.block(s * 0.33, 0.03, -0.72, 0.045, 0.05, 0.94);
  const saddle = (r: number) => (s: number, t: number): P3 => { const a = Math.PI * s; const z = (t - 0.5) * 0.95; return [Math.cos(a) * r, 0.05 + Math.sin(a) ** 0.9 * r * 1.18 + (z * z) * 0.42 * Math.sin(a), 0.32 - z]; };
  k.use('stone', '#cfcac1').sheet(26, 8, saddle(0.56)).sheet(26, 8, saddle(0.5), undefined, true); for (const t of [0, 1]) k.sheet(26, 1, (s, u) => { const [a, b] = [saddle(0.5)(s, t), saddle(0.56)(s, t)]; return [mix(a[0], b[0], u), mix(a[1], b[1], u), a[2]]; }, undefined, t === 1);
  k.use('stone', '#8f8a84').block(0, 0.05, 0.32, 0.42, 0.13, 0.26); for (let i = 0; i < 9; i += 1) bush(k, (i / 8 - 0.5) * 1.1, 0.95, 0.055, ['#f4f0e8', '#f2c53a', '#e88aa8'][i % 3], 0.05);
  // The flame, held between two hands of stone.
  k.use('stone', '#c4beb4').lathe(0, -1.32, [[0.42, 0.03], [0.4, 0.1], [0.14, 0.14], [0.12, 0.22], [0.28, 0.32], [0.3, 0.35], [0.05, 0.33]], 24).use('lamp', '#ff9a3c').lump(0, 0.42, -1.32, 0.055, 0.12, 0.055, 0.25, 2, 1).use('lamp', '#ffe08a').lump(0.01, 0.4, -1.31, 0.03, 0.07, 0.03, 0.2, 3, 1);
  for (const side of [-1, 1]) for (let i = 0; i < 5; i += 1) tree(k, side * 1.22, 1.4 - i * 0.66, 0.6 + (i % 2) * 0.08, i % 2 ? '#6f9d55' : TONE.blossom, 0.02);
  for (let i = 0; i < 3; i += 1) k.use('plain', ['#f4f0e8', '#f2c53a', '#e88aa8'][i]).at(-0.5 + i * 0.5, 0.85 + (i % 2) * 0.12, 0.9 - i * 0.2, i, 1, (b) => b.ball(0, 0, 0, 0.05, 0.02, 0.022, 7).face([[0, 0.01, 0.02], [0.02, 0.06, 0.12], [-0.04, 0.01, 0.02]]).face([[-0.04, 0.01, 0.02], [0.02, 0.06, 0.12], [0, 0.01, 0.02]]).face([[0, 0.01, -0.02], [-0.04, 0.01, -0.02], [0.02, 0.06, -0.12]]).face([[0.02, 0.06, -0.12], [-0.04, 0.01, -0.02], [0, 0.01, -0.02]]));
  people(k, 11, 0, 1.25, 1.1, 0.5, 0.055);
};
const castleOn = (options: Parameters<typeof keep>[3], ground = '#8fae66', bridge = '#c04a34'): Builder => (k) => {
  plot(k, soft(3.8, 3.5, 0.5), ground, 0.03, 'leaves'); k.use('water', '#5c8f94').stack([[soft(3.5, 3.2, 0.4), 0.02], [soft(3.5, 3.2, 0.4), 0.04]]); k.use('stone', '#a9a094').stack([[rect(2.75, 2.4), -0.1], [rect(2.6, 2.25), 0.26]], 0, -0.25).use('leaves', '#86a85e').block(0, 0.26, -0.25, 2.58, 0.015, 2.22);
  k.at(-0.1, 0.27, -0.45, 0, 1, (a) => keep(a, 0, 0, options)); k.at(0.95, 0.27, -0.3, 0, 1, (a) => keep(a, 0, 0, { ...options, floors: [[0.52, 0.46, 0.26], [0.38, 0.32, 0.22]], stone: 0.12 }));
  k.use('plain', options.wall).block(-0.75, 0.27, 0.78, 1.02, 0.15, 0.06).block(0.78, 0.27, 0.78, 0.95, 0.15, 0.06).use('tile', options.tile).gable(-0.75, 0.42, 0.78, 1.06, 0.06, 0.16).gable(0.78, 0.42, 0.78, 0.99, 0.06, 0.16);
  hall(k, 0, 0.74, 0.56, 0.24, { look: 'jp', h: 0.3, base: 0, walls: 'open', ends: 'gable', steps: false, eave: 0.12, roof: 0.18, y: 0.26 });
  k.use('wood', bridge).sheet(1, 8, (s, t) => [(s - 0.5) * 0.36, mix(0.05, 0.28, t) + 0.08 * Math.sin(t * Math.PI), mix(1.66, 0.84, t)]); for (const side of [-1, 1]) k.tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return vec(side * 0.18, mix(0.05, 0.28, t) + 0.08 * Math.sin(t * Math.PI) + 0.1, mix(1.66, 0.84, t)); }), 0.012, 5);
  blossoms(k, [[-1.1, 0.42], [1.1, 0.45], [-1.05, -1.15], [1.1, -1.15]], 0.56, 0.27); for (const [x, z] of [[-1.05, -0.35], [0.45, -1.2]]) cloudPine(k, x, z, 0.52, 0.27); blossoms(k, [[-1.6, 1.4], [1.6, 1.4]], 0.55); people(k, 9, 0, 0.5, 1.4, 0.25, 0.28);
};
export const blackCastle = castleOn({ floors: [[1.35, 1.05, 0.3], [1.12, 0.86, 0.28], [0.86, 0.66, 0.26], [0.62, 0.48, 0.24]], stone: 0.4, tile: '#4d565e', ridge: '#3b434a', wall: '#6b4f3d', darkTop: false });
export const whiteCastle = castleOn({ floors: [[1.4, 1.1, 0.3], [1.1, 0.86, 0.28], [0.76, 0.6, 0.27]], stone: 0.42, tile: '#a3adb2', ridge: '#8b959b', wall: '#faf7ee' }, '#93b06a', '#8a623f');

/* ---------- Kanazawa, Nagoya, Yokohama and Kobe ---------- */

export const glassRing: Builder = (k) => {
  plot(k, ring(44, 1.75, 0), '#a9c07c', 0.03, 'leaves'); k.use('ground', '#e3dccf').lid(ring(44, 1.32, 0), 0.034);
  k.use('stone', '#eeeae2').round(0, 0.02, 0, 1.2, 1.2, 0.05, 48).use('glass', '#a9ccd8').round(0, 0.07, 0, 1.12, 1.12, 0.3, 48).use('plain', '#f8f7f3').round(0, 0.37, 0, 1.18, 1.18, 0.06, 48); k.use('metal', '#e4e8e9'); around(40, (x, z) => k.block(x * 1.125, 0.07, z * 1.125, 0.012, 0.3, 0.012));
  ([[-0.45, -0.3, 0.44, 0.44, 0.62], [0.3, -0.42, 0.4, 0.36, 0.42], [0.42, 0.28, 0.46, 0.4, 0.54], [-0.3, 0.38, 0.36, 0.34, 0.36]] as const).forEach(([x, z, w, d, h], i) => { if (i === 1) k.use('plain', '#f8f7f3').round(x, 0.4, z, 0.24, 0.24, h, 28).use('glass', '#cfe6ee').round(x, 0.4 + h, z, 0.21, 0.21, 0.02, 28); else k.use('plain', '#f8f7f3').block(x, 0.4, z, w, h, d).use('glass', '#cfe6ee').block(x, 0.4 + h, z, w * 0.84, 0.02, d * 0.84); });
  // The pool you can stand under.
  k.use('stone', '#f1eee7').block(0, 0.41, 0, 0.32, 0.03, 0.24).use('water', '#59c0dc').block(0, 0.425, 0, 0.27, 0.02, 0.19);
  // The pavilion of coloured glass outside.
  for (let i = 0; i < 3; i += 1) k.use('glass', ['#f0447a', '#ffd23a', '#3aa7e8'][i]).at(-0.95, 0.04, 1.28, (i * TAU) / 3, 1, (a) => { cloth(a, 9, 1, (s, t) => { const b = s * 1.7; return [Math.cos(b) * (0.1 + s * 0.2), t * 0.3, Math.sin(b) * (0.1 + s * 0.2)]; }); });
  for (let i = 0; i < 7; i += 1) k.use('metal', '#e8ecee').lathe(0.8 + Math.sin(i * 2) * 0.24, 1.3 + Math.cos(i * 2.7) * 0.12, [[0.01, 0.03], [0.012, 0.12], [0.045, 0.2]], 9);
  around(9, (x, z, _, i) => tree(k, x * 1.56, z * 1.56, 0.42 + (i % 3) * 0.06, i % 3 ? '#6f9d55' : TONE.blossom, 0.02), 2.5); people(k, 14, 0, 1.38, 1.4, 0.25, 0.04);
};
export const drumGate: Builder = (k) => {
  plot(k, rect(3.6, 3), '#d6cec2', 0.04, 'stone');
  // The glass dome behind.
  const dome = (s: number, t: number): P3 => { const a = Math.PI * s; const r = 1.45; return [Math.cos(a) * r, 0.35 + Math.sin(a) * 0.75 * (1 - 0.3 * t), mix(-0.15, -1.35, t)]; };
  k.use('glass', '#8fb2c2').block(0, 0, -0.75, 2.9, 0.36, 1.2); cloth(k.use('glass', '#a9cbd8'), 18, 4, dome); k.use('metal', '#dfe5e7'); for (let i = 0; i <= 5; i += 1) k.tube(Array.from({ length: 19 }, (_, j) => vec(...dome(j / 18, i / 5))), 0.014, 5); for (let j = 0; j <= 18; j += 2) k.beam(vec(...dome(j / 18, 0)), vec(...dome(j / 18, 1)), 0.01); k.use('glass', '#a9cbd8').at(0, 0.35, -0.15, 0, 1, (a) => a.slab(Array.from({ length: 19 }, (_, j): P2 => [Math.cos((j / 18) * Math.PI) * 1.45, Math.sin((j / 18) * Math.PI) * 0.75]), 0.03));
  // Two twisted pillars like the cords of a hand drum, and the lattice roof they carry.
  for (const side of [-1, 1]) { k.use('stone', '#bdb4a6').round(side * 0.72, 0.03, 0.55, 0.3, 0.33, 0.08, 20); for (let i = 0; i < 18; i += 1) for (const way of [-1, 1]) k.use('wood', '#a5623e').tube(Array.from({ length: 9 }, (_, j) => { const t = j / 8; const a = (i / 18) * TAU + way * t * 1.7; const r = 0.27 - 0.115 * Math.sin(t * Math.PI); return vec(side * 0.72 + Math.cos(a) * r, 0.11 + t * 1.12, 0.55 + Math.sin(a) * r); }), 0.012, 4); }
  const roof = (s: number, t: number): P3 => { const x = (s - 0.5) * 2.7; const z = (0.5 - t) * 1.15; return [x, 1.3 + 0.2 * Math.cos((x / 1.35) * Math.PI) * -1 * 0.55 + 0.1 * (z / 0.57) ** 2, 0.55 + z]; };
  k.use('wood', '#a5623e'); for (let i = 0; i <= 18; i += 1) k.tube(Array.from({ length: 7 }, (_, j) => vec(...roof(i / 18, j / 6))), 0.014, 4); for (let i = 0; i <= 8; i += 1) k.tube(Array.from({ length: 19 }, (_, j) => vec(...roof(j / 18, i / 8))), i % 8 ? 0.013 : 0.035, 5); cloth(k.use('wood', '#8a4f31'), 18, 6, (s, t) => { const [x, y, z] = roof(s, t); return [x, y + 0.03, z]; });
  k.use('water', TONE.water).block(-1.3, 0.04, 1.1, 0.7, 0.02, 0.3); for (let i = 0; i < 6; i += 1) k.use('metal', '#eef4f6').lathe(-1.58 + i * 0.11, 1.1, [[0.014, 0.06], [0.008, 0.12 + (i % 2) * 0.06], [0, 0.18 + (i % 2) * 0.06]], 5);
  for (const [x, z] of [[1.3, 0.95], [1.55, 0.35], [-1.55, 0.35]]) tree(k, x, z, 0.46, '#6f9d55', 0.03); people(k, 18, 0, 0.75, 1.9, 1, 0.045);
};
export const samuraiLane: Builder = (k) => {
  plot(k, rect(3.3, 3.5), '#c4b9a8', 0.04, 'stone'); k.use('stone', '#a69e92'); for (let i = 0; i < 13; i += 1) for (let j = 0; j < 3; j += 1) k.block(-0.02 + (j - 1) * 0.2, 0.035, 1.6 - i * 0.267, 0.18, 0.012, 0.235);
  k.use('stone', '#9a9186').block(0.5, 0, 0, 0.05, 0.09, 3.46).block(0.76, 0, 0, 0.05, 0.09, 3.46).use('water', TONE.water).block(0.63, 0.02, 0, 0.22, 0.03, 3.46);
  // Earthen walls under a cap of tiles.
  const wall = (x: number, z: number, long: number, turn: number) => k.at(x, 0.02, z, turn, 1, (a) => { a.use('stone', '#8f877b').block(0, 0, 0, long, 0.12, 0.13).use('ground', '#c79a5c').block(0, 0.12, 0, long, 0.3, 0.1).use('plain', '#e8dcc2').block(0, 0.4, 0, long, 0.035, 0.112).use('tile', '#565d65').gable(0, 0.435, 0, long + 0.03, 0.09, 0.24); });
  wall(-0.42, 0.95, 1.25, Math.PI / 2); wall(-0.42, -0.95, 1.35, Math.PI / 2); wall(0.92, 0.62, 1.2, Math.PI / 2); wall(0.92, -1, 1.2, Math.PI / 2);
  k.at(-0.42, 0.02, 0.03, Math.PI / 2, 1, (g) => { for (const s of [-1, 1]) g.use('wood', '#4a372d').block(s * 0.24, 0, 0, 0.05, 0.5, 0.06); g.use('wood', '#4a372d').block(0, 0.46, 0, 0.62, 0.05, 0.09).use('tile', '#565d65').gable(0, 0.52, 0, 0.74, 0.14, 0.36, '#e8dcc2').use('wood', '#6d4b36').block(0, 0, -0.03, 0.4, 0.42, 0.02); });
  k.use('stone', '#b7ae9f').block(0.63, 0.08, -0.12, 0.36, 0.035, 0.3);
  machiya(k, -1.08, 1.05, 0.95, 0.8, Math.PI / 2, 0.03, '#3e5273', 1.1); machiya(k, -1.1, -0.05, 0.82, 0.78, Math.PI / 2, 0.03, '#a13f3a'); machiya(k, -1.08, -1.12, 0.95, 0.8, Math.PI / 2, 0.03, '#5a7350', 1.1); machiya(k, 1.32, 0.9, 0.9, 0.56, -Math.PI / 2, 0.03, '#6b4a63'); machiya(k, 1.32, -1.05, 0.95, 0.56, -Math.PI / 2, 0.03, '#3e5273', 1.15);
  cloudPine(k, 1.18, -0.1, 0.66, 0.04, -1); cloudPine(k, -0.66, 0.42, 0.62, 0.04); maples(k, [[-0.64, -0.6], [1.45, 0.1]], 0.56, 0.04); for (const z of [1.45, 0.3, -1.4]) stoneLantern(k, 0.4, z, 0.26, 0.04);
  k.use('plain', '#e8c14a').ball(0.36, 0.42, 1.3, 0.05, 0.06, 0.05, 8); people(k, 9, 0, 0, 0.5, 3, 0.05);
};
export const minatoMirai: Builder = (k) => {
  plot(k, rect(4, 2.6), '#cfcac0', 0.04, 'stone'); k.use('water', '#5b9aae').block(0, 0.03, 1.12, 4, 0.02, 0.95);
  // The Landmark Tower, wider at its foot and notched at its corners.
  const notched = (w: number): P2[] => [[-w * 0.36, -w * 0.5], [w * 0.36, -w * 0.5], [w * 0.36, -w * 0.4], [w * 0.5, -w * 0.4], [w * 0.5, w * 0.4], [w * 0.36, w * 0.4], [w * 0.36, w * 0.5], [-w * 0.36, w * 0.5], [-w * 0.36, w * 0.4], [-w * 0.5, w * 0.4], [-w * 0.5, -w * 0.4], [-w * 0.36, -w * 0.4]];
  k.use('windows', '#ddd9d2').stack([[notched(0.86), 0.03], [notched(0.74), 0.7], [notched(0.62), 1.9], [notched(0.58), 2.55]], -1.25, -0.5).use('stone', '#d4d0c9').stack([[notched(0.64), 2.55], [notched(0.64), 2.62], [notched(0.5), 2.66], [notched(0.5), 2.86]], -1.25, -0.5).use('glass', '#7f9fb0').stack([[notched(0.6), 2.44], [notched(0.6), 2.54]], -1.25, -0.5);
  for (let i = 0; i < 3; i += 1) k.use('windows', '#cfcac2').stack([[soft(0.34, 0.5, 0.05), 0.03], [soft(0.32, 0.46, 0.05), 1.75 - i * 0.28], [soft(0.2, 0.34, 0.05), 1.95 - i * 0.28]], -0.52 + i * 0.37, -0.62);
  // The hotel like a sail.
  k.use('windows', '#f3f1ec').at(0.95, 0.03, -0.2, 0, 1, (a) => a.slab([[-0.36, 0], [0.36, 0], ...Array.from({ length: 13 }, (_, i): P2 => { const t = i / 12; return [0.36 - 0.66 * t ** 1.9, 1.42 * Math.sin((t * Math.PI) / 2) ** 0.92]; }), [-0.36, 1.42]], 0.3));
  // The big wheel by the water.
  k.at(1.55, 0.92, 0.32, 0.25, 1, (w) => { for (const z of [-0.06, 0.06]) { w.use('metal', '#f6f3ed').hoop(0, 0, z, 0.72, 0.014, 1, 48).hoop(0, 0, z, 0.56, 0.008, 1, 40); around(16, (x, y) => w.beam(vec(0, 0, z), vec(x * 0.72, y * 0.72, z), 0.007)); } around(20, (x, y, _, i) => w.use('plain', ['#f0447a', '#ffcf3a', '#3aa7e8', '#7b61f0', '#36c78f'][i % 5]).ball(x * 0.78, y * 0.78, 0, 0.042, 0.048, 0.042, 8)); w.use('lamp', '#fff1c8').lean(0, 0, 0.08, [Math.PI / 2, 0, 0], 1, (a) => a.round(0, 0, 0, 0.17, 0.17, 0.02, 24)); w.use('metal', '#e4e8e9'); for (const s of [-1, 1]) for (const z of [-0.12, 0.12]) w.beam(vec(0, 0, z), vec(s * 0.34, -0.9, z * 2), 0.03); });
  k.use('stone', '#b7ae9f').block(0, 0, 0.63, 4, 0.09, 0.05);
  // A tall ship.
  k.at(-0.5, 0.04, 1.08, 0.08, 1, (s) => { s.use('plain', '#fbfaf6').stack([[[[-0.42, 0], [-0.3, -0.07], [0.32, -0.07], [0.54, 0], [0.32, 0.07], [-0.3, 0.07]], 0], [[[-0.48, 0], [-0.34, -0.09], [0.36, -0.09], [0.62, 0], [0.36, 0.09], [-0.34, 0.09]], 0.11]]); s.use('wood', '#a9744a'); [-0.28, -0.04, 0.2, 0.38].forEach((x, i) => { s.round(x, 0.1, 0, 0.008, 0.012, 0.75 - Math.abs(i - 1.5) * 0.08, 6); for (const y of [0.4, 0.56, 0.7]) s.beam(vec(x, y, -0.13), vec(x, y, 0.13), 0.009); cloth(s.use('plain', '#f7f2e6'), 4, 4, (a, b) => [x + 0.05 * Math.sin(a * Math.PI), mix(0.24, 0.68, b), (a - 0.5) * 0.24 * (1 - b * 0.2)]); s.use('wood', '#a9744a'); }); });
  for (const x of [-1.8, -0.8, 0.1, 0.55]) tree(k, x, 0.42, 0.34, '#6f9d55', 0.03); people(k, 12, -0.4, 0.52, 2.6, 0.12, 0.045);
};
export const brickWarehouse: Builder = (k) => {
  plot(k, rect(3.9, 3.1), '#cbbfae', 0.04, 'stone');
  const store = (z: number, long: number, turn: number) => k.at(0, 0.03, z, turn, 1, (a) => {
    a.use('brick', '#a34c36').block(0, 0, 0, long, 0.72, 0.62); for (const y of [0.24, 0.48]) a.use('stone', '#c9b9a2').block(0, y, 0, long + 0.02, 0.022, 0.64); const bays = Math.round(long / 0.3);
    for (const [side, face] of [[1, 0], [-1, Math.PI]]) a.at(0, 0, (side * 0.62) / 2, face, 1, (b) => { for (let i = 0; i < bays; i += 1) { const x = ((i + 0.5) / bays - 0.5) * long * 0.96; for (let f = 0; f < 3; f += 1) b.use('plain', '#4e6b5a').slab(arch(0.115, 0.17, x, 0.04 + f * 0.24, 'round', 4), 0.03).use('lamp', '#ffdca0').slab(arch(0.08, 0.14, x, 0.05 + f * 0.24, 'round', 4), 0.045); if (i % 3 === 1) b.use('metal', '#3b4a44').block(x, 0.25, 0.07, 0.26, 0.015, 0.14).block(x, 0.49, 0.07, 0.26, 0.015, 0.14); } });
    a.use('tile', '#4f5358').gable(0, 0.72, 0, long + 0.06, 0.26, 0.74, '#a34c36'); for (let i = 0; i < 4; i += 1) { const x = (i / 3 - 0.5) * long * 0.8; a.use('brick', '#a34c36').at(x, 0.72, 0.3, 0, 1, (b) => b.slab([[-0.13, 0], [0.13, 0], [0.13, 0.1], [0, 0.24], [-0.13, 0.1]], 0.05)); a.use('metal', '#d9d4c8').round(x + 0.2, 0.92, 0, 0.012, 0.016, 0.24, 6); }
  });
  store(-0.88, 3.2, 0); store(0.42, 2.5, 0);
  for (let i = 0; i < 5; i += 1) stall(k, -1.2 + i * 0.6, 1.08, ['#e2583e', '#f4f0e8', '#3f6f9a', '#d9a23a', '#5a7350'][i], [FRUIT[i], FRUIT[(i + 2) % 6], FRUIT[(i + 4) % 6]], 0, 0.36); lanternString(k, [-1.6, 0.62, 0.92], [1.6, 0.62, 0.92], 16, '#ffd98a', 0.022);
  k.use('metal', '#7a6f66').block(0, 0.045, -0.22, 3.6, 0.01, 0.015).block(0, 0.045, -0.12, 3.6, 0.01, 0.015); for (const [x, z] of [[-1.7, 0.4], [1.7, 0.4], [1.72, -0.9], [-1.78, -0.9]]) tree(k, x, z, 0.46, '#7ba055', 0.03);
  people(k, 18, 0, 0.98, 3, 0.35, 0.045); people(k, 6, 0, -0.22, 2.8, 0.2, 0.045);
};
export const portTower: Builder = (k) => {
  plot(k, soft(2.8, 2.6, 0.3), '#cfcac0', 0.04, 'stone'); k.use('water', '#5b9aae').block(0, 0.03, 1.02, 2.7, 0.02, 0.5); k.use('windows', '#eeeae3').round(0, 0.03, -0.15, 0.82, 0.82, 0.24, 32).use('plain', '#f6f4f0').round(0, 0.27, -0.15, 0.88, 0.88, 0.04, 32);
  const [low, high] = [0.3, 2.95]; const wide = (t: number) => 0.17 + 0.3 * (t - 0.58) ** 2 * (t < 0.58 ? 2.1 : 3.2);
  k.use('metal', '#f0ede8').round(0, low, -0.15, 0.09, 0.09, high - low, 16).use('metal', '#d8402f');
  // Straight pipes that lean both ways and draw the waist by themselves.
  for (let i = 0; i < 20; i += 1) for (const way of [-1, 1]) k.tube(Array.from({ length: 13 }, (_, j) => { const t = j / 12; const a = (i / 20) * TAU + way * t * 1.9; return vec(Math.cos(a) * wide(t), mix(low, high, t), -0.15 + Math.sin(a) * wide(t)); }), 0.0145, 5);
  for (const t of [0.2, 0.4, 0.58, 0.76]) k.tube(Array.from({ length: 28 }, (_, i) => vec(Math.cos((i / 28) * TAU) * wide(t), mix(low, high, t), -0.15 + Math.sin((i / 28) * TAU) * wide(t))), 0.011, 5, true);
  k.use('metal', '#f6f4f0').round(0, 2.62, -0.15, 0.36, 0.31, 0.05, 28).use('glass', '#7f9fb0').round(0, 2.67, -0.15, 0.36, 0.36, 0.24, 28).use('metal', '#d8402f').round(0, 2.91, -0.15, 0.4, 0.39, 0.05, 28).use('metal', '#f6f4f0').round(0, 2.96, -0.15, 0.22, 0.24, 0.08, 20).use('metal', '#d8402f').lathe(0, -0.15, [[0.03, 3.04], [0.012, 3.2], [0.003, 3.6]], 7);
  k.at(0.75, 0.04, 1.02, 0.1, 1, (b) => b.use('plain', '#fbfaf6').stack([[[[-0.3, 0], [-0.2, -0.08], [0.22, -0.08], [0.38, 0], [0.22, 0.08], [-0.2, 0.08]], 0], [[[-0.34, 0], [-0.24, -0.1], [0.26, -0.1], [0.45, 0], [0.26, 0.1], [-0.24, 0.1]], 0.1]]).use('windows', '#f0ede8').block(-0.02, 0.1, 0, 0.36, 0.1, 0.13).use('metal', '#d8402f').round(-0.08, 0.2, 0, 0.03, 0.03, 0.09, 10));
  for (const [x, z] of [[-1.1, 0.4], [1.1, 0.4], [-1.05, -0.85], [1.05, -0.85]]) tree(k, x, z, 0.44, '#6f9d55', 0.03); people(k, 12, 0, 0.62, 1.9, 0.12, 0.045);
};

/* ---------- Nikko, Hakone, the Alps ---------- */

export const yomeimon: Builder = (k) => {
  plot(k, rect(3.5, 3.2), '#cfc6b4', 0.04, 'stone'); k.use('stone', '#b3ab9d').block(0, 0, -0.62, 3.4, 0.36, 1.7); stairs(k, 0, 0.23, 0.95, 0.36, 0.62, 0.02, '#bdb5a7');
  const look: HallLook = { ...LOOKS.gold, pillar: '#f5f0e4', wall: '#f7f2e6', door: '#d3a03a', bracket: '#e4b34c', tile: '#5f6d68', ridge: '#e4b34c', under: '#d5a03a', gable: '#c8433b', horns: '#efbd4c', sweep: 0.2, stuff: 'tile' };
  hall(k, 0, -0.5, 1.15, 0.56, { look, floors: 2, h: 0.5, base: 0.05, eave: 0.3, shrink: 0.98, y: 0.36, rails: true, steps: false });
  for (const turn of [0, Math.PI]) k.at(0, 1.38, -0.5, turn, 1, (a) => a.use('tile', '#5f6d68').sheet(10, 3, (s, t) => { const x = (s - 0.5) * 0.8; return [x, 0.05 + 0.2 * Math.cos((x / 0.4) * 1.5) ** 2, mix(0.6, 0.2, t)]; }).use('wood', '#efbd4c').tube(Array.from({ length: 11 }, (_, i) => { const x = (i / 10 - 0.5) * 0.8; return vec(x, 0.03 + 0.2 * Math.cos((x / 0.4) * 1.5) ** 2, 0.6); }), 0.025, 6));
  // Rows of carved figures and beasts in gold and colours.
  for (let i = 0; i < 13; i += 1) { const x = (i / 12 - 0.5) * 1.1; k.use('metal', ['#efbd4c', '#3f8f7a', '#c8433b', '#3f6fa0'][i % 4]).ball(x, 0.97, -0.17, 0.035, 0.045, 0.035, 7).ball(x, 0.86, -0.19, 0.03, 0.035, 0.03, 7); }
  for (const side of [-1, 1]) { k.use('lattice', '#c9963a').block(side * 1.22, 0.36, -0.52, 1, 0.42, 0.14).use('wood', '#c8433b').block(side * 1.22, 0.4, -0.445, 0.98, 0.05, 0.02).block(side * 1.22, 0.68, -0.445, 0.98, 0.05, 0.02).use('tile', '#5f6d68').gable(side * 1.22, 0.78, -0.52, 1.06, 0.16, 0.44, '#f5f0e4'); stoneLantern(k, side * 0.72, 0.42, 0.42, 0.04); stoneLantern(k, side * 1.15, 0.42, 0.42, 0.04); }
  hall(k, 0, -1.25, 1.5, 0.4, { look, h: 0.4, base: 0.05, y: 0.36, steps: false }); for (const [x, z, h] of [[-1.5, -1.3, 1.9], [1.5, -1.3, 2.1], [-1.55, 0.2, 1.7], [1.55, 0.15, 1.6], [-1.5, 1.25, 1.5], [1.52, 1.25, 1.65]]) fir(k, x, z, h, CEDAR, 0.03);
  torii(k, 0, 1.25, 0.95, 0.9, { tone: '#a59d8f', stuff: 'stone', y: 0.04 }); people(k, 13, 0, 0.95, 0.9, 0.6, 0.05);
};
export const lakeTorii: Builder = (k) => {
  k.use('water', '#5790a8').lid(soft(4, 3.5, 0.6), 0.02); hill(k, 0, -1.25, 3.9, 1.5, (x, z) => 0.03 + 0.5 * slopeOff(x, z, 3.9, 1.5), '#5f8a49'); k.use('stone', '#a9a094').block(0, 0, -0.42, 1.1, 0.12, 0.34);
  k.use('stone', '#8f877b').round(0, -0.05, 0.42, 0.72, 0.8, 0.1, 20); torii(k, 0, 0.42, 1.25, 1.45, { y: 0.03 }); stairs(k, 0, -0.95, 0.55, 0.42, 0.58, 0.06, '#b7ae9f');
  for (let i = 0; i < 5; i += 1) k.use('stone', '#a9a094').block(0, 0.02, -0.18 + i * 0.09, 0.62, 0.05 - i * 0.008, 0.08); torii(k, 0, -0.98, 0.72, 0.66, { y: 0.44 }); hall(k, 0, -1.5, 0.95, 0.4, { look: 'shrine', h: 0.32, base: 0.06, y: 0.36, eave: 0.18, steps: false });
  for (let i = 0; i < 22; i += 1) { const x = (i / 21 - 0.5) * 3.6; if (Math.abs(x) < 0.42) continue; fir(k, x, -0.85 - ((i * 0.37) % 0.75), 0.75 + (i % 4) * 0.16, CEDAR, 0.03 + 0.4 * slopeOff(x, 0.2, 3.9, 1.5)); } maples(k, [[-0.72, -0.62], [0.78, -0.6], [1.6, -0.55], [-1.6, -0.55]], 0.42, 0.06);
  // The lake's pirate ship.
  k.at(-1.25, 0.03, 0.95, 0.35, 1, (s) => { s.use('wood', '#a5342a').stack([[[[-0.32, 0], [-0.22, -0.08], [0.24, -0.08], [0.4, 0], [0.24, 0.08], [-0.22, 0.08]], 0], [[[-0.4, 0], [-0.32, -0.11], [0.28, -0.11], [0.5, 0], [0.28, 0.11], [-0.32, 0.11]], 0.14]]).use('wood', TONE.gold).block(-0.02, 0.1, 0, 0.6, 0.018, 0.225).use('wood', '#a5342a').block(-0.3, 0.14, 0, 0.16, 0.1, 0.2).use('wood', '#6d4931'); [-0.18, 0.06, 0.28].forEach((x) => { s.round(x, 0.13, 0, 0.008, 0.012, 0.6, 6); cloth(s.use('plain', '#f7f2e6'), 4, 3, (a, b) => [x + 0.05 * Math.sin(a * Math.PI), mix(0.3, 0.64, b), (a - 0.5) * 0.26]); s.use('wood', '#6d4931'); }); });
  people(k, 5, 0, -0.42, 0.8, 0.2, 0.12); people(k, 3, 0, 0.12, 0.4, 0.2, 0.06);
};
/** A bare valley of sulphur, with steam from its vents. */
export const smokingValley: Builder = (k) => {
  const height = (x: number, z: number) => { const edge = Math.min(1, slopeOff(x, z, 4.05, 3.65) * 2.2); return edge * (0.15 + 0.95 * Math.max(0, -z * 0.55 + 0.15) + 0.35 * Math.abs(x) ** 1.4 * (z < 0.6 ? 1 : 0.4) + rough(x, z, 6) * 0.07 + rough(x, z, 15) * 0.025) - 0.06; };
  k.use('rock', '#c9b88f'); relief(k, 4, 3.6, height, (y, steep, x, z) => { const n = rough(x, z, 7); if (Math.abs(x) > 1.35 + n * 0.2 || z > 1.25) return '#7f9f5c'; if (n > 0.35) return '#e2cf62'; if (steep > 0.9) return '#a08f78'; return y > 0.7 ? '#b9a78c' : n < -0.3 ? '#8f8478' : '#d6c8a4'; }, 52);
  ([[-0.5, -0.55, 1.1], [0.35, -0.8, 1.35], [0.75, -0.1, 0.8], [-0.15, 0.1, 0.7], [-0.9, -0.05, 0.7]] as const).forEach(([x, z, s], i) => { const y = height(x, z); k.use('water', '#b9d3c4').round(x, y - 0.02, z, 0.11, 0.12, 0.04, 14).use('plain', '#f6f7f6'); for (let j = 0; j < 7; j += 1) { const t = j / 6; k.lump(x + Math.sin(i + t * 3) * 0.09 * t + 0.16 * t * t, y + 0.06 + t * 0.62 * s, z + Math.cos(i * 2 + t * 2) * 0.05, (0.05 + t * 0.1) * s, (0.05 + t * 0.09) * s, (0.05 + t * 0.09) * s, 0.2, i * 7 + j, 1); } });
  k.use('wood', '#7a5840').tube([vec(-1.3, height(-1.3, 1) + 0.03, 1), vec(-0.6, height(-0.6, 0.75) + 0.03, 0.75), vec(0, height(0, 0.45) + 0.03, 0.45), vec(0.5, height(0.5, 0.3) + 0.03, 0.3)], 0.035, 5);
  const y = height(0.95, 0.85); k.use('wood', '#6d4b36').block(0.95, y - 0.08, 0.85, 0.72, 0.32, 0.36).use('tile', '#4f5358').gable(0.95, y + 0.24, 0.85, 0.8, 0.18, 0.5, '#d9ccb4').use('lamp', '#ffdca0').block(0.95, y + 0.02, 1.032, 0.5, 0.14, 0.012); sign(k, 0.95, y + 0.17, 1.05, 0.4, 0.07, '#e2583e'); for (let i = 0; i < 6; i += 1) k.use('plain', '#26242a').ball(0.6 + i * 0.05, y + 0.03, 1.13, 0.02, 0.026, 0.02, 6);
  // The ropeway overhead.
  const [a, b] = [vec(-1.85, 0.95, 0.6), vec(1.85, 1.75, -1.05)]; k.use('metal', '#6a7076').cable(a, b, 0.1, 0.007); for (const x of [-1.85, 1.85]) k.use('metal', '#c3cacd').beam(vec(x, 0, x < 0 ? 0.6 : -1.05), vec(x, x < 0 ? 1 : 1.8, x < 0 ? 0.6 : -1.05), 0.04);
  for (const t of [0.3, 0.66]) { const at = a.clone().lerp(b, t); k.use('metal', '#3a3d44').beam(vec(at.x, at.y - 0.08, at.z), vec(at.x, at.y - 0.18, at.z), 0.01).use('plain', '#d8503c').stack([[soft(0.2, 0.15, 0.04), at.y - 0.38], [soft(0.22, 0.17, 0.04), at.y - 0.18]], at.x, at.z).use('glass', '#7f9fb0').stack([[soft(0.226, 0.176, 0.04), at.y - 0.31], [soft(0.226, 0.176, 0.04), at.y - 0.22]], at.x, at.z); }
  for (const [x, z] of [[-1.55, 0.95], [-1.6, 0.2], [1.6, 0.5], [1.55, 1.2], [-1.2, 1.35], [1.62, -0.25]]) fir(k, x, z, 0.42, CEDAR, height(x, z) - 0.02); people(k, 6, 0.2, 0.95, 0.7, 0.2, height(0.2, 0.95));
};
export const sculpturePark: Builder = (k) => {
  plot(k, soft(3.9, 3.4, 0.6), '#93b06a', 0.03, 'leaves'); hill(k, -0.9, -0.95, 1.9, 1.3, (x, z) => 0.03 + 0.3 * slopeOff(x, z, 1.9, 1.3), '#86a85e'); k.use('ground', '#e3dccf').tube([vec(-1.7, 0.03, 1.1), vec(-0.6, 0.03, 0.75), vec(0.4, 0.03, 0.85), vec(1.1, 0.03, 0.2), vec(1.6, 0.03, -0.9)], 0.1, 4);
  // The tower of stained glass.
  k.use('stone', '#cfc8bc').round(0.95, 0.03, -0.85, 0.42, 0.44, 0.06, 28); const tones = ['#f0447a', '#ffd23a', '#3aa7e8', '#36c78f', '#ff7a3c', '#7b61f0']; for (let f = 0; f < 11; f += 1) for (let i = 0; i < 16; i += 1) k.use('lamp', tones[(i * 5 + f * 3 + ((i * f) % 4)) % 6]).at(0.95, 0.1 + f * 0.13, -0.85, (i / 16) * TAU, 1, (a) => a.block(0, 0, 0.3, 0.107, 0.118, 0.02)); k.use('metal', '#4b4f55'); for (let f = 0; f <= 11; f += 1) k.tube(Array.from({ length: 24 }, (_, i) => vec(0.95 + Math.cos((i / 24) * TAU) * 0.312, 0.095 + f * 0.13, -0.85 + Math.sin((i / 24) * TAU) * 0.312)), 0.011, 4, true); k.use('stone', '#cfc8bc').round(0.95, 1.53, -0.85, 0.36, 0.34, 0.06, 28);
  // A bronze that lies on the lawn, two arms that reach up, balls, a red arch and a giant face.
  k.use('skin', '#5f7a68').at(-0.85, 0.32, -0.85, 0.3, 1, (a) => a.tube([vec(-0.42, 0.08, 0), vec(-0.2, 0.24, 0), vec(0.02, 0.16, 0), vec(0.2, 0.3, 0.02), vec(0.42, 0.06, 0)], (t) => 0.1 - 0.05 * Math.abs(t - 0.45) * 2, 12).tube([vec(-0.2, 0.22, 0), vec(-0.16, 0.42, 0)], (t) => mix(0.06, 0.035, t), 8).ball(-0.15, 0.5, 0, 0.07, 0.09, 0.075, 10).tube([vec(-0.2, 0.26, 0.05), vec(-0.32, 0.12, 0.12), vec(-0.4, 0.02, 0.1)], 0.035, 8));
  k.use('metal', '#d8402f').tube(Array.from({ length: 21 }, (_, i) => { const a = Math.PI * (i / 20); return vec(-0.25 + Math.cos(a) * 0.42, 0.03 + Math.sin(a) * 0.72, 0.18 + Math.sin(a * 2) * 0.16); }), (t) => 0.035 + 0.035 * Math.sin(t * Math.PI), 9);
  k.use('metal', '#dfe5e7').ball(0.25, 0.23, -0.35, 0.2, 0.2, 0.2, 20).ball(0.52, 0.14, -0.12, 0.11, 0.11, 0.11, 16); k.use('stone', '#e6dfd2').at(1.35, 0.03, 0.75, -0.6, 1, (a) => a.ball(0, 0.26, 0, 0.24, 0.32, 0.2, 18).ball(0, 0.25, 0.2, 0.035, 0.07, 0.04, 8).use('stone', '#cbbfae').ball(-0.09, 0.32, 0.165, 0.045, 0.02, 0.02, 7).ball(0.09, 0.32, 0.165, 0.045, 0.02, 0.02, 7).ball(0, 0.12, 0.165, 0.07, 0.02, 0.02, 7));
  k.use('metal', '#f0b53a').at(-1.35, 0.03, 0.35, 0.4, 1, (a) => { for (let i = 0; i < 6; i += 1) a.lean(0, 0.08 + i * 0.14, 0, [0, i * 0.5, 0], 1, (b) => b.block(0, 0, 0, 0.3 - i * 0.03, 0.1, 0.05)); }); k.use('windows', '#ece8e0').block(0.1, 0.03, -1.35, 1.2, 0.3, 0.36).use('plain', '#f6f4f0').block(0.1, 0.33, -1.35, 1.28, 0.04, 0.44);
  for (const [x, z] of [[-1.6, -1.1], [-0.4, -1.3], [1.6, -0.3], [-1.7, -0.3], [1.55, 1.2], [-1.05, 1.3], [0.4, 1.35]]) tree(k, x, z, 0.58, x > 1 ? MAPLE[1] : '#6f9d55', 0.03); people(k, 12, 0, 0.75, 2.4, 0.5, 0.045);
};
/** Farmhouses under steep thatch, like hands put together. */
export const gasshoVillage: Builder = (k) => {
  plot(k, soft(4, 3.5, 0.6), '#8fae5f', 0.03, 'leaves'); for (const [x, z, w, d] of [[-1.05, 1.05, 1.3, 0.75], [0.85, 1.1, 1.5, 0.65], [1.4, -0.25, 0.75, 0.9]]) { k.use('ground', '#8b7a55').block(x, 0.02, z, w, 0.03, d).use('water', '#8dbb9a').block(x, 0.04, z, w - 0.07, 0.018, d - 0.07).use('leaves', '#a5c85a'); for (let i = 0; i < Math.round(w / 0.1); i += 1) for (let j = 0; j < Math.round(d / 0.12); j += 1) k.block(x - w / 2 + 0.08 + i * 0.1, 0.05, z - d / 2 + 0.09 + j * 0.12, 0.022, 0.05, 0.022); }
  const farm = (x: number, z: number, s: number, turn: number) => k.at(x, 0.03, z, turn, s, (a) => {
    a.use('stone', '#a69e92').block(0, 0, 0, 1.02, 0.05, 0.8).use('wood', '#6d4e3a').block(0, 0.05, 0, 0.94, 0.26, 0.7).use('plain', '#e8dcc2').block(-0.25, 0.09, 0.352, 0.26, 0.17, 0.012).use('lattice', '#7a5840').block(0.18, 0.07, 0.354, 0.4, 0.2, 0.014).use('lamp', '#ffd79a').block(0.18, 0.09, 0.349, 0.34, 0.16, 0.014);
    a.use('thatch', '#8d7552').at(0, 0.29, 0, 0, 1, (r) => { for (const side of [1, -1]) { const face = (s1: number, t: number): P3 => [(s1 - 0.5) * (1.14 - 0.05 * t) * side, t * 0.92, side * mix(0.5, 0.02, t ** 0.94)]; r.sheet(6, 8, face).sheet(6, 8, (s1, t) => { const [px, py, pz] = face(s1, t); return [px, py - 0.02, pz - side * 0.06]; }, undefined, true); } r.use('thatch', '#7a6446').block(0, 0.9, 0, 1.14, 0.07, 0.1); for (let i = 0; i < 6; i += 1) r.use('wood', '#5a4636').block((i / 5 - 0.5) * 1, 0.94, 0, 0.03, 0.03, 0.2); for (const side of [-1, 1]) { r.at(side * 0.5, 0, 0, (side * Math.PI) / 2, 1, (g) => { g.use('wood', '#7a5a42').slab([[-0.4, 0], [0.4, 0], [0, 0.82]], 0.02); for (const [px, py, w] of [[-0.15, 0.08, 0.15], [0.15, 0.08, 0.15], [0, 0.36, 0.17]]) g.use('plain', '#f1e8d8').block(px, py, 0.016, w, 0.15, 0.01).use('wood', '#5a4636').block(px, py + 0.07, 0.022, w, 0.012, 0.008).block(px, py, 0.022, 0.012, 0.15, 0.008); }); } });
  });
  farm(-0.95, -0.15, 1, 0.2); farm(0.45, 0.2, 1.05, -0.12); farm(-0.15, -1.05, 0.9, 0.35); farm(1.25, -1.1, 0.88, -0.25); farm(-1.45, -1.15, 0.78, 0.1);
  k.use('ground', '#cbbd9f').tube([vec(-1.85, 0.03, 0.6), vec(-0.6, 0.03, 0.5), vec(-0.2, 0.03, -0.35), vec(0.55, 0.03, -0.6), vec(1.8, 0.03, -0.65)], 0.07, 4); for (const [x, z] of [[-1.75, -0.4], [0.55, -1.5], [1.75, -1.45], [-0.8, -1.55], [-1.8, -1.5]]) fir(k, x, z, 0.85, CEDAR, 0.02); maples(k, [[1.1, 0.55], [-0.35, 0.55], [1.75, 0.45]], 0.42, 0.03); people(k, 6, -0.5, 0.5, 0.9, 0.12, 0.045);
};

/* ---------- Okinawa and Nagasaki ---------- */

export const shuriCastle: Builder = (k) => {
  plot(k, rect(3.7, 3.4), '#e4dac6', 0.04, 'stone'); for (let i = 0; i < 9; i += 1) k.use('stone', i % 2 ? '#b4513f' : '#ece4d4').block((i - 4) * 0.36, 0.035, 0.35, 0.35, 0.012, 1.7);
  // Coral walls that curve like waves.
  k.use('stone', '#cbc0aa'); for (const side of [-1, 1]) k.sheet(1, 14, (s, t) => [side * (1.68 + 0.09 * Math.sin(t * 6)) + (s - 0.5) * 0.16 * side * 0, 0.02 + s * (0.42 + 0.1 * Math.sin(t * 5)), mix(1.6, -1.6, t)], undefined, side > 0).sheet(1, 14, (s, t) => [side * (1.8 + 0.09 * Math.sin(t * 6)), 0.02 + s * (0.42 + 0.1 * Math.sin(t * 5)), mix(1.6, -1.6, t)], undefined, side < 0).sheet(1, 14, (s, t) => [side * (1.68 + 0.12 * s + 0.09 * Math.sin(t * 6)), 0.44 + 0.1 * Math.sin(t * 5), mix(1.6, -1.6, t)], undefined, side < 0);
  hall(k, 0, -0.85, 1.95, 0.85, { look: { ...LOOKS.ryukyu, sweep: 0.18 }, floors: 2, h: 0.5, base: 0.24, eave: 0.26, shrink: 0.93, rails: true, y: 0.03, bays: 7 });
  // The porch, with its curved gable and dragon pillars.
  k.at(0, 0.27, -0.3, 0, 1, (p) => { for (const s of [-1, 1]) { p.use('wood', '#b13a2a').round(s * 0.28, 0, 0.05, 0.026, 0.03, 0.52, 9).use('metal', TONE.gold).tube(Array.from({ length: 16 }, (_, i) => vec(s * 0.28 + Math.cos(i * 0.9) * 0.034, 0.03 + i * 0.03, 0.05 + Math.sin(i * 0.9) * 0.034)), 0.01, 5); p.use('stone', '#d8cfbd').tube([vec(s * 0.42, 0, 0.22), vec(s * 0.42, 0.18, 0.24), vec(s * 0.42, 0.3, 0.2)], (t) => mix(0.045, 0.03, t), 8).ball(s * 0.42, 0.33, 0.23, 0.045, 0.04, 0.06, 8); } p.use('tile', '#a8472f').sheet(14, 3, (s, t) => { const x = (s - 0.5) * 0.95; return [x, 0.56 + 0.2 * Math.cos((x / 0.475) * 1.5) ** 2, mix(0.22, -0.2, t)]; }).use('wood', '#c2543a').at(0, 0.52, 0.18, 0, 1, (a) => a.slab([[-0.45, 0], [0.45, 0], ...Array.from({ length: 13 }, (_, i): P2 => { const x = 0.46 - (i / 12) * 0.92; return [x, 0.04 + 0.2 * Math.cos((x / 0.475) * 1.5) ** 2]; })], 0.05)).use('metal', TONE.gold).block(0, 0.58, 0.215, 0.26, 0.09, 0.012); });
  for (const side of [-1, 1]) hall(k, side * 1.22, 0.15, 1.1, 0.42, { look: side < 0 ? 'ryukyu' : { ...LOOKS.jp, tile: '#a8472f', ridge: '#e8dcc6' }, h: 0.38, base: 0.08, eave: 0.16, turn: side > 0 ? -Math.PI / 2 : Math.PI / 2, y: 0.03 });
  hall(k, 0, 1.38, 1.3, 0.3, { look: 'ryukyu', h: 0.4, base: 0.05, walls: 'open', eave: 0.18, ends: 'half', y: 0.03, steps: false }); people(k, 14, 0, 0.45, 1.5, 1.1, 0.05);
};
/** A villa of the foreign merchants, with verandas all round. */
export const gloverHouse: Builder = (k) => {
  hill(k, 0, 0, 4, 3.6, (x, z) => 0.33 * Math.min(1, slopeOff(x, z, 4, 3.6) * 2.6) - 0.02, '#8fb062', 'leaves', 30); const y = 0.3;
  const villa = (x: number, z: number, w: number, d: number, wall: string, trim: string, floors: number, turn: number) => k.at(x, y - 0.04, z, turn, 1, (a) => {
    a.use('stone', '#b9b0a2').block(0, 0, 0, w + 0.5, 0.08, d + 0.5); const h = 0.34 * floors; a.use('wood', wall).block(0, 0.08, 0, w, h, d); for (let f = 0; f < floors; f += 1) for (const [turnTo, half, long] of [[0, d / 2, w], [Math.PI, d / 2, w], [Math.PI / 2, w / 2, d], [-Math.PI / 2, w / 2, d]] as const) a.at(Math.sin(turnTo) * half, 0.1 + f * 0.34, Math.cos(turnTo) * half, turnTo, 1, (b) => { const count = Math.max(2, Math.round(long / 0.3)); for (let i = 0; i < count; i += 1) { const px = ((i + 0.5) / count - 0.5) * long * 0.9; pane(b, px, 0.02, 0, 0.11, 0.23, trim); b.use('wood', '#4f7a68').block(px - 0.1, 0.02, 0.01, 0.045, 0.24, 0.015).block(px + 0.1, 0.02, 0.01, 0.045, 0.24, 0.015); } });
    for (let f = 0; f < floors; f += 1) { a.use('wood', trim); corners((w + 0.36) / 2, (d + 0.36) / 2, (px, pz) => a.round(px, 0.08 + f * 0.34, pz, 0.018, 0.02, 0.34, 7)); for (const s of [-1, 1]) for (let i = 1; i < 5; i += 1) a.round((i / 5 - 0.5) * (w + 0.36), 0.08 + f * 0.34, (s * (d + 0.36)) / 2, 0.016, 0.018, 0.34, 7); a.block(0, 0.08 + (f + 1) * 0.34 - 0.03, 0, w + 0.42, 0.035, d + 0.42); const edge = rect(w + 0.36, d + 0.36); if (f) railing(a, [...edge, edge[0]], 0.08 + f * 0.34, 0.09, 0.09); }
    a.use('tile', '#6a6a70').hip(0, 0.1 + h, 0, w + 0.52, 0.36, d + 0.52).use('brick', '#a5654e').block(w * 0.25, h + 0.22, 0, 0.09, 0.34, 0.09).block(-w * 0.25, h + 0.22, 0, 0.09, 0.34, 0.09);
  });
  villa(-0.55, -0.35, 1.1, 0.72, '#f1ebdd', '#f8f5ec', 1, 0.15); villa(1.05, -0.8, 0.72, 0.6, '#dfe8e2', '#f8f5ec', 2, -0.3);
  k.use('stone', '#cbc2b2').lathe(0.45, 0.72, [[0.36, y - 0.02], [0.35, y + 0.07], [0.31, y + 0.07], [0.3, y + 0.03]], 26).use('water', TONE.water).lid(ring(26, 0.31, 0), y + 0.05, 0.45, 0.72).use('stone', '#cbc2b2').lathe(0.45, 0.72, [[0.05, y + 0.02], [0.03, y + 0.18], [0.13, y + 0.21], [0.02, y + 0.23], [0.02, y + 0.3], [0, y + 0.33]], 14);
  for (let i = 0; i < 26; i += 1) { const [x, z] = [(((i * 0.618) % 1) - 0.5) * 3.2, 0.35 + ((i * 0.377) % 1) * 1]; if (Math.hypot(x - 0.45, z - 0.72) < 0.5) continue; bush(k, x, z, 0.075 + (i % 3) * 0.02, ['#e2506e', '#f2a51f', '#f4f0e8', '#d86fb0', '#7ba055'][i % 5], y - 0.03 - Math.abs(z - 0.6) * 0.05); }
  for (const [x, z] of [[-1.55, 0.45], [-1.5, -0.85], [0.3, -1.25], [1.65, 0.15]]) tree(k, x, z, 0.6, x > 0 ? '#6f9d55' : TONE.blossom, 0.2); for (const [x, z] of [[-1.35, 1.1], [1.45, 0.95]]) cypress(k, x, z, 0.6, 0.18); people(k, 8, 0.4, 0.68, 1.3, 0.6, y + 0.02);
};
export const doubleArch: Builder = (k) => {
  plot(k, rect(3.6, 3), '#bfb6a6', 0.04, 'stone'); k.use('water', '#5b938f').block(0, 0.02, 0, 3.6, 0.035, 1.35).use('stone', '#9c9488').block(0, 0, -0.72, 3.6, 0.3, 0.1).block(0, 0, 0.72, 3.6, 0.3, 0.1);
  k.at(0, 0.03, 0, Math.PI / 2, 1, (b) => { const top = Array.from({ length: 15 }, (_, i): P2 => [0.86 - (i / 14) * 1.72, 0.27 + 0.24 * Math.sin((i / 14) * Math.PI)]); b.use('stone', '#b3aa9b').slab([[-0.86, 0], [0.86, 0], ...top], 0.42, [arch(0.56, 0.37, -0.32, 0.004), arch(0.56, 0.37, 0.32, 0.004)]); for (const s of [-1, 1]) { b.use('stone', '#c3bbad').tube(top.map(([x, y]) => vec(x, y + 0.09, s * 0.19)), 0.026, 5); top.forEach(([x, y], i) => i % 2 || b.block(x, y, s * 0.19, 0.03, 0.09, 0.03)); for (const x of [-0.32, 0.32]) b.use('stone', '#8f877b').tube(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return vec(x + Math.cos(a) * 0.29, 0.095 + Math.sin(a) * 0.29, s * 0.215); }), 0.022, 5); } });
  for (let i = 0; i < 4; i += 1) for (const side of [-1, 1]) { const x = -1.45 + i * 0.97; if (Math.abs(x) < 0.3) continue; machiya(k, x, side * 1.18, 0.82, 0.52, side > 0 ? Math.PI : 0, 0.04, ['#3e5273', '#a13f3a', '#5a7350', '#6b4a63'][(i + (side > 0 ? 1 : 0)) % 4], 1 + (i % 2) * 0.15); }
  for (const x of [-1.5, -0.95, 0.95, 1.5]) { k.use('leaves', '#8fb062').tube([vec(x, 0.62, -0.78), vec(x + 0.05, 0.85, -0.72), vec(x + 0.1, 0.55, -0.55)], 0.03, 5); streetLamp(k, x + 0.2, 0.78, 0.34, 0.05); } for (let i = 0; i < 6; i += 1) k.use('stone', '#a69e92').lump(-1.1 + i * 0.1, 0.07, 0.35 - i * 0.12, 0.05, 0.03, 0.045, 0.15, i, 1); for (const [x, z] of [[1, 0.2], [0.8, -0.2], [-0.8, 0.15]]) k.use('plain', '#e8623a').ball(x, 0.06, z, 0.045, 0.01, 0.016, 7); people(k, 6, 0, 0, 0.2, 1.1, 0.45); people(k, 8, 0, 0.85, 3, 0.05, 0.05);
};
