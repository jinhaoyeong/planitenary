import { Color, InstancedMesh, Matrix4, Mesh, type BufferGeometry, type Group, type Material } from 'three';
import { Kit } from './buildings';
import type { Way } from './land';
import { randomFrom } from './random';

/** What moves in every city: cars on its roads, trains on its railways, boats on its water, cable cars, now and then a plane. */
export interface Traffic {
  move: (seconds: number) => void;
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

/** A small boat with its bow towards x. */
const boatShape = () =>
  new Kit().block(-0.06, 0, 0, 0.62, 0.13, 0.26).round(0.3, 0, 0, 0.13, 0.1, 0.13, 3).block(-0.12, 0.13, 0, 0.3, 0.14, 0.18).block(-0.16, 0.27, 0, 0.05, 0.14, 0.05).build();
const cabinShape = () => new Kit().block(0, -0.34, 0, 0.24, 0.17, 0.15).block(0, -0.17, 0, 0.02, 0.17, 0.02).build();

interface Mover { lane: Lane; from: number; speed: number; way: 1 | -1; off: number; size: [number, number, number]; behind: number }

export const startTraffic = ({ group, roads, rails, boats, cables, carShape, materials, seed, height }: {
  group: Group;
  roads: Way[];
  rails: Way[];
  boats: Way[];
  cables: Way[];
  carShape: BufferGeometry;
  materials: { cars: Material; trains: Material; boats: Material; plane: Material };
  seed: number;
  /** How high a plane flies. */
  height: number;
}): Traffic => {
  const random = randomFrom(seed + 17);

  const lanes = lanesOf(roads);
  const total = lanes.reduce((sum, lane) => sum + lane.length, 0);
  const cars = Array.from({ length: Math.min(150, Math.round(total / 3.2)) }, (): Mover => {
    // Longer roads carry more of them.
    let pick = random() * total;
    const lane = lanes.find(({ length }) => (pick -= length) <= 0) ?? lanes[0];
    return { lane, from: random(), speed: 0.28 + random() * 0.26, way: random() < 0.5 ? 1 : -1, off: 0.028, size: random() < 0.16 ? [0.2, 0.085, 0.06] : [0.11, 0.055, 0.055], behind: 0 };
  });
  const trains = lanesOf(rails).flatMap((lane, i): Mover[] => {
    const carriages = Math.min(6, Math.max(3, Math.round(lane.length / 3)));
    const from = random();
    return Array.from({ length: carriages }, (_, carriage) => ({ lane, from, speed: 0.62, way: i % 2 ? 1 : -1, off: 0, size: [0.25, 0.115, 0.09], behind: carriage * 0.27 }));
  });
  const fleet = lanesOf(boats).flatMap((lane): Mover[] =>
    Array.from({ length: Math.min(5, Math.max(1, Math.round(lane.length / 7))) }, (_, i) => {
      const size = 0.42 + random() * 0.34;
      return { lane, from: random(), speed: 0.12 + random() * 0.1, way: i % 2 ? 1 : -1, off: 0.1, size: [size, size, size], behind: 0 };
    }));
  const cabins = lanesOf(cables).flatMap((lane): Mover[] => {
    const count = Math.max(2, Math.round(lane.length / 1.4));
    return Array.from({ length: count }, (_, i) => ({ lane, from: i / count, speed: 0.13, way: i % 2 ? 1 : -1, off: 0.05, size: [0.9, 0.9, 0.9], behind: 0 }));
  });

  const meshFor = (movers: Mover[], shape: BufferGeometry, material: Material) => {
    const mesh = new InstancedMesh(shape, material, Math.max(1, movers.length));
    movers.forEach((_, i) => {
      const shade = 0.86 + random() * 0.14;
      mesh.setColorAt(i, new Color(shade, shade * 0.98, shade));
    });
    mesh.count = movers.length;
    mesh.frustumCulled = false;
    group.add(mesh);
    return { mesh, movers };
  };
  const all = [
    meshFor(cars, carShape, materials.cars),
    meshFor(trains, carShape.clone(), materials.trains),
    meshFor(fleet, boatShape(), materials.boats),
    meshFor(cabins, cabinShape(), materials.trains),
  ];

  const plane = new Mesh(new Kit().plane(0, 0, 0, 0.6).build(), materials.plane);
  plane.visible = false;
  group.add(plane);
  const heading = random() * Math.PI * 2;
  const wait = random() * 20;

  const matrix = new Matrix4();
  const place = (mesh: InstancedMesh, movers: Mover[], seconds: number) => {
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
      const [w, h, d] = [size[0] * share, size[1] * share, size[2] * share];
      // Each keeps to its own side.
      matrix.set(
        cos * w, 0, -sin * d, ax + (bx - ax) * t - sin * off,
        0, h, 0, ay + (by - ay) * t,
        sin * w, 0, cos * d, az + (bz - az) * t + cos * off,
        0, 0, 0, 1,
      );
      mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };

  return {
    move(seconds) {
      for (const { mesh, movers } of all) if (movers.length) place(mesh, movers, seconds);
      const flight = ((seconds + wait) % 38) / 17;
      plane.visible = flight < 1;
      if (plane.visible) {
        const along = (flight - 0.5) * 62;
        plane.position.set(Math.cos(heading) * along - Math.sin(heading) * 5, height, Math.sin(heading) * along + Math.cos(heading) * 5);
        plane.rotation.y = -heading - 0.2;
        plane.scale.setScalar(Math.min(1, flight * 6, (1 - flight) * 6));
      }
    },
  };
};
