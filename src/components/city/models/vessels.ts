import { mix, soft, vec, type Builder, type Kit, type P2 } from '../kit';
import { flag } from './parts';

// +X points to the bow, Y = 0 is the waterline. Only 'plain' takes the
// fleet's instance colour. The fittings are a second batch for close views.
const sides = [-1, 1];
const white = '#fffbeb', navy = '#19344a', steel = '#bccbd0', brass = '#e1aa56', rubber = '#21232a';
const paint = '#ffffff';

// Ship lines from stern to stem. Keep the same stations at each height so
// the plating follows the flare of the bow and the tumblehome at the stern.
const lines = (stations: P2[], length = 1, beam = 1): P2[] => {
  const port = stations.map(([x, z]): P2 => [x * length, -z * beam]);
  return [...port, ...port.slice().reverse().map(([x, z]): P2 => [x, -z])];
};
const passenger: P2[] = [[-0.414, 0.077], [-0.39, 0.109], [-0.34, 0.121], [0.214, 0.121], [0.32, 0.108], [0.409, 0.066], [0.484, 0.005]];
const freight: P2[] = [[-0.497, 0.067], [-0.469, 0.098], [0.369, 0.098], [0.445, 0.082], [0.5, 0.036]];
const tender: P2[] = [[-0.401, 0.073], [-0.348, 0.103], [-0.18, 0.127], [0.128, 0.128], [0.28, 0.109], [0.409, 0.069], [0.492, 0.005]];

// Wrap the cabin in a continuous windscreen. Give the glass shader whole
// panes at boat scale, even on narrow wheelhouse windows.
function cabin(k: Kit, x: number, y: number, length: number, width: number, high: number, panes: number) {
  const base = soft(length, width, width * 0.15, 1);
  const top = soft(length + 0.012, width + 0.006, width * 0.16, 1);
  const sill = y + high * 0.41;
  k.use('skin', white).stack([[base, y], [base, sill]], x, 0, false, true);
  k.use('glass', '#284e66');
  for (let i = 0; i < base.length; i++) {
    const j = (i + 1) % base.length;
    const count = i % 2 === 0 ? 1 : i % 4 === 1 ? panes : 3;
    const at = (n: number, axis: 0 | 1, t: number) => mix(base[n][axis], top[n][axis], t);
    k.sheet(1, 1, (s, t) => [
      x + mix(at(j, 0, t), at(i, 0, t), s), mix(sill, y + high, t), mix(at(j, 1, t), at(i, 1, t), s),
    ], (s, t) => [(i + s * count) * 0.1, t * 0.13]);
  }
}

function rails(k: Kit, path: P2[], deck: number, height: number) {
  for (const [x, z] of path) k.use('skin', white).block(x, deck, z, 0.004, height, 0.004);
  for (const level of [0.48, 1]) {
    const y = deck + height * level;
    k.use(level === 1 ? 'wood' : 'metal', level === 1 ? '#a56139' : steel)
      .tube(path.map(([x, z]) => vec(x, y, z)), level === 1 ? 0.003 : 0.0015, 5);
  }
}

function lifebuoy(k: Kit, x: number, y: number, z: number) {
  k.use('skin', '#fe5124').hoop(x, y, z, 0.017, 0.0057, 1, 16);
  k.use('skin', white);
  for (const s of sides) {
    k.block(x, y + s * 0.017 - 0.006, z, 0.008, 0.012, 0.012);
    k.block(x + s * 0.017, y - 0.004, z, 0.012, 0.008, 0.012);
  }
}

function lights(k: Kit, x: number, y: number, z: number) {
  for (const s of sides) {
    k.use('skin', navy).block(x, y, s * z, 0.026, 0.005, 0.015);
    k.use('lamp', s === 1 ? '#48ef9d' : '#ff3d27').block(x, y + 0.005, s * z, 0.016, 0.009, 0.012);
  }
}

function radar(k: Kit, x: number, deck: number) {
  k.use('skin', white).round(x, deck, 0, 0.004, 0.008, 0.068, 6)
    .block(x, deck + 0.042, 0, 0.01, 0.005, 0.082);
  k.use('metal', steel).round(x, deck + 0.068, 0, 0.002, 0.002, 0.031, 5);
  k.use('lamp', '#ffedd3').round(x, deck + 0.095, 0, 0.005, 0.005, 0.009, 6);
  k.use('skin', white).round(x + 0.033, deck, 0, 0.01, 0.012, 0.02, 6)
    .block(x + 0.033, deck + 0.02, 0, 0.012, 0.009, 0.065, 0.42);
}

/** Two-deck river ferry, with an open promenade aft of the bridge. */
export const ferry: Builder = (k) => {
  const rim = lines(passenger);
  k.use('skin', '#b23b32').stack([[lines(passenger, 0.87, 0.81), -0.054], [lines(passenger, 0.94, 0.95), 0.012]], 0, 0, false, true);
  k.use('plain', paint).stack([[lines(passenger, 0.94, 0.95), 0.012], [rim, 0.061]], 0, 0, false, true);
  k.use('skin', white).stack([[rim, 0.061], [rim, 0.087]], 0, 0, false, true);
  k.use('wood', '#dbad73').lid(rim, 0.087);
  cabin(k, -0.021, 0.087, 0.55, 0.19, 0.087, 10);
  k.use('skin', white).stack([[soft(0.686, 0.226, 0.035, 2), 0.174], [soft(0.7, 0.23, 0.036, 2), 0.189]], -0.036);
  k.use('wood', '#daab70').lid(soft(0.674, 0.21, 0.03, 2), 0.19, -0.036);
  cabin(k, 0.114, 0.19, 0.262, 0.16, 0.077, 5);
  k.use('plain', paint).stack([[soft(0.303, 0.187, 0.025, 1), 0.267], [soft(0.294, 0.18, 0.025, 1), 0.278]], 0.114);
  k.use('skin', white).lid(soft(0.276, 0.162, 0.02, 1), 0.279, 0.114);
  k.use('plain', paint).round(-0.126, 0.19, 0, 0.029, 0.034, 0.101, 10);
  k.use('skin', navy).round(-0.126, 0.291, 0, 0.031, 0.031, 0.018, 10);
  lights(k, 0.219, 0.278, 0.074);
};

export const ferryDetails: Builder = (k) => {
  k.use('skin', navy).stack([[lines(passenger, 1.003, 1.017), 0.06], [lines(passenger, 1.003, 1.017), 0.069]], 0, 0, false, true);
  k.use('metal', brass).round(-0.126, 0.273, 0, 0.031, 0.032, 0.01, 10);
  k.use('skin', rubber).round(-0.126, 0.309, 0, 0.023, 0.023, 0.002, 10);
  for (const s of sides) {
    // Portholes with brass rims, outboard life rings and boarding doors.
    for (let i = 0; i < 8; i++) {
      const x = -0.276 + i * 0.067;
      k.lean(x, 0.039, 0.117 * s, [s * Math.PI / 2, 0, 0], 1, (p) => {
        p.use('metal', brass).round(0, 0, 0, 0.011, 0.011, 0.005, 8);
        p.use('skin', navy).round(0, 0.005, 0, 0.008, 0.008, 0.001, 8);
      });
    }
    k.use('plain', paint).block(-0.021, 0.102, s * 0.096, 0.52, 0.009, 0.004);
    for (const x of [-0.241, 0.199]) {
      k.use('skin', white).block(x, 0.088, s * 0.098, 0.047, 0.086, 0.008);
      k.use('metal', navy).block(x, 0.117, s * 0.103, 0.032, 0.046, 0.004);
      k.use('metal', brass).block(x + 0.012, 0.109, s * 0.105, 0.009, 0.004, 0.003);
    }
    for (const x of [-0.346, -0.287, -0.134, 0.02, 0.154, 0.251]) {
      k.use('skin', white).block(x, 0.087, s * 0.108, 0.008, 0.087, 0.008);
    }
    rails(k, [[-0.397, s * 0.072], [-0.373, s * 0.106], [-0.302, s * 0.114], [-0.25, s * 0.114]], 0.087, 0.034);
    rails(k, [[0.223, s * 0.114], [0.316, s * 0.099], [0.396, s * 0.062], [0.46, 0]], 0.087, 0.034);
    const path: P2[] = [[-0.372, 0], [-0.372, s * 0.071]];
    for (let i = 0; i < 10; i++) path.push([-0.34 + i * 0.068, s * 0.103]);
    rails(k, path.concat([[0.298, s * 0.07], [0.298, 0]]), 0.19, 0.04);
    lifebuoy(k, -0.18, 0.216, s * 0.11);
    k.use('metal', steel).block(0.102, 0.119, s * 0.104, 0.025, 0.012, 0.019);
    lifebuoy(k, 0.102, 0.126, s * 0.114);
    // Capsule liferafts with tie-down bands.
    k.lean(-0.104, 0.211, s * 0.065, [0, 0, Math.PI / 2], 1, (pod) => {
      pod.use('skin', white).lathe(0, 0, [[0.011, -0.051], [0.019, -0.041], [0.019, 0.041], [0.011, 0.051]], 8);
      for (const band of [-0.03, 0.025]) pod.use('skin', '#d95628').round(0, band, 0, 0.02, 0.02, 0.006, 8);
    });
    for (const x of [-0.323, -0.266, -0.209]) {
      k.use('wood', '#995331').block(x, 0.203, s * 0.051, 0.027, 0.008, 0.074)
        .block(x - 0.013, 0.19, s * 0.051, 0.006, 0.036, 0.074);
    }
    k.use('lamp', '#ffe1a0').block(-0.035, 0.178, s * 0.115, 0.613, 0.005, 0.004);
    k.use('metal', steel).block(0.163, 0.279, s * 0.045, 0.056, 0.011, 0.046);
    for (let i = 0; i < 4; i++) k.use('skin', navy).block(0.148 + 0.01 * i, 0.29, s * 0.045, 0.005, 0.002, 0.037);
    k.use('metal', navy).round(0.342, 0.087, s * 0.045, 0.008, 0.009, 0.021, 6)
      .round(0.342, 0.108, s * 0.045, 0.012, 0.012, 0.005, 8);
    k.use('wood', '#c89a67').cable(vec(0.342, 0.103, s * 0.045), vec(0.371, 0.095, s * 0.011), 0.007, 0.002, 4);
  }
  rails(k, [[-0.397, -0.072], [-0.397, 0], [-0.397, 0.072]], 0.087, 0.034);
  k.use('metal', navy).block(0.371, 0.087, 0, 0.042, 0.009, 0.04);
  k.use('metal', steel).round(0.371, 0.096, 0, 0.014, 0.014, 0.014, 10);
  k.use('metal', brass).round(0.371, 0.11, 0, 0.017, 0.017, 0.005, 10);
  radar(k, 0.05, 0.279);
  k.at(-0.369, 0.19, 0, 0, [0.45, 1, 0.45], (p) => flag(p, 0, 0, 0, 0.105, '#e54432'));
};

const cargo = [
  ['#267b86', '#e5a430', '#bf5136'],
  ['#cd5e3f', '#315980', '#e4b14f'],
];
const containers = (k: Kit, close: boolean) => {
  for (let row = 0; row < 2; row++) for (let i = 0; i < 3; i++) {
    const side = row * 2 - 1;
    const x = -0.146 + i * 0.194, z = side * 0.039;
    const colour = cargo[row][i];
    if (!close) {
      k.use('skin', colour).block(x, 0.059, z, 0.189, 0.077, 0.073);
      continue;
    }
    // Corrugated steel ribs along the roof and exposed wall. The end doors
    // face the forecastle, with a pair of locking rods on each.
    const rib = (u: number) => u === 0 || u === 1 ? 0 : 0.002;
    for (let j = -7; j <= 7; j++) {
      const px = x + j * 0.012;
      k.use('skin', colour)
        .sheet(3, 1, (u, v) => [px + (u - 0.5) * 0.008, 0.136 + rib(u), z + (0.5 - v) * 0.065])
        .sheet(3, 1, (u, v) => [px + side * (u - 0.5) * 0.008, 0.065 + v * 0.065, z + side * (0.0365 + rib(u))]);
    }
    k.use('skin', white).block(x - 0.063, 0.112, z + side * 0.039, 0.044, 0.014, 0.002);
    k.use('skin', navy).block(x - 0.065, 0.117, z + side * 0.041, 0.028, 0.004, 0.001);
    if (i === 2) {
      k.use('skin', navy).block(x + 0.095, 0.06, z, 0.002, 0.074, 0.003);
      for (const dz of [-0.025, -0.008, 0.008, 0.025]) k.use('metal', steel).block(x + 0.096, 0.063, z + dz, 0.004, 0.07, 0.003);
    }
  }
};

/** A shallow-draught cargo vessel. The raised wheelhouse sees over the hold. */
export const barge: Builder = (k) => {
  const rim = lines(freight);
  k.use('plain', paint).stack([[lines(freight, 0.91, 0.84), -0.056], [rim, 0.039]], 0, 0, false, true);
  k.use('skin', rubber).stack([[rim, 0.039], [rim, 0.052]], 0, 0, false, true);
  k.use('metal', '#73848a').lid(rim, 0.052);
  k.use('skin', navy).block(0.048, 0.052, 0, 0.594, 0.007, 0.166);
  containers(k, false);
  k.use('skin', '#eee2cc').block(-0.364, 0.052, 0, 0.161, 0.076, 0.135);
  cabin(k, -0.361, 0.128, 0.132, 0.146, 0.062, 3);
  k.use('skin', '#c0442e').block(-0.361, 0.19, 0, 0.158, 0.011, 0.173);
  lights(k, -0.302, 0.201, 0.071);
};

export const bargeDetails: Builder = (k) => {
  containers(k, true);
  for (const s of sides) {
    k.use('skin', '#efa73e').block(0.049, 0.053, s * 0.087, 0.602, 0.007, 0.007);
    k.use('skin', navy).block(-0.319, 0.055, s * 0.068, 0.04, 0.064, 0.005);
    k.use('metal', steel).block(-0.319, 0.06, s * 0.071, 0.034, 0.056, 0.003);
    k.use('metal', navy).block(-0.319, 0.089, s * 0.073, 0.025, 0.021, 0.004);
    for (let j = 0; j < 5; j++) k.use('skin', navy).block(-0.405, 0.077 + j * 0.008, s * 0.069, 0.043, 0.005, 0.004);
    rails(k, [[-0.485, s * 0.063], [-0.443, s * 0.087], [-0.382, s * 0.087], [-0.31, s * 0.087], [-0.262, s * 0.087]], 0.052, 0.036);
    rails(k, [[0.36, s * 0.088], [0.437, s * 0.073], [0.489, s * 0.033]], 0.052, 0.032);
    lifebuoy(k, -0.365, 0.092, s * 0.092);
    for (const x of [-0.398, -0.201, 0.048, 0.292]) {
      for (const dx of [-0.011, 0.011]) {
        k.use('wood', '#cca274').beam(vec(x + dx, 0.054, s * 0.088), vec(x + dx, 0.044, s * 0.109), 0.004);
      }
      k.use('skin', rubber).hoop(x, 0.029, s * 0.102, 0.018, 0.007, 1, 12);
    }
    // Mooring winches and twin exhaust stacks.
    k.use('metal', navy).round(0.394, 0.052, s * 0.04, 0.016, 0.016, 0.024, 8)
      .round(-0.458, 0.052, s * 0.041, 0.011, 0.014, 0.113, 8);
    k.use('metal', brass).round(0.394, 0.073, s * 0.04, 0.019, 0.019, 0.006, 8)
      .round(-0.458, 0.141, s * 0.041, 0.013, 0.013, 0.007, 8);
  }
  radar(k, -0.385, 0.201);
  k.use('skin', white).round(0.444, 0.052, 0, 0.003, 0.005, 0.112, 6);
  k.use('lamp', '#ffe3ab').round(0.444, 0.164, 0, 0.007, 0.007, 0.013, 6);
};

const teak = '#85442c';
const posts = [-0.274, -0.107, 0.061, 0.228];
const canopy = (x: number, z: number) => 0.235 - 1.28 * z * z + 0.15 * (x + 0.022) ** 2;

/** Covered sightseeing launch with an arched canvas awning and teak seats. */
export const launch: Builder = (k) => {
  const rim = lines(tender);
  k.use('wood', teak).stack([[lines(tender, 0.84, 0.69), -0.064], [rim, 0.061]], 0, 0, false, true);
  k.use('metal', brass).stack([[rim, 0.061], [rim, 0.071]], 0, 0, false, true);
  k.use('wood', '#dea76c').lid(rim, 0.071);
  for (const x of posts) for (const s of sides) {
    const top = canopy(x, 0.097) - 0.003;
    k.use('wood', teak).block(x, 0.071, s * 0.097, 0.013, top - 0.071, 0.013);
  }
  // Both faces are visible when looking through the open sides.
  k.use('plain', paint);
  for (const back of [true, false]) k.sheet(4, 6, (u, v) => {
    const x = 0.298 - u * 0.64, z = (v - 0.5) * 0.266;
    return [x, canopy(x, z), z];
  }, undefined, back);
  for (const x of [-0.274, 0.228]) for (const s of sides) {
    k.use('lamp', '#ff8942').ball(x, 0.179, s * 0.12, 0.019, 0.027, 0.019, 6);
  }
};

export const launchDetails: Builder = (k) => {
  k.use('wood', '#603622').block(-0.024, 0.071, 0, 0.545, 0.005, 0.173);
  for (const x of [-0.27, -0.11, 0.05, 0.21]) {
    k.use('wood', '#b4713f').block(x + 0.009, 0.076, 0, 0.049, 0.027, 0.151)
      .block(x - 0.013, 0.102, 0, 0.009, 0.052, 0.155);
    k.use('skin', '#208183').block(x + 0.016, 0.103, 0, 0.05, 0.011, 0.151)
      .block(x - 0.006, 0.116, 0, 0.011, 0.03, 0.151);
  }
  for (const s of sides) {
    const edge = (y: number, scale: number) => tender.map(([x, z]) => vec(x * scale, y, s * z * scale));
    k.use('wood', teak).tube(edge(0.077, 0.991), 0.009, 6);
    k.use('skin', '#e7ac52').tube(edge(0.027, 0.946), 0.003, 5);
    k.use('wood', teak).block(-0.023, 0.092, s * 0.098, 0.52, 0.009, 0.011);
    lifebuoy(k, -0.024, 0.093, s * 0.115);
    for (const x of [-0.274, 0.228]) {
      k.use('metal', brass).round(x, 0.202, s * 0.12, 0.006, 0.013, 0.02, 6)
        .round(x, 0.148, s * 0.12, 0.01, 0.006, 0.009, 6);
      k.use('skin', '#b63625').round(x, 0.13, s * 0.12, 0.002, 0.006, 0.02, 6);
    }
    const eave = Array.from({ length: 9 }, (_, i) => {
      const x = -0.342 + 0.08 * i;
      return vec(x, canopy(x, 0.133), s * 0.133);
    });
    k.use('wood', teak).tube(eave, 0.007, 6);
    k.use('metal', brass).tube(eave.map(p => p.clone().setY(p.y - 0.007)), 0.0025, 5);
    for (const x of posts) {
      k.use('wood', teak).block(x, canopy(x, 0.097) - 0.015, s * 0.097, 0.023, 0.011, 0.02);
      k.use('metal', brass).block(x, 0.104, s * 0.097, 0.014, 0.009, 0.014);
    }
    rails(k, [[0.264, s * 0.107], [0.337, s * 0.08], [0.408, s * 0.052], [0.452, 0]], 0.071, 0.038);
  }
  for (let i = 0; i <= 4; i++) {
    const x = -0.342 + 0.16 * i;
    k.use('skin', white).tube(Array.from({ length: 7 }, (_, j) => {
      const z = (j - 3) * 0.266 / 6;
      return vec(x, canopy(x, z), z);
    }), 0.005, 6);
  }
  k.use('wood', teak).block(0.291, 0.071, 0, 0.051, 0.067, 0.091);
  k.use('metal', navy).block(0.291, 0.138, 0, 0.046, 0.007, 0.084)
    .block(0.264, 0.128, 0, 0.018, 0.008, 0.008);
  for (const z of [-0.022, 0, 0.022]) {
    k.use('metal', brass).round(0.291, 0.145, z, 0.01, 0.01, 0.003, 8);
    k.use('skin', white).round(0.291, 0.148, z, 0.007, 0.007, 0.001, 8);
  }
  k.lean(0.26, 0.132, 0, [0, -Math.PI / 2, 0], 1, (wheel) => {
    wheel.use('metal', brass).hoop(0, 0, 0, 0.021, 0.003, 1, 12)
      .block(0, -0.002, 0, 0.041, 0.004, 0.004).block(0, -0.021, 0, 0.004, 0.042, 0.004);
  });
  lights(k, 0.341, 0.071, 0.049);
};
