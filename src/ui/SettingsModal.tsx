import type { ArmyScale } from '../core/battle/BattleWorld';
import type { CampaignDifficulty } from '../core/campaign/CampaignState';
import type { PerformanceMode, ShadowQuality } from '../render/SceneManager';
import { useGameStore } from '../store/useGameStore';
import { ScrollFrame } from './StoryDialogModal';

const DIFFICULTY_OPTIONS: { value: CampaignDifficulty; label: string; desc: string }[] = [
  { value: 'normal', label: '普通', desc: '均衡体验' },
  { value: 'hard', label: '困难', desc: '敌产出+25%' },
];

const PERF_OPTIONS: { value: PerformanceMode; label: string; desc: string }[] = [
  { value: 'eco', label: '节能', desc: '30fps·低发热' },
  { value: 'balanced', label: '均衡', desc: '60fps·推荐' },
  { value: 'high', label: '高画质', desc: '高清晰度' },
];

const SCALE_OPTIONS: { value: ArmyScale; label: string; desc: string }[] = [
  { value: 0.5, label: '轻量', desc: '500v500' },
  { value: 1, label: '标准', desc: '1000v1000' },
  { value: 2, label: '史诗', desc: '2000v2000' },
];

const SHADOW_OPTIONS: { value: ShadowQuality; label: string }[] = [
  { value: 'off', label: '关' },
  { value: 'medium', label: '中 (1024)' },
  { value: 'high', label: '高 (2048)' },
];

export function SettingsModal() {
  const open = useGameStore((s) => s.settingsOpen);
  const settings = useGameStore((s) => s.settings);
  const setOpen = useGameStore((s) => s.setSettingsOpen);
  const applySettings = useGameStore((s) => s.actions.applySettings);
  const restartBattle = useGameStore((s) => s.actions.restartBattle);
  const resetTutorial = useGameStore((s) => s.resetTutorial);

  if (!open) return null;

  return (
    <div className="animate-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#1a1410]/55 p-4 backdrop-blur-[3px]">
      <ScrollFrame maxWidth="max-w-[440px]">
        <div className="mb-3 flex items-center justify-between border-b border-[#7c5c34]/30 pb-2">
          <h2 className="text-base font-extrabold tracking-[0.18em] text-[#231f20]">画质与军阵设置</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="cursor-pointer rounded border border-[#7c5c34]/30 bg-[#faf4e8] px-2 py-0.5 text-sm font-bold leading-none text-[#5c4328] hover:bg-[#e5d4b3]"
          >
            ×
          </button>
        </div>

        {/* Campaign Difficulty */}
        <div className="mb-3.5">
          <div className="mb-1 text-xs font-semibold">战役难度（实时）</div>
          <div className="grid grid-cols-2 gap-2">
            {DIFFICULTY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => applySettings({ difficulty: opt.value })}
                className={`cursor-pointer rounded border px-2 py-1.5 text-center text-xs transition ${
                  settings.difficulty === opt.value
                    ? 'border-[#d4af37] bg-[#a62c2b] text-[#f8f2e4]'
                    : 'border-[#231f20]/25 bg-[#faf4e8] hover:bg-[#e5d4b3]'
                }`}
              >
                <div className="font-semibold">{opt.label}</div>
                <div className="text-[10px] opacity-80">{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Performance / Thermal Mode */}
        <div className="mb-4">
          <div className="mb-1.5 text-xs font-semibold">性能与降发热（实时）</div>
          <div className="grid grid-cols-3 gap-2">
            {PERF_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => applySettings({ perfMode: opt.value })}
                className={`cursor-pointer rounded border px-2 py-1.5 text-center text-xs transition ${
                  settings.perfMode === opt.value
                    ? 'border-[#d4af37] bg-[#2b4c7e] text-[#f8f2e4]'
                    : 'border-[#231f20]/25 bg-[#faf4e8] hover:bg-[#e5d4b3]'
                }`}
              >
                <div className="font-semibold">{opt.label}</div>
                <div className="text-[10px] opacity-80">{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Army Scale */}
        <div className="mb-4">
          <div className="mb-1.5 flex items-baseline justify-between text-xs">
            <span className="font-semibold">兵力规模</span>
            <span className="text-[11px] text-[#231f20]/60">下次重开生效</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {SCALE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => applySettings({ armyScale: opt.value })}
                className={`cursor-pointer rounded border px-2 py-1.5 text-center text-xs transition ${
                  settings.armyScale === opt.value
                    ? 'border-[#d4af37] bg-[#2b4c7e] text-[#f8f2e4]'
                    : 'border-[#231f20]/25 bg-[#faf4e8] hover:bg-[#e5d4b3]'
                }`}
              >
                <div className="font-semibold">{opt.label}</div>
                <div className="text-[10px] opacity-80">{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Shadow Quality */}
        <div className="mb-4">
          <div className="mb-1.5 text-xs font-semibold">阴影质量（实时）</div>
          <div className="grid grid-cols-3 gap-2">
            {SHADOW_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => applySettings({ shadowQuality: opt.value })}
                className={`cursor-pointer rounded border px-2 py-1.5 text-xs transition ${
                  settings.shadowQuality === opt.value
                    ? 'border-[#d4af37] bg-[#2b4c7e] text-[#f8f2e4]'
                    : 'border-[#231f20]/25 bg-[#faf4e8] hover:bg-[#e5d4b3]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tilt-Shift DoF */}
        <div className="mb-4 flex items-center justify-between text-xs">
          <span className="font-semibold">移轴景深后处理（实时）</span>
          <button
            type="button"
            onClick={() => applySettings({ tiltShift: !settings.tiltShift })}
            className={`cursor-pointer rounded border px-3 py-1 font-semibold transition ${
              settings.tiltShift
                ? 'border-[#d4af37] bg-[#2b4c7e] text-[#f8f2e4]'
                : 'border-[#231f20]/25 bg-[#faf4e8] text-[#231f20]'
            }`}
          >
            {settings.tiltShift ? '开' : '关'}
          </button>
        </div>

        {/* Audio Volume & Mute */}
        <div className="mb-5">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-semibold">主音量：{Math.round(settings.volume * 100)}%</span>
            <button
              type="button"
              onClick={() => applySettings({ muted: !settings.muted })}
              className={`cursor-pointer rounded border px-2 py-0.5 text-[11px] transition ${
                settings.muted
                  ? 'border-[#a62c2b] bg-[#a62c2b] text-[#f8f2e4]'
                  : 'border-[#231f20]/25 bg-[#faf4e8] text-[#231f20]'
              }`}
            >
              {settings.muted ? '已静音' : '静音'}
            </button>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(settings.volume * 100)}
            onChange={(e) => applySettings({ volume: Number(e.target.value) / 100 })}
            className="w-full accent-[#2b4c7e]"
          />
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#231f20]/15 pt-3 text-xs">
          <button
            type="button"
            onClick={() => {
              resetTutorial();
              setOpen(false);
            }}
            className="cursor-pointer rounded border border-[#231f20]/25 bg-[#faf4e8] px-3 py-1.5 hover:bg-[#e5d4b3]"
          >
            重播引导
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                restartBattle();
                setOpen(false);
              }}
              className="cursor-pointer rounded bg-[#a62c2b] px-3.5 py-1.5 font-semibold text-[#f8f2e4] hover:bg-[#8d2423]"
            >
              应用兵力重开
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="cursor-pointer rounded bg-[#2b4c7e] px-3.5 py-1.5 font-semibold text-[#f8f2e4] hover:bg-[#233f69]"
            >
              完成
            </button>
          </div>
        </div>
      </ScrollFrame>
    </div>
  );
}
