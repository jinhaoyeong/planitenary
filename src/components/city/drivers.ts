import { InstancedMesh, Matrix4 } from 'three';
import type { Land } from './land';
import { Streets, type Junction, type Street } from './streets';

/**
 * Cars and buses that drive on the streets. Each keeps to its own side and
 * lane, holds back behind the one in front, waits while another crosses, and
 * at every junction picks one of the roads that really leave it. It goes over
 * bridges, dips into tunnels and comes out at the other end; where a road
 * ends it turns round.
 */

interface Car {
  street: Street;
  /** 1 from a to b, -1 back. */
  way: 1 | -1;
  /** How far along the street, in the way it goes. */
  at: number;
  /** 0 beside the middle line, 1 beside the kerb. */
  lane: number;
  pace: number;
  speed: number;
  size: number;
  isBus: boolean;
  /** The street it came from, for its back wheels. */
  before: { street: Street; way: 1 | -1 } | null;
  /** The street it is about to turn into, chosen in time to see who is there. */
  next: { street: Street; way: 1 | -1 } | null;
  /** Where its front and its back are. */
  front: [number, number];
  back: [number, number];
  /** How much of it shows: none in a tunnel or beyond the edge. */
  shown: number;
  /** The junction it has the right of way at, and how long it has waited for one. */
  holds: Junction | null;
  waited: number;
}

/** Only the widest roads have room for two cars beside each other; elsewhere all drive in one line. */
const laneIn = (street: Street, { lane }: Pick<Car, 'lane'>) => (street.kind < 1 ? lane : 1);
const lengthOf = ({ x, gap }: Street) => (x.length - 1) * gap;
/** From its middle to its nose. */
const noseOf = ({ isBus, size }: Pick<Car, 'isBus' | 'size'>) => size * (isBus ? 0.5 : 0.49);

export interface Drivers { move: (seconds: number) => void }

export const startDrivers = ({ land, streets, meshes: [cars, buses], isLeft, random, around }: {
  land: Land;
  streets: Streets;
  /** For cars, and for buses. */
  meshes: [InstancedMesh, InstancedMesh];
  /** Whether they keep left there. */
  isLeft: boolean;
  random: () => number;
  /** Most of them start round here. */
  around: { x: number; z: number; reach: number };
}): Drivers => {
  const side = isLeft ? -1 : 1;
  const isOpen = ({ kind, isTaken, x }: Street) => kind < 4 && !isTaken && x.length > 3;
  const open = streets.all.filter(isOpen);
  /** Streets one can come to and leave again; a lone one between two buildings has no traffic. */
  const weights = open.map((street) => {
    const middle = street.x.length >> 1;
    const away = Math.hypot(street.x[middle] - around.x, street.z[middle] - around.z);
    const isLonely = [street.a, street.b].every((id) => streets.junctions[id].arms.filter(({ street: other }) => isOpen(other)).length < 2);
    return (isLonely && lengthOf(street) < 2.5 ? 0 : lengthOf(street)) * [1.5, 1.35, 1, 0.55][street.kind] / (1 + (away / around.reach) ** 2 * 1.6);
  });
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const all: Car[] = [];
  const most = Math.min(cars.instanceMatrix.count, Math.round(open.reduce((sum, street) => sum + lengthOf(street), 0) / 1.9));

  /** The middle of its lane at a distance along a street. */
  const laneAt = (street: Street, way: 1 | -1, at: number, lane: number): [number, number] => {
    const { x, z, gap, kind, half } = street;
    const last = x.length - 1;
    const step = Math.max(0, Math.min(last, way > 0 ? at / gap : last - at / gap));
    const low = Math.min(last - 1, Math.floor(step));
    const t = step - low;
    const [ax, az] = Streets.across(street, low);
    const [bx, bz] = Streets.across(street, low + 1);
    const off = half * (kind < 1 ? 0.22 + lane * 0.52 : kind < 3 ? 0.48 : 0.57) * way * side;
    return [x[low] + (x[low + 1] - x[low]) * t + (ax + (bx - ax) * t) * off, z[low] + (z[low + 1] - z[low]) * t + (az + (bz - az) * t) * off];
  };

  for (let tries = 0; tries < most * 5 && all.length < most && total; tries += 1) {
    let pick = random() * total;
    const street = open[weights.findIndex((weight) => (pick -= weight) <= 0)] ?? open[0];
    const isBus = street.kind < 3 && random() < 0.13;
    const at = random() * lengthOf(street);
    const way = random() < 0.5 ? 1 : -1;
    const lane = random() < 0.5 && !isBus ? 0 : 1;
    if (all.some((other) => other.street === street && other.way === way && laneIn(street, other) === laneIn(street, { lane }) && Math.abs(other.at - at) < 0.3)) continue;
    const front = laneAt(street, way, at, lane);
    all.push({ street, way, at, lane, isBus, pace: (isBus ? 0.24 : 0.28 + random() * 0.14) * [1.35, 1.1, 1, 0.8][street.kind], speed: 0.2, size: isBus ? 0.175 : 0.094 + random() * 0.012, before: null, next: null, front, back: laneAt(street, way, at - 0.1, lane), shown: 0, holds: null, waited: 0 });
  }
  const held = new Map<Junction, Car>();
  const fleets = [all.filter(({ isBus }) => !isBus), all.filter(({ isBus }) => isBus)];
  cars.count = fleets[0].length;
  buses.count = Math.min(buses.instanceMatrix.count, fleets[1].length);

  /** The way out of a junction: straight on as a rule, rather a larger road than a smaller one, and back only where there is no other. */
  const chooseNext = (car: Car): { street: Street; way: 1 | -1 } => {
    const { street, way } = car;
    const isEnd = way > 0;
    const junction = streets.junctions[isEnd ? street.b : street.a];
    const { x, z } = street;
    const last = x.length - 1;
    const [i, j] = isEnd ? [last, Math.max(0, last - 3)] : [0, Math.min(last, 3)];
    const [inX, inZ] = [x[i] - x[j], z[i] - z[j]];
    let sum = 0;
    const ways = junction.arms.flatMap(({ street: other, isEnd: isOtherEnd }) => {
      if ((other === street && isOtherEnd === isEnd) || !isOpen(other)) return [];
      const end = other.x.length - 1;
      const [from, to] = isOtherEnd ? [end, Math.max(0, end - 3)] : [0, Math.min(end, 3)];
      const [outX, outZ] = [other.x[to] - other.x[from], other.z[to] - other.z[from]];
      const straight = (inX * outX + inZ * outZ) / (Math.hypot(inX, inZ) * Math.hypot(outX, outZ) || 1);
      if (straight < -0.8) return [];
      const weight = Math.exp(straight * 2.2) * [2.4, 1.9, 1.3, 0.7][other.kind] * (other.kind > 2 && car.isBus ? 0.1 : 1);
      sum += weight;
      return [{ street: other, way: (isOtherEnd ? -1 : 1) as 1 | -1, weight }];
    });
    let pick = random() * sum;
    return ways.find(({ weight }) => (pick -= weight) <= 0) ?? ways[0] ?? { street, way: -way as 1 | -1 };
  };

  /** The height under a spot of a car, this far behind its nose. */
  const heightOf = (car: Car, x: number, z: number, behind: number) => {
    let { street, way } = car;
    let at = car.at - behind;
    if (at < 0 && car.before) {
      ({ street, way } = car.before);
      at += lengthOf(street);
    }
    const last = street.x.length - 1;
    const step = Math.max(0, Math.min(last - 0.001, way > 0 ? at / street.gap : last - at / street.gap));
    const low = Math.floor(step);
    const own = street.y[low] + (street.y[low + 1] - street.y[low]) * (step - low);
    if (street.deck[low] && street.deck[low + 1]) return own + 0.011;
    if (street.level[low] < 0 || street.level[low + 1] < 0 || land.isWet(x, z)) return own + 0.004;
    const ground = land.heightAt(x, z) + 0.004;
    return street.deck[low] || street.deck[low + 1] ? Math.max(own + 0.011, ground) : ground;
  };

  let clock = -1;
  const step = (seconds: number) => {
    for (const car of all) {
      const { street, way } = car;
      const length = lengthOf(street);
      const nose = noseOf(car);
      const junction = streets.junctions[way > 0 ? street.b : street.a];
      const left = length - car.at;
      if (left < 0.5) car.next ??= chooseNext(car);
      const { next } = car;
      // Behind another it keeps its distance, also from those in the street it turns into.
      let goal = car.pace;
      for (const other of all) {
        if (other === car) continue;
        const isSame = other.street === street && other.way === way && laneIn(street, other) === laneIn(street, car);
        const isNext = !isSame && next && left < 0.4 && other.street === next.street && other.way === next.way && laneIn(next.street, other) === laneIn(next.street, car) && other.at < 0.3;
        // Two that come to the same place from different sides: the nearer one goes first.
        const isMerging = !isSame && !isNext && next && other.next && left < 0.3 && other.next.street === next.street && other.next.way === next.way && laneIn(next.street, other) === laneIn(next.street, car) && (other.street !== street || other.way !== way);
        if (isMerging) {
          const theirs = lengthOf(other.street) - other.at;
          if (theirs < left || (theirs === left && all.indexOf(other) < all.indexOf(car))) goal = Math.min(goal, Math.max(0.02, (left - theirs - nose - noseOf(other) - 0.035) * 2.4));
          continue;
        }
        if (!isSame && !isNext) continue;
        const ahead = isSame ? other.at - car.at : left + other.at;
        if (ahead <= 0 || (ahead === 0 && other.at === car.at)) continue;
        goal = Math.min(goal, Math.max(0, (ahead - nose - noseOf(other) - 0.035) * 2.4));
      }
      // At a crossing one goes at a time.
      const isCrossing = junction.arms.length > 2 && junction.arms.filter((arm) => isOpen(arm.street)).length > 2;
      const stop = Math.min(length * 0.45, junction.half + 0.05);
      if (car.holds && car.holds !== junction && car.at > car.holds.half + nose + 0.03) {
        held.delete(car.holds);
        car.holds = null;
      }
      if (isCrossing && left < stop + 0.2 && car.holds !== junction) {
        const other = held.get(junction);
        const isFree = !other || other === car || (other.way === way && other.street === street) || car.waited > 3.5;
        if (isFree && left < stop + nose + 0.08) {
          if (car.holds) held.delete(car.holds);
          held.set(junction, car);
          car.holds = junction;
          car.waited = 0;
        } else if (!isFree) {
          car.waited += seconds;
          goal = Math.min(goal, Math.max(0, (left - stop - nose) * 2));
        }
      }
      // Slower through bends and round corners.
      const drag = Math.hypot(car.front[0] - car.back[0], car.front[1] - car.back[1]) || 1;
      const ahead = laneAt(street, way, Math.min(length, car.at + 0.05), car.lane);
      const bend = Math.abs(((car.front[0] - car.back[0]) * (ahead[1] - car.front[1]) - (car.front[1] - car.back[1]) * (ahead[0] - car.front[0])) / (drag * (Math.hypot(ahead[0] - car.front[0], ahead[1] - car.front[1]) || 1)));
      goal *= 1 - Math.min(0.55, bend * 0.7);
      car.speed += Math.max(-seconds * 1.6, Math.min(seconds * 0.35, goal - car.speed));
      car.at += car.speed * seconds;
      if (car.at >= length) {
        const turn = car.next ?? chooseNext(car);
        const isBack = turn.street === street && turn.way === -way;
        car.before = { street, way };
        Object.assign(car, turn, { next: null, at: isBack ? 0 : car.at - length, pace: (car.pace / [1.35, 1.1, 1, 0.8][street.kind]) * [1.35, 1.1, 1, 0.8][turn.street.kind] });
      }
      // The nose follows the lane as if on a short string, and the back follows the nose: so it turns the way a car does.
      const goalSpot = laneAt(car.street, car.way, car.at, car.lane);
      const pull = (spot: [number, number], to: [number, number], rope: number) => {
        const away = Math.hypot(to[0] - spot[0], to[1] - spot[1]);
        if (away <= rope) return;
        spot[0] = to[0] + ((spot[0] - to[0]) / away) * rope;
        spot[1] = to[1] + ((spot[1] - to[1]) / away) * rope;
      };
      pull(car.front, goalSpot, 0.035);
      pull(car.back, car.front, car.size * 0.62);
      const i = Math.round(Math.min(car.street.x.length - 1, car.at / car.street.gap));
      const here = car.way > 0 ? i : car.street.x.length - 1 - i;
      const end = streets.junctions[car.way > 0 ? car.street.b : car.street.a];
      const start = streets.junctions[car.way > 0 ? car.street.a : car.street.b];
      const isOut = (end.isRim && lengthOf(car.street) - car.at < 0.12) || (start.isRim && car.at < 0.12);
      const isUnder = car.street.level[here] < 0 && car.street.level[Math.max(0, Math.min(car.street.x.length - 1, here - car.way))] < 0;
      car.shown = Math.max(0, Math.min(1, car.shown + (isOut || isUnder ? -seconds * 9 : seconds * 5)));
    }
  };

  const matrix = new Matrix4();
  const draw = () => {
    [cars, buses].forEach((mesh, fleet) => {
      for (let i = 0; i < mesh.count; i += 1) {
        const car = fleets[fleet][i];
        const { front, back, size, shown } = car;
        const length = Math.hypot(front[0] - back[0], front[1] - back[1]) || 1;
        const [cos, sin] = [(front[0] - back[0]) / length, (front[1] - back[1]) / length];
        const wide = size * (car.isBus ? 0.11 : 0.18);
        // A height for each wheel, so it lies on the slope the way the road does.
        const [fl, fr, bl, br] = [[front, -1, 0.02], [front, 1, 0.02], [back, -1, 0.02 + size * 0.62], [back, 1, 0.02 + size * 0.62]].map(([spot, s, behind]) => {
          const [x, z] = spot as [number, number];
          return heightOf(car, x - sin * wide * (s as number), z + cos * wide * (s as number), behind as number);
        });
        const rise = (fl + fr - bl - br) / 2 / (size * 0.62);
        const roll = (fr + br - fl - bl) / 2 / (wide * 2);
        const ahead = 1 / Math.hypot(1, rise);
        const own = size * shown;
        const [fx, fy, fz] = [cos * ahead, rise * ahead, sin * ahead];
        const beside = 1 / Math.hypot(1, roll);
        const [sx, sy, sz] = [-sin * beside, roll * beside, cos * beside];
        const [ux, uy, uz] = [sy * fz - sz * fy, sz * fx - sx * fz, sx * fy - sy * fx];
        matrix.set(
          fx * own, ux * own, sx * own, (front[0] + back[0]) / 2,
          fy * own, uy * own, sy * own, (fl + fr + bl + br) / 4,
          fz * own, uz * own, sz * own, (front[1] + back[1]) / 2,
          0, 0, 0, 1,
        );
        mesh.setMatrixAt(i, matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
  };
  // On their way already when they are first seen.
  for (let i = 0; i < 40; i += 1) step(0.05);
  return {
    move(seconds) {
      const passed = clock < 0 ? 0 : Math.max(0, Math.min(0.12, seconds - clock));
      clock = seconds;
      if (passed > 0) step(passed);
      draw();
    },
  };
};
