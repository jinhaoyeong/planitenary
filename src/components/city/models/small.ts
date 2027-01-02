import { around, soft, vec, type Builder, type Kit, type P2 } from '../kit';
import { trees } from './trees';
import type { Region } from './regions';

/** Small things there are many of: trees, cars, trains and boats. */

/* ---------- Trees, one step tall ---------- */

type Sapling = { far: Builder; close: Builder };
const pair = (close: Builder, far: Builder): Sapling => ({ close, far });

const trunk = (k: Kit, h: number, tone = '#7d6048') => k.use('thatch', tone).round(0, -0.05, 0, 0.026, 0.045, h, 5);
const leafy = (tone: string, seed = 0, close: Builder = trees.oak) => pair(close, (k) => {
  trunk(k, 0.5);
  k.use('leaves', tone).lump(0, 0.68, 0, 0.3, 0.3, 0.29, 0.2, seed, 1).lump(0.17, 0.52, 0.08, 0.19, 0.17, 0.19, 0.12, seed + 2, 0).lump(-0.16, 0.55, -0.07, 0.19, 0.17, 0.18, 0.12, seed + 4, 0);
});
/** The same with fewer faces, for the many that are small. */
const leafyFew = (tone: string, seed = 0, close: Builder = trees.oak) => pair(close, (k) => {
  k.use('thatch', '#7d6048').round(0, -0.05, 0, 0.03, 0.05, 0.5, 3).use('leaves', tone).lump(0, 0.62, 0, 0.295, 0.36, 0.28, 0.32, seed, 0).lump(0.16, 0.5, 0.12, 0.205, 0.145, 0.21, 0.32, seed + 2, 0);
});
const firFew = (tone: string) => pair(trees.fir, (k) => {
  k.use('thatch', '#7d6048').round(0, -0.05, 0, 0.03, 0.05, 0.25, 3).use('leaves', tone);
  for (const [y, r, h] of [[0.12, 0.27, 0.56], [0.46, 0.18, 0.56]]) k.lathe(0, 0, [[r, y], [0, y + h]], 6);
});
const fir = (tone: string) => pair(trees.fir, (k) => {
  trunk(k, 0.25);
  k.use('leaves', tone);
  for (const [y, r, h] of [[0.14, 0.27, 0.4], [0.36, 0.21, 0.36], [0.58, 0.14, 0.42]]) k.lathe(0, 0, [[0.02, y + 0.03], [r, y], [r * 0.45, y + h * 0.5], [0, y + h]], 7);
});
const cypress = pair(trees.cypress, (k) => k.use('leaves', '#48694a').lathe(0, 0, [[0.03, 0], [0.1, 0.12], [0.12, 0.35], [0.08, 0.72], [0, 1.05]], 7));
const palm = pair(trees.palm, (k) => {
  const top = vec(0.08, 0.74, 0.03);
  k.use('thatch', '#a08a6a').tube([vec(0, -0.05, 0), vec(0.02, 0.36, 0), top], (t) => 0.036 - t * 0.014, 5).use('leaves', '#6d9a4c');
  around(8, (x, z, _, i) => {
    const far = 0.36 + (i % 3) * 0.05;
    const [a, b] = [vec(top.x + x * far * 0.55, top.y + 0.1, top.z + z * far * 0.55), vec(top.x + x * far, top.y - 0.12 - (i % 2) * 0.05, top.z + z * far)];
    const wide = 0.055;
    const leaf: [number, number, number][][] = [
      [[top.x, top.y, top.z], [a.x - z * wide, a.y, a.z + x * wide], [a.x + z * wide, a.y, a.z - x * wide]],
      [[a.x - z * wide, a.y, a.z + x * wide], [b.x, b.y, b.z], [a.x + z * wide, a.y, a.z - x * wide]],
    ];
    for (const face of leaf) k.face(face).face([...face].reverse());
  });
});
const thorn = pair(trees.thorn, (k) => {
  trunk(k, 0.6);
  k.use('leaves', '#8a9f52').lump(0, 0.66, 0, 0.42, 0.1, 0.4, 0.14, 1, 1).lump(0.2, 0.55, 0.1, 0.24, 0.07, 0.22, 0.12, 3, 0);
});
const BLOSSOM = leafy('#f0aebf', 5, trees.cherry);

/** The trees that grow there, and how large a share each has. */
const WOODS: Record<Region, [Sapling, number][]> = {
  japan: [[leafy('#6f9c55'), 0.42], [BLOSSOM, 0.33], [fir('#4d7252'), 0.25]],
  china: [[leafy('#6f9c55'), 0.55], [leafy('#8aa757', 7, trees.lime), 0.33], [BLOSSOM, 0.12]],
  korea: [[leafy('#7ba055'), 0.5], [fir('#4d7252'), 0.3], [BLOSSOM, 0.2]],
  tropics: [[palm, 0.45], [leafy('#5d9449'), 0.55]],
  india: [[leafy('#5d8a4d'), 0.7], [palm, 0.3]],
  desert: [[palm, 0.8], [leafy('#8a9f5c'), 0.2]],
  africa: [[thorn, 0.6], [palm, 0.15], [leafy('#7f9650'), 0.25]],
  south: [[cypress, 0.35], [leafy('#8aa35a'), 0.65]],
  north: [[leafy('#7ba055'), 0.6], [leafy('#93a94f', 7, trees.lime), 0.25], [fir('#4d7252'), 0.15]],
  snow: [[fir('#4a6f55'), 0.75], [leafy('#93a94f'), 0.25]],
  america: [[leafy('#7ba055'), 0.7], [leafy('#c08a4a', 7, trees.autumn), 0.15], [fir('#4d7252'), 0.15]],
  latin: [[palm, 0.4], [leafy('#6a9a4c'), 0.6]],
  pacific: [[leafy('#7f9f62'), 0.6], [palm, 0.25], [fir('#54785a'), 0.15]],
};
export const woodsOf = (region: Region) => WOODS[region];
/** What stands along the streets and in the yards. */
const YARDS: Partial<Record<Region, [Sapling, number][]>> & { other: [Sapling, number][] } = {
  other: [[leafyFew('#74994f'), 0.55], [leafyFew('#8aa352', 7, trees.lime), 0.33], [firFew('#4f7452'), 0.12]],
  japan: [[leafyFew('#6b9450'), 0.5], [leafyFew('#eeb0c0', 5, trees.cherry), 0.14], [firFew('#4b6f50'), 0.36]],
  china: [[leafyFew('#6a9450'), 0.6], [leafyFew('#87a354', 7, trees.lime), 0.34], [leafyFew('#eeb0c0', 5, trees.cherry), 0.06]],
  korea: [[leafyFew('#74994f'), 0.55], [firFew('#4b6f50'), 0.35], [leafyFew('#eeb0c0', 5, trees.cherry), 0.1]],
  tropics: [[palm, 0.35], [leafyFew('#588f46'), 0.65]],
  india: [[leafyFew('#58854a'), 0.75], [palm, 0.25]],
  desert: [[palm, 0.85], [leafyFew('#8a9f5c'), 0.15]],
  africa: [[thorn, 0.5], [leafyFew('#7a924e'), 0.5]],
  south: [[cypress, 0.4], [leafyFew('#849d57'), 0.6]],
  snow: [[firFew('#4a6f55'), 0.65], [leafyFew('#8ea34d'), 0.35]],
  latin: [[palm, 0.35], [leafyFew('#66954a'), 0.65]],
};
export const yardTreesOf = (region: Region) => YARDS[region] ?? YARDS.other;

/* ---------- Traffic: each points along x and is about one step long ---------- */

const wheels = (k: Kit, at: number[], z: number, r: number) => {
  k.use('plain', '#2a272c');
  for (const x of at) for (const side of [-1, 1]) k.lean(x, r, side * z, [Math.PI / 2, 0, 0], 1, (w) => w.round(0, -0.03, 0, r, r, 0.06, 8));
};
const outline = (length: number, width: number, r: number, x = 0): P2[] => soft(length, width, r, 2).map(([a, b]) => [a + x, b]);
export const car: Builder = (k) => {
  k.use('plain', '#ffffff').stack([[outline(0.98, 0.42, 0.09), 0.08], [outline(1, 0.44, 0.1), 0.15], [outline(0.97, 0.42, 0.1), 0.27]]);
  k.use('metal', '#2b3a46').stack([[outline(0.6, 0.38, 0.06, -0.05), 0.27], [outline(0.4, 0.32, 0.06, -0.06), 0.41]]).use('plain', '#ffffff').lid(outline(0.4, 0.32, 0.06, -0.06), 0.415);
  wheels(k, [-0.3, 0.3], 0.2, 0.085);
  k.use('lamp', '#fff2cf').block(0.49, 0.17, 0.14, 0.02, 0.05, 0.08).block(0.49, 0.17, -0.14, 0.02, 0.05, 0.08).use('lamp', '#ff4a3a').block(-0.49, 0.18, 0.13, 0.02, 0.045, 0.08).block(-0.49, 0.18, -0.13, 0.02, 0.045, 0.08);
  k.use('lamp', '#ffa21f');
  for (const x of [-0.47, 0.47]) for (const z of [-0.2, 0.2]) k.block(x, 0.18, z, 0.05, 0.036, 0.035);
};
export const bus: Builder = (k) => {
  k.use('plain', '#ffffff').stack([[outline(1, 0.27, 0.04), 0.05], [outline(1, 0.27, 0.04), 0.16]]).use('metal', '#2b3a46').stack([[outline(0.985, 0.262, 0.04), 0.16], [outline(0.98, 0.258, 0.04), 0.28]]).use('plain', '#ffffff').stack([[outline(0.99, 0.265, 0.04), 0.28], [outline(0.96, 0.24, 0.04), 0.33]]);
  wheels(k, [-0.32, 0.32], 0.12, 0.05);
  k.use('lamp', '#fff2cf').block(0.495, 0.08, 0.08, 0.012, 0.03, 0.04).block(0.495, 0.08, -0.08, 0.012, 0.03, 0.04);
  k.use('lamp', '#ff4a3a').block(-0.497, 0.09, 0.085, 0.012, 0.036, 0.04).block(-0.497, 0.09, -0.085, 0.012, 0.036, 0.04).use('lamp', '#ffa21f');
  for (const x of [-0.485, 0.485]) for (const z of [-0.128, 0.128]) k.block(x, 0.1, z, 0.03, 0.03, 0.02);
};
export const carriage: Builder = (k) => {
  k.use('metal', '#e9e6e4').stack([[outline(0.98, 0.28, 0.05), 0.03], [outline(0.98, 0.3, 0.06), 0.1], [outline(0.98, 0.3, 0.06), 0.3], [outline(0.95, 0.22, 0.06), 0.36]]).use('skin', '#dc4a7c').block(0, 0.105, 0, 0.985, 0.045, 0.306).use('lamp', '#ffe3ae').block(0, 0.185, 0, 0.9, 0.075, 0.304).use('metal', '#dcd8d6');
  for (let i = 0; i < 7; i += 1) k.block(-0.39 + i * 0.13, 0.18, 0, 0.028, 0.085, 0.31);
};
export const ferry: Builder = (k) => {
  const hull = (l: number, w: number): P2[] => [[l * 0.62, 0], [l * 0.36, w / 2], [-l * 0.42, w / 2], [-l * 0.5, w * 0.3], [-l * 0.5, -w * 0.3], [-l * 0.42, -w / 2], [l * 0.36, -w / 2]];
  k.use('skin', '#dc4a7c').stack([[hull(0.62, 0.18), -0.05], [hull(0.7, 0.23), 0.04]]).use('skin', '#f7f3ec').stack([[hull(0.7, 0.23), 0.04], [hull(0.76, 0.26), 0.1]]);
  k.use('windows', '#f7f3ec').block(-0.06, 0.1, 0, 0.44, 0.1, 0.18).use('wood', '#c9a57a').block(-0.06, 0.2, 0, 0.5, 0.014, 0.21).use('windows', '#f7f3ec').block(-0.02, 0.214, 0, 0.24, 0.075, 0.13).use('skin', '#e9e2d8').block(-0.02, 0.289, 0, 0.29, 0.014, 0.16).use('metal', '#4a4a52').round(-0.16, 0.21, 0, 0.022, 0.026, 0.11, 8);
  k.use('lamp', '#ffd890');
  for (let i = 0; i < 6; i += 1) for (const side of [-1, 1]) k.block(-0.27 + i * 0.085, 0.202, side * 0.108, 0.014, 0.014, 0.008);
};
/** The first and the last car, with the driver's window in a rounded nose. */
export const cab: Builder = (k) => {
  const nose = (wide: number, out: number): P2[] => [[-0.49, -wide], [0.3, -wide], [0.42, -wide * 0.86], [0.49 - out, -wide * 0.5], [0.5 - out, 0], [0.49 - out, wide * 0.5], [0.42, wide * 0.86], [0.3, wide], [-0.49, wide]];
  k.use('metal', '#e9e6e4').stack([[nose(0.14, 0), 0.03], [nose(0.15, 0), 0.1], [nose(0.15, 0.01), 0.17], [nose(0.15, 0.07), 0.3], [nose(0.11, 0.13), 0.36]]);
  k.use('skin', '#dc4a7c').stack([[nose(0.153, -0.003), 0.105], [nose(0.153, -0.003), 0.15]]);
  k.use('metal', '#26323c').stack([[[[0.4, -0.115], [0.482, -0.07], [0.492, 0], [0.482, 0.07], [0.4, 0.115]], 0.185], [[[0.36, -0.112], [0.432, -0.066], [0.442, 0], [0.432, 0.066], [0.36, 0.112]], 0.29]]);
  k.use('lamp', '#ffe3ae').block(-0.09, 0.185, 0, 0.72, 0.075, 0.304).use('metal', '#dcd8d6');
  for (let i = 0; i < 6; i += 1) k.block(-0.42 + i * 0.13, 0.18, 0, 0.028, 0.085, 0.31);
  k.use('lamp', '#fff6da').block(0.478, 0.07, 0.085, 0.03, 0.022, 0.04).block(0.478, 0.07, -0.085, 0.03, 0.022, 0.04);
};
/** A long boat for sand and boxes, low in the water, with its wheelhouse at the back. */
export const barge: Builder = (k) => {
  const hull = (l: number, w: number): P2[] => [[l * 0.52, -w * 0.16], [l * 0.52, w * 0.16], [l * 0.42, w * 0.46], [-l * 0.47, w / 2], [-l * 0.5, w * 0.36], [-l * 0.5, -w * 0.36], [-l * 0.47, -w / 2], [l * 0.42, -w * 0.46]];
  k.use('plain', '#ffffff').stack([[hull(0.9, 0.17), -0.05], [hull(0.96, 0.2), 0.03]]).use('wood', '#a8705a').stack([[hull(0.96, 0.2), 0.03], [hull(0.96, 0.2), 0.045]]);
  k.use('thatch', '#d8bd8c').lump(0.2, 0.04, 0, 0.17, 0.05, 0.07, 0.12, 2, 1).lump(-0.04, 0.04, 0, 0.13, 0.045, 0.07, 0.12, 5, 1);
  k.use('skin', '#f4efe6').block(-0.36, 0.045, 0, 0.14, 0.06, 0.13).use('windows', '#f4efe6').block(-0.36, 0.105, 0, 0.1, 0.055, 0.1).use('skin', '#d9604a').block(-0.36, 0.16, 0, 0.13, 0.012, 0.13);
  k.use('metal', '#5b6068').round(-0.43, 0.105, 0, 0.012, 0.014, 0.09, 6).round(0.42, 0.045, 0, 0.005, 0.006, 0.1, 4).use('lamp', '#ffd890').ball(0.42, 0.147, 0, 0.018, 0.018, 0.018, 5);
};
/** A small open boat with a roof, for a tour. */
export const launch: Builder = (k) => {
  const hull = (l: number, w: number): P2[] => [[l * 0.6, 0], [l * 0.34, w * 0.42], [l * 0.05, w / 2], [-l * 0.45, w * 0.42], [-l * 0.45, -w * 0.42], [l * 0.05, -w / 2], [l * 0.34, -w * 0.42]];
  k.use('wood', '#9a6844').stack([[hull(0.7, 0.17), -0.05], [hull(0.8, 0.25), 0.05]]).use('wood', '#d9b388').stack([[hull(0.8, 0.25), 0.05], [hull(0.82, 0.26), 0.068]]);
  k.use('wood', '#7f573d');
  for (const x of [-0.26, 0, 0.18]) for (const z of [-0.085, 0.085]) k.round(x, 0.06, z, 0.007, 0.007, 0.15, 5);
  k.use('plain', '#ffffff').stack([[soft(0.56, 0.25, 0.05, 2).map(([x, z]): P2 => [x - 0.04, z]), 0.205], [soft(0.5, 0.2, 0.05, 2).map(([x, z]): P2 => [x - 0.04, z]), 0.24]]);
  k.use('lamp', '#ffb066');
  for (const x of [-0.29, 0.21]) for (const z of [-0.1, 0.1]) k.ball(x, 0.185, z, 0.034, 0.042, 0.034, 6);
};
export const cabin: Builder = (k) => {
  k.use('metal', '#6a7076').round(0, -0.17, 0, 0.008, 0.008, 0.19, 5).block(0, -0.01, 0, 0.08, 0.02, 0.02).use('skin', '#dc4a7c').stack([[soft(0.2, 0.13, 0.04, 2), -0.35], [soft(0.24, 0.16, 0.05, 2), -0.3]]).use('glass', '#5f8296').stack([[soft(0.24, 0.16, 0.05, 2), -0.3], [soft(0.22, 0.145, 0.05, 2), -0.2]]).use('skin', '#f4efe8').stack([[soft(0.235, 0.155, 0.05, 2), -0.2], [soft(0.16, 0.1, 0.04, 2), -0.165]]);
};
