import type { BattleThemeId } from '../core/battle/BattleTerrain';
import type { DeployPresetId } from '../core/battle/BattleWorld';
import type { StoryDioramaId, StorySpeakerId } from '../core/campaign/EventSystem';
import type { GeneralId } from '../core/data/generals';

export type PortraitId = StorySpeakerId | GeneralId;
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

export function ClashSwordsIcon({ size = 48, className = '' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={`shrink-0 ${className}`} aria-hidden="true">
      <circle cx="32" cy="32" r="24" fill="#d4af37" opacity="0.22" />
      <g strokeLinecap="round" strokeLinejoin="round">
        {/* Indigo blade */}
        <path d="M12 52 L48 16 L54 10 L46 12 L16 42 Z" fill="#dbe6f2" stroke="#2b4c7e" strokeWidth="2.5" />
        <line x1="16" y1="40" x2="24" y2="48" stroke="#d4af37" strokeWidth="4" />
        <line x1="11" y1="53" x2="18" y2="46" stroke="#5a3b22" strokeWidth="4" />
        {/* Vermilion blade */}
        <path d="M52 52 L16 16 L10 10 L18 12 L48 42 Z" fill="#f5dcd9" stroke="#a62c2b" strokeWidth="2.5" />
        <line x1="48" y1="40" x2="40" y2="48" stroke="#d4af37" strokeWidth="4" />
        <line x1="53" y1="53" x2="46" y2="46" stroke="#5a3b22" strokeWidth="4" />
      </g>
      <circle cx="32" cy="32" r="4.5" fill="#fff6dc" stroke="#d94826" strokeWidth="2" />
    </svg>
  );
}

export function ScrollIcon({ size = 14, className = '' }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="2" fill="#f2e4c7" stroke="#5a3b22" strokeWidth="1.8" />
      <rect x="2.5" y="3" width="19" height="3.2" rx="1.6" fill="#7c5636" stroke="#3a2414" strokeWidth="1.2" />
      <rect x="2.5" y="17.8" width="19" height="3.2" rx="1.6" fill="#7c5636" stroke="#3a2414" strokeWidth="1.2" />
      <line x1="7.5" y1="10" x2="16.5" y2="10" stroke="#8a6815" strokeWidth="1.6" strokeLinecap="round" />
      <line x1="7.5" y1="14" x2="14" y2="14" stroke="#a62c2b" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function SpeakerPortrait({ id, size = 56 }: { id: PortraitId; size?: number }) {
  const palette: Record<
    PortraitId,
    { bg: string; robe: string; accent: string; hat: string; style: 'crown' | 'cap' | 'scholar' | 'plume' | 'helm' }
  > = {
    caocao: { bg: '#263a5c', robe: '#1d3252', accent: '#d4af37', hat: '#1e1b18', style: 'crown' },
    guojia: { bg: '#304966', robe: '#2b4c7e', accent: '#e5d0a1', hat: '#3a2c22', style: 'cap' },
    xuyou: { bg: '#474352', robe: '#595061', accent: '#d4af37', hat: '#2c2530', style: 'cap' },
    zhouyu: { bg: '#6e2524', robe: '#a62c2b', accent: '#f2c968', hat: '#2b1815', style: 'plume' },
    zhugeliang: { bg: '#2e4a47', robe: '#efe6d5', accent: '#2b4c7e', hat: '#232b2d', style: 'scholar' },
    zhangliao: { bg: '#253f63', robe: '#2b4c7e', accent: '#d4af37', hat: '#2b241f', style: 'helm' },
    xuchu: { bg: '#3a322c', robe: '#2b4c7e', accent: '#e6b84c', hat: '#26201c', style: 'helm' },
    huanggai: { bg: '#663422', robe: '#a62c2b', accent: '#e6c27a', hat: '#2e221b', style: 'helm' },
    zhaoyun: { bg: '#2c4c5c', robe: '#e8e2d5', accent: '#2b4c7e', hat: '#363c42', style: 'plume' },
    yuanshao: { bg: '#6e2626', robe: '#a62c2b', accent: '#f2c968', hat: '#2b1a16', style: 'crown' },
    yanliang: { bg: '#5e2323', robe: '#8f2423', accent: '#e5b95c', hat: '#261b18', style: 'helm' },
    wenchou: { bg: '#5c2c24', robe: '#942926', accent: '#d4af37', hat: '#241b17', style: 'plume' },
    zhanghe: { bg: '#4f2c36', robe: '#8c2828', accent: '#e5d0a1', hat: '#2c2023', style: 'helm' },
    caimao: { bg: '#283e4d', robe: '#2b4c7e', accent: '#d4af37', hat: '#1f262e', style: 'cap' },
    xiahoudun: { bg: '#2a3348', robe: '#243c63', accent: '#d94826', hat: '#1f1c1b', style: 'helm' },
    xuhuang: { bg: '#2d3a4a', robe: '#2c4970', accent: '#e5d0a1', hat: '#26221e', style: 'helm' },
    caoren: { bg: '#233247', robe: '#1d3252', accent: '#d4af37', hat: '#1e1b18', style: 'plume' },
    liubei: { bg: '#2e573e', robe: '#2d6342', accent: '#d4af37', hat: '#1f2922', style: 'crown' },
    zhangfei: { bg: '#302b29', robe: '#2b4c39', accent: '#e5b95c', hat: '#1e1917', style: 'helm' },
    luxun: { bg: '#6e2824', robe: '#a62c2b', accent: '#f0dfba', hat: '#2e1d1b', style: 'scholar' },
    lvmeng: { bg: '#5a2e2a', robe: '#8f2c27', accent: '#e5d0a1', hat: '#261b18', style: 'cap' },
  };
  const p = palette[id];
  const hasBeard =
    id === 'caocao' ||
    id === 'yuanshao' ||
    id === 'huanggai' ||
    id === 'caoren' ||
    id === 'xuchu' ||
    id === 'zhangfei';
  const hasGoatee = id === 'xuyou' || id === 'zhugeliang' || id === 'caimao' || id === 'liubei';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className="shrink-0 rounded-full border-2 border-[#d4af37] shadow-[0_3px_8px_rgba(35,24,14,0.3)]"
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="32" fill={p.bg} />
      <circle cx="32" cy="24" r="24" fill="rgba(255,242,208,0.08)" />
      {/* Shoulders / robe */}
      <path d="M10 62 Q18 42 32 42 Q46 42 54 62 Z" fill={p.robe} stroke="#231f20" strokeWidth="1.8" />
      <path d="M25 43 L32 54 L39 43" fill="none" stroke={p.accent} strokeWidth="2.4" strokeLinecap="round" />
      {/* Face */}
      <ellipse cx="32" cy="31" rx="10" ry="11.5" fill="#f0d5b5" stroke="#3a2819" strokeWidth="1.4" />
      {hasBeard && (
        <path d="M24 34 Q32 46 40 34 Q38 44 32 46 Q26 44 24 34 Z" fill={id === 'huanggai' ? '#7a7570' : '#231f20'} />
      )}
      {hasGoatee && <path d="M29 39 Q32 47 35 39" fill="#2c2530" />}
      {id === 'zhugeliang' && (
        <>
          <path d="M40 58 Q54 44 50 32 Q42 38 38 54 Z" fill="#faf4e8" stroke="#5a4307" strokeWidth="1.2" />
          <line x1="40" y1="58" x2="47" y2="38" stroke="#8a6815" strokeWidth="1.2" />
        </>
      )}
      {/* Eyes (Xiahoudun wears his iconic eyepatch) */}
      <circle cx="28.5" cy="30" r="1.2" fill="#231f20" />
      {id === 'xiahoudun' ? (
        <>
          <line x1="22" y1="26" x2="42" y2="34" stroke="#1e1b18" strokeWidth="1.4" />
          <circle cx="35.5" cy="30" r="2.6" fill="#1e1b18" />
        </>
      ) : (
        <circle cx="35.5" cy="30" r="1.2" fill="#231f20" />
      )}
      {/* Distinct headwear by archetype */}
      {p.style === 'crown' && (
        <path d="M20 22 L23 10 L41 10 L44 22 Z" fill={p.hat} stroke={p.accent} strokeWidth="1.6" />
      )}
      {p.style === 'plume' && (
        <>
          <path d="M21 22 Q32 10 43 22 Z" fill={p.hat} stroke={p.accent} strokeWidth="1.6" />
          <circle cx="32" cy="14" r="3" fill={p.accent} />
          <path d="M35 12 Q44 6 48 16" fill="none" stroke="#d94826" strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}
      {p.style === 'scholar' && (
        <path d="M21 23 L24 9 Q32 6 40 9 L43 23 Q32 19 21 23 Z" fill={p.hat} stroke="#e5d0a1" strokeWidth="1.2" />
      )}
      {p.style === 'cap' && (
        <>
          <path d="M21 23 Q32 11 43 23 Z" fill={p.hat} stroke={p.accent} strokeWidth="1.2" />
          <line x1="20" y1="16" x2="44" y2="16" stroke={p.accent} strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      {p.style === 'helm' && (
        <>
          <path d="M20 23 Q21 10 32 9 Q43 10 44 23 Z" fill={p.hat} stroke={p.accent} strokeWidth="1.5" />
          <polygon points="32,3 35,10 29,10" fill={p.accent} />
          <line x1="19" y1="22.5" x2="45" y2="22.5" stroke={p.accent} strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
      <circle cx="32" cy="32" r="30.5" fill="none" stroke="rgba(255,248,224,0.35)" strokeWidth="1" />
    </svg>
  );
}

export function EventIllustration({ id }: { id: StoryDioramaId }) {
  const frameCls =
    'relative mb-3.5 h-[152px] w-full overflow-hidden rounded border-2 border-[#7c5c34]/45 shadow-[inset_0_4px_14px_rgba(35,20,10,0.42)]';
  if (id === 'guandu_intro') {
    return (
      <div className={`${frameCls} bg-[#e6cda0]`}>
        <svg viewBox="0 0 420 152" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <circle cx="210" cy="48" r="36" fill="#d96b38" opacity="0.82" />
          <circle cx="210" cy="48" r="52" fill="#f4b942" opacity="0.22" />
          <path d="M0 98 Q95 44 190 88 T420 68 V152 H0 Z" fill="#b99c72" />
          <path d="M0 112 Q115 70 230 102 T420 84 V152 H0 Z" fill="#8f7550" />
          {/* Yellow River ribbon */}
          <path d="M0 118 Q130 98 220 120 T420 108 V138 Q300 132 210 142 T0 138 Z" fill="#5e91a3" opacity="0.92" />
          {/* Cloud layer */}
          <path className="paper-float-slow" d="M36 44 Q58 26 84 40 Q106 32 124 44 Z" fill="#f7efde" opacity="0.85" />
          <path className="paper-float-slow" d="M294 38 Q318 22 346 34 Q366 28 384 38 Z" fill="#f7efde" opacity="0.82" />
          {/* Cao blue fortress & banners (south) */}
          <rect x="64" y="96" width="68" height="32" fill="#e5d0a1" stroke="#3a2819" strokeWidth="2" />
          <path d="M56 96 L98 74 L140 96 Z" fill="#2b4c7e" stroke="#231f20" strokeWidth="1.8" />
          <line x1="98" y1="74" x2="98" y2="48" stroke="#4a301d" strokeWidth="2.5" />
          <path d="M98 48 L124 54 L118 66 L98 62 Z" fill="#2b4c7e" stroke="#d4af37" strokeWidth="1.2" />
          {/* Yuan red banners (north) */}
          <rect x="292" y="80" width="70" height="30" fill="#dcc296" stroke="#3a2819" strokeWidth="2" />
          <path d="M284 80 L327 58 L370 80 Z" fill="#a62c2b" stroke="#231f20" strokeWidth="1.8" />
          <line x1="327" y1="58" x2="327" y2="34" stroke="#4a301d" strokeWidth="2.5" />
          <path d="M327 34 L354 40 L348 52 L327 48 Z" fill="#a62c2b" stroke="#f2c968" strokeWidth="1.2" />
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#2a1d12]/40 to-transparent" />
      </div>
    );
  }
  if (id === 'chibi_intro') {
    return (
      <div className={`${frameCls} bg-[#213347]`}>
        <svg viewBox="0 0 420 152" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <circle cx="330" cy="36" r="24" fill="#f7e3a1" opacity="0.92" />
          <circle cx="342" cy="30" r="20" fill="#213347" />
          <path d="M0 96 L48 42 L106 74 L142 98 V152 H0 Z" fill="#5e2a24" stroke="#2b1210" strokeWidth="2" />
          <path d="M294 94 L334 52 L390 76 L420 62 V152 H294 Z" fill="#3a2b34" stroke="#1e151a" strokeWidth="2" />
          {/* Yangtze moonlit water */}
          <rect y="98" width="420" height="54" fill="#1d4454" />
          <path className="paper-wind-dash" d="M20 116 Q110 106 210 118 T400 112" stroke="#9fc6d1" strokeWidth="2" fill="none" opacity="0.45" />
          <path className="paper-wind-dash" d="M0 134 Q130 124 260 136 T420 130" stroke="#9fc6d1" strokeWidth="2" fill="none" opacity="0.35" />
          {/* Sun-Liu ship & lantern */}
          <path d="M126 118 L146 132 H214 L232 118 L208 112 H148 Z" fill="#7c5636" stroke="#2b1a10" strokeWidth="2" />
          <line x1="178" y1="112" x2="178" y2="66" stroke="#3a2414" strokeWidth="3" />
          <path d="M178 68 L216 86 L178 104 Z" fill="#f2e4c7" stroke="#2b4c7e" strokeWidth="1.8" />
          <circle cx="152" cy="108" r="4" fill="#f4b942" />
          <circle cx="152" cy="108" r="10" fill="#f4b942" opacity="0.25" />
          {/* Distant Cao chained fires */}
          <circle className="paper-flame-pulse" cx="290" cy="96" r="5" fill="#d94826" />
          <circle className="paper-flame-pulse" cx="316" cy="96" r="6" fill="#f4a236" />
          <circle className="paper-flame-pulse" cx="344" cy="96" r="5" fill="#d94826" />
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#111924]/55 to-transparent" />
      </div>
    );
  }
  if (id === 'yiling_intro' || id === 'yiling_camp') {
    return (
      <div className={`${frameCls} bg-[#dce4cf]`}>
        <svg viewBox="0 0 420 152" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <circle cx="318" cy="40" r="28" fill="#e69a3c" opacity="0.72" />
          <path d="M0 98 L68 38 L140 84 L220 42 L316 86 L420 48 V152 H0 Z" fill="#5e7c58" />
          <path d="M0 118 Q120 76 230 110 T420 90 V152 H0 Z" fill="#3c5c3e" />
          {/* Layered papercraft pines */}
          {[46, 108, 174, 248, 326, 378].map((px, i) => (
            <g key={px}>
              <polygon points={`${px},${72 + (i % 2) * 10} ${px - 18},${128} ${px + 18},${128}`} fill={i % 2 === 0 ? '#2f4d32' : '#436943'} stroke="#1d2f1e" strokeWidth="1.4" />
              <rect x={px - 3} y="126" width="6" height="14" fill="#5a3b22" />
            </g>
          ))}
          {/* Shu camp tents */}
          <path d="M74 134 L94 114 L114 134 Z" fill="#e8ddc2" stroke="#2d6342" strokeWidth="2" />
          <path d="M126 134 L148 112 L170 134 Z" fill="#e8ddc2" stroke="#2d6342" strokeWidth="2" />
          <line x1="94" y1="114" x2="94" y2="90" stroke="#4a301d" strokeWidth="2" />
          <path className="paper-wind-dash" d="M94 90 L118 96 L112 106 L94 102 Z" fill="#2d6342" stroke="#d4af37" strokeWidth="1.2" />
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#1f2e1f]/45 to-transparent" />
      </div>
    );
  }
  if (id === 'yiling_heat') {
    return (
      <div className={`${frameCls} bg-[#e6cf98]`}>
        <svg viewBox="0 0 420 152" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <circle cx="210" cy="42" r="38" fill="#f08b32" opacity="0.82" />
          <circle cx="210" cy="42" r="56" fill="#f7ca59" opacity="0.26" />
          <path d="M0 108 Q105 56 210 96 T420 74 V152 H0 Z" fill="#6b7f50" />
          <path d="M0 124 Q130 84 260 118 T420 98 V152 H0 Z" fill="#465c3a" />
          <g className="paper-float-slow">
            {[74, 152, 268, 344].map((px) => (
              <polygon key={px} points={`${px},62 ${px - 22},126 ${px + 22},126`} fill="#324c2e" stroke="#1e2e1b" strokeWidth="1.5" />
            ))}
          </g>
          <path className="paper-wind-dash" d="M30 80 Q140 60 260 76 T400 62" stroke="#fff2cc" strokeWidth="2.5" fill="none" opacity="0.55" />
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#3a2814]/38 to-transparent" />
      </div>
    );
  }
  if (id === 'yiling_fire') {
    return (
      <div className={`${frameCls} border-[#d94826]/55 bg-[#2c1a16]`}>
        <svg viewBox="0 0 420 152" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <circle cx="210" cy="108" r="108" fill="#d94826" opacity="0.28" />
          <g className="paper-flame-pulse">
            <path d="M40 152 Q72 48 118 82 Q156 14 196 76 Q234 10 272 78 Q316 28 364 152 Z" fill="#d94826" />
            <path d="M88 152 Q122 68 164 98 Q206 36 244 92 Q284 52 326 152 Z" fill="#f4a236" />
          </g>
          {[80, 168, 252, 340].map((px) => (
            <polygon key={px} points={`${px},66 ${px - 18},152 ${px + 18},152`} fill="#241510" opacity="0.9" />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#1c0c09]/55 to-transparent" />
      </div>
    );
  }
  if (id === 'victory') {
    return (
      <div className={`${frameCls} bg-[#efe0bf]`}>
        <svg viewBox="0 0 420 152" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <circle cx="210" cy="74" r="58" fill="#d94826" opacity="0.88" />
          <circle cx="210" cy="74" r="78" fill="#f4b942" opacity="0.26" />
          <path d="M0 118 Q90 66 210 104 T420 78 V152 H0 Z" fill="#a68a5c" />
          <path d="M0 130 Q120 92 250 122 T420 100 V152 H0 Z" fill="#70593a" />
          <line x1="170" y1="126" x2="170" y2="36" stroke="#3a2414" strokeWidth="3.5" />
          <path className="paper-wind-dash" d="M170 38 L244 50 L232 76 L170 68 Z" fill="#d4af37" stroke="#5a4307" strokeWidth="2" />
          <g className="paper-float-slow">
            <rect x="64" y="28" width="10" height="6" rx="1" fill="#d94826" transform="rotate(18 69 31)" />
            <rect x="336" y="34" width="10" height="6" rx="1" fill="#2b4c7e" transform="rotate(-22 341 37)" />
            <rect x="116" y="54" width="8" height="5" rx="1" fill="#d4af37" transform="rotate(35 120 56)" />
            <rect x="292" y="22" width="8" height="5" rx="1" fill="#d94826" transform="rotate(-12 296 24)" />
          </g>
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#3a2414]/35 to-transparent" />
      </div>
    );
  }
  if (id === 'defeat') {
    return (
      <div className={`${frameCls} bg-[#2b2d38]`}>
        <svg viewBox="0 0 420 152" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <circle cx="96" cy="42" r="24" fill="#cfd6dc" opacity="0.55" />
          <path d="M0 102 Q100 54 220 96 T420 82 V152 H0 Z" fill="#464854" />
          <path className="paper-float-slow" d="M0 118 Q130 92 260 116 T420 106 V152 H0 Z" fill="#d4d2cc" opacity="0.18" />
          <line x1="210" y1="138" x2="232" y2="54" stroke="#221c18" strokeWidth="3.5" />
          <path d="M230 56 L268 78 L256 106 L224 82 Z" fill="#6b5e58" stroke="#231f20" strokeWidth="1.6" />
          <rect x="150" y="96" width="54" height="36" fill="#32343e" stroke="#1e1f26" strokeWidth="2" />
          <path d="M140 98 L177 78 L214 98 Z" fill="#4c4a52" />
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#16171d]/55 to-transparent" />
      </div>
    );
  }
  if (id === 'baima') {
    return (
      <div className={`${frameCls} bg-[#efe2c6]`}>
        <svg viewBox="0 0 420 152" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <circle cx="328" cy="48" r="32" fill="#d95b3b" opacity="0.88" />
          <path d="M0 114 Q84 62 180 104 T420 84 V152 H0 Z" fill="#c9ae84" />
          <path d="M0 126 Q116 86 240 116 T420 98 V152 H0 Z" fill="#9c8058" />
          <path d="M148 116 l18-36 30-10 32 8 18 18-10 20z" fill="#2b4c7e" stroke="#1d2b44" strokeWidth="2.2" />
          <path d="M180 78 l-5-22 14-6 10 14z" fill="#f2e8d5" stroke="#1d2b44" strokeWidth="1.8" />
          <line x1="204" y1="74" x2="262" y2="28" stroke="#5a3b22" strokeWidth="3.5" strokeLinecap="round" />
          <path className="paper-wind-dash" d="M244 28 l36 6-10 18-30-6z" fill="#2b4c7e" stroke="#d4af37" strokeWidth="1.6" />
          <path d="M40 126 l18-48h12l16 48z" fill="#a62c2b" opacity="0.88" />
          <path d="M342 124 l16-42h10l14 42z" fill="#a62c2b" opacity="0.88" />
          <path className="paper-float-slow" d="M46 48 q24-12 48 0" stroke="#f7efde" strokeWidth="4" fill="none" opacity="0.78" />
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#3a2414]/35 to-transparent" />
      </div>
    );
  }
  if (id === 'xuyou') {
    return (
      <div className={`${frameCls} bg-[#2a344c]`}>
        <svg viewBox="0 0 420 152" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <circle cx="210" cy="44" r="28" fill="#f6df9d" opacity="0.92" />
          <circle cx="210" cy="44" r="42" fill="#f6df9d" opacity="0.18" />
          <rect x="156" y="84" width="108" height="48" fill="#d9c293" stroke="#3a2819" strokeWidth="2.2" />
          <path d="M138 86 L210 46 L282 86 Z" fill="#c99d4a" stroke="#3a2819" strokeWidth="2.2" />
          <rect x="196" y="102" width="28" height="30" fill="#4a3520" />
          <path className="paper-float-slow" d="M0 104 Q68 50 142 96 L116 152 H0 Z" fill="#ece2ce" opacity="0.92" />
          <path className="paper-float-slow" d="M420 102 Q348 44 278 92 L304 152 H420 Z" fill="#ece2ce" opacity="0.92" />
          <circle cx="92" cy="30" r="2.2" fill="#f6df9d" />
          <circle cx="332" cy="34" r="2.4" fill="#f6df9d" />
          <circle cx="282" cy="20" r="1.8" fill="#f6df9d" />
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#1a2030]/45 to-transparent" />
      </div>
    );
  }
  if (id === 'chibi_arrows') {
    return (
      <div className={`${frameCls} bg-[#34465a]`}>
        <svg viewBox="0 0 420 152" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <rect y="98" width="420" height="54" fill="#233d4f" />
          <path className="paper-float-slow" d="M0 90 Q70 58 152 84 T314 78 T420 88 V108 H0 Z" fill="#dce5e8" opacity="0.45" />
          <path d="M124 110 L158 128 H264 L296 110 L258 100 H162 Z" fill="#7c5636" stroke="#362417" strokeWidth="2.2" />
          <rect x="174" y="72" width="72" height="32" rx="4" fill="#e5d0a1" stroke="#5a3b22" strokeWidth="2" />
          <path d="M210 72 V32 L248 48 L210 58" fill="#2b4c7e" stroke="#d4af37" strokeWidth="1.6" />
          <g className="paper-wind-dash" stroke="#f6edd8" strokeWidth="2.2" strokeLinecap="round">
            <line x1="68" y1="24" x2="178" y2="76" />
            <line x1="94" y1="16" x2="196" y2="74" />
            <line x1="50" y1="42" x2="170" y2="86" />
            <line x1="126" y1="12" x2="218" y2="72" />
          </g>
          <path className="paper-wind-dash" d="M24 126 Q106 118 176 130 T336 124 T410 130" stroke="#8fb3bd" strokeWidth="2" fill="none" opacity="0.55" />
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#162836]/45 to-transparent" />
      </div>
    );
  }
  if (id === 'chibi_wind') {
    return (
      <div className={`${frameCls} bg-[#273d4e]`}>
        <svg viewBox="0 0 420 152" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <circle cx="106" cy="44" r="24" fill="#f6df9d" opacity="0.92" />
          <rect x="164" y="92" width="92" height="60" fill="#d9c293" stroke="#3a2819" strokeWidth="2.2" />
          <path d="M148 94 L210 56 L272 94 Z" fill="#2b4c7e" stroke="#d4af37" strokeWidth="2" />
          <g className="paper-wind-dash" stroke="#d8ece8" strokeWidth="3.6" fill="none" strokeLinecap="round" opacity="0.9">
            <path d="M28 66 Q138 34 246 60 T400 38" />
            <path d="M56 96 Q174 62 282 84 T410 64" />
            <path d="M16 122 Q128 100 240 116 T392 98" />
          </g>
          <path d="M210 56 V22 L258 32 L210 44" fill="#a62c2b" stroke="#f2e8d5" strokeWidth="1.4" />
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#162530]/45 to-transparent" />
      </div>
    );
  }
  if (id === 'chibi_fire') {
    return (
      <div className={`${frameCls} border-[#d94826]/55 bg-[#2e1b1f]`}>
        <svg viewBox="0 0 420 152" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
          <rect y="106" width="420" height="46" fill="#5e2a24" />
          <g className="paper-flame-pulse">
            <path d="M74 152 Q96 44 140 78 Q172 14 206 72 Q240 10 272 76 Q312 32 346 152 Z" fill="#d94826" />
            <path d="M112 152 Q138 68 172 94 Q206 38 238 90 Q272 54 306 152 Z" fill="#f4a236" />
          </g>
          <path d="M84 118 L112 132 H184 L204 118 L180 106 H106 Z" fill="#3b221a" stroke="#1e1210" strokeWidth="2" />
          <path d="M218 118 L244 132 H316 L336 118 L314 106 H240 Z" fill="#3b221a" stroke="#1e1210" strokeWidth="2" />
          <line x1="184" y1="120" x2="236" y2="120" stroke="#f4b942" strokeWidth="4" strokeDasharray="5 4" />
          <path className="paper-wind-dash" d="M20 136 Q140 124 260 138 T406 132" stroke="#f4a236" strokeWidth="2.2" fill="none" opacity="0.6" />
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#200e0c]/55 to-transparent" />
      </div>
    );
  }
  return (
    <div className={`${frameCls} border-[#d94826]/50 bg-[#3a1f1b]`}>
      <svg viewBox="0 0 420 152" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        <circle cx="210" cy="96" r="96" fill="#d94826" opacity="0.34" />
        <g className="paper-flame-pulse">
          <path d="M100 152 Q114 48 162 76 Q194 12 214 70 Q248 20 268 82 Q306 50 322 152 Z" fill="#d94826" />
          <path d="M132 152 Q148 70 182 96 Q206 40 228 94 Q256 56 284 152 Z" fill="#f4a236" />
          <path d="M168 152 Q186 96 210 118 Q232 82 252 152 Z" fill="#ffe699" />
        </g>
        <rect x="134" y="106" width="152" height="46" fill="#3a231c" stroke="#1e1210" strokeWidth="2.2" />
        <path d="M114 110 L210 72 L306 110 Z" fill="#4f291e" stroke="#f4a236" strokeWidth="1.8" />
      </svg>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#200e0c]/55 to-transparent" />
    </div>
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
