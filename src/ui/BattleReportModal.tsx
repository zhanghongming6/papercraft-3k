import { getScenarioConfig } from '../core/data/scenarios';
import { useGameStore } from '../store/useGameStore';
import { ScrollFrame } from './StoryDialogModal';

export function BattleReportModal() {
  const phase = useGameStore((s) => s.phase);
  const report = useGameStore((s) => s.report);
  const battleOrigin = useGameStore((s) => s.battleOrigin);
  const battleTitle = useGameStore((s) => s.battleTitle);
  const scenarioId = useGameStore((s) => s.campaign.scenarioId);
  const restartBattle = useGameStore((s) => s.actions.restartBattle);
  const returnToCampaign = useGameStore((s) => s.campaignActions.returnToCampaign);

  if (phase !== 'ended' || !report) return null;

  const isWin = report.verdict === '大胜' || report.verdict === '险胜';
  const mins = Math.floor(report.durationSec / 60);
  const secs = report.durationSec % 60;
  const sc = battleOrigin === 'campaign' ? getScenarioConfig(scenarioId) : null;
  const headerText = sc ? `${sc.name} · ${battleTitle}` : '沙盒演武 · 战报卷轴';
  const playerFactionTitle = sc ? `${sc.playerFactionName}军（我方）` : '曹操军（我方）';
  const enemyFactionTitle = sc ? `${sc.enemyArmyShort}（敌方）` : '袁绍军（敌方）';

  return (
    <div className="animate-dialog-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#1a1410]/60 p-4 backdrop-blur-[3px]">
      <ScrollFrame maxWidth="max-w-[650px]">
        <div className="flex flex-col">
          {/* Header with era/battle title & stamped verdict seal */}
          <div className="mb-3 flex items-center justify-between border-b border-[#7c5c34]/30 pb-2.5">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-sm border border-[#8a6815]/30 bg-[#8a6815]/10 px-2 py-0.5 text-[10px] font-bold tracking-[0.2em] text-[#7c5c34]">
                <span>◆</span>
                <span>{headerText}</span>
              </div>
              <div className="mt-1 text-xs tabular-nums text-[#4f4335]">
                历时 {mins} 分 {secs} 秒
              </div>
            </div>
            <div
              className={`animate-seal-stamp rounded-sm border-2 px-4 py-1 text-2xl font-extrabold tracking-[0.2em] shadow-sm ${
                isWin
                  ? 'border-[#a62c2b] bg-[#a62c2b]/10 text-[#a62c2b]'
                  : 'border-[#3a3632] bg-[#3a3632]/10 text-[#2d2925]'
              }`}
            >
              {report.verdict}
            </div>
          </div>

          {/* Faction summary comparison */}
          <div className="mb-3.5 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded border border-[#2b4c7e]/35 bg-[#2b4c7e]/10 p-3">
              <div className="mb-1.5 text-sm font-bold text-[#2b4c7e]">{playerFactionTitle}</div>
              <div className="grid grid-cols-2 gap-y-1 tabular-nums">
                <span>参战总数：{report.player.total}</span>
                <span>剩余可用：{report.player.alive}</span>
                <span>阵亡人数：{report.player.dead}</span>
                <span>溃逃人数：{report.player.routed}</span>
              </div>
            </div>
            <div className="rounded border border-[#a62c2b]/35 bg-[#a62c2b]/10 p-3">
              <div className="mb-1.5 text-sm font-bold text-[#a62c2b]">{enemyFactionTitle}</div>
              <div className="grid grid-cols-2 gap-y-1 tabular-nums">
                <span>参战总数：{report.enemy.total}</span>
                <span>剩余可用：{report.enemy.alive}</span>
                <span>阵亡人数：{report.enemy.dead}</span>
                <span>溃逃人数：{report.enemy.routed}</span>
              </div>
            </div>
          </div>

          {/* Player squad breakdown */}
          <div className="mb-4 max-h-[240px] overflow-y-auto rounded border border-[#7c5c34]/30 bg-[#fbf5e8]/90">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-[#7c5c34]/25 bg-[#e6d5b5] text-[#231f20]">
                <tr>
                  <th className="px-3 py-1.5">部队</th>
                  <th className="px-3 py-1.5 text-right">剩余 / 编制</th>
                  <th className="px-3 py-1.5 text-right">击杀</th>
                  <th className="px-3 py-1.5 text-right">状态 / 徽章</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#231f20]/10 tabular-nums">
                {report.playerSquads.map((sq, idx) => {
                  const isMvp = sq.id === report.mvpSquadId && sq.kills > 0;
                  return (
                    <tr key={sq.id} className={isMvp ? 'bg-[#d4af37]/20' : undefined}>
                      <td className="px-3 py-1.5 font-medium">
                        第 {idx + 1} 队 · {sq.name}
                      </td>
                      <td className="px-3 py-1.5 text-right">
                        {sq.aliveCount} / {sq.maxCount}
                      </td>
                      <td className="px-3 py-1.5 text-right font-semibold text-[#a62c2b]">
                        {sq.kills}
                      </td>
                      <td className="px-3 py-1.5 text-right">
                        {isMvp ? (
                          <span className="inline-block rounded border border-[#d4af37] bg-[#d4af37]/25 px-1.5 py-0.5 text-[10px] font-bold text-[#6e5207]">
                            破阵之星
                          </span>
                        ) : sq.aliveCount === 0 ? (
                          <span className="text-[#231f20]/45">全灭</span>
                        ) : sq.isRouting ? (
                          <span className="text-[#a62c2b]">溃逃</span>
                        ) : (
                          <span className="text-[#3f7a4d]">建制完好</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex justify-center gap-3">
            {battleOrigin === 'campaign' ? (
              <button
                type="button"
                onClick={returnToCampaign}
                className="cursor-pointer rounded border border-[#d4af37] bg-[#a62c2b] px-6 py-2 text-sm font-bold tracking-wider text-[#f8f2e4] shadow-md transition hover:-translate-y-0.5 hover:bg-[#8d2423]"
              >
                返回大地图（写回战损）
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={restartBattle}
                  className="cursor-pointer rounded border border-[#d4af37] bg-[#2b4c7e] px-6 py-2 text-sm font-bold tracking-wider text-[#f8f2e4] shadow-md transition hover:-translate-y-0.5 hover:bg-[#233f69]"
                >
                  再来一局
                </button>
                <button
                  type="button"
                  onClick={returnToCampaign}
                  className="cursor-pointer rounded border border-[#231f20]/35 bg-[#faf4e8] px-5 py-2 text-sm font-bold tracking-wider text-[#231f20] transition hover:bg-[#e5d4b3]"
                >
                  返回大地图
                </button>
              </>
            )}
          </div>
        </div>
      </ScrollFrame>
    </div>
  );
}
