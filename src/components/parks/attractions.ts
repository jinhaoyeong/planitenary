import { around, ring, soft, TAU, vec, type Kit } from '../city/kit';
import { arch, flag, gazebo, palm, streetLamp } from '../city/models/parts';
import { castlePark, disneySea, shop, studios } from '../city/models/parks';
import { tallShip } from '../city/models/worldSights';
import { castleHill } from '../city/models/europe';
import { rootTemple } from '../city/models/asia';
import type { ParkId, Place } from '../../lib/parks';

const cream = '#fff4d4';
const sides = [-1, 1];
const castles = {
  tokyoDisneyland: 'tokyo',
  hongKongDisneyland: 'hongKong',
  shanghaiDisneyland: 'shanghai',
  disneylandParis: 'paris',
  disneylandCalifornia: 'anaheim',
  magicKingdom: 'orlando',
} as const;
const gates = {
  universalJapan: 'osaka',
  universalSingapore: 'singapore',
  universalBeijing: 'beijing',
  universalHollywood: 'hollywood',
  universalFlorida: 'florida',
} as const;

// Twin rails, ties, support bents and a train banked along a continuous circuit.
function coaster(k: Kit, tone: string, phase = 0) {
  const point = (t: number, offset: number) => {
    const r = 0.83 + offset - 0.104 * Math.sin(2 * t + phase);
    return vec(Math.cos(t) * r, 0.61 + 0.31 * Math.sin(t * 3 + phase) + 0.2 * Math.cos(t * 2), Math.sin(t) * r * 0.66);
  };
  for (const side of sides)
    k.use('metal', tone).tube(
      Array.from({ length: 80 }, (_, i) => point((TAU * i) / 80, side * 0.046)),
      0.017,
      6,
      true,
    );
  around(48, (_, __, t, i) => {
    const p = point(t, 0);
    k.use('metal', tone).beam(point(t, -0.07), point(t, 0.07), 0.012);
    if (i % 4 === 0) {
      for (const s of sides) k.use('metal', '#ded6c5').beam(vec(p.x + 0.093 * s, 0, p.z), p, 0.023);
      k.use('lamp', '#ffd694').ball(p.x, p.y - 0.035, p.z, 0.021, 0.021, 0.021, 6);
    }
    if (i > 25 && i < 31) {
      k.use('metal', '#283c52')
        .block(p.x, p.y + 0.01, p.z, 0.098, 0.039, 0.115, -t)
        .use('plain', '#ffb328')
        .block(p.x, p.y + 0.045, p.z, 0.12, 0.056, 0.113, -t);
    }
  });
}

function cliffs(k: Kit, snowy: boolean) {
  around(13, (a, b, _, i) => {
    const h = 0.5 + 0.18 * Math.sin(i * 5.3) + (i % 4) * 0.14;
    const r = 0.42 + Math.sin(i * 7.3) * 0.15;
    k.use('rock', snowy ? '#827d83' : ['#bf6940', '#984b33', '#cd8050'][i % 3]).lump(
      a * r,
      0.24,
      b * r,
      0.255,
      h * 0.65,
      0.24,
      0.23,
      i,
      1,
    );
    if (snowy) k.use('rock', '#e5f4ff').lump(a * r, 0.23 + h * 0.55, b * r, 0.19, 0.16, 0.17, 0.17, i, 1);
  });
  k.use('rock', snowy ? '#948579' : '#9c5739').round(0.06, 0, 0, 0.09, 0.57, 1.41, 7);
  if (snowy) k.use('rock', '#f5f7ff').round(0.06, 0.98, 0, 0.028, 0.262, 0.61, 7);
}

function tent(k: Kit) {
  k.use('wood', '#bb6055').round(0, 0, 0, 0.59, 0.62, 0.093, 36);
  around(20, (a, b, t, i) => {
    const c = Math.cos(t + TAU / 20),
      d = Math.sin(t + TAU / 20);
    k.use('plain', i % 2 ? '#f4d59e' : '#ca4055')
      .face([
        [0, 0.98, 0],
        [c * 0.7, 0.67, d * 0.7],
        [a * 0.7, 0.67, b * 0.7],
      ])
      .face([
        [c * 0.7, 0.67, d * 0.7],
        [c * 0.7, 0.56, d * 0.7],
        [a * 0.7, 0.56, b * 0.7],
        [a * 0.7, 0.67, b * 0.7],
      ]);
    k.use('lamp', cream).ball(a * 0.69, 0.579, b * 0.69, 0.027, 0.027, 0.027, 6);
    if (i % 2)
      k.use('metal', '#edbb59')
        .round(a * 0.45, 0.09, b * 0.45, 0.014, 0.014, 0.55, 7)
        .use('plain', i % 3 ? cream : '#52a79e')
        .ball(a * 0.45, 0.22, b * 0.45, 0.087, 0.065, 0.076, 8);
  });
  k.use('metal', '#e4ac49').round(0, 0.09, 0, 0.14, 0.14, 0.58);
  flag(k, 0, 0.96, 0, 0.34, '#e64352');
}

function hall(k: Kit, stage: boolean) {
  const color = stage ? '#ac3041' : '#206499';
  k.use('windows', stage ? '#eec586' : '#8697a6')
    .block(0, 0, -0.05, 1.28, 0.74, 0.86)
    .use('metal', cream)
    .block(0, 0.73, -0.05, 1.36, 0.068, 0.92)
    .use('glass', '#436082')
    .block(0, 0.02, 0.42, 1.22, 0.42, 0.14)
    .use('metal', color)
    .block(0, 0.45, 0.51, 1.42, 0.164, 0.32);
  for (let j = -7; j <= 7; j++) k.use('lamp', '#ffdd8b').ball(j * 0.09, 0.546, 0.67, 0.017, 0.017, 0.017, 5);
  for (const s of sides) {
    k.use('stone', cream)
      .block(s * 0.57, 0, 0.404, 0.147, 0.985, 0.175)
      .use('screen', color)
      .block(s * 0.57, 0.16, 0.501, 0.073, 0.78, 0.032);
    flag(k, s * 0.57, 0.98, 0.41, 0.28, color);
  }
  k.use('screen', color).block(0, 0.663, 0.39, 0.86, 0.345, 0.055);
}

function liner(k: Kit) {
  k.use('water', '#469fae').lid(ring(36, 0.959, 0, 0.68), 0.02);
  k.use('metal', '#293a50')
    .stack([
      [soft(1.49, 0.41, 0.2), 0],
      [soft(1.83, 0.5, 0.243), 0.27],
    ])
    .use('windows', cream)
    .block(0, 0.27, 0, 1.55, 0.34, 0.44)
    .use('windows', '#ffe2bb')
    .block(0, 0.61, 0, 1.22, 0.14, 0.37);
  for (const x of [-0.36, 0, 0.36])
    k.use('metal', '#cd4d39')
      .round(x, 0.75, 0, 0.102, 0.102, 0.27)
      .use('metal', '#34374b')
      .round(x, 1.02, 0, 0.105, 0.105, 0.079);
  for (const s of sides) k.use('wood', '#8f6441').round(s * 0.68, 0.61, 0, 0.012, 0.02, 0.65);
  k.use('metal', cream).cable(vec(-0.68, 1.25, 0), vec(0.68, 1.25, 0), 0.1, 0.007);
}

export function attraction(k: Kit, park: ParkId, p: Place) {
  switch (p.feature) {
    case 'castle':
      if (park in castles) k.at(0, -0.018, 0.49, 0, 1.02, castlePark(castles[park as keyof typeof castles], true));
      break;
    case 'volcano':
      k.at(0, -0.034, 0.64, 0, 0.9, disneySea);
      break;
    case 'gate':
      if (park in gates) k.at(0, -0.034, -0.31, 0, 0.83, studios(gates[park as keyof typeof gates], true));
      break;
    case 'coaster':
      coaster(k, park === 'universalJapan' && p.x > 0 ? '#e6ac37' : '#25777d');
      break;
    case 'twin':
      coaster(k, '#de3348');
      k.at(0, 0.01, 0, 0.64, 0.88, (c) => coaster(c, '#245dc3', 2.4));
      break;
    case 'mountain':
    case 'mine':
      cliffs(k, park === 'disneylandCalifornia' && p.feature === 'mountain');
      if (p.feature === 'mine') k.at(0, 0.03, 0, 0, [1, 0.52, 1.1], (c) => coaster(c, '#793f2d'));
      break;
    case 'ship':
      if (park === 'tokyoDisneySea') liner(k);
      else if (park === 'universalJapan') {
        k.at(-0.22, 0, 0, -0.19, 0.91, (s) => shop(s, '#bd5545', '#545766'));
        k.use('wood', '#bc8f62').block(0.35, 0, 0.25, 0.32, 0.074, 0.81);
        for (const x of [0.2, 0.5]) for (const z of [0.16, 0.62]) k.round(x, 0.03, z, 0.024, 0.024, 0.16, 7);
        k.use('plain', '#62717c').face([
          [-0.27, 0.04, 0.55],
          [-0.3, 0.33, 0.55],
          [-0.5, 0.04, 0.55],
        ]);
      } else k.at(0, 0.014, 0, -0.17, 0.51, tallShip);
      break;
    case 'water':
      k.use('water', '#39a5b8').lid(ring(32, 0.88, 0, 0.79), 0.019);
      if (p.name.startsWith('Jungle') || p.name === 'Aquatopia') {
        const jungle = p.name.startsWith('Jungle');
        around(9, (x, z, _, i) => {
          if (z > 0.42) return;
          if (jungle) palm(k, x * 0.72, z * 0.49, 0.74 + (i % 3) * 0.22, 0.04);
          else k.use('rock', '#84949a').lump(x * 0.62, 0.11, z * 0.5, 0.231, 0.31, 0.17, 0.24, i, 1);
        });
        k.use('wood', '#805036').block(0.51, 0.026, 0.32, 0.19, 0.062, 0.7);
        k.at(-0.14, 0.039, 0.27, -0.42, 1, (boat) => {
          boat.use('wood', '#c58d52').round(0, 0, 0, 0.1, 0.079, 0.09).block(0, 0.033, 0, 0.56, 0.075, 0.19);
          for (const a of sides) for (const b of sides) boat.round(a * 0.189, 0.09, b * 0.071, 0.009, 0.009, 0.16, 5);
          boat.use('plain', jungle ? '#efcf88' : '#4097bc').hip(0, 0.248, 0, 0.49, 0.071, 0.208);
        });
        if (jungle) gazebo(k, -0.16, -0.23, 0.33, { h: 0.32 });
        break;
      }
      k.at(0, 0.036, -0.22, 0, 0.76, (c) => cliffs(c, false));
      for (let j = -2; j <= 2; j++)
        k.use('water', '#7ce1ed').tube(
          [vec(j * 0.052, 0.73, -0.052), vec(j * 0.052, 0.53, 0.18), vec(j * 0.061, 0.046, 0.43)],
          0.037,
          6,
        );
      around(10, (x, z) => k.use('skin', '#e8fcf6').lump(0.19 * x, 0.051, 0.45 + 0.08 * z, 0.076, 0.052, 0.057, 0.18, 0, 0));
      break;
    case 'arena':
      k.use('water', '#298994').lid(ring(36, 0.84, 0, 0.8), 0.021);
      for (let j = 0; j < 3; j++)
        k.use('metal', '#b45635').tube(
          Array.from({ length: 29 }, (_, i) =>
            vec(Math.cos(0.13 + i * 0.103) * (0.78 - j * 0.07), 0.3 - j * 0.1, Math.sin(0.13 + i * 0.103) * (0.59 - j * 0.06)),
          ),
          0.066,
        );
      for (const s of sides) {
        k.use('wood', '#774a35')
          .block(s * 0.45, 0.04, -0.34, 0.32, 0.64, 0.26)
          .use('metal', '#94443a')
          .block(s * 0.45, 0.68, -0.34, 0.39, 0.072, 0.34);
        flag(k, s * 0.45, 0.75, -0.34, 0.45, '#fb7834');
      }
      k.use('wood', '#69462f').block(0, 0.38, -0.34, 0.73, 0.066, 0.25);
      break;
    case 'carousel':
      tent(k);
      break;
    case 'space': {
      const paris = park === 'disneylandParis';
      k.use('metal', paris ? '#275a78' : '#e0eef9').lathe(
        0,
        0,
        [
          [0.81, 0],
          [0.83, 0.22],
          [0.39, 0.66],
          [0.25, 0.95],
        ],
        36,
      );
      around(24, (x, z, _, i) =>
        k
          .use('metal', paris ? '#eda443' : cream)
          .tube(
            [vec(0.83 * x, 0.22, 0.83 * z), vec(0.39 * x, 0.66, 0.39 * z), vec(0.25 * x, 1.06 + (i % 3) * 0.096, 0.25 * z)],
            0.019,
            5,
          ),
      );
      k.use('lamp', '#70e7ff').dome(0, 0.95, 0, 0.21);
      if (paris) k.use('metal', '#de8941').tube([vec(-0.86, 0.23, 0.44), vec(0.83, 1.16, 0.44)], 0.11);
      break;
    }
    case 'canopy':
      if (park === 'tokyoDisneyland') {
        k.use('glass', '#84b4be').gable(0, 0.48, -0.32, 1.36, 0.26, 1.84);
        for (let i = -5; i <= 5; i++)
          k.use('metal', '#49736a').block(i * 0.12, 0.743 - Math.abs(i) * 0.046, -0.32, 0.017, 0.019, 1.84);
        for (const s of sides)
          for (let j = 0; j <= 7; j++)
            k.use('metal', '#396059').beam(vec(0, 0.765, j * 0.26 - 1.22), vec(s * 0.68, 0.506, j * 0.26 - 1.22), 0.024);
      } else {
        const wave = (u: number, v: number) =>
          vec((u - 0.5) * 1.68, 0.43 + 0.25 * Math.sin(u * 6 + v * 2) + 0.47 * Math.sin(v * Math.PI), (v - 0.5) * 1.26);
        k.use('glass', '#8fdde9').sheet(25, 14, (u, v) => wave(u, v).toArray(), undefined, true);
        for (let j = 0; j <= 14; j++)
          k.use(j % 3 ? 'metal' : 'lamp', j % 3 ? cream : '#66dfff').tube(
            Array.from({ length: 21 }, (_, i) => wave(j / 14, i / 20)),
            0.017,
            5,
          );
        k.at(0, 0.03, 0, 0, [1, 0.41, 1], (c) => coaster(c, '#324d70'));
      }
      break;
    case 'stage':
    case 'studios':
      hall(k, p.feature === 'stage');
      break;
    case 'train':
      for (let i = -1; i <= 1; i++) {
        k.use('windows', '#b04433')
          .block(0.51 * i, 0.08, 0.28, 0.48, 0.246, 0.26)
          .use('metal', '#45565a')
          .block(0.51 * i, 0.322, 0.28, 0.5, 0.031, 0.31);
        for (const s of sides) k.use('metal', '#343753').ball(0.51 * i + 0.15 * s, 0.073, 0.413, 0.062, 0.062, 0.02, 9);
      }
      k.at(0, 0.01, -0.14, 0, [1.86, 1.26, 1], shop);
      break;
    case 'fort':
    case 'palace':
      k.at(0, 0.006, 0, 0, 0.45, p.feature === 'palace' ? castleHill('#f9dfc8', '#5787ad') : castleHill('#a49b88', '#414354'));
      break;
    case 'temple':
      k.at(0, 0.006, 0, 0, 0.45, rootTemple);
      break;
    case 'pyramid':
      k.use('stone', '#ce9656').hip(0, 0, -0.17, 1.56, 1.23, 1.34, 0);
      for (const s of sides)
        k.use('stone', '#e3ac70')
          .block(s * 0.405, 0, 0.382, 0.53, 0.726, 0.42)
          .use('metal', '#255067')
          .block(s * 0.405, 0.64, 0.382, 0.6, 0.058, 0.48)
          .use('metal', '#af6825')
          .round(s * 0.27, 0, 0.74, 0.057, 0.084, 0.96, 4);
      break;
    case 'pagoda':
      gazebo(k, 0, 0, 0.6, { floors: 3, look: 'cn', h: 0.31 });
      break;
    case 'manor':
    case 'tower':
      for (const i of [-1, 0, 1]) {
        const h = (i === 0 ? 1.3 : i === -1 ? 0.97 : 0.72) * (p.feature === 'tower' ? 1.4 : 1);
        k.use('windows', p.feature === 'tower' ? '#bb6950' : '#cec6b2')
          .block(0.392 * i, 0, 0, 0.41, h, 0.59)
          .use('stone', cream)
          .block(0.392 * i, h, 0, 0.45, 0.063, 0.65)
          .use('tile', '#456273')
          .hip(0.392 * i, h + 0.06, 0, 0.5, 0.28, 0.69, 0);
      }
      break;
    case 'blocks':
    case 'mill':
    case 'village':
      for (let i = -2; i <= 2; i++) {
        const h = 0.52 + 0.21 * Math.cos(i * 2.6);
        const tone = ['#ef9584', '#ecbd49', '#5cc9c6', '#f3ae72', '#eabbdd'][i + 2];
        if (p.feature === 'village')
          k.at(i * 0.344, 0.02, -0.14 + 0.069 * i * i, -i * 0.22, [0.58, h * 1.52, 0.78], (a) => shop(a, tone));
        else {
          k.use('brick', tone).block(i * 0.31, 0, 0, 0.314, h, 0.54);
          if (p.feature === 'blocks')
            k.use('leaves', '#6db632')
              .block(i * 0.31, h, 0, 0.334, 0.066, 0.574)
              .use('metal', '#269554')
              .round(i * 0.31, h, 0, 0.095, 0.095, 0.25)
              .round(i * 0.31, h + 0.25, 0, 0.12, 0.12, 0.061)
              .use('plain', '#16422b')
              .round(i * 0.31, h + 0.31, 0, 0.085, 0.085, 0.008)
              .use('metal', '#ffbf31')
              .block(i * 0.31, 0.12, 0.28, 0.168, 0.168, 0.024);
          else
            k.use('metal', '#ffcc58')
              .hip(i * 0.31, h, 0, 0.35, 0.34, 0.55, 0)
              .use('room', cream)
              .at(i * 0.31, 0.135, 0.28, 0, 1, (a) => a.slab(arch(0.19, 0.27), 0.03));
        }
      }
      streetLamp(k, 0.56, 0.58, 0.42);
      break;
  }
}
