/**
 * Who this copy of the app is for.
 *
 * The private edition is the field guide Ah Hao and Belle use: one shared trip
 * behind a passcode, no accounts, opened straight from the welcome page. Set
 * `passcodeHash` to null to get the open edition instead — sign-in, a trip
 * list, and a blank handbook for every new trip.
 *
 * Everything personal lives here so the rest of the app never has to name
 * anybody.
 */

export interface Traveller {
  /** Stable key already stored on mood votes and comments. Never rename. */
  id: 'ahhao' | 'belle';
  name: string;
}

export interface WalletLine {
  id: string;
  label: string;
  cost: string;
}

/**
 * Wallet wording and starting estimates for one particular trip. Only used
 * before a budget has been saved; after that the saved figures win.
 */
export interface WalletCopy {
  /** Who the estimate is for: "A gentle estimate for {audience} in …". */
  audience: string;
  totalEyebrow: string;
  rangeNote: string;
  descriptions: { flights: string; accommodation: string; transportation: string };
  startingItems: { flights: WalletLine[]; accommodation: WalletLine[] };
}

export interface Edition {
  /** Header wordmark, rendered as "first & second" with an accent ampersand. */
  brand: { first: string; second: string };
  travellers: readonly [Traveller, Traveller];
  /** SHA-256 of the 6-digit passcode, or null for the open edition. */
  passcodeHash: string | null;
  /** The trip a private edition opens straight into. */
  sharedTripId: string;
  welcome: {
    eyebrow: string;
    /** Wrap words in *stars* to set them in the accent italic. */
    headline: string;
    blurb: string;
    cta: string;
  };
  wallet?: WalletCopy;
}

/**
 * Set VITE_OPEN_EDITION=true when building or running to get the open
 * edition from this same code, without touching the private settings below.
 */
const forceOpenEdition = import.meta.env.VITE_OPEN_EDITION === 'true';

export const EDITION: Edition = {
  brand: { first: 'ahhao', second: 'belle' },
  travellers: [
    { id: 'ahhao', name: 'Ah Hao' },
    { id: 'belle', name: 'Belle' },
  ],
  passcodeHash: forceOpenEdition ? null : '66be2f269f74cc3fc0e1da335772e1cffd29b85e7cad9d296f23323aaab41b82',
  sharedTripId: 'cq-cd',
  welcome: {
    eyebrow: 'Spring 2026 · A little field guide',
    headline: 'Hello,\n*wanderers.*',
    blurb: 'A handmade travel zine for ahhao & belle — eleven slow days across Chongqing & Chengdu, pinned to one little app.',
    cta: "Let's go",
  },
  wallet: {
    audience: 'ahhao & belle',
    totalEyebrow: 'Total estimate · both of us',
    rangeNote: 'A soft range for eleven days across Chongqing & Chengdu.',
    descriptions: {
      flights: 'Round-trip flights from Kuala Lumpur (KUL) to China. Based on AirAsia/China Southern prices.',
      accommodation: '10 nights in 3-4 star hotels or premium Airbnbs. Approx RM 150-300 per night.',
      transportation: 'Intercity high-speed trains, Metro, and Didi rides.',
    },
    startingItems: {
      flights: [
        { id: 'def-flight-1', label: 'KUL to China (Avg)', cost: 'RM 1,200 / pax' },
        { id: 'def-flight-2', label: 'Baggage & Meals', cost: 'RM 200 / pax' },
      ],
      accommodation: [
        { id: 'def-acc-1', label: 'Avg Nightly Rate', cost: 'RM 200' },
        { id: 'def-acc-2', label: 'Total Nights', cost: '10 Nights' },
      ],
    },
  },
};

export const isPrivateEdition = EDITION.passcodeHash !== null;

/**
 * The private edition's own wallet wording for its shared trip, or undefined
 * for the general text. Other trips get the general text, so a trip to Japan
 * never talks about flights to China.
 */
export const walletFor = (tripId: string) =>
  isPrivateEdition && tripId === EDITION.sharedTripId ? EDITION.wallet : undefined;

export const travellerName = (id: Traveller['id']) =>
  EDITION.travellers.find((traveller) => traveller.id === id)?.name ?? id;

/** How the mood board names each voter: real names in the private edition. */
export const voterLabel = (id: Traveller['id']) =>
  isPrivateEdition ? travellerName(id) : id === 'ahhao' ? 'You' : 'Travel partner';
