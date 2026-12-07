import { useSyncExternalStore } from 'react';

/**
 * The country of the day being looked at, set by the itinerary and read by
 * the local guide, so its phrases and numbers follow the open day.
 */
let focusedCountry: string | null = null;
const listeners = new Set<() => void>();

export function setFocusedCountry(code: string | null) {
  if (focusedCountry === code) return;
  focusedCountry = code;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const useFocusedCountry = () => useSyncExternalStore(subscribe, () => focusedCountry, () => null);
