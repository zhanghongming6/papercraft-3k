import * as THREE from 'three';
import { getTerrainHeight, type BattleWorld } from '../core/battle/BattleWorld';
import { isInForest, isInShallowWater } from '../core/battle/BattleTerrain';
import type { BattleEvent } from '../core/battle/GeneralSystem';
import { FACTION_CAO, UNIT_CAVALRY } from '../core/data/units';

const MAX_PARTICLES = 512;
const MAX_RINGS = 24;
const MAX_SQUADS_TRACKED = 64;

function makeVisualRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Zero-GC instanced papercraft combat FX (following game-battle-fx/SKILL.md):
 * - Separate visual PRNG decoupled from simulation.
 * - 2 Draw Calls total (paper confetti/dust/sparks + shockwave rings).
 * - Distance-based dust puffs, directional death confetti, skill/duel shockwaves, fire embers, subtle camera shake.
 */
export class BattleFX {
  private readonly rand = makeVisualRng(90421);
  private readonly particleMesh: THREE.InstancedMesh;
  private readonly ringMesh: THREE.InstancedMesh;

  // Flat SoA particle pool
  private readonly px = new Float32Array(MAX_PARTICLES);
  private readonly py = new Float32Array(MAX_PARTICLES);
  private readonly pz = new Float32Array(MAX_PARTICLES);
  private readonly vx = new Float32Array(MAX_PARTICLES);
  private readonly vy = new Float32Array(MAX_PARTICLES);
  private readonly vz = new Float32Array(MAX_PARTICLES);
  private readonly pAge = new Float32Array(MAX_PARTICLES);
  private readonly pLife = new Float32Array(MAX_PARTICLES);
  private readonly pSize = new Float32Array(MAX_PARTICLES);
  private readonly pRot = new Float32Array(MAX_PARTICLES);
  private readonly pRotSpd = new Float32Array(MAX_PARTICLES);
  private readonly pGrav = new Float32Array(MAX_PARTICLES);
  private readonly pColor = new Uint32Array(MAX_PARTICLES);
  private readonly pActive = new Uint8Array(MAX_PARTICLES);
  private pCursor = 0;

  // Expanding shockwave ring pool
  private readonly rx = new Float32Array(MAX_RINGS);
  private readonly ry = new Float32Array(MAX_RINGS);
  private readonly rz = new Float32Array(MAX_RINGS);
  private readonly rAge = new Float32Array(MAX_RINGS);
  private readonly rLife = new Float32Array(MAX_RINGS);
  private readonly rStart = new Float32Array(MAX_RINGS);
  private readonly rEnd = new Float32Array(MAX_RINGS);
  private readonly rColor = new Uint32Array(MAX_RINGS);
  private readonly rActive = new Uint8Array(MAX_RINGS);
  private rCursor = 0;

  // Distance-based dust emission tracking per squad
  private readonly squadPrevX = new Float32Array(MAX_SQUADS_TRACKED);
  private readonly squadPrevZ = new Float32Array(MAX_SQUADS_TRACKED);
  private readonly squadDistAccum = new Float32Array(MAX_SQUADS_TRACKED);
  private squadsInitialized = false;

  // Scratch math objects (zero allocations per frame)
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();

  private shakeIntensity = 0;
  private shakeX = 0;
  private shakeY = 0;
  private fireEmberTimer = 0;

  constructor(scene: THREE.Scene) {
    // Cut-paper diamond/flake geometry for crisp origami confetti, sparks & dust puffs
    const flakeGeo = new THREE.OctahedronGeometry(0.5, 0);
    flakeGeo.scale(1.0, 0.25, 1.0);
    const flakeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
    });
    this.particleMesh = new THREE.InstancedMesh(flakeGeo, flakeMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.count = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particleMesh.setColorAt(i, this.color.setHex(0xffffff));
    }
    scene.add(this.particleMesh);

    const ringGeo = new THREE.RingGeometry(0.76, 1.0, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.ringMesh = new THREE.InstancedMesh(ringGeo, ringMat, MAX_RINGS);
    this.ringMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.ringMesh.frustumCulled = false;
    this.ringMesh.count = 0;
    for (let i = 0; i < MAX_RINGS; i++) {
      this.ringMesh.setColorAt(i, this.color.setHex(0xd4af37));
    }
    scene.add(this.ringMesh);
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    size: number,
    gravity: number,
    hex: number
  ): void {
    const idx = this.pCursor;
    this.pCursor = (this.pCursor + 1) % MAX_PARTICLES;

    this.pActive[idx] = 1;
    this.px[idx] = x;
    this.py[idx] = y;
    this.pz[idx] = z;
    this.vx[idx] = vx;
    this.vy[idx] = vy;
    this.vz[idx] = vz;
    this.pAge[idx] = 0;
    this.pLife[idx] = life;
    this.pSize[idx] = size;
    this.pRot[idx] = this.rand() * Math.PI * 2;
    this.pRotSpd[idx] = (this.rand() * 2 - 1) * 9.5;
    this.pGrav[idx] = gravity;
    this.pColor[idx] = hex;
  }

  private spawnRing(
    x: number,
    z: number,
    startRadius: number,
    endRadius: number,
    life: number,
    hex: number
  ): void {
    const idx = this.rCursor;
    this.rCursor = (this.rCursor + 1) % MAX_RINGS;

    this.rActive[idx] = 1;
    this.rx[idx] = x;
    this.ry[idx] = getTerrainHeight(x, z) + 0.25;
    this.rz[idx] = z;
    this.rAge[idx] = 0;
    this.rLife[idx] = life;
    this.rStart[idx] = startRadius;
    this.rEnd[idx] = endRadius;
    this.rColor[idx] = hex;
  }

  handleEvent(ev: BattleEvent): void {
    const gy = getTerrainHeight(ev.x, ev.z);
    if (ev.type === 'shield_block') {
      for (let i = 0; i < 6; i++) {
        const a = this.rand() * Math.PI * 2;
        const spd = 2.0 + this.rand() * 4.5;
        this.spawnParticle(
          ev.x,
          gy + 1.0,
          ev.z,
          Math.cos(a) * spd,
          2.2 + this.rand() * 3.0,
          Math.sin(a) * spd,
          0.35 + this.rand() * 0.25,
          0.26 + this.rand() * 0.16,
          12.0,
          i % 2 === 0 ? 0xfff0c2 : 0xd4af37
        );
      }
    } else if (ev.type === 'arrow_volley') {
      for (let i = 0; i < 12; i++) {
        const ox = (this.rand() * 2 - 1) * 4.2;
        const oz = (this.rand() * 2 - 1) * 4.2;
        this.spawnParticle(
          ev.x + ox,
          gy + 0.35,
          ev.z + oz,
          (this.rand() * 2 - 1) * 1.8,
          1.4 + this.rand() * 2.6,
          (this.rand() * 2 - 1) * 1.8,
          0.45 + this.rand() * 0.35,
          0.44 + this.rand() * 0.28,
          2.2,
          i % 3 === 0 ? 0xf4e8ce : 0xe5d4b3
        );
      }
    } else if (ev.type === 'skill_cast') {
      this.spawnRing(ev.x, ev.z, 1.2, 22.0, 0.85, 0xd4af37);
      this.spawnRing(ev.x, ev.z, 0.8, 15.0, 0.65, 0xfff2c2);
      this.spawnRing(ev.x, ev.z, 0.5, 9.0, 0.45, 0x3b67a8);
      for (let i = 0; i < 38; i++) {
        const a = (i / 38) * Math.PI * 2 + (this.rand() - 0.5) * 0.2;
        const spd = 4.5 + this.rand() * 9.5;
        this.spawnParticle(
          ev.x,
          gy + 1.2,
          ev.z,
          Math.cos(a) * spd,
          4.5 + this.rand() * 7.0,
          Math.sin(a) * spd,
          0.75 + this.rand() * 0.55,
          0.44 + this.rand() * 0.32,
          6.8,
          i % 3 === 0 ? 0xfff4d0 : i % 3 === 1 ? 0xd4af37 : 0x3b67a8
        );
      }
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.38);
    } else if (ev.type === 'fire_ignite') {
      this.spawnRing(ev.x, ev.z, 1.5, 20.0, 0.82, 0xd94826);
      this.spawnRing(ev.x, ev.z, 0.9, 13.0, 0.58, 0xf4a236);
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2 + (this.rand() - 0.5) * 0.25;
        const spd = 4.0 + this.rand() * 8.5;
        this.spawnParticle(
          ev.x,
          gy + 1.2,
          ev.z,
          Math.cos(a) * spd,
          5.2 + this.rand() * 7.2,
          Math.sin(a) * spd,
          0.85 + this.rand() * 0.55,
          0.44 + this.rand() * 0.34,
          4.5,
          i % 3 === 0 ? 0xffe49a : i % 3 === 1 ? 0xf4a236 : 0xd94826
        );
      }
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.42);
    } else if (ev.type === 'duel_start' || ev.type === 'duel_clash') {
      this.spawnRing(ev.x, ev.z, 1.0, 10.5, 0.48, 0xd4af37);
      this.spawnRing(ev.x, ev.z, 0.6, 6.2, 0.34, 0xd94826);
      for (let i = 0; i < 28; i++) {
        const a = this.rand() * Math.PI * 2;
        const spd = 5.2 + this.rand() * 11.0;
        this.spawnParticle(
          ev.x,
          gy + 1.8,
          ev.z,
          Math.cos(a) * spd,
          3.4 + this.rand() * 6.2,
          Math.sin(a) * spd,
          0.44 + this.rand() * 0.34,
          0.34 + this.rand() * 0.24,
          12.5,
          i % 3 === 0 ? 0x3b67a8 : i % 3 === 1 ? 0xd94826 : 0xffd56b
        );
      }
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.58);
    } else if (ev.type === 'war_drum') {
      this.spawnRing(ev.x, ev.z, 1.5, 11.0, 0.52, 0xd4af37);
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.16);
    }
  }

  update(world: BattleWorld, dt: number): void {
    // Freeze aging & shake while paused (game-battle-fx lifecycle discipline)
    if (world.paused) {
      this.shakeX = 0;
      this.shakeY = 0;
      return;
    }

    const scaledDt = dt * world.timeScale;

    if (world.phase === 'fighting') {
      // 1. Distance-based dust emission behind marching / charging squads
      const sqCount = Math.min(world.squads.length, MAX_SQUADS_TRACKED);
      for (let i = 0; i < sqCount; i++) {
        const sq = world.squads[i];
        if (!this.squadsInitialized) {
          this.squadPrevX[i] = sq.centerX;
          this.squadPrevZ[i] = sq.centerZ;
          this.squadDistAccum[i] = 0;
          continue;
        }
        if (sq.aliveCount === 0) continue;
        const dx = sq.centerX - this.squadPrevX[i];
        const dz = sq.centerZ - this.squadPrevZ[i];
        this.squadPrevX[i] = sq.centerX;
        this.squadPrevZ[i] = sq.centerZ;
        const step = Math.hypot(dx, dz);
        if (step > 0.01 && step < 12) {
          this.squadDistAccum[i] += step;
          const threshold = sq.unitType === UNIT_CAVALRY ? 1.4 : 3.2;
          if (this.squadDistAccum[i] >= threshold) {
            this.squadDistAccum[i] = 0;
            const spread = Math.max(2.0, sq.width * 0.42);
            const px = sq.centerX + (this.rand() * 2 - 1) * spread;
            const pz = sq.centerZ + (this.rand() * 2 - 1) * 1.4;
            const py = getTerrainHeight(px, pz) + 0.35;
            const inWater = isInShallowWater(world.terrain, sq.centerX, sq.centerZ);
            const inForest = !inWater && isInForest(world.terrain, sq.centerX, sq.centerZ);
            if (inWater) {
              this.spawnParticle(
                px,
                py,
                pz,
                (this.rand() * 2 - 1) * 2.2,
                2.0 + this.rand() * 2.2,
                (this.rand() * 2 - 1) * 2.2,
                0.45 + this.rand() * 0.25,
                0.42 + this.rand() * 0.24,
                7.5,
                this.rand() > 0.4 ? 0xe6f4f7 : 0x8ec5d6
              );
            } else if (inForest) {
              this.spawnParticle(
                px,
                py + 1.4,
                pz,
                (this.rand() * 2 - 1) * 1.4,
                0.6 + this.rand() * 0.9,
                (this.rand() * 2 - 1) * 1.4,
                0.9 + this.rand() * 0.4,
                0.36 + this.rand() * 0.18,
                1.2,
                this.rand() > 0.5 ? 0x5c8559 : 0x7ea676
              );
            } else {
              this.spawnParticle(
                px,
                py,
                pz,
                (this.rand() * 2 - 1) * 1.0,
                0.7 + this.rand() * 1.1,
                (this.rand() * 2 - 1) * 1.0,
                0.65 + this.rand() * 0.45,
                sq.unitType === UNIT_CAVALRY ? 0.72 + this.rand() * 0.35 : 0.48 + this.rand() * 0.25,
                -0.4,
                sq.unitType === UNIT_CAVALRY ? 0xdecbb0 : 0xebe0cc
              );
            }
            if (sq.unitType === UNIT_CAVALRY) {
              this.spawnParticle(
                px + (this.rand() * 2 - 1) * 0.8,
                py + 0.5,
                pz + (this.rand() * 2 - 1) * 0.8,
                -dx * 1.6,
                0.9 + this.rand() * 1.0,
                -dz * 1.6,
                0.42 + this.rand() * 0.24,
                0.38 + this.rand() * 0.18,
                -0.2,
                0xf6ecd8
              );
            }
          }
        }
      }
      this.squadsInitialized = true;

      // 2. Pop directional cut-paper confetti for newly defeated soldiers (capped per frame)
      const store = world.store;
      let deathBursts = 0;
      for (let i = 0; i < store.activeCount && deathBursts < 10; i++) {
        if (store.state[i] === 5 && store.foldAngle[i] > 0.01 && store.foldAngle[i] < 0.14) {
          const sx = store.x[i];
          const sz = store.z[i];
          const sy = getTerrainHeight(sx, sz) + 0.9;
          const fColor = store.faction[i] === FACTION_CAO ? 0x3b67a8 : 0xc23a38;
          for (let k = 0; k < 2; k++) {
            const a = this.rand() * Math.PI * 2;
            const spd = 2.4 + this.rand() * 4.8;
            this.spawnParticle(
              sx,
              sy,
              sz,
              Math.cos(a) * spd,
              2.8 + this.rand() * 3.8,
              Math.sin(a) * spd,
              0.55 + this.rand() * 0.35,
              0.38 + this.rand() * 0.22,
              9.5,
              k === 0 ? fColor : 0xf4e8ce
            );
          }
          deathBursts++;
        }
      }

      // 3. Rising embers from active FireZones (郭嘉火计)
      this.fireEmberTimer += scaledDt;
      if (this.fireEmberTimer >= 0.08) {
        this.fireEmberTimer = 0;
        const fires = world.generalSystem.fireZones;
        for (let i = 0; i < fires.length; i++) {
          const f = fires[i];
          if (!f.active) continue;
          const a = this.rand() * Math.PI * 2;
          const r = Math.sqrt(this.rand()) * f.radius * 0.9;
          const ex = f.x + Math.cos(a) * r;
          const ez = f.z + Math.sin(a) * r;
          this.spawnParticle(
            ex,
            getTerrainHeight(ex, ez) + 0.6,
            ez,
            (this.rand() * 2 - 1) * 1.2,
            3.5 + this.rand() * 3.8,
            (this.rand() * 2 - 1) * 1.2,
            0.8 + this.rand() * 0.5,
            0.34 + this.rand() * 0.24,
            -1.2,
            this.rand() > 0.45 ? 0xf4a236 : 0xd94826
          );
        }
        const braziers = world.terrain.braziers;
        for (let i = 0; i < braziers.length; i++) {
          const b = braziers[i];
          this.spawnParticle(
            b.x + (this.rand() * 2 - 1) * 1.1,
            getTerrainHeight(b.x, b.z) + 2.8,
            b.z + (this.rand() * 2 - 1) * 1.1,
            (this.rand() * 2 - 1) * 0.9,
            3.2 + this.rand() * 3.0,
            (this.rand() * 2 - 1) * 0.9,
            0.85 + this.rand() * 0.45,
            0.3 + this.rand() * 0.2,
            -1.0,
            this.rand() > 0.4 ? 0xffcb5c : 0xd94826
          );
        }
      }
    }

    // Integrate & pack active particles
    let pWrite = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (!this.pActive[i]) continue;
      this.pAge[i] += scaledDt;
      if (this.pAge[i] >= this.pLife[i]) {
        this.pActive[i] = 0;
        continue;
      }
      this.vy[i] -= this.pGrav[i] * scaledDt;
      this.px[i] += this.vx[i] * scaledDt;
      this.py[i] += this.vy[i] * scaledDt;
      this.pz[i] += this.vz[i] * scaledDt;
      this.pRot[i] += this.pRotSpd[i] * scaledDt;

      const t = this.pAge[i] / this.pLife[i];
      const sc = this.pSize[i] * (1 - t * t);
      this.dummy.position.set(this.px[i], Math.max(0.08, this.py[i]), this.pz[i]);
      this.dummy.rotation.set(this.pRot[i] * 0.7, this.pRot[i], this.pRot[i] * 0.4);
      this.dummy.scale.setScalar(Math.max(0.01, sc));
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(pWrite, this.dummy.matrix);
      this.color.setHex(this.pColor[i]);
      this.particleMesh.setColorAt(pWrite, this.color);
      pWrite++;
    }
    this.particleMesh.count = pWrite;
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;

    // Integrate & pack active shockwave rings
    let rWrite = 0;
    for (let i = 0; i < MAX_RINGS; i++) {
      if (!this.rActive[i]) continue;
      this.rAge[i] += scaledDt;
      if (this.rAge[i] >= this.rLife[i]) {
        this.rActive[i] = 0;
        continue;
      }
      const t = this.rAge[i] / this.rLife[i];
      const ease = 1 - Math.pow(1 - t, 3);
      const rad = this.rStart[i] + (this.rEnd[i] - this.rStart[i]) * ease;
      this.dummy.position.set(this.rx[i], this.ry[i], this.rz[i]);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(rad, 1, rad);
      this.dummy.updateMatrix();
      this.ringMesh.setMatrixAt(rWrite, this.dummy.matrix);
      this.color.setHex(this.rColor[i]);
      this.ringMesh.setColorAt(rWrite, this.color);
      rWrite++;
    }
    this.ringMesh.count = rWrite;
    this.ringMesh.instanceMatrix.needsUpdate = true;
    if (this.ringMesh.instanceColor) this.ringMesh.instanceColor.needsUpdate = true;

    // Camera shake decay
    if (this.shakeIntensity > 0.005) {
      this.shakeX = (this.rand() * 2 - 1) * this.shakeIntensity;
      this.shakeY = (this.rand() * 2 - 1) * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-9.0 * dt);
    } else {
      this.shakeIntensity = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }

  getShakeX(): number {
    return this.shakeX;
  }

  getShakeY(): number {
    return this.shakeY;
  }

  reset(): void {
    this.pActive.fill(0);
    this.rActive.fill(0);
    this.particleMesh.count = 0;
    this.ringMesh.count = 0;
    this.squadsInitialized = false;
    this.shakeIntensity = 0;
    this.shakeX = 0;
    this.shakeY = 0;
    this.fireEmberTimer = 0;
  }

  dispose(): void {
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.ringMesh.geometry.dispose();
    (this.ringMesh.material as THREE.Material).dispose();
  }
}
