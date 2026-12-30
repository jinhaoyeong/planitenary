import { TAU, around, corners, mix, rect, ring, soft, vec, type Builder, type Kit, type P2 } from '../kit';
import { liberty } from './figures';
import { TONE, arcade, arch, awning, box, bush, colonnade, column, cornice, cypress, fir, flag, hill, house, merlons, palm, pane, pediment, people, plot, railing, roundMerlons, slopeOff, stairs, streetLamp, tree, type HouseLook } from './parts';

/** Europe and the Americas: churches, castles, bridges, squares and monuments. */

const turns = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
/** A window of coloured glass under a pointed arch. */
const lancet = (k: Kit, x: number, y: number, z: number, w: number, h: number, tone = '#4d6f93') => k.at(x, y, z, 0, 1, (a) => a.use('stone', '#d8ccb6').slab(arch(w * 1.35, h * 1.1, 0, 0, 'pointed', 5), 0.018).use('glass', tone).slab(arch(w, h, 0, h * 0.02, 'pointed', 5), 0.03).use('stone', '#d8ccb6').block(0, h * 0.02, 0.012, w * 0.09, h * 0.84, 0.014));
/** A small stone spire with crockets on its edges. */
const pinnacle = (k: Kit, x: number, y: number, z: number, h: number, r = h * 0.16) => { k.block(x, y, z, r * 1.7, h * 0.4, r * 1.7).stack([[ring(4, r * 1.35), y + h * 0.4], [ring(4, 0.004), y + h]], x, z); for (let i = 1; i < 4; i += 1) around(4, (cx, cz) => k.block(x + cx * r * (1.2 - i * 0.28), y + h * (0.4 + i * 0.14), z + cz * r * (1.2 - i * 0.28), r * 0.26, r * 0.26, r * 0.26), Math.PI / 4); };
const rose = (k: Kit, x: number, y: number, z: number, r: number) => { k.lean(x, y, z, [Math.PI / 2, 0, 0], 1, (a) => a.use('stone', '#d8ccb6').round(0, 0, 0, r * 1.18, r * 1.18, 0.022, 26).use('glass', '#7a4f86').round(0, 0.01, 0, r, r, 0.02, 26)); k.use('stone', '#e0d5c1').hoop(x, y, z + 0.034, r * 0.42, 0.007, 1, 18); around(10, (cx, cy) => k.beam(vec(x + cx * r * 0.1, y + cy * r * 0.1, z + 0.034), vec(x + cx * r, y + cy * r, z + 0.034), 0.009)); };

interface ChurchOptions { stone?: string; roof?: string; towers?: 'square' | 'spires' | 'one'; h?: number; ground?: string; central?: number }
/** A Gothic church: two towers, a rose window, flying buttresses. */
export const church = ({ stone = '#d5c7ae', roof = '#6c7a85', towers = 'spires', h = 1, ground = '#cfc4b2', central = 0 }: ChurchOptions = {}): Builder => (k) => {
  plot(k, rect(2.7, 3.5), ground, 0.04, 'stone');
  const [nave, wide] = [0.98 * h, 0.68];
  k.use('stone', stone).block(0, 0.04, -0.25, wide, nave, 2.2).use('tile', roof).at(0, nave + 0.04, -0.25, Math.PI / 2, 1, (r) => r.gable(0, 0, 0, 2.22, 0.42, wide + 0.06, stone));
  // Aisles, and buttresses that fly from them to the nave.
  for (const side of [-1, 1]) {
    k.use('stone', stone).block(side * 0.5, 0.04, -0.25, 0.34, nave * 0.5, 2.15).use('tile', roof);
    k.face(side > 0 ? [[0.68, nave * 0.5 + 0.03, 0.83], [0.68, nave * 0.5 + 0.03, -1.33], [0.34, nave * 0.5 + 0.2, -1.33], [0.34, nave * 0.5 + 0.2, 0.83]] : [[-0.68, nave * 0.5 + 0.03, -1.33], [-0.68, nave * 0.5 + 0.03, 0.83], [-0.34, nave * 0.5 + 0.2, 0.83], [-0.34, nave * 0.5 + 0.2, -1.33]]);
    for (let i = 0; i < 6; i += 1) {
      const z = 0.6 - i * 0.36;
      k.use('stone', stone).block(side * 0.77, 0.04, z, 0.13, nave * 0.62, 0.075);
      pinnacle(k, side * 0.77, nave * 0.62 + 0.04, z, 0.24);
      k.tube([vec(side * 0.75, nave * 0.64, z), vec(side * 0.56, nave * 0.8, z), vec(side * 0.34, nave * 0.88, z)], 0.026, 6);
      k.at(side * 0.67, 0.12, z - 0.18, (side * Math.PI) / 2, 1, (a) => lancet(a, 0, 0, 0, 0.1, nave * 0.32));
      k.at(side * 0.34, nave * 0.62, z - 0.18, (side * Math.PI) / 2, 1, (a) => lancet(a, 0, 0, 0, 0.1, nave * 0.3));
    }
  }
  // The choir at the far end.
  k.use('stone', stone).stack([[ring(10, 0.5, 0), 0.04], [ring(10, 0.5, 0), nave * 0.55]], 0, -1.35).stack([[ring(10, 0.34, 0), nave * 0.5], [ring(10, 0.34, 0), nave + 0.02]], 0, -1.35).use('tile', roof).stack([[ring(10, 0.37, 0), nave + 0.02], [ring(10, 0.01, 0), nave + 0.4]], 0, -1.35).stack([[ring(10, 0.53, 0), nave * 0.55], [ring(10, 0.3, 0), nave * 0.7]], 0, -1.35);
  k.use('stone', stone).block(0, 0.04, -0.55, 1.42, nave * 0.96, 0.42).use('tile', roof).gable(0, nave, -0.55, 1.46, 0.36, 0.48, stone);
  for (const side of [-1, 1]) k.at(side * 0.715, nave * 0.62, -0.55, (side * Math.PI) / 2, 1, (a) => rose(a, 0, 0, 0, 0.12));
  // The front.
  const doorway = (x: number, w: number, tall: number, z: number) => { for (let i = 0; i < 3; i += 1) k.at(x, 0.04, z - i * 0.018, 0, 1, (a) => a.use('stone', i % 2 ? '#c3b59b' : '#ded2bd').slab(arch(w * (1 - i * 0.13) * 1.3, tall * (1.12 - i * 0.06), 0, 0, 'pointed', 6), 0.05 + i * 0.03)); k.at(x, 0.04, z + 0.02, 0, 1, (a) => a.use('wood', '#5f3f2c').slab(arch(w * 0.78, tall * 0.82, 0, 0, 'pointed', 6), 0.05)); };
  k.use('stone', stone).block(0, 0.04, 0.92, wide, nave * 1.12, 0.22).slab([[-wide / 2, nave * 1.12], [wide / 2, nave * 1.12], [0, nave * 1.12 + 0.42]], 0.02);
  k.at(0, nave * 1.15, 0.92, 0, 1, (a) => a.use('stone', stone).slab([[-wide / 2, 0], [wide / 2, 0], [0, 0.42]], 0.2));
  rose(k, 0, nave * 0.86, 1.035, 0.19);
  doorway(0, 0.24, 0.42, 1.045);
  const at = towers === 'one' ? [0] : [-0.5, 0.5];
  for (const x of at) {
    const z = towers === 'one' ? 0.98 : 0.9;
    const top = nave * (towers === 'square' ? 1.62 : 1.55);
    k.use('stone', stone).block(x, 0.04, z, 0.4, top, 0.4);
    corners(0.2, 0.2, (cx, cz) => k.use('stone', stone).block(x + cx, 0.04, z + cz, 0.075, top * 1.01, 0.075));
    for (const y of [nave * 0.5, nave * 0.98, top]) { k.use('stone', '#ded2bd'); cornice(k, 0.42, 0.42, y, 0.02, 0.035, x, z); }
    for (const turn of turns) k.at(x, 0, z, turn, 1, (a) => { for (const px of [-0.08, 0.08]) { a.use('plain', '#3a3431').at(px, nave * 1.06, 0.202, 0, 1, (b) => b.slab(arch(0.09, nave * 0.42, 0, 0, 'pointed', 5), 0.014)); } });
    if (towers !== 'one') { doorway(x, 0.15, 0.32, 1.105); lancet(k, x, nave * 0.58, 1.105, 0.11, nave * 0.32); }
    k.use('stone', stone);
    corners(0.17, 0.17, (cx, cz) => pinnacle(k, x + cx, top + 0.05, z + cz, 0.26, 0.036));
    if (towers !== 'square') {
      k.use(roof === '#6c7a85' ? 'stone' : 'tile', roof === '#6c7a85' ? '#cbbda3' : roof).stack([[ring(8, 0.18), top + 0.06], [ring(8, 0.115), top + 0.42], [ring(8, 0.005), top + 1.02]], x, z);
      k.use('metal', TONE.gold).round(x, top + 1, z, 0.005, 0.008, 0.12, 5).block(x, top + 1.07, z, 0.055, 0.01, 0.01);
    }
  }
  if (central) { k.use('stone', stone).stack([[ring(8, 0.15), nave + 0.3], [ring(8, 0.13), nave + 0.62]], 0, -0.55).use('tile', roof).stack([[ring(8, 0.13), nave + 0.62], [ring(8, 0.07), nave + 0.8], [ring(8, 0.004), nave + 0.62 + central]], 0, -0.55); }
  for (const [x, z] of [[-1.12, 1.35], [1.12, 1.35], [-1.12, -1.3], [1.12, -1.3], [1.15, 0.2], [-1.15, 0.2]]) tree(k, x, z, 0.52, '#6c9853', 0.03);
  people(k, 10, 0, 1.45, 1.5, 0.3, 0.045);
};
export const cathedral = church();
export const notreDame = church({ towers: 'square', stone: '#dccfb6', central: 1 });
export const brickCathedral = church({ stone: '#b0654a', roof: '#5d6671', ground: '#d4c6ae' });
export const paleCathedral = church({ stone: '#d9d2c4', roof: '#5d6b75' });
/** A village church: white walls, one tower. */
export const smallChurch: Builder = (k) => {
  plot(k, soft(2.6, 2.7, 0.5), '#a3b978', 0.04);
  k.use('ground', '#dccfb8').block(0, 0, 0.95, 0.4, 0.047, 0.8);
  k.use('plain', '#f5efe4').block(0, 0.04, -0.3, 0.82, 0.62, 1.45).use('tile', '#b5614a').at(0, 0.66, -0.3, Math.PI / 2, 1, (r) => r.gable(0, 0, 0, 1.52, 0.42, 0.94, '#f5efe4'));
  k.use('plain', '#f5efe4').stack([[ring(9, 0.36, 0), 0.04], [ring(9, 0.36, 0), 0.5]], 0, -1.02).use('tile', '#b5614a').stack([[ring(9, 0.4, 0), 0.5], [ring(9, 0.02, 0), 0.76]], 0, -1.02);
  for (const side of [-1, 1]) for (let i = 0; i < 4; i += 1) k.at(side * 0.411, 0.2, 0.2 - i * 0.32, (side * Math.PI) / 2, 1, (a) => a.use('plain', '#e3d8c4').slab(arch(0.13, 0.34), 0.014).use('glass', '#5d7f9a').slab(arch(0.09, 0.29, 0, 0.02), 0.024));
  k.use('plain', '#f5efe4').block(0, 0.04, 0.55, 0.42, 1.25, 0.42).use('stone', '#ddd2bf'); cornice(k, 0.42, 0.42, 1.24, 0.025, 0.05, 0, 0.55); cornice(k, 0.42, 0.42, 0.82, 0.015, 0.03, 0, 0.55);
  for (const turn of turns) k.at(0, 0, 0.55, turn, 1, (a) => { a.use('plain', '#4a3f38').at(0, 0.9, 0.212, 0, 1, (b) => b.slab(arch(0.16, 0.28), 0.012)); a.use('metal', '#a8873f').lathe(0, 0.18, [[0.05, 0.93], [0.03, 1], [0.015, 1.04]], 8); });
  k.use('plain', '#fbf7ee').lean(0, 0.68, 0.765, [Math.PI / 2, 0, 0], 1, (a) => a.round(0, 0, 0, 0.085, 0.085, 0.014, 20)).use('plain', '#3a3431').beam(vec(0, 0.68, 0.785), vec(0, 0.735, 0.785), 0.01).beam(vec(0, 0.68, 0.785), vec(0.04, 0.665, 0.785), 0.01);
  k.use('metal', '#5f8f82').stack([[ring(8, 0.31), 1.3], [ring(8, 0.24), 1.44], [ring(8, 0.17), 1.52], [ring(8, 0.13), 1.72], [ring(8, 0.004), 2.12]], 0, 0.55).use('metal', TONE.gold).round(0, 2.1, 0.55, 0.006, 0.008, 0.14, 5).block(0, 2.18, 0.55, 0.07, 0.012, 0.012);
  k.at(0, 0.04, 0.77, 0, 1, (a) => a.use('stone', '#ddd2bf').slab(arch(0.23, 0.38), 0.03).use('wood', '#7a4b32').slab(arch(0.17, 0.32), 0.045));
  for (const [x, z, h] of [[-0.9, 0.6, 0.6], [0.95, 0.3, 0.66], [0.85, -0.85, 0.56], [-0.9, -0.7, 0.6]]) tree(k, x, z, h, '#6c9853', 0.03);
  k.use('stone', '#c9c0b0'); for (const [x, z] of [[-0.75, 1.05], [-0.95, 1.1], [0.75, 1.05]]) k.at(x, 0.04, z, 0.1, 1, (a) => a.slab(arch(0.07, 0.12), 0.025));
  people(k, 5, 0, 1.1, 0.4, 0.3, 0.05);
};
/** Gaudi's church: honeycombed towers, coloured fruit at their tips. */
export const sagrada: Builder = (k) => {
  plot(k, rect(2.7, 3), '#cfc4b2', 0.04, 'stone');
  const stone = '#cdb18a';
  const tower = (x: number, z: number, r: number, h: number, tip: string) => {
    const at = (t: number) => r * (1 - t ** 2.2 * 0.8);
    k.use('stone', stone).lathe(x, z, Array.from({ length: 13 }, (_, i): [number, number] => [at(i / 12), 0.04 + (i / 12) * h]), 16);
    k.use('plain', '#6a5440');
    for (let i = 3; i < 11; i += 1) around(8, (cx, cz, a) => { const t = i / 12; k.at(x + cx * at(t) * 0.995, 0.04 + t * h, z + cz * at(t) * 0.995, Math.PI / 2 - a, 1, (b) => b.slab([[-0.02, 0], [0.02, 0], [0.02, h * 0.045], [0, h * 0.058], [-0.02, h * 0.045]], 0.012)); }, (i % 2) * 0.39);
    k.use('stone', '#ddc6a2'); around(8, (cx, cz) => k.tube(Array.from({ length: 8 }, (_, i) => vec(x + cx * at(i / 7) * 1.02, 0.04 + (i / 7) * h, z + cz * at(i / 7) * 1.02)), 0.0095, 4), 0.39);
    k.use('plain', tip).lathe(x, z, [[0.02, h + 0.02], [0.04, h + 0.08], [0.018, h + 0.14], [0.05, h + 0.2], [0.03, h + 0.25], [0, h + 0.28]], 8);
  };
  const tips = ['#e2b43f', '#d8583a', '#6fa14f', '#e9e4da'];
  [-0.36, -0.13, 0.13, 0.36].forEach((x, i) => tower(x * 1.35, 0.86, 0.125, i % 3 ? 2.35 : 1.95, tips[i]));
  [-0.36, -0.13, 0.13, 0.36].forEach((x, i) => tower(x * 1.35, -0.98, 0.12, i % 3 ? 2.2 : 1.85, tips[(i + 2) % 4]));
  tower(0, -0.05, 0.23, 3.35, '#f1ede2');
  corners(0.27, 0.27, (x, z, i) => tower(x, -0.05 + z, 0.13, 2.6, tips[i % 4]));
  k.use('metal', '#f3efe4').round(0, 3.55, -0.05, 0.02, 0.02, 0.2, 6).block(0, 3.62, -0.05, 0.13, 0.03, 0.03).block(0, 3.62, -0.05, 0.03, 0.03, 0.13);
  k.use('stone', stone).block(0, 0.04, -0.05, 1, 0.85, 1.75).use('tile', '#a58a66').at(0, 0.89, -0.05, Math.PI / 2, 1, (r) => r.gable(0, 0, 0, 1.75, 0.3, 1.02, stone));
  for (const side of [-1, 1]) for (let i = 0; i < 6; i += 1) k.at(side * 0.505, 0.16, 0.62 - i * 0.28, (side * Math.PI) / 2, 1, (a) => lancet(a, 0, 0, 0, 0.13, 0.55, ['#d8733a', '#4d8fa5', '#7fae58', '#c94f5e'][i % 4]));
  for (const [x, h] of [[-0.33, 0.5], [0, 0.72], [0.33, 0.5]]) k.at(x, 0.04, 0.98, 0, 1, (a) => { a.use('stone', '#e0cba8').slab(arch(0.27, h, 0, 0, 'pointed', 7), 0.1).use('plain', '#4b3a2c').slab(arch(0.17, h * 0.72, 0, 0, 'pointed', 7), 0.12); for (let i = 0; i < 4; i += 1) a.use('rock', '#b99c74').lump(Math.sin(i * 2.1) * 0.05, h * (0.78 + i * 0.05), 0.06, 0.025, 0.035, 0.02, 0.3, i, 1); });
  for (const [x, z] of [[-1.1, 1.2], [-0.6, 1.3], [0.6, 1.3], [1.1, 1.2], [1.12, 0], [-1.12, 0]]) tree(k, x, z, 0.44, '#6c9853', 0.03);
  people(k, 9, 0, 1.25, 1.3, 0.2, 0.045);
};
interface BasilicaOptions { stone?: string; dome?: string; stuff?: 'metal' | 'skin' | 'tile'; tall?: number; ribs?: boolean; wings?: 'towers' | 'domes' | 'arms' | 'none'; columns?: number; hill?: boolean; lantern?: string }
/** A great dome behind a front of columns. */
export const basilica = ({ stone = '#e2d8c6', dome = '#8fa8ad', stuff = 'metal', tall = 1, ribs = true, wings = 'towers', columns = 8, hill: onHill = false, lantern = TONE.gold }: BasilicaOptions = {}): Builder => (k) => {
  let ground = 0.04;
  if (onHill) { k.use('leaves', '#8fae66').stack([[soft(3.3, 3.1, 0.7), -0.12], [soft(2.9, 2.7, 0.6), 0.2], [soft(2.3, 2.2, 0.5), 0.45]], 0, 0, true); stairs(k, 0, 1.12, 0.62, 0.45, 0.6, 0.02, '#e9e1d2'); ground = 0.44; }
  else plot(k, soft(3.1, 3.1, 0.5), '#d3c8b6', 0.04, 'stone');
  k.at(0, ground, -0.15, 0, onHill ? 0.86 : 1, (b) => {
    b.use('stone', stone).block(0, 0, -0.1, 1.05, 0.78, 1.75).block(0, 0, -0.25, 1.75, 0.78, 0.8);
    b.use('stone', '#ece4d5'); cornice(b, 1.05, 1.75, 0.76, 0.05, 0.08, 0, -0.1); cornice(b, 1.75, 0.8, 0.76, 0.05, 0.08, 0, -0.25);
    for (const side of [-1, 1]) for (let i = 0; i < 3; i += 1) b.at(side * 0.527, 0.14, 0.62 - i * 0.24, (side * Math.PI) / 2, 1, (a) => a.use('stone', '#ece4d5').slab(arch(0.12, 0.4), 0.016).use('glass', '#5d7f9a').slab(arch(0.08, 0.35, 0, 0.02), 0.026));
    for (const side of [-1, 1]) for (let i = 0; i < 3; i += 1) b.at(side * 0.877, 0.14, 0.0 - i * 0.24, (side * Math.PI) / 2, 1, (a) => a.use('stone', '#ece4d5').slab(arch(0.12, 0.4), 0.016).use('glass', '#5d7f9a').slab(arch(0.08, 0.35, 0, 0.02), 0.026));
    // The drum, its columns, the dome and the lantern.
    b.use('stone', stone).stack([[rect(0.95, 0.95), 0.8], [rect(0.95, 0.95), 0.9]], 0, -0.25).round(0, 0.9, -0.25, 0.4, 0.4, 0.42 * tall, 32);
    around(16, (x, z, a) => { b.use('stone', '#ece4d5').round(x * 0.45, 0.9, z * 0.45 - 0.25, 0.021, 0.024, 0.36 * tall, 8); b.at(x * 0.401, 0.97, z * 0.401 - 0.25, Math.PI / 2 - a - Math.PI / 16, 1, () => b.use('glass', '#5d7f9a').slab(arch(0.065, 0.22 * tall), 0.02)); });
    const top = 0.9 + 0.36 * tall;
    b.use('stone', '#ece4d5').lathe(0, -0.25, [[0.49, top], [0.51, top + 0.03], [0.51, top + 0.06], [0.43, top + 0.07], [0.42, top + 0.14]], 36);
    b.use(stuff, dome).dome(0, top + 0.13, -0.25, 0.42, 0.5 * tall, 0.12, 36);
    if (ribs) { b.use(stuff, '#dfe5e2'); around(16, (x, z) => b.tube(Array.from({ length: 9 }, (_, i) => { const a = ((i / 8) * Math.PI) / 2; const r = 0.424 * Math.cos(a) + 0.42 * 0.12 * 0.32 * Math.sin((i / 8) * Math.PI) * (1 - i / 8); return vec(x * r, top + 0.13 + 0.505 * tall * (Math.sin(a) + 0.05 * (i / 8) ** 5), z * r - 0.25); }), 0.011, 4)); }
    const crown = top + 0.13 + 0.52 * tall;
    b.use('stone', '#ece4d5').round(0, crown - 0.02, -0.25, 0.085, 0.1, 0.05, 14); around(8, (x, z) => b.round(x * 0.07, crown + 0.02, z * 0.07 - 0.25, 0.011, 0.012, 0.13, 6)); b.use('plain', '#4a4440').round(0, crown + 0.02, -0.25, 0.045, 0.045, 0.13, 10);
    b.use(stuff, dome).dome(0, crown + 0.15, -0.25, 0.085, 0.1, 0.2, 14).use('metal', lantern).ball(0, crown + 0.29, -0.25, 0.022, 0.022, 0.022, 8).round(0, crown + 0.3, -0.25, 0.005, 0.007, 0.11, 5).block(0, crown + 0.36, -0.25, 0.05, 0.01, 0.01);
    // The porch.
    b.use('stone', '#e6ddcd').block(0, 0, 0.92, 1.15, 0.07, 0.42);
    for (let i = 0; i < columns; i += 1) column(b, ((i / (columns - 1)) - 0.5) * 0.98, 1.05, 0.62, 0.034, 0.07, 10);
    b.block(0, 0.69, 0.92, 1.12, 0.09, 0.4); pediment(b, 0, 0.8, 1.02, 1.16, 0.24, 0.24);
    b.use('plain', '#4a3f38'); for (const x of [-0.28, 0, 0.28]) b.block(x, 0.07, 0.785, 0.11, 0.38, 0.02);
    stairs(b, 0, 1.13, 1.2, 0.07, 0.14, 0, '#e6ddcd');
    if (wings === 'towers') for (const side of [-1, 1]) {
      b.use('stone', stone).block(side * 0.68, 0, 0.82, 0.32, 1.02, 0.32).use('stone', '#ece4d5'); cornice(b, 0.32, 0.32, 1, 0.03, 0.05, side * 0.68, 0.82);
      corners(0.1, 0.1, (x, z) => b.round(side * 0.68 + x, 1.05, 0.82 + z, 0.018, 0.02, 0.2, 7)); b.use('plain', '#4a4440').block(side * 0.68, 1.05, 0.82, 0.14, 0.2, 0.14).use('stone', '#ece4d5').block(side * 0.68, 1.25, 0.82, 0.27, 0.035, 0.27).use(stuff, dome).dome(side * 0.68, 1.28, 0.82, 0.115, 0.17, 0.3, 16).use('metal', TONE.gold).round(side * 0.68, 1.46, 0.82, 0.004, 0.012, 0.12, 6);
    }
    if (wings === 'domes') { corners(0.48, 0.42, (x, z) => { b.use('stone', stone).round(x, 0.78, z - 0.25, 0.14, 0.14, 0.24, 16); around(8, (cx, cz) => b.use('plain', '#4a4440').at(x + cx * 0.137, 0.84, z - 0.25 + cz * 0.137, Math.atan2(cx, cz), 1, (a) => a.slab(arch(0.045, 0.13), 0.012))); b.use(stuff, dome).dome(x, 1.02, z - 0.25, 0.15, 0.26, 0.4, 18).use('stone', '#ece4d5').round(x, 1.3, z - 0.25, 0.02, 0.03, 0.07, 8); }); b.use('stone', stone).block(0, 0, -1.2, 0.3, 1.7, 0.3).use(stuff, dome).dome(0, 1.7, -1.2, 0.16, 0.28, 0.4, 14); }
  });
  if (wings === 'arms') {
    // Curved arms of columns round the square.
    for (const side of [-1, 1]) {
      k.use('stone', '#e6ddcd');
      const at = (t: number, r: number): P2 => [side * (0.62 + Math.sin(t * Math.PI * 0.86) * r), 1.02 + (1 - Math.cos(t * Math.PI * 0.86)) * 0.33];
      for (let i = 0; i <= 13; i += 1) for (const r of [0.72, 0.84]) { const [x, z] = at(i / 13, r); k.round(x, 0.04, z, 0.018, 0.021, 0.24, 7); }
      for (let i = 0; i < 13; i += 1) { const [x0, z0] = at(i / 13, 0.78); const [x1, z1] = at((i + 1) / 13, 0.78); k.beam(vec(x0, 0.3, z0), vec(x1, 0.3, z1), 0.19, 0.045); }
    }
    k.use('stone', '#c9b59a').block(0, 0.04, 1.32, 0.1, 0.06, 0.1).stack([[rect(0.055, 0.055), 0.1], [rect(0.038, 0.038), 0.62], [rect(0.004, 0.004), 0.68]], 0, 1.32);
  }
  if (!onHill && wings !== 'arms') for (const [x, z] of [[-1.25, 0.9], [1.25, 0.9], [-1.25, -0.9], [1.25, -0.9], [1.28, 0], [-1.28, 0]]) tree(k, x, z, 0.5, '#6c9853', 0.03);
  if (onHill) for (const [x, z, h] of [[-1.15, 0.8, 0.46], [1.15, 0.8, 0.46], [-1.3, -0.3, 0.44], [1.3, -0.3, 0.44], [0.9, -1.05, 0.4], [-0.9, -1.05, 0.4]]) tree(k, x, z, h, '#6c9853', 0.22);
  people(k, 11, 0, onHill ? 1.42 : 1.38, 1.2, 0.2, 0.045);
};
export const stPeters = basilica({ wings: 'arms', dome: '#93a9ad' });
export const stPauls = basilica({ wings: 'towers', dome: '#a3adab', tall: 1.15, stone: '#dcd5c8' });
export const sacreCoeur = basilica({ wings: 'domes', dome: '#f3eee3', stuff: 'skin', stone: '#f1ebdf', ribs: false, hill: true, columns: 4, lantern: '#cfd3d6' });
export const salute = basilica({ wings: 'domes', dome: '#aab6b8', stone: '#efe8da', columns: 4 });

/** A Greek temple on its rock. */
export const parthenon = (onRock = true): Builder => (k) => {
  let y = 0.05;
  if (onRock) { k.use('rock', '#b5a489').lump(0, 0.02, 0, 1.75, 0.62, 1.4, 0.13, 4, 3); k.use('ground', '#cbb99a').stack([[soft(2.7, 1.95, 0.4), 0.3], [soft(2.6, 1.85, 0.4), 0.56]]); y = 0.56; }
  else plot(k, soft(3.1, 2.5, 0.4), '#a9bd80', 0.05);
  const stone = '#e8dcc3';
  k.use('stone', stone);
  for (let i = 0; i < 3; i += 1) k.block(0, y + i * 0.045, 0, 2.3 - i * 0.07, 0.045, 1.25 - i * 0.07);
  y += 0.135;
  const fluted = (x: number, z: number, h = 0.72) => { k.lathe(x, z, [[0.062, y], [0.058, y + h * 0.4], [0.048, y + h * 0.88], [0.052, y + h * 0.9], [0.072, y + h * 0.95]], 14).block(x, y + h * 0.95, z, 0.155, h * 0.05, 0.155); around(8, (cx, cz) => k.beam(vec(x + cx * 0.058, y + 0.02, z + cz * 0.058), vec(x + cx * 0.047, y + h * 0.88, z + cz * 0.047), 0.007)); };
  for (let i = 0; i < 12; i += 1) for (const side of [-1, 1]) if (!onRock || !(side > 0 && (i === 6 || i === 7))) fluted((i / 11 - 0.5) * 2, side * 0.5, 0.72);
  for (let i = 1; i < 6; i += 1) for (const side of [-1, 1]) fluted(side, (i / 6 - 0.5) * 1);
  k.use('stone', '#ddceb0').block(0, y, 0, 1.45, 0.66, 0.62).use('stone', stone);
  // The beam with its carved panels, and the gables.
  k.block(0, y + 0.72, 0.5, 2.15, 0.075, 0.15).block(0, y + 0.72, -0.5, 2.15, 0.075, 0.15).block(1, y + 0.72, 0, 0.15, 0.075, 1.12).block(-1, y + 0.72, 0, 0.15, 0.075, 1.12);
  k.block(0, y + 0.8, 0.5, 2.15, 0.09, 0.14).block(0, y + 0.8, -0.5, 2.15, 0.09, 0.14).block(1, y + 0.8, 0, 0.14, 0.09, 1.12).block(-1, y + 0.8, 0, 0.14, 0.09, 1.12);
  k.use('stone', '#cdbb98'); for (let i = 0; i < 24; i += 1) for (const side of [-1, 1]) k.block((i / 23 - 0.5) * 2.05, y + 0.805, side * 0.575, 0.035, 0.08, 0.015); for (let i = 0; i < 12; i += 1) for (const side of [-1, 1]) k.block(side * 1.075, y + 0.805, (i / 11 - 0.5) * 1.05, 0.015, 0.08, 0.035);
  k.use('stone', stone);
  for (const side of [-1, 1]) k.at(side * 0.99, y + 0.89, 0, Math.PI / 2, 1, (a) => pediment(a, 0, 0.02, 0, 1.22, 0.26, 0.17));
  if (!onRock) k.use('tile', '#c9b48f').gable(0, y + 0.9, 0, 2.12, 0.25, 1.22);
  if (onRock) {
    k.use('stone', '#d5c4a3'); for (const [x, z, r] of [[-1.15, 0.72, 0.08], [0.2, 0.82, 0.07], [0.55, 0.85, 0.09], [1.2, 0.6, 0.07]]) k.lean(x, 0.6, z, [Math.PI / 2, 0, x * 3], 1, (a) => a.round(0, 0, 0, r * 0.8, r * 0.8, 0.14, 10));
    for (const [x, z] of [[-1.55, 0.6], [1.6, -0.2], [-1.4, -0.75], [1.25, 1.05]]) { cypress(k, x, z, 0.55, 0.12); bush(k, x + 0.16, z + 0.05, 0.1, '#8f9f5c', 0.16); }
    people(k, 8, 0, 0.82, 2, 0.12, 0.57);
  } else { for (const [x, z] of [[-1.35, 0.9], [1.35, 0.9], [-1.35, -0.9], [1.35, -0.9]]) tree(k, x, z, 0.5, '#6c9853', 0.03); people(k, 9, 0, 0.95, 2, 0.2, 0.05); }
};
export const acropolis = parthenon();
export const greekTemple = parthenon(false);
export const pantheon: Builder = (k) => {
  plot(k, soft(2.9, 3.2, 0.3), '#cfc4b2', 0.04, 'stone');
  k.use('brick', '#c49a78').round(0, 0.04, -0.35, 1, 1, 0.86, 44).use('stone', '#ddd0b8').lathe(0, -0.35, [[1.01, 0.42], [1.04, 0.45], [1.01, 0.48]], 44).lathe(0, -0.35, [[1.01, 0.86], [1.06, 0.9], [1.06, 0.95], [0.94, 0.95]], 44);
  k.use('metal', '#a7a79c').lathe(0, -0.35, [[0.94, 0.94], [0.94, 0.99], [0.86, 0.99], [0.86, 1.04], [0.78, 1.04], [0.78, 1.09], [0.7, 1.09], [0.55, 1.2], [0.35, 1.29], [0.16, 1.33], [0.13, 1.33]], 44).use('plain', '#2f2b2a').lid(ring(20, 0.13), 1.325, 0, -0.35);
  k.use('stone', '#ddd0b8').block(0, 0.04, 0.72, 1.32, 0.05, 0.62);
  for (let i = 0; i < 8; i += 1) column(k, (i / 7 - 0.5) * 1.18, 0.96, 0.72, 0.045, 0.09, 12);
  for (const x of [-0.42, 0.42]) for (const z of [0.72, 0.5]) column(k, x, z, 0.72, 0.045, 0.09, 12);
  k.use('stone', '#ddd0b8').block(0, 0.81, 0.7, 1.32, 0.13, 0.66).at(0, 0, 0, 0, 1, (a) => pediment(a, 0, 0.95, 0.72, 1.36, 0.34, 0.62));
  k.use('plain', '#3f3631').block(0, 0.09, 0.42, 0.3, 0.55, 0.04);
  k.use('stone', '#cbbfae').lathe(-0.0, 1.36, [[0.16, 0.04], [0.15, 0.1], [0.04, 0.12], [0.05, 0.2], [0.1, 0.24], [0.1, 0.26]], 16).stack([[rect(0.05, 0.05), 0.24], [rect(0.03, 0.03), 0.62], [rect(0.003, 0.003), 0.67]], 0, 1.36);
  people(k, 11, 0, 1.25, 1.8, 0.4, 0.045);
};
interface FrontOptions { stone?: string; columns?: number; dome?: string | false; flag?: string; wide?: number; roof?: 'flat' | 'gable'; ground?: string; windows?: boolean }
/** A museum or palace with a front of columns and long wings. */
export const greatFront = ({ stone = '#e0d6c5', columns = 8, dome = false, flag: cloth, wide = 3.1, roof = 'flat', ground = '#a9bd80', windows = true }: FrontOptions = {}): Builder => (k) => {
  plot(k, rect(wide + 0.5, 2.5), ground, 0.04);
  k.use('ground', '#dccfb8').block(0, 0, 0.75, wide + 0.45, 0.046, 0.95);
  k.use('stone', stone).block(0, 0.04, -0.35, wide, 0.12, 1.12).block(0, 0.16, -0.35, wide - 0.06, 0.78, 1.05).use('stone', '#ece4d5');
  cornice(k, wide - 0.06, 1.05, 0.92, 0.05, 0.08, 0, -0.35);
  for (let i = 0; i <= Math.round(wide / 0.12); i += 1) for (const z of [0.2, -0.9]) k.round((i / Math.round(wide / 0.12) - 0.5) * (wide - 0.1), 1, z, 0.012, 0.016, 0.08, 6);
  k.block(0, 1.08, 0.2, wide, 0.022, 0.04).block(0, 1.08, -0.9, wide, 0.022, 0.04);
  if (windows) for (const side of [-1, 1]) for (let i = 0; i < 4; i += 1) { const x = side * (0.72 + i * ((wide / 2 - 0.8) / 3.6)); pane(k, x, 0.25, 0.175, 0.095, 0.2, '#ece4d5'); pane(k, x, 0.6, 0.175, 0.095, 0.2, '#ece4d5'); k.use('stone', '#ece4d5'); k.at(x, 0.84, 0.18, 0, 1, (a) => a.slab([[-0.08, 0], [0.08, 0], [0, 0.045]], 0.04)); }
  if (windows) {
    // The back and the ends.
    const many = Math.round((wide - 0.4) / 0.3);
    k.at(0, 0, -0.875, Math.PI, 1, (a) => { for (let i = 0; i < many; i += 1) { const x = ((i + 0.5) / many - 0.5) * (wide - 0.3); pane(a, x, 0.6, 0, 0.095, 0.2, '#ece4d5'); if (i !== Math.floor(many / 2)) pane(a, x, 0.25, 0, 0.095, 0.2, '#ece4d5'); else a.use('plain', '#4a3f38').block(x, 0.16, 0, 0.13, 0.3, 0.02); } });
    for (const side of [-1, 1]) k.at(side * (wide / 2 - 0.03), 0, -0.35, (side * Math.PI) / 2, 1, (a) => { for (const x of [-0.36, -0.12, 0.12, 0.36]) for (const y of [0.25, 0.6]) pane(a, x, y, 0, 0.095, 0.2, '#ece4d5'); });
  }
  // The porch in the middle.
  k.use('stone', stone).block(0, 0.04, 0.3, 1.12, 0.12, 0.42);
  for (let i = 0; i < columns; i += 1) column(k, (i / (columns - 1) - 0.5) * 0.98, 0.42, 0.72, 0.038, 0.16, 12);
  k.use('stone', stone).block(0, 0.88, 0.3, 1.14, 0.1, 0.4); pediment(k, 0, 1, 0.36, 1.18, 0.27, 0.3);
  k.use('plain', '#4a3f38'); for (const x of [-0.24, 0, 0.24]) k.block(x, 0.16, 0.18, 0.12, 0.42, 0.02);
  stairs(k, 0, 0.51, 1.1, 0.12, 0.26, 0.04, '#e6ddcd');
  if (roof === 'gable') k.use('tile', '#8d98a0').hip(0, 1, -0.35, wide - 0.1, 0.22, 1);
  if (dome) { k.use('stone', stone).round(0, 1, -0.35, 0.36, 0.36, 0.22, 28); around(12, (x, z) => k.use('stone', '#ece4d5').round(x * 0.38, 1, z * 0.38 - 0.35, 0.016, 0.018, 0.2, 6)); k.use('stone', '#ece4d5').lathe(0, -0.35, [[0.4, 1.2], [0.42, 1.23], [0.36, 1.26]], 28).use('metal', dome).dome(0, 1.25, -0.35, 0.36, 0.36, 0.05, 28).use('stone', '#ece4d5').round(0, 1.6, -0.35, 0.05, 0.06, 0.1, 10).use('metal', dome).dome(0, 1.7, -0.35, 0.055, 0.07, 0.3, 10); }
  if (cloth) flag(k, 0, dome ? 1.76 : 1.24, dome ? -0.35 : 0.3, 0.42, cloth);
  k.use('stone', '#d3c8b6').round(0, 0.045, 1, 0.24, 0.26, 0.05, 24).use('water', TONE.water).lid(ring(22, 0.21), 0.1, 0, 1).use('stone', '#d3c8b6').lathe(0, 1, [[0.03, 0.09], [0.02, 0.18], [0.09, 0.22], [0.02, 0.24], [0.015, 0.3], [0, 0.34]], 12);
  for (const side of [-1, 1]) { for (let i = 0; i < 3; i += 1) tree(k, side * (0.65 + i * 0.42), 1.05, 0.4, '#6c9853', 0.04); streetLamp(k, side * 0.42, 0.95, 0.32, 0.045); }
  people(k, 10, 0, 0.82, 2, 0.16, 0.05);
};
export const greatMuseum = greatFront({});
export const britishMuseum = greatFront({ columns: 10, stone: '#d8d1c4', roof: 'gable' });
export const domedMuseum = greatFront({ dome: '#84a8a0' });
export const buckingham = greatFront({ stone: '#e3dac8', flag: '#c9444a', columns: 6 });
export const redMuseum = greatFront({ stone: '#d8876c', columns: 4, dome: '#e6d8bf', ground: '#d8c9a6' });

/** The arena of Rome, with its broken outer ring. */
export const colosseum: Builder = (k) => {
  plot(k, ring(40, 1.95, 0, 0.84), '#cfc1a6', 0.04);
  const count = 34;
  const [rx, rz] = [1.5, 1.22];
  const storey = (y: number, h: number, grow: number, from: number, to: number, tone: string) => {
    for (let i = from; i < to; i += 1) {
      const a = (i / count) * TAU;
      const [x, z] = [Math.cos(a) * rx * grow, Math.sin(a) * rz * grow];
      const wide = (TAU / count) * Math.hypot(rx * grow * Math.sin(a), rz * grow * Math.cos(a)) * 1.03;
      const face = Math.atan2(Math.cos(a) / (rx * grow), Math.sin(a) / (rz * grow));
      k.at(x, y, z, face, 1, (b) => b.use('stone', tone).slab(box(0, 0, wide, h), 0.12, [arch(wide * 0.56, h * 0.76, 0, h * 0.02, 'round', 5)]).use('stone', '#ddcaa5').block(wide / 2, 0, 0.06, 0.028, h, 0.03).block(0, h - 0.03, 0.05, wide * 1.02, 0.035, 0.06).use('plain', '#5a4836').block(0, 0.01, -0.075, wide, h * 0.9, 0.012));
    }
  };
  storey(0.04, 0.33, 1, 0, count, '#d0bb93');
  storey(0.37, 0.31, 1, 0, count, '#cdb78f');
  storey(0.68, 0.3, 1, 13, 33, '#d0bb93');
  for (let i = 13; i < 33; i += 1) { const a = (i / count) * TAU; k.at(Math.cos(a) * rx, 0.98, Math.sin(a) * rz, Math.atan2(Math.cos(a) / rx, Math.sin(a) / rz), 1, (b) => b.use('stone', '#c9b38a').block(0, 0, 0, 0.29, 0.27, 0.11).use('plain', '#5a4836').block(0, 0.09, 0.056, 0.05, 0.08, 0.01).use('stone', '#ddcaa5').block(0, 0.24, 0.02, 0.29, 0.03, 0.14)); }
  // The seats go down to the maze under the floor.
  k.use('stone', '#c3ad86').sheet(44, 6, (s, t) => { const a = -s * TAU; const step = Math.floor(t * 6) / 6; const r = mix(0.95, 0.5, t); return [Math.cos(a) * rx * r, mix(0.72, 0.08, step), Math.sin(a) * rz * r]; });
  k.use('ground', '#cbb48c').lid(ring(36, rx * 0.52, 0, rz / rx), 0.06);
  k.use('stone', '#b39b73'); for (let i = -3; i <= 3; i += 1) k.block(0, 0.05, i * 0.12, 1.15 * Math.sqrt(1 - (i / 4.4) ** 2), 0.1, 0.03); for (let i = -4; i <= 4; i += 1) k.block(i * 0.13, 0.05, 0, 0.025, 0.09, 0.7);
  for (const [x, z] of [[-1.72, 0.85], [1.72, 0.85], [-1.78, -0.7]]) cypress(k, x, z, 0.62, 0.03);
  people(k, 10, 0, 1.45, 2.4, 0.12, 0.05);
};
/** A stadium of today, its lights on. */
export const stadium: Builder = (k) => {
  plot(k, ring(44, 1.95, 0, 0.84), '#c7c6bd', 0.04, 'stone');
  const wave = (a: number) => 0.62 + 0.13 * Math.cos(a * 2);
  k.use('plain', '#e9eaea').sheet(56, 3, (s, t) => { const a = s * TAU; const r = mix(0.93, 1.08, Math.sin(t * 1.5)); return [Math.cos(-a) * 1.55 * r, 0.05 + wave(a) * t, Math.sin(-a) * 1.2 * r]; });
  k.use('metal', '#c4cace'); for (let i = 0; i < 40; i += 1) { const a = (i / 40) * TAU; k.tube([vec(Math.cos(a) * 1.47, 0.05, Math.sin(a) * 1.14), vec(Math.cos(a) * 1.66, 0.05 + wave(a) * 0.6, Math.sin(a) * 1.29), vec(Math.cos(a) * 1.69, 0.06 + wave(a), Math.sin(a) * 1.31), vec(Math.cos(a) * 1.1, 0.13 + wave(a), Math.sin(a) * 0.8)], 0.014, 4); }
  k.use('skin', '#f7f7f4').sheet(56, 2, (s, t) => { const a = s * TAU; const r = mix(1.09, 0.72, t); return [Math.cos(-a) * 1.55 * r, 0.06 + wave(a) + 0.07 * Math.sin(t * 2.2), Math.sin(-a) * 1.2 * r]; }).sheet(56, 2, (s, t) => { const a = s * TAU; const r = mix(1.09, 0.72, t); return [Math.cos(-a) * 1.55 * r, 0.05 + wave(a) + 0.07 * Math.sin(t * 2.2), Math.sin(-a) * 1.2 * r]; }, undefined, true);
  for (let i = 0; i < 9; i += 1) k.use('plain', ['#d2527b', '#e6e1d8', '#c24770'][i % 3]).sheet(56, 1, (s, t) => { const a = s * TAU; const r = mix(0.95 - i * 0.052, 0.95 - (i + 1) * 0.052, t); return [Math.cos(-a) * 1.5 * r, 0.52 - i * 0.05, Math.sin(-a) * 1.16 * r]; }).sheet(56, 1, (s, t) => { const a = s * TAU; const r = 0.95 - (i + 1) * 0.052; return [Math.cos(-a) * 1.5 * r, 0.52 - i * 0.05 - (1 - t) * 0 - t * 0.05, Math.sin(-a) * 1.16 * r]; });
  k.use('leaves', '#6fa04c').block(0, 0.055, 0, 1.15, 0.016, 0.74).use('leaves', '#7fb058'); for (let i = 0; i < 4; i += 1) k.block(-0.43 + i * 0.288, 0.072, 0, 0.144, 0.001, 0.74);
  k.use('plain', '#f7f6f0').block(0, 0.074, 0, 0.01, 0.001, 0.7).block(0, 0.074, 0.35, 1.09, 0.001, 0.01).block(0, 0.074, -0.35, 1.09, 0.001, 0.01).block(-0.545, 0.074, 0, 0.01, 0.001, 0.7).block(0.545, 0.074, 0, 0.01, 0.001, 0.7);
  k.lean(0, 0.076, 0, [Math.PI / 2, 0, 0], 1, (a) => a.hoop(0, 0, 0, 0.12, 0.005, 1, 24));
  k.use('screen', '#8fd0e6').block(0, 0.63, -0.86, 0.5, 0.2, 0.03);
  k.use('lamp', '#fff6dc'); around(18, (x, z) => k.block(x * 1.12, 0.71 + 0.13 * Math.cos(Math.atan2(z, x) * 2), z * 0.85, 0.05, 0.02, 0.05));
  for (let i = 0; i < 6; i += 1) flag(k, -0.75 + i * 0.3, 0.04, 1.36, 0.36, ['#d2527b', '#3f6f9a', '#e2b04a'][i % 3]);
  people(k, 12, 0, 1.5, 2.2, 0.14, 0.05);
};
interface ArchOptions { stone?: string; top?: 'plain' | 'chariot' | 'fort' | 'canopy'; w?: number; h?: number; sides?: boolean }
export const triumph = ({ stone = '#ded1b8', top = 'plain', w = 1.7, h = 1.95, sides = false }: ArchOptions = {}): Builder => (k) => {
  plot(k, ring(40, 1.6, 0), '#cfc6b6', 0.04, 'stone');
  k.use('ground', '#a3b978').lathe(0, 0, [[1.6, 0.04], [1.6, 0.05], [1.3, 0.05]], 40);
  const d = w * 0.5;
  const holes = sides ? [arch(w * 0.28, h * 0.5, 0, 0.004), arch(w * 0.15, h * 0.33, -w * 0.31, 0.004), arch(w * 0.15, h * 0.33, w * 0.31, 0.004)] : [arch(w * 0.36, h * 0.62, 0, 0.004)];
  k.at(0, 0.04, 0, 0, 1, (a) => {
    a.use('stone', stone).slab(box(0, 0, w, h * 0.76), d, holes);
    // The smaller vault that crosses it.
    for (const side of [-1, 1]) a.at(side * w * 0.5, 0, 0, Math.PI / 2, 1, (b) => b.use('stone', '#c9bb9f').slab(arch(d * 0.5, h * 0.42), 0.02).use('plain', '#6a5c4a').slab(arch(d * 0.4, h * 0.38), 0.035));
    for (const f of [-1, 1]) for (const side of [-1, 1]) {
      const [x, z] = [side * w * 0.34, f * (d / 2 + 0.025)];
      if (!sides) a.use('stone', '#ece2cd').block(x, h * 0.06, z, w * 0.2, h * 0.3, 0.05).lump(x, h * 0.24, z + f * 0.02, w * 0.06, h * 0.13, 0.05, 0.3, side, 2).lump(x - 0.05, h * 0.18, z + f * 0.02, w * 0.04, h * 0.09, 0.05, 0.3, side + 4, 1).lump(x + 0.06, h * 0.16, z + f * 0.02, w * 0.04, h * 0.08, 0.05, 0.3, side + 7, 1);
      a.use('stone', '#ece2cd').block(x, h * 0.48, z, w * 0.2, h * 0.1, 0.03);
      if (sides) for (const c of [0.2, 0.42]) a.round(side * w * c, 0.06, f * (d / 2 + 0.05), 0.028, 0.032, h * 0.6, 9);
    }
    a.use('stone', '#ece2cd'); cornice(a, w, d, h * 0.62, 0.05, 0.06); cornice(a, w, d, h * 0.76, 0.06, 0.08);
    a.use('stone', stone).block(0, h * 0.8, 0, w * 0.94, h * 0.15, d * 0.92).use('stone', '#ece2cd'); cornice(a, w * 0.94, d * 0.92, h * 0.94, 0.03, 0.05);
    if (top === 'plain') for (let i = 0; i < 12; i += 1) for (const f of [-1, 1]) a.lean((i / 11 - 0.5) * w * 0.84, h * 0.875, f * d * 0.465, [Math.PI / 2, 0, 0], 1, (b) => b.round(0, -0.01, 0, 0.034, 0.034, 0.02, 10));
    if (top === 'chariot') { a.use('metal', '#5f9486'); for (let i = 0; i < 4; i += 1) a.at((i - 1.5) * 0.17, h, 0.1, 0, 1, (b) => { b.lump(0, 0.13, 0, 0.045, 0.06, 0.12, 0.1, i).tube([vec(0, 0.16, 0.1), vec(0, 0.26, 0.15), vec(0, 0.25, 0.2)], 0.024, 6); corners(0.028, 0.08, (x, z) => b.beam(vec(x, 0.1, z), vec(x, 0, z * 1.2), 0.014)); }); a.lathe(0, -0.14, [[0.1, h], [0.06, h + 0.1], [0.05, h + 0.24], [0.03, h + 0.3], [0.035, h + 0.36], [0, h + 0.4]], 10); }
    if (top === 'canopy') { a.use('stone', stone).block(0, h * 0.98, 0, w * 0.55, 0.09, d * 0.7).block(0, h * 0.98 + 0.09, 0, w * 0.36, 0.09, d * 0.5).lathe(0, 0, [[0.2, h + 0.14], [0.12, h + 0.2], [0.18, h + 0.26]], 18); }
  });
  around(10, (x, z, a) => { if (Math.abs(Math.sin(a)) < 0.92) tree(k, x * 1.45, z * 1.45, 0.4, '#6c9853', 0.04); streetLamp(k, x * 1.18, z * 1.18, 0.3, 0.04); }, 0.1);
  people(k, 10, 0, 0.85, 1.7, 0.4, 0.05);
};
export const arcDeTriomphe = triumph();
export const indiaGate = triumph({ stone: '#d6b48c', top: 'canopy', w: 1.35, h: 2.1 });
export const romanArch = triumph({ sides: true, w: 1.6, h: 1.55, stone: '#d8c8a8' });
/** The ruined squares of Rome: a triumphal arch, broken rows of columns, stones on the ground. */
export const forum: Builder = (k) => {
  plot(k, soft(3.6, 2.6, 0.5), '#bdb27f', 0.04);
  k.use('ground', '#cbbd9f').block(0.1, 0, 0.2, 2.9, 0.05, 0.5);
  k.at(-0.95, 0, -0.1, 0, 0.62, (a) => { a.use('stone', '#d8c8a8'); a.at(0, 0.05, 0, 0, 1, (b) => { b.slab(box(0, 0, 1.6, 1.2), 0.8, [arch(0.44, 0.8, 0, 0.004), arch(0.24, 0.52, -0.5, 0.004), arch(0.24, 0.52, 0.5, 0.004)]); cornice(b, 1.6, 0.8, 1.18, 0.06, 0.08); b.block(0, 1.26, 0, 1.5, 0.26, 0.72); for (const x of [-0.72, -0.28, 0.28, 0.72]) for (const f of [-1, 1]) b.round(x, 0.06, f * 0.45, 0.045, 0.05, 1.06, 10); }); });
  k.use('stone', '#e0d3b8').block(0.75, 0.04, -0.65, 1.25, 0.16, 0.62);
  for (let i = 0; i < 6; i += 1) column(k, 0.25 + i * 0.2, -0.42, 0.85, 0.042, 0.2, 12);
  for (const x of [0.25, 1.25]) column(k, x, -0.85, 0.85, 0.042, 0.2, 12);
  k.block(0.75, 1.05, -0.42, 1.14, 0.12, 0.13).block(0.25, 1.05, -0.62, 0.13, 0.12, 0.52);
  for (const [x, z, h] of [[0.5, 0.75, 0.62], [0.75, 0.75, 0.72], [1, 0.75, 0.68], [-0.1, 0.8, 0.28], [-0.4, 0.85, 0.4]]) column(k, x, z, h, 0.04, 0.05, 12);
  k.block(0.75, 0.75, 0.75, 0.62, 0.09, 0.12);
  for (let i = 0; i < 12; i += 1) k.use('stone', i % 2 ? '#d5c6a6' : '#c5b591').block(Math.sin(i * 4.3) * 1.45, 0.04, 0.55 + Math.cos(i * 2.9) * 0.5, 0.12, 0.07, 0.08, i);
  for (const [x, z, h] of [[-1.55, 0.7, 0.8], [1.6, 0.35, 0.85], [-0.35, -0.95, 0.75], [-1.6, -0.85, 0.7]]) cypress(k, x, z, h, 0.03);
  for (const [x, z] of [[1.4, 1], [-1, 0.95], [0.1, 1.05]]) bush(k, x, z, 0.12, '#8f9f5c', 0.04);
  people(k, 10, 0.1, 0.2, 2.6, 0.24, 0.055);
};

/* ---------- Clock towers, castles ---------- */

const dial = (k: Kit, y: number, z: number, r: number, face = '#fbf6e8', rim = '#c99a3a') => { k.lean(0, y, z, [Math.PI / 2, 0, 0], 1, (a) => a.use('metal', rim).round(0, 0, 0, r * 1.14, r * 1.14, 0.014, 28).use('lamp', face).round(0, 0.006, 0, r, r, 0.014, 28)); k.use('plain', '#2e2b2c').beam(vec(0, y, z + 0.024), vec(0, y + r * 0.78, z + 0.024), r * 0.09).beam(vec(0, y, z + 0.024), vec(r * 0.5, y - r * 0.22, z + 0.024), r * 0.11); around(12, (x, py) => k.block(x * r * 0.86, y + py * r * 0.86 - r * 0.035, z + 0.02, r * 0.07, r * 0.07, 0.008)); };
export const bigBen: Builder = (k) => {
  plot(k, rect(3.4, 2.2), '#b9c08e', 0.04);
  k.use('water', '#6b8f94').block(0, 0.02, 0.92, 3.4, 0.03, 0.36).use('stone', '#c4ab7e').block(0, 0, 0.72, 3.4, 0.12, 0.05);
  const stone = '#cfae76';
  // The long house by the river.
  k.use('stone', stone).block(0.5, 0.04, 0.05, 2.1, 0.62, 0.72);
  for (let i = 0; i < 15; i += 1) { const x = -0.48 + i * 0.14; k.use('stone', '#dcc08c').block(x, 0.04, 0.42, 0.03, 0.7, 0.045); pinnacle(k, x, 0.72, 0.42, 0.13, 0.014); if (i < 14) for (const y of [0.12, 0.4]) lancet(k, x + 0.07, y, 0.413, 0.06, 0.2, '#5a6f80'); }
  k.use('tile', '#6d7781').hip(0.5, 0.66, 0.05, 2.14, 0.3, 0.76);
  for (const x of [-0.1, 1.1]) { k.use('stone', stone).stack([[ring(8, 0.1), 0.66], [ring(8, 0.09), 1.15]], x, 0.05).use('stone', '#dcc08c').stack([[ring(8, 0.1), 1.15], [ring(8, 0.004), 1.55]], x, 0.05); }
  // The square tower at the far end.
  k.use('stone', stone).block(1.42, 0.04, 0, 0.46, 1.5, 0.46); for (const turn of turns) k.at(1.42, 0, 0, turn, 1, (a) => { for (const px of [-0.1, 0.1]) for (const y of [0.4, 0.95]) lancet(a, px, y, 0.235, 0.1, 0.42, '#5a6f80'); });
  k.use('stone', '#dcc08c'); corners(0.23, 0.23, (x, z) => { k.stack([[ring(8, 0.055), 0.04], [ring(8, 0.055), 1.62]], 1.42 + x, z); pinnacle(k, 1.42 + x, 1.62, z, 0.3, 0.045); }); flag(k, 1.42, 1.54, 0, 0.55, '#33548f');
  // The clock tower itself.
  k.at(-0.95, 0.04, 0.1, 0, 1, (t) => {
    t.use('stone', stone).block(0, 0, 0, 0.5, 0.2, 0.5).block(0, 0.2, 0, 0.42, 1.62, 0.42);
    for (const turn of turns) t.at(0, 0, 0, turn, 1, (a) => { a.use('stone', '#dcc08c'); for (let i = 0; i < 6; i += 1) a.block((i / 5 - 0.5) * 0.4, 0.2, 0.213, 0.018, 1.62, 0.02); for (let i = 1; i < 6; i += 1) a.block(0, 0.2 + i * 0.3, 0.213, 0.43, 0.022, 0.026); a.use('plain', '#6a5638'); for (let i = 0; i < 5; i += 1) for (let f = 0; f < 5; f += 1) a.block((i / 4 - 0.5) * 0.32, 0.3 + f * 0.3, 0.212, 0.028, 0.16, 0.008); });
    t.use('stone', '#dcc08c').stack([[rect(0.42, 0.42), 1.82], [rect(0.52, 0.52), 1.9], [rect(0.52, 0.52), 2.36], [rect(0.56, 0.56), 2.4], [rect(0.56, 0.56), 2.44]]);
    for (const turn of turns) t.at(0, 0, 0, turn, 1, (a) => { a.use('metal', '#d8b45a').block(0, 1.92, 0.262, 0.44, 0.43, 0.012); dial(a, 2.135, 0.272, 0.175); });
    corners(0.25, 0.25, (x, z) => { t.use('stone', '#dcc08c'); pinnacle(t, x, 2.44, z, 0.24, 0.03); });
    t.use('plain', '#4a4238').block(0, 2.44, 0, 0.36, 0.2, 0.36).use('stone', '#dcc08c'); for (let i = 0; i < 6; i += 1) for (const s of [-1, 1]) t.block((i / 5 - 0.5) * 0.4, 2.44, s * 0.195, 0.03, 0.2, 0.03).block(s * 0.195, 2.44, (i / 5 - 0.5) * 0.4, 0.03, 0.2, 0.03);
    t.use('metal', '#59656c').stack([[rect(0.48, 0.48), 2.64], [rect(0.32, 0.32), 2.92], [rect(0.3, 0.3), 2.94]]).use('metal', '#d8b45a').stack([[rect(0.3, 0.3), 2.94], [rect(0.28, 0.28), 3.04]]).use('metal', '#59656c').stack([[rect(0.33, 0.33), 3.04], [rect(0.1, 0.1), 3.4], [rect(0.01, 0.01), 3.62]]).use('metal', '#d8b45a').round(0, 3.58, 0, 0.005, 0.01, 0.2, 6).ball(0, 3.64, 0, 0.022, 0.022, 0.022, 8);
  });
  for (const x of [-1.5, -0.35, 0.3, 0.9]) tree(k, x, 0.6, 0.3, '#6c9853', 0.04);
  // A red bus.
  k.at(0.35, 0.05, -0.75, Math.PI, 1, (b) => { b.use('plain', '#cf3a33').block(0, 0.025, 0, 0.36, 0.21, 0.12).use('glass', '#5a7286').block(0, 0.06, 0, 0.365, 0.055, 0.124).block(0, 0.15, 0, 0.365, 0.055, 0.124).use('plain', '#2b2c30'); for (const x of [-0.11, 0.11]) for (const z of [-0.055, 0.055]) b.lean(x, 0.025, z, [Math.PI / 2, 0, 0], 1, (w) => w.round(0, -0.01, 0, 0.026, 0.026, 0.02, 12)); });
  people(k, 7, 0.1, 0.55, 2, 0.12, 0.045);
};
/** A brick bell tower on a square, with the domed church beside it. */
export const campanile: Builder = (k) => {
  plot(k, rect(3.3, 2.5), '#d5cab8', 0.05, 'stone');
  k.use('brick', '#b8694c').block(-0.85, 0.05, 0.3, 0.42, 1.75, 0.42).use('stone', '#ece4d5'); cornice(k, 0.42, 0.42, 1.78, 0.03, 0.06, -0.85, 0.3);
  for (const turn of turns) k.at(-0.85, 0, 0.3, turn, 1, (a) => { for (const x of [-0.15, -0.05, 0.05, 0.15]) a.use('brick', '#c67a5a').block(x, 0.1, 0.212, 0.03, 1.62, 0.014); a.use('stone', '#ece4d5'); arcade(a, 0, 1.86, 0.19, 0.42, 0.26, 4, { depth: 0.05 }); });
  k.use('brick', '#b8694c').block(-0.85, 1.86, 0.3, 0.34, 0.26, 0.34).use('stone', '#ece4d5'); cornice(k, 0.42, 0.42, 2.12, 0.03, 0.05, -0.85, 0.3); k.use('brick', '#b8694c').block(-0.85, 2.17, 0.3, 0.38, 0.2, 0.38).use('metal', '#79a894').stack([[rect(0.42, 0.42), 2.37], [rect(0.012, 0.012), 2.95]], -0.85, 0.3).use('metal', TONE.gold).lathe(-0.85, 0.3, [[0.01, 2.93], [0.03, 3], [0.01, 3.1], [0, 3.14]], 8);
  // The church: five domes over five doors.
  k.use('stone', '#ead9bf').block(0.6, 0.05, -0.35, 1.5, 0.62, 1.1);
  for (let i = 0; i < 5; i += 1) k.at(0.02 + i * 0.29, 0.05, 0.21, 0, 1, (a) => { a.use('stone', '#f3e9d8').slab(arch(0.26, 0.42), 0.05).use('metal', '#d8b45a').slab(arch(0.2, 0.37), 0.065).use('plain', '#4a3b30').slab(arch(0.14, 0.25), 0.08); a.use('stone', '#f3e9d8').slab(arch(0.26, 0.24, 0, 0.42), 0.05).use('glass', '#6d8a99').slab(arch(0.18, 0.18, 0, 0.43), 0.065).use('stone', '#f3e9d8'); pinnacle(a, 0, 0.64, 0, 0.17, 0.022); });
  for (const [x, z, r] of [[0.6, -0.35, 0.24], [0.6, 0, 0.19], [0.6, -0.72, 0.18], [0.18, -0.35, 0.18], [1.02, -0.35, 0.18]]) { k.use('stone', '#ead9bf').round(x, 0.66, z, r * 0.95, r * 0.95, 0.09, 20); around(10, (cx, cz) => k.use('plain', '#5a4a3e').at(x + cx * r * 0.945, 0.67, z + cz * r * 0.945, Math.atan2(cx, cz), 1, (a) => a.slab(arch(0.035, 0.065), 0.01))); k.use('metal', '#a9b5b8').dome(x, 0.75, z, r, r * 1.25, 0.15, 22).round(x, 0.74 + r * 1.28, z, 0.03, 0.035, 0.06, 8).dome(x, 0.8 + r * 1.28, z, 0.04, 0.07, 0.6, 10).use('metal', TONE.gold).round(x, 0.88 + r * 1.28, z, 0.003, 0.006, 0.08, 5); }
  // The palace with its arcades.
  k.use('stone', '#f1e7d8'); arcade(k, 0.6, 0.05, 0.92, 1.5, 0.24, 9, { depth: 0.06 }); arcade(k, 0.6, 0.29, 0.92, 1.5, 0.2, 14, { depth: 0.05, kind: 'pointed', open: 0.7 }); k.use('brick', '#e5b79d').block(0.6, 0.49, 0.72, 1.5, 0.27, 0.44); for (let i = 0; i < 6; i += 1) lancet(k, 0 + i * 0.24, 0.54, 0.945, 0.075, 0.16, '#5a6f80'); k.use('stone', '#f1e7d8'); for (let i = 0; i < 16; i += 1) k.stack([[ring(4, 0.03), 0.76], [ring(4, 0.004), 0.84]], -0.12 + i * 0.097, 0.92); k.use('stone', '#f1e7d8').block(0.6, 0.05, 0.62, 1.5, 0.44, 0.24);
  k.use('stone', '#cbbfae'); for (const x of [-1.35, -1.1]) { k.round(x, 0.05, 1, 0.022, 0.026, 0.62, 9).block(x, 0.67, 1, 0.07, 0.03, 0.07).use('metal', '#8d7146').lump(x, 0.74, 1, 0.05, 0.04, 0.025, 0.2, x, 1).use('stone', '#cbbfae'); }
  people(k, 16, -0.55, 0.92, 1.3, 0.4, 0.055);
};
/** The old clock of Prague on its town hall, with the twin spires behind. */
export const townClock: Builder = (k) => {
  plot(k, rect(3.3, 2.5), '#cfc6b6', 0.04, 'stone');
  k.use('stone', '#cbb793').block(-0.55, 0.04, 0.1, 0.55, 1.75, 0.55); for (const turn of turns) k.at(-0.55, 0, 0.1, turn, 1, (a) => { lancet(a, 0, 1.25, 0.277, 0.13, 0.36, '#4a5a66'); a.use('stone', '#ded0b2').block(0, 0.75, 0.277, 0.56, 0.025, 0.02); });
  k.use('stone', '#ded0b2'); cornice(k, 0.55, 0.55, 1.76, 0.04, 0.06, -0.55, 0.1); merlons(k, 0.62, 0.62, 1.82, -0.55, 0.1, 0.07);
  k.use('tile', '#55606b').stack([[rect(0.5, 0.5), 1.84], [rect(0.2, 0.2), 2.3], [rect(0.22, 0.22), 2.34], [rect(0.01, 0.01), 2.8]], -0.55, 0.1); corners(0.26, 0.26, (x, z) => k.use('stone', '#cbb793').stack([[ring(8, 0.055), 1.7], [ring(8, 0.055), 1.95]], -0.55 + x, 0.1 + z).use('tile', '#55606b').stack([[ring(8, 0.07), 1.95], [ring(8, 0.004), 2.25]], -0.55 + x, 0.1 + z));
  k.at(-0.55, 0, 0.385, 0, 1, (a) => { a.use('stone', '#ded0b2').block(0, 0.16, 0, 0.42, 1, 0.05); dial(a, 0.86, 0.03, 0.155, '#2f6fa3', '#d8b45a'); a.use('metal', '#d8b45a').hoop(0.03, 0.89, 0.062, 0.085, 0.009, 1, 22); dial(a, 0.44, 0.03, 0.14, '#e9d39a', '#d8b45a'); a.use('stone', '#ded0b2').slab([[-0.24, 1.16], [0.24, 1.16], [0, 1.36]], 0.08); for (const s of [-0.19, 0.19]) for (const y of [0.35, 0.78]) a.use('plain', s > 0 ? '#a8443a' : '#4b6a8a').lathe(s, 0.05, [[0.022, y], [0.02, y + 0.08], [0.008, y + 0.1], [0.014, y + 0.125], [0, y + 0.14]], 7); });
  const looks: HouseLook[] = [{ wall: '#efcf9a', roof: '#c2603f', gable: 'bell' }, { wall: '#e9a99a', roof: '#c2603f', gable: 'step' }, { wall: '#b9d0b4', roof: '#c2603f', gable: 'front' }, { wall: '#f1e4c6', roof: '#c2603f', gable: 'bell' }];
  looks.forEach((look, i) => house(k, 0.05 + i * 0.44, 0.1, 0.42, 0.55, 3, { ...look, shop: i % 2 ? '#c24a3a' : '#3f7a5a' }, 0, 0.04));
  k.use('stone', '#8f8674').block(0.7, 0.04, -0.72, 0.85, 1.1, 0.4);
  for (const x of [0.38, 1.02]) { k.use('stone', '#8f8674').block(x, 0.04, -0.62, 0.3, 1.75, 0.3).use('tile', '#3f464e').stack([[rect(0.3, 0.3), 1.79], [rect(0.16, 0.16), 2.05], [rect(0.004, 0.004), 2.75]], x, -0.62); corners(0.14, 0.14, (cx, cz) => k.stack([[ring(6, 0.035), 1.8], [ring(6, 0.002), 2.3]], x + cx, -0.62 + cz)); k.use('metal', TONE.gold).ball(x, 2.74, -0.62, 0.022, 0.022, 0.022, 7); }
  house(k, -1.22, 0.1, 0.5, 0.55, 3, { wall: '#f0dcc0', roof: '#c2603f', gable: 'step', shop: '#8a3f5e' }, 0, 0.04);
  for (let i = 0; i < 4; i += 1) { const x = 0.15 + i * 0.36; k.use('plain', ['#c24a3a', '#f2ede2'][i % 2]).lathe(x, 0.85, [[0.13, 0.3], [0.02, 0.37], [0, 0.38]], 8).use('metal', '#8b9095').round(x, 0.04, 0.85, 0.006, 0.006, 0.3, 5).use('wood', '#8a623f').round(x, 0.14, 0.85, 0.055, 0.055, 0.01, 10); }
  people(k, 14, -0.4, 0.85, 1.8, 0.45, 0.045);
};
/** A clock tower of its own in the middle of a square. */
export const clockTower: Builder = (k) => {
  plot(k, rect(2.6, 2.6), '#d3c9b8', 0.05, 'stone');
  k.use('stone', '#c7bba8').block(0, 0.05, 0, 0.92, 0.05, 0.92).block(0, 0.1, 0, 0.76, 0.05, 0.76);
  const stone = '#e2d3b6';
  k.use('stone', stone).block(0, 0.15, 0, 0.56, 0.3, 0.56).block(0, 0.45, 0, 0.42, 0.95, 0.42).block(0, 1.44, 0, 0.5, 0.42, 0.5);
  k.use('stone', '#f1e6d0'); cornice(k, 0.56, 0.56, 0.45, 0.03, 0.05); cornice(k, 0.42, 0.42, 1.4, 0.05, 0.05); cornice(k, 0.5, 0.5, 1.86, 0.04, 0.05);
  for (const turn of turns) k.at(0, 0, 0, turn, 1, (a) => {
    a.use('plain', '#5a3d30').block(0, 0.15, 0.281, 0.14, 0.22, 0.012);
    for (const y of [0.62, 0.98]) a.use('stone', '#f1e6d0').block(0, y - 0.02, 0.212, 0.15, 0.26, 0.012).use('glass', '#5f7788').block(0, y, 0.219, 0.1, 0.21, 0.012);
    for (const x of [-0.19, 0.19]) a.use('stone', '#f1e6d0').block(x, 0.45, 0.205, 0.045, 0.95, 0.03);
    dial(a, 1.65, 0.256, 0.165);
  });
  k.use('tile', '#8c4a3c').hip(0, 1.91, 0, 0.62, 0.36, 0.62).use('metal', '#d8b45a').stack([[ring(8, 0.03), 2.2], [ring(8, 0.012), 2.46]]);
  corners(0.95, 0.95, (x, z) => { tree(k, x, z, 0.34, '#6c9853', 0.05); });
  for (const [x, z] of [[0, 0.92], [0.92, 0], [-0.92, 0]]) k.use('plain', '#8a5a3c').block(x, 0.05, z, x ? 0.08 : 0.34, 0.06, x ? 0.34 : 0.08);
  people(k, 12, 0, 0.75, 1.9, 0.4, 0.05);
};
/** The clock tower on Hong Kong's promenade, with the ferry coming in. */
export const harbourClock: Builder = (k) => {
  plot(k, rect(3.4, 1.7), '#d3c9b8', 0.06, 'stone');
  k.use('water', TONE.water).block(0, 0, 1.15, 3.4, 0.05, 0.7);
  k.at(-0.5, 0.06, -0.1, 0, 1, (t) => {
    t.use('stone', '#d3c3a6').block(0, 0, 0, 0.62, 0.16, 0.62).use('brick', '#b8644c').block(0, 0.16, 0, 0.46, 1.45, 0.46).use('stone', '#ddd0b8'); for (const y of [0.55, 0.95, 1.5]) cornice(t, 0.46, 0.46, y, 0.025, 0.05); corners(0.22, 0.22, (x, z) => t.block(x, 0.16, z, 0.07, 1.45, 0.07));
    for (const turn of turns) t.at(0, 0, 0, turn, 1, (a) => { a.use('plain', '#4a4038').slab(arch(0.12, 0.3, 0, 0.62), 0.47).slab(arch(0.14, 0.3, 0, 0.18), 0.475); dial(a, 1.27, 0.236, 0.125); });
    t.use('stone', '#ddd0b8').block(0, 1.62, 0, 0.5, 0.06, 0.5); around(8, (x, z) => t.round(x * 0.17, 1.68, z * 0.17, 0.022, 0.025, 0.3, 8)); t.use('plain', '#4a4038').round(0, 1.68, 0, 0.1, 0.1, 0.3, 10).use('stone', '#ddd0b8').round(0, 1.98, 0, 0.22, 0.22, 0.04, 20).dome(0, 2.02, 0, 0.19, 0.2).round(0, 2.2, 0, 0.006, 0.02, 0.28, 6);
  });
  for (const x of [-1.35, 0.25, 0.75, 1.25]) palm(k, x, -0.15, 0.68, 0.06);
  k.use('water', '#6bc0d4').block(0.75, 0.06, -0.5, 1.4, 0.012, 0.2); k.use('metal', '#6a7076'); railing(k, [[-1.66, 0.78], [1.66, 0.78]], 0.06, 0.09, 0.13);
  for (let i = 0; i < 5; i += 1) streetLamp(k, -1.4 + i * 0.7, 0.62, 0.36, 0.06);
  k.at(0.35, 0.05, 1.2, 0.05, 1, (b) => { b.use('plain', '#3f7a5a').stack([[soft(0.95, 0.2, 0.1), 0], [soft(1.05, 0.27, 0.13), 0.12]]).use('plain', '#f3efe4').block(0, 0.12, 0, 0.82, 0.09, 0.23).use('glass', '#5a7286').block(0, 0.14, 0, 0.825, 0.045, 0.235).use('plain', '#3f7a5a').block(0, 0.21, 0, 0.9, 0.02, 0.27).use('plain', '#f3efe4').block(0, 0.23, 0, 0.5, 0.08, 0.17).use('plain', '#2b2c30').round(-0.05, 0.31, 0, 0.035, 0.04, 0.11, 10); });
  people(k, 13, 0, 0.45, 2.8, 0.35, 0.06);
};
const drumTower = (k: Kit, x: number, z: number, r: number, h: number, roof: string | false, stone: string, y = 0) => {
  k.use('stone', stone).lathe(x, z, [[r * 1.12, y], [r * 1.02, y + h * 0.12], [r, y + h * 0.86], [r * 1.16, y + h * 0.92], [r * 1.16, y + h]], 20);
  roundMerlons(k, x, z, r * 1.16, y + h, r * 0.24);
  k.use('plain', '#3f3730'); around(5, (cx, cz, a) => { for (const t of [0.35, 0.66]) k.at(x + cx * r * 0.995, y + h * t, z + cz * r * 0.995, Math.PI / 2 - a, 1, (b) => b.slab(arch(r * 0.17, r * 0.44), 0.018)); }, 0.4);
  if (roof) k.use('tile', roof).lathe(x, z, [[r * 1.12, y + h + r * 0.1], [r * 0.6, y + h + r * 1.2], [r * 0.05, y + h + r * 2.35], [0, y + h + r * 2.4]], 20).use('metal', TONE.gold).round(x, y + h + r * 2.35, z, 0.004, 0.008, r * 0.6, 5);
};
/** A castle of round towers on a green hill. */
export const castleHill = (stone = '#cbbfa8', roof: string | false = '#4f6f8c'): Builder => (k) => {
  hill(k, 0, 0, 3.7, 3.1, (x, z) => 0.74 * Math.min(1, slopeOff(x, z, 3.7, 3.1) * 1.75) - 0.1, '#86a663', 'leaves', 26);
  k.at(0, 0.6, -0.05, 0, 1, (c) => {
    const [w, d] = [1.45, 1.1];
    c.use('stone', stone);
    for (const [x, z, long, turn] of [[0, d / 2, w, 0], [0, -d / 2, w, 0], [w / 2, 0, d, Math.PI / 2], [-w / 2, 0, d, Math.PI / 2]]) c.at(x, -0.1, z, turn, 1, (a) => { a.block(0, 0, 0, long, 0.55, 0.12); merlons(a, long, 0.12, 0.55, 0, 0, 0.07); });
    corners(w / 2, d / 2, (x, z) => drumTower(c, x, z, 0.19, 0.95, roof, stone, -0.12));
    // The gate and its bridge.
    for (const x of [-0.19, 0.19]) drumTower(c, x, d / 2 + 0.06, 0.115, 0.82, roof, stone, -0.12);
    c.use('stone', stone).block(0, -0.1, d / 2 + 0.05, 0.28, 0.72, 0.17).use('wood', '#4b3628').at(0, -0.08, d / 2 + 0.14, 0, 1, (a) => a.slab(arch(0.19, 0.36), 0.02)).use('wood', '#8a623f').block(0, -0.09, d / 2 + 0.36, 0.2, 0.03, 0.42);
    // The keep in the middle.
    c.use('stone', '#d6cab3').block(-0.1, -0.1, -0.12, 0.72, 1.08, 0.52); merlons(c, 0.72, 0.52, 0.98, -0.1, -0.12, 0.07); for (let i = 0; i < 3; i += 1) for (const y of [0.18, 0.55]) lancet(c, -0.32 + i * 0.22, y, 0.143, 0.075, 0.22, '#5a6f80');
    if (roof) c.use('tile', roof).hip(-0.1, 0.99, -0.12, 0.62, 0.36, 0.42);
    drumTower(c, 0.34, -0.2, 0.155, 1.72, roof, '#d6cab3', -0.12); drumTower(c, -0.5, -0.3, 0.11, 1.35, roof, '#d6cab3', -0.12);
    flag(c, 0.34, roof ? 1.95 : 1.6, -0.2, 0.36, '#c9444a');
  });
  for (const [x, z, h] of [[-1.35, 0.55, 0.46], [1.35, 0.6, 0.46], [-1.1, 1.05, 0.38], [1.15, 1, 0.38], [-1.45, -0.35, 0.42], [1.5, -0.3, 0.42], [0.6, 1.2, 0.32], [-0.6, -1.2, 0.36], [0.6, -1.22, 0.36]]) (Math.abs(x * 7) % 2 < 1 ? fir : tree)(k, x, z, h, Math.abs(x * 7) % 2 < 1 ? '#4d7a4e' : '#6c9853', 0.6 * slopeOff(x, z, 3.7, 3.1));
  k.use('ground', '#d8cbb2').tube([vec(0, 0.53, 0.95), vec(0.25, 0.34, 1.2), vec(0.05, 0.12, 1.42), vec(-0.2, 0.02, 1.6)], 0.075, 6);
  people(k, 5, 0, 0.92, 0.3, 0.2, 0.54);
};
export const europeanCastle = castleHill();
/** A grey fortress on its crag. */
export const cragCastle: Builder = (k) => {
  k.use('rock', '#8b8379').lump(0, 0.05, 0, 1.75, 0.95, 1.25, 0.2, 7, 3).use('leaves', '#86a663').lump(0.2, 0.02, 0.35, 1.85, 0.42, 1.2, 0.12, 2, 2).lump(-0.4, 0.72, -0.1, 0.9, 0.2, 0.6, 0.1, 9, 2);
  k.at(0, 0.84, -0.05, 0, 1, (c) => {
    const stone = '#a89a86';
    c.use('stone', stone).block(-0.25, 0, 0.28, 1.65, 0.3, 0.12); merlons(c, 1.65, 0.12, 0.3, -0.25, 0.28, 0.07);
    c.use('stone', stone).lathe(0.55, 0.12, [[0.36, -0.2], [0.33, 0.34], [0.36, 0.38], [0.36, 0.42]], 24); roundMerlons(c, 0.55, 0.12, 0.36, 0.42, 0.075);
    for (const [x, z, w, d, h] of [[-0.55, -0.15, 0.62, 0.42, 0.62], [0.02, -0.25, 0.42, 0.42, 0.78], [-0.95, 0.02, 0.3, 0.4, 0.45]]) { c.use('stone', '#b3a590').block(x, -0.1, z, w, h + 0.1, d).use('tile', '#5d6671').gable(x, h, z, w + 0.03, 0.2, d + 0.05, '#b3a590'); for (let i = 0; i < Math.round(w / 0.16); i += 1) for (const y of [0.12, 0.38]) if (y + 0.15 < h) pane(c, x + ((i + 0.5) / Math.round(w / 0.16) - 0.5) * w * 0.9, y, z + d / 2, 0.055, 0.11, '#c9bca6', '#4a5a66'); }
    c.use('stone', stone).block(-0.28, 0, -0.32, 0.24, 1.05, 0.24); merlons(c, 0.27, 0.27, 1.05, -0.28, -0.32, 0.06); flag(c, -0.28, 1.05, -0.32, 0.42, '#33548f');
    c.use('stone', '#b3a590').block(0.95, -0.2, 0.18, 0.32, 0.6, 0.24).use('plain', '#3f3730').at(0.95, -0.18, 0.305, 0, 1, (a) => a.slab(arch(0.14, 0.26), 0.012)).use('stone', '#b3a590'); merlons(c, 0.32, 0.24, 0.4, 0.95, 0.18, 0.06);
  });
  for (const [x, z, h] of [[-1.35, 0.75, 0.4], [-0.8, 1.05, 0.36], [0.3, 1.15, 0.4], [1.2, 0.9, 0.42], [1.55, 0.2, 0.4], [-1.6, 0.1, 0.38]]) tree(k, x, z, h, '#6c9853', 0.12);
  people(k, 5, 0.95, 0.5, 0.4, 0.15, 0.62);
};
/** Prague's castle: a long palace on the hill with the cathedral rising out of it. */
export const palaceHill: Builder = (k) => {
  hill(k, 0, 0, 3.9, 2.9, (x, z) => 0.66 * Math.min(1, slopeOff(x, z, 3.9, 2.9) * 1.8) - 0.1, '#86a663', 'leaves', 26);
  k.at(0, 0.54, 0.05, 0, 1, (c) => {
    c.use('plain', '#f0dcb4').block(0, -0.12, 0.3, 2.5, 0.55, 0.34).use('stone', '#e8dcc4'); cornice(c, 2.5, 0.34, 0.42, 0.03, 0.04, 0, 0.3); c.use('tile', '#c06443').hip(0, 0.45, 0.3, 2.56, 0.2, 0.42);
    for (let i = 0; i < 18; i += 1) for (const y of [0.02, 0.23]) pane(c, -1.16 + i * 0.137, y, 0.47, 0.055, 0.1, '#fbf6ea', '#5a6f80');
    for (const x of [-1.25, 1.25]) { c.use('plain', '#e9cfa2').block(x, -0.12, 0.1, 0.34, 0.6, 0.75).use('tile', '#c06443').at(x, 0.48, 0.1, Math.PI / 2, 1, (g) => g.hip(0, 0, 0, 0.8, 0.2, 0.4)); }
  });
  k.at(0, 0.5, -0.3, 0, 0.5, (a) => church({ stone: '#a89880', roof: '#5d6b75', central: 0.7 })(a as Kit));
  for (const [x, z] of [[-0.9, 0.95], [-0.45, 1.1], [0, 1.12], [0.45, 1.1], [0.9, 0.95]]) { bush(k, x, z, 0.14, '#6c9853', 0.18); k.use('plain', '#efd9ae').block(x + 0.2, 0.05, z + 0.12, 0.2, 0.2, 0.16).use('tile', '#c06443').gable(x + 0.2, 0.25, z + 0.12, 0.23, 0.1, 0.21, '#efd9ae'); }
  for (const [x, z, h] of [[-1.55, 0.35, 0.42], [1.6, 0.4, 0.42], [-1.4, -0.65, 0.4], [1.4, -0.7, 0.4]]) tree(k, x, z, h, '#6c9853', 0.16);
};

/* ---------- Bridges ---------- */

const river = (k: Kit, w = 3.9, d = 1.7) => k.use('water', TONE.water).lid(soft(w, d, 0.3), 0.02);
export const towerBridge: Builder = (k) => {
  river(k);
  for (const side of [-1, 1]) {
    const x = side * 0.62;
    k.use('stone', '#b7a98f').stack([[soft(0.62, 0.92, 0.2), -0.12], [soft(0.56, 0.84, 0.2), 0.36]], x, 0);
    k.use('stone', '#d8caac').block(x, 0.36, 0, 0.42, 1.5, 0.46); corners(0.21, 0.23, (cx, cz) => k.use('stone', '#e4d9bf').stack([[ring(8, 0.06), 0.36], [ring(8, 0.06), 1.98]], x + cx, cz).use('tile', '#66747f').stack([[ring(8, 0.075), 1.98], [ring(8, 0.004), 2.4]], x + cx, cz));
    for (const y of [0.78, 1.18, 1.56, 1.84]) { k.use('stone', '#e4d9bf'); cornice(k, 0.42, 0.46, y, 0.015, 0.03, x, 0); }
    for (const z of [0.236, -0.236]) k.at(x, 0, 0, z > 0 ? 0 : Math.PI, 1, (a) => { for (const px of [-0.08, 0.08]) for (const y of [0.86, 1.24, 1.6]) lancet(a, px, y, 0.236, 0.075, 0.2, '#5a6f80'); });
    k.use('plain', '#4a4038'); for (const s of [-1, 1]) k.at(x + s * 0.213, 0.4, 0, Math.PI / 2, 1, (a) => a.slab(arch(0.26, 0.36, 0, 0, 'pointed', 6), 0.012));
    k.use('tile', '#66747f').stack([[rect(0.42, 0.46), 1.87], [rect(0.18, 0.12), 2.42], [rect(0.18, 0.12), 2.46]], x, 0).use('metal', TONE.gold).round(x, 2.46, 0, 0.004, 0.012, 0.16, 6);
    // The shore towers and the hung spans.
    k.use('stone', '#d8caac').block(side * 1.68, -0.1, 0, 0.24, 0.98, 0.46).use('tile', '#66747f').stack([[rect(0.26, 0.48), 0.88], [rect(0.06, 0.2), 1.08]], side * 1.68, 0);
    k.use('stone', '#c9bca2').block(side * 1.28, 0.33, 0, 0.92, 0.055, 0.38);
    for (const z of [-0.2, 0.2]) { k.use('metal', '#6fa8c4'); const line = (t: number) => vec(mix(side * 0.83, side * 1.6, t), 1.5 - 1.02 * Math.sin((t * Math.PI) / 2) + 0.4 * t ** 5, z); k.tube(Array.from({ length: 11 }, (_, i) => line(i / 10)), 0.027, 6); for (let i = 1; i < 10; i += 1) { const p = line(i / 10); k.beam(vec(p.x, 0.38, z), p, 0.009); } }
  }
  // The walkways high up, and the road that opens.
  for (const z of [-0.12, 0.12]) { k.use('metal', '#6fa8c4').block(0, 1.46, z, 0.84, 0.035, 0.075).block(0, 1.64, z, 0.84, 0.03, 0.075); for (let i = 0; i < 8; i += 1) k.beam(vec(-0.42 + i * 0.105, 1.48, z), vec(-0.42 + (i + 1) * 0.105, 1.65, z), 0.012).beam(vec(-0.42 + (i + 1) * 0.105, 1.48, z), vec(-0.42 + i * 0.105, 1.65, z), 0.012); }
  for (const side of [-1, 1]) k.use('metal', '#6fa8c4').lean(side * 0.38, 0.36, 0, [0, 0, -side * 0.14], 1, (a) => a.block(-side * 0.19, 0, 0, 0.4, 0.035, 0.36).use('ground', '#6b6a6d').block(-side * 0.19, 0.035, 0, 0.4, 0.008, 0.28));
  k.at(-1.25, 0.39, 0.06, 0, 1, (b) => b.use('plain', '#cf3a33').block(0, 0.01, 0, 0.2, 0.12, 0.07).use('glass', '#5a7286').block(0, 0.075, 0, 0.203, 0.03, 0.072));
  k.at(0.1, 0.02, 0.72, 0.1, 1, (b) => b.use('plain', '#f3efe4').stack([[soft(0.42, 0.1, 0.05), 0], [soft(0.48, 0.15, 0.07), 0.055]]).use('glass', '#5a7286').block(0, 0.055, 0, 0.3, 0.045, 0.11).use('plain', '#3f6f9a').block(0, 0.1, 0, 0.33, 0.012, 0.13));
};
/** A bridge hung from two towers. */
export const suspension = (tone = '#c8492f', towers: 'steel' | 'stone' = 'steel'): Builder => (k) => {
  river(k, 4.2, 1.7);
  const at = 0.98;
  const deck = 0.52;
  for (const side of [-1, 1]) {
    const x = side * at;
    k.use('stone', '#b9b0a2').stack([[soft(0.42, 0.72, 0.12), -0.12], [soft(0.36, 0.66, 0.12), 0.2]], x, 0);
    if (towers === 'steel') { for (const z of [-0.22, 0.22]) k.use('metal', tone).stack([[rect(0.13, 0.1), 0.18], [rect(0.1, 0.08), 1.3], [rect(0.075, 0.065), 2.25]], x, z).block(x, 2.25, z, 0.1, 0.04, 0.09); for (const [y, h] of [[0.98, 0.12], [1.4, 0.11], [1.8, 0.1], [2.13, 0.1]]) k.block(x, y, 0, 0.065, h, 0.44); for (const y of [0.24, 0.6]) k.beam(vec(x, y, -0.22), vec(x, y + 0.3, 0.22), 0.028).beam(vec(x, y, 0.22), vec(x, y + 0.3, -0.22), 0.028); }
    else { k.at(x, 0.18, 0, Math.PI / 2, 1, (a) => a.use('stone', '#c4a98a').slab([[-0.33, 0], [0.33, 0], [0.29, 1.75], [-0.29, 1.75]], 0.2, [arch(0.2, 1, -0.14, 0.38, 'pointed', 6), arch(0.2, 1, 0.14, 0.38, 'pointed', 6)])); k.use('stone', '#d3bb9d'); cornice(k, 0.2, 0.58, 1.92, 0.04, 0.09, x, 0); }
    k.use('stone', '#b9b0a2').block(side * 1.98, -0.1, 0, 0.2, 0.62, 0.62);
  }
  const top = towers === 'steel' ? 2.27 : 1.98;
  k.use('metal', towers === 'steel' ? tone : '#8f969b').block(0, deck - 0.05, 0, 4, 0.05, 0.46);
  k.use('ground', '#6b6a6d').block(0, deck, 0, 4, 0.012, 0.36).use('plain', '#f3efe4'); for (let i = 0; i < 26; i += 1) k.block(-1.95 + i * 0.156, deck + 0.012, 0, 0.07, 0.002, 0.01);
  for (const z of [-0.23, 0.23]) {
    k.use('metal', towers === 'steel' ? tone : '#8f969b');
    for (let i = 0; i < 40; i += 1) { const [a, b] = [-2 + i * 0.1, -2 + (i + 1) * 0.1]; k.beam(vec(a, i % 2 ? deck - 0.05 : deck - 0.14, z), vec(b, i % 2 ? deck - 0.14 : deck - 0.05, z), 0.011); }
    k.block(0, deck - 0.15, z, 4, 0.018, 0.018).block(0, deck + 0.05, z, 4, 0.01, 0.01);
    const main = (t: number) => vec(mix(-at, at, t), deck + 0.14 + (top - deck - 0.14) * (2 * t - 1) ** 2, z);
    k.tube(Array.from({ length: 25 }, (_, i) => main(i / 24)), 0.02, 6);
    for (let i = 1; i < 24; i += 1) { const p = main(i / 24); k.beam(vec(p.x, deck, z), p, 0.0075); if (towers === 'stone' && (i < 9 || i > 15)) k.beam(vec(i < 12 ? -at : at, top, z), vec(p.x, deck, z), 0.006); }
    for (const side of [-1, 1]) { const far = (t: number) => vec(side * mix(at, 2, t), mix(top, deck, t) - 0.16 * Math.sin(t * Math.PI), z); k.tube(Array.from({ length: 10 }, (_, i) => far(i / 9)), 0.02, 6); for (let i = 1; i < 9; i += 1) { const p = far(i / 9); k.beam(vec(p.x, deck, z), p, 0.0075); } }
  }
  for (const [x, z, tint] of [[-1.4, 0.08, '#e9e4da'], [-0.3, -0.08, '#3f6f9a'], [0.35, 0.08, '#e2b04a'], [1.5, -0.08, '#d2527b']] as const) k.use('plain', tint).block(x, deck + 0.02, z, 0.13, 0.035, 0.06).use('glass', '#3d4c58').block(x, deck + 0.055, z, 0.07, 0.028, 0.052);
  k.at(0.4, 0.02, 0.6, 0.2, 1, (b) => b.use('plain', '#f7f4ec').stack([[soft(0.26, 0.06, 0.03), 0], [soft(0.32, 0.1, 0.045), 0.045]]).sheet(1, 5, (s, t) => [mix(-0.02, 0.13 * (1 - t), s), 0.06 + t * 0.4, 0.02 * Math.sin(s * 3)]).sheet(1, 5, (s, t) => [mix(-0.02, 0.13 * (1 - t), s), 0.06 + t * 0.4, 0.02 * Math.sin(s * 3) - 0.002], undefined, true));
};
export const goldenGate = suspension();
export const brooklyn = suspension('#8f969b', 'stone');
export const bosphorus = suspension('#aeb8be');
/** The steel arch over Sydney's harbour. */
export const steelArch: Builder = (k) => {
  river(k, 4.2, 1.7);
  const steel = '#77838c';
  const deck = 0.55;
  const low = (t: number) => 0.18 + 1.2 * Math.sin(t * Math.PI) ** 0.86;
  const high = (t: number) => 0.68 + 0.98 * Math.sin(t * Math.PI) ** 0.9;
  const x = (t: number) => mix(-1.42, 1.42, t);
  for (const z of [-0.21, 0.21]) {
    k.use('metal', steel);
    const n = 24;
    k.tube(Array.from({ length: n + 1 }, (_, i) => vec(x(i / n), low(i / n), z)), 0.026, 6).tube(Array.from({ length: n + 1 }, (_, i) => vec(x(i / n), high(i / n), z)), 0.024, 6);
    for (let i = 0; i <= n; i += 1) { const t = i / n; k.beam(vec(x(t), low(t), z), vec(x(t), high(t), z), 0.013); if (i < n) k.beam(vec(x(t), i < n / 2 ? high(t) : low(t), z), vec(x((i + 1) / n), i < n / 2 ? low((i + 1) / n) : high((i + 1) / n), z), 0.011); if (low(t) > deck) k.beam(vec(x(t), deck, z), vec(x(t), low(t), z), 0.009); }
  }
  k.use('metal', steel); for (let i = 1; i < 24; i += 1) { const t = i / 24; k.beam(vec(x(t), high(t), -0.21), vec(x(t), high(t), 0.21), 0.012); if (low(t) > deck + 0.2) k.beam(vec(x(t), low(t), -0.21), vec(x((i + 1) / 24), low((i + 1) / 24), 0.21), 0.009); }
  k.block(0, deck - 0.06, 0, 4, 0.06, 0.48).use('ground', '#6b6a6d').block(0, deck, 0, 4, 0.012, 0.4).use('plain', '#f3efe4'); for (let i = 0; i < 26; i += 1) k.block(-1.95 + i * 0.156, deck + 0.012, 0, 0.07, 0.002, 0.01);
  corners(1.58, 0.33, (px, pz) => { k.use('stone', '#cbb894').stack([[rect(0.3, 0.2), -0.12], [rect(0.25, 0.17), 1.2], [rect(0.28, 0.2), 1.23], [rect(0.28, 0.2), 1.28], [rect(0.2, 0.13), 1.36]], px, pz); });
  for (const px of [-1.58, 1.58]) k.use('stone', '#cbb894').block(px, -0.1, 0, 0.3, 0.56, 0.56);
  flag(k, -0.06, high(0.5), 0, 0.26, '#33548f'); flag(k, 0.1, high(0.5), 0, 0.26, '#e2b04a');
  for (const [px, z, tint] of [[-1.2, 0.1, '#e9e4da'], [-0.4, -0.1, '#d2527b'], [0.5, 0.1, '#e2b04a'], [1.3, -0.1, '#3f6f9a']] as const) k.use('plain', tint).block(px, deck + 0.02, z, 0.13, 0.035, 0.06).use('glass', '#3d4c58').block(px, deck + 0.055, z, 0.07, 0.028, 0.052);
  k.at(-0.3, 0.02, 0.62, 0.05, 1, (b) => b.use('plain', '#3f7a5a').stack([[soft(0.5, 0.11, 0.05), 0], [soft(0.56, 0.16, 0.07), 0.06]]).use('plain', '#f0d27a').block(0, 0.06, 0, 0.42, 0.06, 0.13).use('glass', '#5a7286').block(0, 0.075, 0, 0.425, 0.03, 0.135));
};
/** The stone bridge of shops over Venice's canal. */
export const rialto: Builder = (k) => {
  river(k, 3.8, 2);
  for (const side of [-1, 1]) for (let i = 0; i < 2; i += 1) { k.use('stone', '#cdbfa9').block(side * 1.55, -0.1, 0, 0.62, 0.22, 1.9); house(k, side * 1.55, i ? 0.62 : -0.62, 0.52, 0.56, 3, { wall: ['#d98a6b', '#e8c08c', '#c9695c', '#edd6b0'][i + (side + 1)], roof: '#b8603f', gable: 'hip', shutters: '#4c7060' }, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0.12); }
  const rise = (t: number) => 0.18 + 0.5 * Math.sin(t * Math.PI) ** 0.85;
  const top: P2[] = Array.from({ length: 15 }, (_, i): P2 => [mix(-1.18, 1.18, i / 14), rise(i / 14)]);
  k.use('stone', '#ece4d5').slab([[-1.18, 0], [1.18, 0], ...[...top].reverse()], 0.66, [arch(1.35, 0.46, 0, 0.004, 'round', 12).map(([x, y]): P2 => [x, y * 0.98])]);
  for (const z of [-0.31, 0.31]) { k.use('stone', '#f5efe4'); for (let i = 0; i < 14; i += 1) { const [a, b] = [top[i], top[i + 1]]; k.beam(vec(a[0], a[1] + 0.13, z), vec(b[0], b[1] + 0.13, z), 0.022); for (const t of [0.25, 0.75]) k.block(mix(a[0], b[0], t), mix(a[1], b[1], t), z, 0.018, 0.13, 0.018); } }
  for (let i = 0; i < 6; i += 1) { const t = 0.14 + i * 0.144; const y = rise(t); const mid = Math.abs(i - 2.5) < 1; k.at(mix(-1.18, 1.18, t), y - 0.06, 0, 0, 1, (a) => { a.use('stone', '#f5efe4').slab(box(0, 0, 0.3, 0.3), 0.36, [arch(0.19, 0.24, 0, 0.05)]); a.use('tile', '#b8603f').gable(0, 0.3, 0, 0.32, 0.09, 0.4, '#f5efe4'); if (!mid) awning(a, 0, 0.2, 0.18, 0.2, 0.08, 0.04, i % 2 ? '#c24a3a' : '#3f7a5a'); }); }
  k.at(0, rise(0.5) - 0.02, 0, 0, 1, (a) => { a.use('stone', '#f5efe4').slab(box(0, 0, 0.34, 0.46), 0.42, [arch(0.22, 0.36, 0, 0.004)]); pediment(a, 0, 0.47, 0, 0.4, 0.13, 0.42); });
  for (const [x, z, turn] of [[-0.3, 0.68, 0.4], [0.62, -0.72, -0.2]]) k.at(x, 0.02, z, turn, 1, (g) => { g.use('plain', '#2b2c30').tube(Array.from({ length: 11 }, (_, i) => { const t = i / 10; return vec(mix(-0.36, 0.36, t), 0.02 + 0.12 * (2 * t - 1) ** 4, 0); }), (t) => 0.012 + 0.036 * Math.sin(t * Math.PI), 8).use('plain', '#c24a3a').block(0.02, 0.05, 0, 0.12, 0.03, 0.05).use('wood', '#8a623f').beam(vec(-0.2, 0.05, 0.02), vec(-0.05, 0.04, 0.24), 0.009); g.at(-0.22, 0.04, 0, 0, 1, (p) => { p.use('plain', '#f3efe4').lathe(0, 0, [[0.02, 0], [0.026, 0.07], [0.01, 0.12]], 7).use('plain', '#e8bf9f').ball(0, 0.145, 0, 0.018, 0.02, 0.018, 7).use('plain', '#d8b45a').round(0, 0.16, 0, 0.018, 0.034, 0.012, 9); }); });
  people(k, 7, 0, 0, 0.9, 0.12, 0.66);
};
/** The bridge of statues, a tower at each end. */
export const statueBridge: Builder = (k) => {
  river(k, 4, 1.9);
  const arches = 7;
  k.use('stone', '#b8a98d').slab([[-1.6, -0.1], [1.6, -0.1], [1.6, 0.42], [-1.6, 0.42]], 0.4, Array.from({ length: arches }, (_, i) => arch(0.34, 0.34, (i - (arches - 1) / 2) * 0.44, -0.06, 'round', 6)));
  for (let i = 0; i < arches + 1; i += 1) k.use('stone', '#a89878').stack([[[[-0.06, -0.3], [0.06, -0.3], [0.06, 0.3], [-0.06, 0.3]], -0.1], [[[-0.05, -0.24], [0.05, -0.24], [0.05, 0.24], [-0.05, 0.24]], 0.28]], (i - arches / 2) * 0.44, 0);
  for (const z of [-0.19, 0.19]) { k.use('stone', '#c9bb9f').block(0, 0.42, z, 3.2, 0.09, 0.035); for (let i = 0; i < 8; i += 1) { const x = -1.32 + i * 0.377; k.use('stone', '#c9bb9f').block(x, 0.42, z * 1.04, 0.1, 0.15, 0.08).use('stone', '#6f675c').lathe(x, z * 1.04, [[0.04, 0.57], [0.032, 0.68], [0.018, 0.74], [0.024, 0.78], [0, 0.82]], 7).beam(vec(x, 0.68, z * 1.04), vec(x + 0.05, 0.75, z * 1.04), 0.014); } }
  for (const side of [-1, 1]) {
    const x = side * 1.72;
    k.use('stone', '#8f8370').block(x, -0.1, 0, 0.42, 1.42, 0.5); for (const s of [-1, 1]) k.use('plain', '#3a342e').at(x + s * 0.212, 0.43, 0, Math.PI / 2, 1, (a) => a.slab(arch(0.24, 0.4, 0, 0, 'pointed', 6), 0.012));
    k.use('stone', '#a39680'); cornice(k, 0.42, 0.5, 1.3, 0.03, 0.05, x, 0); merlons(k, 0.48, 0.56, 1.35, x, 0, 0.06);
    k.use('tile', '#4a525b').stack([[rect(0.4, 0.48), 1.36], [rect(0.1, 0.2), 1.92], [rect(0.1, 0.2), 1.95]], x, 0); corners(0.2, 0.24, (cx, cz) => k.use('tile', '#4a525b').stack([[ring(6, 0.05), 1.42], [ring(6, 0.003), 1.8]], x + cx, cz)); k.use('metal', TONE.gold).round(x, 1.93, 0, 0.004, 0.008, 0.13, 5);
  }
  people(k, 14, 0, 0, 2.7, 0.2, 0.43);
  for (const [x, z] of [[-0.5, 0.65], [-0.35, 0.72], [0.8, 0.62]]) k.use('skin', '#f7f4ec').lump(x, 0.05, z, 0.05, 0.03, 0.03, 0.1, x, 1).tube([vec(x + 0.035, 0.05, z), vec(x + 0.055, 0.1, z), vec(x + 0.07, 0.1, z)], 0.008, 5);
};
/** The golden dragon that carries a road over the river. */
export const dragonBridge: Builder = (k) => {
  river(k, 4.2, 1.7);
  const deck = 0.42;
  k.use('stone', '#c9c5bc'); for (const x of [-1.5, -0.75, 0, 0.75, 1.5]) k.stack([[soft(0.24, 0.6, 0.1), -0.12], [soft(0.18, 0.5, 0.08), deck - 0.05]], x, 0);
  k.use('plain', '#e9e6de').block(0, deck - 0.05, 0, 4, 0.055, 0.6).use('ground', '#6b6a6d').block(0, deck, 0, 4, 0.012, 0.54);
  const back = (t: number) => vec(mix(-1.75, 1.7, t), deck + 0.08 + Math.abs(Math.sin(t * Math.PI * 3)) ** 0.8 * 0.55 + t * 0.12, 0);
  k.use('metal', '#e8ab32'); for (const z of [-0.045, 0, 0.045]) k.tube(Array.from({ length: 49 }, (_, i) => back(i / 48).add(vec(0, z === 0 ? 0.035 : 0, z))), (t) => 0.022 + 0.04 * Math.sin(Math.min(1, t * 1.5 + 0.05) * Math.PI * 0.62), 8);
  for (let i = 2; i < 47; i += 1) { const p = back(i / 48); k.use('metal', i % 2 ? '#f2c14e' : '#e0982a').lean(p.x, p.y + 0.04, 0, [0, 0, 0], 1, (a) => a.stack([[[[-0.035, -0.012], [0.03, -0.012], [0.03, 0.012], [-0.035, 0.012]], 0], [[[0.02, -0.004], [0.03, -0.004], [0.03, 0.004], [0.02, 0.004]], 0.085]])); if (i % 2) k.use('metal', '#d9dcdd').beam(vec(p.x, deck, 0), p, 0.012); }
  // Its head, breathing over the water.
  const head = back(1);
  k.at(head.x + 0.05, head.y + 0.16, 0, 0, 1, (h) => {
    h.use('metal', '#e8ab32').tube([vec(-0.08, -0.2, 0), vec(-0.05, -0.05, 0), vec(0.03, 0.04, 0)], 0.075, 8).lump(0.07, 0.07, 0, 0.13, 0.085, 0.085, 0.12, 3).lump(0.2, 0.065, 0, 0.1, 0.045, 0.062, 0.12, 5).lump(0.17, -0.01, 0, 0.1, 0.028, 0.05, 0.1, 6, 1);
    h.use('plain', '#fffaf0'); for (const z of [-0.055, 0.055]) h.ball(0.1, 0.125, z, 0.026, 0.026, 0.02, 8).use('plain', '#2b2c30').ball(0.115, 0.128, z * 1.16, 0.012, 0.013, 0.012, 6).use('plain', '#fffaf0');
    h.use('metal', '#f6d27a'); for (const z of [-1, 1]) h.tube([vec(0.03, 0.13, z * 0.04), vec(-0.06, 0.24, z * 0.07), vec(-0.16, 0.27, z * 0.09)], (t) => mix(0.018, 0.005, t), 5).tube([vec(0.26, 0.06, z * 0.04), vec(0.33, 0.12, z * 0.09), vec(0.31, 0.2, z * 0.12)], (t) => mix(0.009, 0.003, t), 4).beam(vec(-0.05, 0.05, z * 0.07), vec(-0.17, 0.03, z * 0.14), 0.02);
    h.use('lamp', '#ffb347').tube([vec(0.3, 0.02, 0), vec(0.42, 0.03, 0), vec(0.56, 0.1, 0)], (t) => mix(0.016, 0.055, Math.sin(t * 2.4)), 7);
  });
  k.use('metal', '#e8ab32').sheet(5, 3, (s, t) => { const p = back(0); return [p.x - t * 0.24, p.y + (s - 0.5) * 0.34 * t + 0.05 * t, 0.01 * Math.sin(s * 9)]; }).sheet(5, 3, (s, t) => { const p = back(0); return [p.x - t * 0.24, p.y + (s - 0.5) * 0.34 * t + 0.05 * t, 0.01 * Math.sin(s * 9)]; }, undefined, true);
  for (const [x, z, tint] of [[-1.2, 0.17, '#e9e4da'], [-0.2, -0.17, '#d2527b'], [0.9, 0.17, '#3f6f9a']] as const) k.use('plain', tint).block(x, deck + 0.02, z, 0.13, 0.035, 0.06).use('glass', '#3d4c58').block(x, deck + 0.055, z, 0.07, 0.028, 0.052);
  k.use('metal', '#9aa2a7'); for (const z of [-0.29, 0.29]) railing(k, [[-1.98, z], [1.98, z]], deck, 0.06, 0.16);
};

/* ---------- Glass, sails, statues ---------- */

export const louvre: Builder = (k) => {
  plot(k, rect(3.7, 2.7), '#d8ccb6', 0.04, 'stone');
  const wing = (x: number, z: number, w: number, d: number, turn = 0) => k.at(x, 0.04, z, turn, 1, (a) => {
    a.use('stone', '#ddd0b5').block(0, 0, 0, w, 0.58, d).use('stone', '#e9dfca'); cornice(a, w, d, 0.56, 0.03, 0.05); cornice(a, w, d, 0.27, 0.015, 0.025);
    const n = Math.round(w / 0.14); for (let i = 0; i < n; i += 1) { const px = ((i + 0.5) / n - 0.5) * w * 0.97; a.at(px, 0.03, d / 2, 0, 1, (b) => b.use('plain', '#6a5f52').slab(arch(0.07, 0.2), 0.012)); pane(a, px, 0.33, d / 2, 0.055, 0.15, '#e9dfca'); if (i % 3 === 1) a.use('stone', '#e9dfca').block(px + 0.07, 0, d / 2 + 0.012, 0.022, 0.56, 0.025); }
    a.use('tile', '#66747f').stack([[rect(w, d), 0.61], [rect(w - 0.08, d * 0.62), 0.84], [rect(w - 0.12, d * 0.4), 0.88]]); for (let i = 0; i < n; i += 3) a.use('brick', '#c9a98c').block(((i + 1) / n - 0.5) * w * 0.96, 0.78, 0, 0.05, 0.2, 0.09);
  });
  wing(0, -1.02, 3.5, 0.42); wing(-1.55, 0.02, 1.7, 0.4, Math.PI / 2); wing(1.55, 0.02, 1.7, 0.4, -Math.PI / 2);
  for (const [x, z] of [[-1.5, -1], [0, -1], [1.5, -1], [-1.52, 0.75], [1.52, 0.75]]) k.use('stone', '#ddd0b5').block(x, 0.04, z, 0.52, 0.72, 0.5).use('stone', '#e9dfca').block(x, 0.76, z, 0.56, 0.04, 0.54).use('tile', '#66747f').stack([[rect(0.52, 0.5), 0.8], [rect(0.42, 0.4), 1.06], [rect(0.24, 0.22), 1.16]], x, z);
  const pyramid = (x: number, z: number, s: number, h: number, n: number) => {
    k.use('glass', '#a9cbd6').stack([[rect(s, s), 0.045], [rect(0.004, 0.004), 0.045 + h]], x, z).use('metal', '#e9eef0');
    for (const turn of turns) k.at(x, 0.045, z, turn, 1, (a) => { const p = (u: number, v: number) => vec(u * s * 0.5 * (1 - v), v * h, s * 0.5 * (1 - v) + 0.003); for (let i = 0; i <= n; i += 1) { const e = i / n; a.beam(p(-1, e), p(1, e), 0.006); } for (let i = 1; i < n; i += 1) { const u = (i / n) * 2 - 1; a.beam(vec((u * s) / 2, 0, s / 2 + 0.003), p(Math.sign(u) || 1, Math.abs(u)), 0.006).beam(vec((u * s) / 2, 0, s / 2 + 0.003), vec((((u + (u > 0 ? -1 : 1)) / 2) * s) / 2, ((1 - Math.abs(u)) / 2) * h, (s / 2) * (1 - (1 - Math.abs(u)) / 2) + 0.003), 0.006); } a.beam(vec(-s / 2, 0, s / 2), vec(0, h, 0), 0.011); });
  };
  pyramid(0, 0.15, 1.05, 0.66, 8); pyramid(-0.78, 0.2, 0.3, 0.19, 3); pyramid(0.78, 0.2, 0.3, 0.19, 3);
  for (const [x, z] of [[-0.75, 0.62], [0.75, 0.62], [0, 0.95]]) k.use('stone', '#c4b69c').block(x, 0.04, z, 0.52, 0.025, 0.24).use('water', TONE.water).block(x, 0.05, z, 0.46, 0.02, 0.18).use('metal', '#eef4f6').lathe(x, z, [[0.012, 0.07], [0.006, 0.16], [0.012, 0.19], [0, 0.2]], 6);
  people(k, 16, 0, 0.75, 2, 0.6, 0.045);
};
/** A glass hall of facets by the river. */
export const glassHall: Builder = (k) => {
  plot(k, soft(3.6, 2.5, 0.5), '#b9c4a0', 0.04);
  k.use('stone', '#d5d0c6').stack([[soft(3, 1.7, 0.4), 0.04], [soft(2.8, 1.5, 0.35), 0.16]], 0, -0.15);
  const shard = (x: number, z: number, w: number, d: number, h: number, lean: number, tone: string, turn = 0) => k.at(x, 0.15, z, turn, 1, (a) => { a.use('glass', tone).stack([[[[-w / 2, -d / 2], [w / 2, -d / 2], [w * 0.42, d / 2], [-w * 0.46, d / 2]], 0], [[[-w * 0.36 + lean, -d * 0.42], [w * 0.34 + lean, -d * 0.4], [w * 0.52 + lean, d * 0.5], [-w * 0.2 + lean, d * 0.44]], h]]); a.use('metal', '#e2e6e8').beam(vec(-w * 0.2 + lean, h, d * 0.44), vec(w * 0.52 + lean, h, d * 0.5), 0.02).beam(vec(w * 0.42, 0, d / 2), vec(w * 0.52 + lean, h, d * 0.5), 0.02).beam(vec(-w * 0.46, 0, d / 2), vec(-w * 0.2 + lean, h, d * 0.44), 0.02).beam(vec(-w * 0.36 + lean, h, -d * 0.42), vec(-w * 0.2 + lean, h, d * 0.44), 0.02).beam(vec(w * 0.34 + lean, h, -d * 0.4), vec(w * 0.52 + lean, h, d * 0.5), 0.02); });
  shard(-0.62, -0.15, 1.15, 0.95, 0.95, -0.16, '#8fb9b0'); shard(0.5, -0.12, 1.25, 1.1, 1.25, 0.18, '#9cc4b4'); shard(0, 0.2, 0.7, 0.62, 0.6, 0, '#a9cbbd'); shard(0.05, -0.4, 0.9, 0.5, 1.5, 0.05, '#7fa9a4');
  stairs(k, 0, 0.62, 1.6, 0.11, 0.26, 0.04, '#d5d0c6');
  k.use('water', TONE.water).block(0, 0.02, 1.02, 3.1, 0.03, 0.3);
  for (const [x, z] of [[-1.5, 0.6], [1.5, 0.6], [-1.55, -0.6], [1.55, -0.6]]) tree(k, x, z, 0.46, '#6f9d55', 0.03);
  people(k, 12, 0, 0.8, 2.4, 0.18, 0.045);
};
/** The sails of Sydney. */
export const sydneyOpera: Builder = (k) => {
  k.use('water', TONE.water).lid(soft(4.1, 3, 0.7), 0.015);
  k.use('stone', '#cbb59c').stack([[soft(2.9, 2.1, 0.5), -0.1], [soft(2.8, 2, 0.5), 0.14]]).use('stone', '#d8c4ac').stack([[soft(2.4, 1.65, 0.35), 0.14], [soft(2.2, 1.5, 0.3), 0.32]]);
  stairs(k, 1.16, 0, 0.9, 0.18, 0.4, 0.14, '#d8c4ac');
  // One shell: two curved sides that meet along a ridge, open at the front like a hood.
  const shell = (x: number, z: number, h: number, long: number, wide: number, turn: number, y = 0.32) => k.at(x, y, z, turn, 1, (a) => {
    // t runs from the low back to the high mouth, s from one foot over the ridge to the other.
    const spot = (s: number, t: number, thin = 1): [number, number, number] => {
      const angle = s * Math.PI;
      const rise = h * Math.sin((t * 0.94 + 0.06) * Math.PI * 0.5) ** 1.15;
      const half = wide * 0.5 * Math.sin((t * 0.9 + 0.1) * Math.PI * 0.5) ** 0.7;
      const up = Math.sin(angle) ** 0.62;
      // The ridge leans out over the mouth.
      return [long * (t * 0.68 + 0.4 * t * t * up) * thin, rise * up * thin, -Math.cos(angle) * half * (0.42 + 0.58 * (1 - up * 0.72)) * 1.35 * thin];
    };
    a.use('skin', '#fbf8f0').sheet(18, 10, (s, t) => spot(s, t)).sheet(18, 10, (s, t) => spot(s, t, 0.985), undefined, true);
    a.use('skin', '#fbf8f0').sheet(18, 10, (s, t) => spot(s, t), undefined, true);
    a.use('plain', '#e3d8c3').tube(Array.from({ length: 19 }, (_, i) => vec(...spot(i / 18, 1))), 0.014, 5).tube(Array.from({ length: 9 }, (_, i) => vec(...spot(0.5, i / 8))), 0.011, 5);
    a.use('glass', '#5f7f8f').sheet(12, 4, (s, t) => { const [px, py, pz] = spot(s, 0.86); return [mix(long * 0.62, px, t), py * t * 0.97, pz * 0.97]; }, undefined, false).sheet(12, 4, (s, t) => { const [px, py, pz] = spot(s, 0.86); return [mix(long * 0.62, px, t), py * t * 0.97, pz * 0.97]; }, undefined, true);
  });
  for (const [z, size, turn] of [[0.42, 1, -0.1], [-0.42, 0.88, 0.1]]) { shell(-0.95, z, 0.78 * size, 0.62 * size, 0.62 * size, turn); shell(-0.52, z, 1.12 * size, 0.78 * size, 0.76 * size, turn); shell(0, z, 1.42 * size, 0.92 * size, 0.86 * size, turn); shell(0.02, z, 0.62 * size, 0.6 * size, 0.6 * size, turn + Math.PI); }
  shell(0.62, 0.88, 0.32, 0.3, 0.32, 0.2, 0.16); shell(0.6, 0.88, 0.22, 0.24, 0.26, 0.2 + Math.PI, 0.16);
  k.at(1.4, 0.015, 1.15, 0.5, 1, (b) => b.use('plain', '#3f7a5a').stack([[soft(0.42, 0.1, 0.05), 0], [soft(0.48, 0.15, 0.07), 0.06]]).use('plain', '#f0d27a').block(0, 0.06, 0, 0.34, 0.06, 0.11));
  k.at(-1.5, 0.015, 1.1, -0.4, 1, (b) => b.use('plain', '#f7f4ec').stack([[soft(0.2, 0.05, 0.02), 0], [soft(0.26, 0.08, 0.035), 0.035]]).sheet(1, 4, (s, t) => [mix(-0.02, 0.12 * (1 - t), s), 0.05 + t * 0.34, 0]).sheet(1, 4, (s, t) => [mix(-0.02, 0.12 * (1 - t), s), 0.05 + t * 0.34, -0.002], undefined, true));
  people(k, 10, 1.15, 0, 0.35, 1, 0.16);
};
/** An opera house or theatre with a grand front. */
export const theatre: Builder = (k) => {
  plot(k, rect(2.9, 2.8), '#d3c9b8', 0.04, 'stone');
  k.use('stone', '#ead9b8').block(0, 0.04, -0.3, 1.9, 0.85, 1.6).use('stone', '#f3e9d6'); cornice(k, 1.9, 1.6, 0.86, 0.05, 0.08, 0, -0.3); cornice(k, 1.9, 1.6, 0.36, 0.02, 0.035, 0, -0.3);
  k.use('stone', '#f3e9d6'); arcade(k, 0, 0.04, 0.55, 1.5, 0.32, 7, { behind: '#5a4634' });
  for (let i = 0; i < 8; i += 1) { const x = (i / 7 - 0.5) * 1.5; column(k, x, 0.58, 0.46, 0.026, 0.4, 9); if (i < 7) { k.use('glass', '#5a7286').block(x + 0.107, 0.45, 0.51, 0.11, 0.32, 0.02); k.use('stone', '#f3e9d6'); } }
  k.block(0, 0.4, 0.55, 1.6, 0.03, 0.14).block(0, 0.86, 0.57, 1.6, 0.09, 0.14);
  for (const side of [-1, 1]) { k.use('stone', '#ead9b8').block(side * 0.86, 0.04, 0.54, 0.24, 0.98, 0.16).use('metal', '#e0b04a').lathe(side * 0.86, 0.56, [[0.06, 1.02], [0.05, 1.08], [0.03, 1.14], [0.04, 1.2], [0, 1.25]], 8).beam(vec(side * 0.86, 1.14, 0.56), vec(side * 0.96, 1.24, 0.56), 0.02); for (let i = 0; i < 5; i += 1) k.at(side * 0.952, 0.12, 0.3 - i * 0.28, (side * Math.PI) / 2, 1, (a) => a.use('stone', '#f3e9d6').slab(arch(0.15, 0.22), 0.014).use('glass', '#5a7286').slab(arch(0.1, 0.18), 0.024).slab(arch(0.1, 0.28, 0, 0.32), 0.024)); }
  k.use('stone', '#ead9b8').round(0, 0.93, -0.25, 0.56, 0.58, 0.14, 32).use('metal', '#7fae9c').lathe(0, -0.25, [[0.6, 1.06], [0.56, 1.16], [0.4, 1.33], [0.16, 1.41], [0.12, 1.42]], 32).use('metal', '#e0b04a').lathe(0, -0.25, [[0.12, 1.41], [0.13, 1.45], [0.06, 1.52], [0.03, 1.54], [0, 1.66]], 14); around(16, (x, z) => k.tube([vec(x * 0.585, 1.12, z * 0.585 - 0.25), vec(x * 0.42, 1.325, z * 0.42 - 0.25), vec(x * 0.15, 1.42, z * 0.15 - 0.25)], 0.01, 4));
  k.use('metal', '#7fae9c').at(0, 0.94, -0.82, 0, 1, (a) => a.gable(0, 0, 0, 1.3, 0.42, 0.5, '#ead9b8'));
  k.at(0, 0.04, -1.1, Math.PI, 1, (a) => { for (let i = 0; i < 7; i += 1) { const x = (i - 3) * 0.25; pane(a, x, 0.45, 0, 0.1, 0.26, '#f3e9d6'); if (i !== 3) pane(a, x, 0.08, 0, 0.09, 0.18, '#f3e9d6'); } a.use('metal', '#6f665a').block(0, 0, 0, 0.2, 0.28, 0.02).use('stone', '#f3e9d6').block(0, 0.28, 0, 0.27, 0.025, 0.06); });
  stairs(k, 0, 0.66, 1.6, 0.06, 0.2, 0.03, '#efe6d6');
  for (const x of [-1.1, -0.5, 0.5, 1.1]) streetLamp(k, x, 1.1, 0.4, 0.04); for (const x of [-1.2, 1.2]) for (const z of [0.6, -0.3, -1]) tree(k, x, z, 0.42, '#6c9853', 0.03);
  k.use('plain', '#b8433f').block(0, 0.045, 1.05, 0.3, 0.004, 0.5);
  people(k, 13, 0, 1.05, 1.9, 0.35, 0.045);
};
export const statueOfLiberty: Builder = (k) => {
  k.use('water', TONE.water).lid(ring(38, 1.8, 0, 0.94), 0.015);
  k.use('stone', '#b5aa98').stack([[ring(26, 1.32, 0, 0.92), -0.1], [ring(26, 1.28, 0, 0.92), 0.08]]).use('leaves', '#93ad6b').lid(ring(26, 1.2, 0, 0.92), 0.086);
  const star: P2[] = Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * TAU; const r = i % 2 ? 0.66 : 0.92; return [Math.cos(a) * r, Math.sin(a) * r]; });
  k.use('stone', '#c4b69c').stack([[star, 0.08], [star.map(([x, z]): P2 => [x * 0.95, z * 0.95]), 0.3]]).use('ground', '#cfc3aa').lid(star.map(([x, z]): P2 => [x * 0.9, z * 0.9]), 0.302);
  k.use('stone', '#d3c6ac').stack([[rect(0.82, 0.82), 0.3], [rect(0.76, 0.76), 0.44], [rect(0.62, 0.62), 0.48], [rect(0.5, 0.5), 1.12]]); for (const turn of turns) k.at(0, 0, 0, turn, 1, (a) => { a.use('stone', '#e2d7c0'); for (const x of [-0.18, -0.06, 0.06, 0.18]) a.block(x, 0.62, 0.27, 0.035, 0.32, 0.05); a.block(0, 0.94, 0.265, 0.5, 0.045, 0.08); a.use('plain', '#6a5c4a').block(0, 0.62, 0.262, 0.36, 0.32, 0.02); });
  k.use('stone', '#e2d7c0'); cornice(k, 0.5, 0.5, 1.1, 0.05, 0.08);
  k.use('skin', '#8cc4ad').at(0, 1.17, 0, 0, 2.05, (a) => liberty(a as Kit));
  for (const [x, z] of [[-1.05, 0.35], [1.05, 0.35], [-0.95, -0.55], [0.95, -0.55], [-0.5, 0.98], [0.5, 0.98]]) tree(k, x, z, 0.32, '#6c9853', 0.08);
  k.at(1.3, 0.015, 1.05, 0.5, 1, (b) => b.use('plain', '#f3efe4').stack([[soft(0.42, 0.1, 0.05), 0], [soft(0.48, 0.15, 0.07), 0.055]]).use('glass', '#5a7286').block(0, 0.055, 0, 0.34, 0.045, 0.11).use('plain', '#d8703a').block(0, 0.1, 0, 0.36, 0.014, 0.13));
  people(k, 7, 0, 0.95, 0.8, 0.14, 0.09);
};
/** An obelisk on its steps. */
export const obelisk = (stone = '#d8cbb2', top = TONE.gold): Builder => (k) => {
  plot(k, soft(3.1, 2.6, 0.5), '#a9bd80', 0.04);
  k.use('ground', '#dccfb8').block(0, 0, 0, 0.5, 0.046, 2.6).block(0, 0, 0, 3.1, 0.046, 0.5);
  for (let i = 0; i < 4; i += 1) k.use('stone', i % 2 ? '#e2d7c0' : '#d3c6ac').block(0, 0.04 + i * 0.05, 0, 1.3 - i * 0.18, 0.05, 1.3 - i * 0.18);
  k.use('stone', '#e2d7c0').block(0, 0.24, 0, 0.5, 0.3, 0.5); cornice(k, 0.5, 0.5, 0.52, 0.03, 0.05); k.use('stone', stone).stack([[rect(0.34, 0.34), 0.57], [rect(0.21, 0.21), 2.85]]).use('metal', top).stack([[rect(0.21, 0.21), 2.85], [rect(0.004, 0.004), 3.08]]);
  corners(0.42, 0.42, (x, z) => k.use('metal', '#8d7146').lump(x, 0.27, z, 0.08, 0.06, 0.13, 0.12, x + z, 1).lump(x, 0.34, z + Math.sign(z) * 0.1, 0.05, 0.05, 0.05, 0.16, x, 1));
  corners(0.95, 0.75, (x, z) => { k.use('leaves', '#7fa55a').block(x, 0.04, z, 0.62, 0.05, 0.42).use('leaves', ['#e07a9a', '#f0c25a'][x * z > 0 ? 0 : 1]).block(x, 0.09, z, 0.42, 0.03, 0.24); tree(k, x * 1.4, z * 1.35, 0.46, '#6c9853', 0.03); });
  people(k, 9, 0, 0.95, 1.6, 0.3, 0.045);
};
/** The national monument of Jakarta: a torch over a cup. */
export const monas: Builder = (k) => {
  plot(k, rect(3, 3), '#a9bd80', 0.04);
  for (const turn of [0, Math.PI / 2]) k.use('ground', '#dccfb8').at(0, 0, 0, turn, 1, (a) => a.block(0, 0, 0, 0.42, 0.046, 3));
  k.use('skin', '#f1ece1').stack([[rect(1.1, 1.1), 0.04], [rect(1.05, 1.05), 0.14]]).stack([[rect(0.34, 0.34), 0.14], [rect(0.34, 0.34), 0.4], [rect(0.7, 0.7), 0.56], [rect(1.02, 1.02), 0.68], [rect(1.08, 1.08), 0.78]]).stack([[rect(0.3, 0.3), 0.76], [rect(0.18, 0.18), 1.3], [rect(0.12, 0.12), 2.9], [rect(0.26, 0.26), 3.08], [rect(0.28, 0.28), 3.16]], 0, 0, false);
  k.use('metal', '#f0b93f').lathe(0, 0, [[0.05, 3.16], [0.13, 3.22], [0.14, 3.3], [0.09, 3.42], [0.045, 3.52], [0.05, 3.56], [0, 3.72]], 14).lump(0.03, 3.36, 0.03, 0.1, 0.15, 0.09, 0.28, 3);
  k.use('water', TONE.water); corners(0.98, 0.98, (x, z) => { k.use('stone', '#d3c9b8').block(x, 0.04, z, 0.52, 0.03, 0.52).use('water', TONE.water).block(x, 0.055, z, 0.46, 0.02, 0.46); palm(k, x * 1.38, z * 1.38, 0.5, 0.03); });
  people(k, 10, 0, 1.05, 0.34, 0.7, 0.05);
};
export const greyMausoleum: Builder = (k) => {
  plot(k, rect(3.5, 2.7), '#a9bd80', 0.04);
  k.use('ground', '#d5cbbb').block(0, 0, 0.72, 3.4, 0.046, 1.1);
  k.use('stone', '#a9a49d'); for (let i = 0; i < 4; i += 1) k.block(0, 0.04 + i * 0.07, -0.35, 2.3 - i * 0.18, 0.07, 1.5 - i * 0.14);
  k.use('stone', '#8f5a4f').block(0, 0.32, -0.35, 0.95, 0.62, 0.72).use('stone', '#a9a49d'); colonnade(k, 1.35, 0.98, 6, 5, 0.66, 0.045, 0.32, 0, -0.35);
  k.block(0, 0.98, -0.35, 1.55, 0.1, 1.18).block(0, 1.08, -0.35, 1.3, 0.07, 0.95).block(0, 1.15, -0.35, 1.05, 0.06, 0.72).use('plain', '#b8433f').block(0, 1.0, 0.245, 0.7, 0.05, 0.01).use('plain', '#3a322d').block(0, 0.32, 0.015, 0.22, 0.44, 0.02);
  for (const side of [-1, 1]) { k.use('stone', '#a9a49d').block(side * 1.4, 0.04, -0.3, 0.42, 0.24, 1.2); for (let i = 0; i < 5; i += 1) cypress(k, side * 1.55, -1 + i * 0.36, 0.42, 0.03); }
  stairs(k, 0, 0.4, 0.62, 0.28, 0.36, 0.04, '#bdb7ae'); flag(k, 0, 0.046, 0.92, 0.95, '#d6332a'); k.use('leaves', '#7fa55a'); for (const x of [-1.05, 1.05]) k.block(x, 0.046, 0.8, 0.85, 0.02, 0.62);
  people(k, 11, 0, 1, 1.8, 0.4, 0.05);
};
/** Hollywood's hill: the observatory with its three domes. */
export const observatory: Builder = (k) => {
  hill(k, 0, 0, 3.8, 3, (x, z) => 0.5 * Math.min(1, slopeOff(x, z, 3.8, 3) * 1.9) - 0.1, '#a3a368', 'leaves', 24);
  k.at(0, 0.38, -0.1, 0, 1, (o) => {
    o.use('ground', '#d8cbb2').lid(soft(2.6, 1.6, 0.6), 0.02).use('plain', '#f7f2e6').block(0, 0, 0, 1.7, 0.36, 0.55).block(0, 0, 0.18, 0.62, 0.46, 0.62).use('stone', '#ece4d2'); cornice(o, 1.7, 0.55, 0.35, 0.03, 0.05); cornice(o, 0.62, 0.62, 0.45, 0.03, 0.05, 0, 0.18);
    for (let i = 0; i < 4; i += 1) for (const s of [-1, 1]) o.at(s * (0.4 + i * 0.12), 0.06, 0.277, 0, 1, (a) => a.use('glass', '#5a7286').slab(arch(0.055, 0.2), 0.014)); o.use('metal', '#9a7a42').block(0, 0.02, 0.495, 0.15, 0.27, 0.02);
    o.use('plain', '#f7f2e6').round(0, 0.45, 0.05, 0.33, 0.35, 0.13, 30).use('metal', '#6fa391').dome(0, 0.57, 0.05, 0.33, 0.34, 0, 30).use('metal', '#d9b566').round(0, 0.9, 0.05, 0.03, 0.05, 0.05, 10);
    for (const s of [-1, 1]) o.use('plain', '#f7f2e6').round(s * 0.88, 0, 0, 0.25, 0.27, 0.42, 24).use('metal', '#6fa391').dome(s * 0.88, 0.41, 0, 0.25, 0.25, 0, 24).use('plain', '#3a342e').lean(s * 0.88, 0.52, 0.17, [0.5, 0, 0], 1, (a) => a.block(0, 0, 0, 0.05, 0.16, 0.05));
    o.use('stone', '#ece4d2').stack([[ring(6, 0.09), 0.02], [ring(6, 0.05), 0.3], [ring(6, 0.004), 0.5]], 0, 0.85); railing(o, Array.from({ length: 21 }, (_, i): P2 => [Math.cos(Math.PI + (i / 20) * Math.PI) * -1.28, -0.05 - Math.sin((i / 20) * Math.PI) * 0.62]), 0.02, 0.08, 0.11); people(o, 8, 0, 0.68, 1.5, 0.12, 0.025);
  });
  k.use('plain', '#fbf8f0'); 'HOLLYWOOD'.split('').forEach((_, i) => k.at(-1.05 + i * 0.13, 0.06, 1.22 - Math.abs(i - 4) * 0.03, 0, 1, (a) => { a.block(-0.035, 0, 0, 0.022, 0.13, 0.015); if (i !== 2 && i !== 3) a.block(0.035, 0, 0, 0.022, 0.13, 0.015); if (i === 0) a.block(0, 0.055, 0, 0.07, 0.022, 0.015); else if (i !== 4) a.block(0, i === 5 ? 0.02 : 0, 0, 0.08, 0.022, 0.015); if ([1, 6, 7, 8].includes(i)) a.block(0, 0.11, 0, 0.08, 0.022, 0.015); }));
  for (const [x, z, h] of [[-1.45, 0.4, 0.5], [1.45, 0.45, 0.5], [1.2, 0.95, 0.4], [-1.35, -0.6, 0.4], [1.4, -0.6, 0.4], [0.75, 1.15, 0.35]]) (h > 0.45 ? palm : cypress)(k, x, z, h, 0.06);
};

/* ---------- Windmills, gables, squares, fountains ---------- */

/** The mills and green houses of Zaandam. Their sails turn by themselves. */
export const millBase: Builder = (k) => {
  plot(k, soft(3.6, 2.7, 0.5), '#93b06a', 0.05);
  k.use('water', TONE.water).block(0, 0.03, 0.88, 3.5, 0.03, 0.42).use('wood', '#8a623f').block(0, 0, 0.66, 3.5, 0.075, 0.03);
  k.use('wood', '#4f7a5c').block(-0.35, 0.05, -0.1, 0.95, 0.34, 0.72).use('thatch', '#a98455').gable(-0.35, 0.39, -0.1, 1, 0.24, 0.8, '#4f7a5c');
  k.use('wood', '#43694f').stack([[ring(8, 0.42), 0.3], [ring(8, 0.36), 0.62], [ring(8, 0.24), 1.55]], -0.35, -0.1).use('plain', '#f6f2ea'); around(8, (x, z) => { k.beam(vec(-0.35 + x * 0.42, 0.3, -0.1 + z * 0.42), vec(-0.35 + x * 0.245, 1.55, -0.1 + z * 0.245), 0.018); }, Math.PI / 8);
  k.use('wood', '#8a623f').lathe(-0.35, -0.1, [[0.62, 0.62], [0.62, 0.65], [0.34, 0.65]], 16); around(16, (x, z) => k.block(-0.35 + x * 0.6, 0.65, -0.1 + z * 0.6, 0.012, 0.1, 0.012)); k.lean(-0.35, 0.755, -0.1, [Math.PI / 2, 0, 0], 1, (a) => a.hoop(0, 0, 0, 0.6, 0.009)); around(8, (x, z) => k.beam(vec(-0.35 + x * 0.58, 0.62, -0.1 + z * 0.58), vec(-0.35 + x * 0.4, 0.42, -0.1 + z * 0.4), 0.018));
  for (const y of [0.85, 1.2]) for (const s of [-1, 0, 1]) pane(k, -0.35 + s * 0.1, y, -0.1 + mix(0.36, 0.24, (y - 0.62) / 0.93) * 0.925, 0.055, 0.09);
  k.use('thatch', '#8f7048').at(-0.35, 1.55, -0.1, Math.PI / 2, 1, (c) => c.stack([[rect(0.56, 0.46), 0], [rect(0.52, 0.34), 0.14], [rect(0.36, 0.06), 0.33]])).use('plain', '#f6f2ea').at(-0.35, 1.56, 0.185, 0, 1, (a) => a.slab([[-0.17, 0], [0.17, 0], [0, 0.26]], 0.02).use('plain', '#c24a3a').slab([[-0.09, 0.05], [0.09, 0.05], [0, 0.19]], 0.032));
  const look: HouseLook = { wall: '#4f7a5c', roof: '#b8603f', gable: 'front', stuff: 'plain' };
  house(k, 0.72, -0.35, 0.44, 0.6, 2, look, 0, 0.05); house(k, 1.25, -0.25, 0.42, 0.58, 1, { ...look, wall: '#3f6f8a' }, 0, 0.05); house(k, 1.0, 0.32, 0.38, 0.42, 1, { ...look, wall: '#5d8a62' }, 0, 0.05);
  k.use('wood', '#f6f2ea').block(1.4, 0.13, 0.88, 0.16, 0.02, 0.56); for (const x of [1.33, 1.47]) for (const z of [0.62, 1.12]) k.block(x, 0.05, z, 0.018, 0.2, 0.018);
  ['#e2583e', '#f2d25c', '#e07a9a', '#f6f2ea', '#b05a9a'].forEach((tone, i) => { for (let j = 0; j < 9; j += 1) k.use('leaves', '#6f9d55').block(-1.5 + i * 0.13, 0.05, -0.75 + j * 0.12, 0.03, 0.045, 0.03).use('leaves', tone).lump(-1.5 + i * 0.13, 0.115, -0.75 + j * 0.12, 0.026, 0.03, 0.026, 0.1, j, 1); });
  for (const [x, z] of [[-1.35, 0.5], [0.2, -0.95], [1.6, -0.9]]) tree(k, x, z, 0.5, '#6c9853', 0.04); people(k, 6, 0.4, 0.5, 1.2, 0.2, 0.055);
};
export const millSails: Builder = (k) => {
  k.use('wood', '#5b4030').lean(0, 0, 0, [Math.PI / 2, 0, 0], 1, (a) => a.round(0, -0.12, 0, 0.045, 0.045, 0.2, 10)).ball(0, 0, 0.08, 0.05, 0.05, 0.04, 10);
  for (let i = 0; i < 4; i += 1) k.lean(0, 0, 0.06, [0, 0, (i * Math.PI) / 2 + 0.3], 1, (a) => { a.use('wood', '#8a4a35').beam(vec(0, 0, 0), vec(0, 0.98, 0), 0.026); for (let j = 0; j < 10; j += 1) a.block(0.075, 0.22 + j * 0.08, 0, 0.17, 0.01, 0.012); a.block(0.16, 0.2, 0, 0.01, 0.78, 0.012); a.use('skin', '#f3ead6').block(0.085, 0.24, -0.008, 0.13, 0.7, 0.006); });
};
const TOWN: HouseLook[] = [
  { wall: '#a8503c', roof: '#7a4636', gable: 'step', stuff: 'brick' }, { wall: '#4d3f3a', roof: '#7a4636', gable: 'bell' }, { wall: '#c98a5a', roof: '#7a4636', gable: 'bell', stuff: 'brick' }, { wall: '#e8dcc6', roof: '#7a4636', gable: 'step' }, { wall: '#7a3b30', roof: '#5a4038', gable: 'front', stuff: 'brick' }, { wall: '#5d6f78', roof: '#7a4636', gable: 'bell' },
];
/** Tall narrow houses along a canal. */
export const canalHouses: Builder = (k) => {
  plot(k, rect(3.3, 2.6), '#b9a893', 0.1, 'stone');
  k.use('water', '#5d8f97').block(0, 0.02, 0.72, 3.32, 0.085, 0.62);
  TOWN.forEach((look, i) => house(k, -1.3 + i * 0.52, -0.45, 0.48, 0.75, 3 + (i % 2), { ...look, shop: i === 2 ? '#3f7a5a' : i === 4 ? '#b8433f' : false }, 0, 0.1));
  k.use('brick', '#a8694f').at(0.35, 0.1, 0.72, Math.PI / 2, 1, (b) => { const top: P2[] = Array.from({ length: 11 }, (_, i): P2 => [mix(-0.42, 0.42, i / 10), 0.02 + 0.15 * Math.sin((i / 10) * Math.PI)]); b.slab([[-0.42, -0.08], [0.42, -0.08], ...[...top].reverse()], 0.34, [arch(0.46, 0.18, 0, -0.076)]); for (const z of [-0.15, 0.15]) b.use('metal', '#43474c').tube(top.map(([x, y]) => vec(x, y + 0.11, z)), 0.009, 5); });
  for (const [x, tone] of [[-0.75, '#3f6f8a'], [1.2, '#b8433f']] as const) k.at(x, 0.105, 0.75, 0, 1, (b) => b.use('plain', '#2f3a45').stack([[soft(0.62, 0.15, 0.06), 0], [soft(0.7, 0.2, 0.08), 0.06]]).use('plain', tone).block(0, 0.06, 0, 0.44, 0.07, 0.14).use('glass', '#d9e4e8').block(0, 0.08, 0, 0.42, 0.03, 0.145).use('leaves', '#7fa55a').lump(0.28, 0.09, 0, 0.035, 0.035, 0.035, 0.2, x, 1));
  for (const x of [-1.45, -0.95, -0.4, 1.0, 1.5]) { tree(k, x, 0.22, 0.44, '#7ba055', 0.1); } for (const x of [-1.2, 0.05, 1.25]) streetLamp(k, x, 0.32, 0.32, 0.1);
  for (const x of [-0.62, -0.5, 0.75]) k.at(x, 0.1, 0.3, 0.2, 1, (b) => { b.use('metal', '#33363b'); for (const px of [-0.055, 0.055]) b.hoop(px, 0.04, 0, 0.036, 0.004, 1, 14); b.beam(vec(-0.055, 0.04, 0), vec(0, 0.09, 0), 0.007).beam(vec(0, 0.09, 0), vec(0.05, 0.1, 0), 0.007); });
  people(k, 8, 0, 0.2, 2.8, 0.1, 0.1); people(k, 6, 0, 1.15, 2.8, 0.1, 0.1);
};
interface SquareOptions { looks: HouseLook[]; centre?: 'fountain' | 'column' | 'tree'; ground?: string; wavy?: boolean; floors?: number }
/** Three sides of old houses round a square. */
export const oldSquare = ({ looks, centre = 'fountain', ground = '#cfc4b2', wavy = false, floors = 3 }: SquareOptions): Builder => (k) => {
  plot(k, rect(3.3, 2.9), ground, 0.05, 'stone');
  if (wavy) for (let i = 0; i < 9; i += 1) k.use('plain', '#4b4a4a').sheet(24, 1, (s, t) => [mix(-1.6, 1.6, s), 0.053, 0.0 + i * 0.17 + 0.045 * Math.sin(s * 22) + (1 - t) * 0.055]);
  for (let i = 0; i < 6; i += 1) house(k, -1.3 + i * 0.52, -1.02, 0.49, 0.6, floors + ((i * 5) % 2), { ...looks[i % looks.length], shop: ['#b8433f', '#3f7a5a', false, '#3f6f8a', '#c98a2f', false][i] as string | false }, 0, 0.05);
  for (const side of [-1, 1]) for (let i = 0; i < 2; i += 1) house(k, side * 1.32, -0.38 + i * 0.52, 0.48, 0.55, floors, { ...looks[(i + (side > 0 ? 3 : 1)) % looks.length], shop: i ? '#3f7a5a' : false }, side > 0 ? -Math.PI / 2 : Math.PI / 2, 0.05);
  if (centre === 'fountain') { k.use('stone', '#d8ccb6').lathe(0, 0.45, [[0.36, 0.05], [0.36, 0.12], [0.32, 0.13], [0.32, 0.1]], 24).use('water', '#6bb8cc').lid(ring(22, 0.32), 0.115, 0, 0.45).use('stone', '#d8ccb6').lathe(0, 0.45, [[0.06, 0.1], [0.035, 0.24], [0.17, 0.3], [0.17, 0.32], [0.03, 0.31], [0.025, 0.42], [0.08, 0.46], [0.02, 0.47], [0.03, 0.55], [0, 0.62]], 18).use('water', '#cfeaf2'); around(8, (x, z) => k.cable(vec(x * 0.16, 0.32, 0.45 + z * 0.16), vec(x * 0.27, 0.12, 0.45 + z * 0.27), -0.035, 0.0075, 7)); }
  if (centre === 'column') { k.use('stone', '#d8ccb6').block(0, 0.05, 0.45, 0.4, 0.09, 0.4).block(0, 0.14, 0.45, 0.24, 0.17, 0.24).round(0, 0.31, 0.45, 0.045, 0.055, 0.85, 14).block(0, 1.16, 0.45, 0.13, 0.05, 0.13).use('metal', TONE.gold).lathe(0, 0.45, [[0.05, 1.21], [0.045, 1.32], [0.02, 1.38], [0.032, 1.44], [0, 1.5]], 9); }
  if (centre === 'tree') { k.use('stone', '#d8ccb6').round(0, 0.05, 0.45, 0.3, 0.3, 0.07, 20); tree(k, 0, 0.45, 0.95, '#6c9853', 0.1); }
  for (const [x, z] of [[-0.75, 0.2], [-0.6, 0.65], [0.7, 0.15], [0.78, 0.62]]) k.use('plain', x < 0 ? '#b8433f' : '#f2ede2').lathe(x, z, [[0.17, 0.35], [0.02, 0.43], [0, 0.44]], 8).use('metal', '#8b9095').round(x, 0.05, z, 0.007, 0.007, 0.34, 5).use('wood', '#8a623f').round(x, 0.16, z, 0.07, 0.07, 0.012, 12).use('wood', '#6d4931').block(x - 0.11, 0.05, z, 0.05, 0.08, 0.05).block(x + 0.11, 0.05, z, 0.05, 0.08, 0.05);
  for (const x of [-0.95, 0.95]) streetLamp(k, x, 0.95, 0.42, 0.05); people(k, 15, 0, 0.75, 2.2, 1, 0.055);
};
export const sunnySquare = oldSquare({ looks: [{ wall: '#e9b98a', roof: '#c06a45', gable: 'hip', shutters: '#5a7a5e' }, { wall: '#d98a6b', roof: '#c06a45', gable: 'hip', shutters: '#5a7a5e' }, { wall: '#f0d9a8', roof: '#c06a45', gable: 'hip', shutters: '#8a5a45' }, { wall: '#e3a48c', roof: '#c06a45', gable: 'hip', shutters: '#5a7a5e' }] });
export const northSquare = oldSquare({ looks: [{ wall: '#efcf9a', roof: '#b05a40', gable: 'step' }, { wall: '#b9c8cf', roof: '#5d6671', gable: 'bell' }, { wall: '#e9a99a', roof: '#b05a40', gable: 'bell' }, { wall: '#f1e8d6', roof: '#5d6671', gable: 'front' }], centre: 'column' });
export const greyStreet = oldSquare({ looks: [{ wall: '#b5a78f', roof: '#5d6671', gable: 'pitched', stuff: 'stone' }, { wall: '#c4b69c', roof: '#5d6671', gable: 'front', stuff: 'stone' }, { wall: '#a89a84', roof: '#5d6671', gable: 'step', stuff: 'stone' }], centre: 'column', floors: 4 });
export const whiteVillage = oldSquare({ looks: [{ wall: '#fbf8f1', roof: '#d58a5a', gable: 'flat', shutters: '#3f7fb0' }, { wall: '#f7f1e4', roof: '#d58a5a', gable: 'hip', shutters: '#3f7fb0' }, { wall: '#f4dfb8', roof: '#d58a5a', gable: 'hip', shutters: '#4a8a78' }], centre: 'tree', floors: 2 });
export const senadoSquare = oldSquare({ looks: [{ wall: '#f2d27a', roof: '#b8603f', gable: 'bell', shutters: '#3f7a5a' }, { wall: '#f1b9a8', roof: '#b8603f', gable: 'hip' }, { wall: '#fbf8f1', roof: '#b8603f', gable: 'front', shutters: '#3f7a5a' }, { wall: '#a9c8b4', roof: '#b8603f', gable: 'hip' }], wavy: true, ground: '#efe8da', floors: 2 });
export const redSquare = oldSquare({ looks: [{ wall: '#b8503f', roof: '#7a4636', gable: 'pitched' }, { wall: '#c25a47', roof: '#7a4636', gable: 'front' }], floors: 2 });
export const colourHouses = oldSquare({ looks: [{ wall: '#e2583e', roof: '#c06a45', gable: 'pitched' }, { wall: '#3f8fb0', roof: '#c06a45', gable: 'pitched' }, { wall: '#f0b83a', roof: '#c06a45', gable: 'pitched' }, { wall: '#7fae58', roof: '#c06a45', gable: 'pitched' }, { wall: '#d2527b', roof: '#c06a45', gable: 'pitched' }], floors: 2, centre: 'tree' });
export const usStreet = oldSquare({ looks: [{ wall: '#a8503c', roof: '#5a4038', gable: 'flat', stuff: 'brick' }, { wall: '#e8c9a0', roof: '#5a4038', gable: 'flat' }, { wall: '#8fb0b8', roof: '#5a4038', gable: 'front' }, { wall: '#f1e8d6', roof: '#5a4038', gable: 'mansard' }], centre: 'tree', floors: 3 });
/** A front of bones and scales: Gaudi's house among its neighbours. */
export const casaBatllo: Builder = (k) => {
  plot(k, rect(2.9, 2.3), '#cbbfae', 0.05, 'stone');
  k.at(0, 0.05, -0.35, 0, 1, (b) => {
    b.use('plain', '#a9c4c9').block(0, 0, 0, 0.92, 1.55, 0.85); for (let i = 0; i < 90; i += 1) b.use('glass', ['#5fa3b5', '#8fc4a8', '#d8a94a', '#c97a8a'][i % 4]).lean((Math.sin(i * 12.9) * 0.5) * 0.86, 0.5 + ((i * 0.618) % 1) * 1, 0.426, [Math.PI / 2, 0, 0], 1, (d) => d.round(0, 0, 0, 0.02, 0.02, 0.008, 7));
    b.use('stone', '#ecdfc6'); for (const x of [-0.33, -0.11, 0.11, 0.33]) b.tube([vec(x, 0, 0.47), vec(x * 0.9, 0.16, 0.48), vec(x * 1.05, 0.38, 0.47)], (t) => mix(0.035, 0.024, Math.sin(t * Math.PI)), 8); b.use('plain', '#4a3b30').block(0, 0.02, 0.425, 0.78, 0.34, 0.01);
    for (let i = 0; i < 3; i += 1) b.use('rock', '#ecdfc6').lump((i - 1) * 0.27, 0.52, 0.44, 0.15, 0.13, 0.05, 0.12, i, 2).use('glass', '#4d6474').lump((i - 1) * 0.27, 0.52, 0.462, 0.11, 0.095, 0.04, 0.08, i + 4, 2);
    for (let f = 0; f < 3; f += 1) for (let i = 0; i < 3; i += 1) { const [x, y] = [(i - 1) * 0.27, 0.76 + f * 0.25]; b.use('glass', '#4d6474').block(x, y, 0.424, 0.11, 0.17, 0.015); b.use('skin', '#f6f0e0').lump(x, y + 0.03, 0.47, 0.082, 0.045, 0.05, 0.1, i + f, 1).use('plain', '#4a3b30').ball(x - 0.03, y + 0.045, 0.515, 0.018, 0.013, 0.012, 6).ball(x + 0.03, y + 0.045, 0.515, 0.018, 0.013, 0.012, 6); }
    // The roof is the back of a dragon.
    const spine = (t: number) => vec(mix(-0.46, 0.46, t), 1.6 + 0.3 * Math.sin(t * 2.5 + 0.25) + 0.03 * Math.sin(t * 20), 0.22); b.use('tile', '#5fa08f').sheet(16, 5, (s, t) => { const p = spine(s); return [p.x, mix(1.52, p.y, Math.sin((t * Math.PI) / 2)), mix(0.45, 0.2, t)]; }).sheet(16, 4, (s, t) => { const p = spine(s); return [p.x, mix(p.y, 1.52, t), mix(0.2, -0.42, t)]; }); for (let i = 0; i <= 14; i += 1) { const p = spine(i / 14); b.use('skin', ['#e2583e', '#f0a63a', '#8fb04a', '#5fa3b5'][i % 4]).ball(p.x, p.y + 0.015, p.z, 0.038, 0.035, 0.04, 8); }
    b.use('stone', '#ecdfc6').lathe(-0.27, 0.3, [[0.085, 1.45], [0.08, 1.9], [0.045, 2.02], [0.055, 2.06], [0, 2.12]], 12).block(-0.27, 2.1, 0.3, 0.02, 0.14, 0.02).block(-0.27, 2.15, 0.3, 0.1, 0.022, 0.022).block(-0.27, 2.15, 0.3, 0.022, 0.022, 0.1); for (const x of [0.15, 0.25, 0.35]) b.use('skin', '#8fc4a8').lathe(x, -0.25, [[0.03, 1.6], [0.025, 1.86], [0.045, 1.92], [0, 2]], 8);
  });
  k.at(-0.93, 0.05, -0.35, 0, 1, (b) => { b.use('plain', '#e3cfa8').block(0, 0, 0, 0.82, 1.45, 0.82); for (let f = 0; f < 5; f += 1) for (let i = 0; i < 4; i += 1) { pane(b, (i - 1.5) * 0.18, 0.08 + f * 0.27, 0.41, 0.085, 0.17); if (f) b.use('metal', '#3f4348').block((i - 1.5) * 0.18, 0.06 + f * 0.27, 0.44, 0.13, 0.05, 0.05); } b.use('tile', '#c98a5a').at(0, 1.45, 0.38, 0, 1, (g) => g.slab([[-0.41, 0], [0.41, 0], [0.41, 0.1], [0.25, 0.1], [0.25, 0.22], [0.1, 0.22], [0.1, 0.34], [-0.1, 0.34], [-0.1, 0.22], [-0.25, 0.22], [-0.25, 0.1], [-0.41, 0.1]], 0.06)); });
  k.at(0.92, 0.05, -0.35, 0, 1, (b) => { b.use('stone', '#cdbb9c').block(0, 0, 0, 0.8, 1.35, 0.82); for (let f = 0; f < 5; f += 1) for (let i = 0; i < 4; i += 1) pane(b, (i - 1.5) * 0.18, 0.08 + f * 0.25, 0.41, 0.08, 0.16); b.use('stone', '#ddceb2'); cornice(b, 0.8, 0.82, 1.33, 0.04, 0.07); b.use('tile', '#66747f').stack([[rect(0.78, 0.8), 1.4], [rect(0.6, 0.6), 1.6]]); });
  for (const x of [-1.15, -0.4, 0.4, 1.15]) { tree(k, x, 0.62, 0.52, '#7ba055', 0.05); } for (const x of [-0.78, 0, 0.78]) streetLamp(k, x, 0.8, 0.44, 0.05);
  people(k, 13, 0, 0.62, 2.5, 0.5, 0.055);
};
/** The terrace of broken tiles, over the gate with its gingerbread roofs. */
export const parkGuell: Builder = (k) => {
  hill(k, 0, -0.35, 3.7, 2.6, (x, z) => 0.62 * Math.min(1, slopeOff(x, z - 0.2, 3.7, 2.6) * 1.6) - 0.1, '#8fa65f', 'leaves', 22);
  k.use('ground', '#dccba6').block(0, 0, 0.95, 3.1, 0.05, 1);
  k.use('stone', '#d8c6a0').block(0, 0.02, -0.35, 1.8, 0.5, 0.95).use('stone', '#ece0c6'); for (let i = 0; i < 7; i += 1) for (let j = 0; j < 2; j += 1) k.round(-0.78 + i * 0.26, 0.05, 0.22 - j * 0.16, 0.036, 0.045, 0.46, 9);
  k.block(0, 0.51, -0.18, 1.86, 0.07, 1.05).use('ground', '#d9c79e').lid(rect(1.8, 0.98), 0.585, 0, -0.18);
  const bench = (s: number): P2 => [mix(-0.92, 0.92, s), 0.32 + 0.055 * Math.sin(s * 26)];
  ['#5fa3b5', '#f0b83a', '#e9e4da', '#d8703a', '#7fae58'].forEach((tone, i) => { for (let j = i; j < 40; j += 5) k.use('skin', tone).tube([vec(bench(j / 40)[0], 0.62, bench(j / 40)[1]), vec(bench((j + 1.05) / 40)[0], 0.62, bench((j + 1.05) / 40)[1])], 0.036, 6); });
  // The stairs and the lizard.
  stairs(k, 0, 0.42, 0.5, 0.4, 0.62, 0.04, '#ece0c6'); k.at(0, 0.2, 0.86, 0, 1, (l) => { l.use('skin', '#4f9fb5').tube([vec(0, 0.1, -0.12), vec(0.03, 0.09, 0), vec(-0.02, 0.06, 0.1), vec(0.02, 0.05, 0.17)], (t) => 0.02 + 0.03 * Math.sin(t * Math.PI), 8).use('skin', '#f0b83a').lump(0.02, 0.06, 0.18, 0.035, 0.028, 0.045, 0.1, 2, 1).use('skin', '#d8703a'); for (const s of [-1, 1]) for (const z of [-0.04, 0.08]) l.tube([vec(0, 0.07, z), vec(s * 0.06, 0.07, z), vec(s * 0.075, 0.01, z + 0.02)], 0.011, 5); });
  for (const s of [-1, 1]) k.at(s * 0.92, 0.05, 1, 0, 1, (h) => { h.use('stone', '#c49a6c').stack([[soft(0.42, 0.36, 0.1), 0], [soft(0.38, 0.32, 0.1), 0.34]]); for (const x of [-0.09, 0.09]) pane(h, x, 0.12, 0.17, 0.07, 0.13); h.use('skin', '#f7f1e2').lathe(0, 0, [[0.27, 0.33], [0.29, 0.38], [0.22, 0.46], [0.12, 0.5], [0.08, 0.6]], 16).use('skin', s > 0 ? '#5fa3b5' : '#c9695c').lathe(0, 0, [[0.09, 0.58], [0.13, 0.64], [0.07, 0.72], [0, 0.75]], 12); if (s > 0) h.use('skin', '#5fa3b5').lathe(0.02, -0.06, [[0.05, 0.6], [0.04, 0.98], [0.02, 1.12]], 9).use('plain', '#fbf8f0').block(0.02, 1.12, -0.06, 0.012, 0.1, 0.012).block(0.02, 1.16, -0.06, 0.06, 0.012, 0.012); });
  for (const [x, z] of [[-1.35, 0.35], [1.35, 0.35], [-1.1, -0.65], [1.1, -0.65], [-0.4, -1.15], [0.5, -1.15]]) palm(k, x, z, 0.56, 0.2); people(k, 9, 0, 0, 1.4, 0.35, 0.59); people(k, 6, 0, 1.25, 1.2, 0.2, 0.055);
};
/** The great fountain in front of its palace. */
export const trevi: Builder = (k) => {
  plot(k, rect(2.9, 2.3), '#cfc4b2', 0.05, 'stone');
  k.use('stone', '#e6dac2').block(0, 0.05, -0.62, 2.35, 1.35, 0.55).use('stone', '#f1e8d6'); cornice(k, 2.35, 0.55, 1.36, 0.05, 0.09, 0, -0.62);
  for (const s of [-1, 1]) for (let i = 0; i < 2; i += 1) for (const y of [0.42, 0.9]) pane(k, s * (0.62 + i * 0.36), y, -0.345, 0.12, 0.26, '#f1e8d6'); for (const x of [-1.1, -0.44, 0.44, 1.1]) column(k, x, -0.31, 0.95, 0.045, 0.4, 12);
  k.use('stone', '#f1e8d6').block(0, 0.05, -0.32, 0.95, 1.38, 0.12).block(0, 1.43, -0.42, 1, 0.3, 0.3); cornice(k, 1, 0.3, 1.72, 0.04, 0.06, 0, -0.42); for (const x of [-0.4, -0.14, 0.14, 0.4]) k.lathe(x, -0.27, [[0.03, 1.78], [0.026, 1.88], [0.012, 1.92], [0.02, 1.96], [0, 1.99]], 7);
  k.at(0, 0.45, -0.25, 0, 1, (a) => a.use('stone', '#cbbda3').slab(arch(0.42, 0.78), 0.012).use('stone', '#f6f0e2').lathe(0, 0.08, [[0.07, 0], [0.055, 0.14], [0.065, 0.3], [0.02, 0.36], [0.035, 0.42], [0, 0.48]], 10).tube([vec(0.05, 0.28, 0.08), vec(0.15, 0.36, 0.12)], 0.018, 6).tube([vec(-0.05, 0.28, 0.08), vec(-0.12, 0.2, 0.13)], 0.018, 6));
  for (let i = 0; i < 24; i += 1) { const x = -1.05 + ((i * 0.618) % 1) * 2.1; const z = -0.2 + ((i * 0.38) % 1) * 0.34; k.use('rock', i % 2 ? '#ddd0b5' : '#cbbda3').lump(x, 0.18, z, 0.15, 0.16 - z * 0.2, 0.12, 0.3, i, 1); }
  for (const s of [-1, 1]) k.use('skin', '#f6f0e2').at(s * 0.48, 0.32, 0.14, -s * 0.5, 1, (h) => { h.lump(0, 0.06, 0, 0.07, 0.075, 0.15, 0.1, s).tube([vec(0, 0.09, 0.11), vec(0, 0.2, 0.18), vec(0, 0.19, 0.25)], 0.03, 7).beam(vec(0.035, 0.04, 0.12), vec(0.04, 0.05, 0.25), 0.02).beam(vec(-0.035, 0.04, 0.12), vec(-0.04, 0.09, 0.24), 0.02); });
  k.use('stone', '#ddd0b5').stack([[soft(2.1, 1, 0.45), 0.05], [soft(2.1, 1, 0.45), 0.14]], 0, 0.52).use('water', '#5fbfd0').lid(soft(1.98, 0.88, 0.4), 0.145, 0, 0.52);
  k.use('water', '#d5eff5'); for (let i = 0; i < 9; i += 1) k.cable(vec(-0.6 + i * 0.15, 0.36, 0.14), vec(-0.66 + i * 0.165, 0.15, 0.4), -0.05, 0.014, 7);
  people(k, 14, 0, 1.08, 2.4, 0.12, 0.055);
};
/** A lake front or park with a tall jet of water. */
export const parkFountain: Builder = (k) => {
  plot(k, ring(38, 1.75, 0), '#a3b978', 0.04);
  k.use('ground', '#dccfb8').lid(ring(36, 1.22, 0), 0.046); k.use('stone', '#d8ccb6').lathe(0, 0, [[0.86, 0.04], [0.86, 0.14], [0.8, 0.16], [0.78, 0.1]], 40).use('water', '#5fbfd0').lid(ring(36, 0.79), 0.125).use('stone', '#d8ccb6').lathe(0, 0, [[0.14, 0.1], [0.07, 0.3], [0.4, 0.42], [0.42, 0.46], [0.08, 0.45], [0.05, 0.68], [0.22, 0.75], [0.23, 0.78], [0.04, 0.78], [0.03, 0.9], [0, 0.94]], 28);
  k.use('water', '#d5eff5').lathe(0, 0, [[0.03, 0.9], [0.022, 1.5], [0.04, 1.62], [0, 1.68]], 9); around(12, (x, z) => k.cable(vec(x * 0.41, 0.46, z * 0.41), vec(x * 0.62, 0.13, z * 0.62), -0.06, 0.011, 8)); around(8, (x, z) => k.cable(vec(x * 0.02, 1.5, z * 0.02), vec(x * 0.3, 0.5, z * 0.3), -0.3, 0.009, 10)); around(10, (x, z) => k.cable(vec(x * 0.74, 0.13, z * 0.74), vec(x * 0.42, 0.13, z * 0.42), -0.32, 0.008, 9), 0.3);
  around(8, (x, z, a, i) => { k.at(x * 1.48, 0.04, z * 1.48, Math.PI / 2 - a, 1, (b) => b.use('leaves', '#7fa55a').block(0, 0, 0, 0.62, 0.05, 0.2).use('leaves', ['#e07a9a', '#f0c25a', '#b98ad0', '#e2643f'][i % 4]).block(0, 0.05, 0, 0.52, 0.035, 0.12)); tree(k, Math.cos(a + 0.39) * 1.52, Math.sin(a + 0.39) * 1.52, 0.52, '#6c9853', 0.03); });
  around(6, (x, z, a) => k.at(x * 1.1, 0.046, z * 1.1, -Math.PI / 2 - a, 1, (b) => b.use('wood', '#9a6c46').block(0, 0.06, 0, 0.26, 0.014, 0.08).block(0, 0.09, -0.045, 0.26, 0.06, 0.012).use('metal', '#43474c').block(-0.1, 0, 0, 0.014, 0.06, 0.07).block(0.1, 0, 0, 0.014, 0.06, 0.07)), 0.5);
  people(k, 13, 0, 0, 2.1, 2.1, 0.05);
};
