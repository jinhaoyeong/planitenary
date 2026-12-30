import { useState, useEffect, useRef, useCallback, type ReactNode } from 'react';
import { motion, AnimatePresence, useMotionValue, useTransform, animate } from 'framer-motion';
import { Lock, ShieldAlert, Unlock } from 'lucide-react';
import { EDITION } from '../edition';
import { setLockedHandler, startCloudSync } from '../lib/cloudSync';

/* ─── disable React DevTools in production ─── */
if (import.meta.env.PROD && typeof window !== 'undefined') {
  const hook = (window as any).__REACT_DEVTOOLS_GLOBAL_HOOK__;
  if (hook) {
    hook.inject = () => {};
    hook.onCommitFiberRoot = () => {};
    hook.onCommitFiberUnmount = () => {};
  }
}

/* ─── constants ─── */
const SESSION_KEY = 'ctb_session';
const ATTEMPT_KEY = 'ctb_attempts';
const VERIFIER_KEY = 'unlock-verifier';
const INACTIVITY_LIMIT = 20 * 60 * 1000;
const CHECK_INTERVAL = 30 * 1000;
const PIN_LENGTH = 6;
const MAX_ATTEMPTS = 5;
const LOCKOUT_ESCALATION = [30, 60, 120, 300]; // seconds — escalates each round
const PBKDF2_ITERATIONS = 150_000;

/* ─── premium easings ─── */
const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;
const EASE_OUT_QUART = [0.25, 1, 0.5, 1] as const;

/* ─── this tab's unlocked session ─── */
interface SessionData {
  lastActivity: number;
  createdAt: number;
}

function readSession(): SessionData | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (typeof p.lastActivity !== 'number' || typeof p.createdAt !== 'number') return null;
    return p as SessionData;
  } catch {
    return null;
  }
}

function touchSession() {
  const session = readSession();
  if (!session) return;
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ ...session, lastActivity: Date.now() }));
}

function createSession() {
  const now = Date.now();
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ lastActivity: now, createdAt: now }));
}

function clearSession() {
  sessionStorage.removeItem(SESSION_KEY);
}

function isSessionValid(): boolean {
  const session = readSession();
  if (!session) return false;
  return Date.now() - session.lastActivity < INACTIVITY_LIMIT;
}

/* ─── the passcode, remembered on this phone so it opens without signal ─── */
interface Verifier {
  salt: string;
  hash: string;
  iterations: number;
}

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

/** A slow one-way scramble of the passcode, so the saved copy can't be read back. */
async function scramble(code: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256);
  return toBase64(new Uint8Array(bits));
}

function readVerifier(): Verifier | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(VERIFIER_KEY) || 'null') as Verifier | null;
    if (!parsed || typeof parsed.salt !== 'string' || typeof parsed.hash !== 'string' || typeof parsed.iterations !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

async function rememberPasscode(code: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await scramble(code, salt, PBKDF2_ITERATIONS);
  localStorage.setItem(VERIFIER_KEY, JSON.stringify({ salt: toBase64(salt), hash, iterations: PBKDF2_ITERATIONS }));
}

function forgetPasscode() {
  localStorage.removeItem(VERIFIER_KEY);
}

/** True or false when this phone has the passcode remembered, null when it doesn't. */
async function matchesRememberedPasscode(code: string): Promise<boolean | null> {
  const verifier = readVerifier();
  if (!verifier) return null;
  try {
    return (await scramble(code, fromBase64(verifier.salt), verifier.iterations)) === verifier.hash;
  } catch {
    return null;
  }
}

/* ─── the server, which holds the real passcode ─── */
type ServerAnswer =
  | { kind: 'ok' }
  | { kind: 'wrong' }
  | { kind: 'too-many'; retryAfter: number }
  | { kind: 'not-set-up' }
  | { kind: 'offline' };

async function askServer(code: string): Promise<ServerAnswer> {
  try {
    const response = await fetch('/api/unlock', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ passcode: code }),
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (response.ok) return { kind: 'ok' };
    if (response.status === 401) return { kind: 'wrong' };
    if (response.status === 429) {
      const body = (await response.json().catch(() => ({}))) as { retryAfter?: number };
      return { kind: 'too-many', retryAfter: Math.max(1, Number(body.retryAfter) || 60) };
    }
    if (response.status === 503) return { kind: 'not-set-up' };
    return { kind: 'offline' };
  } catch {
    return { kind: 'offline' };
  }
}

/** Whether the server still knows this phone: null when it can't be reached. */
async function serverKnowsPhone(): Promise<boolean | null> {
  try {
    const response = await fetch('/api/session', { credentials: 'same-origin', cache: 'no-store' });
    if (response.ok) return true;
    if (response.status === 401) return false;
    return null;
  } catch {
    return null;
  }
}

/** The passcode typed in this tab, kept in memory only, to reconnect quietly. */
let typedPasscode: string | null = null;

/* ─── persistent attempt tracking (survives refresh) ─── */
interface AttemptData {
  count: number;
  lockUntil: number;
  lockRound: number;
}

function getAttemptData(): AttemptData {
  try {
    const raw = localStorage.getItem(ATTEMPT_KEY);
    if (!raw) return { count: 0, lockUntil: 0, lockRound: 0 };
    const p = JSON.parse(raw);
    return {
      count: typeof p.count === 'number' ? p.count : 0,
      lockUntil: typeof p.lockUntil === 'number' ? p.lockUntil : 0,
      lockRound: typeof p.lockRound === 'number' ? p.lockRound : 0,
    };
  } catch {
    return { count: 0, lockUntil: 0, lockRound: 0 };
  }
}

function persistAttemptData(data: AttemptData): void {
  localStorage.setItem(ATTEMPT_KEY, JSON.stringify(data));
}

function clearAttemptData(): void {
  localStorage.removeItem(ATTEMPT_KEY);
}

/* ═══════════════════════════════════════════════════
   Wrapper — owns the auth state + inactivity timers
   ═══════════════════════════════════════════════════ */
export function PasswordGateWrapper({ children }: { children: ReactNode }) {
  const [authenticated, setAuthenticated] = useState(() => isSessionValid());
  const [showContent, setShowContent] = useState(() => isSessionValid());
  const [revealPhase, setRevealPhase] = useState<'idle' | 'revealing'>('idle');
  const [notice, setNotice] = useState<string | null>(null);
  // A fresh passcode screen each time it locks, even if the last one is
  // still on its way out.
  const [gateKey, setGateKey] = useState(0);

  const lock = useCallback(() => {
    clearSession();
    setShowContent(false);
    setRevealPhase('idle');
    setAuthenticated(false);
    setGateKey((key) => key + 1);
  }, []);

  /* — the passcode was changed on the other phone or the server — */
  const passcodeChanged = useCallback(() => {
    forgetPasscode();
    typedPasscode = null;
    setNotice('The passcode has changed. Enter the new one.');
    lock();
  }, [lock]);

  /* — make sure the server knows this phone, then start sharing — */
  const connect = useCallback(async (code: string | null) => {
    if (code) typedPasscode = code;
    const known = await serverKnowsPhone();
    if (known === false) {
      if (!typedPasscode) {
        setNotice('Enter the passcode again to keep both phones in step.');
        lock();
        return;
      }
      const answer = await askServer(typedPasscode);
      if (answer.kind === 'wrong') {
        passcodeChanged();
        return;
      }
      if (answer.kind !== 'ok') return; // try again on the next unlock
    }
    startCloudSync();
  }, [lock, passcodeChanged]);

  /* — when the server stops recognising this phone mid-way — */
  useEffect(() => {
    setLockedHandler(() => {
      void connect(null);
    });
    return () => setLockedHandler(null);
  }, [connect]);

  /* — a newer version arrived while the passcode is asked for: start with
       that one, as the files of this one have just been taken away — */
  useEffect(() => {
    const worker = navigator.serviceWorker;
    if (authenticated || !worker?.controller) return;
    const startAgain = () => window.location.reload();
    worker.addEventListener('controllerchange', startAgain);
    return () => worker.removeEventListener('controllerchange', startAgain);
  }, [authenticated]);

  /* — already unlocked in this tab (a reload): carry on sharing — */
  useEffect(() => {
    if (authenticated) void connect(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const unlock = useCallback((code: string, alreadyConnected: boolean) => {
    createSession();
    clearAttemptData();
    setNotice(null);
    setAuthenticated(true);
    setShowContent(true);
    setRevealPhase('revealing');
    typedPasscode = code;
    if (alreadyConnected) startCloudSync();
    else void connect(code);
  }, [connect]);

  /* — activity listeners — */
  useEffect(() => {
    if (!authenticated) return;
    const onActivity = () => touchSession();
    const events = ['click', 'scroll', 'keydown', 'touchstart', 'mousemove'] as const;
    events.forEach((e) => window.addEventListener(e, onActivity, { passive: true }));
    return () => {
      events.forEach((e) => window.removeEventListener(e, onActivity));
    };
  }, [authenticated]);

  /* — periodic expiry check — */
  useEffect(() => {
    if (!authenticated) return;
    const id = setInterval(() => {
      if (!isSessionValid()) lock();
    }, CHECK_INTERVAL);
    return () => clearInterval(id);
  }, [authenticated, lock]);

  /* — check on tab re-focus — */
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && authenticated && !isSessionValid()) {
        lock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [authenticated, lock]);

  const wasAlreadyValid = isSessionValid() && revealPhase === 'idle';

  return (
    <>
      {/* App content — mounts as soon as authenticated, behind the gate */}
      {showContent && (
        <AppReveal immediate={wasAlreadyValid}>
          {children}
        </AppReveal>
      )}

      {/* Gate overlay — exits on top of content with split-curtain */}
      <AnimatePresence>
        {!authenticated && (
          <PasswordGate key={`gate-${gateKey}`} onUnlock={unlock} notice={notice} />
        )}
      </AnimatePresence>
    </>
  );
}

/* ═══════════════════════════════════════════════════
   App reveal: a short fade in after unlock
   ═══════════════════════════════════════════════════ */
function AppReveal({ children, immediate }: { children: ReactNode; immediate: boolean }) {
  if (immediate) {
    return <>{children}</>;
  }

  return (
    <div className="relative">
      {/* Fades away to show the app */}
      <motion.div
        className="fixed inset-0 z-[9998] pointer-events-none"
        style={{ backgroundColor: 'var(--bg)' }}
        initial={{ opacity: 1 }}
        animate={{ opacity: 0 }}
        transition={{ duration: 0.3, ease: EASE_OUT_QUART }}
      />

      {/* The app fades in */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: EASE_OUT_QUART, delay: 0.05 }}
      >
        {children}
      </motion.div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════
   Gate UI — full-screen PIN overlay
   ═══════════════════════════════════════════════════ */

const boxContainerVariants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.04, delayChildren: 0.12 },
  },
};

const boxVariants = {
  hidden: { opacity: 0, y: 20, scale: 0.8 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring' as const, stiffness: 400, damping: 25 },
  },
};

function PasswordGate({ onUnlock, notice }: {
  onUnlock: (code: string, alreadyConnected: boolean) => void;
  notice: string | null;
}) {
  const [digits, setDigits] = useState<string[]>(Array(PIN_LENGTH).fill(''));
  const [error, setError] = useState(false);
  const [message, setMessage] = useState<string | null>(notice);
  const [checking, setChecking] = useState(false);
  const [success, setSuccess] = useState(false);
  const [filledIndex, setFilledIndex] = useState(-1);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Persistent attempt tracking (survives refresh)
  const attemptRef = useRef<AttemptData>(getAttemptData());
  const [lockCountdown, setLockCountdown] = useState(() => {
    const data = getAttemptData();
    if (data.lockUntil > Date.now()) {
      return Math.ceil((data.lockUntil - Date.now()) / 1000);
    }
    return 0;
  });

  // Animated progress bar
  const progress = useMotionValue(0);
  const progressWidth = useTransform(progress, [0, PIN_LENGTH], ['0%', '100%']);
  const progressOpacity = useTransform(progress, [0, 0.5, PIN_LENGTH], [0, 1, 1]);

  // Focus first input on mount
  useEffect(() => {
    const t = setTimeout(() => inputRefs.current[0]?.focus(), 150);
    return () => clearTimeout(t);
  }, []);

  // Update progress bar
  useEffect(() => {
    const filled = digits.filter((d) => d !== '').length;
    animate(progress, filled, { type: 'spring', stiffness: 300, damping: 30 });
  }, [digits, progress]);

  // Lockout countdown
  useEffect(() => {
    if (lockCountdown <= 0) return;
    const id = setInterval(() => {
      setLockCountdown((c) => {
        if (c <= 1) { clearInterval(id); return 0; }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [lockCountdown]);

  const isLockedOut = lockCountdown > 0;

  const clearInputs = () => {
    setDigits(Array(PIN_LENGTH).fill(''));
    setFilledIndex(-1);
    setTimeout(() => inputRefs.current[0]?.focus(), 60);
  };

  const verify = useCallback(
    async (code: string) => {
      if (checking || isLockedOut) return;
      setChecking(true);

      const succeed = (alreadyConnected: boolean) => {
        setMessage(null);
        setSuccess(true);
        setTimeout(() => {
          window.scrollTo({ top: 0, behavior: 'instant' });
          onUnlock(code, alreadyConnected);
        }, 350);
      };
      const tryAgain = (text: string) => {
        setMessage(text);
        clearInputs();
      };

      // This phone remembers the passcode: open straight away, even without
      // signal, and check in with the server in the background.
      const remembered = await matchesRememberedPasscode(code);
      if (remembered) {
        succeed(false);
        setChecking(false);
        return;
      }

      // First time on this phone, or the passcode has changed: ask the server.
      const answer = await askServer(code);
      if (answer.kind === 'ok') {
        await rememberPasscode(code).catch(() => undefined);
        succeed(true);
        setChecking(false);
        return;
      }
      if (answer.kind === 'too-many') {
        const updated: AttemptData = { ...attemptRef.current, count: 0, lockUntil: Date.now() + answer.retryAfter * 1000 };
        attemptRef.current = updated;
        persistAttemptData(updated);
        setLockCountdown(answer.retryAfter);
        clearInputs();
        setChecking(false);
        return;
      }
      if (answer.kind === 'not-set-up') {
        tryAgain("The passcode hasn't been set up on the server yet.");
        setChecking(false);
        return;
      }
      if (answer.kind === 'offline' && remembered === null) {
        tryAgain('Connect to the internet to unlock on this phone the first time.');
        setChecking(false);
        return;
      }

      {
        setMessage(null);
        const data = attemptRef.current;
        const nextCount = data.count + 1;

        setError(true);
        setTimeout(() => {
          setError(false);
          clearInputs();
        }, 700);

        if (nextCount >= MAX_ATTEMPTS) {
          // Escalating lockout: 30s → 60s → 120s → 300s
          const lockSecs =
            LOCKOUT_ESCALATION[Math.min(data.lockRound, LOCKOUT_ESCALATION.length - 1)];
          const updated: AttemptData = {
            count: 0,
            lockUntil: Date.now() + lockSecs * 1000,
            lockRound: data.lockRound + 1,
          };
          attemptRef.current = updated;
          persistAttemptData(updated);
          setLockCountdown(lockSecs);
        } else {
          const updated: AttemptData = { ...data, count: nextCount };
          attemptRef.current = updated;
          persistAttemptData(updated);
        }
      }
      setChecking(false);
    },
    [checking, isLockedOut, onUnlock],
  );

  const handleChange = (index: number, value: string) => {
    if (isLockedOut || success) return;

    // Handle paste
    if (value.length > 1) {
      const pasted = value.replace(/\D/g, '').slice(0, PIN_LENGTH).split('');
      const next = [...digits];
      pasted.forEach((d, i) => {
        if (index + i < PIN_LENGTH) next[index + i] = d;
      });
      setDigits(next);
      setFilledIndex(index + pasted.length - 1);
      const focusIdx = Math.min(index + pasted.length, PIN_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      if (next.every((d) => d !== '')) verify(next.join(''));
      return;
    }

    const digit = value.replace(/\D/g, '');
    if (!digit) return;

    const next = [...digits];
    next[index] = digit;
    setDigits(next);
    setFilledIndex(index);

    if (index < PIN_LENGTH - 1) inputRefs.current[index + 1]?.focus();
    if (next.every((d) => d !== '')) verify(next.join(''));
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isLockedOut || success) return;

    if (e.key === 'Backspace') {
      e.preventDefault();
      const next = [...digits];
      if (digits[index]) {
        next[index] = '';
        setDigits(next);
        setFilledIndex(-1);
      } else if (index > 0) {
        next[index - 1] = '';
        setDigits(next);
        setFilledIndex(-1);
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < PIN_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  return (
    <motion.div
      className="lock-backdrop fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden"
      initial={{ opacity: 1 }}
      exit={{
        opacity: 0,
        transition: { duration: 0.4, ease: EASE_OUT_QUART },
      }}
    >
      {/* Card */}
      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.92 }}
        animate={
          success
            ? {
                opacity: 0,
                y: -20,
                scale: 0.96,
                filter: 'blur(6px)',
                transition: { duration: 0.4, ease: EASE_OUT_EXPO, delay: 0.15 },
              }
            : { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }
        }
        transition={{ duration: 0.7, ease: EASE_OUT_EXPO }}
        className="glass w-[calc(100%-2rem)] max-w-[26rem] rounded-[1.75rem] px-5 py-8 sm:px-8 sm:py-10 text-center relative z-10"
        style={{ boxShadow: 'var(--shadow-lift)' }}
      >
        {/* Brand */}
        <motion.p
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT_EXPO, delay: 0.15 }}
          className="text-[15px] font-semibold"
          style={{ color: 'var(--ink-muted)' }}
        >
          {EDITION.appName}
        </motion.p>

        {/* Lock icon — morphs to Unlock on success */}
        <motion.div
          className="flex justify-center mb-4 mt-3"
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 400, damping: 20, delay: 0.25 }}
        >
          <motion.div
            className="w-16 h-16 rounded-2xl flex items-center justify-center"
            style={{ backgroundColor: 'var(--accent)', border: '1px solid var(--outline)' }}
            animate={
              success
                ? { scale: [1, 1.3, 1], backgroundColor: 'var(--accent)' }
                : error
                  ? { rotate: [0, -10, 10, -10, 10, 0] }
                  : {}
            }
            transition={success ? { duration: 0.4 } : { duration: 0.4 }}
          >
            <AnimatePresence mode="wait">
              {success ? (
                <motion.div
                  key="unlocked"
                  initial={{ scale: 0, rotate: -90 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                >
                  <Unlock size={28} style={{ color: 'var(--accent-ink)' }} />
                </motion.div>
              ) : (
                <motion.div
                  key="locked"
                  exit={{ scale: 0, rotate: 90 }}
                  transition={{ duration: 0.15 }}
                >
                  <Lock size={28} style={{ color: 'var(--accent-ink)' }} />
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </motion.div>

        {/* Title */}
        <motion.h2
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT_EXPO, delay: 0.3 }}
          className="font-display text-2xl sm:text-3xl mb-1"
          style={{ color: 'var(--ink)' }}
        >
          {success ? 'Welcome back' : 'Private trip'}
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT_EXPO, delay: 0.38 }}
          className="text-sm mb-8"
          style={{ color: 'var(--ink-muted)' }}
        >
          {success ? 'Opening your trip…' : 'Enter the passcode to continue'}
        </motion.p>

        {/* Progress bar */}
        <div className="relative w-full h-0.5 mb-6 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--border)' }}>
          <motion.div
            className="absolute inset-y-0 left-0 rounded-full"
            style={{
              width: progressWidth,
              opacity: progressOpacity,
              backgroundColor: success ? 'var(--accent)' : 'var(--ink-muted)',
            }}
            animate={success ? { backgroundColor: 'var(--accent)' } : {}}
          />
        </div>

        {/* PIN boxes */}
        <motion.div
          className="flex justify-center gap-2 sm:gap-2.5 mb-6"
          variants={boxContainerVariants}
          initial="hidden"
          animate="visible"
        >
          {digits.map((d, i) => (
            <motion.div
              key={i}
              variants={boxVariants}
              animate={
                success
                  ? {
                      scale: [1, 1.15, 1],
                      transition: { delay: i * 0.04, duration: 0.3 },
                    }
                  : error
                    ? {
                        x: [0, -8, 8, -8, 8, 0],
                        transition: { duration: 0.45, ease: 'easeInOut' },
                      }
                    : filledIndex === i
                      ? {
                          scale: [1, 1.12, 1],
                          transition: { duration: 0.25, ease: 'easeOut' },
                        }
                      : { scale: 1 }
              }
              className="relative"
            >
              <input
                ref={(el) => { inputRefs.current[i] = el; }}
                type="text"
                inputMode="numeric"
                maxLength={2}
                autoComplete="one-time-code"
                disabled={isLockedOut || checking || success}
                value={d ? '\u25CF' : ''}
                onChange={(e) => handleChange(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                onFocus={(e) => e.target.select()}
                className="pin-box w-11 h-14 sm:w-12 sm:h-16 rounded-xl text-center text-xl sm:text-2xl font-display outline-none transition-[background-color,box-shadow] duration-200"
                style={{
                  backgroundColor: d ? 'var(--accent-soft)' : 'var(--surface)',
                  color: 'var(--ink)',
                  borderWidth: '1.5px',
                  borderStyle: 'solid',
                  borderColor: success
                    ? 'var(--accent)'
                    : error
                      ? 'var(--accent)'
                      : 'var(--field-line)',
                }}
              />
              {/* Dot fill animation */}
              <AnimatePresence>
                {d && (
                  <motion.span
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 25 }}
                    className="absolute inset-0 flex items-center justify-center text-xl sm:text-2xl font-display pointer-events-none"
                    style={{ color: success ? 'var(--accent)' : 'var(--ink)' }}
                  >
                    ●
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </motion.div>

        {/* Messages */}
        <AnimatePresence mode="wait">
          {success && (
            <motion.div
              key="success"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center justify-center gap-2 text-sm"
              style={{ color: 'var(--accent)' }}
            >
              <span className="flex gap-1">
                {[0, 1, 2].map((j) => (
                  <motion.span
                    key={j}
                    animate={{ opacity: [0.3, 1, 0.3] }}
                    transition={{ duration: 0.8, repeat: Infinity, delay: j * 0.15 }}
                  >
                    ·
                  </motion.span>
                ))}
              </span>
            </motion.div>
          )}

          {isLockedOut && !success && (
            <motion.div
              key="lockout"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="flex items-center justify-center gap-2 text-sm"
              style={{ color: 'var(--warn)' }}
            >
              <ShieldAlert size={16} />
              <span>
                Too many attempts. Try again in {lockCountdown > 90 ? `${Math.ceil(lockCountdown / 60)} min` : `${lockCountdown}s`}
              </span>
            </motion.div>
          )}

          {error && !isLockedOut && !success && (
            <motion.p
              key="error"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="text-sm"
              style={{ color: 'var(--accent)' }}
            >
              Incorrect passcode
            </motion.p>
          )}

          {!error && !isLockedOut && !success && message && (
            <motion.p
              key="message"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="text-sm"
              role="status"
              style={{ color: 'var(--ink)' }}
            >
              {message}
            </motion.p>
          )}

          {!error && !isLockedOut && !success && !message && (
            <motion.p
              key="hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-[13px]"
              style={{ color: 'var(--ink-muted)' }}
            >
              6-digit passcode
            </motion.p>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
