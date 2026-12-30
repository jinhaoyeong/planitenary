import { TAU, around, corners, mix, rect, ring, soft, vec, type Builder, type Kit, type P2, type P3 } from '../kit';
import { anyWay, folk, someone } from './folk';
import { FRUIT, TONE, awning, bush, flag, lantern, lanternString, palm, railing, sign, stall, streetLamp, tree } from './parts';
import { bus, car, carriage } from './small';
import { plane } from './streets';

/**
 * The budget as a street of six buildings, each what its money goes on: a
 * control tower, a hotel, a car park over a station, a house of restaurants, a
 * tower with a slide, a department store. The middle of each repeats floor by
 * floor, so that it can be as tall as the estimate; `roof` rides on top and
 * `lot` lies around its foot.
 */

export const TOWER_TOP = 9.7;
/** How tall somebody is on this board. */
const TALL = 0.31;

interface Part {
  tower: Builder;
  roof: Builder;
  lot: Builder;
  /** Something on the roof that turns: where its middle is. */
  turning?: { at: P3; model: Builder; axis: 'y' | 'z'; pace: number };
}

const floorsOf = (step: number, from = 0) => Array.from({ length: Math.floor((TOWER_TOP - from) / step) }, (_, i) => from + i * step);
const slabRoof = (k: Kit, outline: P2[], tone: string, floor = '#d6cdc1') => k.use('skin', tone).stack([[outline, -0.05], [outline, 0.07]]).use('ground', floor).lid(outline.map(([x, z]): P2 => [x * 0.95, z * 0.95]), 0.075);
const parapet = (k: Kit, w: number, d: number, tone: string, h = 0.13) => {
  k.use('skin', tone);
  for (const s of [-1, 1]) k.block(0, 0.05, (s * d) / 2, w, h, 0.05).block((s * w) / 2, 0.05, 0, 0.05, h, d);
};
const parasol = (k: Kit, x: number, z: number, y: number, tone: string, r = 0.3, h = 0.5) => {
  k.use('wood', '#c9a57a').round(x, y, z, 0.012, 0.012, h, 6);
  for (let i = 0; i < 8; i += 1) {
    const [a, b] = [(i / 8) * TAU, ((i + 1) / 8) * TAU];
    const [near, far]: P3[] = [[x + Math.cos(a) * r, y + h - 0.09, z + Math.sin(a) * r], [x + Math.cos(b) * r, y + h - 0.09, z + Math.sin(b) * r]];
    k.use('plain', i % 2 ? '#fdf8f0' : tone).face([near, [x, y + h + 0.03, z], far]).face([far, [x, y + h + 0.02, z], near]);
  }
};
const suitcase = (k: Kit, x: number, z: number, y: number, tone: string, turn = 0, size = 1) => k.at(x, y, z, turn, size, (c) => {
  c.use('skin', tone).stack([[soft(0.13, 0.075, 0.02, 2), 0.015], [soft(0.13, 0.075, 0.02, 2), 0.18]]).use('plain', '#3b3238').block(-0.045, 0, 0, 0.02, 0.02, 0.05).block(0.045, 0, 0, 0.02, 0.02, 0.05);
  c.use('metal', '#b9bec3').tube([vec(-0.03, 0.18, 0), vec(-0.03, 0.26, 0), vec(0.03, 0.26, 0), vec(0.03, 0.18, 0)], 0.005, 4).block(0, 0.06, 0.039, 0.11, 0.008, 0.004).block(0, 0.125, 0.039, 0.11, 0.008, 0.004);
});
/** Sits on a stool at (x, z). */
const seated = (k: Kit, x: number, z: number, y: number, turn: number, seed: number, seat = '#c98a5a') => {
  k.use('wood', seat).round(x, y, z, 0.055, 0.05, 0.125, 8);
  folk(k, x, y - 0.018, z, TALL, someone(seed), { turn, legs: 'sit', arms: [0.95, 1.1] });
};
/** Letters built from bars, each in a box one wide and one tall. */
const LETTERS: Record<string, [number, number, number, number][]> = {
  H: [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0.5, 1, 0.5]], O: [[0, 0, 0, 1], [1, 0, 1, 1], [0, 0, 1, 0], [0, 1, 1, 1]], T: [[0.5, 0, 0.5, 1], [0, 1, 1, 1]],
  E: [[0, 0, 0, 1], [0, 0, 1, 0], [0, 0.5, 0.8, 0.5], [0, 1, 1, 1]], L: [[0, 0, 0, 1], [0, 0, 1, 0]], P: [[0, 0, 0, 1], [1, 0.5, 1, 1], [0, 1, 1, 1], [0, 0.5, 1, 0.5]],
};
const letters = (k: Kit, text: string, x: number, y: number, z: number, h: number, tone: string, turn = 0) => k.at(x, y, z, turn, 1, (a) => {
  const [w, step] = [h * 0.56, h * 0.86];
  [...text].forEach((letter, i) => {
    const from = (i - (text.length - 1) / 2) * step - w / 2;
    a.use('lamp', tone);
    for (const [x0, y0, x1, y1] of LETTERS[letter] ?? []) {
      const [cx, cy] = [from + ((x0 + x1) / 2) * w, ((y0 + y1) / 2) * h];
      a.block(cx, cy - ((y1 - y0) * h) / 2 - h * 0.08, 0, (x1 - x0) * w + h * 0.16, (y1 - y0) * h + h * 0.16, h * 0.16);
    }
  });
});

/* ---------- Flights: a control tower by its terminal ---------- */

const flights: Part = {
  tower: (k) => {
    k.use('skin', '#f4f1ec').stack([[ring(16, 0.62), 0], [ring(16, 0.62), TOWER_TOP]], 0, 0, true);
    for (const turn of [0, 1, 2, 3]) k.at(0, 0, 0, (turn * Math.PI) / 2 + 0.3, 1, (a) => a.use('glass', '#5f97b8').block(0, 0, 0.55, 0.36, TOWER_TOP, 0.12).use('metal', '#cfd8de').block(-0.2, 0, 0.6, 0.035, TOWER_TOP, 0.09).block(0.2, 0, 0.6, 0.035, TOWER_TOP, 0.09));
    floorsOf(1.32, 0.95).forEach((y) => k.use('skin', '#3f7fb0').stack([[ring(20, 0.655), y], [ring(20, 0.655), y + 0.2]], 0, 0, true));
    floorsOf(0.66, 0.5).forEach((y) => k.use('metal', '#d9e0e4').stack([[ring(20, 0.69), y], [ring(20, 0.69), y + 0.035]], 0, 0, true));
  },
  roof: (k) => {
    k.use('skin', '#f4f1ec').lathe(0, 0, [[0.7, -0.05], [0.72, 0.04], [1.02, 0.26], [1.06, 0.3], [1.06, 0.38]], 24);
    railing(k, ring(20, 1.03, 0).concat([ring(20, 1.03, 0)[0]]), 0.38, 0.1, 0.18);
    k.use('glass', '#4f86a6').stack([[ring(12, 0.82), 0.38], [ring(12, 0.98), 0.86]]);
    around(12, (x, z) => k.use('metal', '#eef2f4').beam(vec(x * 0.82, 0.38, z * 0.82), vec(x * 0.985, 0.86, z * 0.985), 0.035), Math.PI / 12);
    k.use('skin', '#3f7fb0').lathe(0, 0, [[1.03, 0.86], [1.12, 0.89], [1.12, 0.96], [0.9, 1.03], [0, 1.08]], 24).use('skin', '#f4f1ec').lathe(0, 0, [[0.3, 1.05], [0.28, 1.17], [0, 1.2]], 16);
    k.use('metal', '#cfd8de').round(0.35, 1.03, -0.3, 0.012, 0.02, 0.62, 6).round(-0.42, 1.03, 0.2, 0.01, 0.016, 0.42, 6).use('lamp', '#ff5a4a').ball(0.35, 1.67, -0.3, 0.035, 0.035, 0.035, 8);
    // Somebody at the desk, looking out.
    folk(k, 0.52, 0.4, 0.42, 0.34, { ...someone(3), cut: 'short', has: undefined, holds: undefined, top: '#ffffff' }, { turn: 0.8, arms: [1.2, 1.5] });
  },
  turning: { at: [0, 1.2, 0], axis: 'y', pace: 1.1, model: (k) => { k.use('metal', '#cfd8de').round(0, 0, 0, 0.025, 0.03, 0.12, 8).use('skin', '#dc4a7c'); k.sheet(10, 3, (s, t) => { const a = (s - 0.5) * 1.5; return [Math.sin(a) * 0.4, 0.1 + t * 0.17, 0.12 - Math.cos(a) * 0.16]; }).sheet(10, 3, (s, t) => { const a = (s - 0.5) * 1.5; return [Math.sin(a) * 0.4, 0.1 + t * 0.17, 0.11 - Math.cos(a) * 0.16]; }, undefined, true); } },
  lot: (k) => {
    // The runway with its lights, and a plane lined up.
    k.use('ground', '#6b6a72').block(0, 0, 1.48, 4.4, 0.03, 1.2).use('plain', '#fbf8f0').block(0, 0.03, 0.95, 4.3, 0.003, 0.03).block(0, 0.03, 2.01, 4.3, 0.003, 0.03);
    for (let i = 0; i < 7; i += 1) k.block(-1.3 + i * 0.52, 0.03, 1.48, 0.3, 0.003, 0.045);
    for (let i = 0; i < 5; i += 1) k.block(-2, 0.03, 1.16 + i * 0.16, 0.3, 0.003, 0.07);
    for (let i = 0; i < 12; i += 1) for (const z of [0.88, 2.08]) k.use('lamp', i % 3 ? '#ffe9b8' : '#7fd0ff').ball(-2.1 + i * 0.382, 0.045, z, 0.02, 0.02, 0.02, 5);
    k.at(0.25, 0.03, 1.48, 0, 1.12, (p) => plane(p, '#dc4a7c'));
    // The terminal, its roof in waves, and a second plane at the gate.
    k.use('glass', '#7fa9c0').block(1.42, 0.03, -0.55, 0.95, 0.52, 2.7).use('lamp', '#ffe3ae').block(1.42, 0.05, -0.55, 0.97, 0.12, 2.5);
    for (const back of [false, true]) k.use('skin', '#fbf8f2').sheet(28, 6, (s, t) => [mix(2.12, 0.72, t), 0.58 + 0.13 * Math.sin(t * Math.PI) + 0.045 * Math.sin(s * Math.PI * 9) - (back ? 0.03 : 0), mix(-2.08, 0.98, s)], undefined, !back);
    for (let i = 0; i < 6; i += 1) k.use('metal', '#e6eaec').beam(vec(1.93, 0.03, -1.8 + i * 0.5), vec(2.06, 0.58, -1.8 + i * 0.5), 0.03);
    sign(k, 0.93, 0.36, -0.55, 1.3, 0.13, '#2f7fd0', -Math.PI / 2);
    k.at(-1.52, 0.03, -0.85, -Math.PI / 2 + 0.25, 1, (p) => plane(p, '#3f7fb0'));
    // Bags on their way to it, a cone or two, a windsock.
    for (let i = 0; i < 3; i += 1) k.at(-0.55 - i * 0.24, 0.03, 0.62, 0, 0.42, (c) => { if (i) c.use('metal', '#8a9298').block(0, 0.06, 0, 0.44, 0.03, 0.3); else c.use('plain', '#f4c430').block(0, 0.05, 0, 0.42, 0.16, 0.3).block(-0.08, 0.21, 0, 0.18, 0.14, 0.26); });
    for (let i = 0; i < 2; i += 1) for (const [x, tone] of [[-0.04, '#dc4a7c'], [0.04, '#e0a03c']] as const) k.use('skin', tone).block(-0.79 - i * 0.24 + x, 0.07, 0.62, 0.06, 0.07, 0.1);
    k.use('metal', '#cfd3d6').round(-2.05, 0.03, 0.55, 0.012, 0.016, 0.62, 6).lean(-2.05, 0.62, 0.55, [0, 0, -Math.PI / 2 - 0.2], 1, (w) => { for (let i = 0; i < 4; i += 1) w.use('plain', i % 2 ? '#fdf8f0' : '#ee7a3a').lathe(0, 0, [[0.05 - i * 0.008, i * 0.07], [0.042 - i * 0.008, i * 0.07 + 0.07]], 8); });
    // Off they go: a couple with their cases, a family, somebody in orange waving the plane in.
    folk(k, 0.72, 0.03, 0.42, TALL, { skin: '#f1cba6', hair: '#2a2024', cut: 'long', top: '#f0a8b8', low: '#d2527b', wear: 'skirt', shoes: '#f1ede6' }, { turn: 0.5, legs: 'step', arms: [0.35, -0.35] });
    suitcase(k, 0.87, 0.28, 0.03, '#dc4a7c', 0.5);
    folk(k, 0.5, 0.03, 0.55, TALL * 1.05, { skin: '#e8b890', hair: '#2a2024', cut: 'short', top: '#3f6f9a', low: '#2c2b33', has: 'backpack', tone: '#e0a03c', shoes: '#f1ede6' }, { turn: 0.5, legs: 'step', arms: [0.35, -0.35] });
    suitcase(k, 0.66, 0.66, 0.03, '#3f7fb0', 0.4);
    folk(k, 1.25, 0.03, 1.12, TALL, { ...someone(9), cut: 'cap', hat: '#ee7a3a', has: 'vest', tone: '#ff8a3a', holds: undefined }, { turn: -0.9, arms: [2.6, 2.6], out: 0.6 });
    for (let i = 0; i < 3; i += 1) k.use('plain', '#ee7a3a').lathe(1.75 + i * 0.16, 1.03, [[0.035, 0.03], [0.008, 0.11]], 7);
  },
};

/* ---------- Stay: a hotel, balconies all the way up ---------- */

const HOTEL = { wall: '#e39a7d', slab: '#fbf1e4', glass: '#5c7c90' };
const stay: Part = {
  tower: (k) => {
    k.use('plain', HOTEL.wall).block(0, 0, 0, 2.02, TOWER_TOP, 1.56);
    k.use('skin', HOTEL.slab);
    corners(0.99, 0.76, (x, z) => k.block(x, 0, z, 0.1, TOWER_TOP, 0.1));
    // The lobby, all glass and light.
    k.use('room', '#ffdf9e').block(0, 0.04, 0.775, 1.8, 0.36, 0.03).block(1.005, 0.04, 0, 0.03, 0.36, 1.35).use('glass', '#86a9b8').block(0, 0, 0.785, 1.84, 0.44, 0.03).block(1.02, 0, 0, 0.03, 0.44, 1.4);
    k.use('skin', HOTEL.slab).block(0, 0.44, 0, 2.14, 0.07, 1.7);
    const curtains = ['#fbf1e4', '#f3c9c4', '#cfe0dc'];
    floorsOf(0.44, 0.51).forEach((y, floor) => {
      const bay = (b: Kit, w: number, i: number) => {
        b.use('glass', HOTEL.glass).block(0, y + 0.03, 0, w * 0.68, 0.33, 0.02).use('skin', HOTEL.slab).block(0, y + 0.03, 0.006, 0.018, 0.33, 0.022);
        const drawn = (i * 5 + floor * 3) % 4;
        if (drawn < 2) b.use('plain', curtains[(i + floor) % 3]).block(-w * 0.22, y + 0.03, 0.008, w * 0.2, 0.33, 0.012).block(w * 0.22, y + 0.03, 0.008, w * 0.2, 0.33, 0.012);
        if (drawn === 1 || drawn === 2) b.use('lamp', '#ffd68a').ball(w * 0.12, y + 0.2, 0.016, 0.03, 0.035, 0.014, 5);
        b.use('skin', HOTEL.slab).block(0, y - 0.03, 0.11, w * 0.88, 0.035, 0.21).use('glass', '#9fc0cc').block(0, y + 0.02, 0.205, w * 0.86, 0.12, 0.012).use('metal', '#f4efe6').block(0, y + 0.14, 0.205, w * 0.88, 0.016, 0.022);
        if (drawn === 3) b.use('leaves', '#7ba055').lump(-w * 0.28, y + 0.07, 0.15, 0.05, 0.06, 0.04, 0.2, i + floor, 0);
      };
      for (let i = 0; i < 4; i += 1) k.at((i - 1.5) * 0.47, 0, 0.785, 0, 1, (b) => bay(b, 0.45, i));
      for (let i = 0; i < 3; i += 1) k.at(1.015, 0, (i - 1) * 0.47, Math.PI / 2, 1, (b) => bay(b, 0.45, i + 4));
      for (let i = 0; i < 3; i += 1) k.at(-1.015, 0, (i - 1) * 0.47, -Math.PI / 2, 1, (b) => bay(b, 0.45, i + 7));
      for (let i = 0; i < 4; i += 1) k.at((i - 1.5) * 0.47, y + 0.05, -0.785, Math.PI, 1, (b) => b.use('glass', HOTEL.glass).block(0, 0, 0, 0.24, 0.26, 0.02).use('skin', HOTEL.slab).block(0, -0.03, 0.01, 0.3, 0.03, 0.05));
    });
  },
  roof: (k) => {
    slabRoof(k, rect(2.5, 2.05), HOTEL.slab, '#d9b98f');
    railing(k, [[-1.2, 0.98], [-1.2, -0.98], [1.2, -0.98], [1.2, 0.98], [-1.2, 0.98]], 0.07, 0.12, 0.24);
    // The pool, with somebody in it.
    k.use('skin', '#fdfaf4').stack([[soft(1.35, 0.78, 0.2, 4), 0.07], [soft(1.35, 0.78, 0.2, 4), 0.13]], 0.28, -0.05).use('water', '#58c3d2').lid(soft(1.2, 0.64, 0.17, 4), 0.134, 0.28, -0.05);
    k.use('skin', '#dc4a7c').tube(Array.from({ length: 13 }, (_, i) => vec(0.5 + Math.cos((i / 12) * TAU) * 0.085, 0.145, -0.08 + Math.sin((i / 12) * TAU) * 0.085)), 0.028, 6, true);
    k.use('plain', '#f1cba6').ball(0.5, 0.185, -0.08, 0.042, 0.05, 0.042, 8).use('plain', '#2a2024').ball(0.5, 0.2, -0.09, 0.045, 0.045, 0.045, 8);
    for (const [x, tone, seed] of [[-0.92, '#dc4a7c', 4], [-0.62, '#3f9ab0', 6]] as const) {
      k.use('wood', '#e6cda4').lean(x, 0.12, 0.42, [0.12, 0, 0], 1, (l) => l.block(0, 0, 0, 0.16, 0.025, 0.46)).use('plain', tone).lean(x, 0.145, 0.42, [0.12, 0, 0], 1, (l) => l.block(0, 0, 0, 0.13, 0.014, 0.42));
      if (seed === 4) k.lean(x, 0.19, 0.6, [-Math.PI / 2 + 0.12, 0, 0], TALL, (l) => folk(l, 0, 0, 0, 1, { ...someone(seed), cut: 'sunhat', hat: '#e3c78c', wear: 'shorts', holds: undefined, has: undefined }, {}));
      parasol(k, x + 0.13, 0.12, 0.07, tone, 0.26, 0.46);
    }
    for (const [x, z] of [[-1.02, -0.78], [1.05, -0.78], [1.05, 0.62]]) palm(k, x, z, 0.62, 0.07);
    // Its name in lights along the front.
    k.use('metal', '#8a7a72');
    for (let i = 0; i < 5; i += 1) k.beam(vec(-0.76 + i * 0.38, 0.07, 0.84), vec(-0.76 + i * 0.38, 0.32, 0.84), 0.02);
    k.block(0, 0.26, 0.84, 1.95, 0.03, 0.03);
    letters(k, 'HOTEL', 0, 0.36, 0.86, 0.42, '#ff6f9f');
  },
  lot: (k) => {
    // Red carpet to the door under a canopy, cases on a trolley, somebody to open the taxi.
    k.use('plain', '#c8335a').block(0, 0.012, 1.1, 0.5, 0.012, 1.25).use('skin', '#fbf1e4').block(0, 0.56, 1.05, 1.25, 0.06, 0.66).use('lamp', '#ffe3ae').block(0, 0.548, 1.05, 1.1, 0.012, 0.52);
    for (const s of [-1, 1]) {
      k.use('metal', TONE.gold).round(s * 0.54, 0, 1.3, 0.022, 0.026, 0.56, 8);
      k.use('stone', '#e6dccb').round(s * 0.8, 0, 1.3, 0.11, 0.085, 0.16, 10).use('leaves', '#6d944c').ball(s * 0.8, 0.27, 1.3, 0.12, 0.13, 0.12, 8).ball(s * 0.8, 0.44, 1.3, 0.08, 0.085, 0.08, 8);
    }
    sign(k, 0, 0.63, 1.36, 0.62, 0.12, '#dc4a7c');
    k.at(0.72, 0, 1.72, 0.4, 1, (t) => {
      t.use('metal', TONE.gold).block(0, 0.05, 0, 0.36, 0.02, 0.2);
      corners(0.16, 0.08, (x, z) => t.round(x, 0.05, z, 0.008, 0.008, 0.34, 5));
      t.tube([vec(-0.16, 0.39, 0), vec(-0.08, 0.45, 0), vec(0.08, 0.45, 0), vec(0.16, 0.39, 0)], 0.009, 5);
      suitcase(t, -0.08, 0.02, 0.07, '#3f7fb0'); suitcase(t, 0.08, 0.01, 0.07, '#e0a03c'); t.use('skin', '#8a5a42').block(0, 0.25, 0, 0.22, 0.07, 0.1);
    });
    folk(k, 0.44, 0, 1.58, TALL, { skin: '#e8b890', hair: '#2a2024', cut: 'cap', hat: '#c8335a', top: '#c8335a', low: '#2c2b33', has: 'tie', tone: TONE.gold }, { turn: 0.7, arms: [0.1, 1.25] });
    folk(k, -0.16, 0.02, 1.52, TALL, { skin: '#f1cba6', hair: '#2a2024', cut: 'long', top: '#f0a8b8', low: '#d2527b', wear: 'skirt', shoes: '#f1ede6' }, { turn: Math.PI - 0.2, legs: 'step', arms: [0.35, -0.3] });
    folk(k, 0.12, 0.02, 1.62, TALL * 1.05, { skin: '#e8b890', hair: '#2a2024', cut: 'short', top: '#3f6f9a', low: '#2c2b33', has: 'backpack', tone: '#e0a03c' }, { turn: Math.PI + 0.1, legs: 'step', arms: [0.35, -0.3] });
    suitcase(k, -0.34, 1.66, 0.015, '#f0a8b8', 0.3);
    k.at(-1.25, 0, 1.75, 0.06, 0.78, (t) => car(t));
    k.use('plain', '#f4c430').block(-1.25, 0.335, 1.75, 0.2, 0.05, 0.1);
    // A fountain and a small garden at the side.
    k.use('stone', '#e6dccb').lathe(1.62, 0.2, [[0.4, 0], [0.4, 0.1], [0.34, 0.1], [0.34, 0.05]], 20).use('water', '#6fc0cc').lid(ring(20, 0.34), 0.07, 1.62, 0.2).use('stone', '#e6dccb').lathe(1.62, 0.2, [[0.05, 0.05], [0.035, 0.24], [0.15, 0.3], [0.15, 0.32], [0, 0.32]], 12).use('skin', '#eaf7f8');
    around(6, (x, z) => k.cable(vec(1.62, 0.36, 0.2), vec(1.62 + x * 0.26, 0.09, 0.2 + z * 0.26), -0.05, 0.008, 6));
    for (let i = 0; i < 6; i += 1) bush(k, 1.95, -1.6 + i * 0.24, 0.13, i % 2 ? '#7f9f55' : '#6d944c');
    tree(k, 1.55, -1.1, 0.9, TONE.blossom); palm(k, -1.85, 1.15, 0.95); palm(k, 1.9, 1.05, 0.95);
    for (const [x, z] of [[-0.45, 2.05], [0.45, 2.05]]) flag(k, x, 0, z, 0.8, x < 0 ? '#dc4a7c' : '#3f9ab0');
  },
};

/* ---------- Getting around: parked cars floor over floor, trains and buses at the foot ---------- */

const CARS = ['#e2583e', '#f0c23a', '#f7f4ee', '#3f7fb0', '#4f9a7f', '#8a8f96', '#dc4a7c'];
const parked = (k: Kit, x: number, y: number, z: number, turn: number, tone: string) => k.at(x, y, z, turn, 1, (c) => {
  c.use('plain', tone).stack([[soft(0.2, 0.42, 0.04, 1), 0.03], [soft(0.21, 0.44, 0.05, 1), 0.1], [soft(0.19, 0.4, 0.05, 1), 0.135]]).use('metal', '#2f3d48').stack([[soft(0.17, 0.25, 0.03, 1), 0.135], [soft(0.14, 0.17, 0.03, 1), 0.2]], 0, -0.03);
  c.use('lamp', '#fff0c4').block(-0.065, 0.07, 0.219, 0.045, 0.028, 0.008).block(0.065, 0.07, 0.219, 0.045, 0.028, 0.008).use('plain', '#26242a').block(0, 0.015, 0.13, 0.205, 0.05, 0.075).block(0, 0.015, -0.13, 0.205, 0.05, 0.075);
});
const around6: Part = {
  tower: (k) => {
    k.use('plain', '#54707a').block(-0.1, 0, -0.1, 1.05, TOWER_TOP, 0.85);
    k.use('skin', '#eef3ef');
    for (const x of [-0.98, -0.33, 0.33, 0.98]) for (const z of [-0.86, 0.86]) k.block(x, 0, z, 0.075, TOWER_TOP, 0.075);
    for (const z of [-0.29, 0.29]) for (const x of [-0.98, 0.98]) k.block(x, 0, z, 0.075, TOWER_TOP, 0.075);
    floorsOf(0.485, 0).forEach((y, floor) => {
      if (floor) k.use('stone', '#d5dad5').block(0, y - 0.05, 0, 2.06, 0.055, 1.82);
      k.use('skin', floor % 2 ? '#3f9a86' : '#f1f5f1');
      for (const s of [-1, 1]) k.block(0, y, s * 0.9, 2.06, 0.11, 0.035).block(s * 1.02, y, 0, 0.035, 0.11, 1.82);
      k.use('lamp', '#fff0c8').block(0, y + 0.41, 0.6, 1.4, 0.014, 0.03).block(0.72, y + 0.41, 0, 0.03, 0.014, 1.2);
      for (let i = 0; i < 3; i += 1) {
        if ((i + floor * 2) % 5 !== 1) parked(k, (i - 1) * 0.655, y + 0.005, 0.63, 0, CARS[(i * 3 + floor * 2) % CARS.length]);
        if ((i * 2 + floor) % 4 !== 2) parked(k, 0.75, y + 0.005, (i - 1) * 0.42 - 0.24, Math.PI / 2, CARS[(i * 2 + floor * 3 + 1) % CARS.length]);
        if ((i + floor) % 3) parked(k, -0.76, y + 0.005, (i - 1) * 0.5, -Math.PI / 2, CARS[(i + floor + 4) % CARS.length]);
      }
    });
    // A lit P down one corner.
    k.use('skin', '#2f7fd0').block(1.04, 0, 0.92, 0.2, TOWER_TOP, 0.2);
    floorsOf(0.97, 0.55).forEach((y) => { letters(k, 'P', 1.04, y, 1.03, 0.2, '#ffffff'); letters(k, 'P', 1.15, y, 0.92, 0.2, '#ffffff', Math.PI / 2); });
  },
  roof: (k) => {
    slabRoof(k, rect(2.34, 2.12), '#eef3ef', '#b9c2be');
    parapet(k, 2.28, 2.06, '#3f9a86');
    parked(k, -0.75, 0.08, 0.55, 0, '#dc4a7c'); parked(k, -0.42, 0.08, 0.55, 0, '#f0c23a'); parked(k, -0.76, 0.08, -0.55, Math.PI, '#3f7fb0');
    k.use('plain', '#fbf8f0');
    for (let i = 0; i < 4; i += 1) k.block(-0.92 + i * 0.33, 0.078, 0.55, 0.014, 0.003, 0.5);
    // The station clock.
    k.at(0.42, 0.07, -0.12, 0, 1, (c) => {
      c.use('brick', '#c8705a').block(0, 0, 0, 0.72, 0.62, 0.72).use('skin', '#fbf4e8').block(0, 0.62, 0, 0.82, 0.06, 0.82).block(0, 0, 0, 0.8, 0.07, 0.8);
      c.use('brick', '#c8705a').block(0, 0.68, 0, 0.62, 0.62, 0.62).use('skin', '#fbf4e8').block(0, 1.3, 0, 0.76, 0.06, 0.76);
      for (const turn of [0, 1, 2, 3]) c.at(0, 0, 0, (turn * Math.PI) / 2, 1, (f) => {
        f.lean(0, 1, 0.31, [Math.PI / 2, 0, 0], 1, (d) => d.use('metal', TONE.gold).round(0, -0.005, 0, 0.255, 0.255, 0.035, 24).use('lamp', '#fff6df').round(0, 0.031, 0, 0.225, 0.225, 0.008, 24));
        f.use('plain', '#2c2b33').lean(0, 1, 0.352, [0, 0, -0.9], 1, (h) => h.block(0, 0, 0, 0.026, 0.13, 0.008)).lean(0, 1, 0.352, [0, 0, 0.55], 1, (h) => h.block(0, 0, 0, 0.02, 0.18, 0.008));
        for (let i = 0; i < 12; i += 1) f.block(Math.sin((i / 12) * TAU) * 0.19, 0.985 + Math.cos((i / 12) * TAU) * 0.19, 0.351, 0.016, 0.03, 0.006);
        f.use('room', '#ffdf9e').block(-0.16, 0.16, 0.361, 0.15, 0.32, 0.008).block(0.16, 0.16, 0.361, 0.15, 0.32, 0.008);
      });
      c.use('tile', '#3f9a86').hip(0, 1.36, 0, 0.86, 0.42, 0.86, 0).use('metal', TONE.gold).round(0, 1.74, 0, 0.012, 0.02, 0.2, 6).ball(0, 1.95, 0, 0.035, 0.035, 0.035, 8);
    });
  },
  lot: (k) => {
    // The line across the front, a train at the platform.
    k.use('ground', '#8f8780').block(0, 0, 1.86, 4.4, 0.035, 0.5);
    for (let i = 0; i < 26; i += 1) k.use('wood', '#6d5a48').block(-2.1 + i * 0.168, 0.03, 1.86, 0.06, 0.018, 0.4);
    for (const s of [-0.12, 0.12]) k.use('metal', '#b9c0c4').block(0, 0.048, 1.86 + s, 4.4, 0.02, 0.018);
    for (let i = 0; i < 3; i += 1) k.at(-1.05 + i * 1.32, 0.05, 1.86, 0, [1.32, 1.3, 1.2], carriage);
    k.use('stone', '#d9d2c6').block(-0.35, 0, 1.38, 3.4, 0.09, 0.4).use('plain', '#f4c430').block(-0.35, 0.09, 1.55, 3.4, 0.003, 0.035);
    for (const x of [-1.7, -0.35, 1]) k.use('metal', '#3f9a86').round(x, 0.09, 1.3, 0.02, 0.024, 0.56, 8);
    k.use('skin', '#fbf8f2').block(-0.35, 0.65, 1.34, 3.1, 0.035, 0.5).use('skin', '#3f9a86').block(-0.35, 0.63, 1.59, 3.1, 0.07, 0.02);
    sign(k, -0.35, 0.46, 1.32, 0.7, 0.1, '#2f7fd0');
    k.use('wood', '#b98a5a').block(-1.2, 0.19, 1.26, 0.5, 0.025, 0.11).block(-1.4, 0.09, 1.26, 0.03, 0.1, 0.09).block(-1, 0.09, 1.26, 0.03, 0.1, 0.09);
    folk(k, -1.28, 0.055, 1.27, TALL, someone(21), { legs: 'sit', arms: [0.9, 1.1] });
    for (const [x, seed] of [[-0.62, 2], [-0.2, 5], [0.12, 13], [0.72, 17]]) folk(k, x, 0.09, 1.42 + (seed % 3) * 0.03, TALL * (0.94 + (seed % 3) * 0.05), someone(seed), { turn: (seed % 5) * 0.2 - 0.4 });
    suitcase(k, -0.02, 1.4, 0.09, '#e0a03c', 0.3);
    // The bus stop and the taxis at the side.
    k.use('ground', '#6b6a72').block(1.86, 0, -0.55, 0.62, 0.022, 3.0).use('plain', '#f4c430');
    for (let i = 0; i < 5; i += 1) k.block(1.6, 0.022, -1.8 + i * 0.55, 0.02, 0.003, 0.3);
    k.at(1.86, 0.022, -1.0, Math.PI / 2, 1.3, (b) => bus(b)); k.use('lamp', '#ffb03a').block(1.86, 0.36, -0.342, 0.2, 0.05, 0.01);
    k.at(1.86, 0.022, 0.35, Math.PI / 2, 0.66, (c) => car(c)); k.use('plain', '#f4c430').block(1.86, 0.305, 0.38, 0.09, 0.045, 0.16);
    k.use('metal', '#3f9a86').block(1.32, 0.52, -0.95, 0.32, 0.025, 0.85); for (const z of [-1.33, -0.57]) k.round(1.2, 0, z, 0.014, 0.014, 0.52, 6).round(1.44, 0, z, 0.014, 0.014, 0.52, 6);
    k.use('glass', '#9fc0cc').block(1.2, 0.08, -0.95, 0.012, 0.38, 0.74).use('metal', '#3f9a86').round(1.46, 0, -0.35, 0.012, 0.012, 0.6, 6).use('lamp', '#5ab0ff').lean(1.46, 0.62, -0.35, [0, 0, Math.PI / 2], 1, (d) => d.round(0, -0.01, 0, 0.075, 0.075, 0.02, 12));
    folk(k, 1.36, 0, -1.12, TALL, someone(31), { turn: 1.5 }); folk(k, 1.38, 0, -0.76, TALL * 0.92, someone(34), { turn: 1.9 });
    streetLamp(k, 1.45, 0.72, 0.62); streetLamp(k, -1.95, 1.2, 0.62);
  },
};

/* ---------- Food: restaurants one above the other, under a bowl of noodles ---------- */

const CLOTHS = ['#d8433f', '#e88a2c', '#4f8a5f', '#c8335a'];
const canopy = (k: Kit, y: number, z: number, w: number, tone: string, d = 0.2, h = 0.09) => {
  const count = Math.round(w / 0.15);
  for (let i = 0; i < count; i += 1) {
    const [a, b] = [(i / count - 0.5) * w, ((i + 1) / count - 0.5) * w];
    k.use('plain', i % 2 ? '#fdf6ea' : tone).face([[a, y, z + d], [b, y, z + d], [b, y + h, z], [a, y + h, z]]).face([[b, y - 0.006, z + d], [a, y - 0.006, z + d], [a, y + h - 0.006, z], [b, y + h - 0.006, z]]).face([[a, y - 0.035, z + d], [b, y - 0.035, z + d], [b, y, z + d], [a, y, z + d]]);
  }
};
const DISHES = ['#ff8a3a', '#ffd23a', '#ff5a6e', '#8fd06a'];
const food: Part = {
  tower: (k) => {
    k.use('plain', '#f3d9a4').block(0, 0, 0, 1.94, TOWER_TOP, 1.6).use('wood', '#8a4a34');
    corners(0.96, 0.79, (x, z) => k.block(x, 0, z, 0.1, TOWER_TOP, 0.1));
    floorsOf(0.6).forEach((y, floor) => {
      const tone = CLOTHS[floor % CLOTHS.length];
      if (floor) k.use('wood', '#8a4a34').block(0, y - 0.045, 0, 2.02, 0.06, 1.68);
      const front = (f: Kit, w: number, seed: number) => {
        f.use('room', '#ffdc96').block(0, y + 0.13, 0, w - 0.14, 0.24, 0.03).use('wood', '#8a4a34').block(0, y + 0.1, 0.012, w - 0.08, 0.03, 0.05);
        for (let i = 0; i < 4; i += 1) f.block(((i + 0.5) / 4 - 0.5) * (w - 0.1), y + 0.12, 0.014, 0.022, 0.26, 0.026);
        // People at dinner, behind the glass.
        for (let i = 0; i < 4; i += 1) if ((i + floor + seed) % 3) {
          const { skin, hair, top } = someone(i * 5 + floor * 3 + seed * 7);
          const x = ((i + 0.5) / 4 - 0.5) * (w - 0.1) + (i % 2 ? -0.12 : 0.12);
          f.use('plain', top).ball(x, y + 0.14, 0.018, 0.056, 0.05, 0.016, 8).use('skin', skin).ball(x, y + 0.215, 0.02, 0.031, 0.034, 0.018, 8).use('plain', hair).ball(x, y + 0.232, 0.014, 0.035, 0.03, 0.018, 8);
        }
        f.use('wood', '#8a4a34');
        canopy(f, y + 0.4, 0.01, w - 0.06, tone);
        if ((floor + seed) % 2) for (let i = 0; i < 4; i += 1) lantern(f, ((i + 0.5) / 4 - 0.5) * (w - 0.2), y + 0.31, 0.16, 0.04, floor % 4 === 1 ? '#e2412f' : '#ffb84a');
        else f.use('screen', DISHES[(floor + seed) % 4]).block(0, y + 0.02, 0.022, w * 0.5, 0.07, 0.02);
      };
      k.at(0, 0, 0.8, 0, 1, (f) => front(f, 1.86, 0));
      k.at(0.97, 0, 0, Math.PI / 2, 1, (f) => front(f, 1.52, 1));
      k.at(-0.97, 0, 0, -Math.PI / 2, 1, (f) => front(f, 1.52, 1));
      k.use('windows', '#f3d9a4').block(0, y + 0.02, -0.8, 1.7, 0.42, 0.02);
    });
    // The signs that stick out over the street.
    k.use('metal', '#4a3a36').block(1.04, 0.5, 0.92, 0.05, TOWER_TOP - 0.5, 0.2);
    floorsOf(0.6, 0.56).forEach((y, i) => k.use('screen', DISHES[(i + 1) % 4]).block(1.04, y, 0.94, 0.08, 0.5, 0.22));
  },
  roof: (k) => {
    slabRoof(k, rect(2.42, 2.08), '#8a4a34', '#d6b98a');
    parapet(k, 2.36, 2.02, '#d8433f', 0.12);
    lanternString(k, [-1.12, 0.62, 1.0], [1.12, 0.62, 1.0], 8, '#e2412f', 0.05);
    for (const s of [-1, 1]) k.use('wood', '#6d4a38').round(s * 1.12, 0.05, 1.0, 0.018, 0.022, 0.6, 6);
    // A bowl of ramen, as big as the roof.
    k.at(0, 0.07, -0.08, 0.35, 1, (b) => {
      b.use('skin', '#fbf6ee').lathe(0, 0, [[0.42, 0], [0.42, 0.09], [0.5, 0.13], [0.76, 0.32], [0.93, 0.62], [0.97, 0.8], [0.93, 0.81], [0.88, 0.68]], 36).use('skin', '#d8433f').lathe(0, 0, [[0.79, 0.345], [0.885, 0.5]], 36).lathe(0, 0, [[0.968, 0.725], [0.984, 0.8], [0.945, 0.822], [0.9, 0.69]], 36);
      around(12, (x, z, a) => b.use('skin', '#fbf6ee').lean(x * 0.846, 0.42, z * 0.846, [0, -a + Math.PI / 2, 0], 1, (d) => d.lean(0, 0, 0, [-0.55, 0, 0], 1, (e) => e.block(0, -0.04, 0, 0.12, 0.022, 0.012).block(0, 0.0, 0, 0.075, 0.022, 0.012))));
      b.use('skin', '#d9843a').lid(ring(30, 0.9, 0), 0.7);
      // Noodles in loops, one bunch lifted by the chopsticks.
      for (let i = 0; i < 13; i += 1) {
        const [a, r] = [i * 2.4, 0.18 + (i % 4) * 0.13];
        b.use('skin', i % 2 ? '#f6dc8f' : '#f0cf78').tube(Array.from({ length: 15 }, (_, j) => { const t = a + (j / 14) * (2.2 + (i % 3) * 0.5); return vec(Math.cos(t) * r - 0.12, 0.72 + Math.sin(j * 1.1 + i) * 0.02 + (i % 3) * 0.018, Math.sin(t) * r * 0.95 + 0.05); }), 0.024, 5);
      }
      for (let i = 0; i < 7; i += 1) b.use('skin', i % 2 ? '#f6dc8f' : '#f0cf78').tube([vec(-0.42 + i * 0.045, 0.72, 0.18), vec(-0.4 + i * 0.036, 0.98, 0.16 + Math.sin(i) * 0.03), vec(-0.33 + i * 0.03, 1.2, 0.13), vec(-0.4 + i * 0.036, 0.98, 0.06), vec(-0.44 + i * 0.05, 0.72, 0.0)], 0.02, 5);
      for (const z of [0.09, 0.19]) b.use('skin', '#c8335a').tube([vec(-0.5, 1.12, z), vec(0.35, 1.3, z * 0.8), vec(1.28, 1.52, z * 0.5)], (t) => mix(0.018, 0.034, t), 7);
      // Egg, pork, a fish cake with its swirl, seaweed, greens.
      for (const [x, z] of [[0.42, 0.36], [0.6, 0.12]]) b.use('skin', '#fffaf0').ball(x, 0.73, z, 0.16, 0.085, 0.125, 14).use('skin', '#f39a2c').ball(x, 0.79, z, 0.088, 0.045, 0.072, 12);
      for (const [x, z, t] of [[0.1, -0.5, 0.3], [-0.2, -0.56, -0.2]]) b.lean(x, 0.78, z, [0.35, t, 0], 1, (p) => p.use('skin', '#b8684a').round(0, 0, 0, 0.21, 0.21, 0.05, 18).use('skin', '#f0c4a4').lathe(0, 0, [[0.16, 0.052], [0.1, 0.054]], 18));
      b.lean(-0.5, 0.78, -0.3, [0.4, 0.3, 0.2], 1, (p) => { p.use('skin', '#fffaf4').lathe(0, 0, Array.from({ length: 2 }, (_, i): [number, number] => [0.17, i * 0.05]), 14).use('skin', '#f27aa0').tube(Array.from({ length: 22 }, (_, i) => { const t = i * 0.55; return vec(Math.cos(t) * (0.015 + i * 0.0052), 0.054, Math.sin(t) * (0.015 + i * 0.0052)); }), 0.013, 4); });
      for (const [x, z, t] of [[0.66, -0.36, -0.5], [0.76, -0.2, -0.8]]) b.lean(x, 0.66, z, [0.1, t, 0], 1, (n) => n.use('plain', '#2f4a3a').block(0, 0, 0, 0.36, 0.46, 0.018));
      for (let i = 0; i < 16; i += 1) b.use('leaves', i % 2 ? '#7fb04a' : '#9fca5c').round(0.12 + Math.sin(i * 2.4) * 0.05 * (1 + i * 0.32), 0.77, 0.14 + Math.cos(i * 2.4) * 0.05 * (1 + i * 0.3), 0.032, 0.032, 0.022, 7);
    });
  },
  lot: (k) => {
    // Dinner outside.
    for (const [i, x] of [-1.35, -0.25, 0.85].entries()) {
      const z = 1.55 + (i % 2) * 0.12;
      k.use('wood', '#c98a5a').round(x, 0.17, z, 0.17, 0.17, 0.02, 14).round(x, 0, z, 0.018, 0.05, 0.18, 8);
      parasol(k, x, z, 0.19, CLOTHS[i], 0.4, 0.5);
      seated(k, x - 0.27, z, 0, Math.PI / 2, i * 5 + 1); seated(k, x + 0.27, z, 0, -Math.PI / 2, i * 5 + 3);
      k.use('skin', '#fdf8f0').round(x - 0.08, 0.19, z, 0.05, 0.03, 0.035, 10).round(x + 0.08, 0.19, z + 0.02, 0.05, 0.03, 0.035, 10).use('skin', '#e88a2c').round(x - 0.08, 0.222, z, 0.04, 0.04, 0.006, 8).round(x + 0.08, 0.222, z + 0.02, 0.04, 0.04, 0.006, 8);
    }
    folk(k, 0.3, 0, 1.24, TALL, { skin: '#e8b890', hair: '#2a2024', cut: 'bun', top: '#fdfaf4', low: '#2c2b33', has: 'apron', tone: '#c8335a', holds: 'tray' }, { turn: 0.6, legs: 'step', arms: [0.1, 1.35] });
    // A cook at a street stall, and fruit at the side.
    stall(k, 1.72, 0.35, '#d8433f', ['#e88a2c', '#f2d25c', '#b8684a'], Math.PI / 2, 0.8); folk(k, 1.52, 0, 0.35, TALL, { skin: '#e8b890', hair: '#2a2024', cut: 'cap', hat: '#ffffff', top: '#ffffff', low: '#33415a', has: 'apron', tone: '#d8433f' }, { turn: Math.PI / 2, arms: [0.8, 1.1] });
    stall(k, 1.72, -0.75, '#4f8a5f', FRUIT.slice(0, 4), Math.PI / 2, 0.8); folk(k, 2.08, 0, -0.7, TALL, someone(12), { turn: -Math.PI / 2, arms: [0.2, 1.1] }); folk(k, 2.1, 0, 0.3, TALL * 0.95, someone(15), { turn: -Math.PI / 2 + 0.3 });
    for (let i = 0; i < 4; i += 1) k.use('wood', '#b98d5c').block(1.5 + (i % 2) * 0.2, 0, -1.5 - Math.floor(i / 2) * 0.2, 0.18, 0.09, 0.18).use('plain', FRUIT[i]).ball(1.5 + (i % 2) * 0.2 - 0.03, 0.1, -1.5 - Math.floor(i / 2) * 0.2, 0.05, 0.04, 0.05, 6).ball(1.5 + (i % 2) * 0.2 + 0.04, 0.1, -1.47 - Math.floor(i / 2) * 0.2, 0.045, 0.04, 0.045, 6);
    k.use('wood', '#6d4a38'); for (const x of [-2.05, 1.5]) k.round(x, 0, 2.02, 0.02, 0.026, 0.85, 7);
    lanternString(k, [-2.05, 0.84, 2.02], [1.5, 0.84, 2.02], 11, '#ffb84a', 0.045);
    k.at(-1.55, 0, 0.98, 0.1, 1, (b) => b.use('wood', '#6d4a38').lean(0, 0, 0, [-0.16, 0, 0], 1, (m) => m.block(0, 0, 0, 0.24, 0.36, 0.02).use('plain', '#2f3a36').block(0, 0.05, 0.012, 0.2, 0.27, 0.01).use('plain', '#fdf8f0').block(0, 0.25, 0.018, 0.12, 0.02, 0.004).block(-0.02, 0.19, 0.018, 0.13, 0.012, 0.004).block(0.01, 0.15, 0.018, 0.11, 0.012, 0.004)));
  },
};

/* ---------- Activities: a slide round a tower, with a big wheel on top ---------- */

const activities: Part = {
  tower: (k) => {
    const r = 0.78;
    // Stripes that wind up it.
    for (let stripe = 0; stripe < 8; stripe += 1) {
      k.use('skin', stripe % 2 ? '#fdf8f2' : ['#8a6fc4', '#e0609a'][(stripe / 2) % 2]).sheet(6, 40, (s, t) => { const a = -((stripe + s) / 8) * TAU - t * 6.2; return [Math.cos(a) * r, t * TOWER_TOP, Math.sin(a) * r]; });
    }
    k.lid(ring(32, r), TOWER_TOP);
    const turns = TOWER_TOP / 1.24;
    const steps = Math.round(turns * 32);
    const at = (t: number, out: number, up: number): P3 => { const a = -t * turns * TAU + 0.5; return [Math.cos(a) * out, t * TOWER_TOP + up - 0.3, Math.sin(a) * out]; };
    for (const back of [false, true]) k.use('skin', '#f6c445').sheet(steps, 4, (s, t) => { const across = [0, 0.12, 0.5, 0.88, 1][Math.round(t * 4)]; return at(s, mix(r - 0.05, 1.16, across), [0.01, 0.01, 0, 0.02, 0.16][Math.round(t * 4)] - (back ? 0.025 : 0)); }, undefined, !back);
    k.use('skin', '#fdf8f2').tube(Array.from({ length: steps + 1 }, (_, i) => vec(...at(i / steps, 1.165, 0.165))), 0.022, 5);
    k.use('lamp', '#fff0b8');
    for (let i = 0; i < steps; i += 4) k.ball(...at(i / steps, 1.19, 0.12), 0.024, 0.024, 0.024, 5);
    // Round windows, and somebody on the way down on every other turn.
    floorsOf(1.24, 0.75).forEach((y, i) => { const a = 0.4 + i * 1.3; k.at(Math.cos(a) * r, y, Math.sin(a) * r, Math.PI / 2 - a, 1, (w) => w.lean(0, 0, 0, [Math.PI / 2, 0, 0], 1, (d) => d.use('skin', '#fdf8f2').round(0, -0.05, 0, 0.13, 0.13, 0.07, 16).use('lamp', '#ffdf9e').round(0, 0.02, 0, 0.1, 0.1, 0.008, 16))); });
    for (let i = 0; i < 7; i += 1) {
      const t = (i + 0.18 + (i % 3) * 0.11) / turns;
      const [x, y, z] = at(t, 0.98, 0.02);
      const a = -t * turns * TAU + 0.5;
      k.use('plain', ['#3f9ab0', '#dc4a7c', '#4f9a7f'][i % 3]).at(x, y, z, -a, 1, (m) => m.block(0, 0, 0, 0.2, 0.02, 0.3));
      folk(k, x, y - 0.125, z, 0.3, someone(i * 3 + 40), { turn: Math.PI - a, legs: 'sit', arms: [2.7, 2.7], out: 0.5 });
    }
  },
  roof: (k) => {
    const outline = ring(32, 1.26, 0);
    slabRoof(k, outline, '#fdf8f2', '#d9c4dc');
    railing(k, ring(20, 1.18, 0).concat([ring(20, 1.18, 0)[0]]), 0.07, 0.13, 0.24);
    k.use('lamp', '#fff0b8');
    around(24, (x, z) => k.ball(x * 1.265, 0.01, z * 1.265, 0.026, 0.026, 0.026, 5));
    for (const z of [-0.21, 0.21]) for (const s of [-1, 1]) k.use('skin', '#fdf8f2').tube([vec(s * 0.55, 0.05, z * 1.8), vec(0, 1.32, z)], 0.036, 8);
    k.use('metal', '#d9dde0').lean(0, 1.32, 0, [Math.PI / 2, 0, 0], 1, (a) => a.round(0, -0.26, 0, 0.05, 0.05, 0.52, 14));
    folk(k, 0.62, 0.075, 0.72, TALL, someone(52), { turn: 0.5, arms: [2.6, 0.2] }); folk(k, 0.42, 0.075, 0.84, TALL * 0.8, someone(55), { turn: 0.3, arms: [0.2, 2.6] });
  },
  turning: {
    at: [0, 1.32, 0],
    axis: 'z',
    pace: 0.22,
    model: (k) => {
      const r = 1.02;
      for (const z of [-0.1, 0.1]) {
        k.use('skin', '#f4f0fa').hoop(0, 0, z, r, 0.02, 1, 48).hoop(0, 0, z, r * 0.62, 0.012, 1, 36);
        around(12, (x, y) => k.beam(vec(0, 0, z), vec(x * r, y * r, z), 0.012));
      }
      around(24, (x, y, _, i) => k.use('lamp', ['#ff8ab8', '#ffe08a', '#a8d8ff'][i % 3]).ball(x * r, y * r, 0.125, 0.026, 0.026, 0.018, 5).ball(x * r, y * r, -0.125, 0.026, 0.026, 0.018, 5));
      around(12, (x, y, _, i) => { k.use('metal', '#d9dde0').beam(vec(x * r, y * r, -0.1), vec(x * r, y * r, 0.1), 0.014).use('skin', ['#dc4a7c', '#3f9ab0', '#f0b83a', '#4f9a7f', '#8a6fc4', '#ee7a3a'][i % 6]).ball(x * r * 1.06, y * r * 1.06, 0, 0.105, 0.105, 0.095, 10).use('glass', '#4f6a7a').ball(x * r * 1.06, y * r * 1.06, 0, 0.108, 0.05, 0.098, 10); });
      k.use('skin', '#dc4a7c').lean(0, 0, 0, [Math.PI / 2, 0, 0], 1, (a) => a.round(0, -0.14, 0, 0.11, 0.11, 0.28, 18));
    },
  },
  lot: (k) => {
    // A merry-go-round.
    k.at(-1.45, 0, 1.45, 0, 1, (m) => {
      const r = 0.56;
      m.use('skin', '#fdf8f2').round(0, 0, 0, r, r + 0.02, 0.07, 28).use('metal', TONE.gold).round(0, 0.07, 0, 0.06, 0.06, 0.58, 12);
      for (let i = 0; i < 16; i += 1) {
        const [a, b] = [(i / 16) * TAU, ((i + 1) / 16) * TAU];
        const [near, far]: P3[] = [[Math.cos(a) * (r + 0.05), 0.62, Math.sin(a) * (r + 0.05)], [Math.cos(b) * (r + 0.05), 0.62, Math.sin(b) * (r + 0.05)]];
        m.use('plain', i % 2 ? '#fdf6ea' : '#dc4a7c').face([near, [0, 0.9, 0], far]).face([near, far, [far[0], 0.55, far[2]], [near[0], 0.55, near[2]]]).face([far, near, [near[0], 0.55, near[2]], [far[0], 0.55, far[2]]]).face([far, [0, 0.61, 0], near]);
        m.use('lamp', '#ffe3a0').ball(near[0], 0.555, near[2], 0.018, 0.018, 0.018, 5);
      }
      m.use('metal', TONE.gold).ball(0, 0.93, 0, 0.04, 0.05, 0.04, 8);
      around(6, (x, z, a, i) => {
        const up = 0.21 + (i % 2) * 0.06;
        m.use('metal', TONE.gold).round(x * 0.42, 0.07, z * 0.42, 0.008, 0.008, 0.54, 5);
        m.at(x * 0.42, up, z * 0.42, -a, 1, (h) => {
          h.use('skin', ['#fbf8f0', '#e3b58a', '#f0a8b8'][i % 3]).ball(0, 0, 0, 0.042, 0.045, 0.1, 10).tube([vec(0, 0.02, 0.07), vec(0, 0.09, 0.115), vec(0, 0.105, 0.15)], (t) => mix(0.03, 0.02, t), 6).ball(0, 0.1, 0.155, 0.02, 0.02, 0.034, 6);
          for (const [lx, lz, to] of [[0.025, 0.06, 0.05], [-0.025, 0.06, 0.03], [0.025, -0.06, -0.04], [-0.025, -0.06, -0.02]]) h.beam(vec(lx, -0.02, lz), vec(lx, -0.115, lz + to), 0.015);
          h.use('plain', '#8a5a34').beam(vec(0, 0.13, 0.1), vec(0, 0.05, 0.05), 0.014).beam(vec(0, 0.02, -0.095), vec(0, -0.05, -0.14), 0.018).use('plain', ['#dc4a7c', '#3f9ab0'][i % 2]).block(0, 0.035, -0.005, 0.07, 0.014, 0.06);
          if (i % 3 !== 1) folk(h, 0, -0.045, -0.01, 0.24, someone(i * 7 + 60), { legs: 'sit', arms: [1, 1] });
        });
      });
    });
    // Tickets, balloons and a queue.
    k.at(1.5, 0, 1.45, -0.35, 1, (b) => { b.use('plain', '#fdf6ea').block(0, 0, 0, 0.5, 0.5, 0.4); for (let i = 0; i < 4; i += 1) b.use('plain', '#8a6fc4').block(-0.1875 + i * 0.125, 0, 0.203, 0.0625, 0.18, 0.012); b.use('room', '#ffe3ae').block(0, 0.22, 0.2, 0.36, 0.2, 0.02).use('wood', '#c98a5a').block(0, 0.19, 0.25, 0.46, 0.025, 0.12); canopy(b, 0.47, 0.18, 0.6, '#dc4a7c', 0.2, 0.09); b.use('tile', '#8a6fc4').hip(0, 0.5, 0, 0.62, 0.24, 0.52, 0.1); sign(b, 0, 0.62, 0.24, 0.42, 0.1, '#ffb84a'); });
    folk(k, 1.35, 0, 1.92, TALL, someone(71), { turn: Math.PI - 0.35, arms: [0.1, 1.2] }); folk(k, 1.06, 0, 2.02, TALL, someone(74), { turn: 2.4 }); folk(k, 0.8, 0, 1.94, TALL * 0.72, someone(77), { turn: 1.9 });
    folk(k, 0.12, 0, 1.55, TALL, { skin: '#d39b70', hair: '#2a2024', cut: 'cap', hat: '#dc4a7c', top: '#f0b83a', low: '#33415a', has: 'vest', tone: '#8a6fc4' }, { turn: 0.4, arms: [0.1, 1.5] });
    for (let i = 0; i < 9; i += 1) { const [bx, by, bz] = [0.27 + Math.cos(i * 2.4) * 0.045 * Math.sqrt(i) * 1.6, 0.68 + (i % 3) * 0.09, 1.7 + Math.sin(i * 2.4) * 0.045 * Math.sqrt(i) * 1.6]; k.use('plain', '#cfc6cc').beam(vec(0.21, 0.23, 1.67), vec(bx, by - 0.06, bz), 0.003).use('skin', ['#dc4a7c', '#3f9ab0', '#f0b83a', '#8a6fc4', '#ee7a3a'][i % 5]).ball(bx, by, bz, 0.062, 0.076, 0.062, 9); }
    folk(k, 0.46, 0, 1.82, TALL * 0.68, { ...someone(80), holds: 'balloon', tone: '#ee7a3a', cut: 'bob', wear: 'skirt', low: '#dc4a7c' }, { turn: -2.4, arms: [0.1, 1.9] });
    folk(k, -0.55, 0, 1.95, TALL, { ...someone(83), holds: 'camera', cut: 'short' }, { turn: 0.4, arms: [1.5, 1.5] });
    // A gate to go and see, at the side.
    for (const z of [-0.95, -0.25]) k.use('skin', '#d8433f').round(1.62, 0, z, 0.045, 0.055, 0.82, 12).use('plain', '#2c2b33').round(1.62, 0, z, 0.062, 0.062, 0.09, 12);
    k.use('skin', '#d8433f').block(1.62, 0.6, -0.6, 0.06, 0.06, 0.98).block(1.62, 0.8, -0.6, 0.09, 0.06, 1.1).use('plain', '#2c2b33').block(1.62, 0.86, -0.6, 0.13, 0.05, 1.2);
    tree(k, 1.85, -1.55, 0.85, TONE.blossom); tree(k, 1.9, 0.45, 0.6, '#7ba055'); folk(k, 1.78, 0, -0.52, TALL, someone(86), { turn: -Math.PI / 2, legs: 'step', arms: [0.35, -0.3] });
  },
};

/* ---------- Shopping: a department store under its own bags ---------- */

const shoppingBag = (k: Kit, tone: string, trim: string) => {
  const side = (w: number, d: number): P2[] => rect(w, d);
  k.use('skin', tone).stack([[side(0.72, 0.36), 0], [side(0.8, 0.42), 0.86]]);
  k.use('skin', trim).stack([[side(0.79, 0.415), 0.76], [side(0.806, 0.426), 0.862]]).use('plain', '#fff8f2');
  for (let i = 0; i < 7; i += 1) k.lump(-0.28 + i * 0.094, 0.87, Math.sin(i * 2.1) * 0.08, 0.1, 0.1 + (i % 3) * 0.03, 0.09, 0.42, i, 1);
  for (const s of [-1, 1]) k.use('skin', trim).tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return vec(Math.cos(a) * 0.19, 0.84 + Math.sin(a) * 0.36, s * 0.205); }), 0.022, 6);
  // A heart on both sides.
  for (const s of [-1, 1]) k.at(0, 0.4, s * 0.198, s > 0 ? 0 : Math.PI, 1, (h) => h.lean(0, 0, 0, [0.035, 0, 0], 1, (f) => f.use('skin', trim).slab(Array.from({ length: 24 }, (_, i): P2 => { const t = (i / 24) * TAU; return [0.0105 * 16 * Math.sin(t) ** 3, 0.0105 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; }), 0.03)));
};
const BRANDS = ['#dc4a7c', '#2c2b33', '#e0a03c', '#3f7fb0', '#4f9a7f', '#8a6fc4'];
const mannequin = (k: Kit, x: number, y: number, z: number, tone: string, seed: number) => k.at(x, y, z, 0, 0.3, (m) => m.use('skin', '#f4ece2').ball(0, 0.9, 0, 0.07, 0.09, 0.07, 6).round(0, 0.78, 0, 0.025, 0.025, 0.05, 5).use('plain', tone).stack([[ring(6, 0.1), 0.45], [ring(6, 0.13), 0.7], [ring(6, 0.05), 0.79]], 0, 0, true).lathe(0, 0, [[seed % 2 ? 0.2 : 0.12, 0.2], [0.09, 0.48]], 7).use('skin', '#f4ece2').round(0, 0, 0, 0.02, 0.02, 0.22, 5));
const shopping: Part = {
  tower: (k) => {
    k.use('plain', '#f7d9e0').block(0, 0, 0, 1.96, TOWER_TOP, 1.6).use('skin', '#fdf4f2');
    corners(0.97, 0.79, (x, z) => k.block(x, 0, z, 0.12, TOWER_TOP, 0.12));
    floorsOf(0.62).forEach((y, floor) => {
      k.use('skin', '#fdf4f2').block(0, y - 0.05, 0, 2.08, 0.07, 1.72);
      const side = (f: Kit, w: number, seed: number) => {
        const bays = Math.round(w / 0.6);
        for (let i = 0; i < bays; i += 1) {
          const x = ((i + 0.5) / bays - 0.5) * (w - 0.16);
          const wide = (w - 0.16) / bays - 0.08;
          const brand = BRANDS[(i * 2 + floor + seed) % BRANDS.length];
          // A lit window with something to want in it.
          f.use('room', '#fff0d4').block(x, y + 0.05, 0.004, wide, 0.38, 0.012).use('skin', '#fdf4f2').block(x, y + 0.02, 0.03, wide + 0.05, 0.03, 0.07).use('skin', brand).block(x, y + 0.45, 0.03, wide + 0.05, 0.1, 0.06).use('lamp', '#fffaf0').block(x, y + 0.485, 0.064, wide * 0.5, 0.03, 0.006);
          if ((i + floor) % 3 === 0) { mannequin(f, x - 0.1, y + 0.05, 0.035, brand, i); mannequin(f, x + 0.1, y + 0.05, 0.03, BRANDS[(i + floor + 3) % 6], i + 1); }
          else if ((i + floor) % 3 === 1) { f.use('wood', '#c98a5a').block(x, y + 0.2, 0.03, wide * 0.8, 0.014, 0.05); for (let j = 0; j < 4; j += 1) f.use('skin', BRANDS[(j + floor) % 6]).block(x + (j - 1.5) * 0.09, y + 0.214, 0.032, 0.05, 0.05 + (j % 2) * 0.03, 0.035).block(x + (j - 1.5) * 0.09, y + 0.05, 0.032, 0.06, 0.05 + ((j + 1) % 2) * 0.03, 0.035); }
          else { f.use('metal', '#8a8f96').block(x, y + 0.34, 0.03, wide * 0.8, 0.01, 0.01); for (let j = 0; j < 5; j += 1) f.use('plain', BRANDS[(j * 2 + floor) % 6]).block(x + (j - 2) * 0.072, y + 0.15, 0.03, 0.045, 0.19, 0.03); }
        }
      };
      k.at(0, 0, 0.8, 0, 1, (f) => side(f, 1.9, 0));
      k.at(-0.98, 0, 0, -Math.PI / 2, 1, (f) => side(f, 1.54, 2));
      k.use('windows', '#f7d9e0').block(0, y + 0.03, -0.8, 1.7, 0.44, 0.02);
      // Escalators in a glass side, back and forth.
      const way = floor % 2 ? 1 : -1;
      k.use('room', '#ffe9cf').block(0.98, y + 0.03, 0, 0.012, 0.52, 1.4).use('metal', '#8a8f96').beam(vec(1.03, y + 0.03, way * 0.6), vec(1.03, y + 0.63, -way * 0.42), 0.09, 0.1).use('skin', '#dc4a7c').beam(vec(1.09, y + 0.13, way * 0.6), vec(1.09, y + 0.73, -way * 0.42), 0.025, 0.02);
      for (let i = 0; i < 2; i += 1) { const t = 0.28 + i * 0.36; folk(k, 1.03, y + 0.06 + t * 0.6, mix(way * 0.6, -way * 0.42, t), 0.27, someone(floor * 3 + i + 90), { few: true, turn: way > 0 ? Math.PI : 0 }); }
      k.use('metal', '#e9d5d8').block(1.12, y + 0.02, 0, 0.012, 0.03, 1.5).block(1.12, y + 0.02, -0.72, 0.012, 0.6, 0.02).block(1.12, y + 0.02, 0.72, 0.012, 0.6, 0.02).block(1.12, y + 0.02, 0, 0.012, 0.6, 0.02);
    });
    // The screen on the corner.
    k.use('metal', '#4a3a44').block(-1.0, 0.62, 0.86, 0.3, TOWER_TOP - 0.62, 0.12);
    floorsOf(1.24, 0.66).forEach((y, i) => k.use('screen', ['#ff6f9f', '#ffb84a', '#6fc0ff', '#b48aff'][i % 4]).block(-1.0, y, 0.9, 0.25, 1.14, 0.08));
  },
  roof: (k) => {
    slabRoof(k, rect(2.46, 2.08), '#fdf4f2', '#e9ccd2');
    parapet(k, 2.4, 2.02, '#dc4a7c', 0.12);
    k.at(-0.4, 0.075, 0.0, 0.18, 1.15, (b) => shoppingBag(b, '#ee6a98', '#fff4ee'));
    k.at(0.5, 0.075, -0.3, -0.2, 0.92, (b) => shoppingBag(b, '#fbf3e6', '#dc4a7c'));
    // A present with its bow.
    k.at(0.62, 0.075, 0.48, 0.25, 1, (g) => { g.use('skin', '#58b0ba').block(0, 0, 0, 0.5, 0.34, 0.5).block(0, 0.34, 0, 0.56, 0.1, 0.56).use('skin', '#fff4ee').block(0, 0, 0, 0.1, 0.345, 0.51).block(0, 0, 0, 0.51, 0.345, 0.1).block(0, 0.34, 0, 0.1, 0.106, 0.57).block(0, 0.34, 0, 0.57, 0.106, 0.1); for (const s of [-1, 1]) g.tube(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * TAU; return vec(s * (0.1 - Math.cos(a) * 0.1), 0.46 + Math.max(0, Math.sin(a) * 0.09) + 0.045, Math.sin(a) * 0.055); }), 0.026, 6); g.ball(0, 0.475, 0, 0.045, 0.04, 0.045, 8); });
    for (const [x, z] of [[-1.02, 0.82], [1.04, -0.82], [-1.02, -0.8]]) bush(k, x, z, 0.12, '#7ba055', 0.07);
  },
  lot: (k) => {
    // The way in, and shops along the pavement.
    k.use('skin', '#dc4a7c').block(0, 0.55, 1.02, 0.95, 0.07, 0.42).use('lamp', '#fff0d4').block(0, 0.538, 1.02, 0.85, 0.012, 0.34).use('metal', TONE.gold).round(-0.42, 0, 1.18, 0.02, 0.024, 0.55, 8).round(0.42, 0, 1.18, 0.02, 0.024, 0.55, 8);
    sign(k, 0, 0.62, 1.2, 0.7, 0.14, '#ff6f9f');
    for (const [x, tone, seed] of [[-1.55, '#3f9ab0', 0], [1.5, '#e0a03c', 1]] as const) k.at(x, 0, 1.4, x > 0 ? -0.12 : 0.12, 1, (s) => {
      s.use('plain', '#fdf4ee').block(0, 0, 0, 0.86, 0.5, 0.42).use('room', '#fff0d4').block(0.08, 0.08, 0.212, 0.58, 0.32, 0.012).use('wood', '#a8704a').block(-0.33, 0, 0.212, 0.15, 0.36, 0.016).use('skin', tone).block(0, 0.5, 0, 0.94, 0.05, 0.5).block(0, 0.55, 0.1, 0.8, 0.13, 0.05);
      awning(s, 0, 0.4, 0.21, 0.9, 0.2, 0.09, tone); mannequin(s, -0.05, 0.08, 0.235, tone, seed); mannequin(s, 0.22, 0.08, 0.235, '#dc4a7c', seed + 1);
      s.use('metal', '#8a8f96').block(0.12, 0.22, 0.42, 0.42, 0.012, 0.012).round(-0.08, 0, 0.42, 0.008, 0.008, 0.23, 5).round(0.32, 0, 0.42, 0.008, 0.008, 0.23, 5); for (let i = 0; i < 6; i += 1) s.use('plain', BRANDS[(i + seed * 2) % 6]).block(-0.04 + i * 0.064, 0.07, 0.42, 0.045, 0.15, 0.05);
    });
    folk(k, -0.4, 0, 1.72, TALL, { skin: '#f1cba6', hair: '#2a2024', cut: 'long', top: '#fdf6ee', low: '#dc4a7c', wear: 'skirt', holds: 'bags', tone: '#58b0ba', shoes: '#f1ede6' }, { turn: 0.5, legs: 'step', arms: [0.2, -0.15], out: 0.4 });
    folk(k, -0.12, 0, 1.84, TALL * 1.06, { skin: '#e8b890', hair: '#2a2024', cut: 'short', top: '#4f7f68', low: '#2c2b33', holds: 'bags', tone: '#e0a03c' }, { turn: 0.5, legs: 'step', arms: [0.2, -0.15], out: 0.4 });
    folk(k, 0.62, 0, 1.92, TALL, { ...someone(101), cut: 'bob', holds: 'bags' }, { turn: -1.2, legs: 'step', arms: [0.2, -0.15], out: 0.3 }); folk(k, 1.05, 0, 1.98, TALL, someone(104), { turn: Math.PI + 0.3 }); folk(k, -1.05, 0, 1.96, TALL, someone(107), { turn: Math.PI - 0.5, arms: [0.1, 1.3] });
    // A coffee cart, a bench and flower boxes at the side.
    k.at(1.72, 0, -0.35, Math.PI / 2, 1, (c) => { c.use('skin', '#58b0ba').block(0, 0.09, 0, 0.66, 0.24, 0.3).use('wood', '#c98a5a').block(0, 0.33, 0, 0.74, 0.025, 0.38).use('metal', '#d9dde0').block(-0.16, 0.355, 0, 0.18, 0.13, 0.16).use('skin', '#fdf8f0').round(0.12, 0.355, 0.06, 0.03, 0.022, 0.06, 8).round(0.21, 0.355, 0.04, 0.03, 0.022, 0.06, 8); for (const x of [-0.34, 0.34]) c.use('wood', '#8a623f').round(x, 0.33, 0.14, 0.012, 0.012, 0.42, 5); canopy(c, 0.74, 0.1, 0.84, '#dc4a7c', 0.16, 0.07); c.at(0, 0, 0, Math.PI, 1, (b) => canopy(b, 0.74, -0.1, 0.84, '#dc4a7c', 0.26, 0.07)); for (const x of [-0.24, 0.24]) c.use('plain', '#3b3238').lean(x, 0.08, 0.16, [Math.PI / 2, 0, 0], 1, (w) => w.round(0, 0, 0, 0.08, 0.08, 0.025, 12)); });
    folk(k, 1.42, 0, -0.35, TALL, { ...someone(110), cut: 'bun', has: 'apron', tone: '#8a5a42', holds: undefined }, { turn: Math.PI / 2, arms: [0.7, 1] }); folk(k, 2.06, 0, -0.2, TALL, someone(113), { turn: -Math.PI / 2, arms: [0.1, 1.1] });
    for (let i = 0; i < 3; i += 1) { k.use('wood', '#c98a5a').block(1.72, 0, -1.25 - i * 0.34, 0.24, 0.12, 0.28); for (let j = 0; j < 4; j += 1) k.use('leaves', ['#f0a8b8', '#7ba055', '#f2d25c', '#dc4a7c'][(i + j) % 4]).lump(1.65 + (j % 2) * 0.13, 0.16, -1.32 - i * 0.34 + Math.floor(j / 2) * 0.13, 0.065, 0.07, 0.065, 0.25, i + j, 1); }
    tree(k, 1.85, 0.55, 0.72, TONE.blossom);
  },
};

const PARTS: Record<string, Part> = { flights, accommodation: stay, transportation: around6, food, activities, misc: shopping };
export const BUDGET_KINDS = Object.keys(PARTS);
export const budgetPart = (key: string, i: number): Part => PARTS[key] ?? PARTS[BUDGET_KINDS[i % BUDGET_KINDS.length]];

/** Where a building stands on its lot: a little back and to the left, so that there is room before it. */
export const BUILDING_AT: P2 = [-0.42, -0.52];
export const lotAt = (i: number): P2 => [(i % 3 - 1) * 5.6, (i < 3 ? -1 : 1) * 2.9];

/** The streets the budget's buildings stand along. */
export const budgetGround = (w: number, d: number): Builder => (k) => {
  k.use('leaves', '#87a35e').stack([[soft(w, d, 0.5, 5), 0], [soft(w, d, 0.5, 5), 0.06]]);
  k.use('ground', '#77747c').block(0, 0.05, 0, w * 0.995, 0.02, 1.02);
  for (const x of [-2.8, 2.8]) k.block(x, 0.047, 0, 0.78, 0.02, d * 0.985);
  k.use('plain', '#fbf7f0');
  for (let i = 0; i < 14; i += 1) { const x = -w / 2 + 0.9 + (i * (w - 1.8)) / 13; if (Math.min(Math.abs(x - 2.8), Math.abs(x + 2.8)) > 0.75) k.block(x, 0.07, 0, 0.5, 0.004, 0.045); }
  for (const x of [-2.8, 2.8]) for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) k.block(x - 0.31 + i * 0.124, 0.067, s * 0.72, 0.07, 0.004, 0.24);
    for (let i = 0; i < 7; i += 1) k.block(x, 0.067, s * (1.3 + i * 0.72), 0.035, 0.004, 0.36);
    for (let i = 0; i < 7; i += 1) k.block(x + s * 0.6, 0.0705, -0.42 + i * 0.14, 0.24, 0.004, 0.075);
  }
  for (let i = 0; i < 6; i += 1) {
    const [x, z] = lotAt(i);
    k.use('stone', '#cfc7bb').stack([[soft(4.72, 4.62, 0.3, 4), 0.05], [soft(4.72, 4.62, 0.3, 4), 0.1]], x, z).use('ground', '#e0d8cc').lid(soft(4.56, 4.46, 0.26, 4), 0.103, x, z);
    for (const [cx, cz, tone, h] of [[-2.05, -2, '#6f9c55', 0.95], [-0.9, -2.05, '#7ba055', 0.8], [0.35, -2.05, TONE.blossom, 0.85]] as const) {
      k.use('ground', '#8a7258').block(x + cx, 0.1, z + cz, 0.3, 0.012, 0.3); tree(k, x + cx, z + cz, h + (i % 3) * 0.08, tone, 0.1);
    }
    k.use('leaves', '#7f9f55').block(x - 2.12, 0.1, z - 0.6, 0.16, 0.14, 1.9);
    streetLamp(k, x - 2.1, z + 0.65, 0.66, 0.1);
  }
  k.use('leaves', '#7f9f55');
  for (let i = 0; i < 30; i += 1) { const side = i % 2 ? 1 : -1; const x = -w / 2 + 0.6 + i * ((w - 1.2) / 29); if (Math.min(Math.abs(x - 2.8), Math.abs(x + 2.8)) > 0.65) k.use('leaves', ['#7f9f55', '#93b05e', '#f0a8b8', '#6f944c'][i % 4]).lump(x, 0.1, side * (d / 2 - 0.42), 0.13, 0.09, 0.1, 0.2, i, 1); }
  for (const x of [-w / 2 + 0.42, w / 2 - 0.42]) for (const z of [-4.6, -2.9, -1.3, 1.3, 2.9, 4.6]) tree(k, x, z, 0.72 + Math.abs(z % 1) * 0.3, z % 2 > 0 ? '#7ba055' : '#6f9c55', 0.05);
  for (const [i, x] of [-7.4, -4.6, -0.8, 1.2, 4.9, 7.6].entries()) k.at(x, 0.07, i % 2 ? 0.27 : -0.27, i % 2 ? Math.PI : 0, 0.62, (c) => {
    c.use('plain', CARS[(i * 2) % CARS.length]).stack([[soft(1, 0.44, 0.1, 2), 0.1], [soft(0.97, 0.42, 0.1, 2), 0.275]]); (i === 2 ? bus : car)(c);
  });
  for (let i = 0; i < 6; i += 1) { const [x, z] = lotAt(i); folk(k, x - 2.0, 0.1, z + 1.1, TALL, someone(i * 11 + 120), { turn: anyWay(i) }); }
};
