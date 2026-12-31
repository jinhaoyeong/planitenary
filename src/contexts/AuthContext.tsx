import { createContext, useCallback, useContext, useRef, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { getMfaStatus, verifyTotpCode } from '../lib/authSecurity';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

interface AuthContextType {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  isDemoUser: boolean;
  isLocalTestUser: boolean;
  /** Cloud session signed in at AAL1 while MFA is enrolled — must verify TOTP. */
  needsMfaVerification: boolean;
  /** True once MFA status has been checked for the current cloud session. */
  mfaStatusReady: boolean;
  mfaError: boolean;
  /** True when the cloud account has at least one verified TOTP factor. */
  mfaEnabled: boolean;
  mfaFactorId: string | null;
  /** True while the user is completing a password recovery session. */
  isPasswordRecovery: boolean;
  signInDemo: () => void;
  signInLocal: (email: string, password: string) => { success: boolean; error?: string };
  signUpLocal: (email: string, password: string) => { success: boolean; error?: string };
  completeMfaChallenge: (code: string) => Promise<{ success: boolean; error?: string }>;
  refreshMfaStatus: () => Promise<void>;
  clearPasswordRecovery: () => void;
  signOut: () => Promise<void>;
}

export const DEMO_EMAIL = 'demo@travelhandbook.local';
export const DEMO_PASSWORD = 'Demo1234';

const DEMO_STORAGE_KEY = 'travel-handbook-demo-user';
const LOCAL_AUTH_USERS_KEY = 'travel-handbook-local-auth-users';
const LOCAL_AUTH_SESSION_KEY = 'travel-handbook-local-auth-session';

interface LocalAuthUser {
  email: string;
  password: string;
}

const createDemoUser = (): User =>
  ({
    id: 'demo-user',
    email: DEMO_EMAIL,
    aud: 'authenticated',
    role: 'authenticated',
    created_at: new Date().toISOString(),
    app_metadata: {},
    user_metadata: { demo: true },
  }) as User;

const createLocalTestUser = (email: string): User =>
  ({
    id: `local-${email.toLowerCase()}`,
    email,
    aud: 'authenticated',
    role: 'authenticated',
    created_at: new Date().toISOString(),
    app_metadata: {},
    user_metadata: { localTest: true },
  }) as User;

export const hasAuthCallbackUrl = () => {
  if (typeof window === 'undefined') return false;
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const queryParams = new URLSearchParams(window.location.search);
  return Boolean(
    hashParams.get('type') === 'recovery' ||
    queryParams.get('type') === 'recovery' ||
    hashParams.get('error') ||
    queryParams.get('error') ||
    hashParams.get('error_code') ||
    queryParams.get('error_code') ||
    hashParams.get('error_description') ||
    queryParams.get('error_description') ||
    hashParams.get('access_token') ||
    queryParams.get('access_token') ||
    hashParams.get('code') ||
    queryParams.get('code'),
  );
};

const hasPasswordRecoveryUrl = () => {
  if (typeof window === 'undefined') return false;
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const queryParams = new URLSearchParams(window.location.search);
  return hashParams.get('type') === 'recovery' || queryParams.get('type') === 'recovery';
};

const readLocalAuthUsers = (): LocalAuthUser[] => {
  const raw = localStorage.getItem(LOCAL_AUTH_USERS_KEY);
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as LocalAuthUser[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => typeof item?.email === 'string' && typeof item?.password === 'string');
  } catch {
    return [];
  }
};

const writeLocalAuthUsers = (users: LocalAuthUser[]) => {
  localStorage.setItem(LOCAL_AUTH_USERS_KEY, JSON.stringify(users));
};

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  isLoading: true,
  isDemoUser: false,
  isLocalTestUser: false,
  needsMfaVerification: false,
  mfaStatusReady: false,
  mfaError: false,
  mfaEnabled: false,
  mfaFactorId: null,
  isPasswordRecovery: false,
  signInDemo: () => {},
  signInLocal: () => ({ success: false }),
  signUpLocal: () => ({ success: false }),
  completeMfaChallenge: async () => ({ success: false }),
  refreshMfaStatus: async () => {},
  clearPasswordRecovery: () => {},
  signOut: async () => {},
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [initial] = useState(() => {
    const callback = hasAuthCallbackUrl();
    const demo = !callback && localStorage.getItem(DEMO_STORAGE_KEY) === 'true';
    const email = import.meta.env.DEV && !callback && !demo ? localStorage.getItem(LOCAL_AUTH_SESSION_KEY) : null;
    const user = demo ? createDemoUser() : email ? createLocalTestUser(email) : null;
    return { demo, email, user, cloud: !user && isSupabaseConfigured() };
  });
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(initial.user);
  const [isLoading, setIsLoading] = useState(initial.cloud);
  const [isDemoUser, setIsDemoUser] = useState(initial.demo);
  const [isLocalTestUser, setIsLocalTestUser] = useState(Boolean(initial.email));
  const [needsMfaVerification, setNeedsMfaVerification] = useState(false);
  const [mfaStatusReady, setMfaStatusReady] = useState(!initial.cloud);
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(() => initial.cloud && hasPasswordRecoveryUrl());

  const [mfaError, setMfaError] = useState(false);
  const generation = useRef(0);
  const applyMfaStatus = useCallback(async (activeSession: Session | null) => {
    const attempt = ++generation.current;
    setMfaError(false);
    setMfaStatusReady(false);
    if (!activeSession || !isSupabaseConfigured()) {
      setNeedsMfaVerification(false);
      setMfaEnabled(false);
      setMfaFactorId(null);
      setMfaStatusReady(true);
      return;
    }

    try {
      const status = await getMfaStatus();
      if (attempt !== generation.current) return;
      setNeedsMfaVerification(status.needsChallenge);
      setMfaEnabled(status.isEnabled);
      setMfaFactorId(status.verifiedFactors[0]?.id ?? null);
      setMfaStatusReady(true);
    } catch {
      if (attempt !== generation.current) return;
      setMfaError(true);
      setMfaStatusReady(false);
    }
  }, []);

  const refreshMfaStatus = useCallback(async () => {
    await applyMfaStatus(session);
  }, [applyMfaStatus, session]);

  useEffect(() => {
    if (!import.meta.env.DEV || hasAuthCallbackUrl()) localStorage.removeItem(LOCAL_AUTH_SESSION_KEY);
    if (!initial.cloud) return;
    let cancelled = false;
    const recoveryUrl = hasPasswordRecoveryUrl();

    supabase.auth.getSession().then(async ({ data: { session: nextSession } }) => {
      if (cancelled) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setIsDemoUser(false);
      setIsLocalTestUser(false);
      if (recoveryUrl) {
        setNeedsMfaVerification(false);
        setMfaStatusReady(true);
      } else {
        await applyMfaStatus(nextSession);
      }
      if (!cancelled) setIsLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      const recoverySession = event === 'PASSWORD_RECOVERY' || hasPasswordRecoveryUrl();
      setIsPasswordRecovery(recoverySession);
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setIsDemoUser(false);
      setIsLocalTestUser(false);
      if (recoverySession) {
        setNeedsMfaVerification(false);
        setMfaStatusReady(true);
      } else {
        void applyMfaStatus(nextSession);
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [applyMfaStatus, initial.cloud]);

  const signInDemo = () => {
    localStorage.setItem(DEMO_STORAGE_KEY, 'true');
    localStorage.removeItem(LOCAL_AUTH_SESSION_KEY);
    setSession(null);
    setUser(createDemoUser());
    setIsDemoUser(true);
    setIsLocalTestUser(false);
    setNeedsMfaVerification(false);
    setMfaEnabled(false);
    setMfaFactorId(null);
    setMfaStatusReady(true);
    setIsLoading(false);
  };

  const signInLocal = (email: string, password: string) => {
    if (!import.meta.env.DEV) return { success: false };

    const normalizedEmail = email.trim().toLowerCase();
    const matchedUser = readLocalAuthUsers().find(
      (item) => item.email.toLowerCase() === normalizedEmail && item.password === password
    );

    if (!matchedUser) {
      return { success: false, error: 'Incorrect email or password.' };
    }

    localStorage.removeItem(DEMO_STORAGE_KEY);
    localStorage.setItem(LOCAL_AUTH_SESSION_KEY, matchedUser.email);
    setSession(null);
    setUser(createLocalTestUser(matchedUser.email));
    setIsDemoUser(false);
    setIsLocalTestUser(true);
    setNeedsMfaVerification(false);
    setMfaEnabled(false);
    setMfaFactorId(null);
    setMfaStatusReady(true);
    setIsLoading(false);
    return { success: true };
  };

  const signUpLocal = (email: string, password: string) => {
    if (!import.meta.env.DEV) return { success: false };

    const normalizedEmail = email.trim().toLowerCase();
    const users = readLocalAuthUsers();

    if (users.some((item) => item.email.toLowerCase() === normalizedEmail)) {
      return { success: false, error: 'A local test account with this email already exists. Try signing in instead.' };
    }

    const nextUsers = [...users, { email: normalizedEmail, password }];
    writeLocalAuthUsers(nextUsers);
    localStorage.removeItem(DEMO_STORAGE_KEY);
    localStorage.setItem(LOCAL_AUTH_SESSION_KEY, normalizedEmail);
    setSession(null);
    setUser(createLocalTestUser(normalizedEmail));
    setIsDemoUser(false);
    setIsLocalTestUser(true);
    setNeedsMfaVerification(false);
    setMfaEnabled(false);
    setMfaFactorId(null);
    setMfaStatusReady(true);
    setIsLoading(false);
    return { success: true };
  };

  const completeMfaChallenge = async (code: string) => {
    if (!mfaFactorId) {
      return { success: false, error: 'No authenticator is enrolled on this account.' };
    }

    try {
      await verifyTotpCode(mfaFactorId, code);
      const verified = await supabase.auth.getSession();
      if (verified.error || !verified.data.session) throw new Error('Unable to confirm the verified session.');
      await applyMfaStatus(verified.data.session);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Invalid authenticator code.',
      };
    }
  };

  const signOut = async () => {
    localStorage.removeItem(DEMO_STORAGE_KEY);
    localStorage.removeItem(LOCAL_AUTH_SESSION_KEY);
    setSession(null);
    generation.current++;
    setMfaError(false);
    setUser(null);
    setIsDemoUser(false);
    setIsLocalTestUser(false);
    setNeedsMfaVerification(false);
    setMfaEnabled(false);
    setMfaFactorId(null);
    setMfaStatusReady(false);
    if (isSupabaseConfigured()) {
      await supabase.auth.signOut();
    }
  };

  const clearPasswordRecovery = () => {
    if (!isDemoUser && !isLocalTestUser) void applyMfaStatus(session);
    setIsPasswordRecovery(false);
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        isLoading,
        isDemoUser,
        isLocalTestUser,
        needsMfaVerification,
        mfaStatusReady, mfaError,
        mfaEnabled,
        mfaFactorId,
        isPasswordRecovery,
        signInDemo,
        signInLocal,
        signUpLocal,
        completeMfaChallenge,
        refreshMfaStatus,
        clearPasswordRecovery,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
