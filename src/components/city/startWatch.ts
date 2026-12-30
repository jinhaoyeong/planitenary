import { note, type Start } from './startNote';

/**
 * Runs beside the page while the 3D model starts. When the graphics stand
 * still the page does too, and can't write down any more what happened to it;
 * this can.
 */

/** How often it looks, and after how many looks without a word from the page the page is stuck. */
const EVERY = 500;
const MOST = 12;

let start: Start | null = null;
let missed = 0;
let isAway = false;
// Counted in looks, not by the clock: a computer that slept wasn't stuck.
setInterval(() => {
  if (!start || start.isBad || isAway) return;
  missed += 1;
  if (missed < MOST) return;
  start = { ...start, isBad: true };
  void note(start).catch(() => undefined);
}, EVERY);

self.onmessage = ({ data }: MessageEvent<Start | 'here' | 'away'>) => {
  missed = 0;
  isAway = data === 'away';
  if (typeof data !== 'string') start = data;
};
