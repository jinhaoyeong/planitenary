import {
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  HalfFloatType,
  InstancedMesh,
  Light,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  Object3D,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  QuadraticBezierCurve3,
  RGBADepthPacking,
  RingGeometry,
  Scene,
  ShaderMaterial,
  ShadowMaterial,
  Vector2,
  SphereGeometry,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
  type Material,
  type Texture,
} from 'three';
import { buildingAt, metresBetween, type CityMap, type MapStop } from '../../lib/cityMap/format';
import { NowhereError, loadCityMap, loadGround, mapIdOf } from '../../lib/cityMap/loadMap';
import { groundFile, handMadeCity, placesIn, placesOnMap, withFacts, type CityPlace } from '../../lib/cityPlaces';
import type { ModelCity, ModelScene, ModelStop } from '../../lib/cityScenes';
import { modelForStop } from '../../lib/placeModels';
import { makeBirds } from './birds';
import { bounce, createBounce } from './bounce';
import { createFinish } from './finish';
import { LEVELS, makePace } from './pace';
import { Kit, soft, type Builder, type P2, type P3 } from './kit';
import { FLOOR, FOOT, TRACK_WIDE, SHED, trackShape, edgeShape, landShape, layBoats, layLand, layRails, paintGround, pictureOf, squareCanvas, streetTrees, treeSpots, type Land, type Spot, type Way } from './land';
import { atOnce, paced, type Steps } from './steps';
import { buildTown, coverOf, type House, type Town } from './town';
import { isInside } from './homeDetails';
import { setUpShade } from './shade';
import { townMaterial, townShadow } from './townPaint';
import { lookOf, type TownLook } from './townLooks';
import { paintedMaterial, world } from './materials';
import { HOME, type ModelName } from './models';
import { keepsLeft, regionOf, type Region } from './models/regions';
import { firstView } from './firstView';
import { footingOf, isOnSite, offSite, reachOfSite, settle, sitesAlong, spotsOn, type Footing, type Site, type Wish } from './placing';
import { makeTreeDetail, setTree, type CityTree } from './treeDetail';
import { woodsOf, yardTreesOf } from './models/small';
import { BUILDING_AT, budgetGround, budgetPart, lotAt } from './models/budget';
import { WHOLE, further, inOrder, makeBuilders, siteLeft, stageOf, type BuiltShape } from './builders';
import { CRANE_SITE, HOUSE_KINDS, SITE_KINDS, STEP, plotHouse, plotSite, siteFor, streetStrolls, townGround, townStrolls } from './models/town';
import { makeStrollers } from './strollers';
import { hashOf, randomFrom } from './random';
import { dryOf, leaveShape, shapeOf, takeShape, type ModelShape } from './shapes';
import { makeSkies } from './sky';
import { cityNow, deckMaterial, earthMaterial, ghostMaterials, groundMaterial, makeDrift, ringMaterial, waterMaterial, wearRegion, type Slice } from './surfaces';
import { greenOf, makeDressing, type Dressed } from './dressing';
import { Streets, buildRoads } from './streets';
import { makeTextures } from './textures';
import { noteFailed, noteFine } from './lastStart';
import { allReady, nextFrame } from './ready';
import { startTraffic, type Traffic } from './traffic';
import { railwaysOf, stationShape, stationSpots, type Railway } from './trains';
import { placeAlong } from './lanes';
import { panTarget } from './cameraBounds';
import { makeWakes } from './wakes';

/** One building that can be picked out in pink. */
interface Mark {
  name: string;
  /** Stands for many places, so its stop's own name goes on the label. */
  shared: boolean;
  at: Spot;
  radius: number;
  /** The scale its model is drawn at: landmarks close together are smaller. */
  size: number;
  /** The ground it takes, and the level that is made at; a place on a board of its own has its site there. */
  site: Site;
  footing: Footing;
  /** The model it is, shared with others that look the same. */
  shape: ModelShape | null;
  /** How many metres away, when it lies beyond the board and stands on a small one of its own. */
  far?: number;
  /** How far that small board reaches. */
  board?: number;
  /** The side it looks best from, in radians; worked out when missing. */
  from: number | null;
  mesh: Mesh<BufferGeometry, Material>;
  /** The glowing ring round it when it is in the plan. */
  ring: Mesh<BufferGeometry, Material> | null;
  /** Not in the plan yet: see-through, and standing in for the real one if there is one. */
  isIdea: boolean;
  instead?: Mark;
  /** What its material is told of `on`. */
  glow: { value: number };
  height: number;
  /** 0 is somewhere to go, 1 is in the plan. */
  on: number;
  /** How far it has come up out of the ground. */
  grown: number;
  /** Counts down from 1 as it gives a jump: it was just put into the plan. */
  hop: number;
}

/** Models that are mostly water, and are not needed where the map has that water itself. */
const AFLOAT = new Set<ModelName>(['lake', 'colourLakes', 'fountain', 'boats']);
const isOpenWater = (land: Land, [x, z]: Spot) => Array.from({ length: 13 }, (_, i): Spot => (i ? [x + Math.cos(i * 0.5236) * (i % 2 ? 0.35 : 0.7), z + Math.sin(i * 0.5236) * (i % 2 ? 0.35 : 0.7)] : [x, z])).filter((spot) => land.isWet(...spot)).length > 9;

interface View { x: number; z: number; /** How much of the scene fits, from its middle. */ reach: number; /** Which side it is seen from, in radians from the south. */ turn: number; tilt: number }

/** The small round board of a place far from the city, with the real ground around it. */
interface Island { group: Group; trees: CityTree[]; clear: () => void; /** Its ground, once that is known. */ land: Land | null }

interface BuiltCity {
  id: string;
  land: Land;
  group: Group;
  /** Roads, parks and water, for the land's paint; what it is drawn on, and for which ramps under ground. */
  picture: Texture;
  canvas: HTMLCanvasElement;
  painted: string;
  landmarks: { mark: Mark; place: CityPlace }[];
  town: Town;
  /** Where in it people live, for its ground. */
  cover: Texture;
  /** What lies on the land and is laid anew when that is levelled for something. */
  laid: Record<'ground' | 'banks' | 'decks' | 'tracks' | 'stations' | 'ropes', Mesh<BufferGeometry, Material>>;
  /** What the land was last levelled for. */
  laidFor: string;
  trees: CityTree[];
  woods: InstancedMesh[];
  region: Region;
  /** How people build there. */
  look: TownLook;
  country?: string;
  /** How high the water lies where one looks; none for a city without any. */
  waterAt: number | null;
  view: View;
  /** From the middle of the view to the board's furthest corner. */
  reach: number;
  /** Buildings put up for this trip's own stops. */
  extras: Map<string, Mark>;
  /** See-through ones for saved ideas. The land isn't changed for them, so they can stay, unseen, while a page shows only the plan. */
  ideas: Map<string, Mark>;
  /** Houses, and what grows there, that had to go for the plan; an idea only takes more away while it is seen. */
  cleared: { houses: Set<House>; isTaken: (x: number, z: number) => boolean };
  islands: Map<Mark, Island>;
  /** Which building each stop is, by the stop's key. */
  markOf: Map<string, Mark>;
  /** Stops whose exact place is not known. */
  rough: Set<string>;
  stopsKey: string;
  /** The city comes up from the middle outwards the first time it is seen: 0 to 1. */
  risen: number;
  traffic: Traffic | null;
  /** Its roads, as they are painted, built and driven on. */
  streets: Streets;
  /** What grass, bushes and lamps go by, once its ground is laid. */
  dressed: Dressed | null;
  motion: ((seconds: number) => void) | null;
}

interface Tower { key: string; label: string; holder: Group; roof: Mesh; roofTop: number; turning: { mesh: Mesh; axis: 'y' | 'z'; pace: number } | null; clear: Mesh; slice: Slice; mark: Mark; low: number; high: number; toLow: number; toHigh: number }
interface Plot {
  key: string;
  mark: Mark;
  /** How far it is with being built, and whether it should be. */
  grown: number;
  to: number;
  /** Seconds until it is its turn, when several are ticked at once. */
  wait: number;
  /** The building site that stands there until then; some have a crane. */
  site: { mesh: InstancedMesh; no: number; isTall: boolean };
  kind: number;
  shape: BuiltShape;
  /** What of it is cut off, while its walls go up. */
  top: { value: number };
  /** Its own hold on the shape while only a part of it is there. */
  own: BufferGeometry | null;
}

interface Label { mark: Mark; element: HTMLButtonElement; width: number; numbered: boolean; focused: boolean; isOffer: boolean; weight: number }

interface AttachOptions {
  onPick: (key: string) => void;
  /** Whether dragging up and down tilts the model; otherwise that scrolls the page. */
  tilts: boolean;
  /** Free to look around: dragging moves across the city, and nothing on the page moves the view. */
  roams?: boolean;
  onState?: (state: CityState) => void;
  /** The device let go of the drawing: ask for a new engine. */
  onLost?: () => void;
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
  /** What one finger or the mouse does while looking around: move across the city, or turn and tilt it. */
  grip: (next: 'move' | 'turn') => void;
  /** Back to the view the page asked for. */
  goBack: () => void;
  /** The place an offer stands for, by its key. */
  offered: (key: string) => OfferedPlace | null;
  /** The next tap on the ground says where on the real map it was, instead of picking a place; null goes back. */
  aim: (onSpot: ((coords: [number, number]) => void) | null) => void;
  /** Asks for a map again that could not be read. */
  retry: () => void;
}

const FIELD_OF_VIEW = 24;
const HALF_VIEW = Math.tan(((FIELD_OF_VIEW / 2) * Math.PI) / 180);
/** The side the checklist's town is seen from. */
const TOWN_TURN = 0.55;
/** How wide one plot of it is at least to be on the low stage of a phone, in pixels. */
const PLOT_ACROSS = 78;
/** The most dots one picture is drawn with. */
const MOST_DOTS = 4.2e6;
/** On a phone, whose graphics share its memory with everything else: every dot of the stage on a page, a little less when it fills the screen. */
const MOST_ON_PHONE = 1.7e6;
/** How near one can go while looking around. */
const CLOSEST = 1.7;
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

  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: 'high-performance' });
  const chip = chipOf(renderer);
  if (/swiftshader|llvmpipe|softpipe|basic render|software/i.test(chip)) {
    renderer.dispose();
    renderer.forceContextLoss();
    throw new NoChipError();
  }
  setUpShade(renderer);
  /** Whether what bounces off the city has changed, and how many frames ago it was last drawn. */
  const rebound = { isDue: true, since: 0 };
  const refreshShadows = () => {
    renderer.shadowMap.needsUpdate = true;
    rebound.isDue = true;
  };
  /** A phone or a tablet, which gets fewer houses and plants. */
  const isCoarse = window.matchMedia('(pointer: coarse)').matches;
  let isOver = false;
  /** Whether it has been drawn for a while without trouble. */
  let isSteady = false;
  const end = () => {
    isOver = true;
    engine = null;
    renderer.dispose();
    onLost?.();
  };
  // After sleep, or when another page crashed the graphics, all that was drawn once is gone: it is built anew.
  canvas.addEventListener('webglcontextlost', () => {
    if (isOver) return;
    // Phones also take the drawing away while another app is in front. That says nothing about what this one can carry.
    if (!document.hidden && performance.now() - backSince > 3000) {
      // Lost while it was starting, the start was too much: on a computer the next one could take the whole browser down.
      losses += isSteady ? 1 : isCoarse ? 2 : MOST_LOSSES + 1;
      if (!isSteady) noteFailed();
    }
    end();
  });
  const finish = createFinish(renderer);
  const bouncing = createBounce(renderer);
  const mostDots = isCoarse && Math.min(window.screen.width, window.screen.height) < 600 ? MOST_ON_PHONE / (1 + losses) : MOST_DOTS;
  /** On a large sharp screen a little less than every dot is drawn; nobody sees it, and it keeps the picture moving. */
  const ratioAt = (share: number) => Math.max(1, Math.min(window.devicePixelRatio || 1, Math.sqrt(mostDots / Math.max(1, root.clientWidth * root.clientHeight))) * share);
  /** How much is drawn, by how well the device keeps up. */
  const pace = makePace((isCoarse ? 1 : 0) + losses, (level) => ratioAt(LEVELS[level].share), () => setDots(), /direct3d|d3d/i.test(chip) ? 2 : 0);
  const qualityNow = () => LEVELS[pace.level].quality;
  const ratioNow = () => ratioAt(LEVELS[pace.dots].share);

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const scene = new Scene();
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 2, 700);
  /** Seen by the camera, but not in the water. */
  const NOT_MIRRORED = 1;
  camera.layers.enable(NOT_MIRRORED);
  const SUN_WAY = new Vector3(24, 41, 19).normalize();
  const sun = new DirectionalLight(0xffffff, 3);
  sun.position.set(24, 41, 19);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { near: 1, far: 130 });
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 2.4;
  scene.add(sun, sun.target);
  const skies = makeSkies(renderer);
  const textures = makeTextures(renderer);
  world.detail.value = textures.texture;

  /* ---------- Materials ---------- */

  const { night } = world;
  /** Trees, traffic and whatever else belongs to no plan. */
  const scenery = paintedMaterial({ value: -1 });
  const water = waterMaterial();
  const earth = earthMaterial();
  const deck = deckMaterial();
  const soil = groundMaterial(cityNow.ground);
  const brick = townMaterial(true);
  const standing = townMaterial(false);
  const brickShadow = townShadow();
  const ghost = ghostMaterials();
  const dotColour = new MeshBasicMaterial();
  /** Where the last city was, for the houses of the checklist. */
  let homeRegion: Region = 'south';

  const colours = (day: string, dark: string): [Color, Color] => [new Color(day), new Color(dark)];
  const SHEET = colours('#c98fa6', '#8a6fa6');
  const PINK = colours('#dc2468', '#ff5c92');
  const HAZE = colours('#efe2ea', '#39406a');
  const SUN = colours('#fff0d8', '#cfdcf0');

  const table = new Mesh(new CircleGeometry(90, 48).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: 0.16 }));
  table.position.y = FOOT - 0.07;
  table.receiveShadow = true;
  scene.add(table);
  /** A soft shadow under a board, square or round. The real ones would fall in scraps over its edge. */
  const softShadow = (half: number, isRound: boolean) => {
    const blur = isRound ? 1.5 : 5;
    const reach = half + blur;
    const shadow = new Mesh(new PlaneGeometry(reach * 2, reach * 2).rotateX(-Math.PI / 2), new ShaderMaterial({
      uniforms: { uHalf: { value: half - blur * 0.35 }, uBlur: { value: blur }, uNight: night },
      vertexShader: 'varying vec2 vAt;void main(){vAt=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float uHalf;uniform float uBlur;uniform float uNight;varying vec2 vAt;void main(){
        float off = ${isRound ? 'length(vAt)' : 'length(max(abs(vAt)-uHalf+uBlur*.5,0.))+uHalf-uBlur*.5'} - uHalf + uBlur * .5;
        float near = 1. - smoothstep(0., uBlur * 1.5, off);
        gl_FragColor = vec4(mix(vec3(.15,.02,.06),vec3(.001,0.,.003),uNight), near * near * mix(.3,.6,uNight));}`,
      transparent: true,
      depthWrite: false,
    }));
    shadow.layers.set(NOT_MIRRORED);
    shadow.renderOrder = -1;
    shadow.position.set(-blur * 0.14, FOOT - 0.02, -blur * 0.1);
    return shadow;
  };

  /** The drawing the city stands on: a faint grid that fades out, so there is no empty air around the board. */
  const sheetLine = { value: new Color() };
  const sheet = new Mesh(new PlaneGeometry(220, 220).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: { uLine: sheetLine },
    vertexShader: 'varying vec2 vAt;void main(){vAt=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 uLine;varying vec2 vAt;
      float lines(vec2 at){vec2 off=abs(fract(at-.5)-.5)/fwidth(at);return 1.-min(min(off.x,off.y)/1.1,1.);}
      void main(){
        float far = 1. - smoothstep(24., 78., length(vAt));
        gl_FragColor = vec4(uLine, far * max(lines(vAt / 8.) * .24, lines(vAt / 2.) * .11 * (1. - smoothstep(.08, .3, fwidth(vAt.x / 2.) + fwidth(vAt.y / 2.)))));}`,
    transparent: true,
    depthWrite: false,
  }));
  sheet.layers.set(NOT_MIRRORED);
  sheet.position.y = FOOT - 0.05;
  sheet.renderOrder = -2;
  scene.add(sheet);

  const drift = makeDrift(150);
  drift.points.layers.set(NOT_MIRRORED);
  drift.points.visible = !calm.matches;
  scene.add(drift.points);
  const birds = makeBirds();
  birds.mesh.layers.set(NOT_MIRRORED);
  scene.add(birds.mesh);

  const dressing = makeDressing(scenery, isCoarse);
  dressing.group.traverse((part) => part.layers.set(NOT_MIRRORED));
  scene.add(dressing.group);

  const placer = new Object3D();

  /** Pink glass is drawn over its own depth. */
  const seeThrough = (mesh: Mesh<BufferGeometry, Material>) => {
    const depth = new Mesh(mesh.geometry, ghost.depth);
    depth.renderOrder = 1;
    mesh.renderOrder = 2;
    mesh.add(depth);
  };
  // Never seen: with it in the scene the paint for ideas is made at the start with all the rest, not at the first look at one.
  const glass = new Mesh<BufferGeometry, Material>(new BufferGeometry(), ghost.front);
  glass.visible = false;
  seeThrough(glass);
  scene.add(glass);
  /** A building to pick out: a model of its own colours, or a see-through one for what is only an idea. */
  const makeMark = (name: string, at: Spot, radius: number, shape: ModelShape, size: number, from: number | null, isShared: boolean, isIdea = false): Mark => {
    const { wide, deep, mid } = shape.foot;
    const glow = { value: 0 };
    const mesh = new Mesh<BufferGeometry, Material>(shape.geometry, isIdea ? ghost.front : paintedMaterial(glow));
    mesh.name = name;
    if (isIdea) seeThrough(mesh);
    mesh.castShadow = !isIdea;
    mesh.receiveShadow = !isIdea;
    return {
      name, shared: isShared, at, radius, size, shape,
      site: { at, turn: 0, wide: wide * size, deep: deep * size, mid: [mid[0] * size, mid[1] * size] },
      footing: { level: 0, ground: 0, atWater: false },
      from, mesh, ring: null, isIdea, glow, height: shape.height * size, on: 0, grown: 1, hop: 0,
    };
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
  const sizeOn = ({ metres }: Land) => (metres > 700 ? 0.82 : metres > 380 ? 0.56 : 0.48);
  const SMALLEST = 0.3;
  /** How far a landmark of the usual size reaches from its middle, at full size. */
  const FULL = 1.72;
  const reachOf = (shape: ModelShape) => FULL * shape.size;
  /** Lets the page draw between the heavy steps of building a city. */
  const breathe = () => new Promise<void>((go) => { setTimeout(go, 0); });

  let painted: Promise<void> | null = null;
  let skiesPainted: Promise<void> | null = null;
  /**
   * Has the graphics code made for all that is in the scene, beside the page:
   * a phone needs seconds for it, and drawing right away would hold everything up.
   * Where it can't be made there is no model.
   */
  const compile = async () => {
    try {
      await (skiesPainted ??= skies.paint());
      // What reflects a sky needs other code than what doesn't.
      scene.environment ??= skies.day;
      await Promise.all([painted ??= textures.paint(), allReady(renderer, () => {
        finish.prepare(scene, camera);
        bouncing.prepare();
      })]);
    } catch (error) {
      if (!isOver) {
        console.error('The model could not be made ready:', error);
        losses = MOST_LOSSES + 1;
        noteFailed();
        end();
      }
      throw error;
    }
  };
  /** Only for the first drawing of one thing by itself. */
  const FIRST = 30;
  /** Some devices finish the code only when a thing is first drawn, so one of each kind in a new city is drawn out of sight, a little at a time. */
  const warmUp = async (group: Group) => {
    await compile();
    const kinds = new Map<string, Mesh>();
    group.traverse((part) => {
      if (!(part instanceof Mesh) || Array.isArray(part.material) || (part instanceof InstancedMesh && !part.count)) return;
      const { type, side, transparent, customProgramCacheKey } = part.material as Material;
      const key = [type, side, transparent, customProgramCacheKey.call(part.material), part instanceof InstancedMesh && (part.instanceColor ? 2 : 1), part.castShadow, Boolean(part.customDepthMaterial)].join();
      if (!kinds.has(key)) kinds.set(key, part);
    });
    const lights = scene.children.filter((part) => part instanceof Light);
    for (const part of kinds.values()) {
      const [layers, isCulled, seen] = [part.layers.mask, part.frustumCulled, camera.layers.mask];
      part.layers.enable(FIRST);
      part.frustumCulled = false;
      lights.forEach((light) => light.layers.enable(FIRST));
      camera.layers.set(FIRST);
      group.visible = true;
      renderer.shadowMap.needsUpdate = part.castShadow;
      for (const target of qualityNow() > 0 ? [finish.target, bouncing.seen] : [finish.target]) {
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
      }
      renderer.setRenderTarget(null);
      group.visible = false;
      camera.layers.mask = seen;
      part.layers.mask = layers;
      part.frustumCulled = isCulled;
      refreshShadows();
      await nextFrame();
    }
    lights.forEach((light) => light.layers.disable(FIRST));
    if (qualityNow() > 0) bouncing.draw(scene, 0, 0, 10);
  };
  /** Nothing is drawn while the code for it is being made. */
  let isHeld = 0;
  /** Ready, but on a page without a model: then nothing more can go wrong with the start. */
  const restIfAlone = () => { if (!host && !isHeld && !asked.size) noteFine(); };
  const hold = () => {
    isHeld += 1;
    compile().then(() => {
      isHeld -= 1;
      wake();
      restIfAlone();
    }, () => { /* It stays held: the streets stand in for it. */ });
  };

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
  /** Its outline on the ground, turned the way it stands, this much further out. */
  const outlineOf = ({ site: { wide, deep, mid, turn } }: Mark, more: number): P2[] => {
    const [w, d, cos, sin] = [wide + more * 2, deep + more * 2, Math.cos(turn), Math.sin(turn)];
    return soft(w, d, Math.min(w, d) * 0.16 + more * 0.7, 5).map(([x, z]) => [(x + mid[0]) * cos + (z + mid[1]) * sin, -(x + mid[0]) * sin + (z + mid[1]) * cos]);
  };
  /** The ring round it lies on the ground, uphill and down. */
  const ringRound = (built: Pick<BuiltCity, 'land' | 'group' | 'islands'>, mark: Mark) => {
    if (mark.ring) dropRing(built, mark);
    const [inner, outer] = [outlineOf(mark, 0.02), outlineOf(mark, 0.12 + mark.radius * 0.16)];
    const points: number[] = [];
    const sides: number[] = [];
    const order: number[] = [];
    const land = mark.board ? built.islands.get(mark)?.land : built.land;
    const [mx, mz] = mark.site.at;
    // Level across its own width, so that no bump of the land comes through.
    const lieAt = (x: number, z: number) => (!land ? 0 : !land.isWet(x, z) ? land.heightAt(x, z) : mark.footing.atWater ? land.waterAt(x, z) : mark.mesh.position.y - 0.03);
    const lie = (a: P2, b: P2) => Math.max(...[0, 0.5, 1].map((t) => lieAt(mx + a[0] + (b[0] - a[0]) * t, mz + a[1] + (b[1] - a[1]) * t))) + 0.035;
    inner.forEach((from, i) => {
      const next = (i + 1) % inner.length;
      const pieces = Math.max(1, Math.ceil(Math.hypot(inner[next][0] - from[0], inner[next][1] - from[1]) / 0.12));
      for (let piece = 0; piece < pieces; piece += 1) {
        const t = piece / pieces;
        const [near, far] = [inner, outer].map((line): P2 => [line[i][0] + (line[next][0] - line[i][0]) * t, line[i][1] + (line[next][1] - line[i][1]) * t]);
        const y = lie(near, far);
        points.push(near[0], y, near[1], far[0], y, far[1]);
        sides.push(0, 0, 1, 0);
      }
    });
    const all = points.length / 6;
    for (let i = 0; i < all; i += 1) {
      const [a, b] = [i * 2, ((i + 1) % all) * 2];
      order.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const shape = new BufferGeometry();
    shape.setAttribute('position', new Float32BufferAttribute(points, 3));
    shape.setAttribute('uv', new Float32BufferAttribute(sides, 2));
    shape.setIndex(order);
    const material = ringMaterial(mark.glow);
    material.side = 2;
    const ring = new Mesh<BufferGeometry, Material>(shape, material);
    ring.renderOrder = 1;
    ring.position.set(mark.mesh.position.x, 0, mark.mesh.position.z);
    built.group.add(ring);
    mark.ring = ring;
  };
  const dropRing = ({ group }: Pick<BuiltCity, 'group'>, mark: Mark) => {
    if (!mark.ring) return;
    group.remove(mark.ring);
    mark.ring.geometry.dispose();
    mark.ring.material.dispose();
    mark.ring = null;
  };
  /** What a model needs of the ground: room for all of it, near its real spot. */
  const wishFor = (shape: ModelShape, scale: number, spot: Spot, turns: number[]): Wish => ({ ...shape.foot, spot, turns, scale, least: Math.min(scale, (FULL * shape.size * SMALLEST) / shape.half), sea: shape.sea });
  /** The land made level for what stands there. */
  const padOf = ({ site, footing }: Mark) => ({ off: (x: number, z: number) => offSite(site, x, z), height: footing.ground, atWater: footing.atWater, at: site.at, reach: reachOfSite(site) });
  const isNear = (marks: Mark[], room: number) => (x: number, z: number) => marks.some(({ site }) => Math.abs(site.at[0] - x) < 6 && Math.abs(site.at[1] - z) < 6 && offSite(site, x, z) <= room);
  const isInTheWayOf = (marks: Mark[]) => (house: House) => marks.some(({ site }) => Math.hypot(site.at[0] - house.x, site.at[1] - house.z) < reachOfSite(site) + house.reach + 0.05 && isOnSite(house.outline, site));
  /** Stands it on its site. Where that reaches over the water or a neighbour's lower ground, on a stone quay that goes down to the bottom. */
  const stand = (land: Land, group: Group, mark: Mark, [ox, oz]: Spot = [0, 0]) => {
    const { mesh, site, footing, size, shape } = mark;
    const grounds = spotsOn(site, 1.05, 37).map(({ x, z }) => (land.isWet(x, z) ? land.waterAt(x, z) - 0.05 : land.heightAt(x, z)));
    const [low, high] = [Math.min(...grounds), Math.max(...grounds)];
    // An idea has no ground made for it: on a slope it goes into the hill a little, and has a foot on the lower side.
    const level = footing.atWater || mark.isIdea ? footing.level : Math.max(footing.level, high + 0.002);
    mesh.position.set(site.at[0] + ox, level, site.at[1] + oz);
    mesh.rotation.y = site.turn;
    mesh.scale.setScalar(size);
    // By the real water it needs none of its own.
    if (footing.atWater && shape) mesh.traverse((part) => { if (part instanceof Mesh && part.geometry === shape.geometry) part.geometry = dryOf(shape); });
    const old = mesh.getObjectByName('footing');
    if (old instanceof Mesh) {
      mesh.remove(old);
      (old.geometry as BufferGeometry).dispose();
    }
    if (shape && !shape.spans && level - low > 0.03) {
      const { wide, deep, mid } = shape.foot;
      const wall = (more: number) => soft(wide + more, deep + more, Math.min(wide, deep) * 0.06, 3);
      const drop = (level - low) / size + 0.12;
      const quay = new Mesh(shapeOf((k) => {
        k.use('stone', '#b7aa9a').stack([[wall(0.05), -drop], [wall(0.02), -0.02]], mid[0], mid[1]);
        if (!footing.atWater) k.use('stone', '#cfc4b4').stack([[wall(0.09), -0.055], [wall(0.09), 0.012]], mid[0], mid[1]);
      }), mark.isIdea ? ghost.front : scenery);
      quay.name = 'footing';
      if (mark.isIdea) seeThrough(quay);
      quay.castShadow = quay.receiveShadow = !mark.isIdea;
      mesh.add(quay);
    }
    if (mesh.parent !== group) group.add(mesh);
  };
  /** Takes a building away again; its model stays for the next one like it. */
  const dropMark = (built: Pick<BuiltCity, 'group' | 'islands'>, mark: Mark) => {
    built.islands.get(mark)?.clear();
    built.group.remove(mark.mesh);
    dropRing(built, mark);
    const { shape } = mark;
    mark.mesh.traverse((part) => { if (part instanceof Mesh && part.geometry !== shape?.geometry && part.geometry !== shape?.dry && part.geometry !== shape?.wheel?.geometry) (part.geometry as BufferGeometry).dispose(); });
    if (!mark.isIdea) mark.mesh.material.dispose();
    if (mark.instead) mark.instead.mesh.visible = true;
    if (shape) leaveShape(shape);
  };

  const treeDetail = makeTreeDetail(scene, scenery, isCoarse ? 36 : 72);
  const treeShapes = new Map<string, { shape: BufferGeometry; share: number; close: Builder }[]>();
  /** Plants trees that grow in that part of the world, a mixture of a few kinds. */
  const plant = (group: Group, region: Region, spots: { x: number; y: number; z: number; size: number }[], random: () => number, isYard = false) => {
    const key = `${region}${isYard ? ' yard' : ''}`;
    let kinds = treeShapes.get(key);
    if (!kinds) treeShapes.set(key, kinds = (isYard ? yardTreesOf : woodsOf)(region).map(([{ far, close }, share]) => ({ shape: shapeOf(far), close, share })));
    const woods = kinds.map(({ shape }) => {
      const wood = new InstancedMesh(shape, scenery, Math.max(1, spots.length));
      wood.count = 0;
      wood.castShadow = true;
      wood.receiveShadow = true;
      wood.frustumCulled = false;
      group.add(wood);
      return wood;
    });
    const tone = new Color();
    const trees = spots.map((spot) => {
      let pick = random();
      const kind = Math.max(0, kinds.findIndex(({ share }) => (pick -= share) <= 0));
      const wood = woods[kind];
      const slot = wood.count;
      wood.count += 1;
      wood.setColorAt(slot, tone.setScalar(0.82 + random() * 0.34));
      return { ...spot, gone: false, cut: false, wood, slot, close: kinds[kind].close };
    });
    return { woods, trees };
  };
  /** A far place is looked at from beyond it, with the city behind. */
  const outsideOf = ([x, z]: Spot) => Math.atan2(x, z) + 0.32;
  /** On a board of its own a place turns its front to where it is looked at from. */
  const outward = (at: Spot) => outsideOf(at) - 0.3;
  /** How far the small board of a far place reaches. */
  const boardFor = (radius: number) => Math.max(3, radius + 1.1);
  /** The ground around far places, once read. */
  const grounds = new Map<string, CityMap>();
  /**
   * Gives a far place a small round board: a lawn at first, then the real
   * ground around it, with its own roads, water and buildings. An airport is
   * turned along its runway.
   */
  const buildIsland = (built: Pick<BuiltCity, 'land' | 'group' | 'islands' | 'region' | 'look'>, mark: Mark, coords: [number, number], name: string, file?: string) => {
    const radius = mark.board ?? boardFor(mark.radius);
    const group = new Group();
    group.position.set(mark.at[0], 0, mark.at[1]);
    const island: Island = { group, trees: [], land: null, clear: () => {
      isGone = true;
      empty();
      built.group.remove(group);
      built.islands.delete(mark);
      treeDetail.invalidate();
    } };
    let trash: { dispose: () => void }[] = [];
    let isGone = false;
    const put = (geometry: BufferGeometry, material: Material, casts = false) => {
      const part = new Mesh(geometry, material);
      part.castShadow = casts;
      part.receiveShadow = true;
      trash.push(geometry);
      group.add(part);
      return part;
    };
    const empty = () => {
      group.clear();
      trash.forEach((part) => part.dispose());
      trash = [];
    };
    const shade = () => {
      const shadow = softShadow(radius, true);
      trash.push(shadow.geometry, shadow.material);
      group.add(shadow);
    };
    const dress = (map: CityMap) => {
      empty();
      const land = layLand(map, { radius, level: mark.radius * 1.3 });
      const { shape: model } = mark;
      if (!model) return;
      const [runway] = land.map.airfield.runways.map(land.onBoard).sort((a, b) => Math.hypot(b[0][0] - (b.at(-1)?.[0] ?? 0), b[0][1] - (b.at(-1)?.[1] ?? 0)) - Math.hypot(a[0][0] - (a.at(-1)?.[0] ?? 0), a[0][1] - (a.at(-1)?.[1] ?? 0)));
      const end = runway?.at(-1);
      const turn = end ? -Math.atan2(end[1] - runway[0][1], end[0] - runway[0][0]) : mark.site.turn;
      const placed = settle(land, { ...wishFor(model, mark.size, [0, 0], end ? [turn] : turnsFor(model, turn, false)), least: mark.size * 0.75 }, []);
      Object.assign(mark, { site: placed.site, size: placed.scale, radius: placed.scale * model.half, height: model.height * placed.scale, footing: footingOf(land, placed, model.sea) });
      land.level([padOf(mark)]);
      island.land = land;
      // One that looks out over its river or bay is seen from there.
      if (model.sea) mark.from = placed.site.turn + 0.35;
      const streets = new Streets(land);
      streets.settle(isNear([mark], 0.02));
      const canvas = squareCanvas(1024);
      paintGround(land, streets, canvas);
      const picture = pictureOf(canvas);
      const lived = { value: null as Texture | null };
      const paint = groundMaterial({ picture: { value: picture }, side: { value: radius }, close: { value: null }, patch: { value: new Vector4(0.5, 0.5, 1, 0) } }, lived);
      trash.push(picture, paint);
      put(landShape(land), paint);
      put(landShape(land, true), water).layers.set(NOT_MIRRORED);
      put(edgeShape(land, streets), earth);
      put(buildRoads(land, streets, isNear([mark], 0.02)), deck, true);
      const town = atOnce(buildTown(land, streets, built.look, isCoarse ? 260 : 420, randomFrom(hashOf(`${name} town`))));
      town.clear(isInTheWayOf([mark]));
      lived.value = coverOf(land, town);
      trash.push(lived.value);
      put(town.shape, standing, true);
      const random = randomFrom(hashOf(name));
      const spots = treeSpots(land, streets, 170, random).filter(([x, z]) => offSite(mark.site, x, z) > 0.1);
      const { woods, trees } = plant(group, built.region, spots.map(([x, z]) => ({ x, z, y: land.heightAt(x, z), size: 0.07 * (0.8 + random() * 0.7) })), random);
      trees.forEach((tree) => setTree(tree, tree.size));
      island.trees = trees;
      treeDetail.invalidate();
      trash.push(...woods);
      shade();
      stand(land, built.group, mark, mark.at);
      if (mark.ring) ringRound(built, mark);
      refreshShadows();
    };
    const key = file ?? `${coords.join()} ${name}`;
    const known = grounds.get(key);
    if (known) dress(known);
    else {
      const rim = soft(radius * 2, radius * 2, radius * 0.999, 18);
      put(shapeOf((k) => k.use('ground', '#9a7c6b').stack([[rim, FLOOR], [rim, -0.02]])), earth);
      put(shapeOf((k) => k.use('leaves', '#9fb87a').stack([[rim, -0.02], [rim, 0.004]])), scenery);
      shade();
      loadGround(coords, name, file)
        .then((map) => {
          grounds.set(key, map);
          if (isGone) return;
          const from = mark.from;
          dress(map);
          if (mark.from !== from && onShow?.islands.has(mark)) frameScene();
          wake();
        })
        .catch((error) => console.warn(`The ground around ${name} could not be read:`, error));
    }
    built.group.add(group);
    built.islands.set(mark, island);
  };
  /** The places that stand on boards of their own, and how much room those take. */
  const boardsOf = (marks: Mark[]) => marks.flatMap(({ at, board }) => (board ? [{ at, radius: board }] : []));

  /** The ways a model may face, the best first: by the water all the way round, elsewhere a little to either side. */
  const turnsFor = (shape: ModelShape, turn: number, isOwn: boolean) =>
    (shape.sea >= 1 ? [turn] : shape.sea ? Array.from({ length: 24 }, (_, i) => turn + Math.ceil(i / 2) * (i % 2 ? 1 : -1) * 0.262) : (isOwn ? [0, 0.15, -0.15, 0.3, -0.3] : [0, 0.26, -0.26, 0.52, -0.52, 0.79, -0.79]).map((more) => turn + more));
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

  const buildCity = async (map: CityMap, id: string, { name, country }: ModelCity): Promise<BuiltCity> => {
    const land = layLand(map);
    await breathe();
    const region = regionOf(country, [map.lat, map.lng]);
    const look = lookOf(region, name);
    const random = randomFrom(hashOf(id));
    const group = new Group();
    group.name = id;
    group.visible = false;
    const canvas = squareCanvas(Math.min(2048, renderer.capabilities.maxTextureSize));
    const streets = new Streets(land);
    streets.isLeft = keepsLeft(country, [land.map.lat, land.map.lng]);
    await breathe();
    const picture = pictureOf(canvas);
    const part = (material: Material) => {
      const mesh = new Mesh<BufferGeometry, Material>(new BufferGeometry(), material);
      mesh.receiveShadow = true;
      return mesh;
    };
    const laid = { ground: part(soil), banks: part(earth), decks: part(deck), tracks: part(deck), stations: part(scenery), ropes: part(scenery) };
    for (const mesh of [laid.decks, laid.tracks, laid.stations, laid.ropes]) mesh.castShadow = true;
    const lake = new Mesh(landShape(land, true), water);
    lake.receiveShadow = true;
    lake.layers.set(NOT_MIRRORED);
    const base = new Mesh(new PlaneGeometry(land.side * 2 + 0.2, land.side * 2 + 0.2).rotateX(Math.PI / 2), earth);
    base.position.y = FOOT;
    group.add(...Object.values(laid), lake, base, softShadow(land.side, false));
    const islands: BuiltCity['islands'] = new Map();
    await breathe();

    /* The landmarks, each at its own corner of the real city. */
    const known = handMadeCity(name);
    const listed = withFacts(placesIn(name), map).filter((place) => place.coords);
    const places = [...listed, ...placesOnMap(map, region, country, listed.map((place) => (known ? HOME[known][place.id]?.[0] : undefined) ?? place.shape))];
    const plans: { place: CityPlace; own?: (typeof HOME)['chengdu'][string]; isReal: boolean; spot: Spot; shape: ModelShape; radius: number; isFar: boolean }[] = [];
    for (const place of places) {
      const own = known ? HOME[known][place.id] : undefined;
      const spot = land.spotOf(place.coords as [number, number]);
      const building = own || place.shape ? undefined : buildingAt(map, place.coords as [number, number]);
      const look = own?.[0] ?? place.shape ?? building ?? 'plaza';
      // A lake or a bay is there already, drawn from the map: only its boats are missing.
      const shape = takeShape(!own && typeof look === 'string' && AFLOAT.has(look) && isOpenWater(land, spot) ? 'boats' : look, region, country);
      plans.push({ place, own, isReal: Boolean(building), spot, shape, radius: reachOf(shape), isFar: !land.isOn(...spot, 0.3) });
      await breathe();
    }
    const facing = 0.22;
    const landmarks: BuiltCity['landmarks'] = [];
    const wheels: Mesh[] = [];
    // Nothing is put under a cable car's rope, but for its stations.
    const ropes = map.cables.map(land.onBoard);
    const inTheAir = ropes.flatMap((line) => sitesAlong(line, 0.3));
    const sites: Site[] = [];
    // First what has only one place to be: bridges, and stations on their line.
    const isFixed = ({ shape, place, isFar }: (typeof plans)[number]) => !isFar && (shape.spans || place.id === 'liziba' || place.id === 'cableway');
    for (const plan of [...plans.filter(isFixed), ...plans.filter((other) => !isFixed(other))]) {
      const { place, own, isReal, isFar, radius, shape, spot } = plan;
      // An island is its own landmark: the palms on it leave its real shape in view.
      let size = sizeOn(land) * (!isFar ? 1 : shape.isLow ? 0.7 : 1.15);
      if (!isFar) {
        for (const other of plans) {
          if (other === plan || other.isFar) continue;
          const room = (Math.hypot(other.spot[0] - spot[0], other.spot[1] - spot[1]) / (radius + other.radius)) * 1.02;
          // What the city is known for makes way for its like, not for every sight the map names beside it.
          size = Math.min(size, !place.id.startsWith('map-') && other.place.id.startsWith('map-') ? Math.max(room, size * 0.92) : room);
        }
      }
      size = Math.max(SMALLEST, size);
      const straight = own?.[1] ?? (isReal ? 0 : facing + (random() - 0.5) * 0.3);
      const scale = (radius * size) / shape.half;
      const crossing = shape.spans && !isFar ? streets.bridgeNear(spot, 0.5, 6.9) ?? crossingAt(land, spot) : null;
      let mark: Mark;
      if (isFar) {
        const at = besideBoard(land, spot, boardFor(radius * size), boardsOf(landmarks.map((entry) => entry.mark)));
        mark = makeMark(place.name, at, radius * size, shape, scale, outsideOf(at), Boolean(place.shared));
        mark.site = { ...mark.site, at: [0, 0], turn: outward(at) };
        mark.far = metresBetween([map.lat, map.lng], place.coords as [number, number]);
        mark.board = boardFor(mark.radius);
        mark.mesh.position.set(at[0], 0, at[1]);
        mark.mesh.rotation.y = mark.site.turn;
        mark.mesh.scale.setScalar(scale);
        group.add(mark.mesh);
        buildIsland({ land, group, islands, region, look }, mark, place.coords as [number, number], place.name, groundFile(name, place.id));
      } else if (crossing && crossing.length < 7) {
        // From bank to bank.
        const across = Math.max(0.9, Math.min(7.8, crossing.length + 0.35)) / shape.foot.wide;
        mark = makeMark(place.name, crossing.at, across * shape.half, shape, across, crossing.turn + 0.5, Boolean(place.shared));
        mark.site.turn = crossing.turn;
        const level = Math.min(...spotsOn({ ...mark.site }).filter(({ x, z }) => land.isWet(x, z)).map(({ x, z }) => land.waterAt(x, z)), land.waterAt(...crossing.at)) - 0.022 * across - 0.003;
        mark.footing = { level, ground: level, atWater: true };
      } else {
        const only = place.id === 'liziba' ? alongRails(land, spot, 1.7) : place.id === 'cableway' ? atRopeEnds(ropes, spot, scale) : undefined;
        const placed = settle(land, { ...wishFor(shape, scale, spot, turnsFor(shape, straight, Boolean(own) || isReal)), stiff: shape.sea ? 0.004 : own ? 0.03 : 0.012, only: only?.length ? only : undefined }, only?.length ? sites : [...sites, ...inTheAir]);
        // On a crowded island there is no room for everything the map names.
        if (placed.crowd > 0.12 && place.id.startsWith('map-')) {
          leaveShape(shape);
          continue;
        }
        const from = own && !only?.length ? (own[2] * Math.PI) / 180 + placed.site.turn - straight : placed.site.turn + (only?.length ? 0.5 : 0.3);
        mark = makeMark(place.name, placed.site.at, placed.scale * shape.half, shape, placed.scale, from, Boolean(place.shared));
        Object.assign(mark, { site: placed.site, footing: footingOf(land, placed, shape.sea) });
      }
      if (!isFar) sites.push(mark.site);
      if (shape.wheel) {
        const wheel = new Mesh<BufferGeometry, Material>(shape.wheel.geometry, mark.mesh.material);
        wheel.position.set(...shape.wheel.at);
        wheel.castShadow = true;
        mark.mesh.add(wheel);
        wheels.push(wheel);
      }
      landmarks.push({ mark, place });
      await breathe();
    }
    // In the order of the list again: the best known come first.
    landmarks.sort((a, b) => places.indexOf(a.place) - places.indexOf(b.place));

    const town = await paced(buildTown(land, streets, look, isCoarse ? 9000 : 19000, randomFrom(hashOf(`${id} town`))));
    for (const piece of town.pieces) {
      const houses = new Mesh(piece, brick);
      houses.customDepthMaterial = brickShadow;
      houses.castShadow = true;
      houses.receiveShadow = true;
      houses.name = 'town';
      group.add(houses);
    }
    await breathe();

    for (const [{ close }] of [...woodsOf(region), ...yardTreesOf(region)]) {
      if (treeDetail.prepare(close)) await breathe();
    }
    /** `size` is about a third of how high it stands. */
    const asTrees = (spots: Spot[], size: number) => spots.map(([x, z]) => ({ x, z, y: land.heightAt(x, z), size: size * (0.72 + random() * 0.6) }));
    const large = plant(group, region, asTrees(treeSpots(land, streets, isCoarse ? 1100 : 2400, random), land.metres > 700 ? 0.066 : 0.056), random);
    const little = plant(group, region, asTrees(streetTrees(land, streets, town.around, isCoarse ? 1500 : 5200, random), 0.034), random, true);
    const [woods, trees] = [[...large.woods, ...little.woods], [...large.trees, ...little.trees]];

    const near = landmarks.filter(({ mark }) => !mark.far);
    const { heart, reach } = firstView(land, near.map(({ mark }) => mark.at), near.filter(({ mark }) => !mark.shared).map(({ mark }) => mark.at));
    const view: View = { x: heart[0], z: heart[1], reach, turn: facing, tilt: 0.7 };

    const built: BuiltCity = {
      id, land, streets, group, canvas, picture, painted: '', landmarks, town, cover: coverOf(land, town), trees, woods, region, look, country, view, laid, laidFor: '', traffic: null, dressed: null, waterAt: waterNear(land, view),
      reach: Math.hypot(land.side + Math.abs(view.x), land.side + Math.abs(view.z)) * 1.01,
      extras: new Map(), ideas: new Map(), cleared: { houses: new Set(), isTaken: () => false }, islands, markOf: new Map(), rough: new Set(), stopsKey: '',
      risen: calm.matches ? 1 : 0,
      motion: wheels.length ? (seconds) => wheels.forEach((wheel) => { wheel.rotation.z = seconds * 0.16; }) : null,
    };
    scene.add(group);
    return built;
  };

  /** Where along the railways near a spot a station can stand, and which way the line runs there. */
  const alongRails = (land: Land, [x, z]: Spot, most: number) => {
    const spots: { at: Spot; turn: number }[] = [];
    for (const line of land.map.rails) {
      const corners = land.onBoard(line);
      for (let i = 1; i < corners.length; i += 1) {
        const [[ax, az], [bx, bz]] = [corners[i - 1], corners[i]];
        const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.08));
        for (let step = 0; step < steps; step += 1) {
          const at: Spot = [ax + ((bx - ax) * step) / steps, az + ((bz - az) * step) / steps];
          if (Math.hypot(at[0] - x, at[1] - z) < most) spots.push({ at, turn: -Math.atan2(bz - az, bx - ax) });
        }
      }
    }
    return spots;
  };
  /** Where the cable car's hall leaves its rope, seen from its own middle. */
  const ROPE_OUT = [1.75, 1.7] as const;
  /** The ends of the ropes near a spot, with the hall turned the way the cabins go. */
  const atRopeEnds = (ropes: Spot[][], [x, z]: Spot, scale: number) =>
    ropes.flatMap((line) => [line, [...line].reverse()]).filter(([end]) => Math.hypot(end[0] - x, end[1] - z) < 2.5).flatMap(([end, next]) => {
      const angle = Math.atan2(next[1] - end[1], next[0] - end[0]);
      return Array.from({ length: 9 }, (_, i) => {
        const back = (i * 0.16 - 0.3) * scale;
        return { at: [end[0] - Math.cos(angle) * back, end[1] - Math.sin(angle) * back] as Spot, turn: -angle };
      });
    });

  /** A rope from station to station: straight between its towers, and clear of all that is under it. */
  const layRope = (built: BuiltCity, line: Spot[]): { way: Way; halls: P3[]; towers: P3[] } => {
    const { land } = built;
    const hall = built.landmarks.find(({ place, mark }) => place.id === 'cableway' && !mark.far)?.mark;
    const halls: P3[] = [];
    const ends = [line[0], line[line.length - 1]].map((end): P3 => {
      if (hall && Math.hypot(hall.site.at[0] - end[0], hall.site.at[1] - end[1]) < 2.6 * hall.size) {
        const [cos, sin] = [Math.cos(hall.site.turn), Math.sin(hall.site.turn)];
        return [hall.site.at[0] + cos * ROPE_OUT[0] * hall.size, hall.mesh.position.y + ROPE_OUT[1] * hall.size, hall.site.at[1] - sin * ROPE_OUT[0] * hall.size];
      }
      const spot: P3 = [end[0], land.surfaceAt(...end) + 0.62, end[1]];
      halls.push(spot);
      return spot;
    });
    const spots: P3[] = [];
    line.slice(1).forEach(([bx, bz], i) => {
      const [ax, az] = line[i];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.12));
      for (let step = 0; step < steps; step += 1) {
        const [x, z] = [ax + ((bx - ax) * step) / steps, az + ((bz - az) * step) / steps];
        spots.push([x, land.surfaceAt(x, z) + 0.52, z]);
      }
    });
    const nearEnd = ([x, , z]: P3) => ends.some((end) => Math.hypot(end[0] - x, end[2] - z) < 0.3);
    const path = [ends[0], ...spots.filter((spot) => !nearEnd(spot)), ends[1]];
    const along = path.map(() => 0);
    for (let i = 1; i < path.length; i += 1) along[i] = along[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][2] - path[i - 1][2]);
    // Pulled tight over the tops: towers stand only where it would touch.
    const tight: number[] = [];
    path.forEach(([, y], i) => {
      while (tight.length > 1) {
        const [a, b] = [tight[tight.length - 2], tight[tight.length - 1]];
        if ((path[b][1] - path[a][1]) * (along[i] - along[a]) >= (y - path[a][1]) * (along[b] - along[a])) break;
        tight.pop();
      }
      tight.push(i);
    });
    const way: Way = [];
    tight.slice(1).forEach((to, i) => {
      const from = tight[i];
      for (let at = from; at < to; at += 1) {
        const t = (along[at] - along[from]) / (along[to] - along[from] || 1);
        // It hangs a little between two towers, but never lower than it may.
        const sag = Math.sin(t * Math.PI) * Math.min(0.1, (along[to] - along[from]) * 0.012);
        const y = path[from][1] + (path[to][1] - path[from][1]) * t;
        way.push([path[at][0], at === from ? y : Math.max(Math.min(y, path[at][1]), y - sag), path[at][2]]);
      }
    });
    way.push(ends[1]);
    // One tower for each hump.
    const towers = tight.slice(1, -1).map((i) => path[i]).filter((spot, i, all) => !i || Math.hypot(spot[0] - all[i - 1][0], spot[2] - all[i - 1][2]) > 0.9);
    return { way, halls, towers };
  };

  /** Levels the land under everything that stands on it, and lays the roads, banks, railways and ropes over the land as it is then. */
  const layCity = function* (built: BuiltCity): Steps {
    const { land, streets, laid, town, group } = built;
    const here = [...built.landmarks.map(({ mark }) => mark), ...built.extras.values()].filter(({ far }) => !far);
    const laidFor = JSON.stringify(here.map(({ site, footing }) => [site, footing]));
    if (laidFor === built.laidFor) return;
    built.laidFor = laidFor;
    land.level(here.filter(({ shape }) => !shape?.spans).map(padOf));
    for (const mark of here) {
      stand(land, group, mark);
      if (mark.ring) ringRound(built, mark);
    }
    const relay = (mesh: Mesh<BufferGeometry, Material>, shape: BufferGeometry) => {
      mesh.geometry.dispose();
      mesh.geometry = shape;
    };
    yield;
    relay(laid.ground, landShape(land));
    yield;
    const inTheWay = isNear(here, 0.02);
    streets.settle(inTheWay);
    yield;
    relay(laid.banks, edgeShape(land, streets));
    yield;
    relay(laid.decks, buildRoads(land, streets, inTheWay));
    yield;
    // The monorail climbs to its station in the block of flats, and goes right through.
    const liziba = built.landmarks.find(({ place, mark }) => place.id === 'liziba' && !mark.far)?.mark;
    const platform = liziba && { height: liziba.mesh.position.y + 1.56 * liziba.size, from: 2.3 * liziba.size };
    const rails = layRails(land, streets, isNear(here.filter((mark) => mark !== liziba), 0.02), liziba && platform && ((x, z, y) => {
      const t = Math.max(0, 1 - Math.max(0, Math.hypot(x - liziba.site.at[0], z - liziba.site.at[1]) - platform.from) / 2.6);
      return Math.max(y, y + (platform.height - y) * t * t * (3 - 2 * t));
    }));
    relay(laid.tracks, trackShape(land, streets, rails));
    yield;
    const sheds = rails.flatMap((rail) => rail.sheds);
    const dug = rails.flatMap(({ cuts }) => cuts);
    streets.cuts.push(...dug);
    // Its picture has a hole for every ramp that goes down.
    const painted = JSON.stringify(streets.cuts.map(({ rows: [{ x, z }] }) => [x, z]));
    if (painted !== built.painted) {
      built.painted = painted;
      paintGround(land, streets, built.canvas);
      built.picture.needsUpdate = true;
      if (closeUp.of === built) closeUp.of = null;
    }
    /** What the railways need for themselves beside their tracks. */
    const lined: Site[] = [
      ...dug.flatMap(({ rows }) => sitesAlong([rows[0], rows[3], rows[6]].map(({ x, z }) => [x, z]), TRACK_WIDE + 0.05)),
      ...sheds.filter(({ foot }) => foot !== null).map(({ x, z, turn }): Site => ({ at: [x, z], turn, wide: SHED.long + 0.04, deep: SHED.wide + 0.04, mid: [0, 0] })),
    ];
    const isLined = (x: number, z: number, room = 0) => lined.some((site) => offSite(site, x, z) < room);
    // The monorail's own stop is inside that block; every other line stops where the map has a station.
    const railways = railwaysOf(land, rails, [...stopsAt(land, 'station'), ...(liziba ? [liziba.site.at] : [])]);
    relay(laid.stations, stationShape(land, railways.map((railway) => ({ ...railway, stops: railway.stops.filter((stop) => !liziba || awayAlong(railway, stop, liziba.site.at) > 1) })), sheds));
    const ropes = land.map.cables.map((line) => layRope(built, land.onBoard(line)));
    const kit = new Kit().use('metal', '#6a7076');
    for (const { way, halls, towers } of ropes) {
      kit.use('metal', '#6a7076');
      for (let i = 1; i < way.length; i += 1) kit.beam(new Vector3(...way[i - 1]), new Vector3(...way[i]), 0.014);
      for (const [x, y, z] of towers) {
        const foot = land.surfaceAt(x, z) - 0.08;
        kit.block(x, foot, z, 0.06, y - foot, 0.06).block(x, y - 0.02, z, 0.05, 0.03, 0.22);
      }
      for (const [x, y, z] of halls) {
        const foot = land.surfaceAt(x, z) - 0.12;
        kit.use('plain', '#e9e3d8').block(x, foot, z, 0.34, y - foot - 0.36, 0.34).use('glass', '#86a8b8').block(x, y - 0.36, z, 0.3, 0.42, 0.3).use('metal', '#7f8c91').hip(x, y + 0.06, z, 0.42, 0.1, 0.42, 0.06);
      }
    }
    relay(laid.ropes, kit.build());
    yield;
    town.settle();
    yield;
    for (const tree of built.trees) tree.y = land.heightAt(tree.x, tree.z);
    built.traffic?.stop();
    const isCovered = isNear(here, 0.05);
    built.traffic = startTraffic({
      group,
      land,
      streets,
      isLeft: streets.isLeft,
      around: built.view,
      railways,
      boats: layBoats(land, isNear(here, 0.14)),
      cables: ropes.map(({ way }) => way),
      stops: stopsAt(land, 'bus'),
      entrances: stopsAt(land, 'entrance'),
      isTaken: (x, z) => isCovered(x, z) || isLined(x, z, 0.02),
      isLight: isCoarse,
      material: scenery,
      seed: hashOf(built.id),
      height: Math.max(6.5, ...here.map(({ mesh, height }) => mesh.position.y + height + 1)),
    });
    yield;
    built.traffic.small.forEach((mesh) => mesh.layers.set(NOT_MIRRORED));
    // For those who want less movement everything stands where it is, instead of not being there.
    built.traffic.move(0);
    const { spots } = built.traffic;
    // Nothing else stands on their spots, nor in a cabin's way.
    const isTaken = isInTheWayOf(here);
    const under = ropes.map(({ way }) => sitesAlong(way.filter((_, i) => i % 3 === 0 || i === way.length - 1).map(([x, , z]) => [x, z]), 0.3).map((site, i) => ({ site, y: way[Math.min(way.length - 1, i * 3)][1] })));
    const platforms = stationSpots(railways);
    yield;
    const mustGo = (house: House) => isTaken(house) || lined.some((site) => Math.hypot(site.at[0] - house.x, site.at[1] - house.z) < site.wide + house.reach && isOnSite(house.outline, site, 0.004)) || platforms.some(([x, z]) => Math.hypot(x - house.x, z - house.z) < house.reach + 0.15) || spots.some(([x, z]) => Math.hypot(x - house.x, z - house.z) < house.reach + 0.075) || under.some((pieces) => pieces.some(({ site, y }) => house.top > y - 0.4 && Math.hypot(site.at[0] - house.x, site.at[1] - house.z) < site.wide + house.reach && isOnSite(house.outline, site, 0)));
    const houses = new Set(town.houses.filter(mustGo));
    built.cleared = { houses, isTaken: (x, z) => isCovered(x, z) || isLined(x, z, 0.012) };
    town.clear((house) => houses.has(house));
    built.dressed = { land, streets, green: built.dressed?.green ?? greenOf(land), town: built.town, look: built.look, isTaken: built.cleared.isTaken };
    if (built === onShow) sharpen();
    for (const tree of built.trees) tree.gone = tree.cut = isCovered(tree.x, tree.z) || isLined(tree.x, tree.z, 0.03) || spots.some(([x, z]) => Math.hypot(x - tree.x, z - tree.z) < 0.1);
  };

  /** Where the map has stations, or stops, on the board. */
  const stopsAt = (land: Land, wanted: MapStop['kind']): Spot[] => land.map.stops.flatMap(({ kind, x, y }) => (kind === wanted ? land.onBoard([x, y]) : []));
  const awayAlong = ({ lane }: Railway, at: number, [x, z]: Spot) => {
    const [px, , pz] = placeAlong(lane, at, [0, 0, 0]);
    return Math.hypot(px - x, pz - z);
  };
  /** The usual height of the water in view, for what it reflects. */
  const waterNear = (land: Land, { x, z, reach }: View): number | null => {
    const heights: number[] = [];
    for (let i = 0; i < 900; i += 1) {
      const [px, pz] = [x + (((i % 30) + 0.5) / 15 - 1) * reach * 1.3, z + ((Math.floor(i / 30) + 0.5) / 15 - 1) * reach * 1.3];
      if (land.isOn(px, pz) && land.isWet(px, pz)) heights.push(land.waterAt(px, pz));
    }
    return heights.length < 9 ? null : heights.sort((a, b) => a - b)[Math.floor(heights.length / 2)];
  };
  /** Stands the town up as far as it has come: from the middle outwards. */
  const raiseTown = (built: BuiltCity) => {
    treeDetail.invalidate();
    for (const tree of built.trees) setTree(tree, tree.gone ? 0 : tree.size * Math.max(0, shareAt(built, tree.x, tree.z)));
    for (const { instanceMatrix } of built.woods) {
      instanceMatrix.addUpdateRange(0, instanceMatrix.array.length);
      instanceMatrix.needsUpdate = true;
    }
    for (const mark of [...built.landmarks.map((entry) => entry.mark), ...built.extras.values(), ...built.ideas.values()]) {
      mark.mesh.scale.y = Math.max(0.001, shareAt(built, ...mark.at)) * mark.size;
    }
    refreshShadows();
  };

  const planOf = (stops: ModelStop[]) => stops.filter(({ isIdea }) => !isIdea);
  /** What a stop's building goes by: another name, spot or look is another building. */
  const idOf = ({ name, coords, look, own }: ModelStop) => `${name.trim().toLowerCase()} ${coords?.join() ?? ''} ${look ?? (own ? 'own' : '')}`;
  /** Puts up a building at the spot of a stop or an idea, clear of what is `taken`. */
  const putUp = (built: BuiltCity, stop: ModelStop, taken: Mark[]): Mark => {
    const { land } = built;
    const isIdea = Boolean(stop.isIdea);
    const name = stop.name.trim();
    // An idea for a place that stands here already takes its spot.
    const real = isIdea ? built.landmarks.find(({ place }) => !place.shared && place.matches(name))?.mark : undefined;
    if (real?.shape) {
      real.shape.used += 1;
      const mark = makeMark(name, real.at, real.radius, real.shape, real.size, real.from, true, true);
      Object.assign(mark, { far: real.far, instead: real, site: real.site, footing: real.footing });
      mark.mesh.position.copy(real.mesh.position);
      mark.mesh.rotation.copy(real.mesh.rotation);
      mark.mesh.scale.setScalar(mark.size);
      built.group.add(mark.mesh);
      return mark;
    }
    const look = modelForStop(name, stop.type, stop.look);
    // With nothing better to show than a pin, the building that really stands there.
    const own = look === 'spot' && stop.coords && !stop.isRough ? stop.own ?? buildingAt(land.map, stop.coords) : undefined;
    const shape = takeShape(own ?? look, built.region, built.country);
    const full = reachOf(shape);
    const exact: Spot = stop.coords ? land.spotOf(stop.coords) : [built.view.x, built.view.z];
    const isFar = !land.isOn(...exact, 0.3);
    const straight = own ? 0 : 0.22 + ((hashOf(name) % 7) - 3) * 0.12;
    const scale = (full * sizeOn(land) * (isFar ? 1.05 : 0.82)) / shape.half;
    if (isFar) {
      const at = besideBoard(land, exact, boardFor(scale * shape.half), boardsOf(taken));
      const mark = makeMark(name, at, scale * shape.half, shape, scale, outsideOf(at), true, isIdea);
      mark.site = { ...mark.site, at: [0, 0], turn: outward(at) };
      mark.mesh.position.set(at[0], 0, at[1]);
      mark.mesh.rotation.y = mark.site.turn;
      mark.mesh.scale.setScalar(scale);
      built.group.add(mark.mesh);
      if (stop.coords) {
        mark.far = metresBetween([land.map.lat, land.map.lng], stop.coords);
        mark.board = boardFor(mark.radius);
        buildIsland(built, mark, stop.coords, name);
      }
      return mark;
    }
    // At its own spot, smaller when something stands close by; only moved aside when that is not enough.
    const placed = settle(land, { ...wishFor(shape, scale, exact, turnsFor(shape, straight, Boolean(own))), stiff: shape.sea ? 0.004 : 0.012 }, [...taken.filter((other) => !other.far && !other.instead).map(({ site }) => site), ...land.map.cables.flatMap((line) => sitesAlong(land.onBoard(line), 0.3))]);
    const mark = makeMark(name, placed.site.at, placed.scale * shape.half, shape, placed.scale, null, true, isIdea);
    Object.assign(mark, { site: placed.site, footing: footingOf(land, placed, shape.sea) });
    if (isIdea) stand(land, built.group, mark);
    return mark;
  };

  /** Matches the plan's stops to landmarks, and puts up a building at the spot of every other one. */
  const syncStops = function* (built: BuiltCity, stops: ModelStop[]): Steps {
    const plan = planOf(stops);
    const stopsKey = JSON.stringify(plan);
    if (stopsKey === built.stopsKey) return;
    // What was in the plan before: anything new makes an entrance.
    const isFirst = built.stopsKey === '';
    const before = new Set(built.markOf.values());
    built.stopsKey = stopsKey;
    built.markOf.clear();
    built.rough.clear();
    const wanted = new Map<string, { stop: ModelStop; keys: string[] }>();
    for (const stop of plan) {
      const landmark = built.landmarks.find(({ place }) => place.matches(stop.name));
      if (landmark) {
        built.markOf.set(stop.key, landmark.mark);
        continue;
      }
      if (stop.isRough) built.rough.add(stop.key);
      const id = idOf(stop);
      const entry = wanted.get(id);
      if (entry) entry.keys.push(stop.key);
      else wanted.set(id, { stop, keys: [stop.key] });
    }

    const lit = new Map([...built.extras].map(([id, mark]) => [id, mark.on]));
    for (const mark of built.extras.values()) dropMark(built, mark);
    built.extras.clear();
    // The ideas stand clear of the plan, so they look for their spots anew.
    for (const id of [...built.ideas.keys()]) dropIdea(built, id);
    const taken = built.landmarks.map(({ mark }) => mark);
    const fresh: Mark[] = [];
    for (const [id, { stop, keys }] of wanted) {
      yield;
      const mark = putUp(built, stop, taken);
      const isNew = !isFirst && !lit.has(id);
      mark.on = isNew ? 1 : lit.get(id) ?? 0;
      if (isNew && !calm.matches) mark.grown = 0;
      taken.push(mark);
      built.extras.set(id, mark);
      for (const key of keys) built.markOf.set(key, mark);
      if (isNew) fresh.push(mark);
    }
    if (!isFirst) {
      for (const mark of new Set(built.markOf.values())) {
        if (before.has(mark) || !built.landmarks.some((entry) => entry.mark === mark)) continue;
        if (!calm.matches) mark.hop = 1;
        fresh.push(mark);
      }
    }

    yield* layCity(built);
    yield;
    fresh.forEach(ripple);
    for (const mark of new Set(built.markOf.values())) if (!mark.ring && !mark.shape?.spans) ringRound(built, mark);
    raiseTown(built);
  };

  /* ---------- Saved ideas ---------- */

  const dropIdea = (built: BuiltCity, id: string) => {
    const mark = built.ideas.get(id);
    if (!mark) return;
    built.ideas.delete(id);
    dropMark(built, mark);
  };
  /** Houses and trees make room for the ideas that are seen, and are back when they aren't. */
  const makeRoom = (built: BuiltCity) => {
    const seen = [...built.ideas.values()].filter(({ mesh, far, instead }) => mesh.visible && !far && !instead);
    const { houses, isTaken } = built.cleared;
    const [isUnder, isCovered] = [isInTheWayOf(seen), isNear(seen, 0.05)];
    built.town.clear((house) => houses.has(house) || isUnder(house));
    const woods = new Set<InstancedMesh>();
    for (const tree of built.trees) {
      const isGone = tree.cut || isCovered(tree.x, tree.z);
      if (isGone === tree.gone) continue;
      tree.gone = isGone;
      setTree(tree, isGone ? 0 : tree.size * Math.max(0, shareAt(built, tree.x, tree.z)));
      tree.wood.instanceMatrix.addUpdateRange(tree.slot * 16, 16);
      woods.add(tree.wood);
    }
    for (const wood of woods) wood.instanceMatrix.needsUpdate = true;
    if (built.dressed) built.dressed = { ...built.dressed, isTaken: seen.length ? (x, z) => isTaken(x, z) || isCovered(x, z) : isTaken };
    if (built === onShow) sharpen();
  };
  /** The picked ideas come up out of the ground; the others go. */
  const showIdeas = (built: BuiltCity) => {
    let isChanged = false;
    for (const mark of built.ideas.values()) {
      const isSeen = picked.has(mark);
      if (mark.mesh.visible === isSeen) continue;
      isChanged = true;
      mark.mesh.visible = isSeen;
      if (mark.instead) mark.instead.mesh.visible = !isSeen;
      const island = built.islands.get(mark);
      if (island) island.group.visible = isSeen;
      if (!isSeen || calm.matches) continue;
      mark.grown = 0;
      ripple(mark);
    }
    if (isChanged) makeRoom(built);
  };
  /** Ideas that could not be made. */
  const unmade = new Set<string>();
  let isRaising = false;
  /** Puts up the ideas that aren't there yet, a piece at a time: the city is drawn and turned all the while, and they come up in it once they are made. */
  const raiseIdeas = (built: BuiltCity, wanted: Map<string, ModelStop>) => {
    if (isRaising) return;
    isRaising = true;
    const { stopsKey } = built;
    const isStill = () => !isOver && built.stopsKey === stopsKey && cities.get(built.id) === built;
    const steps = function* (): Steps {
      for (const [id, stop] of wanted) {
        yield;
        if (!isStill()) return;
        if (built.ideas.has(id)) continue;
        let mark: Mark;
        try {
          mark = putUp(built, stop, [...built.landmarks.map((entry) => entry.mark), ...built.extras.values(), ...built.ideas.values()]);
        } catch (error) {
          // The others still come, and this one isn't tried again and again.
          console.error(`The idea ${stop.name} could not be put on the map:`, error);
          unmade.add(id);
          continue;
        }
        mark.mesh.visible = false;
        const island = built.islands.get(mark);
        if (island) island.group.visible = false;
        built.ideas.set(id, mark);
      }
    };
    paced(steps()).finally(() => {
      isRaising = false;
      if (isOver || !current || current.kind !== 'city' || relaying) return;
      currentKey = '';
      show(current);
      wake();
    });
  };
  /** Shows the ideas a page speaks of, and hides the others. */
  const syncIdeas = (built: BuiltCity, stops: ModelStop[]) => {
    const wanted = new Map<string, ModelStop>();
    const keys = new Map<string, Mark>();
    for (const stop of stops) if (stop.isIdea) wanted.set(idOf(stop), stop);
    // A page without any only leaves them out; one that has some says which are left.
    if (wanted.size) for (const id of [...built.ideas.keys()]) if (!wanted.has(id)) dropIdea(built, id);
    for (const id of unmade) wanted.delete(id);
    if ([...wanted.keys()].some((id) => !built.ideas.has(id))) raiseIdeas(built, wanted);
    for (const stop of stops) {
      const mark = stop.isIdea && built.ideas.get(idOf(stop));
      if (mark) keys.set(stop.key, mark);
    }
    return keys;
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
    for (const mark of [...built.landmarks.map((entry) => entry.mark), ...built.extras.values(), ...built.ideas.values()]) {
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
  let onLost: AttachOptions['onLost'];
  let onSpot: ((coords: [number, number]) => void) | null = null;
  let state: CityState = 'ready';
  const say = (next: CityState) => {
    state = next;
    onState?.(next);
  };
  /** Hands the shaders the city that is on show. */
  const wearCity = (built: BuiltCity) => {
    cityNow.ground.picture.value = built.picture;
    cityNow.cover.value = built.cover;
    cityNow.ground.side.value = built.land.side;
    closeUp.of = null;
    cityNow.ground.patch.value.w = 0;
    cityNow.heart.value.set(built.view.x, built.view.z);
    cityNow.reach.value = built.reach;
    cityNow.rise.value = built.risen;
    homeRegion = built.region;
    wearRegion(built.region, built.country, built.look);
    drift.uniforms.uTone.value.set(built.region === 'japan' || built.region === 'korea' ? '#f59fba' : built.region === 'snow' ? '#ffffff' : built.region === 'desert' ? '#f3d9a8' : '#f4b3c2');
  };
  /** The city's model, or null while its map is on the way. */
  const cityFor = (city: ModelCity): BuiltCity | null => {
    const id = mapIdOf(city);
    const built = cities.get(id);
    if (built) {
      // Newest last, so the one left longest goes first.
      cities.delete(id);
      cities.set(id, built);
      atOnce(syncStops(built, city.stops));
      return built;
    }
    if (asked.has(id)) return null;
    asked.add(id);
    const wants = () => current?.kind === 'city' && mapIdOf(current.city) === id;
    loadCityMap(city)
      .then(async (map) => {
        const fresh = await buildCity(map, id, city);
        await breathe();
        await paced(syncStops(fresh, city.stops));
        await warmUp(fresh.group);
        if (cities.size >= CITIES_KEPT) {
          const [oldest, stale] = [...cities][0];
          scene.remove(stale.group);
          for (const mark of [...stale.landmarks.map((entry) => entry.mark), ...stale.extras.values(), ...stale.ideas.values()]) dropMark(stale, mark);
          // What is left is the city's own, but for what drives there and grows there.
          stale.group.traverse((part) => { if (part instanceof InstancedMesh) part.dispose(); else if (part instanceof Mesh && part.material !== scenery) (part.geometry as BufferGeometry).dispose(); });
          stale.laid.ropes.geometry.dispose();
          stale.picture.dispose();
          stale.cover.dispose();
          cities.delete(oldest);
        }
        cities.set(id, fresh);
        if (!wants() || !current) return;
        currentKey = '';
        show(current);
        wake();
      })
      .catch((error) => {
        if (isOver) return;
        console.error(`The map of ${city.name} could not be read:`, error);
        if (wants()) say(error instanceof NowhereError ? 'nowhere' : 'failed');
      })
      .finally(() => {
        asked.delete(id);
        restIfAlone();
      });
    return null;
  };

  /* ---------- Budget: a tower for each part ---------- */

  const budget = new Group();
  budget.visible = false;
  /** The earth under a board of this size, its top at .4. */
  const boardUnder = (w: number, d: number) => {
    const rim = soft(w, d, 0.5, 5);
    const board = new Mesh(shapeOf((k) => k.use('ground', '#9a7c6b').stack([[rim, -1], [rim, 0.4]])), earth);
    board.castShadow = true;
    board.receiveShadow = true;
    return board;
  };
  /** Shapes for the two lists, made when they are first shown. */
  const listShapes = new Map<string, ModelShape>();
  const listShape = (key: string, build: () => Parameters<typeof shapeOf>[0]): ModelShape => {
    let shape = listShapes.get(key);
    if (!shape) {
      const geometry = shapeOf(build());
      shape = { geometry, half: 1, foot: { wide: 1, deep: 1, mid: [0, 0] }, sea: 0, height: geometry.boundingBox?.max.y ?? 1, size: 1, spans: false, isLow: false, used: 1 };
      listShapes.set(key, shape);
    }
    return shape;
  };
  scene.add(budget);
  let towers: Tower[] = [];
  let budgetStrollers: ReturnType<typeof makeStrollers> | null = null;
  const syncBudget = (parts: Extract<ModelScene, { kind: 'budget' }>['towers']) => {
    const highest = Math.max(1, ...parts.map((part) => part.max));
    const scale = 9.3 / highest;
    if (towers.map((tower) => tower.key).join() !== parts.map((part) => part.key).join()) {
      if (!budget.children.length) {
        const ground = new Mesh(shapeOf(budgetGround(18.4, 12.6)), scenery);
        ground.position.y = 0.4;
        ground.castShadow = true;
        ground.receiveShadow = true;
        const strollers = makeStrollers(shapeOf);
        strollers.send(streetStrolls(0.5, lotAt));
        budgetStrollers = strollers;
        budget.add(boardUnder(18.4, 12.6), ground, strollers.group);
      }
      towers.forEach((tower) => budget.remove(tower.holder));
      towers = parts.map(({ key, label }, i) => {
        const holder = new Group();
        const [lotX, lotZ] = lotAt(i);
        holder.position.set(lotX + BUILDING_AT[0], 0.5, lotZ + BUILDING_AT[1]);
        const part = budgetPart(key, i);
        const shape = listShape(`tower ${key}`, () => part.tower);
        const lot = new Mesh(listShape(`lot ${key}`, () => part.lot).geometry, scenery);
        lot.position.set(-BUILDING_AT[0], 0.003, -BUILDING_AT[1]);
        lot.castShadow = true;
        lot.receiveShadow = true;
        const mark = makeMark(label, [0, 0], 0, shape, 1, 0.5, false);
        mark.on = 1;
        const slice: Slice = { low: { value: 0 }, high: { value: 0 } };
        mark.mesh.material.dispose();
        mark.mesh.material = paintedMaterial(mark.glow, slice.low);
        const shadow = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
        shadow.onBeforeCompile = (shader) => {
          shader.uniforms.uTop = slice.low;
          shader.vertexShader = `uniform float uTop;\n${shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y = min(transformed.y, uTop);')}`;
        };
        mark.mesh.customDepthMaterial = shadow;
        const roofShape = listShape(`roof ${key}`, () => part.roof);
        const { front, depth } = ghostMaterials(slice, Math.max(roofShape.height, part.turning ? part.turning.at[1] + 1 : 0));
        const clear = new Mesh(shape.geometry, front);
        const behind = new Mesh(shape.geometry, depth);
        [behind.renderOrder, clear.renderOrder] = [1, 2];
        clear.add(behind);
        const roof = new Mesh(roofShape.geometry, paintedMaterial(mark.glow));
        roof.castShadow = true;
        roof.receiveShadow = true;
        let roofTop = roofShape.height;
        let turning: Tower['turning'] = null;
        if (part.turning) {
          const { at, model, axis, pace } = part.turning;
          const turner = listShape(`turning ${key}`, () => model);
          const mesh = new Mesh(turner.geometry, roof.material);
          mesh.position.set(...at);
          mesh.castShadow = true;
          roof.add(mesh);
          roofTop = Math.max(roofTop, at[1] + turner.height);
          turning = { mesh, axis, pace };
        }
        holder.add(lot, mark.mesh, clear, roof);
        budget.add(holder);
        return { key, label, holder, roof, roofTop, turning, clear, slice, mark, low: 0, high: 0, toLow: 0, toHigh: 0 };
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
      tower.slice.low.value = Math.max(0.02, tower.low);
      tower.slice.high.value = tower.high;
      tower.roof.position.y = tower.slice.low.value;
      tower.clear.visible = tower.high - tower.low > 0.05;
      tower.mark.height = Math.max(tower.high, tower.low + tower.roofTop);
    }
    return moving;
  };

  /* ---------- Checklist: a plot for each thing, built on when it is ticked ---------- */

  const checklist = new Group();
  checklist.visible = false;
  scene.add(checklist);
  let plots: Plot[] = [];
  let checklistReach = 13;
  let checklistSize: [across: number, deep: number] = [20, 16];
  let townStrollers: ReturnType<typeof makeStrollers> | null = null;
  const builders = makeBuilders(shapeOf, scenery, 0.452);
  const houseShapes = new Map<string, BuiltShape>();
  /** The pink edge is for places in the plan; on a small roof it would cover all of the far side. */
  const noEdge = { value: new Color(0) };
  /** Holds on a shape that are free to use for the next house of that kind. */
  const spare = new Map<BufferGeometry, BufferGeometry[]>();
  /** Shows a plot as far as it is: its site, what is there of the house, or all of it. */
  const layPlot = (plot: Plot) => {
    const { mark: { mesh }, grown, site, shape, top } = plot;
    const stage = grown > 0 ? stageOf(shape, grown) : null;
    mesh.visible = Boolean(stage);
    const whole = shape.geometry;
    if (stage && grown < 1) {
      plot.own ??= spare.get(whole)?.pop() ?? Object.entries(whole.attributes).reduce((own, [name, attribute]) => own.setAttribute(name, attribute), new BufferGeometry().setIndex(whole.index));
      plot.own.boundingSphere = whole.boundingSphere;
      plot.own.setDrawRange(stage.from, stage.count);
      mesh.geometry = plot.own;
    } else if (plot.own) {
      mesh.geometry = whole;
      spare.set(whole, [...(spare.get(whole) ?? []), plot.own]);
      plot.own = null;
    }
    top.value = stage?.top ?? WHOLE;
    mesh.scale.set(1, stage?.stretch ?? 1, 1);
    const left = siteLeft(grown);
    placer.position.set(mesh.position.x, 0.452, mesh.position.z);
    placer.rotation.set(0, 0, 0);
    placer.scale.set(left ? 1 : 0, left, left ? 1 : 0);
    placer.updateMatrix();
    site.mesh.setMatrixAt(site.no, placer.matrix);
    site.mesh.instanceMatrix.needsUpdate = true;
  };
  /** The side to watch a plot from: its front, turned to where no crane or tower stands before it, and no further round than need be. */
  const openSide = ({ mark: { mesh: { position: at } } }: Plot, facing: number) => {
    const tall = plots.filter(({ grown, shape: { high }, site }) => (grown > 0.5 ? high > 1.5 : site.isTall));
    const inTheWay = (turn: number) => tall.reduce((sum, { mark: { mesh: { position } }, grown }) => {
      // The crane stands at the back of its plot, on the right.
      const [dx, dz] = grown > 0.5 ? [position.x - at.x, position.z - at.z] : [position.x + 0.5 - at.x, position.z - 0.45 - at.z];
      const [ahead, aside] = [dx * Math.sin(turn) + dz * Math.cos(turn), Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn))];
      return ahead > 0.7 && ahead < 6 ? sum + Math.max(0, 1.5 - aside) : sum;
    }, 0);
    const against = (turn: number) => inTheWay(turn) + Math.abs(turn - facing) * 0.5;
    return [facing, 0.55, 0.3, 0.75, 0.05, 0.95, -0.2, -0.45, 1.1].reduce((best, turn) => (against(turn) < against(best) - 0.05 ? turn : best));
  };
  /** The plot the camera has gone to, to watch it being built, and for how much longer once it stands. The others are built without it. */
  let visit: { key: string; left: number } | null = null;
  /** The plot that was last gone to, and from which side: where there is no room for the whole town, the camera stays there. */
  const nearby = { key: null as string | null, turn: TOWN_TURN };
  let townRegion: Region | null = null;
  const syncChecklist = ({ plots: items, country, last }: Extract<ModelScene, { kind: 'checklist' }>) => {
    const region = country ? regionOf(country) : (townRegion ?? homeRegion);
    const before = new Map(plots.map((plot) => [plot.key, plot]));
    const isFirst = plots.length === 0;
    if (region !== townRegion || plots.map((plot) => plot.key).join() !== items.map((item) => item.key).join()) {
      townRegion = region;
      // What was being built goes on being built.
      plots.forEach((plot) => { if (plot.own) spare.set(plot.shape.geometry, [...(spare.get(plot.shape.geometry) ?? []), plot.own]); });
      builders.makeRoom(items.length);
      [...checklist.children].forEach((child) => {
        checklist.remove(child);
        if (child instanceof InstancedMesh) child.dispose();
        else if (child instanceof Mesh && !child.userData.isShared) (child.geometry as BufferGeometry).dispose();
      });
      const across = Math.max(4, Math.ceil(Math.sqrt(items.length * 1.35)));
      const rows = Math.max(1, Math.ceil(items.length / across));
      const [w, d] = [across * STEP + 1.5, rows * STEP + 1.5];
      const lawn = new Mesh(shapeOf(townGround(across, rows, items.length, region)), scenery);
      lawn.position.y = 0.4;
      lawn.castShadow = true;
      lawn.receiveShadow = true;
      townStrollers ??= makeStrollers(shapeOf);
      townStrollers.send(townStrolls(across, rows, 0.4 + 0.07));
      checklist.add(boardUnder(w, d), lawn, townStrollers.group, builders.group);
      checklistReach = Math.max(8, Math.hypot(w, d) * 0.52);
      checklistSize = [Math.max(9, w), Math.max(7, d)];
      // A building site for everything there is still to do.
      const kinds = items.map((item) => hashOf(item.key) % HOUSE_KINDS);
      // Neighbours at different stages.
      const stages = kinds.map((kind, i) => siteFor(kind, i * 2 + Math.floor(i / across) * (across % 5 === 0 ? 1 : 0)));
      const sites = Array.from({ length: SITE_KINDS }, (_, site) => {
        const count = stages.filter((stage) => stage === site).length;
        if (!count) return null;
        const mesh = new InstancedMesh(listShape(`site ${site}`, () => plotSite(site)).geometry, scenery, count);
        mesh.count = 0;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        checklist.add(mesh);
        return mesh;
      });
      plots = items.map((item, i) => {
        const x = ((i % across) - (across - 1) / 2) * STEP;
        const z = (Math.floor(i / across) - (rows - 1) / 2) * STEP;
        const kind = kinds[i];
        const siteMesh = sites[stages[i]]!;
        const site = { mesh: siteMesh, no: siteMesh.count, isTall: stages[i] === CRANE_SITE };
        siteMesh.count += 1;
        const name = `house ${region} ${kind}`;
        const model = listShape(name, () => plotHouse(region, kind));
        const shape = houseShapes.get(name) ?? inOrder(model.geometry);
        houseShapes.set(name, shape);
        const mark = makeMark('', [0, 0], 0, model, 1, null, false);
        mark.on = 1;
        const top = { value: WHOLE };
        mark.mesh.material.dispose();
        mark.mesh.material = paintedMaterial(mark.glow, top, noEdge);
        mark.mesh.userData.isShared = true;
        mark.mesh.position.set(x, 0.46, z);
        checklist.add(mark.mesh);
        // Already ticked things are standing when the page opens.
        const known = before.get(item.key);
        const grown = known?.grown ?? (isFirst && item.done ? 1 : 0);
        return { key: item.key, mark, grown, to: known?.to ?? (item.done ? 1 : 0), wait: known?.wait ?? 0, site, kind, shape, top, own: null };
      });
      plots.forEach(layPlot);
    }
    const started: Plot[] = [];
    let isPressed = false;
    items.forEach((item, i) => {
      const plot = plots[i];
      const to = item.done ? 1 : 0;
      if (to === plot.to && (to === plot.grown || !isFirst)) return;
      plot.to = to;
      if (item.key === last) isPressed = true;
      if (to && plot.grown < 1) {
        plot.wait = Math.min(1.6, started.length * 0.2);
        started.push(plot);
      } else plot.wait = 0;
    });
    // The camera goes to what was pressed last. What the other phone ticks is only gone to while nothing else is being watched.
    const next = started.find(({ key }) => key === last) ?? (visit ? undefined : started[started.length - 1]);
    if (next) Object.assign(nearby, { key: next.key, turn: openSide(next, nearby.turn) });
    else if (isPressed) nearby.key = last ?? null;
    if (next && !calm.matches) visit = { key: next.key, left: 1.1 };
    else if (isPressed || !plots.some(({ key, to }) => key === visit?.key && to)) visit = null;
  };
  let shadowsWait = 0;
  const growPlots = (elapsed: number) => {
    let moving = false;
    for (const plot of plots) {
      if (plot.grown === plot.to) continue;
      moving = true;
      if (calm.matches) plot.grown = plot.to;
      else if (plot.wait > 0) plot.wait -= elapsed;
      else plot.grown = further(plot.grown, plot.to, elapsed);
      layPlot(plot);
    }
    builders.show(plots.filter(({ grown }) => grown > 0 && grown < 1).map(({ mark: { mesh: { position: { x, z } } }, grown, kind, shape: { high } }) => ({ x, z, share: grown, kind, high })));
    if (visit && plots.some(({ key, grown }) => key === visit?.key && grown >= 1)) {
      visit.left -= elapsed;
      if (visit.left < 0) {
        visit = null;
        frameScene();
      }
      moving = true;
    }
    // The shadows follow a few times a second; every frame would be a lot for a phone.
    shadowsWait -= elapsed;
    if (moving && (shadowsWait <= 0 || plots.every(({ grown, to }) => grown === to))) {
      shadowsWait = 0.09;
      refreshShadows();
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
    into.y += mark.height * (full || current?.kind === 'budget' ? 1 : mark.mesh.scale.y / mark.size);
    return into;
  };
  /** Dots stay small up close: about the same size on the screen from any distance. */
  const dotSize = (away: number) => Math.max(0.3, Math.min(1.5, away / 52));
  let dotsFor = 0;
  const layDots = () => {
    dotsFor = goal.away;
    placer.rotation.set(0, 0, 0);
    placer.scale.setScalar(dotSize(goal.away));
    path.forEach((point, i) => {
      placer.position.copy(point);
      placer.updateMatrix();
      dots.setMatrixAt(i, placer.matrix);
    });
    dots.instanceMatrix.needsUpdate = true;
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
    layDots();
    walker.visible = false;
  };

  let host: HTMLElement | null = null;
  /** The room the stage's own controls take along its top, left and right. */
  const controls = { top: 0, left: 0, right: 0, zoomWidth: 0, zoomTop: Infinity, freeWidth: 0, freeTop: Infinity };
  const measureControls = () => {
    const wide = (name: string) => host?.parentElement?.querySelector<HTMLElement>(name)?.offsetWidth ?? 0;
    const [left, right] = [wide('.city-switch'), wide('.city-controls .city-button')];
    controls.left = left ? left + 22 : 0;
    controls.right = right ? right + 22 : 0;
    const zoomButtons = host?.parentElement?.querySelector<HTMLElement>('.city-zoom');
    controls.zoomWidth = zoomButtons?.offsetWidth ? zoomButtons.offsetWidth + 18 : 0;
    controls.zoomTop = controls.zoomWidth && zoomButtons ? zoomButtons.offsetTop - 34 : Infinity;
    const along = host?.parentElement?.querySelector<HTMLElement>('.city-controls');
    controls.top = along ? along.offsetTop + along.offsetHeight + 8 : 0;
    const below = host?.parentElement?.querySelector<HTMLElement>('.city-below');
    controls.freeWidth = below?.offsetWidth ? below.offsetLeft + below.offsetWidth + 6 : 0;
    controls.freeTop = controls.freeWidth && below ? below.offsetTop - 34 : Infinity;
  };

  /* ---------- Camera ---------- */

  const now = { x: 0, y: 1, z: 0, away: 120, turn: 1.9, tilt: 0.62 };
  const goal = { ...now };
  /** The view that was last asked for; zooming out by hand leads back to it. */
  const home = { ...now };
  /** How quickly the camera gets where it is going: unhurried when flying, at once when it is moved by hand. */
  let haste = 3.6;
  /** Looking around freely, and what one finger does then. */
  let roams = false;
  let grip: 'move' | 'turn' = 'move';
  let isFirstView = true;
  /** What the camera was last pointed at: a city, or the kind of model. */
  let framed: BuiltCity | string | null = null;
  /** How much of the stage's lower edge is covered, in pixels. */
  let covered = 0;
  let coveredNow = 0;
  const clearShare = () => 1 - Math.min(0.6, covered / Math.max(1, root.clientHeight));
  const isInTown = () => framed === 'checklist';
  /** How fast each part of the view is moving. In the checklist's town the camera is sent on before it has arrived: it bends its way there, with no jerk. */
  const speed = { x: 0, y: 0, z: 0, away: 0, turn: 0, tilt: 0 };
  /** Shadows are only worked out for what is looked at, so they stay sharp up close. */
  const lit = { x: 0, z: 0, size: 0 };
  const aimSun = () => {
    sharpen();
    if (path.length && Math.abs(goal.away / (dotsFor || 1) - 1) > 0.15) layDots();
    // On its way over the checklist's town the camera takes them along: nothing in the picture loses its shadow.
    const { x, z } = isInTown() ? now : goal;
    const size = Math.max(7, Math.min(42, (isInTown() ? Math.max(now.away, goal.away) : goal.away) * Math.max(0.36, HALF_VIEW * (camera.aspect || 1) * 1.05)));
    if (Math.abs(size / (lit.size || 1) - 1) < 0.2 && Math.hypot(x - lit.x, z - lit.z) < size * 0.2) return;
    Object.assign(lit, { x, z, size });
    sun.target.position.set(x, 0, z);
    sun.target.updateMatrixWorld();
    sun.position.set(x + 24, 41, z + 19);
    Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = size * 0.0012;
    refreshShadows();
  };

  /** The ground that is looked at, painted again in full detail. */
  const closeUp = { canvas: null as HTMLCanvasElement | null, picture: null as CanvasTexture | null, of: null as BuiltCity | null, x: 0, z: 0, half: 0 };
  const sharpen = () => {
    treeDetail.invalidate();
    const { patch, close } = cityNow.ground;
    const { side } = onShow?.land ?? { side: 0 };
    const own = goal.away * HALF_VIEW * Math.max(1.1, camera.aspect || 1) * 1.25;
    const around = Math.max(5, own);
    const half = Math.max(3.7, own);
    // Tufts and lamps are too small to see from far above.
    dressing.lay(onShow && around < 17 ? onShow.dressed : null, goal.x, goal.z, around * 1.15);
    onShow?.traffic?.lay(goal.x, goal.z, around < 17 ? around * 1.15 : 0, calm.matches);
    if (calm.matches) onShow?.traffic?.move(0);
    if (!onShow || half > side * 0.72) {
      patch.value.w = 0;
      closeUp.of = null;
      return;
    }
    if (closeUp.of === onShow && Math.hypot(goal.x - closeUp.x, goal.z - closeUp.z) < half * 0.2 && Math.abs(half / closeUp.half - 1) < 0.25) return;
    if (!closeUp.canvas || !closeUp.picture) {
      closeUp.canvas = squareCanvas(Math.min(2048, renderer.capabilities.maxTextureSize));
      closeUp.picture = pictureOf(closeUp.canvas);
      close.value = closeUp.picture;
    }
    Object.assign(closeUp, { of: onShow, x: goal.x, z: goal.z, half });
    paintGround(onShow.land, onShow.streets, closeUp.canvas, { x: goal.x, z: goal.z, half });
    closeUp.picture.needsUpdate = true;
    patch.value.set((goal.x / side) * 0.5 + 0.5, (goal.z / side) * 0.5 + 0.5, half / side, 1);
  };
  const aimAt = (view: { x: number; y: number; z: number; away: number; turn: number; tilt: number }) => {
    // The short way round.
    let angle = view.turn;
    while (angle - now.turn > Math.PI) angle -= Math.PI * 2;
    while (angle - now.turn < -Math.PI) angle += Math.PI * 2;
    Object.assign(goal, view, { turn: angle });
    Object.assign(home, goal);
    haste = 3.6;
    // Another city, or another kind of model, is not something to glide across to: it starts in its place.
    const scene = current?.kind === 'city' ? onShow : (current?.kind ?? null);
    const isNewScene = scene !== framed;
    framed = scene;
    if (isFirstView || isNewScene || calm.matches) {
      Object.assign(now, goal);
      Object.assign(speed, { x: 0, y: 0, z: 0, away: 0, turn: 0, tilt: 0 });
      if (!isFirstView && !calm.matches) {
        now.away *= 1.12;
        now.turn -= 0.14;
      }
      isFirstView = false;
    }
    aimSun();
  };
  /** How far off the camera has to be to take in this much from the middle. */
  const awayFor = (reach: number) => reach / (HALF_VIEW * Math.min(clearShare(), camera.aspect || 1));
  const lookAt = (x: number, y: number, z: number, reach: number, turn: number, tilt: number) => aimAt({ x, y, z, turn, tilt, away: awayFor(reach) });

  /** Where to look from one side so that all of these are in the picture, with room for their names. */
  const fit = (points: Vector3[], turn: number, tilt: number, least: number) => {
    const [width, height] = [root.clientWidth || 390, (root.clientHeight || 300) * clearShare()];
    // Clear of the edges, and of the zoom buttons on the right.
    const [leftmost, rightmost] = [-1 + Math.min(0.42, 130 / width), 1 - Math.min(0.5, (130 + controls.zoomWidth * 1.2) / width)];
    const [up, low] = [1 - Math.min(0.62, 156 / height), -1 + Math.min(0.34, 74 / height)];
    const [sin, cos, sinTilt, cosTilt] = [Math.sin(turn), Math.cos(turn), Math.sin(tilt), Math.cos(tilt)];
    const across = HALF_VIEW * (camera.aspect || 1);
    const view = { x: 0, y: 0, z: 0, away: 40, turn, tilt };
    for (const { x, y, z } of points) {
      view.x += x / points.length;
      view.y += y / points.length;
      view.z += z / points.length;
    }
    for (let round = 0; round < 12; round += 1) {
      let [west, east, bottom, top] = [Infinity, -Infinity, Infinity, -Infinity];
      for (const point of points) {
        const [x, y, z] = [point.x - view.x, point.y - view.y, point.z - view.z];
        const depth = Math.max(1, view.away - (x * sin * cosTilt + y * sinTilt + z * cos * cosTilt));
        const sideways = (x * cos - z * sin) / (depth * across);
        const upwards = (-x * sin * sinTilt + y * cosTilt - z * cos * sinTilt) / (depth * HALF_VIEW);
        west = Math.min(west, sideways);
        east = Math.max(east, sideways);
        bottom = Math.min(bottom, upwards);
        top = Math.max(top, upwards);
      }
      const moveAside = ((west + east) / 2 - (leftmost + rightmost) / 2) * view.away * across;
      const moveOn = (((bottom + top) / 2 - (up + low) / 2) * view.away * HALF_VIEW) / sinTilt;
      view.x += cos * moveAside - sin * moveOn;
      view.z += -sin * moveAside - cos * moveOn;
      view.away = Math.max(least, view.away * Math.max(0.6, Math.min(1.7, Math.max((east - west) / (rightmost - leftmost), (top - bottom) / (up - low)))));
    }
    return view;
  };

  /** How much of the picture shows no land at all. */
  const emptyShare = (built: BuiltCity, view: { x: number; y: number; z: number; away: number; turn: number; tilt: number }) => {
    const [sin, cos, sinTilt, cosTilt] = [Math.sin(view.turn), Math.cos(view.turn), Math.sin(view.tilt), Math.cos(view.tilt)];
    const [eyeX, eyeY, eyeZ] = [view.x + sin * cosTilt * view.away, view.y + sinTilt * view.away, view.z + cos * cosTilt * view.away];
    let empty = 0;
    for (const sideways of [-0.95, -0.5, 0, 0.5, 0.95]) {
      // Low in the picture it shows more than far away along the top.
      for (const [upwards, matters] of [[-0.95, 1], [-0.5, 1], [0, 1], [0.45, 0.8], [0.88, 0.5]]) {
        const [a, b] = [sideways * HALF_VIEW * (camera.aspect || 1), upwards * HALF_VIEW];
        const down = sinTilt - b * cosTilt;
        const far = down > 0.02 ? eyeY / down : 999;
        const [x, z] = [eyeX + far * (-sin * cosTilt + a * cos - b * sin * sinTilt), eyeZ + far * (-cos * cosTilt - a * sin - b * cos * sinTilt)];
        if (!built.land.isOn(x, z) && ![...built.islands.keys()].some(({ at, board = 0 }) => Math.hypot(at[0] - x, at[1] - z) < board)) empty += matters;
      }
    }
    return empty / 21.5;
  };

  /** The side from which these buildings stand clear of each other and of the town in front, with land all around them. */
  const clearestView = (built: BuiltCity, marks: Mark[], tilt: number, viewFrom: (turn: number) => ReturnType<typeof fit>) => {
    let best = viewFrom(0);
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
      let front = 0;
      for (const { mesh, height, site } of marks) {
        const { x, y, z } = mesh.position;
        front += Math.cos(turn - site.turn - 0.3) / marks.length;
        const blocks = (hx: number, hz: number, hTop: number, half: number) => {
          const toward = (hx - x) * towardX + (hz - z) * towardZ;
          const aside = Math.abs((hx - x) * towardZ - (hz - z) * towardX);
          return toward > 0.4 && toward < 12 && aside < half && hTop > y + height * 0.4 + toward * slope;
        };
        if (tall.some((house) => blocks(house.x, house.z, house.top, house.reach + 0.2))) hidden += 1;
        if (built.landmarks.some(({ mark }) => mark.mesh !== mesh && blocks(mark.mesh.position.x, mark.mesh.position.z, mark.mesh.position.y + mark.height, mark.radius * 0.8))) hidden += 1;
      }
      const view = viewFrom(turn);
      const score = (pairs ? apart / pairs : 0) - hidden / Math.max(1, marks.length) - emptyShare(built, view) * 1.8 + front * 0.3;
      if (score > bestScore + 0.001) {
        bestScore = score;
        best = view;
      }
    }
    return best;
  };

  /* ---------- What is on show ---------- */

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
  let steadyFrames = 0;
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

  /** How far the fingers have gone since the first came down: a little is a tap, more is a drag. */
  let travelled = 0;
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
      // Pressed with a finger or the mouse only if it was no drag or pinch; with the keyboard, always.
      element.addEventListener('click', (event) => { if (event.detail === 0 || travelled < 8) onPick(key); });
      labelBox.append(element);
      return { mark, element, width: element.offsetWidth, numbered: Boolean(numbers), focused, isOffer, weight };
    });
  };

  const frameScene = (isAsked = false) => {
    if (!current) return;
    // Somebody looking around is left where they are, until another city comes.
    if (roams && !isAsked && framed === (current.kind === 'city' ? onShow : current.kind)) return;
    if (current.kind === 'budget') {
      const tower = towers.find(({ key }) => key === (current as { focus: string | null }).focus);
      if (tower) lookAt(tower.holder.position.x * 0.55, 3.6, tower.holder.position.z * 0.5, 9.5, 0.5, 0.42);
      else lookAt(0, 3, 0, 11.5, 0.5, 0.42);
      return;
    }
    if (current.kind === 'checklist') {
      // As close as the whole town still fits, and more from above where there is height to spare.
      const [turn, tilt] = [TOWN_TURN, (camera.aspect || 1) < 1.15 ? 0.8 : 0.66];
      const [sin, cos, sinTilt, cosTilt] = [Math.sin(turn), Math.cos(turn), Math.sin(tilt), Math.cos(tilt)];
      const [w, d] = checklistSize;
      let away = 0;
      for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) for (const y of [-1.7, 1]) {
        const near = x * sin * cosTilt + y * sinTilt + z * cos * cosTilt;
        const [side, up] = [x * cos - z * sin, y * cosTilt - (x * sin + z * cos) * sinTilt];
        away = Math.max(away, near + Math.max(Math.abs(side) / (0.95 * (camera.aspect || 1)), Math.abs(up) / 0.9) / HALF_VIEW);
      }
      const town = { x: 0, y: 0.6, z: 0, turn, tilt, away };
      const plot = plots.find(({ key }) => key === (visit?.key ?? nearby.key));
      const at = plot?.mark.mesh.position;
      if (visit && plot && at) {
        const { high } = plot.shape;
        aimAt({ x: at.x, y: 0.5 + high * 0.42, z: at.z, turn: nearby.turn, tilt: 0.54, away: Math.min(away, awayFor(1.4 + high * 0.4)) });
        // Unhurried right across the town, or it would only be a blur.
        haste = 5.5 - 2 * Math.min(1, Math.hypot(goal.x - now.x, goal.z - now.z) / 14);
      } else {
        // On the low stage of a phone the whole town would be a few dots: there it shows the streets around the last plot.
        const { clientHeight } = root;
        const close = clientHeight < 360 ? (STEP * clientHeight) / (2 * HALF_VIEW * PLOT_ACROSS) : Infinity;
        if (close >= away) aimAt(town);
        else {
          const side = at ? nearby.turn : turn;
          const [sinSide, cosSide] = [Math.sin(side), Math.cos(side)];
          const [halfAcross, halfAlong] = [close * HALF_VIEW * (camera.aspect || 1), (close * HALF_VIEW) / sinTilt];
          /** How much of the picture lies beyond the edge of the town. */
          const beyond = (x: number, z: number) => [-0.9, -0.3, 0.3, 0.9].reduce((sum, a) => sum + [-0.8, 0, 0.9].reduce((some, b) => {
            const [across, along] = [a * halfAcross, b * halfAlong];
            const [px, pz] = [x + across * cosSide - along * sinSide, z - across * sinSide - along * cosSide];
            return some + (Math.abs(px) > w / 2 || Math.abs(pz) > d / 2 ? 1 : 0);
          }, 0), 0);
          // From a plot at the edge towards the middle, for as long as the plot itself stays well in the picture.
          let [x, z] = [at?.x ?? 0, at?.z ?? 0];
          for (let i = 0; at && i < 24 && beyond(x, z) > 0; i += 1) {
            const [nextX, nextZ] = [x * 0.93, z * 0.93];
            const [dx, dz] = [at.x - nextX, at.z - nextZ];
            const [across, up] = [(dx * cosSide - dz * sinSide) / halfAcross, -(dx * sinSide + dz * cosSide) / halfAlong];
            if (Math.abs(across) > 0.62 || up > 0.42 || up < -0.3) break;
            [x, z] = [nextX, nextZ];
          }
          aimAt({ ...town, x, z, turn: side, away: close });
        }
      }
      // Zooming out by hand leads to the whole town.
      Object.assign(home, town);
      return;
    }
    const built = onShow;
    if (!built) return;
    const { focus } = current;
    const focused = marks.find(({ key }) => key === focus)?.mark ?? built.landmarks.find(({ place }) => offerKey(place) === focus)?.mark;
    if (focused) {
      const { x, y, z } = focused.mesh.position;
      const reach = Math.max(3.1, focused.height * 1.15, focused.radius * 1.9, (focused.board ?? 0) * 0.8);
      const tilt = focused.board ? 0.46 : 0.5;
      const viewFrom = (turn: number) => ({ x, y: y + focused.height * 0.5 + (focused.board ? 0.5 : 0.25), z, turn, tilt, away: awayFor(reach) });
      aimAt(focused.from === null ? clearestView(built, [focused], tilt, viewFrom) : viewFrom(focused.from));
      return;
    }
    const chosen = [...picked];
    if (current.whole || !chosen.length) {
      const { view } = built;
      // A narrow screen comes in closer, onto the middle of the city.
      const whole = { ...view, y: built.land.heightAt(view.x, view.z), away: awayFor(camera.aspect < 1.15 ? view.reach * 0.86 : view.reach) };
      // And closer still, towards the middle of the board, until there is land all over the picture.
      for (let i = 0; i < 9 && emptyShare(built, whole) > 0.03; i += 1) {
        whole.away *= 0.95;
        whole.x *= 0.9;
        whole.z *= 0.9;
      }
      aimAt({ x: whole.x, y: whole.y, z: whole.z, away: whole.away, turn: whole.turn, tilt: whole.tilt });
      return;
    }
    const points = chosen.flatMap(({ mesh, height, radius, board }) => {
      const { x, y, z } = mesh.position;
      const half = board ? board * 0.75 : radius * 0.7;
      return [new Vector3(x, y + height, z), new Vector3(x - half, y, z), new Vector3(x + half, y, z), new Vector3(x, y, z - half), new Vector3(x, y, z + half)];
    });
    const viewFrom = (turn: number) => fit(points, turn, 0.62, 24);
    const [only] = chosen;
    aimAt(chosen.length === 1 && only.from !== null ? viewFrom(only.from) : clearestView(built, chosen, 0.62, viewFrom));
  };

  /** The city on show while it is laid out anew for other stops, and what is to be shown once it is. */
  let relaying: { steps: Steps; next: ModelScene } | null = null;
  /** Lays the city out a piece at a time. Meanwhile the last picture stays, and the page still answers. */
  const relay = (built: BuiltCity, next: ModelScene, stops: ModelStop[]) => {
    const steps = syncStops(built, stops);
    const job = { steps, next };
    relaying = job;
    isHeld += 1;
    paced(steps)
      .catch((error) => { console.error('The stops could not be put on the map:', error); })
      .finally(() => {
        isHeld -= 1;
        if (relaying === job) {
          relaying = null;
          show(job.next);
        }
        wake();
      });
  };
  const show = (next: ModelScene) => {
    const nextKey = JSON.stringify(next);
    if (nextKey === currentKey && !relaying) return;
    if (relaying) {
      if (next.kind === 'city' && relaying.next.kind === 'city' && mapIdOf(next.city) === mapIdOf(relaying.next.city)) {
        relaying.next = next;
        return;
      }
      // Another page is waiting: then the rest is done at once.
      const { steps } = relaying;
      relaying = null;
      atOnce(steps);
    } else if (next.kind === 'city' && current?.kind === 'city' && host) {
      const built = cities.get(mapIdOf(next.city));
      if (built && built === onShow && built.stopsKey !== JSON.stringify(planOf(next.city.stops))) {
        relay(built, next, next.city.stops);
        return;
      }
    }
    currentKey = nextKey;
    current = next;
    settledFor = 0;
    if (next.kind === 'city') {
      const built = cityFor(next.city);
      onShow = built;
      if (built) wearCity(built);
      if ((state === 'ready') !== (built !== null)) say(built ? 'ready' : 'loading');
      const ideaOf = built && syncIdeas(built, next.city.stops);
      marks = next.marks.flatMap(({ key, no }) => {
        const mark = built?.markOf.get(key) ?? ideaOf?.get(key);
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
      if (built) showIdeas(built);
    } else {
      if (state !== 'ready') say('ready');
      onShow = null;
      marks = [];
      offers = [];
      tints = new Map();
      if (next.kind === 'budget') {
        const isNew = !towers.length;
        syncBudget(next.towers);
        if (isNew) hold();
        picked = new Set(towers.filter(({ key }) => !next.focus || next.focus === key).map(({ mark }) => mark));
      } else {
        const isNew = !plots.length;
        syncChecklist(next);
        if (isNew) hold();
        picked = new Set(plots.map(({ mark }) => mark));
      }
    }
    for (const { group } of cities.values()) group.visible = group === onShow?.group;
    table.visible = next.kind !== 'city';
    world.board.value = next.kind === 'city' ? 0 : 1;
    sheet.visible = next.kind === 'city';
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
      const roughIdeas = new Set(next.city.stops.flatMap(({ key, isIdea, isRough }) => (isIdea && isRough ? [key] : [])));
      for (const entry of marks) byMark.set(entry.mark, [...(byMark.get(entry.mark) ?? []), entry]);
      setLabels([...[...byMark].map(([mark, entries]) => ({
        key: entries.find(({ key }) => key === next.focus)?.key ?? entries[0].key,
        mark,
        text: withDistance(mark, mark.shared ? next.city.stops.find(({ key }) => key === entries[0].key)?.name ?? mark.name : mark.name),
        isRough: entries.every(({ key }) => onShow?.rough.has(key) || roughIdeas.has(key)),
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
        || (up > controls.freeTop && at - size / 2 < controls.freeWidth)
        || (up < controls.top && (at - size / 2 < controls.left || (controls.right > 0 && at + size / 2 > width - controls.right)))
        || used.some(([ux, uy, usize]) => Math.abs(ux - at) < (usize + size) / 2 + 5 && Math.abs(uy - up) < 34);
      const findRoom = (size: number, at: number) => (numbered || current?.kind === 'budget' ? [0, 36, 54, 72] : label.isOffer ? [0, 36] : [0]).find((lift) => !isTaken(at, size, y - lift));
      let lift = findRoom(label.width, kept);
      const small = lift === undefined;
      let at = small ? x : kept;
      if (small && numbered) {
        // Only its number then: above its building, or else just beside it.
        for (const aside of [0, -36, 36, -72, 72]) {
          lift = findRoom(30, x + aside);
          if (lift === undefined) continue;
          at = x + aside;
          break;
        }
      }
      const size = small ? (numbered ? 30 : 12) : label.width;
      // A number never goes under the page's header.
      const top = Math.max(numbered ? 6 : -Infinity, y - (lift ?? 0) + (small && !numbered ? 26 : 0));
      element.classList.toggle('is-small', small);
      element.style.setProperty('--stem', `${lift}px`);
      element.style.transform = `translate(${(at - size / 2).toFixed(1)}px, ${top.toFixed(1)}px)`;
      // The higher it is lifted the further back it goes, so that its stem passes behind the names below.
      element.style.zIndex = small ? (numbered ? '300' : '1') : String(200 - Math.min(150, Math.round(lift ?? 0)));
      used.push([at, numbered ? top : y - (lift ?? 0), size]);
    }
  };

  /* ---------- Painting ---------- */

  let isNight = false;
  const haze = new Color();
  const paint = () => {
    const dark = night.value;
    sheetLine.value.copy(SHEET[0]).lerp(SHEET[1], dark);
    world.pink.value.copy(PINK[0]).lerp(PINK[1], dark);
    dotColour.color.copy(world.pink.value).multiplyScalar(1 + dark * 0.6);
    haze.copy(HAZE[0]).lerp(HAZE[1], dark);
    sun.color.copy(SUN[0]).lerp(SUN[1], dark);
    // The budget and the checklist stand on small boards with few lights of their own: more moon for them.
    const moon = onShow ? 0 : dark;
    sun.intensity = 3.3 - 1.7 * dark + 0.5 * moon;
    // The sky changes at dusk, when it matters least.
    scene.environment = dark < 0.5 ? skies.day : skies.dark;
    scene.environmentIntensity = dark < 0.5 ? 0.44 - dark * 0.44 : 0.42 + (dark - 0.5) * 0.7 + moon * 0.3;
    dressing.light(dark);
    (table.material as ShadowMaterial).opacity = 0.15 + 0.25 * dark;
    const all = onShow ? [...onShow.landmarks.map(({ mark }) => mark), ...onShow.extras.values(), ...onShow.ideas.values()] : current?.kind === 'budget' ? towers.map(({ mark }) => mark) : plots.map(({ mark }) => mark);
    for (const { on, glow, ring, board, mesh } of all) {
      glow.value = on;
      if (!ring) continue;
      ring.visible = on > 0.02;
      if (board) ring.position.y = mesh.position.y;
    }
    return all;
  };

  /* ---------- What the water reflects ---------- */

  const mirror = new WebGLRenderTarget(4, 4, { type: HalfFloatType });
  cityNow.mirror.value = mirror.texture;
  const wakes = makeWakes(renderer);
  cityNow.wake.value = wakes.texture;
  const under = new PerspectiveCamera();
  const surface = new Plane();
  const [edge, corner, ahead] = [new Vector4(), new Vector4(), new Vector3()];
  const HALVED = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  /** Draws the city as the water sees it: from below, upside down. */
  const reflect = () => {
    const level = onShow?.waterAt ?? null;
    const isOn = qualityNow() === 2 && level !== null;
    cityNow.mirrored.value = isOn ? 1 : 0;
    if (!isOn || level === null) return;
    camera.updateMatrixWorld();
    under.position.set(camera.position.x, 2 * level - camera.position.y, camera.position.z);
    under.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    under.up.y *= -1;
    camera.getWorldDirection(ahead);
    under.lookAt(under.position.x + ahead.x, under.position.y - ahead.y, under.position.z + ahead.z);
    under.updateMatrixWorld();
    under.projectionMatrix.copy(camera.projectionMatrix);
    cityNow.mirrorSpot.value.copy(HALVED).multiply(under.projectionMatrix).multiply(under.matrixWorldInverse);
    // Nothing below the water's surface is seen in it.
    surface.set(ahead.set(0, 1, 0), -level).applyMatrix4(under.matrixWorldInverse);
    const lens = under.projectionMatrix.elements;
    edge.set(surface.normal.x, surface.normal.y, surface.normal.z, surface.constant);
    corner.set((Math.sign(edge.x) + lens[8]) / lens[0], (Math.sign(edge.y) + lens[9]) / lens[5], -1, (1 + lens[10]) / lens[14]);
    edge.multiplyScalar(2 / edge.dot(corner));
    [lens[2], lens[6], lens[10], lens[14]] = [edge.x, edge.y, edge.z + 1, edge.w];
    renderer.setRenderTarget(mirror);
    renderer.clear();
    renderer.render(scene, under);
    renderer.setRenderTarget(null);
  };

  /** Gives every picture on the way to the screen as many dots as are to be drawn now. */
  /** The size and sharpness everything is made for. */
  let madeFor = '';
  const setDots = () => {
    const [width, height, ratio] = [root.clientWidth, root.clientHeight, ratioNow()];
    if (!width || !height) return;
    // Another page with as much room for it: everything is there already, and making it anew costs more than drawing.
    if (madeFor === `${width} ${height} ${ratio}`) return;
    madeFor = `${width} ${height} ${ratio}`;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    finish.resize(width, height, ratio);
    mirror.setSize(Math.round((width * ratio) / 2), Math.round((height * ratio) / 2));
    const { x, y } = renderer.getDrawingBufferSize(new Vector2());
    wakes.resize(x, y);
    cityNow.wakeDot.value.set(1 / x, 1 / y, 0);
  };
  const resize = () => {
    const width = root.clientWidth;
    const height = root.clientHeight;
    if (!width || !height) return;
    const before = camera.aspect;
    setDots();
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
  /** How fast it was sliding, in pixels a second. */
  const glide = { x: 0, y: 0 };
  let sunMoved = 0;
  /** How far the camera is raised over a roof that would be in its way. */
  let lifted = 0;
  let isLifting = false;
  /** The houses by where they stand, for finding the one a spot is in. */
  const byPlace = new WeakMap<Town, Map<number, House[]>>();
  const cellOf = (x: number, z: number) => Math.floor(x / 0.8) * 4096 + Math.floor(z / 0.8);
  /** How high one has to be there not to be inside anything. */
  const roofOver = ({ town, landmarks }: BuiltCity, x: number, y: number, z: number) => {
    let cells = byPlace.get(town);
    if (!cells) {
      byPlace.set(town, cells = new Map());
      for (const house of town.houses) {
        const reach = house.reach + 0.1;
        for (let i = Math.floor((house.x - reach) / 0.8); i <= (house.x + reach) / 0.8; i += 1) for (let j = Math.floor((house.z - reach) / 0.8); j <= (house.z + reach) / 0.8; j += 1) {
          const cell = i * 4096 + j;
          const there = cells.get(cell);
          if (there) there.push(house);
          else cells.set(cell, [house]);
        }
      }
    }
    let high = y;
    for (const { top, outline, isGone } of cells.get(cellOf(x, z)) ?? []) {
      if (isGone || top + 0.12 < high) continue;
      if ([[0, 0], [0.07, 0], [-0.07, 0], [0, 0.07], [0, -0.07]].some(([dx, dz]) => isInside(outline, x + dx, z + dz))) high = top + 0.12;
    }
    for (const { mark: { mesh, radius } } of landmarks) {
      if (!mesh.visible || Math.hypot(mesh.position.x - x, mesh.position.z - z) > radius * 0.7) continue;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      high = Math.max(high, Math.min(high + 6, mesh.position.y + (mesh.geometry.boundingBox?.max.y ?? 0) * mesh.scale.y + 0.1));
    }
    return high;
  };
  let lastMove = 0;
  let isInView = true;
  let shownNorth = '';
  let frame = 0;
  let last = 0;
  let parkOpen = !!document.querySelector('dialog.park-explorer[open]');
  const draw = (time: number) => {
    frame = 0;
    if (parkOpen || !host || !isInView || isHeld || isOver || document.hidden) return;
    frame = requestAnimationFrame(draw);
    // Once everything has arrived, only the small movements are left: half the frames will do.
    if (settledFor > 20 && time - last < 30) return;
    if (asked.size || (onShow?.risen ?? 1) < 1) pace.pause();
    else if (settledFor < 2) pace.moving((time - last) / 1000);
    else if (settledFor > 24) pace.resting((time - last) / 1000);
    const elapsed = Math.min(0.05, (time - last) / 1000 || 0.016);
    last = time;
    const follow = calm.matches ? 1 : 1 - Math.exp(-elapsed * haste);
    let moving = isLifting;
    // By hand it goes along at once.
    const bends = isInTown() && !calm.matches && !fingers.size && haste < 9;
    const pull = haste * 1.25;
    const slower = Math.exp(-pull * elapsed);
    for (const part of Object.keys(now) as (keyof typeof now)[]) {
      const step = goal[part] - now[part];
      if (Math.abs(step) > 0.002) moving = true;
      if (bends) {
        const push = (speed[part] - pull * step) * elapsed;
        speed[part] = (speed[part] - pull * push) * slower;
        now[part] = goal[part] + (push - step) * slower;
      } else {
        speed[part] = 0;
        now[part] += step * follow;
      }
    }
    if (moving && isInTown()) aimSun();
    const dark = isNight ? 1 : 0;
    if (Math.abs(dark - night.value) > 0.002) {
      night.value += (dark - night.value) * (1 - Math.exp(-elapsed * 4));
      moving = true;
      rebound.isDue = true;
    } else night.value = dark;
    // The lights come on once it is getting dark, one after another; in the morning they are off sooner.
    const { dusk } = world;
    if (dusk.value !== dark && (!isNight || night.value > 0.45)) {
      dusk.value = calm.matches ? dark : isNight ? Math.min(1, dusk.value + elapsed / 3.6) : Math.max(0, dusk.value - elapsed / 1.1);
      moving = true;
      rebound.isDue = true;
    }
    const fade = 1 - Math.exp(-elapsed * 7);
    for (const mark of paint()) {
      const to = tints.get(mark) ?? (picked.has(mark) ? 1 : 0);
      if (Math.abs(to - mark.on) > 0.004) moving = true;
      mark.on += (to - mark.on) * fade;
    }
    if (current?.kind === 'budget' && growTowers(1 - Math.exp(-elapsed * 6))) {
      moving = true;
      refreshShadows();
    } else if (current?.kind === 'checklist' && growPlots(elapsed)) moving = true;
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
    if (Math.hypot(glide.x, glide.y) > 12 && !fingers.size) {
      slide(glide.x * elapsed, glide.y * elapsed);
      const slower = Math.exp(-elapsed * 4.4);
      glide.x *= slower;
      glide.y *= slower;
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
    // On a long way across the city they come along.
    else if (moving && roams && time - sunMoved > 350 && Math.hypot(goal.x - lit.x, goal.z - lit.z) > lit.size * 0.5) {
      sunMoved = time;
      aimSun();
    }
    const north = now.turn.toFixed(2);
    if (north !== shownNorth) {
      shownNorth = north;
      host.parentElement?.style.setProperty('--north', `${north}rad`);
    }
    if (!calm.matches) {
      onShow?.motion?.(time / 1000);
      onShow?.traffic?.move(time / 1000);
      if (path.length) walker.position.copy(path[Math.floor(((time / 1000) * 7) % path.length)]);
      if (current?.kind === 'budget') {
        budgetStrollers?.move(elapsed);
        for (const { turning } of towers) if (turning) turning.mesh.rotation[turning.axis] = (time / 1000) * turning.pace;
      } else if (current?.kind === 'checklist') townStrollers?.move(elapsed);
    }
    const flat = Math.cos(now.tilt);
    camera.position.set(now.x + Math.sin(now.turn) * flat * now.away, now.y + Math.sin(now.tilt) * now.away, now.z + Math.cos(now.turn) * flat * now.away);
    // Low over the hills it stays above the ground, and it rises over a house rather than go through its walls.
    if (onShow && now.away < 40 && onShow.land.isOn(camera.position.x, camera.position.z)) {
      const { x, y, z } = camera.position;
      camera.position.y = Math.max(y, onShow.land.surfaceAt(x, z) + Math.min(0.4, 0.06 + now.away * 0.06));
      const over = Math.max(0, roofOver(onShow, x, camera.position.y, z) - camera.position.y);
      lifted += (over - lifted) * (over > lifted ? 0.35 : 0.12);
      isLifting = !calm.matches && Math.abs(over - lifted) > 0.002;
      if (!isLifting) lifted = over;
      camera.position.y += lifted;
    }
    // Up close, what is right before the eye is drawn too.
    const near = Math.max(0.08, Math.min(2, now.away * 0.07));
    if (Math.abs(camera.near / near - 1) > 0.04) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(now.x, now.y, now.z);
    camera.updateMatrixWorld();
    treeDetail.update(onShow && onShow.risen >= 1 ? onShow : null, camera, root.clientHeight);
    if (settledFor >= 4 && treeDetail.shadowsChanged()) refreshShadows();
    world.sun.value.copy(SUN_WAY).transformDirection(camera.matrixWorldInverse);
    if (!calm.matches) world.time.value = (time / 1000) % 3600;
    bounce.uClouds.value.set(world.time.value * 0.011 + 3, onShow && qualityNow() > 0 ? 0.42 * (1 - night.value) : 0);
    drift.uniforms.uMiddle.value.set(now.x, now.y, now.z);
    drift.uniforms.uSpan.value = Math.max(9, Math.min(44, now.away * 0.62));
    drift.uniforms.uDot.value = root.clientHeight * ratioNow() * 0.0095;
    birds.mesh.visible = Boolean(onShow) && !calm.matches && night.value < 0.95;
    birds.uniforms.uTime.value = world.time.value;
    birds.uniforms.uMiddle.value.set(now.x, now.y, now.z);
    birds.uniforms.uSpan.value = Math.max(8, Math.min(34, now.away * 0.55));
    birds.uniforms.uShown.value = 1 - night.value;
    walker.scale.setScalar(dotSize(now.away));
    reflect();
    cityNow.wakeDot.value.z = onShow?.traffic && !calm.matches && wakes.draw(onShow.traffic.wakes, camera) ? 1 : 0;
    finish.draw(scene, camera, { quality: qualityNow(), night: night.value, away: now.away, reach: Math.max(0.1, Math.min(0.9, now.away * 0.03)), haze, time: world.time.value });
    placeLabels();
    if (!isSteady && !asked.size && (onShow?.risen ?? 1) >= 1) {
      steadyFrames += 1;
      if (steadyFrames > 40) {
        isSteady = true;
        noteFine();
      }
    }
    rebound.since += 1;
    if (!onShow || qualityNow() < 1) {
      bouncing.off();
      rebound.isDue = true;
    } else if (rebound.isDue && (rebound.since > 12 || settledFor > 2)) {
      // Once more after the last change, so that the light goes round a second corner.
      rebound.isDue = settledFor < 6;
      rebound.since = 0;
      bouncing.draw(scene, lit.x, lit.z, lit.size * 1.25);
    }
  };
  const wake = () => {
    settledFor = 0;
    if (!frame) frame = requestAnimationFrame(draw);
  };
  document.addEventListener('park-open', () => { parkOpen = true; });
  document.addEventListener('park-close', () => { parkOpen = false; wake(); });
  document.addEventListener('visibilitychange', wake);
  hold();

  /* ---------- Hands on ---------- */

  /** Looks at another spot on the ground, no further than the edge of the model. */
  const lookOver = (x: number, z: number) => {
    Object.assign(goal, panTarget(onShow, x, z, goal));
  };
  /** Moves the ground along with a finger, by so many pixels. */
  const slide = (dx: number, dy: number) => {
    const step = (2 * HALF_VIEW * now.away) / Math.max(1, root.clientHeight);
    const [across, along] = [dx * step, (dy * step) / Math.max(0.35, Math.sin(now.tilt))];
    const [sin, cos] = [Math.sin(now.turn), Math.cos(now.turn)];
    lookOver(goal.x - across * cos - along * sin, goal.z + across * sin - along * cos);
    now.x = goal.x;
    now.z = goal.z;
  };
  /** Closer or further off. What is under `at`, a spot on the stage, stays there. */
  /** What is under the pointer on one of the boards: a building, or the ground. */
  const boardAt = ([px, py]: [x: number, y: number], away: number) => {
    const [width, height] = [root.clientWidth || 1, root.clientHeight || 1];
    const [a, b] = [((px / width) * 2 - 1) * HALF_VIEW * camera.aspect, (1 - (py / height) * 2) * HALF_VIEW];
    const [sin, cos, sinTilt, cosTilt] = [Math.sin(goal.turn), Math.cos(goal.turn), Math.sin(goal.tilt), Math.cos(goal.tilt)];
    const eye = new Vector3(goal.x + sin * cosTilt * away, goal.y + sinTilt * away, goal.z + cos * cosTilt * away);
    const ray = new Vector3(-sin * cosTilt + a * cos - b * sin * sinTilt, -sinTilt + b * cosTilt, -cos * cosTilt - a * sin - b * cos * sinTilt);
    let far = Math.min(away * 1.6, ray.y < -0.01 ? (eye.y - 0.55) / -ray.y : Infinity);
    if (current?.kind === 'budget') for (const { holder: { position }, mark } of towers) {
      // Where the look goes into the box round it, and where it comes out.
      const [into, out] = (['x', 'y', 'z'] as const).reduce<[number, number]>(([from, to], side) => {
        const [low, high] = side === 'y' ? [0.5, 0.5 + mark.height] : [position[side] - 1.1, position[side] + 1.1];
        const [one, two] = [(low - eye[side]) / (ray[side] || 1e-6), (high - eye[side]) / (ray[side] || 1e-6)];
        return [Math.max(from, Math.min(one, two)), Math.min(to, Math.max(one, two))];
      }, [0, Infinity]);
      if (into < out && into < far) far = into;
    }
    const spot = eye.addScaledVector(ray, far);
    const [wide, deep] = current?.kind === 'budget' ? [9, 6.2] : [checklistReach, checklistReach];
    return spot.set(Math.max(-wide, Math.min(wide, spot.x)), Math.max(0.5, spot.y), Math.max(-deep, Math.min(deep, spot.z)));
  };
  const zoom = (factor: number, at?: [x: number, y: number]) => {
    visit = null;
    const before = goal.away;
    const isBoard = current?.kind === 'budget' || current?.kind === 'checklist';
    goal.away = Math.max(roams ? CLOSEST : isBoard ? 4.6 : 7, Math.min(isBoard ? home.away * 1.3 : 190, before * factor));
    const share = 1 - goal.away / before;
    if (at && share > 0 && isBoard) {
      const spot = boardAt(at, before);
      goal.x += (spot.x - goal.x) * share;
      goal.y += (spot.y - goal.y) * share;
      goal.z += (spot.z - goal.z) * share;
    } else if (at && share > 0) {
      const [width, height] = [root.clientWidth || 1, root.clientHeight || 1];
      const [a, b] = [((at[0] / width) * 2 - 1) * HALF_VIEW * camera.aspect, (1 - (at[1] / height) * 2) * HALF_VIEW];
      const [sin, cos, sinTilt, cosTilt] = [Math.sin(goal.turn), Math.cos(goal.turn), Math.sin(goal.tilt), Math.cos(goal.tilt)];
      // Where that spot meets the ground; towards the horizon, only so far.
      const far = Math.min(before * 2.2, (before * sinTilt) / Math.max(0.05, sinTilt - b * cosTilt));
      const [x, z] = [sin * cosTilt * before + far * (-sin * cosTilt + a * cos - b * sin * sinTilt), cos * cosTilt * before + far * (-cos * cosTilt - a * sin - b * cos * sinTilt)];
      lookOver(goal.x + x * share, goal.z + z * share);
    } else if (!roams && share < 0) {
      // On the way out it finds its way back to the middle.
      const back = Math.min(1, -share);
      goal.x += (home.x - goal.x) * back;
      goal.y += (home.y - goal.y) * back;
      goal.z += (home.z - goal.z) * back;
    }
    haste = 9;
    wake();
  };
  const isUsed = () => {
    // Whoever takes hold of it isn't led back.
    visit = null;
    root.dispatchEvent(new CustomEvent('model-turned', { bubbles: true }));
  };
  const tiltBy = (dy: number) => {
    goal.tilt = Math.max(roams ? 0.1 : 0.2, Math.min(roams ? 1.5 : 1.35, goal.tilt + dy * 0.005));
    now.tilt = goal.tilt;
  };
  const turnBy = (dx: number, dy: number, canTilt: boolean) => {
    goal.turn -= dx * 0.0075;
    now.turn -= dx * 0.0075;
    if (canTilt) tiltBy(dy);
    isUsed();
    wake();
  };
  let spread = 0;
  let between: [number, number] = [0, 0];
  let slant = 0;
  /** What two fingers have done so far while looking around, and what that turned out to mean. */
  const pinch = { apart: 0, along: 0, means: null as 'zoom' | 'tilt' | null };
  // Followed over the names and pins too: between them there is hardly room for two fingers.
  const nameUnder = (event: PointerEvent) => (event.target instanceof Element ? event.target.closest('.city-label') : null);
  root.addEventListener('pointerdown', (event) => {
    fingers.set(event.pointerId, [event.clientX, event.clientY]);
    (nameUnder(event) ?? canvas).setPointerCapture(event.pointerId);
    // Two fingers never mean a tap.
    travelled = fingers.size === 1 ? 0 : travelled + 100;
    spread = 0;
    spin = 0;
    Object.assign(glide, { x: 0, y: 0 });
    Object.assign(pinch, { apart: 0, along: 0, means: null });
  });
  root.addEventListener('pointermove', (event) => {
    const finger = fingers.get(event.pointerId);
    if (!finger) return;
    const dx = event.clientX - finger[0];
    const dy = event.clientY - finger[1];
    fingers.set(event.pointerId, [event.clientX, event.clientY]);
    travelled += Math.abs(dx) + Math.abs(dy);
    if (fingers.size === 1) {
      const since = Math.max(4, event.timeStamp - lastMove) / 1000;
      lastMove = event.timeStamp;
      // The right or middle button, or Shift, does what the left one doesn't.
      const isOther = event.pointerType === 'mouse' && ((event.buttons & 6) !== 0 || event.shiftKey);
      if (roams && (grip === 'move') !== isOther) {
        slide(dx, dy);
        const keep = since > 0.1 ? 0 : 0.6;
        glide.x = keep * glide.x + (keep ? 0.4 * (dx / since) : 0);
        glide.y = keep * glide.y + (keep ? 0.4 * (dy / since) : 0);
        isUsed();
        wake();
        return;
      }
      turnBy(dx, dy, roams || tilts || event.pointerType === 'mouse');
      spin = since > 0.1 ? 0 : Math.max(-4, Math.min(4, spin * 0.6 + ((-dx * 0.0075) / since) * 0.4));
      return;
    }
    const [a, b] = [...fingers.values()];
    // Fingertips cannot come closer than this; what a screen makes of two that touch would throw the view about.
    const distance = Math.max(24, Math.hypot(a[0] - b[0], a[1] - b[1]));
    const centre: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const lies = Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (spread) {
      let twist = lies - slant;
      if (twist > Math.PI) twist -= Math.PI * 2;
      if (twist < -Math.PI) twist += Math.PI * 2;
      const { left, top } = canvas.getBoundingClientRect();
      if (roams) {
        // Both fingers up or down together tilt it; anything else zooms, turns and moves it, as on a map.
        pinch.apart += Math.abs(distance - spread) + Math.abs(twist) * distance * 0.5;
        pinch.along += centre[1] - between[1];
        if (!pinch.means && Math.max(pinch.apart, Math.abs(pinch.along)) > 14) pinch.means = Math.abs(pinch.along) > pinch.apart * 1.4 ? 'tilt' : 'zoom';
        if (pinch.means === 'tilt') tiltBy(centre[1] - between[1]);
        if (pinch.means === 'zoom') {
          goal.turn += twist;
          now.turn += twist;
        }
        isUsed();
      }
      if (!roams || pinch.means === 'zoom') {
        zoom(spread / distance, [centre[0] - left, centre[1] - top]);
        now.away = goal.away;
        // Two fingers also slide the model.
        slide(centre[0] - between[0], centre[1] - between[1]);
      }
      wake();
    }
    spread = distance;
    between = centre;
    slant = lies;
  });
  root.addEventListener('contextmenu', (event) => { if (roams) event.preventDefault(); });
  /** The real place under a spot on the screen: where a line from the eye first meets the ground. */
  const groundAt = (x: number, y: number): [number, number] | null => {
    if (!onShow) return null;
    const { left, top: above, width, height } = canvas.getBoundingClientRect();
    const way = point.set(((x - left) / width) * 2 - 1, 1 - ((y - above) / height) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
    const { land } = onShow;
    const from = camera.position;
    if (way.y > -0.02) return null;
    for (let far = Math.max(0, (from.y - 6) / -way.y); far < (from.y + 1) / -way.y; far += 0.03) {
      const [px, py, pz] = [from.x + way.x * far, from.y + way.y * far, from.z + way.z * far];
      if (land.isOn(px, pz, 0.35) && py <= land.surfaceAt(px, pz)) return land.placeAt(px, pz);
    }
    return null;
  };
  const pickAt = (x: number, y: number) => {
    if (onSpot) {
      const coords = groundAt(x, y);
      if (coords) onSpot(coords);
      return;
    }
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
    if (!wasOne || calm.matches || event.type !== 'pointerup' || event.timeStamp - lastMove > 60) {
      spin = 0;
      Object.assign(glide, { x: 0, y: 0 });
    }
    if (event.type === 'pointerup' && wasOne && travelled < 8 && event.button !== 2 && !nameUnder(event)) pickAt(event.clientX, event.clientY);
    wake();
  };
  root.addEventListener('pointerup', lift);
  root.addEventListener('pointercancel', lift);
  /** When the page was last scrolled with the wheel: a long scroll that comes over the model goes on. */
  let scrolledAt = -Infinity;
  window.addEventListener('wheel', (event) => {
    if (event.timeStamp - scrolledAt < 220 || !root.contains(event.target as Node)) scrolledAt = event.timeStamp;
  }, { capture: true, passive: true });
  root.addEventListener('wheel', (event) => {
    const isPinch = event.ctrlKey || event.metaKey;
    if (!isPinch && !roams && scrolledAt === event.timeStamp) return;
    event.preventDefault();
    const { left, top } = canvas.getBoundingClientRect();
    const by = Math.max(-140, Math.min(140, event.deltaY * (event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? 120 : 1)));
    zoom(Math.exp(by * (isPinch ? 0.009 : 0.0017)), [event.clientX - left, event.clientY - top]);
    isUsed();
  }, { passive: false });
  canvas.addEventListener('keydown', (event) => {
    const way = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[event.key];
    if (way && (roams || way[0])) {
      event.preventDefault();
      if (!roams || event.shiftKey || grip === 'turn') return turnBy(way[0] * 24, way[1] * 24, roams);
      const reach = goal.away * 0.07;
      const [sin, cos] = [Math.sin(goal.turn), Math.cos(goal.turn)];
      lookOver(goal.x + (way[0] * cos + way[1] * sin) * reach, goal.z + (way[1] * cos - way[0] * sin) * reach);
      haste = 9;
      wake();
    } else if (event.key === '+' || event.key === '=') zoom(0.85);
    else if (event.key === '-') zoom(1.18);
  });

  return {
    attach(next, options) {
      host = next;
      shownNorth = '';
      onPick = options.onPick;
      tilts = options.tilts;
      const wasRoaming = roams;
      roams = Boolean(options.roams);
      grip = 'move';
      onState = options.onState;
      onLost = options.onLost;
      onState?.(state);
      covered = 0;
      root.style.touchAction = canvas.style.touchAction = options.tilts || roams ? 'none' : 'pan-y';
      next.append(root);
      const { aspect } = camera;
      resize();
      // A tall screen shows less of what lies to the sides: from further off it is all still there.
      if (roams && !wasRoaming) goal.away = Math.min(190, goal.away * Math.max(1, Math.min(1.7, aspect / camera.aspect)));
      if (wasRoaming && !roams) frameScene();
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
        onLost = undefined;
        isInView = true;
        fingers.clear();
        root.remove();
        restIfAlone();
      };
    },
    show(next) {
      show(next);
      wake();
    },
    setNight(next) {
      if (!host || isFirstView) night.value = world.dusk.value = next ? 1 : 0;
      isNight = next;
      wake();
    },
    zoom: (factor) => zoom(factor),
    inset(pixels) {
      if (covered === pixels || roams) return;
      covered = pixels;
      frameScene();
      wake();
    },
    faceNorth() {
      goal.turn = Math.round(now.turn / (Math.PI * 2)) * Math.PI * 2;
      spin = 0;
      haste = 5;
      wake();
    },
    grip(next) { grip = next; },
    goBack() {
      spin = 0;
      Object.assign(glide, { x: 0, y: 0 });
      frameScene(true);
      wake();
    },
    offered(key) {
      const entry = onShow?.landmarks.find(({ place }) => offerKey(place) === key);
      return entry ? { place: entry.place, far: entry.mark.far } : null;
    },
    aim(next) {
      onSpot = next;
      canvas.style.cursor = next ? 'crosshair' : '';
      root.classList.toggle('is-aiming', Boolean(next));
    },
    retry() {
      if (!current) return;
      currentKey = '';
      show(current);
      wake();
    },
  };
};

/** What draws, as the browser names it; empty where it won't say. */
const chipOf = (renderer: WebGLRenderer) => {
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
};
/** The browser draws without the computer's graphics chip. A whole city that way would keep everything on the computer waiting. */
export class NoChipError extends Error {}

let engine: CityEngine | null = null;
/** How often the device let go of the drawing. Each time it starts a little lighter. */
let losses = 0;
/** When the page last came back to the front. */
let backSince = -Infinity;
document.addEventListener('visibilitychange', () => { if (!document.hidden) backSince = performance.now(); });
const MOST_LOSSES = 3;

export const isRunning = () => engine !== null;
/** The one model of the app: every page borrows it, so it is built once and glides from page to page. Throws where 3D can't be drawn. */
export const cityEngine = (isLight = false, isAskedFor = false): CityEngine => {
  if (isLight) losses = Math.max(isAskedFor ? 0 : losses, window.matchMedia('(pointer: coarse)').matches ? 1 : MOST_LOSSES);
  if (losses > MOST_LOSSES) throw new Error('The device keeps letting go of the 3D model');
  engine ??= createEngine();
  return engine;
};
