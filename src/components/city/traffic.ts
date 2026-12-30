import { Color, InstancedMesh, Matrix4, Mesh, type BufferGeometry, type Group, type Material } from 'three';
import { startDrivers } from './drivers';
import type { Kit } from './kit';
import type { Land, Way } from './land';
import { bus, cabin, car, carriage, ferry } from './models/small';
import { plane as airliner } from './models/streets';
import { randomFrom } from './random';
import { shapeOf } from './shapes';
import type { Streets } from './streets';

/** What moves in every city: cars on its roads, trains on its railways, boats on its water, cable cars, now and then a plane. */
export interface Traffic {
  move: (seconds: number) => void;
  /** Takes it all off the roads, to lay them anew. */
  stop: () => void;
}

/** A way to follow, as evenly spaced steps: x, y, z after each other. */
interface Lane { steps: number[]; length: number }

const STEP = 0.2;

/** Evenly spaced steps along a line of corners. */
const evenly = (corners: Way): Lane | null => {
  const steps: number[] = [];
  let left = 0;
  let length = 0;
  for (let i = 1; i < corners.length; i += 1) {
    const [a, b] = [corners[i - 1], corners[i]];
    const distance = Math.hypot(b[0] - a[0], b[2] - a[2]);
    let at = left;
    for (; at < distance; at += STEP) {
      const t = at / distance;
      steps.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
    }
    left = at - distance;
    length += distance;
  }
  return steps.length >= 24 ? { steps, length } : null;
};
const lanesOf = (ways: Way[]) => ways.flatMap((way) => evenly(way) ?? []);

let made: Record<'car' | 'bus' | 'carriage' | 'ferry' | 'cabin' | 'plane', BufferGeometry> | undefined;
/** The same few shapes drive through every city. */
const vehicles = () => (made ??= { car: shapeOf(car), bus: shapeOf(bus), carriage: shapeOf(carriage), ferry: shapeOf(ferry), cabin: shapeOf(cabin), plane: shapeOf((k: Kit) => airliner(k, '#dc4a7c')) });
const PAINTS = ['#ffffff', '#ffffff', '#d9dcdf', '#b9c0c6', '#3a3d45', '#c8433b', '#3f6f9a', '#e2a94f', '#e58aa6'];

const MOST_CARS = 230;

interface Mover { lane: Lane; from: number; speed: number; way: 1 | -1; off: number; size: number; behind: number }

export const startTraffic = ({ group, land, streets, isLeft, around, rails, boats, cables, material, seed, height }: {
  group: Group;
  land: Land;
  streets: Streets;
  /** Whether they keep left there. */
  isLeft: boolean;
  /** Where most of the cars are. */
  around: { x: number; z: number; reach: number };
  rails: Way[];
  boats: Way[];
  cables: Way[];
  /** What everything here is painted with. */
  material: Material;
  seed: number;
  /** How high a plane flies. */
  height: number;
}): Traffic => {
  const random = randomFrom(seed + 17);

  const trains = lanesOf(rails).flatMap((lane, i): Mover[] => {
    const carriages = Math.min(6, Math.max(3, Math.round(lane.length / 3)));
    const from = random();
    return Array.from({ length: carriages }, (_, carriage) => ({ lane, from, speed: 0.62, way: i % 2 ? 1 : -1, off: 0, size: 0.3, behind: carriage * 0.3 }));
  });
  const fleet = lanesOf(boats).flatMap((lane): Mover[] =>
    Array.from({ length: Math.min(5, Math.max(1, Math.round(lane.length / 7))) }, (_, i) => {
      const size = 0.42 + random() * 0.34;
      return { lane, from: random(), speed: 0.12 + random() * 0.1, way: i % 2 ? 1 : -1, off: 0.1, size, behind: 0 };
    }));
  const cabins = lanesOf(cables).flatMap((lane): Mover[] => {
    const count = Math.max(2, Math.round(lane.length / 1.4));
    return Array.from({ length: count }, (_, i) => ({ lane, from: i / count, speed: 0.13, way: i % 2 ? 1 : -1, off: 0.05, size: 0.9, behind: 0 }));
  });

  const shapes = vehicles();
  const meshFor = (movers: Mover[], shape: BufferGeometry, paints: string[] = ['#ffffff']) => {
    const mesh = new InstancedMesh(shape, material, Math.max(1, movers.length));
    movers.forEach((_, i) => mesh.setColorAt(i, new Color(paints[Math.floor(random() * paints.length)])));
    mesh.count = movers.length;
    mesh.frustumCulled = false;
    group.add(mesh);
    return { mesh, movers };
  };
  const all = [
    meshFor(trains, shapes.carriage),
    meshFor(fleet, shapes.ferry),
    meshFor(cabins, shapes.cabin),
  ];

  const parked = (shape: BufferGeometry, most: number, paints: string[]) => {
    const mesh = new InstancedMesh(shape, material, most);
    for (let i = 0; i < most; i += 1) mesh.setColorAt(i, new Color(paints[Math.floor(random() * paints.length)]));
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const [cars, buses] = [parked(shapes.car, MOST_CARS, PAINTS), parked(shapes.bus, 60, ['#ffffff', '#c8433b', '#e2a94f', '#4a8672'])];
  const drivers = startDrivers({ land, streets, meshes: [cars, buses], isLeft, random, around });

  const plane = new Mesh(shapes.plane, material);
  plane.visible = false;
  group.add(plane);
  const heading = random() * Math.PI * 2;
  const wait = random() * 20;

  const matrix = new Matrix4();
  /** Trains lean with their line; boats and cabins stay level. */
  const place = (mesh: InstancedMesh, movers: Mover[], seconds: number, isLevel: boolean) => {
    movers.forEach(({ lane, from, speed, way, off, size, behind }, i) => {
      const { steps, length } = lane;
      const last = steps.length / 3 - 1;
      let along = (from + (way * (seconds * speed - behind)) / length) % 1;
      if (along < 0) along += 1;
      const step = along * last;
      const low = Math.min(last - 1, Math.floor(step));
      const t = step - low;
      const at = low * 3;
      const [ax, ay, az, bx, by, bz] = [steps[at], steps[at + 1], steps[at + 2], steps[at + 3], steps[at + 4], steps[at + 5]];
      const distance = Math.hypot(bx - ax, bz - az) || 1;
      const cos = ((bx - ax) / distance) * way;
      const sin = ((bz - az) / distance) * way;
      // They come and go at the ends of the road rather than popping up.
      const share = Math.min(1, Math.min(along, 1 - along) * length * 2.4);
      const own = size * share;
      // Each keeps to its own side.
      const rise = isLevel ? 0 : ((by - ay) / distance) * way;
      const ahead = own / Math.hypot(1, rise);
      matrix.set(
        cos * ahead, -cos * rise * ahead, -sin * own, ax + (bx - ax) * t - sin * off,
        rise * ahead, ahead, 0, ay + (by - ay) * t,
        sin * ahead, -sin * rise * ahead, cos * own, az + (bz - az) * t + cos * off,
        0, 0, 0, 1,
      );
      mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  return {
    stop() {
      for (const mesh of [cars, buses, ...all.map((entry) => entry.mesh)]) {
        group.remove(mesh);
        mesh.dispose();
      }
      group.remove(plane);
    },
    move(seconds) {
      drivers.move(seconds);
      all.forEach(({ mesh, movers }, i) => { if (movers.length) place(mesh, movers, seconds, i > 0); });
      const flight = ((seconds + wait) % 38) / 17;
      plane.visible = flight < 1;
      if (plane.visible) {
        const along = (flight - 0.5) * 62;
        plane.position.set(Math.cos(heading) * along - Math.sin(heading) * 5, height, Math.sin(heading) * along + Math.cos(heading) * 5);
        plane.rotation.y = -heading - 0.2;
        plane.scale.setScalar(Math.min(1, flight * 6, (1 - flight) * 6) * 0.95);
      }
    },
  };
};
