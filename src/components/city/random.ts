/** A repeatable stream of random numbers. */
export const randomFrom = (seed: number) => {
  let state = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
};

export const hashOf = (text: string) => {
  let hash = 7;
  for (const char of text.trim().toLowerCase()) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 1000000007;
  return hash;
};
