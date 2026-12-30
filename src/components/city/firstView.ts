import type { Land, Spot } from './land';

/** Where a city is looked at first: its middle, and how much around it is shown. */
export interface FirstView { heart: Spot; reach: number }

const NEAREST = 7.5;
/** The place most of the others are around. */
export const middleOf = (spots: Spot[]): Spot => {
  const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
  return [middle(spots.map(([x]) => x)), middle(spots.map(([, z]) => z))];
};

/** How much of such a view is land, and how many of the places are in it. */
export const seenFrom = (land: Pick<Land, 'isOn' | 'isWet'>, { heart: [x, z], reach }: FirstView, places: Spot[]) => {
  // What is in the middle of the picture counts most.
  let dry = 0;
  let all = 0;
  for (let i = 0; i < 21; i += 1) {
    for (let j = 0; j < 21; j += 1) {
      const [dx, dz] = [i / 10 - 1, j / 10 - 1];
      if (dx * dx + dz * dz > 1) continue;
      const [px, pz] = [x + dx * reach * 0.85, z + dz * reach * 0.85];
      const share = 1.1 - Math.hypot(dx, dz);
      all += share;
      if (land.isOn(px, pz) && !land.isWet(px, pz)) dry += share;
    }
  }
  return { dry: dry / all, near: places.reduce((sum, [px, pz]) => sum + Math.max(0, 1 - (Math.hypot(px - x, pz - z) / reach) ** 2), 0) / Math.max(1, places.length) };
};

/**
 * The middle of the places, unless that is out at sea or between two groups of
 * them with nothing to look at: then the group with the most around it.
 */
export const firstView = (land: Pick<Land, 'isOn' | 'isWet' | 'side'>, places: Spot[], own: Spot[] = places): FirstView => {
  // Held in from the board's edges, so the city fills the picture.
  const hold = ({ heart: [x, z], reach }: FirstView, room = 1): FirstView => {
    const [limit, limitSouth] = [Math.max(0, land.side - reach * 0.95 * room), Math.max(0, land.side - reach * 1.25 * room)];
    return { heart: [Math.max(-limit, Math.min(limit, x)), Math.max(-limit, Math.min(limitSouth, z))], reach };
  };
  const heart = middleOf(own);
  const away = places.map(([x, z]) => Math.hypot(x - heart[0], z - heart[1])).sort((a, b) => a - b);
  const usual = hold({ heart, reach: Math.max(NEAREST, Math.min(land.side * 0.8, (away[Math.floor(away.length * 0.62)] ?? 6) + 2.6)) });
  const worth = (view: FirstView) => {
    const { dry, near } = seenFrom(land, view, places);
    // From further away more fits, but all of it is smaller.
    return Math.min(dry, 0.75) * 1.2 + near - view.reach * 0.02;
  };
  if (places.length < 3) return usual;
  // Another one has to be clearly better, and the more so the more land there is to see already.
  let best = { view: usual, sum: worth(usual) + 0.04 + Math.max(0, seenFrom(land, usual, places).dry - 0.55) * 0.25 };
  for (const [x, z] of places) {
    for (const [reach, room] of [[NEAREST, 1], [NEAREST, 0.75], [9.5, 1], [9.5, 0.75], [12, 1]]) {
      if (reach > usual.reach + 0.1) continue;
      for (const share of [0.8, 0.4]) {
        const group = places.filter(([px, pz]) => Math.hypot(px - x, pz - z) < reach * share);
        const view = hold({ heart: [group.reduce((sum, [px]) => sum + px, 0) / group.length, group.reduce((sum, [, pz]) => sum + pz, 0) / group.length], reach }, room);
        const sum = worth(view) - (1 - room) * 0.2;
        if (sum > best.sum) best = { view, sum };
      }
    }
  }
  return best.view;
};
