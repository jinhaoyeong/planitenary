import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import type { ActivityType } from '../../data';

/* ---------- The building kit ---------- */

const box = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0).toNonIndexed();
const gable = new BufferGeometry();
gable.setAttribute('position', new Float32BufferAttribute([
  -0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 1, 0, -0.5, 0, 0.5, 0.5, 1, 0, -0.5, 1, 0,
  0.5, 0, -0.5, -0.5, 0, -0.5, -0.5, 1, 0, 0.5, 0, -0.5, -0.5, 1, 0, 0.5, 1, 0,
  0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 1, 0, -0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 1, 0,
], 3));
gable.computeVertexNormals();
const column = (top: number, bottom: number, sides: number) => {
  const round = new CylinderGeometry(top, bottom, 1, sides).translate(0, 0.5, 0);
  if (sides === 4) round.rotateY(Math.PI / 4);
  const flat = round.toNonIndexed();
  if (sides <= 8) flat.computeVertexNormals();
  return flat;
};
const hipRoof = column(0.32, 0.7071, 4);
const ball = new SphereGeometry(1, 14, 10).toNonIndexed();
const pipe = column(1, 1, 20);
const LYING = -Math.PI / 2;

/** Puts simple shapes together into one mesh. Shapes marked `lit` get windows. */
export class Kit {
  /** A pitched roof, one unit each way, with its ridge along x. */
  static readonly gable = gable;
  private points: number[] = [];
  private normals: number[] = [];
  private windows: number[] = [];

  place(shape: BufferGeometry, matrix: Matrix4, lit = false) {
    const copy = shape.clone().applyMatrix4(matrix);
    const position = copy.attributes.position.array;
    const normal = copy.attributes.normal.array;
    for (let i = 0; i < position.length; i += 1) {
      this.points.push(position[i]);
      this.normals.push(normal[i]);
    }
    for (let i = 0; i < position.length / 3; i += 1) this.windows.push(lit ? 1 : 0);
    copy.dispose();
    return this;
  }

  add(shape: BufferGeometry, x: number, y: number, z: number, w: number, h: number, d: number, lit = false, turn = 0, roll = 0) {
    return this.place(shape, new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(0, turn, roll)), new Vector3(w, h, d)), lit);
  }

  block(x: number, y: number, z: number, w: number, h: number, d: number, lit = false, turn = 0) {
    return this.add(box, x, y, z, w, h, d, lit, turn);
  }

  hip(x: number, y: number, z: number, w: number, h: number, d: number) {
    return this.add(hipRoof, x, y, z, w, h, d);
  }

  round(x: number, y: number, z: number, top: number, bottom: number, height: number, sides = 16) {
    return this.add(column(top, bottom, sides), x, y, z, 1, height, 1);
  }

  ball(x: number, y: number, z: number, w: number, h = w, d = w) {
    return this.add(ball, x, y, z, w, h, d);
  }

  /** A half-round roof along the building. */
  vault(x: number, y: number, z: number, length: number, height: number, depth: number) {
    return this.add(pipe, x - length / 2, y, z, height, length, depth, false, 0, LYING);
  }

  beam(from: Vector3, to: Vector3, thickness: number) {
    const along = to.clone().sub(from);
    const length = along.length();
    return this.place(box, new Matrix4().compose(from, new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.normalize()), new Vector3(thickness, length, thickness)));
  }

  house(x: number, z: number, w: number, h: number, d: number, turn = 0) {
    this.block(x, 0, z, w, h, d, false, turn);
    return this.add(gable, x, h, z, w + 0.14, h * 0.62, d + 0.22, false, turn);
  }

  temple(x: number, z: number, w: number, d: number, floors = 1, y = 0) {
    this.block(x, y, z, w + 0.3, 0.12, d + 0.3);
    for (let i = 0; i < floors; i += 1) {
      const share = 1 - i * 0.24;
      const at = y + 0.12 + i * 0.68;
      this.block(x, at, z, w * share * 0.86, 0.44, d * share * 0.8);
      this.hip(x, at + 0.42, z, w * share + 0.34, 0.32, d * share + 0.36);
    }
    return this;
  }

  pagoda(x: number, z: number, w: number, floors: number, height: number, y = 0) {
    for (let i = 0; i < floors; i += 1) {
      const share = 1 - i * 0.09;
      this.block(x, y + i * height, z, w * share * 0.7, height * 0.7, w * share * 0.7);
      this.hip(x, y + i * height + height * 0.62, z, w * share + 0.12, height * 0.32, w * share + 0.12);
    }
    return this.round(x, y + floors * height, z, 0.01, 0.06, 0.5, 6);
  }

  plane(x: number, y: number, z: number, size: number) {
    const parts = new Kit();
    parts.add(column(1, 1, 12), -1.2, 0.35, 0, 0.17, 2.3, 0.17, false, 0, LYING);
    parts.ball(1.1, 0.35, 0, 0.3, 0.17, 0.17).ball(-1.2, 0.35, 0, 0.34, 0.17, 0.17);
    parts.block(0, 0.3, 0, 0.5, 0.05, 2.4).block(-1.25, 0.4, 0, 0.3, 0.05, 0.9).block(-1.3, 0.38, 0, 0.34, 0.55, 0.05);
    return this.add(parts.build(), x, y, z, size, size, size, false, 0.2);
  }

  build() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.points, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('lit', new Float32BufferAttribute(this.windows, 1));
    return geometry;
  }
}

export type Builder = (kit: Kit) => unknown;

/* ---------- Buildings used in every city, by the kind of stop ---------- */

const hotel: Builder = (k) => k.block(0, 0, 0, 1.5, 0.5, 1.3, true).block(0, 0.5, 0, 1, 3.6, 0.9, true).block(0, 4.1, 0, 0.6, 0.35, 0.55);
const hotpot: Builder = (k) => k.temple(-0.1, -0.3, 1.7, 1.2, 2).round(0.55, 0, 0.95, 0.5, 0.42, 0.36, 18).round(0.55, 0.36, 0.95, 0.54, 0.5, 0.08, 18);
const airport: Builder = (k) => k.block(0, 0, 0.5, 4, 0.5, 1, true).vault(0, 0.5, 0.5, 4, 0.35, 0.62).block(0, 0, -1.2, 5, 0.05, 0.6).plane(-0.4, 0.05, -1.1, 0.8);
const station: Builder = (k) => {
  k.block(0, 0, 0, 4, 0.55, 2, true);
  for (let i = 0; i < 4; i += 1) k.vault(i - 1.5, 0.5, 0, 1, 0.42, 1.15);
  k.block(0, 0, 1.5, 5, 0.08, 0.6).block(-0.3, 0.08, 1.5, 3.6, 0.3, 0.26, true).ball(1.5, 0.23, 1.5, 0.4, 0.15, 0.13);
};
const street: Builder = (k) => {
  for (let i = 0; i < 4; i += 1) k.house((i - 1.5) * 0.8, 0.5, 0.7, 0.5 + (i % 2) * 0.14, 0.68).house((i - 1.5) * 0.8, -0.5, 0.7, 0.6 - (i % 2) * 0.12, 0.68);
};
const mall: Builder = (k) => k.block(-0.7, 0, -0.35, 0.9, 3.6, 0.9, true).block(0.5, 0, -0.35, 1.1, 1.9, 0.9, true).block(0, 0, 0.55, 2.4, 0.6, 0.8, true);
const garden: Builder = (k) => {
  k.block(0, 0, 0, 1.7, 0.12, 1.7);
  for (const x of [-0.55, 0.55]) for (const z of [-0.55, 0.55]) k.round(x, 0.12, z, 0.06, 0.06, 0.8, 6);
  k.hip(0, 0.9, 0, 1.6, 0.5, 1.6).round(0, 1.38, 0, 0.01, 0.07, 0.35, 6);
  for (let i = 0; i < 6; i += 1) k.round(Math.cos(i * 1.05 + 0.4) * 1.35, 0, Math.sin(i * 1.05 + 0.4) * 1.35, 0.01, 0.24, 0.9 + (i % 3) * 0.2, 7);
};
const museum: Builder = (k) => {
  k.block(0, 0, 0, 2.5, 0.18, 1.8).block(0, 0.18, -0.25, 2.1, 1, 1.1);
  for (let i = 0; i < 5; i += 1) k.round((i - 2) * 0.48, 0.18, 0.55, 0.07, 0.08, 1, 8);
  k.block(0, 1.18, 0.1, 2.4, 0.14, 1.6).hip(0, 1.32, 0.1, 2.3, 0.4, 1.5);
};
const monument: Builder = (k) => k.round(0, 0, 0, 0.8, 0.86, 0.16, 8).round(0, 0.16, 0, 0.26, 0.34, 2.7, 8).round(0, 2.86, 0, 0.42, 0.34, 0.44, 8).round(0, 3.3, 0, 0.05, 0.36, 0.5, 8);
const cafe: Builder = (k) => k.house(-0.2, -0.25, 1.4, 0.75, 1).round(0.55, 0, 0.75, 0.04, 0.04, 0.6, 6).round(0.55, 0.55, 0.75, 0.02, 0.45, 0.2, 10).round(-0.45, 0, 0.8, 0.04, 0.04, 0.6, 6).round(-0.45, 0.55, 0.8, 0.02, 0.45, 0.2, 10);
const club: Builder = (k) => k.block(0, 0, 0, 1.3, 2.7, 1.1, true).block(0, 2.7, 0, 1.6, 0.12, 1.4).block(0.15, 2.82, 0.1, 0.7, 0.5, 0.7, true).ball(0.15, 3.5, 0.1, 0.26);
const tower: Builder = (k) => k.block(0, 0, 0, 1.25, 2.5, 1.25, true).block(0, 2.5, 0, 0.7, 0.35, 0.7);

const BY_TYPE: Record<ActivityType, { build: Builder; radius: number }> = {
  food: { build: hotpot, radius: 26 },
  sight: { build: monument, radius: 24 },
  culture: { build: museum, radius: 30 },
  walk: { build: street, radius: 32 },
  nature: { build: garden, radius: 30 },
  travel: { build: station, radius: 46 },
  flight: { build: airport, radius: 50 },
  cafe: { build: cafe, radius: 24 },
  shop: { build: mall, radius: 28 },
  nightlife: { build: club, radius: 24 },
  other: { build: tower, radius: 22 },
};

/** The building for a stop that has no landmark of its own. */
export const buildingFor = (name: string, type: ActivityType): { build: Builder; radius: number } => {
  if (/check.?in|check.?out|hotel|hostel|airbnb|ryokan|homestay|guest\s?house/i.test(name)) return { build: hotel, radius: 24 };
  if (/hot\s?pot|chuan\s?chuan|火锅|串串/i.test(name)) return { build: hotpot, radius: 26 };
  if (/airport|\bfly\b|flight/i.test(name)) return BY_TYPE.flight;
  if (/\btemple|shrine|monastery|pagoda/i.test(name)) return { build: (k) => k.temple(0, 0, 1.9, 1.2, 2).pagoda(1.35, -0.7, 0.6, 5, 0.42), radius: 30 };
  if (/tower|lookout|observatory|skyline/i.test(name) && type === 'sight') return { build: (k) => k.block(0, 0, 0, 1.4, 0.3, 1.4).pagoda(0, 0, 1.15, 5, 0.6, 0.3), radius: 26 };
  return BY_TYPE[type] ?? BY_TYPE.other;
};

/* ---------- The landmarks of the hand-made cities ---------- */

export interface LandmarkPlan {
  /** Its id in lib/cityPlaces, which knows its name and what it stands for. */
  id: string;
  /** How it is turned, in radians against the clock, from facing south. */
  turn: number;
  radius: number;
  /** The side it looks best from, in degrees from the south. */
  from: number;
  build: Builder;
}

export const LANDMARKS: Record<'chongqing' | 'chengdu', LandmarkPlan[]> = {
  chongqing: [
    { id: 'hongya', turn: 0, radius: 30, from: 175, build: (k) => {
      for (let i = 0; i < 7; i += 1) {
        const w = 3 - i * 0.3;
        const d = 1.25 - i * 0.08;
        k.block(0, i * 0.47, i * 0.05, w, 0.36, d, true).hip(0, i * 0.47 + 0.33, i * 0.05, w + 0.34, 0.17, d + 0.34);
      }
      for (let i = -3; i < 4; i += 1) k.block(i * 0.44, -1.3, -0.5, 0.09, 1.4, 0.09);
    } },
    { id: 'raffles', turn: 0.1, radius: 36, from: 100, build: (k) => {
      k.block(-0.1, 0, 0, 1.7, 0.5, 3.9, true);
      for (let i = 0; i < 6; i += 1) k.block(0.2, 0.5, (i - 2.5) * 0.64, 0.44, i > 0 && i < 5 ? 4.5 : 3.8, 0.44, true);
      k.block(-0.62, 0.5, -1.05, 0.5, 5.9, 0.5, true).block(-0.62, 0.5, 1.05, 0.5, 5.9, 0.5, true);
      k.block(0.2, 5, 0, 0.5, 0.3, 3, true).ball(0.2, 5.15, 1.5, 0.25, 0.15, 0.3).ball(0.2, 5.15, -1.5, 0.25, 0.15, 0.3);
    } },
    { id: 'liziba', turn: -0.5, radius: 34, from: 165, build: (k) => {
      k.block(0, 0, 0, 1.7, 1.5, 1.7, true).block(0, 1.5, -0.62, 1.7, 0.7, 0.46, true).block(0, 1.5, 0.62, 1.7, 0.7, 0.46, true);
      k.block(0, 2.2, 0, 1.7, 2.6, 1.7, true).block(0.3, 4.8, 0.2, 0.8, 0.35, 0.8).block(0, 1.5, 0, 4.4, 0.14, 0.34);
      for (const x of [-2, 2]) k.block(x, -0.4, 0, 0.2, 1.9, 0.2);
    } },
    { id: 'eling', turn: 0, radius: 42, from: 160, build: (k) => k.block(0, 0, 0, 1.5, 0.2, 1.5).pagoda(0, 0, 1.25, 6, 0.58, 0.2) },
    { id: 'kuixing', turn: 0, radius: 30, from: 150, build: (k) =>
      k.block(0, 0, 0, 1.5, 4.9, 1, true).block(0.95, 0, 0.2, 0.6, 3.6, 1, true).block(-0.2, 2.3, -0.95, 0.5, 0.1, 1.1).block(-0.2, 0, -1.6, 1.2, 2.4, 0.5, true) },
    { id: 'jiefangbei', turn: 0, radius: 28, from: 80, build: (k) =>
      k.round(0, 0, 0, 0.75, 0.8, 0.14, 8).round(0, 0.14, 0, 0.24, 0.3, 2.9, 8).round(0, 3.04, 0, 0.4, 0.34, 0.5, 8).round(0, 3.54, 0, 0.1, 0.36, 0.4, 8).round(0, 3.94, 0, 0.02, 0.05, 0.5, 6) },
    { id: 'guild', turn: -0.2, radius: 32, from: 80, build: (k) =>
      k.block(0, 0, 0, 3, 0.12, 2.5).temple(0, -0.75, 1.9, 0.8, 2, 0.1).temple(-0.95, 0.45, 0.8, 1, 1, 0.1).temple(0.95, 0.45, 0.8, 1, 1, 0.1).block(0, 0.1, 1.15, 3, 0.45, 0.08) },
    { id: 'elephant', turn: -0.35, radius: 30, from: 80, build: (k) => {
      for (let i = 0; i < 4; i += 1) {
        const x = (i - 1.5) * 0.84;
        const h = 1.15 + (i % 2) * 0.35;
        k.block(x, 0, 0, 0.76, h, 0.9, true).add(gable, x, h, 0, 0.82, 0.35, 1).block(x, 0, 0.55, 0.76, 0.5, 0.12);
      }
    } },
    { id: 'cableway', turn: -0.05, radius: 26, from: 75, build: (k) => {
      k.block(0, 0, 0, 1.5, 1.3, 1.1, true).block(0, 1.3, 0, 1.7, 0.14, 1.3).block(0.7, 0, 0, 0.24, 2.9, 0.24);
    } },
    { id: 'shibati', turn: 0.25, radius: 28, from: 40, build: (k) => {
      for (let i = 0; i < 9; i += 1) k.block(0, 0, 1.2 - i * 0.27, 1, 0.16 + i * 0.15, 0.28);
      for (let i = 0; i < 3; i += 1) k.house(-0.95, 0.95 - i * 0.85, 0.7, 0.5 + i * 0.34, 0.7).house(0.95, 0.95 - i * 0.85, 0.7, 0.5 + i * 0.34, 0.7);
    } },
    { id: 'ciqikou', turn: -0.35, radius: 38, from: 60, build: (k) => {
      for (let i = 0; i < 5; i += 1) k.house((i - 2) * 0.78, 0.55, 0.68, 0.5 + (i % 2) * 0.15, 0.7).house((i - 2) * 0.78, -0.55, 0.68, 0.6 - (i % 2) * 0.12, 0.7);
      k.pagoda(1.9, -1.35, 0.8, 4, 0.44);
    } },
    { id: 'graffiti', turn: 0.1, radius: 34, from: 20, build: (k) => {
      for (let i = 0; i < 5; i += 1) k.block((i - 2) * 0.8, 0, (i % 2) * 0.3, 0.68, 1.2 + ((i * 7) % 4) * 0.35, 0.8, true).block((i - 2) * 0.8, 0.5, (i % 2) * 0.3 + 0.42, 0.5, 0.4, 0.05);
    } },
    { id: 'teahouse', turn: -0.1, radius: 28, from: 20, build: (k) => k.house(0, 0, 2.1, 0.6, 1.2).house(1.2, 0.8, 0.8, 0.45, 0.8).round(-0.6, 1.1, -0.2, 0.08, 0.08, 0.5, 6) },
    { id: 'nanshan', turn: 0, radius: 40, from: 30, build: (k) => {
      k.temple(0, 0, 1.4, 1.1, 3);
      for (let i = 0; i < 5; i += 1) k.temple(Math.cos(i * 1.256 + 0.4) * 1.75, Math.sin(i * 1.256 + 0.4) * 1.5, 0.62, 0.52, 1, -0.4);
    } },
    { id: 'longmenhao', turn: 0.9, radius: 34, from: 95, build: (k) => {
      for (let i = 0; i < 4; i += 1) k.house((i - 1.5) * 0.86, -0.45, 0.76, 0.8, 0.72).house((i - 1.5) * 0.86, 0.55, 0.76, 0.55, 0.72);
    } },
    { id: 'airport-cq', turn: 0.15, radius: 52, from: 160, build: airport },
  ],
  chengdu: [
    { id: 'taikoo', turn: 0, radius: 40, from: 30, build: (k) => {
      k.block(-1, 0, -0.9, 0.9, 5, 0.9, true).block(0.2, 0, -0.9, 0.9, 4.3, 0.9, true).block(-0.4, 0, -0.9, 2.5, 1, 1.2, true);
      for (let i = 0; i < 3; i += 1) for (let j = 0; j < 2; j += 1) k.house((i - 1) * 0.95, 0.35 + j * 0.8, 0.8, 0.42, 0.55);
      k.ball(1, 1.08, -0.55, 0.3, 0.26, 0.24).ball(1.12, 1.4, -0.4, 0.2).ball(1, 1.56, -0.42, 0.07).ball(1.25, 1.56, -0.38, 0.07);
    } },
    { id: 'panda', turn: -0.3, radius: 46, from: -15, build: (k) => {
      const arch = new TorusGeometry(1, 0.17, 8, 26, Math.PI).toNonIndexed();
      k.add(arch, -0.7, 0, 0, 1, 1.25, 2.4).add(arch, 0.55, 0, 0, 0.8, 1, 2.4);
      k.ball(0.2, 1.5, 0, 0.34).ball(-0.1, 1.8, 0, 0.13).ball(0.5, 1.8, 0, 0.13);
      for (let i = 0; i < 16; i += 1) k.round(-2.3 + (i % 4) * 0.24, 0, -0.8 + Math.floor(i / 4) * 0.34, 0.03, 0.045, 1.5 + ((i * 5) % 3) * 0.3, 5);
    } },
    { id: 'wenshu', turn: 0, radius: 34, from: -5, build: (k) => k.temple(0, 1.1, 1.3, 0.6, 1).temple(0, 0.15, 1.6, 0.75, 2).temple(0, -1, 1.8, 0.8, 2).pagoda(1.45, 0.7, 0.62, 8, 0.36) },
    { id: 'dufu', turn: 0.2, radius: 44, from: -30, build: (k) => {
      k.block(0, 0, 0, 1.9, 0.6, 1.1).hip(0, 0.52, 0, 2.5, 0.85, 1.7).block(1.7, 0, 0.5, 0.8, 0.45, 0.7).hip(1.7, 0.4, 0.5, 1.2, 0.55, 1.1);
      for (let i = 0; i < 9; i += 1) k.block(-1.3 + i * 0.34, 0, 1.3, 0.05, 0.34, 0.05);
      k.block(0.05, 0.2, 1.3, 2.8, 0.05, 0.04);
    } },
    { id: 'wuhou', turn: -0.1, radius: 32, from: -20, build: (k) =>
      k.temple(-0.4, 0.6, 1.5, 0.7, 1).temple(-0.4, -0.5, 1.8, 0.8, 2).round(1.35, 0, -0.2, 0.75, 0.78, 0.18, 24).ball(1.35, 0.15, -0.2, 0.68, 0.6, 0.68) },
    { id: 'jinli', turn: 0.15, radius: 30, from: -20, build: (k) => {
      k.block(-0.55, 0, 1.4, 0.12, 1.1, 0.12).block(0.55, 0, 1.4, 0.12, 1.1, 0.12).hip(0, 1, 1.4, 1.7, 0.3, 0.5);
      for (let i = 0; i < 4; i += 1) k.house(-0.75, 0.75 - i * 0.66, 0.6, 0.55, 0.56, Math.PI / 2).house(0.75, 0.75 - i * 0.66, 0.6, 0.55, 0.56, Math.PI / 2);
    } },
    { id: 'opera', turn: 0, radius: 32, from: -25, build: (k) => k.temple(0, -0.2, 2.2, 1.4, 3).block(0, 0, 1, 1.6, 0.25, 0.6) },
    { id: 'park', turn: 0, radius: 34, from: -20, build: (k) =>
      k.block(0, 0, 0, 0.9, 0.2, 0.9).block(0, 0.2, 0, 0.5, 0.5, 0.5).round(0, 0.7, 0, 0.12, 0.24, 2.7, 4).temple(-1.2, 0.7, 1, 0.6, 1).round(1.1, 0, 0.8, 0.7, 0.7, 0.05, 24) },
    { id: 'kuanzhai', turn: 0.05, radius: 28, from: -15, build: (k) => {
      for (let i = 0; i < 3; i += 1) k.house(-0.65, (i - 1) * 0.82, 1.1, 0.46, 0.5).house(0.65, (i - 1) * 0.82, 1.1, 0.46, 0.5);
    } },
    { id: 'yulin', turn: 0, radius: 32, from: -10, build: (k) => {
      for (let i = 0; i < 4; i += 1) k.block((i - 1.5) * 0.82, 0, -0.6, 0.7, 1.1 + (i % 3) * 0.4, 0.75, true).block((i - 1.5) * 0.82, 0, 0.65, 0.7, 0.8 + ((i + 1) % 3) * 0.35, 0.75, true);
    } },
    { id: 'leshan', turn: 0.35, radius: 62, from: 30, build: (k) => {
      for (let i = 0; i < 7; i += 1) k.block((i - 3) * 0.72, 0, -0.7 + Math.abs(i - 3) * 0.12, 0.8, 3.7 - Math.abs(i - 3) * 0.3 + (i % 2) * 0.2, 1.3);
      k.block(0, 0, 0.45, 1.5, 0.9, 0.9).block(-0.42, 0, 0.95, 0.46, 1.1, 0.35).block(0.42, 0, 0.95, 0.46, 1.1, 0.35);
      k.round(0, 0.9, 0.22, 0.5, 0.68, 1.4, 14).ball(0, 2.75, 0.25, 0.46, 0.56, 0.46).ball(0, 3.25, 0.2, 0.22);
    } },
    { id: 'sanxingdui', turn: 0.4, radius: 52, from: 20, build: (k) =>
      k.round(-1, 0, 0, 0.85, 1.25, 1.15, 30).round(0.7, 0, 0.2, 0.6, 0.95, 0.8, 30).round(1.95, 0, 0.5, 0.4, 0.65, 0.5, 30).block(0.4, 0, 1.2, 3.6, 0.14, 0.5) },
    { id: 'airport-cd', turn: -0.25, radius: 54, from: 40, build: airport },
    { id: 'station-cd', turn: 0.2, radius: 46, from: 30, build: station },
  ],
};
