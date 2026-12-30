import type * as THREE from 'three';

export interface PaperTexResult {
  sheet: HTMLCanvasElement;
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  unitsPerTile: number;
}

export interface PaperLightUniforms {
  wrap: { value: number };
  leak: { value: THREE.Color };
  trans: { value: number };
  transTint: { value: THREE.Color };
}

export const PAPER_LIGHT: PaperLightUniforms;

export function paperTextures(
  renderer: THREE.WebGLRenderer,
  opts?: {
    color?: string;
    seed?: number;
    size?: number;
    unitsPerTile?: number;
    normalStrength?: number;
    fibres?: number;
    mottle?: number;
  }
): PaperTexResult;

export function paperMaterial(opts?: {
  color?: string | number;
  map?: THREE.Texture | null;
  normalMap?: THREE.Texture | null;
  normalScale?: number;
  side?: THREE.Side;
  emissive?: string | number | null;
  emissiveIntensity?: number;
  vertexColors?: boolean;
  alphaTest?: number;
}): THREE.MeshLambertMaterial;

export function cloneMaterial<T extends THREE.Material>(m: T): T;

export interface CardPainter {
  g: CanvasRenderingContext2D;
  r: () => number;
  box: { x0: number; x1: number; y0: number; y1: number; w: number; h: number };
  px: number;
  ppu: number;
  pts: CardOutline;
  U: number;
  clip: () => void;
  unclip: () => void;
  fill: (color: string) => void;
  gradient: (c0: string, c1: string, angle?: number) => void;
  innerShade: (color: string, opts?: { dx?: number; dy?: number; blurPx?: number; alpha?: number }) => void;
  marks: (kind: string, opts?: Record<string, unknown>) => void;
  draw: (fn: (g: CanvasRenderingContext2D) => void) => void;
  glow: (fn: (g: CanvasRenderingContext2D) => void) => void;
  layer?: (...args: unknown[]) => void;
  [key: string]: unknown;
}

export type CardPaintFn = (P: CardPainter) => void;

export type CardOutline = [number, number][];

export function makeCard(
  pts: CardOutline,
  opts?: {
    paint?: CardPaintFn | null;
    paper?: PaperTexResult;
    thickness?: number;
    edgeWidth?: number;
    edgeColor?: string;
    ink?: string;
    keyline?: boolean;
    contact?: { amount: number; height: number } | false | null;
    pxPerUnit?: number;
    backRes?: number;
    seed?: number;
    back?: 'kraft' | 'mirror' | 'plain' | 'copy';
    tone?: number;
    geomPts?: CardOutline | null;
    materials?: THREE.Material[] | null;
    folds?: string[] | ((x0: number, y0: number, x1: number, y1: number) => boolean);
    rimLight?: [number, number];
    glowColor?: string;
    glow?: number;
    effects?: number;
    holes?: CardOutline[] | null;
  }
): THREE.Mesh;

export function crossCard(
  pts: CardOutline,
  opts?: Record<string, unknown>
): THREE.Group;

export function boxFold(opts?: {
  w?: number;
  d?: number;
  wallH?: number;
  roofH?: number;
  overhang?: number;
  paper?: PaperTexResult;
  seed?: number;
  thickness?: number;
  edgeWidth?: number;
  paints?: {
    front?: CardPaintFn;
    gable?: CardPaintFn;
    roof?: CardPaintFn;
  };
  rimLight?: [number, number];
  holes?: Record<string, CardOutline[]>;
  print?: { pxPerUnit?: number; effects?: number };
}): THREE.Group;

export function prismFold(
  footprint: CardOutline,
  opts?: {
    h?: number;
    roof?: 'flat' | 'pyramid' | 'none';
    roofH?: number;
    paper?: PaperTexResult;
    seed?: number;
    thickness?: number;
    edgeWidth?: number;
    paints?: {
      wall?: CardPaintFn | CardPaintFn[];
      roof?: CardPaintFn | CardPaintFn[];
    };
    holes?: Record<number, CardOutline[]>;
    rimLight?: [number, number];
    print?: { pxPerUnit?: number; effects?: number };
    center?: boolean;
  }
): THREE.Group;

export function platform(opts?: {
  w?: number;
  d?: number;
  h?: number;
  paper?: PaperTexResult;
  paints?: {
    face?: CardPaintFn;
    deck?: CardPaintFn;
    support?: CardPaintFn;
  };
  support?: boolean;
  seed?: number;
  thickness?: number;
  edgeWidth?: number;
  facePts?: CardOutline | null;
  deckPts?: CardOutline | null;
  supportPts?: CardOutline | null;
  rimLight?: [number, number];
  holes?: { face?: CardOutline[]; support?: CardOutline[] };
  print?: { pxPerUnit?: number; effects?: number };
}): THREE.Group;

export function layeredCard(
  layers: { pts: CardOutline; paint?: CardPaintFn; z?: number }[],
  opts?: Record<string, unknown>
): THREE.Group;

export function fanCard(
  pts: CardOutline,
  opts?: Record<string, unknown>
): THREE.Group;

export interface HingeHandle {
  group: THREE.Group;
  pivot: THREE.Group;
  spring: {
    value?: number;
    p?: number;
    x?: number;
    target?: number;
    step: (dt: number) => number;
    set?: (v: number) => void;
  };
  delay: number;
  wait: number;
  pending: boolean;
  open: number;
  sway: number;
  set: (open: number, delay?: number) => void;
  reset: (p?: number) => void;
  update: (dt: number) => number;
  readonly p: number;
}

export function hinge(
  child: THREE.Object3D,
  opts?: {
    at?: THREE.Vector3;
    yaw?: number;
    open?: number;
    size?: number;
    flat?: number;
    rest?: number;
    delay?: number;
    spring?: unknown;
  }
): HingeHandle;

export function enableSoftShadows(
  light: THREE.DirectionalLight,
  opts?: {
    softness?: number;
    maxPenumbra?: number;
    minPenumbra?: number;
    sheet?: number;
    blockerSamples?: number;
    filterSamples?: number;
  }
): boolean;

export interface PaperLightsRig {
  key: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  sky: THREE.HemisphereLight;
}

export function paperLights(
  scene: THREE.Scene,
  opts?: {
    key?: string | number;
    keyIntensity?: number;
    keyDir?: [number, number, number];
    fill?: string | number;
    fillIntensity?: number;
    fillDir?: [number, number, number];
    sky?: string | number;
    ground?: string | number;
    skyIntensity?: number;
    target?: THREE.Vector3;
    shadowExtent?: number;
    mapSize?: number;
    distance?: number;
  }
): PaperLightsRig;

export function fitShadow(lights: PaperLightsRig, center: THREE.Vector3): void;

export interface PaperPostOptions {
  focusBand?: number;
  ramp?: number;
  maxBlur?: number;
  nearGain?: number;
  farGain?: number;
  depthWeight?: number;
  taps?: number;
  highlightBoost?: number;
  exposure?: number;
  contrast?: number;
  saturation?: number;
  shadowLift?: number;
  tint?: [number, number, number];
  shadowTint?: string;
  greenDesat?: number;
  falloff?: number;
  falloffTint?: number;
  edgeLine?: number;
  edgeLinePx?: number;
  edgeLineColor?: string;
  ao?: number;
  aoRadius?: number;
  aoBias?: number;
  aoTint?: string;
  haze?: string;
  hazeStart?: number;
  hazeEnd?: number;
  hazeAmount?: number;
  vignette?: number;
  vignetteColor?: string;
  grain?: number;
  grainSize?: number;
  chroma?: number;
  sharpen?: number;
}

export class PaperPost {
  focus: THREE.Vector3;
  o: PaperPostOptions;
  bandScale?: number;
  magnify?: number;
  view: number;
  lastSceneDrawCalls: number;
  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    opts?: PaperPostOptions
  );
  apply(): void;
  setSize(w: number, h: number): void;
  render(time?: number): void;
  dispose(): void;
}
