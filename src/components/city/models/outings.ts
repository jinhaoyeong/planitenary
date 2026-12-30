import { TAU, around, corners, mix, rect, ring, soft, vec, type Builder, type Kit, type P2 } from '../kit';
import { limb, melted, orb, sculpt } from '../sculpt';
import { relief } from './nature';
import { TONE, bush, fir, flag, hall, hill, people, person, plot, pond, railing, rockAt, slopeOff, stoneLantern, tree } from './parts';
import { REGIONS, type Region } from './regions';

/** Things to do rather than buildings to see, and the marker for a place nobody can describe yet. */

/** A pink map pin in a small round garden: somewhere the app has no picture of. */
export const spot = (region: Region = 'north'): Builder => (k) => {
  const { paving, tree: plant } = REGIONS[region];
  plot(k, ring(40, 1.55), '#93b56b', 0.05, 'leaves');
  k.use('stone', paving).stack([[ring(36, 1.08), 0], [ring(36, 1.08), 0.07]]).use('stone', '#ece4d6').stack([[ring(32, 0.52), 0.07], [ring(32, 0.5), 0.15]]).stack([[ring(32, 0.36), 0.15], [ring(32, 0.34), 0.22]]);
  k.use('stone', paving).block(0, 0, 1.28, 0.42, 0.062, 0.6);
  // The pin: a drop on its point, with a white eye to the front and the back.
  k.use('skin', '#e0336c').lathe(0, 0, [[0.012, 0.2], [0.05, 0.34], [0.14, 0.58], [0.27, 0.86], [0.37, 1.1], [0.405, 1.3], [0.385, 1.47], [0.3, 1.63], [0.16, 1.73], [0, 1.76]], 36);
  k.lean(0, 1.3, 0, [Math.PI / 2, 0, 0], 1, (eye) => eye.use('plain', '#fffaf5').round(0, -0.42, 0, 0.175, 0.175, 0.84, 28));
  around(10, (x, z, _, i) => k.use('leaves', ['#e07a9a', '#f0c25a', '#f7f0ea', '#e2643f', '#a98ad0'][i % 5]).lump(x * 0.62, 0.11, z * 0.62, 0.06, 0.045, 0.06, 0.25, i, 1), 0.3);
  for (const [x, z, h] of [[-1.2, -0.62, 0.62], [1.18, -0.68, 0.68], [0.05, -1.3, 0.6], [-1.22, 0.55, 0.5], [1.22, 0.52, 0.52]]) plant(k, x, z, h, 0.04);
  for (const s of [-1, 1]) k.at(s * 0.86, 0.07, 0.28, s * -1.25, 1, (b) => b.use('wood', '#a5754c').block(0, 0.06, 0, 0.28, 0.018, 0.08).lean(0, 0.08, -0.04, [-0.2, 0, 0], 1, (c) => c.block(0, 0, 0, 0.28, 0.09, 0.012)).use('metal', '#43474c').block(-0.1, 0, 0, 0.014, 0.07, 0.07).block(0.1, 0, 0, 0.014, 0.07, 0.07));
  people(k, 6, 0, 0.85, 1.2, 0.35, 0.07);
};

/** A group of glass towers on one base, for "the something Towers" and business districts. */
export const highRises = (region: Region = 'north'): Builder => (k) => {
  const { paving, tree: plant } = REGIONS[region];
  plot(k, soft(3.3, 2.9, 0.5), paving, 0.05, 'stone');
  k.use('stone', '#ddd6ca').stack([[soft(2.7, 1.8, 0.4), 0.05], [soft(2.7, 1.8, 0.4), 0.3]], 0, -0.25).use('glass', '#7f97a5').stack([[soft(2.74, 1.84, 0.4), 0.09], [soft(2.74, 1.84, 0.4), 0.24]], 0, -0.25).use('plain', '#f3eee4').stack([[soft(2.84, 1.94, 0.42), 0.3], [soft(2.84, 1.94, 0.42), 0.335]], 0, -0.25);
  for (const [x, z, high, wide, turn, glass] of [[-0.78, -0.42, 2.35, 0.6, 0.3, '#86a9bd'], [0.02, -0.05, 1.8, 0.56, -0.1, '#a3bfcb'], [0.8, -0.48, 2.75, 0.62, -0.4, '#7c9db4']] as const) k.at(x, 0.33, z, turn, 1, (t) => {
    // Each swells a little and leans in to a slanting top.
    const at = (y: number): P2[] => { const share = y / high; const w = wide * (1 + 0.14 * Math.sin(share * 2.4) - 0.34 * share ** 3); return soft(w, w * 0.82, w * 0.3, 5); };
    const rows = Math.round(high / 0.15);
    t.use('glass', glass).stack(Array.from({ length: rows + 1 }, (_, i): [P2[], number] => [at((i / rows) * high), (i / rows) * high]), 0, 0, true);
    t.use('plain', '#eef0ef');
    for (let i = 1; i < rows; i += 1) { const y = (i / rows) * high; const edge = at(y).map(([a, b]): P2 => [a * 1.025, b * 1.025]); t.stack([[edge, y - 0.007], [edge, y + 0.007]]); }
    const top = at(high);
    t.use('metal', '#dfe4e6').stack([[top.map(([a, b]): P2 => [a * 1.05, b * 1.05]), high - 0.01], [top.map(([a, b]): P2 => [a * 0.9, b * 0.9]), high + 0.07]]).block(0, high + 0.07, 0, 0.12, 0.06, 0.1).lathe(0.04, 0, [[0.014, high + 0.07], [0.003, high + 0.42]], 6).use('lamp', '#ff9a7a').round(0.04, high + 0.42, 0, 0.014, 0.02, 0.014, 6);
  });
  k.use('glass', '#5f7f8f').block(0, 0.05, 0.68, 0.5, 0.2, 0.03).use('lamp', '#ffdf9e').block(0, 0.07, 0.69, 0.22, 0.16, 0.025).use('plain', '#f3eee4').block(0, 0.27, 0.78, 0.62, 0.025, 0.26);
  for (const x of [-1.35, -0.95, 0.95, 1.35]) plant(k, x, 1.05, 0.46, 0.05);
  for (const z of [-1.2, -0.7]) for (const s of [-1, 1]) plant(k, s * 1.5, z, 0.4, 0.05);
  people(k, 12, 0, 1.05, 1.3, 0.35, 0.055);
};

export const boat = (k: Kit, x: number, z: number, turn: number, tone: string, y = 0.1) => k.at(x, y, z, turn, 1, (b) => {
  const hull = (grow: number): P2[] => [[-0.2 * grow, 0], [-0.13 * grow, -0.07 * grow], [0.1 * grow, -0.07 * grow], [0.22 * grow, 0], [0.1 * grow, 0.07 * grow], [-0.13 * grow, 0.07 * grow]];
  b.use('wood', tone).stack([[hull(0.8), -0.02], [hull(1), 0.055]]).use('wood', '#e6cfa6').block(-0.03, 0.055, 0, 0.04, 0.008, 0.12).block(0.07, 0.055, 0, 0.04, 0.008, 0.1);
  b.use('wood', '#c49a68').beam(vec(-0.05, 0.075, -0.2), vec(0, 0.055, 0.2), 0.008);
  person(b, -0.03, 0, '#3f8fb0', 0.03, 0.12);
});

/** Still water between low hills, with a landing stage and rowing boats. */
export const lake = (region: Region = 'north'): Builder => (k) => {
  const { tree: plant } = REGIONS[region];
  const isCold = region === 'snow';
  plot(k, soft(3.9, 3.4, 0.9), '#93b56b', 0.05, 'leaves');
  hill(k, -0.75, -1.15, 2.2, 1.3, (x, z) => 0.62 * slopeOff(x, z, 2.2, 1.3) + 0.03, '#86a860'); hill(k, 0.95, -1.2, 1.7, 1.1, (x, z) => 0.42 * slopeOff(x, z, 1.7, 1.1) + 0.03, '#7a9f58');
  pond(k, 0.05, 0.28, 2.9, 1.9, 0.045, 0.13);
  k.use('wood', '#a87d56').block(0.95, 0.12, 0.85, 0.16, 0.022, 0.95); for (let i = 0; i < 5; i += 1) for (const s of [-0.07, 0.07]) k.use('wood', '#7d5a3e').round(0.95 + s, 0, 0.45 + i * 0.2, 0.012, 0.014, 0.17, 5);
  boat(k, 0.62, 0.55, 0.5, '#b0452f'); boat(k, -0.35, 0.2, -0.4, '#3f7f9a'); boat(k, -0.85, 0.62, 1.2, '#d9a23a');
  for (const [x, z, h] of [[-1.55, -0.75, 0.75], [-1.2, -1.2, 0.85], [-0.6, -1.3, 0.8], [-0.1, -1.2, 0.7], [0.5, -1.25, 0.78], [1.05, -1.3, 0.84], [1.6, -0.85, 0.74], [1.72, 0.1, 0.6], [-1.72, 0.25, 0.62], [-1.5, 1.05, 0.55]]) { const y = 0.05 + Math.max(0.62 * slopeOff(x + 0.75, z + 1.15, 2.2, 1.3), 0.42 * slopeOff(x - 0.95, z + 1.2, 1.7, 1.1)) * 0.9; if (isCold) fir(k, x, z, h, TONE.pine, y); else plant(k, x, z, h, y); }
  for (const [x, z] of [[-1.35, 0.75], [-1.2, 0.95], [1.5, 0.45]]) for (let i = 0; i < 6; i += 1) k.use('leaves', '#8fa85a').beam(vec(x + Math.sin(i * 2) * 0.05, 0.05, z + Math.cos(i * 3) * 0.05), vec(x + Math.sin(i * 2) * 0.09, 0.24 + (i % 3) * 0.03, z + Math.cos(i * 3) * 0.08), 0.008);
  for (const [x, z, r] of [[-0.95, 1.12, 0.09], [-0.7, 1.2, 0.06], [1.42, 1.02, 0.08]]) rockAt(k, x, z, r, 0.05);
  people(k, 6, 0.1, 1.42, 2, 0.16, 0.055);
};

/** Warm milky pools between rocks, and the bath house beside them. */
export const hotSpring = (region: Region = 'north'): Builder => (k) => {
  const { tree: plant } = REGIONS[region];
  const look = region === 'japan' ? 'jp' : region === 'china' ? 'cn' : region === 'korea' ? 'kr' : null;
  const isLava = region === 'snow';
  plot(k, soft(3.6, 3.2, 0.6), isLava ? '#6f6a66' : '#9cb074', 0.05, isLava ? 'ground' : 'leaves');
  const pool = (x: number, z: number, w: number, d: number, y: number, tone: string) => {
    const edge = (grow: number): P2[] => Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * TAU; const r = 1 + 0.1 * Math.sin(a * 3 + x) + 0.06 * Math.sin(a * 5); return [x + Math.cos(a) * (w / 2) * r * grow, z + Math.sin(a) * (d / 2) * r * grow]; });
    k.use('stone', isLava ? '#4f4b49' : '#a89d8f').stack([[edge(1.08), 0], [edge(1.06), y]]).use('water', tone).lid(edge(0.98), y + 0.006);
    around(17, (cx, cz, _, i) => { const r = 1 + 0.1 * Math.sin((i / 17) * TAU * 3 + x) + 0.06 * Math.sin((i / 17) * TAU * 5); rockAt(k, x + cx * (w / 2) * r * 1.05, z + cz * (d / 2) * r * 1.05, 0.075 + ((i * 7) % 5) * 0.012, y - 0.02, isLava ? '#4a4644' : i % 3 ? '#9b9084' : '#87806f'); });
  };
  pool(-0.45, 0.42, 1.75, 1.2, 0.12, '#8fd8dc'); pool(0.95, 0.72, 0.85, 0.7, 0.1, '#a6e0de'); pool(0.55, -0.28, 0.75, 0.5, 0.2, '#7fcfd6');
  if (look) { hall(k, -0.35, -1.02, 1.6, 0.68, { look, h: 0.36, base: 0.1, roof: 0.36, eave: 0.18, steps: false, y: 0.05 }); if (region === 'japan') { for (const [x, z] of [[-1.42, 0.35], [0.42, 1.25]]) stoneLantern(k, x, z, 0.32, 0.05); k.use('plain', '#3e5273').block(-0.35, 0.28, -0.63, 0.5, 0.15, 0.012); } }
  else { k.at(-0.35, 0.05, -1.02, 0, 1, (h) => { h.use('wood', '#a5754c').block(0, 0, 0, 1.6, 0.42, 0.62).use('glass', '#7fa0ae').block(0, 0.06, 0.31, 1.3, 0.28, 0.02).use('wood', '#7d5a3e'); for (let i = 0; i < 8; i += 1) h.block(-0.7 + i * 0.2, 0, 0.325, 0.025, 0.42, 0.03); h.use('tile', isLava ? '#4d555c' : '#7a5a44').gable(0, 0.42, 0, 1.75, 0.26, 0.84, '#a5754c'); }); }
  k.use('wood', '#b98d5c'); for (let i = 0; i < 9; i += 1) k.block(-0.45 + i * 0.14, 0.05, -0.42, 0.12, 0.035, 0.42);
  k.use('plain', '#fbf6ea').block(1.3, 0.05, 0.05, 0.32, 0.07, 0.16).use('plain', '#e07a9a').block(1.3, 0.12, 0.05, 0.12, 0.03, 0.12);
  // In the water up to their shoulders.
  for (const [x, z, tone] of [[-0.8, 0.32, '#f0c9a8'], [-0.35, 0.65, '#c98a62'], [0.02, 0.28, '#e8b894'], [0.95, 0.75, '#a86a48'], [-0.6, 0.72, '#f0c9a8']] as const) k.use('skin', tone).ball(x, 0.17, z, 0.028, 0.03, 0.028, 8).use('skin', '#3a2a22').dome(x, 0.178, z, 0.029, 0.026, 0, 8).use('skin', tone).ball(x, 0.128, z, 0.05, 0.022, 0.03, 8);
  for (const [x, z, h] of [[-1.5, -0.6, 0.72], [-1.35, 1.15, 0.6], [1.45, -0.75, 0.8], [1.05, -1.2, 0.74], [1.55, 1.2, 0.55]]) if (isLava) rockAt(k, x, z, 0.2, 0.03, '#5a5552'); else plant(k, x, z, h, 0.04);
  for (const [x, z] of [[-1.25, 0.95], [1.4, 0.2], [0.2, 1.3]]) bush(k, x, z, 0.11, '#7fa055', 0.05);
  people(k, 3, 0.3, 1.42, 1.6, 0.1, 0.055);
};

const balloon = (k: Kit, x: number, y: number, z: number, size: number, tones: string[], turn: number) => k.at(x, y, z, turn, size, (b) => {
  const outline: P2[] = [[0.09, 0.3], [0.2, 0.44], [0.36, 0.66], [0.46, 0.9], [0.47, 1.08], [0.4, 1.26], [0.25, 1.4], [0.09, 1.46], [0, 1.47]];
  const gores = 16;
  for (let g = 0; g < gores; g += 1) b.use('skin', tones[g % tones.length]).sheet(2, outline.length - 1, (s, t) => { const [r, h] = outline[Math.round(t * (outline.length - 1))]; const a = -((g + s) / gores) * TAU; const full = 1 + 0.045 * Math.sin(s * Math.PI); return [Math.cos(a) * r * full, h, Math.sin(a) * r * full]; });
  b.use('wood', '#9a6a3f').stack([[rect(0.13, 0.13), 0], [rect(0.16, 0.16), 0.13]]).use('wood', '#6d4931').block(0, 0.125, 0, 0.175, 0.02, 0.175).use('lamp', '#ffd890').round(0, 0.22, 0, 0.018, 0.026, 0.06, 8).use('metal', '#6a6057');
  corners(0.075, 0.075, (cx, cz) => b.beam(vec(cx, 0.13, cz), vec(cx * 1.05, 0.31, cz * 1.05), 0.006));
  person(b, 0.02, 0, '#f0c25a', 0.05, 0.13);
});
/** Balloons going up at first light, still on their ropes, over a rocky valley. */
export const balloons = (region: Region = 'desert'): Builder => (k) => {
  const isDry = region === 'desert' || region === 'africa' || region === 'india' || region === 'america';
  plot(k, soft(3.8, 3.3, 0.7), isDry ? '#dcc398' : '#9cb86f', 0.05, isDry ? 'ground' : 'leaves');
  for (const [x, z, h, r] of [[-1.35, -1, 0.75, 0.24], [-0.9, -1.25, 0.95, 0.26], [1.3, -1.15, 0.85, 0.25], [1.62, -0.7, 0.6, 0.2], [-1.65, -0.35, 0.5, 0.18]]) { k.use('rock', isDry ? '#e2cba6' : '#a39a88').lathe(x, z, [[r, 0], [r * 0.86, h * 0.45], [r * 0.5, h * 0.78], [r * 0.18, h * 0.96], [0, h]], 14); if (isDry) k.use('rock', '#a88a68').lathe(x, z, [[r * 0.3, h * 0.84], [r * 0.24, h * 0.96], [0, h * 1.12]], 10); }
  const ropes = (x: number, y: number, z: number) => corners(0.3, 0.3, (cx, cz) => k.use('metal', '#8a7c66').beam(vec(x, y + 0.03, z), vec(x + cx, 0.05, z + cz), 0.005).use('wood', '#7d5a3e').round(x + cx, 0.03, z + cz, 0.012, 0.016, 0.05, 5));
  for (const [x, y, z, size, tones, turn] of [[-0.75, 0.92, -0.35, 0.92, ['#e2583e', '#fbf0dc', '#f0b83a', '#fbf0dc'], 0.2], [0.85, 1.35, -0.45, 1, ['#d2527b', '#f7d9e2'], 0.7], [0.1, 0.055, 0.75, 0.95, ['#3f8fb0', '#fbf6ea', '#4fae8a', '#fbf6ea'], 0]] as const) { if (y > 0.1) ropes(x, y, z); balloon(k, x, y, z, size, [...tones], turn); }
  for (const [x, z] of [[-1.2, 0.85], [1.2, 0.6]]) { k.use('metal', '#e9e6de').block(x, 0.12, z, 0.4, 0.13, 0.17).use('glass', '#54707e').block(x + 0.1, 0.25, z, 0.18, 0.09, 0.15); for (const [wx, wz] of [[-0.12, 0.08], [0.12, 0.08], [-0.12, -0.08], [0.12, -0.08]]) k.use('plain', '#26282b').ball(x + wx, 0.1, z + wz, 0.045, 0.045, 0.02, 8); }
  people(k, 13, 0.1, 1.2, 1.9, 0.4, 0.055);
};

const camel = (k: Kit) => k.use('skin', '#c99a62').mesh(sculpt(melted(0.045, orb(0, 0.36, 0, 0.22, 0.12, 0.1), orb(-0.02, 0.48, 0, 0.085, 0.1, 0.06), limb([0.18, 0.36, 0], [0.3, 0.36, 0], 0.055, 0.04), limb([0.3, 0.36, 0], [0.35, 0.58, 0], 0.04, 0.034), limb([0.34, 0.59, 0], [0.45, 0.57, 0], 0.042, 0.03),
  ...[0.14, -0.15].flatMap((x) => [0.055, -0.055].map((z) => limb([x, 0.3, z], [x + 0.01, 0.01, z], 0.034, 0.02))), limb([-0.21, 0.38, 0], [-0.25, 0.22, 0], 0.012, 0.01)), [-0.34, -0.03, -0.17], [0.54, 0.7, 0.17], 0.03)).use('plain', '#c23a5a').block(-0.02, 0.43, 0, 0.2, 0.05, 0.215).use('plain', '#f0b83a').block(-0.02, 0.44, 0, 0.05, 0.05, 0.222);
/** Wind-blown sand, a camp in its lee, and camels on the crest. */
export const dunes = (region: Region = 'desert'): Builder => (k) => {
  const tone = region === 'pacific' || region === 'africa' ? '#d98f5c' : '#e6c08a';
  const shape = (x: number, z: number) => { const crest = (cx: number, cz: number, wide: number, high: number, bend: number) => { const along = (x - cx) / wide; const across = z - cz - bend * along * along; return high * Math.exp(-along * along * 1.6) * (across < 0 ? Math.max(0, 1 + across / 0.95) : Math.max(0, 1 - across / 0.42)); }; const edge = Math.min(1, Math.min(1.9 - Math.abs(x), 1.65 - Math.abs(z)) * 3.2); return (0.06 + Math.max(crest(-0.55, -0.55, 1.25, 0.88, 0.3), crest(0.95, -0.85, 1, 0.62, 0.25), crest(1.05, 0.45, 0.85, 0.34, 0.3)) + 0.012 * Math.sin(x * 14 + z * 21 + Math.sin(x * 5) * 2)) * Math.max(0, edge) - (edge <= 0 ? 0.1 : 0); };
  k.use('ground', tone); relief(k, 3.9, 3.4, shape, (_, steep) => (steep > 0.9 ? '#cf9f66' : tone), 52);
  const tents = REGIONS.desert.cloth;
  for (const [x, z, turn, wall] of [[-0.95, 0.72, 0.25, '#f6eddb'], [-0.25, 0.95, -0.1, '#efe0c4'], [-1.45, 1.15, 0.5, '#f6eddb']] as const) k.at(x, shape(x, z) - 0.03, z, turn, 1, (t) => { t.use('plain', wall).stack([[rect(0.5, 0.4), 0], [rect(0.5, 0.4), 0.18]]).stack([[rect(0.56, 0.46), 0.18], [rect(0.12, 0.04), 0.4]]).use('plain', tents[Math.abs(Math.round(x * 3)) % tents.length]).block(0, 0.165, 0, 0.57, 0.028, 0.47).use('plain', '#5a3a2a').block(0, 0, 0.2, 0.14, 0.16, 0.012); });
  k.at(-0.45, shape(-0.45, 0.45), 0.42, 0, 1, (f) => { around(8, (x, z) => f.use('rock', '#8a7c6c').lump(x * 0.09, 0.015, z * 0.09, 0.025, 0.02, 0.025, 0.2, x, 0)); f.use('lamp', '#ff9a3a').lathe(0, 0, [[0.045, 0.01], [0.055, 0.05], [0.025, 0.12], [0, 0.18]], 8); around(5, (x, z) => person(f, x * 0.24, z * 0.24, ['#c23a5a', '#f6eddb', '#3f8f7a', '#e2a94f', '#3e5273'][Math.abs(Math.round(x * 4 + z * 3)) % 5], 0, 0.12)); });
  for (const [x, z, turn] of [[-0.95, -0.42, 0.12], [-0.42, -0.48, 0.02], [0.12, -0.42, -0.12]]) k.at(x, shape(x, z) - 0.015, z, turn, 0.62, (c) => { camel(c); person(c, 0.62, 0.05, '#f6eddb', 0.02, 0.24); });
  for (const [x, z] of [[1.45, 1.1], [1.2, 1.3]]) k.use('leaves', '#8f9a5a').lump(x, shape(x, z) + 0.04, z, 0.1, 0.07, 0.1, 0.35, x, 1);
};

/** Tents round a fire at the edge of the woods. */
export const campsite = (region: Region = 'north'): Builder => (k) => {
  const { tree: plant } = REGIONS[region];
  plot(k, soft(3.4, 3, 0.7), '#8fae66', 0.05, 'leaves'); k.use('ground', '#c9b48c').lid(ring(26, 0.72, 0, 0.8), 0.054, 0.05, 0.42);
  for (const [x, z, turn, tone] of [[-0.95, 0, 0.7, '#e2743f'], [0.05, -0.55, 0, '#3f8fb0'], [1.05, 0.05, -0.7, '#e2b33a']] as const) k.at(x, 0.05, z, turn, 1, (t) => { const [w, h, d] = [0.3, 0.42, 0.4]; t.use('plain', tone).face([[-w, 0, d], [0, h, d * 0.8], [0, h, -d * 0.8], [-w, 0, -d]]).face([[w, 0, -d], [0, h, -d * 0.8], [0, h, d * 0.8], [w, 0, d]]).use('plain', '#fbf0dc').face([[-w, 0, d], [-0.05, 0, d], [0, h, d * 0.8]]).face([[0.05, 0, d], [w, 0, d], [0, h, d * 0.8]]).use('plain', '#4a3a34').face([[-0.05, 0, d - 0.01], [0.05, 0, d - 0.01], [0, h, d * 0.79]]).use('plain', tone).face([[w, 0, -d], [-w, 0, -d], [0, h, -d * 0.8]]).use('metal', '#d9d4ca').beam(vec(0, h, d * 0.8), vec(0, 0, d + 0.24), 0.005).beam(vec(0, h, -d * 0.8), vec(0, 0, -d - 0.2), 0.005); });
  k.at(0.05, 0.055, 0.5, 0, 1, (f) => { around(10, (x, z, _, i) => f.use('rock', '#8a8378').lump(x * 0.13, 0.02, z * 0.13, 0.035, 0.03, 0.03, 0.2, i, 0)); for (let i = 0; i < 3; i += 1) f.use('wood', '#6d4931').beam(vec(Math.cos(i * 2.1) * 0.1, 0.01, Math.sin(i * 2.1) * 0.1), vec(0, 0.12, 0), 0.02); f.use('lamp', '#ff9a3a').lathe(0, 0, [[0.05, 0.02], [0.065, 0.07], [0.03, 0.17], [0, 0.26]], 9); });
  for (const [x, z, turn] of [[-0.35, 0.55, 1.4], [0.45, 0.6, -1.5], [0.05, 0.92, 0]]) k.at(x, 0.055, z, turn, 1, (l) => l.use('wood', '#8a623f').lean(-0.16, 0.05, 0, [0, 0, -Math.PI / 2], 1, (r) => r.round(0, 0, 0, 0.045, 0.045, 0.32, 10)));
  for (const [x, z, h] of [[-1.4, -0.75, 0.95], [-0.95, -1.05, 1.1], [-0.4, -1.2, 1], [0.35, -1.2, 1.12], [0.9, -1, 1], [1.4, -0.7, 0.92], [-1.5, 0.6, 0.8], [1.5, 0.75, 0.78]]) if (region === 'tropics' || region === 'africa' || region === 'latin') plant(k, x, z, h * 0.85, 0.04); else fir(k, x, z, h, TONE.pine, 0.04);
  people(k, 7, 0.05, 0.95, 1.5, 0.35, 0.055);
};

/** A snowy hillside with a chairlift, skiers and a lodge at its foot. */
export const skiSlope: Builder = (k) => {
  const shape = (x: number, z: number) => { const up = Math.min(1, Math.max(0, (1.35 - z) / 2.5)); const edge = Math.min(1, Math.min(1.85 - Math.abs(x), 1.65 - Math.abs(z)) * 3); return (0.06 + 1.35 * up * up * (1.15 - 0.35 * Math.abs(x - 0.1) ** 1.4) + 0.03 * Math.sin(x * 5 + z * 3)) * Math.max(0, edge) - (edge <= 0 ? 0.1 : 0); };
  k.use('skin', '#f6f8fb'); relief(k, 3.8, 3.4, shape, (_, steep) => (steep > 1.9 ? '#a9a6a5' : '#f7f9fc'), 46);
  for (const [x, z, h] of [[-1.35, -0.85, 0.5], [-1.5, -0.35, 0.56], [-1.2, -0.05, 0.5], [-1.45, 0.3, 0.55], [-0.95, -1.05, 0.46], [1.45, -0.7, 0.52], [1.5, -0.15, 0.56], [1.25, 0.25, 0.5], [1.55, 0.5, 0.52], [1.1, -1.05, 0.45], [-1.55, 0.95, 0.55]]) { fir(k, x, z, h, '#3f6b4e', shape(x, z)); k.use('skin', '#f7f9fc').lathe(x, z, [[h * 0.09, shape(x, z) + h * 0.8], [0.03, shape(x, z) + h * 0.98], [0, shape(x, z) + h * 1.05]], 8); }
  const line = [1.15, 0.5, -0.15, -0.8, -1.3]; const tops = line.map((z) => vec(0.72, shape(0.72, z) + 0.42, z));
  for (const [i, z] of line.entries()) k.use('metal', '#6f7a84').round(0.72, shape(0.72, z) - 0.03, z, 0.018, 0.026, 0.45, 8).block(0.72, tops[i].y, z, 0.24, 0.02, 0.025);
  for (const s of [-0.1, 0.1]) for (let i = 1; i < tops.length; i += 1) k.use('metal', '#3a3d44').cable(vec(0.72 + s, tops[i - 1].y + 0.02, tops[i - 1].z), vec(0.72 + s, tops[i].y + 0.02, tops[i].z), 0.02, 0.005, 6);
  for (let i = 0; i < 6; i += 1) { const t = (i + 0.5) / 6; const s = i % 2 ? 0.1 : -0.1; const z = mix(1.1, -1.25, t); const y = shape(0.72, z) + 0.39; k.use('metal', '#3a3d44').beam(vec(0.72 + s, y, z), vec(0.72 + s, y - 0.14, z), 0.006).use('plain', '#d2374f').block(0.72 + s, y - 0.17, z, 0.12, 0.02, 0.05).block(0.72 + s, y - 0.16, z - 0.025, 0.12, 0.06, 0.012); if (i % 3) person(k, 0.72 + s, z, ['#3f8fb0', '#f0b83a'][i % 2], y - 0.17, 0.1); }
  for (const [i, [x, z]] of ([[-0.35, -0.7], [0.15, -0.35], [-0.55, 0.05], [0.05, 0.4], [-0.25, 0.75]] as const).entries()) { const y = shape(x, z); person(k, x, z, ['#e2385e', '#3f8fb0', '#f0b83a', '#4fae8a', '#7a4a96'][i], y + 0.01, 0.12); for (const s of [-0.018, 0.018]) k.use('plain', '#2f3338').lean(x + s, y + 0.012, z, [0.42, 0.2, 0], 1, (p) => p.block(0, 0, 0, 0.012, 0.006, 0.17)); }
  for (const [x, z, tone] of [[-0.75, -0.35, '#d2374f'], [-0.15, 0.15, '#2f6fb0'], [-0.7, 0.45, '#d2374f'], [0.35, 0.65, '#2f6fb0']] as const) flag(k, x, shape(x, z), z, 0.24, tone);
  k.at(-0.85, shape(-0.85, 1.05) - 0.02, 1.02, 0.15, 1, (h) => { h.use('stone', '#a59b8d').block(0, -0.1, 0, 0.8, 0.24, 0.5).use('wood', '#9a6a3f').block(0, 0.14, 0, 0.84, 0.26, 0.54).use('lamp', '#ffdf9e'); for (const x of [-0.27, 0, 0.27]) h.block(x, 0.2, 0.275, 0.13, 0.13, 0.012); h.use('wood', '#7d5a3e').block(0, 0.14, 0.34, 0.86, 0.018, 0.14); railing(h, [[-0.42, 0.4], [0.42, 0.4]], 0.15, 0.08, 0.1); h.use('skin', '#f7f9fc').gable(0, 0.4, 0, 1, 0.3, 0.74, '#9a6a3f').use('brick', '#a5563f').block(0.26, 0.5, -0.06, 0.08, 0.28, 0.08); });
  people(k, 6, 0.1, 1.28, 1, 0.16, 0.09);
};

/** Banded red walls either side of a river far below. */
export const canyon = (region: Region = 'america'): Builder => (k) => {
  const isRed = !/^(north|snow|china|japan|korea)$/.test(region);
  const bands = isRed ? ['#a8583a', '#c97a4c', '#b5653f', '#dda06a', '#9f5236'] : ['#8f8679', '#a89d8c', '#978c7c', '#b8ad9a', '#857c70'];
  const river = (z: number) => 0.32 * Math.sin(z * 1.7 + 0.4);
  const shape = (x: number, z: number) => { const off = Math.abs(x - river(z)) + 0.07 * Math.sin(z * 9 + x * 4) + 0.05 * Math.sin(z * 17); const t = Math.max(0, (off - 0.2) / 0.95); const step = (Math.floor(t * 5) + Math.min(1, (t * 5 - Math.floor(t * 5)) * 2.6)) / 5; const edge = Math.min(1, Math.min(1.9 - Math.abs(x), 1.65 - Math.abs(z)) * 14); return Math.min(1.12, step * 1.12) * edge + 0.03 - (edge <= 0 ? 0.15 : 0); };
  k.use('rock', bands[0]); relief(k, 3.86, 3.36, shape, (y, steep) => (y > 1.1 && steep < 1.2 ? (isRed ? '#d3a06c' : '#93ad6b') : bands[Math.max(0, Math.floor(y * 9)) % 5]), 76);
  k.use('water', '#5fa8a0').sheet(3, 24, (s, t) => { const z = mix(1.6, -1.6, t); return [river(z) + (s - 0.5) * 0.44, 0.05, z]; });
  for (const [x, z] of [[-1.55, 0.9], [-1.3, 1.25], [1.5, 1.05], [1.62, -0.6], [-1.6, -0.8], [1.35, -1.25]]) { if (isRed) bush(k, x, z, 0.09, '#8f9a5a', 1.14); else tree(k, x, z, 0.4, '#6f9850', 1.12); }
  k.at(1.32, 1.13, 0.35, -Math.PI / 2, 1, (v) => { v.use('stone', '#d9cbb2').block(0, 0, 0, 0.6, 0.04, 0.34); railing(v, [[-0.3, -0.17], [-0.3, 0.17], [0.3, 0.17], [0.3, -0.17]], 0.04, 0.09, 0.1); people(v, 5, 0, 0, 0.45, 0.2, 0.04); });
  for (const [x, z] of [[river(0.5), 0.5], [river(-0.6), -0.6]]) boat(k, x, z, 1.3, '#e2a93a', 0.07);
};
