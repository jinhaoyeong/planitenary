import React, { useEffect } from 'react';
import { flushSync } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Plane, Hotel, Train, Utensils, Ticket, CreditCard, DollarSign, Edit2, Save, Plus, X, Wallet, Receipt, ChevronDown } from 'lucide-react';
import type { Itinerary } from '../data';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { clsx } from 'clsx';
import { useCurrency } from '../contexts/CurrencyContext';
import { useAuth } from '../contexts/AuthContext';
import { BudgetCurrencyToggle, BudgetExchangeRate } from './CurrencySelector';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { PageHeader, Segmented } from './PageHeader';
import { convertCurrency } from '../lib/currency';
import { currencyMeta } from '../lib/currencyCatalog';
import { sanitizeTripProfile } from '../lib/tripProfile';
import { plannedBudgetDays } from '../lib/tripDuration';
import {
  categoryRange,
  parseBudgetItemCost,
  sanitizeBudgetDocument,
  type BudgetCategoryKey,
  type BudgetItem,
  type CustomBudget,
  type ExpenseRecord,
} from '../../supabase/functions/_shared/budgetDocument';
import {
  hydrateTripBudget,
  saveTripBudget,
  writeBudgetCache,
} from '../lib/tripBudget';

export type { CustomBudget, ExpenseRecord };

interface BudgetRange {
  min: number;
  max: number;
}

interface PendingBudgetSave {
  tripId: string;
  mode: 'server' | 'local';
  budget: CustomBudget;
  serialized: string;
}

const createDefaultBudget = (
  transportMYR: number,
  foodMYR: number,
  activitiesMYR: number,
  costs: {
    transport: { details: BudgetItem[] };
    food: { details: BudgetItem[] };
    activities: { details: BudgetItem[] };
  }
): CustomBudget => ({
  flights: {
    min: 1200,
    max: 2000,
    items: [
      { id: 'def-flight-1', label: 'Round-trip transport', cost: 'Add estimate' },
      { id: 'def-flight-2', label: 'Baggage & extras', cost: 'Add estimate' }
    ]
  },
  accommodation: {
    min: 1500,
    max: 3000,
    items: [
      { id: 'def-acc-1', label: 'Average nightly rate', cost: 'Add estimate' },
      { id: 'def-acc-2', label: 'Number of nights', cost: 'Add estimate' }
    ]
  },
  transportation: { min: transportMYR + 200, max: transportMYR + 500, items: costs.transport.details },
  food: { min: foodMYR + 500, max: foodMYR + 1000, items: costs.food.details },
  activities: { min: activitiesMYR, max: activitiesMYR + 300, items: costs.activities.details },
  misc: {
    min: 500,
    max: 1000,
    items: [
      { id: 'def-misc-1', label: 'eSIM / Roaming', cost: 'RM 80' },
      { id: 'def-misc-2', label: 'Souvenirs', cost: 'RM 300' }
    ]
  },
  expenses: []
});

/**
 * Two clicks or taps on the same figure inside this window open it in place.
 * Timed here rather than left to `dblclick`, which some phone browsers never send.
 */
const DOUBLE_TAP_MS = 400;

/**
 * "Number of nights" holds a count, not money. It is stored as "5 Nights",
 * which `parseBudgetItemCost` leaves out of the totals.
 */
const isNightCount = (item: BudgetItem) => /nights/i.test(item.cost) || /^number of nights$/i.test(item.label.trim());
const nightCount = (cost: string): number | null => {
  const match = cost.match(/\d+/);
  return match ? Number(match[0]) : null;
};

/** Whole units only, as the ranges have always been typed. Spaces and commas are dropped. */
const readAmountInput = (value: string): string | null => {
  const digits = value.replace(/[\s,]/g, '');
  return /^\d*$/.test(digits) ? digits : null;
};

type AmountInputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  /** The stored figure in the wallet's currency; null while it is still a placeholder. */
  amount: number | null;
  onAmountChange: (value: string) => void;
};

/**
 * An amount field that keeps what was typed while it has focus. The budget is
 * stored in MYR, so the figure read back after converting can land a unit away
 * from what was typed; reading it back mid-word would rewrite the field under
 * the cursor.
 */
const AmountInput = ({ amount, onAmountChange, onFocus, onBlur, ...props }: AmountInputProps) => {
  const shown = amount === null ? '' : String(amount);
  const [draft, setDraft] = React.useState(shown);
  const focusedRef = React.useRef(false);

  React.useEffect(() => {
    if (!focusedRef.current) setDraft(shown);
  }, [shown]);

  return (
    <input
      {...props}
      type="text"
      inputMode="numeric"
      value={draft}
      onFocus={(event) => {
        focusedRef.current = true;
        event.currentTarget.select();
        onFocus?.(event);
      }}
      onBlur={(event) => {
        focusedRef.current = false;
        setDraft(shown);
        onBlur?.(event);
      }}
      onChange={(event) => {
        const next = readAmountInput(event.target.value);
        if (next === null) return;
        setDraft(next);
        onAmountChange(next);
      }}
    />
  );
};

/**
 * One item's figure, opened in place by a double tap. Enter or leaving the
 * field keeps it; Escape puts it back.
 */
const InlineItemAmount = ({ amount, label, onCommit, onClose }: {
  amount: number | null;
  label: string;
  onCommit: (value: string) => void;
  onClose: () => void;
}) => {
  const initial = amount === null ? '' : String(amount);
  const [draft, setDraft] = React.useState(initial);
  const cancelledRef = React.useRef(false);

  return (
    <input
      autoFocus
      type="text"
      inputMode="numeric"
      enterKeyHint="done"
      value={draft}
      placeholder="0"
      onFocus={(event) => event.currentTarget.select()}
      onChange={(event) => {
        const next = readAmountInput(event.target.value);
        if (next !== null) setDraft(next);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') cancelledRef.current = true;
        if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur();
      }}
      onBlur={() => {
        if (!cancelledRef.current && draft !== initial) onCommit(draft);
        onClose();
      }}
      className="editorial-input is-compact tt-budget-inline-input"
      aria-label={label}
    />
  );
};

/** A category's range, opened in place by a double tap. Leaving both fields keeps it. */
const InlineRange = ({ min, max, title, currencySymbol, onCommit, onClose }: {
  min: number;
  max: number;
  title: string;
  currencySymbol: string;
  onCommit: (range: { min: string; max: string }) => void;
  onClose: () => void;
}) => {
  const [draft, setDraft] = React.useState({ min: String(min), max: String(max) });
  const cancelledRef = React.useRef(false);
  const maxRef = React.useRef<HTMLInputElement>(null);

  const change = (field: 'min' | 'max', value: string) => {
    const next = readAmountInput(value);
    if (next !== null) setDraft((previous) => ({ ...previous, [field]: next }));
  };

  return (
    <div
      className="tt-budget-range-edit"
      onBlur={(event) => {
        // Moving between the two fields is still editing.
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        if (!cancelledRef.current) onCommit(draft);
        onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          cancelledRef.current = true;
          (event.target as HTMLElement).blur();
        }
      }}
    >
      <span>Range ({currencySymbol})</span>
      <input
        autoFocus
        type="text"
        inputMode="numeric"
        enterKeyHint="next"
        value={draft.min}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => change('min', event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') maxRef.current?.focus();
        }}
        className="editorial-input is-compact"
        placeholder="Min"
        aria-label={`${title} minimum`}
      />
      <input
        ref={maxRef}
        type="text"
        inputMode="numeric"
        enterKeyHint="done"
        value={draft.max}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => change('max', event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
        className="editorial-input is-compact"
        placeholder="Max"
        aria-label={`${title} maximum`}
      />
    </div>
  );
};

type InlineEdit = { kind: 'range' } | { kind: 'item'; id: string };

interface BudgetCardProps {
  title: string;
  range: string;
  description: string;
  icon: React.ElementType;
  /** The category's share of the whole trip, from the middle of each range. */
  share: number;
  details?: BudgetItem[];
  /** The saved range in the wallet's currency. */
  min: number;
  max: number;
  isEditing: boolean;
  /** Double tap to edit in place; off while the saved budget is still loading. */
  canEditInPlace: boolean;
  onUpdateRange: (type: 'min' | 'max', value: string) => void;
  onAddItem: (category: BudgetCategoryKey) => void;
  onUpdateItem: (id: string, field: 'label' | 'cost', value: string) => void;
  /** Sets an item's figure from what was typed; an empty value goes back to "Add estimate". */
  onUpdateItemAmount: (id: string, value: string) => void;
  onDeleteItem: (id: string) => void;
  categoryKey: BudgetCategoryKey;
  currencySymbol: string;
  getDisplayItemCost: (item: BudgetItem) => string;
  getItemAmount: (item: BudgetItem) => number | null;
  getItemUnit: (item: BudgetItem) => string;
  isCompact: boolean;
  isExpanded: boolean;
  onToggle: () => void;
  onExpand: () => void;
  onCollapse: () => void;
}

const BudgetCard = ({
  title,
  range,
  description,
  icon: Icon,
  share,
  details,
  min,
  max,
  isEditing,
  canEditInPlace,
  onUpdateRange,
  onAddItem,
  onUpdateItem,
  onUpdateItemAmount,
  onDeleteItem,
  categoryKey,
  currencySymbol,
  getDisplayItemCost,
  getItemAmount,
  getItemUnit,
  isCompact,
  isExpanded,
  onToggle,
  onExpand,
  onCollapse,
}: BudgetCardProps) => {
  const detailsId = React.useId();
  const [openInPlace, setOpenInPlace] = React.useState<InlineEdit | null>(null);
  // The Edit budget form already shows every field, so nothing opens in place beside it.
  const canTapToEdit = canEditInPlace && !isEditing;
  const inPlace = canTapToEdit ? openInPlace : null;
  const lastTapRef = React.useRef<{ key: string; at: number } | null>(null);

  const isSecondTap = (key: string, event: React.MouseEvent) => {
    const at = event.timeStamp;
    const last = lastTapRef.current;
    if (last?.key === key && at - last.at < DOUBLE_TAP_MS) {
      lastTapRef.current = null;
      return true;
    }
    lastTapRef.current = { key, at };
    return false;
  };

  // Rendered inside the tap itself, so a phone raises its keyboard for the new field.
  const openField = (target: InlineEdit) => {
    flushSync(() => {
      if (isCompact) onExpand();
      setOpenInPlace(target);
    });
  };

  const collapseTimerRef = React.useRef<number | undefined>(undefined);
  React.useEffect(() => () => window.clearTimeout(collapseTimerRef.current), []);

  const tapRange = (event: React.MouseEvent) => {
    if (!canTapToEdit) return;
    const secondTap = isSecondTap('range', event);
    if (isCompact) {
      // On a phone the range sits in the category's toggle. Closing an open
      // category at once would shift the page under the second tap, so a tap
      // there waits out the double-tap window first.
      window.clearTimeout(collapseTimerRef.current);
      if (secondTap || isExpanded) event.stopPropagation();
      if (!secondTap && isExpanded) collapseTimerRef.current = window.setTimeout(onCollapse, DOUBLE_TAP_MS);
    }
    if (secondTap) openField({ kind: 'range' });
  };

  const tapItem = (id: string, event: React.MouseEvent) => {
    if (!canTapToEdit || !isSecondTap(`item:${id}`, event)) return;
    openField({ kind: 'item', id });
  };

  const commitRange = (next: { min: string; max: string }) => {
    let nextMin = Number(next.min || 0);
    let nextMax = Number(next.max || 0);
    if (nextMin > nextMax) [nextMin, nextMax] = [nextMax, nextMin];
    if (nextMin !== min) onUpdateRange('min', String(nextMin));
    if (nextMax !== max) onUpdateRange('max', String(nextMax));
  };

  const closeInPlace = () => setOpenInPlace(null);
  const tapHint = isCompact ? 'Double-tap to edit' : 'Double-click to edit';

  return (
    <article className={clsx('tt-budget-card', isCompact && 'is-compact', isExpanded && 'is-expanded')}>
      {isCompact ? (
        <h3 className="tt-budget-category-heading">
          <button type="button" className="tt-budget-category-toggle" onClick={onToggle} aria-expanded={isExpanded} aria-controls={detailsId}>
            <span className="tt-budget-card-icon"><Icon aria-hidden="true" /></span>
            <span className="tt-budget-category-label">
              <span className="tt-budget-category-line">
                <span className="tt-budget-category-name">{title}</span>
                <span className={clsx('tt-budget-category-range', canTapToEdit && 'is-editable')} onClick={tapRange}>
                  {range}
                </span>
              </span>
              <span className="tt-budget-bar" aria-hidden="true"><span style={{ width: `${share}%` }} /></span>
              <span className="sr-only">, about {share}% of the trip</span>
            </span>
            <ChevronDown className="tt-budget-chevron" aria-hidden="true" />
          </button>
        </h3>
      ) : (
        <header className="tt-budget-card-head">
          <span className="tt-budget-card-icon"><Icon aria-hidden="true" /></span>
          <h3>{title}</h3>
          <span className="tt-budget-share" title="Share of the trip">{share}%</span>
        </header>
      )}

      <div id={detailsId} className="tt-budget-card-details" hidden={isCompact && !isExpanded}>

        {isEditing ? (
          <div className="tt-budget-range-edit">
            <span>Range ({currencySymbol})</span>
            <AmountInput
              amount={min}
              onAmountChange={(value) => onUpdateRange('min', value)}
              className="editorial-input is-compact"
              placeholder="Min"
              aria-label={`${title} minimum`}
            />
            <AmountInput
              amount={max}
              onAmountChange={(value) => onUpdateRange('max', value)}
              className="editorial-input is-compact"
              placeholder="Max"
              aria-label={`${title} maximum`}
            />
          </div>
        ) : inPlace?.kind === 'range' ? (
          <InlineRange
            min={min}
            max={max}
            title={title}
            currencySymbol={currencySymbol}
            onCommit={commitRange}
            onClose={closeInPlace}
          />
        ) : !isCompact && (
          <>
            <div
              className={clsx('tt-budget-range', canTapToEdit && 'is-editable')}
              onClick={tapRange}
              title={canTapToEdit ? tapHint : undefined}
            >
              {range}
            </div>
            <div className="tt-budget-bar" aria-hidden="true"><span style={{ width: `${share}%` }} /></div>
          </>
        )}

        <p className="tt-budget-note">{description}</p>

        <div className="tt-budget-items">
          <h4>
            {details?.length ? 'Estimated costs' : 'No item estimates yet'}
            {/* Edit budget is the way in for a keyboard or a screen reader. */}
            {canTapToEdit && Boolean(details?.length) && <small aria-hidden="true">{tapHint}</small>}
          </h4>
          {details && details.map((detail, idx) => (
            isEditing && detail.id ? (
              <div key={detail.id} className="tt-budget-item-edit">
                <input
                  value={detail.label}
                  onChange={(e) => onUpdateItem(detail.id!, 'label', e.target.value)}
                  className="editorial-input is-compact"
                  placeholder="Item"
                  aria-label={`${title} item ${idx + 1} name`}
                />
                <AmountInput
                  amount={getItemAmount(detail)}
                  onAmountChange={(value) => onUpdateItemAmount(detail.id!, value)}
                  className="editorial-input is-compact"
                  style={{ textAlign: 'right' }}
                  placeholder={getItemUnit(detail)}
                  aria-label={`${title} item ${idx + 1} cost`}
                />
                <button type="button" onClick={() => onDeleteItem(detail.id!)} aria-label={`Remove ${detail.label}`}>
                  <X aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div
                key={detail.id || idx}
                className={clsx('tt-budget-item', canTapToEdit && detail.id && 'is-editable')}
                onClick={detail.id ? (event) => tapItem(detail.id, event) : undefined}
                title={canTapToEdit && detail.id ? tapHint : undefined}
              >
                <span>{detail.label}</span>
                <span>
                  {inPlace?.kind === 'item' && inPlace.id === detail.id ? (
                    <InlineItemAmount
                      amount={getItemAmount(detail)}
                      label={`${detail.label}, in ${getItemUnit(detail)}`}
                      onCommit={(value) => onUpdateItemAmount(detail.id, value)}
                      onClose={closeInPlace}
                    />
                  ) : getDisplayItemCost(detail)}
                </span>
              </div>
            )
          ))}

          {isEditing && (
            <button type="button" onClick={() => onAddItem(categoryKey)} className="tt-button is-quiet is-small tt-budget-add">
              <Plus aria-hidden="true" /> Add item
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

export const Budget = ({ itinerary }: { itinerary: Itinerary }) => {
  const isCompact = useMediaQuery('(max-width: 640px)');
  const [expandedCategory, setExpandedCategory] = React.useState<BudgetCategoryKey | null>(null);
  const [showSummaryDetails, setShowSummaryDetails] = React.useState(false);
  const summaryDetailsId = React.useId();
  const { user, isDemoUser, isLocalTestUser } = useAuth();
  const [activeView, setActiveView] = React.useState<'budget' | 'expenses'>('budget');
  const { currency, convert, toBase, rates, homeCurrency, tripCurrency } = useCurrency();
  const currencySymbol = currencyMeta(currency).symbol;
  const tripProfile = React.useMemo(() => sanitizeTripProfile(itinerary.tripProfile), [itinerary.tripProfile]);
  const plannedDays = React.useMemo(
    () => plannedBudgetDays(tripProfile, itinerary.days.length),
    [tripProfile, itinerary.days.length],
  );
  const [customBudget, setCustomBudget] = React.useState<CustomBudget>(createDefaultBudget(0, 0, 0, {
    transport: { details: [] },
    food: { details: [] },
    activities: { details: [] }
  }));

  const [isEditing, setIsEditing] = React.useState(false);
  const [showAddItemModal, setShowAddItemModal] = React.useState(false);
  const [addItemCategory, setAddItemCategory] = React.useState<BudgetCategoryKey | null>(null);
  const [draftItem, setDraftItem] = React.useState({ label: '', cost: '' });
  const [budgetNotice, setBudgetNotice] = React.useState<string | null>(null);
  const [budgetSaveError, setBudgetSaveError] = React.useState<string | null>(null);
  const [budgetLoading, setBudgetLoading] = React.useState(true);
  const [budgetSource, setBudgetSource] = React.useState<'estimate' | 'saved' | 'cache' | 'local'>('estimate');
  const saveReadyRef = React.useRef(false);
  const lastPersistedRef = React.useRef<string | null>(null);
  // The latest edit still waiting out the autosave delay.
  const pendingSaveRef = React.useRef<PendingBudgetSave | null>(null);
  const mountedRef = React.useRef(false);
  const serverMode = Boolean(isSupabaseConfigured() && user && !isDemoUser && !isLocalTestUser);

  const costs = React.useMemo(() => {
    let transportCost = 0;
    let foodCost = 0;
    let activityCost = 0;

    const transportDetails: BudgetItem[] = [];
    const foodDetails: BudgetItem[] = [];
    const activityDetails: BudgetItem[] = [];

    itinerary.days.forEach(day => {
      day.activities.forEach((activity, i) => {
        if (activity.cost) {
          const matches = activity.cost.match(/(\d+(\.\d+)?)/g);
          if (matches && matches.length > 0) {
            const values = matches.map(parseFloat);
            // Cost in itinerary is in RMB
            const costInRMB = values.reduce((a, b) => a + b, 0) / values.length;
            const costInMYR = convert(costInRMB, 'MYR');

            const item = { id: `auto-${day.day}-${i}`, label: activity.name, cost: activity.cost };
            if (activity.type === 'travel') {
              transportCost += costInMYR;
              transportDetails.push(item);
            } else if (activity.type === 'food') {
              foodCost += costInMYR;
              foodDetails.push(item);
            } else if (activity.type === 'sight' || activity.type === 'culture' || activity.type === 'nature') {
              activityCost += costInMYR;
              activityDetails.push(item);
            }
          }
        }
      });
    });

    return {
      transport: { total: transportCost, details: transportDetails },
      food: { total: foodCost, details: foodDetails },
      activities: { total: activityCost, details: activityDetails }
    };
  }, [itinerary, convert]);

  const transportMYR = Math.ceil(costs.transport.total);
  const foodMYR = Math.ceil(costs.food.total);
  const activitiesMYR = Math.ceil(costs.activities.total);

  useEffect(() => {
    let cancelled = false;
    saveReadyRef.current = false;
    lastPersistedRef.current = null;
    setBudgetLoading(true);
    setBudgetSaveError(null);
    setBudgetNotice(null);
    setBudgetSource('estimate');
    const defaultBudget = createDefaultBudget(transportMYR, foodMYR, activitiesMYR, costs);
    setCustomBudget(defaultBudget);

    const applyHydrated = (
      budget: CustomBudget | null,
      notice: string | null,
      source: 'estimate' | 'saved' | 'cache' | 'local' = 'estimate',
    ) => {
      if (cancelled) return;
      const next = budget ?? defaultBudget;
      lastPersistedRef.current = JSON.stringify(next);
      setCustomBudget(next);
      setBudgetNotice(notice);
      setBudgetSource(source);
      saveReadyRef.current = true;
      setBudgetLoading(false);
    };

    const run = async () => {
      const result = await hydrateTripBudget({
        tripId: itinerary.id,
        mode: serverMode ? 'server' : 'local',
      });
      if (cancelled) return;
      if (!result.ok) {
        applyHydrated(null, result.message);
        return;
      }
      if (result.kind === 'none') {
        applyHydrated(null, null);
        return;
      }
      if (result.kind === 'cache-fallback') {
        applyHydrated(result.budget, 'Showing a saved copy. We couldn’t reach your trip budget just now.', 'cache');
        return;
      }
      applyHydrated(
        result.budget,
        result.imported ? 'Budget saved to your trip.' : null,
        result.source === 'local' ? 'local' : 'saved',
      );
    };
    void run();

    if (!serverMode) {
      return () => {
        cancelled = true;
      };
    }

    const subscription = supabase
      .channel(`budgets-${itinerary.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'budgets', filter: `id=eq.${itinerary.id}` }, (payload) => {
        const nextPayload = payload.new as { data?: unknown; updated_at?: string } | null;
        const incoming = sanitizeBudgetDocument(nextPayload?.data);
        if (!incoming) return;
        const nextUpdatedAt = nextPayload?.updated_at || new Date().toISOString();
        writeBudgetCache(itinerary.id, incoming, { updatedAt: nextUpdatedAt, source: 'server' });
        lastPersistedRef.current = JSON.stringify(incoming);
        setCustomBudget((prev) => (JSON.stringify(incoming) === JSON.stringify(prev) ? prev : incoming));
        setBudgetSaveError(null);
      })
      .subscribe();

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
    // Draft placeholders read current itinerary cost hints; do not refetch the
    // server wallet when those derived numbers change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itinerary.id, serverMode]);

  const flushPendingBudget = React.useCallback(async () => {
    const pending = pendingSaveRef.current;
    if (!pending) return;
    // Taken before saving, so the timer and a page exit never save the same edit twice.
    pendingSaveRef.current = null;
    const saved = await saveTripBudget({
      tripId: pending.tripId,
      budget: pending.budget,
      mode: pending.mode,
    });
    // After leaving the page the edit is saved, but there is nothing left on screen to update.
    if (!mountedRef.current) return;
    if (!saved.ok) {
      setBudgetSaveError(saved.message);
      return;
    }
    lastPersistedRef.current = JSON.stringify(saved.budget);
    setBudgetSaveError(null);
    setBudgetSource(pending.mode === 'server' ? 'saved' : 'local');
    setBudgetNotice(saved.conflict ? 'This trip already had a saved budget, so that version was kept.' : null);
    if (JSON.stringify(saved.budget) !== pending.serialized) {
      setCustomBudget(saved.budget);
    }
  }, []);

  useEffect(() => {
    pendingSaveRef.current = null;
    if (!saveReadyRef.current) return;
    const budget = sanitizeBudgetDocument(customBudget);
    if (!budget) return;
    const serialized = JSON.stringify(budget);
    if (serialized === lastPersistedRef.current) return;

    pendingSaveRef.current = {
      tripId: itinerary.id,
      mode: serverMode ? 'server' : 'local',
      budget,
      serialized,
    };
    const timeout = window.setTimeout(() => {
      void flushPendingBudget();
    }, 1000);
    return () => window.clearTimeout(timeout);
  }, [customBudget, itinerary.id, serverMode, flushPendingBudget]);

  // Leaving the Budget tab, hiding the app or closing the page saves a waiting
  // edit straight away instead of dropping it with the autosave timer.
  useEffect(() => {
    mountedRef.current = true;
    const flush = () => {
      void flushPendingBudget();
    };
    const flushWhenHidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', flushWhenHidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', flushWhenHidden);
      mountedRef.current = false;
      flush();
    };
  }, [flushPendingBudget]);

  // A figure typed in the wallet's currency, kept to the cent in the MYR the
  // document stores, so it reads back as typed even from a currency like yen.
  const toStoredAmount = (amount: number) => toBase(amount * 100) / 100;

  // The one way an item's cost is written. `parseBudgetItemCost` only counts
  // an explicit RM amount, so a figure saved as "€ 45" would total as nothing.
  const storedItemCost = (amount: number) => `RM ${toStoredAmount(amount)}`;

  const updateRange = (category: BudgetCategoryKey, type: 'min' | 'max', value: string) => {
    const numValue = parseInt(value) || 0;
    const valueInMYR = toStoredAmount(numValue);
    setCustomBudget(prev => ({
      ...prev,
      [category]: {
        ...prev[category],
        [type]: valueInMYR
      }
    }));
  };

  const updateCustomItem = (category: BudgetCategoryKey, id: string, field: 'label' | 'cost', value: string) => {
    setCustomBudget(prev => ({
      ...prev,
      [category]: {
        ...prev[category],
        items: prev[category].items.map(item =>
          item.id === id ? { ...item, [field]: value } : item
        )
      }
    }));
  };

  const updateItemAmount = (category: BudgetCategoryKey, id: string, value: string) => {
    const item = customBudget[category].items.find((entry) => entry.id === id);
    const cost = value === ''
      ? 'Add estimate'
      : item && isNightCount(item) ? `${Number(value)} Nights` : storedItemCost(Number(value));
    updateCustomItem(category, id, 'cost', cost);
  };

  const [showAddExpenseModal, setShowAddExpenseModal] = React.useState(false);
  const [expenseDraft, setExpenseDraft] = React.useState<Partial<ExpenseRecord>>({
    description: '',
    amountMYR: 0,
    paidBy: 'You',
    category: 'general',
  });
  
  const handleAddExpense = () => {
    if (!expenseDraft.description || !expenseDraft.amountMYR) return;
    
    const newExpense: ExpenseRecord = {
      id: Date.now().toString(),
      description: expenseDraft.description,
      amountMYR: expenseDraft.amountMYR,
      amountCNY: convertCurrency(expenseDraft.amountMYR, 'MYR', 'CNY', rates),
      paidBy: expenseDraft.paidBy as 'You' | 'Travel partner',
      category: expenseDraft.category as BudgetCategoryKey | 'general',
      date: new Date().toISOString(),
    };

    setCustomBudget(prev => ({
      ...prev,
      expenses: [...(prev.expenses || []), newExpense]
    }));
    
    setShowAddExpenseModal(false);
    setExpenseDraft({
      description: '',
      amountMYR: 0,
      paidBy: 'You',
      category: 'general',
    });
  };

  const deleteExpense = (id: string) => {
    setCustomBudget(prev => ({
      ...prev,
      expenses: (prev.expenses || []).filter(e => e.id !== id)
    }));
  };

  const getExpensesTotal = () => {
    const expenses = customBudget.expenses || [];
    return expenses.reduce((sum, e) => sum + convert(e.amountMYR, 'MYR'), 0);
  };

  const deleteCustomItem = (category: BudgetCategoryKey, id: string) => {
    setCustomBudget(prev => ({
      ...prev,
      [category]: {
        ...prev[category],
        items: prev[category].items.filter((item) => item.id !== id)
      }
    }));
  };
  const openAddItemModal = (category: BudgetCategoryKey) => {
    setAddItemCategory(category);
    setDraftItem({ label: '', cost: '' });
    setShowAddItemModal(true);
  };

  const confirmAddCategoryItem = () => {
    if (!addItemCategory || !draftItem.label.trim()) return;
    const typedAmount = parseFloat(draftItem.cost.replace(/[^\d.]/g, ''));
    const formattedCost = Number.isFinite(typedAmount) ? storedItemCost(typedAmount) : 'Add estimate';

    setCustomBudget(prev => ({
      ...prev,
      [addItemCategory]: {
        ...prev[addItemCategory],
        items: [...prev[addItemCategory].items, { id: Date.now().toString(), label: draftItem.label.trim(), cost: formattedCost }]
      }
    }));
    setShowAddItemModal(false);
    setAddItemCategory(null);
    setDraftItem({ label: '', cost: '' });
  };

  const getCategoryItems = (category: BudgetCategoryKey) => {
    return customBudget[category]?.items || [];
  };

  // Helper to convert budget item cost to selected currency for display
  const getDisplayCost = (cost: string): string => {
    if (!/\d/.test(cost)) return cost || 'Add estimate';
    const costValue = parseBudgetItemCost(cost);
    // Budget items are stored in MYR format, so we convert to selected currency
    const convertedValue = Math.round(convert(costValue, 'MYR'));
    if (cost.includes('/ pax')) {
      return `${currencySymbol} ${convertedValue.toLocaleString()} / pax`;
    }
    if (/nights/i.test(cost)) {
      const nights = nightCount(cost);
      return `${nights} ${nights === 1 ? 'Night' : 'Nights'}`;
    }
    return `${currencySymbol} ${convertedValue.toLocaleString()}`;
  };

  // Helper to get raw cost for display in non-editing mode
  const getDisplayItemCost = (item: BudgetItem): string => {
    return getDisplayCost(item.cost);
  };

  // The figure an item shows, as a number to edit; null while it is still "Add estimate".
  const getItemAmount = (item: BudgetItem): number | null => {
    if (!/\d/.test(item.cost)) return null;
    return isNightCount(item) ? nightCount(item.cost) : Math.round(convert(parseBudgetItemCost(item.cost), 'MYR'));
  };

  // What an item's figure counts: money in the wallet's currency, or nights.
  const getItemUnit = (item: BudgetItem) => (isNightCount(item) ? 'nights' : currencySymbol);

  const getCategoryRange = (category: BudgetCategoryKey, fallbackMin: number, fallbackMax: number): BudgetRange => {
    const categoryData = customBudget[category];
    if (!categoryData) return { min: fallbackMin, max: fallbackMax };
    return categoryRange(categoryData);
  };

  const flightsRange = getCategoryRange('flights', customBudget.flights.min, customBudget.flights.max);
  const accommodationRange = getCategoryRange('accommodation', customBudget.accommodation.min, customBudget.accommodation.max);
  const transportationRange = getCategoryRange(
    'transportation',
    customBudget.transportation?.min || transportMYR,
    customBudget.transportation?.max || (transportMYR + 300)
  );
  const foodRange = getCategoryRange(
    'food',
    customBudget.food?.min || foodMYR,
    customBudget.food?.max || (foodMYR + 500)
  );
  const activitiesRange = getCategoryRange(
    'activities',
    customBudget.activities?.min || activitiesMYR,
    customBudget.activities?.max || (activitiesMYR + 200)
  );
  const miscRange = getCategoryRange('misc', customBudget.misc.min, customBudget.misc.max);

  const categoryLabels: Record<BudgetCategoryKey, string> = {
    flights: 'Flights',
    accommodation: 'Accommodation',
    transportation: 'Transportation',
    food: 'Food & Dining',
    activities: 'Activities',
    misc: 'Misc & Shopping'
  };

  const totalMin = flightsRange.min + accommodationRange.min + transportationRange.min + foodRange.min + activitiesRange.min + miscRange.min;
  const totalMax = flightsRange.max + accommodationRange.max + transportationRange.max + foodRange.max + activitiesRange.max + miscRange.max;

  const money = (value: number) => `${currencySymbol}${Math.round(value).toLocaleString()}`;
  const totalMiddle = (totalMin + totalMax) / 2;
  const shareOf = (range: BudgetRange) => (
    totalMiddle > 0 ? Math.round(((range.min + range.max) / 2 / totalMiddle) * 100) : 0
  );

  const spentTotal = getExpensesTotal();
  const plannedCeiling = convert(totalMax, 'MYR');
  const dailyAverage = plannedDays > 0
    ? Math.round(convert(Math.round((totalMin + totalMax) / 2), 'MYR') / plannedDays)
    : 0;
  const remainingBudget = plannedCeiling - spentTotal;
  const budgetTierLabel = tripProfile
    ? `${tripProfile.budgetTier.replace('-', ' ').replace(/^./, (character) => character.toUpperCase())} trip`
    : 'Mid-range comfort';

  const summaryFigures = (
    <>
      <div>
        <dt>Daily average</dt>
        <dd>{plannedDays > 0 ? `${currencySymbol}${dailyAverage.toLocaleString()}` : 'Add dates'}</dd>
      </div>
      <div>
        <dt>Spent so far</dt>
        <dd>{currencySymbol}{Math.round(spentTotal).toLocaleString()}</dd>
      </div>
      <div className={remainingBudget < 0 ? 'needs-attention' : undefined}>
        <dt>{budgetSource === 'estimate' ? 'Left in estimate' : 'Remaining'}</dt>
        <dd>{currencySymbol}{Math.round(remainingBudget).toLocaleString()}</dd>
      </div>
    </>
  );
  const categories: Array<{ key: BudgetCategoryKey; range: BudgetRange; icon: React.ElementType; description: string }> = [
    { key: 'flights', range: flightsRange, icon: Plane, description: 'Add your own transport estimate and adjust it as your plans become clearer.' },
    { key: 'accommodation', range: accommodationRange, icon: Hotel, description: 'Add lodging estimates for hotels, rentals, or any other stay.' },
    { key: 'transportation', range: transportationRange, icon: Train, description: 'Add transfers, local transit, rides, or other transport costs.' },
    { key: 'food', range: foodRange, icon: Utensils, description: 'Daily meals including street food, casual dining, and a few nice dinners.' },
    { key: 'activities', range: activitiesRange, icon: Ticket, description: 'Entrance fees to parks, museums, and cultural experiences.' },
    { key: 'misc', range: miscRange, icon: CreditCard, description: 'Souvenirs, snacks, SIM cards, and unexpected expenses.' },
  ];
  const editButton = (
    <button
      type="button"
      onClick={() => {
        setIsEditing(!isEditing);
        if (!isEditing && isCompact && !expandedCategory) setExpandedCategory('flights');
      }}
      disabled={budgetLoading}
      className={clsx('tt-button', isEditing && 'is-primary')}
    >
      {isEditing ? <Save aria-hidden="true" /> : <Edit2 aria-hidden="true" />}
      {isEditing ? 'Done' : 'Edit budget'}
    </button>
  );

  return (
    <div className="tt-page tt-budget">
      <PageHeader
        label="Budget"
        title={activeView === 'budget' ? 'What the trip costs' : 'What you have spent'}
        description={activeView === 'budget'
          ? (itinerary.cities.length > 0
            ? `A planning estimate for ${itinerary.cities.join(' & ')}, by category.`
            : 'Add destinations to shape your first estimate.')
          : 'Log spending as you travel; it counts against the plan.'}
        toolbar={(
          <>
            <Segmented
              label="Budget view"
              value={activeView}
              onChange={setActiveView}
              options={[
                { id: 'budget', label: isCompact ? 'Plan' : 'Budget plan', icon: <DollarSign aria-hidden="true" /> },
                { id: 'expenses', label: isCompact ? 'Expenses' : 'Actual expenses', icon: <Receipt aria-hidden="true" /> },
              ]}
            />
            <div className="tt-budget-tools">
              <BudgetCurrencyToggle compact={isCompact} />
              {/* On a phone, Edit sits with the categories it edits. */}
              {activeView === 'budget' && !isCompact && editButton}
            </div>
          </>
        )}
      />

      {(budgetLoading || budgetNotice || budgetSaveError) && (
        <div className="tt-notice" role={budgetSaveError ? 'alert' : 'status'} style={budgetSaveError ? { borderLeftColor: 'var(--tt-alert)' } : undefined}>
          {budgetLoading ? 'Loading budget…' : budgetSaveError || budgetNotice}
        </div>
      )}

      {activeView === 'budget' && (
        <section className="tt-budget-summary" aria-label="Trip total">
          <dl className="tt-figures">
            <div className="is-lead">
              <dt>{budgetSource === 'estimate' ? 'Estimated trip cost' : 'Saved spending budget'}</dt>
              <dd>
                {currencySymbol}{convert(totalMin, 'MYR').toLocaleString()} – {currencySymbol}{convert(totalMax, 'MYR').toLocaleString()}
                <small>{plannedDays} {plannedDays === 1 ? 'day' : 'days'} · {budgetTierLabel}</small>
              </dd>
            </div>
            {!isCompact && summaryFigures}
          </dl>
          <p className="tt-budget-caption">
            {budgetSource !== 'estimate'
              ? 'Your saved spending range for this trip.'
              : 'No saved spending limit yet. Edit budget to set one.'}
          </p>
          {isCompact && (
            <>
              {/* Once money is being spent, how much is left matters more than the plan. */}
              {spentTotal > 0 && (
                <div className={clsx('tt-budget-spend', remainingBudget < 0 && 'is-over')}>
                  <p>
                    <span>Spent {money(spentTotal)} of {money(plannedCeiling)}</span>
                    {remainingBudget < 0
                      ? <strong role="status">{`${money(Math.abs(remainingBudget))} over ${budgetSource === 'estimate' ? 'the estimate' : 'budget'}`}</strong>
                      : <span>{money(remainingBudget)} left</span>}
                  </p>
                  <div className="tt-budget-bar" aria-hidden="true">
                    <span style={{ width: `${plannedCeiling > 0 ? Math.min(100, (spentTotal / plannedCeiling) * 100) : 100}%` }} />
                  </div>
                </div>
              )}
              <button type="button" className="tt-budget-details-toggle" aria-expanded={showSummaryDetails} aria-controls={summaryDetailsId} onClick={() => setShowSummaryDetails(!showSummaryDetails)}>
                Budget details <ChevronDown aria-hidden="true" />
              </button>
              <div id={summaryDetailsId} className="tt-budget-summary-details" hidden={!showSummaryDetails}>
                <dl className="tt-budget-metrics">{summaryFigures}</dl>
                <p className="tt-budget-note">Daily average uses the middle of your range. Spending is compared with the upper estimate.</p>
                <BudgetExchangeRate />
              </div>
            </>
          )}
        </section>
      )}

      {activeView === 'expenses' && (
        <section className="tt-panel tt-expenses" aria-label="Actual expenses">
          <div className="tt-panel-head">
            <h3>Expense log</h3>
            <button type="button" onClick={() => setShowAddExpenseModal(true)} className="tt-button is-signal is-small">
              <Plus aria-hidden="true" /> Add expense
            </button>
          </div>
          <dl className="tt-expenses-total">
            <dt>Total spent</dt>
            <dd>{currencySymbol} {getExpensesTotal().toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</dd>
          </dl>
          {isCompact && homeCurrency !== tripCurrency && <details className="tt-expense-rate"><summary>Exchange rate</summary><BudgetExchangeRate /></details>}
          {(customBudget.expenses || []).length === 0 ? (
            <div className="tt-expenses-empty"><Wallet aria-hidden="true" /> No expenses recorded yet. Add the first one when you spend.</div>
          ) : (
            <ol className="tt-expenses-list">
              {[...(customBudget.expenses || [])].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map(expense => (
                <li key={expense.id}>
                  <time>{new Date(expense.date).toLocaleDateString()}</time>
                  <span>{expense.description}</span>
                  <strong>{currencySymbol} {convert(expense.amountMYR, 'MYR').toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                  <button type="button" onClick={() => deleteExpense(expense.id)} title="Delete expense" aria-label={`Delete ${expense.description}`}>
                    <X aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {activeView === 'budget' && (
        <section className="tt-budget-breakdown" aria-label="Budget categories">
          {isCompact && (
            <div className="tt-budget-breakdown-heading">
              <div>
                <h3>By category</h3>
                {isEditing && <p>Open a category to change it.</p>}
              </div>
              {editButton}
            </div>
          )}
          <div className="tt-budget-grid">
            {categories.map(({ key, range, icon, description }) => (
              <BudgetCard
                key={key}
                title={categoryLabels[key]}
                range={`${money(convert(range.min, 'MYR'))} – ${money(convert(range.max, 'MYR'))}`}
                description={description}
                icon={icon}
                share={shareOf(range)}
                details={getCategoryItems(key)}
                isEditing={isEditing}
                canEditInPlace={!budgetLoading}
                isCompact={isCompact}
                isExpanded={expandedCategory === key}
                onToggle={() => setExpandedCategory(expandedCategory === key ? null : key)}
                onExpand={() => setExpandedCategory(key)}
                onCollapse={() => setExpandedCategory((current) => (current === key ? null : current))}
                onUpdateRange={(type, value) => updateRange(key, type, value)}
                onAddItem={openAddItemModal}
                onUpdateItem={(id, field, value) => updateCustomItem(key, id, field, value)}
                onUpdateItemAmount={(id, value) => updateItemAmount(key, id, value)}
                onDeleteItem={(id) => deleteCustomItem(key, id)}
                categoryKey={key}
                currencySymbol={currencySymbol}
                getDisplayItemCost={getDisplayItemCost}
                getItemAmount={getItemAmount}
                getItemUnit={getItemUnit}
                min={Math.round(convert(customBudget[key].min, 'MYR'))}
                max={Math.round(convert(customBudget[key].max, 'MYR'))}
              />
            ))}
          </div>
        </section>
      )}
      <AnimatePresence>
        {showAddItemModal && addItemCategory && (
          <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-2 sm:p-4 pt-10 sm:pt-4 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={() => setShowAddItemModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl shadow-2xl p-4 sm:p-6 relative z-10 border border-slate-100 dark:border-slate-800 my-auto mb-[20vh] sm:mb-auto"
            >
              <button
                onClick={() => setShowAddItemModal(false)}
                className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mb-5 sm:mb-6 pr-8">
                Add Item to {categoryLabels[addItemCategory]}
              </h3>

              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Item Name</label>
                  <input
                    value={draftItem.label}
                    onChange={(e) => setDraftItem(prev => ({ ...prev, label: e.target.value }))}
                    placeholder="Example: Metro top-up"
                    className="editorial-input"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Cost ({currencySymbol})</label>
                  <input
                    value={draftItem.cost}
                    onChange={(e) => setDraftItem(prev => ({ ...prev, cost: e.target.value }))}
                    placeholder={`Example: ${currency === 'MYR' ? '30' : '45'}`}
                    className="editorial-input"
                  />
                </div>

                <button
                  onClick={confirmAddCategoryItem}
                  className="tt-button is-primary w-full mt-4"
                >
                  <Save className="w-5 h-5" />
                  Save Item
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showAddExpenseModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
              onClick={() => setShowAddExpenseModal(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl shadow-2xl p-6 relative z-10 border border-slate-100 dark:border-slate-800"
            >
              <button
                onClick={() => setShowAddExpenseModal(false)}
                className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-6">
                Add New Expense
              </h3>

              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Description</label>
                  <input
                    value={expenseDraft.description || ''}
                    onChange={(e) => setExpenseDraft(prev => ({ ...prev, description: e.target.value }))}
            placeholder="e.g., Dinner reservation"
                    className="editorial-input"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Amount ({currencySymbol})</label>
                  <input
                    type="number"
                    value={expenseDraft.amountMYR || ''}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value) || 0;
                      // If user is in CNY mode, convert input back to MYR for storage
                      const amountMYR = toBase(val);
                      setExpenseDraft(prev => ({ ...prev, amountMYR }));
                    }}
                    placeholder="0.00"
                    className="editorial-input"
                  />
                </div>

                <button
                  onClick={handleAddExpense}
                  disabled={!expenseDraft.description || !expenseDraft.amountMYR}
                  className="tt-button is-primary w-full mt-4"
                >
                  <Save className="w-5 h-5" />
                  Save Expense
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
};
