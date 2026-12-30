import { note, RULES, type Start } from './startNote';

/**
 * Remembers that the 3D model was being started, even when the whole browser
 * goes down with it. The next time the app is opened it then shows the street
 * map and asks first, instead of taking the browser down once more. Kept on
 * this device only; the other phone never hears of it.
 */

const LIGHT_KEY = `model-light-${RULES}`;
const LEFT_KEY = 'model-start-left';
const LOCK = 'model-start';
const BEAT = 500;
/** A page that did nothing for this many milliseconds was stuck; whoever closes it then didn't simply have enough. */
const STUCK = 6000;

/** Some browsers keep nothing, or never answer: then the model starts as if nothing had happened. */
const soon = <T,>(work: Promise<T>, otherwise: T) => Promise.race([work.catch(() => otherwise), new Promise<T>((go) => { setTimeout(() => go(otherwise), 1500); })]);

const get = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const set = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* It is asked again next time. */ }
};

let running: Start | null = null;
let letGo: (() => void) | null = null;
let watch: Worker | null = null;
let [timer, lastBeat, isStuck] = [0, 0, false];
const beat = () => {
  const now = performance.now();
  if (!document.hidden && now - lastBeat > STUCK) isStuck = true;
  lastBeat = now;
  watch?.postMessage(document.hidden ? 'away' : 'here');
};
const leaves = () => {
  beat();
  if (running && !isStuck) set(LEFT_KEY, running.id);
};
// A phone also ends pages that are out of sight, and that says nothing about the model.
const hides = () => {
  lastBeat = performance.now();
  beat();
  if (running) set(LEFT_KEY, document.hidden && !isStuck ? running.id : null);
};
const stopWatching = () => {
  running = null;
  letGo?.();
  letGo = null;
  watch?.terminate();
  watch = null;
  clearInterval(timer);
  window.removeEventListener('pagehide', leaves);
  document.removeEventListener('visibilitychange', hides);
  set(LEFT_KEY, null);
};

/**
 * How badly the last starts went: 0 when all is well, 1 when one just ended,
 * which may be somebody quitting the browser, and 2 or more when it was stuck
 * or it happened again.
 */
export const failedStarts = async (): Promise<number> => {
  const last = await soon(note(), null);
  if (!last || get(LEFT_KEY) === last.id) return 0;
  // Another tab is at it right now.
  const locks = await soon(Promise.resolve(navigator.locks?.query()), undefined);
  if (!letGo && locks?.held?.some(({ name }) => name === LOCK)) return 0;
  return last.tries + (last.isBad ? 1 : 0);
};

/** Before the first thing is asked of the graphics. */
export const noteStart = async (failed: number) => {
  running = { id: `${Date.now()}-${Math.random()}`, tries: failed + 1 };
  [lastBeat, isStuck] = [performance.now(), false];
  clearInterval(timer);
  timer = window.setInterval(beat, BEAT);
  window.addEventListener('pagehide', leaves);
  document.addEventListener('visibilitychange', hides);
  if (!letGo) void navigator.locks?.request(LOCK, { ifAvailable: true }, () => new Promise<void>((go) => { letGo = go; })).catch(() => undefined);
  await soon(note(running), null);
  try {
    watch ??= new Worker(new URL('./startWatch.ts', import.meta.url), { type: 'module' });
    watch.onerror = () => { watch = null; };
    watch.postMessage(running);
  } catch { /* Then only what the page can tell itself is known. */ }
};

/** It has been drawn for a while, so it works here. */
export const noteFine = () => {
  if (!running) return;
  stopWatching();
  void soon(note(null), null);
};
/** The graphics gave up while it was starting: that is kept for the next time. */
export const noteFailed = () => {
  if (!running) return;
  const bad = { ...running, isBad: true };
  stopWatching();
  void soon(note(bad), null);
};

/** Whether this device has the lighter model, since the full one was too much for it. */
export const isLight = () => get(LIGHT_KEY) === 'true';
export const keepLight = () => set(LIGHT_KEY, 'true');
