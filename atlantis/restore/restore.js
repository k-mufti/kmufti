// Atlantis: Restore — scrub a drowned shrine back to life.
// Every surface carries two Cycles bakes of the same room: buried (silt, slime, crust) and restored.
// The brush paints a mask in each surface's lightmap space (with a world-space brush, so it crosses
// UV seams), and the shader blends buried -> restored through it.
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
const Q = new URLSearchParams(location.search);
const BASE = '../baked/restore/';

/* ============================== renderer ============================== */
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const PR = Math.min(devicePixelRatio, 1.5);
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.AgXToneMapping;           // graded like the Blender render
renderer.toneMappingExposure = +(Q.get('exp') || 0.95);
renderer.autoClear = false;                             // every pass clears for itself

const scene = new THREE.Scene();
const FOG_DIRTY = new THREE.Color('#08130f'), FOG_CLEAN = new THREE.Color('#0a2422');
scene.fog = new THREE.FogExp2(FOG_DIRTY.clone(), 0.06);
scene.background = scene.fog.color;

const camera = new THREE.PerspectiveCamera(43, innerWidth / innerHeight, 0.05, 120);
const CAM = new THREE.Vector3(0.15, 2.15, 13.0), LOOK = new THREE.Vector3(0.3, 3.25, -4.0);
camera.position.copy(CAM); camera.lookAt(LOOK);

/* ============================== shared uniforms ============================== */
const U = {
  uTime: { value: 0 }, uGain: { value: +(Q.get('gain') || 1.6) }, uLit: { value: 0.6 },
  uWave: { value: -10 }, uFire: { value: new THREE.Vector3() }, uBefore: { value: 0 }, uProbe: { value: 0 },
  tRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uFloor: { value: 0.84 }, uPuddle: { value: 1 },
};
const BLACK = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); BLACK.needsUpdate = true;
U.tRefl.value = BLACK;

const NOISE_GLSL = /* glsl */`
  float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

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
  uniform float uSC, uSD, uGain, uLit, uWave, uBefore, uProbe, uTime, uFloor, uPuddle, uMaskPx;
  uniform vec3 uFire; uniform mat4 uReflMat;
  varying vec2 vLm; varying vec2 vTile; varying vec3 vW; varying vec3 vN;
  ${NOISE_GLSL}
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
    float wave = 1.0 - smoothstep(uWave - 1.6, uWave, distance(vW, uFire) + grain * 0.8);   // the final restoration wave
    k = max(k, wave) * (1.0 - uBefore);
    if (uProbe > 0.5) { gl_FragColor = vec4(k, 1.0, 0.0, 1.0); return; }
    vec3 c = texture2D(tClean, vLm).rgb * uSC;
    vec3 d = texture2D(tDirty, vLm).rgb * uSD;
  #ifdef DETAIL
    vec3 dt = texture2D(tDetail, vTile).rgb * 2.0;
    c *= dt; d *= mix(vec3(1.0), dt, 0.45);
  #endif
    float rim = smoothstep(0.0, 0.45, k) * smoothstep(1.0, 0.55, k);    // freshly scrubbed edge glistens
    vec3 col = mix(d, c, k) * (1.0 + rim * 0.3);
  #ifdef PUDDLES
    if (vN.y > 0.9 && abs(vW.y - uFloor) < 0.03 && uPuddle > 0.0) {
      vec4 rp = uReflMat * vec4(vW, 1.0);
      vec2 rip = (vec2(n3(vec3(vW.xz * 4.0, uTime * 0.35)), n3(vec3(vW.xz * 4.0 + 9.0, uTime * 0.3))) - 0.5) * 0.025;
      vec3 refl = texture2D(tRefl, rp.xy / rp.w + rip).rgb;
      float pd = smoothstep(0.47, 0.56, n3(vec3(vW.xz * 0.42, 1.3)) * 0.7 + n3(vec3(vW.xz * 1.6, 4.1)) * 0.3);
      vec3 V = normalize(cameraPosition - vW);
      float fr = 0.04 + 0.96 * pow(1.0 - max(V.y, 0.0), 5.0);
      float wet = k * uPuddle;
      col = mix(col, col * 0.35 + refl * (0.3 + 0.7 * fr) / max(uGain * uLit, 1e-3), pd * wet);
      col += refl * fr * 0.1 * wet * (1.0 - pd) / max(uGain * uLit, 1e-3);   // a thin wet sheen everywhere else
    }
  #endif
    gl_FragColor = vec4(col * uGain * uLit, 1.0);
    #include <fog_fragment>
  }`;

function surfaceMat({ clean, dirty, mask, detail, sc, sd, lm0, puddles }) {
  const m = new THREE.ShaderMaterial({
    defines: { ...(lm0 ? { LM_UV0: '' } : {}), ...(detail ? { DETAIL: '' } : {}), ...(puddles ? { PUDDLES: '' } : {}) },
    uniforms: {
      tClean: { value: clean }, tDirty: { value: dirty }, tMask: { value: mask }, tDetail: { value: detail || BLACK },
      uSC: { value: sc }, uSD: { value: sd }, uMaskPx: { value: 1 / MASK },
      uGain: U.uGain, uLit: U.uLit, uWave: U.uWave, uFire: U.uFire, uBefore: U.uBefore, uProbe: U.uProbe, uTime: U.uTime,
      tRefl: U.tRefl, uReflMat: U.uReflMat, uFloor: U.uFloor, uPuddle: U.uPuddle,
      fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 1000 }, fogDensity: { value: 0.03 },
    },
    vertexShader: SURF_VS, fragmentShader: SURF_FS, fog: true,
  });
  if (lm0) m.side = THREE.DoubleSide;
  return m;
}

/* ============================== the brush: paint into lightmap space ============================== */
const MASK = +(Q.get('mask') || 2048);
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
const groups = [];     // { key, rt, paintScene, box, meshes }
function stamp(p, r, str) {
  PAINT.uP.value.copy(p); PAINT.uR.value = r; PAINT.uStr.value = str;
  for (const g of groups) {
    if (g.box.distanceToPoint(p) > r) continue;
    renderer.setRenderTarget(g.rt); renderer.render(g.paintScene, paintCam);
  }
  renderer.setRenderTarget(null);
}

/* ============================== loading ============================== */
const manager = new THREE.LoadingManager();
const LOAD = { done: 0, total: 1 };
manager.onProgress = (_u, done, total) => { LOAD.done = done; LOAD.total = total; $('loadpct').textContent = Math.round((done / total) * 100); };
const texLoader = new THREE.TextureLoader(manager);
const tex = (file, srgb, repeat) => {
  const t = texLoader.load(BASE + file);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
const surfaces = [];   // meshes you can scrub
const fx = {};
let man = null;

const ready = (async () => {
  man = await fetch(BASE + 'hall.json', { cache: 'no-cache' }).then((r) => r.json());
  const v = '?v=' + man.version;
  const draco = new DRACOLoader().setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  const gltf = await new GLTFLoader(manager).setDRACOLoader(draco).loadAsync(BASE + 'hall.glb' + v);
  const sc = man.scene;
  CAM.fromArray(sc.cam); LOOK.fromArray(sc.look); camera.fov = sc.fov; camera.updateProjectionMatrix();
  camera.position.copy(CAM); camera.lookAt(LOOK);
  U.uFire.value.fromArray(sc.fire); U.uFloor.value = sc.floor;
  const details = {};
  const detail = (name) => {
    const d = man.detail && man.detail[name]; if (!d) return null;
    return (details[name] ||= tex(d.file + v, false, true));
  };
  const byKey = {};
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const key = man.groups[o.name] ? o.name : o.parent && o.parent.name;
    const gm = man.groups[key]; if (!gm || !gm.dirty) return;
    if (!byKey[key]) {
      const rt = new THREE.WebGLRenderTarget(MASK, MASK, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      byKey[key] = { key, rt, paintScene: new THREE.Scene(), box: new THREE.Box3(), meshes: [],
        clean: tex(gm.file + v, true), dirty: tex(gm.dirty.file + v, true), sc: gm.scale, sd: gm.dirty.scale };
      groups.push(byKey[key]);
    }
    const g = byKey[key];
    const lm0 = !o.geometry.attributes.uv1;
    const det = lm0 ? null : detail(String(o.material && o.material.name || '').replace(/^D_/, ''));
    o.material = surfaceMat({ clean: g.clean, dirty: g.dirty, mask: g.rt.texture, detail: det, sc: g.sc, sd: g.sd, lm0, puddles: key === 'ground' });
    o.layers.enable(1);
    o.geometry.computeBoundsTree();
    const pm = new THREE.Mesh(o.geometry, paintMat(lm0)); pm.matrixAutoUpdate = false; pm.matrix.copy(o.matrixWorld); pm.matrixWorld.copy(o.matrixWorld); pm.frustumCulled = false;
    g.paintScene.add(pm);
    g.box.expandByObject(o); g.meshes.push(o); surfaces.push(o);
  });
  for (const g of groups) { renderer.setRenderTarget(g.rt); renderer.setClearColor(0x000000, 1); renderer.clear(); }
  renderer.setRenderTarget(null);
  scene.add(gltf.scene);
  buildFx(sc);
  if (Q.has('clean')) U.uWave.value = 99;
  await new Promise((res) => { manager.onLoad = res; if (LOAD.done >= LOAD.total && LOAD.done > 0) res(); });
  for (const g of groups) { renderer.initTexture(g.clean); renderer.initTexture(g.dirty); }
})();
ready.then(() => { $('load').textContent = 'READY'; $('dive').disabled = false; }).catch((e) => { console.error(e); $('load').textContent = 'COULD NOT LOAD THE SHRINE'; });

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
function buildFx(sc) {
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
  const sun = new THREE.Vector3(...sc.sun).normalize(), up = new THREE.Vector3(0, 1, 0);
  sc.holes.forEach((h, i) => {
    const from = new THREE.Vector3(h[0], sc.ceiling + 0.4, h[2]);
    const len = (from.y - sc.floor) / -sun.y, to = from.clone().addScaledVector(sun, len);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.95, len, 20, 1, true), beamMat);
    b.position.lerpVectors(from, to, 0.5); b.quaternion.setFromUnitVectors(up, from.clone().sub(to).normalize());
    b.rotateY(i); b.raycast = () => {}; scene.add(b);
  });
  fx.sky = sc.holes.map((h) => { const s = sprite(new THREE.Color(0.55, 0.9, 0.95), 3.2); s.position.set(h[0], sc.ceiling - 0.3, h[2]); return s.material; });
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
  fx.fire = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.35).translate(0, 0.62, 0), fireMat);
  fx.fire.position.fromArray(sc.fire); fx.fire.position.y += 0.08; fx.fire.raycast = () => {}; scene.add(fx.fire);
  fx.fireGlow = sprite(new THREE.Color(1.0, 0.55, 0.2), 2.6); fx.fireGlow.position.set(sc.fire[0], sc.fire[1] + 0.5, sc.fire[2]);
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
  // wet floor: a mirror render of the room, sampled by the floor where it has been cleaned
  const rs = 0.5;
  fx.reflector = new Reflector(new THREE.PlaneGeometry(40, 40), { textureWidth: Math.round(innerWidth * PR * rs), textureHeight: Math.round(innerHeight * PR * rs), clipBias: 0.003 });
  fx.reflector.rotation.x = -Math.PI / 2; fx.reflector.position.y = sc.floor; fx.reflector.updateMatrixWorld(true);
}

// suspended silt: thick while the room is buried, thinning as it's cleaned
const murk = (() => {
  const N = 2600, pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 15; pos[i * 3 + 1] = Math.random() * 7.2; pos[i * 3 + 2] = -8 + Math.random() * 21; seed[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: U.uTime, uA: { value: 1 } },
    vertexShader: `attribute float seed; uniform float uTime; varying float vA;
      void main(){ vec3 p = position; float t = uTime * (0.04 + seed * 0.05);
        p += vec3(sin(t + seed * 40.0) * 0.6, mod(t * 0.6 + seed * 7.0, 7.2) - seed * 7.0 * 0.0, cos(t * 0.8 + seed * 9.0) * 0.6);
        p.y = mod(p.y, 7.2);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = (2.0 + seed * 3.0) * ${PR.toFixed(2)} * 6.0 / -mv.z;
        vA = smoothstep(26.0, 6.0, -mv.z) * (0.4 + 0.6 * seed); }`,
    fragmentShader: `uniform float uA; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA * uA;
        gl_FragColor = vec4(vec3(0.35, 0.45, 0.36) * a * 0.35, 1.0); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.raycast = () => {}; scene.add(p);
  return m;
})();

// silt kicked up by the brush
const puffs = (() => {
  const N = 900, pos = new Float32Array(N * 3), age = new Float32Array(N).fill(9), vel = new Float32Array(N * 3), size = new Float32Array(N);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('age', new THREE.BufferAttribute(age, 1)); g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    vertexShader: `attribute float age; attribute float size; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = size * (1.0 + age * 2.5) * ${PR.toFixed(2)} * 60.0 / -mv.z; vA = smoothstep(2.2, 0.0, age) * smoothstep(0.0, 0.08, age); }`,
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
        vel[i * 3] = n.x * s + (Math.random() - 0.5) * 0.5; vel[i * 3 + 1] = n.y * s + Math.random() * 0.35; vel[i * 3 + 2] = n.z * s + (Math.random() - 0.5) * 0.5;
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

/* ============================== post ============================== */
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth * PR, innerHeight * PR, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.3, 0.55, 0.62);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 0.62 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform float uVig; varying vec2 vUv;
    void main(){
      vec2 uv = vUv + vec2(sin(vUv.y * 30.0 + uTime * 1.3), cos(vUv.x * 24.0 + uTime)) * 0.0007;
      vec2 c = uv - 0.5; float r = length(c); float ca = 0.0006;
      vec3 col = vec3(texture2D(tDiffuse, uv - c * ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv + c * ca).b);
      col = max(col - 0.018, 0.0) * 1.03;                                  // deep blacks
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col += vec3(-0.004, 0.014, 0.024) * (1.0 - smoothstep(0.0, 0.45, l)); // cold teal shadows
      col += vec3(0.03, 0.016, -0.01) * smoothstep(0.45, 1.0, l);           // warm highlights
      col = mix(vec3(l), col, 0.84);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.4);
      col *= mix(1.0, 1.0 - uVig, smoothstep(0.3, 1.0, r));
      float g = fract(sin(dot(uv * vec2(1931.0, 1087.0) + fract(uTime * 7.0) * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
      col += (g - 0.5) * 0.02 * (1.0 - l * 0.6);
      gl_FragColor = vec4(col, 1.0);
    }`,
});
composer.addPass(grade);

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
let hasLast = false, hovering = false, speed = 0;
const _s = new THREE.Vector3();
addEventListener('pointermove', (e) => { mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); });
canvas.addEventListener('pointerdown', (e) => { if (!started || e.button !== 0) return; painting = true; hasLast = false; });
addEventListener('pointerup', () => { painting = false; hasLast = false; });
addEventListener('keydown', (e) => { if (e.code === 'Space') { U.uBefore.value = 1; e.preventDefault(); } });
addEventListener('keyup', (e) => { if (e.code === 'Space') U.uBefore.value = 0; });
$('dive').addEventListener('click', () => {
  audio.init(); $('intro').hidden = true; started = true; startAt = time;
  toast('Hold click and scrub. Start anywhere.', 4200);
});
const cmp = $('compare');
const before = (v) => { U.uBefore.value = v ? 1 : 0; $('done').classList.toggle('peek', !!v); };
cmp.addEventListener('pointerdown', () => before(1)); cmp.addEventListener('pointerup', () => before(0)); cmp.addEventListener('pointerleave', () => before(0));
$('stay').addEventListener('click', () => { $('done').hidden = true; });

let toastTimer;
function toast(msg, ms = 2600) { const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), ms); }

/* ============================== frame ============================== */
const clock = new THREE.Clock();
let measureT = 0, shown = 0;
const MILESTONES = [[0.25, 'The stone remembers its colour.'], [0.5, 'Halfway. Something warm stirs on the altar.'], [0.75, 'The water is clearing.'], [0.9, 'Almost. Look for the last dark patches.']];
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05); time += dt;
  U.uTime.value = time; grade.uniforms.uTime.value = time;

  // tiny parallax, frozen while scrubbing so the brush stays put
  if (!painting) par.lerp(mouse.x > 5 ? par.set(0, 0) : mouse, 1 - Math.exp(-dt * 2));
  camera.position.set(CAM.x + par.x * 0.1, CAM.y + par.y * 0.05, CAM.z);
  camera.lookAt(LOOK);

  // brush
  if (started && surfaces.length) {
    raycaster.setFromCamera(mouse, camera);
    const hit = raycaster.intersectObjects(surfaces, false)[0];
    hovering = !!hit;
    if (hit) {
      hitP.copy(hit.point); hitN.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      if (hitN.dot(raycaster.ray.direction) > 0) hitN.negate();
      const R = clamp(hit.distance * 0.045, 0.25, 1.2);
      ring.visible = true; ring.position.copy(hitP).addScaledVector(hitN, 0.02); ring.lookAt(hitP.clone().add(hitN)); ring.scale.setScalar(R);
      ring.material.opacity = painting ? 0.55 : 0.3;
      if (painting && !done) {
        const dist = hasLast ? last.distanceTo(hitP) : 0;
        speed = lerp(speed, dist / dt, 0.2);
        if (hasLast && dist > 0.001 && dist < 4) {
          const steps = Math.min(16, Math.ceil(dist / (R * 0.3)));
          const str = 0.14 * Math.min(1, dist / (steps * R * 0.3));
          for (let i = 1; i <= steps; i++) stamp(_s.copy(last).lerp(hitP, i / steps), R, str);
        } else stamp(hitP, R, dt * 1.4);
        puffs.emit(hitP, hitN, Math.ceil(1 + Math.min(speed, 8) * 0.6));
        last.copy(hitP); hasLast = true;
      }
    } else { ring.visible = false; hasLast = false; speed = lerp(speed, 0, 0.2); }
    audio.scrub(painting && hovering && !done, Math.min(speed, 10));
  }
  $('bstate').textContent = done ? 'DONE' : painting ? 'SCRUBBING' : 'READY';
  puffs.update(dt);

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
  U.uLit.value = lerp(lerp(0.62, 0.82, p), 1.0, after);
  if (doneAt >= 0) U.uWave.value = lerp(-2, 40, clamp((time - doneAt) / 3.2, 0, 1));
  scene.fog.color.lerpColors(FOG_DIRTY, FOG_CLEAN, Math.max(p * 0.7, after));
  scene.fog.density = lerp(lerp(0.06, 0.036, p), 0.026, after);
  murk.uniforms.uA.value = lerp(lerp(1.0, 0.45, p), 0.22, after);
  if (fx.beamMat) {
    fx.beamMat.uniforms.uOpacity.value = lerp(lerp(0.03, 0.08, p), 0.16, after);
    for (const s of fx.sky) s.opacity = lerp(lerp(0.06, 0.12, p), 0.22, after);
    const smoulder = lerp(0.22, 0.35, p);
    const fireA = lerp(smoulder, 1, after);
    fx.fire.material.uniforms.uA.value = fireA;
    fx.fire.rotation.y = Math.atan2(camera.position.x - fx.fire.position.x, camera.position.z - fx.fire.position.z);
    fx.fireGlow.material.opacity = (0.5 + Math.sin(time * 9) * 0.04 + Math.sin(time * 23) * 0.03) * fireA;
    fx.fishMat.opacity = after;
    for (const f of fx.fish) {
      const u = f.userData, a = time * u.w + u.ph;
      f.position.set(1.0 + Math.cos(a) * u.r, u.y + Math.sin(a * 1.7) * 0.25, -1.5 + Math.sin(a) * u.r * 0.7);
      const vx = -Math.sin(a) * u.w, vz = Math.cos(a) * 0.7 * u.w; f.rotation.y = Math.atan2(vz, -vx); u.t.rotation.y = Math.sin(time * 7 + u.ph) * 0.45;
    }
    // wet floor reflection (the floor itself must not sample it while it's being drawn)
    U.tRefl.value = BLACK; U.uPuddle.value = 0;
    fx.reflector.onBeforeRender(renderer, scene, camera);
    U.tRefl.value = fx.reflector.getRenderTarget().texture; U.uPuddle.value = 1;
    U.uReflMat.value.copy(fx.reflector.material.uniforms.textureMatrix.value).multiply(fx.reflector.matrixWorld.clone().invert());
  }
  bloom.strength = lerp(0.22, 0.32, after);

  if (started) { const s = Math.floor((doneAt >= 0 ? doneAt : time) - startAt); $('clock').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }

  renderer.setRenderTarget(null);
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
  $('donetxt').textContent = `Restored in ${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s. The fire is lit again, and the fish are coming back. More rooms soon.`;
  setTimeout(() => { $('done').hidden = false; }, 4200);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});

// debug handle
window.__rst = { scene, camera, U, groups, finish, measure: () => measure(), stamp, get progress() { return progress; } };

// the reference picture, opened from the title screen
$('goalbtn').addEventListener('click', () => { $('goal').hidden = false; });
$('goal').addEventListener('click', () => { $('goal').hidden = true; });
addEventListener('keydown', (e) => { if (e.code === 'Escape') $('goal').hidden = true; });
