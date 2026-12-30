import { Component, type ErrorInfo, type ReactNode } from 'react';
import { FIREBASE_CONSOLE_DB_URL } from '../lib/firebase';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {
    hasError: false,
    message: '',
    isQuotaError: false,
  };

  static getDerivedStateFromError(error: Error): State {
    const raw = error?.message || 'An unexpected error occurred.';
    let friendly = raw;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.error === 'string') {
        friendly = parsed.error;
      }
    } catch {
      // Non-JSON error message
    }
    const isQuotaError =
      friendly.includes('Quota exceeded') || friendly.includes('Free daily');
    return {
      hasError: true,
      message: isQuotaError
        ? 'The daily free-tier Firestore quota has been reached. Quota resets daily at midnight Pacific.'
        : friendly,
      isQuotaError,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught application error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-surface border border-line rounded-xl p-8">
            <p className="text-xs font-mono text-harvest mb-2">Application Notice</p>
            <h1 className="text-2xl font-display font-semibold text-ink mb-3">
              Something interrupted this request
            </h1>
            <p className="text-sm text-muted leading-relaxed mb-6">{this.state.message}</p>
            {this.state.isQuotaError && (
              <p className="text-xs text-muted mb-6">
                View quota usage or upgrade in the{' '}
                <a
                  href={FIREBASE_CONSOLE_DB_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="text-forest underline hover:text-forest-hover"
                >
                  Firebase Database Console
                </a>
                .
              </p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors whitespace-nowrap"
            >
              Reload FarmFundNow
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
