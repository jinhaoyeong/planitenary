import { BufferGeometry, Group, InstancedMesh, Object3D, type Material } from 'three';
import type { Builder } from './kit';
import { CREW, LEVEL, PERSON, buildingYard, houseSpot, puff, scaffold } from './models/town';

/**
 * A ticked thing on the checklist is built while you watch: scaffolding goes up,
 * the walls rise course by course with people at work on them, and once the
 * scaffolding is down the garden is laid out. It takes a few seconds.
 */

/** How long it all takes, in seconds, and how much faster it is taken down again. */
export const BUILD_TAKES = 3.2;
const TAKEN_DOWN = 4.5;
/** When the walls start to rise and are up, and when the garden is laid out. */
const [WALLS_FROM, WALLS_UP, GARDEN_FROM, GARDEN_DONE] = [0.4, 2.05, 2.3, 3.05];
/** A park has no walls: it is laid out from the start. */
const PARK_FROM = 0.2;
/** Out of the way of everything: nothing is cut off. */
export const WHOLE = 999;

const part = (at: number, from: number, to: number) => Math.max(0, Math.min(1, (at - from) / (to - from)));
const eased = (share: number) => share * share * (3 - 2 * share);
/** Shoots a little past where it stops. */
const popped = (share: number) => (share >= 1 ? 1 : 1 + 2.2 * (share - 1) ** 3 + 1.2 * (share - 1) ** 2);

/** A house in the order it is put up. */
export interface BuiltShape {
  geometry: BufferGeometry;
  /** Where in the shape the lawn ends and where the garden starts. */
  lawn: number;
  garden: number;
  /** How high each face of the house starts, from the ground up. */
  lows: Float32Array;
  high: number;
}

/** Puts the pieces of the house itself in the order of their height, so that a roof isn't there before its walls. */
export const inOrder = (geometry: BufferGeometry): BuiltShape => {
  const order = geometry.index!;
  const at = geometry.attributes.position;
  const [lawn, garden] = (geometry.userData.marks as number[] | undefined) ?? [0, order.count];
  // Faces that share a corner are one piece.
  const parents = new Map<number, number>();
  const rootOf = (spot: number): number => {
    let root = spot;
    while (parents.get(root) !== root) root = parents.get(root)!;
    while (spot !== root) {
      const next = parents.get(spot)!;
      parents.set(spot, root);
      spot = next;
    }
    return root;
  };
  const spotOf = (corner: number) => {
    const i = order.getX(corner);
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)].map((value) => Math.round(value * 2048) + 16384);
    const spot = (x * 65536 + y) * 65536 + z;
    if (!parents.has(spot)) parents.set(spot, spot);
    return spot;
  };
  const faces: { corners: [number, number, number]; spot: number; low: number }[] = [];
  for (let corner = lawn; corner < garden; corner += 3) {
    const [a, b, c] = [spotOf(corner), spotOf(corner + 1), spotOf(corner + 2)];
    parents.set(rootOf(b), rootOf(a));
    parents.set(rootOf(c), rootOf(a));
    faces.push({ corners: [order.getX(corner), order.getX(corner + 1), order.getX(corner + 2)], spot: a, low: 0 });
  }
  const lows = new Map<number, number>();
  let high = 0;
  for (const { corners, spot } of faces) {
    const root = rootOf(spot);
    for (const corner of corners) {
      const y = at.getY(corner);
      high = Math.max(high, y);
      lows.set(root, Math.min(lows.get(root) ?? Infinity, y));
    }
  }
  for (const face of faces) face.low = lows.get(rootOf(face.spot))!;
  faces.sort((a, b) => a.low - b.low);
  faces.forEach(({ corners }, i) => corners.forEach((corner, k) => order.setX(lawn + i * 3 + k, corner)));
  return { geometry, lawn, garden, lows: Float32Array.from(faces, ({ low }) => low), high };
};

/** How a house looks so far: which of its faces are there, and how high it has come. */
export interface Stage { from: number; count: number; top: number; stretch: number }
export const stageOf = ({ geometry, lawn, garden, lows, high }: BuiltShape, share: number): Stage | null => {
  const total = geometry.index!.count;
  if (share >= 1) return { from: 0, count: total, top: WHOLE, stretch: 1 };
  const at = share * BUILD_TAKES;
  const isPark = garden === lawn;
  if (at < (isPark ? PARK_FROM : WALLS_FROM)) return null;
  if (!isPark && at < GARDEN_FROM) {
    // Course by course: each goes on in one go, with a moment before the next.
    const courses = Math.max(6, Math.round(high * 11));
    const up = part(at, WALLS_FROM, WALLS_UP) * courses;
    const top = 0.03 + (high - 0.03) * Math.min(1, (Math.floor(up) + eased(part(up % 1, 0.25, 1))) / courses);
    let count = lows.length;
    while (count > 0 && lows[count - 1] >= top) count -= 1;
    const since = Math.max(0, at - WALLS_UP);
    return { from: lawn, count: count * 3, top: at >= WALLS_UP ? WHOLE : top, stretch: 1 + 0.075 * Math.sin(since * 26) * Math.exp(-since * 11) };
  }
  const laid = part(at, isPark ? PARK_FROM : GARDEN_FROM, GARDEN_DONE);
  return { from: 0, count: garden + Math.floor(((total - garden) / 3) * laid) * 3, top: WHOLE, stretch: 1 };
};
/** The site that was there before clears away first. */
export const siteLeft = (share: number) => 1 - eased(part(share * BUILD_TAKES, 0, 0.32));

/** How far it has come after a moment more. */
export const further = (share: number, to: number, elapsed: number) =>
  (to > share ? Math.min(1, share + elapsed / BUILD_TAKES) : Math.max(0, share - (elapsed / BUILD_TAKES) * TAKEN_DOWN));

export interface Job { x: number; z: number; share: number; kind: number; high: number }

const PUFFS = 9;
const LEVELS = 9;

/** The people, the scaffolding and the dust for as many plots as are being built on. */
export const makeBuilders = (shapeOf: (build: Builder) => BufferGeometry, material: Material, y: number) => {
  const group = new Group();
  const placer = new Object3D();
  const makeShapes = () => ({
    yards: [shapeOf(buildingYard(false)), shapeOf(buildingYard(true))],
    scaffold: shapeOf(scaffold),
    crew: CREW.map((poses) => poses.map((pose) => shapeOf(pose))),
    puff: shapeOf(puff),
  });
  let shapes: ReturnType<typeof makeShapes> | null = null;
  let room = 0;
  let meshes: { yards: InstancedMesh[]; scaffold: InstancedMesh; crew: InstancedMesh[][]; puffs: InstancedMesh } | null = null;
  const all = () => (meshes ? [...meshes.yards, meshes.scaffold, ...meshes.crew.flat(), meshes.puffs] : []);
  const make = (shape: BufferGeometry, most: number, casts = true) => {
    const mesh = new InstancedMesh(shape, material, most);
    mesh.count = 0;
    mesh.castShadow = casts;
    mesh.receiveShadow = casts;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  /** Room for this many plots at once. */
  const makeRoom = (plots: number) => {
    if (plots <= room) return;
    all().forEach((mesh) => { group.remove(mesh); mesh.dispose(); });
    room = plots;
    // Only made once there is a checklist to build.
    const { yards, scaffold: levels, crew, puff: dust } = shapes ??= makeShapes();
    meshes = {
      yards: yards.map((shape) => make(shape, plots)),
      scaffold: make(levels, plots * LEVELS),
      crew: crew.map((poses) => poses.map((shape) => make(shape, plots))),
      puffs: make(dust, plots * PUFFS, false),
    };
  };
  const put = (mesh: InstancedMesh, x: number, up: number, z: number, turn: number, sx: number, sy = sx, sz = sx) => {
    placer.position.set(x, y + up, z);
    placer.rotation.set(0, turn, 0);
    placer.scale.set(sx, sy, sz);
    placer.updateMatrix();
    mesh.setMatrixAt(mesh.count, placer.matrix);
    mesh.count += 1;
  };

  const show = (jobs: Job[]) => {
    if (!meshes) return;
    const { yards, scaffold: levels, crew, puffs } = meshes;
    if (!jobs.length && all().every(({ count }) => !count)) return;
    all().forEach((mesh) => { mesh.count = 0; });
    jobs.slice(0, room).forEach(({ x, z, share, kind, high }, no) => {
      const at = share * BUILD_TAKES;
      const isPark = high <= 0;
      const [hx, hz, wide, deep] = houseSpot(kind);
      const [w, d] = [wide + 0.16, deep + 0.16];
      // The yard makes room for the lawn.
      const yard = 1 - eased(part(at, GARDEN_FROM - 0.06, GARDEN_FROM + 0.16));
      if (yard > 0 && !isPark) put(yards[kind === 6 ? 1 : 0], x, 0, z, 0, 1, Math.max(0.001, yard));
      // Scaffolding, just ahead of the walls, and down again from the top.
      const up = part(at, WALLS_FROM, WALLS_UP) * high;
      const storeys = isPark ? 0 : Math.max(1, Math.min(LEVELS, Math.round((high * 0.86) / LEVEL)));
      let standing = 0;
      for (let i = 0; i < storeys; i += 1) {
        const comes = i === 0 ? part(at, 0.16, 0.42) : part(up, i * LEVEL - 0.34, i * LEVEL - 0.08);
        const goes = part(at, WALLS_UP + 0.06 + (storeys - 1 - i) * (0.16 / storeys), WALLS_UP + 0.2 + (storeys - 1 - i) * (0.16 / storeys));
        const size = Math.min(popped(comes), 1 - eased(goes)) * (comes > 0 ? 1 : 0);
        if (size <= 0.01) continue;
        put(levels, x + hx, 0.035 + i * LEVEL, z + hz, 0, w * (0.9 + 0.1 * size), size, d * (0.9 + 0.1 * size));
        if (goes === 0 && comes >= 1) standing = i + 1;
      }
      // One on top of it, one at the front with a hammer, one who brings the bricks.
      const beat = at * 3.6 + no * 0.37;
      const here = popped(part(at, 0.05, 0.3)) * (1 - part(at, GARDEN_DONE - 0.35, GARDEN_DONE - 0.1));
      if (here > 0.02) {
        const pose = (offset: number) => ((beat + offset) % 1 < 0.45 ? 0 : 1);
        const hop = (offset: number) => Math.max(0, Math.sin((beat + offset) * Math.PI * 2)) * 0.012;
        const top = standing * LEVEL + 0.035;
        const side = Math.sin(at * 1.5 + no) * w * 0.3;
        if (standing) put(crew[0][pose(0)], x + hx + side, top + hop(0), z + hz + d / 2 - 0.055, Math.PI, PERSON * here);
        else put(crew[0][pose(0)], x - 0.18, 0.035 + hop(0), z + 0.52, 0.6, PERSON * here);
        put(crew[1][pose(0.5)], x - 0.42, 0.035 + hop(0.5), z + 0.52, Math.PI - 0.35, PERSON * here);
        const walk = Math.sin(at * 2.6);
        put(crew[2][Math.floor(beat * 1.7) % 2], x + 0.24 + walk * 0.2, 0.035 + hop(0.2), z + 0.56, Math.cos(at * 2.6) > 0 ? Math.PI / 2 : -Math.PI / 2, PERSON * here);
      }
      // Dust: when the work starts, now and then along the walls, and most as the scaffolding comes down.
      for (let i = 0; i < PUFFS; i += 1) {
        const angle = i * 2.4 + kind;
        const [from, lasts, big] = i < 3 ? [i * 0.07, 0.5, 0.2] : i < 6 && !isPark ? [0.65 + (i - 3) * 0.45, 0.45, 0.13] : [(isPark ? 0.5 : WALLS_UP + 0.05) + (i - 6) * 0.05, 0.6, 0.24];
        const age = part(at, from, from + lasts);
        if (age <= 0 || age >= 1) continue;
        const reach = 0.72 + age * 0.22;
        const lift = i >= 3 && i < 6 ? up : 0;
        put(puffs, x + hx + Math.cos(angle) * reach * w * 0.62, 0.08 + lift + age * 0.16, z + hz + Math.sin(angle) * reach * d * 0.66, angle, big * Math.sin(Math.PI * Math.sqrt(age)));
      }
    });
    all().forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; });
  };
  return { group, makeRoom, show };
};
