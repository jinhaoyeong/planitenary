/** Heavy work in pieces: it can rest at every `yield`, or be done in one go. */
export type Steps<T = void> = Generator<void, T, void>;

export const atOnce = <T>(steps: Steps<T>): T => {
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
};

/** Lets the page draw and answer in between, whenever a piece has taken long enough. */
export const paced = async <T>(steps: Steps<T>): Promise<T> => {
  let since = performance.now();
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
    if (performance.now() - since < 24) continue;
    await new Promise<void>((go) => { setTimeout(go, 0); });
    since = performance.now();
  }
};
