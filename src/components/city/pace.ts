import type { Quality } from './finish';

/**
 * How much of the picture is drawn on a device that cannot keep up. Less is
 * only tried, and kept only if it makes the picture move better: a phone that
 * saves power draws 30 times a second whatever it has to do, and one that is
 * short of something else than dots gains nothing by a blurred city. Once
 * there is room again the dots come back, and whatever stands still is sharp.
 */

/** Everything first; less of the finish, then fewer dots: a share of those the screen has. */
export const LEVELS: { quality: Quality; share: number }[] = [
  { quality: 2, share: 1 },
  { quality: 1, share: 1 },
  { quality: 1, share: 0.75 },
  { quality: 0, share: 0.64 },
  { quality: 0, share: 0.5 },
];

/** Frames that are looked at together, and how long one may take in seconds. */
const WINDOW = 40;
const SLOW = 0.028;
const EASY = 0.0195;
/** Standing still it is drawn half as often, so every frame may take longer. */
const SLOW_AT_REST = 0.043;
/** With less to draw a frame has to be this much quicker, or it was no use. */
const USE = 0.88;

/** Adds up how long frames take. The first ones at another size take longer, and are left out. */
const makeMeter = () => {
  let [frames, spent, skip] = [0, 0, 0];
  const start = (wait: number) => { [frames, spent, skip] = [0, 0, wait]; };
  return {
    start,
    /** The usual length of a frame, once enough of them have gone by. */
    add(seconds: number) {
      if (skip > 0) { skip -= 1; return null; }
      frames += 1;
      spent += seconds;
      if (frames < WINDOW) return null;
      const usual = spent / frames;
      start(0);
      return usual;
    },
  };
};

export const makePace = (first: number, /** How many dots a level has for each one of the page. */ dotsOf: (level: number) => number, /** The dots are to be counted anew. */ onDots: () => void, /** Where it begins. Drawing through Windows is slower on many a laptop, so there it works its way up. */ begin = 0) => {
  const least = LEVELS.length - 1;
  /** The most this device is asked for. */
  const top = Math.min(least, first);
  const [going, standing] = [makeMeter(), makeMeter()];
  let level = Math.max(top, Math.min(least, begin));
  let isSharp = false;
  let gaps = 0;
  /** The level that is being tried out, against the one before it. */
  let trial: { from: number; usual: number } | null = null;
  /** Windows to leave it alone after something was no use, and how many the next time. */
  let [rest, nextRest] = [0, 8];
  /** Easy windows in a row, and how many it takes before more is drawn again. */
  let [easy, patience] = [0, begin > top ? 1 : 4];
  /** Frames for which what stands still is not made sharp, because that was too much, and how many the next time. */
  let [spared, nextSpared] = [0, 1600];

  /** Whether two levels come to the same on this screen. */
  const isSame = (one: number, other: number) => Math.abs(dotsOf(one) - dotsOf(other)) < 0.02 && (LEVELS[one].quality > 0) === (LEVELS[other].quality > 0);
  const hasFewer = () => dotsOf(top) - dotsOf(level) > 0.02;
  const turnTo = (next: number) => {
    level = next;
    going.start(6);
    onDots();
  };
  const lower = (usual: number) => {
    const next = LEVELS.findIndex((_, i) => i > level && !isSame(i, level));
    if (next < 0) return;
    trial = { from: level, usual };
    turnTo(next);
  };

  return {
    get level() { return level; },
    /** The level whose dots are drawn: while nothing moves, as many as at the start. */
    get dots() { return isSharp ? top : level; },
    /** Something else keeps the device busy, like a city being built: what frames take now says nothing. */
    pause() { going.start(4); },
    /** A frame while the view is moving. */
    moving(seconds: number) {
      if (isSharp) {
        isSharp = false;
        if (hasFewer()) {
          going.start(4);
          onDots();
        }
      }
      // One long gap is a pause; one after another is a device that can't keep up.
      if (seconds > 0.12) {
        gaps = seconds < 0.9 ? gaps + 1 : 0;
        if (gaps < 6) return;
        gaps = 0;
        if (!rest) lower(seconds);
        return;
      }
      gaps = 0;
      const usual = going.add(seconds);
      if (usual === null) return;
      if (trial) {
        const { from, usual: before } = trial;
        trial = null;
        if (usual > before * USE) {
          rest = nextRest;
          nextRest = Math.min(64, nextRest * 2);
          turnTo(from);
          return;
        }
      }
      if (rest > 0) rest -= 1;
      if (usual > SLOW) {
        easy = 0;
        if (!rest) lower(usual);
      } else if (usual < EASY && level > top) {
        easy += 1;
        if (easy < patience) return;
        easy = 0;
        patience = Math.min(64, patience * 2);
        turnTo(level - 1);
      }
    },
    /** A frame while only the cars and the water move. */
    resting(seconds: number) {
      if (!isSharp) {
        if (spared > 0) { spared -= 1; return; }
        isSharp = true;
        if (!hasFewer()) return;
        standing.start(4);
        onDots();
        return;
      }
      if (!hasFewer()) return;
      const usual = standing.add(Math.min(0.25, seconds));
      if (usual === null || usual < SLOW_AT_REST) return;
      isSharp = false;
      spared = nextSpared;
      nextSpared *= 2;
      onDots();
    },
  };
};
