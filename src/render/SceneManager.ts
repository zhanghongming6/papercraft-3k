import * as THREE from 'three';
import { getTerrainHeight } from '../core/battle/BattleWorld';
import { getBattleTerrain, type BattleThemeId } from '../core/battle/BattleTerrain';
import { getScenarioConfig, type ScenarioId } from '../core/data/scenarios';
import {
  PAPER_PALETTE,
  createInkWaterMaterial,
  createPaperTextures,
  createPapercraftCutoutPropMaterial,
  type PaperTextureSet,
  type SoldierShaderUniforms,
} from './PaperMaterials';
import {
  PaperPost,
  enableSoftShadows,
  fitShadow,
  paperLights,
  paperMaterial,
  type PaperLightsRig,
} from './papercraft/paperkit-3d.js';

export type ShadowQuality = 'off' | 'medium' | 'high';
export type PerformanceMode = 'eco' | 'balanced' | 'high';
export type { BattleThemeId };

export const BATTLE_THEME_LABELS: Record<BattleThemeId, string> = {
  plains: '原野昼战',
  wuchao_night: '乌巢夜袭',
  river_ford: '黄河渡口',
  fortress: '要塞高台',
};

export function getBattleThemeForNode(
  nodeId?: number,
  scenarioId: ScenarioId = 'guandu'
): BattleThemeId {
  if (nodeId === undefined) return 'plains';
  return getScenarioConfig(scenarioId).nodeThemes[nodeId] ?? 'plains';
}

export interface CameraInputState {
  forward: number;
  right: number;
  rotate: number;
}

const MIN_CAM_HEIGHT = 12;
const MAX_CAM_HEIGHT = 85;
const MIN_PITCH_DEG = 24;
const MAX_PITCH_DEG = 62;
const PAN_LIMIT = 100;

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function mergeStaticGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (let i = 0; i < nonIndexed.length; i++) {
    totalVerts += nonIndexed[i].attributes.position.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  let offset = 0;

  for (let i = 0; i < nonIndexed.length; i++) {
    const g = nonIndexed[i];
    if (!g.attributes.normal) g.computeVertexNormals();
    const count = g.attributes.position.count;
    pos.set(g.attributes.position.array as Float32Array, offset * 3);
    norm.set(g.attributes.normal.array as Float32Array, offset * 3);
    if (g.attributes.uv) {
      uv.set(g.attributes.uv.array as Float32Array, offset * 2);
    }
    offset += count;
    if (g !== geometries[i]) g.dispose();
    geometries[i].dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return merged;
}

function buildCrossCardGeometry(w: number, h: number): THREE.BufferGeometry {
  const p1 = new THREE.PlaneGeometry(w, h);
  p1.translate(0, h * 0.5, 0);
  const p2 = new THREE.PlaneGeometry(w, h);
  p2.rotateY(Math.PI / 2);
  p2.translate(0, h * 0.5, 0);

  const g1 = p1.toNonIndexed();
  const g2 = p2.toNonIndexed();
  p1.dispose();
  p2.dispose();

  const c1 = g1.attributes.position.count;
  const c2 = g2.attributes.position.count;
  const pos = new Float32Array((c1 + c2) * 3);
  const norm = new Float32Array((c1 + c2) * 3);
  const uv = new Float32Array((c1 + c2) * 2);

  pos.set(g1.attributes.position.array as Float32Array, 0);
  pos.set(g2.attributes.position.array as Float32Array, c1 * 3);
  norm.set(g1.attributes.normal.array as Float32Array, 0);
  norm.set(g2.attributes.normal.array as Float32Array, c1 * 3);
  uv.set(g1.attributes.uv.array as Float32Array, 0);
  uv.set(g2.attributes.uv.array as Float32Array, c1 * 2);

  g1.dispose();
  g2.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

function buildCurvedStandeeGeometry(w: number, h: number, bend: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(w, h, 8, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const nx = x / (w * 0.5);
    pos.setZ(i, -nx * nx * bend);
  }
  geo.translate(0, h * 0.5, 0);
  geo.computeVertexNormals();
  return geo;
}

function paintBattlefieldGroundTexture(
  paperMaps: PaperTextureSet,
  theme: BattleThemeId = 'plains'
): THREE.CanvasTexture {
  const size = 1024;
  const rand = seededRand(
    theme === 'wuchao_night' ? 50129 : theme === 'river_ford' ? 50139 : theme === 'fortress' ? 50149 : 50119
  );
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;

  // Tile Xuan paper base sheet across whole battlefield
  const pat = g.createPattern(paperMaps.sheet, 'repeat');
  if (pat) {
    g.fillStyle = pat;
    g.fillRect(0, 0, size, size);
  } else {
    g.fillStyle = '#f2e6cf';
    g.fillRect(0, 0, size, size);
  }

  // Theme wash tint on top of base Xuan paper
  if (theme === 'wuchao_night') {
    g.fillStyle = 'rgba(42, 46, 62, 0.56)';
    g.fillRect(0, 0, size, size);
  } else if (theme === 'river_ford') {
    g.fillStyle = 'rgba(196, 212, 204, 0.24)';
    g.fillRect(0, 0, size, size);
  } else if (theme === 'fortress') {
    g.fillStyle = 'rgba(194, 166, 122, 0.24)';
    g.fillRect(0, 0, size, size);
  }

  // Soft ink-wash contour shading matching terrain height field
  const step = 16;
  const worldSpan = 340;
  for (let py = 0; py < size; py += step) {
    for (let px = 0; px < size; px += step) {
      const wx = (px / size - 0.5) * worldSpan;
      const wz = (py / size - 0.5) * worldSpan;
      const h = getTerrainHeight(wx, wz);
      if (h > 1.8) {
        g.fillStyle = theme === 'wuchao_night' ? 'rgba(26, 24, 34, 0.34)' : 'rgba(182, 152, 112, 0.24)';
        g.fillRect(px, py, step + 1, step + 1);
      } else if (h > 0.6) {
        g.fillStyle = theme === 'wuchao_night' ? 'rgba(34, 34, 48, 0.24)' : 'rgba(206, 182, 140, 0.18)';
        g.fillRect(px, py, step + 1, step + 1);
      }
    }
  }

  // Watercolor meadow washes for natural storytelling depth
  for (let i = 0; i < 42; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const r = 45 + rand() * 110;
    const gr = g.createRadialGradient(cx, cy, 4, cx, cy, r);
    const isGreen = rand() > 0.55;
    if (theme === 'wuchao_night') {
      gr.addColorStop(0, isGreen ? 'rgba(64, 72, 68, 0.18)' : 'rgba(120, 82, 52, 0.16)');
      gr.addColorStop(1, 'rgba(38, 38, 52, 0)');
    } else if (theme === 'fortress') {
      gr.addColorStop(0, isGreen ? 'rgba(154, 138, 102, 0.18)' : 'rgba(196, 162, 110, 0.22)');
      gr.addColorStop(1, 'rgba(196, 162, 110, 0)');
    } else {
      gr.addColorStop(0, isGreen ? 'rgba(130, 152, 114, 0.13)' : 'rgba(208, 180, 134, 0.16)');
      gr.addColorStop(1, 'rgba(208, 180, 134, 0)');
    }
    g.fillStyle = gr;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
  }

  // Theme-specific geographical landmarks painted into the Xuan-paper ground
  if (theme === 'river_ford') {
    const ry = size * 0.5;
    g.save();
    g.lineCap = 'round';
    // Sandy reed bank aligned with real waterBand z in [-6, 6]
    g.strokeStyle = 'rgba(214, 194, 148, 0.78)';
    g.lineWidth = 72;
    g.beginPath();
    g.moveTo(0, ry);
    g.lineTo(size, ry);
    g.stroke();
    // Subtle wet bank edge
    g.strokeStyle = 'rgba(104, 142, 148, 0.35)';
    g.lineWidth = 46;
    g.stroke();
    g.restore();
  } else if (theme === 'fortress') {
    g.save();
    const wallY = ((-10 / worldSpan) + 0.5) * size;
    g.fillStyle = 'rgba(148, 120, 84, 0.34)';
    g.fillRect(size * 0.24, wallY - 12, size * 0.52, 24);
    g.restore();
  }

  // Hand-drawn ancient Guandu military post-road running North-South
  g.save();
  g.lineCap = 'round';
  const traceRoad = (offsetX: number) => {
    g.beginPath();
    for (let py = 0; py <= size; py += 16) {
      const wz = (py / size - 0.5) * worldSpan;
      const wx = Math.sin(wz * 0.04) * 8 + offsetX;
      const px = (wx / worldSpan + 0.5) * size;
      if (py === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
  };
  traceRoad(0);
  g.strokeStyle =
    theme === 'wuchao_night'
      ? 'rgba(110, 92, 68, 0.42)'
      : theme === 'fortress'
        ? 'rgba(156, 134, 104, 0.7)'
        : 'rgba(186, 154, 110, 0.62)';
  g.lineWidth = theme === 'fortress' ? 40 : 34;
  g.stroke();

  g.strokeStyle = theme === 'wuchao_night' ? 'rgba(26, 22, 18, 0.48)' : 'rgba(110, 82, 52, 0.35)';
  g.lineWidth = 2.5;
  traceRoad(theme === 'fortress' ? -20 : -17);
  g.stroke();
  traceRoad(theme === 'fortress' ? 20 : 17);
  g.stroke();

  g.setLineDash([12, 14]);
  g.strokeStyle = theme === 'wuchao_night' ? 'rgba(218, 174, 104, 0.22)' : 'rgba(92, 66, 38, 0.25)';
  g.lineWidth = 2;
  traceRoad(0);
  g.stroke();
  g.restore();

  // Glowing amber granary/campfire pools for Wuchao night raid
  if (theme === 'wuchao_night') {
    const fires = [
      [0, -68, 130],
      [-26, -64, 92],
      [26, -64, 92],
      [-14, -22, 68],
      [18, -16, 62],
      [0, 62, 85],
    ];
    for (const [wx, wz, r] of fires) {
      const px = (wx / worldSpan + 0.5) * size;
      const py = (wz / worldSpan + 0.5) * size;
      const gr = g.createRadialGradient(px, py, 4, px, py, r);
      gr.addColorStop(0, 'rgba(255, 168, 66, 0.72)');
      gr.addColorStop(0.45, 'rgba(214, 88, 36, 0.32)');
      gr.addColorStop(1, 'rgba(214, 88, 36, 0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(px, py, r, 0, Math.PI * 2);
      g.fill();
    }
  }

  // Scattered ink grass tufts & stone specks
  for (let i = 0; i < 600; i++) {
    const x = rand() * size;
    const y = rand() * size;
    g.strokeStyle =
      theme === 'wuchao_night'
        ? 'rgba(130, 128, 118, 0.2)'
        : rand() > 0.35
          ? 'rgba(96, 116, 78, 0.32)'
          : 'rgba(110, 88, 60, 0.26)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (rand() - 0.5) * 6, y - 4 - rand() * 5);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function paintCardstockPineTexture(paperMaps: PaperTextureSet): THREE.CanvasTexture {
  const w = 256;
  const h = 320;
  const rand = seededRand(61103);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, w, h);

  // Trunk with dark ink outline
  g.fillStyle = '#6d4b30';
  g.strokeStyle = '#362417';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(w * 0.43, h);
  g.lineTo(w * 0.46, h * 0.62);
  g.lineTo(w * 0.54, h * 0.62);
  g.lineTo(w * 0.57, h);
  g.closePath();
  g.fill();
  g.stroke();

  // Three layered scalloped cut-paper pine tiers (3 value steps + lit rim lip)
  const tiers = [
    { yTop: 0.34, yBot: 0.78, halfW: 0.44, base: '#446346', hi: '#6a8e64', ink: '#263826' },
    { yTop: 0.16, yBot: 0.56, halfW: 0.36, base: '#50724f', hi: '#7fa376', ink: '#263826' },
    { yTop: 0.03, yBot: 0.36, halfW: 0.25, base: '#62865d', hi: '#96b989', ink: '#263826' },
  ];

  for (const t of tiers) {
    g.save();
    g.beginPath();
    g.moveTo(w * 0.5, h * t.yTop);
    const lobes = 5;
    for (let i = 1; i <= lobes; i++) {
      const f = i / lobes;
      const rx = w * (0.5 + t.halfW * f);
      const ry = h * (t.yTop + (t.yBot - t.yTop) * f);
      g.quadraticCurveTo(rx - 14, ry - 12, rx, ry);
    }
    // Scalloped bottom
    for (let s = 4; s >= -4; s--) {
      const bx = w * (0.5 + (s / 4) * t.halfW);
      const dip = Math.abs(s) % 2 === 0 ? 12 : -4;
      g.lineTo(bx, h * t.yBot + dip);
    }
    for (let i = lobes - 1; i >= 0; i--) {
      const f = i / lobes;
      const lx = w * (0.5 - t.halfW * f);
      const ly = h * (t.yTop + (t.yBot - t.yTop) * f);
      g.quadraticCurveTo(lx + 14, ly - 12, lx, ly);
    }
    g.closePath();

    g.fillStyle = t.base;
    g.fill();

    g.save();
    g.clip();
    // Subtle paper grain inside silhouette
    g.globalAlpha = 0.24;
    g.drawImage(paperMaps.sheet, 0, 0, w, h);
    g.globalAlpha = 1;

    // Lit-side cream highlight lip (key from upper left)
    g.strokeStyle = t.hi;
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(w * 0.5, h * t.yTop);
    g.lineTo(w * (0.5 - t.halfW), h * t.yBot);
    g.stroke();

    // Bold contrasting pine needle strokes
    g.strokeStyle = 'rgba(34, 52, 34, 0.35)';
    g.lineWidth = 3;
    for (let k = 0; k < 22; k++) {
      const px = w * (0.5 + (rand() * 2 - 1) * t.halfW * 0.8);
      const py = h * (t.yTop + rand() * (t.yBot - t.yTop) * 0.85);
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + (rand() - 0.5) * 14, py + 12 + rand() * 8);
      g.stroke();
    }
    g.restore();

    g.strokeStyle = t.ink;
    g.lineWidth = 5;
    g.stroke();
    g.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function paintMountainCardTexture(paperMaps: PaperTextureSet): THREE.CanvasTexture {
  const w = 384;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, w, h);

  // Nested Shan-Shui ink hill layers (3 stepped value washes + crisp cut-edge)
  const layers = [
    { pts: [[0, h], [0, 148], [68, 66], [132, 108], [218, 22], [292, 96], [344, 58], [w, 128], [w, h]], fill: '#8ca08c', rim: '#dce6d4', ink: '#3b4a3d' },
    { pts: [[0, h], [0, 178], [88, 122], [176, 152], [254, 98], [326, 148], [w, 168], [w, h]], fill: '#6c856f', rim: '#b4c9ae', ink: '#2c3a2d' },
    { pts: [[0, h], [0, 206], [104, 172], [212, 198], [312, 166], [w, 198], [w, h]], fill: '#536b56', rim: '#90ab8a', ink: '#233024' },
  ];

  for (const L of layers) {
    g.beginPath();
    L.pts.forEach(([px, py], idx) => (idx === 0 ? g.moveTo(px, py) : g.lineTo(px, py)));
    g.closePath();
    g.fillStyle = L.fill;
    g.fill();

    g.save();
    g.clip();
    g.globalAlpha = 0.22;
    g.drawImage(paperMaps.sheet, 0, 0, w, h);
    g.globalAlpha = 1;
    // Soft pale mist band across lower ridge
    const gr = g.createLinearGradient(0, h * 0.5, 0, h);
    gr.addColorStop(0, 'rgba(244, 236, 220, 0.0)');
    gr.addColorStop(1, 'rgba(244, 236, 220, 0.24)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = L.rim;
    g.lineWidth = 7;
    g.stroke();
    g.restore();

    g.strokeStyle = L.ink;
    g.lineWidth = 4;
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function paintCampCardTexture(paperMaps: PaperTextureSet): THREE.CanvasTexture {
  const w = 384;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, w, h);

  // Rear pointed wooden palisade stakes
  for (let i = 0; i < 12; i++) {
    const sx = 24 + i * 30;
    const sh = 74 + (i % 3) * 8;
    g.fillStyle = i % 2 === 0 ? '#7c5838' : '#6a492c';
    g.strokeStyle = '#362314';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(sx, h);
    g.lineTo(sx, h - sh);
    g.lineTo(sx + 10, h - sh - 18);
    g.lineTo(sx + 20, h - sh);
    g.lineTo(sx + 20, h);
    g.closePath();
    g.fill();
    g.stroke();
  }

  // Central parchment command tent body
  g.fillStyle = '#f2e5cb';
  g.strokeStyle = '#3a2819';
  g.lineWidth = 5;
  g.fillRect(92, 118, 200, 138);
  g.strokeRect(92, 118, 200, 138);

  // Tent entrance curtains
  g.fillStyle = '#402c1c';
  g.fillRect(160, 162, 64, 94);
  g.strokeStyle = '#d4af37';
  g.lineWidth = 4;
  g.strokeRect(160, 162, 64, 94);

  // White tintable upturned tent roof (tinted cleanly per faction via instanceColor)
  g.beginPath();
  g.moveTo(46, 128);
  g.quadraticCurveTo(118, 108, 192, 34);
  g.quadraticCurveTo(266, 108, 338, 128);
  g.closePath();
  g.fillStyle = '#f6f2ea';
  g.fill();
  g.save();
  g.clip();
  g.globalAlpha = 0.25;
  g.drawImage(paperMaps.sheet, 0, 0, w, h);
  g.globalAlpha = 1;
  g.strokeStyle = 'rgba(58, 40, 25, 0.25)';
  g.lineWidth = 3;
  for (let x = 76; x < 320; x += 28) {
    g.beginPath();
    g.moveTo(192, 36);
    g.lineTo(x, 130);
    g.stroke();
  }
  g.restore();
  g.strokeStyle = '#3a2819';
  g.lineWidth = 6;
  g.stroke();

  // Gold roof finial
  g.fillStyle = '#d4af37';
  g.beginPath();
  g.arc(192, 30, 11, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class SceneManager {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly paperMaps: PaperTextureSet;
  readonly terrainMesh: THREE.Mesh;
  readonly popUpUniforms: SoldierShaderUniforms = {
    uTime: { value: 0 },
    uFoldProgress: { value: 0 },
  };

  private readonly container: HTMLElement;
  private readonly resizeObserver: ResizeObserver;
  private readonly lights: PaperLightsRig;
  private readonly post: PaperPost;
  private readonly treeMesh: THREE.InstancedMesh;
  private readonly mountainMesh: THREE.InstancedMesh;
  private readonly campMesh: THREE.InstancedMesh;
  private readonly terrainMat: THREE.MeshLambertMaterial;
  private readonly themeGroundTextures = new Map<BattleThemeId, THREE.CanvasTexture>();
  private readonly themePropGroups = new Map<BattleThemeId, THREE.Group>();
  private readonly uWaterTime = { value: 0 };
  private brazierFlameMesh: THREE.InstancedMesh | null = null;
  private brazierSpots: { x: number; z: number }[] = [];
  private readonly brazierDummy = new THREE.Object3D();
  private pineMat: THREE.Material | null = null;
  private pineDepthMat: THREE.Material | null = null;
  private pineGeo: THREE.BufferGeometry | null = null;
  private currentTheme: BattleThemeId = 'plains';
  private perfMode: PerformanceMode = 'balanced';
  private tiltShiftEnabled = true;
  private readonly propMaterials: THREE.Material[] = [];
  private readonly propTextures: THREE.Texture[] = [];

  // RTS camera state
  private targetX = 0;
  private targetZ = 14;
  private desiredTargetX = 0;
  private desiredTargetZ = 14;
  private height = 54;
  private targetHeight = 54;
  private yaw = 0;
  private targetYaw = 0;
  private shakeX = 0;
  private shakeY = 0;

  private readonly focusVec = new THREE.Vector3();
  private readonly frustumPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly frustumNdc = new THREE.Vector3();
  private readonly frustumDir = new THREE.Vector3();
  private readonly frustumHit = new THREE.Vector3();
  private readonly frustumRay = new THREE.Ray();

  constructor(container: HTMLElement) {
    this.container = container;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'default',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    this.renderer.shadowMap.enabled = true;
    // BasicShadowMap is required for xikhar/papercraft PCSS contact-hardening soft shadows
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#efe4cd');

    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.5, 500);

    // Authentic papercraft 3-point warm lighting + PCSS warm shadow hook (called once globally)
    this.lights = paperLights(this.scene, {
      key: '#ffdcb2',
      keyIntensity: 2.85,
      keyDir: [-0.78, 0.92, 0.56],
      fill: '#f2dcc2',
      fillIntensity: 0.95,
      fillDir: [0.45, 0.5, 1.0],
      sky: '#fff2dc',
      ground: '#b89f7c',
      skyIntensity: 0.46,
      target: new THREE.Vector3(0, 0, 10),
      shadowExtent: 118,
      mapSize: 2048,
      distance: 165,
    });
    enableSoftShadows(this.lights.key, {
      softness: 0.26,
      maxPenumbra: 1.5,
      minPenumbra: 0.03,
      sheet: 0.35,
      blockerSamples: 6,
      filterSamples: 10,
    });

    this.paperMaps = createPaperTextures(this.renderer);

    // Wide continuous illustrated Xuan-paper ground (no table/book edges in frame per look.md)
    const groundTex = paintBattlefieldGroundTexture(this.paperMaps, 'plains');
    this.themeGroundTextures.set('plains', groundTex);
    const terrainGeo = new THREE.PlaneGeometry(340, 340, 112, 112);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, getTerrainHeight(pos.getX(i), pos.getZ(i)));
    }
    terrainGeo.computeVertexNormals();

    this.terrainMat = paperMaterial({
      map: groundTex,
      normalMap: this.paperMaps.normalMap,
      normalScale: 0.42,
    }) as THREE.MeshLambertMaterial;
    this.propMaterials.push(this.terrainMat);
    this.terrainMesh = new THREE.Mesh(terrainGeo, this.terrainMat);
    this.terrainMesh.receiveShadow = true;
    this.terrainMesh.matrixAutoUpdate = false;
    this.terrainMesh.updateMatrix();
    this.scene.add(this.terrainMesh);

    // 1. Slotted-cross illustrated cardstock pine trees (1 Draw Call)
    this.treeMesh = this.createSlottedPineTrees();
    this.scene.add(this.treeMesh);

    // 2. Curved Shan-Shui ink mountain rim cards (1 Draw Call)
    this.mountainMesh = this.createMountainRimCards();
    this.scene.add(this.mountainMesh);

    // 3. Folded printed military camps (1 Draw Call)
    this.campMesh = this.createPrintedCamps();
    this.scene.add(this.campMesh);

    // Build initial interactive terrain props for 'plains' (ambush forest groves)
    this.ensureThemeProps('plains');

    // Authentic xikhar/papercraft macro tilt-shift post chain + ACES warm paper grade
    this.post = new PaperPost(this.renderer, this.scene, this.camera, {
      focusBand: 0.38,
      ramp: 0.32,
      maxBlur: 12,
      exposure: 0.94,
      contrast: 1.12,
      tint: [1.03, 0.99, 0.96],
      saturation: 0.96,
      edgeLine: 0.2,
      edgeLineColor: '#3a291c',
      ao: 0.12,
      aoRadius: 1.8,
      taps: 14,
      grain: 0.01,
      vignette: 0.05,
    });

    this.applyCameraTransform();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
  }

  private createSlottedPineTrees(): THREE.InstancedMesh {
    const tex = paintCardstockPineTexture(this.paperMaps);
    this.propTextures.push(tex);
    const { material, depthMaterial } = createPapercraftCutoutPropMaterial(
      tex,
      this.paperMaps,
      this.popUpUniforms,
      'bf-pine',
      0.42
    );
    this.propMaterials.push(material, depthMaterial);

    const rand = seededRand(88101);
    const positions: { x: number; z: number; scale: number; rot: number }[] = [];
    for (let i = 0; i < 165; i++) {
      const x = (rand() * 2 - 1) * 124;
      const z = (rand() * 2 - 1) * 118;
      if (Math.abs(x) < 66 && Math.abs(z) < 76) continue;
      positions.push({
        x,
        z,
        scale: 0.9 + rand() * 0.9,
        rot: rand() * Math.PI * 2,
      });
    }

    const geo = buildCrossCardGeometry(4.6, 5.8);
    this.pineGeo = geo;
    this.pineMat = material;
    this.pineDepthMat = depthMaterial;
    const mesh = new THREE.InstancedMesh(geo, material, positions.length);
    mesh.customDepthMaterial = depthMaterial;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < positions.length; i++) {
      const p = positions[i];
      dummy.position.set(p.x, getTerrainHeight(p.x, p.z) - 0.08, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.updateMatrix();
    return mesh;
  }

  private createMountainRimCards(): THREE.InstancedMesh {
    const tex = paintMountainCardTexture(this.paperMaps);
    this.propTextures.push(tex);
    const { material, depthMaterial } = createPapercraftCutoutPropMaterial(
      tex,
      this.paperMaps,
      this.popUpUniforms,
      'bf-mtn',
      0.42
    );
    this.propMaterials.push(material, depthMaterial);

    const spots: { x: number; z: number; rotY: number; sx: number; sy: number }[] = [];
    for (let i = -3; i <= 3; i++) {
      spots.push({ x: i * 32, z: -108, rotY: 0, sx: 1.55, sy: 1.35 + (Math.abs(i) % 2) * 0.35 });
      spots.push({ x: i * 32, z: 108, rotY: Math.PI, sx: 1.55, sy: 1.2 + (Math.abs(i) % 2) * 0.3 });
    }
    for (let j = -2; j <= 2; j++) {
      spots.push({ x: -112, z: j * 34, rotY: Math.PI * 0.5, sx: 1.5, sy: 1.4 });
      spots.push({ x: 112, z: j * 34, rotY: -Math.PI * 0.5, sx: 1.5, sy: 1.35 });
    }

    const geo = buildCurvedStandeeGeometry(28, 17, 2.2);
    const mesh = new THREE.InstancedMesh(geo, material, spots.length);
    mesh.customDepthMaterial = depthMaterial;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      dummy.position.set(s.x, getTerrainHeight(s.x, s.z) - 0.5, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.scale.set(s.sx, s.sy, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.updateMatrix();
    return mesh;
  }

  private createPrintedCamps(): THREE.InstancedMesh {
    const tex = paintCampCardTexture(this.paperMaps);
    this.propTextures.push(tex);
    const { material, depthMaterial } = createPapercraftCutoutPropMaterial(
      tex,
      this.paperMaps,
      this.popUpUniforms,
      'bf-camp',
      0.42
    );
    this.propMaterials.push(material, depthMaterial);

    const spots: { x: number; z: number; scale: number; faction: 0 | 1 }[] = [
      { x: 0, z: 72, scale: 1.35, faction: 0 },
      { x: -18, z: 70, scale: 0.95, faction: 0 },
      { x: 18, z: 70, scale: 0.95, faction: 0 },
      { x: 0, z: -72, scale: 1.35, faction: 1 },
      { x: -18, z: -70, scale: 0.95, faction: 1 },
      { x: 18, z: -70, scale: 0.95, faction: 1 },
    ];

    const geo = buildCrossCardGeometry(9.5, 6.2);
    const mesh = new THREE.InstancedMesh(geo, material, spots.length);
    mesh.customDepthMaterial = depthMaterial;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;

    const dummy = new THREE.Object3D();
    const cCao = new THREE.Color(PAPER_PALETTE.caoMain).lerp(new THREE.Color(0xffffff), 0.45);
    const cYuan = new THREE.Color(PAPER_PALETTE.yuanMain).lerp(new THREE.Color(0xffffff), 0.45);

    for (let i = 0; i < spots.length; i++) {
      const s = spots[i];
      dummy.position.set(s.x, getTerrainHeight(s.x, s.z), s.z);
      dummy.rotation.set(0, s.faction === 0 ? Math.PI : 0, 0);
      dummy.scale.setScalar(s.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, s.faction === 0 ? cCao : cYuan);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.updateMatrix();
    return mesh;
  }

  setCameraShake(x: number, y: number): void {
    this.shakeX = x;
    this.shakeY = y;
  }

  zoom(deltaY: number): void {
    const step = deltaY * 0.045;
    this.targetHeight = Math.max(MIN_CAM_HEIGHT, Math.min(MAX_CAM_HEIGHT, this.targetHeight + step));
  }

  jumpTo(x: number, z: number): void {
    this.desiredTargetX = Math.max(-PAN_LIMIT, Math.min(PAN_LIMIT, x));
    this.desiredTargetZ = Math.max(-PAN_LIMIT, Math.min(PAN_LIMIT, z));
  }

  getGroundFrustumCorners(outXZ: Float32Array): void {
    const ndcX = [-1, 1, 1, -1];
    const ndcY = [1, 1, -1, -1];
    const camPos = this.camera.position;
    this.frustumRay.origin.copy(camPos);

    for (let i = 0; i < 4; i++) {
      this.frustumNdc.set(ndcX[i], ndcY[i], 0.5).unproject(this.camera);
      this.frustumDir.subVectors(this.frustumNdc, camPos).normalize();
      this.frustumRay.direction.copy(this.frustumDir);
      const hit = this.frustumRay.intersectPlane(this.frustumPlane, this.frustumHit);
      if (hit) {
        outXZ[i * 2] = Math.max(-130, Math.min(130, hit.x));
        outXZ[i * 2 + 1] = Math.max(-130, Math.min(130, hit.z));
      } else {
        outXZ[i * 2] = Math.max(-130, Math.min(130, camPos.x + this.frustumDir.x * 180));
        outXZ[i * 2 + 1] = Math.max(-130, Math.min(130, camPos.z + this.frustumDir.z * 180));
      }
    }
  }

  updateCamera(dt: number, input: CameraInputState): void {
    const panSpeed = 16 + this.height * 0.85;
    if (input.rotate !== 0) {
      this.targetYaw += input.rotate * 1.45 * dt;
    }

    if (input.forward !== 0 || input.right !== 0) {
      const sinY = Math.sin(this.targetYaw);
      const cosY = Math.cos(this.targetYaw);
      const moveX = -sinY * input.forward + cosY * input.right;
      const moveZ = -cosY * input.forward - sinY * input.right;
      const len = Math.hypot(moveX, moveZ) || 1;
      this.desiredTargetX += (moveX / len) * panSpeed * dt;
      this.desiredTargetZ += (moveZ / len) * panSpeed * dt;
      this.desiredTargetX = Math.max(-PAN_LIMIT, Math.min(PAN_LIMIT, this.desiredTargetX));
      this.desiredTargetZ = Math.max(-PAN_LIMIT, Math.min(PAN_LIMIT, this.desiredTargetZ));
    }

    const damp = 1 - Math.exp(-10 * dt);
    this.targetX += (this.desiredTargetX - this.targetX) * damp;
    this.targetZ += (this.desiredTargetZ - this.targetZ) * damp;
    this.height += (this.targetHeight - this.height) * damp;
    this.yaw += (this.targetYaw - this.yaw) * damp;

    this.applyCameraTransform();
  }

  private applyCameraTransform(): void {
    const t = (this.height - MIN_CAM_HEIGHT) / (MAX_CAM_HEIGHT - MIN_CAM_HEIGHT);
    const pitchRad = ((MIN_PITCH_DEG + t * (MAX_PITCH_DEG - MIN_PITCH_DEG)) * Math.PI) / 180;
    const horizDist = this.height / Math.tan(pitchRad);
    const groundY = getTerrainHeight(this.targetX, this.targetZ);

    const camX = this.targetX + Math.sin(this.yaw) * horizDist + this.shakeX;
    const camZ = this.targetZ + Math.cos(this.yaw) * horizDist;
    const camY = groundY + this.height + this.shakeY;

    this.camera.position.set(camX, camY, camZ);
    this.focusVec.set(this.targetX, groundY + 0.8, this.targetZ);
    this.camera.lookAt(this.focusVec);
    this.post.focus.copy(this.focusVec);
    fitShadow(this.lights, this.focusVec);
  }

  setShadowQuality(quality: ShadowQuality): void {
    if (quality === 'off') {
      this.renderer.shadowMap.enabled = false;
      this.lights.key.castShadow = false;
      return;
    }
    this.renderer.shadowMap.enabled = true;
    this.lights.key.castShadow = true;
    const size = quality === 'high' ? 2048 : 1024;
    if (this.lights.key.shadow.mapSize.x !== size) {
      this.lights.key.shadow.mapSize.set(size, size);
      if (this.lights.key.shadow.map) {
        this.lights.key.shadow.map.dispose();
        this.lights.key.shadow.map = null;
      }
    }
  }

  setPerformanceMode(mode: PerformanceMode): void {
    this.perfMode = mode;
    const cap = mode === 'eco' ? 1.0 : mode === 'balanced' ? 1.25 : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, cap));
    this.handleResize();
    this.post.o.ao = mode === 'eco' ? 0 : mode === 'balanced' ? 0.12 : 0.16;
    this.post.o.taps = mode === 'eco' ? 10 : mode === 'balanced' ? 14 : 18;
    this.post.o.maxBlur = this.tiltShiftEnabled ? (mode === 'eco' ? 9 : 12) : 0;
    this.post.apply();
  }

  setTiltShift(enabled: boolean): void {
    this.tiltShiftEnabled = enabled;
    this.post.o.maxBlur = enabled ? (this.perfMode === 'eco' ? 9 : 12) : 0;
    this.post.apply();
  }

  private ensureThemeProps(theme: BattleThemeId): void {
    let existing = this.themePropGroups.get(theme);
    if (!existing) {
      existing = new THREE.Group();
      const layout = getBattleTerrain(theme);

      // Ambush forest groves (1 merged ground-circle decal mesh + 1 instanced pine batch)
      if (layout.forests.length > 0 && this.pineGeo && this.pineMat) {
        const ringMat = new THREE.MeshBasicMaterial({
          color: theme === 'wuchao_night' ? 0x2f4732 : 0x4f734e,
          transparent: true,
          opacity: theme === 'wuchao_night' ? 0.34 : 0.24,
          depthWrite: false,
        });
        const rand = seededRand(theme === 'plains' ? 3011 : theme === 'river_ford' ? 3022 : 3033);
        const decalGeos: THREE.BufferGeometry[] = [];
        const treeSpots: { x: number; z: number; scale: number; rot: number }[] = [];
        for (const f of layout.forests) {
          const g = new THREE.CircleGeometry(f.radius, 24);
          g.rotateX(-Math.PI / 2);
          g.translate(f.x, 0.05, f.z);
          decalGeos.push(g);

          const count = Math.round(f.radius * 0.9);
          for (let i = 0; i < count; i++) {
            const ang = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.5;
            const r = f.radius * (0.28 + rand() * 0.6);
            treeSpots.push({
              x: f.x + Math.cos(ang) * r,
              z: f.z + Math.sin(ang) * r,
              scale: 0.72 + rand() * 0.45,
              rot: rand() * Math.PI * 2,
            });
          }
        }
        const decals = new THREE.Mesh(mergeStaticGeometries(decalGeos), ringMat);
        decals.matrixAutoUpdate = false;
        decals.updateMatrix();
        existing.add(decals);

        const grove = new THREE.InstancedMesh(this.pineGeo, this.pineMat, treeSpots.length);
        grove.customDepthMaterial = this.pineDepthMat ?? undefined;
        grove.castShadow = true;
        grove.receiveShadow = true;
        grove.matrixAutoUpdate = false;
        const dummy = new THREE.Object3D();
        for (let i = 0; i < treeSpots.length; i++) {
          const p = treeSpots[i];
          dummy.position.set(p.x, getTerrainHeight(p.x, p.z) - 0.08, p.z);
          dummy.rotation.set(0, p.rot, 0);
          dummy.scale.setScalar(p.scale);
          dummy.updateMatrix();
          grove.setMatrixAt(i, dummy.matrix);
        }
        grove.instanceMatrix.needsUpdate = true;
        grove.updateMatrix();
        existing.add(grove);
      }

      // River ford: flowing ink-wash water ribbon + batched wooden bridge decks & railings (2 DC)
      if (layout.water) {
        const wDepth = layout.water.zMax - layout.water.zMin;
        const waterGeo = new THREE.PlaneGeometry(240, wDepth);
        waterGeo.rotateX(-Math.PI / 2);
        const waterMat = createInkWaterMaterial(this.uWaterTime);
        const waterMesh = new THREE.Mesh(waterGeo, waterMat);
        waterMesh.position.set(0, 0.08, (layout.water.zMin + layout.water.zMax) * 0.5);
        waterMesh.renderOrder = 1;
        waterMesh.matrixAutoUpdate = false;
        waterMesh.updateMatrix();
        existing.add(waterMesh);

        const deckMat = paperMaterial({ color: '#a87d52' });
        const railMat = paperMaterial({ color: '#5e3e24' });
        const deckGeos: THREE.BufferGeometry[] = [];
        const railGeos: THREE.BufferGeometry[] = [];
        for (const b of layout.water.bridges) {
          const bw = b.halfW * 2;
          const dGeo = new THREE.BoxGeometry(bw, 0.28, wDepth + 2.4);
          dGeo.translate(b.x, 0.14, 0);
          deckGeos.push(dGeo);

          for (const side of [-1, 1]) {
            const rGeo = new THREE.BoxGeometry(0.42, 0.85, wDepth + 2.4);
            rGeo.translate(b.x + side * (b.halfW - 0.25), 0.55, 0);
            railGeos.push(rGeo);
          }
        }
        const deckMesh = new THREE.Mesh(mergeStaticGeometries(deckGeos), deckMat);
        deckMesh.castShadow = true;
        deckMesh.receiveShadow = true;
        deckMesh.matrixAutoUpdate = false;
        deckMesh.updateMatrix();
        existing.add(deckMesh);

        const railMesh = new THREE.Mesh(mergeStaticGeometries(railGeos), railMat);
        railMesh.castShadow = true;
        railMesh.matrixAutoUpdate = false;
        railMesh.updateMatrix();
        existing.add(railMesh);
      }

      // Fortress: batched folded wooden palisade ramparts leaving wide gates (2 DC)
      if (layout.walls.length > 0) {
        const wallMat = paperMaterial({ color: '#7c5636' });
        const capMat = paperMaterial({ color: '#4a311e' });
        const bodyGeos: THREE.BufferGeometry[] = [];
        const capGeos: THREE.BufferGeometry[] = [];
        for (const w of layout.walls) {
          const ww = w.xMax - w.xMin;
          const wd = w.zMax - w.zMin;
          const cx = (w.xMin + w.xMax) * 0.5;
          const cz = (w.zMin + w.zMax) * 0.5;

          const bGeo = new THREE.BoxGeometry(ww, 3.2, wd);
          bGeo.translate(cx, 1.6, cz);
          bodyGeos.push(bGeo);

          const tGeo = new THREE.BoxGeometry(ww + 0.5, 0.48, wd + 0.5);
          tGeo.translate(cx, 3.32, cz);
          capGeos.push(tGeo);

          for (const ex of [w.xMin + 0.8, w.xMax - 0.8]) {
            const pGeo = new THREE.BoxGeometry(1.6, 4.4, wd + 1.0);
            pGeo.translate(ex, 2.2, cz);
            capGeos.push(pGeo);
          }
        }
        const wallBody = new THREE.Mesh(mergeStaticGeometries(bodyGeos), wallMat);
        wallBody.castShadow = true;
        wallBody.receiveShadow = true;
        wallBody.matrixAutoUpdate = false;
        wallBody.updateMatrix();
        existing.add(wallBody);

        const wallCaps = new THREE.Mesh(mergeStaticGeometries(capGeos), capMat);
        wallCaps.castShadow = true;
        wallCaps.matrixAutoUpdate = false;
        wallCaps.updateMatrix();
        existing.add(wallCaps);
      }

      // Wuchao night raid: 1 merged base mesh + 1 instanced animated flame batch (2 DC)
      if (layout.braziers.length > 0) {
        const baseMat = paperMaterial({ color: '#5c3c22' });
        const baseGeos: THREE.BufferGeometry[] = [];
        this.brazierSpots = layout.braziers.map((br) => ({ x: br.x, z: br.z }));
        for (let i = 0; i < layout.braziers.length; i++) {
          const br = layout.braziers[i];
          const sGeo = new THREE.CylinderGeometry(1.3, 1.6, 1.4, 8);
          sGeo.translate(br.x, 0.7, br.z);
          baseGeos.push(sGeo);
        }
        const basesMesh = new THREE.Mesh(mergeStaticGeometries(baseGeos), baseMat);
        basesMesh.castShadow = true;
        basesMesh.matrixAutoUpdate = false;
        basesMesh.updateMatrix();
        existing.add(basesMesh);

        const flameGeo = new THREE.ConeGeometry(1.25, 3.8, 5);
        const flameMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const flames = new THREE.InstancedMesh(flameGeo, flameMat, layout.braziers.length);
        const hotCol = new THREE.Color(0xf4a236);
        const redCol = new THREE.Color(0xd94826);
        for (let i = 0; i < layout.braziers.length; i++) {
          const br = layout.braziers[i];
          this.brazierDummy.position.set(br.x, 2.8, br.z);
          this.brazierDummy.rotation.set(0, i * 0.7, 0);
          this.brazierDummy.scale.set(1, 1, 1);
          this.brazierDummy.updateMatrix();
          flames.setMatrixAt(i, this.brazierDummy.matrix);
          flames.setColorAt(i, i % 2 === 0 ? hotCol : redCol);
        }
        flames.instanceMatrix.needsUpdate = true;
        if (flames.instanceColor) flames.instanceColor.needsUpdate = true;
        existing.add(flames);
        this.brazierFlameMesh = flames;
      }

      this.themePropGroups.set(theme, existing);
      this.scene.add(existing);
    }

    this.themePropGroups.forEach((grp, id) => {
      grp.visible = id === theme;
    });
  }

  setBattleTheme(theme: BattleThemeId): void {
    this.ensureThemeProps(theme);
    if (this.currentTheme === theme && this.themeGroundTextures.has(theme)) return;
    this.currentTheme = theme;

    let groundTex = this.themeGroundTextures.get(theme);
    if (!groundTex) {
      groundTex = paintBattlefieldGroundTexture(this.paperMaps, theme);
      this.themeGroundTextures.set(theme, groundTex);
    }
    this.terrainMat.map = groundTex;
    this.terrainMat.needsUpdate = true;

    if (theme === 'wuchao_night') {
      this.scene.background = new THREE.Color('#272b3a');
      this.lights.key.color.set('#ffb46b');
      this.lights.key.intensity = 2.15;
      this.lights.fill.color.set('#6e82ad');
      this.lights.fill.intensity = 0.85;
      this.lights.sky.color.set('#5a6b8f');
      this.lights.sky.groundColor.set('#3a2c22');
      this.lights.sky.intensity = 0.55;
      this.post.o.exposure = 0.88;
      this.post.o.contrast = 1.18;
      this.post.o.tint = [1.06, 0.96, 0.92];
      this.post.o.shadowTint = '#1d2236';
      this.post.o.haze = '#2b3042';
      this.post.o.hazeAmount = 0.36;
      this.post.o.vignette = 0.18;
    } else if (theme === 'river_ford') {
      this.scene.background = new THREE.Color('#dde5df');
      this.lights.key.color.set('#f7ecd6');
      this.lights.key.intensity = 2.55;
      this.lights.fill.color.set('#cfe0e3');
      this.lights.fill.intensity = 1.05;
      this.lights.sky.color.set('#e5f0ee');
      this.lights.sky.groundColor.set('#8f9e95');
      this.lights.sky.intensity = 0.5;
      this.post.o.exposure = 0.95;
      this.post.o.contrast = 1.08;
      this.post.o.tint = [0.98, 1.01, 1.02];
      this.post.o.shadowTint = '#5e7375';
      this.post.o.haze = '#d4e0dc';
      this.post.o.hazeAmount = 0.3;
      this.post.o.vignette = 0.06;
    } else if (theme === 'fortress') {
      this.scene.background = new THREE.Color('#e6d5b8');
      this.lights.key.color.set('#ffd09a');
      this.lights.key.intensity = 2.95;
      this.lights.fill.color.set('#e8cda8');
      this.lights.fill.intensity = 0.9;
      this.lights.sky.color.set('#fae8cc');
      this.lights.sky.groundColor.set('#9e7e58');
      this.lights.sky.intensity = 0.44;
      this.post.o.exposure = 0.93;
      this.post.o.contrast = 1.15;
      this.post.o.tint = [1.05, 0.98, 0.93];
      this.post.o.shadowTint = '#6b4c30';
      this.post.o.haze = '#dfd0b4';
      this.post.o.hazeAmount = 0.2;
      this.post.o.vignette = 0.09;
    } else {
      this.scene.background = new THREE.Color('#efe4cd');
      this.lights.key.color.set('#ffdcb2');
      this.lights.key.intensity = 2.85;
      this.lights.fill.color.set('#f2dcc2');
      this.lights.fill.intensity = 0.95;
      this.lights.sky.color.set('#fff2dc');
      this.lights.sky.groundColor.set('#b89f7c');
      this.lights.sky.intensity = 0.46;
      this.post.o.exposure = 0.94;
      this.post.o.contrast = 1.12;
      this.post.o.tint = [1.03, 0.99, 0.96];
      this.post.o.shadowTint = '#6d4b30';
      this.post.o.haze = '#efe4cd';
      this.post.o.hazeAmount = 0.14;
      this.post.o.vignette = 0.05;
    }
    this.post.apply();
  }

  getSceneDrawCalls(): number {
    return this.post.lastSceneDrawCalls;
  }

  render(time = 0): void {
    this.uWaterTime.value = time;
    if (this.currentTheme === 'wuchao_night' && this.brazierFlameMesh && this.brazierSpots.length > 0) {
      for (let i = 0; i < this.brazierSpots.length; i++) {
        const br = this.brazierSpots[i];
        const sy = 0.78 + Math.sin(time * 9.5 + i * 1.9) * 0.3;
        this.brazierDummy.position.set(br.x, 2.8, br.z);
        this.brazierDummy.rotation.set(0, i * 0.7, 0);
        this.brazierDummy.scale.set(1, sy, 1);
        this.brazierDummy.updateMatrix();
        this.brazierFlameMesh.setMatrixAt(i, this.brazierDummy.matrix);
      }
      this.brazierFlameMesh.instanceMatrix.needsUpdate = true;
    }
    this.post.render(time);
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.post.setSize(w, h);
  }

  dispose(): void {
    this.resizeObserver.disconnect();
    this.post.dispose();
    this.treeMesh.geometry.dispose();
    this.mountainMesh.geometry.dispose();
    this.campMesh.geometry.dispose();
    this.terrainMesh.geometry.dispose();
    for (let i = 0; i < this.propMaterials.length; i++) this.propMaterials[i].dispose();
    for (let i = 0; i < this.propTextures.length; i++) this.propTextures[i].dispose();
    this.themeGroundTextures.forEach((tex) => tex.dispose());
    this.themeGroundTextures.clear();
    this.themePropGroups.forEach((grp) => {
      grp.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.geometry !== this.pineGeo) obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m !== this.pineMat && m !== this.pineDepthMat) m.dispose();
          });
        }
      });
      this.scene.remove(grp);
    });
    this.themePropGroups.clear();
    this.brazierFlameMesh = null;
    this.brazierSpots = [];
    this.paperMaps.colorMap.dispose();
    this.paperMaps.normalMap.dispose();
    this.paperMaps.contactShadowMap.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
