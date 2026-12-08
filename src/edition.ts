/**
 * Who this copy of the app is for.
 *
 * The private edition is the copy two people share behind a passcode, with
 * no accounts; its server on Cloudflare checks the passcode and keeps both
 * phones in step. Build with VITE_OPEN_EDITION=true to get the open edition
 * instead: sign-in and a list of trips for anyone.
 *
 * Everything particular to the private edition lives here.
 */

export interface Traveller {
  /**
   * Key the two travellers' votes and notes are saved under. Already in saved
   * trips, so it never changes; people only ever see the labels below.
   */
  id: 'ahhao' | 'belle';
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
  /** The app's name, in the header, the browser tab and on the home screen. */
  appName: string;
  /**
   * Whether this copy sits behind the shared passcode. The passcode itself is
   * only on the server (`npx wrangler secret put PASSCODE`), never in the app.
   */
  passcodeProtected: boolean;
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
  appName: forceOpenEdition ? 'Trip Planner' : 'Our Trips',
  passcodeProtected: !forceOpenEdition,
  sharedTripId: 'cq-cd',
  welcome: {
    eyebrow: 'Our Trips',
    headline: 'Hello,\n*you two.*',
    blurb: 'Plans, places, budget and photos for every trip.',
    cta: "Let's go",
  },
  wallet: {
    audience: 'the two of us',
    totalEyebrow: 'Total estimate · both of us',
    rangeNote: 'For 11 days in Chongqing and Chengdu.',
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

export const isPrivateEdition = EDITION.passcodeProtected;

/**
 * The private edition's own wallet wording for its shared trip, or undefined
 * for the general text. Other trips get the general text, so a trip to Japan
 * never talks about flights to China.
 */
export const walletFor = (tripId: string) =>
  isPrivateEdition && tripId === EDITION.sharedTripId ? EDITION.wallet : undefined;

export type TravellerLabels = Record<Traveller['id'], string>;

/** What the two voters are called until someone renames them on this phone. */
export const DEFAULT_TRAVELLER_LABELS: TravellerLabels = isPrivateEdition
  ? { ahhao: 'Traveller 1', belle: 'Traveller 2' }
  : { ahhao: 'You', belle: 'Travel partner' };

const LABELS_KEY = 'traveller-labels';
const LABELS_EVENT = 'traveller-labels-change';

/** The voters' labels on this device. */
export function travellerLabels(): TravellerLabels {
  try {
    const saved = JSON.parse(localStorage.getItem(LABELS_KEY) || '{}') as Partial<TravellerLabels>;
    return {
      ahhao: saved.ahhao?.trim() || DEFAULT_TRAVELLER_LABELS.ahhao,
      belle: saved.belle?.trim() || DEFAULT_TRAVELLER_LABELS.belle,
    };
  } catch {
    return DEFAULT_TRAVELLER_LABELS;
  }
}

export function setTravellerLabels(labels: TravellerLabels) {
  localStorage.setItem(LABELS_KEY, JSON.stringify({ ahhao: labels.ahhao.trim().slice(0, 24), belle: labels.belle.trim().slice(0, 24) }));
  window.dispatchEvent(new Event(LABELS_EVENT));
}

/** Calls back when the labels change here or in another tab. */
export function onTravellerLabelsChange(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === LABELS_KEY) callback();
  };
  window.addEventListener(LABELS_EVENT, callback);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(LABELS_EVENT, callback);
    window.removeEventListener('storage', onStorage);
  };
}
