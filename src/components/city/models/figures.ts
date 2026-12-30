import { mix, vec, TAU, around, type Kit, type P3 } from '../kit';
import { limb, melted, mirrored, orb, sculpt, slabOf, textured, without, type Solid } from '../sculpt';

/** Statues and animals, sculpted once and used wherever they stand. */

const made = new Map<string, ReturnType<typeof sculpt>>();
/** Each figure is only sculpted the first time it is needed. */
const figure = (name: string, make: () => ReturnType<typeof sculpt>) => {
  let shape = made.get(name);
  if (!shape) made.set(name, (shape = make()));
  return shape;
};

/** Folds of cloth that hang from the shoulders. */
const folds = (deep: number, across: number, tilt = 0.6): Solid => (x, y, z) => Math.sin((y * tilt + Math.abs(x) * 0.7 + z * 0.35) * across) * deep;

/** A Buddha seated with crossed legs, about 1 tall, facing z. */
export const sittingBuddha = (k: Kit) => k.mesh(figure('sitting', () => {
  const legs = melted(0.07,
    mirrored(limb([0.09, 0.09, 0.06], [0.36, 0.1, 0.13], 0.11, 0.105)),
    mirrored(limb([0.36, 0.1, 0.13], [0.06, 0.09, 0.27], 0.1, 0.075)),
    orb(0, 0.1, 0, 0.32, 0.12, 0.22),
  );
  const body = textured(melted(0.08, orb(0, 0.36, -0.01, 0.2, 0.24, 0.145), mirrored(limb([0.05, 0.53, -0.015], [0.19, 0.51, -0.02], 0.09, 0.085)), mirrored(limb([0.23, 0.5, -0.02], [0.27, 0.3, 0.02], 0.074, 0.066)), mirrored(limb([0.27, 0.3, 0.02], [0.07, 0.2, 0.2], 0.062, 0.046))), folds(0.004, 62));
  const hands = orb(0, 0.2, 0.2, 0.095, 0.036, 0.06);
  const head = melted(0.03, orb(0, 0.755, 0.012, 0.106, 0.13, 0.115), limb([0, 0.55, -0.01], [0, 0.66, 0], 0.062, 0.056), mirrored(orb(0.106, 0.73, -0.004, 0.02, 0.062, 0.026)), orb(0, 0.745, 0.125, 0.016, 0.03, 0.02));
  const curls: Solid = (x, y, z) => orb(0, 0.795, -0.008, 0.117, 0.115, 0.122)(x, y, z) - 0.005 * Math.sin(x * 130) * Math.sin(y * 130) * Math.sin(z * 130);
  const hair = without(curls, orb(0, 0.72, 0.12, 0.1, 0.1, 0.1), 0.02);
  return sculpt(melted(0.028, legs, body, hands, melted(0.012, head, hair, orb(0, 0.915, -0.01, 0.052, 0.045, 0.052))), [-0.52, -0.03, -0.28], [0.52, 1, 0.42], 0.0155);
}));

/** The giant of Leshan: seated on his throne with his hands on his knees, about 1 tall. */
export const throneBuddha = (k: Kit, toneAt?: (x: number, y: number, z: number) => string) => k.mesh(figure('throne', () => {
  // The robe hangs in curves: across the chest, over each shin, and in a sheet between the knees.
  const chestFolds: Solid = (x, y, z) => (z > 0 ? 0.0062 * Math.sin((y - 2.1 * x * x) * 92) : 0);
  const shinFolds: Solid = (x, y) => 0.0052 * Math.sin((y - 7 * (Math.abs(x) - 0.135) ** 2) * 84);
  const seat = slabOf(0, 0.15, -0.07, 0.5, 0.36, 0.2, 0.03);
  const shins = textured(mirrored(melted(0.03, limb([0.132, 0.07, 0.275], [0.135, 0.35, 0.29], 0.066, 0.083), orb(0.135, 0.36, 0.295, 0.088, 0.078, 0.086))), shinFolds);
  const thighs = textured(mirrored(limb([0.1, 0.375, 0], [0.135, 0.365, 0.28], 0.1, 0.086)), (_x, _y, z) => 0.0045 * Math.sin(z * 74));
  const hem = mirrored(slabOf(0.133, 0.075, 0.268, 0.165, 0.045, 0.15, 0.02));
  const feet = mirrored(orb(0.133, 0.026, 0.33, 0.058, 0.034, 0.088));
  const toes = mirrored(melted(0.004, ...[-0.042, -0.02, 0.002, 0.023, 0.042].map((x, i) => orb(0.133 + x, 0.02, 0.402 - Math.abs(i - 1) * 0.006, 0.0125, 0.0165, 0.022))));
  const lap = slabOf(0, 0.36, 0.09, 0.26, 0.13, 0.28, 0.05);
  const between = textured(slabOf(0, 0.22, 0.205, 0.17, 0.3, 0.07, 0.03), (x, y) => 0.007 * Math.sin((y - 9 * x * x) * 78));
  const body = textured(melted(0.08, orb(0, 0.47, -0.005, 0.158, 0.13, 0.125), orb(0, 0.61, 0, 0.172, 0.15, 0.118), mirrored(limb([0.03, 0.7, -0.012], [0.185, 0.67, -0.012], 0.066, 0.07))), chestFolds);
  // The edge of the robe crosses from one shoulder to the other side.
  const sash = limb([-0.13, 0.735, 0.045], [0.13, 0.5, 0.118], 0.02, 0.024);
  const arms = textured(mirrored(melted(0.035, limb([0.222, 0.66, -0.01], [0.252, 0.49, 0.03], 0.064, 0.058), limb([0.252, 0.49, 0.03], [0.165, 0.455, 0.2], 0.056, 0.042))), (x, y, z) => 0.0045 * Math.sin((y * 0.8 + Math.abs(x) * 0.3 - z * 0.6) * 95));
  const sleeves = mirrored(slabOf(0.238, 0.42, 0.075, 0.05, 0.16, 0.16, 0.024));
  const hands = mirrored(melted(0.008, orb(0.14, 0.455, 0.262, 0.044, 0.021, 0.062), ...[-0.031, -0.0105, 0.0105, 0.031].map((x) => limb([0.14 + x, 0.452, 0.3], [0.14 + x, 0.4, 0.384], 0.0112, 0.0092)), limb([0.1, 0.452, 0.25], [0.084, 0.43, 0.305], 0.012, 0.0095)));
  const neck = textured(limb([0, 0.72, -0.005], [0, 0.8, 0], 0.054, 0.05), (_x, y) => 0.003 * Math.sin(y * 210));
  const face = melted(0.018,
    orb(0, 0.876, 0.006, 0.091, 0.106, 0.1), orb(0, 0.822, 0.042, 0.06, 0.046, 0.054),
    limb([0, 0.908, 0.101], [0, 0.862, 0.119], 0.0095, 0.0165), mirrored(orb(0.04, 0.842, 0.08, 0.026, 0.022, 0.02)),
    mirrored(limb([0.013, 0.917, 0.1], [0.063, 0.914, 0.078], 0.008, 0.0055)), orb(0, 0.832, 0.099, 0.024, 0.0075, 0.011), orb(0, 0.819, 0.096, 0.019, 0.0075, 0.011));
  const eyes = mirrored(orb(0.038, 0.893, 0.099, 0.022, 0.0085, 0.013));
  // Ears down to his shoulders.
  const ears = mirrored(melted(0.01, orb(0.1, 0.862, -0.002, 0.016, 0.078, 0.026), limb([0.102, 0.81, 0], [0.104, 0.762, 0.004], 0.0165, 0.02)));
  const curl: Solid = (x, y, z) => orb(0, 0.923, -0.012, 0.104, 0.092, 0.107)(x, y, z) - 0.0062 * Math.sin(x * 122) * Math.sin(y * 122 + 0.6) * Math.sin(z * 122);
  const hair = without(curl, orb(0, 0.862, 0.103, 0.091, 0.077, 0.094), 0.01);
  const head = melted(0.007, without(face, eyes, 0.008), hair, ears, orb(0, 1.012, -0.018, 0.047, 0.032, 0.047));
  return sculpt(melted(0.016, seat, shins, thighs, hem, feet, toes, lap, between, body, sash, arms, sleeves, hands, neck, head), [-0.34, -0.05, -0.2], [0.34, 1.07, 0.45], 0.0108);
}), toneAt);

/** A robed figure standing on a lotus: Guanyin and her like, about 1 tall. */
export const standingFigure = (k: Kit) => k.mesh(figure('standing', () => {
  const robe = textured(melted(0.06, limb([0, 0.04, 0], [0, 0.42, 0], 0.13, 0.092), limb([0, 0.42, 0], [0, 0.66, 0], 0.095, 0.085), mirrored(limb([0.02, 0.7, 0], [0.09, 0.69, 0], 0.055, 0.05))), (x, y, z) => Math.sin((Math.atan2(z, x) + y * 0.8) * 13) * 0.0055 * (1 - y * 0.7));
  const arms = mirrored(melted(0.03, limb([0.115, 0.67, 0], [0.13, 0.52, 0.03], 0.045, 0.05), limb([0.13, 0.52, 0.03], [0.02, 0.555, 0.12], 0.04, 0.022)));
  const sleeves = mirrored(limb([0.12, 0.52, 0.04], [0.1, 0.36, 0.07], 0.04, 0.014));
  const head = melted(0.02, orb(0, 0.82, 0.005, 0.056, 0.07, 0.06), limb([0, 0.72, 0], [0, 0.78, 0], 0.03, 0.03), orb(0, 0.9, -0.012, 0.045, 0.055, 0.045), orb(0, 0.965, -0.012, 0.022, 0.03, 0.022));
  const veil = without(melted(0.03, orb(0, 0.83, -0.02, 0.078, 0.095, 0.07), limb([0, 0.76, -0.05], [0, 0.4, -0.07], 0.07, 0.09)), orb(0, 0.815, 0.075, 0.058, 0.07, 0.07));
  return sculpt(melted(0.02, robe, arms, sleeves, head, veil), [-0.22, 0, -0.2], [0.22, 1.02, 0.2], 0.0135);
}));

/** Liberty with her torch, about 1 tall to the crown. */
export const liberty = (k: Kit) => {
  k.mesh(figure('liberty', () => {
    const gown = textured(melted(0.05, limb([0, 0.02, 0], [0, 0.4, 0], 0.14, 0.1), limb([0, 0.4, 0], [0.005, 0.68, 0], 0.105, 0.09), mirrored(limb([0.02, 0.71, 0], [0.09, 0.7, 0], 0.052, 0.05))), (x, y, z) => Math.sin((Math.atan2(z, x) + y * 0.5) * 15) * 0.008 * (1 - y * 0.75));
    const sash = limb([-0.09, 0.72, 0.03], [0.1, 0.36, 0.06], 0.04, 0.05);
    const raised = melted(0.02, limb([-0.1, 0.7, 0], [-0.15, 0.86, 0.02], 0.045, 0.038), limb([-0.15, 0.86, 0.02], [-0.155, 1.05, 0.03], 0.034, 0.022));
    const other = melted(0.02, limb([0.12, 0.7, 0], [0.15, 0.53, 0.03], 0.045, 0.04), limb([0.15, 0.53, 0.03], [0.09, 0.5, 0.12], 0.034, 0.024));
    const tablet = slabOf(0.115, 0.55, 0.125, 0.09, 0.16, 0.03, 0.006);
    const head = melted(0.018, orb(0, 0.825, 0.01, 0.052, 0.066, 0.058), limb([0, 0.72, 0], [0, 0.78, 0], 0.034, 0.032), orb(0, 0.84, -0.03, 0.055, 0.055, 0.05));
    return sculpt(melted(0.014, gown, sash, raised, other, tablet, head, orb(0, 0.885, 0.005, 0.064, 0.014, 0.064)), [-0.23, 0, -0.19], [0.23, 1.09, 0.2], 0.0135);
  }));
  for (let i = 0; i < 7; i += 1) {
    const angle = (i / 6 - 0.5) * 2.6;
    k.lean(Math.sin(angle) * 0.055, 0.89, Math.cos(angle) * 0.03, [0.25, 0, -angle * 0.62], 1, (r) => r.round(0, 0, 0, 0.001, 0.007, 0.095, 5));
  }
  k.lathe(-0.155, 0.03, [[0.012, 1.02], [0.016, 1.07], [0.034, 1.09], [0.036, 1.105], [0.02, 1.11]], 10);
  k.use('metal', '#f0c35a').lathe(-0.155, 0.03, [[0.016, 1.11], [0.026, 1.135], [0.018, 1.17], [0, 1.21]], 9);
};

/** The lion with a fish's tail that spouts water, about 1 tall. */
export const merlion = (k: Kit) => k.mesh(figure('merlion', () => {
  const tail = textured(melted(0.05, limb([0, 0.05, -0.05], [0, 0.2, 0.02], 0.13, 0.15), limb([0, 0.2, 0.02], [0, 0.55, 0], 0.15, 0.13)), (x, y, z) => Math.sin(y * 75) * Math.sin(Math.atan2(z, x) * 11) * 0.006);
  const curl = melted(0.03, limb([0, 0.05, -0.08], [0, 0.14, -0.23], 0.08, 0.05), limb([0, 0.14, -0.23], [0, 0.3, -0.24], 0.045, 0.02), mirrored(limb([0.02, 0.3, -0.24], [0.1, 0.38, -0.25], 0.03, 0.01)));
  const mane = textured(melted(0.04, orb(0, 0.7, -0.05, 0.19, 0.22, 0.16), orb(0, 0.52, 0.03, 0.15, 0.14, 0.13)), (x, y, z) => Math.sin(Math.atan2(x, z + 0.3) * 22 + y * 16) * 0.012);
  const muzzle = melted(0.03, orb(0, 0.75, 0.08, 0.12, 0.12, 0.11), orb(0, 0.7, 0.17, 0.085, 0.055, 0.075), orb(0, 0.75, 0.21, 0.03, 0.022, 0.026), mirrored(orb(0.06, 0.81, 0.15, 0.036, 0.018, 0.024)), mirrored(orb(0.11, 0.88, 0, 0.032, 0.045, 0.028)), orb(0, 0.62, 0.15, 0.062, 0.022, 0.055));
  const mouth = orb(0, 0.658, 0.19, 0.05, 0.022, 0.07);
  return sculpt(melted(0.03, tail, curl, without(melted(0.03, mane, muzzle), mouth, 0.01)), [-0.26, -0.03, -0.32], [0.26, 0.96, 0.29], 0.0135);
}));

/** The roaring lion's head of a shrine in Osaka, about 1 tall and open-mouthed. */
export const lionHead = (k: Kit) => {
  k.use('plain', '#5e8a78').mesh(figure('lion', () => {
    const skull = melted(0.1, orb(0, 0.62, -0.05, 0.52, 0.4, 0.42), orb(0, 0.72, 0.22, 0.34, 0.16, 0.24), orb(0, 0.1, 0, 0.44, 0.12, 0.42));
    const brows = mirrored(limb([0.1, 0.83, 0.34], [0.36, 0.9, 0.2], 0.07, 0.05));
    const cheeks = mirrored(orb(0.42, 0.42, 0.14, 0.12, 0.2, 0.16));
    const ears = mirrored(limb([0.42, 0.88, -0.1], [0.56, 1.02, -0.12], 0.09, 0.03));
    const mouth = slabOf(0, 0.38, 0.3, 0.66, 0.4, 0.75, 0.1);
    const curls: Solid = (x, y, z) => orb(0, 0.7, -0.22, 0.58, 0.46, 0.32)(x, y, z) - 0.03 * Math.sin(x * 21) * Math.sin(y * 21) * Math.sin(z * 21);
    return sculpt(melted(0.03, without(melted(0.05, skull, brows, cheeks, ears, orb(0, 0.8, 0.46, 0.1, 0.07, 0.07)), mouth, 0.05), curls), [-0.68, -0.05, -0.58], [0.68, 1.22, 0.62], 0.035);
  }));
  k.use('metal', '#e8bd52');
  for (const side of [-1, 1]) k.ball(side * 0.2, 0.78, 0.42, 0.1, 0.08, 0.06, 12).ball(side * 0.1, 0.74, 0.52, 0.03, 0.03, 0.03, 8);
  k.use('plain', '#1f2322');
  for (const side of [-1, 1]) k.ball(side * 0.2, 0.78, 0.47, 0.042, 0.042, 0.03, 10);
  k.use('metal', '#f0ead8');
  for (let i = 0; i < 9; i += 1) { const x = (i - 4) * 0.07; k.round(x, 0.555 - (i % 8 ? 0.05 : 0.12), 0.44 - Math.abs(x) * 0.35, 0.03, 0.012, i % 8 ? 0.06 : 0.13, 6).round(x, 0.18, 0.42 - Math.abs(x) * 0.35, 0.012, 0.03, i % 8 ? 0.05 : 0.11, 6); }
};

/** A fox that guards the shrine, about 1 tall. */
export const fox = (k: Kit) => k.mesh(figure('fox', () => sculpt(melted(0.06,
  limb([0, 0.18, -0.12], [0, 0.55, 0.02], 0.17, 0.12), mirrored(limb([0.07, 0.45, 0.08], [0.07, 0.04, 0.13], 0.055, 0.04)), mirrored(limb([0.11, 0.14, -0.1], [0.12, 0.05, 0.06], 0.1, 0.05)),
  orb(0, 0.72, 0.07, 0.105, 0.1, 0.11), limb([0, 0.69, 0.14], [0, 0.66, 0.25], 0.055, 0.02), mirrored(limb([0.06, 0.78, 0.04], [0.085, 0.95, 0.02], 0.04, 0.008)),
  limb([0, 0.12, -0.22], [0, 0.42, -0.36], 0.06, 0.09), limb([0, 0.42, -0.36], [0, 0.72, -0.3], 0.09, 0.015)), [-0.3, -0.03, -0.5], [0.3, 1, 0.32], 0.032)));

/** An eagle about to take off, about 1 tall. */
export const eagle = (k: Kit) => {
  k.mesh(figure('eagle', () => sculpt(melted(0.045, limb([0, 0.3, -0.02], [0, 0.64, 0.05], 0.12, 0.11), limb([0, 0.66, 0.05], [0, 0.83, 0.1], 0.085, 0.072), limb([0, 0.85, 0.15], [0, 0.835, 0.225], 0.034, 0.022), limb([0, 0.835, 0.225], [0, 0.785, 0.235], 0.022, 0.01), limb([0, 0.28, -0.06], [0, 0.06, -0.2], 0.085, 0.07), mirrored(limb([0.07, 0.26, 0.02], [0.08, 0.02, 0.05], 0.055, 0.032)), mirrored(limb([0.08, 0.6, 0], [0.36, 0.8, -0.02], 0.07, 0.045)), mirrored(limb([0.36, 0.8, -0.02], [0.62, 0.92, 0], 0.045, 0.02))), [-0.72, -0.04, -0.34], [0.72, 1.02, 0.3], 0.036)));
  // Long feathers fan down from each wing.
  for (const side of [-1, 1]) for (const [count, long, start] of [[13, 0.5, 0], [10, 0.3, 0.02]]) for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    const root = vec(side * mix(0.12, 0.66, t), mix(0.6, 0.93, t) - (t > 0.55 ? 0 : 0.02), -0.03 - start);
    const angle = mix(-1.45, 0.5, t ** 1.3);
    const reach = long * (0.62 + 0.55 * Math.sin(t * 2.4));
    const tip = root.clone().add(vec(side * Math.cos(angle) * reach, Math.sin(angle) * reach, -0.06 - start));
    const across = vec(side * Math.sin(angle), -Math.cos(angle), 0).multiplyScalar(0.036);
    const middle = root.clone().lerp(tip, 0.72);
    for (const back of [false, true]) k.sheet(2, 3, (s, u) => { const at = u < 0.99 ? root.clone().lerp(middle, u / 0.67 > 1 ? 1 : u / 0.67) : tip; const w = u < 0.99 ? (s - 0.5) * 2 : 0; return [at.x + across.x * w, at.y + across.y * w, at.z + (1 - Math.abs(s - 0.5) * 2) * 0.012]; }, undefined, back);
  }
};

/** A panda sitting with a stalk of bamboo, about 1 tall. */
export const panda = (k: Kit) => {
  k.use('plain', '#f4f1ea').mesh(figure('panda-white', () => sculpt(melted(0.06, orb(0, 0.34, 0, 0.31, 0.33, 0.27), orb(0, 0.77, 0.05, 0.25, 0.215, 0.215), orb(0, 0.71, 0.24, 0.09, 0.065, 0.06)), [-0.4, -0.03, -0.36], [0.4, 1.04, 0.36], 0.036)));
  k.use('plain', '#2c2a2d').mesh(figure('panda-black', () => sculpt(melted(0.02,
    mirrored(limb([0.17, 0.09, 0.1], [0.25, 0.09, 0.38], 0.115, 0.1)), mirrored(limb([0.24, 0.55, 0.02], [0.13, 0.4, 0.27], 0.105, 0.085)), mirrored(orb(0.19, 0.96, 0.02, 0.08, 0.08, 0.05)), textured(orb(0, 0.52, -0.01, 0.3, 0.1, 0.265), () => 0),
    mirrored(orb(0.098, 0.795, 0.237, 0.05, 0.062, 0.03)), orb(0, 0.745, 0.3, 0.032, 0.022, 0.02)), [-0.4, -0.05, -0.32], [0.4, 1.08, 0.52], 0.027)));
  k.use('metal', '#f4f1ea');
  for (const side of [-1, 1]) k.ball(side * 0.095, 0.81, 0.264, 0.014, 0.014, 0.01, 6);
  k.use('wood', '#8fae5a').lean(0.05, 0.36, 0.36, [0, 0, -0.7], 1, (b) => b.round(0, -0.2, 0, 0.022, 0.022, 0.6, 7)).use('leaves', '#7fae4e').lump(0.4, 0.68, 0.36, 0.1, 0.06, 0.08, 0.3, 2, 1);
};

/** A bronze mask of Sanxingdui with its staring eyes, about 1 tall. */
export const bronzeMask = (k: Kit) => k.mesh(figure('mask', () => {
  const face = slabOf(0, 0.45, 0, 0.72, 0.74, 0.3, 0.12);
  const jaw = orb(0, 0.22, 0.04, 0.34, 0.2, 0.16);
  const eyes = mirrored(limb([0.17, 0.52, 0.12], [0.18, 0.53, 0.36], 0.075, 0.068));
  const brows = mirrored(limb([0.06, 0.65, 0.18], [0.36, 0.72, 0.12], 0.035, 0.025));
  const ears = mirrored(melted(0.05, slabOf(0.5, 0.52, -0.02, 0.24, 0.3, 0.06, 0.03), limb([0.52, 0.6, -0.02], [0.68, 0.74, -0.03], 0.06, 0.03)));
  const nose = limb([0, 0.62, 0.17], [0, 0.4, 0.22], 0.035, 0.065);
  const mouth = slabOf(0, 0.24, 0.18, 0.46, 0.024, 0.16, 0.01);
  const crest = melted(0.03, limb([0, 0.8, 0.12], [0, 1, 0.16], 0.05, 0.03), limb([0, 1, 0.16], [0, 1.02, 0.02], 0.03, 0.02));
  return sculpt(without(melted(0.03, face, jaw, eyes, brows, ears, nose, crest), mouth, 0.01), [-0.8, -0.02, -0.22], [0.8, 1.08, 0.5], 0.03);
}));

/** A deer standing in the grass, about 1 tall. */
export const deer = (k: Kit) => k.mesh(figure('deer', () => sculpt(melted(0.05,
  limb([0, 0.55, -0.22], [0, 0.57, 0.18], 0.14, 0.13), mirrored(limb([0.07, 0.5, 0.18], [0.075, 0.02, 0.2], 0.05, 0.028)), mirrored(limb([0.08, 0.5, -0.24], [0.085, 0.02, -0.26], 0.065, 0.028)),
  limb([0, 0.62, 0.2], [0, 0.86, 0.34], 0.085, 0.055), limb([0, 0.9, 0.36], [0, 0.85, 0.5], 0.065, 0.034), mirrored(limb([0.05, 0.93, 0.33], [0.13, 0.99, 0.3], 0.03, 0.012)), limb([0, 0.6, -0.34], [0, 0.55, -0.4], 0.035, 0.02)), [-0.22, -0.02, -0.46], [0.22, 1.04, 0.56], 0.032)));

/** A warrior of the terracotta army, about 1 tall. */
export const warrior = (k: Kit) => k.mesh(figure('warrior', () => sculpt(melted(0.03,
  mirrored(limb([0.055, 0.02, 0], [0.06, 0.34, 0], 0.045, 0.05)), textured(limb([0, 0.36, 0], [0, 0.66, 0], 0.13, 0.115), (x, y) => Math.sin(y * 95) * Math.sin(x * 80) * 0.006),
  mirrored(limb([0.12, 0.7, 0], [0.165, 0.42, 0.03], 0.045, 0.036)), mirrored(orb(0.075, 0.71, 0, 0.075, 0.05, 0.07)), orb(0, 0.85, 0.01, 0.055, 0.07, 0.06), limb([0, 0.74, 0], [0, 0.8, 0], 0.032), orb(0.03, 0.94, -0.01, 0.032, 0.035, 0.03)), [-0.24, -0.02, -0.18], [0.24, 1, 0.18], 0.042)));

/** The lotus a statue sits or stands on. */
export const lotus = (k: Kit, x: number, y: number, z: number, r: number, h: number, count = 14) => {
  k.round(x, y, z, r * 0.9, r * 0.82, h, 22);
  for (const [row, out] of [[0, 1], [1, 0.94]]) {
    around(count, (cx, cz, angle) => {
      const petal = (s: number, t: number): P3 => {
        const wide = Math.sin(Math.min(1, t * 0.86 + 0.14) * Math.PI) * r * 0.24 * (s * 2 - 1);
        const away = r * out * (0.84 + 0.24 * Math.sin(t * Math.PI * 0.62));
        return [x + cx * away - cz * wide, y + h * (row * 0.12 + t * 0.92), z + cz * away + cx * wide];
      };
      void angle;
      k.sheet(2, 3, petal, undefined, true).sheet(2, 3, petal);
    }, row * (TAU / count / 2));
  }
};
