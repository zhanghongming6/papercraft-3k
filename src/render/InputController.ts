import * as THREE from 'three';
import { DEPLOY_MIN_Z, getTerrainHeight, type BattleWorld } from '../core/battle/BattleWorld';
import { MAX_SOLDIERS } from '../core/battle/SoldierStore';
import { computePreviewSlots, issueAttackOrder, issueMoveOrder } from '../core/battle/SquadSystem';
import {
  FACTION_CAO,
  FACTION_YUAN,
  UNIT_CAVALRY,
  UNIT_SHIELD,
  UNIT_SPEAR,
  type UnitType,
} from '../core/data/units';
import type { BattleRenderer } from './BattleRenderer';
import type { CameraInputState, SceneManager } from './SceneManager';

export interface MarqueeRect {
  active: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

export type TutorialAction = 'select_infantry' | 'drag_formation' | 'paused_cavalry_flank';

export interface InputCallbacks {
  onMarqueeChange: (rect: MarqueeRect) => void;
  onSelectionChange: (count: number) => void;
  onTogglePause: () => void;
  onSelectAll?: () => void;
  onOrderCharge?: () => void;
  onSelectUnitType?: (unitType: UnitType, additive: boolean) => void;
  onHoldPosition?: () => void;
  onRotateSelected?: (deltaRad: number) => void;
  onUserGesture?: () => void;
  onOrderIssued?: () => void;
  onTutorialAction?: (action: TutorialAction) => void;
}

const CLICK_DRAG_PX = 6;
const MAX_SELECTED_SQUADS = 64;

export class InputController {
  private readonly canvas: HTMLCanvasElement;
  private readonly sceneManager: SceneManager;
  private readonly battleRenderer: BattleRenderer;
  private readonly world: BattleWorld;
  private readonly callbacks: InputCallbacks;

  private readonly keys = new Set<string>();
  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly hitPoint = new THREE.Vector3();
  private readonly projVec = new THREE.Vector3();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  // Pre-allocated preview & selection buffers (zero per-move allocations)
  private readonly previewSlotsXZ = new Float32Array(MAX_SOLDIERS * 2);
  private readonly previewCentersXZ = new Float32Array(MAX_SELECTED_SQUADS * 2);
  private readonly previewFacings = new Float32Array(MAX_SELECTED_SQUADS);
  private readonly selectedIdsBuf: number[] = [];

  private enabled = true;
  private leftDragging = false;
  private leftStartX = 0;
  private leftStartY = 0;
  private shiftDownOnPress = false;

  private rightDragging = false;
  private rightStartWorldX = 0;
  private rightStartWorldZ = 0;
  private lastRightWorldX = 0;
  private lastRightWorldZ = 0;

  constructor(
    sceneManager: SceneManager,
    battleRenderer: BattleRenderer,
    world: BattleWorld,
    callbacks: InputCallbacks
  ) {
    this.canvas = sceneManager.renderer.domElement;
    this.sceneManager = sceneManager;
    this.battleRenderer = battleRenderer;
    this.world = world;
    this.callbacks = callbacks;

    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.leftDragging = false;
      this.rightDragging = false;
      this.keys.clear();
    }
  }

  sampleCameraInput(out: CameraInputState): void {
    let f = 0;
    let r = 0;
    let rot = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) f += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) f -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) r += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) r -= 1;
    if (this.keys.has('KeyQ')) rot -= 1;
    if (this.keys.has('KeyE')) rot += 1;
    out.forward = f;
    out.right = r;
    out.rotate = rot;
  }

  private raycastGround(clientX: number, clientY: number): boolean {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.sceneManager.camera);
    const hits = this.raycaster.intersectObject(this.sceneManager.terrainMesh, false);
    if (hits.length > 0) {
      this.hitPoint.copy(hits[0].point);
      return true;
    }
    return this.raycaster.ray.intersectPlane(this.groundPlane, this.hitPoint) !== null;
  }

  private syncSelectedIdsBuffer(): void {
    this.selectedIdsBuf.length = 0;
    this.world.selectedSquadIds.forEach((id) => {
      if (this.selectedIdsBuf.length < MAX_SELECTED_SQUADS) {
        this.selectedIdsBuf.push(id);
      }
    });
  }

  private readonly onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private readonly onWheel = (e: WheelEvent): void => {
    if (!this.enabled) return;
    e.preventDefault();
    this.sceneManager.zoom(e.deltaY);
  };

  private hideFormationPreview(): void {
    this.battleRenderer.setFormationPreview(
      false,
      0,
      this.previewSlotsXZ,
      0,
      this.previewCentersXZ,
      this.previewFacings
    );
  }

  private updateRightDragPreview(endX: number, endZ: number, altKey: boolean): void {
    this.syncSelectedIdsBuffer();
    const isDeploy = this.world.phase === 'deploy';
    const minZ = isDeploy ? DEPLOY_MIN_Z : undefined;
    const clampedStartZ = minZ !== undefined ? Math.max(minZ, this.rightStartWorldZ) : this.rightStartWorldZ;
    const clampedEndZ = minZ !== undefined ? Math.max(minZ, endZ) : endZ;
    const res = computePreviewSlots(
      this.selectedIdsBuf,
      this.world.squads,
      this.rightStartWorldX,
      clampedStartZ,
      endX,
      clampedEndZ,
      this.previewSlotsXZ,
      this.previewCentersXZ,
      this.previewFacings,
      minZ,
      isDeploy && !altKey
    );
    this.battleRenderer.setFormationPreview(
      true,
      res.slotCount,
      this.previewSlotsXZ,
      res.squadCount,
      this.previewCentersXZ,
      this.previewFacings
    );
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    this.callbacks.onUserGesture?.();
    if (!this.enabled) return;
    if ((e.code === 'Escape' || e.key === 'Escape') && this.rightDragging) {
      e.preventDefault();
      this.rightDragging = false;
      this.hideFormationPreview();
      return;
    }
    if (this.rightDragging && (e.key === 'Alt' || e.code === 'AltLeft' || e.code === 'AltRight')) {
      this.updateRightDragPreview(this.lastRightWorldX, this.lastRightWorldZ, true);
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) {
        this.callbacks.onTogglePause();
      }
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyA') {
      e.preventDefault();
      if (!e.repeat) {
        this.callbacks.onSelectAll?.();
      }
      return;
    }
    if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (!e.repeat) {
        this.callbacks.onOrderCharge?.();
      }
      return;
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      const unitMap: Record<string, UnitType> = {
        Digit1: 0,
        Digit2: 1,
        Digit3: 2,
        Digit4: 3,
        Digit5: 4,
      };
      if (e.code in unitMap) {
        e.preventDefault();
        if (!e.repeat) {
          this.callbacks.onSelectUnitType?.(unitMap[e.code], e.shiftKey);
        }
        return;
      }
      if (e.code === 'KeyH') {
        e.preventDefault();
        if (!e.repeat) {
          this.callbacks.onHoldPosition?.();
        }
        return;
      }
      if (e.code === 'KeyR') {
        e.preventDefault();
        if (!e.repeat) {
          this.callbacks.onRotateSelected?.(e.shiftKey ? Math.PI / 4 : -Math.PI / 4);
        }
        return;
      }
    }
    this.keys.add(e.code);
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (this.rightDragging && (e.key === 'Alt' || e.code === 'AltLeft' || e.code === 'AltRight')) {
      this.updateRightDragPreview(this.lastRightWorldX, this.lastRightWorldZ, false);
    }
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    this.callbacks.onUserGesture?.();
    if (!this.enabled) return;
    if (e.button === 0) {
      this.leftDragging = true;
      this.leftStartX = e.clientX;
      this.leftStartY = e.clientY;
      this.shiftDownOnPress = e.shiftKey;
    } else if (e.button === 2) {
      if (this.world.selectedSquadIds.size === 0) return;
      if (this.raycastGround(e.clientX, e.clientY)) {
        this.rightDragging = true;
        this.rightStartWorldX = this.hitPoint.x;
        this.rightStartWorldZ = this.hitPoint.z;
        this.lastRightWorldX = this.hitPoint.x;
        this.lastRightWorldZ = this.hitPoint.z;
        this.updateRightDragPreview(this.hitPoint.x, this.hitPoint.z, e.altKey);
      }
    }
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (this.leftDragging) {
      const dx = e.clientX - this.leftStartX;
      const dy = e.clientY - this.leftStartY;
      if (Math.hypot(dx, dy) >= CLICK_DRAG_PX) {
        this.callbacks.onMarqueeChange({
          active: true,
          x: Math.min(this.leftStartX, e.clientX),
          y: Math.min(this.leftStartY, e.clientY),
          width: Math.abs(dx),
          height: Math.abs(dy),
        });
      }
    }

    if (this.rightDragging) {
      if (this.raycastGround(e.clientX, e.clientY)) {
        this.lastRightWorldX = this.hitPoint.x;
        this.lastRightWorldZ = this.hitPoint.z;
        this.updateRightDragPreview(this.hitPoint.x, this.hitPoint.z, e.altKey);
      }
    }
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (e.button === 0 && this.leftDragging) {
      this.leftDragging = false;
      this.callbacks.onMarqueeChange({ active: false, x: 0, y: 0, width: 0, height: 0 });
      const dist = Math.hypot(e.clientX - this.leftStartX, e.clientY - this.leftStartY);
      if (dist < CLICK_DRAG_PX) {
        this.handleSingleSelect(e.clientX, e.clientY, this.shiftDownOnPress);
      } else {
        this.handleMarqueeSelect(this.leftStartX, this.leftStartY, e.clientX, e.clientY, this.shiftDownOnPress);
      }
    }

    if (e.button === 2 && this.rightDragging) {
      this.rightDragging = false;
      this.hideFormationPreview();
      if (this.raycastGround(e.clientX, e.clientY)) {
        this.syncSelectedIdsBuffer();
        const dragDist = Math.hypot(
          this.hitPoint.x - this.rightStartWorldX,
          this.hitPoint.z - this.rightStartWorldZ
        );

        // Simple right-click on an enemy squad during fighting issues an attack order.
        if (dragDist < 2.5 && this.world.phase === 'fighting') {
          let hitEnemy = -1;
          let bestDist = Infinity;
          for (let i = 0; i < this.world.squads.length; i++) {
            const sq = this.world.squads[i];
            if (sq.faction !== FACTION_YUAN || sq.aliveCount === 0) continue;
            const d = Math.hypot(this.hitPoint.x - sq.centerX, this.hitPoint.z - sq.centerZ);
            const hitRad = Math.max(sq.width, sq.depth) * 0.55 + 3.0;
            if (d <= hitRad && d < bestDist) {
              bestDist = d;
              hitEnemy = sq.id;
            }
          }
          if (hitEnemy >= 0) {
            issueAttackOrder(this.selectedIdsBuf, hitEnemy, this.world.squads, this.world.store);
            const tgt = this.world.squads[hitEnemy];
            this.battleRenderer.triggerMoveStamp(tgt.centerX, tgt.centerZ);
            this.callbacks.onOrderIssued?.();
            if (this.world.paused && this.hasCavalrySelected()) {
              this.callbacks.onTutorialAction?.('paused_cavalry_flank');
            }
            return;
          }
        }

        const isDeploy = this.world.phase === 'deploy';
        const minZ = isDeploy ? DEPLOY_MIN_Z : undefined;
        const clampedStartZ = minZ !== undefined ? Math.max(minZ, this.rightStartWorldZ) : this.rightStartWorldZ;
        const clampedEndZ = minZ !== undefined ? Math.max(minZ, this.hitPoint.z) : this.hitPoint.z;

        const isDrag = issueMoveOrder(
          this.selectedIdsBuf,
          this.world.squads,
          this.world.store,
          this.rightStartWorldX,
          clampedStartZ,
          this.hitPoint.x,
          clampedEndZ,
          { minZ, snapImmediate: isDeploy, preferNorthFacing: isDeploy && !e.altKey }
        );
        if (isDeploy) {
          this.battleRenderer.markDirty();
        }
        const mx = (this.rightStartWorldX + this.hitPoint.x) * 0.5;
        const mz = (clampedStartZ + clampedEndZ) * 0.5;
        this.battleRenderer.triggerMoveStamp(mx, mz);
        this.callbacks.onOrderIssued?.();
        if (isDrag) {
          this.callbacks.onTutorialAction?.('drag_formation');
        }
      }
    }
  };

  private handleSingleSelect(clientX: number, clientY: number, additive: boolean): void {
    const rect = this.canvas.getBoundingClientRect();
    let bestId = -1;
    let bestDist = Infinity;

    if (this.raycastGround(clientX, clientY)) {
      const gx = this.hitPoint.x;
      const gz = this.hitPoint.z;
      for (let i = 0; i < this.world.squads.length; i++) {
        const sq = this.world.squads[i];
        if (sq.faction !== FACTION_CAO || sq.aliveCount === 0) continue;
        const dx = gx - sq.centerX;
        const dz = gz - sq.centerZ;
        const hitRadius = Math.max(sq.width, sq.depth) * 0.55 + 2.5;
        const d = Math.hypot(dx, dz);
        if (d <= hitRadius && d < bestDist) {
          bestDist = d;
          bestId = sq.id;
        }
      }
    }

    if (bestId === -1) {
      // Fallback: nearest projected squad banner/center within 44px screen distance
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      for (let i = 0; i < this.world.squads.length; i++) {
        const sq = this.world.squads[i];
        if (sq.faction !== FACTION_CAO || sq.aliveCount === 0) continue;
        this.projVec.set(sq.centerX, getTerrainHeight(sq.centerX, sq.centerZ) + 2.0, sq.centerZ);
        this.projVec.project(this.sceneManager.camera);
        if (this.projVec.z > 1) continue;
        const px = (this.projVec.x * 0.5 + 0.5) * rect.width;
        const py = (-this.projVec.y * 0.5 + 0.5) * rect.height;
        const d = Math.hypot(px - sx, py - sy);
        if (d < 44 && d < bestDist) {
          bestDist = d;
          bestId = sq.id;
        }
      }
    }

    if (bestId >= 0) {
      this.world.selectSquads([bestId], additive);
    } else if (!additive) {
      this.world.selectSquads([], false);
    }
    this.callbacks.onSelectionChange(this.world.selectedSquadIds.size);
    this.checkInfantryTutorial();
  }

  private handleMarqueeSelect(x0: number, y0: number, x1: number, y1: number, additive: boolean): void {
    const rect = this.canvas.getBoundingClientRect();
    const minX = Math.min(x0, x1) - rect.left;
    const maxX = Math.max(x0, x1) - rect.left;
    const minY = Math.min(y0, y1) - rect.top;
    const maxY = Math.max(y0, y1) - rect.top;

    const picked: number[] = [];
    const store = this.world.store;

    for (let i = 0; i < this.world.squads.length; i++) {
      const sq = this.world.squads[i];
      if (sq.faction !== FACTION_CAO || sq.aliveCount === 0) continue;

      let matched = false;
      // Check center first, then sample every 8th soldier so edge marquee catches wide lines cleanly.
      this.projVec.set(sq.centerX, getTerrainHeight(sq.centerX, sq.centerZ) + 1.0, sq.centerZ);
      this.projVec.project(this.sceneManager.camera);
      if (this.projVec.z <= 1) {
        const px = (this.projVec.x * 0.5 + 0.5) * rect.width;
        const py = (-this.projVec.y * 0.5 + 0.5) * rect.height;
        if (px >= minX && px <= maxX && py >= minY && py <= maxY) {
          matched = true;
        }
      }

      if (!matched) {
        const end = sq.startIdx + sq.count;
        for (let s = sq.startIdx; s < end; s += 8) {
          const sx = store.x[s];
          const sz = store.z[s];
          this.projVec.set(sx, getTerrainHeight(sx, sz) + 0.8, sz);
          this.projVec.project(this.sceneManager.camera);
          if (this.projVec.z > 1) continue;
          const px = (this.projVec.x * 0.5 + 0.5) * rect.width;
          const py = (-this.projVec.y * 0.5 + 0.5) * rect.height;
          if (px >= minX && px <= maxX && py >= minY && py <= maxY) {
            matched = true;
            break;
          }
        }
      }

      if (matched) picked.push(sq.id);
    }

    this.world.selectSquads(picked, additive);
    this.callbacks.onSelectionChange(this.world.selectedSquadIds.size);
    this.checkInfantryTutorial();
  }

  private checkInfantryTutorial(): void {
    let found = false;
    this.world.selectedSquadIds.forEach((id) => {
      const sq = this.world.squads[id];
      if (sq && (sq.unitType === UNIT_SHIELD || sq.unitType === UNIT_SPEAR)) {
        found = true;
      }
    });
    if (found) this.callbacks.onTutorialAction?.('select_infantry');
  }

  private hasCavalrySelected(): boolean {
    let found = false;
    this.world.selectedSquadIds.forEach((id) => {
      const sq = this.world.squads[id];
      if (sq && sq.unitType === UNIT_CAVALRY) found = true;
    });
    return found;
  }

  dispose(): void {
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    this.canvas.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
  }
}
