import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { formatCurrency } from '../lib/validation';
import type { GrantProgram } from '../types';

interface AwardNotice {
  id: string;
  recipient: string;
  location: string;
  grantId: string;
  grantTitle: string;
  amount: number;
  timeAgo: string;
}

const SAMPLE_AWARDS: AwardNotice[] = [
  {
    id: 'aw-1',
    recipient: 'Daniel Brooks',
    location: 'Yakima County, WA',
    grantId: 'solar-drip-modernization',
    grantTitle: 'Solar Irrigation & Water Efficiency Grant',
    amount: 78500,
    timeAgo: '2 minutes ago',
  },
  {
    id: 'aw-2',
    recipient: 'Rosa Morales',
    location: 'Salinas Valley, CA',
    grantId: 'living-soil-stewardship',
    grantTitle: 'Living Soil & Cover Crop Stewardship Fund',
    amount: 34000,
    timeAgo: '6 minutes ago',
  },
  {
    id: 'aw-3',
    recipient: 'Caleb Henderson',
    location: 'Story County, IA',
    grantId: 'beginning-farmer-launch',
    grantTitle: 'First-Decade Producer Launch Grant',
    amount: 29500,
    timeAgo: '11 minutes ago',
  },
  {
    id: 'aw-4',
    recipient: 'Amina Patel',
    location: 'Lancaster County, PA',
    grantId: 'season-extension-greenhouse',
    grantTitle: 'Controlled-Environment Greenhouse Expansion',
    amount: 112000,
    timeAgo: '16 minutes ago',
  },
  {
    id: 'aw-5',
    recipient: 'Thomas Gallagher',
    location: 'Gallatin County, MT',
    grantId: 'rotational-pasture-infrastructure',
    grantTitle: 'Rotational Grazing & Pasture Resilience Grant',
    amount: 54000,
    timeAgo: '21 minutes ago',
  },
  {
    id: 'aw-6',
    recipient: 'Priya Nair',
    location: 'Willamette Valley, OR',
    grantId: 'cold-chain-value-added',
    grantTitle: 'Cold Storage & Direct-Market Aggregation Grant',
    amount: 46500,
    timeAgo: '27 minutes ago',
  },
  {
    id: 'aw-7',
    recipient: 'Samuel Okafor',
    location: 'Wake County, NC',
    grantId: 'farm-renewable-energy',
    grantTitle: 'On-Farm Solar & Anaerobic Energy Grant',
    amount: 142000,
    timeAgo: '34 minutes ago',
  },
  {
    id: 'aw-8',
    recipient: 'Claire Lindholm',
    location: 'Addison County, VT',
    grantId: 'watershed-buffer-program',
    grantTitle: 'Watershed Buffer & Pollinator Habitat Grant',
    amount: 21500,
    timeAgo: '42 minutes ago',
  },
  {
    id: 'aw-9',
    recipient: 'Javier Castillo',
    location: 'Hidalgo County, TX',
    grantId: 'solar-drip-modernization',
    grantTitle: 'Solar Irrigation & Water Efficiency Grant',
    amount: 63000,
    timeAgo: '49 minutes ago',
  },
  {
    id: 'aw-10',
    recipient: 'Megan Schultz',
    location: 'Dane County, WI',
    grantId: 'rotational-pasture-infrastructure',
    grantTitle: 'Rotational Grazing & Pasture Resilience Grant',
    amount: 41000,
    timeAgo: '56 minutes ago',
  },
];

function shuffleAwards(items: AwardNotice[]): AwardNotice[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface GrantAwardPopupProps {
  enabled: boolean;
  grants: GrantProgram[];
  onInspectGrant: (grant: GrantProgram) => void;
}

export function GrantAwardPopup({ enabled, grants, onInspectGrant }: GrantAwardPopupProps) {
  const queue = useMemo(() => shuffleAwards(SAMPLE_AWARDS), []);
  const [dismissedForSession, setDismissedForSession] = useState(false);
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!enabled || dismissedForSession) {
      setVisible(false);
      return;
    }

    let showTimer: number | undefined;
    let hideTimer: number | undefined;
    let nextTimer: number | undefined;

    const cycle = () => {
      setVisible(true);
      hideTimer = window.setTimeout(() => {
        setVisible(false);
        nextTimer = window.setTimeout(() => {
          setIndex((prev) => (prev + 1) % queue.length);
        }, 7000);
      }, 5500);
    };

    showTimer = window.setTimeout(cycle, index === 0 ? 3500 : 100);

    return () => {
      if (showTimer) window.clearTimeout(showTimer);
      if (hideTimer) window.clearTimeout(hideTimer);
      if (nextTimer) window.clearTimeout(nextTimer);
    };
  }, [enabled, dismissedForSession, index, queue.length]);

  if (!enabled || dismissedForSession || !visible) return null;

  const current = queue[index];
  const matchedGrant = grants.find((g) => g.id === current.grantId);

  return (
    <aside
      aria-live="polite"
      aria-label="Recent grant award announcement"
      className="fixed bottom-4 left-4 right-4 sm:bottom-5 sm:left-5 sm:right-auto z-40 sm:w-full sm:max-w-sm bg-surface border border-line rounded-xl shadow-lg p-4 mb-[env(safe-area-inset-bottom)] transition-all duration-200"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-muted">
            Grant Received · <span className="font-mono tabular-nums">{current.timeAgo}</span>
          </p>
          <p className="text-sm font-medium text-ink mt-1 leading-snug">
            {current.recipient} received{' '}
            <span className="font-mono font-semibold text-forest tabular-nums">
              {formatCurrency(current.amount)}
            </span>
          </p>
          <p className="text-xs text-muted mt-1">{current.location}</p>
          {matchedGrant && (
            <button
              type="button"
              onClick={() => onInspectGrant(matchedGrant)}
              className="mt-2 text-xs font-medium text-forest underline underline-offset-4 hover:text-forest-hover transition-colors text-left cursor-pointer"
            >
              {current.grantTitle}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setDismissedForSession(true)}
          aria-label="Dismiss grant award popups"
          className="p-1.5 text-muted hover:text-ink hover:bg-subtle rounded-lg transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
