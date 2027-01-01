import { CatmullRomCurve3 } from 'three';
import { around, Kit, ring, soft, TAU, vec, type P2 } from '../city/kit';
import { flag, palm, people, streetLamp } from '../city/models/parts';
import { shop } from '../city/models/parks';
import { PARKS, type ParkId } from '../../lib/parks';
import { attraction } from './attractions';

const lawn = '#99bf66';
const path = '#efd0ae';
const border = '#bc8868';
const lake = '#45afc1';
const sides = [-1, 1];
const foliage = ['#4c9254', '#317959', '#79ac47', '#508348', '#b0c858', '#477c55'];

// Ribbons with a contrasting edge and meandering widths for the waterfront.
function ribbon(k: Kit, points: P2[], width: number, closed = false, canal = false) {
  const line = new CatmullRomCurve3(
    points.map(([x, z]) => vec(x, 0, z)),
    closed,
  );
  const steps = points.length * 9;
  const spine = line.getPoints(steps);
  const normals = spine.map((_, i) => line.getTangent(i / steps));
  for (const outer of [true, false]) {
    const r = width / 2 + (outer ? 0.052 : 0);
    const y = (canal ? 0.012 : 0.023) + (outer ? 0 : 0.004);
    k.use(outer ? 'stone' : canal ? 'water' : 'ground', outer ? border : canal ? lake : path).sheet(
      steps,
      1,
      (u, v) => {
        const idx = Math.round(u * steps);
        const p = spine[idx],
          n = normals[idx];
        const d = (v * 2 - 1) * r * (canal ? 1 + 0.21 * Math.sin(u * TAU * 3) : 1);
        return [p.x - n.z * d, y, p.z + n.x * d];
      },
      (u, v) => [u * points.length, v * width],
      true,
    );
  }
}

function hub(k: Kit) {
  // Concentric parade route with garden wedges and radial paths.
  k.use('brick', '#c37d65')
    .round(0, 0.016, 1.49, 1.26, 1.26, 0.025, 48)
    .use('stone', path)
    .round(0, 0.042, 1.49, 1.193, 1.193, 0.011, 48);
  around(8, (_, __, a, i) => {
    const patch: P2[] = [];
    for (const r of [0.491, 0.95])
      for (let j = 0; j <= 8; j++) {
        const t = a + 0.116 + (r < 0.6 ? j : 8 - j) * 0.069;
        patch.push([Math.cos(t) * r, 1.49 + Math.sin(t) * r]);
      }
    patch.reverse();
    k.use('leaves', '#559052')
      .stack([
        [patch, 0.05],
        [patch, 0.12],
      ])
      .use('leaves', lawn)
      .lid(patch, 0.123);
    for (let j = 0; j < 7; j++) {
      const t = a + 0.174 + j * 0.073;
      k.use('plain', i % 2 ? '#f88481' : '#ffcc4b').lump(
        Math.cos(t) * 0.83,
        0.14,
        1.49 + Math.sin(t) * 0.83,
        0.041,
        0.037,
        0.041,
        0.05,
        i + j,
        0,
      );
    }
    streetLamp(k, Math.cos(a + 0.16), 1.49 + Math.sin(a + 0.16), 0.24, 0.053);
  });
  k.use('brick', border)
    .round(0, 0.054, 1.49, 0.39, 0.39, 0.014, 32)
    .use('stone', '#f7e1b7')
    .round(0, 0.068, 1.49, 0.335, 0.335, 0.034, 32)
    .use('water', lake)
    .round(0, 0.103, 1.49, 0.283, 0.283, 0.01, 32);
  around(9, (x, z) =>
    k
      .use('water', '#a2eeff')
      .tube([vec(x * 0.21, 0.11, 1.49 + z * 0.21), vec(x * 0.16, 0.22, 1.49 + z * 0.16), vec(0, 0.27, 1.49)], 0.012, 5),
  );
  k.use('metal', '#c69741').round(0, 0.11, 1.49, 0.031, 0.059, 0.3).use('lamp', '#ffe596').ball(0, 0.45, 1.49, 0.059);
}

function street(k: Kit, start: number, count: number, x: number) {
  for (const s of sides)
    for (let i = 0; i < count; i++) {
      const z = start + 0.48 * i;
      const hue = ['#df9973', '#edc885', '#7bafa0', '#fbcdac', '#e99a8c', '#f4c696'][i + (s < 0 ? 0 : 1)];
      k.at(x * s, 0.032, z, (-s * Math.PI) / 2, [0.76, 0.81 + 0.12 * Math.sin(i * 7 + s), 1.18], (unit) =>
        shop(unit, hue, i % 2 ? '#4a6471' : '#b04f46'),
      );
      streetLamp(k, s * (x - 0.45), z, 0.334, 0.03);
      if (i % 2) flag(k, x * s, 0.578, z, 0.32, '#c83954');
    }
  people(k, 9, 0, start + 0.21 * count, 0.53, 0.43 * count, 0.031, 0.117);
}

// Low-poly clustered crowns keep the tree belt cheap even in the wide view.
function grove(k: Kit, x: number, z: number, i: number, h: number) {
  const tone = foliage[i % foliage.length];
  k.use('thatch', '#80533a').round(x, 0, z, 0.019, 0.043, h * 0.55, 5);
  if (i % 4 === 0) {
    for (let j = 0; j < 3; j++)
      k.use('leaves', tone).round(x, h * (0.23 + j * 0.19), z, 0.02, h * (0.35 - j * 0.065), h * 0.5, 7);
  } else {
    k.use('leaves', tone).lump(x, h * 0.7, z, h * 0.38, h * 0.424, h * 0.35, 0.176, i, 1);
    for (const s of sides) k.lump(x + s * h * 0.235, h * 0.55, z + s * 0.04, h * 0.257, h * 0.248, h * 0.271, 0.17, i + s, 0);
  }
}

function grounds(k: Kit, id: ParkId) {
  const park = PARKS[id];
  const kingdom = park.type === 'kingdom',
    harbor = park.type === 'harbor';
  const hollywood = id === 'universalHollywood';
  const japan = id === 'universalJapan';
  const tropical = id === 'universalSingapore';
  // The boundary follows the extent of the lands, narrowing at the entrance.
  const edge = (a: number): P2 => {
    const y = Math.sin(a),
      x = Math.cos(a);
    const ripple = 0.12 * Math.sin(a * 7 + id.length) + 0.083 * Math.sin(a * 12);
    const width = 5.43 + ripple - Math.max(0, y - 0.3) * (japan ? 2.32 : 1.19);
    return [x * width + (japan ? -0.54 * x * y : 0), y * (5.43 + ripple) + 0.15];
  };
  const outline = Array.from({ length: 96 }, (_, i) => edge((i * TAU) / 96));
  const inner = outline.map(([x, z]): P2 => [x * 0.981, z * 0.981]);
  k.use('stone', '#bc956d')
    .stack([
      [outline, -0.38],
      [outline, -0.11],
      [inner, -0.025],
    ])
    .use('leaves', '#5d8e49')
    .stack([
      [inner, -0.025],
      [inner, 0.0],
    ])
    .use('ground', lawn)
    .lid(inner, 0.006);
  for (let i = 0; i < 152; i++) {
    const [x, z] = edge((i * TAU) / 152);
    if (z > 2.4 && Math.abs(x) < 1.73) continue;
    const r = 0.916 + 0.038 * Math.sin(i * 15.9);
    grove(k, x * r, z * r, i, 0.43 + 0.183 * Math.cos(i * 14.73) + (z < -0.6 ? 0.22 : 0));
  }
  // Walkways along the inner edges of the themed lands.
  const walk: P2[] = [
    [-1.14, 2.86],
    [-2.39, 1.44],
    [-2.96, -0.4],
    [-2.31, -1.94],
    [-0.38, -2.36],
    [1.32, -2.38],
    [2.91, -1.13],
    [2.82, 1.26],
    [1.13, 2.83],
  ];
  if (japan) walk.splice(1, 5, [-2.22, 1.81], [-3.09, 0.25], [-2.58, -1.62], [-0.76, -2.8], [0.88, -2.29], [2.1, -0.9]);
  if (harbor) walk.splice(0, 3, [-0.28, 3.88], [-2.49, 2.61], [-2.61, 0.44], [-2.13, -1.59]);
  if (kingdom) {
    ribbon(
      k,
      [
        [-3.31, -2.86],
        [-3.13, -0.83],
        [-1.6, 0.38],
        [-1.64, 1.76],
        [-1.14, 2.41],
        [-1.91, 2.23],
        [-2.41, 1.11],
        [-2.17, 0.31],
        [-3.29, -0.63],
        [-4.07, -2.11],
      ],
      0.411,
      true,
      true,
    );
    ribbon(
      k,
      [
        [1.14, 2.38],
        [1.7, 1.81],
        [1.59, 0.46],
        [2.42, -0.97],
        [3.36, -1.25],
        [2.53, -0.53],
        [2.16, 0.96],
        [1.94, 2.32],
      ],
      0.366,
      true,
      true,
    );
    ribbon(
      k,
      [
        [0, 1.55],
        [0, 5.29],
      ],
      1.19,
    );
    for (const s of sides) {
      ribbon(
        k,
        [
          [0, 1.49],
          [1.86 * s, 1.49],
          [3.31 * s, 0.89],
        ],
        0.335,
      );
      ribbon(
        k,
        [
          [0, 1.49],
          [1.53 * s, 0.1],
          [1.43 * s, -1.56],
          [0.78 * s, -2.29],
        ],
        0.339,
      );
      ribbon(
        k,
        [
          [0, 1.49],
          [1.39 * s, 2.66],
          [2.47 * s, 3.09],
          [1.04 * s, 4.62],
          [0, 4.95],
        ],
        0.32,
      );
      for (let i = 0; i < 5; i++) grove(k, s * (1.49 + 0.06 * Math.sin(i)), 2.77 + i * 0.392, i, 0.51);
    }
    street(k, 3.02, 4, 0.813);
    hub(k);
  } else if (!hollywood) {
    const lakeX = japan ? -1.05 : 0;
    const lakeZ = harbor ? 1.92 : id === 'universalBeijing' ? 0.74 : 0.14;
    const pond = ring(64, 1, 0).map(
      ([x, z], i): P2 => [
        lakeX + x * (1.72 + 0.18 * Math.sin(i * 0.46)),
        lakeZ + z * (harbor ? 1.19 : 1.54) + 0.14 * Math.sin(i * 0.45),
      ],
    );
    k.use('stone', '#dcbb8b')
      .lid(
        pond.map(([x, z]) => [lakeX + (x - lakeX) * 1.06, lakeZ + (z - lakeZ) * 1.06]),
        0.009,
      )
      .use('water', lake)
      .lid(pond, 0.014);
    if (harbor)
      ribbon(
        k,
        [
          [-3.57, 2.02],
          [-2.22, 1.26],
          [-2.23, -1.36],
          [-0.9, -2.44],
          [2.82, -3.42],
        ],
        0.52,
        false,
        true,
      );
    if (japan) {
      ribbon(
        k,
        [
          [0, 4.37],
          [0.58, 2.43],
          [1.18, 1.52],
          [1.34, -0.83],
          [0.2, -2.6],
        ],
        0.51,
      );
      for (let i = 0; i < 4; i++) k.at(1.04 + 0.19 * i, 0.032, 2.69 - i * 0.41, -1.16, 0.701, shop);
    }
    around(12, (a, b, _, i) => {
      const x = lakeX + 0.95 * a,
        z = lakeZ + 0.61 * b;
      if (harbor && b < 0) return;
      k.use('water', '#a3e4e9').tube(
        [vec(x, 0.014, z), vec(x, 0.18 + (i % 3) * 0.063, z - 0.035), vec(x * 0.93, 0.02, z + 0.094)],
        0.016,
        5,
      );
    });
  } else {
    ribbon(
      k,
      [
        [0, 3.62],
        [0.34, 1.21],
        [-0.83, 0.32],
        [-1.76, -1.89],
        [-1.77, -3.06],
      ],
      0.6,
    );
    for (let i = 0; i < 14; i++)
      k.use('metal', '#96a6ab').block(-0.81 - i * 0.073, 0.032, 0.29 - i * 0.155, 0.61, 0.06, 0.057, 0.44);
    street(k, 1.76, 2, 0.91);
  }
  ribbon(k, walk, 0.366, true);
  if (!kingdom) {
    ribbon(
      k,
      [
        [0, 5.44],
        [0, 4.37],
        [0, 2.74],
      ],
      0.79,
    );
    for (const s of sides) {
      ribbon(
        k,
        [
          [0, 3.62],
          [1.42 * s, 2.91],
          [2.67 * s, 1.48],
        ],
        0.468,
      );
      for (let i = 0; i < 4; i++) {
        const x = (2.33 - 0.214 * i) * s;
        const z = 2.98 + 0.451 * i;
        if (tropical || hollywood) palm(k, x, z, 0.84, 0.025);
        else grove(k, x, z, i + 1, 0.63);
      }
    }
    if (harbor) street(k, 4.01, 3, 0.92);
    if (tropical) street(k, 1.94, 2, 0.75);
  }
  // Flower borders, light posts and pairs of shops follow the paths.
  const line = new CatmullRomCurve3(
    walk.map(([x, z]) => vec(x, 0, z)),
    true,
  );
  const clear = (x: number, z: number) =>
    park.places.every(
      (p) =>
        Math.hypot(p.x - x, p.z - z) > (p.feature === 'castle' || p.feature === 'gate' || p.feature === 'volcano' ? 1.8 : 0.93),
    );
  for (let i = 0; i < 64; i++) {
    const { x, z } = line.getPointAt(i / 64);
    const n = line.getTangentAt(i / 64);
    const dx = n.z,
      dz = -n.x;
    if (!clear(x, z)) continue;
    if (i % 2 === 0) streetLamp(k, x + dx * 0.23, z + dz * 0.23, 0.337, 0.024);
    const a = x + dx * 0.591,
      b = z + dz * 0.591;
    if (clear(a, b) && (Math.abs(a) > 1.51 || b < 0)) {
      if (i % 6 < 2) k.at(a, 0.039, b, Math.atan2(-dx, -dz), 0.69, (s) => shop(s, i % 2 ? '#f2cb96' : '#eb9482'));
      else grove(k, a, b, 3 * i + 1, 0.471);
    }
    if (i % 3 === 0)
      for (let j = 0; j < 4; j++)
        k.use('leaves', j % 2 ? '#e98b9a' : '#649444').lump(
          x - dx * 0.29 + n.x * 0.083 * j,
          0.059,
          z - dz * 0.29 + n.z * 0.083 * j,
          0.08,
          0.084,
          0.08,
          0.12,
          j,
          0,
        );
  }
  // Smaller side streets and rooflines between the show buildings.
  for (let i = 0; i < 61; i++) {
    const a = (i * TAU) / 61;
    const x = Math.cos(a) * 4.19,
      z = Math.sin(a) * 4.14;
    if (!clear(x, z) || (z > 2.94 && Math.abs(x) < 1.92)) continue;
    if (i % 7 < 4) {
      const scale = 0.61 + 0.1 * Math.cos(a * 7);
      k.at(x, 0.018, z, -Math.PI / 2 - a, scale, (s) =>
        shop(s, ['#ce8466', '#edd299', '#bbdad4'][i % 3], i % 3 ? '#5d7593' : '#bd5f50'),
      );
    } else grove(k, x, z, i, 0.48 + 0.25 * Math.cos(i * 4));
  }
  if (kingdom) {
    // Turrets along the Fantasyland wall, parterre gardens and bridges.
    for (const s of sides) {
      for (let i = 0; i < 5; i++) {
        const x = s * (1.83 + 0.14 * i),
          z = -1.52 + 0.29 * i;
        if (clear(x, z)) grove(k, x, z, i, 0.53);
      }
      for (let i = 0; i < 3; i++) {
        const x = s * (0.74 + 0.313 * i);
        k.use('stone', '#f4dec6')
          .block(x, 0.024, -1.68, 0.32, 0.324, 0.163)
          .use('tile', '#6d82a5')
          .hip(x, 0.341, -1.68, 0.36, 0.15, 0.21);
        if (i !== 1)
          k.use('stone', '#ffe5d3')
            .round(x, 0.02, -1.68, 0.111, 0.126, 0.57, 12)
            .use('tile', '#477396')
            .round(x, 0.57, -1.68, 0.007, 0.153, 0.29, 14);
      }
      for (const z of [1.29, 1.68]) {
        k.use('stone', '#efd8b1').block(s * 1.79, 0.032, z, 1.14, 0.08, 0.054);
        for (let i = 0; i < 5; i++) k.block(s * (1.28 + i * 0.25), 0.05, z, 0.08, 0.099, 0.08);
      }
      for (let i = 0; i < 11; i++) {
        const x = s * (1.47 + 0.044 * Math.sin(4 * i)),
          z = 2.96 + 0.121 * i;
        k.use('leaves', i % 2 ? '#f18ea3' : '#669448').lump(x, 0.06, z, 0.098, 0.125, 0.112, 0.13, i, 0);
      }
    }
  } else if (!harbor) {
    // Waterfront facades face the lagoon. Leave the landing pier clear.
    for (const side of sides)
      for (let i = 0; i < 6; i++) {
        const x = (japan ? -0.94 : 0) + side * (2.27 + 0.105 * Math.sin(i)),
          z = -1.32 + i * 0.477;
        if (!clear(x, z) || (japan && side === 1)) continue;
        k.at(x, 0.023, z, (-side * Math.PI) / 2, [0.72, 0.84 + 0.27 * Math.sin(i * 7.4), 0.78], (s) =>
          shop(s, ['#c87254', '#e9b065', '#9bb1ba'][i % 3], i % 3 ? '#555978' : '#b85c45'),
        );
      }
  }
  const samples = line.getPoints(80);
  park.places.forEach(({ x, z, feature }, i) => {
    if (feature === 'castle' || feature === 'gate' || feature === 'volcano' || (feature === 'canopy' && x === 0)) return;
    const near = samples.reduce((a, b) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b));
    if (Math.hypot(near.x - x, near.z - z) > 0.13)
      ribbon(
        k,
        [
          [near.x, near.z],
          [x, z],
        ],
        0.31,
      );
    around(9, (a, b, _, j) => {
      if (Math.hypot(x + a * 0.811 - near.x, z + b * 0.724 - near.z) < 0.66) return;
      if (j % 3 === 0) grove(k, x + a * 0.798, z + b * 0.705, j + i, 0.381);
      else
        k.use('leaves', j % 2 ? '#529558' : '#80ab4c').lump(x + a * 0.758, 0.085, z + b * 0.663, 0.21, 0.152, 0.154, 0.25, j, 0);
    });
    k.use('stone', i % 2 ? '#dcc195' : '#e5b791').lid(soft(1.51, 1.24, 0.34), 0.034, x, z);
  });
}

// Split the grounds and each attraction into separate geometries, so building
// detailed rides can yield to touch input and never blocks the city start-up.
export function* buildPark(id: ParkId) {
  const ground = new Kit();
  grounds(ground, id);
  yield ground.build();
  for (const p of PARKS[id].places) {
    const kit = new Kit();
    kit.at(p.x, 0.039, p.z, 0, 1, (k) => attraction(k, id, p));
    yield kit.build();
  }
}
