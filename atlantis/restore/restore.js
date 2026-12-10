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
  vignette: 1, grain: 0.048, aberration: 0,
  brushSize: 1.29, scrubSpeed: 0.99, stir: 0.58, puddles: 0.25,
  wire: 1.0, revealSpeed: 1.0, detail: 0.74, floorRefl: 0.35,
  // caustics: sunlight through the moving sea surface, crawling on everything under the roof holes
  cStrength: 1.9, cShadow: 2.53, cCell: 1.51, cLayer2: 0.64, cWidth: 0.245, cSharp: 5.1, cWarp: 0.4, cHot: 1.1,
  cSpeed: 0.3, cDrift: 0.08, cBright: 1.7, cBase: 0.22, cSplit: 0.016, cGlow: 0.24,
  cTint: '#00854b', cTintAmt: 0.79, cSpread: 1.75, cArea: 2.5, cRound: 1,
  // the guardians' wall lamps, lit live (not baked) so they can be tuned
  // the opening: the dark, one fish in the sunbeam, the freeze, the ring
  opDarkTime: 3.5,
  opFishSize: 1.0, opFishBack: '#5d7e8a', opFishBelly: '#dfe7e3', opFishShine: 1.0, opFishSun: 3.0,
  opFishTime: 4.2, opWave: 0.8, opTail: 7.0, opFishY: 2.6, opFrom: 1,
  opFreeze: 0.6, opFreezeAt: 0.9, opVig: 0.35, opThoom: 1.0,
  opRingSize: 1.3, opRingW: 1.5, opRingCol: '#bff6ff', opRingBreath: 1.6, opRingDraw: 0.7, opTextSize: 13, opTextGap: 26,
  // the trident: thrown from your hand, flies back to it
  trSize: 0.66, trCol: '#e9e7e2', trShine: 1, trSpeed: 43.5, trArc: 0.3, trDrag: 1.13, trSpin: 1.7, trBubbles: 1.6,
  trShake: 0.18, trStick: 0.36, trReturn: 0.64, trReturnArc: 0.91, trGlow: 0.29, trGlowCol: '#00ffd5', trSound: 0.25,
  trHandX: 0.64, trHandY: -0.42, rtSize: 12, rtCol: '#a0e8f8',
  // the scissors: held in your hand once bought, with their own crosshair
  scSize: 0.39, scCol: '#c9a46a', scShine: 0.77, scHandX: 0.43, scHandY: -0.31, scTilt: 0.59, scFollow: 0.35, scBob: 1.0,
  scOpen: 0.22, scInTime: 1.36, scSwap: 0.25, scRtSize: 18, scRtCol: '#a0e8f8', scRtVine: '#56f070',
  // snipping: how wide one snip reaches, how the cut piece falls and fades, and the wait between snips
  scCutR: 0.77, scCool: 0, scFall: 0.5, scSway: 1.0, scDrift: 1.0, scFadeDelay: 1.2, scFade: 1.5,
  // the feel of a snip: its sound, loose leaves fluttering down, a puff of silt
  // the broom: held in your hand once bought; its crosshair is a soft circle on the floor (step 2 sweeps inside it)
  bmSize: 0.595, bmBright: 1.4, bmTwist: -1.42, bmFlip: true, bmHandX: 0.63, bmHandY: -1.2, bmTilt: -0.13, bmFollow: 0.2, bmBob: 0.41,
  bmInTime: 1.07, bmSwap: 0.19, bmRadius: 0.6, bmRtCol: '#e8d6a8', bmRtA: 0.35,
  // sweeping: how fast the sand goes, how far down it can go (1 = right to the floor), and how much lighter it looks
  bmSpeed: 3.27, bmDepth: 0.52, bmLighten: 1,
  // the feel of sweeping: the swish, the sand cloud it kicks up (which settles back down), the broom swinging with your strokes
  bmSound: 0.5, bmCloud: 1.0, bmCloudCol: '#a8946a', bmCloudA: 1.6, bmSettle: 1.0, bmSwing: 1,
  scSound: 0.35, scLeaves: 4, scLeafSize: 0.185, scLeafSink: 2.2, scFlutter: 1.0, scLeafLife: 4.5, scPuff: 1.0,
  // the catch: how the speared fish turns into money
  catchStyle: 'pinned', caFlash: 1.65, caWriggle: 1.0, caCoinSize: 0.74, caCoinTime: 0.46, caFly: 0.6, caPopSize: 18, caSound: 0.5, caMoneySize: 36,
  // the shop bar and the lights unlock
  unLampDelay: 0.75, unFlare: 0, unWaveDelay: 1.02, unWave: 1.0, shopSize: 1.04, unOffTime: 1.6,
  // the camera (the game's own, not the bake's): the view from before the caustics rebake
  camY: 2.06, camZ: 12.64, camLook: 3.98, camFov: 43.8,
  // toothbrush zoom test: where the camera glides to for a close look at the left wall (world metres)
  // how bright the room gets once the lights are on (the dark room stays at 1)
  litBright: 3.0,
  // toothbrush film test: the grime on the walls and pillars that the toothbrush scrubs off
  tbFilm: true, tbLeftOnly: true, tbAmt: 0.85, tbTint: '#3a4a2a', tbPatch: 0.6, tbStreak: 0.7, tbLow: 0.6, tbScale: 1.0,
  tbRadius: 0.22, tbSpeed: 1.0, tbSound: 0.6,
  // the film's own texture: how much it covers the wall (0 = just tints the stone), its two slime colours, specks, wet sheen
  // what's under the grime: plain grey concrete like the first clay blockout (0 = the wall as baked)
  tbUnder: 1.0, tbUnderLift: 1.0, tbConcCol: '#a3a29c', tbConcLift: 2.2, tbConcPores: 0.5,
  tbCover: 0.85, tbSlimeA: '#1f2a14', tbSlimeB: '#4d5226', tbSpots: 0.5, tbSheen: 0.6, tbLift: 1.6, tbBlur: 4.0,
  zmCamX: 1.93, zmCamY: 4.09, zmCamZ: 6.7, zmLookX: -6.5, zmLookY: 3.6, zmLookZ: -3.0, zmFov: 58, zmTime: 1.4,
  // hunting: fish keep swimming through, and you spear them for money
  // fish light: only what's really there (the sunbeams, the wall lamps, a little ambient)
  fishAmbDark: 0.05, fishAmbLit: 0.14, fishBeam: 1.0, fishBeamEdge: 0.6, fishLamp: 3.0, fishCaust: 1.0, fishShadow: 0.5,
  // pausing: now and then a fish stops somewhere you can see, hovers and looks around (and pecks, if it's by stone)
  huPitch: 30, huTurn: 6,
  huPause: 0.5, huPauseTime: 2.5, huLook: 0.5, huNibble: 0.8,
  huEvery: 3.5, huMax: 4, huSpeed: 2.02, huWary: 2.2, huBolt: 9.7, huHitR: 0.58, huAim: 1.06, huDarkLit: 0.08, huLit: 0.75, trCooldown: 0.25,
  huNew: 0.6, huSides: 1, huBack: 1, huAbove: 0.7, huFront: 0.5, huPillar: 1, huMapCell: 0.5, huClear: 0.45,
  hu0Tint: '#ffffff', hu1Tint: '#ffffff', fishShine: 0.6,
  // the later fish, one stage per tool bought: size, pay range, tint
  fs_wrasse_size: 1.0, fs_wrasse_min: 30, fs_wrasse_max: 60, fs_wrasse_tint: '#ffffff',
  fs_seabream_size: 1.1, fs_seabream_min: 100, fs_seabream_max: 200, fs_seabream_tint: '#ffffff',
  fs_angelfish_size: 0.9, fs_angelfish_min: 100, fs_angelfish_max: 200, fs_angelfish_tint: '#ffffff',
  fs_parrotfish_size: 1.3, fs_parrotfish_min: 300, fs_parrotfish_max: 500, fs_parrotfish_tint: '#ffffff',
  fs_grouper_size: 1.5, fs_grouper_min: 500, fs_grouper_max: 700, fs_grouper_tint: '#ffffff',
  fs_lionfish_size: 1.1, fs_lionfish_min: 700, fs_lionfish_max: 1000, fs_lionfish_tint: '#ffffff',
  // the golden fish: one in every ~1000, any time
  huGoldOdds: 1000, huGoldPay: 1000, huGoldSize: 1.1, goldKind: 'lionfish', goldShine: 1.0,
  hu0Size: 0.8, hu0Pay: 0.10, hu0Back: '#454545', hu0Belly: '#ffffff', hu0Stripe: 0,
  hu1Size: 0.9, hu1PayMin: 5, hu1PayMax: 11, hu1Back: '#01a1c1', hu1Belly: '#7f7c7a', hu1Stripe: 1, hu1StripeCol: '#380400',
  lampLight: 0.21, lampReach: 3, lampCol: '#c97d36', lampFlicker: 0.15, lampGlow: 0.8, lampGlowA: 2, lampY: 0.6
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
function applyCam() {
  CAM.set(0.15, T.camY, T.camZ); LOOK.set(0.3, T.camLook, -4.0);   // x and the look depth are the old view's too
  if (camera.fov !== T.camFov) { camera.fov = T.camFov; camera.updateProjectionMatrix(); }
}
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
  uFilmAmt: { value: 0 }, uFilmTint: { value: new THREE.Color('#3a4a2a') }, uFilmPatch: { value: 0.6 }, uFilmStreak: { value: 0.7 },
  uFilmUnder: { value: 1 }, uUnderLift: { value: 1 }, uConcCol: { value: new THREE.Color() }, uConcLift: { value: 2.2 }, uConcPores: { value: 0.5 },
  uFilmCover: { value: 0.85 }, uFilmA: { value: new THREE.Color() }, uFilmB: { value: new THREE.Color() }, uFilmSpots: { value: 0.5 },
  uFilmSheen: { value: 0.6 }, uFilmLift: { value: 1.6 }, uFilmBlur: { value: 4 },
  uFilmLow: { value: 0.6 }, uFilmScale: { value: 1 }, uFilmMin: { value: new THREE.Vector3() }, uFilmMax: { value: new THREE.Vector3() },
  tSweep: { value: null }, uSweepDepth: { value: 0.75 }, uSweepLight: { value: 0.2 },
  uCutNow: { value: 0 }, uCutFall: { value: 0.5 }, uCutSway: { value: 1 }, uCutDrift: { value: 1 }, uCutDelay: { value: 1.2 }, uCutFade: { value: 1.5 },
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
  #ifdef SWEEP
  // swept sand: the broom paints this mask (in lightmap space); the sand sinks toward the floor under it
  uniform sampler2D tSweep; uniform float uSweepDepth, uFloor;
  varying float vSwept;
  #endif
  #ifdef CUTS
  // a snipped vine: aCut = (the cut point, when it was cut; -1 = still growing), aOut = which way its wall faces
  attribute vec4 aCut; attribute vec2 aOut;
  uniform float uCutNow, uCutFall, uCutSway, uCutDrift, uCutDelay, uCutFade;
  varying float vCutA;
  vec3 rotAx(vec3 v, vec3 k, float a){ return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a)); }
  #endif
  void main(){
  #ifdef LM_UV0
    vLm = uv; vTile = uv;
  #else
    vLm = uv1; vTile = uv;
  #endif
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec3 nrm = mat3(modelMatrix) * normal;
  #ifdef SWEEP
    // only what's above the floor can go down (the floor and the steps below it stay put), and never all of it
    vSwept = texture2D(tSweep, vLm).r;
    wp.y -= max(wp.y - uFloor, 0.0) * uSweepDepth * vSwept;
  #endif
  #ifdef CUTS
    vCutA = 0.0;
    if (aCut.w >= 0.0) {
      // the cut piece lets go: swings side to side along the wall, leans out, sinks slowly through the water
      float a = max(uCutNow - aCut.w, 0.0);
      vec3 piv = aCut.xyz, o3 = normalize(vec3(aOut.x, 0.0, aOut.y) + 1e-4), side = normalize(cross(vec3(0.0, 1.0, 0.0), o3));
      float ph = fract(sin(dot(piv.xz, vec2(12.9898, 78.233))) * 43758.5453) * 6.28;
      float sway = uCutSway * 0.35 * sin(a * 2.4 + ph) * min(a * 2.0, 1.0) * exp(-a * 0.4);
      float lean = uCutDrift * 0.5 * (1.0 - exp(-a * 1.5));
      vec3 rel = rotAx(rotAx(wp.xyz - piv, o3, sway), side, -lean);
      nrm = rotAx(rotAx(nrm, o3, sway), side, -lean);
      wp.xyz = piv + rel + o3 * uCutDrift * 0.15 * (1.0 - exp(-a * 2.0)) - vec3(0.0, uCutFall * (0.3 * a * a + 0.12 * a), 0.0);
      vCutA = clamp((a - uCutDelay) / max(uCutFade, 0.01), 0.0, 1.0);
    }
  #endif
    vW = wp.xyz; vN = normalize(nrm);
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
  #ifdef CUTS
  varying float vCutA;
  #endif
  #ifdef SWEEP
  varying float vSwept; uniform float uSweepLight;
  #endif
  #ifdef FILM
  uniform float uFilmAmt, uFilmPatch, uFilmStreak, uFilmLow, uFilmScale; uniform vec3 uFilmTint, uFilmMin, uFilmMax;
  uniform float uFilmCover, uFilmSpots, uFilmSheen, uFilmLift, uFilmBlur; uniform vec3 uFilmA, uFilmB;
  uniform float uFilmUnder, uConcLift, uConcPores; uniform vec3 uConcCol;
  #ifdef UNDER
  uniform sampler2D tUnder; uniform float uSU, uUnderLift;
  #endif
  #endif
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
  #ifdef CUTS
    // fading out as a dither, so the falling piece needs no transparency sorting
    if (vCutA > 0.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < vCutA) discard;
  #endif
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
  #ifdef FILM
    // the grime film: a dark green-black slime over the stone, patchy, running down in streaks, thickest near the floor.
    // The toothbrush paints the mask (m); scrubbed stone comes back to its normal lit look, with a wet glint at the edge.
    if (uFilmAmt > 0.0 && all(greaterThan(vW, uFilmMin)) && all(lessThan(vW, uFilmMax))) {
      vec3 q = vW * uFilmScale;
      float pch = mix(1.0, smoothstep(0.25, 0.75, n3(q * 0.8) * 0.7 + n3(q * 2.3) * 0.3), uFilmPatch);
      float streak = mix(1.0, 0.55 + 0.9 * n3(vec3(q.x * 7.0, q.y * 0.35, q.z * 7.0)), uFilmStreak);
      float low = mix(1.0, 1.0 - smoothstep(0.5, 5.0, vW.y - uFloor) * 0.7, uFilmLow);
      float film = clamp(uFilmAmt * pch * streak * low, 0.0, 1.0);
      float cleaned = smoothstep(t - 0.1, t + 0.1, m);
      float edge = smoothstep(0.0, 0.5, cleaned) * smoothstep(1.0, 0.6, cleaned);
      float cover = film * (1.0 - cleaned);
      // its own surface: mottled algae in two colours, small specks, and a faint wet sheen that slowly shifts
      float mot = n3(q * 3.0) * 0.55 + n3(q * 9.0) * 0.3 + n3(q * 27.0) * 0.15;
      vec3 slime = mix(uFilmA, uFilmB, smoothstep(0.3, 0.72, mot));
      slime = mix(slime, uFilmB * 1.7, smoothstep(0.74, 0.8, n3(q * 46.0)) * uFilmSpots);
      slime *= 1.0 + uFilmSheen * pow(n3(q * 13.0 + vec3(0.0, uTime * 0.06, 0.0)), 4.0) * 2.5;
      // lit by the room's light, blurred (a low mip of the bake) so the wall's blocks and mortar don't show through
      vec3 bl = texture2D(tClean, vLm, uFilmBlur).rgb;
    #ifdef SQRT_ENC
      bl *= bl;
    #endif
      float light = dot(bl * uSC, vec3(0.299, 0.587, 0.114)) * uFilmLift;
      // under the grime: plain grey concrete, matte with faint pores, lit by the same blurred room light
    #ifdef UNDER
      // the concrete baked in Blender (same light as the room), revealed where the toothbrush scrubs
      vec3 ub = texture2D(tUnder, vLm).rgb;
      #ifdef SQRT_ENC
      ub *= ub;
      #endif
      vec3 under = mix(col, ub * uSU * uUnderLift, uFilmUnder);
    #else
      float pores = 1.0 - uConcPores * (smoothstep(0.7, 0.85, n3(vW * 55.0)) * 0.35 + (n3(vW * 6.0) - 0.5) * 0.25);
      vec3 under = mix(col, uConcCol * pores * light / max(uFilmLift, 0.01) * uConcLift, uFilmUnder);
    #endif
      vec3 tinted = under * mix(vec3(1.0), uFilmTint, cover);
      vec3 covered = mix(under, slime * light, cover);
      col = mix(tinted, covered, uFilmCover);
      col *= 1.0 + edge * film * 0.35;
    }
  #endif
  #ifdef SWEEP
    // swept sand is a thin, paler dusting, with faint streaks along the bristles
    float streak = 0.75 + 0.25 * n3(vec3(vW.xz * vec2(9.0, 2.5), 0.7));
    col *= 1.0 + uSweepLight * vSwept * streak;
  #endif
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

function surfaceMat({ clean, dirty, mask, detail, sc, sd, lm0, puddles, cuts, sweep, film, under, su }) {
  const m = new THREE.ShaderMaterial({
    defines: { ...(man && man.enc === 'sqrt' ? { SQRT_ENC: '' } : {}), ...(lm0 ? { LM_UV0: '' } : {}), ...(detail ? { DETAIL: '' } : {}), ...(puddles ? { PUDDLES: '' } : {}), ...(cuts ? { CUTS: '' } : {}), ...(sweep ? { SWEEP: '' } : {}), ...(film ? { FILM: '' } : {}), ...(film && under ? { UNDER: '' } : {}) },
    uniforms: {
      tClean: { value: clean }, tDirty: { value: dirty }, tMask: { value: mask }, tDetail: { value: detail || BLACK },
      uSC: { value: sc }, uSD: { value: sd }, uMaskPx: { value: 1 / MASK }, tUnder: { value: under || BLACK }, uSU: { value: su || 1 }, uUnderLift: U.uUnderLift,
      uGain: U.uGain, uLit: U.uLit, uWave: U.uWave, uFire: U.uFire, uBefore: U.uBefore, uProbe: U.uProbe, uTime: U.uTime,
      tRefl: U.tRefl, uReflMat: U.uReflMat, uFloor: U.uFloor, uPuddle: U.uPuddle, uReveal: U.uReveal, uDetail: U.uDetail, uFloorRefl: U.uFloorRefl,
      uMist: U.uMist, uMistH: U.uMistH, uMistCol: U.uMistCol,
      tCaust: U.tCaust, uCaustBox: U.uCaustBox, uSunD: U.uSunD, uHolesF: U.uHolesF, uHoleN: U.uHoleN, uHoleHalf: U.uHoleHalf,
      uCSpread: U.uCSpread, uCBase: U.uCBase, uCTint: U.uCTint, uCAmt: U.uCAmt, uCShadow: U.uCShadow, uCRound: U.uCRound,
      uLampP: U.uLampP, uLampOn: U.uLampOn, uLampN: U.uLampN, uLampCol: U.uLampCol, uLampR: U.uLampR,
      uFilmAmt: U.uFilmAmt, uFilmTint: U.uFilmTint, uFilmPatch: U.uFilmPatch, uFilmStreak: U.uFilmStreak, uFilmLow: U.uFilmLow,
      uFilmScale: U.uFilmScale, uFilmMin: U.uFilmMin, uFilmMax: U.uFilmMax,
      uFilmUnder: U.uFilmUnder, uConcCol: U.uConcCol, uConcLift: U.uConcLift, uConcPores: U.uConcPores,
      uFilmCover: U.uFilmCover, uFilmA: U.uFilmA, uFilmB: U.uFilmB, uFilmSpots: U.uFilmSpots, uFilmSheen: U.uFilmSheen, uFilmLift: U.uFilmLift, uFilmBlur: U.uFilmBlur,
      tSweep: U.tSweep, uSweepDepth: U.uSweepDepth, uSweepLight: U.uSweepLight,
      uCutNow: U.uCutNow, uCutFall: U.uCutFall, uCutSway: U.uCutSway, uCutDrift: U.uCutDrift, uCutDelay: U.uCutDelay, uCutFade: U.uCutFade,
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
function stamp(p, r, str, keys) {
  PAINT.uP.value.copy(p); PAINT.uR.value = r; PAINT.uStr.value = str;
  for (const g of groups) {
    if (keys && !keys.includes(g.key)) continue;
    if (g.box.distanceToPoint(p) > r) continue;
    renderer.setRenderTarget(g.rt); renderer.render(g.paintScene, paintCam);
  }
  renderer.setRenderTarget(null);
}
// the broom's own mask over the floor and sand (separate from the old scrub mask, which the lights already fill)
const SWEEP_RT = new THREE.WebGLRenderTarget(MASK, MASK, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
U.tSweep.value = SWEEP_RT.texture;
function sweepStamp(p, r, str) {
  const g = groups.find((x) => x.key === 'ground'); if (!g || g.box.distanceToPoint(p) > r) return;
  PAINT.uP.value.copy(p); PAINT.uR.value = r; PAINT.uStr.value = str;
  renderer.setRenderTarget(SWEEP_RT); renderer.render(g.paintScene, paintCam); renderer.setRenderTarget(null);
}
function clearSweep() { renderer.setRenderTarget(SWEEP_RT); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.setRenderTarget(null); }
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
/* ============================== the vines: where each one runs, from the room's own build ============================== */
// The plants are one baked mesh (vines, moss beards, seagrass, kelp). Blender writes down every vine's stem as it
// grows them (vines.json, made with the bake or by _hall/vines_dump.py), so here each part of the mesh is matched up:
// stem pieces sit right on a recorded stem, and each leaf belongs to the stem its base touches. A snip marks every
// part of a vine hanging below the cut, and the shader takes it from there (falls, sways, fades).
// Everything else in the plants mesh is never touched.
const vines = {
  recs: [], list: null,
  load(json) {
    this.list = json.vines.map((v, id) => {
      const segs = [];
      for (let i = 0; i < v.s.length; i += 3) segs.push({ x: v.s[i] / 1000, top: v.s[i + 1] / 1000, z: v.s[i + 2] / 1000 });
      return { id, segs, top: segs[0].top, bot: segs[segs.length - 1].top, ox: v.o[0], oz: v.o[1] };
    });
  },
  prep(o) {
    if (!this.list) return;
    o.updateMatrixWorld(true);
    const geo = o.geometry, pos = geo.attributes.position, n = pos.count, M = o.matrixWorld, v = new THREE.Vector3();
    const idx = geo.index ? geo.index.array : null, NT = (idx ? idx.length : n) / 3, vi = (k) => idx ? idx[k] : k;
    const W = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(M); W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z; }
    // every recorded stem point in a grid, so each vertex can find the one it sits on
    const G = 0.05, grid = new Map(), cell = (x, y, z) => (Math.floor(x / G) + 2000) * 16e6 + (Math.floor(y / G) + 2000) * 4000 + (Math.floor(z / G) + 2000);
    for (const s of this.list) for (const sg of s.segs) { sg.s = s; const k = cell(sg.x, sg.top, sg.z); (grid.get(k) || grid.set(k, []).get(k)).push(sg); }
    const near = new Array(n).fill(null), nd = new Float32Array(n).fill(9);
    for (let i = 0; i < n; i++) {
      // only the cells within 2 cm (nothing further counts), usually just one
      const x = W[i * 3], y = W[i * 3 + 1], z = W[i * 3 + 2], R = 0.02;
      const x0 = Math.floor((x - R) / G), x1 = Math.floor((x + R) / G), y0 = Math.floor((y - R) / G), y1 = Math.floor((y + R) / G), z0 = Math.floor((z - R) / G), z1 = Math.floor((z + R) / G);
      for (let a = x0; a <= x1; a++) for (let b = y0; b <= y1; b++) for (let c = z0; c <= z1; c++) {
        const list = grid.get((a + 2000) * 16e6 + (b + 2000) * 4000 + (c + 2000)); if (!list) continue;
        for (const sg of list) { const d = Math.hypot(sg.x - x, sg.top - y, sg.z - z); if (d < nd[i]) { nd[i] = d; near[i] = sg; } }
      }
    }
    const vStrand = new Int32Array(n).fill(-1), vAttach = new Float32Array(n).fill(-1e9);
    const verts = this.list.map(() => []);
    // stem pieces: all three corners sit on the same vine's stem. Each falls with the segment it hangs from.
    const stemTri = new Uint8Array(NT);
    for (let t = 0; t < NT; t++) {
      const a = vi(t * 3), b = vi(t * 3 + 1), c = vi(t * 3 + 2);
      if (!(nd[a] < 0.012 && nd[b] < 0.012 && nd[c] < 0.012) || near[a].s !== near[b].s || near[a].s !== near[c].s) continue;
      stemTri[t] = 1;
      const top = Math.max(W[a * 3 + 1], W[b * 3 + 1], W[c * 3 + 1]), s = near[a].s;
      for (const i of [a, b, c]) { if (vStrand[i] < 0) verts[s.id].push(i); vStrand[i] = s.id; vAttach[i] = Math.max(vAttach[i], top); }
    }
    // the rest: join triangles into pieces (shared corners), and a piece whose base touches a stem is that vine's leaf
    const par = new Int32Array(n).map((_, i) => i);
    const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
    const join = (a, b) => { a = find(a); b = find(b); if (a !== b) par[a] = b; };
    const seen = new Map();
    for (let t = 0; t < NT; t++) {
      if (stemTri[t]) continue;
      const a = vi(t * 3), b = vi(t * 3 + 1), c = vi(t * 3 + 2); join(a, b); join(a, c);
      for (const i of [a, b, c]) {
        const k = Math.round(W[i * 3] * 2000) * 1e10 + Math.round(W[i * 3 + 1] * 2000) * 1e5 + Math.round(W[i * 3 + 2] * 2000);
        const o2 = seen.get(k); if (o2 === undefined) seen.set(k, i); else join(i, o2);
      }
    }
    const root = new Map();   // piece -> the vertex closest to a stem
    for (let t = 0; t < NT; t++) {
      if (stemTri[t]) continue;
      for (let k = 0; k < 3; k++) { const i = vi(t * 3 + k), r = find(i), cur = root.get(r); if (cur === undefined || nd[i] < nd[cur]) root.set(r, i); }
    }
    let leaves = 0;
    for (const [r, i] of root) if (nd[i] < 0.02) { leaves++; root.set(r, near[i]); } else root.delete(r);
    for (let t = 0; t < NT; t++) {
      if (stemTri[t]) continue;
      for (let k = 0; k < 3; k++) {
        const i = vi(t * 3 + k), sg = root.get(find(i)); if (!sg || vStrand[i] >= 0) continue;
        vStrand[i] = sg.s.id; vAttach[i] = sg.top; verts[sg.s.id].push(i);
      }
    }
    const aCut = new Float32Array(n * 4), aOut = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) aCut[i * 4 + 3] = -1;
    const strands = this.list.map((s) => ({ ...s, verts: verts[s.id] }));
    for (const s of strands) for (const i of s.verts) { aOut[i * 2] = s.ox; aOut[i * 2 + 1] = s.oz; }
    geo.setAttribute('aCut', new THREE.BufferAttribute(aCut, 4)); geo.setAttribute('aOut', new THREE.BufferAttribute(aOut, 2));
    this.recs.push({ o, geo, vStrand, vAttach, strands });
    console.info(`[vines] ${o.name}: ${strands.filter((s) => s.verts.length).length} of ${strands.length} vines found, ${leaves} leaves, ${n} vertices`);
  },
  rec(hit) { return hit && this.recs.find((r) => r.o === hit.object); },
  strandOf(hit) { const r = this.rec(hit); return r ? r.vStrand[hit.face.a] : -1; },
  gone(hit) { const r = this.rec(hit); return !!r && r.geo.attributes.aCut.array[hit.face.a * 4 + 3] >= 0; },
  // where a strand's stem is at height y (or null if it doesn't reach that far)
  at(s, y) {
    if (y > s.top + 0.05 || y < s.bot - 0.05) return null;
    let best = s.segs[0]; for (const sg of s.segs) if (Math.abs(sg.top - y) < Math.abs(best.top - y)) best = sg;
    return best;
  },
  cutStrand(r, s, y) {
    const sg = this.at(s, y); if (!sg) return 0;
    const A = r.geo.attributes.aCut, a = A.array; let n = 0;
    for (const i of s.verts) if (r.vAttach[i] <= y + 1e-4 && a[i * 4 + 3] < 0) { a[i * 4] = sg.x; a[i * 4 + 1] = y; a[i * 4 + 2] = sg.z; a[i * 4 + 3] = time; n++; }
    if (n) { A.needsUpdate = true; this.cuts.push({ p: new THREE.Vector3(sg.x, y, sg.z), ox: s.ox, oz: s.oz }); }
    return n;
  },
  // one snip at a vine you clicked: that strand, plus any others within reach at the same height
  cuts: [],   // where the last snip cut (for the leaves and the silt)
  snip(hit, R) {
    this.cuts = [];
    const r = this.rec(hit); if (!r) return 0;
    const si = r.vStrand[hit.face.a]; if (si < 0) return 0;
    const y = r.vAttach[hit.face.a];
    let n = this.cutStrand(r, r.strands[si], y);
    for (const r2 of this.recs) for (const s of r2.strands) {
      if (r2 === r && s.id === si) continue;
      const sg = this.at(s, y); if (sg && Math.hypot(sg.x - hit.point.x, sg.z - hit.point.z) < R) n += this.cutStrand(r2, s, y);
    }
    return n;
  },
  regrow() { for (const r of this.recs) { const A = r.geo.attributes.aCut; for (let i = 3; i < A.array.length; i += 4) A.array[i] = -1; A.needsUpdate = true; } },
  update() {
    U.uCutNow.value = time; U.uCutFall.value = T.scFall; U.uCutSway.value = T.scSway; U.uCutDrift.value = T.scDrift;
    U.uCutDelay.value = T.scFadeDelay; U.uCutFade.value = T.scFade;
  },
};
// the first thing a ray really hits: vines that were cut away don't count
function solidHit(rc) {
  const f = rc.firstHitOnly; rc.firstHitOnly = false;
  const hs = rc.intersectObjects(surfaces, false); rc.firstHitOnly = f;
  return hs.find((h) => !vines.gone(h)) || null;
}

const SCRUB = false;   // the old hand-scrubbing, replaced by the tools (kept switchable while the tools are built)
const surfaces = [];   // meshes you can scrub
const fx = {};
let man = null;
const rv = { wireT0: -1, revealT0: -1 };   // reveal timeline

const ready = (async () => {
  man = await fetch(BASE + 'hall.json', { cache: 'no-cache' }).then((r) => r.json());
  // where every vine runs (for the scissors); the room still works without it, the vines just can't be cut
  await fetch(BASE + 'vines.json?v=' + man.version).then((r) => r.ok ? r.json() : null).then((j) => j && vines.load(j)).catch(() => console.warn('[vines] no vines.json'));
  VER = '?v=' + man.version;
  const draco = new DRACOLoader().setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  const gltf = await new GLTFLoader(manager).setDRACOLoader(draco).loadAsync(BASE + 'hall.glb' + VER);
  // the real fish (CC0 scans by ffish.asia, shrunk in _lab/fish/prep_fish.py)
  const fl = new GLTFLoader(manager).setDRACOLoader(draco);
  await Promise.all(Object.keys(FISH).map(async (k) => { FISH[k] = (await fl.loadAsync(BASE + 'fish_' + k + '.glb' + VER)).scene; }));
  broom.setModel((await fl.loadAsync(BASE + 'tool_broom.glb' + VER)).scene);
  const sc = man.scene;
  CAM.fromArray(sc.cam); LOOK.fromArray(sc.look); applyCam();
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
      if (gm.under) { g.su = gm.under.scale; g.under = tex(gm.under.file, true, false, sharp && ((t) => { g.under = t; for (const m of g.mats) m.uniforms.tUnder.value = t; })); }
      groups.push(g);
    }
    const g = byKey[key];
    if (key === 'plants') vines.prep(o);
    const lm0 = !o.geometry.attributes.uv1;
    const det = lm0 ? null : detail(String(o.material && o.material.name || '').replace(/^D_/, ''));
    o.material = surfaceMat({ clean: g.clean, dirty: g.dirty, mask: g.rt.texture, detail: det && det.t, sc: g.sc, sd: g.sd, lm0, puddles: key === 'ground', cuts: key === 'plants', sweep: key === 'ground', film: key === 'walls' || key === 'stone', under: g.under, su: g.su });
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
  clearMasks(); clearSweep();
  scene.add(gltf.scene); scene.add(wires);
  buildFx(sc);
  if (Q.has('clean')) { U.uWave.value = 99; rv.revealT0 = time; }
  await new Promise((res) => { manager.onLoad = res; if (LOAD.done >= LOAD.total && LOAD.done > 0) res(); });
  for (const g of groups) { renderer.initTexture(g.clean); renderer.initTexture(g.dirty); if (g.under) renderer.initTexture(g.under); }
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
  fx.beamMat = beamMat; fx.beamMats = []; fx.beamInfo = [];
  SUN.set(...sc.sun).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  sc.holes.forEach((h, i) => {
    const from = new THREE.Vector3(h[0], sc.ceiling + 0.4, h[2]);
    const len = (from.y - sc.floor) / -SUN.y, to = from.clone().addScaledVector(SUN, len);
    const cw = sc.hole || sc.cell || 1.7;   // beam as wide as the hole it falls through
    const bm = beamMat.clone(); bm.uniforms.uTime = U.uTime; fx.beamMats.push(bm);
    fx.beamInfo.push({ from: from.clone(), r: cw * 0.45 });
    const b = new THREE.Mesh(new THREE.CylinderGeometry(cw * 0.37, cw * 0.56, len, 20, 1, true), bm);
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
  fx.lamps.slice().sort((a, b) => b.position.z - a.position.z).forEach((s, k, arr) => { s.userData.at = 0.12 + 0.75 * k / Math.max(arr.length - 1, 1); s.userData.rank = k; });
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
  opening.build(sc);
  setTimeout(() => hunt.buildMap(), 1500);   // the open-water map, worked out in slices once the room is up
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
  const N = 1400, pos = new Float32Array(N * 3), age = new Float32Array(N).fill(9), vel = new Float32Array(N * 3), size = new Float32Array(N);
  const look = new Float32Array(N * 4), sink = new Float32Array(N);   // colour + strength, and how fast it settles (0 = silt that hangs)
  for (let i = 0; i < N; i++) look.set([0.16, 0.16, 0.12, 1], i * 4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('age', new THREE.BufferAttribute(age, 1)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  g.setAttribute('look', new THREE.BufferAttribute(look, 4));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, uniforms: { uPR },
    vertexShader: `attribute float age; attribute float size; attribute vec4 look; uniform float uPR; varying float vA; varying vec3 vC;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vC = look.rgb;
        gl_PointSize = size * (1.0 + age * 2.5) * uPR * 60.0 / -mv.z; vA = smoothstep(2.2, 0.0, age) * smoothstep(0.0, 0.08, age) * look.a; }`,
    fragmentShader: `varying float vA; varying vec3 vC;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, d) * vA * 0.22;
        gl_FragColor = vec4(vC, a); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.raycast = () => {}; pts.renderOrder = 5; scene.add(pts);
  let next = 0;
  return {
    // opts: col (THREE.Color), a (strength), sink (settles back down), spread (m)
    emit(p, n, count, opts) {
      const c = opts && opts.col, a = opts && opts.a != null ? opts.a : 1, sk = opts && opts.sink || 0, sp = opts && opts.spread || 0.2;
      for (let k = 0; k < count; k++) {
        const i = next; next = (next + 1) % N;
        look[i * 4] = c ? c.r : 0.16; look[i * 4 + 1] = c ? c.g : 0.16; look[i * 4 + 2] = c ? c.b : 0.12; look[i * 4 + 3] = a; sink[i] = sk;
        pos[i * 3] = p.x + (Math.random() - 0.5) * sp; pos[i * 3 + 1] = p.y + (Math.random() - 0.5) * sp; pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * sp;
        const s = 0.25 + Math.random() * 0.5;
        vel[i * 3] = n.x * s + (Math.random() - 0.5) * 0.5 + STIR.v.x * 0.3; vel[i * 3 + 1] = n.y * s + Math.random() * 0.35 + STIR.v.y * 0.3; vel[i * 3 + 2] = n.z * s + (Math.random() - 0.5) * 0.5 + STIR.v.z * 0.3;
        age[i] = 0; size[i] = 0.5 + Math.random() * 0.8;
      }
    },
    update(dt) {
      for (let i = 0; i < N; i++) {
        if (age[i] > 3) continue;
        age[i] += dt; const d = Math.exp(-dt * 1.6);
        vel[i * 3] *= d; vel[i * 3 + 1] = vel[i * 3 + 1] * d + dt * (0.05 - sink[i] * 0.45); vel[i * 3 + 2] *= d;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      }
      g.attributes.position.needsUpdate = true; g.attributes.age.needsUpdate = true; g.attributes.size.needsUpdate = true; g.attributes.look.needsUpdate = true;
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
  let ctx, scrub, scrubF, amb, sweepF, sweepG;
  function init() {
    if (ctx) return; ctx = new AudioContext();
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const noise = () => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; };
    // the broom: a soft "shhh" of bristles on sand, louder and brighter the faster you sweep
    sweepF = ctx.createBiquadFilter(); sweepF.type = 'bandpass'; sweepF.frequency.value = 1400; sweepF.Q.value = 0.6;
    sweepG = ctx.createGain(); sweepG.gain.value = 0; noise().connect(sweepF).connect(sweepG).connect(ctx.destination);
    scrubF = ctx.createBiquadFilter(); scrubF.type = 'bandpass'; scrubF.frequency.value = 900; scrubF.Q.value = 0.7;
    scrub = ctx.createGain(); scrub.gain.value = 0; noise().connect(scrubF).connect(scrub).connect(ctx.destination);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220;
    amb = ctx.createGain(); amb.gain.value = 0.05; noise().connect(lp).connect(amb).connect(ctx.destination);
    for (const f of [55, 82.4]) { const o = ctx.createOscillator(); o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0.012; o.connect(g).connect(ctx.destination); o.start(); }
  }
  return {
    init,
    sweep(on, speed, v = 1) {   // speed in m/s along the floor
      if (!ctx) return; const k = on ? clamp(speed / 2.5, 0, 1) : 0, t = ctx.currentTime;
      sweepG.gain.setTargetAtTime(k * 0.12 * v * (0.85 + Math.random() * 0.3), t, on ? 0.04 : 0.12);
      sweepF.frequency.setTargetAtTime(900 + k * 1400 + Math.random() * 200, t, 0.08);
    },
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
    thoom(v = 1) {   // the world stops: a deep, muffled hit
      if (!ctx || v <= 0) return; const t = ctx.currentTime;
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(74, t); o.frequency.exponentialRampToValueAtTime(34, t + 1.1);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32 * v, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 2.3);
      const len = ctx.sampleRate, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      const n = ctx.createBufferSource(); n.buffer = b; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 160;
      const ng = ctx.createGain(); ng.gain.value = 0.5 * v; n.connect(lp).connect(ng).connect(ctx.destination); n.start(t);
    },
    hush(v) { if (ctx) amb.gain.setTargetAtTime(v ? 0.012 : 0.05, ctx.currentTime, v ? 0.15 : 0.6); },
    dart() {          // the fish bolts
      if (!ctx) return; const t = ctx.currentTime;
      const len = ctx.sampleRate * 0.4, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
      const n = ctx.createBufferSource(); n.buffer = b; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
      bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(1400, t + 0.3);
      const g = ctx.createGain(); g.gain.value = 0.18; n.connect(bp).connect(g).connect(ctx.destination); n.start(t);
    },
    noiseHit(t, dur, type, f0, f1, q, gain) {
      const len = Math.ceil(ctx.sampleRate * dur), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
      const n = ctx.createBufferSource(); n.buffer = b; const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
      f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      const g = ctx.createGain(); g.gain.value = gain; n.connect(f).connect(g).connect(ctx.destination); n.start(t);
    },
    // the scissors closing: a crisp double click with a short metal ring; a real cut adds a leafy rip.
    // Pitch and timing shift a little every time, so lots of snips in a row don't grate.
    snip(cut, v = 1) {
      if (!ctx || v <= 0) return; const t = ctx.currentTime, r = 0.9 + Math.random() * 0.2, k = cut ? 1 : 0.45;
      this.noiseHit(t, 0.025, 'highpass', 5200 * r, 3800 * r, 0.8, 0.22 * v * k);
      this.noiseHit(t + 0.03 + Math.random() * 0.01, 0.02, 'highpass', 6400 * r, 4500 * r, 0.8, 0.16 * v * k);
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 3100 * r;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.03 * v * k, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.14);
      if (cut) this.noiseHit(t + 0.02, 0.16, 'bandpass', 2400 * r, 900, 1.1, 0.1 * v);
    },
    throwW(v = 1) { if (!ctx || v <= 0) return; this.noiseHit(ctx.currentTime, 0.45, 'bandpass', 300, 1700, 1.4, 0.22 * v); },
    clink(stone, v = 1) {   // trident tip meets stone (bright metal ring) or sand (a soft thud)
      if (!ctx || v <= 0) return; const t = ctx.currentTime;
      if (stone) {
        [1240, 2790, 4180, 6020].forEach((f, i) => {
          const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * (0.98 + Math.random() * 0.04);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06 * v / (1 + i * 0.6), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5 / (1 + i * 0.5));
          o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.6);
        });
        this.noiseHit(t, 0.08, 'highpass', 3000, 2000, 0.7, 0.12 * v);
      } else this.noiseHit(t, 0.25, 'lowpass', 500, 120, 0.8, 0.5 * v);
    },
    returnW(v = 1) { if (!ctx || v <= 0) return; this.noiseHit(ctx.currentTime, 0.6, 'bandpass', 1400, 380, 1.2, 0.16 * v); },
    catchW(v = 1) {          // back in your hand: a soft, deep whump with a little shimmer
      if (!ctx || v <= 0) return; const t = ctx.currentTime;
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.25);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25 * v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.45);
      [1568, 2093].forEach((f) => { const s = ctx.createOscillator(), h = ctx.createGain(); s.frequency.value = f;
        h.gain.setValueAtTime(0.0001, t); h.gain.exponentialRampToValueAtTime(0.012 * v, t + 0.02); h.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
        s.connect(h).connect(ctx.destination); s.start(t); s.stop(t + 1); });
    },
    thunk(v = 1) {   // the prongs go in: a soft, low thud
      if (!ctx || v <= 0) return; const t = ctx.currentTime;
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.15);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3 * v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.3);
      this.noiseHit(t, 0.12, 'lowpass', 900, 200, 0.7, 0.25 * v);
    },
    coin(v = 1) {    // a warm, low two-note chime (no sharp ting)
      if (!ctx || v <= 0) return; const t = ctx.currentTime;
      [[523.3, 0], [784, 0.07]].forEach(([f, d]) => {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
        g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.07 * v, t + d + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.9);
        o.connect(lp).connect(g).connect(ctx.destination); o.start(t + d); o.stop(t + d + 1);
      });
    },
    ignite(v = 1) {  // a lamp catches: a soft low whoomp with a breath of air
      if (!ctx || v <= 0) return; const t = ctx.currentTime;
      this.noiseHit(t, 0.5, 'lowpass', 900, 160, 0.6, 0.35 * v);
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.4);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12 * v, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.65);
    },
    tick(v = 1) {    // the counter takes it
      if (!ctx || v <= 0) return; const t = ctx.currentTime;
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 660;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 * v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.2);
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

/* ============================== the opening: the dark, a fish in the sunbeam, the freeze ============================== */
// Beats: 'dark' → 'fish' (glides into the hero beam) → 'freeze' (time eases to a stop) → 'wait' (ring + prompt)
// → click the fish → 'dart' (it bolts, time comes back) → 'out' (the opening look fades, scrubbing begins).
// The real trident throw replaces the click in the next step.
// Scanned fish: nose +x, back +y, 1 unit long. Every fish gets its own uniforms (flash, dissolve, light),
// shared by all its parts; each part keeps its own photo texture.
const FISH = { sardine: null, mackerel: null, wrasse: null, seabream: null, angelfish: null, parrotfish: null, grouper: null, lionfish: null };
const RFISH_VS = /* glsl */`
  #include <common>
  #include <fog_pars_vertex>
  uniform float uT, uSway;
  varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vP;
  void main(){
    vec3 p = position; vP = position; vUv = uv;
    float sw = clamp((0.5 - p.x) / 0.85, 0.0, 1.25);           // 0 at the nose, 1 at the tail
    float amp = uSway * (0.15 + sw * sw * 1.6);
    p.z += sin(p.x * 7.0 - uT) * amp;
    vec3 n = normal; n.x -= cos(p.x * 7.0 - uT) * 7.0 * amp * normal.z * 0.3;
    vec4 wp = modelMatrix * vec4(p, 1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * n);
    vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const RFISH_FS = /* glsl */`
  #include <common>
  #include <fog_pars_fragment>
  uniform sampler2D uMap, tCaust; uniform vec4 uCaustBox; uniform vec2 uHolesF[8]; uniform int uHoleN, uLampN;
  uniform vec3 uTint, uSunD, uCTint, uLampP[8], uLampCol;
  uniform float uShine, uSunI, uFlash, uDissolve, uGold, uTime;
  uniform float uHoleHalf, uCSpread, uCRound, uCBase, uFloor, uLampOn[8], uLampR;
  uniform float uAmb, uBeam, uBeamEdge, uFishLamp, uFishCaust;
  float hh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  varying vec3 vN; varying vec3 vW; varying vec2 vUv; varying vec3 vP;
  void main(){
    float dn = hh(floor(vP * 38.0));
    if (dn < uDissolve) discard;
    float edge = uDissolve > 0.0 ? 1.0 - smoothstep(0.0, 0.12, dn - uDissolve) : 0.0;
    vec3 n = normalize(vN); vec3 V = normalize(cameraPosition - vW);
    if (dot(n, V) < 0.0) n = -n;
    vec3 tex = texture2D(uMap, vUv).rgb, base = tex * uTint;
    vec3 L = -uSunD;
    // in a sunbeam? follow the sun up to the ceiling holes (the same test the room uses for its caustics)
    vec2 q = vW.xz + uSunD.xz * ((uFloor - vW.y) / uSunD.y);
    float beam = 0.0, cm = 0.0;
    for (int i = 0; i < 8; i++) {
      if (i >= uHoleN) break;
      vec2 rq = q - uHolesF[i];
      float dq = mix(length(max(abs(rq) - uHoleHalf, 0.0)), max(length(rq) - uHoleHalf, 0.0), uCRound);
      beam = max(beam, 1.0 - smoothstep(0.0, max(uBeamEdge, 0.01), dq));
      cm = max(cm, 1.0 - smoothstep(0.0, max(uCSpread, 0.01), dq));
    }
    float sunK = beam * uBeam;
    float face = max(dot(n, L), 0.0), diff = face * 0.7 + 0.18;
    float spec = pow(max(dot(n, normalize(L + V)), 0.0), 36.0) * uShine;
    float rim = pow(1.0 - max(dot(n, V), 0.0), 3.0) * 0.25;
    vec3 R = reflect(-V, n);
    vec3 env = mix(vec3(0.02, 0.05, 0.06), vec3(0.45, 0.8, 0.85), smoothstep(-0.4, 0.8, R.y));
    // the wall lamps: warm, falling off with distance (same reach as on the walls)
    vec3 lampC = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      if (i >= uLampN) break;
      vec3 Lv = uLampP[i] - vW; float dl = length(Lv);
      float fall = 1.0 - smoothstep(0.0, uLampR, dl); fall *= fall;
      lampC += uLampCol * uLampOn[i] * fall * (0.25 + 0.75 * max(dot(n, Lv / max(dl, 1e-3)), 0.0)) / (1.0 + dl * dl * 0.6);
    }
    lampC *= uFishLamp;
    vec3 col = base * (uAmb + sunK * uSunI * diff + lampC)
             + env * base * uShine * (sunK * uSunI * 0.15 + uAmb * 0.5)
             + vec3(0.9, 1.0, 0.95) * (spec * 1.5 + rim) * sunK * uSunI * 0.3
             + lampC * spec * 0.6;
    // the moving caustic net, on whatever faces the sun inside the beam
    if (uFishCaust > 0.0 && cm * face > 0.0) {
      vec3 cs = texture2D(tCaust, (q - uCaustBox.xy) / uCaustBox.zw).rgb;
      col += base * uCTint * (uCBase + cs) * cm * face * uFishCaust * uSunI * 0.3;
    }
    if (uGold > 0.0) {
      // solid gold: the scan's light and dark kept as the metal's shading, a bright gold glint, a faint glow of its own, and twinkles
      vec3 G = vec3(1.0, 0.7, 0.22);
      float lum = dot(tex, vec3(0.3, 0.59, 0.11));
      vec3 gb = G * (0.25 + lum * 1.3);
      float lk = max(sunK, 0.5);
      vec3 gc = gb * (0.04 + lk * uSunI * diff * 0.8 + lampC)
              + G * env * lk * uSunI * 0.35 * uGold
              + vec3(1.0, 0.85, 0.5) * (spec * 3.0 + rim * 1.5) * lk * uSunI * 0.35;
      float tw = step(0.985, hh(floor(vP * 90.0) + floor(uTime * 6.0))) * (0.5 + 0.5 * sin(uTime * 20.0 + vP.x * 50.0));
      gc += G * 0.05 + vec3(1.0, 0.9, 0.6) * tw * 1.5;
      col = mix(col, gc, uGold);
    }
    col += vec3(0.85, 1.0, 1.0) * uFlash * 2.0 + vec3(0.5, 1.0, 0.95) * edge * 1.6;
    gl_FragColor = vec4(col, 1.0);
    #include <fog_fragment>
  }`;
function fishObj(kind) {
  const RU = U;   // the room's uniforms: holes, caustic texture, lamps (shared, so they stay in step)
  const FU = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uT: { value: Math.random() * 10 }, uSway: { value: 0.07 }, uTint: { value: new THREE.Color(1, 1, 1) },
    uShine: { value: 0.6 }, uLitK: { value: 0 }, uSunI: { value: 3 }, uSunD: { value: SUN.clone() }, uFlash: { value: 0 }, uDissolve: { value: 0 }, uGold: { value: 0 }, uTime: { value: 0 },
    uAmb: { value: 0.05 }, uBeam: { value: 1 }, uBeamEdge: { value: 0.6 }, uFishLamp: { value: 3 }, uFishCaust: { value: 1 },
  }]);
  for (const k of ['tCaust', 'uCaustBox', 'uSunD', 'uHolesF', 'uHoleN', 'uHoleHalf', 'uCSpread', 'uCRound', 'uCTint', 'uCBase', 'uFloor', 'uLampP', 'uLampOn', 'uLampN', 'uLampCol', 'uLampR']) FU[k] = RU[k];
  const root = FISH[kind].clone(true), mats = [];
  root.traverse((o) => {
    o.raycast = () => {};
    if (!o.isMesh) return;
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, fog: true, uniforms: { ...FU, uMap: { value: o.material.map } }, vertexShader: RFISH_VS, fragmentShader: RFISH_FS });
    o.material = m; o.frustumCulled = false; mats.push(m);
  });
  return { obj: root, mat: { uniforms: FU, dispose() { mats.forEach((m) => m.dispose()); } } };
}
// the light settings every fish shares, set once a frame per fish
function fishLight(m) {
  const lightsK = (doneAt >= 0 ? clamp((time - doneAt) / 3, 0, 1) : 0) * (1 - unlock.dim());
  m.uAmb.value = lerp(T.fishAmbDark, T.fishAmbLit, lightsK); m.uBeam.value = T.fishBeam; m.uBeamEdge.value = T.fishBeamEdge;
  m.uFishLamp.value = T.fishLamp; m.uFishCaust.value = T.fishCaust; m.uTime.value = time;
}
// Point a fish along its way but keep it the right way up: back toward the surface, never rolled over,
// and never tipped more than huPitch degrees nose-up or nose-down. Eased toward the new heading so it turns, not snaps.
const _fo = { x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), up: new THREE.Vector3(0, 1, 0) };
function fishOrient(q, tan, dt, snap) {
  const o = _fo, maxY = Math.sin(THREE.MathUtils.degToRad(T.huPitch));
  o.x.copy(tan); const h = Math.hypot(o.x.x, o.x.z);
  if (h < 1e-4) o.x.set(1, 0, 0); else { const y = clamp(o.x.y, -maxY, maxY); const k = Math.sqrt(1 - y * y) / h; o.x.set(o.x.x * k, y, o.x.z * k); }
  o.z.crossVectors(o.x, o.up).normalize(); o.y.crossVectors(o.z, o.x);
  o.q.setFromRotationMatrix(o.m.makeBasis(o.x, o.y, o.z));
  if (snap) q.copy(o.q); else q.slerp(o.q, 1 - Math.exp(-dt * T.huTurn));
  return q;
}
function makeFish() {
  // a slim body (nose at +x) with a forked tail, a dorsal fin and two side fins; 'sw' = how much each vertex sways
  const P = [], N = [], SW = [], FIN = [], idx = [];
  const SEG = 28, RING = 14;
  const hAt = (s) => 0.2 * Math.pow(Math.sin(Math.PI * (0.04 + 0.92 * s)), 0.72) * (1 - 0.5 * s);
  const xAt = (s) => 0.5 - s * 0.78;
  for (let i = 0; i <= SEG; i++) {
    const sA = i / SEG, h = hAt(sA), w = h * 0.46, x = xAt(sA);
    for (let j = 0; j < RING; j++) {
      const a = (j / RING) * Math.PI * 2;
      P.push(x, Math.cos(a) * h * (Math.cos(a) > 0 ? 1 : 0.85), Math.sin(a) * w); N.push(0, 0, 0); SW.push(sA); FIN.push(0);
    }
  }
  for (let i = 0; i < SEG; i++) for (let j = 0; j < RING; j++) {
    const a = i * RING + j, b = i * RING + (j + 1) % RING, c = a + RING, d = b + RING;
    idx.push(a, c, b, b, c, d);
  }
  const fin = (pts, swf) => {   // a flat fan of triangles
    const base = P.length / 3; pts.forEach(([x, y, z]) => { P.push(x, y, z); N.push(0, 0, 0); SW.push(swf(x)); FIN.push(1); });
    for (let k = 1; k < pts.length - 1; k++) idx.push(base, base + k, base + k + 1);
  };
  const swx = (x) => clamp((0.5 - x) / 0.78, 0, 1.25);
  fin([[-0.29, 0, 0], [-0.27, 0.04, 0], [-0.57, 0.26, 0], [-0.46, 0.0, 0], [-0.57, -0.26, 0], [-0.27, -0.04, 0]], swx);       // tail
  fin([[0.04, hAt(0.6) * 0.0 + 0.17, 0], [0.16, 0.18, 0], [0.0, 0.33, 0], [-0.14, 0.15, 0]], swx);                          // dorsal
  fin([[0.0, -0.13, 0], [0.08, -0.14, 0], [-0.08, -0.22, 0], [-0.04, -0.12, 0]], swx);                                       // belly fin
  for (const sz of [-1, 1]) fin([[0.24, -0.05, sz * 0.06], [0.3, -0.05, sz * 0.07], [0.1, -0.12, sz * 0.2], [0.14, -0.04, sz * 0.07]], swx);   // side fins
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('sw', new THREE.Float32BufferAttribute(SW, 1)); g.setAttribute('fin', new THREE.Float32BufferAttribute(FIN, 1));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const opening = {
  active: false, phase: 'off', t: 0, ts: 1, freezeK: 0, hero: -1, u: 0, firstRun: true,
  fish: null, shadow: null, mat: null, curve: null, axis: null, center: new THREE.Vector3(), dartDir: new THREE.Vector3(), dartP: new THREE.Vector3(),
  build(sc) {
    // the hero beam: the one whose sun patch lands nearest the middle of the screen
    camera.updateMatrixWorld(); let best = 1e9;
    fx.beamInfo.forEach((b, i) => {
      const t = (sc.floor - b.from.y) / SUN.y, fx_ = b.from.x + SUN.x * t, fz = b.from.z + SUN.z * t;
      const v = new THREE.Vector3(fx_, sc.floor + 1, fz).project(camera); const d = Math.abs(v.x) + Math.abs(v.y + 0.2) * 0.5;
      if (d < best) { best = d; this.hero = i; }
    });
    this.mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, fog: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        uT: { value: 0 }, uSway: { value: 0.07 }, uBack: { value: new THREE.Color() }, uBelly: { value: new THREE.Color() },
        uShine: { value: 1 }, uLitK: { value: 0 }, uSunI: { value: 3 }, uSunD: { value: SUN.clone() }, uFlash: { value: 0 }, uDissolve: { value: 0 },
        uStripe: { value: 0 }, uStripeCol: { value: new THREE.Color() },
      }]),
      vertexShader: /* glsl */`
        #include <common>
        #include <fog_pars_vertex>
        attribute float sw; attribute float fin;
        uniform float uT, uSway;
        varying vec3 vN; varying vec3 vW; varying float vFin; varying float vUp; varying vec3 vP;
        void main(){
          vec3 p = position; vP = position;
          float wave = sin(p.x * 7.0 - uT) * uSway * (0.15 + sw * sw * 1.6);
          p.z += wave;
          vec3 n = normal; n.x -= cos(p.x * 7.0 - uT) * 7.0 * uSway * (0.15 + sw * sw * 1.6) * normal.z * 0.3;
          vUp = position.y;
          vec4 wp = modelMatrix * vec4(p, 1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * n); vFin = fin;
          vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        #include <common>
        #include <fog_pars_fragment>
        uniform vec3 uBack, uBelly, uSunD; uniform float uShine, uLitK, uSunI, uFlash, uDissolve, uStripe; uniform vec3 uStripeCol;
        float hh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        varying vec3 vN; varying vec3 vW; varying float vFin; varying float vUp; varying vec3 vP;
        void main(){
          vec3 n = normalize(vN); vec3 V = normalize(cameraPosition - vW);
          // dissolving: bits of the fish blink out, their edges glowing
          float dn = hh(floor(vP * 38.0));
          if (dn < uDissolve) discard;
          float edge = uDissolve > 0.0 ? 1.0 - smoothstep(0.0, 0.12, dn - uDissolve) : 0.0;
          if (dot(n, V) < 0.0) n = -n;
          float up = smoothstep(-0.06, 0.1, vUp);
          vec3 base = mix(uBelly, uBack, up);
          base = mix(base, uBack * 0.8, vFin * 0.5);
          // bands across the back, fading out toward the belly
          float band = smoothstep(0.25, 0.55, sin(vP.x * 34.0 + vP.y * 6.0)) * smoothstep(-0.04, 0.12, vUp) * (1.0 - vFin) * step(-0.3, vP.x);
          base = mix(base, uStripeCol, band * uStripe);
          vec3 L = -uSunD;
          float body = 1.0 - vFin;
          // fins are thin: light shows through them from either side
          float diff = mix(abs(dot(n, L)) * 0.6, max(dot(n, L), 0.0) * 0.7 + 0.12, body);
          float spec = pow(max(dot(n, normalize(L + V)), 0.0), 36.0) * uShine * body;
          float rim = pow(1.0 - max(dot(n, V), 0.0), 3.0) * 0.3 * body;
          // silvery scales: the sides mirror the water around them (bright above, dark below)
          vec3 R = reflect(-V, n);
          vec3 env = mix(vec3(0.02, 0.05, 0.06), vec3(0.45, 0.8, 0.85), smoothstep(-0.4, 0.8, R.y));
          vec3 col = base * (0.015 + uLitK * uSunI * diff)
                   + env * body * uShine * (0.04 + uLitK * uSunI * 0.22)
                   + vec3(0.9, 1.0, 0.95) * (spec * 2.0 + rim) * uLitK * uSunI * 0.35;
          // the eye, and a faint line along the side
          float eye = (1.0 - smoothstep(0.022, 0.03, length(vP.xy - vec2(0.36, 0.035)))) * body;
          col = mix(col, vec3(0.004) + spec * 0.6 * uLitK, eye);
          col *= 1.0 - 0.25 * body * (1.0 - smoothstep(0.004, 0.012, abs(vP.y - 0.01 - 0.03 * (vP.x - 0.1))));
          col += vec3(0.85, 1.0, 1.0) * uFlash * 2.0 + vec3(0.5, 1.0, 0.95) * edge * 1.6;
          gl_FragColor = vec4(col, 1.0);
          #include <fog_fragment>
        }`,
    });
    { const fo = fishObj('sardine'); this.fish = fo.obj; this.mat = fo.mat; }   // the first fish you ever see is a sardine
    this.fish.visible = false; scene.add(this.fish);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: haloTex, color: 0x000000, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.visible = false; this.shadow.raycast = () => {}; scene.add(this.shadow);
    this.sc = sc;
  },
  path() {
    // the beam's axis at the fish's height, and an S-curve into it from the dark at one side
    const b = fx.beamInfo[this.hero]; if (!b) return;
    const t = (b.from.y - T.opFishY) / -SUN.y;
    this.center.copy(b.from).addScaledVector(SUN, t); this.axis = b;
    const side = T.opFrom >= 0 ? -1 : 1, W = T.opWave;
    const pts = [
      new THREE.Vector3(side * 6.5, 0.9, -2.2), new THREE.Vector3(side * 4.2, 0.6 + 0.5 * W, -1.0 - 0.8 * W),
      new THREE.Vector3(side * 1.9, -0.3 * W, 0.6 * W), new THREE.Vector3(side * 0.35, 0.05, -0.15), new THREE.Vector3(0, 0, 0),
    ].map((v) => v.add(this.center));
    this.curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  },
  start() {
    if (!this.fish) return;
    this.path(); this.active = true; this.phase = 'dark'; this.t = 0; this.u = 0; this.ts = 1; this.freezeK = 0;
    this.pinned = false; this.mat.uniforms.uFlash.value = 0; this.mat.uniforms.uDissolve.value = 0; catcher.reset();
    this.fish.visible = true; this.shadow.visible = true; this.fish.position.copy(this.curve.getPoint(0));
    document.body.classList.add('opening'); $('opring').hidden = true; painting = false;
  },
  hit() {             // the trident struck the fish
    if (this.phase !== 'wait') return;
    this.go('caught'); audio.hush(false); audio.thunk(T.caSound);
    this.mat.uniforms.uFlash.value = T.caFlash; this.style = T.catchStyle;
    const ring = $('opring'); ring.classList.add('gone'); setTimeout(() => { ring.hidden = true; ring.classList.remove('gone'); }, 400);
    if (this.style === 'pinned') this.pinned = true;
    if (this.style === 'coin') {
      bubbles.emit(this.fish.position, 0.25 * T.opFishSize, 40, 0.5);
      setTimeout(() => { this.fish.visible = false; this.shadow.visible = false; catcher.coin(this.fish.position); }, 60);
    }
  },
  delivered() {       // the trident brought the pinned fish back to your hand
    if (!this.pinned) return;
    this.pinned = false; this.fish.visible = false; this.shadow.visible = false;
    catcher.coin(camera.localToWorld(new THREE.Vector3(T.trHandX * 0.55, T.trHandY * 0.35 + 0.05, -1.6)), true);
  },
  finish() {          // the money has landed: the opening is over
    this.go('out'); this.active = false; document.body.classList.remove('opening');
    if (!started) { started = true; startAt = time; }
    shop.show();
  },
  overFish(x, y) { const r = this.ringR || 60, dx = x - this.ringX, dy = y - this.ringY; return this.phase === 'wait' && dx * dx + dy * dy < r * r * 1.2; },
  release() {         // let the fish go and end the opening (stand-in until the catch exists)
    if (this.phase !== 'wait') return;
    this.go('dart'); audio.dart(); audio.hush(false);
    this.dartDir.copy(this.curve.getTangent(1)).setY(0.25).normalize(); this.dartP.copy(this.fish.position);
    const ring = $('opring'); ring.classList.add('gone'); setTimeout(() => { ring.hidden = true; ring.classList.remove('gone'); }, 500);
  },
  go(ph) { this.phase = ph; this.t = 0; },
  update(dt) {
    if (!this.fish) return;
    this.t += dt;
    const ph = this.phase;
    if (!this.active) { this.fish.visible = this.shadow.visible = false; return; }

    if (ph === 'dark' && this.t >= T.opDarkTime) this.go('fish');
    if (ph === 'fish' || ph === 'freeze') {
      this.u = Math.min(1, this.u + dt * this.ts / T.opFishTime);
      if (ph === 'fish' && this.u >= T.opFreezeAt) { this.go('freeze'); audio.thoom(T.opThoom); audio.hush(true); }
    }
    if (ph === 'freeze') {
      this.freezeK = ease(this.t / T.opFreeze); this.ts = 1 - this.freezeK;
      if (this.t >= T.opFreeze) { this.ts = 0; this.go('wait'); this.ringT = 0; $('opring').hidden = false; }
    }
    if (ph === 'caught') {
      // time snaps back the instant it's struck
      this.ts = Math.min(1, this.ts + dt * 8); this.freezeK = Math.max(0, this.freezeK - dt * 3);
      const m = this.mat.uniforms; m.uFlash.value *= Math.exp(-dt * 7);
      if (this.style === 'bubbles' && this.fish.visible) {
        m.uDissolve.value = Math.min(1, this.t / 0.7);
        // bubbles peel off the body and swirl in toward where the coin will be
        for (let k = 0; k < 3; k++) {
          const p = _v.set((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.15).multiplyScalar(T.opFishSize);
          p.applyQuaternion(this.fish.quaternion).add(this.fish.position);
          const pull = _s.copy(this.fish.position).sub(p).multiplyScalar(2.2); pull.y += 0.4;
          bubbles.emit(p, 0.02, 1, 0, pull);
        }
        if (m.uDissolve.value >= 1) { this.fish.visible = false; this.shadow.visible = false; catcher.coin(this.fish.position); }
      }
    }
    if (ph === 'dart') {
      this.ts = Math.min(1, this.ts + dt * 4); this.freezeK = Math.max(0, this.freezeK - dt * 3);
      const sp = 9 * ease(this.t / 0.35);
      this.dartP.addScaledVector(this.dartDir, sp * dt);
      if (this.t > 1.4) {
        this.go('out'); this.active = false; document.body.classList.remove('opening');
        if (!started) { started = true; startAt = time; }
    shop.show();
      }
    }

    // the fish: along the curve (eased so it slows as it reaches the light), then bolting on the dart
    const e = 1 - Math.pow(1 - this.u, 2.2);
    let pos = ph === 'dart' ? this.dartP : this.curve.getPoint(e);
    let tan = ph === 'dart' ? this.dartDir : this.curve.getTangent(Math.min(e, 0.999));
    if (this.pinned) {
      // speared: it rides on the prongs, crosswise to the shaft, wriggling
      pos = trident.tip(_q2); const d = trident.dir(_d2);
      tan = _t2.crossVectors(d, _up2).normalize(); if (tan.lengthSq() < 0.01) tan.set(1, 0, 0);
    }
    this.fish.position.copy(pos);
    if (this.pinned) this.fish.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), tan);   // speared: crosswise on the prongs
    else fishOrient(this.fish.quaternion, tan, dt, ph === 'dark' || this.t < dt * 1.5);
    this.fish.scale.setScalar(T.opFishSize);
    const m = this.mat.uniforms;
    const wr = this.pinned ? T.caWriggle : 0;
    m.uT.value += dt * this.ts * T.opTail * (ph === 'dart' ? 3 : 1 + wr * 2.5); m.uSway.value = ph === 'dart' ? 0.11 : 0.07 + wr * 0.09;
    m.uTint.value.set(T.hu0Tint); m.uShine.value = T.fishShine; m.uSunI.value = T.opFishSun; fishLight(m);
    // lit only inside the beam
    const b = this.axis, v = _s.copy(pos).sub(b.from), along = v.dot(SUN);
    const perp = v.addScaledVector(SUN, -along).length();
    const lit = 1 - smoothstep(b.r * 0.55, b.r * 1.15, perp);
    m.uLitK.value = lit;
    m.fogColor.value.copy(scene.fog.color); m.fogDensity.value = scene.fog.density;
    // its shadow on the sand, only where the sun reaches
    const ts_ = (this.sc.floor + 0.02 - pos.y) / SUN.y;
    this.shadow.position.copy(pos).addScaledVector(SUN, ts_);
    this.shadow.scale.set(1.0 * T.opFishSize, 0.42 * T.opFishSize, 1); this.shadow.rotation.z = Math.atan2(tan.z, tan.x) * -1;
    this.shadow.material.opacity = lit * 0.55 * (ph === 'dart' ? Math.max(0, 1 - this.t) : 1);

    // the ring: drawn around the fish on screen
    if (ph === 'wait') {
      this.ringT += dt;
      const c = _v.copy(pos).project(camera), edge = new THREE.Vector3().copy(pos).addScaledVector(tan, 0.5 * T.opFishSize).project(camera);
      const x = (c.x * 0.5 + 0.5) * innerWidth, y = (-c.y * 0.5 + 0.5) * innerHeight;
      const ex = (edge.x * 0.5 + 0.5) * innerWidth, ey = (-edge.y * 0.5 + 0.5) * innerHeight;
      const R = Math.max(34, Math.hypot(ex - x, ey - y) * 1.15 * T.opRingSize);
      this.ringX = x; this.ringY = y; this.ringR = R;
      const el = $('opring'), circ = $('opcirc'), C = 2 * Math.PI * R;
      const breath = 1 + 0.045 * Math.sin(this.ringT * Math.PI * 2 / Math.max(T.opRingBreath, 0.1));
      el.style.transform = `translate(${x}px, ${y}px)`;
      const svg = $('opsvg'); const S = (R + 6) * 2; svg.setAttribute('width', S); svg.setAttribute('height', S); svg.style.left = -S / 2 + 'px'; svg.style.top = -S / 2 + 'px';
      svg.style.transform = `scale(${breath})`;
      circ.setAttribute('cx', S / 2); circ.setAttribute('cy', S / 2); circ.setAttribute('r', R);
      circ.setAttribute('stroke', T.opRingCol); circ.setAttribute('stroke-width', T.opRingW);
      circ.setAttribute('stroke-dasharray', C); circ.setAttribute('stroke-dashoffset', C * (1 - ease(this.ringT / Math.max(T.opRingDraw, 0.05))));
      const tx = $('optext'); tx.style.top = (R + T.opTextGap) + 'px'; tx.style.fontSize = T.opTextSize + 'px'; tx.style.color = T.opRingCol;
      tx.style.opacity = clamp((this.ringT - T.opRingDraw * 0.6) / 0.5, 0, 1);
    }
  },
};
/* ============================== hunting: fish swim through, you spear them ============================== */
// Tiers follow how restored the room is: silver ($0.10) in the dark, coloured ($10–20) once the lights are on.
// The first three tiers share one body and only change colour and pattern; the pricey ones later get their own shapes.
// Every species and the stage it turns up at: the stage is how many tools you own (Lights = 1, Scissors = 2, ...).
const FISH_TIERS = [
  { kind: 'sardine', name: 'Sardine', stage: 0, size: 'hu0Size', tint: 'hu0Tint', pay: () => T.hu0Pay },
  { kind: 'mackerel', name: 'Jack mackerel', stage: 1, size: 'hu1Size', tint: 'hu1Tint', pay: () => Math.round((T.hu1PayMin + Math.random() * (T.hu1PayMax - T.hu1PayMin)) * 2) / 2 },
  { kind: 'wrasse', name: 'Red-naped wrasse', stage: 2, size: 'fs_wrasse_size', tint: 'fs_wrasse_tint', pay: () => Math.round((T.fs_wrasse_min + Math.random() * (T.fs_wrasse_max - T.fs_wrasse_min)) * 2) / 2 },
  { kind: 'seabream', name: 'Crimson sea bream', stage: 3, size: 'fs_seabream_size', tint: 'fs_seabream_tint', pay: () => Math.round((T.fs_seabream_min + Math.random() * (T.fs_seabream_max - T.fs_seabream_min)) * 2) / 2 },
  { kind: 'angelfish', name: 'Blue-striped angelfish', stage: 3, size: 'fs_angelfish_size', tint: 'fs_angelfish_tint', pay: () => Math.round((T.fs_angelfish_min + Math.random() * (T.fs_angelfish_max - T.fs_angelfish_min)) * 2) / 2 },
  { kind: 'parrotfish', name: 'Knobsnout parrotfish', stage: 4, size: 'fs_parrotfish_size', tint: 'fs_parrotfish_tint', pay: () => Math.round((T.fs_parrotfish_min + Math.random() * (T.fs_parrotfish_max - T.fs_parrotfish_min)) * 2) / 2 },
  { kind: 'grouper', name: 'Neptune grouper', stage: 5, size: 'fs_grouper_size', tint: 'fs_grouper_tint', pay: () => Math.round((T.fs_grouper_min + Math.random() * (T.fs_grouper_max - T.fs_grouper_min)) * 2) / 2 },
  { kind: 'lionfish', name: 'Luna lionfish', stage: 6, size: 'fs_lionfish_size', tint: 'fs_lionfish_tint', pay: () => Math.round((T.fs_lionfish_min + Math.random() * (T.fs_lionfish_max - T.fs_lionfish_min)) * 2) / 2 },
  { name: 'Golden fish', stage: 99, size: 'huGoldSize', tint: 'hu0Tint', get kind() { return T.goldKind; }, gold: true, pay: () => T.huGoldPay },
];
const GOLD_I = FISH_TIERS.length - 1;
const hunt = {
  fish: [], next: 2, geo: null, X: new THREE.Vector3(1, 0, 0),
  // the newest stage's fish make up most of the catch; everything older keeps turning up for variety
  stage() { return TOOLS.filter((t) => owned.has(t.id)).length; },
  tier() {
    const st = this.stage(), open = FISH_TIERS.map((t, i) => i).filter((i) => !FISH_TIERS[i].gold && FISH_TIERS[i].stage <= st);
    const top = Math.max(...open.map((i) => FISH_TIERS[i].stage));
    const newest = open.filter((i) => FISH_TIERS[i].stage === top), older = open.filter((i) => FISH_TIERS[i].stage < top);
    const pool = older.length && Math.random() >= T.huNew ? older : newest;
    return pool[Math.random() * pool.length | 0];
  },
  get on() { return started && !opening.active && !!opening.mat; },

  /* ---------- the open-water map: which spots in the hall are water and which are too close to stone ----------
     Worked out once after the room loads, a slice per frame so nothing stutters (about a tenth of a second in all).
     A spot is open water when no stone is within a fish's clearance of it; a path cutting through a pillar or wall
     has to pass that close to stone, so it gets caught. The kelp doesn't count as stone: fish may brush through it. */
  map: null,
  buildMap() {
    const C = T.huMapCell, R = T.huClear, box = new THREE.Box3(), solid = [];
    for (const g of groups) {
      if (g.key === 'plants') continue;
      for (const o of g.meshes) {
        if (!o.geometry.boundsTree) o.geometry.computeBoundsTree();
        solid.push({ bvh: o.geometry.boundsTree, inv: o.matrixWorld.clone().invert(), s: o.matrixWorld.getMaxScaleOnAxis() }); box.expandByObject(o);
      }
    }
    const sc = opening.sc; box.min.y = Math.max(box.min.y, sc.floor); box.max.y = Math.min(box.max.y, sc.ceiling);
    const nx = Math.ceil((box.max.x - box.min.x) / C), ny = Math.ceil((box.max.y - box.min.y) / C), nz = Math.ceil((box.max.z - box.min.z) / C);
    const N = nx * ny * nz, ok = new Uint8Array(N), p = new THREE.Vector3(), lp = new THREE.Vector3(), tgt = {};
    let i = 0; const t0 = performance.now();
    const step = () => {
      const end = Math.min(N, i + 6000);
      for (; i < end; i++) {
        const x = i % nx, y = (i / nx | 0) % ny, z = i / (nx * ny) | 0;
        p.set(box.min.x + (x + 0.5) * C, box.min.y + (y + 0.5) * C, box.min.z + (z + 0.5) * C);
        let o = 1;
        for (const m of solid) { lp.copy(p).applyMatrix4(m.inv); const r = m.bvh.closestPointToPoint(lp, tgt, 0, R / m.s); if (r && r.distance * m.s < R) { o = 0; break; } }
        ok[i] = o;
      }
      if (i < N) { requestAnimationFrame(step); return; }
      const cells = []; for (let k = 0; k < N; k++) if (ok[k]) cells.push(k);
      this.map = { box, C, nx, ny, nz, ok, cells };
      console.log(`[fish] open-water map: ${nx}×${ny}×${nz}, ${cells.length} open of ${N}, ${Math.round(performance.now() - t0)} ms`);
    };
    step();
  },
  free(p) {               // is this spot open water (with room for a fish)?
    const M = this.map; if (!M) return true;
    const x = Math.floor((p.x - M.box.min.x) / M.C), y = Math.floor((p.y - M.box.min.y) / M.C), z = Math.floor((p.z - M.box.min.z) / M.C);
    if (x < 0 || y < 0 || z < 0 || x >= M.nx || y >= M.ny || z >= M.nz) return false;
    return !!M.ok[x + M.nx * (y + M.ny * z)];
  },
  cellPos(k, out) {
    const M = this.map, x = k % M.nx, y = (k / M.nx | 0) % M.ny, z = k / (M.nx * M.ny) | 0;
    return out.set(M.box.min.x + (x + Math.random()) * M.C, M.box.min.y + (y + Math.random()) * M.C, M.box.min.z + (z + Math.random()) * M.C);
  },
  // a random open spot, either one you can see (for the middle of a path) or one you can't (behind a pillar, out of frame)
  openSpot(seen) {
    const M = this.map, p = new THREE.Vector3(), fl = opening.sc.floor;
    for (let k = 0; k < 60; k++) {
      this.cellPos(M.cells[Math.random() * M.cells.length | 0], p);
      if (p.y < fl + 0.6 || p.distanceTo(camera.position) < 2.5) continue;
      const v = _s.copy(p).project(camera), onScreen = v.z < 1 && Math.abs(v.x) < 0.85 && Math.abs(v.y) < 0.8;
      if (seen ? (onScreen && !this.hidden(p)) : this.hidden(p)) return p;
    }
    return null;
  },

  /* ---------- a route through the room: in from somewhere hidden, a few stops anywhere in the hall, out somewhere hidden.
     With the map ready, any part you can see must stay in open water, or the route is thrown out and rolled again. */
  route(c, fl) {
    const rnd = (a, b) => a + Math.random() * (b - a), Y = () => fl + rnd(1.2, 3.6), sgn = () => (Math.random() < 0.5 ? -1 : 1);
    const M = this.map && this.map.cells.length > 50 ? this.map : null;
    const ends = {
      sides: () => new THREE.Vector3(c.x + sgn() * 8, Y(), c.z + rnd(-6, 4)),
      back: () => new THREE.Vector3(c.x + rnd(-3, 3), Y() + rnd(-0.5, 1), c.z - rnd(7, 9)),
      above: () => { const b = fx.beamInfo[Math.random() * fx.beamInfo.length | 0]; if (!b) return ends.sides();
        const t_ = (b.from.y - (fl + 6.5)) / -SUN.y; return b.from.clone().addScaledVector(SUN, t_); },
      front: () => camera.localToWorld(new THREE.Vector3(sgn() * rnd(1.6, 2.6), rnd(-1.2, -0.4), -rnd(0.8, 1.6))),
      pillar: () => (M && this.openSpot(false)) || ends.sides(),          // out from behind a pillar or wall, in the water you can't see
    };
    const W = { sides: T.huSides, back: T.huBack, above: T.huAbove, front: T.huFront, pillar: M ? T.huPillar : 0 };
    const pick = () => {
      let sum = 0; for (const k in W) sum += Math.max(W[k], 0);
      let r = Math.random() * sum; for (const k in W) { r -= Math.max(W[k], 0); if (r <= 0) return k; }
      return 'sides';
    };
    const hide = (p, from) => {
      const d = _v.subVectors(p, from).normalize().clone();
      for (let k = 0; k < 24 && !this.hidden(p); k++) p.addScaledVector(d, 0.75);
    };
    const build = () => {
      const fromK = pick(), toK = pick();
      const A = ends[fromK](), B = ends[toK]();
      const pts = [A];
      if (fromK === 'above') pts.push(new THREE.Vector3().copy(A).addScaledVector(SUN, (A.y - (fl + rnd(3.5, 5))) / -SUN.y));   // straight down the beam first
      const n = 1 + (Math.random() * 3 | 0);
      for (let k = 1; k <= n; k++) {
        let p = M && this.openSpot(true);
        if (!p) { p = new THREE.Vector3().lerpVectors(A, B, k / (n + 1)); p.x = lerp(p.x, c.x + rnd(-3.5, 3.5), 0.6); p.y = lerp(p.y, Y(), 0.6); p.z = lerp(p.z, c.z + rnd(-7, 5), 0.6); }
        pts.push(p);
      }
      if (toK === 'above') pts.push(new THREE.Vector3().copy(B).addScaledVector(SUN, (B.y - (fl + rnd(3.5, 5))) / -SUN.y));
      pts.push(B);
      // order the stops so the fish doesn't double back on itself: by how far along from A to B they sit
      const mid = pts.slice(1, -1), ab = _q2.subVectors(B, A);
      mid.sort((p, q) => _d2.subVectors(p, A).dot(ab) - _t2.subVectors(q, A).dot(ab));
      const all = [A, ...mid, B];
      hide(all[0], all[1]); hide(all[all.length - 1], all[all.length - 2]);
      return new THREE.CatmullRomCurve3(all, false, 'centripetal');
    };
    // how much of the route you'd see cutting through stone
    const bad = (cv) => {
      if (!M) return 0;
      const L = cv.getLength(), n = Math.max(8, Math.ceil(L / 0.3)); let b = 0;
      const p = new THREE.Vector3();
      for (let i = 0; i <= n; i++) { cv.getPoint(i / n, p); if (!this.free(p) && !this.hidden(p)) b++; }
      return b;
    };
    let best = null, bb = 1e9;
    for (let k = 0; k < 14; k++) { const cv = build(), b = bad(cv); if (b < bb) { bb = b; best = cv; } if (b === 0) break; }
    return best;
  },
  spawn(gold = Math.random() < 1 / Math.max(T.huGoldOdds, 1), force = -1) {
    if (!opening.mat) return;
    if (!opening.curve) opening.path();   // (skipped the opening: still need the room's middle)
    const tr = force >= 0 ? force : gold ? GOLD_I : this.tier(), c = opening.center, fl = opening.sc.floor;
    gold = !!FISH_TIERS[tr].gold;
    const curve = this.route(c, fl);
    const fo = fishObj(FISH_TIERS[tr].kind), m = fo.obj, mat = fo.mat; scene.add(m);
    if (gold) { mat.uniforms.uGold.value = 1; audio.coin(T.caSound * 0.6); }   // a faint chime: something special just swam in
    const sh = new THREE.Mesh(this.shGeo || (this.shGeo = new THREE.PlaneGeometry(1, 1)), new THREE.MeshBasicMaterial({ map: haloTex, color: 0x000000, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    sh.rotation.x = -Math.PI / 2; sh.raycast = () => {}; scene.add(sh);
    const f = { m, mat, sh, tr, curve, len: curve.getLength(), u: 0, mode: 'swim', t: 0, spd: 0.8 + Math.random() * 0.45, pos: m.position, tan: new THREE.Vector3(1, 0, 0), bolt: new THREE.Vector3(), style: '',
      pauseU: -1, pauseLeft: 0, pauseT: 0, ramp: 1, nibble: false, yaw: 0 };
    // somewhere in the middle of its way, in open water you can see: maybe it stops there for a bit
    if (!gold && Math.random() < T.huPause) {
      const q = new THREE.Vector3();
      for (let k = 0; k < 10; k++) {
        const u = 0.25 + Math.random() * 0.5; curve.getPoint(u, q);
        if (this.free(q) && !this.hidden(q)) {
          f.pauseU = u; f.pauseLeft = T.huPauseTime * (0.6 + Math.random() * 0.8);
          // by stone? then it's come to pick at it
          if (this.map) { let near = false; for (const d of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,-1,0]]) if (!this.free(_s.set(...d).multiplyScalar(0.9).add(q))) near = true; f.nibble = near && Math.random() < T.huNibble; }
          break;
        }
      }
    }
    this.fish.push(f); return f;
  },
  // off screen (with room for the fish's own length), or something solid between it and the camera
  hidden(p) {
    const v = _s.copy(p).project(camera);
    if (v.z > 1 || Math.abs(v.x) > 1.15 || Math.abs(v.y) > 1.2) return true;
    if (!this.ray) { this.ray = new THREE.Raycaster(); this.ray.firstHitOnly = true; }
    const d = p.distanceTo(camera.position);
    this.ray.set(camera.position, _s.copy(p).sub(camera.position).normalize()); this.ray.far = d;
    const h = this.ray.intersectObjects(surfaces, false)[0];
    return !!h && h.distance < d - 0.6;
  },
  kill(f) { scene.remove(f.m, f.sh); f.mat.dispose(); f.sh.material.dispose(); this.fish.splice(this.fish.indexOf(f), 1); },
  clear() { while (this.fish.length) this.kill(this.fish[0]); },
  // the fish nearest the camera ray (within reach), so a click near a fish aims at its depth, not the wall behind
  aimAt(ray) {
    let best = null, bd = 1e9;
    for (const f of this.fish) {
      if (f.mode !== 'swim') continue;
      const d = ray.distanceToPoint(f.pos), r = T.huAim * T[FISH_TIERS[f.tr].size];
      if (d < r && d < bd) { bd = d; best = f; }
    }
    return best;
  },
  collide(p) {            // the trident's point, every frame of its flight
    for (const f of this.fish) if (f.mode === 'swim' && f.pos.distanceTo(p) < T.huHitR * T[FISH_TIERS[f.tr].size]) return f;
    return null;
  },
  scare(p) {              // a miss: anything close bolts away from where it landed
    for (const f of this.fish) {
      if (f.mode !== 'swim' || f.pos.distanceTo(p) > T.huWary) continue;
      f.mode = 'bolt'; f.t = 0; f.bolt.subVectors(f.pos, p).setY(0).normalize(); f.bolt.y = 0.25; f.bolt.normalize();
      // turn toward open water: try a fan of directions away from the splash, keep the clearest
      if (this.map) {
        let bestD = f.bolt.clone(), bestN = -1; const tryD = new THREE.Vector3(), q = new THREE.Vector3();
        for (let a = 0; a < 9; a++) {
          tryD.copy(f.bolt).applyAxisAngle(_up2, (a - 4) * 0.35); tryD.y += (Math.random() - 0.5) * 0.3; tryD.normalize();
          let clear = 0; for (let s_ = 1; s_ <= 10; s_++) { if (this.free(q.copy(f.pos).addScaledVector(tryD, s_ * 0.5))) clear++; else break; }
          if (clear > bestN) { bestN = clear; bestD.copy(tryD); }
        }
        f.bolt.copy(bestD);
      }
      audio.dart();
    }
  },
  hit(f) {
    f.mode = 'caught'; f.t = 0; f.style = T.catchStyle; f.mat.uniforms.uFlash.value = T.caFlash; f.value = FISH_TIERS[f.tr].pay();
    audio.thunk(T.caSound);
    if (f.style === 'pinned') f.mode = 'pinned';
    if (f.style === 'coin') { bubbles.emit(f.pos, 0.25, 40, 0.5); catcher.coin(f.pos, false, f.value); this.kill(f); }
    // anything else nearby startles
    this.scare(f.pos);
  },
  delivered(f) {
    if (!this.fish.includes(f)) return;
    catcher.coin(camera.localToWorld(new THREE.Vector3(T.trHandX * 0.55, T.trHandY * 0.35 + 0.05, -1.6)), true, f.value); this.kill(f);
  },
  update(dt) {
    if (this.on) {
      this.next -= dt;
      if (this.next <= 0) { this.next = T.huEvery * (0.5 + Math.random()); if (this.fish.filter((f) => f.mode === 'swim').length < T.huMax) this.spawn(); }
    }
    const lightsK = (doneAt >= 0 ? clamp((time - doneAt) / 3, 0, 1) : 0) * (1 - unlock.dim());
    for (const f of this.fish.slice()) {
      f.t += dt; const ti = FISH_TIERS[f.tr], sz = T[ti.size], m = f.mat.uniforms;
      let sway = 0.07, tail = 1;
      if (f.mode === 'swim') {
        // slowing into its pause spot, holding there, then easing back up to speed
        let k = 1;
        if (f.pauseU >= 0) {
          const ahead = (f.pauseU - f.u) * f.len;
          if (ahead > 0.02) k = Math.max(0.06, smoothstep(0, 1.4, ahead));
          else { k = 0; f.pauseLeft -= dt; f.pauseT += dt; if (f.pauseLeft <= 0) { f.pauseU = -1; f.ramp = 0; } }
        }
        if (f.ramp < 1) { f.ramp = Math.min(1, f.ramp + dt / 1.1); k = ease(f.ramp) * 0.94 + 0.06; }
        f.u += T.huSpeed * f.spd * k * dt / f.len;
        if (f.u >= 1) { this.kill(f); continue; }
        f.curve.getPoint(f.u, f.pos); f.curve.getTangent(Math.min(f.u, 0.999), f.tan);
        const still = 1 - k;
        if (still > 0.01) {
          // hovering: a slow bob, a look one way and the other, and (by stone) a few quick pecks forward
          const tt = f.pauseT, look = Math.sin(tt * 0.9 + f.spd * 7) * T.huLook * still;
          f.tan.applyAxisAngle(_up2, look); f.tan.y += Math.sin(tt * 0.6) * 0.08 * still; f.tan.normalize();
          f.pos.y += Math.sin(tt * 1.7 + f.spd * 3) * 0.05 * still;
          if (f.nibble) {
            const peck = Math.pow(Math.max(0, Math.sin(tt * 5.5)), 12) * (Math.sin(tt * 0.7) > -0.2 ? 1 : 0);
            f.pos.addScaledVector(f.tan, peck * 0.07 * still);
            if (peck > 0.9 && Math.random() < 0.15) bubbles.emit(_v.copy(f.tan).multiplyScalar(0.5 * T[ti.size]).add(f.pos), 0.03, 1, 0.1);
          }
        }
        tail = 0.35 + 0.65 * k; sway = 0.035 + 0.035 * k;
      } else if (f.mode === 'bolt') {
        f.pos.addScaledVector(f.bolt, T.huBolt * ease(Math.min(1, f.t / 0.3)) * dt); f.tan.lerp(f.bolt, 0.3).normalize(); sway = 0.11; tail = 3;
        if (f.t > 1.2 && (this.hidden(f.pos) || f.t > 6)) { this.kill(f); continue; }
      } else if (f.mode === 'pinned') {
        trident.tip(f.pos); const d = trident.dir(_d2);
        f.tan.crossVectors(d, _up2).normalize(); if (f.tan.lengthSq() < 0.01) f.tan.set(1, 0, 0);
        sway = 0.07 + T.caWriggle * 0.09; tail = 1 + T.caWriggle * 2.5;
      } else if (f.mode === 'caught') {   // dissolving into bubbles
        m.uDissolve.value = Math.min(1, f.t / 0.7);
        for (let k = 0; k < 3; k++) {
          const p = _v.set((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.15).multiplyScalar(sz);
          p.applyQuaternion(f.m.quaternion).add(f.pos);
          const pull = _s.copy(f.pos).sub(p).multiplyScalar(2.2); pull.y += 0.4;
          bubbles.emit(p, 0.02, 1, 0, pull);
        }
        if (m.uDissolve.value >= 1) { catcher.coin(f.pos, false, f.value); this.kill(f); continue; }
      }
      if (f.mode === 'pinned') f.m.quaternion.setFromUnitVectors(this.X, f.tan); else fishOrient(f.m.quaternion, f.tan, dt, f.t <= dt * 1.5);
      f.m.scale.setScalar(sz);
      m.uFlash.value *= Math.exp(-dt * 7);
      m.uT.value += dt * T.opTail * tail * f.spd; m.uSway.value = sway;
      m.uTint.value.set(T[ti.tint]); fishLight(m);
      if (ti.gold && f.mode === 'swim' && Math.random() < 0.25) bubbles.emit(_v.copy(f.tan).multiplyScalar(-0.45 * sz).add(f.pos), 0.08 * sz, 1, 0.1);
      m.uShine.value = ti.gold ? T.goldShine : T.fishShine; m.uSunI.value = T.opFishSun;
      // lit by any beam it swims through, and by the lamps once they're on
      let lit = 0;
      for (const b of fx.beamInfo) {
        const v = _s.copy(f.pos).sub(b.from), along = v.dot(SUN), perp = v.addScaledVector(SUN, -along).length();
        lit = Math.max(lit, 1 - smoothstep(b.r * 0.55, b.r * 1.15, perp));
      }
      m.uLitK.value = lit;
      // its shadow on the sand, only where the sun reaches it
      const ts_ = (opening.sc.floor + 0.02 - f.pos.y) / SUN.y;
      f.sh.position.copy(f.pos).addScaledVector(SUN, ts_);
      f.sh.scale.set(1.0 * sz, 0.42 * sz, 1); f.sh.rotation.z = -Math.atan2(f.tan.z, f.tan.x);
      f.sh.material.opacity = lit * T.fishShadow * (f.mode === 'caught' ? 1 - m.uDissolve.value : 1);
      m.fogColor.value.copy(scene.fog.color); m.fogDensity.value = scene.fog.density;
    }
  },
};
/* ============================== the trident: thrown, sticks, flies back to your hand ============================== */
// The Echo game's trident (chunky bevelled gold, curved barbed prongs, a teal Atlantean gem), rebuilt so that
// local +x is the point and it can be aimed with setFromUnitVectors(+x, direction).
function makeTrident(goldMat, darkGoldMat, gemMat, glowMat) {
  const g = new THREE.Group();
  const inner = new THREE.Group(); inner.rotation.z = -Math.PI / 2; g.add(inner);   // built along +y, turned to point along +x
  const mesh = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.raycast = () => {}; inner.add(m); return m; };
  const EX = { depth: 0.05, bevelEnabled: true, bevelThickness: 0.026, bevelSize: 0.018, bevelSegments: 3, curveSegments: 18 };
  const extrude = (shape) => { const e = new THREE.ExtrudeGeometry(shape, EX); e.translate(0, 0, -0.025); return e; };
  const HEAD = 0.74;
  const bar = new THREE.Shape();                                                     // crescent crossbar
  bar.moveTo(-0.35, 0.07); bar.quadraticCurveTo(0, -0.17, 0.35, 0.07);
  bar.lineTo(0.32, 0.17); bar.quadraticCurveTo(0, -0.05, -0.32, 0.17); bar.closePath();
  mesh(extrude(bar), goldMat, 0, HEAD, 0);
  const blade = new THREE.Shape();                                                   // centre blade with barbs
  blade.moveTo(-0.055, 0.0); blade.lineTo(-0.055, 0.42); blade.lineTo(-0.14, 0.39); blade.lineTo(-0.05, 0.54);
  blade.quadraticCurveTo(-0.03, 0.72, 0, 0.9); blade.quadraticCurveTo(0.03, 0.72, 0.05, 0.54);
  blade.lineTo(0.14, 0.39); blade.lineTo(0.055, 0.42); blade.lineTo(0.055, 0.0); blade.closePath();
  mesh(extrude(blade), goldMat, 0, HEAD, 0);
  for (const sx of [-1, 1]) {                                                        // curved side prongs
    const p = new THREE.Shape();
    p.moveTo(sx * 0.35, 0.09); p.quadraticCurveTo(sx * 0.5, 0.38, sx * 0.37, 0.76);
    p.lineTo(sx * 0.31, 0.52); p.lineTo(sx * 0.21, 0.49); p.lineTo(sx * 0.29, 0.42);
    p.quadraticCurveTo(sx * 0.33, 0.25, sx * 0.24, 0.12); p.closePath();
    mesh(extrude(p), goldMat, 0, HEAD, 0);
  }
  mesh(new THREE.CylinderGeometry(0.075, 0.05, 0.16, 20), goldMat, 0, HEAD - 0.06, 0);   // collar + gem
  mesh(new THREE.TorusGeometry(0.07, 0.018, 10, 24), darkGoldMat, 0, HEAD - 0.14, 0).rotation.x = Math.PI / 2;
  const gem = mesh(new THREE.OctahedronGeometry(0.075, 0), gemMat, 0, HEAD + 0.03, 0); gem.scale.set(0.8, 1.1, 1.3);
  mesh(new THREE.CylinderGeometry(0.03, 0.034, 1.78, 16), goldMat, 0, -0.2, 0);          // shaft, bands, wrapped grip
  for (const y of [0.5, 0.42, 0.0, -0.5, -0.58]) mesh(new THREE.TorusGeometry(0.037, 0.011, 8, 20), darkGoldMat, 0, y, 0).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.42, 16), darkGoldMat, 0, -0.27, 0);
  mesh(new THREE.ConeGeometry(0.06, 0.16, 16), goldMat, 0, -1.14, 0).rotation.x = Math.PI;
  mesh(new THREE.OctahedronGeometry(0.035, 0), gemMat, 0, -1.24, 0);
  const glow = new THREE.Sprite(glowMat); glow.scale.set(1.1, 1.1, 1); glow.position.x = 1.1; g.add(glow);   // glows while it flies home
  g.userData.glow = glow;
  return g;
}

// Bronze shears for cutting vines, built with the blades along local +y and the pivot screw at the origin.
// Each half turns about the screw, so opening them is just two opposite z-rotations.
function makeScissors(mat, darkMat) {
  const g = new THREE.Group(), halves = [];
  const EX = { depth: 0.035, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.01, bevelSegments: 2, curveSegments: 14 };
  for (const sx of [-1, 1]) {
    const h = new THREE.Group(); g.add(h); halves.push(h);
    const add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.raycast = () => {}; h.add(o); return o; };
    // the blade: straight cutting edge on the inside, curved back, a fine point
    const b = new THREE.Shape();
    b.moveTo(0, -0.05); b.lineTo(sx * 0.012, 0.62); b.quadraticCurveTo(sx * 0.05, 0.4, sx * 0.075, 0.02); b.lineTo(sx * 0.05, -0.08); b.closePath();
    const bg = new THREE.ExtrudeGeometry(b, EX); bg.translate(0, 0, sx > 0 ? 0 : -0.045); add(bg, mat);
    // the shank and the finger ring below the screw
    const sh = new THREE.Shape();
    sh.moveTo(sx * 0.04, -0.06); sh.quadraticCurveTo(sx * 0.11, -0.2, sx * 0.14, -0.3); sh.lineTo(sx * 0.09, -0.32); sh.quadraticCurveTo(sx * 0.06, -0.2, -sx * 0.01, -0.07); sh.closePath();
    const sg = new THREE.ExtrudeGeometry(sh, EX); sg.translate(0, 0, sx > 0 ? 0 : -0.045); add(sg, darkMat);
    const ring = add(new THREE.TorusGeometry(0.085, 0.022, 10, 28), darkMat); ring.position.set(sx * 0.15, -0.4, sx > 0 ? 0.018 : -0.027); ring.scale.set(1, 1.25, 1);
  }
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.11, 16), mat); screw.rotation.x = Math.PI / 2; screw.raycast = () => {}; g.add(screw);
  g.userData.halves = halves;
  return g;
}

// bubbles: a little trail behind the trident, and a burst where it strikes (they keep moving through the freeze)
const bubbles = (() => {
  const N = 600, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), age = new Float32Array(N).fill(9), life = new Float32Array(N).fill(1), size = new Float32Array(N);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('age', new THREE.BufferAttribute(age, 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('life', new THREE.BufferAttribute(life, 1)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: { uPR: { value: renderer.getPixelRatio() } },
    vertexShader: `attribute float age, life, size; uniform float uPR; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); float k = clamp(age / life, 0.0, 1.0);
        vA = (1.0 - k) * smoothstep(0.0, 0.06, age) * step(age, life); gl_PointSize = size * uPR * 520.0 / -mv.z * (0.7 + 0.5 * k); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA;
      void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0; if (d > 1.0) discard;
        float rim = smoothstep(0.55, 0.95, d) * (1.0 - smoothstep(0.95, 1.0, d)); float spec = 1.0 - smoothstep(0.0, 0.28, length(q + vec2(0.16, 0.16)));
        gl_FragColor = vec4(vec3(0.75, 0.97, 1.0) * (rim * 0.8 + spec * 0.9 + 0.06) * vA, 1.0); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.raycast = () => {}; scene.add(pts);
  let next = 0;
  return {
    emit(p, spread, n, up = 0.4, push) {
      for (let k = 0; k < n; k++) {
        const i = next; next = (next + 1) % N;
        pos[i * 3] = p.x + (Math.random() - 0.5) * spread; pos[i * 3 + 1] = p.y + (Math.random() - 0.5) * spread; pos[i * 3 + 2] = p.z + (Math.random() - 0.5) * spread;
        vel[i * 3] = (Math.random() - 0.5) * 0.4 + (push ? push.x : 0); vel[i * 3 + 1] = up + Math.random() * 0.4 + (push ? push.y : 0); vel[i * 3 + 2] = (Math.random() - 0.5) * 0.4 + (push ? push.z : 0);
        age[i] = 0; life[i] = 0.9 + Math.random() * 1.3; size[i] = 0.012 + Math.random() * Math.random() * 0.05;
      }
    },
    update(dt) {
      for (let i = 0; i < N; i++) {
        if (age[i] > life[i]) continue;
        age[i] += dt; const d = Math.exp(-dt * 2.2);
        vel[i * 3] *= d; vel[i * 3 + 2] *= d; vel[i * 3 + 1] = vel[i * 3 + 1] * d + dt * 0.9;   // they slow, then rise
        pos[i * 3] += (vel[i * 3] + Math.sin(age[i] * 9 + i) * 0.06) * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      }
      g.attributes.position.needsUpdate = true; g.attributes.age.needsUpdate = true;
    },
  };
})();

// loose leaves shaken off by a snip: they flutter down through the water, tumbling, and settle on the floor
const leafFall = (() => {
  const N = 160;
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(0.42, 0.35, 0, 1); sh.quadraticCurveTo(-0.42, 0.35, 0, 0);
  const geo = new THREE.ShapeGeometry(sh, 6); geo.translate(0, -0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geo, mat, N); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.count = 0; scene.add(mesh);
  const GREENS = ['#2d5a12', '#3b6a16', '#24480f', '#46621a', '#33551a', '#58531c'];
  const L = Array.from({ length: N }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), rot: new THREE.Euler(), spin: new THREE.Vector3(), t: 0, life: 1, s: 1, ph: 0, sway: new THREE.Vector3(), down: false }));
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color();
  let next = 0;
  return {
    // a few leaves around a cut, pushed off the wall they hung on
    emit(p, ox, oz, n) {
      for (let k = 0; k < n; k++) {
        const l = L[next], i = next; next = (next + 1) % N;
        l.on = true; l.t = 0; l.down = false; l.life = T.scLeafLife * (0.7 + Math.random() * 0.6); l.s = T.scLeafSize * (0.6 + Math.random() * 0.8);
        l.p.set(p.x + (Math.random() - 0.5) * 0.25, p.y - Math.random() * 0.35, p.z + (Math.random() - 0.5) * 0.25);
        l.v.set(ox * (0.3 + Math.random() * 0.4) + (Math.random() - 0.5) * 0.3, 0.1 + Math.random() * 0.15, oz * (0.3 + Math.random() * 0.4) + (Math.random() - 0.5) * 0.3);
        l.rot.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
        l.spin.set((Math.random() - 0.5) * 4, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 4);
        const a = Math.random() * 6.28; l.sway.set(Math.cos(a), 0, Math.sin(a)); l.ph = Math.random() * 6.28;
        mesh.setColorAt(i, _c.set(GREENS[(Math.random() * GREENS.length) | 0]).multiplyScalar(0.8 + Math.random() * 0.5));
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.count = N;
    },
    update(dt) {
      const floor = U.uFloor.value + 0.02;
      for (let i = 0; i < N; i++) {
        const l = L[i];
        if (!l.on) { _m.makeScale(0, 0, 0); mesh.setMatrixAt(i, _m); continue; }
        l.t += dt; if (l.t > l.life) { l.on = false; _m.makeScale(0, 0, 0); mesh.setMatrixAt(i, _m); continue; }
        if (!l.down) {
          // water drag, a slow sink, and the side-to-side flutter of a falling leaf
          const d = Math.exp(-dt * 1.8); l.v.x *= d; l.v.z *= d; l.v.y = l.v.y * d - dt * 0.35 * T.scLeafSink;
          l.v.y = Math.max(l.v.y, -0.32 * T.scLeafSink);
          const f = Math.sin(l.t * 3.1 + l.ph) * 0.35 * T.scFlutter;
          l.p.x += (l.v.x + l.sway.x * f) * dt; l.p.y += l.v.y * dt * (1 - Math.abs(f) * 0.5); l.p.z += (l.v.z + l.sway.z * f) * dt;
          l.rot.x += l.spin.x * dt * T.scFlutter; l.rot.y += l.spin.y * dt; l.rot.z += (l.spin.z + f * 3) * dt * T.scFlutter;
          if (l.p.y <= floor) { l.p.y = floor; l.down = true; l.rot.x = Math.PI / 2 + (Math.random() - 0.5) * 0.3; l.rot.y = 0; }
        }
        const shrink = Math.min(1, (l.life - l.t) / 0.6, l.t / 0.1);
        _q.setFromEuler(l.rot); _s.setScalar(l.s * Math.max(shrink, 0.0001)); _m.compose(l.p, _q, _s); mesh.setMatrixAt(i, _m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
})();

const trident = (() => {
  // aged bronze that catches the light: a metal material with its own small underwater sky to reflect
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vD; void main(){ float u = vD.y;
      vec3 c = mix(vec3(0.004, 0.012, 0.014), vec3(0.06, 0.2, 0.22), smoothstep(-0.3, 0.7, u));
      c += vec3(1.4, 1.5, 1.3) * pow(max(dot(vD, normalize(vec3(-0.06, 0.96, -0.29))), 0.0), 60.0) * 6.0;
      gl_FragColor = vec4(c, 1.0); }`,
  })));
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(envScene, 0.02).texture; pm.dispose();
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(T.trCol), metalness: 1, roughness: 0.22, envMap: env, envMapIntensity: 1.6 });
  const darkMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(T.trCol).multiplyScalar(0.62), metalness: 1, roughness: 0.55, envMap: env, envMapIntensity: 1.2 });
  const gemMat = new THREE.MeshStandardMaterial({ color: '#0c3a40', emissive: '#4ff2ff', emissiveIntensity: 0.45, roughness: 0.1, metalness: 0 });
  const glowMat = new THREE.SpriteMaterial({ map: haloTex, color: new THREE.Color(T.trGlowCol), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false });
  const sunL = new THREE.DirectionalLight(0xfff2dd, 2.2), fill = new THREE.HemisphereLight(0x3d8f8c, 0x050b0a, 0.5);
  scene.add(sunL, sunL.target, fill);
  const obj = makeTrident(mat, darkMat, gemMat, glowMat); obj.visible = false; scene.add(obj);
  const R = new THREE.Raycaster(); R.firstHitOnly = true;
  let cool = 0;
  const st = { prey: null, phase: 'ready', t: 0, A: new THREE.Vector3(), B: new THREE.Vector3(), tip: new THREE.Vector3(), N: new THREE.Vector3(0, 1, 0), dir: new THREE.Vector3(), dur: 1, stone: true, roll: 0, side: 1 };
  const hand = () => camera.localToWorld(new THREE.Vector3(T.trHandX, T.trHandY, -1.0));
  const shake = new THREE.Vector3(); let shakeK = 0;
  const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _tn = new THREE.Vector3(), _tp = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
  // the flight: eased by the water's drag, with a gentle arc
  const flyAt = (u, out) => {
    const e = 1 - Math.pow(1 - u, 1 + T.trDrag);
    out.lerpVectors(st.A, st.B, e); out.y += T.trArc * st.A.distanceTo(st.B) * 0.06 * 4 * e * (1 - e); return out;
  };
  const backAt = (u, out) => {                        // home again, curving off to one side
    const e = u * u * (3 - 2 * u), H = hand();
    out.lerpVectors(st.B, H, e);
    const side = new THREE.Vector3().subVectors(H, st.B).cross(new THREE.Vector3(0, 1, 0)).normalize();
    out.addScaledVector(side, st.side * T.trReturnArc * 0.6 * Math.sin(Math.PI * e)); out.y += 0.5 * T.trReturnArc * Math.sin(Math.PI * e); return out;
  };
  return {
    shake, gold: mat, get busy() { return st.phase !== 'ready' || cool > 0; },
    tip(out) { return obj.localToWorld(out.set(1.45, 0, 0)); },
    dir(out) { return out.set(1, 0, 0).applyQuaternion(obj.quaternion); },
    throwAt(x, y) {
      if (st.phase !== 'ready' || cool > 0 || !surfaces.length) return;
      const m = new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
      R.setFromCamera(m, camera);
      const hit = solidHit(R);
      st.A.copy(hand()); st.prey = null;
      const near = opening.active ? null : hunt.aimAt(R.ray);
      if (near) {
        // aim at the fish's depth along your line of sight (it keeps swimming, so lead it)
        R.ray.closestPointToPoint(near.pos, st.B); st.N.copy(R.ray.direction).negate(); st.stone = true; st.fish = false;
      } else if (opening.overFish(x, y)) {
        st.B.copy(opening.fish.position); st.N.copy(R.ray.direction).negate(); st.stone = false; st.fish = true;
      } else if (hit) {
        st.B.copy(hit.point); st.N.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
        if (st.N.dot(R.ray.direction) > 0) st.N.negate();
        const key = hit.object.parent && hit.object.parent.name || hit.object.name;
        st.stone = !(/ground|plants/.test(key) && st.N.y > 0.6);    // flat ground is sand; the rest rings like stone
      } else { st.B.copy(R.ray.origin).addScaledVector(R.ray.direction, 18); st.N.copy(R.ray.direction).negate(); st.stone = true; }
      if (!opening.overFish(x, y)) st.fish = false;
      st.dir.subVectors(st.B, st.A).normalize();
      st.tip.copy(st.B); st.B.addScaledVector(st.dir, -1.6 * T.trSize);   // the point, not the middle of the shaft, lands on the target
      st.dur = st.A.distanceTo(st.B) / Math.max(T.trSpeed, 1) * (1 + T.trDrag * 0.6);
      st.phase = 'fly'; st.t = 0; st.roll = 0; st.side = Math.random() < 0.5 ? -1 : 1;
      obj.visible = true; audio.throwW(T.trSound);
    },
    update(dt) {
      // light it like the room's sun, from the same direction
      sunL.position.copy(SUN).multiplyScalar(-20); sunL.target.position.set(0, 0, 0);
      shake.set((Math.random() - 0.5), (Math.random() - 0.5), 0).multiplyScalar(shakeK * 0.06); shakeK *= Math.exp(-dt * 12);
      mat.color.set(T.trCol); darkMat.color.set(T.trCol).multiplyScalar(0.62); mat.roughness = 1 - T.trShine * 0.85; glowMat.color.set(T.trGlowCol);
      obj.scale.setScalar(T.trSize);
      cool = Math.max(0, cool - dt);
      if (st.phase === 'ready') { obj.visible = false; return; }
      st.t += dt;
      const glow = obj.userData.glow;
      if (st.phase === 'fly') {
        const u = Math.min(1, st.t / st.dur);
        flyAt(u, _p); flyAt(Math.min(1, u + 0.02), _q);
        const tan = _tn.subVectors(_q, _p); if (tan.lengthSq() < 1e-8) tan.copy(st.dir); tan.normalize();
        obj.position.copy(_p); obj.quaternion.setFromUnitVectors(X, tan);
        st.roll += dt * T.trSpin * Math.PI * 2 * Math.pow(1 - u, 2); obj.rotateX(st.roll);   // spins at first, settles point-first
        if (T.trBubbles > 0) bubbles.emit(_q.copy(obj.position).addScaledVector(tan, -1.2 * T.trSize), 0.06, Math.round(T.trBubbles * 3 * Math.random() + 0.4), 0.15);
        glow.material.opacity = 0;
        const got = hunt.collide(this.tip(_tp));
        if (got && u < 1) {
          // speared mid-flight
          st.phase = 'stuck'; st.t = 0; shakeK = T.trShake * 10; st.prey = got; hunt.hit(got);
          bubbles.emit(got.pos, 0.18, Math.round(16 * T.trBubbles), 0.5);
        } else if (u >= 1) {
          st.phase = 'stuck'; st.t = 0; shakeK = T.trShake * 10;
          if (!st.fish) hunt.scare(st.tip);
          if (!st.fish) { obj.position.addScaledVector(tan, 0.12 * T.trSize); audio.clink(st.stone, T.trSound); }   // bites in a little
          else opening.hit();
          bubbles.emit(st.tip, 0.18, Math.round(16 * T.trBubbles), 0.5, st.N.clone().multiplyScalar(0.9));
          if (!st.fish) puffs.emit(st.tip, st.N, st.stone ? 6 : 16);
        }
      } else if (st.phase === 'stuck') {
        // a quiver as it bites, then it lets go
        obj.rotateX(Math.sin(st.t * 60) * 0.02 * Math.exp(-st.t * 10));
        if (st.t >= T.trStick) { st.phase = 'back'; st.t = 0; st.B.copy(obj.position); audio.returnW(T.trSound); }
      } else if (st.phase === 'back') {
        const u = Math.min(1, st.t / Math.max(T.trReturn, 0.1));
        backAt(u, _p); backAt(Math.min(1, u + 0.02), _q);
        const tan = _q.sub(_p); if (tan.lengthSq() < 1e-8) tan.set(0, 0, 1); tan.normalize();
        obj.position.copy(_p); obj.quaternion.setFromUnitVectors(X, tan.negate());   // flies home butt-first, ready to catch
        glow.material.opacity = T.trGlow * Math.sin(Math.PI * Math.min(1, u * 1.2)) * 0.6;
        if (Math.random() < T.trBubbles * 0.6) bubbles.emit(obj.position, 0.1, 1, 0.2);
        if (u >= 1) { st.phase = 'ready'; cool = T.trCooldown; obj.visible = false; glow.material.opacity = 0; shakeK = T.trShake * 3; audio.catchW(T.trSound); if (st.fish) opening.delivered(); if (st.prey && st.prey.mode === 'pinned') hunt.delivered(st.prey); st.prey = null; }
      }
    },
  };
})();

// the scissors in your hand: they fly up from the tool bar when you buy them, rest low on the right,
// lean toward where you point, and drop out of view when you pick up something else
const shears = (() => {
  const mat = trident.gold.clone(), darkMat = trident.gold.clone();
  const obj = makeScissors(mat, darkMat); obj.visible = false; scene.add(obj);
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0xfff4d8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }));
  glint.raycast = () => {}; scene.add(glint);
  const L = new THREE.Vector3(), from = new THREE.Vector3(), _w = new THREE.Vector3(), _e = new THREE.Euler(), _qq = new THREE.Quaternion();
  let inT = -1, show = 0, open = T.scOpen, snipT = -1, wantOpen = 0;
  // camera-space point d in front of the camera that lands on screen pixel (x, y)
  const local = (x, y, d, out) => {
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d;
    return out.set(((x / innerWidth) * 2 - 1) * t * camera.aspect, (-(y / innerHeight) * 2 + 1) * t, -d);
  };
  return {
    obj,
    // bought: start at the tool bar's scissors slot and fly into your hand
    arrive() {
      const el = document.querySelector('#shop .slot[data-id="scissors"]');
      const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight, width: 0, height: 0 };
      local(r.left + r.width / 2, r.top + r.height / 2, 1, from);
      inT = 0; show = 1; snipT = -1;
      audio.chime();
      setTimeout(() => toast('Click on the vines to cut them.', 4200), T.scInTime * 900);
    },
    snip() { snipT = 0; },                 // one open-and-close (the clicks come in step 3)
    set aimOpen(v) { wantOpen = v; },      // opens a little wider over a vine
    update(dt) {
      const want = held === 'scissors' && !opening.active ? 1 : 0;
      if (inT < 0) show = clamp(show + (want ? 1 : -1) * dt / Math.max(T.scSwap, 0.02), 0, 1);
      obj.visible = show > 0.001;
      mat.color.set(T.scCol); darkMat.color.set(T.scCol).multiplyScalar(0.6); mat.roughness = 1 - T.scShine * 0.85; darkMat.roughness = Math.min(1, mat.roughness + 0.3);
      if (!obj.visible) { glint.material.opacity = 0; return; }
      // where it rests: low right, leaning toward the cursor
      const mx = mouse.x > 5 ? 0 : mouse.x, my = mouse.x > 5 ? 0 : mouse.y;
      L.set(T.scHandX + mx * 0.06 * T.scFollow, T.scHandY + my * 0.04 * T.scFollow - (1 - ease(show)) * 0.5, -1);
      L.y += Math.sin(time * 1.3) * 0.008 * T.scBob; L.x += Math.sin(time * 0.7) * 0.005 * T.scBob;
      let yaw = -0.35 + mx * 0.25 * T.scFollow, pitch = -0.25 + my * 0.2 * T.scFollow, roll = T.scTilt + mx * -0.3 * T.scFollow, sc = 1, spin = 0;
      let glintA = 0;
      if (inT >= 0) {                      // the unlock flight: up out of the bar, one turn, a settle, then a snip
        inT += dt; const k = clamp(inT / Math.max(T.scInTime, 0.1), 0, 1), e = ease(k);
        L.lerpVectors(from, L, e); L.y += Math.sin(Math.PI * k) * 0.12;
        sc = 0.35 + 0.65 * e + Math.sin(Math.PI * k) * 0.35;
        spin = (1 - e) * Math.PI * 2;
        if (k >= 1) { inT = -1; snipT = 0; audio.snip(false, T.scSound); }
        glintA = Math.sin(Math.PI * clamp((k - 0.55) / 0.45, 0, 1));
      }
      // blades: resting a bit open, wider over a vine, and a quick shut for a snip
      let target = T.scOpen * (1 + wantOpen * 0.6);
      if (snipT >= 0) { snipT += dt; const u = snipT / 0.22; target = u < 0.4 ? T.scOpen * 1.6 : u < 1 ? 0 : target; if (u >= 1.6) snipT = -1; }
      open = lerp(open, target, 1 - Math.exp(-dt * 30));
      obj.userData.halves[0].rotation.z = open; obj.userData.halves[1].rotation.z = -open;
      camera.localToWorld(obj.position.copy(L));
      obj.quaternion.copy(camera.quaternion).multiply(_qq.setFromEuler(_e.set(pitch, yaw + spin, roll, 'YXZ')));
      obj.scale.setScalar(T.scSize * sc);
      glint.position.copy(obj.position).add(_w.set(0, 0.16 * T.scSize * sc, 0).applyQuaternion(obj.quaternion));
      glint.scale.setScalar(0.35 * T.scSize * (0.6 + glintA)); glint.material.opacity = glintA * 0.9;
    },
  };
})();

// the broom in your hand: flies up from the tool bar when bought, rests low on the right with the bristles down,
// leans toward where you point, and drops out of view when you pick up something else
const broom = (() => {
  // the model: "Broom wood" by Mehdi Shahsavan (CC BY 4.0, credited on the title screen), shrunk by _lab/prep_tool.py.
  // It arrives with the room; until then the group is empty.
  const obj = new THREE.Group(), turn = new THREE.Group(), flip = new THREE.Group(); obj.add(turn); turn.add(flip); obj.visible = false; scene.add(obj);
  const mats = [];
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0xfff4d8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }));
  glint.raycast = () => {}; scene.add(glint);
  const L = new THREE.Vector3(), from = new THREE.Vector3(), _w = new THREE.Vector3(), _e = new THREE.Euler(), _qq = new THREE.Quaternion();
  let inT = -1, show = 0, press = 0;
  const local = (x, y, d, out) => {
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * d;
    return out.set(((x / innerWidth) * 2 - 1) * t * camera.aspect, (-(y / innerHeight) * 2 + 1) * t, -d);
  };
  return {
    obj,
    setModel(m) {
      m.traverse((o) => {
        if (!o.isMesh) return; o.raycast = () => {}; o.frustumCulled = false;
        o.material.envMap = trident.gold.envMap; o.material.envMapIntensity = 0.5; mats.push([o.material, o.material.color.clone()]);
      });
      flip.add(m);
    },
    arrive() {
      const el = document.querySelector('#shop .slot[data-id="broom"]');
      const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight, width: 0, height: 0 };
      local(r.left + r.width / 2, r.top + r.height / 2, 1, from);
      inT = 0; show = 1;
      audio.chime();
      setTimeout(() => toast('Hold click and sweep the sand away.', 4200), T.bmInTime * 900);
    },
    update(dt) {
      const want = held === 'broom' && !opening.active ? 1 : 0;
      if (inT < 0) show = clamp(show + (want ? 1 : -1) * dt / Math.max(T.bmSwap, 0.02), 0, 1);
      obj.visible = show > 0.001;
      for (const [m, c] of mats) m.color.copy(c).multiplyScalar(T.bmBright);
      turn.rotation.y = T.bmTwist;   // which way the flat bristle head faces
      // end over end, keeping the same footprint (the model is 1.7 tall)
      flip.rotation.z = T.bmFlip ? Math.PI : 0; flip.position.y = T.bmFlip ? 1.7 : 0;
      if (!obj.visible) { glint.material.opacity = 0; return; }
      const mx = mouse.x > 5 ? 0 : mouse.x, my = mouse.x > 5 ? 0 : mouse.y;
      L.set(T.bmHandX + mx * 0.08 * T.bmFollow, T.bmHandY + my * 0.04 * T.bmFollow - (1 - ease(show)) * 0.7, -1.1);
      L.y += Math.sin(time * 1.1) * 0.01 * T.bmBob; L.x += Math.sin(time * 0.6) * 0.008 * T.bmBob;
      // bristles down and toward the floor, the handle running up out of frame on the right
      let pitch = -0.55 + my * 0.15 * T.bmFollow, yaw = 0.2 + mx * 0.2 * T.bmFollow, roll = T.bmTilt + mx * 0.25 * T.bmFollow, sc = 1, spin = 0, glintA = 0;
      // sweeping: pressed down a little, swinging side to side with each stroke
      press = lerp(press, sweeper.on ? 1 : 0, 1 - Math.exp(-dt * 10));
      L.y -= press * 0.015; L.x += sweeper.stroke * 0.06 * T.bmSwing;
      roll += sweeper.stroke * 0.35 * T.bmSwing; yaw += sweeper.stroke * 0.15 * T.bmSwing; pitch -= press * 0.03;
      if (inT >= 0) {                      // the unlock flight: up out of the bar with a half turn, then settle
        inT += dt; const k = clamp(inT / Math.max(T.bmInTime, 0.1), 0, 1), e = ease(k);
        L.lerpVectors(from, L, e); L.y += Math.sin(Math.PI * k) * 0.15;
        sc = 0.35 + 0.65 * e + Math.sin(Math.PI * k) * 0.25;
        spin = (1 - e) * Math.PI;
        if (k >= 1) { inT = -1; audio.tick(T.caSound * 0.6); }
        glintA = Math.sin(Math.PI * clamp((k - 0.55) / 0.45, 0, 1));
      }
      camera.localToWorld(obj.position.copy(L));
      obj.quaternion.copy(camera.quaternion).multiply(_qq.setFromEuler(_e.set(pitch, yaw + spin, roll, 'YXZ')));
      obj.scale.setScalar(T.bmSize * sc);
      glint.position.copy(obj.position).add(_w.set(0, 0.85 * T.bmSize * sc, 0).applyQuaternion(obj.quaternion));
      glint.scale.setScalar(0.4 * T.bmSize * (0.6 + glintA)); glint.material.opacity = glintA * 0.9;
    },
  };
})();

// money: a gold coin spins up where the catch happened, then "+$0.10" flies to the counter in the top right
let money = 0;
const fmt$ = (v) => '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const catcher = (() => {
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.018, 40), trident.gold);
  const face = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 6, 32), trident.gold); face.rotation.x = Math.PI / 2; coin.add(face);
  coin.visible = false; coin.raycast = () => {}; scene.add(coin);
  const st = { on: false, t: 0, p0: new THREE.Vector3(), near: false, sent: false, value: 0.1 };
  let shown = 0, target = 0;
  const show = () => { const el = $('money'); el.hidden = false; requestAnimationFrame(() => el.classList.add('on')); };
  return {
    reset() { st.on = false; coin.visible = false; },
    coin(p, near, value = 0.1) {
      if (st.on && !st.sent) { const v = coin.position.clone().project(camera); this.pop((v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight, st.value); }
      st.value = value;
      st.on = true; st.t = 0; st.sent = false; st.near = !!near; st.p0.copy(p); coin.visible = true; coin.scale.setScalar(0.001);
      audio.coin(T.caSound); bubbles.emit(p, 0.12, 14, 0.4);
    },
    update(dt) {
      // the counter ticks up toward what you have
      if (shown !== target) { const d = target - shown, st_ = Math.max(0.01, Math.abs(d) * dt * 6); shown = Math.abs(d) <= st_ ? target : shown + Math.sign(d) * st_; $('moneyv').textContent = fmt$(shown); shop.refresh(); }
      $('money').style.fontSize = T.caMoneySize + 'px';
      if (!st.on) return;
      st.t += dt; const L = Math.max(T.caCoinTime, 0.1), k = Math.min(1, st.t / L);
      const s = T.caCoinSize * (st.near ? 0.55 : 1) * (k < 0.25 ? ease(k / 0.25) : 1) * (st.sent ? Math.max(0, 1 - (st.t - L) / 0.18) : 1);
      coin.scale.setScalar(Math.max(s, 0.001));
      coin.position.copy(st.p0); coin.position.y += 0.35 * ease(k) * (st.near ? 0.4 : 1);
      coin.rotation.set(Math.PI / 2, st.t * 7, 0, 'YXZ');
      if (k >= 1 && !st.sent) {
        st.sent = true;
        const v = coin.position.clone().project(camera);
        this.pop((v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight, st.value);
      }
      if (st.sent && st.t > L + 0.2) { st.on = false; coin.visible = false; }
    },
    pop(x, y, v) {
      show();
      const el = document.createElement('div'); el.className = 'pop'; el.textContent = '+' + fmt$(v);
      el.style.fontSize = T.caPopSize + 'px'; el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      document.body.appendChild(el);
      const r = $('moneyv').getBoundingClientRect(), tx = r.left + r.width / 2, ty = r.top + r.height / 2;
      setTimeout(() => {
        el.style.transition = `transform ${T.caFly}s cubic-bezier(.5, 0, .75, .3), opacity .25s ${Math.max(0, T.caFly - 0.15)}s`;
        el.style.transform = `translate(${tx}px, ${ty}px) translate(-50%, -50%) scale(.55)`; el.style.opacity = '0';
      }, 380);
      setTimeout(() => {
        el.remove(); money = +(money + v).toFixed(2); target = money; audio.tick(T.caSound);
        const m = $('money'); m.classList.remove('bump'); void m.offsetWidth; m.classList.add('bump');
        if (opening.active) setTimeout(() => opening.finish(), 600);
      }, 380 + T.caFly * 1000);
    },
    resetMoney() { money = 0; shown = target = 0; $('moneyv').textContent = fmt$(0); shop.refresh(); },
    spend(v) { money = Math.max(0, +(money - v).toFixed(2)); target = money; },
    give(v) { money = +(money + v).toFixed(2); target = money; },
    showCounter() { const el = $('money'); el.hidden = false; requestAnimationFrame(() => el.classList.add('on')); },
  };
})();

// the tool bar along the bottom: every tool's silhouette, name and price; the ones you can afford light up
const ICON = {
  lights: '<path d="M12 2c2 3 3.4 4.6 3.4 6.6a3.4 3.4 0 0 1-6.8 0C8.6 6.6 10 5 12 2z"/><path d="M3 13h18c-.6 4-4.4 7-9 7s-8.4-3-9-7z"/><rect x="9" y="20" width="6" height="1.6" rx=".8"/>',
  scissors: '<circle cx="6" cy="17.5" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="17.5" r="3.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 15.4L18.2 2.6l1.4 1.1L10 16.6zM16 15.4L5.8 2.6 4.4 3.7 14 16.6z"/>',
  broom: '<rect x="11.1" y="1.5" width="1.8" height="12" rx=".9" transform="rotate(18 12 7.5)"/><path d="M7.2 12.6l6.4 2.1-1.4 8.1c-2.3.2-6.8-1.4-8.7-3.3z"/>',
  toothbrush: '<rect x="2" y="13.2" width="15" height="2.4" rx="1.2" transform="rotate(-28 9.5 14.4)"/><path d="M15.3 6.4l5.6-3 1.2 2.2-5.6 3z"/><path d="M15.6 5.2l-.9-1.6M17.3 4.3l-.9-1.6M19 3.4l-.9-1.6M20.7 2.5l-.9-1.6" stroke="currentColor" stroke-width="1.1"/>',
  bucket: '<path d="M4 8h16l-1.8 13H5.8z"/><path d="M5 8C5 3.6 19 3.6 19 8" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="3" y="7" width="18" height="2" rx="1"/>',
  trident: '<rect x="11.1" y="7" width="1.8" height="16" rx=".9"/><path d="M12 1l1.9 4.2h-3.8z"/><path d="M5 3.2l1.7 3.4H5.6v2.6c0 1.6 1.4 2.6 3.2 2.6h6.4c1.8 0 3.2-1 3.2-2.6V6.6h-1.1L19 3.2l1.7 3.4h-1.1v2.6c0 2.6-2.2 4.2-4.4 4.2H8.8c-2.2 0-4.4-1.6-4.4-4.2V6.6H3.3z"/>',
  rebuild: '<path d="M12 1.5l5.5 7L12 22.5 6.5 8.5z"/><path d="M6.5 8.5h11M12 1.5v21" stroke="rgba(0,0,0,.35)" stroke-width=".8"/>',
};
const TOOLS = [
  { id: 'lights', name: 'Lights', price: 0.10 }, { id: 'scissors', name: 'Scissors', price: 100 }, { id: 'broom', name: 'Broom', price: 250 },
  { id: 'toothbrush', name: 'Toothbrush', price: 1000 }, { id: 'bucket', name: 'Bucket', price: 3000 }, { id: 'rebuild', name: 'Rebuild', price: 10000 },
];
const owned = new Set();
// the bar shows the trident first (always yours), then the tools. You hold one thing at a time;
// Lights and Rebuild aren't held: Lights switches on and off, Rebuild happens once.
const BAR = [{ id: 'trident', name: 'Trident', price: 0 }, ...TOOLS];
const HOLD = new Set(['trident', 'scissors', 'broom', 'toothbrush', 'bucket']);
let held = 'trident';
const has = (id) => id === 'trident' || owned.has(id);
const shop = {
  built: false,
  build() {
    const bar = $('shop'); bar.innerHTML = '';
    for (const tl of BAR) {
      const b = document.createElement('button'); b.className = 'slot'; b.dataset.id = tl.id;
      b.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor">${ICON[tl.id]}</svg><span class="nm">${tl.name}</span><span class="pr">${fmt$(tl.price)}</span>`;
      b.addEventListener('click', () => this.click(tl));
      bar.appendChild(b);
    }
    this.built = true; this.refresh();
  },
  show() { if (!this.built) this.build(); catcher.showCounter(); const bar = $('shop'); bar.hidden = false; requestAnimationFrame(() => bar.classList.add('on')); },
  refresh() {
    if (!this.built) return;
    $('shop').style.setProperty('--s', T.shopSize);
    if (!has(held)) held = 'trident';
    for (const el of $('shop').children) {
      const tl = BAR.find((x) => x.id === el.dataset.id), own = has(tl.id);
      el.classList.toggle('own', own); el.classList.toggle('can', !own && money + 1e-9 >= tl.price);
      el.classList.toggle('held', own && held === tl.id);
      el.classList.toggle('off', tl.id === 'lights' && own && !unlock.on);
      el.querySelector('.pr').textContent = !own ? fmt$(tl.price)
        : tl.id === 'lights' ? (unlock.on ? 'ON' : 'OFF')
        : HOLD.has(tl.id) ? (held === tl.id ? 'IN HAND' : 'OWNED') : 'OWNED';
    }
  },
  click(tl) {
    if (!has(tl.id)) return this.buy(tl);
    if (tl.id === 'lights') { unlock.toggle(); audio.tick(T.caSound); }
    else if (HOLD.has(tl.id) && held !== tl.id) { held = tl.id; audio.tick(T.caSound * 0.6); }
    this.refresh();
  },
  buy(tl) {
    if (owned.has(tl.id) || money + 1e-9 < tl.price) return;
    catcher.spend(tl.price); owned.add(tl.id); audio.tick(T.caSound); this.refresh();
    if (tl.id === 'lights') unlock.lights();
    if (HOLD.has(tl.id)) { held = tl.id; this.refresh(); }   // a new tool goes straight into your hand
    if (tl.id === 'scissors') shears.arrive();
    if (tl.id === 'broom') broom.arrive();
  },
};

// "Lights": the guardians' lamps catch one by one, nearest first, then the room comes up to its restored look
const unlock = {
  t0: -1, n: 6, lit: 0, offAt: -1,
  lights() { this.t0 = time; this.lit = 0; this.offAt = -1; this.n = fx.lamps ? fx.lamps.length : 6; },
  get on() { return owned.has('lights') && this.offAt < 0; },
  // 0 = as lit as the unlock got, 1 = switched fully off (everything eases back to the dark room)
  dim() { return this.offAt >= 0 ? clamp((time - this.offAt) / Math.max(T.unOffTime, 0.05), 0, 1) : 0; },
  toggle() {
    if (this.offAt < 0) { this.offAt = time; return; }
    // back on: the lamps catch again one by one and the wave sweeps out, same as the first time
    done = false; doneAt = -1; U.uWave.value = -10; this.lights();
  },
  lampK(rank) {
    if (this.t0 < 0) return { on: 0, flare: 0 };
    const ti = time - (this.t0 + rank * T.unLampDelay);
    if (ti < 0) return { on: 0, flare: 0 };
    const k = 1 - this.dim();
    return { on: clamp(ti / 0.25, 0, 1) * k, flare: Math.exp(-ti * 5) * clamp(ti / 0.05, 0, 1) * k };
  },
  update() {
    if (this.t0 < 0 || this.offAt >= 0) return;
    // a soft whoomp as each lamp catches
    while (this.lit < this.n && time >= this.t0 + this.lit * T.unLampDelay) { audio.ignite(T.caSound); this.lit++; }
    const waveAt = this.t0 + (this.n - 1) * T.unLampDelay + T.unWaveDelay;
    if (!done && time >= waveAt) { done = true; doneAt = time; audio.chime(); }
  },
  reset() { this.t0 = -1; this.lit = 0; this.offAt = -1; done = false; doneAt = -1; U.uWave.value = -10; },
};

// a click with the scissors: one snip (with a short wait between, it's a cheap pair)
const snipper = {
  next: 0,
  click() {
    if (!shears.obj.visible || time < this.next) return;
    this.next = time + T.scCool;
    shears.snip();
    const hit = snipRet.vineAt(mouse);
    const n = hit ? vines.snip(hit, T.scCutR) : 0;
    audio.snip(n > 0, T.scSound);
    for (const c of vines.cuts) {
      leafFall.emit(c.p, c.ox, c.oz, Math.round(T.scLeaves * (0.6 + Math.random() * 0.8)));
      if (T.scPuff > 0) {
        puffs.emit(c.p, _v.set(c.ox, 0.1, c.oz), Math.round(5 * T.scPuff));
        bubbles.emit(c.p, 0.06, Math.round(3 * T.scPuff), 0.15);
      }
    }
  },
};

// the scissors crosshair: two blades crossing right at the cursor, opening wider over a vine
const snipRet = {
  k: 0, over: null,
  // what's under the cursor, and whether it's a vine still growing (the seagrass never counts)
  vineAt(m) {
    raycaster.setFromCamera(m, camera);
    const hit = solidHit(raycaster);
    return hit && vines.strandOf(hit) >= 0 ? hit : null;
  },
  update() {
    const can = overCanvas && started && !opening.active && held === 'scissors' && shears.obj.visible;
    const el = $('snipret'); el.hidden = !can;
    if (!can) { shears.aimOpen = 0; return false; }
    this.over = mouse.x > 5 ? null : this.vineAt(mouse);
    this.k = lerp(this.k, this.over ? 1 : 0, 0.2);
    shears.aimOpen = this.k;
    const x = (mouse.x * 0.5 + 0.5) * innerWidth, y = (-mouse.y * 0.5 + 0.5) * innerHeight;
    const a = 14 + this.k * 12;
    el.querySelector('.a').setAttribute('transform', `rotate(${-a})`); el.querySelector('.b').setAttribute('transform', `rotate(${a}) scale(1 -1)`);
    const col = this.over ? T.scRtVine : T.scRtCol;
    el.style.transform = `translate(${x}px, ${y}px) scale(${T.scRtSize / 18})`;
    el.style.color = col; el.style.filter = `drop-shadow(0 0 ${2 + this.k * 7}px ${col})`;
    return true;
  },
};

// sweeping: hold the click and keep the broom moving. Only movement sweeps (standing still does nothing),
// and each pass takes off a little, so a patch needs a few strokes back and forth.
const sweeper = {
  on: false, has: false, last: new THREE.Vector3(), speed: 0, dir: new THREE.Vector3(), stroke: 0, cloudAcc: 0, col: new THREE.Color(),
  start() { if (broom.obj.visible) { this.on = true; this.has = false; } },
  stop() { this.on = false; this.has = false; },
  update(dt) {
    U.uSweepDepth.value = T.bmDepth; U.uSweepLight.value = T.bmLighten;
    const h = sweepRet.hit;
    let moved = 0;
    if (this.on && h && held === 'broom') {
      const p = h.point, R = T.bmRadius;
      if (this.has) {
        const d = this.last.distanceTo(p);
        if (d > 0.001 && d < 3) {
          moved = d; this.dir.subVectors(p, this.last).setY(0).normalize();
          const steps = Math.min(16, Math.ceil(d / (R * 0.3)));
          const str = 0.03 * T.bmSpeed * Math.min(1, d / (steps * R * 0.3));
          for (let i = 1; i <= steps; i++) sweepStamp(_s.copy(this.last).lerp(p, i / steps), R, str);
          // the sand the bristles throw up: pushed ahead of the stroke, low, then settling back down
          this.cloudAcc += d * 6 * T.bmCloud;
          if (T.bmCloud > 0 && this.cloudAcc >= 1) {
            const n = Math.min(12, Math.floor(this.cloudAcc)); this.cloudAcc -= n;
            this.col.set(T.bmCloudCol);
            puffs.emit(_s.copy(p).addScaledVector(this.dir, R * 0.5).setY(p.y + 0.05), _v.copy(this.dir).multiplyScalar(0.6).setY(0.35), n,
              { col: this.col, a: T.bmCloudA, sink: T.bmSettle, spread: R * 0.8 });
          }
        }
      }
      this.last.copy(p); this.has = true;
    } else this.has = false;
    // how fast the broom is going (for the sound and the swing), and which way across the screen
    this.speed = lerp(this.speed, dt > 0 ? moved / dt : 0, 0.25);
    const sx = moved > 0 ? Math.sign(this.dir.dot(_s.set(1, 0, 0).applyQuaternion(camera.quaternion))) : 0;   // +1 = stroking right on screen
    this.stroke = lerp(this.stroke, sx * clamp(this.speed / 2, 0, 1), 1 - Math.exp(-dt * 12));
    audio.sweep(this.on && this.speed > 0.05, this.speed, T.bmSound);
  },
};

// The toothbrush zoom test: the camera glides from the fixed view to a close look at one wall, and back.
// It's here to see whether the baked room holds up from a new angle (holes where the bake dropped faces the
// main camera couldn't see, soft texture up close) before the toothbrush is built around it.
const zoom = {
  on: false, k: 0, e: 0, cam: new THREE.Vector3(), look: new THREE.Vector3(), holes: false,
  toggle(v = !this.on) { this.on = v; },
  update(dt) {
    this.cam.set(T.zmCamX, T.zmCamY, T.zmCamZ); this.look.set(T.zmLookX, T.zmLookY, T.zmLookZ);
    this.k = clamp(this.k + (this.on ? 1 : -1) * dt / Math.max(T.zmTime, 0.05), 0, 1);
    this.e = this.k * this.k * (3 - 2 * this.k);      // eased in and out
    // see-through spots show up hot pink, so anything missing is easy to spot
    scene.background = this.holes && this.e > 0 ? HOT_PINK : scene.fog.color;
  },
};
const HOT_PINK = new THREE.Color(1, 0, 0.6);

// toothbrush film test: hold the click and rub a wall or pillar to scrub the film off (it paints the walls'/stone's
// own masks). A white ring shows where it'll scrub. The real toothbrush (in your hand, CLEAN outlines) comes later.
const scrubber = {
  on: false, has: false, last: new THREE.Vector3(), speed: 0,
  start() { this.on = true; this.has = false; },
  stop() { this.on = false; this.has = false; },
  update(dt) {
    // the film's look
    U.uFilmAmt.value = T.tbFilm ? T.tbAmt : 0; U.uFilmTint.value.set(T.tbTint); U.uFilmPatch.value = T.tbPatch;
    U.uFilmStreak.value = T.tbStreak; U.uFilmLow.value = T.tbLow; U.uFilmScale.value = T.tbScale;
    U.uFilmUnder.value = T.tbUnder; U.uUnderLift.value = T.tbUnderLift; U.uConcCol.value.set(T.tbConcCol); U.uConcLift.value = T.tbConcLift; U.uConcPores.value = T.tbConcPores;
    U.uFilmCover.value = T.tbCover; U.uFilmA.value.set(T.tbSlimeA); U.uFilmB.value.set(T.tbSlimeB); U.uFilmSpots.value = T.tbSpots;
    U.uFilmSheen.value = T.tbSheen; U.uFilmLift.value = T.tbLift; U.uFilmBlur.value = T.tbBlur;
    if (T.tbLeftOnly) { U.uFilmMin.value.set(-12, -5, -13); U.uFilmMax.value.set(-6.2, 20, 9); }   // the left wall and its alcoves
    else { U.uFilmMin.value.set(-99, -99, -99); U.uFilmMax.value.set(99, 99, 99); }
    let moved = 0;
    const can = held === 'toothbrush' && started && !opening.active && overCanvas && mouse.x < 5;
    if (can) {
      raycaster.setFromCamera(mouse, camera);
      const h = solidHit(raycaster), key = h && (h.object.parent && h.object.parent.name || h.object.name);
      if (h && (key === 'walls' || key === 'stone')) {
        const n = _v.copy(h.face.normal).transformDirection(h.object.matrixWorld); if (n.dot(raycaster.ray.direction) > 0) n.negate();
        ring.visible = true; ring.position.copy(h.point).addScaledVector(n, 0.02); ring.lookAt(_s.copy(h.point).add(n)); ring.scale.setScalar(T.tbRadius);
        ring.material.color.set('#ffffff'); ring.material.opacity = this.on ? 0.55 : 0.3;
        if (this.on) {
          const p = h.point, R = T.tbRadius;
          if (this.has) {
            const d = this.last.distanceTo(p);
            if (d > 0.001 && d < 3) {
              moved = d;
              const steps = Math.min(16, Math.ceil(d / (R * 0.3)));
              const str = 0.12 * T.tbSpeed * Math.min(1, d / (steps * R * 0.3));
              for (let i = 1; i <= steps; i++) stamp(_s.copy(this.last).lerp(p, i / steps), R, str, ['walls', 'stone']);
            }
          }
          this.last.copy(p); this.has = true;
        }
      } else { ring.visible = false; this.has = false; }
    } else this.has = false;
    this.speed = lerp(this.speed, dt > 0 ? moved / dt : 0, 0.25);
    audio.scrub(this.on && can && this.speed > 0.05 && T.tbSound > 0, this.speed * 3 * T.tbSound);
    return can;
  },
};

// the broom's crosshair: a soft circle lying on the floor under the cursor, the size of one sweep
const sweepRet = {
  hit: null,
  // the floor or sand under the cursor (looking through seagrass and anything already cut away)
  floorAt(m) {
    raycaster.setFromCamera(m, camera);
    const f = raycaster.firstHitOnly; raycaster.firstHitOnly = false;
    const hs = raycaster.intersectObjects(surfaces, false); raycaster.firstHitOnly = f;
    for (const h of hs) {
      const key = h.object.parent && h.object.parent.name || h.object.name;
      if (key === 'plants') continue;
      if (key !== 'ground') return null;
      const n = _v.copy(h.face.normal).transformDirection(h.object.matrixWorld);
      return n.y > 0.5 ? h : null;
    }
    return null;
  },
  update() {
    const can = overCanvas && started && !opening.active && held === 'broom' && broom.obj.visible;
    this.hit = can && mouse.x < 5 ? this.floorAt(mouse) : null;
    if (!this.hit) { ring.visible = false; return can; }
    const h = this.hit, n = _v.copy(h.face.normal).transformDirection(h.object.matrixWorld);
    ring.visible = true; ring.position.copy(h.point).addScaledVector(n, 0.02); ring.lookAt(_s.copy(h.point).add(n)); ring.scale.setScalar(T.bmRadius);
    ring.material.color.set(T.bmRtCol); ring.material.opacity = T.bmRtA;
    return can;
  },
};

// the aiming reticle (replaces the cursor while you can throw)
const reticle = {
  update() {
    const can = overCanvas && !trident.busy && (opening.active ? opening.phase === 'wait' : hunt.on && held === 'trident');
    const snip = snipRet.update(), sweep = sweepRet.update(), scrub = scrubber.update(this.dt || 0);
    document.body.classList.toggle('aiming', can || snip || sweep || scrub);
    const el = $('reticle'); el.hidden = !can; if (!can) return;
    const x = (mouse.x * 0.5 + 0.5) * innerWidth, y = (-mouse.y * 0.5 + 0.5) * innerHeight;
    let on = opening.overFish(x, y);
    if (!opening.active) { const r = new THREE.Raycaster(); r.setFromCamera(mouse, camera); on = !!hunt.aimAt(r.ray); }
    this.k = lerp(this.k || 0, on ? 1 : 0, 0.2);
    el.style.transform = `translate(${x}px, ${y}px) scale(${(T.rtSize / 16) * (1 - this.k * 0.28)})`;
    el.style.color = T.rtCol; el.style.filter = `drop-shadow(0 0 ${3 + this.k * 8}px ${T.rtCol})`;
  },
};

const _q2 = new THREE.Vector3(), _d2 = new THREE.Vector3(), _t2 = new THREE.Vector3(), _up2 = new THREE.Vector3(0, 1, 0);
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ============================== input ============================== */
let started = false, painting = false, done = false, doneAt = -1, startAt = 0, time = 0;
const mouse = new THREE.Vector2(9, 9), raycaster = new THREE.Raycaster(); raycaster.firstHitOnly = true;
const last = new THREE.Vector3(), hitP = new THREE.Vector3(), hitN = new THREE.Vector3(), par = new THREE.Vector2();
const prevHover = new THREE.Vector3(); let hasPrevHover = false;
let hasLast = false, hovering = false, speed = 0;
const _s = new THREE.Vector3(), _v = new THREE.Vector3();
let overCanvas = true;
addEventListener('pointermove', (e) => { mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); overCanvas = e.target === canvas; });
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  if (opening.active) { if (opening.phase === 'wait') trident.throwAt(e.clientX, e.clientY); return; }
  if (!started) return;
  if (SCRUB) { painting = true; hasLast = false; } else if (held === 'trident') trident.throwAt(e.clientX, e.clientY);
  else if (held === 'scissors') snipper.click();
  else if (held === 'broom') sweeper.start();
  else if (held === 'toothbrush') scrubber.start();
});
addEventListener('pointerup', () => { painting = false; hasLast = false; sweeper.stop(); scrubber.stop(); });
addEventListener('keydown', (e) => { if (e.code === 'Space' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) { U.uBefore.value = 1; e.preventDefault(); } });
addEventListener('keyup', (e) => { if (e.code === 'Space') U.uBefore.value = 0; });
function playReveal() { rv.revealT0 = time; }   // no blueprint wave any more: the room is just there
$('dive').addEventListener('click', () => {
  audio.init(); $('intro').hidden = true;
  if (rv.revealT0 < 0) playReveal();
  if (Q.has('noopening')) { started = true; startAt = time; toast('Hold click and scrub. Start anywhere.', 4200); }
  else opening.start();
});
// P = test mode: skip the title and the opening fish, own every tool, lights fully on straight away
function testMode() {
  if ($('dive').disabled) return;                       // the room is still loading
  audio.init(); $('intro').hidden = true; $('goal').hidden = true;
  if (rv.revealT0 < 0) playReveal();
  if (opening.fish) { opening.fish.visible = false; opening.shadow.visible = false; }
  opening.go('out'); opening.active = false; document.body.classList.remove('opening'); $('opring').hidden = true;
  if (!started) { started = true; startAt = time; }
  for (const tl of TOOLS) owned.add(tl.id);
  // the lights, already on (no lamp-by-lamp unlock)
  unlock.offAt = -1; unlock.n = fx.lamps ? fx.lamps.length : 6; unlock.lit = unlock.n; unlock.t0 = time - 100;
  done = true; doneAt = time - 100;
  shop.show(); shop.refresh();
  toast('Test mode: everything unlocked.', 2200);
}
addEventListener('keydown', (e) => { if (e.code === 'KeyP' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) testMode(); });
const cmp = $('compare');
const before = (v) => { U.uBefore.value = v ? 1 : 0; $('done').classList.toggle('peek', !!v); };
cmp.addEventListener('pointerdown', () => before(1)); cmp.addEventListener('pointerup', () => before(0)); cmp.addEventListener('pointerleave', () => before(0));
$('stay').addEventListener('click', () => { $('done').hidden = true; });

let toastTimer;
function toast(msg, ms = 2600) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms); }

/* ============================== frame ============================== */
const clock = new THREE.Clock();
let measureT = 0, shown = 0, reflT = 0, reflOnce = false, wtime = 0;
const perf = { acc: 0, n: 0, slow: 0, fps: 0, last: performance.now() };
const MILESTONES = [[0.25, 'The stone remembers its colour.'], [0.5, 'Halfway. The guardians\' lamps are waking.'], [0.75, 'The water is clearing.'], [0.9, 'Almost. Look for the last dark patches.']];
const C1 = new THREE.Color(), C2 = new THREE.Color();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05); time += dt;
  opening.update(dt); hunt.update(dt); trident.update(dt); reticle.dt = dt; reticle.update(); sweeper.update(dt); catcher.update(dt); unlock.update();
  const wdt = dt * opening.ts; wtime += wdt;          // world time: stops during the opening's freeze
  U.uTime.value = wtime; grade.uniforms.uTime.value = time;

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

  applyCam();
  // tiny parallax, frozen while scrubbing so the brush stays put
  if (!painting && !sweeper.on && !scrubber.on) par.lerp(mouse.x > 5 ? par.set(0, 0) : mouse, 1 - Math.exp(-dt * 2));
  camera.position.set(CAM.x + par.x * 0.1, CAM.y + par.y * 0.05, CAM.z);
  zoom.update(dt);
  if (zoom.e > 0) {                     // gliding to (or sitting at) the close-up
    camera.position.lerp(zoom.cam, zoom.e); _s.copy(LOOK).lerp(zoom.look, zoom.e); camera.lookAt(_s);
    const f = lerp(T.camFov, T.zmFov, zoom.e); if (camera.fov !== f) { camera.fov = f; camera.updateProjectionMatrix(); }
  } else camera.lookAt(LOOK);
  camera.position.add(trident.shake);
  shears.update(dt); broom.update(dt); vines.update(); leafFall.update(dt);

  // reveal: blueprint wave on load, a sonar ping every few seconds on the title, then the room fills in
  const rs = T.revealSpeed;
  U.uWire.value = rv.wireT0 >= 0 ? ease((time - rv.wireT0) / (3.4 / rs)) * 36 : -10;
  U.uPing.value = rv.wireT0 >= 0 && !started ? (((time - rv.wireT0) % 5.5) - 1.5) * 9 : -10;
  U.uReveal.value = rv.revealT0 >= 0 ? 37 : -10;      // shown all at once (the old blueprint wave is gone)
  const shownA = clamp((U.uReveal.value + 1) / 18, 0, 1);
  U.uWireA.value = T.wire;

  // brush
  STIR.k *= Math.exp(-dt * 6);
  if (SCRUB && started && !opening.active && surfaces.length) {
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
  puffs.update(dt); bubbles.update(dt); murk.update(wdt, wtime); dust.update(wdt, wtime);

  // progress
  measureT -= dt;
  if (SCRUB && started && surfaces.length && measureT <= 0 && !done) {
    measureT = 0.3; progress = measure();
    const pct = Math.floor(progress * 100);
    $('pct').textContent = pct; $('meter').style.width = pct + '%';
    for (const m of MILESTONES) if (progress >= m[0] && shown < m[0]) { shown = m[0]; toast(m[1], 3600); }
    if (progress >= 0.965) finish();
  }

  // the room comes alive as it's cleaned, and fully when it's done
  const dimK = unlock.dim();   // the lights switched off
  const after = (doneAt >= 0 ? clamp((time - doneAt) / (3.5 / Math.max(T.unWave, 0.1)), 0, 1) : 0) * (1 - dimK);
  const p = done ? 1 - dimK : progress;
  renderer.toneMappingExposure = T.exposure * lerp(1, T.litBright, after);   // brighter as the lights come up, back to 1 when they're off U.uGain.value = T.gain; U.uDetail.value = T.detail; U.uFloorRefl.value = T.floorRefl;
  U.uLit.value = lerp(T.litDirty, T.litClean, Math.max(p * 0.53, after));
  if (doneAt >= 0) U.uWave.value = lerp(lerp(-2, 40, clamp((time - doneAt) / (3.2 / Math.max(T.unWave, 0.1)), 0, 1)), -10, dimK);   // switching off pulls it back to the fire
  const fogK = Math.max(p * 0.7, after);
  scene.fog.color.lerpColors(C1.set(T.fogDirtyCol), C2.set(T.fogCleanCol), fogK);
  scene.fog.density = lerp(T.fogDirty, T.fogClean, fogK);
  U.uMist.value = lerp(T.mistDirty, T.mistClean, fogK); U.uMistH.value = T.mistHeight;
  U.uMistCol.value.lerpColors(C1.set(T.mistDirtyCol), C2.set(T.mistCleanCol), fogK);
  murk.m.uniforms.uA.value = lerp(T.murkDirty, T.murkClean, Math.max(p * 0.7, after));
  const beamK = Math.max(p * 0.38, after);
  dust.m.uniforms.uA.value = T.dust * lerp(0.35, 1.0, beamK) * shownA;
  if (fx.beamMat) {
    const bo = lerp(T.beamDirty, T.beamClean, beamK) * shownA;
    fx.beamMats.forEach((m) => { m.uniforms.uOpacity.value = bo; });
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
      const lit = unlock.lampK(l.userData.rank);
      const on = Math.max(clamp((p - l.userData.at) * 10, 0, 1) * (SCRUB ? 1 : 0), after, lit.on);
      const fl = 1 + T.lampFlicker * (Math.sin(wtime * 8 + l.userData.ph) * 0.6 + Math.sin(time * 19 + l.userData.ph) * 0.4);
      l.material.opacity = on * T.lampGlowA * fl * shownA * (1 + lit.flare * 1.5); l.material.color.set(T.lampCol); l.scale.setScalar(T.lampGlow * (1 + lit.flare * T.unFlare));
      if (i < 8) { U.uLampOn.value[i] = on * fl * shownA; U.uLampP.value[i].set(l.userData.p0.x, l.userData.p0.y + T.lampY, l.userData.p0.z); }
    });
    fx.fishMat.opacity = after;
    for (const f of fx.fish) {
      const u = f.userData, a = wtime * u.w + u.ph;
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
  grade.uniforms.uVig.value = T.vignette + T.opVig * opening.freezeK; grade.uniforms.uGrain.value = T.grain; grade.uniforms.uCA.value = T.aberration;

  if (started) { const s = Math.floor((doneAt >= 0 ? doneAt : time) - startAt); $('clock').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }

  renderer.setRenderTarget(null);
  caust.update(wtime, lerp(0.35, 1.0, Math.max(p, after)));    // dim while buried, full once restored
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
addEventListener('keydown', (e) => { if (e.code === 'Escape') { $('goal').hidden = true; zoom.toggle(false); } });
// zoom test shortcut while tuning: Z glides in and out
if (Q.has('tune')) addEventListener('keydown', (e) => { if (e.code === 'KeyZ' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) zoom.toggle(); });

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
    const act0 = { replay() { opening.start(); } };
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
    const fo = gui.addFolder('Opening');
    fo.add(act0, 'replay').name('▶ Replay opening');
    fo.add(T, 'opDarkTime', 0.5, 10, 0.1).name('wait before the fish (s)');
    fo.add(T, 'opFishSize', 0.3, 3, 0.01).name('fish size'); fo.add(T, 'opFishSun', 0, 10, 0.05).name('fish lit by sun');
    fo.add(T, 'opFishTime', 1, 12, 0.1).name('swim in: how long (s)'); fo.add(T, 'opWave', 0, 2, 0.01).name('path wiggle');
    fo.add(T, 'opTail', 0, 20, 0.1).name('tail speed'); fo.add(T, 'opFishY', 0.5, 6, 0.05).name('swim height (m)');
    fo.add(T, 'opFrom', { 'from the left': 1, 'from the right': -1 }).name('enters');
    fo.add(T, 'opFreezeAt', 0.5, 1, 0.01).name('freeze when it reaches'); fo.add(T, 'opFreeze', 0.05, 3, 0.01).name('freeze: how quick (s)');
    fo.add(T, 'opVig', 0, 1, 0.01).name('freeze: edges darken'); fo.add(T, 'opThoom', 0, 2, 0.01).name('freeze: sound');
    fo.add(T, 'opRingSize', 0.5, 3, 0.01).name('ring size'); fo.add(T, 'opRingW', 0.5, 6, 0.1).name('ring thickness');
    fo.addColor(T, 'opRingCol').name('ring + text colour'); fo.add(T, 'opRingDraw', 0.05, 3, 0.01).name('ring draws in (s)');
    fo.add(T, 'opRingBreath', 0.3, 5, 0.05).name('ring breathing (s)'); fo.add(T, 'opTextSize', 8, 28, 0.5).name('text size');
    fo.add(T, 'opTextGap', 0, 120, 1).name('text below the ring');
    const ft = gui.addFolder('Trident');
    ft.add({ go() { opening.release(); } }, 'go').name('Let the fish go (ends the opening)');
    ft.add(T, 'trSize', 0.4, 2.5, 0.01).name('size'); ft.addColor(T, 'trCol').name('gold colour'); ft.add(T, 'trShine', 0, 1, 0.01).name('shine');
    ft.add(T, 'trSpeed', 4, 60, 0.5).name('throw speed'); ft.add(T, 'trArc', 0, 3, 0.01).name('arc height'); ft.add(T, 'trDrag', 0, 4, 0.01).name('water drag');
    ft.add(T, 'trSpin', 0, 6, 0.05).name('spin'); ft.add(T, 'trBubbles', 0, 4, 0.05).name('bubbles');
    ft.add(T, 'trShake', 0, 2, 0.01).name('impact shake'); ft.add(T, 'trStick', 0, 1.5, 0.01).name('stays stuck (s)');
    ft.add(T, 'trReturn', 0.2, 2.5, 0.01).name('flies back in (s)'); ft.add(T, 'trReturnArc', 0, 3, 0.01).name('flight-back curve');
    ft.add(T, 'trGlow', 0, 4, 0.01).name('glow flying back'); ft.addColor(T, 'trGlowCol').name('glow colour');
    ft.add(T, 'trHandX', -0.8, 0.8, 0.01).name('hand: left/right'); ft.add(T, 'trHandY', -1.2, 0, 0.01).name('hand: height');
    ft.add(T, 'trSound', 0, 2, 0.01).name('sound');
    ft.add(T, 'rtSize', 6, 40, 0.5).name('reticle size'); ft.addColor(T, 'rtCol').name('reticle colour');
    const fsc = gui.addFolder('Scissors');
    fsc.add({ r() { shop.show(); owned.delete('scissors'); catcher.give(TOOLS[1].price); shop.buy(TOOLS[1]); } }, 'r').name('▶ Replay scissors unlock');
    fsc.add({ r() { shears.snip(); } }, 'r').name('▶ Snip once');
    fsc.add(T, 'scSize', 0.1, 1, 0.005).name('size'); fsc.addColor(T, 'scCol').name('bronze colour'); fsc.add(T, 'scShine', 0, 1, 0.01).name('shine');
    fsc.add(T, 'scHandX', -0.8, 0.8, 0.01).name('hand: left/right'); fsc.add(T, 'scHandY', -0.8, 0, 0.01).name('hand: height');
    fsc.add(T, 'scTilt', -1.5, 1.5, 0.01).name('tilt'); fsc.add(T, 'scFollow', 0, 2, 0.01).name('leans toward cursor'); fsc.add(T, 'scBob', 0, 3, 0.01).name('idle bob');
    fsc.add(T, 'scOpen', 0, 0.6, 0.01).name('blades open (rest)');
    fsc.add(T, 'scInTime', 0.3, 3, 0.01).name('unlock flight (s)'); fsc.add(T, 'scSwap', 0.05, 1, 0.01).name('swap in/out (s)');
    fsc.add(T, 'scRtSize', 8, 48, 0.5).name('crosshair size'); fsc.addColor(T, 'scRtCol').name('crosshair colour'); fsc.addColor(T, 'scRtVine').name('crosshair over a vine');
    fsc.add({ r() { vines.regrow(); } }, 'r').name('Grow the vines back');
    fsc.add(T, 'scCutR', 0, 1, 0.01).name('one snip reaches (m)'); fsc.add(T, 'scCool', 0, 1, 0.01).name('wait between snips (s)');
    fsc.add(T, 'scFall', 0, 3, 0.01).name('falls how fast'); fsc.add(T, 'scSway', 0, 4, 0.01).name('sways'); fsc.add(T, 'scDrift', -2, 3, 0.01).name('leans off the wall');
    fsc.add(T, 'scFadeDelay', 0, 5, 0.01).name('fades after (s)'); fsc.add(T, 'scFade', 0.05, 5, 0.01).name('fade takes (s)');
    const fbm = gui.addFolder('Broom');
    fbm.add({ r() { shop.show(); owned.delete('broom'); catcher.give(TOOLS[2].price); shop.buy(TOOLS[2]); } }, 'r').name('▶ Replay broom unlock');
    fbm.add(T, 'bmSize', 0.1, 1.2, 0.005).name('size'); fbm.add(T, 'bmBright', 0.1, 3, 0.01).name('brightness'); fbm.add(T, 'bmTwist', -3.14, 3.14, 0.01).name('turn the head'); fbm.add(T, 'bmFlip').name('flipped end over end');
    fbm.add(T, 'bmHandX', -0.8, 0.9, 0.01).name('hand: left/right'); fbm.add(T, 'bmHandY', -1.2, 0, 0.01).name('hand: height');
    fbm.add(T, 'bmTilt', -1.5, 1.5, 0.01).name('tilt'); fbm.add(T, 'bmFollow', 0, 2, 0.01).name('leans toward cursor'); fbm.add(T, 'bmBob', 0, 3, 0.01).name('idle bob');
    fbm.add(T, 'bmInTime', 0.3, 3, 0.01).name('unlock flight (s)'); fbm.add(T, 'bmSwap', 0.05, 1, 0.01).name('swap in/out (s)');
    fbm.add(T, 'bmSpeed', 0.1, 10, 0.01).name('sweeps how fast'); fbm.add(T, 'bmDepth', 0, 1, 0.01).name('sand goes down (1 = to the floor)');
    fbm.add(T, 'bmLighten', 0, 1, 0.01).name('swept sand lighter'); fbm.add({ r() { clearSweep(); } }, 'r').name('Bring the sand back');
    const fbf = fbm.addFolder('Sweep feel');
    fbf.add(T, 'bmSound', 0, 2, 0.01).name('swish volume'); fbf.add(T, 'bmSwing', 0, 3, 0.01).name('broom swings with strokes');
    fbf.add(T, 'bmCloud', 0, 4, 0.01).name('sand cloud amount'); fbf.addColor(T, 'bmCloudCol').name('sand cloud colour');
    fbf.add(T, 'bmCloudA', 0, 5, 0.01).name('sand cloud strength'); fbf.add(T, 'bmSettle', 0, 3, 0.01).name('settles back down');
    fbm.add(T, 'bmRadius', 0.15, 2, 0.01).name('sweep circle size (m)'); fbm.addColor(T, 'bmRtCol').name('circle colour'); fbm.add(T, 'bmRtA', 0, 1, 0.01).name('circle strength');
    const fsf = fsc.addFolder('Snip feel');
    fsf.add(T, 'scSound', 0, 1.5, 0.01).name('snip volume'); fsf.add({ r() { audio.snip(true, T.scSound); } }, 'r').name('▶ Hear a snip');
    fsf.add(T, 'scLeaves', 0, 15, 1).name('leaves per cut'); fsf.add(T, 'scLeafSize', 0.03, 0.4, 0.005).name('leaf size');
    fsf.add(T, 'scLeafSink', 0.1, 4, 0.01).name('leaves sink speed'); fsf.add(T, 'scFlutter', 0, 3, 0.01).name('flutter');
    fsf.add(T, 'scLeafLife', 1, 15, 0.1).name('leaves last (s)'); fsf.add(T, 'scPuff', 0, 4, 0.01).name('silt puff');
    const fca = gui.addFolder('Catch');
    fca.add(T, 'catchStyle', { 'pinned on the trident': 'pinned', 'bursts into a coin': 'coin', 'dissolves into bubbles': 'bubbles' }).name('style');
    fca.add(T, 'caFlash', 0, 3, 0.01).name('hit flash'); fca.add(T, 'caWriggle', 0, 3, 0.01).name('wriggle (pinned)');
    fca.add(T, 'caCoinSize', 0.2, 3, 0.01).name('coin size'); fca.add(T, 'caCoinTime', 0.1, 2, 0.01).name('coin spins for (s)');
    fca.add(T, 'caPopSize', 10, 48, 0.5).name('+$ text size'); fca.add(T, 'caFly', 0.2, 2.5, 0.01).name('+$ flies up in (s)');
    fca.add(T, 'caMoneySize', 12, 48, 0.5).name('counter size'); fca.add(T, 'caSound', 0, 2, 0.01).name('sound');
    fca.add({ r() { catcher.resetMoney(); } }, 'r').name('Reset money to $0');
    fca.add({ r() { opening.start(); } }, 'r').name('▶ Replay opening');
    const fh = gui.addFolder('Hunting');
    fh.add({ r() { hunt.spawn(); } }, 'r').name('Spawn a fish now');
    fh.add({ r() { FISH_TIERS.forEach((ft, i) => setTimeout(() => hunt.spawn(false, i), i * 350)); } }, 'r').name('Spawn one of every fish (testing)'); fh.add({ r() { hunt.clear(); } }, 'r').name('Clear all fish');
    fh.add(T, 'huEvery', 0.5, 15, 0.1).name('a fish every ~ (s)'); fh.add(T, 'huMax', 1, 8, 1).name('most at once');
    fh.add(T, 'huSpeed', 0.3, 5, 0.01).name('swim speed'); fh.add(T, 'huWary', 0, 6, 0.01).name('bolts if a miss lands within (m)'); fh.add(T, 'huBolt', 2, 20, 0.1).name('bolt speed');
    fh.add(T, 'huNew', 0, 1, 0.01).name('share of newest fish');
    fh.add(T, 'huPitch', 0, 89, 1).name('max nose up/down (deg)'); fh.add(T, 'huTurn', 0.5, 20, 0.1).name('turn smoothness (lower = lazier)');
    const fpz = fh.addFolder('Pausing');
    fpz.add(T, 'huPause', 0, 1, 0.01).name('chance a fish stops'); fpz.add(T, 'huPauseTime', 0.3, 10, 0.1).name('stops for about (s)');
    fpz.add(T, 'huLook', 0, 1.5, 0.01).name('looks around'); fpz.add(T, 'huNibble', 0, 1, 0.01).name('pecks at stone (chance)');
    const fwh = fh.addFolder('Where fish come from (how often)');
    fwh.add(T, 'huSides', 0, 3, 0.01).name('left / right'); fwh.add(T, 'huBack', 0, 3, 0.01).name('the dark at the back');
    fwh.add(T, 'huAbove', 0, 3, 0.01).name('down a sunbeam'); fwh.add(T, 'huFront', 0, 3, 0.01).name('past the camera');
    fwh.add(T, 'huPillar', 0, 3, 0.01).name('out from behind a pillar or wall');
    fwh.add(T, 'huClear', 0.1, 1.5, 0.01).name('gap kept from stone (m)').onFinishChange(() => hunt.buildMap());
    fh.add(T, 'huHitR', 0.1, 1.2, 0.01).name('hit radius (forgiveness)'); fh.add(T, 'huAim', 0.1, 2, 0.01).name('aim help radius');
    fh.add(T, 'trCooldown', 0, 2, 0.01).name('trident cooldown (s)');
    const flt = fh.addFolder('Fish light');
    flt.add(T, 'fishAmbDark', 0, 0.5, 0.005).name('ambient (lights off)'); flt.add(T, 'fishAmbLit', 0, 0.8, 0.005).name('ambient (lights on)');
    flt.add(T, 'fishBeam', 0, 3, 0.01).name('sunbeam strength'); flt.add(T, 'fishBeamEdge', 0.05, 3, 0.01).name('sunbeam edge softness');
    flt.add(T, 'fishLamp', 0, 10, 0.05).name('lamp glow on fish'); flt.add(T, 'fishCaust', 0, 4, 0.01).name('caustics on fish');
    flt.add(T, 'fishShadow', 0, 1, 0.01).name('shadow on the sand');
    fh.add(T, 'fishShine', 0, 2, 0.01).name('fish shine');
    for (const ft of FISH_TIERS) {
      if (ft.stage < 2 || ft.gold) continue;
      const tool = TOOLS[ft.stage - 1].name, ff = fh.addFolder(`Stage ${ft.stage + 1} · ${ft.name} (${tool})`); ff.close();
      ff.add(T, `fs_${ft.kind}_size`, 0.3, 3, 0.01).name('size');
      ff.add(T, `fs_${ft.kind}_min`, 1, 5000, 1).name('pays $ (min)'); ff.add(T, `fs_${ft.kind}_max`, 1, 5000, 1).name('pays $ (max)');
      ff.addColor(T, `fs_${ft.kind}_tint`).name('tint (white = as scanned)');
    }
    const fg = fh.addFolder('Golden fish (rare)');
    fg.add({ r() { hunt.spawn(true); } }, 'r').name('Spawn a golden fish now');
    fg.add(T, 'goldKind', { 'Luna lionfish': 'lionfish', 'Neptune grouper': 'grouper', 'Knobsnout parrotfish': 'parrotfish' }).name('which fish');
    fg.add(T, 'huGoldOdds', 10, 5000, 1).name('one in every … fish'); fg.add(T, 'huGoldPay', 1, 10000, 1).name('pays $');
    fg.add(T, 'huGoldSize', 0.3, 3, 0.01).name('size'); fg.add(T, 'goldShine', 0, 3, 0.01).name('gold shine');
    const f0 = fh.addFolder('Stage 1 · Sardine (dark room)');
    f0.add(T, 'hu0Size', 0.3, 3, 0.01).name('size'); f0.add(T, 'hu0Pay', 0.01, 5, 0.01).name('pays $');
    f0.addColor(T, 'hu0Tint').name('tint (white = as scanned)');
    const f1 = fh.addFolder('Stage 2 · Jack mackerel (Lights)');
    f1.add(T, 'hu1Size', 0.3, 3, 0.01).name('size'); f1.add(T, 'hu1PayMin', 1, 100, 0.5).name('pays $ (min)'); f1.add(T, 'hu1PayMax', 1, 100, 0.5).name('pays $ (max)');
    f1.addColor(T, 'hu1Tint').name('tint (white = as scanned)');
    const fzm = gui.addFolder('Toothbrush zoom test');
    fzm.add({ r() { zoom.toggle(); } }, 'r').name('▶ Zoom in / out (Z, Esc = out)');
    fzm.add(zoom, 'holes').name('show holes in pink');
    fzm.add(T, 'zmCamX', -6.4, 6.4, 0.01).name('camera: left/right'); fzm.add(T, 'zmCamY', 0.9, 8, 0.01).name('camera: height');
    fzm.add(T, 'zmCamZ', -11, 14, 0.01).name('camera: back/forward (bigger = nearer you)');
    fzm.add(T, 'zmLookX', -8, 8, 0.01).name('looks at: left/right'); fzm.add(T, 'zmLookY', 0, 9, 0.01).name('looks at: height');
    fzm.add(T, 'zmLookZ', -12, 14, 0.01).name('looks at: back/forward');
    fzm.add(T, 'zmFov', 20, 90, 0.1).name('field of view'); fzm.add(T, 'zmTime', 0.2, 4, 0.01).name('glide takes (s)');
    const ftf = gui.addFolder('Toothbrush film test');
    ftf.add({ r() { shop.show(); if (!owned.has('toothbrush')) { catcher.give(TOOLS[3].price); shop.buy(TOOLS[3]); } held = 'toothbrush'; shop.refresh(); } }, 'r').name('Hold the toothbrush');
    ftf.add(T, 'tbFilm').name('film on'); ftf.add(T, 'tbLeftOnly').name('only the left wall');
    ftf.add(T, 'tbAmt', 0, 1, 0.01).name('how thick'); ftf.addColor(T, 'tbTint').name('tint colour (when not covering)');
    ftf.add(T, 'tbUnder', 0, 1, 0.01).name('grey concrete underneath (0 = the baked wall)'); ftf.addColor(T, 'tbConcCol').name('concrete colour');
    ftf.add(T, 'tbUnderLift', 0.1, 6, 0.01).name('baked concrete brightness');
    ftf.add(T, 'tbConcLift', 0.2, 8, 0.01).name('concrete brightness (old fake)'); ftf.add(T, 'tbConcPores', 0, 2, 0.01).name('concrete pores');
    ftf.add(T, 'tbCover', 0, 1, 0.01).name('covers the wall (0 = tint only)');
    ftf.addColor(T, 'tbSlimeA').name('slime colour, dark'); ftf.addColor(T, 'tbSlimeB').name('slime colour, light');
    ftf.add(T, 'tbSpots', 0, 1, 0.01).name('specks'); ftf.add(T, 'tbSheen', 0, 2, 0.01).name('wet sheen');
    ftf.add(T, 'tbLift', 0.2, 6, 0.01).name('slime brightness'); ftf.add(T, 'tbBlur', 0, 8, 0.1).name('hides the wall pattern');
    ftf.add(T, 'tbPatch', 0, 1, 0.01).name('patchy'); ftf.add(T, 'tbStreak', 0, 1, 0.01).name('streaks running down');
    ftf.add(T, 'tbLow', 0, 1, 0.01).name('thicker near the floor'); ftf.add(T, 'tbScale', 0.2, 4, 0.01).name('pattern size (bigger = finer)');
    ftf.add(T, 'tbRadius', 0.05, 1.5, 0.01).name('brush size (m)'); ftf.add(T, 'tbSpeed', 0.1, 10, 0.01).name('scrubs how fast');
    ftf.add(T, 'tbSound', 0, 2, 0.01).name('scrub sound');
    ftf.add({ r() { clearMasks(); } }, 'r').name('Make it dirty again');

    const fcm = gui.addFolder('Camera');
    fcm.add(T, 'camY', 0.8, 4, 0.01).name('eye height (m)'); fcm.add(T, 'camZ', 8, 16, 0.01).name('back / forward (bigger = further back)');
    fcm.add(T, 'camLook', 0, 7, 0.01).name('look height (tilt)'); fcm.add(T, 'camFov', 25, 75, 0.1).name('field of view');
    const fsu = gui.addFolder('Shop & unlock');
    fsu.add(T, 'unLampDelay', 0.05, 2, 0.01).name('lamps catch every (s)'); fsu.add(T, 'unFlare', 0, 5, 0.01).name('lamp flare');
    fsu.add(T, 'unWaveDelay', 0, 4, 0.01).name('wave starts after (s)'); fsu.add(T, 'unWave', 0.2, 3, 0.01).name('wave speed');
    fsu.add(T, 'unOffTime', 0.05, 5, 0.01).name('lights fade out (s)'); fsu.add(T, 'litBright', 0.3, 6, 0.01).name('room brightness, lights on');
    fsu.add(T, 'shopSize', 0.5, 2, 0.01).name('tool bar size').onChange(() => shop.refresh());
    fsu.add({ r() { unlock.reset(); owned.delete('lights'); unlock.lights(); owned.add('lights'); shop.refresh(); } }, 'r').name('▶ Replay lights unlock');
    fsu.add({ r() { unlock.reset(); owned.clear(); shop.refresh(); } }, 'r').name('Turn the lights back off');
    fsu.add({ r() { catcher.give(100); shop.show(); } }, 'r').name('Give me $100 (testing)');
    fsu.add({ r() { catcher.give(10000); shop.show(); } }, 'r').name('Give me $10,000 (testing)');
    fsu.add({ r() { const t = TOOLS.find((x) => !owned.has(x.id)); if (!t) return; shop.show(); catcher.give(t.price); shop.buy(t); } }, 'r').name('Unlock the next stage free (testing)');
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
      replay() { opening.start(); },
      finish() { finish(); },
      rebury() { rebury(); },
    };
    gui.add(act, 'copy').name('📋 Copy values');
    gui.add(act, 'replay').name('▶ Replay opening');
    gui.add(act, 'finish').name('Finish the room');
    gui.add(act, 'rebury').name('Bury it again');
    gui.add(act, 'reset').name('Reset to defaults');
  }).catch((e) => console.warn('tune panel failed to load', e));
}
