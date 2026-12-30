import type { WebGLRenderer } from 'three';

/** Lets the page draw between heavy steps, however long the last one took. */
export const nextFrame = () => new Promise<void>((go) => { setTimeout(go, 16); });

/** A computer that needs longer than this is better off with the street map. */
const LONGEST = 90_000;

/**
 * Has the graphics code made that `ask` asks for, beside the page, and waits
 * for all of it. Drawing with code that isn't ready holds up more than this
 * page: on Windows one process draws every tab, and it stands still with it.
 */
export const allReady = async (renderer: WebGLRenderer, ask: () => void) => {
  ask();
  const latest = performance.now() + LONGEST;
  do {
    await nextFrame();
    if (renderer.getContext().isContextLost()) throw new Error('The graphics were lost while the model was made ready');
    if (performance.now() > latest) throw new Error('The graphics code took too long to make');
  } while (renderer.info.programs?.some((program) => !(program as unknown as { isReady: () => boolean }).isReady()));
};
