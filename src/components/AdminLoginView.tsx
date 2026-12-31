import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, MailCheck } from 'lucide-react';
import { ADMIN_EMAIL } from '../lib/firebase';

interface AdminLoginViewProps {
  isBusy: boolean;
  errorMessage: string | null;
  infoMessage: string | null;
  needsEmailVerification: boolean;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSendResetEmail: () => Promise<void>;
  onResendVerification: () => Promise<void>;
  onCheckVerification: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onBackHome: () => void;
}

export function AdminLoginView({
  isBusy,
  errorMessage,
  infoMessage,
  needsEmailVerification,
  onSignIn,
  onSendResetEmail,
  onResendVerification,
  onCheckVerification,
  onSignOut,
  onBackHome,
}: AdminLoginViewProps) {
  const [email, setEmail] = useState(ADMIN_EMAIL);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetMode, setResetMode] = useState(false);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();
    if (trimmedEmail !== ADMIN_EMAIL.toLowerCase()) {
      setLocalError(`Only ${ADMIN_EMAIL} is authorized to access the admin panel.`);
      return;
    }
    if (!password) {
      setLocalError('Enter your administrator password.');
      return;
    }
    setLocalError(null);
    await onSignIn(trimmedEmail, password);
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    await onSendResetEmail();
  };

  const displayError = localError || errorMessage;

  return (
    <main className="min-h-[calc(100dvh-4rem)] flex items-center justify-center px-4 sm:px-6 py-10 sm:py-16">
      <div className="w-full max-w-md space-y-6">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to FarmFundNow
        </button>

        <div className="bg-surface border border-line rounded-xl p-6 sm:p-8 shadow-sm space-y-6">
          <div>
            <p className="text-xs font-medium text-forest mb-1.5">Restricted Access</p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
              {needsEmailVerification
                ? 'Verify Admin Email'
                : resetMode
                ? 'Reset Admin Password'
                : 'Admin Sign In'}
            </h1>
            <p className="text-sm text-muted mt-1.5 leading-relaxed">
              {needsEmailVerification
                ? `Your session is signed in as ${ADMIN_EMAIL}, but email verification is required before opening the admin panel.`
                : resetMode
                ? `Send a secure password reset link to ${ADMIN_EMAIL}.`
                : 'Sign in with the authorized administrator account to manage users, grants, and applications.'}
            </p>
          </div>

          {displayError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
            >
              {displayError}
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              className="p-3.5 rounded-lg bg-forest-soft border border-forest/20 text-xs text-ink leading-relaxed flex items-start gap-2"
            >
              <MailCheck className="w-4 h-4 text-forest shrink-0 mt-0.5" aria-hidden="true" />
              <span>{infoMessage}</span>
            </div>
          )}

          {needsEmailVerification ? (
            <div className="space-y-3">
              <button
                type="button"
                disabled={isBusy}
                onClick={onCheckVerification}
                className="w-full min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover disabled:opacity-60 transition-colors cursor-pointer"
              >
                {isBusy ? 'Checking…' : 'I Have Verified My Email'}
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={onResendVerification}
                className="w-full min-h-[44px] px-5 py-2.5 text-sm font-medium text-ink border border-line rounded-lg hover:bg-subtle disabled:opacity-60 transition-colors cursor-pointer"
              >
                Resend Verification Email
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={onSignOut}
                className="w-full py-2 text-xs font-medium text-muted hover:text-ink transition-colors cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          ) : resetMode ? (
            <form onSubmit={handleResetSubmit} className="space-y-4">
              <div>
                <label htmlFor="admin-reset-email" className="block text-sm font-medium text-ink mb-1.5">
                  Administrator email
                </label>
                <input
                  id="admin-reset-email"
                  type="email"
                  readOnly
                  value={ADMIN_EMAIL}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-subtle border border-line rounded-lg text-ink"
                />
              </div>
              <button
                type="submit"
                disabled={isBusy}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover disabled:opacity-60 transition-colors cursor-pointer"
              >
                <KeyRound className="w-4 h-4" aria-hidden="true" />
                {isBusy ? 'Sending Link…' : 'Send Reset Link'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetMode(false);
                  setLocalError(null);
                }}
                className="w-full py-2 text-xs font-medium text-muted hover:text-ink transition-colors cursor-pointer"
              >
                Back to sign in
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label htmlFor="admin-login-email" className="block text-sm font-medium text-ink mb-1.5">
                  Administrator email
                </label>
                <input
                  id="admin-login-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder={ADMIN_EMAIL}
                  className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="admin-login-password" className="block text-sm font-medium text-ink">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetMode(true);
                      setLocalError(null);
                    }}
                    className="text-xs font-medium text-forest hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="admin-login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (localError) setLocalError(null);
                    }}
                    placeholder="Enter password"
                    className="w-full pl-3.5 pr-11 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-muted hover:text-ink rounded-md cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isBusy}
                className="w-full min-h-[44px] px-5 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover disabled:opacity-60 transition-colors cursor-pointer"
              >
                {isBusy ? 'Signing In…' : 'Sign In to Admin Panel'}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
