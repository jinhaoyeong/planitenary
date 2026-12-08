/**
 * Every country (and the territories people often fly to) with the currency
 * a traveller actually pays in there. Codes are ISO 3166-1 alpha-2 for places
 * and ISO 4217 for money, so they line up with exchange-rate feeds.
 *
 * A few places officially use more than one currency; where that happens the
 * one travellers handle day to day is listed:
 *   Panama → USD (the balboa is pegged 1:1 and only exists as coins),
 *   Zimbabwe → USD (most prices for visitors are in US dollars),
 *   Palestine → ILS.
 * Bulgaria joined the euro on 1 January 2026 and Croatia on 1 January 2023.
 * Curaçao and Sint Maarten moved to the Caribbean guilder (XCG) in 2025.
 */

export interface Country {
  code: string;
  name: string;
  currency: string;
}

const COUNTRY_TABLE: ReadonlyArray<readonly [code: string, name: string, currency: string]> = [
  ['AF', 'Afghanistan', 'AFN'],
  ['AX', 'Åland Islands', 'EUR'],
  ['AL', 'Albania', 'ALL'],
  ['DZ', 'Algeria', 'DZD'],
  ['AS', 'American Samoa', 'USD'],
  ['AD', 'Andorra', 'EUR'],
  ['AO', 'Angola', 'AOA'],
  ['AI', 'Anguilla', 'XCD'],
  ['AG', 'Antigua and Barbuda', 'XCD'],
  ['AR', 'Argentina', 'ARS'],
  ['AM', 'Armenia', 'AMD'],
  ['AW', 'Aruba', 'AWG'],
  ['AU', 'Australia', 'AUD'],
  ['AT', 'Austria', 'EUR'],
  ['AZ', 'Azerbaijan', 'AZN'],
  ['BS', 'Bahamas', 'BSD'],
  ['BH', 'Bahrain', 'BHD'],
  ['BD', 'Bangladesh', 'BDT'],
  ['BB', 'Barbados', 'BBD'],
  ['BY', 'Belarus', 'BYN'],
  ['BE', 'Belgium', 'EUR'],
  ['BZ', 'Belize', 'BZD'],
  ['BJ', 'Benin', 'XOF'],
  ['BM', 'Bermuda', 'BMD'],
  ['BT', 'Bhutan', 'BTN'],
  ['BO', 'Bolivia', 'BOB'],
  ['BQ', 'Bonaire, Sint Eustatius and Saba', 'USD'],
  ['BA', 'Bosnia and Herzegovina', 'BAM'],
  ['BW', 'Botswana', 'BWP'],
  ['BR', 'Brazil', 'BRL'],
  ['VG', 'British Virgin Islands', 'USD'],
  ['BN', 'Brunei', 'BND'],
  ['BG', 'Bulgaria', 'EUR'],
  ['BF', 'Burkina Faso', 'XOF'],
  ['BI', 'Burundi', 'BIF'],
  ['CV', 'Cabo Verde', 'CVE'],
  ['KH', 'Cambodia', 'KHR'],
  ['CM', 'Cameroon', 'XAF'],
  ['CA', 'Canada', 'CAD'],
  ['KY', 'Cayman Islands', 'KYD'],
  ['CF', 'Central African Republic', 'XAF'],
  ['TD', 'Chad', 'XAF'],
  ['CL', 'Chile', 'CLP'],
  ['CN', 'China', 'CNY'],
  ['CO', 'Colombia', 'COP'],
  ['KM', 'Comoros', 'KMF'],
  ['CG', 'Congo', 'XAF'],
  ['CK', 'Cook Islands', 'NZD'],
  ['CR', 'Costa Rica', 'CRC'],
  ['CI', "Côte d'Ivoire", 'XOF'],
  ['HR', 'Croatia', 'EUR'],
  ['CU', 'Cuba', 'CUP'],
  ['CW', 'Curaçao', 'XCG'],
  ['CY', 'Cyprus', 'EUR'],
  ['CZ', 'Czechia', 'CZK'],
  ['CD', 'DR Congo', 'CDF'],
  ['DK', 'Denmark', 'DKK'],
  ['DJ', 'Djibouti', 'DJF'],
  ['DM', 'Dominica', 'XCD'],
  ['DO', 'Dominican Republic', 'DOP'],
  ['EC', 'Ecuador', 'USD'],
  ['EG', 'Egypt', 'EGP'],
  ['SV', 'El Salvador', 'USD'],
  ['GQ', 'Equatorial Guinea', 'XAF'],
  ['ER', 'Eritrea', 'ERN'],
  ['EE', 'Estonia', 'EUR'],
  ['SZ', 'Eswatini', 'SZL'],
  ['ET', 'Ethiopia', 'ETB'],
  ['FK', 'Falkland Islands', 'FKP'],
  ['FO', 'Faroe Islands', 'DKK'],
  ['FJ', 'Fiji', 'FJD'],
  ['FI', 'Finland', 'EUR'],
  ['FR', 'France', 'EUR'],
  ['GF', 'French Guiana', 'EUR'],
  ['PF', 'French Polynesia', 'XPF'],
  ['GA', 'Gabon', 'XAF'],
  ['GM', 'Gambia', 'GMD'],
  ['GE', 'Georgia', 'GEL'],
  ['DE', 'Germany', 'EUR'],
  ['GH', 'Ghana', 'GHS'],
  ['GI', 'Gibraltar', 'GIP'],
  ['GR', 'Greece', 'EUR'],
  ['GL', 'Greenland', 'DKK'],
  ['GD', 'Grenada', 'XCD'],
  ['GP', 'Guadeloupe', 'EUR'],
  ['GU', 'Guam', 'USD'],
  ['GT', 'Guatemala', 'GTQ'],
  ['GG', 'Guernsey', 'GBP'],
  ['GN', 'Guinea', 'GNF'],
  ['GW', 'Guinea-Bissau', 'XOF'],
  ['GY', 'Guyana', 'GYD'],
  ['HT', 'Haiti', 'HTG'],
  ['HN', 'Honduras', 'HNL'],
  ['HK', 'Hong Kong', 'HKD'],
  ['HU', 'Hungary', 'HUF'],
  ['IS', 'Iceland', 'ISK'],
  ['IN', 'India', 'INR'],
  ['ID', 'Indonesia', 'IDR'],
  ['IR', 'Iran', 'IRR'],
  ['IQ', 'Iraq', 'IQD'],
  ['IE', 'Ireland', 'EUR'],
  ['IM', 'Isle of Man', 'GBP'],
  ['IL', 'Israel', 'ILS'],
  ['IT', 'Italy', 'EUR'],
  ['JM', 'Jamaica', 'JMD'],
  ['JP', 'Japan', 'JPY'],
  ['JE', 'Jersey', 'GBP'],
  ['JO', 'Jordan', 'JOD'],
  ['KZ', 'Kazakhstan', 'KZT'],
  ['KE', 'Kenya', 'KES'],
  ['KI', 'Kiribati', 'AUD'],
  ['XK', 'Kosovo', 'EUR'],
  ['KW', 'Kuwait', 'KWD'],
  ['KG', 'Kyrgyzstan', 'KGS'],
  ['LA', 'Laos', 'LAK'],
  ['LV', 'Latvia', 'EUR'],
  ['LB', 'Lebanon', 'LBP'],
  ['LS', 'Lesotho', 'LSL'],
  ['LR', 'Liberia', 'LRD'],
  ['LY', 'Libya', 'LYD'],
  ['LI', 'Liechtenstein', 'CHF'],
  ['LT', 'Lithuania', 'EUR'],
  ['LU', 'Luxembourg', 'EUR'],
  ['MO', 'Macao', 'MOP'],
  ['MG', 'Madagascar', 'MGA'],
  ['MW', 'Malawi', 'MWK'],
  ['MY', 'Malaysia', 'MYR'],
  ['MV', 'Maldives', 'MVR'],
  ['ML', 'Mali', 'XOF'],
  ['MT', 'Malta', 'EUR'],
  ['MH', 'Marshall Islands', 'USD'],
  ['MQ', 'Martinique', 'EUR'],
  ['MR', 'Mauritania', 'MRU'],
  ['MU', 'Mauritius', 'MUR'],
  ['YT', 'Mayotte', 'EUR'],
  ['MX', 'Mexico', 'MXN'],
  ['FM', 'Micronesia', 'USD'],
  ['MD', 'Moldova', 'MDL'],
  ['MC', 'Monaco', 'EUR'],
  ['MN', 'Mongolia', 'MNT'],
  ['ME', 'Montenegro', 'EUR'],
  ['MS', 'Montserrat', 'XCD'],
  ['MA', 'Morocco', 'MAD'],
  ['MZ', 'Mozambique', 'MZN'],
  ['MM', 'Myanmar', 'MMK'],
  ['NA', 'Namibia', 'NAD'],
  ['NR', 'Nauru', 'AUD'],
  ['NP', 'Nepal', 'NPR'],
  ['NL', 'Netherlands', 'EUR'],
  ['NC', 'New Caledonia', 'XPF'],
  ['NZ', 'New Zealand', 'NZD'],
  ['NI', 'Nicaragua', 'NIO'],
  ['NE', 'Niger', 'XOF'],
  ['NG', 'Nigeria', 'NGN'],
  ['NU', 'Niue', 'NZD'],
  ['KP', 'North Korea', 'KPW'],
  ['MK', 'North Macedonia', 'MKD'],
  ['MP', 'Northern Mariana Islands', 'USD'],
  ['NO', 'Norway', 'NOK'],
  ['OM', 'Oman', 'OMR'],
  ['PK', 'Pakistan', 'PKR'],
  ['PW', 'Palau', 'USD'],
  ['PS', 'Palestine', 'ILS'],
  ['PA', 'Panama', 'USD'],
  ['PG', 'Papua New Guinea', 'PGK'],
  ['PY', 'Paraguay', 'PYG'],
  ['PE', 'Peru', 'PEN'],
  ['PH', 'Philippines', 'PHP'],
  ['PL', 'Poland', 'PLN'],
  ['PT', 'Portugal', 'EUR'],
  ['PR', 'Puerto Rico', 'USD'],
  ['QA', 'Qatar', 'QAR'],
  ['RE', 'Réunion', 'EUR'],
  ['RO', 'Romania', 'RON'],
  ['RU', 'Russia', 'RUB'],
  ['RW', 'Rwanda', 'RWF'],
  ['BL', 'Saint Barthélemy', 'EUR'],
  ['SH', 'Saint Helena', 'SHP'],
  ['KN', 'Saint Kitts and Nevis', 'XCD'],
  ['LC', 'Saint Lucia', 'XCD'],
  ['MF', 'Saint Martin', 'EUR'],
  ['PM', 'Saint Pierre and Miquelon', 'EUR'],
  ['VC', 'Saint Vincent and the Grenadines', 'XCD'],
  ['WS', 'Samoa', 'WST'],
  ['SM', 'San Marino', 'EUR'],
  ['ST', 'São Tomé and Príncipe', 'STN'],
  ['SA', 'Saudi Arabia', 'SAR'],
  ['SN', 'Senegal', 'XOF'],
  ['RS', 'Serbia', 'RSD'],
  ['SC', 'Seychelles', 'SCR'],
  ['SL', 'Sierra Leone', 'SLE'],
  ['SG', 'Singapore', 'SGD'],
  ['SX', 'Sint Maarten', 'XCG'],
  ['SK', 'Slovakia', 'EUR'],
  ['SI', 'Slovenia', 'EUR'],
  ['SB', 'Solomon Islands', 'SBD'],
  ['SO', 'Somalia', 'SOS'],
  ['ZA', 'South Africa', 'ZAR'],
  ['KR', 'South Korea', 'KRW'],
  ['SS', 'South Sudan', 'SSP'],
  ['ES', 'Spain', 'EUR'],
  ['LK', 'Sri Lanka', 'LKR'],
  ['SD', 'Sudan', 'SDG'],
  ['SR', 'Suriname', 'SRD'],
  ['SE', 'Sweden', 'SEK'],
  ['CH', 'Switzerland', 'CHF'],
  ['SY', 'Syria', 'SYP'],
  ['TW', 'Taiwan', 'TWD'],
  ['TJ', 'Tajikistan', 'TJS'],
  ['TZ', 'Tanzania', 'TZS'],
  ['TH', 'Thailand', 'THB'],
  ['TL', 'Timor-Leste', 'USD'],
  ['TG', 'Togo', 'XOF'],
  ['TO', 'Tonga', 'TOP'],
  ['TT', 'Trinidad and Tobago', 'TTD'],
  ['TN', 'Tunisia', 'TND'],
  ['TR', 'Türkiye', 'TRY'],
  ['TM', 'Turkmenistan', 'TMT'],
  ['TC', 'Turks and Caicos Islands', 'USD'],
  ['TV', 'Tuvalu', 'AUD'],
  ['UG', 'Uganda', 'UGX'],
  ['UA', 'Ukraine', 'UAH'],
  ['AE', 'United Arab Emirates', 'AED'],
  ['GB', 'United Kingdom', 'GBP'],
  ['US', 'United States', 'USD'],
  ['VI', 'U.S. Virgin Islands', 'USD'],
  ['UY', 'Uruguay', 'UYU'],
  ['UZ', 'Uzbekistan', 'UZS'],
  ['VU', 'Vanuatu', 'VUV'],
  ['VA', 'Vatican City', 'EUR'],
  ['VE', 'Venezuela', 'VES'],
  ['VN', 'Vietnam', 'VND'],
  ['WF', 'Wallis and Futuna', 'XPF'],
  ['YE', 'Yemen', 'YER'],
  ['ZM', 'Zambia', 'ZMW'],
  ['ZW', 'Zimbabwe', 'USD'],
];

export const COUNTRIES: readonly Country[] = COUNTRY_TABLE.map(([code, name, currency]) => ({ code, name, currency }));

const BY_CODE = new Map(COUNTRIES.map((country) => [country.code, country]));

export const findCountry = (code: string | undefined): Country | undefined =>
  code ? BY_CODE.get(code.toUpperCase()) : undefined;

export const countryName = (code: string) => findCountry(code)?.name ?? code;

export const currencyOfCountry = (code: string) => findCountry(code)?.currency ?? 'USD';

/** Countries whose names take "the" in a sentence, besides the Uniteds, Republics and Islands. */
const NAMED_WITH_THE = new Set(['NL', 'PH', 'BS', 'MV', 'GM', 'SC', 'KM', 'VA']);

/** The country's name as it reads after "in": "Japan", "the United Kingdom", "the Philippines". */
export const countryInSentence = (code: string) => {
  const name = countryName(code);
  return NAMED_WITH_THE.has(code.toUpperCase()) || /^United |Republic|Islands$/.test(name) ? `the ${name}` : name;
};

/** Other names people type for a country, in the plain form `plainText` gives. */
const ALSO_CALLED: Readonly<Record<string, readonly string[]>> = {
  US: ['usa', 'america', 'united states of america'],
  GB: ['uk', 'britain', 'great britain', 'england', 'scotland', 'wales', 'northern ireland'],
  KR: ['korea'],
  AE: ['uae', 'emirates', 'dubai', 'abu dhabi'],
  NL: ['holland'],
  CZ: ['czech republic'],
  TR: ['turkey'],
  CI: ['ivory coast'],
  CD: ['democratic republic of the congo', 'drc'],
  MO: ['macau'],
  VN: ['viet nam'],
  MM: ['burma'],
  SZ: ['swaziland'],
  MK: ['macedonia'],
  CV: ['cape verde'],
  TL: ['east timor'],
  VA: ['vatican', 'holy see'],
  CN: ['mainland china', 'prc'],
};

/** Text for matching: no accents or punctuation, lower case ("Côte d'Ivoire" → "cote d ivoire"). */
export const plainText = (text: string) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const SEARCHABLE = COUNTRIES.map((country) => ({
  country,
  name: plainText(country.name),
  also: ALSO_CALLED[country.code] ?? [],
}));

/**
 * Countries matching what someone typed, best first: the country it names
 * exactly ("uk"), names that start with it, the name people mean by a short
 * one ("kor" → South Korea), names with a word that starts with it, its code
 * or currency, then names that merely contain it. Everything when nothing is
 * typed.
 */
export function searchCountries(query: string): readonly Country[] {
  const typed = plainText(query);
  if (!typed) return COUNTRIES;
  const scored: { country: Country; score: number }[] = [];
  SEARCHABLE.forEach(({ country, name, also }) => {
    let score: number | null = null;
    if (name === typed || also.includes(typed)) score = 0;
    else if (name.startsWith(typed)) score = 1;
    else if (also.some((other) => other.startsWith(typed))) score = 2;
    else if (name.split(' ').some((word) => word.startsWith(typed))) score = 3;
    else if (typed === country.code.toLowerCase() || typed === country.currency.toLowerCase()) score = 4;
    else if (name.includes(typed) || also.some((other) => other.includes(typed))) score = 5;
    if (score !== null) scored.push({ country, score });
  });
  return scored.sort((a, b) => a.score - b.score).map(({ country }) => country);
}

/** Whether some text is a country's name, like the "Japan" in "Kyoto, Japan". */
export const isCountryName = (text: string) => {
  const typed = plainText(text);
  return Boolean(typed) && SEARCHABLE.some(({ name, also }) => name === typed || also.includes(typed));
};

/** The country's flag emoji, built from its two letters (🇲🇾 for MY). */
export const countryFlag = (code: string) =>
  /^[A-Za-z]{2}$/.test(code)
    ? String.fromCodePoint(...code.toUpperCase().split('').map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65))
    : '🏳️';

/**
 * A sensible first guess at where someone lives, from the region in their
 * browser language (en-MY → Malaysia). Falls back to `fallback`.
 */
export const guessHomeCountry = (fallback = 'US') => {
  const languages = typeof navigator !== 'undefined' ? [...(navigator.languages || []), navigator.language] : [];
  for (const language of languages) {
    const region = language?.split('-').find((part, index) => index > 0 && /^[A-Za-z]{2}$/.test(part));
    if (region && findCountry(region)) return region.toUpperCase();
  }
  return fallback;
};
