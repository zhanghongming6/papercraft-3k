import * as THREE from 'three';
import type { CampaignState, MapNodeState } from '../core/campaign/CampaignState';
import { BUILDING_CONFIGS, type NodeBuildingId } from '../core/data/guanduMap';
import { SCENARIOS, getScenarioConfig, type ScenarioConfig, type ScenarioId } from '../core/data/scenarios';
import {
  PAPER_PALETTE,
  createInkWaterMaterial,
  createPostRoadMaterial,
  type PaperTextureSet,
} from './PaperMaterials';
import type { PerformanceMode, ShadowQuality } from './SceneManager';
import {
  PaperPost,
  boxFold,
  crossCard,
  fitShadow,
  hinge,
  layeredCard,
  makeCard,
  paperLights,
  paperMaterial,
  platform,
  type CardOutline,
  type CardPaintFn as CardPainter,
  type HingeHandle,
  type PaperLightsRig,
} from './papercraft/paperkit-3d.js';

interface NodeVisual {
  id: number;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  bannerMat: THREE.MeshLambertMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  fogGroup: THREE.Group;
  revealAnim: number;
  labelSprite: THREE.Sprite;
  lastOwner: number | null;
  lastTag: string;
  buildingType: NodeBuildingId | null;
  buildingHinge: HingeHandle | null;
  sabotageFlames: THREE.Group;
  fxRing: THREE.Mesh;
  fxRingMat: THREE.MeshBasicMaterial;
  fxRingAge: number;
  wuchaoFlames?: THREE.Group;
}

interface LegionVisual {
  id: string;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  unsupplyRing: THREE.Mesh;
  sealRing: THREE.Mesh;
  curX: number;
  curZ: number;
  startX: number;
  startZ: number;
  targetX: number;
  targetZ: number;
  hopT: number;
  lastMovesLeft: number;
  initialized: boolean;
}

interface RoadVisual {
  fromId: number;
  toId: number;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
}

const RIVER_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-115, 0, -10),
  new THREE.Vector3(-56, 0, -5),
  new THREE.Vector3(-30, 0, -3.2),
  new THREE.Vector3(-12, 0, -1.6),
  new THREE.Vector3(6, 0, -9.5),
  new THREE.Vector3(24, 0, -10.5),
  new THREE.Vector3(58, 0, -22),
  new THREE.Vector3(115, 0, -36),
]);

const RIVER_SAMPLES = RIVER_CURVE.getPoints(140);

function getRiverDist(x: number, z: number): number {
  let minD2 = Infinity;
  for (let i = 0; i < RIVER_SAMPLES.length; i++) {
    const p = RIVER_SAMPLES[i];
    const dx = x - p.x;
    const dz = z - p.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function isObjectChainVisible(obj: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (!cur.visible) return false;
    cur = cur.parent;
  }
  return true;
}

function makeNameSprite(name: string, tag: string, ownerColor: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(246, 238, 222, 0.96)';
  ctx.strokeStyle = ownerColor;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.roundRect(16, 12, 224, 72, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2d2219';
  ctx.font = 'bold 34px "Noto Serif SC", "Microsoft YaHei", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 128, 38);

  ctx.fillStyle = '#5c4d3e';
  ctx.font = '20px "Noto Serif SC", "Microsoft YaHei", serif';
  ctx.fillText(tag, 128, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(9.4, 3.5, 1);
  return sprite;
}

/**
 * Paint a continuous 2048x1728 illustrated Guandu Xuan-paper ground map.
 * No book or table border visible in frame (xikhar/papercraft look.md).
 */
function paintCampaignMapTexture(
  paperMaps: PaperTextureSet,
  sealText: string
): THREE.CanvasTexture {
  const w = 1536;
  const h = 1280;
  const mapW = 240;
  const mapH = 200;
  const rand = seededRand(20010);

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;

  const pat = g.createPattern(paperMaps.sheet, 'repeat');
  if (pat) {
    g.fillStyle = pat;
    g.fillRect(0, 0, w, h);
  } else {
    g.fillStyle = '#efe3cc';
    g.fillRect(0, 0, w, h);
  }

  const toPx = (wx: number, wz: number): [number, number] => [
    (wx / mapW + 0.5) * w,
    (wz / mapH + 0.5) * h,
  ];

  // Layered watercolor region washes (Central Plains cream, Northern Taihang sage, ochre contours)
  const washes: [number, number, number, string][] = [
    [-42, -32, 34, 'rgba(130, 152, 118, 0.24)'],
    [-20, -40, 28, 'rgba(142, 160, 122, 0.22)'],
    [28, -32, 30, 'rgba(196, 174, 130, 0.20)'],
    [0, 12, 38, 'rgba(218, 196, 152, 0.16)'],
    [20, 24, 28, 'rgba(176, 190, 146, 0.18)'],
    [-34, 22, 26, 'rgba(196, 172, 134, 0.16)'],
  ];
  for (const [wx, wz, wr, col] of washes) {
    const [px, py] = toPx(wx, wz);
    const r = (wr / mapW) * w;
    const gr = g.createRadialGradient(px, py, r * 0.1, px, py, r);
    gr.addColorStop(0, col);
    gr.addColorStop(1, 'rgba(240, 228, 204, 0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(px, py, r, 0, Math.PI * 2);
    g.fill();
  }

  // Hand-drawn subtle ink contour rings in the northern/western hills
  g.strokeStyle = 'rgba(120, 96, 68, 0.16)';
  g.lineWidth = 2;
  for (const [cx, cz, rx, rz] of [
    [-28, -28, 24, 16],
    [-44, -10, 18, 22],
    [36, -26, 20, 14],
    [0, 36, 22, 12],
  ]) {
    const [px, py] = toPx(cx, cz);
    for (let k = 1; k <= 3; k++) {
      g.beginPath();
      g.ellipse(
        px,
        py,
        ((rx * k) / 3 / mapW) * w,
        ((rz * k) / 3 / mapH) * h,
        0.2,
        0,
        Math.PI * 2
      );
      g.stroke();
    }
  }

  // Painted Yellow River bed + ink shoreline ripples
  const traceRiver = () => {
    g.beginPath();
    RIVER_SAMPLES.forEach((pt, idx) => {
      const [px, py] = toPx(pt.x, pt.z);
      if (idx === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    });
  };
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  traceRiver();
  g.strokeStyle = 'rgba(176, 152, 114, 0.55)';
  g.lineWidth = 58;
  g.stroke();

  traceRiver();
  g.strokeStyle = '#739aa6';
  g.lineWidth = 42;
  g.stroke();

  traceRiver();
  g.strokeStyle = '#4e7c8c';
  g.lineWidth = 24;
  g.stroke();

  g.strokeStyle = 'rgba(244, 236, 220, 0.55)';
  g.lineWidth = 2.5;
  g.setLineDash([18, 16]);
  traceRiver();
  g.stroke();
  g.restore();

  // Scattered subtle ink grass/reed marks
  for (let i = 0; i < 650; i++) {
    const px = rand() * w;
    const py = rand() * h;
    g.strokeStyle = rand() > 0.4 ? 'rgba(92, 108, 74, 0.25)' : 'rgba(110, 86, 60, 0.20)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px + (rand() - 0.5) * 6, py - 5 - rand() * 5);
    g.stroke();
  }

  // Traditional vermilion compass/seal stamp in far southeast corner
  const [sx, sy] = toPx(50, 38);
  g.save();
  g.strokeStyle = 'rgba(166, 44, 43, 0.42)';
  g.lineWidth = 3;
  g.strokeRect(sx - 28, sy - 28, 56, 56);
  g.fillStyle = 'rgba(166, 44, 43, 0.45)';
  g.font = 'bold 26px "Noto Serif SC", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(sealText, sx, sy);
  g.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ---------- Hand-painted cardstock collage painters (paperkit-2d P API) ----------

function makeWallPainter(
  wallBase: string,
  trimColor: string,
  hasArchGate: boolean,
  hasWindows: boolean
): CardPainter {
  return (P) => {
    P.gradient(wallBase, '#c8b496', 0);
    P.marks('brick', { color: '#7a644b', alpha: 0.22, size: 0.09, density: 1.0 });
    P.draw((g) => {
      const { x0, y0, w, h } = P.box;
      // Timber framing pillars
      g.fillStyle = '#6c492e';
      g.fillRect(x0 + w * 0.04, y0, w * 0.07, h);
      g.fillRect(x0 + w * 0.89, y0, w * 0.07, h);
      // Horizontal cornice band
      g.fillStyle = trimColor;
      g.fillRect(x0, y0 + h * 0.78, w, h * 0.14);
      g.strokeStyle = '#3a2819';
      g.lineWidth = 2.5 * (P.px || 1);
      g.beginPath();
      g.moveTo(x0, y0 + h * 0.78);
      g.lineTo(x0 + w, y0 + h * 0.78);
      g.stroke();

      if (hasArchGate) {
        const gw = w * 0.34;
        const gh = h * 0.56;
        g.fillStyle = '#352417';
        g.beginPath();
        g.moveTo(x0 + (w - gw) * 0.5, y0);
        g.lineTo(x0 + (w - gw) * 0.5, y0 + gh * 0.6);
        g.arc(x0 + w * 0.5, y0 + gh * 0.6, gw * 0.5, Math.PI, 0, true);
        g.lineTo(x0 + (w + gw) * 0.5, y0);
        g.closePath();
        g.fill();
        g.strokeStyle = '#a88346';
        g.lineWidth = 3 * (P.px || 1);
        g.stroke();
      }
    });
    if (hasWindows) {
      P.glow((g) => {
        const { x0, y0, w, h } = P.box;
        g.fillStyle = '#ffcb6b';
        for (const fx of [0.22, 0.7]) {
          g.fillRect(x0 + w * fx, y0 + h * 0.38, w * 0.11, h * 0.22);
        }
      });
    }
    P.innerShade('#4c3018', { dx: 0.02, dy: -0.02, blurPx: 8, alpha: 0.3 });
  };
}

function makeRoofPainter(roofHex: string): CardPainter {
  const darkHex =
    roofHex === '#2b4c7e' ? '#1c3357' : roofHex === '#a62c2b' ? '#6e1b1a' : '#7a591e';
  return (P) => {
    P.gradient(darkHex, roofHex, 0);
    P.marks('scallop', { color: 'rgba(255,244,220,0.34)', alpha: 0.55, size: 0.13, density: 1.3 });
    P.draw((g) => {
      const { x0, y0, w, h } = P.box;
      g.fillStyle = '#d4af37';
      g.fillRect(x0, y0 + h * 0.88, w, h * 0.1);
    });
    P.innerShade('#2a180d', { dx: 0.02, dy: -0.02, blurPx: 8, alpha: 0.35 });
  };
}

function makeWallCardPainter(): CardPainter {
  return (P) => {
    P.gradient('#dcd0b8', '#b8a589', 0);
    P.marks('brick', { color: '#6b5640', alpha: 0.28, size: 0.12, density: 1.2 });
    P.innerShade('#3b2818', { dx: 0.015, dy: -0.02, blurPx: 6, alpha: 0.28 });
  };
}

function makeWoodPlankPainter(): CardPainter {
  return (P) => {
    P.gradient('#a47a50', '#7a5636', 0);
    P.marks('stripe', { color: '#4d331d', alpha: 0.35, size: 0.1, density: 1.4 });
  };
}

function makePinePainter(variant: number): CardPainter {
  const bases = ['#48694a', '#527450', '#3f5c44'];
  const his = ['#7ba072', '#89ad7d', '#6f9268'];
  const base = bases[variant % bases.length];
  const hi = his[variant % his.length];
  return (P) => {
    P.gradient(hi, base, 0);
    P.marks('leaf', { color: '#2b402c', alpha: 0.38, size: 0.08, density: 1.3 });
    P.draw((g) => {
      const { x0, y0, w, h } = P.box;
      // Trunk
      g.fillStyle = '#6c492e';
      g.fillRect(x0 + w * 0.42, y0, w * 0.16, h * 0.24);
    });
    P.innerShade('#253625', { dx: 0.03, dy: -0.02, blurPx: 8, alpha: 0.35 });
  };
}

const PINE_OUTLINE: CardOutline = [
  [-0.25, 0],
  [0.25, 0],
  [0.25, 0.7],
  [1.95, 0.8],
  [1.15, 2.05],
  [1.65, 2.15],
  [0.85, 3.3],
  [1.2, 3.4],
  [0, 5.1],
  [-1.2, 3.4],
  [-0.85, 3.3],
  [-1.65, 2.15],
  [-1.15, 2.05],
  [-1.95, 0.8],
  [-0.25, 0.7],
];

function makeMountainPainter(base: string, hi: string): CardPainter {
  return (P) => {
    P.gradient(hi, base, 0);
    P.marks('hatch', { color: '#2e3a2f', alpha: 0.14, size: 0.06, density: 1.0, angle: 0.3 });
    P.innerShade('#263228', { dx: 0.03, dy: -0.02, blurPx: 10, alpha: 0.3 });
  };
}

function makeCloudPainter(): CardPainter {
  return (P) => {
    P.gradient('#fcf8ee', '#e6dac4', 0);
    P.innerShade('#a6967a', { dx: 0.02, dy: -0.02, blurPx: 8, alpha: 0.2 });
  };
}

function makeArmyPainter(faction: 0 | 1): CardPainter {
  const main = faction === 0 ? '#2b4c7e' : '#a62c2b';
  const accent = faction === 0 ? '#d4af37' : '#e6c27a';
  return (P) => {
    P.gradient(main, '#2c1f1a', 0);
    P.draw((g) => {
      const { x0, y0, w, h } = P.box;
      // Stylized horse & rider highlight bands
      g.fillStyle = '#735338';
      g.fillRect(x0 + w * 0.12, y0 + h * 0.12, w * 0.76, h * 0.32);
      // Gilded armor crest & shoulder band
      g.fillStyle = accent;
      g.fillRect(x0 + w * 0.28, y0 + h * 0.5, w * 0.44, h * 0.1);
      g.beginPath();
      g.arc(x0 + w * 0.5, y0 + h * 0.76, w * 0.14, 0, Math.PI * 2);
      g.fill();
    });
    P.innerShade('#241610', { dx: 0.02, dy: -0.02, blurPx: 8, alpha: 0.35 });
  };
}

const ARMY_OUTLINE: CardOutline = [
  [-1.5, 0],
  [1.5, 0],
  [1.35, 0.55],
  [1.05, 1.1],
  [1.35, 2.35],
  [0.75, 2.9],
  [0.45, 3.8],
  [0, 4.35],
  [-0.45, 3.8],
  [-0.75, 2.9],
  [-1.35, 2.35],
  [-1.05, 1.1],
  [-1.35, 0.55],
];

function buildCurvedRoadRibbon(
  a: MapNodeState,
  b: MapNodeState
): { geo: THREE.BufferGeometry; length: number } {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const rawLen = Math.hypot(dx, dz) || 1;
  const bendSign = (a.id + b.id) % 2 === 0 ? 1 : -1;
  const bendAmt = Math.min(3.4, rawLen * 0.09) * bendSign;
  const midX = (a.x + b.x) * 0.5 - (dz / rawLen) * bendAmt;
  const midZ = (a.z + b.z) * 0.5 + (dx / rawLen) * bendAmt;

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(a.x, 0, a.z),
    new THREE.Vector3(midX, 0, midZ),
    new THREE.Vector3(b.x, 0, b.z),
  ]);
  const length = curve.getLength();
  const segs = 22;
  const halfW = 0.92;
  const positions = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const nx = -tan.z;
    const nz = tan.x;
    const nLen = Math.hypot(nx, nz) || 1;
    const rx = (nx / nLen) * halfW;
    const rz = (nz / nLen) * halfW;

    const vi = i * 2;
    positions[vi * 3] = pt.x + rx;
    positions[vi * 3 + 1] = 0.08;
    positions[vi * 3 + 2] = pt.z + rz;
    uvs[vi * 2] = t;
    uvs[vi * 2 + 1] = 0;

    positions[(vi + 1) * 3] = pt.x - rx;
    positions[(vi + 1) * 3 + 1] = 0.08;
    positions[(vi + 1) * 3 + 2] = pt.z - rz;
    uvs[(vi + 1) * 2] = t;
    uvs[(vi + 1) * 2 + 1] = 1;

    if (i < segs) {
      indices.push(vi, vi + 2, vi + 1, vi + 1, vi + 2, vi + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, length };
}

function buildRiverRibbon(): THREE.Mesh {
  const segs = 96;
  const halfW = 3.2;
  const positions = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const pt = RIVER_CURVE.getPointAt(t);
    const tan = RIVER_CURVE.getTangentAt(t);
    const nx = -tan.z;
    const nz = tan.x;
    const nLen = Math.hypot(nx, nz) || 1;
    const rx = (nx / nLen) * halfW;
    const rz = (nz / nLen) * halfW;

    const vi = i * 2;
    positions[vi * 3] = pt.x + rx;
    positions[vi * 3 + 1] = 0.04;
    positions[vi * 3 + 2] = pt.z + rz;
    uvs[vi * 2] = t;
    uvs[vi * 2 + 1] = 0;

    positions[(vi + 1) * 3] = pt.x - rx;
    positions[(vi + 1) * 3 + 1] = 0.04;
    positions[(vi + 1) * 3 + 2] = pt.z - rz;
    uvs[(vi + 1) * 2] = t;
    uvs[(vi + 1) * 2 + 1] = 1;

    if (i < segs) {
      indices.push(vi, vi + 2, vi + 1, vi + 1, vi + 2, vi + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo);
}

export class CampaignRenderer {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly canvas: HTMLCanvasElement;
  private readonly paperMaps: PaperTextureSet;
  private readonly lights: PaperLightsRig;
  private readonly post: PaperPost;
  private readonly onNodeInteract: (
    nodeId: number,
    button: 'left' | 'right',
    clickedLegionId?: string
  ) => void;

  private readonly nodeVisuals = new Map<number, NodeVisual>();
  private readonly legionVisuals = new Map<string, LegionVisual>();
  private readonly roadVisuals: RoadVisual[] = [];
  private readonly envHinges: HingeHandle[] = [];
  private readonly scenarioHinges: HingeHandle[] = [];
  private readonly scenarioGroundTextures = new Map<ScenarioId, THREE.CanvasTexture>();
  private readonly groundMat: THREE.MeshLambertMaterial;
  private builtScenarioId: ScenarioId | null = null;
  private scenarioPopTimer = 3.0;

  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly hitMeshes: THREE.Object3D[] = [];
  private readonly legionHitMeshes: THREE.Object3D[] = [];
  private readonly resizeObserver: ResizeObserver;
  private readonly uTime = { value: 0 };
  private readonly focusVec = new THREE.Vector3();

  private enabled = false;
  private elapsed = 0;
  private hoveredNodeId: number | null = null;
  private camTargetX = 0;
  private camTargetZ = -2;
  private desiredTargetX = 0;
  private desiredTargetZ = -2;
  private camHeight = 84;

  private readonly keys = new Set<string>();
  private readonly activeLegionIds = new Set<string>();
  private forceShadowRefresh = true;
  private tiltShiftEnabled = true;
  private perfMode: PerformanceMode = 'balanced';
  private midDragging = false;
  private midLastX = 0;
  private midLastY = 0;

  constructor(
    renderer: THREE.WebGLRenderer,
    paperMaps: PaperTextureSet,
    onNodeInteract: (nodeId: number, button: 'left' | 'right', clickedLegionId?: string) => void
  ) {
    this.renderer = renderer;
    this.canvas = renderer.domElement;
    this.paperMaps = paperMaps;
    this.onNodeInteract = onNodeInteract;

    this.scene.background = new THREE.Color('#efe4cd');

    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.5, 420);

    // Authentic papercraft 3-point warm lighting (PCSS hook already installed by SceneManager)
    this.lights = paperLights(this.scene, {
      key: '#ffdcb2',
      keyIntensity: 2.9,
      keyDir: [-0.75, 0.92, 0.58],
      fill: '#f2dcc2',
      fillIntensity: 0.98,
      fillDir: [0.45, 0.5, 1.0],
      sky: '#fff2dc',
      ground: '#b89f7c',
      skyIntensity: 0.48,
      target: new THREE.Vector3(0, 0, -2),
      shadowExtent: 68,
      mapSize: 2048,
      distance: 112,
    });

    // Continuous illustrated Xuan-paper ground map (no book/table border in frame per look.md)
    const mapTex = paintCampaignMapTexture(paperMaps, SCENARIOS.guandu.sealText);
    this.scenarioGroundTextures.set('guandu', mapTex);
    this.groundMat = paperMaterial({
      map: mapTex,
      normalMap: paperMaps.normalMap,
      normalScale: 0.45,
    }) as THREE.MeshLambertMaterial;
    const groundGeo = new THREE.PlaneGeometry(240, 200);
    groundGeo.rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(groundGeo, this.groundMat);
    ground.receiveShadow = true;
    ground.matrixAutoUpdate = false;
    ground.updateMatrix();
    this.scene.add(ground);

    // Subtle animated ink-wash Yellow River shimmer ribbon
    const riverMesh = buildRiverRibbon();
    riverMesh.material = createInkWaterMaterial(this.uTime);
    this.scene.add(riverMesh);

    // Two open cardstock bridges spanning Yellow River (paperkit-3d platform())
    this.addRiverBridge(0.41);
    this.addRiverBridge(0.61);

    // Nested curved Chinese Shan-Shui ink mountain standee cards framing edges
    this.buildMountainRim();

    // 90-degree slotted cross cardstock pine forest (shared 3 painted variants)
    this.buildSlottedPineForest();

    // Authentic macro tilt-shift lens + ACES warm paper grade
    this.post = new PaperPost(this.renderer, this.scene, this.camera, {
      focusBand: 0.38,
      ramp: 0.32,
      maxBlur: 13,
      exposure: 0.94,
      contrast: 1.12,
      tint: [1.03, 0.99, 0.96],
      saturation: 0.96,
      edgeLine: 0.22,
      edgeLineColor: '#3a291c',
      ao: 0.16,
      aoRadius: 1.8,
      grain: 0.01,
      vignette: 0.05,
    });

    this.updateCamera();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.canvas.parentElement ?? document.body);

    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  private addRiverBridge(t: number): void {
    const pt = RIVER_CURVE.getPointAt(t);
    const tan = RIVER_CURVE.getTangentAt(t);
    const bridge = platform({
      w: 3.6,
      d: 7.4,
      h: 1.3,
      paper: this.paperMaps.paper,
      seed: Math.round(t * 1000),
      thickness: 0.16,
      edgeWidth: 0.08,
      paints: {
        face: makeWoodPlankPainter(),
        deck: makeWoodPlankPainter(),
        support: makeWoodPlankPainter(),
      },
      holes: {
        face: [[[-1.0, 0], [1.0, 0], [0.85, 0.85], [-0.85, 0.85]]],
        support: [[[-1.0, -1.3], [1.0, -1.3], [0.85, -0.45], [-0.85, -0.45]]],
      },
      print: { pxPerUnit: 24, effects: 0 },
    });
    const yaw = Math.atan2(tan.x, tan.z);
    const hnd = hinge(bridge, {
      at: new THREE.Vector3(pt.x, 0, pt.z),
      yaw,
      open: 0,
      size: 0.6,
    });
    hnd.set(1, 0.35 + t * 0.4);
    this.envHinges.push(hnd);
    this.scene.add(hnd.group);
  }

  private buildMountainRim(): void {
    const layers = [
      {
        pts: [[-11, 0], [11, 0], [8.5, 4.5], [4.5, 7.6], [1.2, 5.2], [-3.2, 9.2], [-7.5, 5.0]] as CardOutline,
        paint: makeMountainPainter('#728a74', '#b5c7ae'),
        z: 0,
      },
      {
        pts: [[-9.5, 0], [9.5, 0], [6.5, 3.8], [2.4, 6.2], [-1.8, 4.5], [-5.2, 7.1]] as CardOutline,
        paint: makeMountainPainter('#58705b', '#93ab8e'),
        z: 0.75,
      },
    ];
    const template = layeredCard(layers, {
      paper: this.paperMaps.paper,
      thickness: 0.22,
      edgeWidth: 0.1,
      pxPerUnit: 18,
      effects: 0,
      seed: 311,
    });

    const spots: [number, number, number, number][] = [
      [-58, -42, 1.35, 0.16],
      [-40, -50, 1.25, 0.08],
      [-20, -50, 1.2, -0.05],
      [2, -52, 1.25, 0.08],
      [26, -50, 1.2, -0.1],
      [48, -44, 1.3, -0.22],
      [-60, -18, 1.25, 1.35],
      [-60, 12, 1.3, 1.48],
      [-52, 34, 1.25, 1.2],
      [60, -14, 1.25, -1.45],
      [58, 16, 1.25, -1.35],
      [48, 36, 1.2, -1.15],
      [-28, 48, 1.15, 0.08],
      [28, 48, 1.1, -0.08],
    ];

    spots.forEach(([x, z, s, yaw], idx) => {
      const mtn = template.clone();
      mtn.scale.setScalar(s);
      const dist = Math.hypot(x, z - 12);
      const hnd = hinge(mtn, {
        at: new THREE.Vector3(x, 0, z),
        yaw,
        open: 0,
        size: 0.9,
      });
      hnd.set(1, 0.15 + dist * 0.012 + (idx % 3) * 0.04);
      this.envHinges.push(hnd);
      this.scene.add(hnd.group);
    });
  }

  private buildSlottedPineForest(): void {
    const templates = [0, 1, 2].map((v) =>
      crossCard(PINE_OUTLINE, {
        paper: this.paperMaps.paper,
        paint: makePinePainter(v),
        thickness: 0.14,
        edgeWidth: 0.08,
        pxPerUnit: 20,
        effects: 0,
        seed: 701 + v * 17,
      })
    );

    const rand = seededRand(99202);
    const allNodes = [
      ...SCENARIOS.guandu.nodes,
      ...SCENARIOS.chibi.nodes,
      ...SCENARIOS.yiling.nodes,
    ];
    let placed = 0;
    for (let i = 0; i < 720 && placed < 64; i++) {
      const x = (rand() * 2 - 1) * 54;
      const z = (rand() * 2 - 1) * 44;
      if (getRiverDist(x, z) < 6.0) continue;
      let tooClose = false;
      for (let n = 0; n < allNodes.length; n++) {
        if (Math.hypot(x - allNodes[n].x, z - allNodes[n].z) < 7.2) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;
      const tree = templates[placed % 3].clone();
      const sc = 0.72 + rand() * 0.42;
      tree.scale.setScalar(sc);
      const dist = Math.hypot(x, z - 12);
      const hnd = hinge(tree, {
        at: new THREE.Vector3(x, 0, z),
        yaw: rand() * Math.PI * 2,
        open: 0,
        size: 0.45,
      });
      hnd.set(1, 0.25 + dist * 0.011);
      this.envHinges.push(hnd);
      this.scene.add(hnd.group);
      placed++;
    }
  }

  private buildCityStructure(
    node: MapNodeState,
    scenario: ScenarioConfig
  ): {
    group: THREE.Group;
    bannerMat: THREE.MeshLambertMaterial;
  } {
    const group = new THREE.Group();
    const ownerHex =
      node.owner === 0
        ? PAPER_PALETTE.caoMain
        : node.owner === 1
          ? PAPER_PALETTE.yuanMain
          : 0x7b7265;
    const ownerCss = node.owner === 0 ? '#2b4c7e' : node.owner === 1 ? '#a62c2b' : '#7b7265';

    // Contact shadow decal under plinth
    const csSize = node.isCapital ? 12.2 : 9.6;
    const cs = new THREE.Mesh(
      new THREE.PlaneGeometry(csSize, csSize),
      new THREE.MeshBasicMaterial({
        map: this.paperMaps.contactShadowMap,
        transparent: true,
        depthWrite: false,
      })
    );
    cs.rotation.x = -Math.PI / 2;
    cs.position.y = 0.03;
    group.add(cs);

    if (node.isCapital) {
      const palace = boxFold({
        w: 4.8,
        d: 3.8,
        wallH: 4.0,
        roofH: 2.3,
        overhang: 0.45,
        paper: this.paperMaps.paper,
        thickness: 0.16,
        edgeWidth: 0.08,
        seed: node.id * 11,
        paints: {
          front: makeWallPainter('#efe2ca', ownerCss, true, true),
          gable: makeWallPainter('#e6d7bd', ownerCss, false, true),
          roof: makeRoofPainter(ownerCss),
        },
        print: { pxPerUnit: 28, effects: 0 },
      });
      group.add(palace);

      // Front crenellated wall card
      const wallOutline: CardOutline = [
        [-4.2, 0],
        [4.2, 0],
        [4.2, 1.4],
        [3.3, 1.4],
        [3.3, 1.05],
        [2.4, 1.05],
        [2.4, 1.4],
        [1.4, 1.4],
        [1.4, 1.05],
        [-1.4, 1.05],
        [-1.4, 1.4],
        [-2.4, 1.4],
        [-2.4, 1.05],
        [-3.3, 1.05],
        [-3.3, 1.4],
        [-4.2, 1.4],
      ];
      const wall = makeCard(wallOutline, {
        paper: this.paperMaps.paper,
        paint: makeWallCardPainter(),
        thickness: 0.18,
        edgeWidth: 0.07,
        pxPerUnit: 24,
        effects: 0,
        seed: node.id * 19,
      });
      wall.position.set(0, 0, 2.75);
      group.add(wall);
    } else if (node.isWuchao) {
      // Three folded grain storehouses
      for (const [bx, bz] of [
        [-1.85, -0.5],
        [1.85, -0.5],
        [0, 1.5],
      ]) {
        const barn = boxFold({
          w: 2.6,
          d: 2.2,
          wallH: 1.9,
          roofH: 1.3,
          overhang: 0.25,
          paper: this.paperMaps.paper,
          thickness: 0.12,
          edgeWidth: 0.06,
          seed: node.id * 31 + Math.round(bx * 10),
          paints: {
            front: makeWallPainter('#e8d8b6', '#c29944', true, false),
            gable: makeWallPainter('#dfd0ae', '#c29944', false, false),
            roof: makeRoofPainter('#c99d4a'),
          },
          print: { pxPerUnit: 24, effects: 0 },
        });
        barn.position.set(bx, 0, bz);
        group.add(barn);
      }
    } else {
      const isFort = scenario.fortNodeIds.includes(node.id);
      const keep = boxFold({
        w: isFort ? 3.8 : 3.2,
        d: isFort ? 3.4 : 2.8,
        wallH: isFort ? 3.2 : 2.4,
        roofH: isFort ? 1.8 : 1.5,
        overhang: 0.35,
        paper: this.paperMaps.paper,
        thickness: 0.14,
        edgeWidth: 0.07,
        seed: node.id * 13,
        paints: {
          front: makeWallPainter('#eadcc2', ownerCss, true, isFort),
          gable: makeWallPainter('#e2d2b6', ownerCss, false, false),
          roof: makeRoofPainter(ownerCss),
        },
        print: { pxPerUnit: 26, effects: 0 },
      });
      group.add(keep);

      if (isFort) {
        const palisade = makeCard(
          [
            [-3.4, 0],
            [3.4, 0],
            [3.4, 1.35],
            [2.6, 1.8],
            [1.8, 1.35],
            [0.9, 1.8],
            [0, 1.35],
            [-0.9, 1.8],
            [-1.8, 1.35],
            [-2.6, 1.8],
            [-3.4, 1.35],
          ],
          {
            paper: this.paperMaps.paper,
            paint: makeWoodPlankPainter(),
            thickness: 0.12,
            edgeWidth: 0.06,
            pxPerUnit: 20,
            effects: 0,
            seed: node.id * 23,
          }
        );
        palisade.position.set(0, 0, 2.35);
        group.add(palisade);
      }

      if (scenario.pierNodeIds.includes(node.id)) {
        const pier = platform({
          w: 2.2,
          d: 2.0,
          h: 0.85,
          paper: this.paperMaps.paper,
          thickness: 0.1,
          edgeWidth: 0.05,
          paints: {
            face: makeWoodPlankPainter(),
            deck: makeWoodPlankPainter(),
            support: makeWoodPlankPainter(),
          },
          print: { pxPerUnit: 20, effects: 0 },
        });
        pier.position.set(-2.3, 0, 1.6);
        group.add(pier);
      }
    }

    // Dynamic faction banner card (updates color cleanly upon capture)
    const bannerMat = paperMaterial({
      color: ownerHex,
      side: THREE.DoubleSide,
    });
    const pole = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, node.isCapital ? 7.2 : 5.4, 0.16),
      paperMaterial({ color: '#5c4228' })
    );
    pole.position.set(node.isCapital ? 3.2 : 2.3, node.isCapital ? 3.6 : 2.7, 0.2);
    pole.castShadow = true;
    group.add(pole);

    const pennant = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.35), bannerMat);
    pennant.position.set(node.isCapital ? 4.25 : 3.35, node.isCapital ? 6.45 : 4.75, 0.2);
    pennant.castShadow = true;
    group.add(pennant);

    return { group, bannerMat };
  }

  private buildMiniatureStructure(type: NodeBuildingId): THREE.Group {
    const g = new THREE.Group();
    if (type === 'granary') {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.25, 1.9, 8),
        paperMaterial({ color: '#e5d0a1' })
      );
      base.position.y = 0.95;
      base.castShadow = true;
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.45, 1.15, 8),
        paperMaterial({ color: '#c99d4a' })
      );
      roof.position.y = 2.45;
      roof.castShadow = true;
      g.add(base, roof);
    } else if (type === 'market') {
      const stall = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 1.25, 1.6),
        paperMaterial({ color: '#f2e8d5' })
      );
      stall.position.y = 0.625;
      stall.castShadow = true;
      const awning = new THREE.Mesh(
        new THREE.ConeGeometry(1.9, 0.95, 4),
        paperMaterial({ color: '#a62c2b' })
      );
      awning.rotation.y = Math.PI / 4;
      awning.position.y = 1.72;
      awning.castShadow = true;
      const coin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.12, 10),
        paperMaterial({ color: '#d4af37' })
      );
      coin.rotation.x = Math.PI / 2;
      coin.position.set(0, 2.55, 0);
      g.add(stall, awning, coin);
    } else if (type === 'watchtower') {
      const tower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 1.05, 3.3, 4),
        paperMaterial({ color: '#8f6a44' })
      );
      tower.rotation.y = Math.PI / 4;
      tower.position.y = 1.65;
      tower.castShadow = true;
      const deck = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.32, 1.9),
        paperMaterial({ color: '#c7a36e' })
      );
      deck.position.y = 3.25;
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(1.65, 1.1, 4),
        paperMaterial({ color: '#2b4c7e' })
      );
      cap.rotation.y = Math.PI / 4;
      cap.position.y = 3.95;
      cap.castShadow = true;
      g.add(tower, deck, cap);
    } else {
      const shed = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 1.35, 1.7),
        paperMaterial({ color: '#eadbc0' })
      );
      shed.position.y = 0.675;
      shed.castShadow = true;
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(2.75, 0.38, 2.0),
        paperMaterial({ color: '#6c492e' })
      );
      roof.position.y = 1.5;
      roof.castShadow = true;
      const fence = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 0.55, 0.14),
        paperMaterial({ color: '#7c5636' })
      );
      fence.position.set(0, 0.28, 1.35);
      g.add(shed, roof, fence);
    }
    return g;
  }

  private disposeSubtree(root: THREE.Object3D): void {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          const mm = m as THREE.MeshLambertMaterial;
          if (
            mm.map &&
            mm.map !== this.paperMaps.contactShadowMap &&
            mm.map !== this.paperMaps.colorMap
          ) {
            mm.map.dispose();
          }
          m.dispose();
        });
      } else if (obj instanceof THREE.Sprite) {
        obj.material.map?.dispose();
        obj.material.dispose();
      }
    });
  }

  private clearScenarioObjects(): void {
    for (let i = 0; i < this.roadVisuals.length; i++) {
      const r = this.roadVisuals[i];
      this.scene.remove(r.mesh);
      r.mesh.geometry.dispose();
      r.mat.dispose();
    }
    this.roadVisuals.length = 0;

    this.nodeVisuals.forEach((vis) => {
      this.scene.remove(vis.group);
      this.disposeSubtree(vis.group);
    });
    this.nodeVisuals.clear();

    this.legionVisuals.forEach((vis) => {
      this.scene.remove(vis.group);
      this.disposeSubtree(vis.group);
    });
    this.legionVisuals.clear();

    this.hitMeshes.length = 0;
    this.legionHitMeshes.length = 0;
    this.scenarioHinges.length = 0;
    this.hoveredNodeId = null;
  }

  private buildMapObjects(state: CampaignState): void {
    if (this.nodeVisuals.size > 0) return;
    const scenario = state.scenario;

    const seen = new Set<string>();
    for (const node of state.nodes) {
      for (const nbId of node.neighbors) {
        const key = node.id < nbId ? `${node.id}-${nbId}` : `${nbId}-${node.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const nb = state.getNode(nbId);
        if (!nb) continue;
        const { geo, length } = buildCurvedRoadRibbon(node, nb);
        const mat = createPostRoadMaterial(this.uTime);
        mat.uniforms.uRoadLength.value = length;
        const mesh = new THREE.Mesh(geo, mat);
        mesh.renderOrder = 1;
        this.scene.add(mesh);
        this.roadVisuals.push({ fromId: node.id, toId: nb.id, mesh, mat });
      }
    }

    const cloudLayers = [
      {
        pts: [[-4.8, 0], [4.8, 0], [4.2, 2.0], [1.8, 3.0], [-0.4, 2.4], [-2.8, 3.1], [-4.5, 1.8]] as CardOutline,
        paint: makeCloudPainter(),
        z: 0,
      },
      {
        pts: [[-3.6, 0], [3.6, 0], [2.9, 1.6], [0.8, 2.4], [-1.8, 2.2], [-3.2, 1.2]] as CardOutline,
        paint: makeCloudPainter(),
        z: 0.65,
      },
    ];

    for (const node of state.nodes) {
      const { group: cityGroup, bannerMat } = this.buildCityStructure(node, scenario);
      const rootGroup = new THREE.Group();
      rootGroup.position.set(node.x, 0, node.z);

      const dist = Math.hypot(node.x, node.z - 12);
      const hnd = hinge(cityGroup, {
        at: new THREE.Vector3(0, 0, 0),
        open: 0,
        size: 0.65,
      });
      hnd.set(1, 0.08 + dist * 0.01);
      this.scenarioHinges.push(hnd);
      rootGroup.add(hnd.group);

      const ringMat = new THREE.MeshBasicMaterial({
        color: PAPER_PALETTE.caoTrim,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(new THREE.RingGeometry(5.2, 6.4, 32), ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.14;
      rootGroup.add(ringMesh);

      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(6.0, 6.0, 9.5, 12),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.position.y = 4.5;
      hitMesh.userData.nodeId = node.id;
      rootGroup.add(hitMesh);
      this.hitMeshes.push(hitMesh);

      const fogGroup = new THREE.Group();
      const cloud = layeredCard(cloudLayers, {
        paper: this.paperMaps.paper,
        thickness: 0.14,
        edgeWidth: 0.07,
        pxPerUnit: 18,
        effects: 0,
        seed: 500 + node.id,
      });
      cloud.position.set(0, 3.6, 0);
      fogGroup.add(cloud);

      const qSprite = makeNameSprite('迷雾', '未知敌情', '#8c8070');
      qSprite.position.set(0, 8.6, 0);
      qSprite.userData.nodeId = node.id;
      fogGroup.add(qSprite);
      this.hitMeshes.push(qSprite);
      rootGroup.add(fogGroup);

      const ownerColor = node.owner === 0 ? '#2b4c7e' : node.owner === 1 ? '#a62c2b' : '#7b7265';
      const labelSprite = makeNameSprite(node.name, node.tag, ownerColor);
      labelSprite.position.set(0, node.isCapital ? 10.6 : 8.5, 0);
      labelSprite.userData.nodeId = node.id;
      rootGroup.add(labelSprite);
      this.hitMeshes.push(labelSprite);

      let wuchaoFlames: THREE.Group | undefined;
      if (node.isWuchao) {
        wuchaoFlames = new THREE.Group();
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2;
          const flame = new THREE.Mesh(
            new THREE.ConeGeometry(1.1, 4.4, 5),
            new THREE.MeshBasicMaterial({ color: k % 2 === 0 ? 0xf4a236 : 0xd94826 })
          );
          flame.position.set(Math.cos(ang) * 2.2, 2.6, Math.sin(ang) * 2.2);
          wuchaoFlames.add(flame);
        }
        wuchaoFlames.visible = false;
        rootGroup.add(wuchaoFlames);
      }

      const sabotageFlames = new THREE.Group();
      for (let k = 0; k < 5; k++) {
        const ang = (k / 5) * Math.PI * 2;
        const flame = new THREE.Mesh(
          new THREE.ConeGeometry(0.95, 3.6, 5),
          new THREE.MeshBasicMaterial({ color: k % 2 === 0 ? 0xf4a236 : 0xd94826 })
        );
        flame.position.set(Math.cos(ang) * 2.9, 1.9, Math.sin(ang) * 2.9);
        sabotageFlames.add(flame);
      }
      sabotageFlames.visible = false;
      rootGroup.add(sabotageFlames);

      const fxRingMat = new THREE.MeshBasicMaterial({
        color: PAPER_PALETTE.caoTrim,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const fxRing = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.1, 28), fxRingMat);
      fxRing.rotation.x = -Math.PI / 2;
      fxRing.position.y = 0.22;
      fxRing.visible = false;
      rootGroup.add(fxRing);

      this.scene.add(rootGroup);
      this.nodeVisuals.set(node.id, {
        id: node.id,
        group: rootGroup,
        hitMesh,
        bannerMat,
        ringMesh,
        ringMat,
        fogGroup,
        revealAnim: node.revealed ? 1 : 0,
        labelSprite,
        lastOwner: node.owner,
        lastTag: node.tag,
        buildingType: null,
        buildingHinge: null,
        sabotageFlames,
        fxRing,
        fxRingMat,
        fxRingAge: -1,
        wuchaoFlames,
      });
    }
  }

  private getOrCreateLegionVisual(id: string, faction: 0 | 1): LegionVisual {
    const existing = this.legionVisuals.get(id);
    if (existing) return existing;

    const group = new THREE.Group();

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 5.2),
      new THREE.MeshBasicMaterial({
        map: this.paperMaps.contactShadowMap,
        transparent: true,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.04;
    group.add(shadow);

    const fig = crossCard(ARMY_OUTLINE, {
      paper: this.paperMaps.paper,
      paint: makeArmyPainter(faction),
      thickness: 0.16,
      edgeWidth: 0.08,
      pxPerUnit: 28,
      effects: 0,
      seed: faction === 0 ? 801 : 809,
    });
    group.add(fig);

    const ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(2.1, 2.75, 24),
      new THREE.MeshBasicMaterial({
        color: PAPER_PALETTE.caoTrim,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      })
    );
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.12;
    group.add(ringMesh);

    const unsupplyRing = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.3, 24),
      new THREE.MeshBasicMaterial({
        color: 0xd94826,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    unsupplyRing.rotation.x = -Math.PI / 2;
    unsupplyRing.position.y = 0.14;
    group.add(unsupplyRing);

    const sealRing = new THREE.Mesh(
      new THREE.RingGeometry(2.4, 3.5, 6),
      new THREE.MeshBasicMaterial({
        color: 0xa62c2b,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    sealRing.rotation.x = -Math.PI / 2;
    sealRing.position.y = 0.35;
    sealRing.visible = false;
    group.add(sealRing);

    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.6, 5.8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = 2.8;
    hitMesh.userData.legionId = id;
    group.add(hitMesh);
    this.legionHitMeshes.push(hitMesh);

    this.scene.add(group);
    const vis: LegionVisual = {
      id,
      group,
      hitMesh,
      ringMesh,
      unsupplyRing,
      sealRing,
      curX: 0,
      curZ: 0,
      startX: 0,
      startZ: 0,
      targetX: 0,
      targetZ: 0,
      hopT: 1,
      lastMovesLeft: 1,
      initialized: false,
    };
    this.legionVisuals.set(id, vis);
    return vis;
  }

  private handleResize(): void {
    const w = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.post.setSize(w, h);
  }

  private updateCamera(): void {
    const pitch = (52 * Math.PI) / 180;
    const horiz = this.camHeight / Math.tan(pitch);
    this.camera.position.set(this.camTargetX, this.camHeight, this.camTargetZ + horiz);
    this.focusVec.set(this.camTargetX, 0.8, this.camTargetZ);
    this.camera.lookAt(this.focusVec);
    this.post.focus.copy(this.focusVec);
    fitShadow(this.lights, this.focusVec);
  }

  focusOn(x: number, z: number): void {
    this.desiredTargetX = Math.max(-46, Math.min(46, x));
    this.desiredTargetZ = Math.max(-38, Math.min(38, z));
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) {
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
      this.forceShadowRefresh = true;
    } else {
      this.renderer.shadowMap.autoUpdate = true;
      this.renderer.shadowMap.needsUpdate = true;
      this.keys.clear();
      this.midDragging = false;
    }
  }

  setPerformanceMode(mode: PerformanceMode): void {
    this.perfMode = mode;
    this.post.o.ao = mode === 'eco' ? 0 : mode === 'balanced' ? 0.12 : 0.16;
    this.post.o.taps = mode === 'eco' ? 10 : mode === 'balanced' ? 14 : 18;
    this.post.o.maxBlur = this.tiltShiftEnabled ? (mode === 'eco' ? 9 : 13) : 0;
    this.post.apply();
    this.handleResize();
    this.forceShadowRefresh = true;
  }

  setShadowQuality(quality: ShadowQuality): void {
    this.forceShadowRefresh = true;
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

  setTiltShift(enabled: boolean): void {
    this.tiltShiftEnabled = enabled;
    this.post.o.maxBlur = enabled ? (this.perfMode === 'eco' ? 9 : 13) : 0;
    this.post.apply();
  }

  syncAndRender(state: CampaignState, dt: number): void {
    this.elapsed += dt;
    this.uTime.value = this.elapsed;

    if (this.builtScenarioId !== state.scenarioId) {
      this.clearScenarioObjects();
      let tex = this.scenarioGroundTextures.get(state.scenarioId);
      if (!tex) {
        tex = paintCampaignMapTexture(this.paperMaps, getScenarioConfig(state.scenarioId).sealText);
        this.scenarioGroundTextures.set(state.scenarioId, tex);
      }
      this.groundMat.map = tex;
      this.groundMat.needsUpdate = true;
      this.camTargetX = 0;
      this.camTargetZ = -2;
      this.desiredTargetX = 0;
      this.desiredTargetZ = -2;
      this.updateCamera();
      this.scenarioPopTimer = 2.6;
      this.forceShadowRefresh = true;
      this.builtScenarioId = state.scenarioId;
      this.buildMapObjects(state);
    }

    if (this.scenarioPopTimer > 0) {
      this.scenarioPopTimer = Math.max(0, this.scenarioPopTimer - dt);
    }
    let shadowDirty = this.forceShadowRefresh || this.scenarioPopTimer > 0;

    // Update permanent & per-scenario springy pop-up hinges
    for (let i = 0; i < this.envHinges.length; i++) {
      this.envHinges[i].update(dt);
    }
    for (let i = 0; i < this.scenarioHinges.length; i++) {
      this.scenarioHinges[i].update(dt);
    }

    if (this.enabled) {
      let panX = 0;
      let panZ = 0;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) panX -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) panX += 1;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) panZ -= 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) panZ += 1;
      if (panX !== 0 || panZ !== 0) {
        const len = Math.hypot(panX, panZ);
        const speed = 36 + this.camHeight * 0.35;
        this.desiredTargetX = Math.max(-46, Math.min(46, this.desiredTargetX + (panX / len) * speed * dt));
        this.desiredTargetZ = Math.max(-38, Math.min(38, this.desiredTargetZ + (panZ / len) * speed * dt));
      }
      const damp = 1 - Math.exp(-10 * dt);
      if (
        Math.abs(this.desiredTargetX - this.camTargetX) > 0.01 ||
        Math.abs(this.desiredTargetZ - this.camTargetZ) > 0.01
      ) {
        this.camTargetX += (this.desiredTargetX - this.camTargetX) * damp;
        this.camTargetZ += (this.desiredTargetZ - this.camTargetZ) * damp;
        this.updateCamera();
        shadowDirty = true;
      }
    }

    this.buildMapObjects(state);

    const reachable = state.getMoveTargetsForSelected();
    const selectedLeg = state.getLegion(state.selectedLegionId);
    const selectedLegNodeId =
      selectedLeg && selectedLeg.faction === 0 ? selectedLeg.nodeId : null;
    const caoSupply = state.suppliedNodes[0];

    for (let i = 0; i < this.roadVisuals.length; i++) {
      const r = this.roadVisuals[i];
      const isFromSel = selectedLegNodeId !== null && r.fromId === selectedLegNodeId && reachable.has(r.toId);
      const isToSel = selectedLegNodeId !== null && r.toId === selectedLegNodeId && reachable.has(r.fromId);
      if (isFromSel || isToSel) {
        const destId = isFromSel ? r.toId : r.fromId;
        const destNode = state.getNode(destId);
        const isHostile = Boolean(state.getLegionAtNode(destId, 1)) || destNode?.owner === 1;
        r.mat.uniforms.uState.value = isHostile ? 3 : 2;
        r.mat.uniforms.uFlowDir.value = isFromSel ? 1 : -1;
      } else if (caoSupply.has(r.fromId) && caoSupply.has(r.toId)) {
        r.mat.uniforms.uState.value = 1;
        r.mat.uniforms.uFlowDir.value = 1;
      } else {
        r.mat.uniforms.uState.value = 0;
        r.mat.uniforms.uFlowDir.value = 1;
      }
    }

    for (const node of state.nodes) {
      const vis = this.nodeVisuals.get(node.id);
      if (!vis) continue;

      const wantColor =
        node.owner === 0
          ? PAPER_PALETTE.caoMain
          : node.owner === 1
            ? PAPER_PALETTE.yuanMain
            : 0x7b7265;
      vis.bannerMat.color.setHex(wantColor);

      // Refresh nameplate sprite dynamically on capture, building, sabotage, or seal
      const enemyHere = state.getLegionAtNode(node.id, 1);
      let displayTag = node.tag;
      if (node.building) {
        displayTag += `·${BUILDING_CONFIGS[node.building].shortTag}`;
      }
      if (node.sabotagedTurns > 0) {
        displayTag += '·火袭';
      }
      if (enemyHere && enemyHere.sealedTurns > 0) {
        displayTag += '·断道';
      }
      if (vis.lastOwner !== node.owner || vis.lastTag !== displayTag) {
        shadowDirty = true;
        vis.lastOwner = node.owner;
        vis.lastTag = displayTag;
        const ownerColor = node.owner === 0 ? '#2b4c7e' : node.owner === 1 ? '#a62c2b' : '#7b7265';
        const oldIdx = this.hitMeshes.indexOf(vis.labelSprite);
        if (oldIdx >= 0) this.hitMeshes.splice(oldIdx, 1);
        vis.group.remove(vis.labelSprite);
        vis.labelSprite.material.map?.dispose();
        vis.labelSprite.material.dispose();

        const nextSprite = makeNameSprite(node.name, displayTag, ownerColor);
        nextSprite.position.set(0, node.isCapital ? 10.6 : 8.5, 0);
        nextSprite.userData.nodeId = node.id;
        vis.group.add(nextSprite);
        this.hitMeshes.push(nextSprite);
        vis.labelSprite = nextSprite;
      }

      const targetReveal = node.revealed ? 1 : 0;
      if (vis.revealAnim !== targetReveal) {
        shadowDirty = true;
        vis.revealAnim += (targetReveal - vis.revealAnim) * Math.min(1, dt * 4.5);
        if (Math.abs(targetReveal - vis.revealAnim) < 0.01) vis.revealAnim = targetReveal;
      }
      const hiddenAmt = 1 - vis.revealAnim;
      vis.fogGroup.visible = hiddenAmt > 0.02;
      vis.fogGroup.position.y = vis.revealAnim * 6.5 + Math.sin(this.elapsed * 1.4 + node.id) * 0.16;
      vis.fogGroup.scale.setScalar(0.35 + hiddenAmt * 0.7);
      vis.labelSprite.visible = node.revealed;

      const isSelected = state.selectedNodeId === node.id;
      const isReach = reachable.has(node.id);
      const isHover = this.hoveredNodeId === node.id;

      if (isReach) {
        const isHostile = Boolean(state.getLegionAtNode(node.id, 1)) || node.owner === 1;
        vis.ringMesh.position.y = node.revealed ? 0.16 : 5.8;
        vis.ringMat.color.setHex(isHostile ? 0xd94826 : 0x2fb364);
        vis.ringMat.opacity = 0.7 + Math.sin(this.elapsed * 5) * 0.25;
        vis.ringMesh.scale.setScalar(isHover ? 1.15 : 1.0);
      } else if (isSelected) {
        vis.ringMesh.position.y = 0.16;
        vis.ringMat.color.setHex(PAPER_PALETTE.caoTrim);
        vis.ringMat.opacity = 0.92;
        vis.ringMesh.scale.setScalar(1.05);
      } else if (isHover) {
        vis.ringMesh.position.y = 0.16;
        vis.ringMat.color.setHex(0xffffff);
        vis.ringMat.opacity = 0.55;
        vis.ringMesh.scale.setScalar(1.04);
      } else {
        vis.ringMesh.position.y = 0.16;
        vis.ringMat.opacity = 0;
      }

      if (vis.wuchaoFlames) {
        vis.wuchaoFlames.visible = state.wuchaoBurned;
        if (state.wuchaoBurned) {
          vis.wuchaoFlames.children.forEach((c, idx) => {
            c.scale.y = 0.75 + Math.sin(this.elapsed * 10 + idx * 1.4) * 0.35;
          });
        }
      }

      // 3D miniature building pop-up on hinge spring
      if (vis.buildingType !== node.building) {
        if (vis.buildingHinge) {
          vis.group.remove(vis.buildingHinge.group);
          const hIdx = this.scenarioHinges.indexOf(vis.buildingHinge);
          if (hIdx >= 0) this.scenarioHinges.splice(hIdx, 1);
          vis.buildingHinge = null;
        }
        vis.buildingType = node.building;
        if (node.building) {
          const mini = this.buildMiniatureStructure(node.building);
          const hnd = hinge(mini, {
            at: new THREE.Vector3(-3.6, 0, -2.1),
            open: 0,
            size: 0.45,
          });
          hnd.set(1, 0);
          this.scenarioHinges.push(hnd);
          vis.group.add(hnd.group);
          vis.buildingHinge = hnd;
          vis.fxRingAge = 0;
          vis.fxRing.visible = true;
          shadowDirty = true;
        }
      }
      if (vis.buildingHinge && Math.abs((vis.buildingHinge.p ?? 1) - 1) > 0.01) {
        shadowDirty = true;
      }

      // 3D flickering flames when sabotaged by 火计袭粮
      const wantSabotage = node.sabotagedTurns > 0;
      if (vis.sabotageFlames.visible !== wantSabotage) {
        vis.sabotageFlames.visible = wantSabotage;
        if (wantSabotage) {
          vis.fxRingAge = 0;
          vis.fxRing.visible = true;
        }
      }
      if (wantSabotage) {
        for (let k = 0; k < vis.sabotageFlames.children.length; k++) {
          vis.sabotageFlames.children[k].scale.y =
            0.7 + Math.sin(this.elapsed * 11 + k * 1.7 + node.id) * 0.38;
        }
      }

      // Expanding golden burst ring animation
      if (vis.fxRingAge >= 0) {
        vis.fxRingAge += dt;
        const dur = 0.65;
        if (vis.fxRingAge >= dur) {
          vis.fxRingAge = -1;
          vis.fxRing.visible = false;
        } else {
          const p = vis.fxRingAge / dur;
          const ease = 1 - Math.pow(1 - p, 3);
          vis.fxRing.scale.setScalar(1.0 + ease * 4.4);
          vis.fxRingMat.opacity = (1 - p) * 0.85;
        }
      }
    }

    this.activeLegionIds.clear();
    for (let i = 0; i < state.legions.length; i++) {
      const leg = state.legions[i];
      if (leg.units.length === 0) continue;
      const node = state.getNode(leg.nodeId);
      if (!node) continue;

      this.activeLegionIds.add(leg.id);
      const vis = this.getOrCreateLegionVisual(leg.id, leg.faction);
      vis.group.visible = leg.faction === 0 || node.revealed;

      const offsetSide = leg.faction === 0 ? -4.3 : 4.3;
      const tx = node.x + offsetSide;
      const tz = node.z + 2.4;
      if (!vis.initialized) {
        vis.curX = tx;
        vis.curZ = tz;
        vis.startX = tx;
        vis.startZ = tz;
        vis.targetX = tx;
        vis.targetZ = tz;
        vis.hopT = 1;
        vis.lastMovesLeft = leg.movesLeft;
        vis.initialized = true;
        shadowDirty = true;
      } else {
        if (Math.hypot(tx - vis.targetX, tz - vis.targetZ) > 0.8) {
          vis.startX = vis.curX;
          vis.startZ = vis.curZ;
          vis.targetX = tx;
          vis.targetZ = tz;
          vis.hopT = 0;
        }
        // Trigger celebratory golden ring when a friendly legion gets replenished by 鼓噪犒军
        if (leg.faction === 0 && leg.movesLeft > vis.lastMovesLeft) {
          const nv = this.nodeVisuals.get(node.id);
          if (nv) {
            nv.fxRingAge = 0;
            nv.fxRing.visible = true;
          }
          vis.hopT = Math.min(vis.hopT, 0.25);
        }
        vis.lastMovesLeft = leg.movesLeft;
      }

      let hopY = 0;
      let pitch = 0;
      if (vis.hopT < 1) {
        vis.hopT = Math.min(1, vis.hopT + dt / 0.55);
        const e = vis.hopT * vis.hopT * (3 - 2 * vis.hopT);
        vis.curX = vis.startX + (vis.targetX - vis.startX) * e;
        vis.curZ = vis.startZ + (vis.targetZ - vis.startZ) * e;
        hopY = Math.sin(vis.hopT * Math.PI) * 3.6;
        pitch = Math.sin(vis.hopT * Math.PI) * 0.16;
        shadowDirty = true;
      }

      const bob = hopY + Math.sin(this.elapsed * 2.8 + i) * 0.1;
      vis.group.position.set(vis.curX, bob, vis.curZ);
      vis.group.rotation.x = pitch;
      vis.hitMesh.userData.nodeId = leg.nodeId;
      vis.hitMesh.visible = vis.group.visible;
      vis.ringMesh.visible = state.selectedLegionId === leg.id;
      vis.unsupplyRing.visible = !leg.inSupply && Math.sin(this.elapsed * 6) > -0.2;
      vis.sealRing.visible = leg.sealedTurns > 0;
      if (leg.sealedTurns > 0) {
        vis.sealRing.rotation.z = this.elapsed * 1.4;
      }
    }

    this.legionVisuals.forEach((vis, id) => {
      if (!this.activeLegionIds.has(id)) {
        vis.group.visible = false;
        vis.hitMesh.visible = false;
      }
    });

    if (shadowDirty && this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.needsUpdate = true;
      this.forceShadowRefresh = false;
    }

    this.post.render(this.elapsed);
  }

  private pickTarget(
    clientX: number,
    clientY: number
  ): { nodeId: number; legionId?: string } | null {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndc, this.camera);

    const legionHits = this.raycaster.intersectObjects(this.legionHitMeshes, false);
    for (let i = 0; i < legionHits.length; i++) {
      const obj = legionHits[i].object;
      if (!isObjectChainVisible(obj)) continue;
      if (typeof obj.userData.nodeId === 'number') {
        return {
          nodeId: obj.userData.nodeId as number,
          legionId: typeof obj.userData.legionId === 'string' ? obj.userData.legionId : undefined,
        };
      }
    }

    const nodeHits = this.raycaster.intersectObjects(this.hitMeshes, false);
    for (let i = 0; i < nodeHits.length; i++) {
      const obj = nodeHits[i].object;
      if (!isObjectChainVisible(obj)) continue;
      if (typeof obj.userData.nodeId === 'number') {
        return { nodeId: obj.userData.nodeId as number };
      }
    }
    return null;
  }

  private readonly onContextMenu = (e: MouseEvent): void => {
    if (this.enabled) e.preventDefault();
  };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (!this.enabled) return;
    if (
      e.code === 'KeyW' ||
      e.code === 'KeyA' ||
      e.code === 'KeyS' ||
      e.code === 'KeyD' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      this.keys.add(e.code);
    }
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (!this.enabled) return;
    if (e.button === 1) {
      e.preventDefault();
      this.midDragging = true;
      this.midLastX = e.clientX;
      this.midLastY = e.clientY;
      return;
    }
    if (e.button !== 0 && e.button !== 2) return;
    const hit = this.pickTarget(e.clientX, e.clientY);
    if (hit !== null) {
      this.onNodeInteract(hit.nodeId, e.button === 2 ? 'right' : 'left', hit.legionId);
    }
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    if (e.button === 1) this.midDragging = false;
  };

  private readonly onPointerMove = (e: PointerEvent): void => {
    if (!this.enabled) return;
    if (this.midDragging) {
      const dx = e.clientX - this.midLastX;
      const dy = e.clientY - this.midLastY;
      this.midLastX = e.clientX;
      this.midLastY = e.clientY;
      const panScale = 0.0014 * this.camHeight;
      this.desiredTargetX = Math.max(-46, Math.min(46, this.desiredTargetX - dx * panScale));
      this.desiredTargetZ = Math.max(-38, Math.min(38, this.desiredTargetZ - dy * panScale));
      this.canvas.style.cursor = 'grabbing';
      return;
    }
    const hit = this.pickTarget(e.clientX, e.clientY);
    this.hoveredNodeId = hit ? hit.nodeId : null;
    this.canvas.style.cursor = this.hoveredNodeId !== null ? 'pointer' : 'default';
  };

  private readonly onWheel = (e: WheelEvent): void => {
    if (!this.enabled) return;
    e.preventDefault();
    this.camHeight = Math.max(38, Math.min(118, this.camHeight + e.deltaY * 0.04));
    this.updateCamera();
    this.forceShadowRefresh = true;
  };

  dispose(): void {
    this.resizeObserver.disconnect();
    this.post.dispose();
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    this.canvas.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.disposeSubtree(this.scene);
    this.scenarioGroundTextures.forEach((tex) => tex.dispose());
    this.scenarioGroundTextures.clear();
  }
}
