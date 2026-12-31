import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { CurrencyCode, ExchangeRates } from '../lib/currency';
import { fetchExchangeRates, initialRates } from '../lib/currency';
import { useAuth } from './AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

interface CurrencyContextType {
  rates: ExchangeRates;
  refreshRates: () => Promise<void>;
  /** The currency last picked in any wallet; each trip uses it when it can. */
  preferredCurrency: CurrencyCode | null;
  setPreferredCurrency: (code: CurrencyCode) => void;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

const CURRENCY_STORAGE_KEY = 'selected-currency';
const isCurrencyCode = (value: unknown): value is CurrencyCode => typeof value === 'string' && /^[A-Z]{3}$/.test(value);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return <AccountCurrency key={user?.id} children={children} />;
}

function AccountCurrency({ children }: { children: React.ReactNode }) {
  const { user, isDemoUser, isLocalTestUser } = useAuth();
  const cloudReadyRef = useRef(false);
  const [preferredCurrency, setPreferredState] = useState<CurrencyCode | null>(() => {
    const saved = localStorage.getItem('selected-currency-' + user?.id) ?? localStorage.getItem(CURRENCY_STORAGE_KEY);
    return isCurrencyCode(saved) ? saved : null;
  });
  const [rates, setRates] = useState<ExchangeRates>(initialRates);

  const setPreferredCurrency = useCallback((code: CurrencyCode) => {
    setPreferredState(code);
    localStorage.setItem(CURRENCY_STORAGE_KEY, code);
  }, []);

  useEffect(() => {
    let mounted = true;
    const loadRates = async () => {
      const next = await fetchExchangeRates();
      if (mounted) setRates(next);
    };

    void loadRates();
    const intervalId = setInterval(loadRates, 15 * 60 * 1000);
    const handleFocus = () => { void loadRates(); };
    const handleVisibility = () => { if (document.visibilityState === 'visible') void loadRates(); };
    window.addEventListener('focus', handleFocus);
    window.addEventListener('online', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      mounted = false;
      clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const refreshRates = useCallback(async () => {
    setRates((current) => ({ ...current, isLoading: true }));
    setRates(await fetchExchangeRates(true));
  }, []);

  useEffect(() => {
    cloudReadyRef.current = false;
    if (!user) return;
    const accountKey = `selected-currency-${user.id}`;
    if (!isSupabaseConfigured() || isDemoUser || isLocalTestUser) {
      cloudReadyRef.current = true;
      return;
    }
    let mounted = true;
    void supabase.from('user_preferences').select('currency').eq('user_id', user.id).maybeSingle().then(({ data, error }) => {
      if (!mounted) return;
      if (error) console.error('Failed to load cloud currency preference:', error);
      if (isCurrencyCode(data?.currency)) {
        setPreferredState(data.currency);
        localStorage.setItem(accountKey, data.currency);
        localStorage.setItem(CURRENCY_STORAGE_KEY, data.currency);
      }
      cloudReadyRef.current = true;
    });
    return () => { mounted = false; };
  }, [user, isDemoUser, isLocalTestUser]);

  useEffect(() => {
    if (!user || !cloudReadyRef.current || !preferredCurrency) return;
    localStorage.setItem(`selected-currency-${user.id}`, preferredCurrency);
    if (!isSupabaseConfigured() || isDemoUser || isLocalTestUser) return;
    const timeoutId = window.setTimeout(async () => {
      const { error } = await supabase.from('user_preferences').upsert({
        user_id: user.id,
        currency: preferredCurrency,
        updated_at: new Date().toISOString(),
      });
      if (error) console.error('Failed to save cloud currency preference:', error);
    }, 500);
    return () => window.clearTimeout(timeoutId);
  }, [preferredCurrency, user, isDemoUser, isLocalTestUser]);

  return (
    <CurrencyContext.Provider value={{ rates, refreshRates, preferredCurrency, setPreferredCurrency }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (context === undefined) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return context;
}
