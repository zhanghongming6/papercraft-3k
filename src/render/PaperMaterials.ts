import * as THREE from 'three';
import {
  PAPER_LIGHT,
  paperTextures,
  type PaperTexResult,
} from './papercraft/paperkit-3d.js';

export const PAPER_PALETTE = {
  terrainBase: 0xf2e8d5,
  terrainTier1: 0xe5d4b3,
  terrainTier2: 0xd4be98,
  terrainCrease: 0xc5af89,
  caoMain: 0x2b4c7e,
  caoTrim: 0xd4af37,
  yuanMain: 0xa62c2b,
  yuanTrim: 0xe6c27a,
  treeDark: 0x4a6b4e,
  treeLight: 0x62825d,
  inkShadow: 0x231f20,
  wood: 0x7c5838,
  parchmentCard: 0xefe3ca,
  horseBrown: 0x8f6b4a,
  horseDark: 0x6d5139,
  steel: 0xbac0c4,
} as const;

export interface PaperTextureSet {
  sheet: HTMLCanvasElement;
  paper: PaperTexResult;
  colorMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
}

export interface SoldierShaderUniforms {
  uTime: { value: number };
  uFoldProgress: { value: number };
}

/**
 * Configure global dead-matte papercraft BRDF uniforms (xikhar/papercraft look.md):
 * soft wrap terminator, warm amber world-tinted shadow leak, subtle thin-card backlight.
 */
export function configurePaperLightingDefaults(): void {
  PAPER_LIGHT.wrap.value = 0.3;
  PAPER_LIGHT.leak.value.set('#a0602c');
  PAPER_LIGHT.trans.value = 0.28;
  PAPER_LIGHT.transTint.value.set('#ffb578');
}

export function createPaperTextures(renderer: THREE.WebGLRenderer): PaperTextureSet {
  configurePaperLightingDefaults();

  const paper = paperTextures(renderer, {
    color: '#f4ead7',
    seed: 200010,
    size: 512,
    unitsPerTile: 16,
    normalStrength: 2.2,
    fibres: 1,
    mottle: 0.05,
  });

  // Soft ink radial contact shadow decal texture
  const csSize = 128;
  const csCanvas = document.createElement('canvas');
  csCanvas.width = csSize;
  csCanvas.height = csSize;
  const csCtx = csCanvas.getContext('2d')!;
  const grad = csCtx.createRadialGradient(
    csSize * 0.5,
    csSize * 0.5,
    csSize * 0.08,
    csSize * 0.5,
    csSize * 0.5,
    csSize * 0.5
  );
  grad.addColorStop(0.0, 'rgba(60, 34, 14, 0.42)');
  grad.addColorStop(0.55, 'rgba(60, 34, 14, 0.18)');
  grad.addColorStop(1.0, 'rgba(60, 34, 14, 0.0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, csSize, csSize);
  const contactShadowMap = new THREE.CanvasTexture(csCanvas);
  contactShadowMap.wrapS = THREE.ClampToEdgeWrapping;
  contactShadowMap.wrapT = THREE.ClampToEdgeWrapping;

  return {
    sheet: paper.sheet,
    paper,
    colorMap: paper.map,
    normalMap: paper.normalMap,
    contactShadowMap,
  };
}

// Dead-matte Lambert BRDF chunk matching xikhar/papercraft paperkit-3d.js
const LAMBERT_PAPER = /* glsl */ `
varying vec3 vViewPosition;
uniform float uPaperWrap;
uniform vec3 uPaperLeak;
uniform float uPaperTrans;
uniform vec3 uPaperTransTint;
float gPaperShadow = 1.0;
float gPaperShadowT = 1.0;
struct LambertMaterial { vec3 diffuseColor; float specularStrength; };
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  float nl = dot( geometryNormal, directLight.direction );
  float front = saturate( ( nl + uPaperWrap ) / ( 1.0 + uPaperWrap ) );
  vec3 irradiance = front * directLight.color * mix( uPaperLeak, vec3( 1.0 ), gPaperShadow );
  float back = saturate( ( - nl + 0.1 ) / 1.1 );
  irradiance += back * uPaperTrans * uPaperTransTint * directLight.color * gPaperShadowT;
  reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
  gPaperShadow = 1.0;
  gPaperShadowT = 1.0;
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
  reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct RE_Direct_Lambert
#define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert
`;

let cachedPaperLightsChunk: string | null = null;
function getPaperLightsChunk(): string {
  if (cachedPaperLightsChunk !== null) return cachedPaperLightsChunk;
  const src = THREE.ShaderChunk.lights_fragment_begin;
  const key =
    'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]';
  const at = src.indexOf(key);
  if (at < 0) {
    cachedPaperLightsChunk = src;
    return src;
  }
  const end = src.indexOf(';', at) + 1;
  const call = src.slice(at + 'directLight.color *= '.length, end);
  cachedPaperLightsChunk =
    src.slice(0, at) +
    'gPaperShadow = ' +
    call +
    '\n#ifdef PAPERCRAFT_PCSS\ngPaperShadowT = orLitT;\n#else\ngPaperShadowT = gPaperShadow;\n#endif\n' +
    src.slice(end);
  return cachedPaperLightsChunk;
}

const SOLDIER_VERTEX_DECL = /* glsl */ `
uniform float uTime;
uniform float uFoldProgress;
attribute float aAnimPhase;
attribute float aFoldAngle;
attribute float aMoveSpeed;
attribute float aTintMask;
`;

const SOLDIER_TRANSFORM_NORMAL = /* glsl */ `
#include <beginnormal_vertex>
float spdN = clamp(aMoveSpeed * 0.22, 0.0, 1.35);
float waddleFreqN = 7.5;
float swayAngleN = sin(uTime * waddleFreqN + aAnimPhase) * (0.015 + 0.095 * spdN);
float leanAngleN = 0.09 * spdN;
float csN = cos(swayAngleN);
float ssN = sin(swayAngleN);
vec3 nSway = vec3(
  objectNormal.x * csN - objectNormal.y * ssN,
  objectNormal.x * ssN + objectNormal.y * csN,
  objectNormal.z
);
float clN = cos(leanAngleN);
float slN = sin(leanAngleN);
vec3 nLean = vec3(
  nSway.x,
  nSway.y * clN - nSway.z * slN,
  nSway.y * slN + nSway.z * clN
);
// Allow overshoot (> 1.0) so papercraft spring bounce visibly quivers past upright
float popAngleN = (1.0 - uFoldProgress) * 1.5707963;
float deadAngleN = clamp(aFoldAngle, 0.0, 1.0) * 1.5707963;
float totalFoldN = clamp(popAngleN + deadAngleN, -0.32, 1.5707963);
float cfN = cos(totalFoldN);
float sfN = sin(totalFoldN);
objectNormal = vec3(
  nLean.x,
  nLean.y * cfN + nLean.z * sfN,
  -nLean.y * sfN + nLean.z * cfN
);
`;

const SOLDIER_TRANSFORM_POS = /* glsl */ `
#include <begin_vertex>
float spd = clamp(aMoveSpeed * 0.22, 0.0, 1.35);
float waddlePhase = uTime * 7.5 + aAnimPhase;
float swayAngle = sin(waddlePhase) * (0.015 + 0.095 * spd);
float bounceY = abs(sin(waddlePhase)) * 0.14 * spd;
float leanAngle = 0.09 * spd;
float breathScale = 1.0 + sin(uTime * 2.2 + aAnimPhase) * 0.018 * (1.0 - clamp(spd, 0.0, 1.0));

transformed.y *= breathScale;

float cs = cos(swayAngle);
float ss = sin(swayAngle);
float sx = transformed.x * cs - transformed.y * ss;
float sy = transformed.x * ss + transformed.y * cs;
transformed.x = sx;
transformed.y = sy + bounceY;

float cl = cos(leanAngle);
float sl = sin(leanAngle);
float ly = transformed.y * cl - transformed.z * sl;
float lz = transformed.y * sl + transformed.z * cl;
transformed.y = ly;
transformed.z = lz;

// Springy pop-up entrance fold (supports uFoldProgress > 1 overshoot) + backward death fold
float popAngle = (1.0 - uFoldProgress) * 1.5707963;
float deadAngle = clamp(aFoldAngle, 0.0, 1.0) * 1.5707963;
float totalFold = clamp(popAngle + deadAngle, -0.32, 1.5707963);
float cf = cos(totalFold);
float sf = sin(totalFold);
float fy = transformed.y * cf + transformed.z * sf;
float fz = -transformed.y * sf + transformed.z * cf;
transformed.y = fy;
transformed.z = fz;
`;

function createPrintedCardstockGrain(paperMaps: PaperTextureSet): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.drawImage(paperMaps.sheet, 0, 0, 256, 256);
  // Subtle printed ink cross-stitch bands so miniature troops look printed on card
  g.strokeStyle = 'rgba(58, 41, 28, 0.14)';
  g.lineWidth = 1.5;
  for (let y = 24; y < 256; y += 32) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(256, y);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createPapercraftSoldierMaterials(
  paperMaps: PaperTextureSet,
  uniforms: SoldierShaderUniforms
): { material: THREE.MeshLambertMaterial; depthMaterial: THREE.MeshDepthMaterial } {
  const printedMap = createPrintedCardstockGrain(paperMaps);
  const material = new THREE.MeshLambertMaterial({
    map: printedMap,
    normalMap: paperMaps.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    vertexColors: true,
    side: THREE.DoubleSide,
  });

  material.customProgramCacheKey = () => 'papercraft-soldier-lambert-v2';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uFoldProgress = uniforms.uFoldProgress;
    shader.uniforms.uPaperWrap = PAPER_LIGHT.wrap;
    shader.uniforms.uPaperLeak = PAPER_LIGHT.leak;
    shader.uniforms.uPaperTrans = PAPER_LIGHT.trans;
    shader.uniforms.uPaperTransTint = PAPER_LIGHT.transTint;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SOLDIER_VERTEX_DECL}`)
      .replace(
        '#include <color_vertex>',
        /* glsl */ `
#if defined( USE_COLOR_ALPHA )
  vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
  vColor = vec3( 1.0 );
#endif
#if defined( USE_COLOR_ALPHA )
  vColor *= color;
#elif defined( USE_COLOR )
  vColor.xyz *= color.xyz;
#endif
#ifdef USE_INSTANCING_COLOR
  vColor.xyz = mix(vColor.xyz, vColor.xyz * instanceColor.xyz, aTintMask);
#endif
`
      )
      .replace('#include <beginnormal_vertex>', SOLDIER_TRANSFORM_NORMAL)
      .replace('#include <begin_vertex>', SOLDIER_TRANSFORM_POS);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_lambert_pars_fragment>', LAMBERT_PAPER)
      .replace('#include <lights_fragment_begin>', getPaperLightsChunk());
  };

  const depthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    side: THREE.DoubleSide,
  });

  depthMaterial.customProgramCacheKey = () => 'papercraft-soldier-depth-v2';
  depthMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uFoldProgress = uniforms.uFoldProgress;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${SOLDIER_VERTEX_DECL}`)
      .replace('#include <begin_vertex>', SOLDIER_TRANSFORM_POS);
  };

  return { material, depthMaterial };
}

export function createInkWaterMaterial(uTime: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime,
      uDeepColor: { value: new THREE.Color('#4a7b8c') },
      uShallowColor: { value: new THREE.Color('#8cb4bc') },
      uFoamColor: { value: new THREE.Color('#f4ecdc') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFoamColor;
      varying vec2 vUv;

      void main() {
        float distBank = abs(vUv.y - 0.5) * 2.0;
        float flow1 = sin((vUv.x * 26.0 - uTime * 1.15) + sin(vUv.y * 12.0 + uTime * 0.45) * 1.3);
        float flow2 = cos((vUv.x * 42.0 - uTime * 1.7) - vUv.y * 16.0);
        float ripple = flow1 * 0.5 + flow2 * 0.5;

        float shallowMix = smoothstep(0.32, 0.94, distBank + ripple * 0.08);
        vec3 col = mix(uDeepColor, uShallowColor, shallowMix);

        float streak = smoothstep(0.76, 0.96, sin((vUv.x * 16.0 - uTime * 0.85) + vUv.y * 20.0));
        col = mix(col, uFoamColor, streak * 0.35 * (1.0 - distBank * 0.5));

        float bankFoam = smoothstep(0.72, 0.88, distBank + flow1 * 0.05);
        col = mix(col, uFoamColor, bankFoam * 0.78);

        float edgeAlpha = 1.0 - smoothstep(0.88, 1.0, distBank);
        gl_FragColor = vec4(col, edgeAlpha * 0.88);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createPostRoadMaterial(uTime: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    side: THREE.DoubleSide,
    uniforms: {
      uTime,
      uRoadLength: { value: 20 },
      uState: { value: 0 }, // 0=parchment road, 1=jade supply, 2=emerald march, 3=crimson attack
      uFlowDir: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uRoadLength;
      uniform float uState;
      uniform float uFlowDir;
      varying vec2 vUv;

      void main() {
        float edge = abs(vUv.y - 0.5) * 2.0;
        float bodyAlpha = 1.0 - smoothstep(0.78, 0.98, edge);
        float borderLine = smoothstep(0.68, 0.78, edge) * (1.0 - smoothstep(0.84, 0.96, edge));
        float distAlong = vUv.x * uRoadLength;

        vec3 col = vec3(0.76, 0.66, 0.50);
        float alpha = bodyAlpha * 0.74;

        if (uState < 0.5) {
          float dash = step(0.45, fract(distAlong * 0.36));
          float centerDash = (1.0 - smoothstep(0.06, 0.16, edge)) * dash;
          col = mix(vec3(0.80, 0.71, 0.55), vec3(0.28, 0.20, 0.14), centerDash * 0.55 + borderLine * 0.70);
          alpha = bodyAlpha * 0.78;
        } else if (uState < 1.5) {
          float dash = smoothstep(0.35, 0.55, fract(distAlong * 0.45 - uTime * 0.45));
          col = mix(vec3(0.26, 0.56, 0.36), vec3(0.70, 0.90, 0.72), dash * 0.42);
          col = mix(col, vec3(0.16, 0.34, 0.20), borderLine * 0.75);
          alpha = bodyAlpha * 0.88;
        } else {
          bool isAttack = uState > 2.5;
          vec3 baseCol = isAttack ? vec3(0.68, 0.16, 0.14) : vec3(0.18, 0.58, 0.34);
          vec3 hiCol = isAttack ? vec3(0.98, 0.82, 0.38) : vec3(0.80, 0.98, 0.82);
          float chevronCoord = distAlong * 0.45 - uTime * 2.6 * uFlowDir - edge * 0.85 * uFlowDir;
          float chev = smoothstep(0.55, 0.88, fract(chevronCoord)) * (1.0 - smoothstep(0.92, 1.0, fract(chevronCoord)));
          col = mix(baseCol, hiCol, chev * 0.85);
          col = mix(col, isAttack ? vec3(0.30, 0.06, 0.05) : vec3(0.08, 0.28, 0.16), borderLine * 0.72);
          alpha = bodyAlpha * 0.96;
        }

        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

const PROP_FOLD_VERT = /* glsl */ `
#include <begin_vertex>
float propFold = clamp((1.0 - uFoldProgress) * 1.5707963, -0.32, 1.5707963);
float pcf = cos(propFold);
float psf = sin(propFold);
float pfy = transformed.y * pcf + transformed.z * psf;
float pfz = -transformed.y * psf + transformed.z * pcf;
transformed.y = pfy;
transformed.z = pfz;
`;

const PROP_FOLD_NORM = /* glsl */ `
#include <beginnormal_vertex>
float propFoldN = clamp((1.0 - uFoldProgress) * 1.5707963, -0.32, 1.5707963);
float pcfN = cos(propFoldN);
float psfN = sin(propFoldN);
objectNormal = vec3(
  objectNormal.x,
  objectNormal.y * pcfN + objectNormal.z * psfN,
  -objectNormal.y * psfN + objectNormal.z * pcfN
);
`;

export function createPapercraftCutoutPropMaterial(
  map: THREE.Texture,
  paperMaps: PaperTextureSet,
  uniforms: SoldierShaderUniforms,
  cacheKey: string,
  alphaTest = 0.42
): { material: THREE.MeshLambertMaterial; depthMaterial: THREE.MeshDepthMaterial } {
  const material = new THREE.MeshLambertMaterial({
    map,
    normalMap: paperMaps.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    side: THREE.DoubleSide,
    alphaTest,
  });
  material.customProgramCacheKey = () => `papercraft-prop-cutout-${cacheKey}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFoldProgress = uniforms.uFoldProgress;
    shader.uniforms.uPaperWrap = PAPER_LIGHT.wrap;
    shader.uniforms.uPaperLeak = PAPER_LIGHT.leak;
    shader.uniforms.uPaperTrans = PAPER_LIGHT.trans;
    shader.uniforms.uPaperTransTint = PAPER_LIGHT.transTint;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uFoldProgress;\n')
      .replace('#include <beginnormal_vertex>', PROP_FOLD_NORM)
      .replace('#include <begin_vertex>', PROP_FOLD_VERT);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_lambert_pars_fragment>', LAMBERT_PAPER)
      .replace('#include <lights_fragment_begin>', getPaperLightsChunk());
  };

  const depthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map,
    alphaTest,
  });
  depthMaterial.customProgramCacheKey = () => `papercraft-prop-depth-${cacheKey}`;
  depthMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uFoldProgress = uniforms.uFoldProgress;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uFoldProgress;\n')
      .replace('#include <begin_vertex>', PROP_FOLD_VERT);
  };

  return { material, depthMaterial };
}
