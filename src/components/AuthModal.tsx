import { useEffect } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import type { GrantProgram } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  isBusy: boolean;
  errorMessage: string | null;
  pendingGrant: GrantProgram | null;
  onClose: () => void;
  onGoogleSignIn: () => void;
}

export function AuthModal({
  isOpen,
  isBusy,
  errorMessage,
  pendingGrant,
  onClose,
  onGoogleSignIn,
}: AuthModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-surface border border-line rounded-xl shadow-2xl p-5 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-medium text-forest mb-1">Applicant Access</p>
            <h2
              id="auth-modal-title"
              className="text-2xl font-display font-semibold text-ink tracking-tight"
            >
              Sign in to FarmFundNow
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-2 text-muted hover:text-ink rounded-lg hover:bg-subtle transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-muted leading-relaxed mb-6">
          {pendingGrant
            ? `Create or access your verified grower account to start your online application for ${pendingGrant.title}.`
            : 'Create your free applicant account to save grants, draft applications across sessions, and track review decisions online.'}
        </p>

        {errorMessage && (
          <div className="mb-5 p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
            {errorMessage}
          </div>
        )}

        <button
          type="button"
          onClick={onGoogleSignIn}
          disabled={isBusy}
          className="w-full flex items-center justify-center gap-3 px-5 py-3 text-sm font-medium text-ink bg-surface border border-line rounded-lg hover:bg-subtle hover:border-forest/40 transition-colors disabled:opacity-60 cursor-pointer"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
              fill="#34A853"
              d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
            />
            <path
              fill="#EA4335"
              d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          {isBusy ? 'Connecting account…' : 'Continue with Google'}
        </button>

        <div className="mt-6 pt-5 border-t border-line flex items-start gap-2.5 text-xs text-muted">
          <ShieldCheck className="w-4 h-4 text-forest shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            New applicants are registered automatically. Your farm profile and submitted
            applications stay private to your verified account.
          </span>
        </div>
      </div>
    </div>
  );
}
