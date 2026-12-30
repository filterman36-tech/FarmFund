import { useState, useRef, useEffect } from 'react';
import { ChevronDown, LogOut, Menu, User, X } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import type { ActiveView, PortalTab } from '../types';

interface HeaderProps {
  user: FirebaseUser | null;
  isAdmin: boolean;
  activeView: ActiveView;
  onNavigateLanding: (sectionId?: string) => void;
  onOpenPortal: (tab?: PortalTab) => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export function Header({
  user,
  isAdmin,
  activeView,
  onNavigateLanding,
  onOpenPortal,
  onOpenAuth,
  onSignOut,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const firstName = user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || 'Account';

  return (
    <header className="sticky top-0 z-40 bg-canvas/95 backdrop-blur-sm border-b border-line">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => {
            setMobileNavOpen(false);
            onNavigateLanding();
          }}
          className="font-display text-xl font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 cursor-pointer hover:text-forest transition-colors"
        >
          FarmFundNow
        </button>

        {/* Zone 2: 4 concise single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7 text-sm font-medium text-muted">
          <button
            type="button"
            onClick={() => onNavigateLanding('grants')}
            className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-ink hover:underline underline-offset-4 ${
              activeView === 'landing' ? 'text-ink' : ''
            }`}
          >
            Grants
          </button>
          <button
            type="button"
            onClick={() => onNavigateLanding('how-it-works')}
            className="whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-ink hover:underline underline-offset-4"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => onNavigateLanding('eligibility')}
            className="whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-ink hover:underline underline-offset-4"
          >
            Eligibility
          </button>
          <button
            type="button"
            onClick={() => (user ? onOpenPortal('applications') : onOpenAuth())}
            className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:text-ink hover:underline underline-offset-4 ${
              activeView === 'portal' || activeView === 'apply' ? 'text-forest underline underline-offset-4' : ''
            }`}
          >
            My Applications
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="hidden md:flex items-center shrink-0" ref={menuRef}>
          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-ink bg-surface border border-line rounded-lg hover:border-forest/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                aria-expanded={menuOpen}
              >
                <span className="max-w-[140px] truncate">{firstName}</span>
                <ChevronDown className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-surface border border-line rounded-lg shadow-lg py-1.5 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenPortal('applications');
                    }}
                    className="w-full text-left px-4 py-2 text-sm text-ink hover:bg-subtle transition-colors cursor-pointer"
                  >
                    My Applications
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenPortal('saved');
                    }}
                    className="w-full text-left px-4 py-2 text-sm text-ink hover:bg-subtle transition-colors cursor-pointer"
                  >
                    Saved Grants
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenPortal('profile');
                    }}
                    className="w-full text-left px-4 py-2 text-sm text-ink hover:bg-subtle transition-colors cursor-pointer flex items-center gap-2"
                  >
                    <User className="w-4 h-4 text-muted" aria-hidden="true" />
                    Farm Profile
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenPortal('review');
                      }}
                      className="w-full text-left px-4 py-2 text-sm text-forest font-medium hover:bg-forest-soft transition-colors cursor-pointer"
                    >
                      Review Queue
                    </button>
                  )}
                  <div className="my-1 border-t border-line" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onSignOut();
                    }}
                    className="w-full text-left px-4 py-2 text-sm text-muted hover:text-ink hover:bg-subtle transition-colors cursor-pointer flex items-center gap-2"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-5 py-2 text-sm font-medium text-white bg-forest rounded-lg hover:bg-forest-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileNavOpen((prev) => !prev)}
          className="md:hidden p-2 text-ink hover:bg-subtle rounded-lg transition-colors shrink-0 cursor-pointer"
          aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
        >
          {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="md:hidden border-t border-line bg-surface px-6 py-4 space-y-2">
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              onNavigateLanding('grants');
            }}
            className="block w-full text-left py-2.5 text-sm font-medium text-ink"
          >
            Grants
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              onNavigateLanding('how-it-works');
            }}
            className="block w-full text-left py-2.5 text-sm font-medium text-ink"
          >
            How It Works
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              onNavigateLanding('eligibility');
            }}
            className="block w-full text-left py-2.5 text-sm font-medium text-ink"
          >
            Eligibility
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              if (user) {
                onOpenPortal('applications');
              } else {
                onOpenAuth();
              }
            }}
            className="block w-full text-left py-2.5 text-sm font-medium text-ink"
          >
            My Applications
          </button>
          {user && isAdmin && (
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                onOpenPortal('review');
              }}
              className="block w-full text-left py-2.5 text-sm font-medium text-forest"
            >
              Review Queue
            </button>
          )}
          <div className="pt-2 border-t border-line">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onSignOut();
                }}
                className="w-full py-2.5 text-left text-sm font-medium text-muted"
              >
                Sign Out ({firstName})
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onOpenAuth();
                }}
                className="w-full py-2.5 text-sm font-medium text-white bg-forest rounded-lg"
              >
                Sign In / Create Account
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
