import { useEffect } from 'react';
import { useGameStore } from '../store/useGameStore';

export function TutorialOverlay() {
  const phase = useGameStore((s) => s.phase);
  const tutorial = useGameStore((s) => s.tutorial);
  const dismissTutorial = useGameStore((s) => s.dismissTutorial);

  useEffect(() => {
    if (!tutorial.completedBanner) return;
    const id = window.setTimeout(() => {
      dismissTutorial();
    }, 2500);
    return () => window.clearTimeout(id);
  }, [tutorial.completedBanner, dismissTutorial]);

  if (tutorial.dismissed) return null;

  const steps = [
    { done: tutorial.step1, text: '① 左键点击或框选一支己方步兵方阵' },
    { done: tutorial.step2, text: '② 右键按住拖动地面，拉宽阵型并下达移动指令' },
    { done: tutorial.step3, text: '③ 按空格键暂停，选中骑兵并右键点击敌军发起包抄' },
  ];

  const activeIdx = steps.findIndex((s) => !s.done);

  return (
    <div
      className={`pointer-events-auto fixed left-1/2 z-20 flex max-w-[calc(100vw-380px)] -translate-x-1/2 items-center gap-2.5 rounded border border-[#231f20]/25 bg-[#f2e8d5]/88 px-3 py-1.5 text-[11px] shadow-sm backdrop-blur-[2px] ${
        phase === 'deploy' ? 'top-[184px]' : 'top-[128px]'
      }`}
    >
      {tutorial.completedBanner ? (
        <span className="font-bold tracking-wider text-[#3f7a4d]">
          已掌握军阵要领，可挥师破敌！
        </span>
      ) : (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
          {steps.map((st, idx) => (
            <span
              key={idx}
              className={
                st.done
                  ? 'text-[#3f7a4d] line-through opacity-75'
                  : idx === activeIdx
                    ? 'font-semibold text-[#2b4c7e]'
                    : 'text-[#231f20]/55'
              }
            >
              {st.done ? `✓ ${st.text.slice(2)}` : st.text}
            </span>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={dismissTutorial}
        title="关闭引导"
        className="ml-1 cursor-pointer rounded px-1.5 text-sm leading-none text-[#231f20]/55 hover:bg-[#231f20]/10 hover:text-[#231f20]"
      >
        ×
      </button>
    </div>
  );
}
