import { useGameStore } from '../store/useGameStore';

export function BattleReportModal() {
  const phase = useGameStore((s) => s.phase);
  const report = useGameStore((s) => s.report);
  const battleOrigin = useGameStore((s) => s.battleOrigin);
  const restartBattle = useGameStore((s) => s.actions.restartBattle);
  const returnToCampaign = useGameStore((s) => s.campaignActions.returnToCampaign);

  if (phase !== 'ended' || !report) return null;

  const isWin = report.verdict === '大胜' || report.verdict === '险胜';
  const mins = Math.floor(report.durationSec / 60);
  const secs = report.durationSec % 60;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#231f20]/55 p-4 backdrop-blur-[2px]">
      <div className="relative flex max-h-[88vh] w-full max-w-[640px] flex-col rounded border-2 border-[#231f20]/65 bg-[#f2e8d5] px-6 py-5 text-[#231f20] shadow-2xl">
        {/* Scroll decorative top/bottom bars */}
        <div className="mb-3 flex items-center justify-between border-b border-[#231f20]/25 pb-3">
          <div>
            <div className="text-xs tracking-[0.25em] text-[#231f20]/65">官渡之战 · 战报卷轴</div>
            <div className="mt-0.5 text-sm text-[#231f20]/80">
              历时 {mins} 分 {secs} 秒
            </div>
          </div>
          <div
            className={`rotate-[-6deg] rounded border-2 px-4 py-1 text-2xl font-extrabold tracking-[0.2em] shadow-sm ${
              isWin
                ? 'border-[#a62c2b] bg-[#a62c2b]/10 text-[#a62c2b]'
                : 'border-[#231f20] bg-[#231f20]/10 text-[#231f20]'
            }`}
          >
            {report.verdict}
          </div>
        </div>

        {/* Faction summary comparison */}
        <div className="mb-4 grid grid-cols-2 gap-3 text-xs">
          <div className="rounded border border-[#2b4c7e]/35 bg-[#2b4c7e]/8 p-3">
            <div className="mb-1.5 text-sm font-bold text-[#2b4c7e]">曹操军（我方）</div>
            <div className="grid grid-cols-2 gap-y-1 tabular-nums">
              <span>参战总数：{report.player.total}</span>
              <span>剩余可用：{report.player.alive}</span>
              <span>阵亡人数：{report.player.dead}</span>
              <span>溃逃人数：{report.player.routed}</span>
            </div>
          </div>
          <div className="rounded border border-[#a62c2b]/35 bg-[#a62c2b]/8 p-3">
            <div className="mb-1.5 text-sm font-bold text-[#a62c2b]">袁绍军（敌方）</div>
            <div className="grid grid-cols-2 gap-y-1 tabular-nums">
              <span>参战总数：{report.enemy.total}</span>
              <span>剩余可用：{report.enemy.alive}</span>
              <span>阵亡人数：{report.enemy.dead}</span>
              <span>溃逃人数：{report.enemy.routed}</span>
            </div>
          </div>
        </div>

        {/* Player squad breakdown */}
        <div className="mb-4 min-h-0 flex-1 overflow-y-auto rounded border border-[#231f20]/20 bg-[#faf4e8]/80">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 border-b border-[#231f20]/20 bg-[#e5d4b3] text-[#231f20]">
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
                  <tr key={sq.id} className={isMvp ? 'bg-[#d4af37]/18' : undefined}>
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
              className="cursor-pointer rounded bg-[#a62c2b] px-6 py-2 text-sm font-semibold tracking-wider text-[#f8f2e4] shadow transition hover:bg-[#8d2423]"
            >
              返回大地图（写回战损）
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={restartBattle}
                className="cursor-pointer rounded bg-[#2b4c7e] px-6 py-2 text-sm font-semibold tracking-wider text-[#f8f2e4] shadow transition hover:bg-[#233f69]"
              >
                再来一局
              </button>
              <button
                type="button"
                onClick={returnToCampaign}
                className="cursor-pointer rounded border border-[#231f20]/35 bg-[#faf4e8] px-5 py-2 text-sm font-semibold tracking-wider text-[#231f20] transition hover:bg-[#e5d4b3]"
              >
                返回大地图
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
