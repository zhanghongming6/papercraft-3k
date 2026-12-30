import { useEffect, useRef, useState } from 'react';
import type { BattleThemeId } from '../core/battle/BattleTerrain';
import type { DeployPresetId } from '../core/battle/BattleWorld';
import type { GeneralCutInInfo } from '../core/battle/GeneralSystem';
import { FORMATION_CONFIGS, FORMATION_ORDER, isFormationAllowed } from '../core/data/formations';
import { getScenarioConfig } from '../core/data/scenarios';
import { UNIT_GENERAL, type UnitType } from '../core/data/units';
import { BATTLE_THEME_LABELS } from '../render/SceneManager';
import { useGameStore } from '../store/useGameStore';
import {
  DeployPresetDiagram,
  FormationDiagram,
  RotateIcon,
  SpeakerPortrait,
  ThemeMapThumb,
} from './PapercraftIcons';

const TERRAIN_EFFECT_BADGES: Record<BattleThemeId, string> = {
  plains: '密林：箭-35% · 骑-20%',
  river_ford: '涉水：速-38% · 冲-45%',
  fortress: '壁垒：木栅阻挡 · 门洞攻防',
  wuchao_night: '夜袭：火堆余烬照明',
};

const SANDBOX_THEMES: { id: BattleThemeId; label: string }[] = [
  { id: 'plains', label: '原野' },
  { id: 'river_ford', label: '渡口' },
  { id: 'fortress', label: '要塞' },
  { id: 'wuchao_night', label: '夜袭' },
];

const DEPLOY_PRESETS: { id: DeployPresetId; label: string; title: string }[] = [
  { id: 'balanced', label: '衡阵', title: '盾前枪后弓殿，骑兵分守两翼' },
  { id: 'flank', label: '包抄', title: '中军稳守拒马，双翼锋矢骑兵前压包抄' },
  { id: 'turtle', label: '固守', title: '龟甲拒马紧凑结阵，武将光环全覆盖' },
  { id: 'wedge_rush', label: '锋矢', title: '骑兵居中锋矢突击，步军随后推进' },
];

const UNIT_BADGE: Record<UnitType, string> = {
  0: '盾',
  1: '枪',
  2: '骑',
  3: '弓',
  4: '将',
};

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m.toString().padStart(2, '0')}:${r.toString().padStart(2, '0')}`;
}

export function BattleHUD() {
  const phase = useGameStore((s) => s.phase);
  const paused = useGameStore((s) => s.paused);
  const timeScale = useGameStore((s) => s.timeScale);
  const fps = useGameStore((s) => s.fps);
  const drawCalls = useGameStore((s) => s.drawCalls);
  const blueAlive = useGameStore((s) => s.blueAlive);
  const redAlive = useGameStore((s) => s.redAlive);
  const blueTotal = useGameStore((s) => s.blueTotal);
  const redTotal = useGameStore((s) => s.redTotal);
  const battleTime = useGameStore((s) => s.battleTime);
  const selectedSquadIds = useGameStore((s) => s.selectedSquadIds);
  const playerSquads = useGameStore((s) => s.playerSquads);
  const selectedGeneral = useGameStore((s) => s.selectedGeneral);
  const duelBanner = useGameStore((s) => s.duelBanner);
  const generalCutIn = useGameStore((s) => s.generalCutIn);
  const scenarioId = useGameStore((s) => s.campaign.scenarioId);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);
  const battleOrigin = useGameStore((s) => s.battleOrigin);
  const battleTitle = useGameStore((s) => s.battleTitle);
  const battleTheme = useGameStore((s) => s.battleTheme);
  const returnToCampaign = useGameStore((s) => s.campaignActions.returnToCampaign);
  const actions = useGameStore((s) => s.actions);

  const sc = battleOrigin === 'campaign' ? getScenarioConfig(scenarioId) : null;
  const playerLabel = sc ? `${sc.playerFactionName}军` : '曹军';
  const enemyLabel = sc ? sc.enemyArmyShort : '袁军';

  const lastSeenCutInRef = useRef<number>(generalCutIn?.seq ?? 0);
  const [activeCutIn, setActiveCutIn] = useState<GeneralCutInInfo | null>(null);
  useEffect(() => {
    if (!generalCutIn || generalCutIn.seq <= lastSeenCutInRef.current) return;
    lastSeenCutInRef.current = generalCutIn.seq;
    setActiveCutIn(generalCutIn);
    const timer = window.setTimeout(() => setActiveCutIn(null), 1550);
    return () => window.clearTimeout(timer);
  }, [generalCutIn]);

  const totalRemaining = Math.max(1, blueAlive + redAlive);
  const bluePct = (blueAlive / totalRemaining) * 100;

  const selectedSet = new Set(selectedSquadIds);
  const selectedSquads = playerSquads.filter((sq) => selectedSet.has(sq.id));
  const selectedNonGeneral = selectedSquads.filter((sq) => sq.unitType !== UNIT_GENERAL);

  return (
    <>
      {/* Top-left compact performance badge & settings button */}
      <div className="fixed left-3 top-3 flex flex-col gap-1.5">
        <div className="pointer-events-none rounded border border-[#231f20]/25 bg-[#f2e8d5]/85 px-2.5 py-1.5 text-[11px] tabular-nums text-[#231f20]/85 shadow-sm backdrop-blur-[2px]">
          <div className="font-semibold text-[#231f20]">{battleTitle}</div>
          <div className="mt-0.5 text-[10px] text-[#231f20]/65">
            {BATTLE_THEME_LABELS[battleTheme]}
          </div>
          <div className="mt-1 inline-block rounded border border-[#7c5c34]/30 bg-[#e9d8ba]/85 px-1.5 py-0.5 text-[9px] font-semibold text-[#5c4328]">
            {TERRAIN_EFFECT_BADGES[battleTheme]}
          </div>
          <div className="mt-0.5 flex gap-3">
            <span>FPS {fps}</span>
            <span>DC {drawCalls}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="cursor-pointer rounded border border-[#231f20]/30 bg-[#f2e8d5]/90 px-2.5 py-1 text-[11px] font-semibold text-[#231f20] shadow-sm transition hover:bg-[#e5d4b3]"
        >
          设置
        </button>
        {battleOrigin === 'sandbox' && (
          <button
            type="button"
            onClick={returnToCampaign}
            className="cursor-pointer rounded border border-[#2b4c7e]/45 bg-[#f2e8d5]/90 px-2.5 py-1 text-[11px] font-semibold text-[#2b4c7e] shadow-sm transition hover:bg-[#2b4c7e] hover:text-[#f8f2e4]"
          >
            回大地图
          </button>
        )}
        {battleOrigin === 'sandbox' && phase === 'deploy' && (
          <div className="grid grid-cols-2 gap-1 rounded border border-[#231f20]/25 bg-[#f2e8d5]/90 p-1 shadow-sm backdrop-blur-[2px]">
            {SANDBOX_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                title={BATTLE_THEME_LABELS[t.id]}
                onClick={() => actions.switchBattleTheme(t.id)}
                className={`flex cursor-pointer items-center gap-1 rounded border px-1.5 py-1 text-[10px] font-semibold transition ${
                  battleTheme === t.id
                    ? 'border-[#d4af37] bg-[#2b4c7e] text-[#f8f2e4]'
                    : 'border-[#231f20]/20 bg-[#faf4e8] text-[#231f20] hover:bg-[#e5d4b3]'
                }`}
              >
                <ThemeMapThumb id={t.id} />
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Top-center power balance & battle controls */}
      <div className="fixed left-1/2 top-3 flex -translate-x-1/2 flex-col items-center gap-1.5">
        <div className="flex min-w-[360px] flex-col gap-1.5 rounded border border-[#231f20]/30 bg-[#f2e8d5]/92 px-4 py-2 shadow-md backdrop-blur-[2px]">
          <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
            <span className="text-[#2b4c7e]">
              {playerLabel} {blueAlive} / {blueTotal}
            </span>
            <span className="px-3 text-[#231f20]/75">
              {phase === 'deploy' ? '战前布阵' : formatClock(battleTime)}
            </span>
            <span className="text-[#a62c2b]">
              {enemyLabel} {redAlive} / {redTotal}
            </span>
          </div>
          <div className="flex h-2 w-full overflow-hidden rounded-sm border border-[#231f20]/25 bg-[#dfd1b5]">
            <div
              className="h-full bg-[#2b4c7e] transition-[width] duration-150"
              style={{ width: `${bluePct}%` }}
            />
            <div
              className="h-full bg-[#a62c2b] transition-[width] duration-150"
              style={{ width: `${100 - bluePct}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 whitespace-nowrap rounded border border-[#231f20]/25 bg-[#f2e8d5]/92 px-2 py-1 text-xs shadow-sm backdrop-blur-[2px]">
          {phase === 'deploy' ? (
            <>
              <button
                type="button"
                onClick={actions.startBattle}
                className="cursor-pointer whitespace-nowrap rounded bg-[#2b4c7e] px-3 py-1 font-semibold tracking-wider text-[#f8f2e4] shadow-sm transition hover:bg-[#223d66]"
              >
                开始战斗
              </button>
              <button
                type="button"
                onClick={actions.orderAllAttack}
                className="cursor-pointer whitespace-nowrap rounded border border-[#d4af37] bg-[#a62c2b] px-3 py-1 font-semibold tracking-wider text-[#f8f2e4] shadow-sm transition hover:bg-[#8d2423]"
              >
                ⚔ 全军出击 (F)
              </button>
              <button
                type="button"
                onClick={actions.selectAllSquads}
                className="cursor-pointer whitespace-nowrap rounded border border-[#231f20]/30 bg-[#efe3ca] px-2.5 py-1 font-medium text-[#231f20] transition hover:bg-[#e5d4b3]"
              >
                全选
              </button>
              <button
                type="button"
                disabled={selectedSquadIds.length === 0}
                onClick={() => actions.rotateSelected(-Math.PI / 4)}
                title="旋转朝向 (R / Shift+R)"
                className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded border border-[#231f20]/30 bg-[#efe3ca] px-2 py-1 font-medium text-[#231f20] transition hover:bg-[#e5d4b3] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <RotateIcon size={12} />
                <span>R</span>
              </button>
            </>
          ) : phase === 'fighting' ? (
            <>
              <button
                type="button"
                onClick={actions.togglePause}
                className={`cursor-pointer whitespace-nowrap rounded border px-2.5 py-1 font-medium transition ${
                  paused
                    ? 'border-[#a62c2b] bg-[#a62c2b] text-[#f8f2e4]'
                    : 'border-[#231f20]/30 bg-[#efe3ca] text-[#231f20] hover:bg-[#e5d4b3]'
                }`}
              >
                {paused ? '继续' : '暂停'} (Space)
              </button>
              <button
                type="button"
                onClick={() => actions.setTimeScale(timeScale === 1 ? 2 : 1)}
                className={`cursor-pointer whitespace-nowrap rounded border px-2 py-1 font-semibold tabular-nums transition ${
                  timeScale === 2
                    ? 'border-[#d4af37] bg-[#2b4c7e] text-[#f8f2e4]'
                    : 'border-[#231f20]/30 bg-[#efe3ca] text-[#231f20] hover:bg-[#e5d4b3]'
                }`}
              >
                {timeScale}x
              </button>
              <button
                type="button"
                onClick={actions.orderAllAttack}
                className="cursor-pointer whitespace-nowrap rounded border border-[#d4af37] bg-[#a62c2b] px-2.5 py-1 font-semibold text-[#f8f2e4] shadow-sm transition hover:bg-[#8d2423]"
              >
                ⚔ 全军出击 (F)
              </button>
              <button
                type="button"
                onClick={actions.selectAllSquads}
                className="cursor-pointer whitespace-nowrap rounded border border-[#231f20]/30 bg-[#efe3ca] px-2 py-1 font-medium text-[#231f20] transition hover:bg-[#e5d4b3]"
              >
                全选
              </button>
              <button
                type="button"
                disabled={selectedSquadIds.length === 0}
                onClick={actions.holdPosition}
                title="停止移动与追击并原地列阵坚守 (H)"
                className="cursor-pointer whitespace-nowrap rounded border border-[#231f20]/30 bg-[#efe3ca] px-2 py-1 font-medium text-[#231f20] transition hover:bg-[#e5d4b3] disabled:cursor-not-allowed disabled:opacity-45"
              >
                坚守 (H)
              </button>
              <button
                type="button"
                onClick={actions.retreatBattle}
                className="cursor-pointer whitespace-nowrap rounded border border-[#a62c2b]/60 bg-[#f2e8d5] px-2 py-1 font-medium text-[#a62c2b] transition hover:bg-[#a62c2b]/10"
              >
                鸣金收兵
              </button>
            </>
          ) : null}
        </div>

        {phase === 'deploy' && (
          <div className="flex items-center gap-1 whitespace-nowrap rounded border border-[#231f20]/25 bg-[#f2e8d5]/92 px-2 py-1 text-[10px] shadow-sm backdrop-blur-[2px]">
            {DEPLOY_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                title={`${p.label}：${p.title}（右键拖阵默认面敌，Alt自由转向，Esc取消）`}
                onClick={() => actions.applyDeployPreset(p.id)}
                className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded border border-[#231f20]/20 bg-[#faf4e8] px-2 py-1 font-semibold text-[#231f20] transition hover:border-[#2b4c7e] hover:bg-[#e5d4b3]"
              >
                <DeployPresetDiagram id={p.id} />
                <span>{p.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* General skill / duel papercraft cut-in ribbon (+0 Draw Call) */}
      {activeCutIn && (
        <div
          key={activeCutIn.seq}
          className={`animate-cutin-slide pointer-events-none fixed left-4 top-[172px] z-30 flex max-w-[300px] items-center gap-2.5 rounded border-2 bg-[#f7efde]/95 px-3 py-2 shadow-xl backdrop-blur-[2px] ${
            activeCutIn.isDuel
              ? 'border-[#d4af37]'
              : activeCutIn.faction === 0
                ? 'border-[#2b4c7e]'
                : 'border-[#a62c2b]'
          }`}
        >
          <SpeakerPortrait id={activeCutIn.generalId} size={48} />
          <div className="min-w-0 leading-tight">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold text-[#5c4328]">
                {activeCutIn.generalName}
              </span>
              <span
                className={`rounded px-1 py-0 text-[9px] font-bold ${
                  activeCutIn.isDuel
                    ? 'bg-[#d4af37] text-[#231f20]'
                    : activeCutIn.faction === 0
                      ? 'bg-[#2b4c7e] text-[#f8f2e4]'
                      : 'bg-[#a62c2b] text-[#f8f2e4]'
                }`}
              >
                {activeCutIn.isDuel ? '单挑' : '武将技'}
              </span>
            </div>
            <div className="mt-0.5 text-base font-extrabold tracking-[0.16em] text-[#a62c2b]">
              {activeCutIn.title}
            </div>
            <div className="mt-0.5 truncate text-[10px] text-[#4f4335]">
              {activeCutIn.subtitle}
            </div>
          </div>
        </div>
      )}

      {/* Active Romance Duel banner */}
      {duelBanner && duelBanner.active && (
        <div className="pointer-events-none fixed left-1/2 top-[140px] z-30 flex min-w-[320px] -translate-x-1/2 items-center gap-3 rounded border-2 border-[#d4af37] bg-[#231f20]/88 px-4 py-2 text-xs text-[#f8f2e4] shadow-xl">
          <div className="flex flex-1 flex-col">
            <span className="font-bold text-[#7fb2f0]">{duelBanner.blueName}</span>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-[#444]">
              <div
                className="h-full bg-[#2b4c7e]"
                style={{ width: `${Math.max(0, duelBanner.blueHpPct)}%` }}
              />
            </div>
          </div>
          <span className="text-sm font-black tracking-widest text-[#d4af37]">单挑</span>
          <div className="flex flex-1 flex-col items-end">
            <span className="font-bold text-[#f28582]">{duelBanner.redName}</span>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-[#444]">
              <div
                className="ml-auto h-full bg-[#a62c2b]"
                style={{ width: `${Math.max(0, duelBanner.redHpPct)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Bottom general skill / formation bar + squad cards */}
      {phase !== 'ended' && (
        <div className="fixed bottom-3 left-1/2 flex max-w-[97vw] -translate-x-1/2 flex-col items-center gap-1.5">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {/* Gilded general active skill & duel controls */}
            {selectedGeneral && phase === 'fighting' && (
              <div className="flex items-center gap-2 rounded border-2 border-[#d4af37] bg-[#231f20]/90 px-3 py-1.5 text-xs text-[#f8f2e4] shadow-md">
                <span className="font-bold text-[#d4af37]">{selectedGeneral.name}</span>
                <button
                  type="button"
                  disabled={selectedGeneral.cooldown > 0}
                  onClick={actions.castGeneralSkill}
                  title={selectedGeneral.skillDesc}
                  className={`rounded border px-2.5 py-1 font-semibold transition ${
                    selectedGeneral.cooldown > 0
                      ? 'cursor-not-allowed border-[#666] bg-[#3a3636] text-[#aaa]'
                      : 'cursor-pointer border-[#d4af37] bg-[#d4af37] text-[#231f20] hover:bg-[#e5c55a]'
                  }`}
                >
                  {selectedGeneral.cooldown > 0
                    ? `${selectedGeneral.skillName} (${Math.ceil(selectedGeneral.cooldown)}s)`
                    : selectedGeneral.skillName}
                </button>
                <button
                  type="button"
                  disabled={!selectedGeneral.canDuel}
                  onClick={actions.requestDuel}
                  className={`rounded border px-2.5 py-1 font-semibold transition ${
                    !selectedGeneral.canDuel
                      ? 'cursor-not-allowed border-[#666] bg-[#3a3636] text-[#999]'
                      : 'cursor-pointer border-[#a62c2b] bg-[#a62c2b] text-[#f8f2e4] hover:bg-[#8d2423]'
                  }`}
                >
                  演义单挑
                </button>
              </div>
            )}

            {/* Formation controls */}
            {selectedNonGeneral.length > 0 && (
              <div className="flex items-center gap-1.5 rounded border border-[#231f20]/25 bg-[#f2e8d5]/92 px-2.5 py-1.5 shadow-sm backdrop-blur-[2px]">
                <span className="mr-1 text-[11px] font-semibold text-[#231f20]/70">
                  阵型（已选 {selectedNonGeneral.length}）
                </span>
                {FORMATION_ORDER.map((formId) => {
                  const cfg = FORMATION_CONFIGS[formId];
                  const compatible = selectedNonGeneral.some((sq) =>
                    isFormationAllowed(formId, sq.unitType)
                  );
                  const active =
                    compatible &&
                    selectedNonGeneral
                      .filter((sq) => isFormationAllowed(formId, sq.unitType))
                      .every((sq) => sq.formation === formId);

                  return (
                    <button
                      key={formId}
                      type="button"
                      disabled={!compatible}
                      onClick={() => actions.setFormation(formId)}
                      title={cfg.shortDesc}
                      className={`flex items-center gap-1 rounded border px-2 py-1 text-xs font-medium transition ${
                        !compatible
                          ? 'cursor-not-allowed border-[#231f20]/15 bg-[#e5d9c3]/50 text-[#231f20]/30'
                          : active
                            ? 'cursor-pointer border-[#d4af37] bg-[#2b4c7e] text-[#f8f2e4] shadow-inner'
                            : 'cursor-pointer border-[#231f20]/30 bg-[#efe3ca] text-[#231f20] hover:border-[#2b4c7e] hover:bg-[#e5d4b3]'
                      }`}
                    >
                      <FormationDiagram id={formId} />
                      <span>{cfg.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Player squad cards (12 regular + 4 gilded generals) */}
          <div className="flex max-w-[97vw] gap-1 overflow-x-auto rounded border border-[#231f20]/30 bg-[#f2e8d5]/90 p-1.5 shadow-md backdrop-blur-[2px]">
            <button
              type="button"
              onClick={actions.selectAllSquads}
              title="全选我方存活未溃逃部队 (Ctrl+A)"
              className="flex w-[36px] shrink-0 cursor-pointer flex-col items-center justify-center rounded border border-[#2b4c7e]/50 bg-[#2b4c7e]/10 px-1 text-[11px] font-bold leading-tight text-[#2b4c7e] transition hover:bg-[#2b4c7e] hover:text-[#f8f2e4]"
            >
              <span>全</span>
              <span>选</span>
            </button>
            {playerSquads.map((sq) => {
              const isSel = selectedSet.has(sq.id);
              const hpPct = (sq.aliveCount / Math.max(1, sq.maxCount)) * 100;
              const isDead = sq.aliveCount === 0;
              const isGen = sq.unitType === UNIT_GENERAL;
              const formName = isGen ? sq.name : FORMATION_CONFIGS[sq.formation].name;

              return (
                <button
                  key={sq.id}
                  type="button"
                  disabled={isDead}
                  onClick={(e) => actions.selectSquad(sq.id, e.shiftKey)}
                  onDoubleClick={() => {
                    actions.selectUnitType(sq.unitType, false);
                    actions.focusSquad(sq.id);
                  }}
                  title="单击选中 / 双击选同兵种并聚焦 / 快捷键 1-5"
                  className={`relative flex w-[68px] shrink-0 flex-col rounded border px-1.5 py-1 text-left transition ${
                    isDead
                      ? 'cursor-default border-[#231f20]/15 bg-[#d9ccb2]/60 opacity-45'
                      : isSel
                        ? 'cursor-pointer border-2 border-[#d4af37] bg-[#2b4c7e]/14 shadow-sm'
                        : isGen
                          ? 'cursor-pointer border border-[#d4af37] bg-[#fff8e6] hover:bg-[#fdf0c9]'
                          : 'cursor-pointer border-[#231f20]/25 bg-[#faf4e8] hover:border-[#2b4c7e]/60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-sm text-[11px] font-bold ${
                        isGen
                          ? 'bg-[#d4af37] text-[#231f20]'
                          : 'bg-[#2b4c7e] text-[#f8f2e4]'
                      }`}
                    >
                      {isGen && sq.generalShort ? sq.generalShort : UNIT_BADGE[sq.unitType]}
                    </span>
                    <span className="text-[10px] font-semibold tabular-nums text-[#231f20]">
                      {isGen ? (isDead ? '败' : '将') : sq.aliveCount}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center justify-between text-[10px] text-[#231f20]/75">
                    <span className="truncate">{formName}</span>
                    {sq.isRouting ? (
                      <span className="rounded bg-[#ffffff] px-0.5 text-[9px] font-bold text-[#a62c2b] ring-1 ring-[#a62c2b]/40">
                        溃
                      </span>
                    ) : sq.flankState === 2 ? (
                      <span className="text-[9px] font-bold text-[#a62c2b]">背</span>
                    ) : sq.flankState === 1 ? (
                      <span className="text-[9px] font-bold text-[#b45309]">侧</span>
                    ) : null}
                  </div>

                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-[1px] bg-[#dfd1b5]">
                    <div
                      className={isGen ? 'h-full bg-[#d4af37]' : 'h-full bg-[#3f7a4d]'}
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>
                  <div className="mt-0.5 h-1 w-full overflow-hidden rounded-[1px] bg-[#dfd1b5]">
                    <div
                      className={`h-full ${
                        sq.isRouting
                          ? 'bg-[#ffffff]'
                          : sq.morale < 35
                            ? 'bg-[#a62c2b]'
                            : 'bg-[#d4af37]'
                      }`}
                      style={{ width: `${Math.max(0, Math.min(100, sq.morale))}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
