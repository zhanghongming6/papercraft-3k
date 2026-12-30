import { useEffect, useRef, type MutableRefObject, type PointerEvent as ReactPointerEvent } from 'react';
import { BATTLEFIELD_HALF_SIZE, type BattleWorld } from '../core/battle/BattleWorld';
import { getScenarioConfig } from '../core/data/scenarios';
import { FACTION_CAO, UNIT_GENERAL } from '../core/data/units';
import type { SceneManager } from '../render/SceneManager';
import { useGameStore } from '../store/useGameStore';

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(ang) * r;
    const y = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

interface MinimapProps {
  worldRef: MutableRefObject<BattleWorld | null>;
  sceneManagerRef: MutableRefObject<SceneManager | null>;
}

const SIZE = 180;
const WORLD_SPAN = BATTLEFIELD_HALF_SIZE * 2;

function worldToMap(v: number): number {
  return ((v + BATTLEFIELD_HALF_SIZE) / WORLD_SPAN) * SIZE;
}

function mapToWorld(p: number): number {
  return (p / SIZE) * WORLD_SPAN - BATTLEFIELD_HALF_SIZE;
}

export function Minimap({ worldRef, sceneManagerRef }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const frustumBufRef = useRef(new Float32Array(8));
  const battleOrigin = useGameStore((s) => s.battleOrigin);
  const scenarioId = useGameStore((s) => s.campaign.scenarioId);
  const mapCaption =
    battleOrigin === 'campaign' ? `${getScenarioConfig(scenarioId).shortName}战图` : '沙盒战图';

  useEffect(() => {
    const draw = () => {
      if (document.hidden) return;
      const canvas = canvasRef.current;
      const world = worldRef.current;
      const sceneManager = sceneManagerRef.current;
      if (!canvas || !world || !sceneManager) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Xuan paper background
      ctx.fillStyle = '#f2e8d5';
      ctx.fillRect(0, 0, SIZE, SIZE);

      // Subtle layered cardstock flank bands
      ctx.fillStyle = '#e5d4b3';
      const flankL = worldToMap(-52);
      const flankR = worldToMap(52);
      ctx.fillRect(0, 0, flankL, SIZE);
      ctx.fillRect(flankR, 0, SIZE - flankR, SIZE);

      ctx.fillStyle = '#d4be98';
      const ridgeL = worldToMap(-78);
      const ridgeR = worldToMap(78);
      ctx.fillRect(0, 0, ridgeL, SIZE);
      ctx.fillRect(ridgeR, 0, SIZE - ridgeR, SIZE);

      // Subtle ink grid lines
      ctx.strokeStyle = 'rgba(35, 31, 32, 0.08)';
      ctx.lineWidth = 1;
      for (let g = 45; g < SIZE; g += 45) {
        ctx.beginPath();
        ctx.moveTo(g, 0);
        ctx.lineTo(g, SIZE);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, g);
        ctx.lineTo(SIZE, g);
        ctx.stroke();
      }

      // Interactive terrain overlay: river band, bridges, ambush forests, walls, braziers
      const ter = world.terrain;
      if (ter.water) {
        const y0 = worldToMap(ter.water.zMin);
        const y1 = worldToMap(ter.water.zMax);
        ctx.fillStyle = 'rgba(92, 146, 162, 0.72)';
        ctx.fillRect(0, y0, SIZE, y1 - y0);
        ctx.fillStyle = '#8f643c';
        for (let b = 0; b < ter.water.bridges.length; b++) {
          const br = ter.water.bridges[b];
          const x0 = worldToMap(br.x - br.halfW);
          const x1 = worldToMap(br.x + br.halfW);
          ctx.fillRect(x0, y0 - 1, x1 - x0, y1 - y0 + 2);
        }
      }
      if (ter.forests.length > 0) {
        ctx.fillStyle = 'rgba(68, 108, 66, 0.42)';
        for (let f = 0; f < ter.forests.length; f++) {
          const fr = ter.forests[f];
          ctx.beginPath();
          ctx.arc(worldToMap(fr.x), worldToMap(fr.z), (fr.radius / WORLD_SPAN) * SIZE, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (ter.walls.length > 0) {
        ctx.fillStyle = '#5a3b22';
        for (let w = 0; w < ter.walls.length; w++) {
          const wl = ter.walls[w];
          ctx.fillRect(
            worldToMap(wl.xMin),
            worldToMap(wl.zMin),
            worldToMap(wl.xMax) - worldToMap(wl.xMin),
            Math.max(3, worldToMap(wl.zMax) - worldToMap(wl.zMin))
          );
        }
      }
      if (ter.braziers.length > 0) {
        ctx.fillStyle = '#f4a236';
        for (let br = 0; br < ter.braziers.length; br++) {
          ctx.beginPath();
          ctx.arc(worldToMap(ter.braziers[br].x), worldToMap(ter.braziers[br].z), 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Squad markers
      const blinkOn = Math.floor(performance.now() / 220) % 2 === 0;
      for (let i = 0; i < world.squads.length; i++) {
        const sq = world.squads[i];
        if (sq.aliveCount === 0) continue;
        const mx = worldToMap(sq.centerX);
        const my = worldToMap(sq.centerZ);

        if (sq.unitType === UNIT_GENERAL) {
          ctx.fillStyle = '#d4af37';
          ctx.strokeStyle = '#231f20';
          ctx.lineWidth = 0.9;
          drawStar(ctx, mx, my, 5.2, 2.3);
        } else if (sq.isRouting) {
          ctx.fillStyle = blinkOn ? '#ffffff' : '#d4af37';
          ctx.strokeStyle = '#231f20';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = sq.faction === FACTION_CAO ? '#2b4c7e' : '#a62c2b';
          const isSel = world.selectedSquadIds.has(sq.id);
          ctx.beginPath();
          ctx.arc(mx, my, isSel ? 4.0 : 3.2, 0, Math.PI * 2);
          ctx.fill();
          if (isSel) {
            ctx.strokeStyle = '#d4af37';
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
        }
      }

      // Camera frustum white trapezoid
      const buf = frustumBufRef.current;
      sceneManager.getGroundFrustumCorners(buf);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(worldToMap(buf[0]), worldToMap(buf[1]));
      ctx.lineTo(worldToMap(buf[2]), worldToMap(buf[3]));
      ctx.lineTo(worldToMap(buf[4]), worldToMap(buf[5]));
      ctx.lineTo(worldToMap(buf[6]), worldToMap(buf[7]));
      ctx.closePath();
      ctx.stroke();
    };

    draw();
    // 15 Hz canvas refresh (zero React state churn)
    const id = window.setInterval(draw, 66);
    return () => window.clearInterval(id);
  }, [worldRef, sceneManagerRef]);

  const jumpFromPointer = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const sceneManager = sceneManagerRef.current;
    if (!canvas || !sceneManager) return;
    const rect = canvas.getBoundingClientRect();
    const px = Math.max(0, Math.min(SIZE, e.clientX - rect.left));
    const py = Math.max(0, Math.min(SIZE, e.clientY - rect.top));
    sceneManager.jumpTo(mapToWorld(px), mapToWorld(py));
  };

  return (
    <div className="fixed right-3 top-3 overflow-hidden rounded border-2 border-[#231f20]/60 bg-[#f2e8d5] shadow-md">
      <canvas
        ref={canvasRef}
        width={SIZE}
        height={SIZE}
        className="block h-[180px] w-[180px] cursor-crosshair"
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          jumpFromPointer(e);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          jumpFromPointer(e);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
      />
      <div className="pointer-events-none absolute bottom-1 right-1.5 text-[10px] font-semibold tracking-wider text-[#231f20]/55">
        {mapCaption}
      </div>
    </div>
  );
}
