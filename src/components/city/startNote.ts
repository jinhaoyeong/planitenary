/** The note about the last start of the 3D model. It is kept on this device only. */
export interface Start {
  id: string;
  /** How many starts in a row never got to a picture that stayed; one that surely went wrong counts twice. */
  tries: number;
  /** The page stood still, or the graphics were lost, so it surely went wrong. */
  isBad?: boolean;
}

/** Raised when the model has become easier to start, so that every device gets the full one again. */
export const RULES = '1';

const open = () => new Promise<IDBDatabase>((go, fail) => {
  const asked = indexedDB.open(`model-start-${RULES}`, 1);
  asked.onupgradeneeded = () => asked.result.createObjectStore('start');
  asked.onsuccess = () => go(asked.result);
  asked.onerror = () => fail(asked.error);
});

const use = async (next?: Start | null): Promise<Start | null> => {
  const db = await open();
  try {
    return await new Promise((go, fail) => {
      const step = db.transaction('start', next === undefined ? 'readonly' : 'readwrite', { durability: 'strict' });
      const store = step.objectStore('start');
      const read = next === undefined ? store.get('last') : null;
      if (next) store.put(next, 'last');
      else if (next === null) store.delete('last');
      step.oncomplete = () => go((read?.result as Start | undefined) ?? null);
      step.onerror = step.onabort = () => fail(step.error);
    });
  } finally {
    db.close();
  }
};

let last: Promise<unknown> = Promise.resolve();
/** Reads the note, or changes it, one after the other; only done once it is safely on the disk, which plain storage doesn't promise. */
export const note = (next?: Start | null): Promise<Start | null> => {
  const mine = last.then(() => use(next));
  last = mine.catch(() => undefined);
  return mine;
};
