import { AdditiveBlending, Color, InstancedMesh, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, type BufferGeometry, type Group, type Material } from 'three';
import { startBoats, type BoatKind } from './boats';
import { startDrivers } from './drivers';
import { busStopsOf, entrancesOf, makeKerb } from './kerb';
import type { Kit } from './kit';
import type { Land, Spot, Way } from './land';
import { lanesOf, type Lane } from './lanes';
import { lampsOf, signallingMaterial, walkingMaterial, world } from './materials';
import { bus, cab, cabin, car, carriage } from './models/small';
import { barge, bargeDetails, ferry, ferryDetails, launch, launchDetails } from './models/vessels';
import { plane as airliner } from './models/streets';
import { sedan, crossover, cityBus } from './models/vehicles';
import { randomFrom } from './random';
import { shapeOf } from './shapes';
import type { Streets } from './streets';
import { startTrains, type Railway } from './trains';
import type { Wake } from './wakes';
import { startWalkers } from './walkers';

/** What moves in every city: cars on its roads, trains on its railways, boats on its water, cable cars, now and then a plane. */
export interface Traffic {
  move: (seconds: number) => void;
  /** The boats, for what they do to the water. */
  wakes: Wake[];
  /** What is so small that it is only there up close: people, traffic lights, shelters. Laid out round a spot, or nowhere. */
  small: InstancedMesh[];
  lay: (x: number, z: number, reach: number, isStill?: boolean) => void;
  /** Where shelters and the ways down to the metro stand. */
  spots: Spot[];
  /** For checks: the cars and the people. */
  about: () => { now: number; people: ReturnType<ReturnType<typeof startWalkers>['about']>; cars: ReturnType<ReturnType<typeof startDrivers>['about']>; trains: ReturnType<typeof startTrains>['trains'] };
  /** Takes it all off the roads, to lay them anew. */
  stop: () => void;
}

const SHAPES = { car, bus, sedan, crossover, cityBus, carriage, cab, ferry, barge, launch, ferryDetails, bargeDetails, launchDetails, cabin, plane: (k: Kit) => airliner(k, '#dc4a7c') };
let made: Record<keyof typeof SHAPES, BufferGeometry> | undefined;
/** The same few shapes drive through every city. */
const vehicles = () => (made ??= Object.fromEntries(Object.entries(SHAPES).map(([name, build]) => [name, shapeOf(build)])) as Record<keyof typeof SHAPES, BufferGeometry>);
const PAINTS = ['#ffffff', '#ffffff', '#d9dcdf', '#b9c0c6', '#3a3d45', '#c8433b', '#3f6f9a', '#e2a94f', '#e58aa6'];

const MOST_CARS = 300;

/** Lamps and legs that move; shared by all cities. */
let moving: { blinking: Material; walking: Material; shade: Material; beam: Material; flat: BufferGeometry; ahead: BufferGeometry; round: BufferGeometry } | undefined;
const FLAT = 'varying vec2 vAt;void main(){vAt=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);gl_Position.z-=.0004*gl_Position.w;}';
const movingPaint = () => (moving ??= {
  blinking: signallingMaterial(),
  walking: walkingMaterial(),
  // What is right under a car or at one's feet, where the light does not get to.
  shade: new ShaderMaterial({
    uniforms: { uNight: world.night },
    vertexShader: FLAT,
    fragmentShader: 'uniform float uNight;varying vec2 vAt;void main(){vec2 far=smoothstep(vec2(.5),vec2(.24),abs(vAt));gl_FragColor=vec4(vec3(.05,.03,.07),far.x*far.y*mix(.5,.42,uNight));}',
    transparent: true,
    depthWrite: false,
  }),
  // What its front lamps throw on the road at night.
  beam: new ShaderMaterial({
    uniforms: { uNight: world.night },
    vertexShader: FLAT,
    fragmentShader: 'uniform float uNight;varying vec2 vAt;void main(){float far=vAt.x+.5;float wide=.13+.3*far;float light=smoothstep(wide,wide*.25,abs(vAt.y))*pow(max(0.,1.-far),1.5)*smoothstep(0.,.08,far);gl_FragColor=vec4(vec3(1.,.86,.62)*light*uNight*.55,0.);}',
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    premultipliedAlpha: true,
  }),
  flat: new PlaneGeometry(1.24, 0.62).rotateX(-Math.PI / 2).translate(0, 0.02, 0),
  ahead: new PlaneGeometry(2.1, 1.2).rotateX(-Math.PI / 2).translate(1.5, 0.05, 0),
  round: new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
});
/** Goes wherever another goes. */
const under = (mesh: InstancedMesh, shape: BufferGeometry, material: Material, order: number) => {
  const own = new InstancedMesh(shape, material, 1);
  own.instanceMatrix = mesh.instanceMatrix;
  own.count = mesh.count;
  own.frustumCulled = false;
  own.renderOrder = order;
  return own;
};

/** A cabin on its rope. */
interface Cabin { lane: Lane; from: number; way: 1 | -1 }

export const startTraffic = ({ group, land, streets, isLeft, around, railways, boats, cables, stops, entrances, isTaken, isLight, material, seed, height }: {
  group: Group;
  land: Land;
  streets: Streets;
  /** Whether they keep left there. */
  isLeft: boolean;
  /** Where most of the cars are. */
  around: { x: number; z: number; reach: number };
  railways: Railway[];
  boats: Way[];
  cables: Way[];
  /** Where the real map has bus stops, and the ways down to the metro. */
  stops: Spot[];
  entrances: Spot[];
  /** Where a landmark stands. */
  isTaken: (x: number, z: number) => boolean;
  /** Fewer people, for a phone. */
  isLight: boolean;
  /** What everything here is painted with. */
  material: Material;
  seed: number;
  /** How high a plane flies. */
  height: number;
}): Traffic => {
  const random = randomFrom(seed + 17);

  const shapes = vehicles();
  const trains = startTrains({ group, railways, shapes, material, random });
  const detail = { x: 0, z: 0, radius2: 0 };
  const kinds: BoatKind[] = [
    { shape: shapes.ferry, fittings: shapes.ferryDetails, size: [0.5, 0.76], pace: [0.13, 0.21], share: 0.5, paints: ['#225b88', '#be443d', '#138486', '#29446b'] },
    { shape: shapes.barge, fittings: shapes.bargeDetails, size: [0.6, 0.82], pace: [0.08, 0.12], share: 0.26, paints: ['#4d7f96', '#a94f45', '#5b8a72', '#48566b'] },
    { shape: shapes.launch, fittings: shapes.launchDetails, size: [0.3, 0.4], pace: [0.1, 0.17], share: 0.24, paints: ['#f7f1e6', '#e9644f', '#349299', '#f0b745'] },
  ];
  const fleet = startBoats({ group, lanes: lanesOf(boats), kinds, material, random, detail });
  const cabins = lanesOf(cables).flatMap((lane): Cabin[] => {
    const count = Math.max(2, Math.round(lane.length / 1.4));
    return Array.from({ length: count }, (_, i) => ({ lane, from: i / count, way: i % 2 ? 1 : -1 }));
  });

  const { blinking, walking, shade, beam, flat, ahead, round } = movingPaint();
  const parked = (shape: BufferGeometry, most: number, paints: string[], paint = material) => {
    const mesh = new InstancedMesh(shape, paint, most);
    for (let i = 0; i < most; i += 1) mesh.setColorAt(i, new Color(paints[Math.floor(random() * paints.length)]));
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const gondolas = parked(shapes.cabin, Math.max(1, cabins.length), ['#ffffff']);
  gondolas.count = cabins.length;
  const [cars, buses] = [parked(lampsOf(shapes.car), MOST_CARS, PAINTS, blinking), parked(lampsOf(shapes.bus), 60, ['#ffffff', '#c8433b', '#e2a94f', '#4a8672'], blinking)];
  // Keep the seeded palette stable when cars move between levels of detail.
  // The matching paint is copied from the original fleet in drivers.draw.
  const close = (shape: BufferGeometry, most: number) => {
    const mesh = new InstancedMesh(lampsOf(shape), blinking, most);
    mesh.setColorAt(0, new Color());
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const saloons = close(shapes.sedan, Math.ceil(MOST_CARS / 2));
  const crossovers = close(shapes.crossover, Math.ceil(MOST_CARS / 2));
  const coaches = close(shapes.cityBus, buses.instanceMatrix.count);
  const road = [cars, buses, saloons, crossovers, coaches];
  const clock = { now: 0 };
  const calls = busStopsOf(land, streets, stops, isTaken);
  const ways = entrancesOf(land, streets, entrances, (x, z) => isTaken(x, z) || calls.some((call) => Math.hypot(call.x - x, call.z - z) < 0.22));
  const drivers = startDrivers({ land, streets, meshes: [cars, buses], near: [[saloons, crossovers], [coaches]], detail, isLeft, random, around, stops: calls, clock });
  const shades = road.map((mesh) => under(mesh, flat, shade, 1));
  const beams = road.map((mesh) => under(mesh, ahead, beam, 2));
  group.add(...shades, ...beams);
  const kerb = makeKerb({ group, land, streets, material, blinking, stops: calls, entrances: ways, isTaken });
  const walkers = startWalkers({ group, land, streets, stops: calls, drivers, isTaken, material: walking, shade: { shape: round, material: shade }, most: isLight ? 54 : 120, random, clock });
  const small = [...kerb.meshes, ...walkers.meshes];

  const plane = new Mesh(shapes.plane, material);
  plane.visible = false;
  group.add(plane);
  const heading = random() * Math.PI * 2;
  const wait = random() * 20;

  const matrix = new Matrix4();
  /** Cabins hang level from their rope. */
  const hang = (seconds: number) => {
    cabins.forEach(({ lane, from, way }, i) => {
      const { steps, length, gap } = lane;
      let along = (from + (way * seconds * 0.13) / length) % 1;
      if (along < 0) along += 1;
      const last = steps.length / 3 - 1;
      const low = Math.min(last - 1, Math.floor((along * length) / gap));
      const t = (along * length) / gap - low;
      const [ax, ay, az, bx, by, bz] = steps.slice(low * 3, low * 3 + 6);
      const distance = Math.hypot(bx - ax, bz - az) || 1;
      const [cos, sin] = [((bx - ax) / distance) * way, ((bz - az) / distance) * way];
      const own = 0.9 * Math.min(1, Math.min(along, 1 - along) * length * 2.4);
      matrix.set(cos * own, 0, -sin * own, ax + (bx - ax) * t - sin * 0.05, 0, own, 0, ay + (by - ay) * t, sin * own, 0, cos * own, az + (bz - az) * t + cos * 0.05, 0, 0, 0, 1);
      gondolas.setMatrixAt(i, matrix);
    });
    gondolas.instanceMatrix.needsUpdate = true;
  };
  let last = -1;

  return {
    wakes: fleet.wakes,
    small,
    spots: [...calls, ...ways].map(({ x, z }): Spot => [x, z]),
    about: () => ({ now: clock.now, people: walkers.about(), cars: drivers.about(), trains: trains.trains }),
    lay(x, z, reach, isStill) {
      // At street level show the cars around the current focus in detail.
      // An overview uses just the two lightweight fleets as before.
      detail.x = x;
      detail.z = z;
      detail.radius2 = reach > 0 && reach <= 8 ? (isLight ? 2.7 : 3.75) ** 2 : 0;
      kerb.lay(x, z, reach);
      if (reach > 0 && !isStill) drivers.gather(x, z, Math.min(reach, 9));
      // People are only dots from further off.
      walkers.lay(x, z, reach > 12 ? 0 : Math.min(reach, 5.2));
    },
    stop() {
      for (const mesh of [...road, gondolas, ...shades, ...beams, ...small, ...trains.meshes, ...fleet.meshes]) {
        group.remove(mesh);
        mesh.dispose();
      }
      group.remove(plane);
    },
    move(seconds) {
      const passed = last < 0 ? 0 : Math.max(0, Math.min(0.12, seconds - last));
      last = seconds;
      clock.now += passed;
      drivers.move(passed);
      kerb.show(clock.now);
      walkers.move(passed);
      road.forEach((mesh, i) => {
        shades[i].count = beams[i].count = mesh.count;
        beams[i].visible = world.night.value > 0.05;
      });
      trains.move(passed);
      fleet.move(seconds, passed);
      if (cabins.length) hang(seconds);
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
