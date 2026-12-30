import { InstancedBufferAttribute, InstancedMesh, Matrix4, type BufferGeometry, type Group, type Material } from 'three';
import type { BusStop } from './drivers';
import type { Builder, Kit } from './kit';
import type { Land, Spot } from './land';
import { lampsOf } from './materials';
import { shapeOf } from './shapes';
import { lightAt } from './signals';
import { Streets, type Arm, type Street } from './streets';

/**
 * What stands at the kerb: traffic lights, shelters at the bus stops and the
 * ways down to the metro. The last two only where the real map has them.
 * Like the lamps they are only drawn round the spot that is looked at.
 */

/** Lights over the road and beside it. One step tall, its lamps to z, its arm over the road. */
const signal = (way: 1 | -1): Builder => (k: Kit) => {
  k.use('metal', '#4e545c').round(0, -0.1, 0, 0.026, 0.034, 1.1, 6).round(0, 0, 0, 0.05, 0.06, 0.08, 6).block(way * 0.24, 0.955, 0, 0.5, 0.026, 0.026);
  const head = (x: number, y: number) => {
    k.use('metal', '#2c3138').block(x, y, 0.03, 0.13, 0.36, 0.08);
    (['#ff4236', '#ffa21f', '#2ccf52'] as const).forEach((tone, i) => k.use('lamp', tone).ball(x, y + 0.29 - i * 0.11, 0.075, 0.088, 0.088, 0.05, 6));
  };
  head(way * 0.43, 0.68);
  head(0, 0.36);
};
/** A roof on posts, glass at the back, a bench and a sign. Its open side to z. */
const shelter: Builder = (k) => {
  k.use('metal', '#6f7a80');
  for (const x of [-0.46, 0, 0.46]) k.block(x, 0, -0.13, 0.022, 0.42, 0.022);
  k.use('glass', '#9fc0c6').block(0, 0.07, -0.135, 0.92, 0.29, 0.008).use('wood', '#b98a5c').block(-0.1, 0.1, -0.07, 0.6, 0.022, 0.09).use('metal', '#6f7a80').block(-0.34, 0, -0.07, 0.02, 0.1, 0.07).block(0.14, 0, -0.07, 0.02, 0.1, 0.07);
  k.use('skin', '#c9637f').block(0, 0.42, -0.02, 1.03, 0.018, 0.31).use('plain', '#efe8dd').block(0, 0.438, -0.02, 1, 0.014, 0.285);
  k.use('lamp', '#fff0cc').block(0, 0.41, 0.03, 0.6, 0.008, 0.03);
  k.use('metal', '#6f7a80').round(0.62, 0, 0.08, 0.011, 0.011, 0.44, 5).use('screen', '#4f8fc0').block(0.62, 0.42, 0.08, 0.1, 0.1, 0.018);
};
/** Steps that go down under a small roof of glass, and a lit sign. */
const entrance: Builder = (k) => {
  k.use('stone', '#d8d0c4').block(-0.05, 0, -0.17, 0.9, 0.11, 0.03).block(-0.05, 0, 0.17, 0.9, 0.11, 0.03).block(-0.49, 0, 0, 0.03, 0.11, 0.37);
  // It gets darker as it goes down.
  ['#b9b1a6', '#8f887f', '#66615c', '#42403e', '#2b2a2b'].forEach((tone, i) => k.use('ground', tone).block(0.32 - i * 0.17, 0, 0, 0.17, 0.03 - i * 0.005, 0.32));
  k.use('metal', '#7a858b');
  for (const x of [-0.46, 0.34]) for (const z of [-0.17, 0.17]) k.block(x, 0.1, z, 0.018, x < 0 ? 0.2 : 0.3, 0.018);
  const top: [number, number, number][] = [[-0.52, 0.31, -0.21], [-0.52, 0.31, 0.21], [0.42, 0.42, 0.21], [0.42, 0.42, -0.21]];
  k.use('skin', '#dfe7e6').face(top).face(top.map(([x, y, z]): [number, number, number] => [x, y - 0.012, z]).reverse());
  k.use('metal', '#7a858b').round(0.52, 0, 0.2, 0.013, 0.013, 0.46, 5).use('skin', '#c2456f').block(0.52, 0.4, 0.2, 0.1, 0.1, 0.028).use('lamp', '#fff4e0').block(0.52, 0.435, 0.2, 0.066, 0.03, 0.036);
};

let made: { signals: [BufferGeometry, BufferGeometry]; shelter: BufferGeometry; entrance: BufferGeometry } | undefined;
const kerbShapes = () => (made ??= { signals: [shapeOf(signal(-1)), shapeOf(signal(1))], shelter: shapeOf(shelter), entrance: shapeOf(entrance) });

/** A spot beside a street: how far along it, to which side of it, and how far beyond the kerb. */
export const besideStreet = (street: Street, at: number, side: number, beyond: number): Spot => {
  const { x, z, gap, half } = street;
  const step = Math.max(0, Math.min(x.length - 1.0001, at / gap));
  const i = Math.floor(step);
  const t = step - i;
  const [ax, az] = Streets.across(street, i);
  const [bx, bz] = Streets.across(street, i + 1);
  const off = side * (half + beyond);
  return [x[i] + (x[i + 1] - x[i]) * t + (ax + (bx - ax) * t) * off, z[i] + (z[i + 1] - z[i]) * t + (az + (bz - az) * t) * off];
};

interface Placed { x: number; z: number; /** Its front looks this way. */ to: Spot }
type IsTaken = (x: number, z: number) => boolean;

/** The bus stops of the real map, on both sides of the street nearest to each, where there is room. */
export const busStopsOf = (land: Land, streets: Streets, spots: Spot[], isTaken: IsTaken): (BusStop & Placed)[] => {
  const found: (BusStop & Placed)[] = [];
  for (const [x, z] of spots) {
    let best: { away: number; street: Street; i: number } | null = null;
    streets.around(x, z, 0.4, (street, i) => {
      const long = (street.x.length - 1) * street.gap;
      if (street.kind < 1 || street.kind > 3 || street.isTaken || i * street.gap < 0.62 || long - i * street.gap < 0.62) return;
      const away = Math.hypot(street.x[i] - x, street.z[i] - z);
      if (away < 0.42 && (!best || away < best.away)) best = { away, street, i };
    });
    if (!best) continue;
    const { street, i } = best as { street: Street; i: number };
    const long = (street.x.length - 1) * street.gap;
    for (const way of [1, -1] as const) {
      const along = i * street.gap + way * 0.13;
      const step = Math.round(along / street.gap);
      const at = way > 0 ? along : long - along;
      if ([-2, 0, 2].some((more) => street.level[step + more] !== 0 || street.deck[step + more] || street.sunk[step + more]) || found.some((other) => other.street === street && other.way === way && Math.abs(other.at - at) < 1)) continue;
      const side = way * (streets.isLeft ? -1 : 1);
      const [px, pz] = besideStreet(street, along, side, 0.034);
      if (isTaken(px, pz) || land.isWet(px, pz) || !land.isOn(px, pz) || streets.offRoad(px, pz, street, 0.1) < 0.04) continue;
      const [nx, nz] = Streets.across(street, step);
      found.push({ street, way, at, bus: null, x: px, z: pz, to: [-nx * side, -nz * side] });
    }
  }
  return found;
};

/** The ways down to the metro, moved to the kerb where the map has them on the road. */
export const entrancesOf = (land: Land, streets: Streets, spots: Spot[], isTaken: IsTaken): Placed[] => {
  const found: Placed[] = [];
  for (const [x, z] of spots) {
    let best: { away: number; street: Street; i: number } | null = null;
    streets.around(x, z, 0.4, (street, i) => {
      const away = Math.hypot(street.x[i] - x, street.z[i] - z);
      if (street.kind > 0 && !street.deck[i] && !street.level[i] && !street.sunk[i] && (!best || away < best.away)) best = { away, street, i };
    });
    if (!best) continue;
    const { street, i } = best as { street: Street; i: number };
    const [nx, nz] = Streets.across(street, i);
    const side = (x - street.x[i]) * nx + (z - street.z[i]) * nz > 0 ? 1 : -1;
    const [px, pz] = besideStreet(street, i * street.gap, side, 0.052);
    if (isTaken(px, pz) || land.isWet(px, pz) || !land.isOn(px, pz) || streets.offRoad(px, pz, street, 0.1) < 0.05 || found.some((other) => Math.hypot(other.x - px, other.z - pz) < 0.5)) continue;
    found.push({ x: px, z: pz, to: [-nx * side, -nz * side] });
  }
  return found;
};

export const makeKerb = ({ group, land, streets, material, blinking, stops, entrances, isTaken }: {
  group: Group;
  land: Land;
  streets: Streets;
  material: Material;
  /** The same with lamps that go on and off. */
  blinking: Material;
  stops: Placed[];
  entrances: Placed[];
  /** Whether a landmark stands there. */
  isTaken: IsTaken;
}) => {
  const shapes = kerbShapes();
  const make = (shape: BufferGeometry, paint: Material, most: number) => {
    const mesh = new InstancedMesh(shape, paint, Math.max(1, most));
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const arms = streets.signals.flatMap((entry) => entry.arms);
  const lights = make(lampsOf(shapes.signals[streets.isLeft ? 1 : 0]), blinking, Math.min(260, arms.length));
  const lit = new InstancedBufferAttribute(new Float32Array(lights.instanceMatrix.count * 3), 3);
  lights.geometry.setAttribute('lit', lit);
  const shelters = make(shapes.shelter, material, Math.min(80, stops.length));
  const ways = make(shapes.entrance, material, Math.min(60, entrances.length));
  let standing: { arm: Arm; shows: string }[] = [];
  const matrix = new Matrix4();
  const put = (mesh: InstancedMesh, x: number, y: number, z: number, [tx, tz]: Spot, size: number) => {
    if (mesh.count >= mesh.instanceMatrix.count) return false;
    matrix.set(tz * size, 0, tx * size, x, 0, size, 0, y, -tx * size, 0, tz * size, z, 0, 0, 0, 1);
    mesh.setMatrixAt(mesh.count, matrix);
    mesh.count += 1;
    return true;
  };

  return {
    meshes: [lights, shelters, ways],
    lay(x: number, z: number, reach: number) {
      [lights, shelters, ways].forEach((mesh) => { mesh.count = 0; });
      standing = [];
      if (reach > 0) {
        const nearness = (px: number, pz: number) => Math.min(1, (1 - Math.hypot(px - x, pz - z) / reach) * 5);
        for (const arm of arms) {
          const { street, isEnd, line } = arm;
          const long = (street.x.length - 1) * street.gap;
          const near = nearness(arm.junction.x, arm.junction.z);
          if (near <= 0) continue;
          const at = isEnd ? long - line : line;
          const i = Math.round(at / street.gap);
          const [nx, nz] = Streets.across(street, i);
          // Beside the lane that comes in, its lamps to those who wait.
          const side = (isEnd ? 1 : -1) * (streets.isLeft ? -1 : 1);
          const [px, pz] = besideStreet(street, at - (isEnd ? -1 : 1) * 0.02, side, 0.011);
          const out: Spot = isEnd ? [-nz, nx] : [nz, -nx];
          if (land.isWet(px, pz) || isTaken(px, pz)) continue;
          if (put(lights, px, land.heightAt(px, pz), pz, out, 0.094 * near)) standing.push({ arm, shows: '' });
        }
        for (const [mesh, list, size] of [[shelters, stops, 0.115], [ways, entrances, 0.115]] as const) {
          for (const { x: px, z: pz, to } of list) {
            const near = nearness(px, pz);
            // The way down lies along the street.
            if (near > 0) put(mesh, px, land.heightAt(px, pz) + 0.002, pz, to, size * near);
          }
        }
      }
      [lights, shelters, ways].forEach((mesh) => {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.visible = mesh.count > 0;
      });
    },
    /** Switches the lamps. */
    show(seconds: number) {
      let isNew = false;
      standing.forEach((entry, i) => {
        const { light } = lightAt(entry.arm.signal!, entry.arm.turn, seconds);
        if (light === entry.shows) return;
        entry.shows = light;
        lit.setXYZ(i, light === 'red' ? 1 : 0, light === 'amber' ? 1 : 0, light === 'green' ? 1 : 0);
        isNew = true;
      });
      if (isNew) lit.needsUpdate = true;
    },
  };
};
