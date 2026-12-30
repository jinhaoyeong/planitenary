import type { Signal } from './streets';

/** How long each of the two roads has green; then amber, and then a moment in which nobody goes. */
const GREEN = [6.6, 5];
const AMBER = 1.1;
const CLEAR = 1.3;
const ROUND = GREEN[0] + GREEN[1] + (AMBER + CLEAR) * 2;

export type Light = 'red' | 'amber' | 'green';

/** What a signal shows one of its two roads, and for how much longer. */
export const lightAt = ({ offset }: Signal, turn: 0 | 1, seconds: number): { light: Light; left: number } => {
  const now = (((seconds - offset) % ROUND) + ROUND) % ROUND;
  const from = turn ? GREEN[0] + AMBER + CLEAR : 0;
  const own = (now - from + ROUND) % ROUND;
  if (own < GREEN[turn]) return { light: 'green', left: GREEN[turn] - own };
  if (own < GREEN[turn] + AMBER) return { light: 'amber', left: GREEN[turn] + AMBER - own };
  return { light: 'red', left: ROUND - own };
};
