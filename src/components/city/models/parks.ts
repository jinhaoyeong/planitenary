import { around, mix, ring, soft, vec, type P3, type Builder, type Kit } from '../kit';
import { arch, awning, box, flag, palm, people, plot, streetLamp, tree } from './parts';

const gold = '#efbb54';
const ivory = '#fff2d9';
const blue = '#3865a4';
const water = '#58b4c2';
const sides = [-1, 1];

type Castle = 'tokyo' | 'shanghai' | 'hongKong' | 'paris' | 'anaheim' | 'orlando';

// Viewed from the entrance, with the moat behind the central plaza.
export const castlePark =
  (park: Castle, inPark = false): Builder =>
  (k) => {
    const broad = park === 'shanghai';
    const crowns = park === 'hongKong';
    const french = park === 'paris';
    const low = park === 'anaheim';
    const wall = {
      tokyo: '#faf2db',
      shanghai: '#f4bb99',
      hongKong: '#ffc8b1',
      paris: '#fa9eb4',
      anaheim: '#f6b6bc',
      orlando: '#f5ced0',
    }[park];
    const roof = french ? '#25467b' : broad ? '#406191' : blue;
    const stone = low || park === 'tokyo' ? '#aaa5a4' : '#d3b2a3';
    if (!inPark) plot(k, soft(3.9, 3.55, 0.6), '#dfc6ad');
    k.use('water', water).lid(ring(52, 1.68, 0, 0.58), 0.06, 0, -0.59);
    k.use('leaves', '#84af51').round(0, 0.05, -0.59, 1.02, 1.13, 0.1, 40);
    k.use('stone', '#dfba99').block(0, 0.142, -0.48, 0.35, 0.03, 0.846);
    k.use('stone', '#e5c5a1').block(0, 0.06, 0.63, 0.54, 0.11, 1.46);
    for (const s of sides) {
      k.use('stone', ivory).block(s * 0.26, 0.17, 0.57, 0.035, 0.058, 1.25);
      for (let j = 0; j < 5; j++) {
        const z = 0.06 + j * 0.25;
        k.use('stone', ivory)
          .block(s * 0.26, 0.17, z, 0.054, 0.1, 0.054)
          .use('lamp', '#ffdb87')
          .ball(s * 0.26, 0.29, z, 0.031);
      }
    }

    const turret = (x: number, z: number, h: number, r: number, tile = roof, bulb = false) => {
      const base = h > 1.86 ? 0.79 : 0.14;
      k.use('stone', stone)
        .round(x, base, z, r, r * 1.13, 0.34, 14)
        .use('stone', wall)
        .round(x, base + 0.34, z, r, r, h - base - 0.34, 14)
        .use('stone', ivory)
        .lathe(
          x,
          z,
          [
            [r, h - 0.11],
            [r * 1.17, h - 0.06],
            [r * 1.17, h],
          ],
          14,
        );
      const bays = r > 0.12 ? 8 : 5;
      around(bays, (a, b, angle, i) =>
        k.at(x + a * r, h - 0.24, z + b * r, Math.PI / 2 - angle, 1, (w) => {
          w.use('stone', ivory)
            .slab(arch(r * 0.56, 0.134, 0, -0.01, 'pointed'), 0.021)
            .use(i % 3 ? 'room' : 'glass', i % 3 ? '#ffbb6c' : '#334366')
            .at(0, 0, 0.012, 0, 1, (pane) => pane.slab(arch(r * 0.38, 0.107, 0, 0, 'pointed'), 0.008));
          w.use('metal', gold)
            .block(0, 0, 0.018, 0.007, 0.098, 0.006)
            .use('stone', ivory)
            .block(0, -0.022, 0.014, r * 0.62, 0.018, 0.025);
          if (h > 1.3) w.use('stone', ivory).block(0, -0.35, 0, 0.021, 0.28, 0.018);
        }),
      );
      if (r > 0.12) {
        k.use('metal', gold).round(x, h - 0.31, z, r * 1.06, r * 1.02, 0.024, 16);
        around(12, (a, b) =>
          k.use('lamp', '#ffd59e').ball(x + a * r * 1.17, h - 0.036, z + b * r * 1.17, 0.011, 0.014, 0.011, 5),
        );
      }
      const tip = h + r * (bulb ? 2.45 : low ? 3 : 4);
      k.use('tile', tile).lathe(
        x,
        z,
        bulb
          ? [
              [r, h],
              [r * 1.35, h + r * 0.82],
              [r * 1.19, h + r * 1.4],
              [0.012, tip],
            ]
          : [
              [r * 1.32, h],
              [r * 0.8, h + r],
              [0.012, tip],
            ],
        16,
      );
      k.use('metal', gold)
        .round(x, h, z, r * 1.31, r * 1.31, 0.027, 16)
        .round(x, tip, z, 0.005, 0.018, 0.17, 6)
        .ball(x, tip, z, 0.035);
      if (h > 1.4) flag(k, x, tip, z, 0.32, '#d1495f');
      if (!bulb && r > 0.12)
        around(8, (a, b) => {
          k.use('metal', gold).tube(
            [
              vec(x + a * r * 1.32, h + 0.02, z + b * r * 1.32),
              vec(x + a * r * 0.81, h + r, z + b * r * 0.81),
              vec(x, tip + 0.01, z),
            ],
            0.006,
            4,
          );
        });
    };

    const width = broad ? 1.91 : low ? 1.66 : 1.46;
    const hall = low ? 0.76 : broad ? 1.35 : 1.1;
    k.at(0, 0.15, -0.49, 0, 1, (c) => {
      c.use('stone', stone)
        .slab(box(0, 0, width, 0.55), 0.72, [arch(0.36, 0.49, 0, 0.004, 'pointed')])
        .use('stone', wall)
        .block(0, 0.55, -0.08, width * 0.69, hall - 0.55, 0.52)
        .use('tile', roof)
        .hip(0, hall, -0.08, width * 0.75, 0.32, 0.62);
      for (let i = -6; i <= 6; i++) c.use('stone', ivory).block((i * width) / 13, 0.55, 0.33, 0.06, 0.075, 0.065);
      for (const s of sides)
        for (let i = 1; i <= 3; i++) {
          c.use('glass', '#514d76').block(s * i * 0.115, 0.605, 0.186, 0.053, hall - 0.64, 0.018);
        }
      for (const side of sides) {
        for (let j = 0; j < 3; j++) {
          const x = side * (0.27 + j * 0.11);
          c.use('wood', '#47324d').at(x, 0.19, 0.364, 0, 1, (p) => p.slab(arch(0.062, 0.22, 0, 0, 'pointed'), 0.012));
          c.use('lamp', '#f6ad6e').block(x, 0.21, 0.372, 0.025, 0.14, 0.008);
        }
        c.use('stone', ivory)
          .block(side * 0.234, 0, 0.373, 0.042, 0.52, 0.067)
          .use('metal', gold)
          .hip(side * 0.234, 0.52, 0.373, 0.069, 0.146, 0.082);
      }
      // Projecting clock gable and gilt edging on the entrance arch.
      c.use('stone', wall)
        .block(0, 0.55, 0.285, 0.31, 0.31, 0.16)
        .use('tile', roof)
        .gable(0, 0.86, 0.285, 0.37, 0.22, 0.24, wall);
      const rim = arch(0.39, 0.51, 0, 0.008, 'pointed');
      c.use('metal', gold).tube(
        rim.map(([x, y]) => vec(x, y, 0.37)),
        0.015,
      );
      c.use('metal', gold)
        .ball(0, 0.7, 0.374, 0.107, 0.107, 0.03)
        .use('plain', ivory)
        .ball(0, 0.7, 0.395, 0.08, 0.08, 0.018)
        .use('plain', '#3e4162')
        .block(0, 0.7, 0.415, 0.012, 0.063, 0.01)
        .block(0.02, 0.7, 0.415, 0.045, 0.012, 0.01);
    });
    for (const s of sides) {
      turret(s * width * 0.45, -0.15, low ? 0.78 : broad ? 1.23 : 0.96, 0.152, crowns && s < 0 ? gold : roof, crowns && s < 0);
      turret(s * width * 0.34, -0.86, low ? 0.9 : (broad ? 1.74 : 1.39) + s * 0.09, 0.145, crowns ? '#739996' : roof, crowns);
      turret(s * 0.29, -0.24, hall + 0.23, 0.084, french ? gold : roof);
      if (broad || crowns) turret(s * 0.94, -0.64, 1.04 - s * 0.12, 0.112, crowns ? '#bd6a94' : blue, crowns);
      if (broad) turret(s * 0.31, -0.64, 1.88, 0.113, '#507dae');
    }
    turret(french ? -0.19 : 0, -0.62, low ? 1.21 : broad ? 2.09 : 1.94, low ? 0.126 : 0.182, crowns ? gold : roof);
    if (french) {
      turret(0.29, -0.6, 1.64, 0.115);
      for (let i = 0; i < 6; i++)
        k.use('rock', '#948698').lump(-0.8 - i * 0.08, 0.12, -0.18 - i * 0.17, 0.23, 0.27 + i * 0.064, 0.24, 0.2, i, 1);
    }
    if (broad)
      for (const s of sides) {
        k.use('stone', '#eda67b')
          .block(s * 0.64, 0.15, -0.3, 0.37, 1.21, 0.36)
          .use('tile', roof)
          .hip(s * 0.64, 1.36, -0.3, 0.44, 0.41, 0.42);
        for (const dx of [-0.075, 0.075]) k.use('glass', '#5b5771').block(s * 0.64 + dx, 0.84, -0.114, 0.043, 0.31, 0.018);
      }
    if (broad) k.use('metal', gold).dome(0, 2.78, -0.62, 0.098, 0.145);

    for (const s of sides) {
      // Stepped wings, overlooking the water.
      k.at(s * 0.91, 0.106, -0.205, -0.28 * s, 1, (wing) => {
        wing.use('stone', stone).block(0, 0, 0, 0.58, 0.32, 0.23).use('stone', ivory).block(0, 0.31, 0, 0.62, 0.048, 0.27);
        for (let i = -2; i <= 2; i++) wing.use('stone', ivory).block(i * 0.125, 0.354, 0.109, 0.066, 0.061, 0.055);
      });
      turret(s * 1.17, -0.129, 0.69, 0.091, roof);
    }
    people(k, 8, 0, 0.73, 0.37, 0.77, 0.17);
    if (inPark) {
      for (const s of sides)
        for (let i = 0; i < 5; i++) {
          const a = i * 0.36;
          k.use('leaves', i % 2 ? '#71a850' : '#3f8840').lump(
            s * (0.43 + 0.64 * Math.sin(a)),
            0.127,
            0.24 - 0.46 * (1 - Math.cos(a)),
            0.172,
            0.12,
            0.13,
            0.14,
            i,
            1,
          );
        }
      return;
    }

    for (const s of sides) {
      for (let i = 0; i < 4; i++) {
        const x = s * (1.32 + 0.22 * Math.cos(i * 1.7));
        const z = 0.23 + i * 0.37;
        if (french) k.use('leaves', '#4f854b').block(x, 0.05, z, 0.23, 0.64 - i * 0.09, 0.22);
        else tree(k, x, z, 0.5 - 0.04 * i, '#639557', 0.05);
      }
      if (crowns) {
        for (let i = 0; i < 4; i++)
          k.use('leaves', '#577e51').lump(s * (0.57 + i * 0.27), 0.06, -1.28, 0.39, 0.65 + i * 0.13, 0.37, 0.11, i, 1);
      }
      const x = s * 0.79;
      k.use('leaves', '#66974b').round(x, 0.05, 0.98, 0.36, 0.38, 0.08, 24);
      around(12, (a, b, _, i) =>
        k.use('plain', i % 2 ? '#ed6379' : '#ffd375').ball(x + a * 0.26, 0.15, 0.98 + b * 0.26, 0.065, 0.05, 0.065, 6),
      );
      if (broad || park === 'orlando')
        k.use('water', water).round(x, 0.13, 0.98, 0.18, 0.18, 0.02).round(x, 0.15, 0.98, 0.01, 0.055, 0.26);
    }
    if (low)
      k.use('rock', '#a49387')
        .round(1.32, 0.05, -1, 0.09, 0.48, 1.07, 7)
        .use('rock', '#fffaf4')
        .round(1.32, 0.78, -1, 0.04, 0.237, 0.51, 7);
    if (park === 'tokyo') {
      // The glass-roofed World Bazaar frames the sightline to the castle.
      for (const s of sides) {
        k.use('brick', '#b26850').block(s * 0.57, 0.05, 1.42, 0.32, 0.46, 0.62);
        for (let j = 0; j < 3; j++)
          k.use('metal', '#406653').beam(vec(0, 0.75, 1.12 + j * 0.3), vec(s * 0.63, 0.51, 1.12 + j * 0.3), 0.028);
      }
      k.use('glass', '#a2d4da').gable(0, 0.51, 1.42, 1.28, 0.24, 0.63);
    }
    k.use('stone', ivory)
      .round(0, 0.05, 0.99, 0.61, 0.61, 0.028, 32)
      .use('brick', '#cc8c73')
      .round(0, 0.078, 0.99, 0.54, 0.54, 0.01, 32);
    for (const s of sides)
      for (const x of [0.93, 1.34]) {
        streetLamp(k, x * s, 1.32, 0.31, 0.05);
        k.at(s * x, 0.05, 1.56, 0, 0.64, shop);
      }
  };

// Pairs of recessed shop windows with striped fabric canopies.
export function shop(k: Kit, tone = '#edc19b', tile = '#935449') {
  k.use('brick', tone)
    .block(0, 0, 0, 0.62, 0.5, 0.43)
    .use('stone', ivory)
    .block(0, 0.49, 0, 0.66, 0.046, 0.47)
    .use('tile', tile)
    .hip(0, 0.53, 0, 0.67, 0.182, 0.49);
  for (const side of sides) {
    k.use('room', '#ffe1af')
      .block(side * 0.153, 0.032, 0.217, 0.237, 0.159, 0.02)
      .use('wood', '#6c5141')
      .block(side * 0.153, 0.031, 0.231, 0.012, 0.166, 0.016)
      .use('stone', ivory)
      .block(side * 0.295, 0, 0.224, 0.03, 0.5, 0.027);
    for (const x of [0.082, 0.214]) k.use('lattice', '#705550').block(side * x, 0.311, 0.222, 0.086, 0.137, 0.018);
  }
  awning(k, 0, 0.255, 0.212, 0.57, 0.122, 0.07, tile);
}

export const disneySea: Builder = (k) => {
  plot(k, soft(3.88, 3.5, 0.6), '#e0bf91');
  k.use('water', '#318da7').lid(ring(48, 1.72, 0, 0.75), 0.061, 0, 0.27);
  // The caldera of Mount Prometheus rises over the Mediterranean Harbor.
  k.use('rock', '#814b39').lathe(
    0.2,
    -0.73,
    [
      [1.06, 0.06],
      [0.62, 0.87],
      [0.29, 1.81],
      [0.19, 1.7],
      [0.12, 1.46],
    ],
    13,
  );
  around(15, (x, z, _, i) => {
    const h = 1.12 + 0.52 * Math.sin(i * 2.78);
    k.use('rock', ['#9d5639', '#6a4036', '#bd7249'][i % 3]).beam(
      vec(0.2 + x * 0.81, 0.18, -0.73 + z * 0.79),
      vec(0.2 + x * 0.29, h, -0.73 + z * 0.29),
      0.26,
    );
  });
  around(32, (x, z, _, i) => {
    const r = 0.72 + Math.sin(i * 17) * 0.12;
    k.use('rock', i % 3 ? '#af6748' : '#764534').lump(
      0.2 + x * r,
      0.42,
      -0.73 + z * r,
      0.28,
      0.36 + (i % 5) * 0.098,
      0.27,
      0.21,
      i,
      1,
    );
    if (i % 3 === 0) k.use('lamp', '#ff743f').ball(0.2 + x * 0.28, 1.77, -0.73 + z * 0.28, 0.04, 0.066, 0.041, 6);
  });
  k.use('lamp', '#ff8938').lid(ring(14, 0.19), 1.57, 0.2, -0.73);
  for (const s of sides)
    for (let j = 0; j < 5; j++) {
      const x = s * (1.46 - 0.034 * j * j);
      const z = -0.37 + j * 0.39;
      const h = 0.5 + 0.16 * Math.cos(j * 4 + s);
      k.use('windows', ['#e3ae74', '#f4d597', '#c37b61'][j % 3])
        .block(x, 0.06, z, 0.46, h, 0.41)
        .use('tile', '#a6412e')
        .hip(x, h + 0.06, z, 0.51, 0.16, 0.46);
    }
  for (const s of sides)
    for (let j = 0; j < 5; j++) {
      const x = s * (1.46 - 0.034 * j * j);
      const z = -0.37 + j * 0.39;
      for (const dx of [-0.13, 0, 0.13])
        k.at(x + dx, 0.13, z + 0.205, 0, 1, (a) => a.use('wood', '#6a4641').slab(arch(0.085, 0.18), 0.015));
    }
  k.use('stone', '#e9cb90')
    .block(0.27, 0.06, 0.21, 0.86, 0.25, 0.28)
    .round(0.49, 0.06, 0.24, 0.19, 0.19, 0.53)
    .use('metal', gold)
    .dome(0.49, 0.59, 0.24, 0.2);
  k.use('wood', '#743e29').block(-0.38, 0.07, 0.84, 0.78, 0.15, 0.22);
  for (const x of [-0.58, -0.28])
    k.use('wood', '#69412a').round(x, 0.21, 0.84, 0.01, 0.02, 0.63).use('skin', ivory).block(x, 0.38, 0.86, 0.26, 0.32, 0.025);
  k.use('stone', ivory)
    .block(-1.32, 0.56, -0.33, 0.29, 0.62, 0.28)
    .use('tile', '#49827e')
    .hip(-1.32, 1.18, -0.33, 0.34, 0.41, 0.34);
};

type Studio = 'osaka' | 'beijing' | 'singapore' | 'hollywood' | 'florida';

// The lettering follows the equator of the fountain, with a slight tilt.
function fountain(k: Kit, bronze: boolean) {
  const metal = bronze ? '#c18b4d' : '#e1bc70';
  k.use('stone', '#aba396').round(0, 0.05, 0.64, 0.81, 0.84, 0.1, 40).use('water', '#61bed0').lid(ring(40, 0.76), 0.158, 0, 0.64);
  around(22, (a, b, _, i) => {
    k.use('lamp', i % 2 ? '#78edff' : '#e7faff').ball(0.712 * a, 0.162, 0.64 + 0.712 * b, 0.027, 0.021, 0.027, 5);
    const arc = Array.from({ length: 9 }, (_, j) => {
      const t = j / 8;
      return vec(a * (0.67 - 0.38 * t), 0.163 + t * (1 - t) * 0.86, 0.64 + b * (0.67 - 0.38 * t));
    });
    k.use('water', '#b9efff').tube(arc, 0.011, 4);
  });
  around(22, (a, b) => k.use('skin', '#d3f4ff').ball(a * 0.42, 0.19, 0.64 + b * 0.42, 0.086, 0.084, 0.086, 7));
  k.at(0, 0.87, 0.64, 0, 1, (globe) => {
    globe.use('metal', bronze ? '#424848' : '#235c92').ball(0, 0, 0, 0.575, 0.575, 0.575, 32);
    // Coastlines in bands of latitude, raised a little above the ocean.
    const sphere = (lon: number, lat: number, radius: number): P3 => {
      const a = ((lon + 40) * Math.PI) / 180,
        b = (lat * Math.PI) / 180;
      return [radius * Math.sin(a) * Math.cos(b), radius * Math.sin(b), radius * Math.cos(a) * Math.cos(b)];
    };
    const land = (rows: P3[]) => {
      for (let i = 1; i < rows.length; i++) {
        const [south, l, r] = rows[i - 1],
          [north, west, east] = rows[i];
        const n = Math.ceil(Math.max(north - south, Math.abs(west - l), Math.abs(east - r)) / 8);
        globe
          .use('metal', metal)
          .sheet(Math.ceil(Math.max(r - l, east - west) / 8), n, (u, v) =>
            sphere(mix(mix(l, r, u), mix(west, east, u), v), mix(south, north, v), 0.586),
          );
        for (const [left, right] of [
          [l, west],
          [r, east],
        ])
          globe.use('metal', '#ad753d').tube(
            Array.from({ length: n + 1 }, (_, j) => vec(...sphere(mix(left, right, j / n), mix(south, north, j / n), 0.58))),
            0.008,
            4,
          );
      }
    };
    land([
      [8, -83, -77],
      [16, -95, -84],
      [21, -106, -86],
      [25, -113, -97],
      [30, -116, -83],
      [39, -124, -74],
      [46, -124, -63],
      [52, -130, -55],
      [59, -140, -65],
      [64, -165, -62],
      [70, -157, -81],
      [73, -116, -98],
    ]);
    land([
      [60, -46, -43],
      [70, -56, -22],
      [80, -69, -18],
      [83, -47, -31],
    ]);
    land([
      [-55, -70, -64],
      [-47, -75, -66],
      [-34, -72, -53],
      [-23, -70, -42],
      [-13, -76, -39],
      [-6, -81, -34],
      [1, -80, -51],
      [8, -77, -60],
      [12, -72, -67],
    ]);
    land([
      [-35, 18, 26],
      [-28, 15, 33],
      [-16, 12, 40],
      [-5, 11, 39],
      [3, 9, 44],
      [7, -10, 48],
      [12, -17, 51],
      [17, -16, 39],
      [31, -9, 33],
      [36, -6, 11],
    ]);
    land([
      [36, -9, 4],
      [43, -8, 39],
      [49, -5, 57],
      [53, 7, 54],
      [60, 19, 58],
      [68, 12, 44],
      [71, 25, 30],
    ]);
    land([
      [9, 103, 108],
      [20, 96, 110],
      [24, 54, 118],
      [35, 35, 121],
      [48, 38, 138],
      [56, 40, 162],
      [65, 40, 177],
      [72, 60, 141],
      [77, 95, 105],
    ]);
    land([
      [7, 76, 78],
      [23, 68, 90],
      [26, 69, 88],
    ]);
    land([
      [-39, 142, 148],
      [-32, 116, 152],
      [-21, 113, 150],
      [-12, 129, 142],
    ]);
    land([
      [31, 130, 133],
      [37, 136, 141],
      [44, 141, 145],
    ]);
    for (let i = -60; i <= 60; i += 30)
      globe.use('metal', '#6b96ae').tube(
        Array.from({ length: 60 }, (_, j) => vec(...sphere(j * 6, i, 0.576))),
        0.0024,
        4,
        true,
      );
    for (let i = 0; i < 360; i += 30)
      globe.use('metal', '#6b96ae').tube(
        Array.from({ length: 31 }, (_, j) => vec(...sphere(i, j * 6 - 90, 0.576))),
        0.0024,
        4,
      );
    globe.lean(0, 0, 0, [0, 0, 0.16], 1, (g) => {
      // Extruded letters with a thin bronze return, each tangent to the globe.
      const letters: [number, number][][][] = [
        [
          [
            [0, 5],
            [0, 1],
            [0.8, 0],
            [3.2, 0],
            [4, 1],
            [4, 5],
          ],
        ],
        [
          [
            [0, 0],
            [0, 5],
            [4, 0],
            [4, 5],
          ],
        ],
        [
          [
            [0.6, 5],
            [3.4, 5],
          ],
          [
            [2, 0],
            [2, 5],
          ],
          [
            [0.6, 0],
            [3.4, 0],
          ],
        ],
        [
          [
            [0, 5],
            [2, 0],
            [4, 5],
          ],
        ],
        [
          [
            [4, 5],
            [0, 5],
            [0, 0],
            [4, 0],
          ],
          [
            [0, 2.5],
            [3.4, 2.5],
          ],
        ],
        [
          [
            [0, 0],
            [0, 5],
            [3.1, 5],
            [4, 4.2],
            [4, 3.3],
            [3.1, 2.5],
            [0, 2.5],
          ],
          [
            [2, 2.5],
            [4, 0],
          ],
        ],
        [
          [
            [4, 4.6],
            [3.3, 5],
            [0.8, 5],
            [0, 4.2],
            [0, 3.4],
            [0.8, 2.65],
            [3.2, 2.35],
            [4, 1.6],
            [4, 0.8],
            [3.2, 0],
            [0.7, 0],
            [0, 0.5],
          ],
        ],
        [
          [
            [0, 0],
            [2, 5],
            [4, 0],
          ],
          [
            [0.76, 1.74],
            [3.24, 1.74],
          ],
        ],
        [
          [
            [0, 5],
            [0, 0],
            [4, 0],
          ],
        ],
      ];
      letters.forEach((letter, i) =>
        g.at(0, 0, 0, (i - 4) * 0.255, 1, (glyph) => {
          for (const line of letter)
            for (const z of [0.635, 0.662]) {
              const along = line.map(([x, y]) => vec((x - 2) * 0.027, (y - 2.5) * 0.034, z));
              glyph.use(z < 0.64 ? 'metal' : 'skin', z < 0.64 ? '#a47435' : ivory);
              for (let n = 1; n < along.length; n++) glyph.beam(along[n - 1], along[n], 0.034);
              for (const point of along) glyph.block(point.x, point.y - 0.016, point.z, 0.032, 0.032, 0.032);
            }
        }),
      );
    });
  });
}

export const studios =
  (park: Studio, inPark = false): Builder =>
  (k) => {
    const japan = park === 'osaka';
    const china = park === 'beijing';
    const tropical = park === 'singapore';
    const west = park === 'hollywood';
    plot(k, soft(3.94, 3.58, 0.48), '#d3bbab', 0.05, 'stone');
    if (inPark)
      k.use('stone', '#bc9266').stack([
        [soft(3.94, 3.58, 0.48), -0.44],
        [soft(3.94, 3.58, 0.48), -0.12],
      ]);
    fountain(k, west);
    if (!inPark && (japan || tropical)) {
      // Hollywood Dream above the plaza, or the two interlaced tracks at Sentosa.
      for (const side of tropical ? sides : [1]) {
        const rail = Array.from({ length: 46 }, (_, i) => {
          const t = i / 45;
          const x = -1.8 + 3.6 * t;
          const y = tropical ? 1.48 + side * 0.59 * Math.sin(t * 9) : 1.16 + 0.89 * Math.pow(Math.sin(t * 5.4), 4);
          const z = -1.31 + side * 0.23 * Math.cos(t * 9);
          if (i % 4 === 0) k.use('metal', '#ebedef').beam(vec(x, 0.05, z), vec(x, y, z), 0.034);
          return vec(x, y, z);
        });
        // Each end dives behind the gate and returns along the back of the lot.
        const first = rail[0],
          last = rail[rail.length - 1];
        rail.push(
          vec(1.83, last.y * 0.64, -1.35),
          vec(1.67, 0.39, -1.51),
          vec(1.4, 0.23, -1.58),
          vec(-1.4, 0.23, -1.58),
          vec(-1.67, 0.39, -1.51),
          vec(-1.83, first.y * 0.64, -1.35),
          first,
        );
        k.use('metal', japan ? '#d8b354' : side > 0 ? '#ce293c' : '#2463b5').tube(rail, 0.042, 7);
      }
    }
    if (!inPark && china) {
      // The layered sandstone peaks of the Jurassic landscape.
      for (let i = 0; i < 7; i++) {
        const h = 1.2 + 0.86 * Math.sin(i * 0.55);
        k.use('rock', '#967458')
          .round((i - 3) * 0.37, 0.05, -1.24, 0.124, 0.36, h, 7)
          .use('leaves', '#758755')
          .dome((i - 3) * 0.37, h, -1.24, 0.16, 0.13);
      }
    }
    if (west) {
      for (const s of sides)
        for (let j = 0; j < 3; j++)
          k.use('stone', '#d7b485').block(s * (1.36 - 0.22 * j), 0.05, -0.73, 0.22, 1.06 + 0.16 * j, 0.45);
      k.use('metal', '#373532').block(0, 1.21, -0.72, 1.86, 0.27, 0.36);
    } else {
      const height = park === 'florida' ? 1.64 : 1.1;
      k.at(0, 0.05, -0.71, 0, 1, (gate) => {
        gate
          .use('stone', tropical ? '#d7a361' : '#f2d5aa')
          .slab(box(0, 0, 2.8, height), 0.39, [
            arch(1.08, height - 0.17, 0, 0.003),
            ...sides.map((s) => arch(0.41, 0.68, s * 0.99, 0.003)),
          ]);
        gate.use('stone', ivory).block(0, height, 0, 2.9, 0.067, 0.46);
        for (const s of sides)
          for (const n of [0.66, 1.32]) {
            gate.use('stone', '#cf995f').block(s * n, 0, 0, 0.17, height + 0.14, 0.51);
            gate.use('tile', '#b45334').hip(s * n, height + 0.14, 0, 0.25, 0.14, 0.56);
          }
      });
    }
    for (const s of sides) {
      for (let n = 0; n < 3; n++) {
        const z = -0.06 + n * 0.48;
        k.at(s * 1.58, 0.05, z, (-s * Math.PI) / 2, 0.77, (h) => shop(h, '#ecc88d', '#aa4934'));
        streetLamp(k, 1.24 * s, z, 0.41, 0.05);
      }
      for (const x of [0.67, 1.33]) {
        k.use('stone', ivory)
          .block(x * s, 0.184, -0.449, 0.199, 0.053, 0.081)
          .use('lamp', '#ffca83')
          .block(x * s, 0.34, -0.442, 0.048, 0.495, 0.039);
      }
    }
    for (let i = -16; i <= 16; i++)
      k.use('lamp', '#ffcb81').ball(i * 0.079, west ? 1.49 : park === 'florida' ? 1.71 : 1.17, -0.468, 0.016, 0.016, 0.016, 6);
    // A silver star medallion over the studio entrance.
    const crestY = west ? 1.35 : park === 'florida' ? 1.61 : 1.065;
    k.at(0, crestY, -0.49, 0, 1, (crest) => {
      crest
        .use('metal', '#35445b')
        .block(0, -0.083, 0, 0.93, 0.166, 0.055)
        .use('metal', gold)
        .ball(0, 0, 0.032, 0.14, 0.14, 0.032);
      crest.use('metal', ivory).at(0, 0, 0.072, 0, 1, (star) =>
        star.slab(
          ring(10, 0.116, Math.PI / 2).map(([x, y], i) => (i % 2 ? [x * 0.45, y * 0.45] : [x, y])),
          0.011,
        ),
      );
      for (const s of sides)
        for (let j = 0; j < 2; j++) crest.use('metal', gold).block(s * 0.29, j * 0.049 - 0.032, 0.03, 0.26, 0.018, 0.016);
    });
    if (japan || china) {
      const rise = japan ? 0.36 : 0.58;
      for (let i = 0; i < 4; i++) {
        const z = -0.98 + i * 0.235;
        const arc = Array.from({ length: 27 }, (_, j) => {
          const x = j / 13 - 1;
          return vec(x * 1.61, 1.28 + rise * (1 - x * x), z);
        });
        k.use('metal', '#d6e5e6').tube(arc, 0.034);
        if (i < 3)
          k.use('glass', china ? '#52a8b5' : '#b8d3db').sheet(
            26,
            1,
            (u, v) => [((2 * u - 1) * 3.22) / 2, 1.28 + rise * 4 * u * (1 - u), z + v * 0.235],
            undefined,
            true,
          );
      }
      for (const s of sides) k.use('metal', ivory).block(s * 1.6, 0.05, -0.63, 0.08, 1.24, 0.77);
    }
    for (const s of sides)
      for (const z of [0.04, 0.95]) {
        if (china) tree(k, 1.84 * s, z, 0.76, '#478158', 0.05);
        else palm(k, s * 1.84, z, west || tropical ? 1.37 : 0.92, 0.05);
      }
    people(k, 14, 0, 1.56, 2.44, 0.22, 0.05);
  };
