// Atlantis: Restore — scrub a drowned shrine back to life.
// Every surface carries two Cycles bakes of the same room: buried (silt, slime, crust) and restored.
// The brush paints a mask in each surface's lightmap space (with a world-space brush, so it crosses
// UV seams), and the shader blends buried -> restored through it.
// The look follows Brice Deguigne's bricelab.dev write-up: only the faces the camera sees are baked,
// small WebP files (a low copy first, the sharp one after), a sonar wave that draws the room's real edges
// before it fills in, height mist, dust that only shows inside the light shafts, a floor reflection
// rendered small and not every frame, quality levels picked from the GPU, and a ?tune panel.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { computeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); };
const Q = new URLSearchParams(location.search);
const BASE = '../baked/restore/';

/* ============================== art direction: every number worth tweaking by eye ============================== */
// Open the page with ?tune for a slider panel; "Copy values" puts the changed ones on the clipboard.
const DEFAULTS = {
  exposure: 0.72, gain: 1.53, litDirty: 1.09, litClean: 0.97,
  fogDirty: 0.048, fogClean: 0.014, fogDirtyCol: '#08130f', fogCleanCol: '#112725',
  mistDirty: 0.7, mistClean: 0.3, mistHeight: 0.9, mistDirtyCol: '#0f1f18', mistCleanCol: '#16504c',
  murkDirty: 0.98, murkClean: 0.3, dust: 4, beamDirty: 0.085, beamClean: 0.1,
  bloomDirty: 0.22, bloomClean: 0.38, bloomRadius: 0.2, bloomThreshold: 1.02,
  vignette: 1, grain: 0.074, aberration: 0,
  brushSize: 0.69, scrubSpeed: 1.0, stir: 1.0, puddles: 0.25,
  wire: 1.0, revealSpeed: 1.0, detail: 0.74, floorRefl: 0.35,
  // caustics: sunlight through the moving sea surface, crawling on everything under the roof holes
  cStrength: 1.9, cShadow: 2.53, cCell: 1.51, cLayer2: 0.64, cWidth: 0.245, cSharp: 5.1, cWarp: 0.4, cHot: 1.1,
  cSpeed: 0.3, cDrift: 0.08, cBright: 1.7, cBase: 0.22, cSplit: 0.016, cGlow: 0.24,
  cTint: '#00854b', cTintAmt: 0.79, cSpread: 1.75, cArea: 2.5, cRound: 1,
  // the guardians' wall lamps, lit live (not baked) so they can be tuned
  lampLight: 0.27, lampReach: 3, lampCol: '#c97d36', lampFlicker: 0.15, lampGlow: 0.8, lampGlowA: 2, lampY: 0.6
};
const T = { ...DEFAULTS };
if (Q.has('exp')) T.exposure = +Q.get('exp');
if (Q.has('gain')) T.gain = +Q.get('gain');
if (Q.has('tune')) { try { Object.assign(T, JSON.parse(localStorage.getItem('atl.tune') || '{}')); } catch {} }

/* ============================== quality levels, like a video game ============================== */
const TIERS = [
  { name: 'low', pr: 0.75, bloom: false, rs: 0.25, reflHz: 1, murk: 900, dust: 500, mask: 1024, hi: false },
  { name: 'medium', pr: 1.0, bloom: true, rs: 0.25, reflHz: 24, murk: 1600, dust: 1000, mask: 2048, hi: true },
  { name: 'high', pr: 1.25, bloom: true, rs: 0.33, reflHz: 40, murk: 2600, dust: 1600, mask: 2048, hi: true },
  { name: 'ultra', pr: 1.5, bloom: true, rs: 0.4, reflHz: 60, murk: 2600, dust: 2200, mask: 2048, hi: true },
];
function gpuTier(gl) {
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
  let name = '';
  try { const ext = gl.getExtension('WEBGL_debug_renderer_info'); name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); } catch {}
  let t = 2;
  if (/SwiftShader|llvmpipe|Software|Basic Render/i.test(name)) t = 0;
  else if (/RTX|RX ?[67]\d{3}|Radeon Pro|Apple M\d (Pro|Max|Ultra)/i.test(name)) t = 3;
  else if (/Intel|Iris|UHD|HD Graphics|Mali|Adreno|PowerVR|GTX ?(9|10)\d0/i.test(name)) t = 1;
  if (mobile) t = Math.min(t, 1);
  return { t, name };
}

/* ============================== renderer ============================== */
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const GPU = gpuTier(renderer.getContext());
const saved = localStorage.getItem('atl.tier');
let tier = Q.has('q') ? clamp(+Q.get('q') | 0, 0, 3) : saved != null ? Math.min(+saved, GPU.t) : GPU.t;
const TQ = () => TIERS[tier];
const pixelRatio = () => Math.min(devicePixelRatio, TQ().pr);
renderer.setPixelRatio(pixelRatio());
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.AgXToneMapping;           // graded like the Blender render
renderer.toneMappingExposure = T.exposure;
renderer.autoClear = false;                             // every pass clears for itself

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(new THREE.Color(T.fogDirtyCol), T.fogDirty);
scene.background = scene.fog.color;

const camera = new THREE.PerspectiveCamera(43, innerWidth / innerHeight, 0.05, 120);
const CAM = new THREE.Vector3(0.15, 2.15, 13.0), LOOK = new THREE.Vector3(0.3, 3.25, -4.0);
camera.position.copy(CAM); camera.lookAt(LOOK);
camera.layers.enable(2);                                // layer 2: the wireframe (kept out of the mirror)

/* ============================== shared uniforms ============================== */
const U = {
  uTime: { value: 0 }, uGain: { value: T.gain }, uLit: { value: 0.6 },
  uWave: { value: -10 }, uFire: { value: new THREE.Vector3() }, uBefore: { value: 0 }, uProbe: { value: 0 },
  tRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uFloor: { value: 0.84 }, uPuddle: { value: 1 },
  uReveal: { value: -10 }, uWire: { value: -10 }, uPing: { value: -10 }, uWireA: { value: 1 },
  uHover: { value: new THREE.Vector3(0, -99, 0) },
  uDetail: { value: T.detail }, uFloorRefl: { value: T.floorRefl },
  uMist: { value: T.mistDirty }, uMistH: { value: T.mistHeight }, uMistCol: { value: new THREE.Color(T.mistDirtyCol) },
  tCaust: { value: null }, uCaustBox: { value: new THREE.Vector4(-10, -14, 20, 32) }, uSunD: { value: new THREE.Vector3(0.06, -1, 0.3).normalize() },
  uHolesF: { value: Array.from({ length: 8 }, () => new THREE.Vector2(0, 999)) }, uHoleN: { value: 0 }, uHoleHalf: { value: 1.3 }, uCRound: { value: 0 },
  uLampP: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, -99, 0)) }, uLampOn: { value: new Array(8).fill(0) }, uLampN: { value: 0 },
  uLampCol: { value: new THREE.Color() }, uLampR: { value: 4.5 },
  uCSpread: { value: 2.2 }, uCBase: { value: 0.43 }, uCTint: { value: new THREE.Color() }, uCAmt: { value: 0 }, uCShadow: { value: 1 },
};
const BLACK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); BLACK.needsUpdate = true;
U.tRefl.value = BLACK; U.tCaust.value = BLACK;

const NOISE_GLSL = /* glsl */`
  float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

// exponential height mist between the camera and a point: thick on the floor, thin up high
const MIST_GLSL = /* glsl */`
  vec3 mist(vec3 col, vec3 wp){
    vec3 ro = cameraPosition; float L = distance(wp, ro);
    float k = 1.0 / max(uMistH, 0.05);
    float y0 = max(ro.y - uFloor, -0.6), y1 = max(wp.y - uFloor, -0.6), dy = y1 - y0;
    float avg = abs(dy) > 1e-3 ? (exp(-k * y0) - exp(-k * y1)) / (k * dy) : exp(-k * y0);
    float smoke = 0.55 + 0.9 * n3(vec3(wp.xz * 0.32 + vec2(uTime * 0.05, uTime * 0.03), uTime * 0.04));
    float a = 1.0 - exp(-uMist * avg * L * 0.08 * smoke);
    return mix(col, uMistCol, a);
  }`;

const SURF_VS = /* glsl */`
  #include <common>
  #include <fog_pars_vertex>
  #ifndef USE_UV1
  attribute vec2 uv1;
  #endif
  varying vec2 vLm; varying vec2 vTile; varying vec3 vW; varying vec3 vN;
  void main(){
  #ifdef LM_UV0
    vLm = uv; vTile = uv;
  #else
    vLm = uv1; vTile = uv;
  #endif
    vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal);
    vec4 mvPosition = viewMatrix * wp;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const SURF_FS = /* glsl */`
  #include <common>
  #include <fog_pars_fragment>
  uniform sampler2D tClean, tDirty, tMask, tDetail, tRefl;
  uniform float uSC, uSD, uGain, uLit, uWave, uBefore, uProbe, uTime, uFloor, uPuddle, uMaskPx, uReveal, uMist, uMistH, uDetail, uFloorRefl;
  uniform vec3 uFire, uMistCol; uniform mat4 uReflMat;
  uniform sampler2D tCaust; uniform vec4 uCaustBox; uniform vec3 uSunD, uCTint; uniform vec2 uHolesF[8]; uniform int uHoleN;
  uniform float uHoleHalf, uCSpread, uCBase, uCAmt, uCShadow, uCRound;
  uniform vec3 uLampP[8], uLampCol; uniform float uLampOn[8], uLampR; uniform int uLampN;
  varying vec2 vLm; varying vec2 vTile; varying vec3 vW; varying vec3 vN;
  ${NOISE_GLSL}
  ${MIST_GLSL}
  float maskAt(vec2 uv){
    // max of a few taps: grows painted areas a hair, so UV seams never show a dirty line
    float o = uMaskPx * 1.5, m = texture2D(tMask, uv).r;
    m = max(m, texture2D(tMask, uv + vec2(o, o)).r); m = max(m, texture2D(tMask, uv + vec2(-o, o)).r);
    m = max(m, texture2D(tMask, uv + vec2(o, -o)).r); m = max(m, texture2D(tMask, uv + vec2(-o, -o)).r);
    return m;
  }
  void main(){
    float m = maskAt(vLm);
    // dirt lets go unevenly: crusty spots cling longer than the film around them
    float grain = n3(vW * 7.0) * 0.55 + n3(vW * 23.0) * 0.3 + n3(vW * 1.7) * 0.15;
    float t = 0.1 + grain * 0.7;
    float k = smoothstep(t - 0.1, t + 0.1, m);
    float dF = distance(vW, uFire);
    float wave = 1.0 - smoothstep(uWave - 1.6, uWave, dF + grain * 0.8);   // the final restoration wave
    k = max(k, wave) * (1.0 - uBefore);
    if (uProbe > 0.5) { gl_FragColor = vec4(k, 1.0, 0.0, 1.0); return; }
    vec3 c = texture2D(tClean, vLm).rgb, d = texture2D(tDirty, vLm).rgb;
  #ifdef SQRT_ENC
    c *= c; d *= d;                       // the bake stores sqrt(light) so the shadows keep their levels
  #endif
    c *= uSC; d *= uSD;
  #ifdef DETAIL
    // sharp stone detail up close only: far away it just turns into noise
    float df = uDetail * (1.0 - smoothstep(6.0, 17.0, distance(cameraPosition, vW)));
    vec3 dt = mix(vec3(1.0), texture2D(tDetail, vTile).rgb * 2.0, df);
    c *= dt; d *= mix(vec3(1.0), dt, 0.35);
  #endif
    float rim = smoothstep(0.0, 0.45, k) * smoothstep(1.0, 0.55, k);    // freshly scrubbed edge glistens
    vec3 col = mix(d, c, k) * (1.0 + rim * 0.3);
  #ifdef PUDDLES
    if (vN.y > 0.9 && abs(vW.y - uFloor) < 0.03 && uPuddle > 0.0) {
      vec4 rp = uReflMat * vec4(vW, 1.0);
      vec2 rip = (vec2(n3(vec3(vW.xz * 4.0, uTime * 0.35)), n3(vec3(vW.xz * 4.0 + 9.0, uTime * 0.3))) - 0.5) * 0.025;
      vec2 ruv = rp.xy / rp.w;
      vec3 refl = texture2D(tRefl, ruv + rip).rgb;
      // the whole floor is wet stone: a soft, blurred reflection everywhere (stronger once it's clean)
      vec3 soft = vec3(0.0);
      for (int i = 0; i < 8; i++) { float a = float(i) * 0.785 + 0.4; soft += texture2D(tRefl, ruv + rip * 2.0 + vec2(cos(a), sin(a)) * (0.006 + 0.006 * float(i / 4))).rgb; }
      soft /= 8.0;
      float pd = smoothstep(0.47, 0.56, n3(vec3(vW.xz * 0.42, 1.3)) * 0.7 + n3(vec3(vW.xz * 1.6, 4.1)) * 0.3);
      vec3 V = normalize(cameraPosition - vW);
      float fr = 0.04 + 0.96 * pow(1.0 - max(V.y, 0.0), 5.0);
      float wet = k * uPuddle;
      col = mix(col, col * 0.35 + refl * (0.3 + 0.7 * fr) / max(uGain * uLit, 1e-3), pd * wet);
      col += soft * fr * uFloorRefl * mix(0.25, 1.0, k) * uPuddle * (1.0 - pd * wet) / max(uGain * uLit, 1e-3);
    }
  #endif
    // caustics: follow the sun down to the floor plane, light only what's under a hole (plus a soft spill)
    if (uCAmt > 0.0) {
      vec2 q = vW.xz + uSunD.xz * ((uFloor - vW.y) / uSunD.y);
      float hm = 0.0;
      for (int i = 0; i < 8; i++) {
        if (i >= uHoleN) break;
        vec2 rq = q - uHolesF[i];
        float dq = mix(length(max(abs(rq) - uHoleHalf, 0.0)), max(length(rq) - uHoleHalf, 0.0), uCRound);   // square .. round
        hm = max(hm, 1.0 - smoothstep(0.0, max(uCSpread, 0.01), dq));
      }
      float face = max(dot(normalize(vN), -uSunD), 0.0);
      if (hm * face > 0.0) {
        vec3 cs = texture2D(tCaust, (q - uCaustBox.xy) / uCaustBox.zw).rgb;
        vec3 li = uCTint * (uCBase + cs) * hm * face * mix(0.4, 1.0, k);
        col = col * (1.0 + li * uCAmt) + li * uCShadow * 0.05;
      }
    }
    // the wall lamps: warm light, live, so it can be tuned (the bake leaves them out)
    vec3 nn = normalize(vN);
    for (int i = 0; i < 8; i++) {
      if (i >= uLampN) break;
      vec3 Lv = uLampP[i] - vW; float dl = length(Lv);
      float fall = 1.0 - smoothstep(0.0, uLampR, dl); fall *= fall;
      col += uLampCol * uLampOn[i] * fall * (0.15 + 0.85 * max(dot(nn, Lv / max(dl, 1e-3)), 0.0)) / (1.0 + dl * dl * 0.6);
    }
    col *= uGain * uLit;
    // the room "computes" outward from the altar: nothing past the wave yet, a bright seam on it
    float dR = dF + grain * 0.7;
    float shown = 1.0 - smoothstep(uReveal - 2.2, uReveal, dR);
    float seam = exp(-pow((dR - uReveal + 0.6) / 0.35, 2.0));
    col = col * shown + vec3(0.35, 0.9, 1.0) * seam * 0.5;
    gl_FragColor = vec4(col, 1.0);
    #include <fog_fragment>
    gl_FragColor.rgb = mist(gl_FragColor.rgb, vW);
  }`;

function surfaceMat({ clean, dirty, mask, detail, sc, sd, lm0, puddles }) {
  const m = new THREE.ShaderMaterial({
    defines: { ...(man && man.enc === 'sqrt' ? { SQRT_ENC: '' } : {}), ...(lm0 ? { LM_UV0: '' } : {}), ...(detail ? { DETAIL: '' } : {}), ...(puddles ? { PUDDLES: '' } : {}) },
    uniforms: {
      tClean: { value: clean }, tDirty: { value: dirty }, tMask: { value: mask }, tDetail: { value: detail || BLACK },
      uSC: { value: sc }, uSD: { value: sd }, uMaskPx: { value: 1 / MASK },
      uGain: U.uGain, uLit: U.uLit, uWave: U.uWave, uFire: U.uFire, uBefore: U.uBefore, uProbe: U.uProbe, uTime: U.uTime,
      tRefl: U.tRefl, uReflMat: U.uReflMat, uFloor: U.uFloor, uPuddle: U.uPuddle, uReveal: U.uReveal, uDetail: U.uDetail, uFloorRefl: U.uFloorRefl,
      uMist: U.uMist, uMistH: U.uMistH, uMistCol: U.uMistCol,
      tCaust: U.tCaust, uCaustBox: U.uCaustBox, uSunD: U.uSunD, uHolesF: U.uHolesF, uHoleN: U.uHoleN, uHoleHalf: U.uHoleHalf,
      uCSpread: U.uCSpread, uCBase: U.uCBase, uCTint: U.uCTint, uCAmt: U.uCAmt, uCShadow: U.uCShadow, uCRound: U.uCRound,
      uLampP: U.uLampP, uLampOn: U.uLampOn, uLampN: U.uLampN, uLampCol: U.uLampCol, uLampR: U.uLampR,
      fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 1000 }, fogDensity: { value: 0.03 },
    },
    vertexShader: SURF_VS, fragmentShader: SURF_FS, fog: true,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,   // lets the wireframe sit on top
  });
  if (lm0) m.side = THREE.DoubleSide;
  return m;
}

/* ============================== the wireframe: the room's real edges, drawn in light ============================== */
const wireMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  uniforms: { uWire: U.uWire, uPing: U.uPing, uReveal: U.uReveal, uWave: U.uWave, uFire: U.uFire, uHover: U.uHover, uA: U.uWireA, uTime: U.uTime },
  vertexShader: /* glsl */`varying vec3 vW; varying float vD;
    void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vec4 mv = viewMatrix * wp; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: /* glsl */`uniform float uWire, uPing, uReveal, uWave, uA, uTime; uniform vec3 uFire, uHover; varying vec3 vW; varying float vD;
    ${NOISE_GLSL}
    float band(float d, float r, float w){ return exp(-pow((d - r) / w, 2.0)); }
    void main(){
      float d = distance(vW, uFire) + n3(vW * 1.7) * 0.6;
      float drawn = 1.0 - smoothstep(uWire - 0.8, uWire, d);                 // the blueprint, once the wave has passed
      float filled = 1.0 - smoothstep(uReveal - 2.2, uReveal, d);            // the real room has replaced it
      float a = drawn * 0.32 * (1.0 - filled);
      a += band(d, uWire, 0.4) * 1.3 + band(d, uPing, 0.5) * 0.7 * (1.0 - filled) + band(d, uReveal, 0.5) * 0.9 + band(d, uWave, 0.6) * 0.8;
      a += (1.0 - smoothstep(0.5, 1.9, distance(vW, uHover))) * 0.22 * filled; // edges show through around the brush
      a *= uA * (0.85 + 0.15 * sin(uTime * 2.0 + d * 3.0)) * exp(-vD * 0.035);
      gl_FragColor = vec4(vec3(0.5, 0.93, 1.0) * a, 1.0);
    }`,
});
const WIRE_ANGLE = { ground: 20, walls: 25, ceil: 25, stone: 35, props: 60 };

/* ============================== the brush: paint into lightmap space ============================== */
const MASK = +(Q.get('mask') || TQ().mask);
const PAINT = { uP: { value: new THREE.Vector3(0, -99, 0) }, uR: { value: 0.4 }, uStr: { value: 0 } };
const paintMat = (lm0) => new THREE.ShaderMaterial({
  defines: lm0 ? { LM_UV0: '' } : {},
  uniforms: PAINT,
  vertexShader: /* glsl */`
    #ifndef USE_UV1
    attribute vec2 uv1;
    #endif
    varying vec3 vW;
    void main(){
    #ifdef LM_UV0
      vec2 lm = uv;
    #else
      vec2 lm = uv1;
    #endif
      vW = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = vec4(lm * 2.0 - 1.0, 0.0, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uP; uniform float uR, uStr; varying vec3 vW;
    void main(){ float a = (1.0 - smoothstep(uR * 0.3, uR, distance(vW, uP))) * uStr; gl_FragColor = vec4(a, 0.0, 0.0, 1.0); }`,
  side: THREE.DoubleSide, depthTest: false, depthWrite: false,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
});
const paintCam = new THREE.Camera();
const groups = [];     // { key, rt, paintScene, box, meshes, mats }
function stamp(p, r, str) {
  PAINT.uP.value.copy(p); PAINT.uR.value = r; PAINT.uStr.value = str;
  for (const g of groups) {
    if (g.box.distanceToPoint(p) > r) continue;
    renderer.setRenderTarget(g.rt); renderer.render(g.paintScene, paintCam);
  }
  renderer.setRenderTarget(null);
}
function clearMasks() {
  for (const g of groups) { renderer.setRenderTarget(g.rt); renderer.setClearColor(0x000000, 1); renderer.clear(); }
  renderer.setRenderTarget(null);
}

/* ============================== loading: the room first (small copies), sharp textures after ============================== */
const manager = new THREE.LoadingManager();
const LOAD = { done: 0, total: 1 };
manager.onProgress = (_u, done, total) => { LOAD.done = done; LOAD.total = total; $('loadpct').textContent = Math.round((done / total) * 100); };
const texLoader = new THREE.TextureLoader(manager);
const ANISO = renderer.capabilities.getMaxAnisotropy();
const prep = (t, srgb, repeat) => {
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.anisotropy = ANISO;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const later = [];      // [file, srgb, repeat, apply(tex)] — the sharp copies, fetched once the room is up
let VER = '';
function tex(file, srgb, repeat, apply) {
  const lo = /\.webp$/.test(file) ? file.replace(/\.webp$/, '_lo.webp') : null;
  const t = prep(texLoader.load(BASE + (lo || file) + VER), srgb, repeat);
  if (lo && apply) later.push([file, srgb, repeat, apply, t]);
  return t;
}
function loadSharp() {
  // decoded off the main thread, uploaded one per frame-ish, so the page never freezes when they land
  const bmp = typeof createImageBitmap === 'function' ? new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'none', premultiplyAlpha: 'none' }) : null;
  const queue = [];
  let busy = false;
  const pump = () => {
    if (busy || !queue.length) return; busy = true;
    const [t, apply, old] = queue.shift();
    renderer.initTexture(t); apply(t); old.dispose();
    setTimeout(() => { busy = false; pump(); }, 120);
  };
  for (const [file, srgb, repeat, apply, old] of later) {
    const done = (t) => { queue.push([prep(t, srgb, repeat), apply, old]); pump(); };
    if (bmp) bmp.load(BASE + file + VER, (b) => { const t = new THREE.Texture(b); t.needsUpdate = true; done(t); });
    else new THREE.TextureLoader().load(BASE + file + VER, done);
  }
}
const surfaces = [];   // meshes you can scrub
const fx = {};
let man = null;
const rv = { wireT0: -1, revealT0: -1 };   // reveal timeline

const ready = (async () => {
  man = await fetch(BASE + 'hall.json', { cache: 'no-cache' }).then((r) => r.json());
  VER = '?v=' + man.version;
  const draco = new DRACOLoader().setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  const gltf = await new GLTFLoader(manager).setDRACOLoader(draco).loadAsync(BASE + 'hall.glb' + VER);
  const sc = man.scene;
  CAM.fromArray(sc.cam); LOOK.fromArray(sc.look); camera.fov = sc.fov; camera.updateProjectionMatrix();
  camera.position.copy(CAM); camera.lookAt(LOOK);
  U.uFire.value.fromArray(sc.fire); U.uFloor.value = sc.floor;
  const details = {};
  const detail = (name) => {
    const d = man.detail && man.detail[name]; if (!d) return null;
    if (!details[name]) {
      const rec = { mats: [] };
      rec.t = tex(d.file, false, true, (t) => { rec.t = t; for (const m of rec.mats) m.uniforms.tDetail.value = t; });
      details[name] = rec;
    }
    return details[name];
  };
  const byKey = {};
  const wires = new THREE.Group();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const key = man.groups[o.name] ? o.name : o.parent && o.parent.name;
    const gm = man.groups[key]; if (!gm || !gm.dirty) return;
    if (!byKey[key]) {
      const rt = new THREE.WebGLRenderTarget(MASK, MASK, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      const g = byKey[key] = { key, rt, paintScene: new THREE.Scene(), box: new THREE.Box3(), meshes: [], mats: [], sc: gm.scale, sd: gm.dirty.scale };
      const sharp = TQ().hi;
      g.clean = tex(gm.file, true, false, sharp && ((t) => { g.clean = t; for (const m of g.mats) m.uniforms.tClean.value = t; }));
      g.dirty = tex(gm.dirty.file, true, false, sharp && ((t) => { g.dirty = t; for (const m of g.mats) m.uniforms.tDirty.value = t; }));
      groups.push(g);
    }
    const g = byKey[key];
    const lm0 = !o.geometry.attributes.uv1;
    const det = lm0 ? null : detail(String(o.material && o.material.name || '').replace(/^D_/, ''));
    o.material = surfaceMat({ clean: g.clean, dirty: g.dirty, mask: g.rt.texture, detail: det && det.t, sc: g.sc, sd: g.sd, lm0, puddles: key === 'ground' });
    g.mats.push(o.material); if (det) det.mats.push(o.material);
    o.layers.enable(1);
    o.geometry.computeBoundsTree();
    const pm = new THREE.Mesh(o.geometry, paintMat(lm0)); pm.matrixAutoUpdate = false; pm.matrix.copy(o.matrixWorld); pm.matrixWorld.copy(o.matrixWorld); pm.frustumCulled = false;
    g.paintScene.add(pm);
    g.box.expandByObject(o); g.meshes.push(o); surfaces.push(o);
    // only the real edges: creases sharper than the group's angle
    const eg = new THREE.EdgesGeometry(o.geometry, WIRE_ANGLE[key] || 30);
    if (eg.attributes.position.count < 160000) {
      const ln = new THREE.LineSegments(eg, wireMat); ln.matrixAutoUpdate = false; ln.matrix.copy(o.matrixWorld);
      ln.layers.set(2); ln.raycast = () => {}; ln.frustumCulled = false; wires.add(ln);
    } else eg.dispose();
  });
  clearMasks();
  scene.add(gltf.scene); scene.add(wires);
  buildFx(sc);
  rv.wireT0 = time;                          // the blueprint draws itself while the textures arrive
  if (Q.has('clean')) { U.uWave.value = 99; rv.revealT0 = time - 99; }
  await new Promise((res) => { manager.onLoad = res; if (LOAD.done >= LOAD.total && LOAD.done > 0) res(); });
  for (const g of groups) { renderer.initTexture(g.clean); renderer.initTexture(g.dirty); }
})();
ready.then(() => {
  $('load').textContent = 'READY'; $('dive').disabled = false;
  if (TQ().hi) loadSharp();
}).catch((e) => { console.error(e); $('load').textContent = 'COULD NOT LOAD THE SHRINE'; });

/* ============================== light, fire, fish, water ============================== */
const haloTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.15, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.08)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
const sprite = (color, scale, opacity = 0) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false }));
  s.scale.setScalar(scale); s.raycast = () => {}; scene.add(s); return s;
};
const SUN = new THREE.Vector3(0, -1, 0);
/* ============================== caustics: a moving net of light, drawn fresh every frame ============================== */
// The net is drawn into a texture laid flat on the floor plane (in metres), then every surface looks itself up
// in it by following the sunlight down. Same maths as the caustics lab, so the slider values carry over.
const caust = {
  rt: null, mat: null, scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), on: false,
  setup(sc) {
    if (!sc.holes || !sc.holes.length) return;
    const sun = U.uSunD.value.set(...sc.sun).normalize();
    const half = (sc.hole || sc.cell || 2.6) / 2; U.uHoleHalf.value = half;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    sc.holes.slice(0, 8).forEach((h, i) => {
      const t = (sc.floor - h[1]) / sun.y, fx_ = h[0] + sun.x * t, fz = h[2] + sun.z * t;
      U.uHolesF.value[i].set(fx_, fz);
      x0 = Math.min(x0, fx_); x1 = Math.max(x1, fx_); z0 = Math.min(z0, fz); z1 = Math.max(z1, fz);
    });
    U.uHoleN.value = Math.min(8, sc.holes.length);
    const m = 3.0 + 4.5;                       // room for the biggest area + widest spill the sliders allow
    U.uCaustBox.value.set(x0 - m, z0 - m, x1 - x0 + 2 * m, z1 - z0 + 2 * m);
    const W = TQ().hi ? 1024 : 512, Hh = Math.round(W * U.uCaustBox.value.w / U.uCaustBox.value.z);
    this.rt = new THREE.WebGLRenderTarget(W, Math.min(Hh, 2048), { type: THREE.HalfFloatType, depthBuffer: false });
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uBox: U.uCaustBox, uCell: { value: 1 }, uCell2: { value: 1 }, uWidth: { value: 0.1 }, uSharp: { value: 2 },
        uSpeed: { value: 0 }, uDrift: { value: 0 }, uWarp: { value: 0 }, uHot: { value: 0 }, uBright: { value: 1 }, uSplit: { value: 0 }, uGlow: { value: 0 },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: /* glsl */`
        precision highp float; varying vec2 vUv;
        uniform vec4 uBox; uniform float uTime, uCell, uCell2, uWidth, uSharp, uSpeed, uDrift, uWarp, uHot, uBright, uSplit, uGlow;
        vec2 hash2(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
        float vedge(vec2 x, float t){         // distance to the nearest cell wall, cells wobbling (Inigo Quilez)
          vec2 n = floor(x), f = fract(x), mg, mr; float md = 8.0;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j)); vec2 o = hash2(n + g); o = 0.5 + 0.42 * sin(t + 6.2831 * o);
            vec2 r = g + o - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } }
          md = 8.0;
          for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
            vec2 g = mg + vec2(float(i), float(j)); vec2 o = hash2(n + g); o = 0.5 + 0.42 * sin(t + 6.2831 * o);
            vec2 r = g + o - f; if (dot(mr - r, mr - r) > 1e-5) md = min(md, dot(0.5 * (mr + r), normalize(r - mr))); }
          return md;
        }
        vec2 warp(vec2 p, float t){ return p + uWarp * 0.22 * vec2(sin(p.y * 1.3 + t * 0.7) + 0.5 * sin(p.y * 2.9 - t * 0.4), sin(p.x * 1.1 - t * 0.6) + 0.5 * sin(p.x * 3.1 + t * 0.5)); }
        float line(float d){ return pow(clamp(1.0 - d / uWidth, 0.0, 1.0), uSharp); }
        vec2 caustic(vec2 p){
          float t = uTime * uSpeed, s = uTime * uDrift;
          vec2 a = warp(p, t) / uCell + vec2(s * 0.21, s * 0.13);
          vec2 b = mat2(0.8, -0.6, 0.6, 0.8) * warp(p * 1.07 + 3.1, t * 1.13) / (uCell * uCell2) - vec2(s * 0.15, -s * 0.19);
          float d1 = vedge(a, t), d2 = vedge(b, t * 1.3 + 1.7);
          float l1 = line(d1), l2 = line(d2);
          return vec2(max(l1, l2) + uHot * 2.0 * l1 * l2, pow(clamp(1.0 - min(d1, d2) / (uWidth * 4.0), 0.0, 1.0), 2.0));
        }
        void main(){
          vec2 p = uBox.xy + vUv * uBox.zw;
          vec2 off = vec2(0.7, 0.5) * uSplit * uCell;
          vec2 cG = caustic(p);
          float r = uSplit > 0.0 ? caustic(p - off).x : cG.x, b = uSplit > 0.0 ? caustic(p + off).x : cG.x;
          gl_FragColor = vec4(vec3(r, cG.x, b) * uBright + cG.y * uGlow, 1.0);
        }`,
    });
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
    U.tCaust.value = this.rt.texture; this.on = true;
  },
  update(time, k) {
    if (!this.on) return;
    const u = this.mat.uniforms;
    u.uTime.value = time; u.uCell.value = T.cCell; u.uCell2.value = T.cLayer2; u.uWidth.value = T.cWidth; u.uSharp.value = T.cSharp;
    u.uSpeed.value = T.cSpeed; u.uDrift.value = T.cDrift; u.uWarp.value = T.cWarp; u.uHot.value = T.cHot;
    u.uBright.value = T.cBright; u.uSplit.value = T.cSplit; u.uGlow.value = T.cGlow;
    U.uHoleHalf.value = T.cArea / 2; U.uCRound.value = T.cRound;
    U.uCSpread.value = T.cSpread; U.uCBase.value = T.cBase; U.uCShadow.value = T.cShadow;
    U.uCTint.value.set(1, 1, 1).lerp(C1.set(T.cTint), T.cTintAmt);
    U.uCAmt.value = T.cStrength * k;
    if (U.uCAmt.value <= 0 && T.cShadow <= 0) return;
    renderer.setRenderTarget(this.rt); renderer.render(this.scene, this.cam); renderer.setRenderTarget(null);
  },
};

function buildFx(sc) {
  caust.setup(sc);
  // sunlight beams through each broken coffer
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uOpacity: { value: 0 }, uTime: U.uTime },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform float uOpacity; uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float edge = pow(abs(dot(vN, vV)), 2.2); float fall = smoothstep(0.0, 0.55, vUv.y) * (0.6 + 0.4 * vUv.y);
        float streak = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(vUv.x * 19.0 + sin(vUv.y * 4.0 + uTime * 0.15) * 1.7) * sin(vUv.x * 7.0 - uTime * 0.05 + 1.3), 2.0);
        fall *= streak * (0.5 + 0.5 * smoothstep(1.0, 0.35, vUv.y));
        float shimmer = 0.75 + 0.25 * sin(vUv.x * 40.0 + uTime * 0.6) * sin(vUv.x * 17.0 - uTime * 0.4);
        gl_FragColor = vec4(vec3(0.45, 0.85, 1.0) * edge * fall * shimmer * uOpacity, 1.0); }`,
  });
  fx.beamMat = beamMat;
  SUN.set(...sc.sun).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  sc.holes.forEach((h, i) => {
    const from = new THREE.Vector3(h[0], sc.ceiling + 0.4, h[2]);
    const len = (from.y - sc.floor) / -SUN.y, to = from.clone().addScaledVector(SUN, len);
    const cw = sc.hole || sc.cell || 1.7;   // beam as wide as the hole it falls through
    const b = new THREE.Mesh(new THREE.CylinderGeometry(cw * 0.37, cw * 0.56, len, 20, 1, true), beamMat);
    b.position.lerpVectors(from, to, 0.5); b.quaternion.setFromUnitVectors(up, from.clone().sub(to).normalize());
    b.rotateY(i); b.raycast = () => {}; scene.add(b);
  });
  // the open coffers: a soft square of daylight in each opening (not a floating glow ball)
  const skyMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { opacity: { value: 0 }, uTime: U.uTime },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float opacity, uTime; varying vec2 vUv;
      void main(){ vec2 q = abs(vUv - 0.5) * 2.0; float sq = (1.0 - smoothstep(0.55, 1.0, max(q.x, q.y))) * (1.0 - smoothstep(0.3, 1.2, length(q)) * 0.5);
        float rip = 0.85 + 0.15 * sin(vUv.x * 9.0 + uTime * 0.7) * sin(vUv.y * 7.0 - uTime * 0.5);
        gl_FragColor = vec4(vec3(0.7, 0.95, 1.0) * sq * rip * opacity * 3.0, 1.0); }`,
  });
  const cell = (sc.hole || sc.cell || 1.25) * 1.15;
  sc.holes.forEach((h) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(cell, cell), skyMat); q.rotation.x = Math.PI / 2; q.position.set(h[0], sc.ceiling + 0.15, h[2]); q.raycast = () => {}; scene.add(q); });
  fx.sky = [skyMat.uniforms.opacity];
  dust.setBeams(sc);
  // the fire in the bowl
  const fireMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: U.uTime, uA: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; uniform float uA; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ return 0.55 * n(p) + 0.3 * n(p * 2.1) + 0.15 * n(p * 4.3); }
      void main(){
        float x = (vUv.x - 0.5) * 2.0, y = vUv.y / max(uA, 0.25);
        float q = fbm(vec2(x * 2.2, y * 3.2 - uTime * 2.4));
        float w = pow(max(1.0 - y, 0.0), 0.9) * 0.62 * (0.65 + 0.7 * q);
        float d = abs(x + (q - 0.5) * 0.5 * y) / max(w, 1e-3);
        float f = smoothstep(1.0, 0.15, d) * smoothstep(0.0, 0.06, y) * smoothstep(1.0, 0.35, y + (q - 0.5) * 0.4);
        vec3 col = mix(vec3(1.0, 0.3, 0.04), vec3(1.0, 0.86, 0.55), smoothstep(0.35, 0.95, f));
        gl_FragColor = vec4(col * f * uA * 2.2, 1.0); }`,
  });
  if (!sc.noFire) {   // the old shrine had a fire on its altar; the antechamber has none
    fx.fire = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.35).translate(0, 0.62, 0), fireMat);
    fx.fire.position.fromArray(sc.fire); fx.fire.position.y += 0.08; fx.fire.raycast = () => {}; scene.add(fx.fire);
    fx.fireGlow = sprite(new THREE.Color(1.0, 0.55, 0.2), 2.6); fx.fireGlow.position.set(sc.fire[0], sc.fire[1] + 0.5, sc.fire[2]);
  }
  // the guardians' lamps: dead in the buried room, they relight one by one as it's cleaned (the bake has them lit/unlit)
  fx.lamps = (man.lamps || []).map((l, i) => {
    const s = sprite(new THREE.Color(...l.color), 1.5); s.position.fromArray(l.pos);
    s.userData = { ph: i * 1.7, at: 0, p0: s.position.clone() };
    return s;
  });
  fx.lamps.slice().sort((a, b) => b.position.z - a.position.z).forEach((s, k, arr) => { s.userData.at = 0.12 + 0.75 * k / Math.max(arr.length - 1, 1); });
  fx.orbit = sc.noFire ? [sc.fire[0], sc.fire[2]] : [1.0, -1.5];
  // dark fish that come back once the water is clean
  const fishMat = new THREE.MeshBasicMaterial({ color: 0x0b1516, transparent: true, opacity: 0 });
  const body = new THREE.SphereGeometry(1, 16, 10).scale(0.42, 0.1, 0.05);
  const tail = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.2, 0.11, 0), new THREE.Vector3(0.2, -0.11, 0)]);
  fx.fishMat = fishMat;
  fx.fish = [[2.4, 4.6, 0.11, 0], [1.6, 3.9, -0.08, 2.1], [2.9, 5.2, 0.07, 4.0], [3.4, 5.8, 0.06, 1.2], [1.2, 3.3, -0.1, 5.1]].map(([r, y, w, ph]) => {
    const g = new THREE.Group(); g.add(new THREE.Mesh(body, fishMat));
    const t = new THREE.Mesh(tail, fishMat); t.position.x = 0.38; g.add(t); g.userData = { r, y, w, ph, t };
    g.traverse((o) => { o.raycast = () => {}; }); scene.add(g); return g;
  });
  // wet floor: a small mirror render of the room (the floor's roughness blurs it anyway), not every frame
  fx.reflector = new Reflector(new THREE.PlaneGeometry(40, 40), { textureWidth: 4, textureHeight: 4, clipBias: 0.003 });
  fx.reflector.rotation.x = -Math.PI / 2; fx.reflector.position.y = sc.floor; fx.reflector.updateMatrixWorld(true);
  sizeReflector();
}
const reflSize = () => [Math.max(64, Math.round(innerWidth * pixelRatio() * TQ().rs * 2)), Math.max(64, Math.round(innerHeight * pixelRatio() * TQ().rs * 2))];
function sizeReflector() { if (fx.reflector) fx.reflector.getRenderTarget().setSize(...reflSize()); }

/* ============================== water you can stir: suspended silt + dust in the light ============================== */
// Both clouds live on the CPU so the brush can push them around: hover stirs the water a little, scrubbing a lot.
const STIR = { p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), n: new THREE.Vector3(0, 1, 0), k: 0, R: 1.7 };
const BOX = { x0: -7.4, x1: 7.4, y0: 0.0, y1: 7.3, z0: -8, z1: 9 };
function cloud(N) {
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = lerp(BOX.x0, BOX.x1, Math.random()); pos[i * 3 + 1] = lerp(BOX.y0, BOX.y1, Math.random()); pos[i * 3 + 2] = lerp(BOX.z0, BOX.z1, Math.random());
    seed[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  return {
    g, N,
    update(dt, t) {
      const n = g.drawRange.count === Infinity ? N : Math.min(N, g.drawRange.count);
      const k = STIR.k, R = STIR.R, R2 = R * R, sp = STIR.p, sv = STIR.v, sn = STIR.n, damp = Math.exp(-dt * 1.3);
      for (let i = 0; i < n; i++) {
        const j = i * 3, s = seed[i];
        let x = pos[j], y = pos[j + 1], z = pos[j + 2];
        if (k > 0.001) {
          const dx = x - sp.x, dy = y - sp.y, dz = z - sp.z, d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < R2) {
            const f = (1 - Math.sqrt(d2) / R) * k * dt;
            // dragged along with the brush, plus a swirl around the surface normal
            vel[j] += sv.x * f * 5 + (sn.y * dz - sn.z * dy) * f * 4;
            vel[j + 1] += sv.y * f * 5 + (sn.z * dx - sn.x * dz) * f * 4 + f * 0.6;
            vel[j + 2] += sv.z * f * 5 + (sn.x * dy - sn.y * dx) * f * 4;
          }
        }
        vel[j] *= damp; vel[j + 1] *= damp; vel[j + 2] *= damp;
        const a = t * (0.04 + s * 0.05) + s * 40;
        x += (vel[j] + Math.sin(a) * 0.05) * dt; y += (vel[j + 1] + 0.02 + Math.sin(a * 0.7) * 0.02) * dt; z += (vel[j + 2] + Math.cos(a * 0.8) * 0.05) * dt;
        if (y > BOX.y1) y = BOX.y0; else if (y < BOX.y0) y = BOX.y1;
        if (x > BOX.x1) x = BOX.x0; else if (x < BOX.x0) x = BOX.x1;
        if (z > BOX.z1) z = BOX.z0; else if (z < BOX.z0) z = BOX.z1;
        pos[j] = x; pos[j + 1] = y; pos[j + 2] = z;
      }
      g.attributes.position.needsUpdate = true;
    },
  };
}
const uPR = { value: renderer.getPixelRatio() };
// suspended silt: thick while the room is buried, thinning as it's cleaned
const murk = (() => {
  const c = cloud(2600);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uA: { value: 1 }, uPR },
    vertexShader: `attribute float seed; uniform float uPR; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = (2.0 + seed * 3.0) * uPR * 6.0 / -mv.z;
        vA = smoothstep(26.0, 6.0, -mv.z) * (0.4 + 0.6 * seed); }`,
    fragmentShader: `uniform float uA; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * uA;
        gl_FragColor = vec4(vec3(0.35, 0.45, 0.36) * a * 0.35, 1.0); }`,
  });
  const p = new THREE.Points(c.g, m); p.frustumCulled = false; p.raycast = () => {}; scene.add(p);
  return { ...c, m };
})();
// dust: invisible in the dark, glowing only where it drifts through a shaft of sunlight
const dust = (() => {
  const c = cloud(2200);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uA: { value: 0 }, uPR, uTime: U.uTime, uHoles: { value: Array.from({ length: 16 }, () => new THREE.Vector3(0, -99, 0)) }, uNH: { value: 0 }, uSun: { value: SUN }, uTop: { value: 7.8 }, uBot: { value: 0.84 } },
    vertexShader: `attribute float seed; uniform float uPR, uTime, uTop, uBot; uniform vec3 uHoles[16]; uniform int uNH; uniform vec3 uSun; varying float vA;
      void main(){
        vec3 p = position; float lit = 0.0;
        float h = clamp((p.y - uBot) / (uTop - uBot), 0.0, 1.0), r0 = mix(0.95, 0.62, h);
        for (int i = 0; i < 16; i++) {
          if (i >= uNH) break;
          vec3 v = p - uHoles[i]; float t = dot(v, uSun); vec3 q = v - uSun * t;
          lit = max(lit, (1.0 - smoothstep(r0 * 0.45, r0, length(q))) * step(0.0, t));
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = (1.2 + seed * 2.2) * uPR * 7.0 / -mv.z;
        float tw = 0.6 + 0.4 * sin(uTime * (0.8 + seed * 2.0) + seed * 50.0);
        vA = lit * tw * smoothstep(30.0, 5.0, -mv.z); }`,
    fragmentShader: `uniform float uA; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d) * vA * uA;
        gl_FragColor = vec4(vec3(0.85, 0.97, 1.0) * a, 1.0); }`,
  });
  const p = new THREE.Points(c.g, m); p.frustumCulled = false; p.raycast = () => {}; scene.add(p);
  return {
    ...c, m,
    setBeams(sc) {
      sc.holes.slice(0, 16).forEach((h, i) => m.uniforms.uHoles.value[i].set(h[0], sc.ceiling + 0.4, h[2]));
      m.uniforms.uNH.value = Math.min(16, sc.holes.length); m.uniforms.uTop.value = sc.ceiling + 0.4; m.uniforms.uBot.value = sc.floor;
    },
  };
})();

// silt kicked up by the brush
const puffs = (() => {
  const N = 900, pos = new Float32Array(N * 3), age = new Float32Array(N).fill(9), vel = new Float32Array(N * 3), size = new Float32Array(N);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('age', new THREE.BufferAttribute(age, 1)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, uniforms: { uPR },
    vertexShader: `attribute float age; attribute float size; uniform float uPR; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = size * (1.0 + age * 2.5) * uPR * 60.0 / -mv.z; vA = smoothstep(2.2, 0.0, age) * smoothstep(0.0, 0.08, age); }`,
    fragmentShader: `varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, d) * vA * 0.22;
        gl_FragColor = vec4(vec3(0.16, 0.16, 0.12), a); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.raycast = () => {}; pts.renderOrder = 5; scene.add(pts);
  let next = 0;
  return {
    emit(p, n, count) {
      for (let k = 0; k < count; k++) {
        const i = next; next = (next + 1) % N;
        pos[i * 3] = p.x + (Math.random() - 0.5) * 0.2; pos[i * 3 + 1] = p.y + (Math.random() - 0.5) * 0.2; pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * 0.2;
        const s = 0.25 + Math.random() * 0.5;
        vel[i * 3] = n.x * s + (Math.random() - 0.5) * 0.5 + STIR.v.x * 0.3; vel[i * 3 + 1] = n.y * s + Math.random() * 0.35 + STIR.v.y * 0.3; vel[i * 3 + 2] = n.z * s + (Math.random() - 0.5) * 0.5 + STIR.v.z * 0.3;
        age[i] = 0; size[i] = 0.5 + Math.random() * 0.8;
      }
    },
    update(dt) {
      for (let i = 0; i < N; i++) {
        if (age[i] > 3) continue;
        age[i] += dt; const d = Math.exp(-dt * 1.6);
        vel[i * 3] *= d; vel[i * 3 + 1] = vel[i * 3 + 1] * d + dt * 0.05; vel[i * 3 + 2] *= d;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      }
      g.attributes.position.needsUpdate = true; g.attributes.age.needsUpdate = true; g.attributes.size.needsUpdate = true;
    },
  };
})();

// the brush ring, sitting on whatever surface is under the cursor
const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.0, 48), new THREE.MeshBasicMaterial({ color: 0x9ff4ff, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }));
ring.visible = false; ring.raycast = () => {}; ring.renderOrder = 6; scene.add(ring);
const dot = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), ring.material); ring.add(dot);

/* ============================== post: bloom, then grain, a touch of chromatic aberration, vignette ============================== */
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth * pixelRatio(), innerHeight * pixelRatio(), { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), T.bloomDirty, T.bloomRadius, T.bloomThreshold);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: T.vignette }, uGrain: { value: T.grain }, uCA: { value: T.aberration } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain, uCA; varying vec2 vUv;
    void main(){
      vec2 uv = vUv + vec2(sin(vUv.y * 30.0 + uTime * 1.3), cos(vUv.x * 24.0 + uTime)) * 0.0007;
      vec2 c = uv - 0.5; float r = length(c); float ca = uCA * (0.3 + r * 1.6);
      vec3 col = vec3(texture2D(tDiffuse, uv - c * ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv + c * ca).b);
      col = max(col - 0.018, 0.0) * 1.03;                                  // deep blacks
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col += vec3(-0.004, 0.014, 0.024) * (1.0 - smoothstep(0.0, 0.45, l)); // cold teal shadows
      col += vec3(0.03, 0.016, -0.01) * smoothstep(0.45, 1.0, l);           // warm highlights
      col = mix(vec3(l), col, 0.84);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.4);
      col *= mix(1.0, 1.0 - uVig, smoothstep(0.3, 1.0, r));
      float g = fract(sin(dot(uv * vec2(1931.0, 1087.0) + fract(uTime * 7.0) * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
      col += (g - 0.5) * uGrain * (1.0 - l * 0.6);
      gl_FragColor = vec4(col, 1.0);
    }`,
});
composer.addPass(grade);

function applyTier(t, remember) {
  tier = clamp(t, 0, 3);
  if (remember) localStorage.setItem('atl.tier', String(tier));
  const pr = pixelRatio();
  renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight);
  composer.setPixelRatio(pr); composer.setSize(innerWidth, innerHeight);
  uPR.value = pr;
  bloom.enabled = TQ().bloom;
  murk.g.setDrawRange(0, TQ().murk); dust.g.setDrawRange(0, TQ().dust);
  sizeReflector();
}
applyTier(tier, false);

/* ============================== progress: what the camera sees, how much is clean ============================== */
const PW = 192, PH = 108;
const probeRT = new THREE.WebGLRenderTarget(PW, PH, { depthBuffer: true });
const probeBuf = new Uint8Array(PW * PH * 4);
let progress = 0;
function measure() {
  const mask = camera.layers.mask;
  camera.layers.set(1); U.uProbe.value = 1;
  renderer.setRenderTarget(probeRT); renderer.setClearColor(0x000000, 0); renderer.clear();
  renderer.render(scene, camera);
  renderer.readRenderTargetPixels(probeRT, 0, 0, PW, PH, probeBuf);
  renderer.setRenderTarget(null); camera.layers.mask = mask; U.uProbe.value = 0;
  let sum = 0, n = 0;
  for (let i = 0; i < probeBuf.length; i += 4) if (probeBuf[i + 1] > 127) { n++; sum += probeBuf[i] > 230 ? 1 : (probeBuf[i] / 255) * 0.8; }
  return n ? sum / n : 0;
}

/* ============================== sound ============================== */
const audio = (() => {
  let ctx, scrub, scrubF, amb;
  function init() {
    if (ctx) return; ctx = new AudioContext();
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const noise = () => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; };
    scrubF = ctx.createBiquadFilter(); scrubF.type = 'bandpass'; scrubF.frequency.value = 900; scrubF.Q.value = 0.7;
    scrub = ctx.createGain(); scrub.gain.value = 0; noise().connect(scrubF).connect(scrub).connect(ctx.destination);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220;
    amb = ctx.createGain(); amb.gain.value = 0.05; noise().connect(lp).connect(amb).connect(ctx.destination);
    for (const f of [55, 82.4]) { const o = ctx.createOscillator(); o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0.012; o.connect(g).connect(ctx.destination); o.start(); }
  }
  return {
    init,
    scrub(v, speed) { if (!ctx) return; scrub.gain.setTargetAtTime(v ? clamp(0.03 + speed * 0.025, 0, 0.16) : 0, ctx.currentTime, 0.05); scrubF.frequency.setTargetAtTime(600 + speed * 120, ctx.currentTime, 0.1); },
    ping() {   // the sonar sweep that "computes" the room
      if (!ctx) return; const t = ctx.currentTime;
      const dl = ctx.createDelay(1.5); dl.delayTime.value = 0.32; const fb = ctx.createGain(); fb.gain.value = 0.38;
      dl.connect(fb).connect(dl); dl.connect(ctx.destination);
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(1350, t); o.frequency.exponentialRampToValueAtTime(820, t + 0.6);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      o.connect(g); g.connect(ctx.destination); g.connect(dl); o.start(t); o.stop(t + 1.3);
    },
    chime() {
      if (!ctx) return; const t = ctx.currentTime;
      [261.6, 329.6, 392, 523.3, 659.3].forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + i * 0.12); g.gain.exponentialRampToValueAtTime(0.05, t + i * 0.12 + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 3.5);
        o.connect(g).connect(ctx.destination); o.start(t + i * 0.12); o.stop(t + i * 0.12 + 3.6);
      });
      amb.gain.setTargetAtTime(0.025, t, 2);
    },
  };
})();

/* ============================== input ============================== */
let started = false, painting = false, done = false, doneAt = -1, startAt = 0, time = 0;
const mouse = new THREE.Vector2(9, 9), raycaster = new THREE.Raycaster(); raycaster.firstHitOnly = true;
const last = new THREE.Vector3(), hitP = new THREE.Vector3(), hitN = new THREE.Vector3(), par = new THREE.Vector2();
const prevHover = new THREE.Vector3(); let hasPrevHover = false;
let hasLast = false, hovering = false, speed = 0;
const _s = new THREE.Vector3(), _v = new THREE.Vector3();
addEventListener('pointermove', (e) => { mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); });
canvas.addEventListener('pointerdown', (e) => { if (!started || e.button !== 0) return; painting = true; hasLast = false; });
addEventListener('pointerup', () => { painting = false; hasLast = false; });
addEventListener('keydown', (e) => { if (e.code === 'Space' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) { U.uBefore.value = 1; e.preventDefault(); } });
addEventListener('keyup', (e) => { if (e.code === 'Space') U.uBefore.value = 0; });
function playReveal() { rv.revealT0 = time; audio.ping(); }
$('dive').addEventListener('click', () => {
  audio.init(); $('intro').hidden = true; started = true; startAt = time;
  if (rv.revealT0 < 0) playReveal();
  setTimeout(() => toast('Hold click and scrub. Start anywhere.', 4200), 1800);
});
const cmp = $('compare');
const before = (v) => { U.uBefore.value = v ? 1 : 0; $('done').classList.toggle('peek', !!v); };
cmp.addEventListener('pointerdown', () => before(1)); cmp.addEventListener('pointerup', () => before(0)); cmp.addEventListener('pointerleave', () => before(0));
$('stay').addEventListener('click', () => { $('done').hidden = true; });

let toastTimer;
function toast(msg, ms = 2600) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms); }

/* ============================== frame ============================== */
const clock = new THREE.Clock();
let measureT = 0, shown = 0, reflT = 0, reflOnce = false;
const perf = { acc: 0, n: 0, slow: 0, fps: 0, last: performance.now() };
const MILESTONES = [[0.25, 'The stone remembers its colour.'], [0.5, 'Halfway. The guardians\' lamps are waking.'], [0.75, 'The water is clearing.'], [0.9, 'Almost. Look for the last dark patches.']];
const C1 = new THREE.Color(), C2 = new THREE.Color();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05); time += dt;
  U.uTime.value = time; grade.uniforms.uTime.value = time;

  // if it stutters, drop a quality level (and remember it for next time)
  const now = performance.now(), raw = (now - perf.last) / 1000; perf.last = now;
  if (started && !document.hidden && raw < 0.5) {
    perf.acc += raw; perf.n++;
    if (perf.acc > 2) {
      perf.fps = perf.n / perf.acc; perf.slow = perf.fps < 42 ? perf.slow + 1 : 0;
      if (perf.slow >= 2 && tier > 0 && !Q.has('q')) { applyTier(tier - 1, true); perf.slow = 0; }
      perf.acc = perf.n = 0;
    }
  }

  // tiny parallax, frozen while scrubbing so the brush stays put
  if (!painting) par.lerp(mouse.x > 5 ? par.set(0, 0) : mouse, 1 - Math.exp(-dt * 2));
  camera.position.set(CAM.x + par.x * 0.1, CAM.y + par.y * 0.05, CAM.z);
  camera.lookAt(LOOK);

  // reveal: blueprint wave on load, a sonar ping every few seconds on the title, then the room fills in
  const rs = T.revealSpeed;
  U.uWire.value = rv.wireT0 >= 0 ? ease((time - rv.wireT0) / (3.4 / rs)) * 36 : -10;
  U.uPing.value = rv.wireT0 >= 0 && !started ? (((time - rv.wireT0) % 5.5) - 1.5) * 9 : -10;
  U.uReveal.value = rv.revealT0 >= 0 ? -1 + ease((time - rv.revealT0) / (3.2 / rs)) * 38 : -10;
  const shownA = clamp((U.uReveal.value + 1) / 18, 0, 1);
  U.uWireA.value = T.wire;

  // brush
  STIR.k *= Math.exp(-dt * 6);
  if (started && surfaces.length) {
    raycaster.setFromCamera(mouse, camera);
    const hit = raycaster.intersectObjects(surfaces, false)[0];
    hovering = !!hit;
    if (hit) {
      hitP.copy(hit.point); hitN.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      if (hitN.dot(raycaster.ray.direction) > 0) hitN.negate();
      const R = clamp(hit.distance * 0.045, 0.25, 1.2) * T.brushSize;
      ring.visible = true; ring.position.copy(hitP).addScaledVector(hitN, 0.02); ring.lookAt(hitP.clone().add(hitN)); ring.scale.setScalar(R);
      ring.material.opacity = painting ? 0.55 : 0.3;
      U.uHover.value.copy(hitP);
      // stir the water in front of the surface
      if (hasPrevHover && dt > 0) _v.copy(hitP).sub(prevHover).divideScalar(dt).clampLength(0, 6); else _v.set(0, 0, 0);
      STIR.v.lerp(_v, 0.35); STIR.p.copy(hitP).addScaledVector(hitN, 0.45); STIR.n.copy(hitN); STIR.R = 1.2 + R;
      STIR.k = Math.max(STIR.k, (painting ? 1 : 0.35) * T.stir);
      prevHover.copy(hitP); hasPrevHover = true;
      if (painting && !done) {
        const dist = hasLast ? last.distanceTo(hitP) : 0;
        speed = lerp(speed, dist / dt, 0.2);
        if (hasLast && dist > 0.001 && dist < 4) {
          const steps = Math.min(16, Math.ceil(dist / (R * 0.3)));
          const str = 0.14 * T.scrubSpeed * Math.min(1, dist / (steps * R * 0.3));
          for (let i = 1; i <= steps; i++) stamp(_s.copy(last).lerp(hitP, i / steps), R, str);
        } else stamp(hitP, R, dt * 1.4 * T.scrubSpeed);
        puffs.emit(hitP, hitN, Math.ceil(1 + Math.min(speed, 8) * 0.6));
        last.copy(hitP); hasLast = true;
      }
    } else { ring.visible = false; hasLast = false; hasPrevHover = false; speed = lerp(speed, 0, 0.2); U.uHover.value.set(0, -99, 0); }
    audio.scrub(painting && hovering && !done, Math.min(speed, 10));
  }
  $('bstate').textContent = done ? 'DONE' : painting ? 'SCRUBBING' : 'READY';
  puffs.update(dt); murk.update(dt, time); dust.update(dt, time);

  // progress
  measureT -= dt;
  if (started && surfaces.length && measureT <= 0 && !done) {
    measureT = 0.3; progress = measure();
    const pct = Math.floor(progress * 100);
    $('pct').textContent = pct; $('meter').style.width = pct + '%';
    for (const m of MILESTONES) if (progress >= m[0] && shown < m[0]) { shown = m[0]; toast(m[1], 3600); }
    if (progress >= 0.965) finish();
  }

  // the room comes alive as it's cleaned, and fully when it's done
  const after = doneAt >= 0 ? clamp((time - doneAt) / 3.5, 0, 1) : 0;
  const p = done ? 1 : progress;
  renderer.toneMappingExposure = T.exposure; U.uGain.value = T.gain; U.uDetail.value = T.detail; U.uFloorRefl.value = T.floorRefl;
  U.uLit.value = lerp(T.litDirty, T.litClean, Math.max(p * 0.53, after));
  if (doneAt >= 0) U.uWave.value = lerp(-2, 40, clamp((time - doneAt) / 3.2, 0, 1));
  const fogK = Math.max(p * 0.7, after);
  scene.fog.color.lerpColors(C1.set(T.fogDirtyCol), C2.set(T.fogCleanCol), fogK);
  scene.fog.density = lerp(T.fogDirty, T.fogClean, fogK);
  U.uMist.value = lerp(T.mistDirty, T.mistClean, fogK); U.uMistH.value = T.mistHeight;
  U.uMistCol.value.lerpColors(C1.set(T.mistDirtyCol), C2.set(T.mistCleanCol), fogK);
  murk.m.uniforms.uA.value = lerp(T.murkDirty, T.murkClean, Math.max(p * 0.7, after));
  const beamK = Math.max(p * 0.38, after);
  dust.m.uniforms.uA.value = T.dust * lerp(0.35, 1.0, beamK) * shownA;
  if (fx.beamMat) {
    fx.beamMat.uniforms.uOpacity.value = lerp(T.beamDirty, T.beamClean, beamK) * shownA;
    for (const s of fx.sky) s.value = lerp(lerp(0.06, 0.12, p), 0.22, after) * shownA;
    const smoulder = lerp(0.22, 0.35, p);
    const fireA = lerp(smoulder, 1, after) * shownA;
    if (fx.fire) {
      fx.fire.material.uniforms.uA.value = fireA;
      fx.fire.rotation.y = Math.atan2(camera.position.x - fx.fire.position.x, camera.position.z - fx.fire.position.z);
      fx.fireGlow.material.opacity = (0.5 + Math.sin(time * 9) * 0.04 + Math.sin(time * 23) * 0.03) * fireA;
    }
    U.uLampN.value = Math.min(8, fx.lamps.length); U.uLampR.value = T.lampReach;
    U.uLampCol.value.set(T.lampCol).multiplyScalar(T.lampLight * (man && man.scene && man.scene.liveLamps ? 1 : 0));
    fx.lamps.forEach((l, i) => {
      const on = Math.max(clamp((p - l.userData.at) * 10, 0, 1), after);
      const fl = 1 + T.lampFlicker * (Math.sin(time * 8 + l.userData.ph) * 0.6 + Math.sin(time * 19 + l.userData.ph) * 0.4);
      l.material.opacity = on * T.lampGlowA * fl * shownA; l.material.color.set(T.lampCol); l.scale.setScalar(T.lampGlow);
      if (i < 8) { U.uLampOn.value[i] = on * fl * shownA; U.uLampP.value[i].set(l.userData.p0.x, l.userData.p0.y + T.lampY, l.userData.p0.z); }
    });
    fx.fishMat.opacity = after;
    for (const f of fx.fish) {
      const u = f.userData, a = time * u.w + u.ph;
      f.position.set(fx.orbit[0] + Math.cos(a) * u.r, u.y + Math.sin(a * 1.7) * 0.25, fx.orbit[1] + Math.sin(a) * u.r * 0.7);
      const vx = -Math.sin(a) * u.w, vz = Math.cos(a) * 0.7 * u.w; f.rotation.y = Math.atan2(vz, -vx); u.t.rotation.y = Math.sin(time * 7 + u.ph) * 0.45;
    }
    // wet floor reflection, at most reflHz times a second (the floor must not sample it while it's being drawn)
    reflT -= dt;
    const hz = TQ().reflHz;
    if (T.puddles > 0 && shownA > 0 && (reflT <= 0 || !reflOnce)) {
      reflT = 1 / hz; reflOnce = true;
      U.tRefl.value = BLACK; U.uPuddle.value = 0;
      fx.reflector.onBeforeRender(renderer, scene, camera);
      U.tRefl.value = fx.reflector.getRenderTarget().texture;
      U.uReflMat.value.copy(fx.reflector.material.uniforms.textureMatrix.value).multiply(fx.reflector.matrixWorld.clone().invert());
    }
    U.uPuddle.value = T.puddles;
  }
  bloom.strength = lerp(T.bloomDirty, T.bloomClean, after); bloom.radius = T.bloomRadius; bloom.threshold = T.bloomThreshold;
  grade.uniforms.uVig.value = T.vignette; grade.uniforms.uGrain.value = T.grain; grade.uniforms.uCA.value = T.aberration;

  if (started) { const s = Math.floor((doneAt >= 0 ? doneAt : time) - startAt); $('clock').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }

  renderer.setRenderTarget(null);
  caust.update(time, lerp(0.35, 1.0, Math.max(p, after)));     // dim while buried, full once restored
  composer.render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function finish() {
  if (done) return;
  done = true; doneAt = time; painting = false;
  $('pct').textContent = 100; $('meter').style.width = '100%';
  audio.chime();
  const s = Math.floor(time - startAt);
  $('donetxt').textContent = `Restored in ${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s. The lamps are lit, the great door is clear, and the fish are coming back. The next room soon.`;
  setTimeout(() => { if (done) $('done').hidden = false; }, 4200);
}
function rebury() {
  clearMasks(); done = false; doneAt = -1; progress = 0; shown = 0; U.uWave.value = -10;
  $('pct').textContent = 0; $('meter').style.width = '0%'; $('done').hidden = true;
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); sizeReflector();
});

// debug handle
window.__rst = { scene, camera, U, T, groups, finish, rebury, measure: () => measure(), stamp, applyTier, get tier() { return tier; }, get fps() { return perf.fps; }, get progress() { return progress; } };

// the reference picture, opened from the title screen
$('goalbtn').addEventListener('click', () => { $('goal').hidden = false; });
$('goal').addEventListener('click', () => { $('goal').hidden = true; });
addEventListener('keydown', (e) => { if (e.code === 'Escape') $('goal').hidden = true; });

/* ============================== ?tune: art-direct by eye, then send the numbers ============================== */
if (Q.has('tune')) {
  import('https://cdn.jsdelivr.net/npm/lil-gui@0.20.0/+esm').then(({ GUI }) => {
    const gui = new GUI({ title: 'Tune · Atlantis Restore' });
    const save = () => localStorage.setItem('atl.tune', JSON.stringify(T));
    gui.onChange(save);
    const info = { gpu: GPU.name || '?', fps: 0, quality: tier };
    const fq = gui.addFolder('Quality');
    fq.add(info, 'gpu').disable();
    fq.add(info, 'fps').listen().disable();
    fq.add(info, 'quality', { low: 0, medium: 1, high: 2, ultra: 3 }).onChange((v) => applyTier(+v, true));
    setInterval(() => { info.fps = Math.round(perf.fps); info.quality = tier; }, 500);
    const fl = gui.addFolder('Light');
    fl.add(T, 'exposure', 0.3, 2.5, 0.01); fl.add(T, 'gain', 0.5, 3, 0.01);
    fl.add(T, 'litDirty', 0.2, 1.5, 0.01).name('lit (buried)'); fl.add(T, 'litClean', 0.2, 2, 0.01).name('lit (restored)');
    fl.add(T, 'beamDirty', 0, 0.4, 0.005).name('beams (buried)'); fl.add(T, 'beamClean', 0, 0.6, 0.005).name('beams (restored)');
    fl.add(T, 'dust', 0, 4, 0.05).name('dust in beams');
    const ff = gui.addFolder('Fog & mist');
    ff.add(T, 'fogDirty', 0, 0.15, 0.001).name('fog (buried)'); ff.add(T, 'fogClean', 0, 0.15, 0.001).name('fog (restored)');
    ff.addColor(T, 'fogDirtyCol').name('fog colour (buried)'); ff.addColor(T, 'fogCleanCol').name('fog colour (restored)');
    ff.add(T, 'mistDirty', 0, 3, 0.01).name('mist (buried)'); ff.add(T, 'mistClean', 0, 3, 0.01).name('mist (restored)');
    ff.add(T, 'mistHeight', 0.1, 4, 0.01).name('mist height');
    ff.addColor(T, 'mistDirtyCol').name('mist colour (buried)'); ff.addColor(T, 'mistCleanCol').name('mist colour (restored)');
    ff.add(T, 'murkDirty', 0, 3, 0.01).name('silt (buried)'); ff.add(T, 'murkClean', 0, 3, 0.01).name('silt (restored)');
    const fp = gui.addFolder('Camera look');
    fp.add(T, 'bloomDirty', 0, 1.5, 0.01).name('bloom'); fp.add(T, 'bloomClean', 0, 1.5, 0.01).name('bloom (finale)');
    fp.add(T, 'bloomRadius', 0, 1.5, 0.01); fp.add(T, 'bloomThreshold', 0, 1.5, 0.01);
    fp.add(T, 'vignette', 0, 1, 0.01); fp.add(T, 'grain', 0, 0.15, 0.001); fp.add(T, 'aberration', 0, 0.01, 0.0001);
    fp.add(T, 'puddles', 0, 2, 0.01).name('puddles'); fp.add(T, 'floorRefl', 0, 1.5, 0.01).name('floor reflection');
    fp.add(T, 'detail', 0, 1, 0.01).name('stone detail');
    const fc = gui.addFolder('Caustics');
    fc.add(T, 'cStrength', 0, 3, 0.01).name('strength on lit stone'); fc.add(T, 'cShadow', 0, 6, 0.01).name('strength in the spill');
    fc.add(T, 'cArea', 0.3, 6, 0.05).name('lit area size (m)'); fc.add(T, 'cRound', 0, 1, 0.01).name('area shape: square → round');
    fc.add(T, 'cSpread', 0, 4, 0.05).name('spill past the area');
    fc.add(T, 'cCell', 0.2, 2.5, 0.01).name('cell size (m)'); fc.add(T, 'cLayer2', 0.3, 1.5, 0.01).name('2nd layer size');
    fc.add(T, 'cWidth', 0.01, 0.35, 0.005).name('line thickness'); fc.add(T, 'cSharp', 0.5, 8, 0.1).name('line sharpness');
    fc.add(T, 'cWarp', 0, 2, 0.01).name('waviness'); fc.add(T, 'cHot', 0, 3, 0.01).name('crossing hot spots');
    fc.add(T, 'cSpeed', 0, 3, 0.01).name('wobble speed'); fc.add(T, 'cDrift', 0, 2, 0.01).name('layer slide speed');
    fc.add(T, 'cBright', 0, 8, 0.05).name('line brightness'); fc.add(T, 'cBase', 0, 1.5, 0.01).name('light between lines');
    fc.addColor(T, 'cTint').name('water tint'); fc.add(T, 'cTintAmt', 0, 1, 0.01).name('tint amount');
    fc.add(T, 'cSplit', 0, 0.12, 0.001).name('rainbow split'); fc.add(T, 'cGlow', 0, 2, 0.01).name('glow');
    const fw = gui.addFolder('Wall lamps');
    fw.add(T, 'lampLight', 0, 6, 0.01).name('light on the room'); fw.add(T, 'lampReach', 0.5, 12, 0.1).name('reach (m)');
    fw.addColor(T, 'lampCol').name('colour'); fw.add(T, 'lampFlicker', 0, 1, 0.01).name('flicker');
    fw.add(T, 'lampY', -1, 1.5, 0.01).name('light height');
    fw.add(T, 'lampGlow', 0, 5, 0.05).name('flame glow size'); fw.add(T, 'lampGlowA', 0, 2, 0.01).name('flame glow brightness');
    const fb = gui.addFolder('Brush');
    fb.add(T, 'brushSize', 0.3, 3, 0.01).name('size'); fb.add(T, 'scrubSpeed', 0.2, 5, 0.01).name('scrub speed'); fb.add(T, 'stir', 0, 4, 0.01).name('stirs the water');
    const fr = gui.addFolder('Reveal');
    fr.add(T, 'wire', 0, 4, 0.01).name('wireframe glow'); fr.add(T, 'revealSpeed', 0.2, 3, 0.01).name('wave speed');
    const act = {
      copy() {
        const out = {}; for (const k in T) if (T[k] !== DEFAULTS[k]) out[k] = T[k];
        navigator.clipboard.writeText(JSON.stringify(out, null, 1)).then(() => toast('Copied. Paste it to Claude.', 2600), () => { console.log(out); toast('Could not copy: values are in the console', 3000); });
      },
      reset() { Object.assign(T, DEFAULTS); gui.controllersRecursive().forEach((c) => c.updateDisplay()); save(); },
      replay() { rv.wireT0 = time; rv.revealT0 = -1; setTimeout(() => playReveal(), 2400); },
      finish() { finish(); },
      rebury() { rebury(); },
    };
    gui.add(act, 'copy').name('📋 Copy values');
    gui.add(act, 'replay').name('Replay reveal');
    gui.add(act, 'finish').name('Finish the room');
    gui.add(act, 'rebury').name('Bury it again');
    gui.add(act, 'reset').name('Reset to defaults');
  }).catch((e) => console.warn('tune panel failed to load', e));
}
