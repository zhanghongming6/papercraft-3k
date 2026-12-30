import * as THREE from 'three';
import { DEPLOY_MIN_Z, getTerrainHeight, type BattleWorld } from '../core/battle/BattleWorld';
import { MAX_ARROWS } from '../core/battle/CombatSystem';
import { MAX_FIRE_ZONES } from '../core/battle/GeneralSystem';
import { MAX_SOLDIERS } from '../core/battle/SoldierStore';
import { FACTION_CAO, UNIT_GENERAL, type UnitType } from '../core/data/units';
import {
  PAPER_PALETTE,
  createPapercraftSoldierMaterials,
  type PaperTextureSet,
  type SoldierShaderUniforms,
} from './PaperMaterials';

interface PartBuilder {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  tintMasks: number[];
}

const tmpColor = new THREE.Color();

function createPartBuilder(): PartBuilder {
  return { positions: [], normals: [], uvs: [], colors: [], tintMasks: [] };
}

function appendGeometryPart(
  builder: PartBuilder,
  geo: THREE.BufferGeometry,
  hexColor: number,
  tintMask: number
): void {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  nonIdx.computeVertexNormals();

  const pos = nonIdx.attributes.position;
  const norm = nonIdx.attributes.normal;
  const uv = nonIdx.attributes.uv;
  tmpColor.setHex(hexColor);

  for (let i = 0; i < pos.count; i++) {
    builder.positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
    builder.normals.push(norm.getX(i), norm.getY(i), norm.getZ(i));
    builder.uvs.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    builder.colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    builder.tintMasks.push(tintMask);
  }

  if (nonIdx !== geo) nonIdx.dispose();
  geo.dispose();
}

function finalizeGeometry(builder: PartBuilder): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(builder.positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(builder.normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(builder.uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(builder.colors, 3));
  geo.setAttribute('aTintMask', new THREE.Float32BufferAttribute(builder.tintMasks, 1));
  return geo;
}

function addStandBase(b: PartBuilder, radius = 0.36): void {
  const base = new THREE.CylinderGeometry(radius, radius * 1.06, 0.08, 6);
  base.translate(0, 0.04, 0);
  appendGeometryPart(b, base, PAPER_PALETTE.parchmentCard, 0.0);
}

/**
 * 0 = Shield Infantry: cardstock base, folded tunic, prominent front tower shield (+Z) with gold rim, helmet & short blade.
 */
function buildShieldSoldierGeometry(): THREE.BufferGeometry {
  const b = createPartBuilder();
  addStandBase(b, 0.36);

  const body = new THREE.ConeGeometry(0.32, 1.02, 4);
  body.rotateY(Math.PI / 4);
  body.translate(0, 0.56, 0);
  appendGeometryPart(b, body, 0xffffff, 1.0);

  const head = new THREE.BoxGeometry(0.24, 0.24, 0.24);
  head.translate(0, 1.18, 0);
  appendGeometryPart(b, head, 0xf3dfc1, 0.0);

  const helm = new THREE.ConeGeometry(0.23, 0.22, 4);
  helm.rotateY(Math.PI / 4);
  helm.translate(0, 1.36, 0);
  appendGeometryPart(b, helm, 0xffffff, 1.0);

  // Prominent curved-feel tower shield facing +Z
  const shield = new THREE.BoxGeometry(0.56, 0.88, 0.08);
  shield.translate(0, 0.62, 0.28);
  appendGeometryPart(b, shield, 0xffffff, 1.0);

  const shieldRim = new THREE.BoxGeometry(0.6, 0.1, 0.095);
  shieldRim.translate(0, 1.02, 0.28);
  appendGeometryPart(b, shieldRim, PAPER_PALETTE.caoTrim, 0.0);

  const boss = new THREE.BoxGeometry(0.16, 0.16, 0.12);
  boss.translate(0, 0.64, 0.29);
  appendGeometryPart(b, boss, PAPER_PALETTE.caoTrim, 0.0);

  return finalizeGeometry(b);
}

/**
 * 1 = Spear Infantry: folded tunic, conical hat, tall forward-angled spear (+Z).
 */
function buildSpearSoldierGeometry(): THREE.BufferGeometry {
  const b = createPartBuilder();
  addStandBase(b, 0.35);

  const body = new THREE.ConeGeometry(0.29, 1.04, 4);
  body.rotateY(Math.PI / 4);
  body.translate(0, 0.56, 0);
  appendGeometryPart(b, body, 0xffffff, 1.0);

  const head = new THREE.BoxGeometry(0.23, 0.23, 0.23);
  head.translate(0, 1.18, 0);
  appendGeometryPart(b, head, 0xf3dfc1, 0.0);

  const hat = new THREE.ConeGeometry(0.32, 0.18, 6);
  hat.translate(0, 1.35, 0);
  appendGeometryPart(b, hat, 0xffffff, 1.0);

  // Long paper spear angled forward toward +Z
  const shaft = new THREE.BoxGeometry(0.055, 2.35, 0.055);
  shaft.rotateX(0.38);
  shaft.translate(0.22, 1.32, 0.42);
  appendGeometryPart(b, shaft, PAPER_PALETTE.wood, 0.0);

  const tip = new THREE.ConeGeometry(0.09, 0.34, 4);
  tip.rotateX(0.38);
  tip.translate(0.22, 2.48, 0.88);
  appendGeometryPart(b, tip, PAPER_PALETTE.steel, 0.0);

  return finalizeGeometry(b);
}

/**
 * 2 = Cavalry: origami horse facing +Z + faction-tinted rider with lance & gold crest.
 */
function buildCavalryGeometry(): THREE.BufferGeometry {
  const b = createPartBuilder();

  const base = new THREE.BoxGeometry(0.76, 0.09, 1.56);
  base.translate(0, 0.045, 0);
  appendGeometryPart(b, base, PAPER_PALETTE.parchmentCard, 0.0);

  // Folded horse legs block
  const legsF = new THREE.BoxGeometry(0.46, 0.58, 0.22);
  legsF.translate(0, 0.36, 0.44);
  appendGeometryPart(b, legsF, PAPER_PALETTE.horseDark, 0.0);
  const legsB = new THREE.BoxGeometry(0.46, 0.58, 0.22);
  legsB.translate(0, 0.36, -0.44);
  appendGeometryPart(b, legsB, PAPER_PALETTE.horseDark, 0.0);

  // Origami horse torso
  const torso = new THREE.BoxGeometry(0.56, 0.52, 1.24);
  torso.translate(0, 0.82, 0);
  appendGeometryPart(b, torso, PAPER_PALETTE.horseBrown, 0.0);

  // Caparison (faction blanket across horse flanks)
  const cloth = new THREE.BoxGeometry(0.6, 0.36, 0.66);
  cloth.translate(0, 0.84, -0.02);
  appendGeometryPart(b, cloth, 0xffffff, 1.0);

  // Horse neck & head
  const neck = new THREE.BoxGeometry(0.26, 0.62, 0.3);
  neck.rotateX(0.45);
  neck.translate(0, 1.18, 0.62);
  appendGeometryPart(b, neck, PAPER_PALETTE.horseBrown, 0.0);

  const snout = new THREE.BoxGeometry(0.22, 0.22, 0.44);
  snout.rotateX(0.25);
  snout.translate(0, 1.38, 0.88);
  appendGeometryPart(b, snout, PAPER_PALETTE.horseDark, 0.0);

  // Rider
  const riderBody = new THREE.ConeGeometry(0.28, 0.86, 4);
  riderBody.rotateY(Math.PI / 4);
  riderBody.translate(0, 1.48, -0.04);
  appendGeometryPart(b, riderBody, 0xffffff, 1.0);

  const riderHead = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  riderHead.translate(0, 1.98, -0.04);
  appendGeometryPart(b, riderHead, 0xf3dfc1, 0.0);

  const crest = new THREE.ConeGeometry(0.18, 0.28, 4);
  crest.translate(0, 2.22, -0.04);
  appendGeometryPart(b, crest, PAPER_PALETTE.caoTrim, 0.0);

  // Long cavalry lance angled forward
  const lance = new THREE.BoxGeometry(0.055, 2.75, 0.055);
  lance.rotateX(0.88);
  lance.translate(0.32, 1.88, 0.72);
  appendGeometryPart(b, lance, PAPER_PALETTE.wood, 0.0);

  const lanceTip = new THREE.ConeGeometry(0.09, 0.36, 4);
  lanceTip.rotateX(0.88);
  lanceTip.translate(0.32, 2.78, 1.82);
  appendGeometryPart(b, lanceTip, PAPER_PALETTE.steel, 0.0);

  return finalizeGeometry(b);
}

/**
 * 3 = Archer: slimmer folded body, back quiver, curved paper bow facing +Z.
 */
function buildArcherGeometry(): THREE.BufferGeometry {
  const b = createPartBuilder();
  addStandBase(b, 0.33);

  const body = new THREE.ConeGeometry(0.26, 0.96, 4);
  body.rotateY(Math.PI / 4);
  body.translate(0, 0.54, 0);
  appendGeometryPart(b, body, 0xffffff, 1.0);

  const head = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  head.translate(0, 1.12, 0);
  appendGeometryPart(b, head, 0xf3dfc1, 0.0);

  const cap = new THREE.BoxGeometry(0.25, 0.12, 0.25);
  cap.translate(0, 1.26, 0);
  appendGeometryPart(b, cap, 0xffffff, 1.0);

  // Quiver on back
  const quiver = new THREE.BoxGeometry(0.14, 0.42, 0.1);
  quiver.rotateZ(0.28);
  quiver.translate(-0.08, 0.88, -0.2);
  appendGeometryPart(b, quiver, PAPER_PALETTE.wood, 0.0);

  // Stylized origami bow held forward
  const bowTop = new THREE.BoxGeometry(0.05, 0.48, 0.07);
  bowTop.rotateX(-0.32);
  bowTop.translate(0.14, 1.04, 0.36);
  appendGeometryPart(b, bowTop, PAPER_PALETTE.caoTrim, 0.0);

  const bowBot = new THREE.BoxGeometry(0.05, 0.48, 0.07);
  bowBot.rotateX(0.32);
  bowBot.translate(0.14, 0.64, 0.36);
  appendGeometryPart(b, bowBot, PAPER_PALETTE.caoTrim, 0.0);

  return finalizeGeometry(b);
}

function buildBannerGeometry(): THREE.BufferGeometry {
  const b = createPartBuilder();
  const pole = new THREE.BoxGeometry(0.1, 4.8, 0.1);
  pole.translate(0, 2.4, 0);
  appendGeometryPart(b, pole, PAPER_PALETTE.wood, 0.0);

  const finial = new THREE.OctahedronGeometry(0.22, 0);
  finial.translate(0, 4.92, 0);
  appendGeometryPart(b, finial, PAPER_PALETTE.caoTrim, 0.0);

  const flag = new THREE.BoxGeometry(0.08, 2.1, 1.45);
  flag.translate(0, 3.65, -0.78);
  appendGeometryPart(b, flag, 0xffffff, 1.0);

  const trim = new THREE.BoxGeometry(0.1, 0.18, 1.48);
  trim.translate(0, 4.64, -0.78);
  appendGeometryPart(b, trim, PAPER_PALETTE.caoTrim, 0.0);

  return finalizeGeometry(b);
}

/**
 * 4 = Gilded Mounted General: octagonal gold plinth, larger steed, cape, tall gold crest & halberd.
 */
function buildGeneralGeometry(): THREE.BufferGeometry {
  const b = createPartBuilder();

  const plinth = new THREE.CylinderGeometry(1.15, 1.24, 0.16, 8);
  plinth.translate(0, 0.08, 0);
  appendGeometryPart(b, plinth, PAPER_PALETTE.caoTrim, 0.0);

  const legsF = new THREE.BoxGeometry(0.64, 0.78, 0.3);
  legsF.translate(0, 0.52, 0.58);
  appendGeometryPart(b, legsF, 0x3b2a20, 0.0);
  const legsB = new THREE.BoxGeometry(0.64, 0.78, 0.3);
  legsB.translate(0, 0.52, -0.58);
  appendGeometryPart(b, legsB, 0x3b2a20, 0.0);

  const torso = new THREE.BoxGeometry(0.76, 0.72, 1.65);
  torso.translate(0, 1.15, 0);
  appendGeometryPart(b, torso, 0x563928, 0.0);

  const barding = new THREE.BoxGeometry(0.84, 0.48, 0.92);
  barding.translate(0, 1.18, 0);
  appendGeometryPart(b, barding, 0xffffff, 1.0);
  const goldTrim = new THREE.BoxGeometry(0.88, 0.12, 0.96);
  goldTrim.translate(0, 0.94, 0);
  appendGeometryPart(b, goldTrim, PAPER_PALETTE.caoTrim, 0.0);

  const neck = new THREE.BoxGeometry(0.36, 0.85, 0.4);
  neck.rotateX(0.45);
  neck.translate(0, 1.65, 0.82);
  appendGeometryPart(b, neck, 0x563928, 0.0);

  const head = new THREE.BoxGeometry(0.3, 0.28, 0.58);
  head.rotateX(0.22);
  head.translate(0, 1.96, 1.16);
  appendGeometryPart(b, head, PAPER_PALETTE.caoTrim, 0.0);

  const riderBody = new THREE.ConeGeometry(0.42, 1.25, 4);
  riderBody.rotateY(Math.PI / 4);
  riderBody.translate(0, 2.08, -0.05);
  appendGeometryPart(b, riderBody, 0xffffff, 1.0);

  const cape = new THREE.BoxGeometry(0.68, 1.05, 0.12);
  cape.rotateX(0.35);
  cape.translate(0, 1.92, -0.45);
  appendGeometryPart(b, cape, 0xffffff, 1.0);

  const riderHead = new THREE.BoxGeometry(0.3, 0.3, 0.3);
  riderHead.translate(0, 2.82, -0.05);
  appendGeometryPart(b, riderHead, 0xf3dfc1, 0.0);

  const crown = new THREE.ConeGeometry(0.28, 0.55, 4);
  crown.translate(0, 3.22, -0.05);
  appendGeometryPart(b, crown, PAPER_PALETTE.caoTrim, 0.0);

  const shaft = new THREE.BoxGeometry(0.08, 3.6, 0.08);
  shaft.rotateX(0.65);
  shaft.translate(0.46, 2.42, 0.72);
  appendGeometryPart(b, shaft, PAPER_PALETTE.caoTrim, 0.0);

  const blade = new THREE.BoxGeometry(0.08, 0.65, 0.42);
  blade.rotateX(0.65);
  blade.translate(0.46, 3.62, 1.72);
  appendGeometryPart(b, blade, PAPER_PALETTE.steel, 0.0);

  return finalizeGeometry(b);
}

interface SoldierBatch {
  mesh: THREE.InstancedMesh;
  animPhaseAttr: THREE.InstancedBufferAttribute;
  foldAngleAttr: THREE.InstancedBufferAttribute;
  moveSpeedAttr: THREE.InstancedBufferAttribute;
  count: number;
}

const MAX_PER_TYPE = 2048;
const MAX_BANNERS = 64;
const MAX_PREVIEW_DOTS = 2048;
const MAX_FIRE_FLAMES = MAX_FIRE_ZONES * 12;

export class BattleRenderer {
  private readonly group = new THREE.Group();
  private readonly uniforms: SoldierShaderUniforms;

  private readonly batches: SoldierBatch[] = [];
  private readonly soldierBatchSlot = new Int32Array(MAX_SOLDIERS);
  private readonly soldierBatchType = new Uint8Array(MAX_SOLDIERS);

  private readonly bannerMesh: THREE.InstancedMesh;
  private readonly bannerColorCache = new Uint8Array(MAX_BANNERS); // 0=cao, 1=yuan, 2=white(routing)
  private readonly arrowMesh: THREE.InstancedMesh;
  private readonly generalAuraMesh: THREE.InstancedMesh;
  private readonly fireMesh: THREE.InstancedMesh;
  private readonly duelRingMesh: THREE.Mesh;
  private readonly duelSlashMesh: THREE.Mesh;
  private readonly duelSlashMat: THREE.MeshBasicMaterial;
  private readonly deployLineMesh: THREE.Mesh;
  private readonly deployZoneTexture: THREE.CanvasTexture;
  private readonly selectMarkerMesh: THREE.InstancedMesh;
  private readonly previewDotsMesh: THREE.InstancedMesh;
  private readonly previewArrowMesh: THREE.InstancedMesh;
  private readonly stampMesh: THREE.Mesh;
  private readonly stampMat: THREE.MeshBasicMaterial;

  private readonly scratchMat4 = new THREE.Matrix4();
  private readonly scratchPos = new THREE.Vector3();
  private readonly scratchQuat = new THREE.Quaternion();
  private readonly scratchTiltQuat = new THREE.Quaternion();
  private readonly scratchDir = new THREE.Vector3();
  private readonly scratchScale = new THREE.Vector3(1, 1, 1);
  private readonly yAxis = new THREE.Vector3(0, 1, 0);
  private readonly xAxis = new THREE.Vector3(1, 0, 0);
  private readonly zAxis = new THREE.Vector3(0, 0, 1);
  private readonly colorCao = new THREE.Color(PAPER_PALETTE.caoMain);
  private readonly colorYuan = new THREE.Color(PAPER_PALETTE.yuanMain);
  private readonly colorRouteWhite = new THREE.Color(0xf8f6f0);

  private foldElapsed = 0;
  private soldiersDirty = true;
  private stampActive = false;
  private stampElapsed = 0;
  private stampX = 0;
  private stampZ = 0;

  constructor(
    scene: THREE.Scene,
    paperMaps: PaperTextureSet,
    world: BattleWorld,
    sharedUniforms?: SoldierShaderUniforms
  ) {
    this.uniforms = sharedUniforms ?? {
      uTime: { value: 0 },
      uFoldProgress: { value: 0 },
    };
    const { material, depthMaterial } = createPapercraftSoldierMaterials(paperMaps, this.uniforms);

    const geometries: THREE.BufferGeometry[] = [
      buildShieldSoldierGeometry(),
      buildSpearSoldierGeometry(),
      buildCavalryGeometry(),
      buildArcherGeometry(),
      buildGeneralGeometry(),
    ];

    for (let t = 0; t < geometries.length; t++) {
      const cap = t === 4 ? 16 : MAX_PER_TYPE;
      const geo = geometries[t];
      const phaseArr = new Float32Array(cap);
      const foldArr = new Float32Array(cap);
      const speedArr = new Float32Array(cap);

      const animPhaseAttr = new THREE.InstancedBufferAttribute(phaseArr, 1);
      const foldAngleAttr = new THREE.InstancedBufferAttribute(foldArr, 1);
      const moveSpeedAttr = new THREE.InstancedBufferAttribute(speedArr, 1);
      geo.setAttribute('aAnimPhase', animPhaseAttr);
      geo.setAttribute('aFoldAngle', foldAngleAttr);
      geo.setAttribute('aMoveSpeed', moveSpeedAttr);

      const mesh = new THREE.InstancedMesh(geo, material, cap);
      mesh.customDepthMaterial = depthMaterial;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

      this.batches.push({ mesh, animPhaseAttr, foldAngleAttr, moveSpeedAttr, count: 0 });
      this.group.add(mesh);
    }

    // Banner InstancedMesh (1 draw call for all 24 squad flags)
    const bannerGeo = buildBannerGeometry();
    const bannerPhase = new Float32Array(MAX_BANNERS);
    const bannerFold = new Float32Array(MAX_BANNERS);
    const bannerSpeed = new Float32Array(MAX_BANNERS);
    bannerGeo.setAttribute('aAnimPhase', new THREE.InstancedBufferAttribute(bannerPhase, 1));
    bannerGeo.setAttribute('aFoldAngle', new THREE.InstancedBufferAttribute(bannerFold, 1));
    bannerGeo.setAttribute('aMoveSpeed', new THREE.InstancedBufferAttribute(bannerSpeed, 1));

    this.bannerMesh = new THREE.InstancedMesh(bannerGeo, material, MAX_BANNERS);
    this.bannerMesh.customDepthMaterial = depthMaterial;
    this.bannerMesh.castShadow = true;
    this.bannerMesh.frustumCulled = false;
    this.bannerMesh.count = 0;
    this.group.add(this.bannerMesh);

    // Selected squad ground highlight markers (1 draw call)
    const markerGeo = new THREE.PlaneGeometry(1, 1);
    markerGeo.rotateX(-Math.PI / 2);
    const markerMat = new THREE.MeshBasicMaterial({
      color: PAPER_PALETTE.caoTrim,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.selectMarkerMesh = new THREE.InstancedMesh(markerGeo, markerMat, MAX_BANNERS);
    this.selectMarkerMesh.frustumCulled = false;
    this.selectMarkerMesh.count = 0;
    this.group.add(this.selectMarkerMesh);

    // Right-drag formation preview dots (1 draw call)
    const dotGeo = new THREE.CircleGeometry(0.55, 8);
    dotGeo.rotateX(-Math.PI / 2);
    const dotMat = new THREE.MeshBasicMaterial({
      color: 0xf2c94c,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.previewDotsMesh = new THREE.InstancedMesh(dotGeo, dotMat, MAX_PREVIEW_DOTS);
    this.previewDotsMesh.frustumCulled = false;
    this.previewDotsMesh.count = 0;
    this.previewDotsMesh.visible = false;
    this.group.add(this.previewDotsMesh);

    // Right-drag facing chevron arrows per squad (1 draw call)
    const arrowShape = new THREE.BufferGeometry();
    const arrowVerts = new Float32Array([
      0, 0.14, 3.4,
      -1.85, 0.14, -0.5,
      0, 0.14, 0.55,
      0, 0.14, 3.4,
      0, 0.14, 0.55,
      1.85, 0.14, -0.5,
    ]);
    arrowShape.setAttribute('position', new THREE.BufferAttribute(arrowVerts, 3));
    const arrowMat = new THREE.MeshBasicMaterial({
      color: 0x1e4d8c,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.previewArrowMesh = new THREE.InstancedMesh(arrowShape, arrowMat, MAX_BANNERS);
    this.previewArrowMesh.frustumCulled = false;
    this.previewArrowMesh.count = 0;
    this.previewArrowMesh.visible = false;
    this.group.add(this.previewArrowMesh);

    // Vermilion move-order stamp ring (1 draw call)
    const stampGeo = new THREE.RingGeometry(0.75, 1.0, 28);
    stampGeo.rotateX(-Math.PI / 2);
    this.stampMat = new THREE.MeshBasicMaterial({
      color: PAPER_PALETTE.yuanMain,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.stampMesh = new THREE.Mesh(stampGeo, this.stampMat);
    this.stampMesh.visible = false;
    this.group.add(this.stampMesh);

    // Arrow InstancedMesh (1 draw call for up to 2,048 flying & stuck arrows)
    const projArrowGeo = new THREE.BoxGeometry(0.05, 0.05, 1.35);
    const projArrowMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c20,
      roughness: 0.85,
      metalness: 0.05,
    });
    this.arrowMesh = new THREE.InstancedMesh(projArrowGeo, projArrowMat, MAX_ARROWS);
    this.arrowMesh.frustumCulled = false;
    this.arrowMesh.count = 0;
    this.arrowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.arrowMesh);

    // Legal deployment zone highlight overlay (1 Draw Call, visible only in 'deploy' phase)
    const dzCanvas = document.createElement('canvas');
    dzCanvas.width = 512;
    dzCanvas.height = 256;
    const dzCtx = dzCanvas.getContext('2d')!;
    dzCtx.fillStyle = 'rgba(43, 76, 126, 0.08)';
    dzCtx.fillRect(0, 0, 512, 256);
    dzCtx.strokeStyle = 'rgba(43, 76, 126, 0.55)';
    dzCtx.lineWidth = 4;
    dzCtx.setLineDash([16, 10]);
    dzCtx.strokeRect(4, 4, 504, 248);
    dzCtx.setLineDash([]);
    dzCtx.strokeStyle = 'rgba(212, 175, 55, 0.9)';
    dzCtx.lineWidth = 8;
    dzCtx.beginPath();
    dzCtx.moveTo(2, 5);
    dzCtx.lineTo(510, 5);
    dzCtx.stroke();
    this.deployZoneTexture = new THREE.CanvasTexture(dzCanvas);
    this.deployZoneTexture.colorSpace = THREE.SRGBColorSpace;
    const deployGeo = new THREE.PlaneGeometry(180, 90);
    deployGeo.rotateX(-Math.PI / 2);
    const deployMat = new THREE.MeshBasicMaterial({
      map: this.deployZoneTexture,
      transparent: true,
      depthWrite: false,
    });
    this.deployLineMesh = new THREE.Mesh(deployGeo, deployMat);
    this.deployLineMesh.position.set(0, 0.06, DEPLOY_MIN_Z + 45);
    this.group.add(this.deployLineMesh);

    const auraGeo = new THREE.RingGeometry(2.15, 2.55, 28);
    auraGeo.rotateX(-Math.PI / 2);
    const auraMat = new THREE.MeshBasicMaterial({
      color: PAPER_PALETTE.caoTrim,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.generalAuraMesh = new THREE.InstancedMesh(auraGeo, auraMat, 16);
    this.generalAuraMesh.frustumCulled = false;
    this.generalAuraMesh.count = 0;
    this.group.add(this.generalAuraMesh);

    const flameGeo = new THREE.ConeGeometry(1.1, 3.6, 5);
    flameGeo.translate(0, 1.8, 0);
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
    });
    this.fireMesh = new THREE.InstancedMesh(flameGeo, flameMat, MAX_FIRE_FLAMES);
    this.fireMesh.frustumCulled = false;
    this.fireMesh.count = 0;
    const cFlameHot = new THREE.Color(0xf4a236);
    const cFlameRed = new THREE.Color(0xd94826);
    for (let i = 0; i < MAX_FIRE_FLAMES; i++) {
      this.fireMesh.setColorAt(i, i % 2 === 0 ? cFlameHot : cFlameRed);
    }
    if (this.fireMesh.instanceColor) this.fireMesh.instanceColor.needsUpdate = true;
    this.group.add(this.fireMesh);

    const dRingGeo = new THREE.RingGeometry(7.9, 8.45, 48);
    dRingGeo.rotateX(-Math.PI / 2);
    const dRingMat = new THREE.MeshBasicMaterial({
      color: PAPER_PALETTE.caoTrim,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.duelRingMesh = new THREE.Mesh(dRingGeo, dRingMat);
    this.duelRingMesh.visible = false;
    this.group.add(this.duelRingMesh);

    const slashGeo = new THREE.PlaneGeometry(4.6, 4.6);
    this.duelSlashMat = new THREE.MeshBasicMaterial({
      color: 0xffe49a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.duelSlashMesh = new THREE.Mesh(slashGeo, this.duelSlashMat);
    this.duelSlashMesh.visible = false;
    this.group.add(this.duelSlashMesh);

    scene.add(this.group);
    this.bindWorld(world);
  }

  markDirty(): void {
    this.soldiersDirty = true;
  }

  triggerPopUpTransition(): void {
    this.foldElapsed = 0;
    this.soldiersDirty = true;
    this.uniforms.uFoldProgress.value = 0;
  }

  bindWorld(world: BattleWorld): void {
    const store = world.store;
    const active = store.activeCount;
    const cCao = new THREE.Color(PAPER_PALETTE.caoMain);
    const cYuan = new THREE.Color(PAPER_PALETTE.yuanMain);

    for (let t = 0; t < this.batches.length; t++) {
      this.batches[t].count = 0;
    }

    for (let i = 0; i < active; i++) {
      const ut = store.unitType[i];
      const batchIdx = ut >= 0 && ut < 5 ? ut : 0;
      const batch = this.batches[batchIdx];
      const maxCap = batchIdx === 4 ? 16 : MAX_PER_TYPE;
      const slot = batch.count;
      if (slot >= maxCap) continue;

      this.soldierBatchType[i] = batchIdx;
      this.soldierBatchSlot[i] = slot;

      (batch.animPhaseAttr.array as Float32Array)[slot] = store.animPhase[i];
      (batch.foldAngleAttr.array as Float32Array)[slot] = store.foldAngle[i];
      (batch.moveSpeedAttr.array as Float32Array)[slot] = 0;

      batch.mesh.setColorAt(slot, store.faction[i] === FACTION_CAO ? cCao : cYuan);
      batch.count = slot + 1;
    }

    for (let t = 0; t < this.batches.length; t++) {
      const b = this.batches[t];
      b.mesh.count = b.count;
      b.animPhaseAttr.needsUpdate = true;
      b.foldAngleAttr.needsUpdate = true;
      b.moveSpeedAttr.needsUpdate = true;
      if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true;
    }

    // Bind squad banners colors once
    this.bannerMesh.count = Math.min(world.squads.length, MAX_BANNERS);
    const bPhase = (this.bannerMesh.geometry.attributes.aAnimPhase as THREE.InstancedBufferAttribute).array as Float32Array;
    for (let i = 0; i < this.bannerMesh.count; i++) {
      const sq = world.squads[i];
      this.bannerMesh.setColorAt(i, sq.faction === FACTION_CAO ? cCao : cYuan);
      this.bannerColorCache[i] = sq.faction === FACTION_CAO ? 0 : 1;
      bPhase[i] = i * 0.91;
    }
    (this.bannerMesh.geometry.attributes.aAnimPhase as THREE.InstancedBufferAttribute).needsUpdate = true;
    if (this.bannerMesh.instanceColor) this.bannerMesh.instanceColor.needsUpdate = true;

    this.foldElapsed = 0;
    this.soldiersDirty = true;
    this.uniforms.uFoldProgress.value = 0;
  }

  setFormationPreview(
    active: boolean,
    slotCount: number,
    slotXZ: Float32Array,
    squadCount: number,
    squadCentersXZ: Float32Array,
    squadFacings: Float32Array
  ): void {
    if (!active || slotCount === 0) {
      this.previewDotsMesh.count = 0;
      this.previewDotsMesh.visible = false;
      this.previewArrowMesh.count = 0;
      this.previewArrowMesh.visible = false;
      return;
    }

    const dc = Math.min(slotCount, MAX_PREVIEW_DOTS);
    this.previewDotsMesh.count = dc;
    this.previewDotsMesh.visible = dc > 0;
    this.scratchScale.set(1, 1, 1);
    this.scratchQuat.identity();

    for (let i = 0; i < dc; i++) {
      const x = slotXZ[i * 2];
      const z = slotXZ[i * 2 + 1];
      this.scratchPos.set(x, getTerrainHeight(x, z) + 0.08, z);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      this.previewDotsMesh.setMatrixAt(i, this.scratchMat4);
    }
    this.previewDotsMesh.instanceMatrix.needsUpdate = true;

    const ac = Math.min(squadCount, MAX_BANNERS);
    this.previewArrowMesh.count = ac;
    this.previewArrowMesh.visible = ac > 0;
    for (let i = 0; i < ac; i++) {
      const x = squadCentersXZ[i * 2];
      const z = squadCentersXZ[i * 2 + 1];
      this.scratchPos.set(x, getTerrainHeight(x, z) + 0.08, z);
      this.scratchQuat.setFromAxisAngle(this.yAxis, squadFacings[i]);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      this.previewArrowMesh.setMatrixAt(i, this.scratchMat4);
    }
    this.previewArrowMesh.instanceMatrix.needsUpdate = true;
  }

  triggerMoveStamp(x: number, z: number): void {
    this.stampActive = true;
    this.stampElapsed = 0;
    this.stampX = x;
    this.stampZ = z;
    this.stampMesh.position.set(x, getTerrainHeight(x, z) + 0.09, z);
    this.stampMesh.visible = true;
  }

  update(world: BattleWorld, dt: number): void {
    this.uniforms.uTime.value = world.elapsedTime;

    // 0.9s springy overshoot pop-up entrance fold (xikhar/papercraft look.md: ~12% overshoot, ~4.5 Hz quiver)
    if (this.foldElapsed < 0.9) {
      this.foldElapsed = Math.min(0.9, this.foldElapsed + dt);
      const t = this.foldElapsed;
      const spring = 1 - Math.exp(-6.2 * t) * Math.cos(28.0 * t);
      this.uniforms.uFoldProgress.value = Math.max(0, Math.min(1.18, spring));
    } else if (this.uniforms.uFoldProgress.value !== 1) {
      this.uniforms.uFoldProgress.value = 1;
    }

    const store = world.store;
    const active = store.activeCount;
    const alpha = world.alpha;
    const xArr = store.x;
    const zArr = store.z;
    const pxArr = store.prevX;
    const pzArr = store.prevZ;
    const fArr = store.facing;
    const pfArr = store.prevFacing;
    const vxArr = store.vx;
    const vzArr = store.vz;
    const foldArr = store.foldAngle;
    const kbYArr = store.knockbackY;
    const atkAnimArr = store.attackAnim;

    const needSoldierSync =
      this.soldiersDirty ||
      this.foldElapsed < 0.9 ||
      (world.phase === 'fighting' && !world.paused) ||
      world.phase === 'ended';

    this.scratchScale.set(1, 1, 1);

    if (needSoldierSync) {
      for (let i = 0; i < active; i++) {
        const ix = pxArr[i] + (xArr[i] - pxArr[i]) * alpha;
        const iz = pzArr[i] + (zArr[i] - pzArr[i]) * alpha;

        let df = fArr[i] - pfArr[i];
        if (df > Math.PI) df -= Math.PI * 2;
        else if (df < -Math.PI) df += Math.PI * 2;
        const facing = pfArr[i] + df * alpha;

        const batchIdx = this.soldierBatchType[i];
        const slot = this.soldierBatchSlot[i];
        const batch = this.batches[batchIdx];

        this.scratchPos.set(ix, getTerrainHeight(ix, iz) + kbYArr[i], iz);
        this.scratchQuat.setFromAxisAngle(this.yAxis, facing);
        const tilt = atkAnimArr[i];
        if (tilt > 0.01) {
          this.scratchTiltQuat.setFromAxisAngle(this.xAxis, Math.sin(tilt * Math.PI) * 0.34);
          this.scratchQuat.multiply(this.scratchTiltQuat);
        }
        this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
        batch.mesh.setMatrixAt(slot, this.scratchMat4);

        (batch.foldAngleAttr.array as Float32Array)[slot] = foldArr[i];
        (batch.moveSpeedAttr.array as Float32Array)[slot] = Math.hypot(vxArr[i], vzArr[i]);
      }

      for (let t = 0; t < this.batches.length; t++) {
        const b = this.batches[t];
        if (b.count > 0) {
          b.mesh.instanceMatrix.needsUpdate = true;
          b.foldAngleAttr.needsUpdate = true;
          b.moveSpeedAttr.needsUpdate = true;
        }
      }
      this.soldiersDirty = false;
    }

    // Update squad banners (routing flips flag white, dead hides) and selection ground highlights
    let selCount = 0;
    let bannerColorDirty = false;
    const bSpeed = (this.bannerMesh.geometry.attributes.aMoveSpeed as THREE.InstancedBufferAttribute).array as Float32Array;
    for (let i = 0; i < world.squads.length && i < MAX_BANNERS; i++) {
      const sq = world.squads[i];
      const by = getTerrainHeight(sq.centerX, sq.centerZ);
      this.scratchPos.set(sq.centerX, by, sq.centerZ);
      this.scratchQuat.setFromAxisAngle(this.yAxis, sq.facing);
      if (sq.morale < 40 && !sq.isRouting && sq.aliveCount > 0) {
        this.scratchTiltQuat.setFromAxisAngle(this.xAxis, -0.32 * (1 - sq.morale / 40));
        this.scratchQuat.multiply(this.scratchTiltQuat);
      }
      if (sq.aliveCount === 0) {
        this.scratchScale.set(0, 0, 0);
      } else if (sq.unitType === UNIT_GENERAL) {
        this.scratchScale.set(1.22, 1.32, 1.22);
      } else {
        this.scratchScale.set(1, 1, 1);
      }
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      this.bannerMesh.setMatrixAt(i, this.scratchMat4);
      bSpeed[i] = sq.isRouting ? 2.6 : 1.6;

      const wantCode = sq.isRouting ? 2 : sq.faction === FACTION_CAO ? 0 : 1;
      if (this.bannerColorCache[i] !== wantCode) {
        this.bannerColorCache[i] = wantCode;
        this.bannerMesh.setColorAt(
          i,
          wantCode === 2 ? this.colorRouteWhite : wantCode === 0 ? this.colorCao : this.colorYuan
        );
        bannerColorDirty = true;
      }

      if (world.selectedSquadIds.has(sq.id) && sq.aliveCount > 0) {
        this.scratchPos.set(sq.centerX, by + 0.05, sq.centerZ);
        this.scratchScale.set(sq.width + 1.4, 1, sq.depth + 1.4);
        this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
        this.selectMarkerMesh.setMatrixAt(selCount++, this.scratchMat4);
      }
    }
    this.bannerMesh.instanceMatrix.needsUpdate = true;
    (this.bannerMesh.geometry.attributes.aMoveSpeed as THREE.InstancedBufferAttribute).needsUpdate = true;
    if (bannerColorDirty && this.bannerMesh.instanceColor) {
      this.bannerMesh.instanceColor.needsUpdate = true;
    }
    this.selectMarkerMesh.count = selCount;
    if (selCount > 0) {
      this.selectMarkerMesh.instanceMatrix.needsUpdate = true;
    }

    // Update flying & ground-stuck arrows
    const arrows = world.combat.arrows;
    const aActive = arrows.active;
    let arrowVisCount = 0;
    this.scratchScale.set(1, 1, 1);
    for (let i = 0; i < MAX_ARROWS; i++) {
      if (aActive[i] === 0) continue;
      this.scratchPos.set(arrows.x[i], arrows.y[i], arrows.z[i]);
      const vx = arrows.vx[i];
      const vy = arrows.vy[i];
      const vz = arrows.vz[i];
      const len = Math.hypot(vx, vy, vz);
      if (len > 0.001) {
        this.scratchDir.set(vx / len, vy / len, vz / len);
      } else {
        this.scratchDir.set(0, -1, 0);
      }
      this.scratchQuat.setFromUnitVectors(this.zAxis, this.scratchDir);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      this.arrowMesh.setMatrixAt(arrowVisCount++, this.scratchMat4);
    }
    this.arrowMesh.count = arrowVisCount;
    if (arrowVisCount > 0) {
      this.arrowMesh.instanceMatrix.needsUpdate = true;
    }

    this.deployLineMesh.visible = world.phase === 'deploy';

    let auraCount = 0;
    const gens = world.generalSystem.generals;
    this.scratchQuat.identity();
    this.scratchScale.set(1, 1, 1);
    for (let i = 0; i < gens.length && auraCount < 16; i++) {
      const g = gens[i];
      if (g.defeated) continue;
      const gx = store.x[g.soldierIdx];
      const gz = store.z[g.soldierIdx];
      const pulse = 1 + Math.sin(world.elapsedTime * 3.0 + i) * 0.08;
      this.scratchPos.set(gx, getTerrainHeight(gx, gz) + 0.06, gz);
      this.scratchScale.set(pulse, 1, pulse);
      this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
      this.generalAuraMesh.setMatrixAt(auraCount++, this.scratchMat4);
    }
    this.generalAuraMesh.count = auraCount;
    if (auraCount > 0) this.generalAuraMesh.instanceMatrix.needsUpdate = true;

    let flameCount = 0;
    const fireZones = world.generalSystem.fireZones;
    for (let z = 0; z < fireZones.length; z++) {
      const fz = fireZones[z];
      if (!fz.active) continue;
      for (let k = 0; k < 12 && flameCount < MAX_FIRE_FLAMES; k++) {
        const ang = (k / 12) * Math.PI * 2 + world.elapsedTime * 0.4;
        const rad = fz.radius * (0.25 + (k % 3) * 0.3);
        const fx = fz.x + Math.cos(ang) * rad;
        const fzPos = fz.z + Math.sin(ang) * rad;
        const flicker = 0.75 + Math.sin(world.elapsedTime * 11 + k * 2.1 + z) * 0.35;
        const fade = Math.min(1, fz.remaining / 1.5);
        this.scratchPos.set(fx, getTerrainHeight(fx, fzPos), fzPos);
        this.scratchQuat.setFromAxisAngle(this.yAxis, ang);
        this.scratchScale.set(1.1 * fade, flicker * fade, 1.1 * fade);
        this.scratchMat4.compose(this.scratchPos, this.scratchQuat, this.scratchScale);
        this.fireMesh.setMatrixAt(flameCount++, this.scratchMat4);
      }
    }
    this.fireMesh.count = flameCount;
    if (flameCount > 0) this.fireMesh.instanceMatrix.needsUpdate = true;

    const duel = world.generalSystem.duel;
    this.duelRingMesh.visible = duel.active;
    if (duel.active) {
      const dy = getTerrainHeight(duel.centerX, duel.centerZ);
      this.duelRingMesh.position.set(duel.centerX, dy + 0.08, duel.centerZ);
      if (duel.slashFlashTimer > 0) {
        const p = duel.slashFlashTimer / 0.28;
        this.duelSlashMesh.visible = true;
        this.duelSlashMesh.position.set(duel.centerX, dy + 2.6, duel.centerZ);
        this.duelSlashMesh.rotation.set(0, world.elapsedTime * 8, p * Math.PI);
        this.duelSlashMesh.scale.setScalar(0.8 + (1 - p) * 1.1);
        this.duelSlashMat.opacity = p * 0.9;
      } else {
        this.duelSlashMesh.visible = false;
      }
    } else {
      this.duelSlashMesh.visible = false;
    }

    // Vermilion move-order stamp pulse
    if (this.stampActive) {
      this.stampElapsed += dt;
      const dur = 0.55;
      if (this.stampElapsed >= dur) {
        this.stampActive = false;
        this.stampMesh.visible = false;
      } else {
        const p = this.stampElapsed / dur;
        const ease = 1 - Math.pow(1 - p, 3);
        const s = 1.2 + ease * 5.2;
        this.stampMesh.scale.set(s, 1, s);
        this.stampMat.opacity = (1 - p) * 0.85;
        this.stampMesh.position.set(this.stampX, getTerrainHeight(this.stampX, this.stampZ) + 0.09, this.stampZ);
      }
    }
  }

  dispose(): void {
    const sharedMat = this.batches[0]?.mesh.material as THREE.Material | undefined;
    const sharedDepth = this.batches[0]?.mesh.customDepthMaterial as THREE.Material | undefined;
    for (let t = 0; t < this.batches.length; t++) {
      this.batches[t].mesh.geometry.dispose();
    }
    sharedMat?.dispose();
    sharedDepth?.dispose();
    this.bannerMesh.geometry.dispose();
    this.selectMarkerMesh.geometry.dispose();
    (this.selectMarkerMesh.material as THREE.Material).dispose();
    this.previewDotsMesh.geometry.dispose();
    (this.previewDotsMesh.material as THREE.Material).dispose();
    this.previewArrowMesh.geometry.dispose();
    (this.previewArrowMesh.material as THREE.Material).dispose();
    this.stampMesh.geometry.dispose();
    this.stampMat.dispose();
    this.arrowMesh.geometry.dispose();
    (this.arrowMesh.material as THREE.Material).dispose();
    this.deployLineMesh.geometry.dispose();
    (this.deployLineMesh.material as THREE.Material).dispose();
    this.deployZoneTexture.dispose();
    this.generalAuraMesh.geometry.dispose();
    (this.generalAuraMesh.material as THREE.Material).dispose();
    this.fireMesh.geometry.dispose();
    (this.fireMesh.material as THREE.Material).dispose();
    this.duelRingMesh.geometry.dispose();
    (this.duelRingMesh.material as THREE.Material).dispose();
    this.duelSlashMesh.geometry.dispose();
    this.duelSlashMat.dispose();
    if (this.group.parent) {
      this.group.parent.remove(this.group);
    }
  }
}

export type { UnitType };
