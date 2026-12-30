import type { CityEngine } from './engine';
import { failedStarts, isLight, keepLight, noteFine, noteStart } from './lastStart';

/** Why there is no model: its code didn't arrive, it can't be drawn here, there is no graphics chip to draw it, or it crashed last time. */
export type Trouble = 'code' | 'graphics' | 'chip' | 'crashed';
export class TroubleError extends Error {
  readonly trouble: Trouble;
  constructor(trouble: Trouble, cause?: unknown) {
    super(`No 3D model: ${trouble}`, { cause });
    this.trouble = trouble;
  }
}

const start = async (isAskedFor: boolean): Promise<CityEngine> => {
  const module = await import('./engine').catch((error) => { throw new TroubleError('code', error); });
  if (module.isRunning()) return module.cityEngine();
  const failed = await failedStarts();
  // A phone gets a second try by itself, with less to draw. On a computer the browser with all its tabs may have gone down.
  const most = window.matchMedia('(pointer: coarse)').matches ? 3 : 2;
  if (failed >= most && !isAskedFor) throw new TroubleError('crashed');
  if (failed >= 2) keepLight();
  await noteStart(failed);
  try {
    return module.cityEngine(isLight(), isAskedFor);
  } catch (error) {
    // It said no by itself, so nothing crashed.
    noteFine();
    throw new TroubleError(error instanceof module.NoChipError ? 'chip' : 'graphics', error);
  }
};

let starting: Promise<CityEngine> | null = null;
/** The one model of the app, started the first time it is asked for. */
export const startEngine = (isAskedFor: boolean) => {
  starting ??= start(isAskedFor).finally(() => { starting = null; });
  return starting;
};
