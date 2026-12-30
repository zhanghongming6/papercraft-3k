import type { BattleThemeId } from '../core/battle/BattleTerrain';
import type { DeployPresetId } from '../core/battle/BattleWorld';
import type { CampaignEventId } from '../core/campaign/EventSystem';
import type { NodeBuildingId, StratagemId } from '../core/data/guanduMap';
import type { FormationType } from '../core/data/units';

interface IconProps {
  size?: number;
  className?: string;
}

export function CoinIcon({ size = 14, className = '' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="#d4af37" stroke="#5a4307" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="7.5" fill="none" stroke="#fff3c4" strokeWidth="1" opacity="0.65" />
      <rect x="8.8" y="8.8" width="6.4" height="6.4" fill="#f2e8d5" stroke="#5a4307" strokeWidth="1.5" />
    </svg>
  );
}

export function GrainIcon({ size = 14, className = '' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
      <path d="M12 21V4" stroke="#3f7a4d" strokeWidth="2.2" strokeLinecap="round" />
      <ellipse cx="8.5" cy="15.5" rx="3.2" ry="1.8" transform="rotate(-35 8.5 15.5)" fill="#e0b54a" stroke="#5a4307" strokeWidth="1" />
      <ellipse cx="15.5" cy="15.5" rx="3.2" ry="1.8" transform="rotate(35 15.5 15.5)" fill="#e0b54a" stroke="#5a4307" strokeWidth="1" />
      <ellipse cx="8.5" cy="10.8" rx="3.0" ry="1.7" transform="rotate(-35 8.5 10.8)" fill="#ecc661" stroke="#5a4307" strokeWidth="1" />
      <ellipse cx="15.5" cy="10.8" rx="3.0" ry="1.7" transform="rotate(35 15.5 10.8)" fill="#ecc661" stroke="#5a4307" strokeWidth="1" />
      <ellipse cx="12" cy="6" rx="2" ry="3.2" fill="#f4d478" stroke="#5a4307" strokeWidth="1" />
    </svg>
  );
}

export function RotateIcon({ size = 13, className = '' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
      <path d="M20 12a8 8 0 1 1-2.34-5.66" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M20 4v4.5h-4.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BuildingIcon({ id, size = 24 }: { id: NodeBuildingId; size?: number }) {
  if (id === 'granary') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect x="6" y="14" width="20" height="13" rx="2" fill="#e5d0a1" stroke="#4a3520" strokeWidth="2" />
        <path d="M3 15L16 5l13 10z" fill="#c99d4a" stroke="#4a3520" strokeWidth="2" strokeLinejoin="round" />
        <rect x="13" y="20" width="6" height="7" fill="#5a3b22" />
        <line x1="6" y1="18" x2="26" y2="18" stroke="#7c5e3c" strokeWidth="1.2" />
      </svg>
    );
  }
  if (id === 'market') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect x="7" y="15" width="18" height="12" fill="#f0e4cc" stroke="#4a3520" strokeWidth="2" />
        <path d="M3 16L7 8h18l4 8z" fill="#a62c2b" stroke="#4a3520" strokeWidth="2" strokeLinejoin="round" />
        <line x1="11" y1="8" x2="9" y2="16" stroke="#f2e8d5" strokeWidth="2" />
        <line x1="16" y1="8" x2="16" y2="16" stroke="#f2e8d5" strokeWidth="2" />
        <line x1="21" y1="8" x2="23" y2="16" stroke="#f2e8d5" strokeWidth="2" />
        <circle cx="16" cy="22" r="3" fill="#d4af37" stroke="#5a4307" strokeWidth="1.2" />
      </svg>
    );
  }
  if (id === 'watchtower') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <path d="M10 27l2-13h8l2 13z" fill="#9c754d" stroke="#3a2819" strokeWidth="2" strokeLinejoin="round" />
        <rect x="8" y="11" width="16" height="4" fill="#c7a36e" stroke="#3a2819" strokeWidth="1.8" />
        <path d="M5 12l11-8 11 8z" fill="#2b4c7e" stroke="#231f20" strokeWidth="2" strokeLinejoin="round" />
        <rect x="14" y="17" width="4" height="5" fill="#231f20" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M5 15l11-8 11 8v12H5z" fill="#eadbc0" stroke="#4a3520" strokeWidth="2" strokeLinejoin="round" />
      <path d="M3 16l13-10 13 10" fill="none" stroke="#6c492e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11 26v-5c0-3 2-5 5-5s5 2 5 5v5" fill="#7c5636" stroke="#3a2819" strokeWidth="1.6" />
      <circle cx="16" cy="21" r="2.2" fill="#d4af37" />
    </svg>
  );
}

export function StratagemIcon({ id, size = 22 }: { id: StratagemId; size?: number }) {
  if (id === 'fire_raid') {
    return (
      <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
        <path d="M14 2c2 5 8 7 8 14a8 8 0 0 1-16 0c0-4 2.5-7 5-9.5-.2 2.4 1.2 3.8 2.4 4.2C12.2 8 12.6 4.8 14 2z" fill="#d94826" stroke="#4a1a10" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M14 11c1.2 3 4 4.2 4 7.5a4 4 0 0 1-8 0c0-2.5 1.8-4.5 4-7.5z" fill="#f4b942" />
      </svg>
    );
  }
  if (id === 'ambush_seal') {
    return (
      <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
        <line x1="5" y1="23" x2="23" y2="5" stroke="#5c4228" strokeWidth="2.8" strokeLinecap="round" />
        <line x1="23" y1="23" x2="5" y2="5" stroke="#5c4228" strokeWidth="2.8" strokeLinecap="round" />
        <rect x="8.5" y="8.5" width="11" height="11" rx="2" fill="#a62c2b" stroke="#231f20" strokeWidth="1.6" />
        <path d="M11 14h6M14 11v6" stroke="#f8f2e4" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true">
      <ellipse cx="14" cy="14" rx="9" ry="7.5" fill="#a62c2b" stroke="#3a1c14" strokeWidth="1.8" />
      <ellipse cx="14" cy="14" rx="6" ry="4.5" fill="#f2e8d5" stroke="#d4af37" strokeWidth="1.5" />
      <line x1="4" y1="6" x2="11" y2="12" stroke="#5c4228" strokeWidth="2.2" strokeLinecap="round" />
      <line x1="24" y1="6" x2="17" y2="12" stroke="#5c4228" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="11" cy="12" r="1.8" fill="#d4af37" />
      <circle cx="17" cy="12" r="1.8" fill="#d4af37" />
    </svg>
  );
}

export function DeployPresetDiagram({ id }: { id: DeployPresetId }) {
  if (id === 'balanced') {
    return (
      <svg width="30" height="16" viewBox="0 0 30 16" aria-hidden="true">
        <rect x="7" y="2" width="4" height="3" rx="0.6" fill="#2b4c7e" />
        <rect x="13" y="2" width="4" height="3" rx="0.6" fill="#2b4c7e" />
        <rect x="19" y="2" width="4" height="3" rx="0.6" fill="#2b4c7e" />
        <rect x="7" y="7" width="16" height="2.5" rx="0.6" fill="#3f7a4d" opacity="0.85" />
        <rect x="10" y="11.5" width="10" height="2.5" rx="0.6" fill="#b47a2b" />
        <polygon points="3,3 5,8 1,8" fill="#a62c2b" />
        <polygon points="27,3 29,8 25,8" fill="#a62c2b" />
      </svg>
    );
  }
  if (id === 'flank') {
    return (
      <svg width="30" height="16" viewBox="0 0 30 16" aria-hidden="true">
        <polygon points="5,1 8,7 2,7" fill="#a62c2b" />
        <polygon points="25,1 28,7 22,7" fill="#a62c2b" />
        <rect x="9.5" y="6" width="11" height="3" rx="0.6" fill="#2b4c7e" />
        <rect x="9.5" y="11" width="11" height="2.5" rx="0.6" fill="#3f7a4d" />
      </svg>
    );
  }
  if (id === 'turtle') {
    return (
      <svg width="30" height="16" viewBox="0 0 30 16" aria-hidden="true">
        <rect x="7" y="2.5" width="16" height="11" rx="2" fill="#e5d4b3" stroke="#2b4c7e" strokeWidth="1.8" />
        <rect x="10" y="5.5" width="10" height="2.2" fill="#2b4c7e" />
        <rect x="11" y="9" width="8" height="2.2" fill="#d4af37" />
      </svg>
    );
  }
  return (
    <svg width="30" height="16" viewBox="0 0 30 16" aria-hidden="true">
      <polygon points="15,1 23,8 7,8" fill="#a62c2b" />
      <rect x="8" y="9.5" width="14" height="2.2" rx="0.6" fill="#2b4c7e" />
      <rect x="10" y="13" width="10" height="2" rx="0.6" fill="#3f7a4d" />
    </svg>
  );
}

export function FormationDiagram({ id }: { id: FormationType }) {
  if (id === 'normal') {
    return (
      <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true">
        {[2, 6, 10].map((x) =>
          [2, 6].map((y) => <rect key={`${x}-${y}`} x={x} y={y} width="2.8" height="2.8" rx="0.5" fill="currentColor" />)
        )}
      </svg>
    );
  }
  if (id === 'shield_wall') {
    return (
      <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true">
        <path d="M1.5 9c2.5-5 10.5-5 13 0v1.5h-13z" fill="currentColor" />
      </svg>
    );
  }
  if (id === 'spear_brace') {
    return (
      <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true">
        <path d="M3 10V3M8 10V1.5M13 10V3M1 10h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (id === 'wedge') {
    return (
      <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true">
        <polygon points="8,1 14.5,10.5 1.5,10.5" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true">
      <circle cx="3" cy="3" r="1.5" fill="currentColor" />
      <circle cx="13" cy="3" r="1.5" fill="currentColor" />
      <circle cx="8" cy="6" r="1.5" fill="currentColor" />
      <circle cx="3" cy="9.5" r="1.5" fill="currentColor" />
      <circle cx="13" cy="9.5" r="1.5" fill="currentColor" />
    </svg>
  );
}

export function EventIllustration({ id }: { id: CampaignEventId }) {
  if (id === 'baima') {
    return (
      <svg viewBox="0 0 360 112" className="mb-3 h-[112px] w-full rounded border border-[#231f20]/20 bg-[#efe2c6]">
        <circle cx="282" cy="38" r="24" fill="#d95b3b" opacity="0.88" />
        <path d="M0 86 Q70 50 150 78 T360 66 V112 H0 Z" fill="#c9ae84" />
        <path d="M0 94 Q95 66 200 88 T360 76 V112 H0 Z" fill="#9c8058" />
        <path d="M126 84 l14-26 22-8 24 6 14 14-8 14z" fill="#2b4c7e" stroke="#1d2b44" strokeWidth="2" />
        <path d="M150 56 l-4-16 10-4 8 10z" fill="#f2e8d5" stroke="#1d2b44" strokeWidth="1.5" />
        <line x1="168" y1="54" x2="210" y2="22" stroke="#5a3b22" strokeWidth="3" strokeLinecap="round" />
        <path d="M198 22 l26 4-8 14-22-4z" fill="#2b4c7e" stroke="#d4af37" strokeWidth="1.5" />
        <path d="M36 92 l14-36h10l12 36z" fill="#a62c2b" opacity="0.85" />
        <path d="M294 90 l12-30h8l10 30z" fill="#a62c2b" opacity="0.85" />
        <path d="M40 42 q18-10 36 0" stroke="#f2e8d5" strokeWidth="3" fill="none" opacity="0.7" />
      </svg>
    );
  }
  if (id === 'xuyou') {
    return (
      <svg viewBox="0 0 360 112" className="mb-3 h-[112px] w-full rounded border border-[#231f20]/20 bg-[#2d364d]">
        <circle cx="180" cy="36" r="22" fill="#f6df9d" opacity="0.92" />
        <rect x="134" y="62" width="92" height="36" fill="#d9c293" stroke="#3a2819" strokeWidth="2" />
        <path d="M120 64 L180 34 L240 64 Z" fill="#c99d4a" stroke="#3a2819" strokeWidth="2" />
        <rect x="168" y="76" width="24" height="22" fill="#4a3520" />
        <path d="M0 78 Q55 38 118 72 L96 112 H0 Z" fill="#ece2ce" opacity="0.92" />
        <path d="M360 76 Q300 34 242 70 L264 112 H360 Z" fill="#ece2ce" opacity="0.92" />
        <circle cx="80" cy="24" r="2" fill="#f6df9d" />
        <circle cx="288" cy="26" r="2" fill="#f6df9d" />
        <circle cx="242" cy="18" r="1.5" fill="#f6df9d" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 360 112" className="mb-3 h-[112px] w-full rounded border border-[#d94826]/40 bg-[#3a1f1b]">
      <circle cx="180" cy="70" r="78" fill="#d94826" opacity="0.32" />
      <path d="M90 112 Q100 36 140 58 Q166 10 184 54 Q212 18 228 62 Q260 40 272 112 Z" fill="#d94826" />
      <path d="M116 112 Q128 54 156 72 Q176 32 194 70 Q218 44 240 112 Z" fill="#f4a236" />
      <path d="M144 112 Q160 72 180 88 Q198 62 216 112 Z" fill="#ffe699" />
      <rect x="116" y="78" width="128" height="34" fill="#3a231c" stroke="#1e1210" strokeWidth="2" />
      <path d="M100 82 L180 54 L260 82 Z" fill="#4f291e" stroke="#f4a236" strokeWidth="1.5" />
    </svg>
  );
}

export function ThemeMapThumb({ id }: { id: BattleThemeId }) {
  if (id === 'river_ford') {
    return (
      <svg width="28" height="16" viewBox="0 0 28 16" className="shrink-0 rounded-[2px] border border-[#231f20]/25" aria-hidden="true">
        <rect width="28" height="16" fill="#ebe2cf" />
        <rect y="5.5" width="28" height="5" fill="#5e96a8" />
        <rect x="6" y="4.5" width="4.5" height="7" rx="0.6" fill="#8f643c" />
        <rect x="17.5" y="4.5" width="4.5" height="7" rx="0.6" fill="#8f643c" />
      </svg>
    );
  }
  if (id === 'fortress') {
    return (
      <svg width="28" height="16" viewBox="0 0 28 16" className="shrink-0 rounded-[2px] border border-[#231f20]/25" aria-hidden="true">
        <rect width="28" height="16" fill="#e6d3b2" />
        <rect x="2" y="6.2" width="5.5" height="3.2" fill="#5a3b22" />
        <rect x="10.8" y="6.2" width="6.4" height="3.2" fill="#5a3b22" />
        <rect x="20.5" y="6.2" width="5.5" height="3.2" fill="#5a3b22" />
      </svg>
    );
  }
  if (id === 'wuchao_night') {
    return (
      <svg width="28" height="16" viewBox="0 0 28 16" className="shrink-0 rounded-[2px] border border-[#231f20]/40" aria-hidden="true">
        <rect width="28" height="16" fill="#2c3245" />
        <circle cx="8" cy="5.5" r="2.2" fill="#f4a236" />
        <circle cx="20" cy="5.5" r="2.2" fill="#d94826" />
        <circle cx="14" cy="10.5" r="1.8" fill="#ffe08a" />
      </svg>
    );
  }
  return (
    <svg width="28" height="16" viewBox="0 0 28 16" className="shrink-0 rounded-[2px] border border-[#231f20]/25" aria-hidden="true">
      <rect width="28" height="16" fill="#efe4cd" />
      <circle cx="7" cy="8.5" r="3.6" fill="#547a52" opacity="0.8" />
      <circle cx="21" cy="7.5" r="3.6" fill="#547a52" opacity="0.8" />
    </svg>
  );
}
