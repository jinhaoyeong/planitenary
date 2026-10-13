import { useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured, getAuthRedirectUrl } from '../lib/supabase';
import { ArrowRight, Lock, Mail, AlertTriangle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { DEMO_EMAIL, DEMO_PASSWORD, useAuth } from '../contexts/AuthContext';
import { ExampleBoard } from './WelcomeScreen';
import { Wordmark } from './RouteMark';
import '../timetableEntry.css';

type AuthError = { message?: string; code?: string; status?: number };

const canUseLocalFallback = (err: AuthError | null | undefined) => {
  const message = err?.message?.toLowerCase() ?? '';
  return (
    err?.status === 429 ||
    err?.code === 'over_email_send_rate_limit' ||
    message.includes('rate limit') ||
    message.includes('failed to fetch') ||
    message.includes('network error') ||
    message.includes('fetch failed')
  );
};

const getAuthErrorMessage = (err: AuthError | null | undefined) => {
  const message = err?.message ?? 'An error occurred during authentication.';
  const code = err?.code ?? '';

  if (message.includes('Failed to fetch')) {
    return 'Connection failed. Restart the dev server after editing `.env`, then try again.';
  }

  if (code === 'otp_expired' || message.toLowerCase().includes('link is invalid or has expired')) {
    return 'This reset link has expired or was already used. Enter your email and choose Forgot password to request a new link.';
  }

  if (code === 'over_email_send_rate_limit' || message.toLowerCase().includes('rate limit')) {
    return 'Too many signup emails were requested. Wait a few minutes, or use a different email while testing.';
  }

  if (message.toLowerCase().includes('email not confirmed')) {
    return 'This account exists, but the email has not been confirmed yet. Open the verification email first.';
  }

  if (message.toLowerCase().includes('invalid login credentials')) {
    return 'Incorrect email or password. If you just signed up, verify the email before signing in.';
  }

  return message;
};

export const Auth = () => {
  const reduceMotion = useReducedMotion();
  const {
    signInDemo,
    signInLocal,
    signUpLocal,
    needsMfaVerification,
    completeMfaChallenge,
    signOut,
  } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [isLogin, setIsLogin] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [pendingConfirmationEmail, setPendingConfirmationEmail] = useState<string | null>(null);
  const [localFallbackMessage, setLocalFallbackMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const supabaseReady = isSupabaseConfigured();

  // When a verification / magic link fails, Supabase redirects back with the reason in the
  // URL (e.g. ?error_description=Email+link+is+invalid+or+has+expired). Surface it instead of
  // silently landing the user back on the login screen with no explanation.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const { hash, search } = window.location;
    const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
    const queryParams = new URLSearchParams(search);
    const description =
      queryParams.get('error_description') ||
      hashParams.get('error_description') ||
      queryParams.get('error') ||
      hashParams.get('error');
    if (description) {
      setError(decodeURIComponent(description.replace(/\+/g, ' ')));
      setSuccessMessage(null);
      // Strip the auth params so a refresh doesn't keep re-showing the error.
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  // Simple password strength check
  const isStrongPassword = (pass: string) => {
    return pass.length >= 8 && /[A-Z]/.test(pass) && /[0-9]/.test(pass);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setPendingConfirmationEmail(null);
    setLocalFallbackMessage(null);
    setLoading(true);

    if (email.trim().toLowerCase() === DEMO_EMAIL && password === DEMO_PASSWORD) {
      signInDemo();
      setLoading(false);
      return;
    }

    if (!isLogin && !isStrongPassword(password)) {
      setError('Password must be at least 8 characters long and contain a number and an uppercase letter.');
      setLoading(false);
      return;
    }

    try {
      if (isLogin) {
        if (!supabaseReady) {
          if (import.meta.env.DEV) {
            const localSignIn = signInLocal(email, password);
            if (localSignIn.success) {
              setLocalFallbackMessage('Local test account active. Supabase was not configured, so this account is stored on this device only.');
              return;
            }
          }
          setError('Cloud authentication is not configured. Add the Supabase environment variables before signing in.');
          return;
        }

        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        if (!supabaseReady) {
          if (import.meta.env.DEV) {
            const localSignUp = signUpLocal(email, password);
            if (localSignUp.success) {
              setLocalFallbackMessage('Local test account created. Supabase was not configured, so this account is stored on this device only.');
            } else {
              setError(localSignUp.error || 'Unable to create local test account.');
            }
          } else {
            setError('Cloud authentication is not configured. Add the Supabase environment variables before creating an account.');
          }
          return;
        }

        const { error, data } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: getAuthRedirectUrl(),
          },
        });
        if (error) throw error;
        if (!data.user) {
          throw new Error('Supabase did not return a user for this signup request. Please try again.');
        }
        if (data.user && !data.session) {
          setPendingConfirmationEmail(email.trim().toLowerCase());
          setSuccessMessage('Signup request accepted. If this email already has an account, use Sign in. Otherwise, check your inbox or use Resend verification email.');
        } else if (data.session) {
          setSuccessMessage('Account created and signed in.');
        }
      }
    } catch (err: unknown) {
      const authError = err && typeof err === 'object' ? (err as AuthError) : null;
      if (import.meta.env.DEV && canUseLocalFallback(authError)) {
        const localResult = isLogin ? signInLocal(email, password) : signUpLocal(email, password);
        if (localResult.success) {
          setLocalFallbackMessage(
            isLogin
              ? 'Local test account active. Supabase was unavailable, so this account is stored on this device only.'
              : 'Local test account created. Supabase signup was unavailable, so this account is stored on this device only.',
          );
          return;
        }
      }
      setError(getAuthErrorMessage(authError));
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!pendingConfirmationEmail || !supabaseReady) return;
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: pendingConfirmationEmail,
        options: { emailRedirectTo: getAuthRedirectUrl() },
      });
      if (resendError) throw resendError;
      setSuccessMessage('A new verification email was requested. Check spam or promotions if it does not appear shortly.');
    } catch (err: unknown) {
      const authError = err && typeof err === 'object' ? (err as AuthError) : null;
      setError(getAuthErrorMessage(authError));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError(null);
    setSuccessMessage(null);
    setLocalFallbackMessage(null);
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError('Enter your account email first, then select Forgot password.');
      return;
    }
    if (!supabaseReady) {
      setError('Password recovery requires a configured cloud account.');
      return;
    }
    setLoading(true);
    try {
      // Supabase intentionally returns a neutral response here. Avoid a client-side
      // account-existence lookup: it can fail independently and creates an
      // unnecessary user-enumeration surface before recovery even starts.
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo: getAuthRedirectUrl(),
      });
      if (resetError) throw resetError;
      setSuccessMessage('If an account uses this email, a password reset link is on its way. Check your inbox and spam folder, then open the link once on this device.');
    } catch (err: unknown) {
      const authError = err && typeof err === 'object' ? (err as AuthError) : null;
      setError(
        authError?.message?.toLowerCase().includes('failed to fetch')
          ? 'Connection failed. Check your network and try requesting a new reset link.'
          : getAuthErrorMessage(authError),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setLoading(true);
    const result = await completeMfaChallenge(mfaCode);
    setLoading(false);
    if (!result.success) {
      setError(result.error || 'Invalid authenticator code.');
      return;
    }
    setMfaCode('');
  };

  return (
    <main className="tt-entry tt-auth">
      <aside className="tt-auth-aside" aria-label="Planitenary">
        <span className="tt-brand"><Wordmark /></span>
        <div className="tt-auth-aside-content">
          <h2>Every trip,<br />one line.</h2>
          <p>Your timetables are where you left them. New here? Try the demo trip first.</p>
          <ExampleBoard rows={5} />
        </div>
      </aside>

      <motion.section
        initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.2 }}
        className="tt-entry-account"
        aria-labelledby="tt-entry-account-title"
      >
        <div className="tt-auth-mobile-brand"><span className="tt-brand"><Wordmark /></span></div>
        <div className="tt-entry-account-inner">
          <header className="tt-entry-account-header">
            <span className="tt-entry-kicker">{needsMfaVerification ? 'Account security' : 'Your account'}</span>
            <h1 id="tt-entry-account-title">
              {needsMfaVerification ? 'One more check.' : isLogin ? 'Sign in.' : 'Create an account.'}
            </h1>
            <p>
              {needsMfaVerification
                ? 'Enter the 6-digit code from your authenticator app.'
                : isLogin
                  ? 'Open your trips and carry on planning.'
                  : 'Keep every trip, and every day of it, in one place.'}
            </p>
          </header>

          {needsMfaVerification ? (
            <form onSubmit={handleMfaSubmit} className="tt-entry-form" aria-busy={loading}>
              {error && (
                <div role="alert" className="tt-entry-notice tt-entry-notice-error">
                  <AlertTriangle size={18} aria-hidden="true" /><span>{error}</span>
                </div>
              )}
              <div className="tt-entry-field">
                <label htmlFor="tt-entry-mfa">Authenticator code</label>
                <div className="tt-entry-input-wrap">
                  <Lock size={18} aria-hidden="true" />
                  <input
                    id="tt-entry-mfa"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={6}
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="tt-entry-input tt-entry-mfa-input"
                    placeholder="000000"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loading || mfaCode.length !== 6}
                className="tt-button is-primary tt-entry-submit"
              >
                {loading ? 'Verifying…' : 'Verify and continue'}
                <ArrowRight size={17} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMfaCode('');
                  setError(null);
                  void signOut();
                }}
                className="tt-button tt-entry-secondary"
              >
                Cancel and sign out
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="tt-entry-form" aria-busy={loading}>
              {!supabaseReady && (
                <div role="status" className="tt-entry-notice tt-entry-notice-warning">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <span>Account sign-in is unavailable right now. You can still explore a sample trip in Demo Mode.</span>
                </div>
              )}
              {error && (
                <div role="alert" className="tt-entry-notice tt-entry-notice-error">
                  <AlertTriangle size={18} aria-hidden="true" /><span>{error}</span>
                </div>
              )}
              {localFallbackMessage && (
                <div role="status" className="tt-entry-notice tt-entry-notice-warning">
                  <AlertTriangle size={18} aria-hidden="true" /><span>{localFallbackMessage}</span>
                </div>
              )}
              {successMessage && (
                <div role="status" className="tt-entry-notice tt-entry-notice-success">
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <div>
                    <span>{successMessage}</span>
                    {pendingConfirmationEmail && (
                      <button
                        type="button"
                        onClick={() => void handleResendConfirmation()}
                        disabled={loading}
                        className="tt-entry-text-button tt-entry-resend"
                      >
                        {loading ? 'Sending...' : 'Resend verification email'}
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="tt-entry-field">
                <label htmlFor="tt-entry-email">Email address</label>
                <div className="tt-entry-input-wrap">
                  <Mail size={18} aria-hidden="true" />
                  <input
                    id="tt-entry-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="tt-entry-input"
                    placeholder="you@example.com"
                  />
                </div>
              </div>

              <div className="tt-entry-field">
                <label htmlFor="tt-entry-password">Password</label>
                <div className="tt-entry-input-wrap">
                  <Lock size={18} aria-hidden="true" />
                  <input
                    id="tt-entry-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isLogin ? 'current-password' : 'new-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="tt-entry-input tt-entry-password-input"
                    placeholder={isLogin ? 'Enter your password' : 'Choose a password'}
                    aria-describedby={!isLogin ? 'tt-entry-password-hint' : undefined}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="tt-entry-password-toggle"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </div>
                {!isLogin && (
                  <p id="tt-entry-password-hint" className={password && !isStrongPassword(password) ? 'tt-entry-field-hint tt-entry-field-warning' : 'tt-entry-field-hint'}>
                    Use at least 8 characters, one uppercase letter, and one number.
                  </p>
                )}
              </div>

              {isLogin && (
                <div className="tt-entry-form-options">
                  <label className="tt-entry-checkbox-label">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                    />
                    <span>Remember me</span>
                  </label>
                  <button type="button" onClick={() => void handleForgotPassword()} disabled={loading} className="tt-entry-text-button">Forgot password?</button>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || (!isLogin && !isStrongPassword(password))}
                className="tt-button is-primary tt-entry-submit"
              >
                {loading ? 'Please wait...' : (isLogin ? 'Sign In' : 'Create Account')}
                <ArrowRight size={17} aria-hidden="true" />
              </button>

              <div className="tt-entry-demo">
                <div className="tt-entry-demo-divider"><span>Take a look first</span></div>
                <button
                  type="button"
                  onClick={() => {
                    setIsLogin(true);
                    setEmail(DEMO_EMAIL);
                    setPassword(DEMO_PASSWORD);
                    setError(null);
                    setSuccessMessage(null);
                    setLocalFallbackMessage(null);
                    signInDemo();
                  }}
                  className="tt-button tt-entry-secondary"
                >
                  Enter Demo Mode
                </button>
                <p>Explore a sample trip. Saved on this device only.</p>
              </div>
            </form>
          )}

          {!needsMfaVerification && (
            <div className="tt-entry-account-switch">
              <span>{isLogin ? "Don't have an account?" : 'Already have an account?'}</span>
              <button
                type="button"
                onClick={() => {
                  setIsLogin(!isLogin);
                  setError(null);
                  setSuccessMessage(null);
                  setPendingConfirmationEmail(null);
                  setLocalFallbackMessage(null);
                }}
                className="tt-entry-text-button"
              >
                {isLogin ? 'Sign up' : 'Sign in'}
              </button>
            </div>
          )}
        </div>
      </motion.section>
    </main>
  );
};
