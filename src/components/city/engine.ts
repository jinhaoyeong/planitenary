import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  ColorManagement,
  DirectionalLight,
  DoubleSide,
  EdgesGeometry,
  ExtrudeGeometry,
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
  MeshStandardMaterial,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  QuadraticBezierCurve3,
  Scene,
  ShadowMaterial,
  Shape,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
} from 'three';
import type { ModelCity, ModelScene, ModelStop } from '../../lib/cityScenes';
import { Kit, LANDMARKS, buildingFor } from './buildings';
import { SHEET, distanceTo, handMadeCity, hashOf, isInside, planOf, randomFrom, toX, toZ, type CityPlan, type Point } from './terrain';

// Colours are mixed exactly as they are written, as on the rest of the page.
ColorManagement.enabled = false;

/** One building that can be picked out in pink. */
interface Mark {
  name: string;
  /** Stands for many places, so its stop's own name goes on the label. */
  shared: boolean;
  at: Point;
  radius: number;
  /** The side it looks best from, in radians; worked out when missing. */
  from: number | null;
  mesh: Mesh<BufferGeometry, Material>;
  /** Its own colour; none for a see-through one. */
  colour: MeshStandardMaterial | null;
  height: number;
  /** 0 is white, 1 is pink. */
  on: number;
}

interface House { x: number; y: number; z: number; w: number; h: number; d: number; turn: number; at: Point; topOf: boolean }

interface BuiltCity {
  plan: CityPlan;
  group: Group;
  landmarks: { mark: Mark; match: RegExp; real?: [number, number] }[];
  houses: House[];
  town: InstancedMesh;
  trees: { x: number; y: number; z: number; size: number; at: Point }[];
  wood: InstancedMesh;
  /** Free plots, for stops without a landmark. */
  plots: Point[];
  groundAt: (point: Point) => number;
  /** Buildings put up for this trip's own stops, by name. */
  extras: Map<string, Mark>;
  /** Which building each stop is, by the stop's key. */
  markOf: Map<string, Mark>;
  stopsKey: string;
  motion: ((seconds: number) => void) | null;
}

interface Tower { key: string; label: string; holder: Group; solid: Mesh; clear: Mesh; mark: Mark; low: number; high: number; toLow: number; toHigh: number }
interface Plot { key: string; mark: Mark; grown: number; to: number }

interface Label { mark: Mark; element: HTMLButtonElement; width: number; numbered: boolean; focused: boolean; weight: number }

interface AttachOptions {
  onPick: (key: string) => void;
  /** Whether dragging up and down tilts the model; otherwise that scrolls the page. */
  tilts: boolean;
}

export interface CityEngine {
  attach: (host: HTMLElement, options: AttachOptions) => () => void;
  show: (scene: ModelScene) => void;
  setNight: (night: boolean) => void;
  zoom: (factor: number) => void;
}

const FIELD_OF_VIEW = 24;
const HALF_VIEW = Math.tan(((FIELD_OF_VIEW / 2) * Math.PI) / 180);
/** The labels keep clear of the controls along the top of the stage, this far down. */
const TOP_CONTROLS = 66;
/** How many cities stay built, for going back and forth quickly. */
const CITIES_KEPT = 5;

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
  Object.assign(sun.shadow.camera, { left: -33, right: 33, top: 33, bottom: -33, near: 1, far: 100 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sky, sun);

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
          vec2 grid = vec2(dot(vPlace.xz, vec2(-facing.z, facing.x)) / .19, vPlace.y / .27);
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
  const colours = (day: string, dark: string): [Color, Color] => [new Color(day), new Color(dark)];
  const top = card();
  const side = card();
  const water = card(0.35);
  water.side = DoubleSide;
  const paper = card();
  const road = card();
  road.side = DoubleSide;
  const leaves = card();
  const shared: [MeshStandardMaterial, [Color, Color]][] = [
    [top, colours('#fffafb', '#3a2c46')],
    [side, colours('#e6d0d7', '#241830')],
    [water, colours('#a5d5e4', '#1d4a68')],
    [paper, colours('#ffffff', '#5a4a68')],
    [road, colours('#ead9de', '#2a1e35')],
    [leaves, colours('#cfe0c8', '#3d5f54')],
  ];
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
  const makeMark = (name: string, at: Point, radius: number, geometry: BufferGeometry, from: number | null, isShared: boolean, isIdea = false): Mark => {
    const colour = isIdea ? null : card();
    const mesh = new Mesh<BufferGeometry, Material>(geometry, colour ?? clearPink);
    mesh.castShadow = !isIdea;
    mesh.receiveShadow = !isIdea;
    geometry.computeBoundingBox();
    return { name, shared: isShared, at, radius, from, mesh, colour, height: geometry.boundingBox?.max.y ?? 1, on: 0 };
  };

  /* ---------- Cities ---------- */

  const buildCity = (name: string): BuiltCity => {
    const plan = planOf(name);
    const known = handMadeCity(name);
    const random = randomFrom(plan.seed);
    const group = new Group();
    const levels: { shape: Point[]; top: number }[] = [];
    const groundAt = (point: Point) => {
      let height = -1;
      for (const level of levels) if (level.top > height && isInside(point, level.shape)) height = level.top;
      return height;
    };

    const width = (SHEET.right - SHEET.left) / 18;
    const depth = (SHEET.bottom - SHEET.top) / 18;
    const middle = toZ((SHEET.top + SHEET.bottom) / 2);
    const base = new Mesh(withoutWindows(new BoxGeometry(width, 1, depth)), plan.base === 'water' ? water : side);
    base.position.set(0, plan.base === 'water' ? -0.22 : -0.52, middle);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);
    if (plan.base === 'water') {
      const tray = new Mesh(withoutWindows(new BoxGeometry(width + 0.02, 0.5, depth + 0.02)), side);
      tray.position.set(0, -0.77, middle);
      group.add(tray);
    }
    for (const { shape, y, height } of plan.land) {
      const flat = new Shape(shape.map(([px, py]) => new Vector2(toX(px), -toZ(py))));
      const geometry = new ExtrudeGeometry(flat, { depth: height, bevelEnabled: false });
      geometry.rotateX(-Math.PI / 2);
      geometry.translate(0, y, 0);
      withoutWindows(geometry);
      const piece = new Mesh(geometry, [top, side]);
      piece.castShadow = true;
      piece.receiveShadow = true;
      group.add(piece);
      levels.push({ shape, top: y + height });
    }

    /** A flat strip laid along a line, wherever the ground is level. */
    const ribbon = (line: Point[], half: number, material: Material, lift: number) => {
      const points: number[] = [];
      const normals: number[] = [];
      const offBoard = ([x, y]: Point) => x < SHEET.left + 2 || x > SHEET.right - 2 || y < SHEET.top + 2 || y > SHEET.bottom - 2;
      const across = (from: Point, to: Point): Point => {
        const dx = to[0] - from[0];
        const dy = to[1] - from[1];
        const length = Math.hypot(dx, dy) || 1;
        return [(-dy / length) * half, (dx / length) * half];
      };
      for (let i = 1; i < line.length; i += 1) {
        const a = line[i - 1];
        const b = line[i];
        if (offBoard(a) || offBoard(b)) continue;
        const ground = groundAt(a);
        if (ground < 0 || Math.abs(ground - groundAt(b)) > 0.01) continue;
        const na = across(line[Math.max(0, i - 2)], b);
        const nb = across(a, line[Math.min(line.length - 1, i + 1)]);
        const corners = [[a[0] + na[0], a[1] + na[1]], [a[0] - na[0], a[1] - na[1]], [b[0] + nb[0], b[1] + nb[1]], [b[0] - nb[0], b[1] - nb[1]]];
        for (const corner of [0, 2, 1, 1, 2, 3]) {
          points.push(toX(corners[corner][0]), ground + lift, toZ(corners[corner][1]));
          normals.push(0, 1, 0);
        }
      }
      if (!points.length) return;
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
      geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
      const strip = new Mesh(withoutWindows(geometry), material);
      strip.receiveShadow = true;
      group.add(strip);
    };
    plan.roads.forEach((line) => ribbon(line, 4.5, road, 0.012));
    plan.rivers.forEach(({ line, width: half }) => ribbon(line, half, water, 0.02));

    const landmarks: BuiltCity['landmarks'] = (known ? LANDMARKS[known] : []).map((landmark) => {
      const kit = new Kit();
      landmark.build(kit);
      const mark = makeMark(landmark.name, landmark.at, landmark.radius, kit.build(), (landmark.from * Math.PI) / 180, Boolean(landmark.shared));
      mark.mesh.position.set(toX(landmark.at[0]), Math.max(0, groundAt(landmark.at)), toZ(landmark.at[1]));
      mark.mesh.rotation.y = landmark.turn;
      group.add(mark.mesh);
      return { mark, match: landmark.match, real: landmark.real };
    });

    /* The town between them. */
    const isFree = (point: Point, pad: number) =>
      point[0] > SHEET.left + pad && point[0] < SHEET.right - pad && point[1] > SHEET.top + pad && point[1] < SHEET.bottom - pad
      && !plan.parks.some(([x, y, w, h]) => ((point[0] - x) / w) ** 2 + ((point[1] - y) / h) ** 2 < 1.08)
      && !plan.roads.some((line) => distanceTo(point, line) < pad + 2)
      && !plan.rivers.some(({ line, width: half }) => distanceTo(point, line) < half + pad)
      && !landmarks.some(({ mark }) => Math.hypot(mark.at[0] - point[0], mark.at[1] - point[1]) < mark.radius + pad - 7)
      && !plan.clear.some((line) => distanceTo(point, line) < pad + 3);
    const levelGround = ([x, y]: Point, reach: number) => {
      const corners = [[-reach, -reach], [reach, -reach], [reach, reach], [-reach, reach]].map(([dx, dy]) => groundAt([x + dx, y + dy]));
      return { low: Math.min(...corners), high: Math.max(...corners) };
    };

    const houses: House[] = [];
    const putHouse = (at: Point, turn: number) => {
      if (!isFree(at, 11)) return;
      const y = levelGround(at, 8).low;
      if (y < 0) return;
      const tallness = plan.lift(at);
      let h = 0.45 + random() * 0.75 + tallness * (0.25 + random() * 0.75);
      const nearest = Math.min(Infinity, ...landmarks.map(({ mark }) => Math.hypot(mark.at[0] - at[0], mark.at[1] - at[1]) - mark.radius));
      if (nearest < 20) h = Math.min(h, 0.7 + random() * 0.5);
      const w = 0.6 + random() * 0.3;
      const d = 0.6 + random() * 0.3;
      houses.push({ x: toX(at[0]), y: y - 0.02, z: toZ(at[1]), w, h, d, turn, at, topOf: false });
      if (h > 1.7 && random() < 0.6) houses.push({ x: toX(at[0]), y: y + h - 0.03, z: toZ(at[1]), w: w * 0.62, h: h * 0.16 + 0.1, d: d * 0.62, turn, at, topOf: true });
    };
    if (plan.streets.kind === 'rings') {
      const [cx, cy] = plan.roads[0].reduce<Point>((sum, [x, y]) => [sum[0] + x / plan.roads[0].length, sum[1] + y / plan.roads[0].length], [0, 0]);
      for (let radius = 22; radius < 600; radius += 20) {
        const count = Math.floor((Math.PI * 2 * radius) / 20.5);
        for (let i = 0; i < count; i += 1) {
          const angle = (i / count) * Math.PI * 2 + radius;
          putHouse([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius], -angle);
        }
      }
    } else {
      const cos = Math.cos(plan.streets.angle);
      const sin = Math.sin(plan.streets.angle);
      for (let i = -30; i < 32; i += 1) {
        for (let j = -30; j < 30; j += 1) {
          const u = i * 20.5;
          const v = j * 20.5;
          putHouse([380 + u * cos - v * sin + random() * 2, 520 + u * sin + v * cos + random() * 2], -plan.streets.angle);
        }
      }
    }
    const town = new InstancedMesh(withoutWindows(boxFrom0(), 1), paper, Math.max(1, houses.length));
    houses.forEach((_, i) => {
      const shade = 0.93 + random() * 0.07;
      town.setColorAt(i, new Color(shade, shade * 0.985, shade * 0.99));
    });
    town.count = houses.length;
    town.castShadow = true;
    town.receiveShadow = true;
    town.frustumCulled = false;
    group.add(town);

    const trees: BuiltCity['trees'] = [];
    for (const [x, y, w, h] of plan.parks) {
      for (let i = 0; i < (w * h) / 75; i += 1) {
        const angle = random() * Math.PI * 2;
        const reach = Math.sqrt(random());
        const at: Point = [x + Math.cos(angle) * reach * w * 0.96, y + Math.sin(angle) * reach * h * 0.96];
        const ground = groundAt(at);
        if (ground < 0 || at[0] < SHEET.left + 8 || at[0] > SHEET.right - 8 || at[1] < SHEET.top + 8 || at[1] > SHEET.bottom - 8) continue;
        if (landmarks.some(({ mark }) => Math.hypot(mark.at[0] - at[0], mark.at[1] - at[1]) < mark.radius * 0.92)) continue;
        if (plan.rivers.some(({ line, width: half }) => distanceTo(at, line) < half + 6)) continue;
        trees.push({ x: toX(at[0]), y: ground, z: toZ(at[1]), size: 0.2 + random() * 0.17, at });
      }
    }
    const wood = new InstancedMesh(withoutWindows(new IcosahedronGeometry(1, 1).translate(0, 0.9, 0)), leaves, Math.max(1, trees.length));
    wood.count = trees.length;
    wood.castShadow = true;
    wood.frustumCulled = false;
    group.add(wood);

    if (plan.bridges.length) {
      const kit = new Kit();
      for (const { from, to, pylons } of plan.bridges) {
        const a = new Vector3(toX(from[0]), 1.42, toZ(from[1]));
        const b = new Vector3(toX(to[0]), 1.42, toZ(to[1]));
        const turn = -Math.atan2(b.z - a.z, b.x - a.x);
        const centre = a.clone().lerp(b, 0.5);
        kit.block(centre.x, 1.36, centre.z, a.distanceTo(b), 0.12, 0.42, false, turn);
        for (const t of pylons === 2 ? [0.27, 0.73] : pylons ? [0.5] : []) {
          const foot = a.clone().lerp(b, t);
          kit.block(foot.x, -0.2, foot.z, 0.2, pylons === 2 ? 4 : 4.8, 0.2, false, turn);
          for (let i = 1; i < 6; i += 1) {
            for (const way of [-1, 1]) {
              const deck = a.clone().lerp(b, t + way * i * (pylons === 2 ? 0.042 : 0.085));
              kit.beam(new Vector3(foot.x, pylons === 2 ? 3.7 : 4.5, foot.z), new Vector3(deck.x, 1.45, deck.z), 0.022);
            }
          }
        }
        if (!pylons) {
          for (const t of [0.33, 0.66]) {
            const foot = a.clone().lerp(b, t);
            kit.block(foot.x, -0.2, foot.z, 0.22, 1.6, 0.4, false, turn);
          }
        }
      }
      const bridges = new Mesh(kit.build(), paper);
      bridges.castShadow = true;
      bridges.receiveShadow = true;
      group.add(bridges);
    }

    /* Chongqing moves: the train through Liziba, the cable car over the river. */
    let motion: BuiltCity['motion'] = null;
    const liziba = landmarks.find(({ mark }) => mark.name === 'Liziba Station')?.mark;
    const cableway = landmarks.find(({ mark }) => mark.name === 'Cableway')?.mark;
    if (liziba && cableway) {
      const cars = new Kit();
      for (let i = 0; i < 4; i += 1) cars.block(i * 0.62, 0, 0, 0.58, 0.34, 0.3);
      const train = new Mesh(cars.build(), liziba.mesh.material);
      liziba.mesh.add(train);
      const cabin = new Mesh(new Kit().block(0, -0.62, 0, 0.42, 0.36, 0.34).block(0, -0.27, 0, 0.05, 0.3, 0.05).build(), cableway.mesh.material);
      cableway.mesh.add(cabin);
      motion = (seconds) => {
        const along = (seconds * 0.11) % 1;
        train.position.set(-4.1 + along * 6.4, 1.64, 0);
        train.visible = along < 0.97;
        const over = 0.5 - 0.5 * Math.cos(seconds * 0.35);
        cabin.position.set(0.9 + over * 6.8, 2.8 + over * 0.2 - Math.sin(over * Math.PI) * 0.12, -0.12 + over * 0.5);
      };
      motion(2);
    }

    const plots: Point[] = [];
    for (let y = SHEET.top + 40; y < SHEET.bottom - 36; y += 22) {
      for (let x = SHEET.left + 40; x < SHEET.right - 36; x += 22) {
        const ground = levelGround([x, y], 18);
        if (ground.low >= 0 && ground.high - ground.low < 0.01 && isFree([x, y], 20)) plots.push([x, y]);
      }
    }

    group.visible = false;
    scene.add(group);
    return { plan, group, landmarks, houses, town, trees, wood, plots, groundAt, extras: new Map(), markOf: new Map(), stopsKey: '', motion };
  };

  /**
   * Where each stop goes on the sheet, from where it really is. In a hand-made
   * city that is beside the nearest landmarks; elsewhere the trip's own stops
   * are spread over the sheet, with far ones pulled in.
   */
  const layOut = (built: BuiltCity, stops: ModelStop[]): ((coords: [number, number]) => Point) | null => {
    const flat = ([lat, lng]: [number, number], midLat: number): Point => [lng * Math.cos((midLat * Math.PI) / 180) * 111, -lat * 111];
    const anchors = built.landmarks.filter((entry) => entry.real);
    if (anchors.length) {
      const midLat = anchors[0].real![0];
      const placed = anchors.map(({ mark, real }) => ({ at: mark.at, real: flat(real!, midLat) }));
      return (coords) => {
        const here = flat(coords, midLat);
        let x = 0;
        let y = 0;
        let total = 0;
        for (const anchor of placed) {
          const dx = here[0] - anchor.real[0];
          const dy = here[1] - anchor.real[1];
          const weight = 1 / (dx * dx + dy * dy + 0.05) ** 1.5;
          x += weight * (anchor.at[0] + Math.max(-60, Math.min(60, dx * 40)));
          y += weight * (anchor.at[1] + Math.max(-60, Math.min(60, dy * 40)));
          total += weight;
        }
        return [x / total, y / total];
      };
    }
    const known = stops.filter((stop) => stop.coords).map((stop) => stop.coords!);
    if (!known.length) return null;
    const middleOf = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
    const midLat = middleOf(known.map(([lat]) => lat));
    const points = known.map((coords) => flat(coords, midLat));
    const centre: Point = [middleOf(points.map(([x]) => x)), middleOf(points.map(([, y]) => y))];
    const distances = points.map(([x, y]) => Math.hypot(x - centre[0], y - centre[1])).filter((distance) => distance > 0.05).sort((a, b) => a - b);
    const usual = distances[Math.floor(distances.length * 0.7)] ?? 1;
    return (coords) => {
      const [x, y] = flat(coords, midLat);
      const dx = x - centre[0];
      const dy = y - centre[1];
      const distance = Math.hypot(dx, dy) || 1;
      const reach = Math.tanh((distance / usual) * 0.8);
      return [385 + (dx / distance) * reach * 310, 520 + (dy / distance) * reach * 290];
    };
  };

  /** Matches the trip's stops to buildings, putting up new ones for those without a landmark. */
  const syncStops = (built: BuiltCity, stops: ModelStop[]) => {
    const stopsKey = JSON.stringify(stops);
    if (stopsKey === built.stopsKey) return;
    built.stopsKey = stopsKey;
    built.markOf.clear();
    const wanted = new Map<string, { stop: ModelStop; keys: string[] }>();
    for (const stop of stops) {
      const landmark = stop.isIdea ? undefined : built.landmarks.find(({ match }) => match.test(stop.name));
      if (landmark) {
        built.markOf.set(stop.key, landmark.mark);
        continue;
      }
      const id = `${stop.isIdea ? 'idea ' : ''}${stop.name.trim().toLowerCase()}`;
      const entry = wanted.get(id);
      if (entry) entry.keys.push(stop.key);
      else wanted.set(id, { stop, keys: [stop.key] });
    }

    const lit = new Map([...built.extras].map(([id, mark]) => [id, mark.on]));
    for (const mark of built.extras.values()) {
      built.group.remove(mark.mesh);
      mark.mesh.geometry.dispose();
      mark.colour?.dispose();
    }
    built.extras.clear();
    const place = layOut(built, stops);
    const taken: { at: Point; radius: number }[] = [];
    for (const [id, { stop, keys }] of wanted) {
      const name = stop.name.trim();
      const { build, radius } = stop.isIdea
        ? { build: (kit: Kit) => kit.block(0, 0, 0, 1.25, 2.3 + (hashOf(name) % 4) * 0.35, 1.25), radius: 24 }
        : buildingFor(name, stop.type);
      const roll = hashOf(name);
      const wish: Point = stop.coords && place ? place(stop.coords) : [130 + (roll % 500), 270 + (Math.floor(roll / 500) % 480)];
      let best: Point = wish;
      let nearest = Infinity;
      for (const plot of built.plots) {
        if (taken.some((other) => Math.hypot(other.at[0] - plot[0], other.at[1] - plot[1]) < other.radius + radius)) continue;
        const distance = Math.hypot(plot[0] - wish[0], plot[1] - wish[1]);
        if (distance < nearest) {
          nearest = distance;
          best = plot;
        }
      }
      taken.push({ at: best, radius });
      const kit = new Kit();
      build(kit);
      const mark = makeMark(name, best, radius, kit.build(), null, true, stop.isIdea);
      mark.on = lit.get(id) ?? 0;
      if (stop.isIdea) {
        const lines = new LineSegments(outline, edges);
        lines.scale.set(1.25, mark.height, 1.25);
        mark.mesh.add(lines);
        mark.mesh.visible = false;
      }
      mark.mesh.position.set(toX(best[0]), Math.max(1, built.groundAt(best)), toZ(best[1]));
      built.group.add(mark.mesh);
      built.extras.set(id, mark);
      for (const key of keys) built.markOf.set(key, mark);
    }

    // Make room: nothing stands on a stop's plot, and its neighbours stay low.
    built.houses.forEach((house, i) => {
      const gap = Math.min(Infinity, ...taken.map(({ at, radius }) => Math.hypot(at[0] - house.at[0], at[1] - house.at[1]) - radius));
      const gone = gap < 3 || (gap < 24 && house.topOf);
      placer.position.set(house.x, house.y, house.z);
      placer.rotation.set(0, house.turn, 0);
      placer.scale.set(gone ? 0 : house.w, gone ? 0 : gap < 24 ? Math.min(house.h, 0.95) : house.h, gone ? 0 : house.d);
      placer.updateMatrix();
      built.town.setMatrixAt(i, placer.matrix);
    });
    built.town.instanceMatrix.needsUpdate = true;
    built.trees.forEach((tree, i) => {
      const gone = taken.some(({ at, radius }) => Math.hypot(at[0] - tree.at[0], at[1] - tree.at[1]) < radius);
      placer.position.set(tree.x, tree.y, tree.z);
      placer.rotation.set(0, i, 0);
      placer.scale.set(gone ? 0 : tree.size, gone ? 0 : tree.size * 1.35, gone ? 0 : tree.size);
      placer.updateMatrix();
      built.wood.setMatrixAt(i, placer.matrix);
    });
    built.wood.instanceMatrix.needsUpdate = true;
    refreshShadows();
  };

  const cities = new Map<string, BuiltCity>();
  const cityFor = (city: ModelCity) => {
    const id = handMadeCity(city.name) ?? city.name.trim().toLowerCase();
    let built = cities.get(id);
    if (!built) {
      built = buildCity(city.name);
      if (cities.size >= CITIES_KEPT) {
        const [oldest, stale] = [...cities][0];
        scene.remove(stale.group);
        stale.group.traverse((part) => {
          if (part instanceof Mesh && part.geometry !== outline) (part.geometry as BufferGeometry).dispose();
        });
        cities.delete(oldest);
      }
    } else cities.delete(id);
    // Newest last, so the one left longest goes first.
    cities.set(id, built);
    syncStops(built, city.stops);
    return built;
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

  const dots = new InstancedMesh(new SphereGeometry(0.1, 8, 6), dotColour, 320);
  dots.frustumCulled = false;
  dots.count = 0;
  const walker = new Mesh(new SphereGeometry(0.24, 14, 10), dotColour);
  walker.visible = false;
  scene.add(dots, walker);
  let path: Vector3[] = [];
  const tipOf = (mark: Mark, into = new Vector3()) => {
    mark.mesh.getWorldPosition(into);
    into.y += mark.height * (mark.mesh.parent === checklist ? mark.mesh.scale.y : 1);
    return into;
  };
  const drawRoute = (stops: Mark[]) => {
    path = [];
    for (let i = 1; i < stops.length; i += 1) {
      if (stops[i] === stops[i - 1]) continue;
      const from = tipOf(stops[i - 1]);
      const to = tipOf(stops[i]);
      const distance = from.distanceTo(to);
      const over = from.clone().lerp(to, 0.5);
      over.y = Math.max(from.y, to.y) + 1 + distance * 0.22;
      const arc = new QuadraticBezierCurve3(from, over, to);
      const steps = Math.max(6, Math.round(distance / 0.55));
      for (let step = 1; step < steps; step += 1) path.push(arc.getPoint(step / steps));
    }
    path = path.slice(0, 320);
    dots.count = path.length;
    placer.rotation.set(0, 0, 0);
    placer.scale.set(1, 1, 1);
    path.forEach((point, i) => {
      placer.position.copy(point);
      placer.updateMatrix();
      dots.setMatrixAt(i, placer.matrix);
    });
    dots.instanceMatrix.needsUpdate = true;
    walker.visible = path.length > 0 && !calm.matches;
  };

  /* ---------- Camera ---------- */

  const now = { x: 0, y: 1, z: 0, away: 120, turn: 1.9, tilt: 0.62 };
  const goal = { ...now };
  let isFirstView = true;
  const lookAt = (x: number, y: number, z: number, reach: number, turn: number, tilt: number) => {
    // The short way round.
    let angle = turn;
    while (angle - now.turn > Math.PI) angle -= Math.PI * 2;
    while (angle - now.turn < -Math.PI) angle += Math.PI * 2;
    Object.assign(goal, { x, y, z, turn: angle, tilt, away: reach / (HALF_VIEW * Math.min(1, camera.aspect || 1)) });
    if (isFirstView || calm.matches) {
      Object.assign(now, goal);
      isFirstView = false;
    }
  };

  /** The side from which these buildings stand clear of each other and of the town in front. */
  const clearestTurn = (built: BuiltCity, marks: Mark[], tilt: number) => {
    let best = 0;
    let bestScore = -Infinity;
    const slope = Math.tan(tilt);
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
          apart += Math.min(1, Math.max(Math.abs(spots[a].x - spots[b].x) / 6, Math.abs(spots[a].up - spots[b].up) / 2.2));
          pairs += 1;
        }
      }
      let hidden = 0;
      for (const { mesh, height } of marks) {
        const { x, y, z } = mesh.position;
        const blocks = (hx: number, hz: number, hTop: number, half: number) => {
          const toward = (hx - x) * towardX + (hz - z) * towardZ;
          const aside = Math.abs((hx - x) * towardZ - (hz - z) * towardX);
          return toward > 0.8 && toward < 16 && aside < half && hTop > y + height * 0.4 + toward * slope;
        };
        if (built.houses.some((house) => blocks(house.x, house.z, house.y + house.h, 1))) hidden += 1;
        if (built.landmarks.some(({ mark }) => mark.mesh !== mesh && blocks(mark.mesh.position.x, mark.mesh.position.z, mark.mesh.position.y + mark.height, mark.radius / 22))) hidden += 1;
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
  let picked = new Set<Mark>();
  let onShow: BuiltCity | null = null;
  let labels: Label[] = [];
  let settledFor = 0;
  let onPick: AttachOptions['onPick'] = () => {};
  let tilts = false;

  const shorten = (name: string) => {
    const plain = name.split(/ [(（]/)[0].trim();
    return plain.length > 24 ? `${plain.slice(0, 22).trimEnd()}…` : plain;
  };

  /** The room the stage's own controls take along its top, left and right. */
  const controls = { left: 0, right: 0 };
  const measureControls = () => {
    const wide = (name: string) => host?.parentElement?.querySelector<HTMLElement>(name)?.offsetWidth ?? 0;
    const [left, right] = [wide('.city-switch'), wide('.city-controls .city-button')];
    controls.left = left ? left + 22 : 0;
    controls.right = right ? right + 22 : 0;
  };

  const setLabels = (list: { mark: Mark; text: string; numbers?: string; focused: boolean; weight: number; key: string }[]) => {
    labelBox.replaceChildren();
    labels = list.map(({ mark, text, numbers, focused, weight, key }) => {
      const element = document.createElement('button');
      element.type = 'button';
      element.className = `city-label${numbers ? '' : ' is-plain'}${focused ? ' is-focused' : ''}`;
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
      return { mark, element, width: element.offsetWidth, numbered: Boolean(numbers), focused, weight };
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
    const focused = marks.find(({ key }) => key === (current as { focus: string | null }).focus)?.mark;
    if (focused) {
      const { x, y, z } = focused.mesh.position;
      lookAt(x, y + focused.height * 0.5 + 0.5, z, Math.max(5.2, focused.height * 1.02), focused.from ?? clearestTurn(built, [focused], 0.46), 0.46);
      return;
    }
    const chosen = [...picked];
    if (current.whole || !chosen.length) {
      const { view } = built.plan;
      // A narrow screen comes in closer, onto the middle of the city.
      lookAt(view.x, 0, view.z, camera.aspect < 1.15 ? view.reach - 1.5 : view.reach, view.turn, view.tilt);
      return;
    }
    const xs = chosen.map(({ mesh }) => mesh.position.x);
    const zs = chosen.map(({ mesh }) => mesh.position.z);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2;
    const z = (Math.min(...zs) + Math.max(...zs)) / 2;
    const reach = Math.max(...chosen.map(({ mesh }) => Math.hypot(mesh.position.x - x, mesh.position.z - z))) + 5.4;
    lookAt(x, 2.6, z, reach, chosen.length === 1 && chosen[0].from !== null ? chosen[0].from : clearestTurn(built, chosen, 0.62), 0.62);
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
      marks = next.marks.flatMap(({ key, no }) => {
        const mark = built.markOf.get(key);
        return mark ? [{ key, mark, no }] : [];
      });
      picked = new Set(marks.map(({ mark }) => mark));
      for (const mark of built.extras.values()) if (!mark.colour) mark.mesh.visible = picked.has(mark);
    } else {
      onShow = null;
      marks = [];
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
      setLabels([...byMark].map(([mark, entries]) => ({
        key: entries.find(({ key }) => key === next.focus)?.key ?? entries[0].key,
        mark,
        text: mark.shared ? shorten(next.city.stops.find(({ key }) => key === entries[0].key)?.name ?? mark.name) : mark.name,
        numbers: entries[0].no === undefined ? undefined : entries.map(({ no }) => no).join(', '),
        focused: entries.some(({ key }) => key === next.focus),
        weight: mark.shared ? 0 : mark.height,
      })));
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
      const kept = Math.max(label.width / 2 + 6, Math.min(width - label.width / 2 - 6, x));
      const isTaken = (at: number, size: number, up: number) =>
        up < 4
        || (up < TOP_CONTROLS && (at - size / 2 < controls.left || (controls.right > 0 && at + size / 2 > width - controls.right)))
        || used.some(([ux, uy, usize]) => Math.abs(ux - at) < (usize + size) / 2 + 5 && Math.abs(uy - up) < 34);
      const findRoom = (size: number, at: number) => (numbered || current?.kind === 'budget' ? [0, 36, 72] : [0]).find((lift) => !isTaken(at, size, y - lift));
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
    camera.updateProjectionMatrix();
    if (Math.abs(before - camera.aspect) > 0.01) frameScene();
    measureControls();
    settledFor = 0;
  };

  let isInView = true;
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
      const to = picked.has(mark) ? 1 : 0;
      if (Math.abs(to - mark.on) > 0.004) moving = true;
      mark.on += (to - mark.on) * fade;
    }
    const isGrowing = current?.kind === 'budget' ? growTowers(1 - Math.exp(-elapsed * 6)) : current?.kind === 'checklist' ? growPlots(1 - Math.exp(-elapsed * 6)) : false;
    if (isGrowing) {
      moving = true;
      refreshShadows();
    }
    settledFor = moving ? 0 : settledFor + 1;
    if (!calm.matches) {
      onShow?.motion?.(time / 1000);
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
    goal.away = Math.max(22, Math.min(190, goal.away * factor));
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
  const fingers = new Map<number, [number, number]>();
  let travelled = 0;
  let spread = 0;
  let between: [number, number] = [0, 0];
  canvas.addEventListener('pointerdown', (event) => {
    fingers.set(event.pointerId, [event.clientX, event.clientY]);
    canvas.setPointerCapture(event.pointerId);
    if (fingers.size === 1) travelled = 0;
    spread = 0;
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
      goal.x = Math.max(-20, Math.min(20, goal.x - mx * cos - my * sin));
      goal.z = Math.max(-20, Math.min(20, goal.z + mx * sin - my * cos));
      now.x = goal.x;
      now.z = goal.z;
    }
    spread = distance;
    between = centre;
  });
  const pickAt = (x: number, y: number) => {
    const { left, top: above, width, height } = canvas.getBoundingClientRect();
    const isChecklist = current?.kind === 'checklist';
    const list: { key: string; mark: Mark }[] = isChecklist ? plots : current?.kind === 'budget' ? towers : marks;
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
    if (event.type === 'pointerup' && wasOne && travelled < 8) pickAt(event.clientX, event.clientY);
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
      onPick = options.onPick;
      tilts = options.tilts;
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
  };
};

let engine: CityEngine | null = null;

/** The one model of the app: every page borrows it, so it is built once and glides from page to page. */
export const cityEngine = (): CityEngine => {
  engine ??= createEngine();
  return engine;
};
