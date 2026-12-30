import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Plane, Hotel, Train, Utensils, Ticket, CreditCard, Edit2, Save, Plus, X, Wallet, Receipt } from 'lucide-react';
import type { Itinerary } from '../data';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { loadFromStorage, saveToStorage } from '../lib/storageResilience';
import { clsx } from 'clsx';
import { useTripMoney } from '../hooks/useTripMoney';
import { convertCurrency, detectCurrency, numbersIn, type CurrencyCode } from '../lib/currency';
import { LEGACY_BUDGET_CURRENCY, describeTripPlaces, listPlaces, tripCurrencies, tripPlaces } from '../lib/trips';
import { TripPlacesDialog } from './TripPlacesDialog';
import { walletFor, type WalletCopy } from '../edition';
import { useAuth } from '../contexts/AuthContext';
import { CityStage } from './city/CityStage';
import type { ModelScene } from '../lib/cityScenes';
import { PageHeader } from './ui/PageHeader';
import { CurrencySelector, CompactCurrencySelector } from './CurrencySelector';
import { useDayCountries } from '../hooks/useDayCountries';
import { currencyOfCountry } from '../lib/countries';

interface BudgetItem {
  id: string;
  label: string;
  cost: string;
}

interface BudgetCategory {
  min: number;
  max: number;
  items: BudgetItem[];
}

interface BudgetRange {
  min: number;
  max: number;
}

type BudgetCategoryKey = 'flights' | 'accommodation' | 'transportation' | 'food' | 'activities' | 'misc';


export interface ExpenseRecord {
  id: string;
  description: string;
  /** What it came to in each currency when logged, e.g. { CNY: 45, MYR: 28.13 }. */
  amounts?: Record<CurrencyCode, number>;
  /** Older records, from when the wallet only knew ringgit and yuan. */
  amountMYR?: number;
  amountCNY?: number;
  paidBy: 'You' | 'Travel partner';
  category: BudgetCategoryKey | 'general';
  date: string;
}

export interface CustomBudget {
  /** The currency every figure here is in. Older budgets were all ringgit. */
  currency?: CurrencyCode;
  flights: BudgetCategory;
  accommodation: BudgetCategory;
  transportation: BudgetCategory;
  food: BudgetCategory;
  activities: BudgetCategory;
  misc: BudgetCategory;
  expenses: ExpenseRecord[];
}

interface BudgetStorageMeta {
  updatedAt: string;
}

const getBudgetStorageKey = (itineraryId: string) => `budget-${itineraryId}`;

const getBudgetMetaStorageKey = (itineraryId: string) => `budget-meta-${itineraryId}`;

const getTimestampValue = (value?: string) => {
  const parsed = value ? Date.parse(value) : Number.NaN;
  return Number.isNaN(parsed) ? 0 : parsed;
};

const persistBudgetToStorage = (itineraryId: string, budget: CustomBudget, updatedAt: string) => {
  saveToStorage(getBudgetStorageKey(itineraryId), budget);
  saveToStorage(getBudgetMetaStorageKey(itineraryId), { updatedAt });
};

const normalizeBudget = (budget: CustomBudget | null | undefined): CustomBudget | null => {
  if (!budget) return null;
  return {
    ...budget,
    expenses: budget.expenses || []
  };
};

/** Every amount a logged expense is known in, old or new format. */
const expenseAmounts = (expense: ExpenseRecord): Record<CurrencyCode, number> => {
  if (expense.amounts && Object.keys(expense.amounts).length > 0) return expense.amounts;
  const legacy: Record<CurrencyCode, number> = {};
  if (typeof expense.amountMYR === 'number') legacy.MYR = expense.amountMYR;
  if (typeof expense.amountCNY === 'number') legacy.CNY = expense.amountCNY;
  return legacy;
};

/**
 * A new trip's starting budget, in the travellers' own currency. The
 * placeholder ranges were written for ringgit, so other currencies start
 * those at zero instead of guessing.
 */
const createDefaultBudget = (
  transport: number,
  food: number,
  activities: number,
  costs: {
    transport: { details: BudgetItem[] };
    food: { details: BudgetItem[] };
    activities: { details: BudgetItem[] };
  },
  currency: CurrencyCode,
  wallet: WalletCopy | undefined,
): CustomBudget => {
  const ringgit = currency === 'MYR';
  const placeholder = (valueInRinggit: number) => (ringgit ? valueInRinggit : 0);
  return {
  currency,
  flights: {
    min: placeholder(1200),
    max: placeholder(2000),
    items: wallet?.startingItems.flights.map((item) => ({ ...item })) ?? [
      { id: 'def-flight-1', label: 'Round-trip transport', cost: 'Add estimate' },
      { id: 'def-flight-2', label: 'Baggage & extras', cost: 'Add estimate' }
    ]
  },
  accommodation: {
    min: placeholder(1500),
    max: placeholder(3000),
    items: wallet?.startingItems.accommodation.map((item) => ({ ...item })) ?? [
      { id: 'def-acc-1', label: 'Average nightly rate', cost: 'Add estimate' },
      { id: 'def-acc-2', label: 'Number of nights', cost: 'Add estimate' }
    ]
  },
  transportation: { min: transport + placeholder(200), max: transport + placeholder(500), items: costs.transport.details },
  food: { min: food + placeholder(500), max: food + placeholder(1000), items: costs.food.details },
  activities: { min: activities, max: activities + placeholder(300), items: costs.activities.details },
  misc: {
    min: placeholder(500),
    max: placeholder(1000),
    items: [
      { id: 'def-misc-1', label: 'eSIM / Roaming', cost: ringgit ? 'RM 80' : 'Add estimate' },
      { id: 'def-misc-2', label: 'Souvenirs', cost: ringgit ? 'RM 300' : 'Add estimate' }
    ]
  },
  expenses: []
  };
};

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
  /** An item's amount in its own currency, for editing. */
  parseCost?: (item: BudgetItem) => number;
  /** The sign an edited item keeps, so editing never changes its currency. */
  costPrefix?: (item: BudgetItem) => string;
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
  parseCost,
  costPrefix,
  isPicked
}: BudgetCardProps & {
  /** Its tower is up close on the model. */
  isPicked: boolean;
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
    <div
      id={`budget-${categoryKey}`}
      className="editorial-card p-4 md:p-5 h-full flex flex-col scroll-mt-24"
      style={isPicked ? { borderColor: 'var(--accent)', boxShadow: 'inset 0 0 0 1px var(--accent)' } : undefined}
    >
      <div className="flex items-center gap-3 mb-2">
        <span className="w-10 h-10 rounded-xl grid place-items-center shrink-0" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent-deep)' }}>
          <Icon className="w-5 h-5" />
        </span>
        <h3 className="flex-1 min-w-0 text-lg font-bold leading-tight" style={{ color: 'var(--ink)', letterSpacing: '-0.02em' }}>{title}</h3>
        {!!percentage && (
          <span className="text-sm font-semibold shrink-0" style={{ color: 'var(--ink-muted)' }}>{percentage}%</span>
        )}
      </div>

      {isEditing ? (
        <div className="grid grid-cols-2 gap-2 mb-2 w-full">
          <span className="col-span-2 text-xs text-slate-500 dark:text-slate-400">Range ({currencySymbol})</span>
          <input
            type="text"
            inputMode="numeric"
            value={minInput}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleRangeChange('min', e.target.value)}
            onBlur={() => handleRangeBlur('min')}
            className="editorial-input is-compact" style={{ textAlign: 'center', fontWeight: 700 }}
            placeholder="Min"
          />
          <input
            type="text"
            inputMode="numeric"
            value={maxInput}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => handleRangeChange('max', e.target.value)}
            onBlur={() => handleRangeBlur('max')}
            className="editorial-input is-compact" style={{ textAlign: 'center', fontWeight: 700 }}
            placeholder="Max"
          />
        </div>
      ) : (
        <div className="text-xl font-bold mb-1.5 leading-tight break-words tabular-nums" style={{ color: 'var(--ink)' }}>{range}</div>
      )}
      
      <p className="text-[15px] leading-normal mb-3.5" style={{ color: 'var(--ink-muted)' }}>{description}</p>

      <div className="mt-auto pt-3.5 space-y-2" style={{ borderTop: '1px solid var(--border)' }}>

        {details && details.map((detail, idx) => (
          isEditing && detail.id ? (
            <div key={detail.id} className="flex flex-col sm:flex-row gap-1.5 sm:gap-1 sm:items-center">
              <input
                value={detail.label}
                onChange={(e) => onUpdateItem(detail.id!, 'label', e.target.value)}
                className="editorial-input is-compact flex-1 min-w-0"
                placeholder="Item"
              />
              <div className="flex gap-1.5 sm:gap-1 items-center">
                <input
                  type="number"
                  value={parseCost?.(detail) || 0}
                  onChange={(e) => onUpdateItem(detail.id!, 'cost', `${costPrefix?.(detail) ?? currencySymbol} ${e.target.value}`)}
                  className="editorial-input is-compact w-full sm:w-20" style={{ textAlign: 'right' }}
                  placeholder={costPrefix?.(detail) ?? currencySymbol}
                />
                <button onClick={() => { if (window.confirm(`Remove “${detail.label}” from the budget?`)) onDeleteItem(detail.id!); }} aria-label={`Remove ${detail.label}`} className="text-red-500 dark:text-red-400 w-10 h-10 grid place-items-center flex-shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div key={idx} className="flex justify-between gap-3 text-[15px]">
              <span className="text-slate-600 dark:text-slate-300 break-words">{detail.label}</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0">{getDisplayItemCost(detail)}</span>
            </div>
          )
        ))}

        {isEditing && (
          <button 
            onClick={() => onAddItem(categoryKey)}
            className="w-full min-h-10 text-[13px] bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center gap-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 font-medium mt-2"
          >
            <Plus className="w-4 h-4" /> Add item
          </button>
        )}
      </div>
      
    </div>
  );
};

export const Budget = ({ itinerary, onItineraryChange }: { itinerary: Itinerary; onItineraryChange?: (itinerary: Itinerary) => void }) => {
  const { user, isDemoUser, isLocalTestUser } = useAuth();
  const [activeView, setActiveView] = React.useState<'budget' | 'expenses'>('budget');
  const [showPlaces, setShowPlaces] = React.useState(false);
  const places = tripPlaces(itinerary);
  const wallet = walletFor(itinerary.id);
  const { home: homeCurrency, local: localCurrencies } = tripCurrencies(itinerary);
  /** What the trip's own plans are priced in when they name no currency. */
  const localCurrency = localCurrencies[0] ?? homeCurrency;
  const [customBudget, setCustomBudget] = React.useState<CustomBudget>(() => createDefaultBudget(0, 0, 0, {
    transport: { details: [] },
    food: { details: [] },
    activities: { details: [] }
  }, homeCurrency, wallet));
  /** Saved figures stay in the currency they were written in, whatever is showing. */
  const budgetCurrency = customBudget.currency ?? LEGACY_BUDGET_CURRENCY;
  const money = useTripMoney(itinerary, [budgetCurrency]);
  const { display, rates } = money;
  const currencySymbol = money.label(display);
  /** Every currency a cost on this page might be written in, likeliest first. */
  const knownCurrencies = Array.from(new Set([budgetCurrency, ...money.options, localCurrency]));
  const toDisplay = (valueInBudgetCurrency: number) => money.convert(valueInBudgetCurrency, budgetCurrency, display);

  const [isEditing, setIsEditing] = React.useState(false);
  const [showAddItemModal, setShowAddItemModal] = React.useState(false);
  const [addItemCategory, setAddItemCategory] = React.useState<BudgetCategoryKey | null>(null);
  const [draftItem, setDraftItem] = React.useState({ label: '', cost: '' });
  const budgetSyncReadyRef = React.useRef(false);
  const hasLocalBudgetRef = React.useRef(false);

  /** Each day's own money, so a bare "Metro: 1500" on a day in Korea is won. */
  const { countryOf } = useDayCountries(itinerary);
  const dayCurrency = (dayNumber: number) => {
    const day = itinerary.days.find((entry) => entry.day === dayNumber);
    return day ? currencyOfCountry(countryOf(day)) : localCurrency;
  };

  const costs = React.useMemo(() => {
    let transportCost = 0;
    let foodCost = 0;
    let activityCost = 0;

    const transportDetails: BudgetItem[] = [];
    const foodDetails: BudgetItem[] = [];
    const activityDetails: BudgetItem[] = [];

    const tripCurrenciesList = [localCurrency, homeCurrency, ...localCurrencies];
    itinerary.days.forEach(day => {
      const dayLocal = currencyOfCountry(countryOf(day));
      day.activities.forEach((activity, i) => {
        if (activity.cost) {
          const values = numbersIn(activity.cost);
          if (values.length > 0) {
            // "50-80" means about 65. Plans are priced in the local money unless they say otherwise.
            const costAsWritten = values.reduce((a, b) => a + b, 0) / values.length;
            const writtenIn = detectCurrency(activity.cost, [dayLocal, ...tripCurrenciesList]) ?? dayLocal;
            const costAtHome = convertCurrency(costAsWritten, writtenIn, homeCurrency, rates) ?? 0;

            const item = { id: `auto-${day.day}-${i}`, label: activity.name, cost: activity.cost };
            if (activity.type === 'travel') {
              transportCost += costAtHome;
              transportDetails.push(item);
            } else if (activity.type === 'food') {
              foodCost += costAtHome;
              foodDetails.push(item);
            } else if (activity.type === 'sight' || activity.type === 'culture' || activity.type === 'nature') {
              activityCost += costAtHome;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itinerary, rates, homeCurrency, localCurrency, localCurrencies.join(','), countryOf]);

  // The trip's own plans, added up in the home currency.
  const transportAtHome = Math.ceil(costs.transport.total);
  const foodAtHome = Math.ceil(costs.food.total);
  const activitiesAtHome = Math.ceil(costs.activities.total);

  useEffect(() => {
    budgetSyncReadyRef.current = false;
    hasLocalBudgetRef.current = false;
    const storageKey = getBudgetStorageKey(itinerary.id);
    const saved = normalizeBudget(loadFromStorage<CustomBudget>(storageKey));
    const savedMeta = loadFromStorage<BudgetStorageMeta>(getBudgetMetaStorageKey(itinerary.id));
    const localUpdatedAt = savedMeta?.updatedAt;
    const defaultBudget = createDefaultBudget(transportAtHome, foodAtHome, activitiesAtHome, costs, homeCurrency, wallet);
    const initialBudget = saved || defaultBudget;
    
    // Set initial budget immediately
    setCustomBudget(initialBudget);

    const syncBudgetToSupabase = async (budget: CustomBudget, updatedAt: string) => {
      const { error } = await supabase
        .from('budgets')
        .upsert({ id: itinerary.id, user_id: user?.id, data: budget, updated_at: updatedAt });
      if (error) console.error('Error syncing budget:', error);
    };

    if (saved) {
      hasLocalBudgetRef.current = true;
    }

    if (isSupabaseConfigured() && user && !isDemoUser && !isLocalTestUser) {
      const fetchBudget = async () => {
        const { data, error } = await supabase
          .from('budgets')
          .select('data, updated_at')
          .eq('user_id', user.id)
          .eq('id', itinerary.id)
          .single();

        if (data && data.data) {
          const remoteBudget = normalizeBudget(data.data as CustomBudget) || defaultBudget;
          const remoteUpdatedAt = data.updated_at || new Date().toISOString();
          const shouldPreferLocal = Boolean(saved) && (!localUpdatedAt || getTimestampValue(localUpdatedAt) >= getTimestampValue(remoteUpdatedAt));

          if (shouldPreferLocal && saved) {
            const localSnapshotUpdatedAt = localUpdatedAt || new Date().toISOString();
            persistBudgetToStorage(itinerary.id, saved, localSnapshotUpdatedAt);
            hasLocalBudgetRef.current = true;
            budgetSyncReadyRef.current = true;
            await syncBudgetToSupabase(saved, localSnapshotUpdatedAt);
            return;
          }

          setCustomBudget(remoteBudget);
          persistBudgetToStorage(itinerary.id, remoteBudget, remoteUpdatedAt);
          hasLocalBudgetRef.current = true;
          budgetSyncReadyRef.current = true;
        } else if (error && error.code === 'PGRST116') {
          const fallbackBudget = saved || defaultBudget;
          const fallbackUpdatedAt = localUpdatedAt || new Date().toISOString();
          persistBudgetToStorage(itinerary.id, fallbackBudget, fallbackUpdatedAt);
          hasLocalBudgetRef.current = true;
          budgetSyncReadyRef.current = true;
          await syncBudgetToSupabase(fallbackBudget, fallbackUpdatedAt);
        } else if (error && error.code !== 'PGRST116') {
          console.error('Error fetching budget:', error);
          budgetSyncReadyRef.current = true; // allow local saving to proceed
        }
      };
      fetchBudget();

      const subscription = supabase
        .channel('budgets')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'budgets', filter: `id=eq.${itinerary.id}` }, (payload) => {
          const nextPayload = payload.new as { data?: CustomBudget } | null;
          if (nextPayload?.data) {
            const newData = nextPayload.data;
            const nextUpdatedAt = payload.commit_timestamp || new Date().toISOString();
            setCustomBudget(prev => {
              const isDifferent = JSON.stringify(newData) !== JSON.stringify(prev);
              if (!isDifferent) return prev;
              persistBudgetToStorage(itinerary.id, newData, nextUpdatedAt);
              return newData;
            });
          }
        })
        .subscribe();

      return () => {
        subscription.unsubscribe();
      };
    }
    if (!saved) {
      persistBudgetToStorage(itinerary.id, defaultBudget, new Date().toISOString());
      hasLocalBudgetRef.current = true;
    }
    // Delay marking ready to prevent the defaultBudget re-triggering the save hook below
    // before the async loads complete.
    setTimeout(() => {
      budgetSyncReadyRef.current = true;
    }, 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itinerary.id, transportAtHome, foodAtHome, activitiesAtHome, costs, homeCurrency, user?.id, isDemoUser, isLocalTestUser]); // Explicitly include dependencies

  // The other phone (or another tab) changed this budget.
  useEffect(() => {
    const key = getBudgetStorageKey(itinerary.id);
    const onStorage = (event: StorageEvent) => {
      if (event.key !== key || !event.newValue) return;
      const incoming = normalizeBudget(loadFromStorage<CustomBudget>(key));
      if (!incoming) return;
      hasLocalBudgetRef.current = true;
      setCustomBudget((prev) => (JSON.stringify(prev) === JSON.stringify(incoming) ? prev : incoming));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [itinerary.id]);

  useEffect(() => {
    if (!budgetSyncReadyRef.current) return;
    const updatedAt = new Date().toISOString();
    
    // Prevent overriding real data with defaults just because the initial sync isn't ready
    if (!hasLocalBudgetRef.current && 
        JSON.stringify(customBudget.food.items) === '[]' && 
        JSON.stringify(customBudget.transportation.items) === '[]' && 
        JSON.stringify(customBudget.activities.items) === '[]') return;
        
    persistBudgetToStorage(itinerary.id, customBudget, updatedAt);
    hasLocalBudgetRef.current = true;
    
    if (isSupabaseConfigured() && user && !isDemoUser && !isLocalTestUser) {
      const syncToSupabase = async () => {
        const { error } = await supabase
          .from('budgets')
          .upsert({ id: itinerary.id, user_id: user.id, data: customBudget, updated_at: updatedAt });
        
        if (error) console.error('Error syncing budget:', error);
      };
      const timeout = setTimeout(syncToSupabase, 1000);
      return () => clearTimeout(timeout);
    }
  }, [customBudget, itinerary.id, user?.id, isDemoUser, isLocalTestUser]);

  const updateRange = (category: BudgetCategoryKey, type: 'min' | 'max', value: string) => {
    const numValue = parseInt(value) || 0;
    // Typed in the currency on screen, stored in the budget's own.
    const stored = display === budgetCurrency ? numValue : Math.round(money.convert(numValue, display, budgetCurrency));
    setCustomBudget(prev => ({
      ...prev,
      [category]: {
        ...prev[category],
        [type]: stored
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
  /** `amount` is in whichever currency is showing while it is typed. */
  const [expenseDraft, setExpenseDraft] = React.useState<Partial<ExpenseRecord> & { amount?: number }>({
    description: '',
    amount: 0,
    paidBy: 'You',
    category: 'general',
  });
  
  const handleAddExpense = () => {
    if (!expenseDraft.description || !expenseDraft.amount) return;

    const amounts: Record<CurrencyCode, number> = { [display]: expenseDraft.amount };
    if (budgetCurrency !== display) amounts[budgetCurrency] = money.convert(expenseDraft.amount, display, budgetCurrency);
    const newExpense: ExpenseRecord = {
      id: Date.now().toString(),
      description: expenseDraft.description,
      amounts,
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
      amount: 0,
      paidBy: 'You',
      category: 'general',
    });
  };

  const deleteExpense = ({ id, description }: ExpenseRecord) => {
    if (!window.confirm(`Delete “${description}”?`)) return;
    setCustomBudget(prev => ({
      ...prev,
      expenses: (prev.expenses || []).filter(e => e.id !== id)
    }));
  };

  /** An expense in the currency on screen: exactly as logged when it was logged in it. */
  const expenseInDisplay = (expense: ExpenseRecord) => {
    const amounts = expenseAmounts(expense);
    if (typeof amounts[display] === 'number') return amounts[display];
    const from = typeof amounts[budgetCurrency] === 'number' ? budgetCurrency : Object.keys(amounts)[0];
    return from ? money.convert(amounts[from], from, display) : 0;
  };

  const getExpensesTotal = () => {
    const expenses = customBudget.expenses || [];
    return expenses.reduce((sum, e) => sum + expenseInDisplay(e), 0);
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

  /**
   * An item's amount and the currency it is written in. A bare number is in
   * the budget's currency, except items copied from the itinerary, which are
   * in the money of their day's country. Text with no amount ("Add estimate", "10 Nights")
   * reads as nothing.
   */
  const readItemCost = (item: BudgetItem): { amount: number; currency: CurrencyCode } | null => {
    const value = item.cost;
    if (!value) return null;
    // Items copied from the plan ("auto-<day>-<n>") are in that day's money.
    const planDay = /^auto-(\d+)-/.exec(item.id);
    const planCurrency = planDay ? dayCurrency(Number(planDay[1])) : null;
    const plainCurrency = planCurrency ?? budgetCurrency;
    const normalized = value.replace(/,/g, '').trim();
    if (/^\d+(\.\d+)?$/.test(normalized)) return { amount: Number(normalized), currency: plainCurrency };
    const currency = detectCurrency(value, planCurrency ? [planCurrency, ...knownCurrencies] : knownCurrencies);
    const [first] = numbersIn(value);
    if (!currency || first === undefined) return null;
    return { amount: first, currency };
  };

  const getItemsTotal = (items: BudgetItem[]) => {
    return items.reduce((sum, item) => {
      const cost = readItemCost(item);
      return cost ? sum + money.convert(cost.amount, cost.currency, budgetCurrency) : sum;
    }, 0);
  };

  /** An item's cost in the currency on screen. */
  const getDisplayItemCost = (item: BudgetItem): string => {
    const cost = item.cost;
    const read = readItemCost(item);
    const convertedValue = read ? Math.round(money.convert(read.amount, read.currency, display)) : 0;
    if (cost.includes('/ pax')) {
      return `${currencySymbol} ${convertedValue.toLocaleString()} / pax`;
    }
    if (/nights?/i.test(cost)) {
      const nights = cost.replace(/RM\s?/g, '').replace(/\s*nights?/gi, '').trim();
      return `${nights} ${nights === '1' ? 'night' : 'nights'}`;
    }
    if (!read) return cost;
    return `${currencySymbol} ${convertedValue.toLocaleString()}`;
  };

  const getItemEditAmount = (item: BudgetItem) => readItemCost(item)?.amount ?? 0;
  const getItemEditPrefix = (item: BudgetItem) => money.label(readItemCost(item)?.currency ?? display);

  /** The trip's own plan totals are kept in the home currency; the budget may be in another. */
  const fromHome = (valueAtHome: number) => homeCurrency === budgetCurrency ? valueAtHome : Math.round(money.convert(valueAtHome, homeCurrency, budgetCurrency));

  const getCategoryRange = (category: BudgetCategoryKey, fallbackMin: number, fallbackMax: number): BudgetRange => {
    const categoryData = customBudget[category];
    const baseMin = categoryData?.min ?? fallbackMin;
    const baseMax = categoryData?.max ?? fallbackMax;
    const itemsTotal = getItemsTotal(categoryData?.items || []);
    const adjustedMax = Math.max(baseMax, itemsTotal);
    const adjustedMin = Math.min(baseMin, adjustedMax);
    return { min: adjustedMin, max: adjustedMax };
  };

  const flightsRange = getCategoryRange('flights', customBudget.flights.min, customBudget.flights.max);
  const accommodationRange = getCategoryRange('accommodation', customBudget.accommodation.min, customBudget.accommodation.max);
  const transportationRange = getCategoryRange(
    'transportation',
    customBudget.transportation?.min || fromHome(transportAtHome),
    customBudget.transportation?.max || fromHome(transportAtHome + (homeCurrency === 'MYR' ? 300 : 0))
  );
  const foodRange = getCategoryRange(
    'food',
    customBudget.food?.min || fromHome(foodAtHome),
    customBudget.food?.max || fromHome(foodAtHome + (homeCurrency === 'MYR' ? 500 : 0))
  );
  const activitiesRange = getCategoryRange(
    'activities',
    customBudget.activities?.min || fromHome(activitiesAtHome),
    customBudget.activities?.max || fromHome(activitiesAtHome + (homeCurrency === 'MYR' ? 200 : 0))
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

  /* The estimate as towers: solid up to the low figure, see-through up to the high one. */
  const [pickedPart, setPickedPart] = React.useState<BudgetCategoryKey | null>(null);
  const towers = JSON.stringify([
    { key: 'flights', label: 'Flights', ...flightsRange },
    { key: 'accommodation', label: 'Stay', ...accommodationRange },
    { key: 'transportation', label: 'Getting around', ...transportationRange },
    { key: 'food', label: 'Food', ...foodRange },
    { key: 'activities', label: 'Activities', ...activitiesRange },
    { key: 'misc', label: 'Shopping', ...miscRange },
  ]);
  const scene = React.useMemo((): ModelScene => ({ kind: 'budget', towers: JSON.parse(towers), focus: pickedPart }), [towers, pickedPart]);
  const pickPart = (key: string) => {
    setPickedPart((current) => (current === key ? null : key as BudgetCategoryKey));
    document.getElementById(`budget-${key}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  /** How much of the most it could cost goes on one part. */
  const shareOf = (range: BudgetRange) => (totalMax > 0 ? Math.round((range.max / totalMax) * 100) : 0);

  return (
    <div className={activeView === 'budget' ? 'model-page' : undefined}>
      {activeView === 'budget' && <CityStage scene={scene} onPick={pickPart} />}
      <div className={clsx('space-y-6', activeView === 'budget' && 'model-body')}>

      {/* Header Section */}
      <div>
        <div>
          <PageHeader
            title="Budget"
            subtitle={activeView === 'budget'
              ? (itinerary.cities.length > 0
                ? `Estimate for ${wallet ? `${wallet.audience} in ` : ''}${listPlaces(itinerary.cities)}, in ${currencySymbol} (${display}).`
                : 'Add where you’re going to get a first estimate.')
              : `What you’ve spent so far, in ${currencySymbol} (${display}).`}
          />
          <div className="-mt-3 mb-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
            <span>{describeTripPlaces(places.home, places.destinations)}</span>
            {onItineraryChange && (
              <button
                type="button"
                onClick={() => setShowPlaces(true)}
                className="px-1 py-2.5 -my-2 font-semibold underline underline-offset-4"
                style={{ color: 'var(--accent)' }}
              >
                Change
              </button>
            )}
          </div>

          {/* Segmented Control for Views */}
          <div className="mb-4 flex w-full sm:w-auto sm:inline-flex p-1 gap-1 rounded-2xl" style={{ backgroundColor: 'var(--surface)', border: '1px solid var(--outline)' }}>
            {([
              { view: 'budget', label: 'The estimate', icon: Wallet },
              { view: 'expenses', label: 'What we spent', icon: Receipt },
            ] as const).map(({ view, label, icon: Icon }) => (
              <button
                key={view}
                type="button"
                onClick={() => setActiveView(view)}
                aria-pressed={activeView === view}
                className="flex-1 sm:flex-none min-h-11 px-3 sm:px-5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
                style={activeView === view
                  ? { backgroundColor: 'var(--pick)', color: 'var(--pick-ink)' }
                  : { color: 'var(--ink)' }}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          {/* Currency Selector and Edit Button - Separate section below title */}
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 w-full">
            {/* Mobile: Compact Selector | Desktop: Full Selector */}
            <div className="sm:hidden flex">
              <CompactCurrencySelector money={money} />
            </div>
            <div className="hidden sm:block max-w-full overflow-x-auto">
              <CurrencySelector money={money} />
            </div>
          </div>
        </div>
      </div>

      {/* The total */}
      {activeView === 'budget' && (
        <div className="py-5" style={{ borderBlock: '1px solid var(--border)' }}>
          <div className="flex items-center justify-between gap-3">
            <div className="text-[15px] font-semibold" style={{ color: 'var(--ink-muted)' }}>{wallet?.totalEyebrow ?? 'Total estimate'}</div>
            <button onClick={() => setIsEditing(!isEditing)} className={clsx('pill-btn pill-sm shrink-0', isEditing ? 'pill-primary' : 'pill-ghost')}>
              {isEditing ? <Save className="w-4 h-4" /> : <Edit2 className="w-4 h-4" />}
              {isEditing ? 'Done' : 'Edit figures'}
            </button>
          </div>
          <div className="mt-1 font-display text-[2.1rem] md:text-[2.6rem] leading-tight tabular-nums" style={{ color: 'var(--ink)' }}>
            {currencySymbol}{Math.round(toDisplay(totalMin)).toLocaleString()} to {currencySymbol}{Math.round(toDisplay(totalMax)).toLocaleString()}
          </div>
          <p className="text-[15px] mt-1.5" style={{ color: 'var(--ink-muted)' }}>
            {wallet?.rangeNote ?? `For ${itinerary.days.length} ${itinerary.days.length === 1 ? 'day' : 'days'}. It updates as you add plans with costs.`}
          </p>
          <p className="text-[15px] mt-1.5" style={{ color: 'var(--ink-muted)' }}>
            On the model, the solid part of a tower is the low figure and the see-through part is the high one.
          </p>
        </div>
      )}

      {/* Actual Expenses Tracker */}
      {activeView === 'expenses' && (
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 md:p-6 border border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--accent-soft)', border: '1px solid var(--outline)', color: 'var(--ink)' }}
              >
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg md:text-xl font-bold text-slate-900 dark:text-white">What we spent</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">Add what you spend as you go</p>
              </div>
            </div>
            <button
              onClick={() => setShowAddExpenseModal(true)}
              className="pill-btn pill-primary w-full sm:w-auto justify-center"
            >
              <Plus className="w-4 h-4" /> Add expense
            </button>
          </div>

          {/* Settlement Summary */}
          <div className="grid grid-cols-1 gap-3 mb-4">
            <div className="p-4 rounded-2xl border text-center" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--outline)' }}>
              <div className="text-sm font-semibold mb-1" style={{ color: 'var(--ink-muted)' }}>Total so far</div>
              <div className="font-display text-2xl tabular-nums" style={{ color: 'var(--ink)' }}>
                {currencySymbol} {money.amount(getExpensesTotal(), display, 2)}
              </div>
            </div>
          </div>

          {/* Expenses List */}
          <div className="space-y-2.5">
            {(customBudget.expenses || []).length === 0 ? (
              <div className="text-center py-4 text-slate-400 dark:text-slate-500 text-sm">
                Nothing yet. Tap “Add expense” after you pay for something.
              </div>
            ) : (
              [...(customBudget.expenses || [])].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map(expense => (
                <div key={expense.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-700/50 group">
                  <div className="flex-1 min-w-0 pr-3">
                    <div className="font-bold text-slate-900 dark:text-white text-sm truncate">
                      {expense.description}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                      <span>{new Date(expense.date).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                    <div className="text-right">
                      <div className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">
                        {currencySymbol} {money.amount(expenseInDisplay(expense), display, 2)}
                      </div>
                    </div>
                    <button 
                      onClick={() => deleteExpense(expense)}
                      aria-label={`Delete ${expense.description}`}
                      className="w-10 h-10 -mr-2 grid place-items-center text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 transition-colors"
                    >
                      <X className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Breakdown Cards Grid */}
      {activeView === 'budget' && (
        <motion.div 
          initial="hidden"
          animate="visible"
          variants={{
            hidden: { opacity: 0 },
            visible: { opacity: 1, transition: { staggerChildren: 0.1 } }
          }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-4"
        >
        <motion.div variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } } }} className="relative group">
          <BudgetCard
            title="Flights"
            range={`${currencySymbol} ${Math.round(toDisplay(flightsRange.min)).toLocaleString()} - ${currencySymbol} ${Math.round(toDisplay(flightsRange.max)).toLocaleString()}`}
            description={wallet?.descriptions.flights ?? 'Add your own transport estimate and adjust it as your plans become clearer.'}
            icon={Plane}
            color="text-slate-900"
            percentage={shareOf(flightsRange)}
            isPicked={pickedPart === 'flights'}
            details={getCategoryItems('flights')}
            isEditing={isEditing}
            onUpdateRange={(t, v) => updateRange('flights', t, v)}
            onAddItem={openAddItemModal}
            onUpdateItem={(id, f, v) => updateCustomItem('flights', id, f, v)}
            onDeleteItem={(id) => deleteCustomItem('flights', id)}
            categoryKey="flights"
            currencySymbol={currencySymbol}
            getDisplayItemCost={getDisplayItemCost}
            min={Math.round(toDisplay(customBudget.flights.min))}
            max={Math.round(toDisplay(customBudget.flights.max))}
            parseCost={getItemEditAmount}
            costPrefix={getItemEditPrefix}
          />
        </motion.div>

        <motion.div variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } } }} className="relative group">
          <BudgetCard
            title="Accommodation"
            range={`${currencySymbol} ${Math.round(toDisplay(accommodationRange.min)).toLocaleString()} - ${currencySymbol} ${Math.round(toDisplay(accommodationRange.max)).toLocaleString()}`}
            description={wallet?.descriptions.accommodation ?? 'Add lodging estimates for hotels, rentals, or any other stay.'}
            icon={Hotel}
            color="text-slate-900"
            percentage={shareOf(accommodationRange)}
            isPicked={pickedPart === 'accommodation'}
            details={getCategoryItems('accommodation')}
            isEditing={isEditing}
            onUpdateRange={(t, v) => updateRange('accommodation', t, v)}
            onAddItem={openAddItemModal}
            onUpdateItem={(id, f, v) => updateCustomItem('accommodation', id, f, v)}
            onDeleteItem={(id) => deleteCustomItem('accommodation', id)}
            categoryKey="accommodation"
            currencySymbol={currencySymbol}
            getDisplayItemCost={getDisplayItemCost}
            min={Math.round(toDisplay(customBudget.accommodation.min))}
            max={Math.round(toDisplay(customBudget.accommodation.max))}
            parseCost={getItemEditAmount}
            costPrefix={getItemEditPrefix}
          />
        </motion.div>

        <motion.div variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } } }} className="relative group">
          <BudgetCard
            title="Transportation"
            range={`${currencySymbol} ${Math.round(toDisplay(transportationRange.min)).toLocaleString()} - ${currencySymbol} ${Math.round(toDisplay(transportationRange.max)).toLocaleString()}`}
            description={wallet?.descriptions.transportation ?? 'Add transfers, local transit, rides, or other transport costs.'}
            icon={Train}
            color="text-slate-900"
            percentage={shareOf(transportationRange)}
            isPicked={pickedPart === 'transportation'}
            details={getCategoryItems('transportation')}
            isEditing={isEditing}
            onUpdateRange={(t, v) => updateRange('transportation', t, v)}
            onAddItem={openAddItemModal}
            onUpdateItem={(id, f, v) => updateCustomItem('transportation', id, f, v)}
            onDeleteItem={(id) => deleteCustomItem('transportation', id)}
            categoryKey="transportation"
            currencySymbol={currencySymbol}
            getDisplayItemCost={getDisplayItemCost}
            min={Math.round(toDisplay(customBudget.transportation.min))}
            max={Math.round(toDisplay(customBudget.transportation.max))}
            parseCost={getItemEditAmount}
            costPrefix={getItemEditPrefix}
          />
        </motion.div>

        <motion.div variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } } }} className="relative group">
          <BudgetCard
            title="Food & Dining"
            range={`${currencySymbol} ${Math.round(toDisplay(foodRange.min)).toLocaleString()} - ${currencySymbol} ${Math.round(toDisplay(foodRange.max)).toLocaleString()}`}
            description="Daily meals including street food, casual dining, and a few nice dinners."
            icon={Utensils}
            color="text-slate-900"
            percentage={shareOf(foodRange)}
            isPicked={pickedPart === 'food'}
            details={getCategoryItems('food')}
            isEditing={isEditing}
            onUpdateRange={(t, v) => updateRange('food', t, v)}
            onAddItem={openAddItemModal}
            onUpdateItem={(id, f, v) => updateCustomItem('food', id, f, v)}
            onDeleteItem={(id) => deleteCustomItem('food', id)}
            categoryKey="food"
            currencySymbol={currencySymbol}
            getDisplayItemCost={getDisplayItemCost}
            min={Math.round(toDisplay(customBudget.food.min))}
            max={Math.round(toDisplay(customBudget.food.max))}
            parseCost={getItemEditAmount}
            costPrefix={getItemEditPrefix}
          />
        </motion.div>

        <motion.div variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } } }} className="relative group">
          <BudgetCard
            title="Activities"
            range={`${currencySymbol} ${Math.round(toDisplay(activitiesRange.min)).toLocaleString()} - ${currencySymbol} ${Math.round(toDisplay(activitiesRange.max)).toLocaleString()}`}
            description="Entrance fees to parks, museums, and cultural experiences."
            icon={Ticket}
            color="text-slate-900"
            percentage={shareOf(activitiesRange)}
            isPicked={pickedPart === 'activities'}
            details={getCategoryItems('activities')}
            isEditing={isEditing}
            onUpdateRange={(t, v) => updateRange('activities', t, v)}
            onAddItem={openAddItemModal}
            onUpdateItem={(id, f, v) => updateCustomItem('activities', id, f, v)}
            onDeleteItem={(id) => deleteCustomItem('activities', id)}
            categoryKey="activities"
            currencySymbol={currencySymbol}
            getDisplayItemCost={getDisplayItemCost}
            min={Math.round(toDisplay(customBudget.activities.min))}
            max={Math.round(toDisplay(customBudget.activities.max))}
            parseCost={getItemEditAmount}
            costPrefix={getItemEditPrefix}
          />
        </motion.div>

        <motion.div variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } } }} className="relative group">
          <BudgetCard
            title="Misc & Shopping"
            range={`${currencySymbol} ${Math.round(toDisplay(miscRange.min)).toLocaleString()} - ${currencySymbol} ${Math.round(toDisplay(miscRange.max)).toLocaleString()}`}
            description="Souvenirs, snacks, SIM cards, and unexpected expenses."
            icon={CreditCard}
            color="text-slate-900"
            percentage={shareOf(miscRange)}
            isPicked={pickedPart === 'misc'}
            details={getCategoryItems('misc')}
            isEditing={isEditing}
            onUpdateRange={(t, v) => updateRange('misc', t, v)}
            onAddItem={openAddItemModal}
            onUpdateItem={(id, f, v) => updateCustomItem('misc', id, f, v)}
            onDeleteItem={(id) => deleteCustomItem('misc', id)}
            categoryKey="misc"
            currencySymbol={currencySymbol}
            getDisplayItemCost={getDisplayItemCost}
            min={Math.round(toDisplay(customBudget.misc.min))}
            max={Math.round(toDisplay(customBudget.misc.max))}
            parseCost={getItemEditAmount}
            costPrefix={getItemEditPrefix}
          />
        </motion.div>
      </motion.div>
      )}

      </div>

      <TripPlacesDialog
        open={showPlaces}
        initial={{ homeCountry: places.home, destinationCountries: places.destinations }}
        title="Where is this trip?"
        intro="Home sets the money your budget is kept in. Figures you've already saved keep their own currency and convert at today's rate."
        confirmLabel="Save countries"
        onClose={() => setShowPlaces(false)}
        onConfirm={(value) => {
          onItineraryChange?.({ ...itinerary, ...value });
          setShowPlaces(false);
        }}
      />

      {createPortal(<AnimatePresence>
        {showAddItemModal && addItemCategory && (
          <div className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center p-2 sm:p-4 pt-10 sm:pt-4 overflow-y-auto">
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
                aria-label="Close"
                className="absolute top-2.5 right-2.5 w-11 h-11 grid place-items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mb-5 sm:mb-6 pr-8">
                Add item to {categoryLabels[addItemCategory]}
              </h3>

              <div className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="item-name" className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Name</label>
                  <input id="item-name"
                    value={draftItem.label}
                    onChange={(e) => setDraftItem(prev => ({ ...prev, label: e.target.value }))}
                    placeholder="Example: Metro top-up"
                    className="editorial-input"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="item-cost" className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Cost ({currencySymbol})</label>
                  <input id="item-cost"
                    value={draftItem.cost}
                    onChange={(e) => setDraftItem(prev => ({ ...prev, cost: e.target.value }))}
                    placeholder={`Amount in ${display}`}
                    className="editorial-input"
                  />
                </div>

                <button
                  onClick={confirmAddCategoryItem}
                  className="pill-btn pill-primary w-full justify-center min-h-12"
                >
                  <Save className="w-5 h-5" />
                  Save item
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>, document.body)}

      {createPortal(<AnimatePresence>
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
                aria-label="Close"
                className="absolute top-2.5 right-2.5 w-11 h-11 grid place-items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-6">
                Add an expense
              </h3>

              <div className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="expense-what" className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Description</label>
                  <input id="expense-what"
                    value={expenseDraft.description || ''}
                    onChange={(e) => setExpenseDraft(prev => ({ ...prev, description: e.target.value }))}
            placeholder="e.g., Dinner reservation"
                    className="editorial-input"
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="expense-amount" className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Amount ({currencySymbol})</label>
                  <input id="expense-amount"
                    type="number"
                    value={expenseDraft.amount || ''}
                    onChange={(e) => {
                      const amount = parseFloat(e.target.value) || 0;
                      setExpenseDraft(prev => ({ ...prev, amount }));
                    }}
                    placeholder="0.00"
                    className="editorial-input"
                  />
                </div>

                <button
                  onClick={handleAddExpense}
                  disabled={!expenseDraft.description || !expenseDraft.amount}
                  className="pill-btn pill-primary w-full justify-center min-h-12"
                >
                  <Save className="w-5 h-5" />
                  Save expense
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>, document.body)}

    </div>
  );
};
