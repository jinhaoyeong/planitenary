import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  Color,
  ColorManagement,
  DirectionalLight,
  DoubleSide,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  LinearSRGBColorSpace,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  MeshStandardMaterial,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  QuadraticBezierCurve3,
  RGBADepthPacking,
  RingGeometry,
  Scene,
  ShadowMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type Texture,
} from 'three';
import { metresBetween, type CityMap } from '../../lib/cityMap/format';
import { NowhereError, loadCityMap, mapIdOf } from '../../lib/cityMap/loadMap';
import { handMadeCity, placesIn, placesOnMap, type CityPlace } from '../../lib/cityPlaces';
import type { ModelCity, ModelScene, ModelStop } from '../../lib/cityScenes';
import { Kit, LANDMARKS, buildingFor } from './buildings';
import { BANK, FLOOR, TALLEST, buildTown, deckShape, edgeShape, groundPicture, landShape, layBoats, layLand, layRails, layRoads, treeSpots, type Land, type Spot, type Town, type Way } from './land';
import { SHAPES, shapeNamed } from './landmarks';
import { hashOf, randomFrom } from './random';
import { startTraffic, type Traffic } from './traffic';

// Colours are mixed exactly as they are written, as on the rest of the page.
ColorManagement.enabled = false;

/** One building that can be picked out in pink. */
interface Mark {
  name: string;
  /** Stands for many places, so its stop's own name goes on the label. */
  shared: boolean;
  at: Spot;
  radius: number;
  /** Its scale: landmarks close together are smaller. */
  size: number;
  /** How many metres away, when it lies beyond the board and stands on one of its own. */
  far?: number;
  /** The side it looks best from, in radians; worked out when missing. */
  from: number | null;
  mesh: Mesh<BufferGeometry, Material>;
  /** Its own colour; none for a see-through one. */
  colour: MeshStandardMaterial | null;
  height: number;
  /** 0 is white, 1 is pink. */
  on: number;
  /** How far it has come up out of the ground. */
  grown: number;
  /** Counts down from 1 as it gives a jump: it was just put into the plan. */
  hop: number;
}

interface View { x: number; z: number; /** How much of the scene fits, from its middle. */ reach: number; /** Which side it is seen from, in radians from the south. */ turn: number; tilt: number }

interface BuiltCity {
  id: string;
  land: Land;
  group: Group;
  /** Roads, parks and water, for the land's paint. */
  picture: Texture;
  landmarks: { mark: Mark; place: CityPlace }[];
  town: Town;
  trees: { x: number; y: number; z: number; size: number; gone: boolean }[];
  wood: InstancedMesh;
  view: View;
  /** From the middle of the view to the board's furthest corner. */
  reach: number;
  /** Buildings put up for this trip's own stops. */
  extras: Map<string, Mark>;
  /** Which building each stop is, by the stop's key. */
  markOf: Map<string, Mark>;
  /** Stops whose exact place is not known. */
  rough: Set<string>;
  stopsKey: string;
  /** The city comes up from the middle outwards the first time it is seen: 0 to 1. */
  risen: number;
  traffic: Traffic;
  motion: ((seconds: number) => void) | null;
}

interface Tower { key: string; label: string; holder: Group; solid: Mesh; clear: Mesh; mark: Mark; low: number; high: number; toLow: number; toHigh: number }
interface Plot { key: string; mark: Mark; grown: number; to: number }

interface Label { mark: Mark; element: HTMLButtonElement; width: number; numbered: boolean; focused: boolean; isOffer: boolean; weight: number }

interface AttachOptions {
  onPick: (key: string) => void;
  /** Whether dragging up and down tilts the model; otherwise that scrolls the page. */
  tilts: boolean;
  onState?: (state: CityState) => void;
}

/** What the stage is up to: its map can be on the way, out of reach, or for a place nobody knows. */
export type CityState = 'ready' | 'loading' | 'failed' | 'nowhere';
/** A place on the model that is not in the plan. */
export interface OfferedPlace { place: CityPlace; far?: number }

export interface CityEngine {
  attach: (host: HTMLElement, options: AttachOptions) => () => void;
  show: (scene: ModelScene) => void;
  setNight: (night: boolean) => void;
  zoom: (factor: number) => void;
  /** Keeps what is looked at clear of something covering the stage's lower edge, this many pixels tall. */
  inset: (pixels: number) => void;
  /** North at the top, as on a map. */
  faceNorth: () => void;
  /** The place an offer stands for, by its key. */
  offered: (key: string) => OfferedPlace | null;
  /** Asks for a map again that could not be read. */
  retry: () => void;
}

const FIELD_OF_VIEW = 24;
const HALF_VIEW = Math.tan(((FIELD_OF_VIEW / 2) * Math.PI) / 180);
/** The labels keep clear of the controls along the top of the stage, this far down. */
const TOP_CONTROLS = 66;
/** How many cities stay built, for going back and forth quickly. */
const CITIES_KEPT = 5;
/** Quick at first, a little too far, then back. */
const springy = (t: number) => (t >= 1 ? 1 : t <= 0 ? 0 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2);

const createEngine = (): CityEngine => {
  const root = document.createElement('div');
  root.className = 'city-model';
  const canvas = document.createElement('canvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', '3D model. Drag it, or use the arrow keys, to turn it.');
  const labelBox = document.createElement('div');
  labelBox.className = 'city-labels';
  root.append(canvas, labelBox);

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const refreshShadows = () => { renderer.shadowMap.needsUpdate = true; };
  canvas.addEventListener('webglcontextrestored', refreshShadows);

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const scene = new Scene();
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 2, 700);
  const sky = new HemisphereLight(0xffffff, 0xe9d3da, 0.7 * Math.PI);
  const sun = new DirectionalLight(0xffffff, 0.5 * Math.PI);
  sun.position.set(20, 34, 16);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { near: 1, far: 130 });
  sun.shadow.bias = -0.0004;
  scene.add(sky, sun, sun.target);

  /* ---------- Materials ---------- */

  const night = { value: 0 };
  const windowLight = { value: new Color('#ffd9a0') };
  /** Card-white, with windows drawn by the shader so they stay sharp and can light up. */
  const card = (roughness = 0.95) => {
    const material = new MeshStandardMaterial({ roughness, metalness: 0 });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uNight = night;
      shader.uniforms.uWindow = windowLight;
      shader.vertexShader = `attribute float lit;varying float vLit;varying vec3 vPlace;varying vec3 vFacing;\n${shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 cityPlace = vec4(transformed, 1.);
        vec3 cityFacing = normal;
        #ifdef USE_INSTANCING
          cityPlace = instanceMatrix * cityPlace;
          cityFacing = mat3(instanceMatrix) * cityFacing;
        #endif
        vPlace = (modelMatrix * cityPlace).xyz;
        vFacing = normalize(mat3(modelMatrix) * cityFacing);
        vLit = lit;`)}`;
      shader.fragmentShader = `uniform float uNight;uniform vec3 uWindow;varying float vLit;varying vec3 vPlace;varying vec3 vFacing;\n${shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vLit > .5 && abs(vFacing.y) < .3) {
          vec3 facing = normalize(vFacing);
          vec2 grid = vec2(dot(vPlace.xz, vec2(-facing.z, facing.x)) / .11, vPlace.y / .15);
          vec2 cell = fract(grid);
          float blur = clamp((fwidth(grid.x) + fwidth(grid.y)) * .8 - .35, 0., 1.);
          float pane = step(.27, cell.x) * step(cell.x, .76) * step(.28, cell.y) * step(cell.y, .74);
          float chance = fract(sin(dot(floor(grid) + floor(facing.xz * 3.), vec2(12.98, 78.23))) * 43758.5);
          diffuseColor.rgb *= 1. - mix(pane, .22, blur) * .2 * (1. - uNight);
          totalEmissiveRadiance += uWindow * mix(pane * step(.45, chance), .12, blur) * uNight * .95;
        }`)}`;
    };
    return material;
  };
  /** What the shaders need to know of the city on show. */
  const cityNow = { picture: { value: null as Texture | null }, side: { value: 20 }, rise: { value: 1 }, heart: { value: new Vector2() }, reach: { value: 30 } };
  const parkColour = { value: new Color() };
  const roadColour = { value: new Color() };
  /** The land, with its roads and parks painted on and the water cut out of it. */
  const soil = new MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  soil.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uPicture: cityNow.picture, uSide: cityNow.side, uPark: parkColour, uRoad: roadColour, uNight: night, uWindow: windowLight });
    shader.vertexShader = `uniform float uSide;varying vec2 vMap;\n${shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vMap = position.xz / uSide * .5 + .5;`)}`;
    shader.fragmentShader = `uniform sampler2D uPicture;uniform vec3 uPark;uniform vec3 uRoad;uniform vec3 uWindow;uniform float uNight;varying vec2 vMap;\n${shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 paint = texture2D(uPicture, vMap).rgb;
      if (paint.b > .5) discard;
      float isRoad = smoothstep(.1, .62, paint.r);
      diffuseColor.rgb = mix(mix(diffuseColor.rgb, uPark, smoothstep(.3, .7, paint.g)), uRoad, isRoad);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += uWindow * isRoad * paint.r * uNight * .62;`)}`;
  };
  /** Real buildings. They come up out of the ground, the middle of town first. */
  const comeUp = (shader: { uniforms: Record<string, unknown>; vertexShader: string }) => {
    Object.assign(shader.uniforms, { uRise: cityNow.rise, uHeart: cityNow.heart, uReach: cityNow.reach });
    shader.vertexShader = `attribute vec4 kind;uniform float uRise;uniform vec2 uHeart;uniform float uReach;\n${shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float late = clamp(uRise * 2. - distance(position.xz, uHeart) / uReach, 0., 1.) - 1.;
      transformed.y -= (1. - (1. + 2.4 * late * late * late + 1.4 * late * late)) * kind.x * ${TALLEST.toFixed(1)};`)}`;
  };
  const brick = new MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  brick.onBeforeCompile = (shader) => {
    comeUp(shader);
    Object.assign(shader.uniforms, { uNight: night, uWindow: windowLight });
    shader.vertexShader = `varying vec3 vPlace;varying vec3 vFacing;varying vec2 vKind;\n${shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vPlace = transformed;
      vFacing = normal;
      vKind = kind.yz;`)}`;
    shader.fragmentShader = `uniform float uNight;uniform vec3 uWindow;varying vec3 vPlace;varying vec3 vFacing;varying vec2 vKind;\n${shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb *= .92 + .08 * vKind.x;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (abs(vFacing.y) < .3) {
        vec3 facing = normalize(vFacing);
        vec2 grid = vec2(dot(vPlace.xz, vec2(-facing.z, facing.x)) / .055, vPlace.y / .062);
        vec2 cell = fract(grid);
        float blur = clamp((fwidth(grid.x) + fwidth(grid.y)) * .8 - .35, 0., 1.);
        float pane = step(.25, cell.x) * step(cell.x, .78) * step(.28, cell.y) * step(cell.y, .76);
        float chance = fract(sin(dot(floor(grid) + floor(facing.xz * 3.), vec2(12.98, 78.23))) * 43758.5);
        diffuseColor.rgb *= 1. - mix(pane, .25, blur) * .16 * (1. - uNight);
        totalEmissiveRadiance += uWindow * mix(pane * step(.42, chance) * 1.15, .34, blur) * uNight * (.6 + .4 * vKind.y);
      }`)}`;
  };
  const brickShadow = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  brickShadow.onBeforeCompile = comeUp;

  const colours = (day: string, dark: string): [Color, Color] => [new Color(day), new Color(dark)];
  const top = card();
  const side = card();
  const water = card(0.35);
  water.side = DoubleSide;
  const paper = card();
  const road = card();
  /** Seen from both sides: the water's edge, bridges. */
  const banks = card();
  banks.side = DoubleSide;
  const trains = card(0.6);
  const leaves = card();
  const cars = card(0.6);
  const boats = card(0.6);
  const shared: [MeshStandardMaterial, [Color, Color]][] = [
    [top, colours('#fffafb', '#3a2c46')],
    [side, colours('#e6d0d7', '#241830')],
    [water, colours('#a5d5e4', '#1d4a68')],
    [paper, colours('#ffffff', '#5a4a68')],
    [road, colours('#ead9de', '#2a1e35')],
    [soil, colours('#fffafb', '#33263f')],
    [brick, colours('#ffffff', '#5b4a69')],
    [banks, colours('#dcc3cc', '#241830')],
    [trains, colours('#f06a9b', '#ff8fb5')],
    [leaves, colours('#cfe0c8', '#3d5f54')],
    [cars, colours('#ffffff', '#8d7a98')],
    [boats, colours('#ffffff', '#b7a6c4')],
  ];
  const PARK = colours('#d5e8cd', '#2b4340');
  const ROAD = colours('#e2cdd5', '#584663');
  const PINK = colours('#dc2468', '#ff4d87');
  const WHITE = colours('#ffffff', '#6b5a79');
  const LINE = colours('#c9175a', '#ff8fb5');
  const clearPink = new MeshStandardMaterial({ transparent: true, opacity: 0.3, roughness: 0.9, depthWrite: false });
  const edges = new LineBasicMaterial();
  const dotColour = new MeshBasicMaterial();

  const table = new Mesh(new CircleGeometry(90, 48).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: 0.16 }));
  table.position.y = -1.02;
  table.receiveShadow = true;
  scene.add(table);

  const placer = new Object3D();
  const boxFrom0 = () => new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const outline = new EdgesGeometry(boxFrom0());
  const withoutWindows = (geometry: BufferGeometry, lit = 0) =>
    geometry.setAttribute('lit', new Float32BufferAttribute(new Float32Array(geometry.attributes.position.count).fill(lit), 1));

  /** Everything whose colour changes with what is picked, in the scene on show. */
  const makeMark = (name: string, at: Spot, radius: number, geometry: BufferGeometry, from: number | null, isShared: boolean, isIdea = false, size = 1): Mark => {
    const colour = isIdea ? null : card();
    const mesh = new Mesh<BufferGeometry, Material>(geometry, colour ?? clearPink);
    mesh.castShadow = !isIdea;
    mesh.receiveShadow = !isIdea;
    geometry.computeBoundingBox();
    return { name, shared: isShared, at, radius, size, from, mesh, colour, height: (geometry.boundingBox?.max.y ?? 1) * size, on: 0, grown: 1, hop: 0 };
  };

  /** Pink rings that spread over the ground from something just put into the plan. */
  const rings = Array.from({ length: 4 }, () => {
    const ring = new Mesh(new RingGeometry(0.88, 1, 48).rotateX(-Math.PI / 2), new MeshBasicMaterial({ transparent: true, depthWrite: false }));
    ring.visible = false;
    scene.add(ring);
    return { ring, age: 1, reach: 1 };
  });
  const ripple = ({ mesh, radius }: Mark) => {
    if (calm.matches) return;
    const oldest = rings.reduce((a, b) => (b.age > a.age ? b : a));
    oldest.age = 0;
    oldest.reach = 0.9 + radius * 1.6;
    oldest.ring.position.set(mesh.position.x, mesh.position.y + 0.07, mesh.position.z);
  };
  const spreadRings = (elapsed: number) => {
    let moving = false;
    for (const entry of rings) {
      entry.ring.visible = entry.age < 1;
      if (entry.age >= 1) continue;
      moving = true;
      entry.age = Math.min(1, entry.age + elapsed / 1.1);
      const material = entry.ring.material as MeshBasicMaterial;
      material.color.copy(dotColour.color);
      material.opacity = (1 - entry.age) ** 1.5 * 0.85;
      entry.ring.scale.setScalar(0.4 + (1 - (1 - entry.age) ** 3) * entry.reach);
    }
    return moving;
  };

  /* ---------- Cities ---------- */

  /** Landmarks are drawn this much of their full size on a city's board, so they stand at their own corner without covering the next. */
  const sizeOn = ({ metres, map }: Land) => (metres > 700 ? 0.95 : map.sights.length || metres > 380 ? 0.7 : 0.54);
  const SMALLEST = 0.3;
  /** Lets the page draw between the heavy steps of building a city. */
  const breathe = () => new Promise<void>((go) => { setTimeout(go, 0); });

  /** How far the town has come up at a spot; the shader works it out the same way. */
  const shareAt = ({ view, reach, risen }: BuiltCity, x: number, z: number) => (risen >= 1 ? 1 : springy(risen * 2 - Math.hypot(x - view.x, z - view.z) / reach));

  /** A place beyond the board stands on a small board of its own, on the side where it really lies. */
  const besideBoard = (land: Land, [x, z]: Spot, radius: number, taken: { at: Spot; radius: number }[]): Spot => {
    const straight = Math.atan2(z, x);
    const at = (angle: number): Spot => {
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const out = (land.side + radius + 0.9) / Math.max(Math.abs(cos), Math.abs(sin));
      return [cos * out, sin * out];
    };
    for (let i = 0; i < 60; i += 1) {
      const spot = at(straight + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.05);
      if (taken.every((other) => Math.hypot(other.at[0] - spot[0], other.at[1] - spot[1]) > other.radius + radius + 0.5)) return spot;
    }
    return at(straight);
  };
  const stand = (built: Pick<BuiltCity, 'land' | 'group'>, mark: Mark, y?: number) => {
    const [x, z] = mark.at;
    const { land, group } = built;
    mark.mesh.position.set(x, y ?? (mark.far ? 0 : land.heightAt(x, z) - (land.isWet(x, z) ? BANK * 0.5 : 0.01)), z);
    mark.mesh.scale.setScalar(mark.size);
    if (mark.far) {
      const size = (mark.radius + 0.35) / mark.size;
      const plinth = new Mesh(withoutWindows(new CylinderGeometry(size, size, 1, 40).translate(0, -0.5, 0)), side);
      plinth.scale.y = -FLOOR / mark.size;
      plinth.receiveShadow = true;
      const cloth = new Mesh(withoutWindows(new CircleGeometry(size, 40).rotateX(-Math.PI / 2).translate(0, 0.004, 0)), top);
      cloth.receiveShadow = true;
      mark.mesh.add(plinth, cloth);
    }
    group.add(mark.mesh);
  };

  /** The way a bridge crosses at a spot: the shortest way over the water there. */
  const crossingAt = (land: Land, [x, z]: Spot) => {
    let start: Spot = [x, z];
    for (let i = 0; i < 160 && !land.isWet(...start); i += 1) start = [x + Math.cos(i * 0.7) * i * 0.012, z + Math.sin(i * 0.7) * i * 0.012];
    const run = (angle: number) => {
      let steps = 0;
      while (steps < 160 && land.isWet(start[0] + Math.cos(angle) * steps * 0.05, start[1] + Math.sin(angle) * steps * 0.05)) steps += 1;
      return steps * 0.05;
    };
    let best = { length: Infinity, angle: 0, ahead: 0, behind: 0 };
    for (let i = 0; i < 36; i += 1) {
      const angle = (i / 36) * Math.PI;
      const [ahead, behind] = [run(angle), run(angle + Math.PI)];
      if (ahead + behind < best.length) best = { length: ahead + behind, angle, ahead, behind };
    }
    const shift = (best.ahead - best.behind) / 2;
    return { at: [start[0] + Math.cos(best.angle) * shift, start[1] + Math.sin(best.angle) * shift] as Spot, length: best.length, turn: -best.angle };
  };

  const buildCity = async (map: CityMap, id: string, { name }: ModelCity): Promise<BuiltCity> => {
    const land = layLand(map);
    const random = randomFrom(hashOf(id));
    const group = new Group();
    group.visible = false;
    const picture = groundPicture(land, renderer.capabilities.maxTextureSize);
    const shape = landShape(land);
    const ground = new Mesh(shape, soil);
    ground.receiveShadow = true;
    const lake = new Mesh(shape, water);
    lake.position.y = -BANK;
    lake.receiveShadow = true;
    const edges = new Mesh(withoutWindows(edgeShape(land)), banks);
    const base = new Mesh(new PlaneGeometry(land.side * 2, land.side * 2).rotateX(Math.PI / 2), side);
    withoutWindows(base.geometry);
    base.position.y = FLOOR;
    // The board's shadow on the table.
    base.castShadow = true;
    group.add(ground, lake, edges, base);
    await breathe();

    /* The landmarks, each at its own corner of the real city. */
    const known = handMadeCity(name);
    const places = (map.sights.length ? placesOnMap(map) : placesIn(name)).filter((place) => place.coords);
    const plans = places.map((place) => {
      const own = known ? LANDMARKS[known].find((landmark) => landmark.id === place.id) : undefined;
      const spot = land.spotOf(place.coords as [number, number]);
      const from = own ? { build: own.build, radius: own.radius } : SHAPES[place.shape ?? 'museum'];
      return { place, own, spot, build: from.build, radius: from.radius / 18, shape: own ? undefined : SHAPES[place.shape ?? 'museum'], isFar: !land.isOn(...spot, 0.3) };
    });
    const facing = 0.22;
    const landmarks: BuiltCity['landmarks'] = [];
    const wheels: Mesh[] = [];
    const spans: { at: Spot; radius: number }[] = [];
    for (const plan of plans) {
      const { place, own, isFar, radius, shape: plain } = plan;
      let { spot } = plan;
      let size = sizeOn(land) * (isFar ? 1.15 : 1);
      if (!isFar) {
        for (const other of plans) {
          if (other === plan || other.isFar) continue;
          size = Math.min(size, (Math.hypot(other.spot[0] - spot[0], other.spot[1] - spot[1]) / (radius + other.radius)) * 1.02);
        }
      }
      size = Math.max(SMALLEST, size);
      let turn = own?.turn ?? facing + (random() - 0.5) * 0.3;
      let from = own ? (own.from * Math.PI) / 180 : turn + 0.3;
      let y: number | undefined;
      if (isFar) spot = besideBoard(land, spot, radius * size, landmarks.filter(({ mark }) => mark.far).map(({ mark }) => mark));
      else if (plain?.spans) {
        const crossing = crossingAt(land, spot);
        if (crossing.length < 7) {
          ({ at: spot, turn } = crossing);
          size = Math.max(0.16, Math.min(1.4, (crossing.length + 0.35) / 5.6));
          y = land.heightAt(spot[0], spot[1]) - 0.3 * size;
          from = turn + 0.5;
          spans.push({ at: spot, radius: crossing.length / 2 + 0.3 });
        }
      } else if (place.id === 'liziba') {
        // The train runs right through it, so it stands the way the line does.
        const near = nearestOnLine(land, spot);
        if (near) {
          turn = -near.angle;
          from = turn + 0.5;
          spot = near.at;
        }
      }
      const kit = new Kit();
      plan.build(kit);
      const mark = makeMark(place.name, spot, radius * size, kit.build(), from, Boolean(place.shared), false, size);
      if (isFar) mark.far = metresBetween([map.lat, map.lng], place.coords as [number, number]);
      stand({ land, group }, mark, y);
      mark.mesh.rotation.y = turn;
      if (plain?.wheel) {
        const turning = new Kit();
        plain.wheel.build(turning);
        const wheel = new Mesh<BufferGeometry, Material>(turning.build(), mark.mesh.material);
        wheel.position.set(...plain.wheel.at);
        wheel.castShadow = true;
        mark.mesh.add(wheel);
        mark.height = Math.max(mark.height, (plain.wheel.at[1] + 1.8) * size);
        wheels.push(wheel);
      }
      landmarks.push({ mark, place });
    }
    await breathe();

    /* Roads are painted on the land; where they meet water there is a bridge. */
    const roads = layRoads(land, (x, z) => spans.some(({ at, radius }) => Math.hypot(at[0] - x, at[1] - z) < radius));
    const rails = layRails(land);
    const decks = new Mesh(withoutWindows(roads.bridges), paper);
    const tracks = new Mesh(withoutWindows(deckShape(land, rails.map(({ way }) => ({ points: way, width: 0.05 })), 0.03)), paper);
    const cables = map.cables.map((line): Way => {
      const spots = land.onBoard(line);
      return spots.map(([x, z], i) => [x, land.heightAt(x, z) + (i && i < spots.length - 1 ? 0.62 : 0.5), z]);
    });
    const ropes = new Kit();
    for (const way of cables) {
      for (let i = 1; i < way.length; i += 1) ropes.beam(new Vector3(...way[i - 1]), new Vector3(...way[i]), 0.014);
      for (const [x, y, z] of way) ropes.block(x, y - 0.75, z, 0.09, 0.78, 0.09);
    }
    for (const part of [decks, tracks, new Mesh(ropes.build(), paper)]) {
      part.castShadow = true;
      part.receiveShadow = true;
      group.add(part);
    }
    await breathe();

    const town = buildTown(land);
    const houses = new Mesh(town.shape, brick);
    houses.customDepthMaterial = brickShadow;
    houses.castShadow = true;
    houses.receiveShadow = true;
    houses.frustumCulled = false;
    group.add(houses);
    await breathe();

    const spots = treeSpots(land, 900, random);
    const wood = new InstancedMesh(withoutWindows(new IcosahedronGeometry(1, 1)), leaves, Math.max(1, spots.length));
    wood.count = spots.length;
    wood.castShadow = true;
    wood.frustumCulled = false;
    group.add(wood);
    const treeSize = land.metres > 700 ? 0.13 : 0.075;
    const trees = spots.map(([x, z]) => ({ x, z, y: land.heightAt(x, z) + treeSize * 0.8, size: treeSize * (0.8 + random() * 0.7), gone: false }));

    const heart = middleOf(landmarks.filter(({ mark }) => !mark.far && !mark.shared).map(({ mark }) => mark.at));
    const away = landmarks.filter(({ mark }) => !mark.far).map(({ mark }) => Math.hypot(mark.at[0] - heart[0], mark.at[1] - heart[1])).sort((a, b) => a - b);
    const reach = Math.max(7.5, Math.min(land.side * 0.8, (away[Math.floor(away.length * 0.62)] ?? 6) + 2.6));
    // Held in from the board's edges, so the city fills the picture.
    const [limit, limitSouth] = [Math.max(0, land.side - reach * 0.95), Math.max(0, land.side - reach * 1.25)];
    const view: View = { x: Math.max(-limit, Math.min(limit, heart[0])), z: Math.max(-limit, Math.min(limitSouth, heart[1])), reach, turn: facing, tilt: 0.7 };

    const traffic = startTraffic({
      group,
      roads: roads.lanes,
      rails: rails.map(({ way }) => way),
      boats: layBoats(land),
      cables,
      carShape: withoutWindows(boxFrom0()),
      materials: { cars, trains, boats, plane: paper },
      seed: hashOf(id),
      height: Math.max(6.5, ...landmarks.map(({ mark }) => mark.mesh.position.y + mark.height + 1)),
    });
    const built: BuiltCity = {
      id, land, group, picture, landmarks, town, trees, wood, view, traffic,
      reach: Math.hypot(land.side + Math.abs(view.x), land.side + Math.abs(view.z)) * 1.01,
      extras: new Map(), markOf: new Map(), rough: new Set(), stopsKey: '',
      risen: calm.matches ? 1 : 0,
      motion: wheels.length ? (seconds) => wheels.forEach((wheel) => { wheel.rotation.z = seconds * 0.16; }) : null,
    };
    scene.add(group);
    return built;
  };

  const middleOf = (spots: Spot[]): Spot => {
    const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
    return [middle(spots.map(([x]) => x)), middle(spots.map(([, z]) => z))];
  };
  /** The railway nearest to a spot: where, and which way it runs. */
  const nearestOnLine = (land: Land, [x, z]: Spot): { at: Spot; angle: number } | null => {
    let best: { at: Spot; angle: number } | null = null;
    let nearest = 1.2;
    for (const line of land.map.rails) {
      const spots = land.onBoard(line);
      for (let i = 1; i < spots.length; i += 1) {
        const [[ax, az], [bx, bz]] = [spots[i - 1], spots[i]];
        const [dx, dz] = [bx - ax, bz - az];
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        const distance = Math.hypot(ax + dx * t - x, az + dz * t - z);
        if (distance >= nearest) continue;
        nearest = distance;
        best = { at: [ax + dx * t, az + dz * t], angle: Math.atan2(dz, dx) };
      }
    }
    return best;
  };

  /** Stands the town up as far as it has come: from the middle outwards. */
  const raiseTown = (built: BuiltCity) => {
    built.trees.forEach((tree, i) => {
      const size = tree.gone ? 0 : tree.size * Math.max(0, shareAt(built, tree.x, tree.z));
      placer.position.set(tree.x, tree.y, tree.z);
      placer.rotation.set(0, i, 0);
      placer.scale.set(size, size * 1.35, size);
      placer.updateMatrix();
      built.wood.setMatrixAt(i, placer.matrix);
    });
    built.wood.instanceMatrix.needsUpdate = true;
    for (const mark of [...built.landmarks.map((entry) => entry.mark), ...built.extras.values()]) {
      mark.mesh.scale.y = Math.max(0.001, shareAt(built, ...mark.at)) * mark.size;
    }
    refreshShadows();
  };

  /** Matches the trip's stops to landmarks, and puts up a building at the spot of every other one. */
  const syncStops = (built: BuiltCity, stops: ModelStop[]) => {
    const stopsKey = JSON.stringify(stops);
    if (stopsKey === built.stopsKey) return;
    const { land } = built;
    // What was in the plan before: anything new makes an entrance.
    const isFirst = built.stopsKey === '';
    const before = new Set(built.markOf.values());
    built.stopsKey = stopsKey;
    built.markOf.clear();
    built.rough.clear();
    const wanted = new Map<string, { stop: ModelStop; keys: string[] }>();
    for (const stop of stops) {
      const landmark = stop.isIdea ? undefined : built.landmarks.find(({ place }) => place.matches(stop.name));
      if (landmark) {
        built.markOf.set(stop.key, landmark.mark);
        continue;
      }
      if (stop.isRough) built.rough.add(stop.key);
      const id = `${stop.isIdea ? 'idea ' : ''}${stop.name.trim().toLowerCase()} ${stop.coords?.join() ?? ''}`;
      const entry = wanted.get(id);
      if (entry) entry.keys.push(stop.key);
      else wanted.set(id, { stop, keys: [stop.key] });
    }

    const lit = new Map([...built.extras].map(([id, mark]) => [id, mark.on]));
    for (const mark of built.extras.values()) {
      built.group.remove(mark.mesh);
      mark.mesh.traverse((part) => { if (part instanceof Mesh) (part.geometry as BufferGeometry).dispose(); });
      mark.colour?.dispose();
    }
    built.extras.clear();
    const taken: { at: Spot; radius: number; far?: number }[] = built.landmarks.map(({ mark }) => mark);
    for (const [id, { stop, keys }] of wanted) {
      const name = stop.name.trim();
      const named = shapeNamed(name, stop.type);
      const { build, radius: full } = stop.isIdea
        ? { build: (kit: Kit) => kit.block(0, 0, 0, 1.25, 2.3 + (hashOf(name) % 4) * 0.35, 1.25), radius: 22 }
        : named ? SHAPES[named] : buildingFor(name, stop.type);
      const exact: Spot = stop.coords ? land.spotOf(stop.coords) : [built.view.x, built.view.z];
      const isFar = !land.isOn(...exact, 0.3);
      let size = sizeOn(land) * (isFar ? 1.05 : 0.82);
      const near = taken.filter((other) => !other.far === !isFar);
      let at = exact;
      if (isFar) at = besideBoard(land, exact, (full / 18) * size, near);
      else {
        // At its own spot, smaller when something stands close by; only moved aside when that is not enough.
        const gapAt = ([x, z]: Spot) => Math.min(Infinity, ...near.map((other) => Math.hypot(other.at[0] - x, other.at[1] - z) - other.radius * 0.85));
        const fits = (spot: Spot) => gapAt(spot) >= (full / 18) * SMALLEST;
        const isWet = land.isWet(...exact);
        const start = hashOf(name) % 12;
        search: for (let ring = 0; ring < 14; ring += 1) {
          for (let i = 0; i < (ring ? 12 : 1); i += 1) {
            const angle = ((start + i) / 12) * Math.PI * 2;
            const spot: Spot = [exact[0] + Math.cos(angle) * ring * 0.2, exact[1] + Math.sin(angle) * ring * 0.2];
            if (!fits(spot) || !land.isOn(...spot, 0.4) || (!isWet && land.isWet(...spot))) continue;
            at = spot;
            break search;
          }
        }
        size = Math.max(SMALLEST, Math.min(size, gapAt(at) / (full / 18)));
      }
      const kit = new Kit();
      build(kit);
      const mark = makeMark(name, at, (full / 18) * size, kit.build(), null, true, stop.isIdea, size);
      if (isFar && stop.coords) mark.far = metresBetween([land.map.lat, land.map.lng], stop.coords);
      const isNew = !isFirst && !lit.has(id);
      mark.on = isNew ? 1 : lit.get(id) ?? 0;
      if (isNew && !calm.matches) mark.grown = 0;
      if (stop.isIdea) {
        const lines = new LineSegments(outline.clone(), edges);
        lines.scale.set(1.25, mark.height / size, 1.25);
        mark.mesh.add(lines);
        mark.mesh.visible = false;
      }
      stand(built, mark);
      taken.push(mark);
      built.extras.set(id, mark);
      for (const key of keys) built.markOf.set(key, mark);
      if (isNew) ripple(mark);
    }
    if (!isFirst) {
      for (const mark of new Set(built.markOf.values())) {
        if (before.has(mark) || !built.landmarks.some((entry) => entry.mark === mark)) continue;
        if (!calm.matches) mark.hop = 1;
        ripple(mark);
      }
    }

    // Nothing else stands on their spots.
    const rooms = taken.filter((other) => !other.far).map(({ at: [x, z], radius }) => ({ x, z, radius: radius * 0.72 }));
    built.town.clear(rooms);
    for (const tree of built.trees) tree.gone = rooms.some(({ x, z, radius }) => Math.hypot(x - tree.x, z - tree.z) < radius + 0.05);
    raiseTown(built);
  };

  /** Brings the town up the first time it is seen, and new buildings after that. */
  const growCity = (built: BuiltCity, elapsed: number) => {
    let moving = false;
    if (built.risen < 1) {
      built.risen = calm.matches ? 1 : Math.min(1, built.risen + elapsed / 2.4);
      cityNow.rise.value = built.risen;
      raiseTown(built);
      moving = true;
    }
    for (const mark of [...built.landmarks.map((entry) => entry.mark), ...built.extras.values()]) {
      if (mark.grown >= 1 && mark.hop <= 0) continue;
      mark.grown = Math.min(1, mark.grown + elapsed / 0.75);
      mark.hop = Math.max(0, mark.hop - elapsed / 0.6);
      mark.mesh.scale.y = Math.max(0.001, springy(mark.grown) * (1 + Math.sin(mark.hop * Math.PI * 2) * -0.24 * mark.hop)) * mark.size;
      moving = true;
    }
    if (moving) refreshShadows();
    return moving;
  };

  const cities = new Map<string, BuiltCity>();
  const asked = new Set<string>();
  let onState: AttachOptions['onState'];
  let state: CityState = 'ready';
  const say = (next: CityState) => {
    state = next;
    onState?.(next);
  };
  /** Hands the shaders the city that is on show. */
  const wearCity = (built: BuiltCity) => {
    cityNow.picture.value = built.picture;
    cityNow.side.value = built.land.side;
    cityNow.heart.value.set(built.view.x, built.view.z);
    cityNow.reach.value = built.reach;
    cityNow.rise.value = built.risen;
  };
  /** The city's model, or null while its map is on the way. */
  const cityFor = (city: ModelCity): BuiltCity | null => {
    const id = mapIdOf(city);
    const built = cities.get(id);
    if (built) {
      // Newest last, so the one left longest goes first.
      cities.delete(id);
      cities.set(id, built);
      syncStops(built, city.stops);
      return built;
    }
    if (asked.has(id)) return null;
    asked.add(id);
    const wants = () => current?.kind === 'city' && mapIdOf(current.city) === id;
    loadCityMap(city)
      .then(async (map) => {
        const fresh = await buildCity(map, id, city);
        if (cities.size >= CITIES_KEPT) {
          const [oldest, stale] = [...cities][0];
          scene.remove(stale.group);
          stale.group.traverse((part) => { if (part instanceof Mesh) (part.geometry as BufferGeometry).dispose(); });
          stale.picture.dispose();
          cities.delete(oldest);
        }
        cities.set(id, fresh);
        if (!wants() || !current) return;
        currentKey = '';
        show(current);
        wake();
      })
      .catch((error) => {
        console.error(`The map of ${city.name} could not be read:`, error);
        if (wants()) say(error instanceof NowhereError ? 'nowhere' : 'failed');
      })
      .finally(() => asked.delete(id));
    return null;
  };

  /* ---------- Budget: a tower for each part ---------- */

  const budget = new Group();
  budget.visible = false;
  const budgetBoard = new Mesh(withoutWindows(new BoxGeometry(18.4, 1.4, 12.6)), side);
  budgetBoard.position.y = -0.3;
  budgetBoard.castShadow = true;
  budgetBoard.receiveShadow = true;
  budget.add(budgetBoard);
  scene.add(budget);
  let towers: Tower[] = [];
  const syncBudget = (parts: Extract<ModelScene, { kind: 'budget' }>['towers']) => {
    const highest = Math.max(1, ...parts.map((part) => part.max));
    const scale = 9.3 / highest;
    if (towers.map((tower) => tower.key).join() !== parts.map((part) => part.key).join()) {
      towers.forEach((tower) => budget.remove(tower.holder));
      towers = parts.map(({ key, label }, i) => {
        const holder = new Group();
        holder.position.set((i % 3 - 1) * 5.6, 0.5, (i < 3 ? -1 : 1) * 2.9);
        const mark = makeMark(label, [0, 0], 0, withoutWindows(boxFrom0(), 1), 0.5, false);
        mark.on = 1;
        const clear = new Mesh(boxFrom0(), clearPink);
        clear.add(new LineSegments(outline, edges));
        const plot = new Mesh(withoutWindows(new BoxGeometry(4.4, 0.12, 4.6)), top);
        plot.position.y = -0.04;
        plot.receiveShadow = true;
        holder.add(mark.mesh, clear, plot);
        budget.add(holder);
        return { key, label, holder, solid: mark.mesh, clear, mark, low: 0, high: 0, toLow: 0, toHigh: 0 };
      });
    }
    parts.forEach((part, i) => {
      towers[i].toLow = Math.max(0.05, Math.min(part.min, part.max) * scale);
      towers[i].toHigh = Math.max(0.06, part.max * scale);
      towers[i].mark.name = part.label;
    });
  };
  const growTowers = (share: number) => {
    let moving = false;
    for (const tower of towers) {
      tower.low += (tower.toLow - tower.low) * share;
      tower.high += (tower.toHigh - tower.high) * share;
      if (Math.abs(tower.toLow - tower.low) + Math.abs(tower.toHigh - tower.high) > 0.004) moving = true;
      const rest = Math.max(0.001, tower.high - tower.low);
      tower.solid.scale.set(2.3, Math.max(0.001, tower.low), 2.3);
      tower.clear.scale.set(2.3, rest, 2.3);
      tower.clear.position.y = tower.low;
      tower.clear.visible = rest > 0.02;
      tower.mark.height = Math.max(tower.high, tower.low);
    }
    return moving;
  };

  /* ---------- Checklist: a plot for each thing, built on when it is ticked ---------- */

  const checklist = new Group();
  checklist.visible = false;
  scene.add(checklist);
  let plots: Plot[] = [];
  let checklistReach = 13;
  const syncChecklist = (items: Extract<ModelScene, { kind: 'checklist' }>['plots']) => {
    const before = new Map(plots.map((plot) => [plot.key, plot.grown]));
    if (plots.map((plot) => plot.key).join() !== items.map((item) => item.key).join()) {
      const isFirst = plots.length === 0;
      plots.forEach(({ mark }) => mark.colour?.dispose());
      [...checklist.children].forEach((child) => {
        checklist.remove(child);
        if (child instanceof Mesh) (child.geometry as BufferGeometry).dispose();
      });
      const across = Math.max(4, Math.ceil(Math.sqrt(items.length * 1.35)));
      const rows = Math.max(1, Math.ceil(items.length / across));
      const [w, d] = [across * 2.15 + 1.7, rows * 2.15 + 1.7];
      const board = new Mesh(withoutWindows(new BoxGeometry(w, 1.4, d)), side);
      board.position.y = -0.3;
      board.castShadow = true;
      const lawn = new Mesh(withoutWindows(new BoxGeometry(w, 0.1, d)), top);
      lawn.position.y = 0.42;
      lawn.receiveShadow = true;
      checklist.add(board, lawn);
      checklistReach = Math.max(8, Math.hypot(w, d) * 0.52);
      const squares = new InstancedMesh(withoutWindows(new BoxGeometry(1.6, 0.1, 1.6)), road, Math.max(1, items.length));
      squares.count = items.length;
      squares.receiveShadow = true;
      squares.frustumCulled = false;
      checklist.add(squares);
      plots = items.map((item, i) => {
        const x = ((i % across) - (across - 1) / 2) * 2.15;
        const z = (Math.floor(i / across) - (rows - 1) / 2) * 2.15;
        placer.position.set(x, 0.5, z);
        placer.rotation.set(0, 0, 0);
        placer.scale.set(1, 1, 1);
        placer.updateMatrix();
        squares.setMatrixAt(i, placer.matrix);
        const roll = hashOf(item.key);
        const h = 1.1 + (roll % 11) * 0.24;
        const kit = new Kit().block(0, 0, 0, 1.25, h, 1.25, true);
        if (roll % 3 === 0) kit.block(0, h, 0, 0.7, 0.35, 0.7);
        if (roll % 5 === 1) kit.hip(0, h, 0, 1.35, 0.5, 1.35);
        const mark = makeMark('', [0, 0], 0, kit.build(), null, false);
        mark.on = 1;
        mark.mesh.position.set(x, 0.52, z);
        checklist.add(mark.mesh);
        // Already ticked things are standing when the page opens.
        const grown = before.get(item.key) ?? (isFirst && item.done ? 1 : 0);
        return { key: item.key, mark, grown, to: item.done ? 1 : 0 };
      });
    }
    items.forEach((item, i) => { plots[i].to = item.done ? 1 : 0; });
  };
  const growPlots = (share: number) => {
    let moving = false;
    for (const plot of plots) {
      if (Math.abs(plot.to - plot.grown) > 0.002) {
        plot.grown += (plot.to - plot.grown) * share;
        moving = true;
      } else plot.grown = plot.to;
      plot.mark.mesh.visible = plot.grown > 0.01;
      plot.mark.mesh.scale.y = Math.max(0.001, plot.grown);
    }
    return moving;
  };

  /* ---------- The dotted line through a day ---------- */

  const dots = new InstancedMesh(new SphereGeometry(0.055, 8, 6), dotColour, 420);
  dots.frustumCulled = false;
  dots.count = 0;
  const walker = new Mesh(new SphereGeometry(0.14, 14, 10), dotColour);
  walker.visible = false;
  scene.add(dots, walker);
  let path: Vector3[] = [];
  let pathKey = '';
  /** How much of the line has been drawn, 0 to 1. */
  let drawn = 1;
  /** The top of a building: where it is now, or `full` for where it will be once it stands. */
  const tipOf = (mark: Mark, into = new Vector3(), full = false) => {
    mark.mesh.getWorldPosition(into);
    into.y += mark.height * (full || mark.mesh.parent?.parent === budget ? 1 : mark.mesh.scale.y / mark.size);
    return into;
  };
  const drawRoute = (stops: Mark[]) => {
    const nextKey = stops.map(({ at }) => at.join()).join(' ');
    if (nextKey !== pathKey) drawn = calm.matches ? 1 : 0;
    pathKey = nextKey;
    path = [];
    for (let i = 1; i < stops.length; i += 1) {
      if (stops[i] === stops[i - 1]) continue;
      const from = tipOf(stops[i - 1], undefined, true);
      const to = tipOf(stops[i], undefined, true);
      const distance = from.distanceTo(to);
      const over = from.clone().lerp(to, 0.5);
      over.y = Math.max(from.y, to.y) + 0.55 + distance * 0.2;
      const arc = new QuadraticBezierCurve3(from, over, to);
      const steps = Math.max(6, Math.round(distance / 0.3));
      for (let step = 1; step < steps; step += 1) path.push(arc.getPoint(step / steps));
    }
    path = path.slice(0, 420);
    dots.count = Math.floor(path.length * drawn);
    placer.rotation.set(0, 0, 0);
    placer.scale.set(1, 1, 1);
    path.forEach((point, i) => {
      placer.position.copy(point);
      placer.updateMatrix();
      dots.setMatrixAt(i, placer.matrix);
    });
    dots.instanceMatrix.needsUpdate = true;
    walker.visible = false;
  };

  /* ---------- Camera ---------- */

  const now = { x: 0, y: 1, z: 0, away: 120, turn: 1.9, tilt: 0.62 };
  const goal = { ...now };
  let isFirstView = true;
  /** How much of the stage's lower edge is covered, in pixels. */
  let covered = 0;
  let coveredNow = 0;
  const clearShare = () => 1 - Math.min(0.6, covered / Math.max(1, root.clientHeight));
  /** Shadows are only worked out for what is looked at, so they stay sharp up close. */
  const lit = { x: 0, z: 0, size: 0 };
  const aimSun = () => {
    const size = Math.max(7, Math.min(42, goal.away * 0.36));
    if (Math.abs(size / (lit.size || 1) - 1) < 0.2 && Math.hypot(goal.x - lit.x, goal.z - lit.z) < size * 0.2) return;
    Object.assign(lit, { x: goal.x, z: goal.z, size });
    sun.target.position.set(goal.x, 0, goal.z);
    sun.target.updateMatrixWorld();
    sun.position.set(goal.x + 24, 41, goal.z + 19);
    Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = size * 0.0012;
    refreshShadows();
  };
  const lookAt = (x: number, y: number, z: number, reach: number, turn: number, tilt: number) => {
    // The short way round.
    let angle = turn;
    while (angle - now.turn > Math.PI) angle -= Math.PI * 2;
    while (angle - now.turn < -Math.PI) angle += Math.PI * 2;
    Object.assign(goal, { x, y, z, turn: angle, tilt, away: reach / (HALF_VIEW * Math.min(clearShare(), camera.aspect || 1)) });
    if (isFirstView || calm.matches) {
      Object.assign(now, goal);
      isFirstView = false;
    }
    aimSun();
  };

  /** The side from which these buildings stand clear of each other and of the town in front. */
  const clearestTurn = (built: BuiltCity, marks: Mark[], tilt: number) => {
    let best = 0;
    let bestScore = -Infinity;
    const slope = Math.tan(tilt);
    const tall = built.town.houses.filter((house) => house.top - house.y > 0.35);
    for (let i = 0; i < 36; i += 1) {
      const turn = (i / 36) * Math.PI * 2;
      const [towardX, towardZ] = [Math.sin(turn), Math.cos(turn)];
      const spots = marks.map(({ mesh, height }) => {
        const { x, y, z } = mesh.position;
        const toward = x * towardX + z * towardZ;
        return { x: x * towardZ - z * towardX, up: (y + height) * Math.cos(tilt) - toward * Math.sin(tilt) };
      });
      let apart = 0;
      let pairs = 0;
      for (let a = 0; a < spots.length; a += 1) {
        for (let b = a + 1; b < spots.length; b += 1) {
          apart += Math.min(1, Math.max(Math.abs(spots[a].x - spots[b].x) / 4, Math.abs(spots[a].up - spots[b].up) / 1.6));
          pairs += 1;
        }
      }
      let hidden = 0;
      for (const { mesh, height } of marks) {
        const { x, y, z } = mesh.position;
        const blocks = (hx: number, hz: number, hTop: number, half: number) => {
          const toward = (hx - x) * towardX + (hz - z) * towardZ;
          const aside = Math.abs((hx - x) * towardZ - (hz - z) * towardX);
          return toward > 0.4 && toward < 12 && aside < half && hTop > y + height * 0.4 + toward * slope;
        };
        if (tall.some((house) => blocks(house.x, house.z, house.top, house.reach + 0.2))) hidden += 1;
        if (built.landmarks.some(({ mark }) => mark.mesh !== mesh && blocks(mark.mesh.position.x, mark.mesh.position.z, mark.mesh.position.y + mark.height, mark.radius * 0.8))) hidden += 1;
      }
      const score = (pairs ? apart / pairs : 0) - hidden / Math.max(1, marks.length);
      if (score > bestScore + 0.001) {
        bestScore = score;
        best = turn;
      }
    }
    return best;
  };

  /* ---------- What is on show ---------- */

  let host: HTMLElement | null = null;
  let current: ModelScene | null = null;
  let currentKey = '';
  let marks: { key: string; mark: Mark; no?: number }[] = [];
  /** Places worth a visit that are not in the plan. */
  let offers: { key: string; mark: Mark }[] = [];
  let picked = new Set<Mark>();
  /** How pink each building is to be, when not all or nothing. */
  let tints = new Map<Mark, number>();
  let onShow: BuiltCity | null = null;
  let labels: Label[] = [];
  let settledFor = 0;
  let onPick: AttachOptions['onPick'] = () => {};
  let tilts = false;

  const offerKey = (place: CityPlace) => `offer:${place.id}`;
  const shorten = (name: string) => {
    const plain = name.split(/ [(（]/)[0].trim();
    return plain.length > 24 ? `${plain.slice(0, 22).trimEnd()}…` : plain;
  };

  /** Places beyond the board say how far off they really are. */
  const withDistance = ({ far }: Mark, name: string) => (far ? `${shorten(name)}, ${far < 9500 ? (far / 1000).toFixed(1) : Math.round(far / 1000)} km` : shorten(name));

  /** The room the stage's own controls take along its top, left and right. */
  const controls = { left: 0, right: 0, zoomWidth: 0, zoomTop: Infinity };
  const measureControls = () => {
    const wide = (name: string) => host?.parentElement?.querySelector<HTMLElement>(name)?.offsetWidth ?? 0;
    const [left, right] = [wide('.city-switch'), wide('.city-controls .city-button')];
    controls.left = left ? left + 22 : 0;
    controls.right = right ? right + 22 : 0;
    const zoomButtons = host?.parentElement?.querySelector<HTMLElement>('.city-zoom');
    controls.zoomWidth = zoomButtons?.offsetWidth ? zoomButtons.offsetWidth + 18 : 0;
    controls.zoomTop = controls.zoomWidth && zoomButtons ? zoomButtons.offsetTop - 34 : Infinity;
  };

  const setLabels = (list: { mark: Mark; text: string; numbers?: string; focused: boolean; isOffer?: boolean; isRough?: boolean; weight: number; key: string }[]) => {
    labelBox.replaceChildren();
    labels = list.map(({ mark, text, numbers, focused, isOffer = false, isRough = false, weight, key }) => {
      const element = document.createElement('button');
      element.type = 'button';
      element.className = `city-label${numbers ? '' : ' is-plain'}${isOffer ? ' is-offer' : ''}${isRough ? ' is-rough' : ''}${focused ? ' is-focused' : ''}`;
      if (numbers) {
        const badge = document.createElement('i');
        badge.textContent = numbers;
        element.append(badge);
      }
      const words = document.createElement('span');
      words.textContent = text;
      element.append(words);
      element.setAttribute('aria-label', numbers ? `Stop ${numbers}, ${text}` : text);
      element.addEventListener('click', () => onPick(key));
      labelBox.append(element);
      return { mark, element, width: element.offsetWidth, numbered: Boolean(numbers), focused, isOffer, weight };
    });
  };

  const frameScene = () => {
    if (!current) return;
    if (current.kind === 'budget') {
      const tower = towers.find(({ key }) => key === (current as { focus: string | null }).focus);
      if (tower) lookAt(tower.holder.position.x * 0.55, 3.6, tower.holder.position.z * 0.5, 9.5, 0.5, 0.42);
      else lookAt(0, 3, 0, 11.5, 0.5, 0.42);
      return;
    }
    if (current.kind === 'checklist') {
      lookAt(0, 0.6, 0, checklistReach, 0.55, 0.66);
      return;
    }
    const built = onShow;
    if (!built) return;
    const { focus } = current;
    const focused = marks.find(({ key }) => key === focus)?.mark ?? built.landmarks.find(({ place }) => offerKey(place) === focus)?.mark;
    if (focused) {
      const { x, y, z } = focused.mesh.position;
      lookAt(x, y + focused.height * 0.5 + 0.25, z, Math.max(3.3, focused.height * 1.15, focused.radius * 2), focused.from ?? clearestTurn(built, [focused], 0.5), 0.5);
      return;
    }
    const chosen = [...picked];
    if (current.whole || !chosen.length) {
      const { view } = built;
      // A narrow screen comes in closer, onto the middle of the city.
      lookAt(view.x, built.land.heightAt(view.x, view.z), view.z, camera.aspect < 1.15 ? view.reach * 0.86 : view.reach, view.turn, view.tilt);
      return;
    }
    const xs = chosen.map(({ mesh }) => mesh.position.x);
    const zs = chosen.map(({ mesh }) => mesh.position.z);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2;
    const z = (Math.min(...zs) + Math.max(...zs)) / 2;
    const reach = Math.max(...chosen.map(({ mesh }) => Math.hypot(mesh.position.x - x, mesh.position.z - z))) * 1.05 + 2.8;
    lookAt(x, built.land.heightAt(x, z) + 0.6, z, reach, chosen.length === 1 && chosen[0].from !== null ? chosen[0].from : clearestTurn(built, chosen, 0.62), 0.62);
  };

  const show = (next: ModelScene) => {
    const nextKey = JSON.stringify(next);
    if (nextKey === currentKey) return;
    currentKey = nextKey;
    current = next;
    settledFor = 0;
    if (next.kind === 'city') {
      const built = cityFor(next.city);
      onShow = built;
      if (built) wearCity(built);
      if ((state === 'ready') !== (built !== null)) say(built ? 'ready' : 'loading');
      marks = next.marks.flatMap(({ key, no }) => {
        const mark = built?.markOf.get(key);
        return mark ? [{ key, mark, no }] : [];
      });
      picked = new Set(marks.map(({ mark }) => mark));
      // The best known first; the ones already in the plan or among the ideas are not news.
      const planned = new Set(built?.markOf.values());
      const ideas = next.city.stops.filter(({ isIdea }) => isIdea);
      offers = (built?.landmarks ?? [])
        .filter(({ mark, place }) => !place.shared && (!planned.has(mark) || offerKey(place) === next.focus))
        .sort((a, b) => Number(Boolean(a.mark.far)) - Number(Boolean(b.mark.far)))
        .filter(({ mark, place }) => !picked.has(mark) && !ideas.some(({ name }) => place.matches(name)))
        .filter(({ place }, i) => i < next.offers || offerKey(place) === next.focus)
        .map(({ mark, place }) => ({ key: offerKey(place), mark }));
      tints = new Map(offers.map(({ key, mark }) => [mark, key === next.focus ? 1 : 0.42]));
      // With one of them up close, the others step back.
      const closest = marks.find(({ key }) => key === next.focus)?.mark;
      if (closest) for (const mark of picked) if (mark !== closest) tints.set(mark, 0.38);
      for (const mark of built?.extras.values() ?? []) if (!mark.colour) mark.mesh.visible = picked.has(mark);
    } else {
      if (state !== 'ready') say('ready');
      onShow = null;
      marks = [];
      offers = [];
      tints = new Map();
      if (next.kind === 'budget') {
        syncBudget(next.towers);
        picked = new Set(towers.filter(({ key }) => !next.focus || next.focus === key).map(({ mark }) => mark));
      } else {
        syncChecklist(next.plots);
        picked = new Set(plots.map(({ mark }) => mark));
      }
    }
    for (const { group } of cities.values()) group.visible = group === onShow?.group;
    budget.visible = next.kind === 'budget';
    checklist.visible = next.kind === 'checklist';
    drawRoute(next.kind === 'city' && next.route ? marks.map(({ mark }) => mark) : []);

    if (next.kind === 'budget') {
      setLabels(towers.map(({ key, mark }) => ({ key, mark, text: mark.name, focused: key === next.focus, weight: next.towers.find((part) => part.key === key)?.max ?? 0 })));
    } else if (next.kind === 'checklist') {
      setLabels([]);
    } else {
      // Two stops in one building share a label: "2, 3".
      const byMark = new Map<Mark, typeof marks>();
      for (const entry of marks) byMark.set(entry.mark, [...(byMark.get(entry.mark) ?? []), entry]);
      setLabels([...[...byMark].map(([mark, entries]) => ({
        key: entries.find(({ key }) => key === next.focus)?.key ?? entries[0].key,
        mark,
        text: withDistance(mark, mark.shared ? next.city.stops.find(({ key }) => key === entries[0].key)?.name ?? mark.name : mark.name),
        isRough: entries.every(({ key }) => onShow?.rough.has(key)),
        numbers: entries[0].no === undefined ? undefined : entries.map(({ no }) => no).join(', '),
        focused: entries.some(({ key }) => key === next.focus),
        weight: mark.shared ? 0 : mark.height,
      })), // They come best known first, and keep their names in that order.
      ...offers.map(({ key, mark }, index) => ({ key, mark, text: withDistance(mark, mark.name), focused: key === next.focus, isOffer: true, weight: -100 - index }))]);
    }
    measureControls();
    frameScene();
    refreshShadows();
  };

  /** Puts the labels over their buildings, lifting or shrinking those that would cover another. */
  const point = new Vector3();
  const placeLabels = () => {
    const width = root.clientWidth;
    const height = root.clientHeight;
    const used: [number, number, number][] = [];
    const spots = labels
      .map((label) => {
        tipOf(label.mark, point).project(camera);
        return { label, x: (point.x * 0.5 + 0.5) * width, y: (-point.y * 0.5 + 0.5) * height - 46, off: Math.abs(point.x) > 1.05 || Math.abs(point.y) > 1.1 };
      })
      .sort((a, b) => Number(b.label.focused) - Number(a.label.focused) || b.label.weight - a.label.weight || b.y - a.y);
    for (const { label, x, y, off } of spots) {
      const { element, numbered } = label;
      element.style.visibility = off ? 'hidden' : '';
      if (off) continue;
      const edge = y > controls.zoomTop && x < width - controls.zoomWidth ? width - controls.zoomWidth : width;
      const kept = Math.max(label.width / 2 + 6, Math.min(edge - label.width / 2 - 6, x));
      const isTaken = (at: number, size: number, up: number) =>
        up < 4
        || (up > controls.zoomTop && at + size / 2 > width - controls.zoomWidth)
        || (up < TOP_CONTROLS && (at - size / 2 < controls.left || (controls.right > 0 && at + size / 2 > width - controls.right)))
        || used.some(([ux, uy, usize]) => Math.abs(ux - at) < (usize + size) / 2 + 5 && Math.abs(uy - up) < 34);
      const findRoom = (size: number, at: number) => (numbered || current?.kind === 'budget' ? [0, 36, 54, 72] : label.isOffer ? [0, 36] : [0]).find((lift) => !isTaken(at, size, y - lift));
      let lift = findRoom(label.width, kept);
      const small = lift === undefined;
      if (small) lift = numbered ? findRoom(30, x) ?? 0 : 0;
      const size = small ? (numbered ? 30 : 12) : label.width;
      const at = small ? x : kept;
      // A number never goes under the page's header.
      const top = Math.max(numbered ? 6 : -Infinity, y - (lift ?? 0) + (small && !numbered ? 26 : 0));
      element.classList.toggle('is-small', small);
      element.style.setProperty('--stem', `${lift}px`);
      element.style.transform = `translate(${(at - size / 2).toFixed(1)}px, ${top.toFixed(1)}px)`;
      element.style.zIndex = small ? (numbered ? '3' : '1') : '2';
      used.push([at, numbered ? top : y - (lift ?? 0), size]);
    }
  };

  /* ---------- Painting ---------- */

  let isNight = false;
  const mixed = new Color();
  const pinkNow = new Color();
  const paint = () => {
    const dark = night.value;
    shared.forEach(([material, [day, late]]) => material.color.copy(day).lerp(late, dark));
    parkColour.value.copy(PARK[0]).lerp(PARK[1], dark);
    roadColour.value.copy(ROAD[0]).lerp(ROAD[1], dark);
    clearPink.color.copy(LINE[0]).lerp(LINE[1], dark);
    edges.color.copy(clearPink.color);
    dotColour.color.copy(clearPink.color);
    sky.intensity = (0.7 - 0.2 * dark) * Math.PI;
    sky.color.set('#ffffff').lerp(mixed.set('#b9a6e0'), dark);
    sun.intensity = (0.5 - 0.2 * dark) * Math.PI;
    sun.color.set('#fff6ef').lerp(mixed.set('#a9b6ff'), dark);
    (table.material as ShadowMaterial).opacity = 0.15 + 0.25 * dark;
    pinkNow.copy(PINK[0]).lerp(PINK[1], dark);
    mixed.copy(WHITE[0]).lerp(WHITE[1], dark);
    const all = onShow ? [...onShow.landmarks.map(({ mark }) => mark), ...onShow.extras.values()] : current?.kind === 'budget' ? towers.map(({ mark }) => mark) : plots.map(({ mark }) => mark);
    for (const { colour, on } of all) {
      if (!colour) continue;
      colour.color.copy(mixed).lerp(pinkNow, on);
      colour.emissive.copy(pinkNow).multiplyScalar(on * (0.2 + dark * 0.16));
    }
    return all;
  };

  const resize = () => {
    const width = root.clientWidth;
    const height = root.clientHeight;
    if (!width || !height) return;
    const before = camera.aspect;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Setting the offset also works out the picture anew.
    camera.setViewOffset(width, height, 0, coveredNow / 2, width, height);
    if (Math.abs(before - camera.aspect) > 0.01) frameScene();
    measureControls();
    settledFor = 0;
  };

  const fingers = new Map<number, [number, number]>();
  /** How fast a drag was turning the model as it was let go, in radians a second. */
  let spin = 0;
  let lastMove = 0;
  let isInView = true;
  let shownNorth = '';
  let frame = 0;
  let last = 0;
  const draw = (time: number) => {
    frame = 0;
    if (!host || !isInView || document.hidden) return;
    frame = requestAnimationFrame(draw);
    // Once everything has arrived, only the small movements are left: half the frames will do.
    if (settledFor > 20 && time - last < 30) return;
    const elapsed = Math.min(0.05, (time - last) / 1000 || 0.016);
    last = time;
    const follow = calm.matches ? 1 : 1 - Math.exp(-elapsed * 3.6);
    let moving = false;
    for (const part of Object.keys(now) as (keyof typeof now)[]) {
      const step = goal[part] - now[part];
      if (Math.abs(step) > 0.002) moving = true;
      now[part] += step * follow;
    }
    const dark = isNight ? 1 : 0;
    if (Math.abs(dark - night.value) > 0.002) {
      night.value += (dark - night.value) * (1 - Math.exp(-elapsed * 4));
      moving = true;
    } else night.value = dark;
    const fade = 1 - Math.exp(-elapsed * 7);
    for (const mark of paint()) {
      const to = tints.get(mark) ?? (picked.has(mark) ? 1 : 0);
      if (Math.abs(to - mark.on) > 0.004) moving = true;
      mark.on += (to - mark.on) * fade;
    }
    const isGrowing = current?.kind === 'budget' ? growTowers(1 - Math.exp(-elapsed * 6)) : current?.kind === 'checklist' ? growPlots(1 - Math.exp(-elapsed * 6)) : false;
    if (isGrowing) {
      moving = true;
      refreshShadows();
    }
    if (onShow && growCity(onShow, elapsed)) moving = true;
    if (spreadRings(elapsed)) moving = true;
    if (drawn < 1 && path.length && (onShow?.risen ?? 1) >= 1) {
      drawn = Math.min(1, drawn + elapsed / 0.9);
      moving = true;
    }
    dots.count = Math.floor(path.length * drawn);
    walker.visible = drawn >= 1 && path.length > 0 && !calm.matches;
    // Let go while turning, the model glides to a stop.
    if (Math.abs(spin) > 0.02 && !fingers.size) {
      goal.turn += spin * elapsed;
      now.turn += spin * elapsed;
      spin *= Math.exp(-elapsed * 3.4);
      moving = true;
    }
    if (Math.abs(covered - coveredNow) > 0.5) {
      coveredNow += (covered - coveredNow) * follow;
      const [width, height] = [root.clientWidth, root.clientHeight];
      if (width && height) camera.setViewOffset(width, height, 0, coveredNow / 2, width, height);
      moving = true;
    }
    settledFor = moving ? 0 : settledFor + 1;
    // Zoomed or moved by hand, the shadows follow once it comes to rest.
    if (settledFor === 4) aimSun();
    const north = now.turn.toFixed(2);
    if (north !== shownNorth) {
      shownNorth = north;
      host.parentElement?.style.setProperty('--north', `${north}rad`);
    }
    if (!calm.matches) {
      onShow?.motion?.(time / 1000);
      onShow?.traffic.move(time / 1000);
      if (path.length) walker.position.copy(path[Math.floor(((time / 1000) * 7) % path.length)]);
    }
    const flat = Math.cos(now.tilt);
    camera.position.set(now.x + Math.sin(now.turn) * flat * now.away, now.y + Math.sin(now.tilt) * now.away, now.z + Math.cos(now.turn) * flat * now.away);
    camera.lookAt(now.x, now.y, now.z);
    renderer.render(scene, camera);
    placeLabels();
  };
  const wake = () => {
    settledFor = 0;
    if (!frame) frame = requestAnimationFrame(draw);
  };
  document.addEventListener('visibilitychange', wake);

  /* ---------- Hands on ---------- */

  const zoom = (factor: number) => {
    goal.away = Math.max(10, Math.min(190, goal.away * factor));
    wake();
  };
  const turnBy = (dx: number, dy: number, canTilt: boolean) => {
    goal.turn -= dx * 0.0075;
    now.turn -= dx * 0.0075;
    if (canTilt) {
      goal.tilt = Math.max(0.2, Math.min(1.35, goal.tilt + dy * 0.005));
      now.tilt = goal.tilt;
    }
    root.dispatchEvent(new CustomEvent('model-turned', { bubbles: true }));
    wake();
  };
  let travelled = 0;
  let spread = 0;
  let between: [number, number] = [0, 0];
  canvas.addEventListener('pointerdown', (event) => {
    fingers.set(event.pointerId, [event.clientX, event.clientY]);
    canvas.setPointerCapture(event.pointerId);
    if (fingers.size === 1) travelled = 0;
    spread = 0;
    spin = 0;
  });
  canvas.addEventListener('pointermove', (event) => {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    const dx = event.clientX - finger[0];
    const dy = event.clientY - finger[1];
    fingers.set(event.pointerId, [event.clientX, event.clientY]);
    travelled += Math.abs(dx) + Math.abs(dy);
    if (fingers.size === 1) {
      turnBy(dx, dy, tilts || event.pointerType === 'mouse');
      const since = Math.max(4, event.timeStamp - lastMove) / 1000;
      lastMove = event.timeStamp;
      spin = since > 0.1 ? 0 : Math.max(-4, Math.min(4, spin * 0.6 + ((-dx * 0.0075) / since) * 0.4));
      return;
    }
    const [a, b] = [...fingers.values()];
    const distance = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
    const centre: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (spread) {
      zoom(spread / distance);
      now.away = goal.away;
      // Two fingers also slide the model.
      const scale = now.away * 0.00095;
      const mx = (centre[0] - between[0]) * scale;
      const my = (centre[1] - between[1]) * scale;
      const cos = Math.cos(now.turn);
      const sin = Math.sin(now.turn);
      const limit = onShow?.land.side ?? 20;
      goal.x = Math.max(-limit, Math.min(limit, goal.x - mx * cos - my * sin));
      goal.z = Math.max(-limit, Math.min(limit, goal.z + mx * sin - my * cos));
      now.x = goal.x;
      now.z = goal.z;
    }
    spread = distance;
    between = centre;
  });
  const pickAt = (x: number, y: number) => {
    const { left, top: above, width, height } = canvas.getBoundingClientRect();
    const isChecklist = current?.kind === 'checklist';
    const list: { key: string; mark: Mark }[] = isChecklist ? plots : current?.kind === 'budget' ? towers : [...marks, ...offers];
    let best: string | null = null;
    let nearest = isChecklist ? 24 : 38;
    for (const { key, mark } of list) {
      mark.mesh.getWorldPosition(point);
      point.y += isChecklist ? 0.3 : mark.height * 0.5;
      point.project(camera);
      const distance = Math.hypot((point.x * 0.5 + 0.5) * width - (x - left), (-point.y * 0.5 + 0.5) * height - (y - above));
      if (distance < nearest) {
        nearest = distance;
        best = key;
      }
    }
    if (best) onPick(best);
  };
  const lift = (event: PointerEvent) => {
    const wasOne = fingers.size === 1;
    fingers.delete(event.pointerId);
    spread = 0;
    if (!wasOne || calm.matches || event.type !== 'pointerup' || event.timeStamp - lastMove > 60) spin = 0;
    if (event.type === 'pointerup' && wasOne && travelled < 8) pickAt(event.clientX, event.clientY);
    wake();
  };
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('wheel', (event) => {
    // The wheel scrolls the page; with Ctrl or a pinch on a trackpad it zooms.
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    zoom(Math.exp(event.deltaY * 0.008));
  }, { passive: false });
  canvas.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      turnBy(event.key === 'ArrowLeft' ? -24 : 24, 0, false);
    } else if (event.key === '+' || event.key === '=') zoom(0.85);
    else if (event.key === '-') zoom(1.18);
  });

  return {
    attach(next, options) {
      host = next;
      shownNorth = '';
      onPick = options.onPick;
      tilts = options.tilts;
      onState = options.onState;
      onState?.(state);
      covered = 0;
      canvas.style.touchAction = options.tilts ? 'none' : 'pan-y';
      next.append(root);
      resize();
      const sizes = new ResizeObserver(() => { resize(); wake(); });
      sizes.observe(root);
      const views = new IntersectionObserver(([entry]) => {
        isInView = entry.isIntersecting;
        if (isInView) wake();
      });
      views.observe(root);
      wake();
      return () => {
        sizes.disconnect();
        views.disconnect();
        if (host !== next) return;
        host = null;
        onState = undefined;
        isInView = true;
        fingers.clear();
        root.remove();
      };
    },
    show(next) {
      show(next);
      wake();
    },
    setNight(next) {
      if (!host || isFirstView) night.value = next ? 1 : 0;
      isNight = next;
      wake();
    },
    zoom,
    inset(pixels) {
      if (covered === pixels) return;
      covered = pixels;
      frameScene();
      wake();
    },
    faceNorth() {
      goal.turn = Math.round(now.turn / (Math.PI * 2)) * Math.PI * 2;
      spin = 0;
      wake();
    },
    offered(key) {
      const entry = onShow?.landmarks.find(({ place }) => offerKey(place) === key);
      return entry ? { place: entry.place, far: entry.mark.far } : null;
    },
    retry() {
      if (!current) return;
      currentKey = '';
      show(current);
      wake();
    },
  };
};

let engine: CityEngine | null = null;

/** The one model of the app: every page borrows it, so it is built once and glides from page to page. */
export const cityEngine = (): CityEngine => {
  engine ??= createEngine();
  return engine;
};
