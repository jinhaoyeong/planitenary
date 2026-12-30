import { AdditiveBlending, BufferGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, type Material } from 'three';
import { EXTENT } from '../../lib/cityMap/format';
import { Raster } from '../../lib/cityMap/shapes';
import { HOME_PARTS, PART_ROOM, furnish, pole, type HomePart, type PutPart } from './homeDetails';
import type { Builder, Kit } from './kit';
import type { Land } from './land';
import { DUSK, GRAIN, world } from './materials';
import { bush, rockAt } from './models/parts';
import { shapeOf } from './shapes';
import { Streets } from './streets';
import { cityNow } from './surfaces';
import type { House, Town } from './town';
import type { TownLook } from './townLooks';

/**
 * What only shows up close: tufts of grass, flowers, bushes and stones where
 * the map has a park or a wood, what people have on their roofs and walls and
 * in their yards, and lamps along the streets, which light the road at night. It is laid out around the spot that is looked at, always the
 * same in the same place, and dwindles towards the edge of that.
 */

/** Blades that lean outwards, each a thin pyramid. */
const tuft = (flowers?: string[]): Builder => (k: Kit) => {
  for (let i = 0; i < 8; i += 1) {
    const [angle, far] = [i * 2.4 + 0.3, 0.1 + (i % 3) * 0.09];
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const [height, lean] = [0.62 + ((i * 7) % 5) * 0.1, 0.24 + (i % 4) * 0.09];
    k.use('leaves', i % 3 ? '#ffffff' : '#d9e2c4').lean(cos * far, -0.05, sin * far, [sin * lean, angle, -cos * lean], 1, (blade) => blade.round(0, 0, 0, 0.004, 0.07, height, 3));
  }
  flowers?.forEach((tone, i) => {
    const angle = i * 2.1 + 1;
    const [x, z] = [Math.cos(angle) * 0.3, Math.sin(angle) * 0.3];
    k.use('leaves', '#ffffff').round(x, 0, z, 0.012, 0.018, 0.72, 3).use('skin', tone).ball(x, 0.76, z, 0.2, 0.11, 0.2, 5);
  });
};
const thicket: Builder = (k) => {
  bush(k, 0, 0, 0.5, '#ffffff');
  bush(k, 0.42, 0.16, 0.34, '#ffffff');
  bush(k, -0.3, 0.34, 0.3, '#f0f0e0');
};
const stones: Builder = (k) => {
  rockAt(k, 0, 0, 0.42);
  rockAt(k, 0.42, 0.2, 0.22);
};
/** Points along x, over the road; one step tall. */
const lamp: Builder = (k) => {
  k.use('metal', '#5f6068').round(0, -0.1, 0, 0.022, 0.034, 1.1, 5).block(0.13, 0.985, 0, 0.3, 0.026, 0.03).use('metal', '#77787f').round(0, 0, 0, 0.05, 0.06, 0.09, 6);
  k.use('lamp', '#ffe0a6').block(0.25, 0.94, 0, 0.15, 0.045, 0.075);
};

const hash = (x: number, z: number, salt: number) => {
  const value = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453;
  return value - Math.floor(value);
};
/** Soft patches, for where it grows thick. */
const patches = (x: number, z: number) => {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [fx, fz] = [x - i, z - j].map((part) => part * part * (3 - 2 * part));
  const top = hash(i, j, 9) * (1 - fx) + hash(i + 1, j, 9) * fx;
  return top * (1 - fz) + (hash(i, j + 1, 9) * (1 - fx) + hash(i + 1, j + 1, 9) * fx) * fz;
};

/** The same soft noise as in the shaders, and with it the beds that surfaces.ts paints between the houses. */
const fract = (value: number) => value - Math.floor(value);
const hash31 = (x: number, y: number, z: number) => {
  const [a, b, c] = [fract(x * 0.1031), fract(y * 0.1031), fract(z * 0.1031)];
  const sum = a * (c + 31.32) + b * (b + 31.32) + c * (a + 31.32);
  return fract((a + b + 2 * sum) * (c + sum));
};
const noise3 = (x: number, y: number, z: number) => {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [fx, fy, fz] = [x - i, y - j, z - k].map((part) => part * part * (3 - 2 * part));
  const level = (up: number) => {
    const near = hash31(i, j, up) * (1 - fx) + hash31(i + 1, j, up) * fx;
    return near * (1 - fy) + (hash31(i, j + 1, up) * (1 - fx) + hash31(i + 1, j + 1, up) * fx) * fy;
  };
  return level(k) * (1 - fz) + level(k + 1) * fz;
};
const isBed = (x: number, z: number) => noise3(x * 4.3, z * 4.3, 11) * 0.8 + noise3(x * 9, z * 9, 3) * 0.2 > 0.53;

/** Where things grow, and where houses leave no room. */
export const greenOf = ({ map }: Land) => {
  const green = new Raster();
  map.green.forEach((rings) => green.fill(rings, 1));
  map.water.forEach((rings) => green.fill(rings, 0));
  map.buildings.forEach(({ rings }) => green.fill(rings, 0));
  return green;
};

/** How far round the middle balconies, doorsteps and flower boxes stand out from the walls. */
const FINE_REACH = 5;

export interface Dressed { land: Land; streets: Streets; green: Raster; town: Town; look: TownLook; isTaken: (x: number, z: number) => boolean }

/** What throws no shadow worth drawing. */
const FLUSH = new Set<HomePart>(['cooler', 'pots', 'flowerBox']);

export const makeDressing = (scenery: Material, isLight: boolean) => {
  const group = new Group();
  const make = (shape: BufferGeometry, most: number, casts: boolean, material = scenery) => {
    const mesh = new InstancedMesh(shape, material, most);
    mesh.count = 0;
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    group.add(mesh);
    return mesh;
  };
  const share = isLight ? 0.5 : 1;
  const grass = make(shapeOf(tuft()), Math.round(8000 * share), false);
  const flowers = [['#fff4e2', '#ffe9a8'], ['#f7a8c4', '#ef7fae', '#ffd3e2'], ['#ffc75a', '#ffde8a']].map((tones) => make(shapeOf(tuft(tones)), Math.round(700 * share), false));
  const bushes = make(shapeOf(thicket), Math.round(2200 * share), true);
  const rocks = make(shapeOf(stones), 260, true);
  const poles = make(shapeOf(pole), Math.round(700 * share), true);
  const parts = Object.fromEntries((Object.keys(HOME_PARTS) as HomePart[]).map((part) => [part, make(shapeOf(HOME_PARTS[part]), Math.round(PART_ROOM[part] * share), !isLight && !FLUSH.has(part))])) as Record<HomePart, InstancedMesh>;
  const lamps = make(shapeOf(lamp), Math.round(1100 * share), !isLight);
  /** The light a lamp throws on the road. */
  const pools = make(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), lamps.instanceMatrix.count, false, new ShaderMaterial({
    uniforms: { uDusk: world.dusk, uWindow: world.window },
    vertexShader: 'varying vec2 vAt;varying vec2 vSpot;void main(){vAt=uv-.5;vSpot=(instanceMatrix*vec4(0.,0.,0.,1.)).xz;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);gl_Position.z-=.0006*gl_Position.w;}',
    fragmentShader: `uniform vec3 uWindow;varying vec2 vAt;varying vec2 vSpot;${GRAIN}${DUSK}void main(){float far=length(vAt)*2.;float light=pow(max(0.,1.-far),1.7);gl_FragColor=vec4(uWindow*vec3(1.,.84,.64)*light*lampAt(streetAt(vSpot))*.27,0.);}`,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    premultipliedAlpha: true,
  }));
  pools.receiveShadow = false;
  pools.renderOrder = 2;

  const matrix = new Matrix4();
  const tone = new Color();
  const put = (mesh: InstancedMesh, x: number, y: number, z: number, turn: number, size: number, colour?: Color, tall = 1) => {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    const [cos, sin] = [Math.cos(turn) * size, Math.sin(turn) * size];
    matrix.set(cos, 0, sin, x, 0, size * tall, 0, y, -sin, 0, cos, z, 0, 0, 0, 1);
    mesh.setMatrixAt(mesh.count, matrix);
    if (colour) mesh.setColorAt(mesh.count, colour);
    mesh.count += 1;
  };
  const all = [grass, ...flowers, bushes, rocks, poles, ...Object.values(parts), lamps, pools];
  let shown: { of: Dressed; x: number; z: number; reach: number } | null = null;

  /** Every spot of a grid round the middle, a little out of line. */
  const scatter = (x: number, z: number, reach: number, gap: number, salt: number, take: (x: number, z: number, own: number, share: number) => void) => {
    for (let i = Math.floor((x - reach) / gap); i <= (x + reach) / gap; i += 1) {
      for (let j = Math.floor((z - reach) / gap); j <= (z + reach) / gap; j += 1) {
        const [px, pz] = [(i + hash(i, j, salt)) * gap, (j + hash(i, j, salt + 1)) * gap];
        const away = Math.hypot(px - x, pz - z) / reach;
        if (away < 1) take(px, pz, hash(i, j, salt + 2), Math.min(1, (1 - away) * 5));
      }
    }
  };
  const layGreen = ({ land, streets, green, isTaken }: Dressed, x: number, z: number, reach: number) => {
    const { side } = land;
    const [shade, light, tips] = cityNow.grass.value;
    const isGreen = (px: number, pz: number) => green.at(((px / side) * 0.5 + 0.5) * EXTENT, ((pz / side) * 0.5 + 0.5) * EXTENT) === 1;
    const isFree = (px: number, pz: number, room: number) => Math.max(Math.abs(px), Math.abs(pz)) < side - 0.05 && !land.isWet(px, pz) && streets.offRoad(px, pz, undefined, 0.15) > room && !isTaken(px, pz);
    const wide = Math.max(0.05, reach * 0.0122) / Math.sqrt(share);
    const size = Math.min(1.9, wide / 0.06) * 0.019;
    scatter(x, z, reach, wide, 1, (px, pz, own, near) => {
      const thick = patches(px * 1.3, pz * 1.3);
      if (own > 0.35 + thick * 0.6 || !isGreen(px, pz) || !isFree(px, pz, 0.022)) return;
      tone.copy(shade).lerp(light, 0.45 + hash(px, pz, 5) * 0.55).lerp(tips, Math.max(0, hash(px, pz, 6) - 0.35));
      const kind = thick < 0.42 && own < 0.05 ? flowers[Math.floor(patches(px * 0.7 + 40, pz * 0.7) * 2.99)] : grass;
      put(kind, px, land.heightAt(px, pz), pz, own * 40, size * (0.7 + hash(px, pz, 7) * 0.7) * near, tone, 0.8 + thick * 0.6);
    });
    scatter(x, z, reach, Math.max(0.24, reach * 0.026) / Math.sqrt(share), 21, (px, pz, own, near) => {
      const thick = patches(px * 0.8 + 11, pz * 0.8);
      if (own > (thick - 0.36) * 1.9 || !isGreen(px, pz) || !isFree(px, pz, 0.05)) return;
      tone.copy(shade).lerp(light, 0.15 + hash(px, pz, 5) * 0.8);
      put(bushes, px, land.heightAt(px, pz) - 0.006, pz, own * 50, (0.027 + hash(px, pz, 7) * 0.034) * near, tone);
    });
    scatter(x, z, reach, 0.62, 41, (px, pz, own, near) => {
      // Stones lie where it is steep, and here and there along the water.
      const slope = Math.hypot(land.heightAt(px + 0.1, pz) - land.heightAt(px - 0.1, pz), land.heightAt(px, pz + 0.1) - land.heightAt(px, pz - 0.1)) * 5;
      const isByWater = [[0.16, 0], [-0.16, 0], [0, 0.16], [0, -0.16]].some(([dx, dz]) => land.isWet(px + dx, pz + dz));
      if (own > slope * 0.5 + (isByWater ? 0.35 : 0) || !(isGreen(px, pz) || isByWater) || !isFree(px, pz, 0.06)) return;
      put(rocks, px, land.heightAt(px, pz) - 0.008, pz, own * 60, (0.028 + hash(px, pz, 7) * 0.04) * near);
    });
  };
  /** The houses near by with all that is on them; nearest first, so that if it runs out it does so at the edge. */
  const layHomes = ({ town, look }: Dressed, x: number, z: number, reach: number) => {
    const near: { house: House; away: number }[] = [];
    for (const house of town.houses) {
      const away = Math.hypot(house.x - x, house.z - z) / reach;
      if (away < 1 && !house.isGone) near.push({ house, away });
    }
    near.sort((a, b) => a.away - b.away);
    let share = 1;
    const putPart: PutPart = (part, px, y, pz, turn, wide, tall, deep, colour) => {
      const mesh = parts[part];
      if (mesh.count >= mesh.instanceMatrix.count) return;
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      matrix.set(cos * wide * share, 0, sin * deep * share, px, 0, tall * share, 0, y, -sin * wide * share, 0, cos * deep * share, pz, 0, 0, 0, 1);
      mesh.setMatrixAt(mesh.count, matrix);
      mesh.setColorAt(mesh.count, tone.set(colour ?? '#ffffff'));
      mesh.count += 1;
    };
    const grown = Math.min(1.35, Math.max(1, reach / 9));
    for (const { house, away } of near) {
      share = Math.min(1, (1 - away) * 5);
      furnish(house, look, grown, Math.max(0, Math.min(1, (1 - (away * reach) / Math.min(reach, FINE_REACH)) * 4)), putPart);
    }
  };
  /** Hedges and shrubs in the yards. */
  const layYards = ({ land, streets, town, look, green, isTaken }: Dressed, x: number, z: number, reach: number) => {
    const [shade, light] = cityNow.grass.value;
    const { side } = land;
    scatter(x, z, reach, Math.max(0.062, reach * 0.0115) / Math.sqrt(share), 61, (px, pz, own, near) => {
      const lived = town.around.livedAt(px, pz);
      if (own > look.yard * 0.95 || lived < 0.1 || !isBed(px, pz) || !town.around.isFree(px, pz)) return;
      if (Math.max(Math.abs(px), Math.abs(pz)) > side - 0.05 || land.isWet(px, pz) || streets.offRoad(px, pz, undefined, 0.15) < 0.03 || isTaken(px, pz)) return;
      if (green.at(((px / side) * 0.5 + 0.5) * EXTENT, ((pz / side) * 0.5 + 0.5) * EXTENT) === 1) return;
      tone.copy(shade).lerp(light, 0.2 + hash(px, pz, 5) * 0.8);
      const y = land.heightAt(px, pz) - 0.003;
      // A shrub, or a clump of flowers.
      if (hash(px, pz, 8) < 0.42) put(flowers[Math.floor(hash(px, pz, 9) * 2.99)], px, y, pz, own * 50, 0.021 * near, tone);
      else put(bushes, px, y, pz, own * 50, (0.017 + hash(px, pz, 7) * 0.02) * near, tone, 1.15);
    });
  };
  const layPoles = ({ land, streets, isTaken }: Dressed, x: number, z: number, reach: number) => {
    for (const street of streets.all) {
      const { kind, half, gap, x: xs, z: zs, level, deck } = street;
      if (kind < 2) continue;
      const every = Math.max(2, Math.round(0.34 / gap));
      for (let i = Math.round(every * 0.7); i < xs.length - 1; i += every) {
        const near = Math.min(1, (1 - Math.hypot(xs[i] - x, zs[i] - z) / reach) * 5);
        if (near <= 0 || level[i] !== 0 || deck[i] || street.sunk[i]) continue;
        const [nx, nz] = Streets.across(street, i);
        const [px, pz] = [xs[i] - nx * (half + 0.009), zs[i] - nz * (half + 0.009)];
        if (isTaken(px, pz) || land.isWet(px, pz) || streets.offRoad(px, pz, street, 0.1) < 0.012) continue;
        put(poles, px, land.heightAt(px, pz), pz, Math.atan2(nz, -nx), 0.13 * near);
      }
    }
  };
  const layLamps = ({ land, streets, isTaken }: Dressed, x: number, z: number, reach: number) => {
    const taken = new Set<number>();
    for (const street of streets.all) {
      const { kind, half, gap, x: xs, z: zs, y, level, deck } = street;
      if (kind > 3) continue;
      const last = xs.length - 1;
      const every = Math.max(2, Math.round([0.46, 0.44, 0.42, 0.46][kind] / gap));
      for (let i = Math.round(every / 2), n = 0; i < last; i += every, n += 1) {
        const near = Math.min(1, (1 - Math.hypot(xs[i] - x, zs[i] - z) / reach) * 5);
        if (near <= 0 || level[i] < 0 || street.sunk[i] || isTaken(xs[i], zs[i])) continue;
        const [nx, nz] = Streets.across(street, i);
        const side = n % 2 ? 1 : -1;
        const far = (half + (deck[i] ? -0.006 : 0.012)) * side;
        const [px, pz] = [xs[i] + nx * far, zs[i] + nz * far];
        // Not in the middle of another road, nor two in one spot.
        const cell = Math.round(px / 0.2) * 4096 + Math.round(pz / 0.2);
        if (taken.has(cell) || (!deck[i] && (land.isWet(px, pz) || streets.offRoad(px, pz, street, 0.1) < 0.012))) continue;
        taken.add(cell);
        const foot = deck[i] ? y[i] + 0.01 : land.heightAt(px, pz);
        put(lamps, px, foot, pz, Math.atan2(nz * side, -nx * side), 0.125 * near);
        const [lx, lz] = [xs[i] + nx * half * 0.45 * side, zs[i] + nz * half * 0.45 * side];
        put(pools, lx, (deck[i] ? y[i] + 0.011 : land.heightAt(lx, lz)) + 0.004, lz, 0, 0.44 * near);
      }
    }
  };

  return {
    group,
    /** Lays everything out round a spot; nothing when it is seen from too far. */
    lay(of: Dressed | null, x = 0, z = 0, reach = 0) {
      group.visible = Boolean(of);
      if (!of) {
        shown = null;
        return;
      }
      if (shown?.of === of && Math.hypot(shown.x - x, shown.z - z) < reach * 0.12 && Math.abs(shown.reach / reach - 1) < 0.12) return;
      shown = { of, x, z, reach };
      all.forEach((mesh) => { mesh.count = 0; });
      layGreen(of, x, z, reach);
      // On a roof seen from further off none of it would be larger than a dot.
      if (reach < 13) {
        layHomes(of, x, z, Math.min(reach, 9.5));
        layYards(of, x, z, Math.min(reach, 9.5));
        if (of.look.poles) layPoles(of, x, z, Math.min(reach, 8));
      }
      layLamps(of, x, z, reach);
      for (const mesh of all) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.visible = mesh.count > 0;
      }
    },
    /** Lamps throw no light by day. */
    light(night: number) { pools.visible = night > 0.02 && pools.count > 0; },
    count: () => all.map((mesh) => mesh.count),
  };
};
