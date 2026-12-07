import type { Itinerary } from '../data';
import { countryName, currencyOfCountry } from './countries';
import { currencyName } from './currency';
import { packFor, plugAdvice } from './destinationPacks';
import { tripPlaces } from './trips';

export type ChecklistCategory = 'Packing' | 'Pre-trip' | 'Daily';

export interface ChecklistItem {
  id: string;
  text: string;
  category: ChecklistCategory;
  completed: boolean;
  isCustom?: boolean;
}

/** The original China list: payment apps, the firewall, addresses in Chinese. */
const CHINA_ITEMS: ChecklistItem[] = [
  { id: 'pre-1', text: 'China visa / entry requirements confirmed', category: 'Pre-trip', completed: false },
  { id: 'pre-2', text: 'Passport valid for 6+ months', category: 'Pre-trip', completed: false },
  { id: 'pre-3', text: 'Passport scan + printed copies packed separately', category: 'Pre-trip', completed: false },
  { id: 'pre-4', text: 'Travel insurance purchased (policy saved offline)', category: 'Pre-trip', completed: false },
  { id: 'pre-5', text: 'Flights booked + itinerary saved offline', category: 'Pre-trip', completed: false },
  { id: 'pre-6', text: 'Hotel bookings confirmed (address in Chinese saved)', category: 'Pre-trip', completed: false },
  { id: 'pre-7', text: 'Bank notified + cards enabled for overseas use', category: 'Pre-trip', completed: false },
  { id: 'pre-8', text: 'RMB cash plan (small notes for backup)', category: 'Pre-trip', completed: false },
  { id: 'pre-9', text: 'Alipay set up + card linked', category: 'Pre-trip', completed: false },
  { id: 'pre-10', text: 'WeChat installed + WeChat Pay set up', category: 'Pre-trip', completed: false },
  { id: 'pre-11', text: 'Didi installed for rides', category: 'Pre-trip', completed: false },
  { id: 'pre-12', text: 'Amap installed + offline maps downloaded', category: 'Pre-trip', completed: false },
  { id: 'pre-13', text: 'MetroMan installed for subway planning', category: 'Pre-trip', completed: false },
  { id: 'pre-14', text: 'Translation tool installed (offline packs if available)', category: 'Pre-trip', completed: false },
  { id: 'pre-15', text: 'Pleco installed (offline dictionary)', category: 'Pre-trip', completed: false },
  { id: 'pre-16', text: 'Trip.com installed (hotels/tickets)', category: 'Pre-trip', completed: false },
  { id: 'pre-17', text: 'Train planning set (12306 / tickets / ID details)', category: 'Pre-trip', completed: false },
  { id: 'pre-18', text: 'Connectivity plan ready (eSIM / SIM / roaming)', category: 'Pre-trip', completed: false },
  { id: 'pre-19', text: 'Plan for Great Firewall (VPN/roaming/offline access)', category: 'Pre-trip', completed: false },
  { id: 'pre-20', text: 'Emergency contacts + embassy info saved offline', category: 'Pre-trip', completed: false },
  { id: 'pre-21', text: 'First-night plan ready (arrival transport + check-in time)', category: 'Pre-trip', completed: false },

  { id: 'pack-1', text: 'Passport + visa packed (easy access)', category: 'Packing', completed: false },
  { id: 'pack-2', text: 'Wallet setup: cards + some cash + spare card stored separately', category: 'Packing', completed: false },
  { id: 'pack-3', text: 'Phone charger + backup cable', category: 'Packing', completed: false },
  { id: 'pack-4', text: 'Power bank (carry-on) + charging cable', category: 'Packing', completed: false },
  { id: 'pack-5', text: 'Universal adapter (Type A/C/I) + multi-port USB', category: 'Packing', completed: false },
  { id: 'pack-6', text: 'Comfortable walking shoes', category: 'Packing', completed: false },
  { id: 'pack-7', text: 'Light rain jacket / umbrella', category: 'Packing', completed: false },
  { id: 'pack-8', text: 'Sunscreen + hat / sunglasses', category: 'Packing', completed: false },
  { id: 'pack-9', text: 'Basic meds (pain relief, stomach, allergy)', category: 'Packing', completed: false },
  { id: 'pack-10', text: 'Prescription meds + prescription note', category: 'Packing', completed: false },
  { id: 'pack-11', text: 'Tissues + wet wipes + hand sanitizer', category: 'Packing', completed: false },
  { id: 'pack-12', text: 'Reusable water bottle', category: 'Packing', completed: false },
  { id: 'pack-13', text: 'Deodorant / toiletries (harder to find some brands)', category: 'Packing', completed: false },
  { id: 'pack-14', text: 'Small day bag + comfortable outfit for flights', category: 'Packing', completed: false },
  { id: 'pack-15', text: 'Earplugs / sleep mask (hotels + trains)', category: 'Packing', completed: false },
  { id: 'pack-16', text: 'Spare passport photo (useful for SIM/permits)', category: 'Packing', completed: false },

  { id: 'day-1', text: 'Carry hotel name/address in Chinese (screenshot)', category: 'Daily', completed: false },
  { id: 'day-2', text: 'Carry passport (or keep it safely stored if not needed)', category: 'Daily', completed: false },
  { id: 'day-3', text: 'Check weather + AQI', category: 'Daily', completed: false },
  { id: 'day-4', text: 'Charge devices overnight', category: 'Daily', completed: false },
  { id: 'day-5', text: 'Top up / confirm Alipay & WeChat Pay working', category: 'Daily', completed: false },
  { id: 'day-6', text: 'Bring tissues + hand sanitizer', category: 'Daily', completed: false },
  { id: 'day-7', text: 'Screenshot tickets/reservations (attractions, trains)', category: 'Daily', completed: false },
  { id: 'day-8', text: 'Plan the first/last metro ride (service end time)', category: 'Daily', completed: false },
  { id: 'day-9', text: 'Hydrate + carry a small snack', category: 'Daily', completed: false },
  { id: 'day-10', text: 'Back up photos/videos (cloud or external)', category: 'Daily', completed: false },
];

/** A trip that stays in the home country. */
const HOME_TRIP_ITEMS: ChecklistItem[] = [
  { id: 'pre-1', text: 'Confirm travel documents and entry requirements', category: 'Pre-trip', completed: false },
  { id: 'pre-2', text: 'Save bookings and important addresses offline', category: 'Pre-trip', completed: false },
  { id: 'pre-3', text: 'Review transport and accommodation details', category: 'Pre-trip', completed: false },
  { id: 'pre-4', text: 'Set a budget and payment plan', category: 'Pre-trip', completed: false },
  { id: 'pack-1', text: 'Pack chargers, adapters, and backup power', category: 'Packing', completed: false },
  { id: 'pack-2', text: 'Pack comfortable shoes and weather layers', category: 'Packing', completed: false },
  { id: 'pack-3', text: 'Pack medication and everyday essentials', category: 'Packing', completed: false },
  { id: 'day-1', text: 'Check today’s weather and opening hours', category: 'Daily', completed: false },
  { id: 'day-2', text: 'Keep today’s tickets and directions accessible', category: 'Daily', completed: false },
  { id: 'day-3', text: 'Back up photos and review tomorrow’s plan', category: 'Daily', completed: false },
];

/** "Japan", "Japan & South Korea", "Japan, South Korea & Taiwan". */
const joinNames = (names: string[]) =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} & ${names[names.length - 1]}`;

/** A trip abroad anywhere else: the China list's habits without the China-only apps. */
const abroadItems = (destinations: string[], home: string): ChecklistItem[] => {
  const places = joinNames(destinations.map(countryName));
  const homeCurrency = currencyOfCountry(home);
  const moneyNames = joinNames(
    Array.from(new Set(destinations.map(currencyOfCountry)))
      .filter((code) => code !== homeCurrency)
      .map((code) => `${currencyName(code)} (${code})`),
  );
  const item = (id: string, text: string, category: ChecklistCategory): ChecklistItem => ({ id, text, category, completed: false });
  const packs = destinations.map(packFor);

  const languages = Array.from(new Set(
    packs.flatMap((pack) => (pack.language ?? '').split(' / ')).filter((language) => language && language !== 'English'),
  ));
  const translation = languages.length
    ? `Translation app installed with offline ${joinNames(languages)}`
    : 'Translation app installed (offline packs if available)';

  const localApps = Array.from(new Set(
    packs.flatMap((pack) => pack.apps.map((app) => app.name)).filter((name) => !name.startsWith('Google ')),
  )).slice(0, 6);
  const apps = localApps.length
    ? `Local apps installed: ${localApps.join(', ')}`
    : `Local ride-hailing and transit apps for ${places} installed`;

  const numbers = packs
    .filter((pack) => pack.emergency?.length)
    .map((pack) => `${countryName(pack.country)} ${Array.from(new Set(pack.emergency!.map((entry) => entry.number))).join(' / ')}`);
  const emergency = numbers.length
    ? `Emergency numbers saved (${numbers.join('; ')}) + embassy info offline`
    : 'Emergency contacts + embassy info saved offline';

  // Plugs: say which countries need an adapter, and which type.
  const advice = destinations.map((code) => ({ code, ...plugAdvice(home, code) }));
  const needAdapter = advice.filter((entry) => entry.fit === 'adapter' || entry.fit === 'some');
  const plug = advice.every((entry) => entry.fit === 'fits')
    ? `Multi-port USB charger (plugs from ${countryName(home)} fit in ${places})`
    : needAdapter.length && advice.every((entry) => entry.fit !== 'unknown')
      ? `Plug adapter for ${joinNames(needAdapter.map(({ code }) => `${countryName(code)} (type ${packFor(code).plugs!.types.join('/')})`))} + multi-port USB`
      : `Plug adapter for ${places} + multi-port USB`;
  const voltage = advice.filter((entry) => entry.voltageDiffers).map(({ code }) => `${packFor(code).plugs!.volts} V`);

  return [
    item('pre-1', `${places} visa / entry requirements confirmed`, 'Pre-trip'),
    item('pre-2', 'Passport valid for 6+ months', 'Pre-trip'),
    item('pre-3', 'Passport scan + printed copies packed separately', 'Pre-trip'),
    item('pre-4', 'Travel insurance purchased (policy saved offline)', 'Pre-trip'),
    item('pre-5', 'Flights booked + itinerary saved offline', 'Pre-trip'),
    item('pre-6', 'Hotel bookings confirmed (addresses saved offline)', 'Pre-trip'),
    item('pre-7', 'Bank notified + cards enabled for overseas use', 'Pre-trip'),
    ...(moneyNames ? [item('pre-8', `${moneyNames} cash plan (small notes for backup)`, 'Pre-trip')] : []),
    item('pre-9', 'Connectivity plan ready (eSIM / SIM / roaming)', 'Pre-trip'),
    item('pre-10', `Offline maps downloaded for ${places}`, 'Pre-trip'),
    item('pre-11', translation, 'Pre-trip'),
    item('pre-12', apps, 'Pre-trip'),
    item('pre-13', emergency, 'Pre-trip'),
    item('pre-14', 'First-night plan ready (arrival transport + check-in time)', 'Pre-trip'),

    item('pack-1', 'Passport + visa packed (easy access)', 'Packing'),
    item('pack-2', 'Wallet setup: cards + some cash + spare card stored separately', 'Packing'),
    item('pack-3', 'Phone charger + backup cable', 'Packing'),
    item('pack-4', 'Power bank (carry-on) + charging cable', 'Packing'),
    item('pack-5', plug, 'Packing'),
    ...(voltage.length ? [item('pack-14', `Hair dryer / straightener works on ${joinNames(Array.from(new Set(voltage)))} (chargers usually do)`, 'Packing')] : []),
    item('pack-6', 'Comfortable walking shoes', 'Packing'),
    item('pack-7', 'Light rain jacket / umbrella', 'Packing'),
    item('pack-8', 'Sunscreen + hat / sunglasses', 'Packing'),
    item('pack-9', 'Basic meds (pain relief, stomach, allergy)', 'Packing'),
    item('pack-10', 'Prescription meds + prescription note', 'Packing'),
    item('pack-11', 'Tissues + wet wipes + hand sanitizer', 'Packing'),
    item('pack-12', 'Reusable water bottle', 'Packing'),
    item('pack-13', 'Small day bag + comfortable outfit for flights', 'Packing'),

    item('day-1', 'Carry hotel name/address in the local language (screenshot)', 'Daily'),
    item('day-2', 'Carry passport (or keep it safely stored if not needed)', 'Daily'),
    item('day-3', 'Check weather', 'Daily'),
    item('day-4', 'Charge devices overnight', 'Daily'),
    item('day-5', 'Screenshot tickets/reservations', 'Daily'),
    item('day-6', 'Hydrate + carry a small snack', 'Daily'),
    item('day-7', 'Back up photos/videos (cloud or external)', 'Daily'),
  ];
};

/**
 * The checklist a trip starts with, shaped by where it goes: the full China
 * list for China, a travel-abroad list naming the countries and their money
 * for anywhere else, and a short list for a trip at home.
 */
export function defaultChecklistFor(itinerary: Pick<Itinerary, 'homeCountry' | 'destinationCountries'>): ChecklistItem[] {
  const { home, destinations } = tripPlaces(itinerary);
  const abroad = destinations.filter((code) => code !== home);
  if (abroad.length === 0) return HOME_TRIP_ITEMS;
  if (abroad.includes('CN') && abroad.length === 1) return CHINA_ITEMS;
  return abroadItems(abroad, home);
}
