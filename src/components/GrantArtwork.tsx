import { useState } from 'react';
import type { GrantProgram } from '../types';

interface GrantArtworkProps {
  grant: GrantProgram;
  className?: string;
}

const MOTIF_STYLES: Record<
  GrantProgram['motif'],
  { bg: string; stroke: string; accent: string; label: string }
> = {
  irrigation: { bg: '#E6EFEA', stroke: '#1D5B3E', accent: '#3B7F5D', label: 'Water Systems' },
  soil: { bg: '#EAECE5', stroke: '#2F4836', accent: '#5A755E', label: 'Soil Carbon' },
  greenhouse: { bg: '#E8EEF0', stroke: '#1F4B52', accent: '#487C85', label: 'Protected Growing' },
  pasture: { bg: '#ECEFE6', stroke: '#355436', accent: '#628557', label: 'Working Pasture' },
  seed: { bg: '#EDF1EA', stroke: '#1D5B3E', accent: '#4E7D5B', label: 'New Producer Fund' },
  solar: { bg: '#EAEFE8', stroke: '#1A4B37', accent: '#A14A07', label: 'Clean Farm Power' },
  coldchain: { bg: '#E7ECEF', stroke: '#20424F', accent: '#4B7482', label: 'Post-Harvest' },
  watershed: { bg: '#E6EFEA', stroke: '#1F5542', accent: '#4D8069', label: 'Riparian Habitat' },
};

export function GrantArtwork({ grant, className = 'aspect-[4/3]' }: GrantArtworkProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (grant.imageUrl && !imgFailed) {
    return (
      <div className={`relative w-full overflow-hidden bg-subtle ${className}`}>
        <img
          src={grant.imageUrl}
          alt={grant.imageAlt || grant.title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  const style = MOTIF_STYLES[grant.motif];

  return (
    <div
      className={`relative w-full overflow-hidden flex flex-col justify-between p-6 ${className}`}
      style={{ backgroundColor: style.bg }}
      aria-label={grant.title}
    >
      <div className="flex items-start justify-between gap-3 z-10">
        <span className="font-mono text-xs tracking-wide" style={{ color: style.stroke }}>
          {grant.code}
        </span>
        <span className="text-xs font-medium text-muted">{style.label}</span>
      </div>

      {/* Subtle architectural line art representing each agricultural domain */}
      <svg
        viewBox="0 0 320 140"
        fill="none"
        className="absolute inset-x-0 bottom-0 w-full h-3/4 opacity-80 pointer-events-none"
        aria-hidden="true"
      >
        {grant.motif === 'seed' && (
          <>
            <path d="M0 112 Q80 96 160 110 T320 100" stroke={style.stroke} strokeWidth="1.2" opacity="0.35" />
            <path d="M0 128 Q90 114 180 126 T320 118" stroke={style.stroke} strokeWidth="1.2" opacity="0.22" />
            <path d="M160 110 L160 56" stroke={style.stroke} strokeWidth="1.8" />
            <path d="M160 76 C142 74 134 58 140 44 C156 46 162 60 160 76Z" stroke={style.stroke} strokeWidth="1.6" fill={style.accent} fillOpacity="0.18" />
            <path d="M160 66 C178 64 188 48 182 34 C166 36 160 50 160 66Z" stroke={style.stroke} strokeWidth="1.6" fill={style.accent} fillOpacity="0.24" />
          </>
        )}
        {grant.motif === 'solar' && (
          <>
            <path d="M0 118 L320 118" stroke={style.stroke} strokeWidth="1.2" opacity="0.3" />
            <circle cx="238" cy="40" r="20" stroke={style.accent} strokeWidth="1.4" opacity="0.65" />
            <polygon points="72,118 96,62 214,62 190,118" stroke={style.stroke} strokeWidth="1.6" fill={style.stroke} fillOpacity="0.08" />
            <line x1="88" y1="81" x2="206" y2="81" stroke={style.stroke} strokeWidth="1.1" opacity="0.45" />
            <line x1="80" y1="99" x2="198" y2="99" stroke={style.stroke} strokeWidth="1.1" opacity="0.45" />
            <line x1="135" y1="62" x2="111" y2="118" stroke={style.stroke} strokeWidth="1.1" opacity="0.45" />
            <line x1="174" y1="62" x2="150" y2="118" stroke={style.stroke} strokeWidth="1.1" opacity="0.45" />
          </>
        )}
        {grant.motif === 'coldchain' && (
          <>
            <rect x="64" y="48" width="192" height="72" stroke={style.stroke} strokeWidth="1.5" fill={style.stroke} fillOpacity="0.06" />
            <line x1="128" y1="48" x2="128" y2="120" stroke={style.stroke} strokeWidth="1.2" opacity="0.4" />
            <line x1="192" y1="48" x2="192" y2="120" stroke={style.stroke} strokeWidth="1.2" opacity="0.4" />
            <path d="M96 72 L96 96 M84 84 L108 84 M88 76 L104 92 M104 76 L88 92" stroke={style.accent} strokeWidth="1.4" opacity="0.7" />
            <rect x="144" y="72" width="32" height="24" stroke={style.stroke} strokeWidth="1.2" opacity="0.55" />
            <rect x="208" y="66" width="32" height="30" stroke={style.stroke} strokeWidth="1.2" opacity="0.55" />
          </>
        )}
        {(grant.motif === 'watershed' ||
          grant.motif === 'irrigation' ||
          grant.motif === 'soil' ||
          grant.motif === 'greenhouse' ||
          grant.motif === 'pasture') && (
          <>
            <path d="M0 90 Q70 68 140 88 T280 78 T360 88" stroke={style.stroke} strokeWidth="1.5" opacity="0.42" />
            <path d="M0 106 Q75 84 150 104 T300 94 T360 102" stroke={style.accent} strokeWidth="1.5" opacity="0.35" />
            <path d="M0 122 Q80 104 160 120 T320 112" stroke={style.stroke} strokeWidth="1.4" opacity="0.24" />
            <circle cx="88" cy="54" r="14" stroke={style.stroke} strokeWidth="1.3" opacity="0.3" />
            <circle cx="116" cy="48" r="9" stroke={style.accent} strokeWidth="1.3" opacity="0.35" />
          </>
        )}
      </svg>

      <div className="z-10 pt-10">
        <p className="font-mono text-lg font-medium tabular-nums" style={{ color: style.stroke }}>
          Up to ${grant.fundingMax.toLocaleString('en-US')}
        </p>
        <p className="text-xs text-muted mt-0.5">
          {grant.costSharePercent === 0 ? 'Zero cost-share match' : `${grant.costSharePercent}% grower match`}
        </p>
      </div>
    </div>
  );
}
