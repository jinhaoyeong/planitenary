import type { CSSProperties } from 'react';

/** Eight line colours, assigned by stop order and repeated after the eighth. */
export const ROUTE_LINE_COUNT = 8;

/** The colour of a stop's line, as a CSS value from the timetable tokens. */
export const routeLineColor = (stopIndex: number): string =>
  `var(--tt-line-${(Math.max(0, Math.floor(stopIndex)) % ROUTE_LINE_COUNT) + 1})`;

/** Inline style that sets `--line` for a stop, read by roundels and line strokes. */
export const routeLineStyle = (stopIndex: number): CSSProperties =>
  ({ '--line': routeLineColor(stopIndex) }) as CSSProperties;
