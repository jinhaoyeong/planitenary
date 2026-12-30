import L from 'leaflet';

/** A pin in the app's own colours rather than Leaflet's stock blue one; drawn with the theme's variables, so it follows light and dark. */
const pinWith = (inside: string) => L.divIcon({
  className: 'trip-pin',
  html: `<svg viewBox="0 0 28 40" width="28" height="40" aria-hidden="true"><path d="M14 1.5C7.1 1.5 1.5 7 1.5 13.8c0 9.3 12.5 24.7 12.5 24.7s12.5-15.4 12.5-24.7C26.5 7 20.9 1.5 14 1.5z" fill="var(--accent)" stroke="var(--accent-deep)" stroke-width="2"/>${inside}</svg>`,
  iconSize: [28, 40],
  iconAnchor: [14, 39],
  popupAnchor: [0, -34],
  tooltipAnchor: [0, -36],
});

export const tripPin = pinWith('<circle cx="14" cy="14" r="5" fill="var(--bg-elevated)"/>');
/** A stop of a day, with its place in the order. */
export const numberedPin = (no: number) => pinWith(`<circle cx="14" cy="14" r="8.5" fill="var(--bg-elevated)"/><text x="14" y="18" text-anchor="middle" font-size="11" font-weight="700" fill="var(--ink)">${no}</text>`);
