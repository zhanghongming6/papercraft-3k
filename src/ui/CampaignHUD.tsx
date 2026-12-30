import { useEffect, useState } from 'react';
import { getRecruitCost } from '../core/campaign/CampaignState';
import { createScenarioPrologue } from '../core/campaign/EventSystem';
import { GENERAL_CONFIGS, type GeneralId } from '../core/data/generals';
import {
  BUILDING_CONFIGS,
  BUILDING_ORDER,
  STRATAGEM_CONFIGS,
  STRATAGEM_ORDER,
} from '../core/data/guanduMap';
import { SCENARIO_ORDER, getScenarioConfig } from '../core/data/scenarios';
import { getUnitConfig } from '../core/data/units';
import { useGameStore } from '../store/useGameStore';
import {
  BuildingIcon,
  ClashSwordsIcon,
  CoinIcon,
  GrainIcon,
  ScrollIcon,
  StratagemIcon,
} from './PapercraftIcons';
import { CampaignEndingDialog, StoryEventDialog } from './StoryDialogModal';

const BUILDING_SHORT_LABEL = {
  granary: '粮仓',
  market: '市集',
  watchtower: '箭楼',
  stable: '马场',
} as const;

function formatSigned(v: number): string {
  return v >= 0 ? `+${v}` : `${v}`;
}

export function CampaignHUD() {
  const campaign = useGameStore((s) => s.campaign);
  const campaignActions = useGameStore((s) => s.campaignActions);
  const setSettingsOpen = useGameStore((s) => s.setSettingsOpen);
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [prologueOpen, setPrologueOpen] = useState(false);

  useEffect(() => {
    if (campaign.activeEvent || campaign.ending) {
      setPrologueOpen(false);
    }
  }, [campaign.activeEvent, campaign.ending]);

  const sc = getScenarioConfig(campaign.scenarioId);
  const node = campaign.selectedNode;
  const leg = campaign.selectedLegion;
  const enemy = campaign.nodeEnemyLegion;

  const legTotalTroops = leg ? leg.units.reduce((acc, u) => acc + u.count, 0) : 0;
  const isActionBlocked =
    Boolean(campaign.activeEvent) || Boolean(campaign.ending) || Boolean(campaign.clashBanner);
  const showNodeAttackers =
    Boolean(node) &&
    node!.id !== leg?.nodeId &&
    campaign.attackersForSelectedNode.length > 0 &&
    !isActionBlocked;

  return (
    <>
      {/* Top Resource & Turn Bar */}
      <div className="fixed left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-3 whitespace-nowrap rounded border-2 border-[#231f20]/35 bg-[#f2e8d5]/94 px-4 py-2 text-xs shadow-md backdrop-blur-[2px]">
        <div className="flex items-center gap-2 border-r border-[#231f20]/20 pr-3">
          <div className="flex overflow-hidden rounded border border-[#231f20]/30 bg-[#faf4e8]">
            {SCENARIO_ORDER.map((id) => {
              const cfg = getScenarioConfig(id);
              const active = campaign.scenarioId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => campaignActions.switchScenario(id)}
                  className={`cursor-pointer px-2 py-0.5 text-[11px] font-bold transition ${
                    active
                      ? 'bg-[#a62c2b] text-[#f8f2e4]'
                      : 'text-[#231f20]/75 hover:bg-[#e5d4b3]'
                  }`}
                >
                  {cfg.shortName}
                </button>
              );
            })}
          </div>
          <span className="text-sm font-bold tracking-wider text-[#231f20]">
            第 {campaign.turn} 回合
          </span>
        </div>

        <div className="flex items-center gap-4 tabular-nums">
          <span className="flex items-center gap-1">
            <CoinIcon size={15} />
            <strong className="text-[#8a6815]">{campaign.gold}</strong>
            <span className={campaign.netGold >= 0 ? 'text-[#3f7a4d]' : 'text-[#a62c2b]'}>
              ({formatSigned(campaign.netGold)})
            </span>
          </span>
          <span className="flex items-center gap-1">
            <GrainIcon size={15} />
            <strong className="text-[#3f7a4d]">{campaign.grain}</strong>
            <span className={campaign.netGrain >= 0 ? 'text-[#3f7a4d]' : 'text-[#a62c2b]'}>
              ({formatSigned(campaign.netGrain)})
            </span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 border-l border-[#231f20]/20 pl-3">
          {campaign.wuchaoBurned && (
            <span className="rounded bg-[#d94826] px-1.5 py-0.5 text-[10px] font-bold text-[#fff8ee]">
              {sc.badges.burned}
            </span>
          )}
          {campaign.guanduFortified && (
            <span className="rounded bg-[#2b4c7e] px-1.5 py-0.5 text-[10px] font-bold text-[#f8f2e4]">
              {sc.badges.fortified}
            </span>
          )}
          {campaign.yuanYanliangDebuffTurns > 0 && (
            <span className="rounded bg-[#8a6815] px-1.5 py-0.5 text-[10px] font-bold text-[#fff8ee]">
              {sc.vanguardRaid.debuffBadge} {campaign.yuanYanliangDebuffTurns}回
            </span>
          )}
          <button
            type="button"
            onClick={() => setPrologueOpen(true)}
            className="flex cursor-pointer items-center gap-1 whitespace-nowrap rounded border border-[#8a6815]/45 bg-[#fff8e6] px-2.5 py-1 text-[11px] font-semibold text-[#7c5812] transition hover:bg-[#efe0c4]"
          >
            <ScrollIcon size={13} />
            <span>史卷</span>
          </button>
          <button
            type="button"
            onClick={campaignActions.enterSandbox}
            className="cursor-pointer whitespace-nowrap rounded border border-[#2b4c7e]/50 bg-[#faf4e8] px-2.5 py-1 text-[11px] font-semibold text-[#2b4c7e] transition hover:bg-[#2b4c7e] hover:text-[#f8f2e4]"
          >
            千人沙盒
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="cursor-pointer whitespace-nowrap rounded border border-[#231f20]/30 bg-[#faf4e8] px-2.5 py-1 text-[11px] font-semibold text-[#231f20] transition hover:bg-[#e5d4b3]"
          >
            设置
          </button>
          <button
            type="button"
            onClick={() => {
              if (!confirmRestart) {
                setConfirmRestart(true);
                return;
              }
              setConfirmRestart(false);
              campaignActions.restartCampaign();
            }}
            onBlur={() => setConfirmRestart(false)}
            className={`cursor-pointer whitespace-nowrap rounded border px-2.5 py-1 text-[11px] font-semibold transition ${
              confirmRestart
                ? 'border-[#a62c2b] bg-[#a62c2b] text-[#f8f2e4]'
                : 'border-[#a62c2b]/45 bg-[#faf4e8] text-[#a62c2b] hover:bg-[#a62c2b]/10'
            }`}
          >
            {confirmRestart ? '确认重开?' : '重开'}
          </button>
        </div>
      </div>

      {/* Left Army Switcher, Node Inspector & Command Panel */}
      <div className="fixed left-4 top-20 z-20 flex max-h-[calc(100vh-148px)] w-[268px] flex-col gap-2 overflow-y-auto rounded border-2 border-[#231f20]/35 bg-[#f2e8d5]/94 p-3 text-xs shadow-lg backdrop-blur-[2px]">
        {/* Friendly Legion Quick Switcher */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#2b4c7e]">
            <span>我军（{campaign.playerLegions.length}）</span>
          </div>
          {campaign.playerLegions.length === 0 ? (
            <div className="rounded border border-[#231f20]/15 bg-[#faf4e8]/60 px-2 py-1.5 text-[11px] text-[#7b7265]">
              当前无可用军团
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {campaign.playerLegions.map((pl) => {
                const isSelected = leg?.id === pl.id;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => campaignActions.selectLegion(pl.id)}
                    className={`flex cursor-pointer items-center justify-between rounded border px-2 py-1.5 text-left transition ${
                      isSelected
                        ? 'border-[#2b4c7e] bg-[#2b4c7e]/15 text-[#1d3457]'
                        : 'border-[#231f20]/20 bg-[#faf4e8] text-[#231f20] hover:border-[#2b4c7e]/50 hover:bg-[#efe0c4]'
                    }`}
                  >
                    <div>
                      <div className="text-[11px] font-bold">{pl.name}</div>
                      <div className="text-[10px] tabular-nums text-[#5c5347]">
                        {pl.nodeName} · {pl.troops}人
                      </div>
                    </div>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        pl.movesLeft > 0
                          ? 'bg-[#2fb364]/20 text-[#1e6d3d]'
                          : 'bg-[#7b7265]/20 text-[#5c5347]'
                      }`}
                    >
                      {pl.movesLeft > 0 ? '可出击' : '已行动'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {node && (
          <div className="flex flex-col gap-2 border-t border-[#231f20]/20 pt-2.5">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-base font-bold text-[#231f20]">{node.name}</div>
                <div className="text-[11px] text-[#5c5347]">{node.tag}</div>
              </div>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                  node.owner === 0
                    ? 'bg-[#2b4c7e] text-[#f8f2e4]'
                    : node.owner === 1
                      ? 'bg-[#a62c2b] text-[#f8f2e4]'
                      : 'bg-[#7b7265] text-[#f8f2e4]'
                }`}
              >
                {node.owner === 0 ? sc.playerFactionName : node.owner === 1 ? sc.enemyFactionName : '中立'}
              </span>
            </div>

            {node.revealed ? (
              <div className="flex gap-4 tabular-nums text-[11px] text-[#231f20]/85">
                <span className="flex items-center gap-1">
                  <CoinIcon size={13} /> +{node.goldIncome}
                </span>
                <span className="flex items-center gap-1">
                  <GrainIcon size={13} /> +{node.grainIncome}
                </span>
              </div>
            ) : (
              <div className="inline-flex w-fit items-center gap-1 rounded bg-[#7b7265]/15 px-2 py-0.5 text-[10px] text-[#5c5347]">
                <span>☁ 迷雾</span>
              </div>
            )}

            {/* Enemy garrison info (visible only if revealed) */}
            {enemy && node.revealed && (
              <div className="rounded border border-[#a62c2b]/35 bg-[#a62c2b]/10 p-2 text-[11px]">
                <div className="flex items-center justify-between font-bold text-[#a62c2b]">
                  <span>敌军：{enemy.name}</span>
                  <span className="tabular-nums">
                    {enemy.units.reduce((a, u) => a + u.count, 0)} 人
                  </span>
                </div>
                <div className="mt-1 text-[10px] text-[#231f20]/80">
                  编制：{enemy.units.length} 队
                  {enemy.generals.length > 0 &&
                    ` · 武将：${enemy.generals.map((g) => GENERAL_CONFIGS[g as GeneralId]?.name ?? g).join('、')}`}
                  {enemy.sealedTurns > 0 && (
                    <span className="ml-1 rounded bg-[#7b431c] px-1 text-[9px] font-bold text-[#fff8ee]">
                      断道 {enemy.sealedTurns}回
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Sabotage badge */}
            {node.sabotagedTurns > 0 && (
              <div className="rounded border border-[#d94826]/40 bg-[#d94826]/12 px-2 py-1 text-[10px] font-semibold text-[#a62c2b]">
                火袭生效中（剩余 {node.sabotagedTurns} 回合 · 敌军士气 -15）
              </div>
            )}

            {/* Node Building Construction (visual 4-tile icon grid) */}
            {node.owner === 0 && node.revealed && !isActionBlocked && (
              <div className="rounded border border-[#8a6815]/35 bg-[#fff8e6]/80 p-1.5">
                {node.building ? (
                  <div className="flex items-center gap-2 px-1 py-0.5">
                    <BuildingIcon id={node.building} size={22} />
                    <div className="flex flex-col leading-tight">
                      <span className="text-[11px] font-bold text-[#7c5812]">
                        {BUILDING_CONFIGS[node.building].name}
                      </span>
                      <span className="text-[9px] text-[#5c5347]">
                        {BUILDING_CONFIGS[node.building].desc}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-1">
                    {BUILDING_ORDER.map((bId) => {
                      const bCfg = BUILDING_CONFIGS[bId];
                      const canBuild = campaign.gold >= bCfg.costGold;
                      return (
                        <button
                          key={bId}
                          type="button"
                          disabled={!canBuild}
                          title={`${bCfg.name}：${bCfg.desc}（${bCfg.costGold}钱）`}
                          onClick={() => campaignActions.buildStructure(node.id, bId)}
                          className={`flex flex-col items-center gap-0.5 rounded border px-1 py-1 text-[9px] transition ${
                            canBuild
                              ? 'cursor-pointer border-[#8a6815]/40 bg-[#faf4e8] hover:border-[#8a6815] hover:bg-[#efe0c4]'
                              : 'cursor-not-allowed border-[#231f20]/10 bg-[#dfd1b5]/40 opacity-45'
                          }`}
                        >
                          <BuildingIcon id={bId} size={20} />
                          <span className="font-bold leading-none">{BUILDING_SHORT_LABEL[bId]}</span>
                          <span className="tabular-nums text-[8px] text-[#8a6815]">{bCfg.costGold}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Paper Stratagem Cards (visual stamp cards) */}
            {!isActionBlocked && (
              (() => {
                const friendlyAtNode = campaign.playerLegions.find((pl) => pl.nodeId === node.id);
                const applicable = STRATAGEM_ORDER.filter((sid) => {
                  const cfg = STRATAGEM_CONFIGS[sid];
                  if (cfg.targetScope === 'enemy_node') return node.revealed && (node.owner === 1 || Boolean(enemy));
                  if (cfg.targetScope === 'enemy_legion') return node.revealed && Boolean(enemy);
                  return Boolean(friendlyAtNode);
                });
                if (applicable.length === 0) return null;
                return (
                  <div className="rounded border border-[#231f20]/25 bg-[#efe3ca]/75 p-1.5">
                    <div className="mb-1 flex items-center justify-between text-[10px] font-bold text-[#231f20]/80">
                      <span>锦囊</span>
                      {campaign.stratagemUsedThisTurn && (
                        <span className="rounded bg-[#7b7265]/25 px-1 text-[9px] text-[#5c5347]">
                          已用
                        </span>
                      )}
                    </div>
                    <div className="flex gap-1">
                      {applicable.map((sid) => {
                        const cfg = STRATAGEM_CONFIGS[sid];
                        const canCast =
                          !campaign.stratagemUsedThisTurn &&
                          campaign.gold >= cfg.costGold &&
                          campaign.grain >= cfg.costGrain;
                        return (
                          <button
                            key={sid}
                            type="button"
                            disabled={!canCast}
                            title={`${cfg.name}：${cfg.desc}`}
                            onClick={() => campaignActions.useStratagem(sid, node.id)}
                            className={`flex flex-1 flex-col items-center gap-0.5 rounded border px-1.5 py-1.5 text-[10px] transition ${
                              canCast
                                ? 'cursor-pointer border-[#a62c2b]/50 bg-[#faf4e8] hover:border-[#a62c2b] hover:bg-[#a62c2b] hover:text-[#f8f2e4]'
                                : 'cursor-not-allowed border-[#231f20]/10 bg-[#dfd1b5]/40 opacity-45'
                            }`}
                          >
                            <StratagemIcon id={sid} size={20} />
                            <span className="font-bold leading-none">{cfg.name}</span>
                            <span className="flex items-center gap-1 tabular-nums text-[8px] opacity-85">
                              <CoinIcon size={10} />
                              {cfg.costGold}
                              {cfg.costGrain > 0 && (
                                <>
                                  <GrainIcon size={10} />
                                  {cfg.costGrain}
                                </>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()
            )}

            {/* Direct attack / march buttons when inspecting another node */}
            {showNodeAttackers && (
              <div className="flex flex-col gap-1.5 rounded border border-[#a62c2b]/40 bg-[#a62c2b]/8 p-2">
                <div className="text-[10px] font-bold text-[#a62c2b]">主动出击</div>
                {campaign.attackersForSelectedNode.map((opt) => {
                  const isAttack = Boolean(enemy) || node.owner === 1;
                  return (
                    <button
                      key={opt.legionId}
                      type="button"
                      disabled={!opt.canAfford}
                      onClick={() =>
                        campaignActions.orderMoveOrAttack(
                          opt.legionId,
                          node.id,
                          opt.needsForcedMarch
                        )
                      }
                      className={`w-full rounded border px-2 py-1.5 text-left text-[11px] font-bold transition ${
                        !opt.canAfford
                          ? 'cursor-not-allowed border-[#231f20]/15 bg-[#e5d9c3]/50 text-[#231f20]/35'
                          : isAttack
                            ? 'cursor-pointer border-[#a62c2b] bg-[#a62c2b] text-[#f8f2e4] hover:bg-[#8d2423]'
                            : 'cursor-pointer border-[#2e7d4f] bg-[#2e7d4f] text-[#f8f2e4] hover:bg-[#256741]'
                      }`}
                    >
                      {isAttack ? '⚔' : '🚩'} 派「{opt.legionName}」{isAttack ? '进攻' : '进军'}
                      {node.name}
                      {opt.needsForcedMarch && (
                        <span className="ml-1 font-normal opacity-90">（强行军 -30粮）</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Friendly selected legion */}
        {leg && leg.faction === 0 && (
          <div className="flex flex-col gap-2 rounded border border-[#2b4c7e]/35 bg-[#2b4c7e]/8 p-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#2b4c7e]">{leg.name}</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                  leg.inSupply ? 'bg-[#3f7a4d]/20 text-[#2e633a]' : 'bg-[#d94826]/20 text-[#a62c2b]'
                }`}
              >
                {leg.inSupply ? '粮道畅通' : '断粮 -15%/回'}
              </span>
            </div>

            <div className="flex flex-wrap gap-1 text-[10px]">
              {leg.generals.map((gId) => (
                <span
                  key={gId}
                  className="rounded border border-[#d4af37] bg-[#fff6dc] px-1.5 py-0.5 font-semibold text-[#5a4307]"
                >
                  {GENERAL_CONFIGS[gId as GeneralId]?.name ?? gId}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] tabular-nums text-[#231f20]/85">
              <span>总兵力：{legTotalTroops}</span>
              <span>编队：{leg.units.length} / 12</span>
              <span>行动力：{leg.movesLeft > 0 ? '可行动' : '已耗尽'}</span>
            </div>

            {/* Forced March Toggle */}
            <button
              type="button"
              disabled={leg.movesLeft <= 0 || leg.forcedMarchUsed || campaign.grain < 30 || isActionBlocked}
              onClick={campaignActions.toggleForcedMarch}
              className={`rounded border px-2 py-1 text-[11px] font-semibold transition ${
                leg.movesLeft <= 0 || leg.forcedMarchUsed || campaign.grain < 30 || isActionBlocked
                  ? 'cursor-not-allowed border-[#231f20]/15 bg-[#e5d9c3]/50 text-[#231f20]/35'
                  : campaign.forcedMarchArmed
                    ? 'cursor-pointer border-[#d4af37] bg-[#d4af37] text-[#231f20]'
                    : 'cursor-pointer border-[#2b4c7e]/45 bg-[#faf4e8] text-[#2b4c7e] hover:bg-[#e5d4b3]'
              }`}
            >
              {campaign.forcedMarchArmed ? '已开启强行军（2 格目标已展开）' : '强行军（-30 粮，可走 2 格）'}
            </button>

            {/* March / Attack Commands */}
            <div className="border-t border-[#231f20]/15 pt-2">
              <div className="mb-1 text-[10px] font-bold text-[#231f20]/75">出击 / 行军指令</div>
              {leg.movesLeft <= 0 ? (
                <div className="rounded bg-[#7b7265]/15 px-2 py-1 text-center text-[10px] text-[#5c5347]">
                  已行动
                </div>
              ) : campaign.reachableTargets.length === 0 ? (
                <div className="rounded bg-[#7b7265]/15 px-2 py-1 text-center text-[10px] text-[#5c5347]">
                  无可达目标
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  {campaign.reachableTargets.map((t) => {
                    const isEnemyTarget = t.hasEnemy || t.owner === 1;
                    const isNeutral = !isEnemyTarget && t.owner === null;
                    const rightLabel = isEnemyTarget
                      ? t.hasEnemy && t.revealed
                        ? `${t.enemyTroops}敌军`
                        : !t.revealed
                          ? '未知敌情'
                          : '空城可夺'
                      : isNeutral
                        ? '中立'
                        : '己方';
                    const cls = isEnemyTarget
                      ? 'border-[#a62c2b]/60 bg-[#a62c2b]/12 text-[#7d1f1e] hover:bg-[#a62c2b] hover:text-[#f8f2e4]'
                      : isNeutral
                        ? 'border-[#2e7d4f]/50 bg-[#2e7d4f]/10 text-[#1e5c38] hover:bg-[#2e7d4f] hover:text-[#f8f2e4]'
                        : 'border-[#231f20]/25 bg-[#faf4e8] text-[#231f20] hover:border-[#2b4c7e] hover:bg-[#e5d4b3]';
                    const icon = isEnemyTarget ? '⚔' : isNeutral ? '🚩' : '🛡';
                    const verb = isEnemyTarget ? '进攻' : isNeutral ? '占领' : '移防';

                    return (
                      <button
                        key={t.nodeId}
                        type="button"
                        disabled={isActionBlocked}
                        onClick={() =>
                          campaignActions.orderMoveOrAttack(
                            leg.id,
                            t.nodeId,
                            t.isForcedMarchStep
                          )
                        }
                        className={`flex cursor-pointer items-center justify-between rounded border px-2 py-1.5 text-[11px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${cls}`}
                      >
                        <span className="flex items-center gap-1">
                          <span>
                            {icon} {verb} {t.name}
                          </span>
                          {t.isForcedMarchStep && (
                            <span className="rounded bg-[#d4af37]/30 px-1 py-0 text-[9px] font-bold">
                              强行军
                            </span>
                          )}
                        </span>
                        <span className="text-[10px] font-normal tabular-nums opacity-85">
                          {rightLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Recruit panel when node owned & supplied */}
            {node && node.id === leg.nodeId && node.owner === 0 && leg.inSupply && (
              <div className="border-t border-[#231f20]/15 pt-2">
                <div className="mb-1 text-[10px] font-semibold text-[#231f20]/70">征募新军</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {([0, 1, 2, 3] as const).map((ut) => {
                    const uCfg = getUnitConfig(ut);
                    const cost = getRecruitCost(node, ut);
                    const canAfford =
                      campaign.gold >= cost.gold &&
                      campaign.grain >= cost.grain &&
                      leg.units.length < 12;
                    return (
                      <button
                        key={ut}
                        type="button"
                        disabled={!canAfford}
                        onClick={() => campaignActions.recruitUnit(ut)}
                        className={`rounded border px-1.5 py-1 text-[10px] transition ${
                          canAfford
                            ? 'cursor-pointer border-[#231f20]/25 bg-[#faf4e8] hover:border-[#2b4c7e] hover:bg-[#e5d4b3]'
                            : 'cursor-not-allowed border-[#231f20]/10 bg-[#dfd1b5]/40 text-[#231f20]/35'
                        }`}
                      >
                        <div className="font-semibold">{uCfg.name}</div>
                        <div className="tabular-nums opacity-75">
                          {cost.gold}钱/{cost.grain}粮
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom-left Compact Campaign Log Pill */}
      {campaign.lastLog && (
        <div className="pointer-events-none fixed bottom-4 left-4 z-20 max-w-[420px] truncate rounded border border-[#231f20]/25 bg-[#f2e8d5]/88 px-3 py-1.5 text-[11px] font-medium text-[#231f20]/90 shadow-sm backdrop-blur-[2px]">
          {campaign.lastLog}
        </div>
      )}

      {/* Bottom-right Vermilion Seal End-Turn Button */}
      <button
        type="button"
        onClick={campaignActions.endTurn}
        disabled={Boolean(campaign.activeEvent) || Boolean(campaign.ending)}
        className="fixed bottom-5 right-5 z-20 cursor-pointer rounded-md border-2 border-[#d4af37] bg-[#a62c2b] px-6 py-3 text-sm font-bold tracking-[0.2em] text-[#f8f2e4] shadow-xl transition hover:bg-[#8d2423] disabled:cursor-not-allowed disabled:opacity-45"
      >
        结束回合
      </button>

      {/* Wuchao Full-screen Paper Fire Flash */}
      {campaign.fireOverlayActive && (
        <div className="pointer-events-none fixed inset-0 z-40 animate-pulse bg-gradient-to-t from-[#d94826]/45 via-[#f4a236]/20 to-transparent" />
      )}

      {/* Brief 0.72s papercraft swords clash transition before entering battle */}
      {campaign.clashBanner && (
        <div
          onClick={campaignActions.skipClash}
          className="animate-dialog-backdrop fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-[#1c130c]/55 p-4 backdrop-blur-[2px]"
        >
          <div className="animate-clash-pop xuan-dialog-surface flex min-w-[360px] flex-col items-center rounded border-2 border-[#d4af37] px-8 py-5 text-center shadow-[0_24px_48px_rgba(18,10,4,0.55)]">
            <div className="mb-1 text-[11px] font-bold tracking-[0.25em] text-[#7c5c34]">
              {campaign.clashBanner.isPlayerAttacker ? '主动出击 · 决战将启' : '敌军来袭 · 迎敌布阵'}
            </div>
            <div className="flex items-center gap-5">
              <span className="text-lg font-extrabold tracking-widest text-[#2b4c7e]">
                {campaign.clashBanner.playerName}
              </span>
              <ClashSwordsIcon size={54} />
              <span className="text-lg font-extrabold tracking-widest text-[#a62c2b]">
                {campaign.clashBanner.enemyName}
              </span>
            </div>
            <div className="mt-1 text-xl font-extrabold tracking-[0.2em] text-[#231f20]">
              {campaign.clashBanner.title}
            </div>
            <div className="mt-1 text-[10px] text-[#7c5c34]/80">点击立即进入战场</div>
          </div>
        </div>
      )}

      {/* Historical Event Scroll Dialog */}
      {campaign.activeEvent && (
        <StoryEventDialog
          event={campaign.activeEvent}
          onChoose={(choiceId) =>
            campaignActions.resolveEventChoice(campaign.activeEvent!.id, choiceId)
          }
        />
      )}

      {/* On-demand Scenario Prologue Scroll */}
      {prologueOpen && !campaign.activeEvent && !campaign.ending && (() => {
        const prologue = createScenarioPrologue(campaign.scenarioId);
        return (
          <StoryEventDialog
            event={prologue}
            dioramaId={prologue.dioramaId}
            dismissible
            onChoose={() => setPrologueOpen(false)}
            onDismiss={() => setPrologueOpen(false)}
          />
        );
      })()}

      {/* Campaign Ending Scroll */}
      {campaign.ending && (
        <CampaignEndingDialog
          ending={campaign.ending}
          title={campaign.ending === 'victory' ? sc.victoryTitle : sc.defeatTitle}
          desc={
            campaign.ending === 'victory'
              ? sc.victoryDesc(campaign.turn)
              : sc.defeatDesc(campaign.turn)
          }
          turn={campaign.turn}
          scenarioName={sc.name}
          onRestart={campaignActions.restartCampaign}
          onEnterSandbox={campaignActions.enterSandbox}
        />
      )}
    </>
  );
}
