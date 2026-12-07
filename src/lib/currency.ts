import { FALLBACK_RATES_DATE, FALLBACK_USD_RATES } from './fallbackRates';

/** An ISO 4217 code such as MYR, CNY or JPY. */
export type CurrencyCode = string;

/**
 * One exchange-rate table for every currency, as units per 1 US dollar.
 * Any pair converts through it: MYR → JPY is usd.JPY / usd.MYR.
 */
export interface ExchangeRates {
  usd: Record<CurrencyCode, number>;
  lastUpdated: number;
  /** live: fetched just now · saved: an earlier fetch · offline: the bundled snapshot. */
  source: 'live' | 'saved' | 'offline';
  isLoading: boolean;
}

const CACHE_KEY = 'exchange-rates-usd';
/** Rate feeds publish once a day, so an hour-old table is still current. */
const FRESH_FOR_MS = 60 * 60 * 1000;

const PRIMARY_FEED = 'https://open.er-api.com/v6/latest/USD';
const BACKUP_FEED = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json';

const cleanTable = (rates: Record<string, unknown>): Record<CurrencyCode, number> => {
  const table: Record<CurrencyCode, number> = {};
  for (const [code, value] of Object.entries(rates)) {
    const upper = code.toUpperCase();
    const rate = Number(value);
    if (/^[A-Z]{3}$/.test(upper) && Number.isFinite(rate) && rate > 0) table[upper] = rate;
  }
  table.USD = 1;
  return table;
};

export const offlineRates = (): ExchangeRates => ({
  usd: { ...FALLBACK_USD_RATES, USD: 1 },
  lastUpdated: Date.parse(FALLBACK_RATES_DATE),
  source: 'offline',
  isLoading: false,
});

/** The last table this device fetched, topped up with the bundled snapshot. */
export const savedRates = (): ExchangeRates | null => {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { usd?: Record<string, unknown>; lastUpdated?: number };
    if (!parsed.usd || typeof parsed.lastUpdated !== 'number') return null;
    return {
      usd: { ...FALLBACK_USD_RATES, ...cleanTable(parsed.usd) },
      lastUpdated: parsed.lastUpdated,
      source: 'saved',
      isLoading: false,
    };
  } catch {
    return null;
  }
};

/** What to show before the first fetch finishes: saved rates, else the snapshot. */
export const initialRates = (): ExchangeRates => ({ ...(savedRates() ?? offlineRates()), isLoading: true });

const requestJson = async (url: string, timeoutMs = 8000) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`Rate request failed: ${response.status}`);
    return await response.json() as unknown;
  } finally {
    clearTimeout(timeoutId);
  }
};

const fetchLiveTable = async (): Promise<Record<CurrencyCode, number>> => {
  try {
    const data = await requestJson(PRIMARY_FEED) as { result?: string; rates?: Record<string, unknown> };
    if (data.result === 'success' && data.rates) return cleanTable(data.rates);
    throw new Error('Primary rate feed returned no rates');
  } catch (primaryError) {
    const data = await requestJson(BACKUP_FEED) as { usd?: Record<string, unknown> };
    if (data.usd) return cleanTable(data.usd);
    throw primaryError;
  }
};

/**
 * Current rates for every currency. Uses this device's saved table while it
 * is under an hour old (unless `force`), and never fails: offline it falls
 * back to the saved table, then to the bundled snapshot.
 */
export async function fetchExchangeRates(force = false): Promise<ExchangeRates> {
  const saved = savedRates();
  if (!force && saved && Date.now() - saved.lastUpdated < FRESH_FOR_MS) return saved;

  try {
    const usd = await fetchLiveTable();
    const lastUpdated = Date.now();
    localStorage.setItem(CACHE_KEY, JSON.stringify({ usd, lastUpdated }));
    return { usd: { ...FALLBACK_USD_RATES, ...usd }, lastUpdated, source: 'live', isLoading: false };
  } catch (error) {
    console.error('Failed to fetch exchange rates:', error);
    return saved ?? offlineRates();
  }
}

/** How many `to` one `from` buys, or null when either currency has no rate. */
export function rateBetween(from: CurrencyCode, to: CurrencyCode, rates: ExchangeRates): number | null {
  if (from === to) return 1;
  const fromPerUsd = rates.usd[from];
  const toPerUsd = rates.usd[to];
  if (!fromPerUsd || !toPerUsd) return null;
  return toPerUsd / fromPerUsd;
}

/** Converts an amount, or returns null when there is no rate for the pair. */
export function convertCurrency(amount: number, from: CurrencyCode, to: CurrencyCode, rates: ExchangeRates): number | null {
  const rate = rateBetween(from, to, rates);
  return rate === null ? null : amount * rate;
}

const intlPart = (code: CurrencyCode, display: 'narrowSymbol' | 'symbol') => {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency: code, currencyDisplay: display })
      .formatToParts(1)
      .find((part) => part.type === 'currency')?.value ?? code;
  } catch {
    return code;
  }
};

/** The short sign people write by hand: RM, ¥, $, €, ₩, ฿. */
export const narrowSymbol = (code: CurrencyCode) => intlPart(code, 'narrowSymbol');

/** The sign that stays clear when currencies share a short one: CN¥, A$, SGD. */
export const distinctSymbol = (code: CurrencyCode) => intlPart(code, 'symbol');

/** Decimal places the currency is normally written with (0 for yen and won). */
export const currencyDecimals = (code: CurrencyCode) => {
  try {
    return new Intl.NumberFormat('en', { style: 'currency', currency: code }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
};

export const currencyName = (code: CurrencyCode) => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'currency' }).of(code) ?? code;
  } catch {
    return code;
  }
};

/**
 * Labels for a set of currencies shown side by side: each gets its short
 * sign unless another one in the set shares it, then the clearer one.
 * A Malaysia → China trip gets RM and ¥; a China + Japan trip gets CN¥ and ¥.
 */
export function currencyLabels(codes: CurrencyCode[]): Record<CurrencyCode, string> {
  const unique = Array.from(new Set(codes));
  const labels: Record<CurrencyCode, string> = {};
  for (const code of unique) {
    const narrow = narrowSymbol(code);
    const shared = unique.some((other) => other !== code && narrowSymbol(other) === narrow);
    labels[code] = shared ? distinctSymbol(code) : narrow;
  }
  return labels;
}

/** Words people use for a currency besides its code and signs. */
const CURRENCY_WORDS: Record<CurrencyCode, string[]> = {
  CNY: ['RMB', 'yuan', '元', '块'],
  MYR: ['RM', 'ringgit'],
  JPY: ['yen', '円'],
  KRW: ['won', '원'],
  USD: ['US$', 'dollar', 'dollars'],
  EUR: ['euro', 'euros'],
  GBP: ['pound', 'pounds'],
  THB: ['baht'],
  IDR: ['Rp', 'rupiah'],
  VND: ['dong'],
  PHP: ['peso', 'pesos'],
  INR: ['rupee', 'rupees', 'Rs'],
  SGD: ['S$'],
  TWD: ['NT$'],
  HKD: ['HK$'],
  AUD: ['A$', 'AU$'],
  NZD: ['NZ$'],
  CAD: ['C$', 'CA$'],
};

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Letters next to a word token mean it is part of another word ("RM" in
 * "RMB"). Currency codes only count in capitals, so "a cup of tea" is not
 * Cuban pesos and "try" is not Turkish lira.
 */
const tokenPattern = (token: string, isCode: boolean) =>
  /^[A-Za-z]+$/.test(token)
    ? new RegExp(`(^|[^A-Za-z])${escapeRegExp(token)}([^A-Za-z]|$)`, isCode ? '' : 'i')
    : new RegExp(escapeRegExp(token));

/**
 * Which currency a piece of cost text is written in: "150 RMB" → CNY,
 * "RM 1,200 / pax" → MYR, "¥45" → the first of `candidates` whose sign is ¥.
 * The trip's own `candidates` are tried first, with longer, more specific
 * marks winning, so "A$" beats "$". After that, unmistakable names of common
 * currencies count on any trip ("3,000 yen" in a Korea plan is still yen).
 * Returns null when the text names no currency at all.
 */
export function detectCurrency(text: string, candidates: CurrencyCode[]): CurrencyCode | null {
  const marks: Array<{ token: string; code: CurrencyCode; order: number }> = [];
  candidates.forEach((code, order) => {
    const tokens = new Set([code, distinctSymbol(code), narrowSymbol(code), ...(CURRENCY_WORDS[code] ?? [])]);
    tokens.forEach((token) => { if (token) marks.push({ token, code, order }); });
  });
  marks.sort((a, b) => b.token.length - a.token.length || a.order - b.order);
  const fromTrip = marks.find(({ token, code }) => tokenPattern(token, token === code).test(text))?.code;
  if (fromTrip) return fromTrip;

  const named = Object.entries(CURRENCY_WORDS)
    .flatMap(([code, words]) => [code, ...words].map((token) => ({ token, code })))
    .sort((a, b) => b.token.length - a.token.length);
  return named.find(({ token, code }) => tokenPattern(token, token === code).test(text))?.code ?? null;
}

/** All the numbers in a piece of text, ignoring thousands commas. */
export const numbersIn = (text: string) =>
  (text.replace(/,(?=\d{3}\b)/g, '').match(/\d+(\.\d+)?/g) ?? []).map(Number).filter(Number.isFinite);

/** Rounds for display in a currency's usual precision, with grouping. */
export function formatAmount(amount: number, code: CurrencyCode, decimals = 0) {
  const digits = Math.min(decimals, currencyDecimals(code));
  return amount.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
