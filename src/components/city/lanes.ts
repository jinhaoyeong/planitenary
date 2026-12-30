import type { Way } from './land';

/** A way that trains, boats and cabins follow, as even steps: x, y, z after each other. */
export interface Lane { steps: number[]; gap: number; length: number }

const STEP = 0.2;

/** Even steps along a line of corners; nothing for one too short to go anywhere. */
export const evenly = (corners: Way): Lane | null => {
  const lengths = corners.slice(1).map(([x, , z], i) => Math.hypot(x - corners[i][0], z - corners[i][2]));
  const length = lengths.reduce((sum, part) => sum + part, 0);
  const count = Math.round(length / STEP);
  if (count < 7) return null;
  const gap = length / count;
  const steps: number[] = [];
  let piece = 0;
  let gone = 0;
  for (let step = 0; step <= count; step += 1) {
    while (piece < lengths.length - 1 && gone + lengths[piece] < step * gap) {
      gone += lengths[piece];
      piece += 1;
    }
    const t = Math.max(0, Math.min(1, (step * gap - gone) / (lengths[piece] || 1)));
    for (const axis of [0, 1, 2]) steps.push(corners[piece][axis] + (corners[piece + 1][axis] - corners[piece][axis]) * t);
  }
  return { steps, gap, length };
};
export const lanesOf = (ways: Way[]) => ways.flatMap((way) => evenly(way) ?? []);

export type Place = [x: number, y: number, z: number];
/** Writes the place this far along a lane into `to`; beyond its ends it goes straight on. */
export const placeAlong = ({ steps, gap }: Lane, at: number, to: Place): Place => {
  const last = steps.length / 3 - 1;
  const low = Math.max(0, Math.min(last - 1, Math.floor(at / gap)));
  const t = at / gap - low;
  for (const axis of [0, 1, 2]) to[axis] = steps[low * 3 + axis] + (steps[low * 3 + 3 + axis] - steps[low * 3 + axis]) * t;
  return to;
};
