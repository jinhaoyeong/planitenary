import { RefreshCw, Loader2 } from 'lucide-react';
import { clsx } from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';
import type { TripMoney } from '../hooks/useTripMoney';
import { currencyName, rateBetween } from '../lib/currency';

/** "1 MYR = 1.60 CNY" for the trip's home and main local currency. */
const rateText = (money: TripMoney, compact = false) => {
  const rate = rateBetween(money.home, money.local, money.rates);
  if (rate === null || money.home === money.local) return null;
  // Small rates (1 MYR = 0.21 USD) read better the other way round.
  const [from, to, value] = rate >= 0.1 ? [money.home, money.local, rate] : [money.local, money.home, 1 / rate];
  const digits = value >= 100 ? 0 : 2;
  const shown = value.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return compact ? shown : `1 ${from} = ${shown} ${to}`;
};

function updatedText(money: TripMoney): string {
  if (money.rates.source === 'offline') {
    return `Offline rates from ${new Date(money.rates.lastUpdated).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  }
  const diff = Date.now() - money.rates.lastUpdated;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  if (minutes < 1) return 'Updated just now';
  if (minutes < 60) return `Updated ${minutes}m ago`;
  if (hours < 24) return `Updated ${hours}h ago`;
  return 'Updated 1d+ ago';
}

export function CurrencySelector({ money }: { money: TripMoney }) {
  const rate = rateText(money);

  return (
    <div className="flex items-center gap-2 sm:gap-3">
      {/* Currency Toggle */}
      <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-1 flex gap-1 shrink-0">
        {money.options.map((code) => (
          <button
            key={code}
            onClick={() => money.setDisplay(code)}
            title={currencyName(code)}
            className={clsx(
              "px-2.5 sm:px-3 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center gap-1.5 sm:gap-2 min-w-[60px] sm:min-w-[80px] justify-center",
              money.display === code
                ? "bg-emerald-500 text-white shadow-md shadow-emerald-500/20"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
            )}
          >
            <span className="text-base sm:text-lg">{money.flag(code)}</span>
            <span className="text-xs sm:text-sm">{code}</span>
          </button>
        ))}
      </div>

      {/* Rate Display & Refresh */}
      {rate && (
        <div className="relative group shrink-0">
          <button
            onClick={() => void money.refreshRates()}
            disabled={money.rates.isLoading}
            className={clsx(
              "bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-medium transition-all",
              "hover:border-emerald-300 dark:hover:border-emerald-600 flex items-center gap-1.5 sm:gap-2",
              money.rates.isLoading && "opacity-50 cursor-not-allowed"
            )}
            title={rate}
          >
            {money.rates.isLoading ? (
              <Loader2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-400 group-hover:text-emerald-500 transition-colors" />
            )}
            <span className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm">{rate}</span>
          </button>

          {/* Last Updated Tooltip */}
          <AnimatePresence>
            {!money.rates.isLoading && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap hidden sm:block"
              >
                <div className="bg-slate-900 text-white text-xs px-2 py-1 rounded-lg">
                  {updatedText(money)}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

export function CompactCurrencySelector({ money }: { money: TripMoney }) {
  const rate = rateText(money, true);

  return (
    <div className="flex items-center gap-2 justify-center w-full">
      {/* Compact Toggle */}
      <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 flex shrink-0">
        {money.options.map((code) => (
          <button
            key={code}
            onClick={() => money.setDisplay(code)}
            className={clsx(
              "px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1",
              money.display === code
                ? "bg-emerald-500 text-white"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700"
            )}
          >
            <span>{money.flag(code)}</span>
            <span>{code}</span>
          </button>
        ))}
      </div>

      {/* Rate Display */}
      {rate && (
        <div className="relative group shrink-0">
          <button
            onClick={() => void money.refreshRates()}
            disabled={money.rates.isLoading}
            className={clsx(
              "bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium transition-all",
              "hover:border-emerald-300 dark:hover:border-emerald-600 flex items-center gap-1",
              money.rates.isLoading && "opacity-50 cursor-not-allowed"
            )}
            title={rateText(money) ?? undefined}
          >
            {money.rates.isLoading ? (
              <Loader2 className="w-3 h-3 text-slate-400 animate-spin" />
            ) : (
              <RefreshCw className="w-3 h-3 text-slate-400" />
            )}
            <span className="text-slate-600 dark:text-slate-300">{rate}</span>
          </button>
        </div>
      )}
    </div>
  );
}
