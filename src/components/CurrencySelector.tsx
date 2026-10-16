import { CloudOff, Loader2, RefreshCw } from 'lucide-react';
import { clsx } from 'clsx';
import { useCurrency } from '../contexts/CurrencyContext';
import { CURRENCIES, currencyMeta } from '../lib/currencyCatalog';
import type { Currency } from '../lib/currency';

function CurrencySelect({
  value,
  onChange,
  ariaLabel,
}: {
  value: Currency;
  onChange: (currency: Currency) => void;
  ariaLabel: string;
}) {
  return (
    <select
      className="editorial-input w-full"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      aria-label={ariaLabel}
    >
      {CURRENCIES.map((option) => (
        <option key={option.code} value={option.code}>
          {option.code} — {option.name}
        </option>
      ))}
    </select>
  );
}

/** Settings: choose home + trip currencies and refresh the rate. */
export function CurrencyPairSettings() {
  const {
    homeCurrency,
    tripCurrency,
    setHomeCurrency,
    setTripCurrency,
    rates,
    refreshRates,
    rateLabel,
    rateFreshness,
    isTripBound,
  } = useCurrency();

  const homeMeta = currencyMeta(homeCurrency);
  const tripMeta = currencyMeta(tripCurrency);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            Home currency
          </label>
          <CurrencySelect value={homeCurrency} onChange={setHomeCurrency} ariaLabel="Home currency" />
          <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
            {homeMeta.name} ({homeMeta.symbol})
          </p>
        </div>
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--ink-muted)' }}>
            Trip currency
          </label>
          <CurrencySelect value={tripCurrency} onChange={setTripCurrency} ariaLabel="Trip currency" />
          <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
            {tripMeta.name} ({tripMeta.symbol})
          </p>
        </div>
      </div>

      <div
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl px-4 py-3"
        style={{ backgroundColor: 'var(--bg)', border: '1px solid var(--border)' }}
      >
        <div>
          <p className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>{rateLabel}</p>
          <p
            className="text-xs mt-1 inline-flex items-center gap-1.5"
            style={{ color: rateFreshness.tone === 'offline' ? 'var(--accent)' : 'var(--ink-muted)' }}
          >
            {rateFreshness.tone === 'offline' && <CloudOff className="w-3.5 h-3.5" />}
            {rateFreshness.label}
          </p>
          <p className="text-xs mt-1" style={{ color: 'var(--ink-muted)' }}>
            {isTripBound
              ? 'Saved with this trip. Other trips keep their own pair.'
              : 'New trips start from this pair and can change it any time.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refreshRates()}
          disabled={rates.isLoading}
          className="pill-btn pill-soft justify-center shrink-0"
        >
          {rates.isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          Refresh rate
        </button>
      </div>
    </div>
  );
}

/** Budget page: compact home/trip display toggle with quiet rate text. */
export function BudgetCurrencyToggle({ compact = false }: { compact?: boolean }) {
  const { currency, setCurrency, homeCurrency, tripCurrency, rateFreshness } = useCurrency();

  const options: Array<{ code: Currency; role: 'Home' | 'Trip' }> =
    homeCurrency === tripCurrency
      ? [{ code: homeCurrency, role: 'Home' }]
      : [
          { code: homeCurrency, role: 'Home' },
          { code: tripCurrency, role: 'Trip' },
        ];

  // With one currency there is nothing to switch, so a lone button would only look pressable.
  if (options.length === 1) {
    return compact ? null : (
      <p className="tt-currency-single">Amounts in <span className="tt-mono">{homeCurrency}</span></p>
    );
  }

  return (
    <div className="tt-currency">
      <div className="tt-segmented" role="group" aria-label="Show wallet in">
        {options.map((option) => {
          const selected = currency === option.code;
          return (
            <button
              key={`${option.role}-${option.code}`}
              type="button"
              onClick={() => setCurrency(option.code)}
              className={clsx(selected && 'is-active')}
              aria-pressed={selected}
            >
              <span className="tt-mono">{option.code}</span>
              <small>{option.role}</small>
            </button>
          );
        })}
      </div>
      {compact ? (
        rateFreshness.tone === 'offline' && <span className="tt-currency-offline"><CloudOff aria-hidden="true" /> Offline rate</span>
      ) : <BudgetExchangeRate />}
    </div>
  );
}

export function BudgetExchangeRate() {
  const { rates, rateLabel, rateFreshness, homeCurrency, tripCurrency } = useCurrency();
  if (homeCurrency === tripCurrency) return null;
  return (
      <p className="tt-currency-rate">
        <span>{rates.isLoading ? 'Updating rate…' : rateLabel}</span>
        <span className={clsx(rateFreshness.tone === 'offline' && 'is-offline')}>
          {rateFreshness.tone === 'offline' && <CloudOff className="w-3 h-3" aria-hidden="true" />}
          {rateFreshness.label}
        </span>
      </p>
  );
}
