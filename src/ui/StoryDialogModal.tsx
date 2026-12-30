import { useEffect, type ReactNode } from 'react';
import type {
  CampaignEventChoiceTag,
  CampaignEventModalData,
  StoryDioramaId,
} from '../core/campaign/EventSystem';
import { EventIllustration, SpeakerPortrait } from './PapercraftIcons';

const NUMERAL_LABELS = ['一', '二', '三', '四'];

const TAG_STYLES: Record<CampaignEventChoiceTag['tone'], string> = {
  cost: 'border-[#8a6815]/40 bg-[#f6e6b8] text-[#6d4f0a]',
  gain: 'border-[#2e7d4f]/40 bg-[#dcefe2] text-[#1d5e37]',
  buff: 'border-[#2b4c7e]/35 bg-[#dfe9f7] text-[#1d3963]',
  danger: 'border-[#a62c2b]/40 bg-[#f7dcdc] text-[#841f1e]',
};

function ScrollRoller({ position }: { position: 'top' | 'bottom' }) {
  return (
    <div
      className={`relative z-10 flex items-center ${
        position === 'top' ? '-mb-1' : '-mt-1'
      }`}
      aria-hidden="true"
    >
      {/* Left brass endcap */}
      <div className="h-5 w-4 shrink-0 rounded-l-full border border-[#5a4307] bg-gradient-to-b from-[#f3d479] via-[#c99e32] to-[#7d5f15] shadow-md" />
      {/* Carved walnut wooden roller */}
      <div className="h-4 flex-1 bg-gradient-to-b from-[#7a5436] via-[#593a22] to-[#342012] shadow-[0_3px_8px_rgba(20,12,6,0.45)]" />
      {/* Right brass endcap */}
      <div className="h-5 w-4 shrink-0 rounded-r-full border border-[#5a4307] bg-gradient-to-b from-[#f3d479] via-[#c99e32] to-[#7d5f15] shadow-md" />
    </div>
  );
}

function CornerOrnaments() {
  const cls = 'pointer-events-none absolute h-5 w-5 text-[#9c7830]/70';
  const svg = (
    <svg viewBox="0 0 24 24" fill="none" className="h-full w-full">
      <path d="M2 14V2h12" stroke="currentColor" strokeWidth="2.2" />
      <path d="M6 10V6h4" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
  return (
    <>
      <span className={`${cls} left-2 top-2`}>{svg}</span>
      <span className={`${cls} right-2 top-2 rotate-90`}>{svg}</span>
      <span className={`${cls} bottom-2 right-2 rotate-180`}>{svg}</span>
      <span className={`${cls} bottom-2 left-2 -rotate-90`}>{svg}</span>
    </>
  );
}

export function ScrollFrame({ children, maxWidth = 'max-w-[540px]' }: { children: ReactNode; maxWidth?: string }) {
  return (
    <div className={`animate-paper-unfold relative w-full ${maxWidth}`}>
      <ScrollRoller position="top" />
      <div className="xuan-dialog-surface relative mx-3 max-h-[calc(100vh-88px)] overflow-x-hidden overflow-y-auto border-x-2 border-[#7c5c34]/60 px-5 py-4 text-[#231f20] shadow-[0_24px_48px_rgba(18,10,4,0.52)]">
        {/* Double inner ink frame */}
        <div className="pointer-events-none absolute inset-1.5 border border-[#8a6815]/35" />
        <CornerOrnaments />
        <div className="relative z-[1]">{children}</div>
      </div>
      <ScrollRoller position="bottom" />
    </div>
  );
}

export interface StoryEventDialogProps {
  event: CampaignEventModalData;
  dioramaId?: StoryDioramaId;
  dismissible?: boolean;
  onChoose: (choiceId: string) => void;
  onDismiss?: () => void;
}

export function StoryEventDialog({
  event,
  dioramaId,
  dismissible = false,
  onChoose,
  onDismiss,
}: StoryEventDialogProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissible && onDismiss) {
        e.preventDefault();
        onDismiss();
        return;
      }
      if (e.key === '1' && event.choices[0]) {
        e.preventDefault();
        onChoose(event.choices[0].id);
        return;
      }
      if (e.key === '2' && event.choices[1]) {
        e.preventDefault();
        onChoose(event.choices[1].id);
        return;
      }
      if (e.key === 'Enter' && event.choices.length === 1) {
        e.preventDefault();
        onChoose(event.choices[0].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dismissible, event.choices, onChoose, onDismiss]);

  return (
    <div
      className="animate-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#1a1410]/60 p-4 backdrop-blur-[3px]"
      onClick={() => {
        if (dismissible && onDismiss) onDismiss();
      }}
    >
      <div
        className="flex w-full justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        <ScrollFrame>
          {/* Header with era ribbon, bold serif title, and vermilion stamp */}
          <div className="mb-3 flex items-start justify-between gap-3 border-b border-[#7c5c34]/30 pb-2.5">
            <div>
              <div className="mb-1 inline-flex items-center gap-1.5 rounded-sm border border-[#a62c2b]/30 bg-[#a62c2b]/10 px-2 py-0.5 text-[10px] font-bold tracking-[0.2em] text-[#a62c2b]">
                <span>◆</span>
                <span>{event.subtitle}</span>
              </div>
              <h2 className="text-2xl font-extrabold tracking-[0.18em] text-[#231f20] drop-shadow-[0_1px_0_rgba(255,248,228,0.9)]">
                {event.title}
              </h2>
            </div>

            <div className="flex items-start gap-2">
              {event.sealLabel && (
                <div className="animate-seal-stamp flex h-11 w-11 shrink-0 items-center justify-center rounded-sm border-2 border-[#a62c2b] bg-[#a62c2b]/10 p-0.5 text-center shadow-sm">
                  <span className="text-xs font-extrabold leading-tight tracking-widest text-[#a62c2b]">
                    {event.sealLabel}
                  </span>
                </div>
              )}
              {dismissible && onDismiss && (
                <button
                  type="button"
                  onClick={onDismiss}
                  aria-label="关闭史卷"
                  className="cursor-pointer rounded border border-[#7c5c34]/35 bg-[#faf4e8]/90 px-2 py-1 text-xs font-bold text-[#5c4328] transition hover:bg-[#e8d6b6]"
                >
                  ×
                </button>
              )}
            </div>
          </div>

          {/* Shadow-box cut-paper diorama */}
          <EventIllustration id={dioramaId ?? event.id} />

          {/* Character portrait + dialogue bubble */}
          <div className="mb-3.5 flex items-center gap-3 rounded border border-[#7c5c34]/30 bg-[#fbf5e8]/90 px-3.5 py-2.5 shadow-[inset_0_1px_3px_rgba(60,40,20,0.08)]">
            {event.speakerId && (
              <div className="flex shrink-0 flex-col items-center gap-1">
                <SpeakerPortrait id={event.speakerId} size={56} />
                {event.speakerName && (
                  <div className="text-center leading-none">
                    <div className="text-[11px] font-bold tracking-wider text-[#231f20]">
                      {event.speakerName}
                    </div>
                    {event.speakerTitle && (
                      <div className="mt-0.5 text-[9px] text-[#7c5c34]">
                        {event.speakerTitle}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
            <p className="text-[13px] leading-relaxed tracking-wide text-[#2d241b]">
              {event.body}
            </p>
          </div>

          {/* Military-tally choice cards */}
          <div className="flex flex-col gap-2">
            {event.choices.map((ch, idx) => {
              const isPrimary = idx === 0;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onChoose(ch.id)}
                  className={`group flex cursor-pointer items-center gap-3 rounded border px-3.5 py-2.5 text-left shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md ${
                    isPrimary
                      ? 'border-[#a62c2b]/55 bg-[#fff9ec] hover:border-[#a62c2b] hover:bg-[#f7ead2]'
                      : 'border-[#2b4c7e]/45 bg-[#faf4e8] hover:border-[#2b4c7e] hover:bg-[#ebe3d0]'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border text-xs font-extrabold shadow-sm ${
                      isPrimary
                        ? 'border-[#d4af37] bg-[#a62c2b] text-[#f8f2e4]'
                        : 'border-[#d4af37] bg-[#2b4c7e] text-[#f8f2e4]'
                    }`}
                  >
                    {NUMERAL_LABELS[idx] ?? idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`text-sm font-extrabold tracking-wider ${
                          isPrimary ? 'text-[#962322]' : 'text-[#213d68]'
                        }`}
                      >
                        {ch.label}
                      </span>
                      {ch.tags?.map((tag, ti) => (
                        <span
                          key={ti}
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums ${TAG_STYLES[tag.tone]}`}
                        >
                          {tag.text}
                        </span>
                      ))}
                    </div>
                    <div className="mt-1 text-[11px] text-[#4f4335]">{ch.desc}</div>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-[#7c5c34]/65 transition-transform group-hover:translate-x-1 group-hover:text-[#a62c2b]">
                    ›
                  </span>
                </button>
              );
            })}
          </div>
        </ScrollFrame>
      </div>
    </div>
  );
}

export interface CampaignEndingDialogProps {
  ending: 'victory' | 'defeat';
  title: string;
  desc: string;
  turn: number;
  scenarioName: string;
  onRestart: () => void;
  onEnterSandbox: () => void;
}

export function CampaignEndingDialog({
  ending,
  title,
  desc,
  turn,
  scenarioName,
  onRestart,
  onEnterSandbox,
}: CampaignEndingDialogProps) {
  const isWin = ending === 'victory';
  return (
    <div className="animate-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#1a1410]/65 p-4 backdrop-blur-[3px]">
      <ScrollFrame maxWidth="max-w-[480px]">
        <div className="flex flex-col items-center text-center">
          <div className="mb-2 inline-flex items-center gap-2 rounded-sm border border-[#8a6815]/35 bg-[#faf4e8]/85 px-2.5 py-0.5 text-[11px] font-bold tracking-[0.2em] text-[#7c5c34]">
            <span>{scenarioName}</span>
            <span>·</span>
            <span className="tabular-nums">历经 {turn} 回合</span>
          </div>

          <EventIllustration id={ending} />

          <div
            className={`animate-seal-stamp mb-2.5 rounded-sm border-[3px] px-6 py-1.5 text-2xl font-extrabold tracking-[0.28em] shadow-sm ${
              isWin
                ? 'border-[#a62c2b] bg-[#a62c2b]/10 text-[#a62c2b]'
                : 'border-[#3a3632] bg-[#3a3632]/10 text-[#2d2925]'
            }`}
          >
            {title}
          </div>

          <p className="mb-5 max-w-[380px] text-[13px] leading-relaxed text-[#3a3026]">
            {desc}
          </p>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onRestart}
              className="cursor-pointer rounded border border-[#d4af37] bg-[#a62c2b] px-5 py-2 text-sm font-bold tracking-wider text-[#f8f2e4] shadow-md transition hover:-translate-y-0.5 hover:bg-[#8d2423]"
            >
              重新开局
            </button>
            <button
              type="button"
              onClick={onEnterSandbox}
              className="cursor-pointer rounded border border-[#2b4c7e]/50 bg-[#faf4e8] px-5 py-2 text-sm font-bold tracking-wider text-[#2b4c7e] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#e5d4b3]"
            >
              进入沙盒
            </button>
          </div>
        </div>
      </ScrollFrame>
    </div>
  );
}
