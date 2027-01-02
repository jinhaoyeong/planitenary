import { InstancedMesh, Matrix4, type BufferGeometry, type Group, type Material } from 'three';
import type { BusStop, Drivers } from './drivers';
import { besideStreet } from './kerb';
import type { Land, Spot } from './land';
import { WALKERS } from './models/folk';
import { walkerBatch, walkerShape } from './models/walker';
import { shapeOf } from './shapes';
import { lightAt } from './signals';
import { Streets, type Arm, type Street } from './streets';

/**
 * The people in the streets. They keep to the pavement, go round corners,
 * wait at a crossing until cars have to stop and it is clear, and some wait
 * for a bus and get on when it comes. Only those near the spot looked at are
 * there at all.
 */

type Call = BusStop & { x: number; z: number; to: Spot };

interface Walker {
  look: number;
  tall: number;
  phase: number;
  stride: number;
  pace: number;
  /** Where it is, where it looks, and how much of it there is. */
  x: number;
  z: number;
  facing: number;
  shown: number;
  doing: 'walk' | 'corner' | 'wait' | 'cross' | 'queue' | 'board' | 'leave';
  /** The pavement it is on: beside which street, on which side, which way, and how far along. */
  street: Street;
  side: 1 | -1;
  way: 1 | -1;
  at: number;
  /** How far from the kerb it keeps. */
  off: number;
  /** Where it goes round a corner or over the road, and from where on it walks on. */
  to: Spot;
  then: { street: Street; side: 1 | -1; way: 1 | -1; at: number } | null;
  arm: Arm | null;
  crossed: Arm | null;
  stop: Call | null;
  slot: number;
  waited: number;
}

const lengthOf = ({ x, gap }: Street) => (x.length - 1) * gap;
let shapes: BufferGeometry[] | undefined;

export const startWalkers = ({ group, land, streets, stops, drivers, isTaken, material, shade, most, random, clock }: {
  group: Group;
  land: Land;
  streets: Streets;
  stops: Call[];
  drivers: Drivers;
  isTaken: (x: number, z: number) => boolean;
  material: Material;
  /** A soft shadow on the ground, and what it is drawn with. */
  shade: { shape: BufferGeometry; material: Material };
  most: number;
  random: () => number;
  clock: { now: number };
}) => {
  // Reuse the same set of people in every city. Reserve close-up geometry
  // for the streets around the camera target and simplify peripheral crowds.
  shapes ??= [false, true].flatMap(detail => WALKERS.map(look => walkerShape(look, detail, shapeOf)));
  const each = Math.ceil(most / WALKERS.length);
  const batches = shapes.map((shape) => walkerBatch(shape, material, each));
  const shades = new InstancedMesh(shade.shape, shade.material, each * WALKERS.length);
  shades.frustumCulled = false;
  shades.renderOrder = 1;
  const meshes = [...batches.map(({ mesh }) => mesh), shades];
  for (const mesh of meshes) {
    mesh.count = 0;
    group.add(mesh);
  }

  /** Where there is a pavement, for each side of a street; found out once it is needed. */
  const known = new Map<Street, [Uint8Array, Uint8Array]>();
  const paveOf = (street: Street, side: 1 | -1) => {
    let both = known.get(street);
    if (!both) {
      both = ([-1, 1] as const).map((own) => Uint8Array.from(street.x, (_, i) => {
        if (street.level[i] || street.deck[i] || street.sunk[i] || street.isTaken) return 0;
        const [x, z] = besideStreet(street, i * street.gap, own, 0.012);
        // On the inside of a hairpin the other arm of the same road can lie there.
        for (let j = 0; j < street.x.length; j += 1) if (Math.abs(j - i) * street.gap > 0.12 && Math.hypot(street.x[j] - x, street.z[j] - z) < street.half + 0.008) return 0;
        return land.isOn(x, z) && !land.isWet(x, z) && !isTaken(x, z) && streets.offRoad(x, z, street, 0.06) > 0.004 ? 1 : 0;
      })) as [Uint8Array, Uint8Array];
      known.set(street, both);
    }
    return both[side < 0 ? 0 : 1];
  };
  const isPaved = (street: Street, side: 1 | -1, at: number) => paveOf(street, side)[Math.max(0, Math.min(street.x.length - 1, Math.round(at / street.gap)))] === 1;
  const isWalked = ({ kind }: Street) => kind > 0 && kind < 4;

  let region: { x: number; z: number; reach: number } | null = null;
  /** Pieces of pavement in view, to set out from. */
  let starts: { street: Street; side: 1 | -1; at: number }[] = [];
  let near: Call[] = [];
  let all: Walker[] = [];

  const cornerOf = ({ street, isEnd, zebra, line }: Arm) => (isEnd ? lengthOf(street) - (zebra ?? line) : (zebra ?? line));
  /** The next street round the corner, for one who stands on this side of an arm. */
  const roundFrom = (arm: Arm, side: 1 | -1): { arm: Arm; side: 1 | -1 } | null => {
    const wayOf = ({ street: { x, z }, isEnd }: { street: Street; isEnd: boolean }) => {
      const [from, to] = isEnd ? [x.length - 1, Math.max(0, x.length - 5)] : [0, Math.min(x.length - 1, 4)];
      return Math.atan2(z[to] - z[from], x[to] - x[from]);
    };
    const own = wayOf(arm);
    // To its right as seen from the junction, or to its left.
    const turn = (arm.isEnd ? -side : side) as 1 | -1;
    let best: { off: number; street: Street; isEnd: boolean } | null = null;
    for (const other of arm.junction.arms) {
      if ((other.street === arm.street && other.isEnd === arm.isEnd) || other.street.kind > 3) continue;
      const off = ((wayOf(other) - own) * turn + Math.PI * 4) % (Math.PI * 2);
      if (!best || off < best.off) best = { off, ...other };
    }
    if (!best || !isWalked(best.street)) return null;
    return { arm: streets.armOf(best.street, best.isEnd), side: (best.isEnd ? turn : -turn) as 1 | -1 };
  };

  const setOut = (walker: Walker, isFirst: boolean) => {
    if (walker.stop) walker.stop = null;
    if (!starts.length) return;
    const { street, side, at } = starts[Math.floor(random() * starts.length)];
    Object.assign(walker, { street, side, at, way: random() < 0.5 ? 1 : -1, doing: 'walk', then: null, arm: null, crossed: null, shown: isFirst ? 1 : 0, waited: 0 });
    [walker.x, walker.z] = besideStreet(street, at, side, walker.off);
    const [nx, nz] = Streets.across(street, Math.min(street.x.length - 1, Math.round(at / street.gap)));
    walker.facing = Math.atan2(nz * walker.way, -nx * walker.way);
  };
  const queued = (stop: Call) => all.filter((walker) => walker.stop === stop && walker.doing === 'queue');
  const joinQueue = (walker: Walker, stop: Call) => {
    const taken = new Set(queued(stop).map(({ slot }) => slot));
    const slot = [0, 1, 2, 3].find((entry) => !taken.has(entry));
    if (slot === undefined) return false;
    const [tx, tz] = stop.to;
    // In a loose row before the bench.
    const [along, out] = [(slot - 1.6) * 0.027, 0.004 + (slot % 2) * 0.007];
    Object.assign(walker, { doing: 'queue', stop, slot, waited: 0, to: [stop.x + tz * along + tx * out, stop.z - tx * along + tz * out] });
    return true;
  };
  const leaveCrossing = (walker: Walker) => {
    if (walker.doing === 'cross' && walker.arm) walker.arm.people = Math.max(0, walker.arm.people - 1);
    walker.arm = null;
  };

  /** At a corner: over the road, round the corner, or back. */
  const decide = (walker: Walker) => {
    const { street, side, way } = walker;
    const arm = streets.armOf(street, way > 0);
    if (arm.zebra !== null && walker.crossed !== arm && random() < 0.42 && isPaved(street, -side as 1 | -1, walker.at)) {
      Object.assign(walker, { doing: 'wait', arm, waited: 0 });
      return;
    }
    const next = arm.junction.arms.length > 1 && !arm.junction.isRim ? roundFrom(arm, side) : null;
    if (next) {
      const at = cornerOf(next.arm);
      if (isPaved(next.arm.street, next.side, at)) {
        Object.assign(walker, { doing: 'corner', to: besideStreet(next.arm.street, at, next.side, walker.off), then: { street: next.arm.street, side: next.side, way: next.arm.isEnd ? -1 : 1, at } });
        return;
      }
    }
    walker.way = -way as 1 | -1;
  };
  /** Goes straight to a spot; tells whether it is there. */
  const goTo = (walker: Walker, [x, z]: Spot, pace: number, seconds: number) => {
    const [dx, dz] = [x - walker.x, z - walker.z];
    const away = Math.hypot(dx, dz);
    const step = pace * seconds;
    if (away <= step || away < 0.0015) {
      [walker.x, walker.z] = [x, z];
      return true;
    }
    walker.x += (dx / away) * step;
    walker.z += (dz / away) * step;
    turnTo(walker, dx, dz, seconds);
    return false;
  };
  const turnTo = (walker: Walker, dx: number, dz: number, seconds: number) => {
    const to = Math.atan2(dx, dz);
    walker.facing += Math.atan2(Math.sin(to - walker.facing), Math.cos(to - walker.facing)) * (1 - Math.exp(-seconds * 8));
  };

  const step = (seconds: number) => {
    if (!region) return;
    for (const walker of all) {
      const { street, side, way, pace, off } = walker;
      const isAway = Math.hypot(walker.x - region.x, walker.z - region.z) > region.reach * 1.12;
      if (isAway && walker.doing !== 'cross') {
        walker.shown -= seconds * 2.5;
        if (walker.shown <= 0) setOut(walker, false);
        continue;
      }
      if (walker.doing !== 'board') walker.shown = Math.min(1, walker.shown + seconds * 2.2);
      const { x: beforeX, z: beforeZ } = walker;
      switch (walker.doing) {
        case 'walk': {
          const before = walker.at;
          walker.at += pace * way * seconds;
          const arm = streets.armOf(street, way > 0);
          const corner = cornerOf(arm);
          if (!isPaved(street, side, walker.at + way * 0.02)) {
            walker.at = before;
            walker.way = -way as 1 | -1;
          } else if ((walker.at - corner) * way >= 0) {
            // Walked past it already, on the way from the junction: that corner is behind.
            if ((before - corner) * way <= 0) {
              walker.at = corner;
              decide(walker);
            }
          } else walker.crossed = null;
          const stop = near.find((entry) => entry.street === street && entry.way === side * (streets.isLeft ? -1 : 1) && Math.abs((entry.way > 0 ? entry.at : lengthOf(street) - entry.at) - walker.at) < pace * seconds);
          if (stop && walker.doing === 'walk' && random() < 0.6 && joinQueue(walker, stop)) break;
          const [x, z] = besideStreet(street, walker.at, side, off);
          turnTo(walker, x - walker.x, z - walker.z, seconds);
          [walker.x, walker.z] = [x, z];
          break;
        }
        case 'corner':
          if (goTo(walker, walker.to, pace, seconds) && walker.then) {
            const { then } = walker;
            Object.assign(walker, then, { then: null, doing: 'walk', crossed: null });
            const arm = streets.armOf(then.street, then.way < 0);
            if (arm.zebra !== null && random() < 0.4 && isPaved(then.street, -then.side as 1 | -1, then.at)) Object.assign(walker, { doing: 'wait', arm, waited: 0 });
          }
          break;
        case 'wait': {
          const arm = walker.arm!;
          walker.waited += seconds;
          const over = besideStreet(street, walker.at, -side, off);
          turnTo(walker, over[0] - walker.x, over[1] - walker.z, seconds);
          const needs = (street.half * 2 + off * 2) / (pace * 1.3) + 0.2;
          const isRed = arm.signal && lightAt(arm.signal, arm.turn, clock.now);
          if ((!isRed || (isRed.light === 'red' && isRed.left > needs)) && walker.waited > 0.5 && drivers.isClear(arm)) {
            arm.people += 1;
            Object.assign(walker, { doing: 'cross', to: over });
          } else if (walker.waited > 30) Object.assign(walker, { doing: 'walk', arm: null, crossed: arm, way: arm.isEnd ? -1 : 1 });
          break;
        }
        case 'cross':
          if (goTo(walker, walker.to, pace * 1.3, seconds)) {
            const arm = walker.arm!;
            leaveCrossing(walker);
            Object.assign(walker, { doing: 'walk', side: -side, crossed: arm, way: random() < 0.6 ? (arm.isEnd ? 1 : -1) : (arm.isEnd ? -1 : 1) });
            if (walker.way === (arm.isEnd ? 1 : -1)) decide(walker);
          }
          break;
        case 'queue': {
          const stop = walker.stop!;
          walker.waited += seconds;
          if (goTo(walker, walker.to, pace, seconds)) turnTo(walker, stop.to[0], stop.to[1], seconds);
          if (stop.bus && walker.waited > 1.5) Object.assign(walker, { doing: 'board', waited: -walker.slot * 0.45, to: [stop.x + stop.to[0] * 0.04, stop.z + stop.to[1] * 0.04] });
          break;
        }
        case 'board': {
          const stop = walker.stop!;
          walker.waited += seconds;
          if (walker.waited < 0) break;
          if (!stop.bus && walker.shown > 0.9) Object.assign(walker, { doing: 'leave', stop: null, then: null });
          else if (goTo(walker, walker.to, pace * 1.2, seconds)) {
            walker.shown -= seconds * 5;
            // Someone else gets off.
            if (walker.shown <= 0) Object.assign(walker, { doing: 'leave', shown: 0, stop: random() < 0.7 ? stop : null });
          }
          break;
        }
        case 'leave': {
          const { stop } = walker;
          if (!stop) {
            setOut(walker, false);
            break;
          }
          const at = stop.way > 0 ? stop.at : lengthOf(stop.street) - stop.at;
          const own = (stop.way * (streets.isLeft ? -1 : 1)) as 1 | -1;
          if (goTo(walker, besideStreet(stop.street, at, own, off), pace, seconds)) Object.assign(walker, { doing: 'walk', stop: null, street: stop.street, side: own, at, way: random() < 0.5 ? 1 : -1 });
          break;
        }
      }
      // Accumulate distance rather than projecting world coordinates on the
      // heading. This keeps the stride continuous around a corner.
      const walked = Math.min(Math.hypot(walker.x - beforeX, walker.z - beforeZ), pace * seconds * 1.3);
      walker.phase += 7.4 * walked / walker.tall;
      walker.stride += ((walked > 0 ? 1 : 0) - walker.stride) * Math.min(1, seconds * 9);
    }
  };
  const matrix = new Matrix4();
  const draw = () => {
    meshes.forEach((mesh) => { mesh.count = 0; });
    for (const { look, tall, x, z, facing, shown, phase, stride } of all) {
      const detailed = region && (x - region.x) ** 2 + (z - region.z) ** 2 < 2.6 ** 2;
      const { mesh, gait } = batches[look + (detailed ? WALKERS.length : 0)];
      const size = tall * Math.max(0, shown);
      if (size < 0.001 || mesh.count >= mesh.instanceMatrix.count) continue;
      const [cos, sin] = [Math.cos(facing) * size, Math.sin(facing) * size];
      const y = land.heightAt(x, z) + 0.003;
      matrix.set(cos, 0, sin, x, 0, size, 0, y, -sin, 0, cos, z, 0, 0, 0, 1);
      gait.setXY(mesh.count, Math.sin(phase) * stride, Math.cos(phase) * stride);
      mesh.setMatrixAt(mesh.count, matrix);
      mesh.count += 1;
      matrix.makeScale(size * 0.62, 1, size * 0.5).setPosition(x, y, z);
      shades.setMatrixAt(shades.count, matrix);
      shades.count += 1;
    }
    for (const { mesh, gait } of batches) if (mesh.count) gait.needsUpdate = true;
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = mesh.count > 0;
    }
  };

  return {
    meshes,
    /** For checks. */
    about: () => all.map(({ doing, x, z, shown, waited }) => ({ doing, x, z, shown, waited })),
    /** Gathers them round a spot; none when it is seen from too far. */
    lay(x: number, z: number, reach: number) {
      if (reach <= 0) {
        all.forEach(leaveCrossing);
        [region, all, near] = [null, [], []];
        draw();
        return;
      }
      region = { x, z, reach };
      const isNear = (px: number, pz: number) => Math.hypot(px - x, pz - z) < reach;
      near = stops.filter((stop) => isNear(stop.x, stop.z));
      starts = [];
      for (const street of streets.all) {
        if (!isWalked(street)) continue;
        const every = Math.max(1, Math.round(0.24 / street.gap));
        for (let i = every; i < street.x.length - 2; i += every) {
          if (!isNear(street.x[i], street.z[i])) continue;
          for (const side of [-1, 1] as const) if (paveOf(street, side)[i]) starts.push({ street, side, at: i * street.gap });
        }
      }
      const wanted = Math.min(each * WALKERS.length, Math.round(starts.length * 0.8));
      while (all.length > wanted) leaveCrossing(all.pop()!);
      while (all.length < wanted) {
        const walker = { look: all.length % WALKERS.length, phase: all.length * 2.4, stride: 0, tall: 0.046 + random() * 0.006, pace: 0.036 + random() * 0.018, off: 0.011 + random() * 0.009, doing: 'walk', stop: null } as Walker;
        all.push(walker);
        setOut(walker, true);
        const stop = near[Math.floor(random() * near.length * 2.5)];
        if (stop && joinQueue(walker, stop)) {
          [walker.x, walker.z] = walker.to;
          walker.facing = Math.atan2(stop.to[0], stop.to[1]);
        }
      }
    },
    move(passed: number) {
      if (passed) step(passed);
      draw();
    },
  };
};
