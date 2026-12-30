import { BANK, type Land, type Spot } from './land';

/** The piece of ground a model stands on: a rectangle, turned the way the model is. */
export interface Site {
  at: Spot;
  turn: number;
  wide: number;
  deep: number;
  /** Its middle, seen from the model's own. */
  mid: Spot;
}

/** Where a spot is on a site, from its middle, along the model's own sides. */
const within = ({ at, turn, mid }: Site, x: number, z: number): Spot => {
  const [dx, dz, cos, sin] = [x - at[0], z - at[1], Math.cos(turn), Math.sin(turn)];
  return [dx * cos - dz * sin - mid[0], dx * sin + dz * cos - mid[1]];
};
const outOf = ({ at, turn, mid }: Site, x: number, z: number): Spot => {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return [at[0] + (x + mid[0]) * cos + (z + mid[1]) * sin, at[1] - (x + mid[0]) * sin + (z + mid[1]) * cos];
};
/** How far a spot lies outside a site; nothing when it is on it. */
export const offSite = (site: Site, x: number, z: number): number => {
  const [px, pz] = within(site, x, z);
  return Math.hypot(Math.max(0, Math.abs(px) - site.wide / 2), Math.max(0, Math.abs(pz) - site.deep / 2));
};
/** From its middle to its corners. */
export const reachOfSite = ({ wide, deep, mid }: Site) => Math.hypot(wide / 2 + Math.abs(mid[0]), deep / 2 + Math.abs(mid[1]));

/** How deep two plots lie in each other; nothing when they are apart. */
export const overlap = (a: Site, b: Site): number => {
  if (Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]) > reachOfSite(a) + reachOfSite(b)) return 0;
  const [ca, cb] = [outOf(a, 0, 0), outOf(b, 0, 0)];
  let least = Infinity;
  for (const angle of [a.turn, a.turn + Math.PI / 2, b.turn, b.turn + Math.PI / 2]) {
    const [ux, uz] = [Math.cos(angle), -Math.sin(angle)];
    const half = ({ turn, wide, deep }: Site) => (Math.abs(Math.cos(turn) * ux - Math.sin(turn) * uz) * wide + Math.abs(Math.sin(turn) * ux + Math.cos(turn) * uz) * deep) / 2;
    const depth = half(a) + half(b) - Math.abs((ca[0] - cb[0]) * ux + (ca[1] - cb[1]) * uz);
    if (depth <= 0) return 0;
    least = Math.min(least, depth);
  }
  return least;
};

/** Spots spread over a site, edges included, each with how far it is to the front: 0 at the back, 1 at the front. */
export const spotsOn = (site: Site, share = 0.97, cells = 9): { x: number; z: number; front: number }[] =>
  Array.from({ length: cells * cells }, (_, i) => {
    const [across, front] = [(i % cells) / (cells - 1), Math.floor(i / cells) / (cells - 1)];
    const [x, z] = outOf(site, (across - 0.5) * site.wide * share, (front - 0.5) * site.deep * share);
    return { x, z, front };
  });

export interface Wish {
  spot: Spot;
  /** The ways it may face, the one it likes best first. */
  turns: number[];
  /** Its ground at a scale of 1. */
  wide: number;
  deep: number;
  mid: Spot;
  /** The scale it would like, and the least it can do with. */
  scale: number;
  least: number;
  /** How much of it, from the front, is water of its own: nothing for a house, all of it for an island. */
  sea?: number;
  /** The only places it can stand: along a railway, say. */
  only?: { at: Spot; turn: number }[];
  /** How much it minds being turned another way. */
  stiff?: number;
}
export interface Placed { site: Site; scale: number; /** The share of it that is over water, or on land where it should be water. */ amiss: number; wet: number; /** How deep it lies in a neighbour's plot. */ crowd: number }

/**
 * Finds firm ground for a model. The landmarks are drawn far larger than life,
 * so at its true spot by a river one would hang over the water. It moves as
 * little as it can, and gets a little smaller, until all of it stands on land
 * and clear of its neighbours; a pier or a beach looks for the water instead.
 */
export const settle = (land: Land, wish: Wish, others: Site[]): Placed => {
  const { spot, turns, wide, deep, mid, scale, least, sea = 0, stiff = 0.004 } = wish;
  let best: (Placed & { cost: number }) | null = null;
  for (const share of [1, 0.88, 0.77, 0.67, 0.58, 0.5]) {
    const size = scale * share;
    if (share < 1 && size < least) break;
    const half = (Math.min(wide, deep) * size) / 2;
    const near = others.filter((other) => Math.hypot(other.at[0] - spot[0], other.at[1] - spot[1]) < reachOfSite(other) + half * 4 + 1);
    const tries = wish.only ?? Array.from({ length: 1 + 13 * 18 }, (_, i) => {
      const ring = Math.ceil(i / 18);
      const [angle, away] = [((i % 18) / 18) * Math.PI * 2 + ring * 0.17, ring * half * 0.16];
      return { at: [spot[0] + Math.cos(angle) * away, spot[1] + Math.sin(angle) * away] as Spot, turn: NaN };
    });
    for (const { at, turn: set } of tries) {
      const away = Math.hypot(at[0] - spot[0], at[1] - spot[1]) / half;
      const price = away * 0.3 + away * away * 0.2 + (1 - share) * 1.1;
      if (best && price >= best.cost) continue;
      for (const [i, turn] of (Number.isNaN(set) ? turns : [set]).entries()) {
        const site: Site = { at, turn, wide: wide * size, deep: deep * size, mid: [mid[0] * size, mid[1] * size] };
        let [cost, amiss, wet, low, high, crowd] = [price + i * stiff, 0, 0, Infinity, -Infinity, 0];
        for (const other of near) {
          const depth = overlap(site, other);
          crowd = Math.max(crowd, depth);
          if (depth > 0.02) cost += 0.5 + depth * 5;
        }
        if (best && cost >= best.cost) continue;
        const spots = spotsOn(site);
        for (const { x, z, front } of spots) {
          const isWet = land.isWet(x, z);
          if (isWet) wet += 1;
          if (isWet !== 1 - front < sea - 0.02 || !land.isOn(x, z, 0.12)) amiss += 1;
          const y = land.heightAt(x, z);
          low = Math.min(low, y);
          high = Math.max(high, y);
        }
        amiss /= spots.length;
        // An island may as well have a little shore; a house has nothing to look for in the water.
        cost += amiss * (sea >= 1 ? 1.6 : sea ? 3 : 7) + (high - low) * 0.12;
        if (!best || cost < best.cost) best = { site, scale: size, amiss, wet: wet / spots.length, crowd, cost };
      }
    }
  }
  return best as Placed;
};

/** What the ground under a model is made level at, and how high the model itself stands. */
export interface Footing { level: number; ground: number; atWater: boolean }

/** The level a model stands at: in the middle of a slope, or down at the water with its own sea just under the real one. */
export const footingOf = (land: Land, { site, scale, wet }: Placed, sea: number): Footing => {
  const spots = spotsOn(site);
  const waters = spots.filter(({ x, z }) => land.isWet(x, z)).map(({ x, z }) => land.waterAt(x, z));
  if (sea && wet > 0.08) {
    const level = waters.reduce((sum, y) => sum + y, 0) / waters.length - 0.022 * scale - 0.003;
    return { level, ground: level - 0.012, atWater: true };
  }
  const heights = spots.map(({ x, z }) => land.heightAt(x, z)).sort((a, b) => a - b);
  const level = Math.max(heights[Math.floor(heights.length * 0.55)], waters.length ? Math.max(...waters) + BANK * 0.8 : -Infinity);
  return { level: level + 0.004, ground: level, atWater: false };
};

/** Whether a building's outline and a site share any ground, this far around the site. */
export const isOnSite = (outline: Spot[], site: Site, room = 0.03): boolean => {
  if (outline.some(([x, z]) => offSite(site, x, z) < room)) return true;
  // A large building can have its corners all around and still stand on it.
  return spotsOn(site).some(({ x, z }) => {
    let isIn = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i, i += 1) {
      const [[ax, az], [bx, bz]] = [outline[i], outline[j]];
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) isIn = !isIn;
    }
    return isIn;
  });
};

/** A line as sites of its own, so that nothing is put in its way. */
export const sitesAlong = (line: Spot[], room: number): Site[] =>
  line.slice(1).map(([bx, bz], i) => {
    const [ax, az] = line[i];
    return { at: [(ax + bx) / 2, (az + bz) / 2], turn: Math.atan2(az - bz, bx - ax), wide: Math.hypot(bx - ax, bz - az), deep: room, mid: [0, 0] };
  });
