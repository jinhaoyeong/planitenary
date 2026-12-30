import { BufferGeometry } from 'three';
import { Kit, STUFF, type Builder, type P3 } from './kit';
import type { OwnShape } from '../../lib/askMap';
import { MODELS, type ModelName, type ModelPlan } from './models';
import { ownBuilding } from './models/own';
import type { Region } from './models/regions';

/** A model made into a shape once and shared by all that look the same. */
export interface ModelShape {
  geometry: BufferGeometry;
  /** The same without the water at its foot, for where there is real water. */
  dry?: BufferGeometry;
  wheel?: { at: P3; geometry: BufferGeometry };
  /** From its middle to its furthest side, along x or z. */
  half: number;
  /** The ground it takes: narrower than its roofs and wings. */
  foot: { wide: number; deep: number; mid: [x: number, z: number] };
  /** How much of that, from the front, is water of its own. */
  sea: number;
  height: number;
  /** How far it should reach on the board, against the others. */
  size: number;
  spans: boolean;
  isLow: boolean;
  /** How many buildings use it now. */
  used: number;
}

/** How many that nobody uses are kept, for going back to a city. */
const IDLE_KEPT = 30;
const shapes = new Map<string, ModelShape>();

export const shapeOf = (build: Builder) => {
  const kit = new Kit();
  build(kit);
  const geometry = kit.build();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
};

/** What of a model touches the ground. */
export const footOf = (geometry: BufferGeometry): ModelShape['foot'] => {
  const at = geometry.attributes.position;
  let [west, east, north, south] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < at.count; i += 1) {
    if (at.getY(i) > 0.12) continue;
    west = Math.min(west, at.getX(i));
    east = Math.max(east, at.getX(i));
    north = Math.min(north, at.getZ(i));
    south = Math.max(south, at.getZ(i));
  }
  return east > west ? { wide: east - west, deep: south - north, mid: [(west + east) / 2, (north + south) / 2] } : { wide: 1, deep: 1, mid: [0, 0] };
};

/** A model for a spot by the real water: its own is left out. */
export const dryOf = (shape: ModelShape): BufferGeometry => {
  if (shape.dry) return shape.dry;
  const { geometry } = shape;
  const { position, paint } = geometry.attributes;
  const order = geometry.index;
  if (!order) return geometry;
  const isWater = (i: number) => paint.getW(i) === STUFF.water && position.getY(i) < 0.058;
  const kept: number[] = [];
  for (let i = 0; i < order.count; i += 3) {
    const [a, b, c] = [order.getX(i), order.getX(i + 1), order.getX(i + 2)];
    if (!isWater(a) || !isWater(b) || !isWater(c)) kept.push(a, b, c);
  }
  const dry = new BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) dry.setAttribute(name, attribute);
  dry.setIndex(kept);
  dry.boundingBox = geometry.boundingBox;
  dry.boundingSphere = geometry.boundingSphere;
  return (shape.dry = dry);
};

/** The model of a kind of place, or a building put up from its own outline. */
export const takeShape = (what: ModelName | OwnShape, region: Region, country?: string): ModelShape => {
  const plan: ModelPlan = typeof what === 'string' ? MODELS[what] : { make: () => ownBuilding(what, region), size: 0.9 };
  const name = typeof what === 'string' ? what : `own ${what.height} ${what.ring.join()}`;
  const key = plan.isLocal || typeof what !== 'string' ? `${name} ${region} ${country ?? ''}` : name;
  let shape = shapes.get(key);
  if (shape) shapes.delete(key);
  else {
    const geometry = shapeOf(plan.make(region, country));
    const { min, max } = geometry.boundingBox as NonNullable<BufferGeometry['boundingBox']>;
    const wheel = plan.wheel && { at: plan.wheel.at, geometry: shapeOf(plan.wheel.build) };
    shape = {
      geometry, wheel, foot: footOf(geometry), sea: plan.sea ?? 0,
      half: Math.max(-min.x, max.x, -min.z, max.z),
      height: Math.max(max.y, wheel ? wheel.at[1] + (wheel.geometry.boundingBox?.max.y ?? 0) : 0),
      size: plan.size ?? 1, spans: Boolean(plan.spans), isLow: Boolean(plan.isLow), used: 0,
    };
  }
  shape.used += 1;
  // Newest last, so the one left longest goes first.
  shapes.set(key, shape);
  return shape;
};

export const leaveShape = (shape: ModelShape) => {
  shape.used -= 1;
  const idle = [...shapes].filter(([, { used }]) => used <= 0);
  for (const [key, old] of idle.slice(0, Math.max(0, idle.length - IDLE_KEPT))) {
    old.geometry.dispose();
    old.dry?.dispose();
    old.wheel?.geometry.dispose();
    shapes.delete(key);
  }
};
