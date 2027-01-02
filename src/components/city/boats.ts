import { Color, InstancedMesh, Matrix4, type BufferGeometry, type Group, type Material } from 'three';
import { placeAlong, type Lane, type Place } from './lanes';
import type { Wake } from './wakes';

/**
 * Boats on the rivers, in the canals and out at sea. They keep to their own
 * side and behind the one in front, lift their bow a little when they go
 * fast, and rock when another's waves reach them.
 */

interface Boat extends Wake {
  kind: number;
  pace: number;
  /** How far it leans to its side and up at the bow, and how fast that changes. */
  roll: number;
  rolls: number;
  beat: number;
}

export interface BoatKind {
  shape: BufferGeometry;
  fittings: BufferGeometry;
  size: [least: number, most: number];
  pace: [least: number, most: number];
  share: number;
  paints: string[];
}

const visibility = (lane: Lane, at: number) => Math.min(1, Math.min(at, lane.length - at) * 2.4);

export const startBoats = ({ group, lanes, kinds, material, random, detail }: {
  group: Group;
  lanes: Lane[];
  kinds: BoatKind[];
  material: Material;
  random: () => number;
  detail: { x: number; z: number; radius2: number };
}) => {
  const between = ([least, most]: [number, number]) => least + random() * (most - least);
  const boats = lanes.flatMap((lane): Boat[] => {
    const count = Math.min(16, Math.max(1, Math.round(lane.length / 3.4)));
    return Array.from({ length: count }, (_, i) => {
      let pick = random();
      const kind = Math.max(0, kinds.findIndex(({ share }) => (pick -= share) <= 0));
      // Spread over the lane, so that wherever one looks there is one to see.
      const at = ((i + 0.2 + random() * 0.6) / count) * lane.length;
      return { lane, at, way: i % 2 ? 1 : -1, off: 0.1, size: between(kinds[kind].size), pace: between(kinds[kind].pace), speed: 0.1, shown: visibility(lane, at), kind, roll: 0, rolls: 0, beat: random() * 9 };
    });
  });
  const tint = new Color();
  const batches = kinds.map(({ shape, fittings, paints }, kind) => {
    const count = boats.filter((boat) => boat.kind === kind).length;
    const batch = (geometry: BufferGeometry) => {
      const mesh = new InstancedMesh(geometry, material, Math.max(1, count));
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };
    const ship = batch(shape);
    const close = batch(fittings);
    for (let i = 0; i < count; i++) ship.setColorAt(i, tint.set(paints[Math.floor(random() * paints.length)]));
    close.setColorAt(0, tint);
    return { ship, close };
  });
  const meshes = batches.flatMap(({ ship, close }) => [ship, close]);
  const spots = boats.map(() => [0, 0]);
  const [bow, stern]: Place[] = [[0, 0, 0], [0, 0, 0]];
  const matrix = new Matrix4();

  const step = (seconds: number) => {
    for (const boat of boats) {
      let goal = boat.pace;
      for (const other of boats) {
        if (other === boat || other.lane !== boat.lane || other.way !== boat.way) continue;
        let ahead = (other.at - boat.at) * boat.way;
        if (ahead < 0) ahead += boat.lane.length;
        if (ahead > 0) goal = Math.min(goal, Math.max(0.03, (ahead - (boat.size + other.size) * 0.62) * 0.6));
      }
      // They are heavy: it takes them a while to go faster or slower.
      boat.speed += Math.max(-seconds * 0.05, Math.min(seconds * 0.03, goal - boat.speed));
      boat.at += boat.speed * boat.way * seconds;
      if (boat.at > boat.lane.length) boat.at -= boat.lane.length;
      if (boat.at < 0) boat.at += boat.lane.length;
      boat.shown = visibility(boat.lane, boat.at);
    }
  };
  const draw = (seconds: number, passed: number) => {
    for (const mesh of meshes) mesh.count = 0;
    boats.forEach((boat, own) => {
      const { lane, at, way, off, size, shown, speed, kind, beat } = boat;
      placeAlong(lane, at + size * 0.3 * way, bow);
      placeAlong(lane, at - size * 0.3 * way, stern);
      const long = Math.hypot(bow[0] - stern[0], bow[2] - stern[2]) || 1;
      const [cos, sin] = [(bow[0] - stern[0]) / long, (bow[2] - stern[2]) / long];
      const [x, z] = [(bow[0] + stern[0]) / 2 - sin * off, (bow[2] + stern[2]) / 2 + cos * off];
      spots[own][0] = x;
      spots[own][1] = z;
      // The waves of others that reach it now push it over; then it rights itself.
      let push = 0;
      boats.forEach((other, i) => {
        if (i === own || other.speed < 0.05) return;
        const [dx, dz] = [x - spots[i][0], z - spots[i][1]];
        const away = dx * dx + dz * dz;
        if (away < 2.2) push += Math.max(0, 1 - Math.abs(Math.sqrt(away) - 0.45) / 0.35) * other.speed * other.size * Math.sin(seconds * 5 + i);
      });
      boat.rolls += (push * 26 - boat.roll * 15 - boat.rolls * 1.1) * passed;
      boat.roll = Math.max(-0.2, Math.min(0.2, boat.roll + boat.rolls * passed));
      const small = 0.5 / Math.max(0.3, size);
      const roll = boat.roll + Math.sin(seconds * 1.25 + beat * 2) * 0.022 * small;
      const rise = Math.sin(seconds * 0.95 + beat) * 0.014 * small + speed * 0.12;
      const lift = Math.sin(seconds * 1.1 + beat * 3) * 0.004;
      const scale = size * Math.max(0, shown);
      // Along the keel, up the mast, and across.
      const flat = Math.sqrt(1 - rise * rise);
      const [fx, fy, fz] = [cos * flat, rise, sin * flat];
      const [sx, sy, sz] = [-sin * Math.cos(roll), Math.sin(roll), cos * Math.cos(roll)];
      const [ux, uy, uz] = [sy * fz - sz * fy, sz * fx - sx * fz, sx * fy - sy * fx];
      matrix.set(fx * scale, ux * scale, sx * scale, x, fy * scale, uy * scale, sy * scale, (bow[1] + stern[1]) / 2 + lift, fz * scale, uz * scale, sz * scale, z, 0, 0, 0, 1);
      const { ship, close } = batches[kind];
      const slot = ship.count++;
      ship.setMatrixAt(slot, matrix);
      // Keep the hull, glass and livery at every zoom. Add fittings within
      // twice the street detail radius, using the very same roll and heave.
      if (scale > 0 && (x - detail.x) ** 2 + (z - detail.z) ** 2 < detail.radius2 * 4) {
        ship.getColorAt(slot, tint);
        close.setColorAt(close.count, tint);
        close.setMatrixAt(close.count++, matrix);
      }
    });
    for (const { ship, close } of batches) {
      if (ship.count) ship.instanceMatrix.needsUpdate = true;
      if (close.count) {
        close.instanceMatrix.needsUpdate = true;
        close.instanceColor!.needsUpdate = true;
      }
    }
  };
  return {
    meshes,
    wakes: boats as Wake[],
    move(seconds: number, passed: number) {
      if (passed) step(passed);
      draw(seconds, passed);
    },
  };
};
