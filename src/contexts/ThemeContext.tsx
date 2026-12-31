/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  return <AccountTheme key={user?.id} children={children} />;
}

function AccountTheme({ children }: { children: React.ReactNode }) {
  const { user, isDemoUser, isLocalTestUser } = useAuth();
  const cloudReadyRef = useRef(false);
  const [theme, setTheme] = useState<Theme>(() => {
    // 1. Prioritize user's manual selection from localStorage
    const savedTheme = (localStorage.getItem('theme-' + user?.id) ?? localStorage.getItem('theme')) as Theme;
    if (savedTheme) {
      return savedTheme;
    }
    // 2. Fallback to system preference
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  // Listener for system theme changes
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const handleChange = (e: MediaQueryListEvent) => {
      // Only follow system if user hasn't manually overridden it
      if (!localStorage.getItem('theme')) {
        setTheme(e.matches ? 'dark' : 'light');
      }
    };

    // Modern browsers use addEventListener
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    // The phone's status bar takes the page's colour, whatever the phone itself is set to.
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
      meta.content = theme === 'dark' ? '#1B1220' : '#F7EEF0';
    });
    // Safari on an iPhone goes by what lies along the top of the page instead, and remembers its first colour: day kept
    // the night's strip behind the clock. Something new there, for a moment, makes it look again.
    if (!CSS.supports('-webkit-touch-callout', 'none')) return;
    const strip = document.createElement('div');
    strip.style.cssText = 'position:fixed;inset:0 0 auto;height:12px;background:var(--bg);z-index:100;pointer-events:none';
    strip.setAttribute('aria-hidden', 'true');
    document.body.append(strip);
    const done = setTimeout(() => strip.remove(), 120);
    return () => {
      clearTimeout(done);
      strip.remove();
    };
  }, [theme]);

  useEffect(() => {
    cloudReadyRef.current = false;
    if (!user) return;
    const accountKey = `theme-${user.id}`;
    if (!isSupabaseConfigured() || isDemoUser || isLocalTestUser) {
      cloudReadyRef.current = true;
      return;
    }
    let mounted = true;
    void supabase.from('user_preferences').select('theme').eq('user_id', user.id).maybeSingle().then(({ data, error }) => {
      if (!mounted) return;
      if (error) console.error('Failed to load cloud theme preference:', error);
      const cloudTheme = data?.theme;
      if (cloudTheme === 'light' || cloudTheme === 'dark') {
        setTheme(cloudTheme);
        localStorage.setItem(accountKey, cloudTheme);
      }
      cloudReadyRef.current = true;
    });
    return () => { mounted = false; };
  }, [user, isDemoUser, isLocalTestUser]);

  useEffect(() => {
    if (!user || !cloudReadyRef.current) return;
    localStorage.setItem(`theme-${user.id}`, theme);
    if (!isSupabaseConfigured() || isDemoUser || isLocalTestUser) return;
    const timeoutId = window.setTimeout(async () => {
      const { error } = await supabase.from('user_preferences').upsert({
        user_id: user.id,
        theme,
        updated_at: new Date().toISOString(),
      });
      if (error) console.error('Failed to save cloud theme preference:', error);
    }, 500);
    return () => window.clearTimeout(timeoutId);
  }, [theme, user, isDemoUser, isLocalTestUser]);

  const toggleTheme = () => {
    setTheme((prev) => {
      const newTheme = prev === 'light' ? 'dark' : 'light';
      localStorage.setItem('theme', newTheme);
      return newTheme;
    });
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
