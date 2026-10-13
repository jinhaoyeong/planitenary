import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plane, Hotel, Train, Utensils, Ticket, CreditCard, DollarSign, Edit2, Save, Plus, X, Wallet, Receipt } from 'lucide-react';
import type { Itinerary } from '../data';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { clsx } from 'clsx';
import { useCurrency } from '../contexts/CurrencyContext';
import { useAuth } from '../contexts/AuthContext';
import { BudgetCurrencyToggle } from './CurrencySelector';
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

interface BudgetCardProps {
  title: string;
  range: string;
  description: string;
  icon: React.ElementType;
  color: string;
  percentage?: number;
  details?: BudgetItem[];
  min?: number;
  max?: number;
  parseCost?: (cost: string) => number;
}

const BudgetCard = ({
  title,
  range,
  description,
  icon: Icon,
  percentage,
  details,
  isEditing,
  onUpdateRange,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  categoryKey,
  currencySymbol,
  getDisplayItemCost,
  min,
  max,
  parseCost
}: BudgetCardProps & {
  isEditing: boolean;
  onUpdateRange: (type: 'min' | 'max', value: string) => void;
  onAddItem: (category: BudgetCategoryKey) => void;
  onUpdateItem: (id: string, field: 'label' | 'cost', value: string) => void;
  onDeleteItem: (id: string) => void;
  categoryKey: BudgetCategoryKey;
  currencySymbol: string;
  getDisplayItemCost: (item: BudgetItem) => string;
  min?: number;
  max?: number;
  parseCost?: (cost: string) => number;
}) => {
  const [minInput, setMinInput] = React.useState(min?.toString() ?? '');
  const [maxInput, setMaxInput] = React.useState(max?.toString() ?? '');

  React.useEffect(() => {
    if (!isEditing) return;
    setMinInput(min?.toString() ?? '');
  }, [min, isEditing]);

  React.useEffect(() => {
    if (!isEditing) return;
    setMaxInput(max?.toString() ?? '');
  }, [max, isEditing]);

  const handleRangeChange = (type: 'min' | 'max', value: string) => {
    if (!/^\d*$/.test(value)) return;
    if (type === 'min') {
      setMinInput(value);
      onUpdateRange('min', value);
      return;
    }
    setMaxInput(value);
    onUpdateRange('max', value);
  };

  const handleRangeBlur = (type: 'min' | 'max') => {
    if (type === 'min') {
      if (minInput.trim() === '') {
        onUpdateRange('min', '0');
        setMinInput('0');
      }
      return;
    }
    if (maxInput.trim() === '') {
      onUpdateRange('max', '0');
      setMaxInput('0');
    }
  };

  return (
    <article className="tt-budget-card">
      <header className="tt-budget-card-head">
        <span className="tt-budget-card-icon"><Icon aria-hidden="true" /></span>
        <h3>{title}</h3>
        {percentage && <span className="tt-budget-share">{percentage}%</span>}
      </header>

      {isEditing ? (
        <div className="tt-budget-range-edit">
          <span>Range ({currencySymbol})</span>
          <input
            type="text"
            inputMode="numeric"
            value={minInput}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleRangeChange('min', e.target.value)}
            onBlur={() => handleRangeBlur('min')}
            className="editorial-input is-compact"
            placeholder="Min"
            aria-label={`${title} minimum`}
          />
          <input
            type="text"
            inputMode="numeric"
            value={maxInput}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleRangeChange('max', e.target.value)}
            onBlur={() => handleRangeBlur('max')}
            className="editorial-input is-compact"
            placeholder="Max"
            aria-label={`${title} maximum`}
          />
        </div>
      ) : (
        <div className="tt-budget-range">{range}</div>
      )}

      {!isEditing && percentage && (
        <div className="tt-budget-bar" aria-hidden="true"><span style={{ width: `${percentage}%` }} /></div>
      )}

      <p className="tt-budget-note">{description}</p>

      <div className="tt-budget-items">
        <h4>Estimated costs</h4>
        {details && details.map((detail, idx) => (
          isEditing && detail.id ? (
            <div key={detail.id} className="tt-budget-item-edit">
              <input
                value={detail.label}
                onChange={(e) => onUpdateItem(detail.id!, 'label', e.target.value)}
                className="editorial-input is-compact"
                placeholder="Item"
              />
              <input
                type="number"
                value={parseCost?.(detail.cost) || 0}
                onChange={(e) => onUpdateItem(detail.id!, 'cost', `${currencySymbol} ${e.target.value}`)}
                className="editorial-input is-compact"
                style={{ textAlign: 'right' }}
                placeholder={currencySymbol}
              />
              <button type="button" onClick={() => onDeleteItem(detail.id!)} aria-label={`Remove ${detail.label}`}>
                <X aria-hidden="true" />
              </button>
            </div>
          ) : (
            <div key={idx} className="tt-budget-item">
              <span>{detail.label}</span>
              <span>{getDisplayItemCost(detail)}</span>
            </div>
          )
        ))}

        {isEditing && (
          <button type="button" onClick={() => onAddItem(categoryKey)} className="tt-button is-quiet is-small tt-budget-add">
            <Plus aria-hidden="true" /> Add item
          </button>
        )}
      </div>
    </article>
  );
};

export const Budget = ({ itinerary }: { itinerary: Itinerary }) => {
  const { user, isDemoUser, isLocalTestUser } = useAuth();
  const [activeView, setActiveView] = React.useState<'budget' | 'expenses'>('budget');
  const { currency, convert, toBase, rates } = useCurrency();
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
        applyHydrated(null, serverMode ? 'No saved spending limit yet. This is a planning estimate; edit to save a budget for affordability checks.' : null);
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

  useEffect(() => {
    if (!saveReadyRef.current) return;
    const budget = sanitizeBudgetDocument(customBudget);
    if (!budget) return;
    const serialized = JSON.stringify(budget);
    if (serialized === lastPersistedRef.current) return;

    const timeout = window.setTimeout(async () => {
      const saved = await saveTripBudget({
        tripId: itinerary.id,
        budget,
        mode: serverMode ? 'server' : 'local',
      });
      if (!saved.ok) {
        setBudgetSaveError(saved.message);
        return;
      }
      lastPersistedRef.current = JSON.stringify(saved.budget);
      setBudgetSaveError(null);
      if (saved.conflict) {
        setBudgetNotice('This trip already had a saved budget, so that version was kept.');
      }
      if (JSON.stringify(saved.budget) !== serialized) {
        setCustomBudget(saved.budget);
      }
    }, 1000);
    return () => window.clearTimeout(timeout);
  }, [customBudget, itinerary.id, serverMode]);

  const updateRange = (category: BudgetCategoryKey, type: 'min' | 'max', value: string) => {
    const numValue = parseInt(value) || 0;
    // Convert from selected currency back to MYR for storage
    const valueInMYR = Math.round(toBase(numValue));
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
    const formattedCost = draftItem.cost.trim()
      ? draftItem.cost.trim().startsWith(currencySymbol)
        ? draftItem.cost.trim()
        : `${currencySymbol} ${draftItem.cost.trim()}`
      : `${currencySymbol} 0`;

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
    const costValue = parseBudgetItemCost(cost);
    // Budget items are stored in MYR format, so we convert to selected currency
    const convertedValue = convert(costValue, 'MYR');
    if (cost.includes('/ pax')) {
      return `${currencySymbol} ${convertedValue.toLocaleString()} / pax`;
    }
    if (cost.includes('Nights')) {
      return `${cost.replace('RM ', '').replace('RM', '')} Nights`;
    }
    return `${currencySymbol} ${convertedValue.toLocaleString()}`;
  };

  // Helper to get raw cost for display in non-editing mode
  const getDisplayItemCost = (item: BudgetItem): string => {
    return getDisplayCost(item.cost);
  };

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

  const spentTotal = getExpensesTotal();
  const plannedCeiling = convert(totalMax, 'MYR');
  const dailyAverage = plannedDays > 0
    ? Math.round(convert(Math.round((totalMin + totalMax) / 2), 'MYR') / plannedDays)
    : 0;
  const remainingBudget = plannedCeiling - spentTotal;
  const budgetTierLabel = tripProfile
    ? `${tripProfile.budgetTier.replace('-', ' ').replace(/^./, (character) => character.toUpperCase())} trip`
    : 'Mid-range comfort';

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
                { id: 'budget', label: 'Budget plan', icon: <DollarSign aria-hidden="true" /> },
                { id: 'expenses', label: 'Actual expenses', icon: <Receipt aria-hidden="true" /> },
              ]}
            />
            <div className="tt-budget-tools">
              <BudgetCurrencyToggle />
              {activeView === 'budget' && (
                <button
                  type="button"
                  onClick={() => setIsEditing(!isEditing)}
                  disabled={budgetLoading}
                  className={clsx('tt-button', isEditing && 'is-primary')}
                >
                  {isEditing ? <Save aria-hidden="true" /> : <Edit2 aria-hidden="true" />}
                  {isEditing ? 'Done' : 'Edit'}
                </button>
              )}
            </div>
          </>
        )}
      />

      {(budgetLoading || budgetNotice || budgetSaveError) && (
        <div className="tt-notice" style={budgetSaveError ? { borderLeftColor: 'var(--tt-alert)' } : undefined}>
          {budgetLoading ? 'Loading budget…' : budgetSaveError || budgetNotice}
        </div>
      )}

      {activeView === 'budget' && (
        <section aria-label="Trip total">
          <dl className="tt-figures">
            <div className="is-lead">
              <dt>{budgetSource === 'saved' ? 'Saved spending budget' : 'Estimated trip cost'}</dt>
              <dd>
                {currencySymbol}{convert(totalMin, 'MYR').toLocaleString()} – {currencySymbol}{convert(totalMax, 'MYR').toLocaleString()}
                <small>{plannedDays} {plannedDays === 1 ? 'day' : 'days'} · {budgetTierLabel}</small>
              </dd>
            </div>
            <div>
              <dt>Daily average</dt>
              <dd>
                {plannedDays > 0
                  ? `${currencySymbol}${dailyAverage.toLocaleString()}`
                  : 'Add dates'}
              </dd>
            </div>
            <div>
              <dt>Spent so far</dt>
              <dd>{currencySymbol}{Math.round(spentTotal).toLocaleString()}</dd>
            </div>
            <div className={remainingBudget < 0 ? 'needs-attention' : undefined}>
              <dt>Remaining</dt>
              <dd>{currencySymbol}{Math.round(remainingBudget).toLocaleString()}</dd>
            </div>
          </dl>
          <p className="tt-budget-caption">
            {budgetSource === 'saved'
              ? 'Your saved spending range for this trip.'
              : 'A planning estimate that adapts as you add destinations and plans. It is not a spending limit until you save a budget.'}
          </p>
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

      {/* Breakdown Cards Grid */}
      {activeView === 'budget' && (
        <div className="tt-budget-grid">
          <BudgetCard
            title="Flights"
            range={`${currencySymbol} ${convert(flightsRange.min, 'MYR').toLocaleString()} - ${currencySymbol} ${convert(flightsRange.max, 'MYR').toLocaleString()}`}
            description="Add your own transport estimate and adjust it as your plans become clearer."
            icon={Plane}
            color="text-slate-900"
            percentage={35}
            details={getCategoryItems('flights')}
            isEditing={isEditing}
            onUpdateRange={(t, v) => updateRange('flights', t, v)}
            onAddItem={openAddItemModal}
            onUpdateItem={(id, f, v) => updateCustomItem('flights', id, f, v)}
            onDeleteItem={(id) => deleteCustomItem('flights', id)}
            categoryKey="flights"
            currencySymbol={currencySymbol}
            getDisplayItemCost={getDisplayItemCost}
            min={Math.round(convert(customBudget.flights.min, 'MYR'))}
            max={Math.round(convert(customBudget.flights.max, 'MYR'))}
            parseCost={parseBudgetItemCost}
          />

          <BudgetCard
            title="Accommodation"
            range={`${currencySymbol} ${convert(accommodationRange.min, 'MYR').toLocaleString()} - ${currencySymbol} ${convert(accommodationRange.max, 'MYR').toLocaleString()}`}
            description="Add lodging estimates for hotels, rentals, or any other stay."
            icon={Hotel}
            color="text-slate-900"
            percentage={25}
            details={getCategoryItems('accommodation')}
            isEditing={isEditing}
            onUpdateRange={(t, v) => updateRange('accommodation', t, v)}
            onAddItem={openAddItemModal}
            onUpdateItem={(id, f, v) => updateCustomItem('accommodation', id, f, v)}
            onDeleteItem={(id) => deleteCustomItem('accommodation', id)}
            categoryKey="accommodation"
            currencySymbol={currencySymbol}
            getDisplayItemCost={getDisplayItemCost}
            min={Math.round(convert(customBudget.accommodation.min, 'MYR'))}
            max={Math.round(convert(customBudget.accommodation.max, 'MYR'))}
            parseCost={parseBudgetItemCost}
          />

          <BudgetCard
            title="Transportation"
            range={`${currencySymbol} ${convert(transportationRange.min, 'MYR').toLocaleString()} - ${currencySymbol} ${convert(transportationRange.max, 'MYR').toLocaleString()}`}
            description="Add transfers, local transit, rides, or other transport costs."
            icon={Train}
            color="text-slate-900"
            percentage={15}
            details={getCategoryItems('transportation')}
            isEditing={isEditing}
            onUpdateRange={(t, v) => updateRange('transportation', t, v)}
            onAddItem={openAddItemModal}
            onUpdateItem={(id, f, v) => updateCustomItem('transportation', id, f, v)}
            onDeleteItem={(id) => deleteCustomItem('transportation', id)}
            categoryKey="transportation"
            currencySymbol={currencySymbol}
            getDisplayItemCost={getDisplayItemCost}
            min={Math.round(convert(customBudget.transportation.min, 'MYR'))}
            max={Math.round(convert(customBudget.transportation.max, 'MYR'))}
            parseCost={parseBudgetItemCost}
          />

          <BudgetCard
            title="Food & Dining"
            range={`${currencySymbol} ${convert(foodRange.min, 'MYR').toLocaleString()} - ${currencySymbol} ${convert(foodRange.max, 'MYR').toLocaleString()}`}
            description="Daily meals including street food, casual dining, and a few nice dinners."
            icon={Utensils}
            color="text-slate-900"
            percentage={18}
            details={getCategoryItems('food')}
            isEditing={isEditing}
            onUpdateRange={(t, v) => updateRange('food', t, v)}
            onAddItem={openAddItemModal}
            onUpdateItem={(id, f, v) => updateCustomItem('food', id, f, v)}
            onDeleteItem={(id) => deleteCustomItem('food', id)}
            categoryKey="food"
            currencySymbol={currencySymbol}
            getDisplayItemCost={getDisplayItemCost}
            min={Math.round(convert(customBudget.food.min, 'MYR'))}
            max={Math.round(convert(customBudget.food.max, 'MYR'))}
            parseCost={parseBudgetItemCost}
          />

          <BudgetCard
            title="Activities"
            range={`${currencySymbol} ${convert(activitiesRange.min, 'MYR').toLocaleString()} - ${currencySymbol} ${convert(activitiesRange.max, 'MYR').toLocaleString()}`}
            description="Entrance fees to parks, museums, and cultural experiences."
            icon={Ticket}
            color="text-slate-900"
            percentage={7}
            details={getCategoryItems('activities')}
            isEditing={isEditing}
            onUpdateRange={(t, v) => updateRange('activities', t, v)}
            onAddItem={openAddItemModal}
            onUpdateItem={(id, f, v) => updateCustomItem('activities', id, f, v)}
            onDeleteItem={(id) => deleteCustomItem('activities', id)}
            categoryKey="activities"
            currencySymbol={currencySymbol}
            getDisplayItemCost={getDisplayItemCost}
            min={Math.round(convert(customBudget.activities.min, 'MYR'))}
            max={Math.round(convert(customBudget.activities.max, 'MYR'))}
            parseCost={parseBudgetItemCost}
          />

          <BudgetCard
            title="Misc & Shopping"
            range={`${currencySymbol} ${convert(miscRange.min, 'MYR').toLocaleString()} - ${currencySymbol} ${convert(miscRange.max, 'MYR').toLocaleString()}`}
            description="Souvenirs, snacks, SIM cards, and unexpected expenses."
            icon={CreditCard}
            color="text-slate-900"
            percentage={5}
            details={getCategoryItems('misc')}
            isEditing={isEditing}
            onUpdateRange={(t, v) => updateRange('misc', t, v)}
            onAddItem={openAddItemModal}
            onUpdateItem={(id, f, v) => updateCustomItem('misc', id, f, v)}
            onDeleteItem={(id) => deleteCustomItem('misc', id)}
            categoryKey="misc"
            currencySymbol={currencySymbol}
            getDisplayItemCost={getDisplayItemCost}
            min={Math.round(convert(customBudget.misc.min, 'MYR'))}
            max={Math.round(convert(customBudget.misc.max, 'MYR'))}
            parseCost={parseBudgetItemCost}
          />
        </div>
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
