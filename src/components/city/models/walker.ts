import { BufferAttribute, InstancedBufferAttribute, InstancedMesh, type Material } from 'three';
import { Kit, TAU, ring, vec, type Builder, type P2 } from '../kit';
import type { Look } from './folk';

type Level = [height: number, halfWidth: number, halfDepth: number, forward?: number];
const sides = [-1, 1];
const ivory = '#fff4e3';

// Cross sections give each garment a different fit, and let the chin, toes,
// calves and hair follow their own profiles even in the smaller meshes.
function profile(k: Kit, colour: string, x: number, levels: Level[], n: number) {
  const section = ([, w, d, z = 0]: Level): P2[] => ring(n, 1, 0).map(([a, b]) => [a * w, b * d + z]);
  k.use('plain', colour).sheet(n, levels.length - 1, (u, v) => {
    const [y, w, d, z = 0] = levels[Math.round(v * (levels.length - 1))];
    return [x + w * Math.cos(u * TAU), y, z - d * Math.sin(u * TAU)];
  });
  const last = levels[levels.length - 1];
  k.lid(section(levels[0]), levels[0][0], x, 0, true).lid(section(last), last[0], x);
}

function head(k: Kit, { skin, hair, cut, hat }: Look, close: boolean) {
  k.use('plain', skin).round(0, .765, 0, .031, .035, .078, 6);
  const n = close ? 12 : 6;
  profile(k, skin, 0, [
    [.819, .023, .032, .032], [.842, .052, .055, .018], [.885, .068, .074, .005],
    [.934, .064, .072, .004], [.968, .041, .045],
  ], n);
  if (close) {
    for (const s of sides) {
      k.use('plain', skin).ball(.067 * s, .876, .001, .011, .018, .013, 6);
      k.use('plain', '#39252a').ball(s * .027, .894, .072, .008, .009, .005, 6);
      k.use('plain', hair).beam(vec(s * .018, .91, .077), vec(s * .04, .908, .066), .004);
    }
    k.use('plain', skin).ball(0, .876, .078, .009, .012, .012, 6);
    k.use('plain', '#983f47').tube([vec(-.014, .855, .073), vec(0, .852, .076), vec(.014, .855, .073)], .003, 4);
  }
  // The back of the hair comes down to the nape. Sweep the front up and
  // across the forehead, exposing the face from the side as well.
  const long = cut === 'long' || cut === 'bob';
  k.use('plain', hair).sheet(n, close ? 6 : 3, (u, v) => {
    const a = -TAU * u;
    const fringe = Math.max(0, Math.sin(a));
    const bottom = -.84 + Math.min(1, fringe * 1.7) * (1.16 + Math.cos(a) * .19);
    const b = bottom + (Math.PI / 2 - bottom) * v;
    return [.079 * Math.cos(a) * Math.cos(b), .902 + .093 * Math.sin(b), -.007 + .094 * Math.sin(a) * Math.cos(b)];
  });
  if (long) {
    const end = cut === 'long' ? .685 : .802;
    profile(k, hair, 0, [[end, .074, .032, -.061], [.837, .084, .054, -.04], [.907, .078, .068, -.029]], n);
    if (close) for (const s of sides)
      k.tube([vec(.063 * s, .929, .027), vec(.072 * s, .868, .033), vec(.077 * s, end + .012, .009)], t => .018 - t * .011, 6);
  } else if (cut === 'bun') {
    k.ball(0, .979, -.058, .044, .041, .045, n);
    if (close) k.use('plain', '#c97a47').round(0, .957, -.055, .041, .041, .008, 8);
  } else if (cut === 'cap') {
    k.use('plain', hat).lathe(0, -.005, [[.092, .918], [.087, .963], [.058, .994], [0, 1.006]], n);
    profile(k, hat ?? ivory, 0, [[.914, .071, .053, .083], [.923, .071, .053, .083]], n);
    if (close) k.use('plain', ivory).ball(0, .952, .08, .015, .015, .004, 6);
  } else if (close) {
    k.use('plain', hair).lean(.019, .961, .045, [0, 0, -.32], 1, h => h.ball(0, 0, 0, .061, .028, .039, 8));
  }
}

function jacket(k: Kit, look: Look, close: boolean) {
  const { top, low, has, tone = ivory, wear } = look;
  const width = has === 'backpack' || has === 'scarf' ? .115 : .102;
  const n = close ? 12 : 6;
  if (wear !== 'skirt') profile(k, low, 0, [[.431, .086, .064], [.49, .095, .068], [.531, .084, .06]], n);
  profile(k, top, 0, [
    [.51, .097, .07], [.581, wear === 'skirt' ? .08 : .091, .062], [.698, width, .077, .004],
    [.746, width, .067], [.79, .042, .038],
  ], n);
  if (close) {
    profile(k, ivory, 0, [[.499, .101, .075], [.516, .101, .075]], n);
    // A turned collar, placket and contrasting buttons.
    for (const s of sides) k.use('plain', ivory).tube([vec(s * .04, .784, 0), vec(s * .053, .77, .042), vec(0, .734, .078)], .009, 5);
    if (has !== 'scarf') {
      k.use('plain', ivory).tube([vec(0, .729, .078), vec(0, .699, .081), vec(0, .589, .065), vec(0, .52, .07)], .004, 4);
      for (const [y, z] of [[.68, .079], [.623, .071], [.566, .066]]) k.use('metal', '#b0976a').ball(0, y, z, .006, .006, .004, 5);
    }
  }
  if (has === 'backpack') {
    profile(k, tone, 0, [[.516, .063, .034, -.105], [.567, .088, .057, -.105], [.708, .082, .052, -.105], [.752, .054, .038, -.097]], n);
    if (!close) return;
    for (const s of sides) {
      k.use('plain', tone).tube([vec(s * .05, .735, -.097), vec(s * .071, .781, -.048), vec(s * .072, .781, .036), vec(s * .074, .705, .064), vec(s * .082, .58, .03), vec(s * .068, .558, -.082)], .014, 6);
      k.use('metal', '#635058').block(s * .074, .679, .058, .03, .018, .014);
    }
    profile(k, tone, 0, [[.543, .046, .019, -.159], [.613, .066, .03, -.155], [.634, .059, .026, -.154]], 8);
    k.use('plain', '#684941').block(0, .619, -.185, .085, .008, .005);
    k.use('plain', ivory).block(0, .68, -.156, .052, .026, .009);
  } else if (has === 'scarf') {
    k.use('plain', tone).lathe(0, 0, [[.057, .753], [.074, .778], [.062, .809]], n)
      .tube([vec(.036, .781, .044), vec(.029, .735, .084), vec(.047, .626, .081)], .026, 6);
    if (close) k.use('plain', ivory).round(.046, .641, .081, .028, .028, .01, 6);
  }
}

function leg(k: Kit, { wear, low, shoes = '#3b3238', skin }: Look, side: number, close: boolean) {
  const x = side * (wear === 'skirt' ? .042 : .049);
  const n = close ? 8 : 4;
  const pants = wear === 'trousers' || !wear;
  profile(k, pants ? low : skin, x, [
    [.038, .028, .034], [.146, .035, .044, -.008], [.238, .032, .037, .005],
    [.356, .044, wear === 'skirt' ? .031 : .052], [.467, .049, wear === 'skirt' ? .024 : .061],
  ], n);
  if (wear === 'shorts') profile(k, low, x, [[.294, .05, .058], [.468, .051, .064]], n);
  if (close) {
    profile(k, pants ? low : ivory, x, [[.036, .033, .037], [pants ? .073 : .102, .034, .041, -.005]], n);
    profile(k, ivory, x, [[0, .035, .067, .021], [.013, .036, .069, .021]], n);
  }
  profile(k, shoes, x, [[close ? .012 : 0, .036, .068, .02], [.032, .035, .063, .018], [.057, .031, .035, -.003]], n);
}

function arm(k: Kit, look: Look, s: number, close: boolean) {
  const { top, skin, holds, tone } = look;
  const n = close ? 8 : 4;
  const short = look.wear === 'shorts' || look.cut === 'bun';
  const x = s * .145;
  const wrist = vec(x, .432, .037);
  const elbow = vec(s * .144, .582, -.017);
  k.use('plain', top).tube([vec(s * .074, .739, 0), vec(s * .114, .73, 0), short ? vec(s * .135, .642, -.011) : elbow], t => .041 - t * .008, n);
  if (close) k.ball(s * .112, .727, 0, .041, .044, .041, 7);
  k.use('plain', short ? skin : top).tube([short ? vec(s * .135, .652, -.011) : vec(s * .143, .598, -.016), elbow, wrist], t => .032 - .011 * t, n);
  if (close) {
    k.use('plain', ivory).tube(short ? [vec(s * .134, .659, -.01), vec(s * .135, .644, -.011)] : [vec(x, .454, .029), wrist], short ? .035 : .025, n);
    k.use('plain', skin).ball(s * .13, .415, .062, .01, .019, .012, 5);
  }
  k.use('plain', skin).ball(x, .414, .045, .022, .034, .024, n);
  if (holds !== 'bags' && !(holds === 'tote' && s > 0)) return;
  const out = s * .176;
  const colour = s < 0 ? ivory : tone ?? ivory;
  k.use('plain', colour).block(out, .181, .045, .058, .152, .144);
  k.use('plain', '#916549').tube([vec(out, .33, -.004), vec(x, .407, .045), vec(out, .33, .093)], .006, 4);
  if (close) {
    k.use('plain', '#916549').block(out, .309, .045, .061, .013, .147);
    k.use('plain', look.top).block(s * .206, .242, .045, .005, .05, .065);
  }
}

const buildWalker = (look: Look, close: boolean): Builder => k => {
  head(k, look, close);
  jacket(k, look, close);
  // Store the index ranges in a fixed order for the walking shader. Every
  // vertex of a carried bag follows its hand, even where it overlaps a knee.
  k.mark();
  if (look.wear === 'skirt') {
    profile(k, look.low, 0, [[.277, .137, .12], [.39, .116, .093], [.514, .094, .067]], close ? 16 : 8);
    if (close) profile(k, ivory, 0, [[.285, .137, .12], [.296, .135, .119]], 16);
  }
  for (const s of sides) leg(k.mark(), look, s, close);
  for (const s of sides) arm(k.mark(), look, s, close);
};

const build = (builder: Builder) => {
  const kit = new Kit();
  builder(kit);
  return kit.build();
};

export function walkerShape(look: Look, detailed = true, make = build) {
  const geometry = make(buildWalker(look, detailed));
  const ids = new Int8Array(geometry.attributes.position.count);
  const marks: number[] = geometry.userData.marks;
  const index = geometry.index!;
  // 0 torso, 1 skirt, ±2 legs, ±3 arms. Sign indicates the side of the body.
  [1, -2, 2, -3, 3].forEach((joint, part) => {
    for (let i = marks[part]; i < (marks[part + 1] ?? index.count); i++) ids[index.getX(i)] = joint;
  });
  geometry.setAttribute('joint', new BufferAttribute(ids, 1));
  return geometry;
}

export function walkerBatch(shape: ReturnType<typeof walkerShape>, paint: Material, count: number) {
  // Cities can be cached simultaneously. Keep the walk cycle local to this batch.
  const geometry = shape.clone();
  const gait = new InstancedBufferAttribute(new Float32Array(count * 2), 2);
  geometry.setAttribute('gait', gait);
  const mesh = new InstancedMesh(geometry, paint, count);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.addEventListener('dispose', () => geometry.dispose());
  return { mesh, gait };
}
