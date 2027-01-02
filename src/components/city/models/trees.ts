import { around, mix, vec, type Builder, type Kit, type P3 } from '../kit';
import { randomFrom } from '../random';

// Near trees are one unit high, like their distant counterparts in small.ts.
// Each species shares a mesh. Branch angles and leaf colours are reproducible.
const bark = '#816049';
const spiral = 2.399963;

// Thin leaves with their own front and underside. These use the same gusts,
// backlighting and shadow pass as the rest of the painted foliage.
function blade(k: Kit, a: P3, b: P3, angle: number, width: number) {
  const dx = Math.sin(angle) * width, dz = -Math.cos(angle) * width;
  const x = mix(a[0], b[0], 0.46), y = mix(a[1], b[1], 0.46), z = mix(a[2], b[2], 0.46);
  const side: P3 = [x + dx, y + width * 0.36, z + dz];
  const other: P3 = [x - dx, y - width * 0.36, z - dz];
  k.face([a, side, b, other]).face([a, other, b, side]);
}

function roots(k: Kit) {
  around(6, (x, z, _, i) => {
    const length = 0.073 + (i % 3) * 0.014;
    k.use('thatch', i % 2 ? bark : '#73533b').tube(
      [vec(0, 0.105, 0), vec(x * 0.04, 0.021, z * 0.04), vec(x * length, -0.007, z * length)],
      t => 0.023 - t * 0.02, 5);
  });
}

function branching(seed: number, tones: string[], flat = false): Builder {
  return (k) => {
    const random = randomFrom(seed);
    const bend = random() * 0.065 - 0.032;
    const trunk = (y: number) => vec(bend * Math.sin(y * 8), y, 0.025 * Math.sin(y * 10));
    roots(k);
    k.use('thatch', bark).tube([vec(0, -0.04, 0), trunk(0.06), trunk(0.23), trunk(0.37), trunk(0.55), trunk(flat ? 0.59 : 0.76)],
      t => 0.046 * (1 - t) + 0.006, 9);
    // Each fork carries a dense, shaded core surrounded by sprays of leaves.
    // Using a spiral keeps the sprays separated even from directly overhead.
    function crown([x, y, z]: P3, r: number, high: number) {
      k.use('leaves', tones[1]).lump(x, y, z, r, high, r * 0.95, 0.4, random() * 30, 0);
      for (let j = 0; j < 28; j++) {
        const up = j / 14 - 0.96;
        const angle = j * spiral + y * 17;
        const reach = Math.sqrt(1 - up * up) * (0.67 + 0.25 * random());
        const ox = x + Math.cos(angle) * r * reach, oz = z + Math.sin(angle) * r * reach;
        const oy = y + up * high * 0.76;
        const out = r * (0.34 + random() * 0.36);
        const tilt = (random() - 0.56 + up * 0.91) * high * 0.68;
        const a = angle + random() - 0.5;
        const tone = Math.floor(Math.max(0, Math.min(4, random() * 3.3 + up * 1.24 + y - 0.16)));
        k.use('leaves', tones[tone]);
        blade(k, [ox, oy, oz], [ox + out * Math.cos(a), oy + tilt, oz + out * Math.sin(a)], a, r * 0.215);
      }
    }
    for (let i = 0; i < 10; i++) {
      const a = i * spiral + seed;
      const height = flat ? 0.58 + random() * 0.13 : 0.5 + i * 0.043 + random() * 0.052;
      const spread = (flat ? 0.3 - i * 0.025 : 0.22 - i * 0.017) * (0.87 + 0.31 * random());
      const start = trunk(flat ? 0.31 + i * 0.035 : height - 0.21);
      const end = vec(Math.cos(a) * spread, height, Math.sin(a) * spread);
      const elbow = start.clone().lerp(end, 0.53);
      elbow.y -= 0.034;
      const tip = vec(end.x - Math.sin(a) * 0.115, height - 0.046, end.z + Math.cos(a) * 0.115);
      k.use('thatch', bark).tube([start, elbow, end], t => mix(0.021 - 0.0008 * i, 0.006, t), 5)
        .tube([elbow, tip], t => mix(0.011, 0.003, t), 4);
      const radius = 0.105 + random() * 0.04;
      crown(end.toArray(), radius, flat ? 0.06 : 0.102);
      crown(tip.toArray(), radius * 0.69, flat ? 0.05 : 0.074);
    }
  };
}

function evergreen(narrow: boolean): Builder {
  return k => {
    roots(k);
    k.use('thatch', bark).round(0, -0.03, 0, 0.006, 0.043, 1, 8);
    const shades = ['#2b5845', '#376349', '#49754f', '#5f885e', '#799960'];
    for (let i = 0; i < 10; i++) {
      const base = 0.09 + i * 0.088;
      const reach = narrow ? 0.105 * Math.sin(0.75 + i * 0.22) : 0.26 - i * 0.021;
      around(8, (x, z, a, j) => {
        const extent = reach * (0.89 + Math.sin(i + j * 5) * 0.11);
        const h = base + (j % 3) * 0.013;
        const end: P3 = [x * extent, h + (narrow ? 0.117 : 0), z * extent];
        const left: P3 = [(x - z * 0.46) * extent * 0.61, h, (z + x * 0.46) * extent * 0.61];
        const right: P3 = [(x + z * 0.46) * extent * 0.61, h, (z - x * 0.46) * extent * 0.61];
        const top: P3 = [0, h + 0.158, 0];
        k.use('leaves', shades[(j + i) % 3 + (i > 5 ? 1 : 0)]).face([left, end, top]).face([top, end, right]).face([right, end, left]);
        for (const s of [-1, 1]) {
          const angle = a + s * 0.26;
          k.use('leaves', shades[2 + (i + j) % 3]);
          blade(k, [x * extent * 0.3, h + 0.084, z * extent * 0.3],
            [extent * Math.cos(angle), end[1] + 0.036, extent * Math.sin(angle)], angle, extent * 0.16);
        }
      }, i * spiral);
    }
  };
}

const palm: Builder = k => {
  const stem = (t: number) => vec(t * t * 0.08, t * 0.77 - 0.03, t * 0.03);
  const tip = stem(1);
  k.use('thatch', '#a47950').tube([stem(0), stem(0.4), stem(0.75), tip], t => 0.04 - t * 0.018, 8);
  for (let i = 1; i < 16; i++) {
    const t = i / 16, r = 0.042 - 0.018 * t;
    const { x, y, z } = stem(t);
    k.use('thatch', '#775138').round(x, y, z, r + 0.003, r, 0.01, 7);
  }
  around(13, (x, z, a, i) => {
    const low = i % 2 === 0;
    const length = low ? 0.42 : 0.31;
    const at = (t: number) => vec(tip.x + x * t * length, tip.y + 0.55 * t - (low ? 0.72 : 0.43) * t * t, tip.z + z * t * length);
    k.use('leaves', '#7f9844').tube([tip, at(0.33), at(0.66), at(1)], t => 0.01 - t * 0.008, 3);
    for (let j = 1; j <= 10; j++) for (const side of [-1, 1]) {
      const t = j / 12, wide = Math.sin(t * Math.PI) * 0.09;
      const end = at(t + 0.16);
      end.y -= wide * 0.63;
      k.use('leaves', low ? ['#477a4a', '#568547'][j % 2] : ['#8fab4e', '#709c46'][j % 2]);
      blade(k, at(t).toArray(), [end.x + z * side * wide, end.y, end.z - x * side * wide], a - side * 0.86, 0.018);
    }
  });
};

export const trees = {
  oak: branching(37815, ['#396b4a', '#528445', '#6a984b', '#85aa47', '#abd063']),
  lime: branching(85992, ['#446b38', '#789446', '#8aa950', '#a3bf56', '#bfd872']),
  cherry: branching(21478, ['#a95e76', '#d48b9e', '#eda9b8', '#ffccd6', '#fff1e3']),
  autumn: branching(72423, ['#96572c', '#b97228', '#d78a2e', '#efa336', '#ffd161']),
  thorn: branching(21382, ['#59663b', '#859046', '#9aab50', '#abb74c', '#bed466'], true),
  fir: evergreen(false),
  cypress: evergreen(true),
  palm,
};
