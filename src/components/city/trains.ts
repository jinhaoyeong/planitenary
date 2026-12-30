import { InstancedMesh, Matrix4, type BufferGeometry, type Group, type Material } from 'three';
import { SHED, type Land, type Rail, type Shed, type Spot } from './land';
import { Kit, type P3 } from './kit';
import { folk, someone } from './models/folk';
import { evenly, placeAlong, type Lane, type Place } from './lanes';

/**
 * Trains, trams and monorails. Each carriage stands on two bogies that both
 * follow the track, so the train bends through a curve the way a real one
 * does. They run up to speed, brake in time for every station the map has on
 * their line, stand there for a while and go on.
 */

export interface Railway {
  lane: Lane;
  /** How many carriages its trains have, and how far along it they stop. */
  cars: number;
  stops: number[];
}

/** From one carriage to the next, and from a carriage's middle to either bogie. */
const PITCH = 0.3;
const BOGIE = 0.096;
const [TOP, GO, BRAKE] = [0.72, 0.16, 0.2];
const DWELL = 4.5;

/** How near a station has to lie to belong to a line, in metres. */
const NEAR = 75;

/** The lines with the stations on them, from where the map has those. */
export const railwaysOf = (land: Land, rails: Rail[], stations: Spot[]): Railway[] =>
  rails.flatMap(({ way, level }) => {
    const lane = evenly(way);
    if (!lane) return [];
    const cars = Math.min(6, Math.max(3, Math.round(lane.length / 3)));
    const half = (cars * PITCH) / 2;
    const near = (NEAR / land.map.half) * land.side;
    const found = stations.flatMap(([x, z]) => {
      let best = { away: near, at: -1 };
      for (let i = 0; i < lane.steps.length; i += 3) {
        const away = Math.hypot(lane.steps[i] - x, lane.steps[i + 2] - z);
        if (away < best.away) best = { away, at: (i / 3) * lane.gap };
      }
      return best.at > level[0] + half + 0.25 && best.at < level[1] - half - 0.25 ? [best] : [];
    });
    const stops: number[] = [];
    for (const { at } of found.sort((a, b) => a.away - b.away)) if (stops.every((other) => Math.abs(other - at) > half * 2 + 0.5)) stops.push(at);
    return [{ lane, cars, stops: stops.sort((a, b) => a - b) }];
  });

/** How long a platform is, for a train of so many carriages. */
const platformOf = ({ cars }: Railway) => Math.min(1.25, cars * PITCH * 0.86);
/** The pieces of ground that stations take, for what has to make room. */
export const stationSpots = (railways: Railway[]): Spot[] =>
  railways.flatMap((railway) => railway.stops.flatMap((stop) => {
    const long = platformOf(railway);
    return Array.from({ length: 6 }, (_, i): Spot => {
      const [x, , z] = placeAlong(railway.lane, stop + (i / 5 - 0.5) * long, [0, 0, 0]);
      return [x, z];
    });
  }));

/** Whether a line runs right by a spot, on the same level. */
const isBeside = ({ steps }: Lane, x: number, y: number, z: number) => {
  for (let i = 0; i < steps.length; i += 3) if (Math.abs(steps[i] - x) < 0.14 && Math.abs(steps[i + 2] - z) < 0.14 && Math.abs(steps[i + 1] - y) < 0.16) return true;
  return false;
};

/** The house at the end of a line: brick below, windows along the track, and a dark door for the trains. */
const buildShed = (kit: Kit, { x, y, z, foot, turn }: Shed) => {
  const [long, wide, tall] = [SHED.long, SHED.wide, 0.135];
  kit.at(x, 0, z, turn, 1, (k) => {
    if (foot === null) k.use('stone', '#c9bdab').block(0, y - 0.045, 0, long, 0.034, wide);
    else k.use('brick', '#b98a72').block(0, foot - 0.05, 0, long, Math.max(0.02, y - foot + 0.04), wide);
    k.use('plain', '#efe6d8').block(0, y - 0.012, 0, long, tall, wide);
    k.use('stone', '#d6cab8').block(0, y - 0.018, 0, long + 0.014, 0.014, wide + 0.014);
    k.use('screen', '#1d1a22').block(-long / 2 + 0.004, y - 0.004, 0, 0.012, 0.1, 0.086);
    k.use('stone', '#d6cab8').block(-long / 2 - 0.004, y + 0.096, 0, 0.022, 0.012, 0.11);
    for (const side of [-1, 1]) for (let i = 0; i < 6; i += 1) k.use('glass', '#8fb0ba').block((i - 2.5) * 0.06, y + 0.036, side * (wide / 2 - 0.002), 0.036, 0.052, 0.008);
    k.use('skin', '#6f8d98').block(0, y + tall - 0.012, 0, long + 0.03, 0.012, wide + 0.03).block(0, y + tall, 0, long * 0.8, 0.018, wide * 0.42);
  });
};

/** Platforms on both sides of the track, with a roof on posts, and stairs down to the street where the line runs high; and the houses where lines end. */
export const stationShape = (land: Land, railways: Railway[], sheds: Shed[] = []): BufferGeometry => {
  const kit = new Kit();
  kit.use('plain', '#efe9df');
  for (const shed of sheds) buildShed(kit, shed);
  for (const railway of railways) {
    const { lane, stops } = railway;
    const long = platformOf(railway);
    const steps = Math.max(4, Math.round(long / 0.1));
    for (const stop of stops) {
      const rows = Array.from({ length: steps + 1 }, (_, i) => {
        const at = stop + (i / steps - 0.5) * long;
        const [x, y, z] = placeAlong(lane, at, [0, 0, 0]);
        const [[ax, , az], [bx, , bz]] = [placeAlong(lane, at - 0.12, [0, 0, 0]), placeAlong(lane, at + 0.12, [0, 0, 0])];
        const wide = Math.hypot(bx - ax, bz - az) || 1;
        return { x, y, z, nx: -(bz - az) / wide, nz: (bx - ax) / wide };
      });
      for (const side of [-1, 1]) {
        // Not on the track of another line beside it: that one has a platform on its far side.
        const isBlocked = rows.some(({ x, y, z, nx, nz }) => railways.some((other) => other !== railway && isBeside(other.lane, x + nx * side * 0.1, y, z + nz * side * 0.1)));
        if (isBlocked) continue;
        const spot = (i: number, off: number, up: number): P3 => { const { x, y, z, nx, nz } = rows[i]; return [x + nx * off * side, y + up, z + nz * off * side]; };
        const quad = (a: P3, b: P3, c: P3, d: P3) => { const list = side > 0 ? [a, b, c, d] : [d, c, b, a]; kit.face(list); };
        const [inner, outer, floor] = [0.054, 0.128, 0.022];
        for (let i = 0; i < steps; i += 1) {
          kit.use('ground', '#d9d0c3');
          quad(spot(i, inner, floor), spot(i, outer, floor), spot(i + 1, outer, floor), spot(i + 1, inner, floor));
          kit.use('plain', '#e9b84a');
          quad(spot(i, inner + 0.004, floor + 0.0012), spot(i, inner + 0.011, floor + 0.0012), spot(i + 1, inner + 0.011, floor + 0.0012), spot(i + 1, inner + 0.004, floor + 0.0012));
          kit.use('stone', '#cbbfb0');
          quad(spot(i, inner, -0.012), spot(i, inner, floor), spot(i + 1, inner, floor), spot(i + 1, inner, -0.012));
          quad(spot(i, outer, floor), spot(i, outer, -0.02), spot(i + 1, outer, -0.02), spot(i + 1, outer, floor));
          quad(spot(i + 1, inner, -0.012), spot(i + 1, outer, -0.02), spot(i, outer, -0.02), spot(i, inner, -0.012));
          // The roof, a little higher towards the track, over all but the ends.
          if (i < 1 || i >= steps - 1) continue;
          const [low, high, thick] = [0.128, 0.142, 0.008];
          kit.use('plain', '#e4ddd0');
          quad(spot(i, inner - 0.004, high + thick), spot(i, outer + 0.01, low + thick), spot(i + 1, outer + 0.01, low + thick), spot(i + 1, inner - 0.004, high + thick));
          kit.use('plain', '#f4efe6');
          quad(spot(i + 1, inner - 0.004, high), spot(i + 1, outer + 0.01, low), spot(i, outer + 0.01, low), spot(i, inner - 0.004, high));
          kit.use('skin', '#5f93a3');
          quad(spot(i, outer + 0.01, low + thick), spot(i, outer + 0.01, low - 0.002), spot(i + 1, outer + 0.01, low - 0.002), spot(i + 1, outer + 0.01, low + thick));
          quad(spot(i, inner - 0.004, high - 0.002), spot(i, inner - 0.004, high + thick), spot(i + 1, inner - 0.004, high + thick), spot(i + 1, inner - 0.004, high - 0.002));
        }
        for (let i = 1; i < steps; i += 2) {
          const [x, y, z] = spot(i, 0.104, floor);
          const turn = -Math.atan2(rows[i].nx, -rows[i].nz);
          kit.use('metal', '#7d868c').block(x, y, z, 0.009, 0.112, 0.009, turn);
          if (i % 4 === 1) kit.use('wood', '#b98a5c').block(...spot(i, 0.108, floor), 0.05, 0.012, 0.014, turn);
          else if (i % 4 === 3 && i < steps - 1) kit.use('lamp', '#fff0cc').block(...spot(i, 0.088, 0.128), 0.03, 0.004, 0.012, turn);
          // Where the line runs high the platform has piers of its own.
          const foot = land.isWet(x, z) ? land.waterAt(x, z) - 0.03 : land.heightAt(x, z) - 0.03;
          if (y - foot > 0.1) kit.use('stone', '#c4b9ab').block(x, foot, z, 0.026, y - foot - 0.03, 0.026, turn);
        }
        // A few who wait.
        for (const [n, i] of [1, Math.floor(steps / 2), steps - 2].entries()) {
          const seed = Math.round(Math.abs(rows[i].x * 71 + rows[i].z * 37)) + n * 5 + side;
          if (seed % 4 === 0) continue;
          const [x, y, z] = spot(i, 0.074 + (seed % 3) * 0.007, floor);
          folk(kit, x, y, z, 0.044 + (seed % 3) * 0.002, someone(seed), { few: true, turn: Math.atan2(-rows[i].nx * side, -rows[i].nz * side) + ((seed % 5) - 2) * 0.3, legs: 'stand', arms: [0.1, 0.12] });
        }
        // Stairs, in a small house of glass at one end.
        const [x, y, z] = spot(side > 0 ? 0 : steps, 0.092, 0);
        const foot = land.isWet(x, z) ? y - 0.02 : land.heightAt(x, z) - 0.02;
        const turn = -Math.atan2(rows[0].nx, -rows[0].nz);
        kit.use('stone', '#e3dacc').block(x, foot, z, 0.075, Math.max(0.03, y + floor - foot), 0.07, turn);
        kit.use('glass', '#8fb4bd').block(x, y + floor, z, 0.07, 0.07, 0.064, turn).use('skin', '#5f93a3').block(x, y + floor + 0.07, z, 0.084, 0.009, 0.078, turn);
      }
    }
  }
  return kit.build();
};

interface Train {
  railway: Railway;
  way: 1 | -1;
  /** How far its nose has come, in the way it goes, from where it enters. */
  nose: number;
  speed: number;
  /** Its stops as places for the nose, and the next of them. */
  stops: number[];
  next: number;
  /** How much longer it stands. */
  waits: number;
}

export const startTrains = ({ group, railways, shapes: { carriage, cab }, material, random }: { group: Group; railways: Railway[]; shapes: { carriage: BufferGeometry; cab: BufferGeometry }; material: Material; random: () => number }) => {
  const trains = railways.flatMap((railway, i): Train[] => {
    const { lane, cars, stops } = railway;
    const long = cars * PITCH;
    const way = i % 2 ? 1 : -1;
    const own = stops.map((stop) => (way > 0 ? stop : lane.length - stop) + long / 2).sort((a, b) => a - b);
    const count = Math.max(1, Math.min(3, Math.floor(lane.length / (long + 9))));
    return Array.from({ length: count }, (_, train) => {
      const nose = ((train + random() * 0.5) / count) * lane.length + long * 0.5;
      const next = own.findIndex((stop) => stop > nose);
      return { railway, way, nose, speed: TOP * 0.7, stops: own, next: next < 0 ? own.length : next, waits: 0 };
    });
  });
  const total = trains.reduce((sum, { railway }) => sum + railway.cars, 0);
  const meshes = [carriage, cab].map((shape, i) => {
    const mesh = new InstancedMesh(shape, material, Math.max(1, i ? trains.length * 2 : total));
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  });

  const step = (seconds: number) => {
    for (const train of trains) {
      if (train.waits > 0) {
        train.waits -= seconds;
        continue;
      }
      const { railway: { lane, cars }, stops } = train;
      const long = cars * PITCH;
      // As fast as still lets it stop in time.
      let goal = TOP;
      const left = (stops[train.next] ?? Infinity) - train.nose;
      if (left < 3) goal = Math.min(goal, Math.sqrt(Math.max(0, 2 * BRAKE * left)) + 0.006);
      for (const other of trains) {
        if (other === train || other.railway !== train.railway || other.nose < train.nose) continue;
        goal = Math.min(goal, Math.sqrt(Math.max(0, 2 * BRAKE * (other.nose - long - 0.35 - train.nose))));
      }
      train.speed += Math.max(-seconds * BRAKE * 1.7, Math.min(seconds * GO, goal - train.speed));
      train.nose += Math.max(0, train.speed) * seconds;
      if (left < 0.004 || train.nose >= (stops[train.next] ?? Infinity)) {
        train.nose = stops[train.next];
        train.next += 1;
        train.speed = 0;
        train.waits = DWELL;
      }
      if (train.nose > lane.length + long) Object.assign(train, { nose: 0, next: 0, waits: 1.5 + random() * 3, speed: TOP * 0.8 });
    }
  };
  const [front, back]: Place[] = [[0, 0, 0], [0, 0, 0]];
  const matrix = new Matrix4();
  const draw = () => {
    meshes.forEach((mesh) => { mesh.count = 0; });
    for (const { railway: { lane, cars }, way, nose } of trains) {
      for (let car = 0; car < cars; car += 1) {
        const middle = nose - (car + 0.5) * PITCH;
        const share = Math.min(1, Math.min(middle, lane.length - middle) * 3.4);
        if (share <= 0.01) continue;
        const at = (far: number) => (way > 0 ? middle + far : lane.length - middle - far);
        placeAlong(lane, at(BOGIE), front);
        placeAlong(lane, at(-BOGIE), back);
        // The last car looks the other way.
        const turn = car === cars - 1 ? -1 : 1;
        const [dx, dy, dz] = [0, 1, 2].map((axis) => (front[axis] - back[axis]) * turn);
        const [flat, length] = [Math.hypot(dx, dz) || 1, Math.hypot(dx, dy, dz) || 1];
        const size = PITCH * share;
        const [fx, fy, fz] = [dx / length, dy / length, dz / length];
        const [sx, sz] = [-dz / flat, dx / flat];
        const [ux, uy, uz] = [-sz * fy, sz * fx - sx * fz, sx * fy];
        matrix.set(fx * size, ux * size, sx * size, (front[0] + back[0]) / 2, fy * size, uy * size, 0, (front[1] + back[1]) / 2, fz * size, uz * size, sz * size, (front[2] + back[2]) / 2, 0, 0, 0, 1);
        const mesh = meshes[car === 0 || car === cars - 1 ? 1 : 0];
        mesh.setMatrixAt(mesh.count, matrix);
        mesh.count += 1;
      }
    }
    meshes.forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; });
  };
  return {
    meshes,
    trains,
    move(passed: number) {
      if (passed) step(passed);
      draw();
    },
  };
};
