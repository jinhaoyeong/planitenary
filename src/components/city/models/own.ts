import type { OwnShape } from '../../../lib/askMap';
import { rect, vec, type Builder, type P2 } from '../kit';
import { people, plot } from './parts';
import { REGIONS, type Region } from './regions';

/** A building the app has no model of, put up from its real outline and height on the map. */

const areaOf = (outline: P2[]) => outline.reduce((sum, [x, z], i) => { const [nx, nz] = outline[(i + 1) % outline.length]; return sum + x * nz - nx * z; }, 0) / 2;
/** Every side of an outline moved out, or in when `by` is below nothing. */
const grown = (outline: P2[], by: number): P2[] => outline.map((spot, i) => {
  const [before, after] = [outline[(i + outline.length - 1) % outline.length], outline[(i + 1) % outline.length]];
  const side = ([ax, az]: P2, [bx, bz]: P2): P2 => { const long = Math.hypot(bx - ax, bz - az) || 1; return [(bz - az) / long, -(bx - ax) / long]; };
  const [a, b] = [side(before, spot), side(spot, after)];
  const along = Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]);
  return [spot[0] + ((a[0] + b[0]) / along) * by, spot[1] + ((a[1] + b[1]) / along) * by];
});
/** The corners round the outside of a set of spots. */
const hullOf = (spots: P2[]): P2[] => {
  const sorted = [...spots].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: P2[]) => { const out: P2[] = []; for (const spot of list) { while (out.length > 1 && (out[out.length - 1][0] - out[out.length - 2][0]) * (spot[1] - out[out.length - 2][1]) - (out[out.length - 1][1] - out[out.length - 2][1]) * (spot[0] - out[out.length - 2][0]) <= 0) out.pop(); out.push(spot); } return out.slice(0, -1); };
  return [...half(sorted), ...half([...sorted].reverse())];
};

export const ownBuilding = ({ ring, height }: OwnShape, region: Region): Builder => (k) => {
  const { paving, tree: plant, houses } = REGIONS[region];
  const metres: P2[] = [];
  for (let i = 0; i < ring.length; i += 2) if (!i || Math.hypot(ring[i] - ring[i - 2], ring[i + 1] - ring[i - 1]) > 0.4) metres.push([ring[i], ring[i + 1]]);
  if (areaOf(metres) < 0) metres.reverse();
  const reach = Math.max(...metres.map(([x, z]) => Math.max(Math.abs(x), Math.abs(z))));
  const scale = 1.3 / reach;
  const outline = metres.map(([x, z]): P2 => [x * scale, z * scale]);
  // Low wide halls and tall thin towers alike stay within what fits among the others.
  const tall = Math.max(0.55, Math.min(3.1, (height || Math.min(26, 9 + reach * 0.12)) * scale));
  /** From here up it is an office or a block of flats: glass, with a white edge at every few floors. */
  const isHighRise = height >= 48;
  const wall = isHighRise ? '#8fb0c2' : houses[0].wall;
  plot(k, grown(hullOf(outline), 0.36), paving, 0.05, 'stone');
  k.use('stone', '#cfc6b8').stack([[grown(outline, 0.03), 0.05], [grown(outline, 0.03), 0.13]]);
  k.use(isHighRise ? 'glass' : 'windows', wall).stack([[outline, 0.13], [outline, tall]]);
  if (isHighRise) {
    const bands = Math.max(3, Math.round(tall / 0.2));
    k.use('plain', '#f3f0ea');
    for (let i = 1; i < bands; i += 1) { const y = 0.13 + ((tall - 0.13) * i) / bands; k.stack([[grown(outline, 0.018), y - 0.011], [grown(outline, 0.018), y + 0.011]]); }
    k.use('metal', '#dfe4e6');
    outline.forEach(([x, z], i) => { const [px, pz] = outline[(i + outline.length - 1) % outline.length]; if (Math.hypot(x - px, z - pz) > 0.12) k.beam(vec(x, 0.13, z), vec(x, tall + 0.05, z), 0.017); });
  }
  k.use('plain', '#f6f1e6').stack([[grown(outline, 0.045), tall], [grown(outline, 0.045), tall + 0.06]]);
  if (tall > 1 && !isHighRise) k.stack([[grown(outline, 0.02), 0.42], [grown(outline, 0.02), 0.455]]);
  k.use('plain', '#d9d2c6').stack([[grown(outline, -0.05), tall + 0.05], [grown(outline, -0.05), tall + 0.064]]);
  // The door is in its longest wall that looks south; the machines stand in the middle of its roof.
  const walls = outline.map((a, i) => { const b = outline[(i + 1) % outline.length]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]); return { mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as P2, out: [(b[1] - a[1]) / (long || 1), -(b[0] - a[0]) / (long || 1)] as P2, long }; });
  const front = walls.reduce((best, side) => (side.long * (1.4 + side.out[1]) > best.long * (1.4 + best.out[1]) ? side : best));
  k.at(front.mid[0], 0.05, front.mid[1], Math.atan2(front.out[0], front.out[1]), 1, (door) => {
    const wide = Math.min(0.5, front.long * 0.4);
    door.use('glass', '#5f7f8f').block(0, 0, 0.02, wide, 0.25, 0.03).use('lamp', '#ffdf9e').block(0, 0.02, 0.03, wide * 0.4, 0.2, 0.025).use('plain', '#c8335a').block(0, 0.27, 0.12, wide * 1.15, 0.03, 0.22).use('stone', '#ece4d6').block(0, 0, 0.16, wide * 1.2, 0.03, 0.2);
    people(door, 5, 0, 0.24, Math.max(0.5, front.long * 0.7), 0.12, 0);
  });
  if (Math.abs(areaOf(outline)) > 0.5) k.use('metal', '#a5abaf').at(0, tall + 0.06, 0, Math.atan2(front.out[0], front.out[1]), 1, (roof) => roof.stack([[rect(0.22, 0.14), 0], [rect(0.22, 0.14), 0.08]], 0.12, 0).stack([[rect(0.12, 0.12), 0], [rect(0.12, 0.12), 0.11]], -0.14, 0.04));
  const yard = grown(hullOf(outline), 0.24);
  yard.forEach(([x, z], i) => { if (Math.hypot(x - front.mid[0], z - front.mid[1]) > 0.5 && (i === 0 || Math.hypot(x - yard[i - 1][0], z - yard[i - 1][1]) > 0.35)) plant(k, x, z, 0.45, 0.04); });
};
