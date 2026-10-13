import { safeGetItem, safeSetItem } from './safeLocalStorage';

/**
 * Colourways for the timetable.
 *
 * The layout, paper and ink are the same in every colourway; a colourway
 * chooses only the accent used for selection and primary actions. Route line
 * colours keep one meaning across all of them. Light and dark are handled by the theme switch;
 * a colourway is a separate axis on top of it. A saved id that is no longer
 * offered falls back to the default.
 */

export const JOURNEY_PALETTE_STORAGE_KEY = 'journey-palette';

export type JourneyPaletteId = 'passport' | 'airmail' | 'sunset' | 'lagoon' | 'signal-yellow';

export interface JourneyPaletteOption {
  id: JourneyPaletteId;
  label: string;
  description: string;
  /** Representative swatches for the picker: accent, selection tint, paper. */
  swatches: [string, string, string];
}

export const JOURNEY_PALETTES: JourneyPaletteOption[] = [
  {
    id: 'airmail',
    label: 'Airmail blue',
    description: 'A calm blue ink, like the address on an airmail envelope.',
    swatches: ['#2b5c93', '#e9f0f8', '#ffffff'],
  },
  {
    id: 'passport',
    label: 'Passport red',
    description: 'The deep red of a passport cover.',
    swatches: ['#8a2b3c', '#f6e9ec', '#ffffff'],
  },
  {
    id: 'lagoon',
    label: 'Lagoon teal',
    description: 'A sea-water teal.',
    swatches: ['#1f6e77', '#e4f1f2', '#ffffff'],
  },
  {
    id: 'sunset',
    label: 'Sunset clay',
    description: 'A warm terracotta, like evening light on old walls.',
    swatches: ['#b0532b', '#f8ece4', '#ffffff'],
  },
  {
    id: 'signal-yellow',
    label: 'Graphite',
    description: 'Ink only, no colour.',
    swatches: ['#1c2026', '#eceef1', '#ffffff'],
  },
];

export const DEFAULT_JOURNEY_PALETTE: JourneyPaletteId = 'airmail';

const VALID_IDS = new Set<string>(JOURNEY_PALETTES.map((palette) => palette.id));

/** Unknown or corrupted stored values fall back to the shipped identity. */
export const normalizeJourneyPalette = (value: unknown): JourneyPaletteId =>
  typeof value === 'string' && VALID_IDS.has(value)
    ? (value as JourneyPaletteId)
    : DEFAULT_JOURNEY_PALETTE;

export const loadJourneyPalette = (): JourneyPaletteId =>
  normalizeJourneyPalette(safeGetItem(JOURNEY_PALETTE_STORAGE_KEY));

export const saveJourneyPalette = (palette: JourneyPaletteId): void => {
  safeSetItem(JOURNEY_PALETTE_STORAGE_KEY, palette);
};

/**
 * The palette is an attribute rather than a class so it can sit alongside the
 * theme attribute without either one having to know about the other.
 */
export const applyJourneyPalette = (palette: JourneyPaletteId): void => {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.journeyPalette = normalizeJourneyPalette(palette);
};
