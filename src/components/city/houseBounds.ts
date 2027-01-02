import type { Spot } from './land';
import type { House, Town } from './town';

// A shared index for planting and camera clearance. Each cell includes
// neighbouring buildings up to the radius of the widest island tree.
const PADDING = 0.26;
const byPlace = new WeakMap<Town, Map<number, House[]>>();
const cell = (at: number) => Math.floor(at / 0.5);
const key = (i: number, j: number) => i * 4096 + j;
const empty: House[] = [];

export function housesNear(town: Town, x: number, z: number) {
  let cells = byPlace.get(town);
  if (!cells) {
    cells = new Map();
    byPlace.set(town, cells);
    for (const house of town.houses) {
      const reach = house.reach + PADDING;
      for (let i = cell(house.x - reach); i <= cell(house.x + reach); i++) {
        for (let j = cell(house.z - reach); j <= cell(house.z + reach); j++) {
          const id = key(i, j);
          const there = cells.get(id);
          if (there) there.push(house);
          else cells.set(id, [house]);
        }
      }
    }
  }
  return cells.get(key(cell(x), cell(z))) ?? empty;
}

// Negative inside, positive outside. Projecting onto each actual edge also
// catches narrow wings, corners and diagonal walls between samples.
function distanceToWall(outline: Spot[], x: number, z: number) {
  let inside = false;
  let nearest = Infinity;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [ax, az] = outline[i], [bx, bz] = outline[j];
    const dx = bx - ax, dz = bz - az;
    if ((az > z) !== (bz > z) && x < ax + (z - az) * dx / dz) inside = !inside;
    const along = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1);
    const t = Math.max(0, Math.min(1, along));
    nearest = Math.min(nearest, (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2);
  }
  return (inside ? -1 : 1) * Math.sqrt(nearest);
}

/** How much of a crown fits at the given spot. Keep saplings in small gaps,
 * but leave out a tree if it would be less than half its intended height. */
export function treeFit(town: Town, x: number, z: number, radius: number) {
  let room = radius;
  const candidates = radius + 0.02 <= PADDING ? housesNear(town, x, z) : town.houses;
  for (const house of candidates) {
    const margin = house.roof === 'flat' ? 0.004 : house.roof === 'temple' ? 0.02 : 0.014;
    if ((x - house.x) ** 2 + (z - house.z) ** 2 > (house.reach + room + margin) ** 2) continue;
    let distance = distanceToWall(house.outline, x, z);
    if (distance < 0 && house.courtyards) {
      for (const yard of house.courtyards) distance = Math.max(distance, -distanceToWall(yard, x, z));
    }
    room = Math.min(room, distance - margin);
    if (room < radius * 0.5) return 0;
  }
  return room / radius;
}
