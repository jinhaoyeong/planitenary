import { TAU, mix, ring, vec, type Builder, type Kit, type P2 } from '../kit';

/**
 * People. One step tall with their feet at 0, they look along z; `folk` draws
 * them at any height. Arms and legs hang where engine and shader expect them:
 * hips at 0.47, shoulders at 0.76, arms further out than 0.116.
 */

export interface Look {
  skin: string;
  hair: string;
  cut: 'short' | 'long' | 'bob' | 'bun' | 'cap' | 'helmet' | 'sunhat';
  top: string;
  low: string;
  wear?: 'trousers' | 'skirt' | 'shorts';
  shoes?: string;
  /** The cap or helmet's colour. */
  hat?: string;
  has?: 'backpack' | 'vest' | 'apron' | 'scarf' | 'tie';
  /** Its colour. */
  tone?: string;
  holds?: 'tote' | 'bags' | 'camera' | 'hammer' | 'papers' | 'balloon' | 'tray' | 'brick';
}
export interface Pose {
  turn?: number;
  legs?: 'stand' | 'step' | 'sit';
  /** How far each arm is raised ahead: 0 hangs, a quarter turn points forward. */
  arms?: [left: number, right: number];
  /** How far the arms are held out to the side. */
  out?: number;
  /** Fewer faces, for those seen from further off. */
  few?: boolean;
}

const HIP = 0.47;
const SHOULDER = 0.755;
const egg = (w: number, d: number, sides = 8): P2[] => ring(sides, 1, Math.PI / sides).map(([x, z]) => [x * w, z * d]);

const draw = (k: Kit, look: Look, pose: Pose) => {
  const { skin, hair, cut, top, low, wear = 'trousers', shoes = '#3b3238', hat = '#dc4a7c', has, tone = '#f2c23a', holds } = look;
  const { legs = 'stand', arms = [0.08, 0.08], out = 0.1, few = false } = pose;
  const sides = few ? 4 : 6;

  // Legs: the thigh, the shin and a shoe.
  for (const s of [-1, 1]) {
    const x = s * 0.052;
    const ahead = legs === 'step' ? s * 0.42 : 0;
    const hip = vec(x, HIP, 0);
    const knee = legs === 'sit' ? vec(x * 1.1, HIP + 0.005, 0.2) : vec(x, HIP - Math.cos(ahead) * 0.23, Math.sin(ahead) * 0.23);
    const foot = legs === 'sit' ? vec(x * 1.1, HIP - 0.2, 0.21) : vec(x, 0.035 + (ahead < 0 ? 0.05 : 0), Math.sin(ahead) * 0.4 - (ahead < 0 ? 0.05 : 0));
    const [thigh, shin] = [wear === 'skirt' ? skin : low, wear === 'trousers' ? low : skin];
    if (few) {
      k.use('plain', shin).beam(foot, hip, 0.056, 0.062);
      k.use('plain', shoes).block(foot.x, foot.y - 0.035, foot.z + 0.022, 0.062, 0.04, 0.11);
      continue;
    }
    k.use('plain', thigh).tube([hip.clone().add(vec(0, 0.02, 0)), knee], (t) => mix(0.05, 0.04, t), sides);
    k.use('plain', shin).tube([knee.clone().add(vec(0, 0.012, 0)), foot], (t) => mix(0.04, 0.031, t), sides);
    k.use('plain', shoes).at(foot.x, foot.y - 0.035, foot.z, 0, 1, (f) => f.stack([[egg(0.04, 0.066, 8).map(([a, b]): P2 => [a, b + 0.024]), 0], [egg(0.036, 0.058, 8).map(([a, b]): P2 => [a, b + 0.02]), 0.045]], 0, 0, true));
  }
  if (wear === 'skirt') k.use('skin', low).lathe(0, 0, [[0.128, 0.27], [0.112, 0.37], [0.085, 0.5]], few ? 7 : 10);

  // The body, narrow at the waist.
  const body: [P2[], number][] = few
    ? [[egg(0.086, 0.062, 6), 0.44], [egg(0.108, 0.066, 6), 0.72], [egg(0.05, 0.045, 6), 0.8]]
    : [[egg(0.09, 0.064), 0.43], [egg(0.084, 0.06), 0.53], [egg(0.108, 0.068), 0.7], [egg(0.092, 0.058), 0.765], [egg(0.04, 0.038), 0.8]];
  k.use('plain', top).stack(body, 0, 0, true);
  if (has === 'vest') {
    k.use('plain', tone).stack([[egg(0.098, 0.072), 0.46], [egg(0.095, 0.07), 0.53], [egg(0.114, 0.076), 0.7], [egg(0.088, 0.062), 0.77]], 0, 0, true);
    if (!few) k.use('lamp', '#f4f1e2').stack([[egg(0.0985, 0.0735), 0.54], [egg(0.1005, 0.0745), 0.565]], 0, 0, true, true).stack([[egg(0.1075, 0.0755), 0.64], [egg(0.11, 0.0765), 0.665]], 0, 0, true, true);
  } else if (has === 'apron') k.use('plain', tone).at(0, 0, 0.004, 0, 1, (a) => a.stack([[egg(0.098, 0.074), 0.3], [egg(0.088, 0.07), 0.52], [egg(0.075, 0.074), 0.68]], 0, 0, true));
  else if (has === 'scarf') k.use('plain', tone).lathe(0, 0, [[0.056, 0.765], [0.064, 0.79], [0.05, 0.815]], 8).block(0.035, 0.62, 0.068, 0.035, 0.15, 0.014);
  else if (has === 'tie') k.use('plain', tone).block(0, 0.6, 0.064, 0.024, 0.15, 0.012);
  else if (has === 'backpack') {
    k.use('plain', tone).at(0, 0.53, -0.1, 0, 1, (b) => b.stack([[egg(0.076, 0.045), 0], [egg(0.084, 0.052), 0.06], [egg(0.078, 0.046), 0.2], [egg(0.05, 0.03), 0.245]], 0, 0, true));
    if (!few) for (const s of [-1, 1]) k.use('plain', tone).tube([vec(s * 0.058, 0.775, -0.05), vec(s * 0.062, 0.785, 0.03), vec(s * 0.066, 0.7, 0.068), vec(s * 0.075, 0.57, 0.03)], 0.01, 4);
  }

  // Arms, with the elbows a little bent, and hands.
  const hands = [0, 1].map((i) => {
    const s = i ? 1 : -1;
    const raised = arms[i];
    const shoulder = vec(s * 0.122, SHOULDER - 0.012, 0);
    const reach = (angle: number, length: number, wide: number) => vec(s * wide, -Math.cos(angle) * length, Math.sin(angle) * length);
    const elbow = shoulder.clone().add(reach(raised, 0.155, 0.012 + out * 0.12));
    const hand = elbow.clone().add(reach(raised + 0.3, 0.145, out * 0.06));
    if (few) {
      k.use('plain', top).beam(shoulder, hand, 0.046);
      k.use('plain', skin).beam(hand, hand.clone().addScaledVector(hand.clone().sub(elbow).normalize(), 0.035), 0.038);
    } else {
      k.use('plain', top).ball(shoulder.x, shoulder.y, shoulder.z, 0.036, 0.036, 0.036, 6).tube([shoulder, elbow, hand], (t) => mix(0.034, 0.026, t), 6);
      k.use('plain', skin).ball(hand.x, hand.y - Math.cos(raised + 0.3) * 0.014, hand.z + Math.sin(raised + 0.3) * 0.014, 0.027, 0.03, 0.027, 6);
    }
    return hand;
  });

  // The head: neck, face, ears and hair.
  k.use('plain', skin).round(0, 0.785, 0, 0.032, 0.034, 0.05, 6).ball(0, 0.89, 0.008, 0.079, 0.094, 0.082, few ? 6 : 10);
  if (!few) {
    k.ball(0, 0.88, 0.09, 0.012, 0.014, 0.012, 5);
    for (const s of [-1, 1]) {
      k.use('plain', skin).ball(s * 0.08, 0.885, 0, 0.012, 0.02, 0.014, 5);
      k.use('plain', '#2b2228').ball(s * 0.03, 0.902, 0.0825, 0.0095, 0.0125, 0.006, 5);
      k.use('plain', '#f0a3a0').ball(s * 0.046, 0.872, 0.0745, 0.013, 0.009, 0.006, 5);
    }
    k.use('plain', '#b8565a').block(0, 0.849, 0.082, 0.026, 0.007, 0.008);
  }
  const round = few ? 6 : 10;
  k.use('plain', hair);
  if (cut === 'cap' || cut === 'helmet' || cut === 'sunhat') {
    k.ball(0, 0.885, -0.02, 0.084, 0.085, 0.078, round);
    if (cut === 'sunhat') k.use('thatch', hat).lathe(0, 0, [[0.165, 0.93], [0.09, 0.945], [0.082, 1.01], [0, 1.025]], few ? 8 : 14).use('plain', '#dc4a7c').lathe(0, 0, [[0.093, 0.945], [0.09, 0.965]], few ? 8 : 14);
    else {
      const wide = cut === 'helmet' ? 0.098 : 0.09;
      k.use('plain', hat).lathe(0, -0.004, [[wide, 0.92], [wide * 0.97, 0.965], [wide * 0.66, 1.005], [0, 1.02]], round);
      if (cut === 'helmet') k.lathe(0, 0.002, [[0.118, 0.918], [0.118, 0.926], [0.09, 0.932]], round).block(0, 0.96, -0.004, 0.022, 0.066, 0.15);
      else k.at(0, 0.922, 0.09, 0, 1, (b) => b.stack([[egg(0.062, 0.055, 8), 0], [egg(0.062, 0.055, 8), 0.01]]));
    }
  } else {
    k.ball(0, 0.905, -0.016, 0.089, 0.093, 0.087, round);
    // A fringe that leaves the face free.
    if (!few) k.ball(0.012, 0.958, 0.036, 0.074, 0.036, 0.056, 8);
    if (cut === 'long') k.stack([[egg(0.07, 0.03, few ? 5 : 8).map(([x, z]): P2 => [x, z - 0.062]), 0.67], [egg(0.09, 0.05, few ? 5 : 8).map(([x, z]): P2 => [x, z - 0.045]), 0.8], [egg(0.088, 0.066, few ? 5 : 8).map(([x, z]): P2 => [x, z - 0.03]), 0.9]], 0, 0, true);
    else if (cut === 'bob') k.ball(0, 0.868, -0.026, 0.097, 0.078, 0.082, round);
    else if (cut === 'bun') k.ball(0, 0.975, -0.075, 0.042, 0.04, 0.04, few ? 5 : 8);
  }

  // What they carry.
  const [left, right] = hands;
  if (holds === 'tote' || holds === 'bags') {
    const bags: [typeof left, string][] = holds === 'bags' ? [[left, '#f5efe6'], [right, tone]] : [[right, tone]];
    for (const [at, colour] of bags) {
      const s = Math.sign(at.x);
      k.use('plain', colour).at(at.x + s * 0.014, at.y - 0.2, at.z, 0, 1, (b) => b.stack([[[[-0.02, -0.055], [0.02, -0.055], [0.02, 0.055], [-0.02, 0.055]], 0], [[[-0.026, -0.066], [0.026, -0.066], [0.026, 0.066], [-0.026, 0.066]], 0.13]]));
      if (!few) k.tube([vec(at.x + s * 0.014, at.y - 0.075, at.z - 0.03), vec(at.x + s * 0.004, at.y - 0.012, at.z), vec(at.x + s * 0.014, at.y - 0.075, at.z + 0.03)], 0.005, 4);
    }
  } else if (holds === 'camera') k.use('metal', '#34323a').block(0, right.y + 0.005, right.z + 0.01, 0.09, 0.055, 0.04).round(0, right.y + 0.01, right.z + 0.03, 0.02, 0.02, 0.03, 8);
  else if (holds === 'hammer') k.use('wood', '#a87a4e').beam(right, right.clone().add(vec(0, 0.12, 0.07)), 0.016).use('metal', '#6a6f76').block(right.x, right.y + 0.105, right.z + 0.068, 0.036, 0.036, 0.085);
  else if (holds === 'papers') k.use('plain', '#fbf8f0').lean(0, (left.y + right.y) / 2, right.z + 0.02, [-0.9, 0, 0], 1, (p) => p.block(0, -0.06, 0, 0.17, 0.13, 0.01));
  else if (holds === 'brick') k.use('brick', '#c46a4c').block(0, (left.y + right.y) / 2 - 0.02, right.z + 0.03, 0.2, 0.06, 0.09);
  else if (holds === 'tray') k.use('metal', '#d9dde0').round(right.x, right.y + 0.03, right.z + 0.03, 0.085, 0.08, 0.012, 10).use('skin', '#fbf6ec').round(right.x - 0.025, right.y + 0.042, right.z + 0.02, 0.03, 0.02, 0.034, 8).round(right.x + 0.036, right.y + 0.042, right.z + 0.045, 0.022, 0.018, 0.05, 8);
  else if (holds === 'balloon') {
    const up = right.clone().add(vec(0.05, 0.62, 0));
    k.use('plain', '#cfc6cc').cable(right, up, 0.03, 0.003, 5).use('skin', tone).ball(up.x, up.y + 0.09, up.z, 0.085, 0.105, 0.085, few ? 7 : 12);
  }
};

/** Somebody, `h` tall. */
export const folk = (k: Kit, x: number, y: number, z: number, h: number, look: Look, pose: Pose = {}) => k.at(x, y, z, pose.turn ?? 0, h, (body) => draw(body, look, pose));
export const folkModel = (look: Look, pose: Pose = {}): Builder => (k) => draw(k, look, pose);

const SKINS = ['#f1cba6', '#e8b890', '#d39b70', '#a8714a', '#f5d6b8', '#7d5238'];
const HAIR = ['#2a2024', '#4a3126', '#1f1b22', '#8a5a34', '#c99a56', '#6d6a72'];
const TOPS = ['#d2527b', '#3f6f9a', '#efe9de', '#e0a03c', '#4f7f68', '#a8443a', '#7d6aa5', '#2f3a48', '#7fb0c8', '#f0a8b8'];
const LOWS = ['#33415a', '#5a4a44', '#2c2b33', '#7c8798', '#c9b897', '#46604f'];
/** People as they come: always the same ones for the same number. */
export const someone = (seed: number): Look => {
  const of = <T,>(list: T[], salt: number) => { const roll = Math.sin(seed * 12.9898 + salt * 78.233) * 43758.5453; return list[Math.floor((roll - Math.floor(roll)) * list.length)]; };
  const cut = of<Look['cut']>(['short', 'long', 'bob', 'short', 'bun', 'cap', 'short', 'long', 'sunhat'], 1);
  const wear = cut === 'long' || cut === 'bun' || cut === 'bob' ? of<Look['wear']>(['skirt', 'trousers', 'skirt'], 2) : of<Look['wear']>(['trousers', 'trousers', 'shorts'], 2);
  return { skin: of(SKINS, 3), hair: of(HAIR, 4), cut, top: of(TOPS, 5), low: of(LOWS, 6), wear, hat: cut === 'sunhat' ? '#e3c78c' : of(TOPS, 7), has: of<Look['has']>(['backpack', undefined, undefined, 'scarf'], 8), tone: of(TOPS, 9), holds: of<Look['holds']>([undefined, 'tote', undefined, undefined, 'camera'], 10), shoes: of(['#3b3238', '#f1ede6', '#7a4a38'], 11) };
};
/** On a building site: a helmet and a bright vest. */
export const worker = (seed: number, holds?: Look['holds']): Look => ({ ...someone(seed), cut: 'helmet', hat: ['#f4c430', '#f7f3ea', '#ee7a3a'][seed % 3], top: ['#4d6f93', '#6a5a52', '#8a4a58'][seed % 3], low: '#3d4658', wear: 'trousers', has: 'vest', tone: ['#ff8a3a', '#c8e04a'][seed % 2], holds, shoes: '#6a4a32' });

/** The people who walk about on the boards, legs apart so that they can swing. */
export const WALKERS: Look[] = [
  { skin: '#f1cba6', hair: '#2a2024', cut: 'long', top: '#f0a8b8', low: '#d2527b', wear: 'skirt', tone: '#fbf3ea', holds: 'tote', shoes: '#f1ede6' },
  { skin: '#e8b890', hair: '#2a2024', cut: 'short', top: '#3f6f9a', low: '#2c2b33', has: 'backpack', tone: '#e0a03c', shoes: '#f1ede6' },
  { skin: '#a8714a', hair: '#1f1b22', cut: 'bun', top: '#f3dc8a', low: '#4f7f68', wear: 'skirt', shoes: '#7a4a38' },
  { skin: '#f5d6b8', hair: '#c99a56', cut: 'cap', hat: '#d2527b', top: '#efe9de', low: '#7c8798', wear: 'shorts', has: 'backpack', tone: '#4f7f68', shoes: '#3b3238' },
  { skin: '#d39b70', hair: '#4a3126', cut: 'bob', top: '#7d6aa5', low: '#33415a', holds: 'bags', tone: '#f0a8b8', shoes: '#f1ede6' },
  { skin: '#e8b890', hair: '#6d6a72', cut: 'short', top: '#a8443a', low: '#5a4a44', has: 'scarf', tone: '#e0a03c', shoes: '#3b3238' },
];

/** Full circle, for whoever stands about in no order. */
export const anyWay = (seed: number) => { const roll = Math.sin(seed * 91.7 + 4.1) * 9871.3; return (roll - Math.floor(roll)) * TAU; };
