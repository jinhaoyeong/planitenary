import { TAU, around, corners, mix, rect, ring, soft, vec, type Builder, type Kit, type P2, type P3 } from '../kit';
import { LOOKS, TONE, arcade, arch, bush, cornice, flag, hall, pagoda, palm, pane, people, plot, pond, railing, rockAt, stairs, streetLamp, tree, type HallLook } from './parts';
import { boat } from './outings';
import { skyscraper } from './towers';

/** What the maps of other countries name again and again and no other model looked like: harbours, ships, the towers and temples of one country only. */

const turns = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
const trees = (k: Kit, spots: [x: number, z: number][], h = 0.46, tone: string = '#6f9d55') => spots.forEach(([x, z], i) => tree(k, x, z, h * (0.88 + (i % 3) * 0.12), tone, 0.03));
/** Cloth, petals and sails: seen from both sides. */
const leaf = (k: Kit, across: number, up: number, spot: (s: number, t: number) => P3) => k.sheet(across, up, spot).sheet(across, up, spot, undefined, true);

/* ---------- Mosques, temples and houses of prayer ---------- */

const JADE: HallLook = { ...LOOKS.cn, pillar: '#8f3a2a', wall: '#efe7d8', door: '#6f4a35', bracket: '#4c8a78', tile: '#4d7a68', ridge: '#3c6454', gable: '#efe7d8', horns: '#3c6454', sweep: 0.17, sag: 0.64 };
const crescent = (k: Kit, x: number, y: number, z: number, r: number) => {
  const outer = Array.from({ length: 15 }, (_, i): P2 => { const a = -0.9 + (i / 14) * (Math.PI + 1.8); return [Math.cos(a) * r, Math.sin(a) * r]; });
  const inner = Array.from({ length: 15 }, (_, i): P2 => { const a = Math.PI + 0.72 - (i / 14) * (Math.PI + 1.44); return [Math.cos(a) * r * 0.76, r * 0.3 + Math.sin(a) * r * 0.76]; });
  k.use('metal', TONE.gold).round(x, y - r * 2, z, 0.008, 0.014, r * 1.05, 6).at(x, y, z, 0, 1, (c) => c.slab([...outer, ...inner], 0.014));
};
/** A mosque of old China: tiled halls round a court, a moon tower in the middle, and only a crescent to tell it by. */
export const chineseMosque: Builder = (k) => {
  plot(k, rect(3.3, 3.1), '#c9c0b0', 0.04, 'stone');
  hall(k, 0, -0.82, 1.75, 0.92, { look: JADE, h: 0.42, base: 0.1, eave: 0.21, y: 0.04 });
  for (const side of [-1, 1]) hall(k, side * 1.18, 0.28, 0.95, 0.42, { look: JADE, h: 0.3, base: 0.05, eave: 0.13, y: 0.04, turn: -side * (Math.PI / 2), steps: false });
  const high = pagoda(k, 0, 0.42, { look: JADE, sides: 6, r: 0.3, floors: 2, h: 0.32, eave: 0.16, roof: 0.13, base: 0.08, y: 0.04, spire: false });
  crescent(k, 0, 0.04 + high + 0.2, 0.42, 0.075);
  k.use('brick', '#b9ada0').block(-1.02, 0.04, 1.42, 1.1, 0.26, 0.07).block(1.02, 0.04, 1.42, 1.1, 0.26, 0.07).use('tile', '#4d7a68').gable(-1.02, 0.3, 1.42, 1.14, 0.06, 0.15).gable(1.02, 0.3, 1.42, 1.14, 0.06, 0.15);
  hall(k, 0, 1.4, 0.72, 0.24, { look: JADE, h: 0.36, base: 0.03, eave: 0.12, y: 0.04, steps: false, walls: 'open' });
  trees(k, [[-0.55, 0.95], [0.55, 0.95], [-1.48, -1.3], [1.48, -1.3]], 0.44);
  people(k, 9, 0, 0.98, 0.9, 0.3, 0.045);
};

/** A house of prayer like a half-open lotus: three rings of marble petals above nine pools. */
export const lotusTemple: Builder = (k) => {
  plot(k, ring(36, 1.78), '#93ad6b', 0.03, 'leaves');
  k.use('ground', '#d9c3a4').lid(ring(36, 1.36), 0.036).use('stone', '#e6ddcd').stack([[ring(36, 0.98), 0.02], [ring(36, 0.94), 0.12]]);
  around(9, (x, z, angle) => k.at(x * 1.13, 0.037, z * 1.13, Math.PI / 2 - angle, 1, (p) => {
    p.use('stone', '#e9e1d2').stack([[ring(14, 0.215, 0, 0.78), 0], [ring(14, 0.215, 0, 0.78), 0.03]]).use('water', '#6fb4c8').lid(ring(14, 0.185, 0, 0.76), 0.032);
  }), TAU / 18);
  const petal = (angle: number, wide: number, high: number, foot: number, tip: number, belly: number) => {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    leaf(k, 6, 9, (s, t) => {
      const across = (s - 0.5) * 2;
      const w = wide * Math.sqrt(Math.max(0, 1 - t ** 2.6)) * (0.86 + 0.3 * Math.sin(t * Math.PI));
      const out = mix(foot, tip, t) + belly * Math.sin(t * Math.PI * 0.9) - across * across * w * 0.42;
      return [cos * out - sin * across * w, 0.1 + high * t, sin * out + cos * across * w];
    });
  };
  k.use('skin', '#f1eee6'); around(9, (_x, _z, angle) => petal(angle, 0.29, 0.42, 0.76, 1.06, 0.06));
  k.use('skin', '#f7f5ef'); around(9, (_x, _z, angle) => petal(angle, 0.31, 0.78, 0.74, 0.5, 0.2), TAU / 18);
  k.use('skin', '#fdfcf8'); around(9, (_x, _z, angle) => petal(angle, 0.25, 1.12, 0.56, 0.1, 0.24));
  k.use('glass', '#8fb2c0').dome(0, 0.62, 0, 0.32, 0.36, 0, 18);
  around(14, (x, z, _a, i) => { if (i === 3 || i === 4) return; if (i % 2) palm(k, x * 1.6, z * 1.6, 0.42, 0.03); else bush(k, x * 1.58, z * 1.58, 0.09, '#6f9a52', 0.02); });
  people(k, 10, 0, 1.52, 0.7, 0.3, 0.04);
};

/** One curved tower of a northern Hindu temple, ribbed, with its cushion of stone and pot on top. */
const shikhara = (k: Kit, x: number, z: number, wide: number, high: number, y: number, tone: string) => k.at(x, y, z, 0, 1, (s) => {
  // A square with its corners cut back in steps.
  const corner: P2[] = [[0.5, 0.3], [0.42, 0.3], [0.42, 0.42], [0.3, 0.42], [0.3, 0.5]];
  const outline = (g: number): P2[] => turns.flatMap((turn) => corner.map(([a, b]): P2 => [(a * Math.cos(turn) - b * Math.sin(turn)) * g, (a * Math.sin(turn) + b * Math.cos(turn)) * g]));
  const steps = 11;
  s.use('stone', tone).stack(Array.from({ length: steps + 1 }, (_, i): [P2[], number] => { const t = i / steps; return [outline(wide * (1 - 0.74 * t ** 1.9)), t * high]; }));
  for (let i = 1; i < steps; i += 1) { const t = i / steps; s.stack([[outline(wide * (1.03 - 0.74 * t ** 1.9)), t * high - 0.008], [outline(wide * (1.03 - 0.74 * t ** 1.9)), t * high + 0.012]]); }
  s.lathe(0, 0, [[wide * 0.12, high], [wide * 0.12, high + wide * 0.05], [wide * 0.2, high + wide * 0.09], [wide * 0.2, high + wide * 0.17], [wide * 0.09, high + wide * 0.21]], 16).use('metal', TONE.gold).lathe(0, 0, [[wide * 0.05, high + wide * 0.2], [wide * 0.09, high + wide * 0.28], [wide * 0.03, high + wide * 0.36], [0, high + wide * 0.5]], 10);
});
/** A Hindu temple of the north: a carved tower over the shrine, domed halls before it, all of pink stone. */
export const northTemple: Builder = (k) => {
  const [stone, pale] = ['#d79a78', '#efd9c0'];
  plot(k, rect(3.2, 3.2), '#93ad6b', 0.03, 'leaves'); k.use('stone', '#d8c2a6').block(0, 0, 0.05, 2.5, 0.05, 2.75);
  k.use('stone', pale).block(0, 0.04, -0.2, 2, 0.14, 1.9).use('stone', stone).block(0, 0.18, -0.2, 1.86, 0.05, 1.76); stairs(k, 0, 0.92, 0.7, 0.18, 0.36, 0.05, pale);
  k.use('stone', stone).block(0, 0.23, -0.62, 0.92, 0.42, 0.8); cornice(k, 0.92, 0.8, 0.62, 0.03, 0.06, 0, -0.62);
  shikhara(k, 0, -0.62, 0.86, 1.36, 0.67, stone);
  for (const side of [-1, 1]) { k.use('stone', stone).block(side * 0.68, 0.23, -0.62, 0.42, 0.28, 0.5); shikhara(k, side * 0.68, -0.62, 0.42, 0.62, 0.51, '#e0a988'); }
  // The hall before the shrine: open between its pillars, under a stepped dome.
  for (const [px, pz] of [[-0.5, 0.52], [-0.17, 0.52], [0.17, 0.52], [0.5, 0.52], [-0.5, 0.18], [0.5, 0.18], [-0.5, -0.12], [0.5, -0.12]]) k.use('stone', pale).round(px, 0.23, pz, 0.034, 0.042, 0.36, 8);
  k.use('stone', stone).block(0, 0.59, 0.2, 1.2, 0.07, 0.86); for (let i = 0; i < 4; i += 1) k.use('stone', i % 2 ? pale : stone).stack([[ring(12, 0.44 - i * 0.09), 0.66 + i * 0.075], [ring(12, 0.4 - i * 0.09), 0.735 + i * 0.075]], 0, 0.2);
  k.use('stone', pale).dome(0, 0.95, 0.2, 0.13, 0.1, 0, 14).use('metal', TONE.gold).lathe(0, 0.2, [[0.03, 1.04], [0.04, 1.08], [0, 1.17]], 8);
  for (const [x, z] of [[-0.82, 0.58], [0.82, 0.58]]) { corners(0.1, 0.1, (px, pz) => k.use('stone', pale).round(x + px, 0.23, z + pz, 0.016, 0.018, 0.22, 6)); k.use('stone', stone).block(x, 0.45, z, 0.3, 0.03, 0.3).dome(x, 0.48, z, 0.13, 0.12, 0.3, 14); }
  flag(k, 0, 2.55, -0.62, 0.34, '#e8792f');
  for (const x of [-1.4, 1.4]) for (const z of [-1.2, 0, 1.2]) palm(k, x, z, 0.5, 0.03);
  people(k, 12, 0, 1.38, 1.2, 0.2, 0.05);
};

/** A Sikh house of worship: white marble, golden domes, a pool to walk round and a tall saffron flag. */
export const gurdwara: Builder = (k) => {
  const gold = '#e8b440';
  plot(k, rect(3.4, 3.2), '#e4dccd', 0.04, 'stone');
  k.use('skin', '#f3efe6').block(0, 0.04, 0.72, 2.5, 0.03, 1.2).use('water', '#69aec4').lid(rect(2.2, 0.95), 0.078, 0, 0.72);
  const bulb = (x: number, y: number, z: number, r: number) => { k.use('skin', '#f7f4ec').stack([[ring(12, r * 1.04), y], [ring(12, r * 1.04), y + r * 0.35]], x, z).use('metal', gold).dome(x, y + r * 0.35, z, r, r * 1.05, 0.62, 18).lathe(x, z, [[r * 0.13, y + r * 1.75], [r * 0.17, y + r * 1.9], [r * 0.04, y + r * 2.05], [0, y + r * 2.4]], 8); };
  k.use('skin', '#f7f4ec').block(0, 0.04, -0.72, 2.3, 0.5, 1.1).use('skin', '#fffdf8'); cornice(k, 2.3, 1.1, 0.5, 0.04, 0.07, 0, -0.72); k.use('skin', '#f7f4ec').block(0, 0.57, -0.72, 1.5, 0.42, 0.86); k.use('skin', '#fffdf8'); cornice(k, 1.5, 0.86, 0.95, 0.04, 0.07, 0, -0.72);
  k.use('skin', '#fdfbf5'); arcade(k, 0, 0.06, -0.16, 2.2, 0.44, 9, { depth: 0.06, kind: 'pointed', behind: '#7d6a55' }); k.use('skin', '#fdfbf5'); arcade(k, 0, 0.6, -0.28, 1.42, 0.35, 7, { depth: 0.05, kind: 'pointed', behind: '#7d6a55' });
  k.use('metal', gold).block(0, 0.55, -0.15, 2.36, 0.022, 0.05).block(0, 1.02, -0.27, 1.56, 0.022, 0.05);
  bulb(0, 1.02, -0.72, 0.34); corners(0.64, 0.32, (x, z) => bulb(x, 1.02, -0.72 + z, 0.1)); corners(1.05, 0.44, (x, z) => bulb(x, 0.57, -0.72 + z, 0.11));
  k.use('plain', '#e98a2f').round(1.42, 0.04, -0.1, 0.02, 0.03, 1.75, 8); flag(k, 1.42, 1.62, -0.1, 0.34, '#e98a2f');
  k.use('skin', '#f7f4ec'); railing(k, [[-1.2, 1.3], [1.2, 1.3]], 0.05, 0.09, 0.12);
  for (const [x, z] of [[-1.52, 1.35], [1.52, 1.35], [-1.52, 0.4], [-1.52, -1.35], [1.52, -1.35]]) palm(k, x, z, 0.46, 0.03);
  people(k, 14, 0, 1.43, 2.5, 0.16, 0.05); people(k, 6, 0, 0.06, 1.9, 0.08, 0.075);
};

/** A Khmer temple mountain: steps of dark stone up to five towers like lotus buds. */
export const templeMountain: Builder = (k) => {
  const [stone, light] = ['#a3937c', '#b8a88f'];
  plot(k, rect(3.4, 3.3), '#86a45c', 0.03, 'leaves'); k.use('ground', '#c9b48f').block(0, 0, 1.2, 0.5, 0.035, 0.85);
  const tiers = [2.35, 1.86, 1.4]; const rise = 0.27;
  tiers.forEach((wide, i) => { const y = 0.02 + i * rise; k.use('stone', i % 2 ? light : stone).stack([[rect(wide + 0.08, wide + 0.08), y], [rect(wide + 0.08, wide + 0.08), y + 0.05], [rect(wide - 0.02, wide - 0.02), y + 0.09], [rect(wide - 0.02, wide - 0.02), y + rise - 0.06], [rect(wide + 0.05, wide + 0.05), y + rise - 0.03], [rect(wide + 0.05, wide + 0.05), y + rise]], 0, -0.12); });
  for (const turn of turns) k.at(0, 0, -0.12, turn, 1, (side) => tiers.forEach((wide, i) => { stairs(side, 0, wide / 2 + 0.13, 0.34, rise, 0.26, 0.02 + i * rise, light); for (const s of [-1, 1]) side.use('stone', stone).lump(s * 0.24, 0.1 + i * rise, wide / 2 + 0.12, 0.05, 0.08, 0.07, 0.2, i + s, 1); }));
  const top = 0.02 + rise * 3;
  const bud = (x: number, z: number, g: number) => k.at(x, top, z, 0, g, (t) => {
    t.use('stone', light).block(0, 0, 0, 0.36, 0.3, 0.36); for (const turn of turns) t.at(0, 0, 0, turn, 1, (a) => a.use('stone', light).block(0, 0, 0.19, 0.2, 0.28, 0.06).use('plain', '#4b4034').block(0, 0, 0.222, 0.1, 0.2, 0.01).use('stone', stone).slab([[-0.13, 0.26], [0.13, 0.26], [0, 0.42]], 0.1));
    t.use('stone', stone).lathe(0, 0, [[0.21, 0.3], [0.23, 0.36], [0.2, 0.4], [0.215, 0.48], [0.18, 0.52], [0.185, 0.6], [0.14, 0.64], [0.14, 0.71], [0.09, 0.75], [0.085, 0.81], [0.03, 0.86], [0, 0.95]], 14);
  });
  bud(0, -0.12, 1.12); corners(0.46, 0.46, (x, z) => bud(x, z - 0.12, 0.72));
  for (const [x, z, h] of [[-1.42, 0.9, 0.7], [1.42, 1, 0.62], [-1.45, -1.2, 0.75], [1.45, -1.15, 0.8], [1.5, 0, 0.55]]) tree(k, x, z, h, '#5f8f4a', 0.02);
  for (const [x, z] of [[-0.62, 1.42], [0.72, 1.38], [-1.05, 1.32]]) rockAt(k, x, z, 0.09, 0.02, stone); people(k, 9, 0, 1.36, 0.6, 0.4, 0.04);
};

/** What is left of a place older than its city: the feet of its walls, the stones its pillars stood on, and one house put up again. */
export const digSite: Builder = (k) => {
  plot(k, soft(3.4, 3, 0.4), '#93ad6b', 0.03, 'leaves'); k.use('ground', '#c4ab84').lid(soft(2.5, 1.9, 0.2), 0.036, 0.1, -0.1);
  k.use('stone', '#a99f90'); for (const [x, z, w, d] of [[-0.2, -0.85, 1.7, 0.09], [-1.02, -0.3, 0.09, 1.1], [0.62, -0.4, 0.09, 0.9], [-0.55, 0.22, 0.9, 0.09], [0.35, 0.02, 0.5, 0.09]]) { k.block(x, 0.03, z, w, 0.09, d); }
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3; j += 1) k.use('stone', '#c2b8a8').round(-0.78 + i * 0.4, 0.035, -0.65 + j * 0.33, 0.055, 0.065, 0.05, 10);
  k.at(1.05, 0.03, 0.42, -0.35, 1, (h) => { h.use('ground', '#b29a74').stack([[ring(16, 0.46), 0], [ring(16, 0.42), 0.05]]).use('thatch', '#a58a58').lathe(0, 0, [[0.44, 0.04], [0.34, 0.24], [0.2, 0.5], [0.07, 0.72], [0.09, 0.76], [0, 0.82]], 18).use('plain', '#3d3026').at(0, 0.03, 0.37, 0, 1, (d) => d.slab(arch(0.2, 0.26, 0, 0, 'round', 5), 0.1)); });
  k.use('stone', '#8f8578').block(-1.15, 0.03, 0.95, 0.26, 0.05, 0.16).block(-1.15, 0.08, 0.95, 0.2, 0.42, 0.07); k.use('wood', '#7d5a3e'); railing(k, [[-0.7, 0.62], [0.55, 0.62]], 0.03, 0.09, 0.2);
  trees(k, [[-1.4, -1.05], [1.35, -1.05], [1.45, 1.05], [-1.42, 0.2]], 0.55); for (const [x, z] of [[0.2, 1.1], [-0.5, 1.15]]) bush(k, x, z, 0.1, '#7fa05a', 0.02); people(k, 7, -0.1, 0.86, 1.1, 0.2, 0.04);
};

/* ---------- Harbours and ships ---------- */

const hullOf = (l: number, w: number, bow = 0.62): P2[] => [[l * bow, 0], [l * 0.42, w * 0.34], [l * 0.24, w / 2], [-l * 0.4, w / 2], [-l * 0.47, w * 0.34], [-l * 0.47, -w * 0.34], [-l * 0.4, -w / 2], [l * 0.24, -w / 2], [l * 0.42, -w * 0.34]];
/** A white harbour ferry with two decks. */
const harbourFerry = (k: Kit, x: number, z: number, turn: number, tone: string, s = 1) => k.at(x, 0.02, z, turn, s, (f) => {
  f.use('skin', tone).stack([[hullOf(1.15, 0.3), -0.03], [hullOf(1.25, 0.36), 0.09]]).use('skin', '#f7f3ec').stack([[hullOf(1.25, 0.36), 0.09], [hullOf(1.3, 0.39), 0.15]]);
  f.use('windows', '#f7f3ec').block(-0.08, 0.15, 0, 0.92, 0.13, 0.3).use('wood', '#c9a57a').block(-0.08, 0.28, 0, 1, 0.014, 0.34).use('windows', '#f7f3ec').block(-0.02, 0.294, 0, 0.6, 0.11, 0.24).use('skin', '#e9e2d8').block(-0.02, 0.404, 0, 0.68, 0.016, 0.28).use('glass', '#58707c').block(0.22, 0.42, 0, 0.16, 0.08, 0.17).use('skin', tone).round(-0.2, 0.42, 0, 0.036, 0.042, 0.15, 10);
  f.use('metal', '#d8dcdd'); railing(f, [[-0.55, 0.165], [0.42, 0.165]], 0.294, 0.05, 0.1); railing(f, [[-0.55, -0.165], [0.42, -0.165]], 0.294, 0.05, 0.1);
});
/** A pier with its hall, and a ferry that is just about to leave. */
export const pier: Builder = (k) => {
  k.use('water', TONE.water).lid(soft(3.7, 3.1, 0.4), 0.02); const deck = 0.17;
  k.use('stone', '#8f867a'); for (let i = 0; i < 8; i += 1) for (const z of [-1.2, -0.7, -0.24]) k.round(-1.55 + i * 0.44, -0.16, z, 0.04, 0.045, 0.32, 7); for (let j = 0; j < 4; j += 1) for (const x of [0.14, 0.42]) k.round(x, -0.16, 0.12 + j * 0.36, 0.032, 0.036, 0.32, 7);
  k.use('stone', '#cfc6b6').block(0, deck - 0.05, -0.74, 3.5, 0.05, 1.25).use('wood', '#b08a62').block(0.28, deck - 0.04, 0.6, 0.44, 0.04, 1.5);
  // A hall of glass under a roof like a wave.
  k.use('glass', '#86a8b8').block(0, deck, -0.9, 2.2, 0.36, 0.62).use('plain', '#f3efe6'); for (let i = 0; i <= 8; i += 1) k.block(-1.1 + i * 0.275, deck, -0.585, 0.022, 0.36, 0.022);
  const wave = (lift: number) => (s: number, t: number): P3 => { const x = mix(-1.32, 1.32, s); return [x, deck + 0.4 + 0.11 * Math.sin(s * Math.PI * 3) * (0.5 + t * 0.5) + t * 0.05 + lift, mix(-1.32, -0.34, t)]; };
  k.use('metal', '#eef0ee').sheet(24, 4, wave(0.03), undefined, true).use('metal', '#d2d7d6').sheet(24, 4, wave(0));
  k.use('skin', '#d9775f').block(-1.42, deck, -0.62, 0.2, 0.86, 0.2).use('plain', '#f7f3ec').at(-1.42, deck + 0.7, -0.515, 0, 1, (c) => c.slab(ring(16, 0.07), 0.012)).use('metal', '#4a5a60').hip(-1.42, deck + 0.86, -0.62, 0.26, 0.13, 0.26, 0);
  harbourFerry(k, -0.62, 0.62, Math.PI, '#3f6f8f'); harbourFerry(k, 1.18, 0.95, 1.9, '#b9503f', 0.62);
  k.use('metal', '#5e6c72'); railing(k, [[0.06, 0.02], [0.06, 1.32]], deck, 0.08, 0.16); railing(k, [[0.5, 0.02], [0.5, 1.32]], deck, 0.08, 0.16); railing(k, [[0.62, -0.14], [1.7, -0.14]], deck, 0.08, 0.16);
  for (const x of [-0.95, 0.85, 1.55]) streetLamp(k, x, -0.24, 0.42, deck); for (const [x, tone] of [[1.05, '#d8dce0'], [1.3, '#c9493f'], [1.55, '#3f6fa0']] as const) flag(k, x, deck, -1.2, 0.7, tone);
  people(k, 12, 0.1, -0.36, 2.5, 0.22, deck); people(k, 5, 0.28, 0.75, 0.24, 0.9, deck);
};
/** Little boats out on the water, for a lake or a bay that is a sight by itself. */
export const boats: Builder = (k) => {
  k.use('water', TONE.water).lid(soft(3, 2.6, 0.6), 0.02);
  const sail = (x: number, z: number, turn: number, s: number, hull: string, tone: string) => k.at(x, 0.02, z, turn, s, (b) => {
    b.use('wood', hull).stack([[hullOf(0.8, 0.2), -0.03], [hullOf(0.92, 0.27), 0.09]]).use('wood', '#d8b98c').lid(hullOf(0.88, 0.24), 0.092).use('wood', '#8a623f').round(0.06, 0.09, 0, 0.01, 0.016, 0.98, 7).beam(vec(0.05, 0.2, 0), vec(-0.4, 0.2, 0.06), 0.014);
    b.use('plain', tone); leaf(b, 4, 6, (u, t) => { const long = 0.44 * (1 - t); return [0.045 - u * long, 0.22 + t * 0.78, Math.sin(u * Math.PI * 0.9) * 0.085 * (1 - t) + u * 0.05]; }); leaf(b, 3, 5, (u, t) => { const long = 0.32 * (1 - t); return [0.08 + u * long, 0.16 + t * 0.66, Math.sin(u * Math.PI) * 0.05 * (1 - t)]; });
  });
  sail(-0.35, -0.45, 0.5, 1, '#f3efe6', '#fbf8f1'); sail(0.72, 0.2, 0.75, 0.82, '#3f6f8f', '#f6dcae'); sail(-0.85, 0.6, 0.35, 0.68, '#b9503f', '#fbf8f1'); boat(k, 0.15, 0.82, 0.6, '#d9775f', 0.03);
  k.use('skin', '#e0533d').lathe(1.12, -0.72, [[0.06, 0], [0.065, 0.06], [0.03, 0.13], [0.015, 0.24]], 10).use('lamp', '#ffe2a8').ball(1.12, 0.26, -0.72, 0.018, 0.018, 0.018, 7);
};
/** A grey warship at its berth, open to visitors. */
export const museumShip: Builder = (k) => {
  k.use('water', TONE.water).lid(soft(4, 2.7, 0.3), 0.02).use('stone', '#cfc6b6').block(0, -0.12, -1.02, 3.9, 0.3, 0.6);
  k.at(0, 0.02, 0.12, 0, 1, (s) => {
    const [grey, pale] = ['#8d989f', '#a9b3b8'];
    s.use('skin', '#7c3f38').stack([[hullOf(3, 0.44, 0.57), -0.08], [hullOf(3.06, 0.5, 0.58), 0.02]]).use('skin', grey).stack([[hullOf(3.06, 0.5, 0.58), 0.02], [hullOf(3.2, 0.62, 0.6), 0.27]]).use('wood', '#b89c78').lid(hullOf(3.16, 0.58, 0.6), 0.272);
    s.use('skin', pale).block(0.05, 0.27, 0, 1.2, 0.13, 0.4).block(0.1, 0.4, 0, 0.8, 0.12, 0.32).block(0.3, 0.52, 0, 0.3, 0.26, 0.26).block(0.31, 0.78, 0, 0.36, 0.04, 0.34).use('glass', '#4a6070').block(0.32, 0.68, 0, 0.28, 0.06, 0.27);
    for (const x of [-0.12, -0.36]) s.use('skin', pale).lathe(x, 0, [[0.1, 0.5], [0.085, 0.82]], 14).use('plain', '#3a3f43').round(x, 0.82, 0, 0.086, 0.086, 0.03, 14);
    s.use('metal', '#7f8a90').round(0.3, 0.82, 0, 0.01, 0.022, 0.62, 7).beam(vec(0.3, 1.18, -0.16), vec(0.3, 1.18, 0.16), 0.012).round(-0.62, 0.4, 0, 0.008, 0.016, 0.6, 6);
    for (const [x, y, way] of [[0.98, 0.27, 1], [1.3, 0.27, 1], [-0.98, 0.27, -1]] as const) { const up = x === 0.98 ? 0.07 : 0; s.use('skin', pale).round(x, y, 0, 0.13, 0.14, 0.05 + up, 14).block(x, y + 0.05 + up, 0, 0.26, 0.09, 0.24).use('metal', '#6f7a80'); for (const z of [-0.06, 0, 0.06]) s.beam(vec(x + way * 0.1, y + 0.1 + up, z), vec(x + way * 0.42, y + 0.14 + up, z), 0.02); }
    s.use('metal', '#c8ced1'); for (const z of [-0.27, 0.27]) railing(s, [[-1.25, z], [0.75, z]], 0.27, 0.05, 0.1);
    const line = (from: P3, to: P3) => { for (let i = 1; i < 10; i += 1) { const t = i / 10; s.use('plain', ['#d8402f', '#f2c53a', '#3f6fb5', '#f7f3ec', '#3f9a5a'][i % 5]).block(mix(from[0], to[0], t), mix(from[1], to[1], t) - 0.05, 0, 0.05, 0.045, 0.004); } s.use('metal', '#c8ced1').beam(vec(...from), vec(...to), 0.004); };
    line([1.75, 0.34, 0], [0.3, 1.4, 0]); line([0.3, 1.4, 0], [-1.4, 0.34, 0]);
  });
  k.use('wood', '#b08a62').at(-0.5, 0.22, -0.52, 0, 1, (g) => g.beam(vec(0, -0.03, -0.3), vec(0, 0.09, 0.42), 0.02, 0.14)); k.use('windows', '#efe7d8').block(1.3, 0.18, -1.05, 0.6, 0.26, 0.34).use('metal', '#4f6a72').gable(1.3, 0.44, -1.05, 0.68, 0.12, 0.42);
  for (const x of [-1.6, -0.95, 0.35]) streetLamp(k, x, -0.85, 0.4, 0.18); people(k, 13, -0.3, -1.02, 2.2, 0.3, 0.18);
};
/** A tall ship with her sails set. */
export const tallShip: Builder = (k) => {
  k.use('water', TONE.water).lid(soft(3.4, 2.4, 0.3), 0.02).use('stone', '#cfc6b6').block(0, -0.12, -0.92, 3.3, 0.3, 0.5);
  k.at(0, 0.02, 0.1, 0, 1, (s) => {
    s.use('skin', '#7a4a34').stack([[hullOf(2, 0.34), -0.06], [hullOf(2.1, 0.42), 0.04]]).use('skin', '#2f353b').stack([[hullOf(2.1, 0.42), 0.04], [hullOf(2.26, 0.52), 0.26]]).use('metal', TONE.gold).stack([[hullOf(2.24, 0.51), 0.2], [hullOf(2.25, 0.515), 0.215]]).use('wood', '#c79f6e').lid(hullOf(2.2, 0.48), 0.262).use('wood', '#8a623f').block(-0.72, 0.26, 0, 0.42, 0.09, 0.3).block(0.15, 0.26, 0, 0.3, 0.07, 0.2);
    s.use('wood', '#8a623f').beam(vec(1.25, 0.28, 0), vec(1.8, 0.5, 0), 0.028);
    ([[0.72, 1.5], [0.05, 1.68], [-0.64, 1.34]] as const).forEach(([x, high]) => {
      s.use('wood', '#8a623f').round(x, 0.26, 0, 0.012, 0.028, high, 8);
      for (let i = 0; i < 4; i += 1) { const [y, w, h] = [0.26 + high * (0.24 + i * 0.185), 0.42 - i * 0.075, high * 0.165]; s.use('wood', '#8a623f').beam(vec(x, y + h, -w), vec(x, y + h, w), 0.016).use('plain', '#f7f1e3'); leaf(s, 6, 3, (u, t) => [x + 0.02 + 0.09 * Math.sin(u * Math.PI) * Math.sin(t * Math.PI * 0.85 + 0.2), y + t * h, (u - 0.5) * 2 * w * (1 - t * 0.08)]); }
    });
    s.use('metal', '#6b6259'); for (const [x, high] of [[0.72, 1.5], [0.05, 1.68], [-0.64, 1.34]]) for (const z of [-0.23, 0.23]) for (const o of [-0.1, 0.02]) s.beam(vec(x + o, 0.27, z), vec(x, 0.26 + high * 0.72, 0), 0.005); s.beam(vec(1.78, 0.49, 0), vec(0.72, 1.7, 0), 0.006).beam(vec(1.5, 0.38, 0), vec(0.72, 1.3, 0), 0.006);
    s.use('plain', '#f7f1e3'); leaf(s, 3, 5, (u, t) => [mix(1.7, 0.86, u) - t * 0.42 * (1 - u) * 1.6 + 0.001, 0.5 + t * 0.8 * u + 0.02, 0.05 * Math.sin(t * Math.PI)]); flag(s, -1.0, 0.3, 0, 0.42, '#3f6fa0');
  });
  k.use('wood', '#b08a62').at(-0.2, 0.2, -0.5, 0, 1, (g) => g.beam(vec(0, -0.02, -0.25), vec(0, 0.08, 0.38), 0.02, 0.13)); for (const x of [-1.35, 0.6, 1.35]) streetLamp(k, x, -0.76, 0.4, 0.18); people(k, 11, 0.1, -0.94, 2.4, 0.24, 0.18);
};

/* ---------- Towers one city is known by ---------- */

/** Silver arches in steps, triangular windows in them, and a needle on top. */
export const chrysler: Builder = skyscraper({ stone: '#dcd6ca', levels: [[1.1, 0.9, 0], [1.1, 0.9, 0.42], [0.88, 0.76, 0.43], [0.88, 0.76, 0.95], [0.62, 0.62, 0.96], [0.62, 0.62, 2.35]], crown: (k) => {
  k.use('stone', '#8f959a').block(0, -0.55, 0, 0.64, 0.05, 0.64); corners(0.31, 0.31, (x, z) => k.use('metal', '#dfe6ea').beam(vec(x, -0.12, z), vec(x * 1.32, -0.07, z * 1.32), 0.04));
  for (let i = 0; i < 6; i += 1) {
    const [w, y, h] = [0.58 - i * 0.088, i * 0.125, 0.42 - i * 0.035];
    for (const turn of [0, Math.PI / 2]) k.at(0, y, 0, turn, 1, (a) => { a.use('metal', i % 2 ? '#c9d3d9' : '#e2e9ec').slab(arch(w, h, 0, 0, 'round', 9), w * 0.985); for (const f of [-1, 1]) for (let j = 0; j < 5 - Math.floor(i / 2); j += 1) { const n = 5 - Math.floor(i / 2); const angle = Math.PI * ((j + 0.5) / n); const r = w * 0.36; const [cx, cy] = [Math.cos(angle) * r, h - w / 2 + Math.sin(angle) * r]; const t = w * 0.07; a.use('lamp', '#ffe9ba').at(cx, cy, f * w * 0.495, 0, 1, (p) => p.slab([[-t, -t * 0.7], [t, -t * 0.7], [0, t]], 0.008)); } });
  }
  k.use('metal', '#e2e9ec').lathe(0, 0, [[0.075, 0.82], [0.05, 0.98], [0.028, 1.2], [0.012, 1.55], [0.002, 1.95]], 8);
} });
/** A slim white pyramid with two wings near its top, on crossed legs. */
export const pyramidTower: Builder = (k) => {
  plot(k, soft(2.5, 2.4, 0.4), '#a9bd80', 0.04); k.use('stone', '#d8d3c9').block(0, 0.03, 0, 1.5, 0.05, 1.5);
  const [foot, high] = [1.06, 3.5]; const at = (y: number) => foot * (1 - (y - 0.36) / high);
  k.use('glass', '#7f97a5').block(0, 0.08, 0, 0.72, 0.28, 0.72).use('stone', '#ece7dc'); for (const turn of turns) k.at(0, 0, 0, turn, 1, (s) => { for (let i = 0; i < 5; i += 1) { const x = (i - 2) * (foot / 5); s.beam(vec(x - foot / 10, 0.08, foot / 2), vec(x, 0.37, foot / 2 - 0.02), 0.03).beam(vec(x + foot / 10, 0.08, foot / 2), vec(x, 0.37, foot / 2 - 0.02), 0.03); } });
  k.use('windows', '#f1ede3').stack([[rect(foot, foot), 0.36], [rect(at(3.02), at(3.02)), 3.02]]).use('metal', '#e8ecec').stack([[rect(at(3.02), at(3.02)), 3.02], [rect(0.012, 0.012), 0.36 + high - 0.04]]).use('lamp', '#fff1cf').ball(0, 0.36 + high - 0.03, 0, 0.022, 0.03, 0.022, 7);
  for (const side of [-1, 1]) k.use('stone', '#ece7dc').stack([[[[side * 0.12, -0.11], [side * (at(1.72) / 2 + 0.03), -0.11], [side * (at(1.72) / 2 + 0.03), 0.11], [side * 0.12, 0.11]], 1.72], [[[side * 0.05, -0.1], [side * (at(1.72) / 2 + 0.03), -0.1], [side * (at(1.72) / 2 + 0.03), 0.1], [side * 0.05, 0.1]], 2.74]]);
  for (let i = 1; i < 12; i += 1) { const y = 0.36 + i * 0.22; k.use('stone', '#ece7dc').stack([[rect(at(y) + 0.012, at(y) + 0.012), y], [rect(at(y) + 0.012, at(y) + 0.012), y + 0.022]]); }
  trees(k, [[-0.98, 0.95], [0.98, 0.95], [-0.98, -0.95], [0.98, -0.95], [0, -1.02]], 0.5, '#4f7d52'); people(k, 9, 0, 0.94, 1.4, 0.2, 0.045);
};
/** Eight leaning sheets of glass that never quite meet at the top. */
export const shard: Builder = (k) => {
  plot(k, soft(2.4, 2.3, 0.3), '#cbc4b7', 0.04, 'stone'); k.use('glass', '#8ba7b5').block(0.25, 0.04, 0.1, 1.55, 0.3, 1.25).use('metal', '#e6ebed').block(0.25, 0.34, 0.1, 1.62, 0.025, 1.32);
  const top = 4.05; const foot: P2[] = [[0.5, 0.2], [0.24, 0.5], [-0.26, 0.48], [-0.5, 0.18], [-0.48, -0.26], [-0.2, -0.5], [0.28, -0.47], [0.5, -0.2]];
  const at = (g: number): P2[] => foot.map(([x, z]) => [x * g, z * g]);
  k.use('glass', '#9dbccb').stack(Array.from({ length: 9 }, (_, i): [P2[], number] => { const t = i / 8; return [at(1 - t * 0.83), 0.36 + t * 3.05]; }));
  // Above the last floor each side goes on by itself, to its own height.
  foot.forEach(([x, z], i) => { const [nx, nz] = foot[(i + 1) % 8]; const [g, end] = [0.17, top - (i % 3) * 0.17 - (i % 2) * 0.1]; const t = (end - 0.36) / 3.68; const h = Math.max(0.02, 1 - t * 0.99); k.use('glass', '#b7d0da'); leaf(k, 1, 2, (s, v) => { const m = mix(g, h * 0.2, v); return [mix(x, nx, s) * m, mix(3.41, end, v), mix(z, nz, s) * m]; }); });
  k.use('metal', '#eef3f4'); foot.forEach(([x, z], i) => k.beam(vec(x, 0.36, z), vec(x * 0.17, 3.41, z * 0.17), 0.016).beam(vec(x * 0.17, 3.41, z * 0.17), vec(x * 0.05, top - (i % 3) * 0.17 - (i % 2) * 0.1, z * 0.05), 0.01)); for (let i = 1; i < 13; i += 1) { const t = i / 13; k.stack([[at((1 - t * 0.83) * 1.008), 0.36 + t * 3.05], [at((1 - t * 0.83) * 1.008), 0.368 + t * 3.05]]); }
  trees(k, [[-0.95, 0.85], [-1, -0.8], [1.02, -0.85]], 0.42); people(k, 11, 0, 0.98, 1.6, 0.2, 0.045);
};
/** A tower whose square foot turns into a square top set the other way: eight tall triangles of glass, and a mast. */
export const oneWorld: Builder = (k) => {
  plot(k, soft(2.6, 2.4, 0.4), '#a9bd80', 0.04); k.use('stone', '#d8d3c9').block(0, 0.03, 0, 1.7, 0.04, 1.6);
  const a = 0.45; const [low, top] = [0.62, 3.6]; const outline = (t: number): P2[] => turns.flatMap((turn): P2[] => { const corner = mix(a, a / 2, t); return [[corner, corner], [0, a]].map(([x, z]): P2 => [x * Math.cos(turn) - z * Math.sin(turn), x * Math.sin(turn) + z * Math.cos(turn)]); });
  k.use('glass', '#a9c3cf').block(0, 0.05, 0, a * 2, low - 0.05, a * 2).use('glass', '#8fb3c6').stack([[outline(0), low], [outline(1), top]]).use('metal', '#e9eef0').stack([[outline(1), top], [outline(1), top + 0.07]]);
  const [from, to] = [outline(0), outline(1)]; k.use('metal', '#e9eef0'); from.forEach(([x, z], i) => { if (i % 2) return; for (const j of [(i + 7) % 8, (i + 1) % 8]) k.beam(vec(x, low, z), vec(to[j][0], top, to[j][1]), 0.016); }); for (let i = 1; i < 12; i += 1) { const t = i / 12; const o = outline(t).map(([x, z]): P2 => [x * 1.006, z * 1.006]); k.stack([[o, mix(low, top, t)], [o, mix(low, top, t) + 0.008]]); }
  k.round(0, top + 0.07, 0, 0.15, 0.15, 0.03, 20).lathe(0, 0, [[0.035, top + 0.1], [0.026, top + 0.45], [0.014, top + 0.75], [0.002, top + 1.12]], 8);
  for (const s of [-1, 1]) { k.use('stone', '#e6e0d5').block(s * 0.95, 0.04, 0.75, 0.36, 0.05, 0.36).use('water', '#5d93a8').lid(rect(0.3, 0.3), 0.093, s * 0.95, 0.75); } trees(k, [[-1.02, -0.8], [1.02, -0.8], [-1.05, 0.1], [1.05, 0.1], [0, -1]], 0.42); people(k, 10, 0, 0.85, 1.1, 0.3, 0.045);
};

/** A Tibetan monastery on its slope: white houses with dark red tops, stepping up to a golden roof. */
export const hillMonastery: Builder = (k) => {
  plot(k, soft(3.4, 3, 0.4), '#b7a684', 0.03); const wall = (x: number, z: number, w: number, d: number, h: number, y: number, tone = '#f5f1e7') => k.at(x, y, z, 0, 1, (b) => {
    const at = (t: number) => rect(w * (1 - t * 0.07), d * (1 - t * 0.07)); b.use('plain', tone).stack([[at(0), -0.3], [at(0), 0], [at(1), h]]).use('plain', '#7a2f26').stack([[at(0.96).map(([px, pz]): P2 => [px * 1.02, pz * 1.03]), h - 0.07], [at(0.96).map(([px, pz]): P2 => [px * 1.02, pz * 1.03]), h]]).use('plain', '#f2e7cf').stack([[at(0.9).map(([px, pz]): P2 => [px * 1.05, pz * 1.06]), h], [at(0.9).map(([px, pz]): P2 => [px * 1.05, pz * 1.06]), h + 0.02]]);
    const n = Math.max(2, Math.round(w / 0.24)); for (let i = 0; i < n; i += 1) for (let f = 0; f < Math.floor(h / 0.26); f += 1) b.use('plain', '#2f2a2a').block(((i + 0.5) / n - 0.5) * w * 0.9, 0.06 + f * 0.24, d * 0.485 - f * d * 0.012, 0.085, 0.13, 0.03).use('plain', '#d8a94a').block(((i + 0.5) / n - 0.5) * w * 0.9, 0.195 + f * 0.24, d * 0.49 - f * d * 0.012, 0.11, 0.018, 0.045);
  });
  k.use('ground', '#a8977a').stack([[soft(3, 1.7, 0.3), 0.02], [soft(2.7, 1.3, 0.3), 0.3]], 0, -0.55).stack([[soft(2.3, 1, 0.25), 0.3], [soft(2, 0.75, 0.25), 0.56]], 0, -0.78);
  wall(-1, 0.62, 0.8, 0.5, 0.42, 0.04); wall(0.98, 0.66, 0.85, 0.48, 0.36, 0.04); wall(-0.85, -0.18, 0.75, 0.5, 0.44, 0.3); wall(0.9, -0.14, 0.7, 0.46, 0.4, 0.3, '#f0e2c2'); wall(0, -0.3, 0.8, 0.5, 0.36, 0.3); wall(0, -0.86, 1.25, 0.6, 0.62, 0.56, '#8f3a2c'); wall(-0.82, -0.9, 0.5, 0.45, 0.4, 0.52); wall(0.85, -0.92, 0.5, 0.45, 0.44, 0.52);
  hall(k, 0, -0.86, 0.62, 0.36, { look: { ...LOOKS.palace, tile: '#e8b43c', ridge: '#f2ca62', stuff: 'metal', horns: '#f6d67a' }, h: 0.18, base: 0.02, eave: 0.13, y: 1.18, steps: false });
  stairs(k, 0, 0.42, 0.34, 0.28, 0.5, 0.03, '#d9cdb4');
  for (const [from, to] of [[[0, 1.62, -0.86], [-1.45, 0.42, 0.95]], [[0, 1.62, -0.86], [1.45, 0.42, 0.95]]] as [P3, P3][]) { k.use('metal', '#8a7a62').cable(vec(...from), vec(...to), 0.16, 0.004, 12); for (let i = 1; i < 15; i += 1) { const t = i / 15; k.use('plain', ['#3f6fb5', '#f4f0e8', '#d8402f', '#3f9a5a', '#f2c53a'][i % 5]).block(mix(from[0], to[0], t), mix(from[1], to[1], t) - 0.64 * t * (1 - t) - 0.05, mix(from[2], to[2], t), 0.055, 0.05, 0.004, 0.7); } }
  for (const s of [-1, 1]) k.use('wood', '#8a4a30').round(s * 1.45, 0.03, 0.95, 0.016, 0.02, 0.42, 6); for (const [x, z] of [[-1.45, 0.1], [1.42, 0.2], [-0.4, 1.2]]) bush(k, x, z, 0.09, '#8a9a5c', 0.02); people(k, 11, 0, 1.05, 1.4, 0.3, 0.035);
};
/** A garden with a gazebo and a pond, for a palace or villa that is mostly its grounds. */
export const villaGarden: Builder = (k) => {
  plot(k, rect(3.3, 3), '#8fae66', 0.03, 'leaves'); k.use('ground', '#dccbad').block(0, 0, 0.55, 0.3, 0.04, 1.8).block(0, 0, 0.62, 2.7, 0.04, 0.22);
  k.at(0, 0.03, -0.85, 0, 1, (h) => { h.use('stone', '#e9e0cf').block(0, 0, 0, 1.9, 0.08, 0.78).use('plain', '#f3e7cd').block(0, 0.08, 0, 1.72, 0.72, 0.6).use('plain', '#fffaf0'); cornice(h, 1.72, 0.6, 0.76, 0.04, 0.07); for (let i = 0; i < 7; i += 1) for (const y of [0.14, 0.48]) if (i !== 3 || y > 0.2) pane(h, (i - 3) * 0.235, y, 0.3, 0.11, 0.22, '#fffaf0'); h.use('wood', '#7d5a3e').at(0, 0.08, 0.31, 0, 1, (d) => d.slab(arch(0.18, 0.3), 0.02)); h.use('tile', '#8a5a48').hip(0, 0.83, 0, 1.92, 0.32, 0.78, 1.05); for (const x of [-0.5, 0.5]) h.use('brick', '#a86a52').block(x, 0.98, -0.05, 0.12, 0.28, 0.12); });
  pond(k, -0.85, 0.95, 0.85, 0.55); k.use('stone', '#e9e0cf').stack([[ring(16, 0.3), 0.02], [ring(16, 0.3), 0.09]], 0.95, 0.95).use('water', '#6fb4c8').lid(ring(16, 0.26), 0.094, 0.95, 0.95).use('stone', '#e9e0cf').lathe(0.95, 0.95, [[0.05, 0.09], [0.025, 0.2], [0.11, 0.25], [0.1, 0.27], [0.02, 0.33], [0, 0.38]], 12); for (const s of [-1, 1]) for (let i = 0; i < 4; i += 1) { k.use('leaves', '#5f8a4a').block(s * 0.24, 0.03, 0.05 + i * 0.32, 0.08, 0.1, 0.26); k.use('leaves', ['#e07a9a', '#f0c25a', '#e2583e', '#b98ad0'][i]).ball(s * (0.5 + i * 0.22), 0.07, 0.4, 0.07, 0.05, 0.05, 8); }
  trees(k, [[-1.42, -1.1], [1.42, -1.1], [-1.45, 0.2], [1.45, 0.15], [1.45, 1.3], [-0.1, 1.38]], 0.55); people(k, 8, 0, 0.9, 1.4, 0.8, 0.04);
};
/** A little railway straight up a hillside: the station at its foot, and a car on its way. */
export const funicular: Builder = (k) => {
  const rise = (z: number) => 0.04 + 1.05 * Math.max(0, Math.min(1, (0.75 - z) / 2.2)) ** 1.15;
  plot(k, soft(2.7, 3.2, 0.4), '#8fae66', 0.03, 'leaves');
  k.use('leaves', '#7fa05a').sheet(12, 18, (s, t) => { const [x, z] = [mix(-1.25, 1.25, s), mix(1.05, -1.5, t)]; const off = Math.max(0, Math.abs(x) - 0.42) / 0.83; return [x, 0.02 + (rise(z) - 0.04) * (1 - off * off * (3 - 2 * off)), z]; });
  k.use('stone', '#a99f90').stack([[[[-0.72, -0.02], [0.72, -0.02], [0.72, 0.02], [-0.72, 0.02]], -0.05], [[[-0.42, -0.02], [0.42, -0.02], [0.42, 0.02], [-0.42, 0.02]], rise(-1.5)]], 0, -1.5);
  k.use('ground', '#8f867a').sheet(1, 18, (s, t) => { const z = mix(0.85, -1.42, t); return [mix(-0.3, 0.3, s), rise(z) + 0.022, z]; });
  for (let i = 0; i < 22; i += 1) { const z = 0.8 - i * 0.1; k.use('wood', '#6d4931').block(0, rise(z) + 0.02, z, 0.46, 0.02, 0.035); }
  k.use('metal', '#b9c1c5'); for (const x of [-0.15, 0.15]) k.tube(Array.from({ length: 14 }, (_, i) => { const z = mix(0.85, -1.42, i / 13); return vec(x, rise(z) + 0.05, z); }), 0.012, 5);
  // The car stands in steps, as the hill does.
  const mid = -0.32; const tilt = Math.atan2(rise(mid - 0.3) - rise(mid + 0.3), 0.6);
  k.at(0, rise(mid) + 0.06, mid, 0, 1, (c) => { c.use('metal', '#4a4a4e').beam(vec(0, 0.02 - Math.tan(tilt) * 0.3, 0.3), vec(0, 0.02 + Math.tan(tilt) * 0.3, -0.3), 0.05, 0.3); for (let i = 0; i < 3; i += 1) { const z = 0.2 - i * 0.2; const y = 0.04 - Math.tan(tilt) * z; c.use('skin', '#b8483c').block(0, y, z, 0.34, 0.11, 0.2).use('glass', '#6d8a98').block(0, y + 0.11, z, 0.325, 0.12, 0.195).use('skin', '#f4eee2').block(0, y + 0.23, z, 0.36, 0.03, 0.21); } });
  // The hall at the foot, and the one at the top.
  k.at(0, 0.03, 1.12, 0, 1, (h) => { h.use('plain', '#f1e6d0').block(-0.52, 0, 0, 0.5, 0.42, 0.5).block(0.52, 0, 0, 0.5, 0.42, 0.5).use('plain', '#f1e6d0').block(0, 0.32, 0, 0.6, 0.12, 0.5); for (const x of [-0.52, 0.52]) { pane(h, x - 0.12, 0.14, 0.25, 0.1, 0.18); pane(h, x + 0.12, 0.14, 0.25, 0.1, 0.18); } h.use('metal', '#4f6a5e').gable(0, 0.43, 0, 1.68, 0.24, 0.66, '#f1e6d0'); });
  k.at(0, rise(-1.3), -1.28, 0, 1, (h) => { corners(0.3, 0.13, (x, z) => h.use('wood', '#7d5a3e').round(x, 0, z, 0.02, 0.022, 0.36, 6)); h.use('metal', '#4f6a5e').gable(0, 0.36, 0, 0.84, 0.16, 0.42, '#f1e6d0'); });
  trees(k, [[-1.05, 0.85], [1.05, 0.8], [-1.1, 0.1], [1.12, 0.15]], 0.42); for (const [x, z] of [[-0.75, -0.85], [0.78, -0.7], [-0.7, -0.2], [0.72, -0.15]]) tree(k, x, z, 0.4, '#5f8f4a', 0.02 + (rise(z) - 0.04) * 0.62); people(k, 7, 0, 1.48, 1.3, 0.12, 0.04);
};
