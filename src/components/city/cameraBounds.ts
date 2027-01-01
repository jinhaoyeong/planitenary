import type { Land, Spot } from './land';

type Surface = Pick<Land, 'surfaceAt'>;
type Scene = {
  land: Surface & { side: number };
  islands: ReadonlyMap<{ at: Spot; board?: number }, { group: { visible: boolean }; land: Surface | null }>;
};

/** Include the full diameter of each visible outlying board. The gaps must
 * remain traversable, even when a drag advances by less than a pixel. */
export function panTarget(city: Scene | null, x: number, z: number, previous: { x: number; y: number; z: number }) {
  const side = city?.land.side ?? 9;
  let left = -side, right = side, top = -side, bottom = side;
  if (city) for (const [{ at: [cx, cz], board = 0 }, island] of city.islands) {
    if (!island.group.visible || !board) continue;
    left = Math.min(left, cx - board);
    right = Math.max(right, cx + board);
    top = Math.min(top, cz - board);
    bottom = Math.max(bottom, cz + board);
    if (Math.hypot(x - cx, z - cz) <= board) {
      const ground = island.land?.surfaceAt(x - cx, z - cz) ?? 0;
      // A focused landmark orbits around its middle. Keep that height on
      // the first drag or wheel tick instead of dropping to its foundation.
      const inside = Math.hypot(previous.x - cx, previous.z - cz) <= board;
      const elevated = inside && previous.y > (island.land?.surfaceAt(previous.x - cx, previous.z - cz) ?? 0);
      return { x, z, y: elevated ? Math.max(ground, previous.y) : ground };
    }
  }
  x = Math.max(left, Math.min(right, x));
  z = Math.max(top, Math.min(bottom, z));
  const y = !city ? previous.y : Math.max(Math.abs(x), Math.abs(z)) <= side ? city.land.surfaceAt(x, z) : 0;
  return { x, y, z };
}
