import { Color, InstancedBufferAttribute, InstancedMesh, Matrix4 } from 'three';
import type { Land } from './land';
import { lightAt } from './signals';
import { Streets, TWO_LANES, type Arm, type Junction, type Street } from './streets';

/**
 * Cars and buses that drive on the streets. Each keeps to its own side and
 * lane and brakes in time for the one in front, for a red light and for
 * people on a crossing. At every junction it picks one of the roads that
 * really leave it, shows which way it turns, and lets others go first where
 * it has to. Buses call at their stops. It goes over bridges, dips into
 * tunnels and comes out at the other end; where a road ends it turns round.
 */

/** A bus stop: how far along its street, in the way the buses go there. */
export interface BusStop { street: Street; way: 1 | -1; at: number; /** The bus that stands there now. */ bus: object | null }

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
  next: Way | null;
  /** Which way it last turned, and shows until it is round the corner. */
  turned: number;
  /** How hard it speeds up or, below nothing, brakes. */
  push: number;
  /** How far it has pulled over to the kerb, how long it still stands at a stop, and the last one it called at. */
  aside: number;
  /** The side it blinks to as it pulls over or out again. */
  over: number;
  stands: number;
  served: BusStop | null;
  /** How long it has not moved. */
  stood: number;
  /** Where its front and its back are. */
  front: [number, number];
  back: [number, number];
  /** How much of it shows: none in a tunnel or beyond the edge. */
  shown: number;
  /** The junction it has the right of way at, and how long it has waited for one. */
  holds: Junction | null;
  waited: number;
}

/** A street and which way along it; and how sharp the turn into it is: above nothing to the right. */
interface Way { street: Street; way: 1 | -1; bend: number }

/** Only the widest roads have room for two cars beside each other; elsewhere all drive in one line. */
const hasTwo = ({ kind, half }: Street) => kind < 1 && half >= TWO_LANES;
const laneIn = (street: Street, { lane }: Pick<Car, 'lane'>) => (hasTwo(street) ? lane : 1);
const lengthOf = ({ x, gap }: Street) => (x.length - 1) * gap;
/** From its middle to its nose. */
const noseOf = ({ isBus, size }: Pick<Car, 'isBus' | 'size'>) => size * (isBus ? 0.5 : 0.49);

export interface Drivers {
  move: (passed: number) => void;
  /** Whether no car is about to drive over a crossing. */
  isClear: (arm: Arm) => boolean;
  /** For checks. */
  about: () => { x: number; z: number; speed: number; stood: number; isBus: boolean; stands: number; shown: number; street: Street; way: 1 | -1; at: number; nose: number; lane: number }[];
  /** Brings some that drive far away to the streets round this spot, so that there is traffic where one looks. */
  gather: (x: number, z: number, reach: number) => void;
}
/** How hard they speed up and brake as a rule, and how much road they leave to the one in front when they stand. */
const [GO, BRAKE] = [0.27, 0.5];
const GAP = 0.034;
/**
 * How hard to brake for something this far ahead that moves this fast: the
 * more, the nearer it is and the quicker one comes closer. (The "intelligent
 * driver model" of traffic research.)
 */
const brakeFor = (road: number, speed: number, ahead: number, rest: number, seconds: number) => {
  const wanted = rest + Math.max(0, speed * seconds + (speed * (speed - ahead)) / (2 * Math.sqrt(GO * BRAKE)));
  return GO * (wanted / Math.max(0.004, road)) ** 2;
};

export const startDrivers = ({ land, streets, meshes: [cars, buses], near, detail, isLeft, random, around, stops, clock }: {
  land: Land;
  streets: Streets;
  /** For cars, and for buses. */
  meshes: [InstancedMesh, InstancedMesh];
  near: [[InstancedMesh, InstancedMesh], [InstancedMesh]];
  detail: { x: number; z: number; radius2: number };
  /** Whether they keep left there. */
  isLeft: boolean;
  random: () => number;
  /** Most of them start round here. */
  around: { x: number; z: number; reach: number };
  stops: BusStop[];
  /** The time in this city, by which the lights change too. */
  clock: { now: number };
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
  const laneAt = (street: Street, way: 1 | -1, at: number, lane: number, aside = 0): [number, number] => {
    const { x, z, gap, kind, half } = street;
    const last = x.length - 1;
    const step = Math.max(0, Math.min(last, way > 0 ? at / gap : last - at / gap));
    const low = Math.min(last - 1, Math.floor(step));
    const t = step - low;
    const [ax, az] = Streets.across(street, low);
    const [bx, bz] = Streets.across(street, low + 1);
    const own = half * (hasTwo(street) ? 0.26 + lane * 0.5 : kind < 3 ? 0.51 : 0.62);
    const off = (own + Math.max(0, half - 0.027 - own) * aside) * way * side;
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
    all.push({ street, way, at, lane, isBus, pace: (isBus ? 0.24 : 0.28 + random() * 0.14) * [1.35, 1.1, 1, 0.8][street.kind], speed: 0.2, size: isBus ? 0.175 : 0.088 + random() * 0.011, before: null, next: null, turned: 0, push: 0, aside: 0, over: 0, stands: 0, served: null, stood: 0, front, back: laneAt(street, way, at - 0.1, lane), shown: 0, holds: null, waited: 0 });
  }
  const held = new Map<Junction, Car>();
  const fleets = [all.filter(({ isBus }) => !isBus), all.filter(({ isBus }) => isBus)];

  /** The way out of a junction: straight on as a rule, rather a larger road than a smaller one, and back only where there is no other. */
  const chooseNext = (car: Car): Way => {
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
      const bend = (outZ * inX - outX * inZ) / (Math.hypot(inX, inZ) * Math.hypot(outX, outZ) || 1);
      return [{ street: other, way: (isOtherEnd ? -1 : 1) as 1 | -1, bend, weight }];
    });
    let pick = random() * sum;
    return ways.find(({ weight }) => (pick -= weight) <= 0) ?? ways[0] ?? { street, way: -way as 1 | -1, bend: 0 };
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
    if (street.sunk[low] || street.sunk[low + 1]) return own + 0.007;
    if (street.level[low] < 0 || street.level[low + 1] < 0 || land.isWet(x, z)) return own + 0.004;
    const ground = land.heightAt(x, z) + 0.004;
    return street.deck[low] || street.deck[low + 1] ? Math.max(own + 0.011, ground) : ground;
  };

  /** Who is in which street, so that nobody has to look at everybody. */
  const inStreet = new Map<Street, Car[]>();
  const carsIn = (street: Street) => inStreet.get(street) ?? [];
  const sortCars = () => {
    inStreet.clear();
    for (const car of all) {
      const list = inStreet.get(car.street);
      if (list) list.push(car);
      else inStreet.set(car.street, [car]);
    }
  };
  const stopsOf = new Map<Street, BusStop[]>();
  for (const stop of stops) stopsOf.set(stop.street, [...(stopsOf.get(stop.street) ?? []), stop]);

  /** How hard it has to brake for others, for a stop and for the coming junction; and how far it may go at the most. */
  const lookAhead = (car: Car, seconds: number): { brake: number; room: number } => {
    const { street, way, next } = car;
    const nose = noseOf(car);
    const left = lengthOf(street) - car.at;
    const lane = laneIn(street, car);
    let brake = 0;
    let room = Infinity;
    /** It has to be able to stop after this much road. */
    const stopIn = (road: number) => {
      brake = Math.max(brake, brakeFor(road + 0.012, car.speed, 0, 0.012, 0.12));
      room = Math.min(room, Math.max(0, road));
    };
    /** It keeps its distance from another, whose tail is this far from its nose. */
    const follow = (road: number, speed: number) => {
      brake = Math.max(brake, brakeFor(road, car.speed, speed, GAP, 0.32));
      room = Math.min(room, Math.max(0, road - 0.012));
    };
    for (const other of carsIn(street)) {
      if (other === car || other.way !== way || other.at < car.at || (other.at === car.at && all.indexOf(other) < all.indexOf(car))) continue;
      // Also from one beside it, where two lanes become one.
      if (laneIn(street, other) !== lane && !(next && left < 0.5 && other.next?.street === next.street && other.next.way === next.way && laneIn(next.street, other) === laneIn(next.street, car))) continue;
      follow(other.at - car.at - nose - noseOf(other), other.speed);
    }
    // A bus pulls over for its stop, and stands there for a while.
    if (car.isBus) {
      const stop = stopsOf.get(street)?.find((entry) => entry.way === way && entry !== car.served && entry.at > car.at - 0.02);
      const road = stop ? stop.at - car.at : Infinity;
      if (stop && road < 0.8) stopIn(road + 0.004);
      if (stop && road < 0.012 && car.speed < 0.02) {
        car.stands = 4.5;
        car.served = stop;
        stop.bus = car;
      }
      if (car.stands > 0) {
        car.stands -= seconds;
        stopIn(0);
        if (car.stands <= 0 && car.served?.bus === car) car.served.bus = null;
      }
      const isPulling = car.stands > 0.4 || road < 0.34;
      car.over = car.stands <= 0 && road < 0.5 ? side : (car.stands > 0 && car.stands < 1.2) || (car.stands <= 0 && car.aside > 0.12) ? -side : 0;
      car.aside += Math.max(-seconds * 1.1, Math.min(seconds * 1.1, (isPulling ? 1 : 0) - car.aside)) * Math.min(1, car.speed * 5);
    }
    // People on the crossing just behind the corner it came round.
    const from = streets.armOf(street, way < 0);
    if (from.people && from.zebra !== null && car.at + nose < from.zebra) stopIn(from.zebra - 0.026 - car.at - nose);
    const arm = streets.armOf(street, way > 0);
    const { junction, signal } = arm;
    const isCrossing = junction.arms.length > 2 && junction.arms.filter((entry) => isOpen(entry.street)).length > 2;
    if (left > 1.1) return { brake, room };
    const road = left - arm.line - nose;
    /** Its nose is over the line: there is no going back. */
    const isIn = road < -0.012;
    const out = next && streets.armOf(next.street, next.way < 0);
    if (next && left < 0.75) {
      const nextLane = laneIn(next.street, car);
      let last = Infinity;
      for (const other of carsIn(next.street)) {
        if (other === car || other.way !== next.way || laneIn(next.street, other) !== nextLane) continue;
        follow(left + other.at - nose - noseOf(other), other.speed);
        if (other.speed < 0.05) last = Math.min(last, other.at - noseOf(other));
      }
      // Two that come to the same place from different sides: the nearer one goes first.
      for (const { street: from, isEnd } of junction.arms) {
        for (const other of carsIn(from)) {
          if (other === car || other.next?.street !== next.street || other.next.way !== next.way || laneIn(next.street, other) !== nextLane || (from === street && other.way === way) || other.way !== (isEnd ? 1 : -1)) continue;
          const theirs = lengthOf(from) - other.at;
          const isTheirTurn = theirs < left || (theirs === left && all.indexOf(other) < all.indexOf(car));
          if (isTheirTurn && left < 0.4 && theirs < 0.4 && car.stood < 12) follow(left - theirs - nose - noseOf(other), other.speed);
        }
      }
      if (isCrossing && !isIn && last < (out?.line ?? 0) + nose * 2 + 0.02 && car.stood < 20) stopIn(road);
      // People on the crossing it comes to behind the corner.
      if (isIn && out?.people && out.zebra !== null && left + out.zebra > 0.02 + nose) stopIn(left + out.zebra - 0.03 - nose);
    }
    if (isIn) return { brake, room };
    if (arm.people) stopIn(road);
    if (signal) {
      const { light } = lightAt(signal, arm.turn, clock.now);
      if (light === 'red' || (light === 'amber' && road > (car.speed * car.speed) / (2.4 * BRAKE))) stopIn(road);
      else if (next && road < 0.3) {
        if (out?.people) stopIn(road);
        // Across the way of those who come towards it: they go first.
        if (next.bend * side < -0.35 && car.stood < 9) {
          const isComing = signal.arms.some((other) => other !== arm && other.turn === arm.turn && other.street !== next.street && carsIn(other.street).some((entry) => {
            const theirs = lengthOf(other.street) - entry.at;
            return entry.way === (other.isEnd ? 1 : -1) && theirs < 0.62 && (entry.speed > 0.05 || theirs < other.line) && !(entry.next && entry.next.bend * side < -0.35);
          }));
          if (isComing) stopIn(road);
        }
      }
    } else if (isCrossing) {
      // Without lights one goes at a time.
      if (car.holds !== junction && road < 0.4) {
        const other = held.get(junction);
        const isFree = !other || other === car || (other.way === way && other.street === street) || car.waited > 3.5;
        if (isFree && !(out?.people && car.waited < 6) && road < 0.12) {
          if (car.holds) held.delete(car.holds);
          held.set(junction, car);
          car.holds = junction;
          car.waited = 0;
        } else {
          if (road < 0.12) car.waited += seconds;
          stopIn(road);
        }
      }
    }
    return { brake, room };
  };

  const step = (seconds: number) => {
    sortCars();
    for (const car of all) {
      const { street, way } = car;
      const length = lengthOf(street);
      const junction = streets.junctions[way > 0 ? street.b : street.a];
      if (length - car.at < 0.8) car.next ??= chooseNext(car);
      if (car.holds && car.holds !== junction && car.at > car.holds.half + noseOf(car) + 0.03) {
        if (held.get(car.holds) === car) held.delete(car.holds);
        car.holds = null;
      }
      const { brake, room } = lookAhead(car, seconds);
      // Slower through bends and round corners.
      const drag = Math.hypot(car.front[0] - car.back[0], car.front[1] - car.back[1]) || 1;
      const ahead = laneAt(street, way, Math.min(length, car.at + 0.05), car.lane, car.aside);
      const bend = Math.abs(((car.front[0] - car.back[0]) * (ahead[1] - car.front[1]) - (car.front[1] - car.back[1]) * (ahead[0] - car.front[0])) / (drag * (Math.hypot(ahead[0] - car.front[0], ahead[1] - car.front[1]) || 1)));
      const wish = car.pace * (1 - Math.min(0.55, bend * 0.7));
      // It has weight: the pedal goes down and up again, not on and off.
      const push = Math.max(-1.6, (car.speed > wish ? Math.max(-BRAKE, (wish - car.speed) * 3) : (car.isBus ? 0.65 : 1) * GO * (1 - (car.speed / wish) ** 4)) - brake);
      car.push += (push - car.push) * Math.min(1, seconds * (push < car.push ? 16 : 8));
      car.speed = Math.max(0, car.speed + car.push * seconds);
      if (room < 0.002) car.speed = 0;
      if (!car.speed) car.push = Math.max(0, car.push);
      car.at += Math.min(car.speed * seconds, room);
      car.stood = car.speed < 0.01 && !car.stands ? car.stood + seconds : 0;
      if (car.at > 0.16 + noseOf(car)) car.turned = 0;
      if (car.at >= length) {
        const turn = car.next ?? chooseNext(car);
        const isBack = turn.street === street && turn.way === -way;
        car.before = { street, way };
        const { bend: turned, ...on } = turn;
        Object.assign(car, on, { next: null, turned, at: isBack ? 0 : car.at - length, pace: (car.pace / [1.35, 1.1, 1, 0.8][street.kind]) * [1.35, 1.1, 1, 0.8][turn.street.kind] });
      }
      // The nose follows the lane as if on a short string, and the back follows the nose: so it turns the way a car does.
      const goalSpot = laneAt(car.street, car.way, car.at, car.lane, car.aside);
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

  /** What each shows: brake lamps, and the blinkers left and right. */
  const batch = (mesh: InstancedMesh) => {
    const lit = new InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count * 3), 3);
    mesh.geometry.setAttribute('lit', lit);
    return { mesh, lit };
  };
  // Keep each driver’s paint as vehicles move between batches.
  const groups = [cars, buses].map((mesh, fleet) => {
    const count = Math.min(fleets[fleet].length, mesh.instanceMatrix.count);
    const colours = Array.from({ length: count }, (_, i) => {
      const colour = new Color();
      mesh.getColorAt(i, colour);
      return colour;
    });
    return { colours, distant: batch(mesh), nearby: near[fleet].map(batch) };
  });
  const batches = groups.flatMap(({ distant, nearby }) => [distant, ...nearby]);
  const matrix = new Matrix4();
  const draw = () => {
    for (const { mesh } of batches) mesh.count = 0;
    groups.forEach(({ colours, distant, nearby }, fleet) => {
      for (let i = 0; i < colours.length; i += 1) {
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
        // Its nose goes down when it brakes, and up a little when it sets off.
        const rise = (fl + fr - bl - br) / 2 / (size * 0.62) + Math.max(-0.045, Math.min(0.03, car.push * 0.055));
        const roll = (fr + br - fl - bl) / 2 / (wide * 2);
        const ahead = 1 / Math.hypot(1, rise);
        const own = size * shown;
        const [fx, fy, fz] = [cos * ahead, rise * ahead, sin * ahead];
        const beside = 1 / Math.hypot(1, roll);
        const [sx, sy, sz] = [-sin * beside, roll * beside, cos * beside];
        const [ux, uy, uz] = [sy * fz - sz * fy, sz * fx - sx * fz, sx * fy - sy * fx];
        matrix.set(
          fx * own, ux * own, sx * own, (front[0] + back[0]) / 2,
          fy * own, uy * own, sy * own, Math.max((fl + fr + bl + br) / 4, heightOf(car, (front[0] + back[0]) / 2, (front[1] + back[1]) / 2, 0.02 + size * 0.31) - 0.002),
          fz * own, uz * own, sz * own, (front[1] + back[1]) / 2,
          0, 0, 0, 1,
        );
        const close = detail.radius2 && (front[0] - detail.x) ** 2 + (front[1] - detail.z) ** 2 < detail.radius2;
        const { mesh, lit } = close ? nearby[i % nearby.length] : distant;
        const slot = mesh.count++;
        mesh.setMatrixAt(slot, matrix);
        mesh.setColorAt(slot, colours[i]);
        const turn = car.turned || (car.next && lengthOf(car.street) - car.at < 0.6 ? car.next.bend : 0);
        const blink = Math.sin(clock.now * 8.5 + i) > -0.15 ? 1 : 0;
        lit.setXYZ(slot, car.push < -0.09 || car.speed < 0.012 ? 1 : 0, turn < -0.35 || car.over < 0 ? blink : 0, turn > 0.35 || car.over > 0 ? blink : 0);
      }
    });
    for (const { mesh, lit } of batches) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      lit.needsUpdate = true;
    }
  };
  // On their way already when they are first seen.
  for (let i = 0; i < 40; i += 1) {
    clock.now += 0.05;
    step(0.05);
  }
  return {
    isClear({ street, isEnd, zebra, junction, line }) {
      const at = zebra ?? 0;
      for (const car of carsIn(street)) {
        const far = isEnd === car.way > 0 ? lengthOf(street) - car.at : car.at;
        // One that comes to the junction, or one that leaves it.
        const road = isEnd === car.way > 0 ? far - at - noseOf(car) : at - far - noseOf(car);
        if (Math.abs(far - at) < noseOf(car) + 0.02 || (road > -0.02 && road < 0.03 + car.speed * 1.1 && car.speed > 0.03)) return false;
      }
      return !junction.arms.some((arm) => arm.street !== street && carsIn(arm.street).some((car) => car.next?.street === street && car.way === (arm.isEnd ? 1 : -1) && lengthOf(arm.street) - car.at - noseOf(car) < line));
    },
    about: () => all.map((car) => ({ x: car.front[0], z: car.front[1], speed: car.speed, stood: car.stood, isBus: car.isBus, stands: car.stands, shown: car.shown, street: car.street, way: car.way, at: car.at, nose: noseOf(car), lane: laneIn(car.street, car) })),
    gather(x, z, reach) {
      const near = open.flatMap((street): { street: Street; long: number }[] => {
        if (street.kind > 2 && lengthOf(street) < 0.8) return [];
        let long = 0;
        for (let i = 0; i < street.x.length; i += 2) if (!street.level[i] && Math.hypot(street.x[i] - x, street.z[i] - z) < reach) long += street.gap * 2;
        return long > 0.5 ? [{ street, long: long * [1.6, 1.4, 1, 0.6][street.kind] }] : [];
      });
      const total = near.reduce((sum, { long }) => sum + long, 0);
      const isNear = ({ front }: Car) => Math.hypot(front[0] - x, front[1] - z) < reach;
      const far = all.filter((car) => !isNear(car) && Math.hypot(car.front[0] - x, car.front[1] - z) > reach * 1.7);
      let wanted = Math.min(Math.round(total / 0.72), Math.round(all.length * 0.6)) - all.filter(isNear).length;
      for (let tries = 0; tries < wanted * 4 && wanted > 0 && far.length; tries += 1) {
        let pick = random() * total;
        const { street } = near.find(({ long }) => (pick -= long) <= 0) ?? near[0];
        const car = far[far.length - 1];
        const at = noseOf(car) + random() * (lengthOf(street) - noseOf(car) * 2);
        const way = random() < 0.5 ? 1 : -1;
        const i = Math.round((way > 0 ? at : lengthOf(street) - at) / street.gap);
        if ((car.isBus && street.kind > 2) || street.level[i] || !isNear({ front: [street.x[i], street.z[i]] } as Car)) continue;
        // Not where another is, nor in the middle of a junction.
        if (at > lengthOf(street) - streets.armOf(street, way > 0).line - noseOf(car) || at < streets.armOf(street, way < 0).line || all.some((other) => other.street === street && other.way === way && Math.abs(other.at - at) < noseOf(other) + noseOf(car) + 0.09)) continue;
        far.pop();
        if (car.holds && held.get(car.holds) === car) held.delete(car.holds);
        if (car.served?.bus === car) car.served.bus = null;
        const paces = [1.35, 1.1, 1, 0.8];
        Object.assign(car, { pace: (car.pace / paces[car.street.kind]) * paces[street.kind], street, way, at, before: null, next: null, turned: 0, push: 0, aside: 0, over: 0, stands: 0, served: null, stood: 0, holds: null, waited: 0, shown: 0, speed: 0.12, front: laneAt(street, way, at, car.lane), back: laneAt(street, way, at - car.size * 0.62, car.lane) });
        wanted -= 1;
      }
    },
    move(passed) {
      if (passed > 0) step(passed);
      draw();
    },
  };
};
