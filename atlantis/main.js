import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* ============================== renderer ============================== */
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = new URLSearchParams(location.search).has('hall') ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;   // the shrine is graded like its Blender render
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; // the ruins never move, so the shadow map is drawn once
renderer.shadowMap.needsUpdate = true;

const scene = new THREE.Scene();
const DARK_FOG = new THREE.Color('#010407'), LIT_FOG = new THREE.Color(new URLSearchParams(location.search).has('hall') ? '#0a2422' : '#031a22');
scene.background = DARK_FOG.clone();
scene.fog = new THREE.FogExp2(DARK_FOG.clone(), 0.055);

const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.1, 200);
const CAM = new THREE.Vector3(0, 4.6, 19), LOOK = new THREE.Vector3(0, 2.8, -10); // diver's eye height, looking a little down so the floor reads
// ?hall: the sunken hall, built and fully light-baked in Blender (see _hall/), instead of the code-built ruins
const HALL = new URLSearchParams(location.search).has('hall');
if (HALL) { CAM.set(0.15, 2.15, 13.0); LOOK.set(0.3, 3.25, -4.0); camera.fov = 43; camera.updateProjectionMatrix(); }
camera.position.copy(CAM); camera.lookAt(LOOK);
scene.add(camera);

/* ============================== sonar pulses ============================== */
// Up to 4 echoes at once. Each is a wave that leaves an afterglow on whatever it passes,
// and that afterglow fades away on its own over a few seconds. Nothing stays lit.
const MAXP = 4, SPEED = 11;
const pulses = Array.from({ length: MAXP }, () => ({ o: new THREE.Vector3(), t: -1, r: 0 }));
const PU = {
  uPulseO: { value: pulses.map((p) => p.o) },
  uPulseT: { value: [-1, -1, -1, -1] },
  uPulseR: { value: [0, 0, 0, 0] },
  uStyle: { value: 1 },
  uTime: { value: 0 },
  uLit: { value: 0 },
  uCasc: { value: new THREE.Vector4(0, 0, 0, -1) },   // relight cascade: xyz = where the Heart was, w = seconds since (or -1)
  uBakeOn: { value: 1 },                                // baked lamp light on/off (lab compare)
};
let nextPulse = 0;
function emitPulse(at, radius) {
  const p = pulses[nextPulse]; nextPulse = (nextPulse + 1) % MAXP;
  p.o.copy(at); p.t = 0; p.r = radius;
  return p;
}

const SONAR_GLSL = /* glsl */`
uniform vec3 uPulseO[4];
uniform float uPulseT[4];
uniform float uPulseR[4];
uniform float uStyle;
uniform float uTime;
// x = afterglow behind the wave, y = thin bright wavefront, z = ripple rings trailing the front, w = dist / maxR (nearest pulse)
vec4 sonarMask(vec3 p){
  vec4 acc = vec4(0.0, 0.0, 0.0, 1.0);
  for (int i = 0; i < 4; i++) {
    float age = uPulseT[i];
    if (age < 0.0) continue;
    float maxR = uPulseR[i];
    float dist = length(p - uPulseO[i]);
    if (dist > maxR) continue;
    float R = age * ${SPEED.toFixed(1)};
    float reach = 1.0 - smoothstep(maxR * 0.35, maxR, dist);
    float behind = R - dist;
    float since = max(behind, 0.0) / ${SPEED.toFixed(1)};
    acc.x += step(0.0, behind) * exp(-since * 1.5) * reach;
    acc.y += exp(-pow((dist - R) / 0.09, 2.0)) * reach;
    float rd = abs(fract(behind * 1.4 + 0.5) - 0.5) / 1.4;
    acc.z += step(0.0, behind) * exp(-pow(rd / 0.03, 2.0)) * exp(-since * 1.1) * reach;
    acc.w = min(acc.w, dist / maxR);
  }
  float fade = exp(-length(p - cameraPosition) * 0.015);
  return vec4(acc.xyz * fade, acc.w);
}`;
// anti-aliased line at every integer of v*scale (needs derivatives, so call it outside loops)
const LINE_GLSL = /* glsl */`
float aaLineW(float v, float scale, float wm){ float x = v * scale; float w = fwidth(x) * wm; float d = min(fract(x), 1.0 - fract(x)); return 1.0 - smoothstep(0.0, w, d); }
float aaLine(float v, float scale){ return aaLineW(v, scale, 1.2); }
float aaDot(vec2 uv, float scale, float r){ vec2 g = uv * scale; vec2 f = abs(fract(g) - 0.5); float w = fwidth(g.x) * 1.5; return 1.0 - smoothstep(r, r + w, length(f)); }
float lHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`;
const ECHO_WHITE = new THREE.Color(0.86, 0.95, 1.0);
// What makes stone look like it has sat underwater for centuries
const UW_GLSL = /* glsl */`
uniform float uLit;
uniform float uUW;
float uHash3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float uNoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(uHash3(i), uHash3(i + vec3(1,0,0)), f.x), mix(uHash3(i + vec3(0,1,0)), uHash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(uHash3(i + vec3(0,0,1)), uHash3(i + vec3(1,0,1)), f.x), mix(uHash3(i + vec3(0,1,1)), uHash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float uwGround(vec3 p){ return (abs(p.x) < 8.3 && abs(p.z + 22.0) < 13.3) ? 1.2 : 0.0; }
float caustic(vec2 p, float t){
  vec2 q = mod(p, 6.2831853) - 250.0;
  vec2 i = q; float c = 1.0; float inten = 0.005;
  for (int n = 0; n < 4; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = q + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(q.x / (sin(i.x + tt) / inten), q.y / (cos(i.y + tt) / inten)));
  }
  c /= 4.0; c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 2.0);
}`;

// Inject the sonar into any standard/physical material.
function sonarize(mat, echo = ECHO_WHITE.clone(), uw = 0) {
  const uEcho = { value: echo }, uUW = { value: uw };
  const uLMB = { value: null }, uLMBk = { value: 0 };   // second baked lightmap: light from the lamps
  mat.userData.uEcho = uEcho; mat.userData.uw = uw; mat.userData.uLMB = uLMB; mat.userData.uLMBk = uLMBk;
  if (uw > 0) mat.defines = { ...(mat.defines || {}), UNDERWATER: '' };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, PU, { uEcho, uUW, uLMB, uLMBk });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 sw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          sw = instanceMatrix * sw;
        #endif
        vWPos = (modelMatrix * sw).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform vec3 uEcho;\nuniform sampler2D uLMB;\nuniform float uLMBk;\nuniform vec4 uCasc;\nuniform float uBakeOn;\n' + SONAR_GLSL + LINE_GLSL + UW_GLSL)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef CASCADE_EMISSIVE
          // the baked light comes back in a wave rolling out from the Heart
          #ifdef DETAIL_MAP
            totalEmissiveRadiance *= texture2D(map, vMapUv).rgb * 2.0;   // sharp photo-stone detail on top of the bake
          #endif
          totalEmissiveRadiance *= uCasc.w < 0.0 ? 1.0 : clamp((uCasc.w - 0.3 - distance(vWPos, uCasc.xyz) / 7.0) / 1.2, 0.0, 1.0);
        #endif`)
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
        #if defined( USE_LIGHTMAP ) && defined( RE_IndirectDiffuse )
          irradiance *= 1.0 - uBakeOn;
        #endif`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #if defined( USE_LIGHTMAP ) && defined( RE_IndirectDiffuse )
        {
          // baked lamp light switches on in a wave spreading out from the Heart, like the lamps themselves
          float lk = uCasc.w < 0.0 ? uLit : clamp((uCasc.w - 0.5 - distance(vWPos, uCasc.xyz) / 9.0) / 0.9, 0.0, 1.0);
          irradiance += texture2D(uLMB, vLightMapUv).rgb * uLMBk * lk * uBakeOn;
        }
        #endif`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        #ifdef UNDERWATER
          vec3 uwN = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
          float uwNz = uNoise(vWPos * 0.9);
          float uwFine = uNoise(vWPos * 4.0);
          diffuseColor.rgb *= mix(1.0, 0.74 + 0.46 * uNoise(vWPos * 0.18 + 7.0), uUW);          // breaks up texture tiling
          float uwTop = smoothstep(0.35, 0.85, uwN.y + (uwNz - 0.5) * 0.5);                     // silt settles on top faces
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.44, 0.38) * (0.8 + 0.4 * uwFine), uwTop * 0.7 * uUW);
          float uwH = vWPos.y - uwGround(vWPos);
          float uwAlg = smoothstep(0.58, 0.78, uwNz + (1.0 - smoothstep(0.0, 2.5, uwH)) * 0.3);  // algae creeping up from the floor
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.25, 0.17) * (0.7 + 0.6 * uwFine), uwAlg * 0.55 * uUW);
          float uwSand = 1.0 - smoothstep(0.05, 0.35 + uwNz * 0.3, uwH);                          // sand drifted against the base
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.49, 0.42) * (0.85 + 0.3 * uwFine), uwSand * 0.85 * uUW);
        #endif`)
      .replace('#include <opaque_fragment>', `
        #ifdef UNDERWATER
          float uwLight = clamp(uwN.y * 0.8 + 0.25, 0.0, 1.0);
          outgoingLight += vec3(0.55, 0.9, 1.0) * caustic(vWPos.xz * 0.55, uTime * 0.6) * uwLight * uLit * 0.7 * diffuseColor.rgb;
          float uwD = length(vWPos - cameraPosition);
          outgoingLight *= mix(vec3(1.0), vec3(0.42, 0.78, 1.0), clamp(uwD / 40.0, 0.0, 1.0) * uLit); // reds die first with distance
        #endif
        #include <opaque_fragment>`)
      .replace('#include <dithering_fragment>', `{
          vec3 gn = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
          vec3 an = abs(gn);
          vec2 uv = (an.x > an.y && an.x > an.z) ? vWPos.zy : (an.y > an.z ? vWPos.xz : vWPos.xy);
          vec4 m = sonarMask(vWPos);
          bool gold = uEcho.b < uEcho.r * 0.7;
          vec3 col;
          if (uStyle < 1.5) {
            // 1 HOLO GRID: grid wrapping the surface + scanlines + sparse dots
            float pat = max(max(aaLine(uv.x, 1.6), aaLine(uv.y, 1.6)), max(aaLine(vWPos.y, 7.0) * 0.45, aaDot(uv, 6.0, 0.06) * 0.6));
            col = uEcho * (m.x * (pat * 0.85 + 0.025) + min(m.y, 1.0) * 0.9);
          } else if (uStyle < 2.5) {
            // 2 POINT CLOUD: dense LiDAR dots, each with its own brightness, the front is dots too
            float d = aaDot(uv, 16.0, 0.09);
            float j = lHash(floor(uv * 16.0));
            col = uEcho * d * (m.x * (0.35 + 1.1 * j) + min(m.y, 1.0) * 2.2);
          } else if (uStyle < 3.5) {
            // 3 CONTOURS: topographic height lines, every fifth one heavier
            float minor = aaLine(vWPos.y, 6.0), major = aaLineW(vWPos.y, 1.2, 2.0);
            col = uEcho * (m.x * (minor * 0.45 + major * 1.0) + min(m.y, 1.0) * 0.8);
          } else if (uStyle < 4.5) {
            // 4 SYNTHWAVE: thick neon grid, hot pink at the impact fading to cyan at the edge
            float grid = max(aaLineW(uv.x, 1.1, 2.2), aaLineW(uv.y, 1.1, 2.2));
            vec3 c = gold ? uEcho : mix(vec3(1.0, 0.18, 0.72), vec3(0.15, 0.9, 1.0), smoothstep(0.1, 0.9, m.w));
            col = c * m.x * (grid * 1.1 + 0.05) + mix(vec3(1.0, 0.75, 0.95), c, 0.4) * min(m.y, 1.0) * 1.1;
          } else if (uStyle < 5.5) {
            // 5 RIPPLE: only the rings of sound, rolling out behind the front
            col = uEcho * (min(m.z, 1.0) * 1.1 + min(m.y, 1.0) * 1.0 + m.x * 0.015);
          } else if (uStyle > 6.5) {
            // 7 HOLO CLOUD: the holo grid's lines over a dense point cloud
            float lines = max(max(aaLine(uv.x, 1.6), aaLine(uv.y, 1.6)), aaLine(vWPos.y, 7.0) * 0.35);
            float d = aaDot(uv, 16.0, 0.09);
            float j = lHash(floor(uv * 16.0));
            col = uEcho * (m.x * (lines * 0.6 + d * (0.25 + 0.85 * j) + 0.02) + min(m.y, 1.0) * (0.55 + d * 1.6));
          } else {
            // 6 CRT HOLOGRAM: dense scrolling scanlines, flicker and glitch bands
            float scan = aaLine(vWPos.y - uTime * 0.12, 14.0);
            float band = step(0.92, lHash(vec2(floor(vWPos.y * 2.5 - uTime * 3.0), floor(uTime * 8.0))));
            float flick = 0.82 + 0.18 * sin(uTime * 37.0 + vWPos.y * 2.0);
            vec3 c = gold ? uEcho : vec3(0.55, 0.95, 1.0);
            col = c * (m.x * (scan * 0.75 + 0.05 + band * 0.5) * flick + min(m.y, 1.0) * 0.9);
          }
          gl_FragColor.rgb += col;
        }
        #include <dithering_fragment>`);
  };
  return mat;
}

/* ============================== procedural textures ============================== */
function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function noise2(period, seed) {
  const r = rng(seed), g = new Float32Array(period * period);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const m = (v) => ((v % period) + period) % period;
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    const x0 = m(xi), x1 = m(xi + 1), y0 = m(yi), y1 = m(yi + 1);
    const a = g[y0 * period + x0], b = g[y0 * period + x1], c = g[y1 * period + x0], d = g[y1 * period + x1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}
function fbmField(size, base, oct, seed) {
  const out = new Float32Array(size * size); let amp = 0.5, tot = 0;
  for (let o = 0; o < oct; o++) {
    const f = base << o, n = noise2(f, seed + o * 101);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) out[y * size + x] += n((x / size) * f, (y / size) * f) * amp;
    tot += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Photo-scanned PBR sets from Poly Haven (CC0), streamed from their CDN.
const texLoader = new THREE.TextureLoader();
const texCache = new Map();
const PH = (a, m) => `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/${a}/${a}_${m}_1k.jpg`;
function phTex(asset, map, rep, srgb) {
  const key = asset + map;
  if (!texCache.has(key)) {
    const t = texLoader.load(PH(asset, map));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    texCache.set(key, t);
  }
  const t = texCache.get(key).clone(); // clones share the same image
  t.repeat.set(rep, rep);
  return t;
}
function pbr(asset, rep, tint = 0xffffff, normal = 1, uw = 1) {
  const m = new THREE.MeshStandardMaterial({
    map: phTex(asset, 'diff', rep, true), normalMap: phTex(asset, 'nor_gl', rep), roughnessMap: phTex(asset, 'rough', rep),
    roughness: 1, metalness: 0, color: tint,
  });
  m.normalScale.set(normal, normal);
  return sonarize(m, undefined, uw);
}
const MAT = {
  column: pbr('rock_pitted_mossy', 1, 0xc4cecc, 1.3),
  block: pbr('seaworn_sandstone_brick', 1, 0xaab4b2),
  big: pbr('seaworn_sandstone_brick', 2, 0xaab4b2),
  statue: pbr('rock_pitted_mossy', 2, 0xcdd6d4, 1.2),
  rock: pbr('mossy_rock', 1),
  cliff: pbr('mossy_rock', 5, 0x8a9694),
};
const tileMat = pbr('marble_tiles', 10, 0x8e9a98, 1, 0.5);
const sandMat = pbr('sand_01', 36, 0x8f9895, 1, 0.3);

/* ============================== world ============================== */
const solid = [];          // things the trident can hit
const blockers = [];       // {x, z, r} for swimming collision
const glowMats = [];       // Atlantean lamps that brighten when the city relights
const world = new THREE.Group(); scene.add(world);

function add(mesh, parent = world, hit = true) {
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  if (hit) solid.push(mesh);
  return mesh;
}
const n3 = (() => { const a = noise2(64, 5), b = noise2(64, 77); return (x, y, z) => a(x + z * 0.7, y - z * 0.4) * 0.6 + b(x * 2.1 - z, y * 2.1 + z * 0.3) * 0.4; })();

// radial erosion for lathe/cylinder shapes (keeps seams closed)
function erodeRadial(geo, amt, freq = 2.2) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + (n3(x * freq, y * freq, z * freq) - 0.5) * amt;
    p.setXYZ(i, x * k, y, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}
// general erosion along a smooth radial direction from origin (rocks)
function erodeBlob(geo, amt, freq) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + (n3(v.x * freq + 3, v.y * freq, v.z * freq) - 0.5) * amt;
    v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function shaftGeo(h, r, broken, seed) {
  const g = new THREE.CylinderGeometry(r, r * 1.08, h, 36, Math.ceil(h * 2), false);
  const p = g.attributes.position, rr = rng(seed);
  const jag = Array.from({ length: 16 }, () => rr());
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    const flute = Math.pow(0.5 + 0.5 * Math.cos(a * 20), 0.6);
    let k = 1 - 0.05 * flute + (n3(x * 2.5, y * 1.6, z * 2.5) - 0.5) * 0.12;
    if (broken && y > h / 2 - 0.4) {
      const t = ((a / (Math.PI * 2)) + 1) * 16, j0 = Math.floor(t) % 16, j1 = (j0 + 1) % 16, f = t - Math.floor(t);
      const drop = lerp(jag[j0], jag[j1], f) * 1.1;
      y -= drop * sstep(h / 2 - 0.4, h / 2, y);
    }
    p.setXYZ(i, x * k, y, z * k);
  }
  g.computeVertexNormals();
  return g;
}

const breakables = [];
function column(x, z, h, { broken = false, base = 0, tilt = 0, seed = 1, free = false } = {}) {
  const g = new THREE.Group();
  add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.28, 1.8), MAT.block), g).position.y = 0.14;
  add(new THREE.Mesh(erodeRadial(new THREE.CylinderGeometry(0.78, 0.86, 0.32, 40, 2), 0.1), MAT.column), g).position.y = 0.44;
  const shaft = add(new THREE.Mesh(shaftGeo(h, 0.58, broken, seed), MAT.column), g);
  shaft.position.y = 0.6 + h / 2;
  const top = [];
  if (!broken) {
    const cap = add(new THREE.Mesh(erodeRadial(new THREE.CylinderGeometry(0.9, 0.6, 0.4, 40, 3), 0.12), MAT.column), g); cap.position.y = 0.6 + h + 0.2;
    const aba = add(new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.3, 1.95), MAT.block), g); aba.position.y = 0.6 + h + 0.55;
    top.push([aba, 0.15], [cap, 0.2]);
  }
  g.userData.col = { top, fallen: false, free, h, base };
  if (free) breakables.push(g);
  g.position.set(x, base, z);
  g.rotation.z = tilt; g.rotation.y = seed;
  world.add(g);
  blockers.push({ x, z, r: 1.05 });
  return g;
}

function rock(scale, seed) {
  const g = erodeBlob(new THREE.IcosahedronGeometry(1, 3), 0.9, 1.3 + (seed % 5) * 0.2);
  g.scale(scale[0], scale[1], scale[2]);
  return g;
}

// ---- seabed
// baked-light UVs for the floor: a straight top-down square (x0, z0, size), so they never need unwrapping
const ground = [];
function planarUV1(geo, x0, z0, size) {
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) - x0) / size; uv[i * 2 + 1] = (p.getZ(i) - z0) / size; }
  geo.setAttribute('uv1', new THREE.BufferAttribute(uv, 2));
  return geo;
}
{
  const geo = new THREE.PlaneGeometry(220, 220, 110, 110); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position, nA = noise2(64, 13), nB = noise2(64, 14);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z + 10);
    const hills = nA(x * 0.03 + 32, z * 0.03 + 32) * 6 + nB(x * 0.12 + 32, z * 0.12 + 32) * 1.2 - 2.4;
    const flat = sstep(24, 40, d);
    p.setY(i, hills * flat - 0.05 + Math.max(0, d - 70) * 0.18);
  }
  geo.computeVertexNormals();
  ground.push(add(new THREE.Mesh(planarUV1(geo, -60, -70, 120), sandMat)));
  const plaza = add(new THREE.Mesh(planarUV1(new THREE.CircleGeometry(24, 96).rotateX(-Math.PI / 2), -24, -24, 48), tileMat));
  plaza.position.set(0, 0.02, -10);
  ground.push(plaza);
}

// ---- the temple
const T = { cx: 0, cz: -22, w: 16, d: 26, top: 1.2 };
{
  const steps = [[19, 0.4, 29, 0.2], [17.8, 0.4, 27.8, 0.6], [16.6, 0.4, 26.6, 1.0]];
  for (const [w, h, d, y] of steps) add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), MAT.big)).position.set(T.cx, y, T.cz);
  const H = 8.2, xs = [-6.9, -4.14, -1.38, 1.38, 4.14, 6.9];
  const front = T.cz + 12, back = T.cz - 12;
  xs.forEach((x, i) => {
    column(x, front, i === 4 ? 3.1 : H, { base: T.top, broken: i === 4, seed: i + 1 });
    if (i !== 1) column(x, back, i === 3 ? 4.6 : H, { base: T.top, broken: i === 3, seed: i + 11 });
  });
  for (let k = 1; k < 5; k++) {
    const z = front - k * 4.8;
    column(-6.9, z, k === 2 ? 2.2 : H, { base: T.top, broken: k === 2, seed: k + 21, free: true });
    column(6.9, z, H, { base: T.top, seed: k + 31 });
  }
  const eY = T.top + 0.6 + H + 0.7 + 0.6;
  // entablature: front piece is cracked in two, one half sagging where the column broke
  add(new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.2, 2.2), MAT.big)).position.set(-3.7, eY, front);
  const sag = add(new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.2, 2.2), MAT.big));
  sag.position.set(4.2, eY - 0.9, front); sag.rotation.z = -0.22;
  add(new THREE.Mesh(new THREE.BoxGeometry(16, 1.2, 2.2), MAT.big)).position.set(0, eY, back);
  add(new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 24), MAT.big)).position.set(6.9, eY, T.cz);
  // pediment (back side intact)
  const tri = new THREE.Shape(); tri.moveTo(-8.4, 0); tri.lineTo(8.4, 0); tri.lineTo(0, 3.2); tri.closePath();
  const ped = add(new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 2, bevelEnabled: false }), MAT.big));
  ped.position.set(0, eY + 0.6, back - 1);
  // cella (inner room) with a doorway
  const cH = 6.5, cz0 = front - 4, cz1 = back + 3, cl = cz0 - cz1;
  add(new THREE.Mesh(new THREE.BoxGeometry(0.7, cH, cl), MAT.big)).position.set(-4.2, T.top + cH / 2, (cz0 + cz1) / 2);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.7, cH * 0.6, cl), MAT.big)).position.set(4.2, T.top + cH * 0.3, (cz0 + cz1) / 2);
  add(new THREE.Mesh(new THREE.BoxGeometry(8.4, cH, 0.7), MAT.big)).position.set(0, T.top + cH / 2, cz1);
  add(new THREE.Mesh(new THREE.BoxGeometry(2.9, cH, 0.7), MAT.big)).position.set(-2.75, T.top + cH / 2, cz0);
  add(new THREE.Mesh(new THREE.BoxGeometry(2.9, cH, 0.7), MAT.big)).position.set(2.75, T.top + cH / 2, cz0);
  add(new THREE.Mesh(new THREE.BoxGeometry(2.6, cH - 4.6, 0.7), MAT.big)).position.set(0, T.top + 4.6 + (cH - 4.6) / 2, cz0);
  // Atlantean lamps: vertical slits flanking the door, always faintly on
  for (const x of [-2.1, 2.1, -3.4, 3.4]) lamp(x, T.top + 2.4, cz0 + 0.37, 0.22, 2.6);
  for (const z of [cz0 - 4, cz0 - 9]) lamp(-3.84, T.top + 2.8, z, 0.05, 2.2, Math.PI / 2);
  const Y = T.top;
  blockers.push(
    { aabb: [-4.55, -3.85, cz1 - 0.35, cz0 + 0.35, 0, Y + cH] },
    { aabb: [3.85, 4.55, cz1 - 0.35, cz0 + 0.35, 0, Y + cH * 0.6] },
    { aabb: [-4.55, 4.55, cz1 - 0.35, cz1 + 0.35, 0, Y + cH] },
    { aabb: [-4.2, -1.3, cz0 - 0.35, cz0 + 0.35, 0, Y + cH] },
    { aabb: [1.3, 4.2, cz0 - 0.35, cz0 + 0.35, 0, Y + cH] },
    { aabb: [-1.3, 1.3, cz0 - 0.35, cz0 + 0.35, Y + 4.6, Y + cH] },
  );
}

function lamp(x, y, z, w, h, ry = 0) {
  const m = new THREE.MeshStandardMaterial({ color: '#0a2a30', emissive: new THREE.Color('#5fe6ff'), emissiveIntensity: 0.55 });
  glowMats.push(m);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), m);
  mesh.position.set(x, y, z); mesh.rotation.y = ry;
  world.add(mesh);
  m.userData.mesh = mesh; m.userData.delay = 0;
  return mesh;
}

// ---- arches (left side), one collapsed
function arch(x, z, ry, collapsed) {
  const g = new THREE.Group();
  const pierH = 6;
  add(new THREE.Mesh(new THREE.BoxGeometry(1.4, pierH, 1.6), MAT.big), g).position.set(-2.6, pierH / 2, 0);
  if (!collapsed) {
    add(new THREE.Mesh(new THREE.BoxGeometry(1.4, pierH, 1.6), MAT.big), g).position.set(2.6, pierH / 2, 0);
    const a = add(new THREE.Mesh(erodeBlob(new THREE.TorusGeometry(2.6, 0.72, 16, 48, Math.PI), 0.12, 1.4), MAT.big), g);
    a.position.y = pierH; a.scale.z = 1.1;
    add(new THREE.Mesh(new THREE.BoxGeometry(7.4, 1.1, 1.8), MAT.big), g).position.set(0, pierH + 3.7, 0);
    const l = lamp(0, pierH + 2.9, 0.83, 0.35, 0.6); g.add(l);
  } else {
    add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 1.6), MAT.big), g).position.set(2.6, 1.2, 0);
    const half = add(new THREE.Mesh(erodeBlob(new THREE.TorusGeometry(2.6, 0.72, 16, 24, Math.PI / 2), 0.12, 1.4), MAT.big), g);
    half.position.set(-0.4, 0.9, 1.9); half.rotation.set(-1.25, 0.3, 2.2);
  }
  g.position.set(x, 0, z); g.rotation.y = ry;
  world.add(g);
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const px of collapsed ? [-2.6, 2.6] : [-2.6, 2.6]) blockers.push({ x: x + px * c, z: z - px * s, r: 1.2 });
}
arch(-17, -6, Math.PI / 2, false);
arch(-17, -15, Math.PI / 2, true);
arch(-17, 3, Math.PI / 2, false);

// ---- statues on pedestals
const statues = [];
function statue(x, z, ry, spear, pedestal = true) {
  const g = new THREE.Group();
  if (pedestal) {
    add(new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.6, 1.7), MAT.big), g).position.y = 0.8;
    add(new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.25, 1.95), MAT.block), g).position.y = 1.72;
  }
  const fig = new THREE.Group(); fig.position.y = pedestal ? 1.85 : 0; g.add(fig);
  const prof = [[0.62, 0], [0.66, 0.3], [0.54, 1.0], [0.44, 1.6], [0.5, 2.1], [0.56, 2.42], [0.38, 2.66], [0.14, 2.76], [0, 2.78]];
  const robe = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 56, 0, Math.PI * 2);
  { // drapery folds
    const p = robe.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
      const fold = 1 + 0.06 * Math.sin(a * 13 + Math.sin(y * 2.1) * 1.4) * sstep(0, 1.8, 2.4 - y);
      p.setXYZ(i, x * fold, y, z * fold);
    }
    robe.computeVertexNormals(); erodeRadial(robe, 0.1, 3);
  }
  add(new THREE.Mesh(robe, MAT.statue), fig);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.25, 16), MAT.statue), fig).position.y = 2.86;
  const head = add(new THREE.Mesh(erodeBlob(new THREE.SphereGeometry(0.2, 24, 18), 0.18, 4), MAT.statue), fig);
  head.position.y = 3.12; head.scale.set(0.95, 1.18, 1.05);
  const armL = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.9, 6, 12), MAT.statue), fig);
  armL.position.set(-0.5, 2.05, 0.05); armL.rotation.z = -0.15;
  const armR = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.75, 6, 12), MAT.statue), fig);
  if (spear) {
    armR.position.set(0.58, 2.62, 0.05); armR.rotation.z = 2.7;
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 4.6, 10), MAT.statue), fig).position.set(0.78, 2.2, 0.05);
    add(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.5, 4), MAT.statue), fig).position.set(0.78, 4.75, 0.05);
  } else {
    armR.position.set(0.5, 2.3, 0.35); armR.rotation.set(1.1, 0, 0.3);
  }
  g.position.set(x, 0, z); g.rotation.y = ry;
  world.add(g);
  const st = { g, fig, x, z };
  statues.push(st);
  return st;
}
statue(-6.2, -2.5, 0.35, true).fig.rotation.y = Math.PI;   // both start with their backs to you
statue(6.2, -2.5, -0.35, false).fig.rotation.y = Math.PI;
// the watcher: no pedestal, only ever seen in the echo, and a little closer each time you look away
const WATCH = [[-14, -22], [12, -13], [-10, -5], [8, 2], [-5, 8]];
const watcher = statue(0, -200, 0, false, false);
watcher.step = -1;
function placeWatcher(i) {
  watcher.step = i;
  if (i < 0) { watcher.g.position.set(0, -200, 0); return; }
  const [x, z] = WATCH[i];
  watcher.g.position.set(x, 0, z); watcher.x = x; watcher.z = z;
  watcher.g.rotation.y = Math.atan2(CAM.x - x, CAM.z - z);
}
placeWatcher(0);

// ---- fallen column in two pieces
{
  const a = add(new THREE.Mesh(shaftGeo(5, 0.58, true, 41), MAT.column));
  a.position.set(10.5, 0.62, 1.5); a.rotation.set(0, 0.4, Math.PI / 2);
  const b = add(new THREE.Mesh(shaftGeo(3, 0.58, true, 42), MAT.column));
  b.position.set(13.6, 0.6, 3.6); b.rotation.set(0.1, 1.1, Math.PI / 2 + 0.05);
  const cap = add(new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.6, 1.95), MAT.block));
  cap.position.set(7.4, 0.35, 0.2); cap.rotation.set(0.15, 0.6, 0.2);
  blockers.push({ x: 10.5, z: 1.5, r: 1.2 }, { x: 12.2, z: 2.6, r: 1.2 }, { x: 13.6, z: 3.6, r: 1.1 });
}

// ---- scattered ruins out in the dark
const rubble = [], cliffs = [];
{
  const r = rng(404);
  for (let i = 0; i < 18; i++) {
    const a = r() * Math.PI * 2, d = 30 + r() * 22, x = Math.cos(a) * d, z = Math.sin(a) * d - 10;
    column(x, z, 2 + r() * 7, { broken: r() < 0.7, tilt: (r() - 0.5) * 0.25, seed: 100 + i, free: true });
  }
  // rubble
  for (let i = 0; i < 70; i++) {
    const near = r() < 0.6;
    const x = near ? (r() - 0.5) * 34 : (r() - 0.5) * 80;
    const z = near ? -10 + (r() - 0.5) * 34 : -10 + (r() - 0.5) * 80;
    if (Math.abs(x - T.cx) < 9.5 && Math.abs(z - T.cz) < 15) continue;
    const s = 0.25 + r() * r() * 1.1;
    const m = add(new THREE.Mesh(rock([s * (1 + r()), s * 0.7, s * (1 + r() * 0.6)], i), MAT.rock));
    m.position.set(x, s * 0.25, z); m.rotation.set(r() * 0.4, r() * 6, r() * 0.4);
    rubble.push({ m, s });
  }
  // distant cliffs
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3, d = 78 + r() * 10;
    const m = add(new THREE.Mesh(rock([14 + r() * 10, 20 + r() * 18, 12 + r() * 8], i + 50), MAT.cliff));
    m.position.set(Math.cos(a) * d, 4, Math.sin(a) * d - 10);
    cliffs.push(m);
  }
}

// ---- baked lighting ids: every stone block, column and wall gets a fixed name so the baked
// version (atlantis/baked/ruins.glb) can be matched back to it. Assigned before anything can move.
const BAKE_MATS = new Set([MAT.column, MAT.block, MAT.big]);
{
  let n = 0;
  world.traverse((o) => { if (o.isMesh && BAKE_MATS.has(o.material)) o.userData.bakeId = 'T' + String(n++).padStart(4, '0'); });
}

/* ============================== wireframe edges ============================== */
const edgeMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  uniforms: { ...PU },
  vertexShader: `varying vec3 vWPos; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `${SONAR_GLSL}
    varying vec3 vWPos;
    void main(){
      vec4 m = sonarMask(vWPos);
      vec3 c = vec3(0.86, 0.95, 1.0); float a;
      if (uStyle < 1.5) a = m.x * 1.1 + m.y * 1.6;
      else if (uStyle < 2.5) a = m.x * 0.18 + m.y * 0.9;
      else if (uStyle < 3.5) a = m.x * 0.7 + m.y * 1.4;
      else if (uStyle < 4.5) { a = m.x * 1.2 + m.y * 1.6; c = mix(vec3(1.0, 0.3, 0.8), vec3(0.3, 0.95, 1.0), smoothstep(0.1, 0.9, m.w)); }
      else if (uStyle < 5.5) a = m.z * 1.3 + m.y * 1.4;
      else if (uStyle > 6.5) a = m.x * 0.9 + m.y * 1.5;
      else { a = (m.x * 1.1 + m.y * 1.4) * (0.8 + 0.2 * sin(uTime * 41.0 + vWPos.y * 3.0)); c = vec3(0.55, 0.95, 1.0); }
      if (a < 0.004) discard;
      gl_FragColor = vec4(c * a, 1.0);
    }`,
});
const edgeCache = new Map();
function addEdges(mesh, angle = 28) {
  const g = mesh.geometry;
  if (!edgeCache.has(g)) edgeCache.set(g, new THREE.EdgesGeometry(g, angle));
  const lines = new THREE.LineSegments(edgeCache.get(g), edgeMat);
  lines.raycast = () => {};
  mesh.add(lines);
}
for (const mesh of solid) addEdges(mesh);

/* ============================== motivated light: uplights, haze cones, halos ============================== */
const haloTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.15, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.08)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
const coneMat = (color) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 }, uTime: { value: 0 } },
  vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
  fragmentShader: `uniform vec3 uColor; uniform float uOpacity; uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    void main(){
      float along = pow(1.0 - vUv.y, 1.6) * smoothstep(0.0, 0.06, vUv.y);
      float edge = pow(abs(dot(vN, vV)), 1.8);
      float drift = 0.72 + 0.28 * sin(vUv.y * 11.0 - uTime * 0.6 + sin(vUv.x * 25.0 + uTime * 0.3) * 1.5);
      gl_FragColor = vec4(uColor * along * edge * drift * uOpacity, 1.0);
    }`,
});
const UP = [];
const _Y = new THREE.Vector3(0, 1, 0);
function uplight(x, y, z, tx, ty, tz, color, power = 40, angle = 0.4) {
  const l = new THREE.SpotLight(color, 0, 16, angle, 0.85, 1.4);
  l.position.set(x, y, z); l.target.position.set(tx, ty, tz); scene.add(l, l.target);
  const fm = new THREE.MeshStandardMaterial({ color: '#0b0b0b', emissive: new THREE.Color(color), emissiveIntensity: 0.3, roughness: 0.5 });
  const fx = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.08, 18), fm);
  fx.position.set(x, y - 0.03, z); world.add(fx);
  fm.userData.mesh = fx; fm.userData.delay = 0; glowMats.push(fm);
  const dir = new THREE.Vector3(tx - x, ty - y, tz - z), len = Math.min(dir.length() * 1.3, 12);
  const cg = new THREE.CylinderGeometry(Math.tan(angle) * len * 0.85, 0.08, len, 32, 1, true); cg.translate(0, len / 2, 0);
  const cone = new THREE.Mesh(cg, coneMat(color));
  cone.position.set(x, y, z); cone.quaternion.setFromUnitVectors(_Y, dir.normalize()); cone.renderOrder = 2;
  scene.add(cone);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }));
  sp.position.set(x, y + 0.08, z); sp.scale.setScalar(1.3); scene.add(sp);
  UP.push({ l, cone, sp, power, delay: 0 });
}
{
  const TEAL = '#5fdcff', AMBER = '#ffb066';
  const front = T.cz + 12;
  for (const x of [-6.9, -4.14, -1.38, 1.38, 4.14, 6.9]) uplight(x, T.top + 0.05, front + 1.15, x, T.top + 8, front, TEAL, 46);
  uplight(-6.2, 0.05, -0.9, -6.2, 3.8, -2.5, AMBER, 34, 0.45);
  uplight(6.2, 0.05, -0.9, 6.2, 3.8, -2.5, AMBER, 34, 0.45);
  uplight(-17, 0.05, -6, -17, 7.5, -6, TEAL, 40);
  uplight(-17, 0.05, 3, -17, 7.5, 3, TEAL, 40);
  uplight(11.5, 0.05, -6.6, 11.5, 2.6, -8, AMBER, 28, 0.5);   // the bronze ray's plinth
}

/* ============================== seaweed + coral ============================== */
const CLUSTERS = [[-6.2, 0, -1.2], [6.2, 0, -1.2], [-17, 0, -4.4], [-17, 0, 1.4], [-15.5, 0, -15], [12, 0, 0.4], [-9, 0, 4], [9, 0, -6], [0.5, 0, -6.5],
  [-4, T.top, -9.3], [4, T.top, -9.3], [14, 0, -15], [-12, 0, -10], [-11, 0, 7.5], [11, 0, -9.5], [3, 0, 5], [-2, 0, 9]];
{
  const r = rng(808);
  // kelp: tapered blades that sway, instanced
  const blade = new THREE.PlaneGeometry(0.13, 1, 1, 10); blade.translate(0, 0.5, 0);
  { const p = blade.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - p.getY(i) * 0.85)); blade.computeVertexNormals(); }
  const km = sonarize(new THREE.MeshStandardMaterial({ color: '#2e4a2c', roughness: 0.75, side: THREE.DoubleSide }), undefined, 0);
  const baseCompile = km.onBeforeCompile;
  km.onBeforeCompile = (sh) => {
    baseCompile(sh);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float kph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 1.3;
        float kh = pow(max(position.y, 0.0), 1.6);
        transformed.x += sin(uTime * 1.1 + kph) * kh * 0.22;
        transformed.z += cos(uTime * 0.8 + kph * 1.7) * kh * 0.15;`);
  };
  const N = CLUSTERS.length * 26, kelp = new THREE.InstancedMesh(blade, km, N), o = new THREE.Object3D();
  let n = 0;
  for (const [cx, cy, cz] of CLUSTERS) for (let k = 0; k < 26; k++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 1.3;
    o.position.set(cx + Math.cos(a) * d, cy, cz + Math.sin(a) * d);
    o.rotation.set((r() - 0.5) * 0.3, r() * 6.28, (r() - 0.5) * 0.3);
    o.scale.set(0.8 + r() * 0.6, 0.5 + r() * r() * 2.2, 1);
    o.updateMatrix(); kelp.setMatrixAt(n++, o.matrix);
  }
  kelp.castShadow = true; scene.add(kelp); kelp.userData.oldWorld = true;
  // coral: lumpy clusters in muted reef colours (they only show once the city is lit)
  const cg = erodeBlob(new THREE.IcosahedronGeometry(1, 2), 1.1, 2.4);
  const cm = sonarize(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }), undefined, 0);
  const CN = CLUSTERS.length * 6, coral = new THREE.InstancedMesh(cg, cm, CN);
  const pal = ['#8a4a6e', '#b0664a', '#6a5a8e', '#4f7a6e', '#9a8a5a'].map((c) => new THREE.Color(c));
  n = 0;
  for (const [cx, cy, cz] of CLUSTERS) for (let k = 0; k < 6; k++) {
    const a = r() * 6.28, d = 0.4 + r() * 1.2, sc = 0.1 + r() * 0.28;
    o.position.set(cx + Math.cos(a) * d, cy + sc * 0.4, cz + Math.sin(a) * d);
    o.rotation.set(r() * 6, r() * 6, r() * 6); o.scale.set(sc, sc * (0.6 + r() * 0.8), sc);
    o.updateMatrix(); coral.setMatrixAt(n, o.matrix); coral.setColorAt(n++, pal[Math.floor(r() * pal.length)]);
  }
  coral.receiveShadow = true; scene.add(coral); coral.userData.oldWorld = true;
}

/* ============================== scanned models (Poly Haven, CC0) ============================== */
const PHM = 'https://dl.polyhaven.org/file/ph-assets/Models/';
const BIN4K = new Set(['bronze_ray_statue', 'bronze_whale_statue']);
function loadPH(asset) {
  const mgr = new THREE.LoadingManager();
  mgr.setURLModifier((url) => {
    const base = url.split('/').pop().split('?')[0];
    if (base.endsWith('.bin')) return `${PHM}gltf/${BIN4K.has(asset) ? '4k' : '8k'}/${asset}/${base}`;
    if (/\.(jpg|png)$/.test(base)) return `${PHM}jpg/1k/${asset}/${base}`;
    return url;
  });
  return new GLTFLoader(mgr).loadAsync(`${PHM}gltf/1k/${asset}/${asset}_1k.gltf`).then((g) => g.scene);
}
function prepModel(root, uw = 0.55, edgeAngle = 40) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    if (!o.material.userData.uEcho) { sonarize(o.material, undefined, uw); o.material.needsUpdate = true; }
    addEdges(o, edgeAngle);
  });
  return root;
}
function register(root) { root.traverse((o) => { if (o.isMesh) solid.push(o); }); return root; }
function unregister(root) { root.traverse((o) => { const i = solid.indexOf(o); if (i >= 0) solid.splice(i, 1); }); }
// wrap a model so its base sits at y=0 and its height (or longest side) is `size`
function sized(model, size, byMax = false) {
  const holder = new THREE.Group(), inner = model.clone(true);
  holder.add(inner);
  const b = new THREE.Box3().setFromObject(inner), d = b.getSize(new THREE.Vector3());
  inner.scale.setScalar(size / (byMax ? Math.max(d.x, d.y, d.z) : d.y));
  const b2 = new THREE.Box3().setFromObject(inner), c = b2.getCenter(new THREE.Vector3());
  inner.position.set(-c.x, -b2.min.y, -c.z);
  return register(holder);
}
function put(obj, x, y, z, ry = 0, rx = 0, rz = 0) { obj.position.set(x, y, z); obj.rotation.set(rx, ry, rz); world.add(obj); return obj; }
const modelsReady = (async () => {
  if (HALL) return;
  const want = ['gothic_statue', 'marble_bust_01', 'bronze_ray_statue', 'bronze_whale_statue', 'antique_ceramic_vase_01', 'ceramic_vase_02', 'rock_moss_set_01', 'namaqualand_boulder_02'];
  const got = {};
  await Promise.all(want.map((a) => loadPH(a).then((m) => { got[a] = prepModel(m, a.startsWith('bronze') ? 0.35 : 0.55); }).catch((e) => console.warn('model failed', a, e))));
  // statues: real scans replace the code-built figures (they still turn when you're not looking)
  const swapFig = (st, model, h) => { unregister(st.fig); st.fig.clear(); if (model) st.fig.add(sized(model, h)); };
  if (got.gothic_statue) { swapFig(statues[0], got.gothic_statue, 3.0); swapFig(watcher, got.gothic_statue, 2.7); }
  if (got.marble_bust_01) swapFig(statues[1], got.marble_bust_01, 1.5);
  // monuments
  if (got.bronze_whale_statue) put(sized(got.bronze_whale_statue, 6.5, true), -11, -0.35, 6.5, 0.9, 0, 0.22);
  if (got.bronze_ray_statue) {
    const plinth = add(new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 1.5), MAT.big)); plinth.position.set(11.5, 0.6, -8); addEdges(plinth);
    plinth.userData.bakeId = 'plinth';
    put(sized(got.bronze_ray_statue, 2.4, true), 11.5, 1.2, -8, -0.6, 0.15, 0);
  }
  // amphorae scattered on the plaza, some tipped over
  const vases = [got.antique_ceramic_vase_01, got.ceramic_vase_02].filter(Boolean);
  if (vases.length) [[3.2, -6.5, 0], [-8.5, -7.2, 0], [9, -2, 1], [-3.5, 4, 0], [5.5, 6, 1], [-12.5, -1, 1], [13, -10, 0]].forEach(([x, z, tip], i) => {
    const v = sized(vases[i % vases.length], 0.75 + (i % 3) * 0.12);
    put(v, x, tip ? 0.28 : 0, z, i * 1.7, 0, tip ? 1.45 : (i % 2 ? 0.08 : -0.05));
  });
  // real rocks replace the blob rubble; a real boulder replaces each distant cliff
  if (got.rock_moss_set_01) {
    const pieces = []; got.rock_moss_set_01.traverse((o) => { if (o.isMesh) pieces.push(o); });
    rubble.forEach(({ m, s }, i) => {
      const src = new THREE.Group(); src.add(pieces[i % pieces.length].clone(true));
      const rk = sized(src, s * 1.3, true);
      put(rk, m.position.x, -s * 0.12, m.position.z, m.rotation.y);
      unregister(m); world.remove(m);
    });
  }
  if (got.namaqualand_boulder_02) cliffs.forEach((m, i) => {
    put(sized(got.namaqualand_boulder_02, 30 + (i % 3) * 8, true), m.position.x, -3, m.position.z, i * 2.1);
    unregister(m); world.remove(m);
  });
  renderer.shadowMap.needsUpdate = true;
})();

/* ============================== baked lighting (made in Blender, see _bake/README.md) ============================== */
// Soft sky light, contact shadows and bounce light are pre-computed into lightmaps:
//   a = sky + sun, b = the city's lamps (switched on in a wave by the relight cascade).
// If atlantis/baked/ is missing, everything falls back to realtime lights.
const BAKE = { ready: false, on: 1, gainA: 1.6, gainB: 0.85, mats: [] };
const bakeReady = (async () => {
  if (HALL) return;
  const man = await fetch('baked/bake.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!man) return;
  const v = '?v=' + man.version;
  const draco = new DRACOLoader().setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync('baked/ruins.glb' + v).catch((e) => console.warn('bake: ruins.glb failed', e));
  if (!gltf) return;
  await modelsReady;
  const lm = (f, flipY) => { const t = texLoader.load('baked/' + f + v); t.colorSpace = THREE.SRGBColorSpace; t.flipY = flipY; t.channel = 1; return t; };
  const groups = {};
  for (const [k, flip] of [['struct', false], ['seabed', true], ['plaza', true]]) {
    const g = man[k]; if (!g) continue;
    groups[k] = { a: lm(g.a.file, flip), b: lm(g.b.file, flip), sa: g.a.scale, sb: g.b.scale, mats: new Map() };
  }
  const variant = (base, gname) => {
    const g = groups[gname]; if (!g) return null;
    if (!g.mats.has(base)) {
      const m = base.clone();
      sonarize(m, base.userData.uEcho.value.clone(), base.userData.uw);
      m.lightMap = g.a; m.lightMapIntensity = 0;
      m.userData.uLMB.value = g.b;
      BAKE.mats.push({ m, sa: g.sa, sb: g.sb });
      g.mats.set(base, m);
    }
    return g.mats.get(base);
  };
  const baked = new Map();
  gltf.scene.traverse((o) => { if (o.isMesh) baked.set(o.name, o.geometry); });
  const bbA = new THREE.Vector3(), bbB = new THREE.Vector3();
  let n = 0, miss = 0;
  world.traverse((o) => {
    if (!o.isMesh || !o.userData.bakeId) return;
    const g = baked.get(o.userData.bakeId);
    if (g) {
      // the world code changed since the last bake? then leave this piece unbaked
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      g.computeBoundingBox();
      o.geometry.boundingBox.getSize(bbA); g.boundingBox.getSize(bbB);
      if (bbA.distanceTo(bbB) < 0.05) { o.geometry = g; o.material = variant(o.material, 'struct'); n++; return; }
    }
    miss++;
  });
  const [seabed, plaza] = ground;
  if (groups.seabed) seabed.material = variant(seabed.material, 'seabed');
  if (groups.plaza) plaza.material = variant(plaza.material, 'plaza');
  if (miss) console.warn(`bake: ${miss} pieces did not match the bake (re-run _bake/bake.sh)`);
  BAKE.ready = true;
  renderer.shadowMap.needsUpdate = true;
})();

/* ============================== the Heart (hidden crystal) ============================== */
const GOLD = new THREE.Color(1.0, 0.72, 0.28);
const crystalMat = sonarize(new THREE.MeshPhysicalMaterial({
  color: '#1c1408', roughness: 0.15, metalness: 0.1, transmission: 0, clearcoat: 1,
  emissive: new THREE.Color('#ffb648'), emissiveIntensity: 0,
}), GOLD.clone().multiplyScalar(1.6));
const heart = new THREE.Group();
{
  const shard = (h, r, x, z, tx, tz) => {
    const g = new THREE.OctahedronGeometry(1, 0); g.scale(r, h, r);
    const m = add(new THREE.Mesh(g, crystalMat), heart);
    m.position.set(x, h * 0.7, z); m.rotation.set(tx, 0.4, tz);
  };
  shard(0.85, 0.28, 0, 0, 0, 0);
  shard(0.5, 0.17, 0.3, 0.1, 0.1, -0.5);
  shard(0.45, 0.15, -0.25, -0.15, -0.2, 0.55);
  shard(0.35, 0.12, 0.05, 0.3, 0.6, 0.1);
  const base = add(new THREE.Mesh(rock([0.55, 0.25, 0.5], 9), MAT.rock), heart);
  const zone = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
  zone.position.y = 0.6; heart.add(zone); solid.push(zone); heart.userData.zone = zone;
  base.position.y = 0.05;
}
world.add(heart);
const beam = new THREE.Mesh(
  new THREE.CylinderGeometry(0.35, 0.35, 40, 24, 1, true).translate(0, 20, 0),
  new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: { uA: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform float uA; uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float e = pow(abs(dot(vN, vV)), 2.0); float f = pow(1.0 - vUv.y, 1.5); float p = 0.75 + 0.25 * sin(vUv.y * 40.0 - uTime * 3.0);
        gl_FragColor = vec4(vec3(1.0, 0.72, 0.3) * e * f * p * uA, 1.0); }`,
  }));
beam.raycast = () => {};
const heartLight = new THREE.PointLight('#ffbb55', 0, 9, 2);
heartLight.position.y = 0.9; heart.add(heartLight); heart.add(beam);
const SPOTS = HALL ? [
  { p: [3.9, 0.84, -1.2], where: 'among the fallen rocks' },
  { p: [-3.6, 0.28, 6.0], where: 'on the bottom step' },
  { p: [0.5, 0.84, -10.2], where: 'through the doorway' },
  { p: [-3.0, 0.84, -3.6], where: 'behind the west pillar' },
  { p: [0, 2.15, 1.6], where: 'in the fire bowl on the altar' },          // index 4: the first, teaching dive
] : [
  { p: [0, T.top, -30.5], where: 'deep inside the temple' },
  { p: [9.6, 0, -0.6], where: 'behind the fallen column' },
  { p: [-17.6, 0, -13.4], where: 'under the broken arch' },
  { p: [14.5, 0, -16.5], where: 'out past the temple' },
  { p: [-2.8, 0, -3.6], where: 'at the foot of a statue' },
];
let spotIndex = Math.floor(Math.random() * SPOTS.length);
function placeHeart() { heart.position.fromArray(SPOTS[spotIndex].p); renderer.shadowMap.needsUpdate = true; }
placeHeart();

/* ============================== light, rays, snow, fish ============================== */
const hemi = new THREE.HemisphereLight('#7fdcff', '#0a2026', 0.015); scene.add(hemi);
const sun = new THREE.DirectionalLight('#a8ecff', 0);
sun.position.set(12, 40, 8); sun.target.position.set(0, 0, -12);
sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536);
Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 90 });
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);
const templeLights = [[0, 4, -16], [0, 4, -26], [-12, 4, -6], [10, 3, 0]].map(([x, y, z]) => {
  const l = new THREE.PointLight('#5fe6ff', 0, 22, 1.6); l.position.set(x, y, z); scene.add(l); return l;
});

// faint god rays from far above
const rayMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  uniforms: { uOpacity: { value: 0.05 }, uTime: { value: 0 } },
  vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
  fragmentShader: `uniform float uOpacity; uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
    void main(){ float edge = pow(abs(dot(vN, vV)), 2.2); float fall = smoothstep(0.0, 0.55, vUv.y) * (0.6 + 0.4 * vUv.y);
      float shimmer = 0.75 + 0.25 * sin(vUv.x * 40.0 + uTime * 0.6) * sin(vUv.x * 17.0 - uTime * 0.4);
      gl_FragColor = vec4(vec3(0.45, 0.85, 1.0) * edge * fall * shimmer * uOpacity, 1.0); }`,
});
{
  const r = rng(77);
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.8 + r(), 3 + r() * 3, 70, 32, 1, true), rayMat);
    m.position.set((r() - 0.5) * 40, 30, -10 + (r() - 0.5) * 36);
    m.rotation.set((r() - 0.5) * 0.25, 0, 0.15 + (r() - 0.5) * 0.2);
    scene.add(m);
  }
}

// marine snow: barely there until a pulse passes through it
const snow = (() => {
  const N = 3200, box = 36, pos = new Float32Array(N * 3), seed = new Float32Array(N), r = rng(3);
  for (let i = 0; i < N; i++) { pos[i * 3] = r() * box; pos[i * 3 + 1] = r() * box; pos[i * 3 + 2] = r() * box; seed[i] = r(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...PU, uTime: { value: 0 }, uCam: { value: camera.position }, uBase: { value: 0.012 } },
    vertexShader: `${SONAR_GLSL}
      attribute float aSeed; uniform vec3 uCam; varying vec3 vC;
      void main(){
        vec3 p = position + vec3(sin(uTime * 0.2 + aSeed * 30.0) * 0.6, -uTime * (0.12 + aSeed * 0.15), cos(uTime * 0.17 + aSeed * 20.0) * 0.6);
        p = mod(p - uCam + 18.0, 36.0) - 18.0 + uCam;
        vec4 m = sonarMask(p);
        vec3 c = uStyle > 3.5 && uStyle < 4.5 ? mix(vec3(1.0, 0.3, 0.8), vec3(0.3, 0.9, 1.0), m.w) : (uStyle > 5.5 && uStyle < 6.5 ? vec3(0.55, 0.95, 1.0) : vec3(0.86, 0.95, 1.0));
        float k = (uStyle > 1.5 && uStyle < 2.5) || uStyle > 6.5 ? 1.6 : (uStyle > 4.5 && uStyle < 5.5 ? 0.0 : 0.9);
        vC = c * (m.x * k + m.y * 1.5 + m.z * 1.2);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp((0.6 + aSeed * 0.8) * (60.0 / -mv.z), 1.0, 3.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uBase; varying vec3 vC;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; float a = 1.0 - smoothstep(0.35, 0.5, d);
        gl_FragColor = vec4((vec3(uBase) + vC) * a, 1.0); }`,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts);
  return m;
})();

// a school of fish that only shows up in the echo
const fish = (() => {
  const N = 46, g = new THREE.ConeGeometry(0.09, 0.42, 6); g.rotateX(Math.PI / 2);
  const m = sonarize(new THREE.MeshStandardMaterial({ color: '#8fa6aa', roughness: 0.4, metalness: 0.3 }));
  const mesh = new THREE.InstancedMesh(g, m, N); scene.add(mesh);
  const r = rng(12), off = Array.from({ length: N }, () => [r() * 6.28, (r() - 0.5) * 3, (r() - 0.5) * 3, 0.8 + r() * 0.4]);
  const o = new THREE.Object3D(), nxt = new THREE.Vector3();
  const at = (t, k, v) => v.set(-8 + Math.sin(t * 0.21) * 14 + k[1], 6 + Math.sin(t * 0.37 + k[0]) * 1.4 + k[2] * 0.5, -8 + Math.sin(t * 0.13) * Math.cos(t * 0.21) * 16 + k[2]);
  return (t) => {
    for (let i = 0; i < N; i++) {
      const k = off[i], tt = t * k[3] * 0.6 + k[0] * 0.15;
      at(tt, k, o.position); at(tt + 0.05, k, nxt); o.lookAt(nxt); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
})();

// visible wavefront in open water: a faint fresnel shell per pulse
const shellMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  uniforms: { uA: { value: 0 }, uC: { value: new THREE.Color(0.86, 0.95, 1.0) } },
  vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
  fragmentShader: `uniform float uA; uniform vec3 uC; varying vec3 vN; varying vec3 vV; void main(){ float f = smoothstep(0.86, 0.97, 1.0 - abs(dot(vN, vV))); gl_FragColor = vec4(uC * f * uA, 1.0); }`,
});
const shells = pulses.map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), shellMat()); m.visible = false; scene.add(m); return m; });

/* ============================== the sunken hall (?hall) ============================== */
// Everything you see when it's lit is a Cycles render baked into the surfaces (light, grime, colour).
// In the dark it's switched off completely, and only the echo shows the shapes.
const hall = { ready: false, mats: [], gain: 1.6 };
if (HALL) {
  world.visible = false;                       // the code-built ruins stay in memory but never draw or get hit
  solid.length = 0; breakables.length = 0;
  scene.add(heart); solid.push(heart.userData.zone);
  for (const u of UP) { u.cone.visible = false; u.sp.visible = false; }
  UP.length = 0; templeLights.length = 0;
  scene.traverse((o) => { if (o.userData.oldWorld || o.material === rayMat) o.visible = false; });
  // the shaft of surface light falling through the broken roof
  const shaftMat = rayMat.clone(); shaftMat.uniforms = { uOpacity: { value: 0 }, uTime: rayMat.uniforms.uTime };
  shaftMat.fragmentShader = shaftMat.fragmentShader.replace('float shimmer =',
    'float streak = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(vUv.x * 19.0 + sin(vUv.y * 4.0 + uTime * 0.15) * 1.7) * sin(vUv.x * 7.0 - uTime * 0.05 + 1.3), 2.0); fall *= streak * (0.5 + 0.5 * smoothstep(1.0, 0.35, vUv.y)); float shimmer =');
  hall.shaft = shaftMat;
  const glow = (c, s) => { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, transparent: true, opacity: 0, fog: false })); g.scale.setScalar(s); g.position.y = 0.75; g.raycast = () => {}; heart.add(g); return g.material; };
  hall.heartCore = glow(new THREE.Color(1.0, 0.95, 0.85), 0.9);
  hall.heartHaze = glow(new THREE.Color(1.0, 0.68, 0.3), 4.2);
  (async () => {
    const man = await fetch('baked/hall.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!man) { console.warn('hall: baked/hall.json missing'); return; }
    const v = '?v=' + man.version;
    const draco = new DRACOLoader().setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync('baked/hall.glb' + v);
    const bakes = {}, details = {};
    const detailTex = (name) => {
      const d = man.detail && man.detail[name]; if (!d) return null;
      if (!details[name]) {
        const t = details[name] = texLoader.load('baked/' + d.file + v);
        t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping;
      }
      return details[name];
    };
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const key = man.groups[o.name] ? o.name : o.parent && o.parent.name;
      const g = man.groups[key]; if (!g) return;
      const twoUV = !!o.geometry.attributes.uv1;          // uv = tiling stone UVs, uv1 = the bake atlas
      if (!bakes[key]) { const t = bakes[key] = texLoader.load('baked/' + g.file + v); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; t.channel = twoUV ? 1 : 0; }
      const t = bakes[key];
      const det = twoUV ? detailTex(String(o.material && o.material.name || '').replace(/^D_/, '')) : null;
      const m = sonarize(new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 1, metalness: 0, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0, map: det }));
      m.defines = { ...m.defines, CASCADE_EMISSIVE: '', ...(det ? { DETAIL_MAP: '' } : {}) };
      if (key === 'props') m.side = THREE.DoubleSide;
      o.material = m;
      hall.mats.push({ m, scale: g.scale });
      solid.push(o);
      if (key !== 'ground' && key !== 'props') addEdges(o, 30);
    });
    scene.add(gltf.scene);
    const sc = man.scene;
    if (sc) {
      // sunlight beams: one per broken coffer, slanting along the sun
      const sun = new THREE.Vector3(...sc.sun).normalize(), down = new THREE.Vector3(0, -1, 0);
      hall.beams = new THREE.Group(); scene.add(hall.beams);
      sc.holes.forEach((h, i) => {
        const from = new THREE.Vector3(h[0], sc.ceiling + 0.4, h[2]);
        const len = (from.y - sc.floor) / -sun.y, to = from.clone().addScaledVector(sun, len);
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.95, len, 20, 1, true), shaftMat);
        b.position.lerpVectors(from, to, 0.5); b.quaternion.setFromUnitVectors(down.clone().negate(), from.clone().sub(to).normalize());
        b.rotation.y += i; b.raycast = () => {}; hall.beams.add(b);
      });
      // a glow where the light breaks in at the ceiling
      hall.skyGlow = sc.holes.map((h) => {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: new THREE.Color(0.55, 0.9, 0.95), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }));
        sp.position.set(h[0], sc.ceiling - 0.3, h[2]); sp.scale.setScalar(3.2); sp.raycast = () => {}; scene.add(sp); return sp.material;
      });
      // the fire in the bowl
      const fireMat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
        uniforms: { uTime: PU.uTime, uA: { value: 0 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform float uTime; uniform float uA; varying vec2 vUv;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
          float fbm(vec2 p){ return 0.55 * n(p) + 0.3 * n(p * 2.1) + 0.15 * n(p * 4.3); }
          void main(){
            float x = (vUv.x - 0.5) * 2.0, y = vUv.y;
            float q = fbm(vec2(x * 2.2, y * 3.2 - uTime * 2.4));
            float w = pow(1.0 - y, 0.9) * 0.62 * (0.65 + 0.7 * q);
            float d = abs(x + (q - 0.5) * 0.5 * y) / max(w, 1e-3);
            float f = smoothstep(1.0, 0.15, d) * smoothstep(0.0, 0.06, y) * smoothstep(1.0, 0.35, y + (q - 0.5) * 0.4);
            vec3 col = mix(vec3(1.0, 0.3, 0.04), vec3(1.0, 0.86, 0.55), smoothstep(0.35, 0.95, f));
            gl_FragColor = vec4(col * f * uA * 2.2, 1.0); }`,
      });
      hall.fire = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.35).translate(0, 0.62, 0), fireMat);
      hall.fire.position.set(...sc.fire); hall.fire.position.y += 0.08; hall.fire.raycast = () => {}; scene.add(hall.fire);
      hall.fireGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: new THREE.Color(1.0, 0.55, 0.2), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }));
      hall.fireGlow.position.set(sc.fire[0], sc.fire[1] + 0.5, sc.fire[2]); hall.fireGlow.scale.setScalar(2.6); hall.fireGlow.raycast = () => {}; scene.add(hall.fireGlow);
      // a few dark fish circling through the light
      const fishMat = new THREE.MeshBasicMaterial({ color: 0x0b1516, transparent: true, opacity: 0 });
      const body = new THREE.SphereGeometry(1, 16, 10).scale(0.42, 0.1, 0.05);
      const tail = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.2, 0.11, 0), new THREE.Vector3(0.2, -0.11, 0)]);
      hall.fish = [[2.4, 4.6, 0.11, 0], [1.6, 3.9, -0.08, 2.1], [2.9, 5.2, 0.07, 4.0]].map(([r, y, w, ph]) => {
        const g = new THREE.Group(); g.add(new THREE.Mesh(body, fishMat));
        const t = new THREE.Mesh(tail, fishMat); t.position.x = 0.38; g.add(t); g.userData = { r, y, w, ph, t };
        g.traverse((o) => { o.raycast = () => {}; }); scene.add(g); return g;
      });
      hall.fishMat = fishMat;
    }
    // light glowing in the water around each lamp, so it blends into the air instead of stopping at the stone
    hall.halos = (man.lamps || []).map(({ pos, color }) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: new THREE.Color(...color), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }));
      sp.position.set(pos[0], pos[1] + 1.6, pos[2]); sp.scale.set(3.2, 5.5, 1); sp.raycast = () => {}; scene.add(sp);
      return sp;
    });
    hall.ready = true;
  })();
}

/* ============================== trident ============================== */
// Deliberately chunky and a little exaggerated: thick bevelled gold, curved barbed prongs, a teal Atlantean gem.
const pmrem = new THREE.PMREMGenerator(renderer);
const goldEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; // reflections for the gold only
pmrem.dispose();
const goldMat = sonarize(new THREE.MeshStandardMaterial({ color: '#ffbf3c', metalness: 1, roughness: 0.22, envMap: goldEnv, envMapIntensity: 0.05, emissive: '#000000', emissiveIntensity: 0 }), GOLD.clone());
const darkGoldMat = new THREE.MeshStandardMaterial({ color: '#a8701c', metalness: 1, roughness: 0.55, envMap: goldEnv, envMapIntensity: 0.035, emissive: '#000000', emissiveIntensity: 0 });
const gemMat = new THREE.MeshStandardMaterial({ color: '#0c3a40', emissive: '#4ff2ff', emissiveIntensity: 0.45, roughness: 0.1, metalness: 0 });
const trident = new THREE.Group();
{
  const mid = new THREE.Group(); mid.rotation.z = Math.PI / 2; trident.add(mid);
  const inner = new THREE.Group(); inner.rotation.x = Math.PI / 2; mid.add(inner); // built along +Y, points along +Z, head flat face along local X
  const mesh = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); inner.add(m); return m; };
  const EX = { depth: 0.05, bevelEnabled: true, bevelThickness: 0.026, bevelSize: 0.018, bevelSegments: 3, curveSegments: 18 };
  const extrude = (shape) => { const g = new THREE.ExtrudeGeometry(shape, EX); g.translate(0, 0, -0.025); return g; };
  const HEAD = 0.74;
  // crescent crossbar
  const bar = new THREE.Shape();
  bar.moveTo(-0.35, 0.07); bar.quadraticCurveTo(0, -0.17, 0.35, 0.07);
  bar.lineTo(0.32, 0.17); bar.quadraticCurveTo(0, -0.05, -0.32, 0.17); bar.closePath();
  mesh(extrude(bar), goldMat, 0, HEAD, 0);
  // centre blade with barbs
  const blade = new THREE.Shape();
  blade.moveTo(-0.055, 0.0); blade.lineTo(-0.055, 0.42); blade.lineTo(-0.14, 0.39); blade.lineTo(-0.05, 0.54);
  blade.quadraticCurveTo(-0.03, 0.72, 0, 0.9); blade.quadraticCurveTo(0.03, 0.72, 0.05, 0.54);
  blade.lineTo(0.14, 0.39); blade.lineTo(0.055, 0.42); blade.lineTo(0.055, 0.0); blade.closePath();
  mesh(extrude(blade), goldMat, 0, HEAD, 0);
  // curved side prongs
  for (const sx of [-1, 1]) {
    const p = new THREE.Shape();
    p.moveTo(sx * 0.35, 0.09); p.quadraticCurveTo(sx * 0.5, 0.38, sx * 0.37, 0.76);
    p.lineTo(sx * 0.31, 0.52); p.lineTo(sx * 0.21, 0.49); p.lineTo(sx * 0.29, 0.42);
    p.quadraticCurveTo(sx * 0.33, 0.25, sx * 0.24, 0.12); p.closePath();
    mesh(extrude(p), goldMat, 0, HEAD, 0);
  }
  // collar + gem
  mesh(new THREE.CylinderGeometry(0.075, 0.05, 0.16, 20), goldMat, 0, HEAD - 0.06, 0);
  mesh(new THREE.TorusGeometry(0.07, 0.018, 10, 24), darkGoldMat, 0, HEAD - 0.14, 0).rotation.x = Math.PI / 2;
  const gem = mesh(new THREE.OctahedronGeometry(0.075, 0), gemMat, 0, HEAD + 0.03, 0); gem.scale.set(0.8, 1.1, 1.3);
  // shaft with bands and a wrapped grip
  mesh(new THREE.CylinderGeometry(0.03, 0.034, 1.78, 16), goldMat, 0, -0.2, 0);
  for (const y of [0.5, 0.42, 0.0, -0.5, -0.58]) mesh(new THREE.TorusGeometry(0.037, 0.011, 8, 20), darkGoldMat, 0, y, 0).rotation.x = Math.PI / 2;
  mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.42, 16), darkGoldMat, 0, -0.27, 0);
  mesh(new THREE.ConeGeometry(0.06, 0.16, 16), goldMat, 0, -1.14, 0).rotation.x = Math.PI;
  mesh(new THREE.OctahedronGeometry(0.035, 0), gemMat, 0, -1.24, 0);
}
const tridentLight = new THREE.PointLight('#ffd49a', 0, 4.5, 2);
tridentLight.position.set(0, 0.15, 1.4); trident.add(tridentLight);
const HOLD = new THREE.Vector3(0.74, -0.9, -1.8);
// held pose: leaning up and to the left from the bottom-right corner, head facing the viewer
// head points along `dir` (camera space), flat side turned toward the viewer
const _hx = new THREE.Vector3(), _hy = new THREE.Vector3(), _hz = new THREE.Vector3(), _hm = new THREE.Matrix4();
function holdQuat(dir, out) {
  _hz.copy(dir).normalize();
  _hx.set(0, 0, 1).addScaledVector(_hz, -_hz.z).normalize();
  _hy.crossVectors(_hz, _hx);
  return out.setFromRotationMatrix(_hm.makeBasis(_hx, _hy, _hz));
}
const HOLD_Q = holdQuat(new THREE.Vector3(-0.32, 0.86, -0.4), new THREE.Quaternion());
const aimQ = new THREE.Quaternion(), aimDir = new THREE.Vector3();
function holdTrident() {
  camera.add(trident);
  trident.position.copy(HOLD); trident.quaternion.copy(HOLD_Q); trident.scale.setScalar(0.48);
}
holdTrident();

/* ============================== post ============================== */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
gtao.updateGtaoMaterial({ radius: 0.7, distanceExponent: 1.2, thickness: 1, scale: 1.1 });
gtao.blendIntensity = 1;
gtao.enabled = false;
composer.addPass(gtao);
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.85, 0.55, HALL ? 0.6 : 0.35);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uShake: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform float uShake; varying vec2 vUv;
    void main(){
      vec2 uv = vUv + vec2(sin(vUv.y * 30.0 + uTime * 1.3), cos(vUv.x * 24.0 + uTime)) * 0.0008;   // faint water wobble
      vec2 c = uv - 0.5; float r = length(c); float ca = 0.0006 + uShake * 0.01;
      vec3 col = vec3(texture2D(tDiffuse, uv - c * ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv + c * ca).b);
      col = max(col - 0.01, 0.0) * 1.02;                                   // crush the blacks a touch
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col += vec3(-0.004, 0.018, 0.03) * (1.0 - smoothstep(0.0, 0.45, l)); // cold teal shadows
      col += vec3(0.035, 0.018, -0.012) * smoothstep(0.45, 1.0, l);        // warm highlights
      col = mix(vec3(l), col, 0.86);                                       // a little desaturated, like film
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.35);                 // gentle S-curve
      col *= mix(1.0, 0.45, smoothstep(0.35, 1.0, r));                     // soft lens vignette
      float g = fract(sin(dot(uv * vec2(1931.0, 1087.0) + fract(uTime * 7.0) * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
      col += (g - 0.5) * 0.018 * (1.0 - l * 0.6);                          // film grain, strongest in the shadows
      gl_FragColor = vec4(col, 1.0);
    }`,
});
composer.addPass(grade);

/* ============================== sound ============================== */
const audio = (() => {
  let ctx, master, verb, wet;
  function init() {
    if (ctx) return;
    ctx = new AudioContext();
    master = ctx.createBiquadFilter(); master.type = 'lowpass'; master.frequency.value = 2600;
    const out = ctx.createGain(); out.gain.value = 0.9; master.connect(out).connect(ctx.destination);
    verb = ctx.createConvolver();
    const len = ctx.sampleRate * 4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    verb.buffer = ir; wet = ctx.createGain(); wet.gain.value = 0.55; verb.connect(wet).connect(master);
    // drone
    const nb = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), nd = nb.getChannelData(0); let last = 0;
    for (let i = 0; i < nd.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; nd[i] = last * 3.5; }
    const src = ctx.createBufferSource(); src.buffer = nb; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180;
    const g = ctx.createGain(); g.gain.value = 0.35; src.connect(lp).connect(g).connect(master); src.start();
  }
  function bus(pan) {
    const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1);
    p.connect(master); p.connect(verb); return p;
  }
  function env(node, t0, a, peak, d) { node.gain.setValueAtTime(0.0001, t0); node.gain.exponentialRampToValueAtTime(peak, t0 + a); node.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d); }
  return {
    init,
    bang(pan, vol, delay = 0) {
      if (!ctx) return; const t = ctx.currentTime + delay, out = bus(pan);
      const o = ctx.createOscillator(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.4);
      const g = ctx.createGain(); env(g, t, 0.005, 0.9 * vol, 0.6); o.connect(g).connect(out); o.start(t); o.stop(t + 0.8);
      const n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4);
      n.buffer = b; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.8;
      const ng = ctx.createGain(); ng.gain.value = 0.5 * vol; n.connect(bp).connect(ng).connect(out); n.start(t);
    },
    ping(pan, vol, delay = 0) {
      if (!ctx) return; const t = ctx.currentTime + delay, out = bus(pan);
      for (const [f, v] of [[1180, 1], [1770, 0.35]]) {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.82, t + 1.6);
        const g = ctx.createGain(); env(g, t, 0.01, 0.16 * vol * v, 1.8); o.connect(g).connect(out); o.start(t); o.stop(t + 2);
      }
    },
    chime(pan, vol, delay = 0) {
      if (!ctx) return; const t = ctx.currentTime + delay, out = bus(pan);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
        const g = ctx.createGain(); env(g, t + i * 0.07, 0.02, 0.09 * vol, 2.2); o.connect(g).connect(out); o.start(t + i * 0.07); o.stop(t + 3);
      });
    },
    whoosh() {
      if (!ctx) return; const t = ctx.currentTime;
      const n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / d.length) * Math.PI);
      n.buffer = b; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2; bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(1400, t + 0.4);
      const g = ctx.createGain(); g.gain.value = 0.25; n.connect(bp).connect(g).connect(master); n.start(t);
    },
    swell() {
      if (!ctx) return; const t = ctx.currentTime, out = bus(0);
      [130.81, 196, 261.63, 329.63, 392].forEach((f, i) => {
        const o = ctx.createOscillator(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = f;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 2.5 + i * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 9);
        o.connect(g).connect(out); o.start(t); o.stop(t + 9.5);
      });
    },
  };
})();

/* ============================== HUD ============================== */
const ui = { depth: $('depth'), coords: $('coords'), clock: $('clock'), tstate: $('tstate'), charge: $('charge'), toast: $('toast'), objective: $('objective') };
let toastTimer;
function toast(msg, gold = false, ms = 2600) {
  ui.toast.textContent = msg; ui.toast.classList.toggle('gold', gold); ui.toast.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => ui.toast.classList.remove('on'), ms);
}

/* ============================== input (fixed view, aim with the cursor) ============================== */
let started = false, mx = 0, my = 0;
const mouseNdc = new THREE.Vector2();
addEventListener('keydown', (e) => { if (e.code === 'KeyR' && started) newDive(); });
addEventListener('pointermove', (e) => {
  mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5;
  mouseNdc.set(mx * 2, -my * 2);
  ui.coords.textContent = `X ${(mx + 0.5).toFixed(3)} · Y ${(my + 0.5).toFixed(3)}`;
});

// "Hold to dive", like the reference site's hold-to-enter
{
  const btn = $('dive'), fill = btn.querySelector('.fill'); let t0 = 0, raf;
  const tick = () => { const k = clamp((performance.now() - t0) / 900, 0, 1); fill.style.width = k * 100 + '%'; if (k < 1) raf = requestAnimationFrame(tick); else btn.dataset.ready = '1'; };
  const down = (e) => { e.preventDefault(); t0 = performance.now(); btn.dataset.ready = ''; raf = requestAnimationFrame(tick); };
  const up = () => {
    cancelAnimationFrame(raf);
    if (btn.dataset.ready) { $('intro').hidden = true; audio.init(); beginDescent(); }
    else fill.style.width = '0';
  };
  btn.addEventListener('pointerdown', down); btn.addEventListener('pointerup', up); btn.addEventListener('pointerleave', () => { cancelAnimationFrame(raf); if (!btn.dataset.ready) fill.style.width = '0'; });
}

/* ============================== throwing ============================== */
let charging = false, charge = 0;
const ray = new THREE.Raycaster(); ray.far = 75;
const T_STATE = { held: 0, out: 1, stuck: 2, back: 3 };
const throwS = { s: T_STATE.held, t: 0, dur: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), dir: new THREE.Vector3(), hit: null, power: 0 };

canvas.addEventListener('pointerdown', (e) => { if (!started || e.button !== 0) return; if (throwS.s === T_STATE.held) { charging = true; charge = 0; } });
addEventListener('pointerup', (e) => { if (!started || e.button !== 0 || !charging) return; charging = false; throwTrident(Math.max(0.15, charge)); });

function throwTrident(power) {
  creep();
  ray.setFromCamera(mouseNdc, camera);
  const dir = ray.ray.direction.clone();
  const hits = ray.intersectObjects(solid, false);
  const hit = hits[0] || null;
  const start = new THREE.Vector3(); trident.getWorldPosition(start);
  camera.remove(trident); scene.add(trident); trident.position.copy(start); trident.scale.setScalar(1);
  const to = hit ? hit.point.clone().addScaledVector(dir, -1.5) : camera.position.clone().addScaledVector(dir, 40);
  Object.assign(throwS, { s: T_STATE.out, t: 0, dur: Math.max(0.12, start.distanceTo(to) / (34 + power * 26)), hit, power });
  throwS.from.copy(start); throwS.to.copy(to); throwS.dir.copy(dir);
  trident.lookAt(to);
  audio.whoosh();
  ui.tstate.textContent = 'IN FLIGHT';
}

let shake = 0, found = false, lit = 0, litTarget = 0, heartFlash = 0, throws = 0;
const tmp = new THREE.Vector3(), right = new THREE.Vector3();
function panOf(p) { tmp.copy(p).sub(camera.position).normalize(); right.set(1, 0, 0).applyQuaternion(camera.quaternion); return tmp.dot(right) * 0.85; }

function onImpact() {
  const h = throwS.hit; throws++;
  if (!h) { toast('[ NO ECHO ] nothing out there'); return; }
  const radius = 5 + throwS.power * 7;
  const p = emitPulse(h.point, radius); p.heartHeard = false;
  const d = camera.position.distanceTo(h.point);
  const vol = clamp(1.4 - d / 45, 0.25, 1.2);
  // sound takes time to reach you (exaggerated), then a fainter return bounces back
  const lag = d * 0.03;
  audio.bang(panOf(h.point), vol, lag); audio.ping(panOf(h.point), vol, lag + 0.04); audio.ping(panOf(h.point), vol * 0.35, lag * 2 + 0.25);
  tryBreak(h.object, throwS.dir, throwS.power);
  tutorial('impact');
  shake = Math.max(shake, clamp(0.8 - d / 30, 0, 0.8) * (0.5 + throwS.power));
  const hd = h.point.distanceTo(tmp.copy(heart.position).setY(heart.position.y + 0.5));
  if (!found && hd < 2.1) discover();
}

function discover() {
  found = true; setTimeout(() => { litTarget = 1; }, 700);
  const at = heart.position.clone().setY(heart.position.y + 0.6);
  emitPulse(at, 55);
  heartFlash = 2;
  audio.chime(panOf(at), 1.3); audio.swell();
  startCascade(at);
  tutorial('found');
  toast('[ HEART FOUND ] The city remembers the light.', true, 6000);
  ui.objective.innerHTML = `The Heart was <span class="gold">${SPOTS[spotIndex].where}</span>.<br><span class="dim">Press R to dive again.</span>`;
}

function newDive() {
  found = false; litTarget = 0; heartFlash = 0;
  spotIndex = (spotIndex + 1 + Math.floor(Math.random() * (SPOTS.length - 1))) % SPOTS.length;
  placeHeart();
  for (const p of pulses) p.t = -1;
  throws = 0; placeWatcher(0);
  for (const st of statues) if (st !== watcher) st.fig.rotation.y = Math.PI;
  ui.objective.innerHTML = 'Find the Heart of Atlantis.<br><span class="dim">Everything echoes blue.<br>The Heart echoes gold.</span>';
  toast('[ NEW DIVE ] The Heart has moved.');
}

/* ============================== falling stone (visual only) ============================== */
const falling = [];
const groundAt = (x, z) => (Math.abs(x - T.cx) < 8.3 && Math.abs(z - T.cz) < 13.3 ? T.top : 0);
function drop(obj, v, rest) { falling.push({ obj, v, w: new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3), rest, bounced: false }); }
function tryBreak(obj, dir, power) {
  if (power < 0.55) return;
  let g = obj; while (g && !g.userData.col) g = g.parent;
  if (!g || !g.userData.col.free || g.userData.col.fallen) return;
  const c = g.userData.col; c.fallen = true;
  const push = new THREE.Vector3(dir.x, 0, dir.z).normalize().multiplyScalar(1.6 + power * 1.5);
  if (c.top.length) {
    for (const [piece, half] of c.top) { world.attach(piece); drop(piece, push.clone().add(new THREE.Vector3((Math.random() - 0.5), 0.6, (Math.random() - 0.5))), half); }
  } else {
    // already-broken stump: knock chunks off the top
    const topY = g.position.y + 0.6 + c.h - 0.6;
    for (let i = 0; i < 3; i++) {
      const s = 0.22 + Math.random() * 0.2;
      const m = add(new THREE.Mesh(rock([s * 1.3, s, s * 1.1], 60 + i), MAT.rock)); addEdges(m);
      m.position.set(g.position.x + (Math.random() - 0.5) * 0.8, topY, g.position.z + (Math.random() - 0.5) * 0.8);
      drop(m, push.clone().multiplyScalar(0.6).add(new THREE.Vector3((Math.random() - 0.5) * 1.5, 0.8, (Math.random() - 0.5) * 1.5)), s * 0.6);
    }
  }
}
function updateFalling(dt) {
  for (let i = falling.length - 1; i >= 0; i--) {
    const f = falling[i], o = f.obj;
    f.v.y -= 4.5 * dt;                         // slow, heavy, underwater gravity
    f.v.multiplyScalar(Math.exp(-dt * 0.6));
    o.position.addScaledVector(f.v, dt);
    o.rotation.x += f.w.x * dt; o.rotation.y += f.w.y * dt; o.rotation.z += f.w.z * dt;
    const floor = groundAt(o.position.x, o.position.z) + f.rest;
    if (o.position.y <= floor) {
      o.position.y = floor;
      if (!f.bounced) {
        f.bounced = true;
        const d = camera.position.distanceTo(o.position);
        audio.bang(panOf(o.position), clamp(1 - d / 50, 0.15, 0.8), d * 0.03);
        const p = emitPulse(o.position.clone(), 4.5); p.heartHeard = true;   // falling stone makes its own small echo
        f.v.set(f.v.x * 0.35, Math.abs(f.v.y) * 0.22, f.v.z * 0.35); f.w.multiplyScalar(0.4);
      } else {
        // settle flat-ish and stop
        o.rotation.x = Math.round(o.rotation.x / (Math.PI / 2)) * (Math.PI / 2);
        o.rotation.z = Math.round(o.rotation.z / (Math.PI / 2)) * (Math.PI / 2);
        falling.splice(i, 1);
        renderer.shadowMap.needsUpdate = true;
      }
    }
  }
}

/* ============================== statues that move when you're not looking ============================== */
function unlit(st) {
  for (const p of pulses) if (p.t >= 0 && p.o.distanceTo(st.g.position) < p.r + 1.5) return false;
  return true;
}
function creep() {
  if (found || throws < 1) return;
  for (const st of statues) {
    if (st === watcher || !unlit(st) || Math.random() > 0.35) continue;
    const face = Math.atan2(CAM.x - st.x, CAM.z - st.z) - st.g.rotation.y;
    let cur = st.fig.rotation.y, diff = Math.atan2(Math.sin(face - cur), Math.cos(face - cur));
    st.fig.rotation.y = cur + Math.sign(diff) * Math.min(Math.abs(diff), 0.9 + Math.random() * 0.9);
  }
  if (watcher.step >= 0 && watcher.step < WATCH.length - 1 && unlit(watcher) && Math.random() < 0.4) placeWatcher(watcher.step + 1);
}

/* ============================== the relight cascade ============================== */
let relitAt = -1;
const relitFrom = new THREE.Vector3(), camShift = new THREE.Vector3(), camShiftTarget = new THREE.Vector3();
function startCascade(at) {
  relitAt = time; relitFrom.copy(at);
  const wp = new THREE.Vector3();
  for (const m of glowMats) { m.userData.mesh.getWorldPosition(wp); m.userData.delay = 0.4 + wp.distanceTo(at) / 9; }
  for (const l of templeLights) l.userData.delay = 0.8 + l.position.distanceTo(at) / 9;
  for (const u of UP) u.delay = 0.5 + u.l.position.distanceTo(at) / 9;
  setTimeout(() => { const p = emitPulse(at.clone(), 32); p.heartHeard = true; }, 700);
  setTimeout(() => { const p = emitPulse(at.clone(), 45); p.heartHeard = true; }, 1400);
  camShiftTarget.copy(at).sub(CAM).multiplyScalar(0.07).setY(-0.4);
  placeWatcher(-1);   // in the light, it's gone
}
function lampK(m) {
  if (!found || relitAt < 0) return lit;
  const k = clamp((time - relitAt - m.userData.delay) / 0.5, 0, 1);
  const flick = k > 0 && k < 1 ? (Math.sin(time * 70 + m.userData.delay * 9) > 0 ? 1 : 0.25) : 1;
  return k * flick;
}

/* ============================== descent intro ============================== */
let introT = -1;
const START = new THREE.Vector3(0, 48, 46), LOOK_START = new THREE.Vector3(0, 30, -14);
if (HALL) { START.set(0.15, 6.2, 14.6); LOOK_START.set(0.3, 5.0, -4.0); }   // drift down from just under the ceiling
const SURFACE_FOG = new THREE.Color('#0d4a63');
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function beginDescent() {
  introT = 0; document.body.classList.add('descending');
  camera.position.copy(START);
}
addEventListener('pointerdown', () => { if (introT >= 0 && introT < 0.98) introT = 0.98; });
function endDescent() {
  introT = -1; started = true; document.body.classList.remove('descending');
  tutorial('start');
}

/* ============================== first dive teaches by doing ============================== */
const tut = { on: !localStorage.getItem('atl-taught'), heard: false, hinted: false };
if (tut.on) { spotIndex = 4; placeHeart(); }
function tutorial(ev) {
  if (!tut.on) { if (ev === 'start') toast('Aim with the cursor. Hold click to charge, release to throw.', false, 4600); return; }
  if (ev === 'start') toast('It’s dark down here. Click anywhere to throw the trident.', false, 1e9);
  else if (ev === 'impact' && throws === 1) toast('The echo shows what’s there, then it fades. Hold the click longer for a bigger echo.', false, 6500);
  else if (ev === 'impact' && throws >= 3 && !tut.heard && !tut.hinted) { tut.hinted = true; toast('Listen for gold. Try near the statues.', false, 5000); }
  else if (ev === 'heard' && !tut.heard) { tut.heard = true; setTimeout(() => toast('Something answered in gold. Throw right at it.', true, 6000), 900); }
  else if (ev === 'found') { tut.on = false; localStorage.setItem('atl-taught', '1'); }
}

/* ============================== lab: echo styles ============================== */
const STYLES = ['Holo grid', 'Point cloud', 'Contours', 'Synthwave', 'Ripple', 'CRT hologram', 'Holo cloud'];
const RING = [0xdbf2ff, 0xdbf2ff, 0xdbf2ff, 0xff4fc0, 0xdbf2ff, 0x8cf2ff, 0xdbf2ff];
const params = new URLSearchParams(location.search);
function setStyle(n) {
  n = clamp(n | 0, 1, STYLES.length);
  PU.uStyle.value = n;
  for (const sh of shells) sh.material.uniforms.uC.value.set(RING[n - 1]);
  document.querySelectorAll('#lab button[data-n]').forEach((b) => b.classList.toggle('on', +b.dataset.n === n));
  const u = new URL(location.href); u.searchParams.set('echo', n); history.replaceState(null, '', u);
}
let reveal = false;
const marker = document.createElement('div'); marker.id = 'marker'; marker.hidden = true; marker.innerHTML = '<i></i><span></span>'; document.body.appendChild(marker);
function toggleReveal() {
  reveal = !reveal;
  $('reveal').classList.toggle('on', reveal);
  if (reveal) toast(`[ HEART ] ${SPOTS[spotIndex].where}`, true, 3500);
}
function testThrow() {
  if (!started || throwS.s !== T_STATE.held) return;
  const keep = mouseNdc.clone(); mouseNdc.set(0, -0.12); throwTrident(0.8); mouseNdc.copy(keep);
}
if (params.has('lab')) {
  const bar = document.createElement('nav'); bar.id = 'lab';
  bar.innerHTML = '<span class="dim">[ LAB ] ECHO</span>' + STYLES.map((n, i) => `<button data-n="${i + 1}">${i + 1} ${n}</button>`).join('') + '<button id="labT">T test throw</button>';
  document.body.appendChild(bar);
  bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.n) setStyle(+b.dataset.n); else testThrow(); });
  addEventListener('keydown', (e) => {
    if (e.code.startsWith('Digit')) setStyle(+e.code.slice(5));
    if (e.code === 'KeyT') testThrow();
    if (e.code === 'KeyB' && BAKE.ready) { BAKE.on = 1 - BAKE.on; toast(`[ BAKED LIGHT ] ${BAKE.on ? 'ON' : 'OFF (realtime only)'}`); }
  });
}
setStyle(+params.get('echo') || 7);
addEventListener('keydown', (e) => { if (e.code === 'KeyH' && started) toggleReveal(); });
$('reveal').addEventListener('click', () => { if (started) toggleReveal(); });

/* ============================== loop ============================== */
const clock = new THREE.Clock();
let time = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05); time += dt;

  // fixed view with a little parallax from the cursor
  camShift.lerp(found ? camShiftTarget : tmp.set(0, 0, 0), 1 - Math.exp(-dt * 0.5));
  if (introT >= 0) {
    introT = Math.min(1, introT + dt / 7);
    const e = ease(introT);
    camera.position.lerpVectors(START, CAM, e);
    camera.lookAt(tmp.lerpVectors(LOOK_START, LOOK, e));
    if (introT >= 1) endDescent();
  } else {
    tmp.set(CAM.x + mx * 1.4, CAM.y - my * 0.6, CAM.z).add(camShift);
    camera.position.lerp(tmp, 1 - Math.exp(-dt * 2.5));
    camera.position.y += Math.sin(time * 0.9) * 0.01;
    camera.lookAt(tmp.copy(LOOK).add(camShift));
  }
  camera.rotateZ(Math.sin(time * 0.6) * 0.004);
  if (shake > 0) { camera.rotateX((Math.random() - 0.5) * shake * 0.02); camera.rotateY((Math.random() - 0.5) * shake * 0.02); shake *= Math.exp(-dt * 6); }
  camera.updateMatrixWorld();

  // charge
  if (charging) charge = clamp(charge + dt / 0.9, 0, 1);
  ui.charge.style.width = (charging ? charge : throwS.s === T_STATE.held ? 0 : 0) * 100 + '%';
  if (throwS.s === T_STATE.held) {
    trident.position.set(HOLD.x, HOLD.y - charge * 0.05 * +charging, HOLD.z + (charging ? charge * 0.3 : 0) + Math.sin(time * 1.4) * 0.01);
    // lean the head toward the cursor (camera space), keeping it tipped upward so it stays in the corner
    aimDir.set(mouseNdc.x * 7 - HOLD.x, mouseNdc.y * 4 - HOLD.y + 4, -10 - HOLD.z);
    trident.quaternion.slerp(holdQuat(aimDir, aimQ), 1 - Math.exp(-dt * 10));
  }

  // trident flight
  if (throwS.s === T_STATE.out) {
    throwS.t += dt; const k = clamp(throwS.t / throwS.dur, 0, 1);
    trident.position.lerpVectors(throwS.from, throwS.to, k);
    trident.position.y += Math.sin(k * Math.PI) * throwS.from.distanceTo(throwS.to) * 0.015;
    if (k >= 1) { throwS.s = T_STATE.stuck; throwS.t = 0; onImpact(); ui.tstate.textContent = throwS.hit ? 'STUCK' : 'RETURNING'; if (!throwS.hit) throwS.t = 1; }
  } else if (throwS.s === T_STATE.stuck) {
    throwS.t += dt;
    if (throwS.t < 0.25) trident.rotateZ(Math.sin(throwS.t * 90) * 0.01 * (1 - throwS.t * 4));
    if (throwS.t > 1.25) { throwS.s = T_STATE.back; throwS.t = 0; throwS.from.copy(trident.position); ui.tstate.textContent = 'RETURNING'; audio.whoosh(); }
  } else if (throwS.s === T_STATE.back) {
    throwS.t += dt; const k = clamp(throwS.t / 0.5, 0, 1), e = k * k * (3 - 2 * k);
    const hand = camera.localToWorld(HOLD.clone());
    trident.position.lerpVectors(throwS.from, hand, e);
    trident.lookAt(throwS.from); trident.rotateY(Math.PI);
    if (k >= 1) { scene.remove(trident); holdTrident(); throwS.s = T_STATE.held; ui.tstate.textContent = 'READY'; }
  }

  // pulses
  for (let i = 0; i < MAXP; i++) {
    const p = pulses[i];
    if (p.t >= 0) {
      p.t += dt;
      const R = p.t * SPEED;
      if (p.t > p.r / SPEED + 3) p.t = -1;
      // the Heart answers in gold when a wave reaches it
      if (!p.heartHeard && p.t >= 0 && R >= heart.position.distanceTo(p.o) && heart.position.distanceTo(p.o) < p.r * 0.95) {
        p.heartHeard = true;
        if (!found) { heartFlash = Math.max(heartFlash, 1 - heart.position.distanceTo(p.o) / p.r * 0.6); audio.chime(panOf(heart.position), 0.5, 0.15 + camera.position.distanceTo(heart.position) * 0.03); tutorial('heard'); }
      }
      shells[i].visible = p.t >= 0 && R < p.r;
      if (shells[i].visible) { shells[i].position.copy(p.o); shells[i].scale.setScalar(Math.max(R, 0.01)); shells[i].material.uniforms.uA.value = 0.5 * (1 - R / p.r); }
    } else shells[i].visible = false;
    PU.uPulseT.value[i] = p.t; PU.uPulseR.value[i] = p.r;
  }

  updateFalling(dt);

  // the Heart
  heartFlash = found ? Math.max(heartFlash * Math.exp(-dt * 0.8), 1.2) : heartFlash * Math.exp(-dt * 1.6);
  if (reveal && !found) heartFlash = Math.max(heartFlash, 1.3);
  crystalMat.emissiveIntensity = (heartFlash * 2.2 + (found ? Math.sin(time * 2) * 0.2 : 0)) * (HALL ? 0.4 : 1);
  heartLight.intensity = heartFlash * (found ? 14 : 8) * (HALL ? 0.5 : 1);
  if (hall.heartCore) { const f = Math.min(heartFlash, 1.4); hall.heartCore.opacity = 0.55 * f; hall.heartHaze.opacity = 0.16 * f * (1 + (found ? Math.sin(time * 1.3) * 0.08 : 0)); }
  const showBeam = reveal && !found;
  beam.material.uniforms.uA.value = lerp(beam.material.uniforms.uA.value, showBeam ? 1 : 0, 1 - Math.exp(-dt * 4)); beam.material.uniforms.uTime.value = time;
  marker.hidden = !showBeam;
  if (showBeam) {
    const hp = tmp.copy(heart.position).setY(heart.position.y + 0.8);
    const dist = camera.position.distanceTo(hp);
    hp.project(camera);
    const behind = hp.z > 1;
    let sx = behind ? -hp.x : hp.x, sy = behind ? -hp.y : hp.y;
    const off = behind || Math.abs(sx) > 0.92 || Math.abs(sy) > 0.88;
    sx = clamp(sx, -0.92, 0.92); sy = clamp(sy, -0.88, 0.88);
    marker.style.left = ((sx + 1) / 2) * innerWidth + 'px'; marker.style.top = ((1 - sy) / 2) * innerHeight + 'px';
    marker.classList.toggle('edge', off);
    marker.lastChild.textContent = `HEART · ${dist.toFixed(0)}M`;
  }
  heart.children.forEach((m, i) => { if (i < 4) m.rotation.y += dt * 0.05 * (i + 1) * (found ? 3 : 1); });

  // relight
  lit = lerp(lit, litTarget, 1 - Math.exp(-dt * (litTarget ? 0.45 : 2.5)));
  // with the bake on, the ruins get their light from the lightmaps; realtime lights stay for the
  // things that move (statues, trident, models) and for highlights on the stone
  const bk = BAKE.ready ? BAKE.on : 0;
  hemi.intensity = lerp(0.015, HALL ? 0.05 : lerp(0.07, 0.14, bk), lit);
  sun.intensity = HALL ? 0 : lerp(0, lerp(0.45, 0.12, bk), lit);
  for (const h of hall.mats) h.m.emissiveIntensity = h.scale * hall.gain * lit;
  if (hall.shaft) hall.shaft.uniforms.uOpacity.value = lerp(0.0, 0.16, lit);
  if (hall.skyGlow) for (const g of hall.skyGlow) g.opacity = 0.22 * lit;
  if (hall.fire) {
    hall.fire.material.uniforms.uA.value = lit; hall.fire.visible = lit > 0.01;
    hall.fire.rotation.y = Math.atan2(camera.position.x - hall.fire.position.x, camera.position.z - hall.fire.position.z);
    hall.fireGlow.material.opacity = (0.5 + Math.sin(time * 9) * 0.04 + Math.sin(time * 23) * 0.03) * lit;
  }
  if (hall.fish) {
    hall.fishMat.opacity = lit;
    for (const f of hall.fish) {
      const u = f.userData, a = time * u.w + u.ph;
      f.position.set(1.0 + Math.cos(a) * u.r, u.y + Math.sin(a * 1.7) * 0.25, -1.5 + Math.sin(a) * u.r * 0.7);
      const vx = -Math.sin(a) * u.w, vz = Math.cos(a) * 0.7 * u.w; f.rotation.y = Math.atan2(vz, -vx); u.t.rotation.y = Math.sin(time * 7 + u.ph) * 0.45;
    }
  }
  for (const sp of hall.halos || []) {
    const k = found && relitAt >= 0 ? clamp((time - relitAt - 0.3 - sp.position.distanceTo(relitFrom) / 7) / 1.2, 0, 1) : lit;
    sp.material.opacity = 0.16 * k * lit;
  }
  PU.uBakeOn.value = bk;
  PU.uCasc.value.set(relitFrom.x, relitFrom.y, relitFrom.z, found && relitAt >= 0 ? time - relitAt : -1);
  for (const b of BAKE.mats) { b.m.lightMapIntensity = Math.PI * b.sa * BAKE.gainA * lit * bk; b.m.userData.uLMBk.value = Math.PI * b.sb * BAKE.gainB; }
  scene.fog.color.lerpColors(DARK_FOG, LIT_FOG, lit); scene.background.copy(scene.fog.color);
  scene.fog.density = lerp(0.055, HALL ? 0.03 : lerp(0.042, 0.027, bk), lit);   // clearer water once relit, so the baked light reads
  for (const l of templeLights) l.intensity = 9 * (bk ? 0.25 : 1) * (found && relitAt >= 0 ? clamp((time - relitAt - l.userData.delay) / 1.2, 0, 1) : lit);
  for (const m of glowMats) m.emissiveIntensity = lerp(0.55 + Math.sin(time * 1.3 + m.id) * 0.08, 4, lampK(m));
  PU.uLit.value = lit;
  gtao.enabled = !HALL && lit > 0.03;   // the hall's bake already has its contact shadows
  rayMat.uniforms.uOpacity.value = lerp(0.05, 0.13, lit);
  snow.uniforms.uBase.value = lerp(0.012, 0.12, lit);
  bloom.strength = HALL ? lerp(0.5, 0.3, lit) : lerp(0.85, 0.8, lit);
  for (const u of UP) { const k = found && relitAt >= 0 ? clamp((time - relitAt - u.delay) / 0.9, 0, 1) : lit; u.l.intensity = u.power * k * (bk ? 0.3 : 1); u.cone.material.uniforms.uOpacity.value = (bk ? 0.09 : 0.2) * k; u.cone.material.uniforms.uTime.value = time; u.sp.material.opacity = 0.85 * k; }

  if (introT >= 0) {
    // sinking from the surface: blue light fades to black as the depth climbs
    const e = ease(introT), k = Math.pow(e, 0.7);
    scene.fog.color.lerpColors(SURFACE_FOG, DARK_FOG, k); scene.background.copy(scene.fog.color);
    scene.fog.density = lerp(0.014, 0.055, k);
    hemi.intensity = lerp(0.9, 0.015, k);
    rayMat.uniforms.uOpacity.value = lerp(0.7, 0.05, e);
    snow.uniforms.uBase.value = lerp(0.2, 0.012, k);
  }

  rayMat.uniforms.uTime.value = time; PU.uTime.value = time; snow.uniforms.uTime.value = time; grade.uniforms.uTime.value = time; grade.uniforms.uShake.value = shake;
  fish(time);

  // HUD
  const p = camera.position;
  ui.depth.textContent = introT >= 0 ? Math.round(404 * ease(introT)) : Math.round(412 + (18 - p.y) * 1.5 - 27);
  const s = Math.floor(time); ui.clock.textContent = [s / 3600, (s / 60) % 60, s % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':');

  composer.render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
});

// debug handle for testing in the console
window.__atl = { camera, pulses, bake: BAKE, hall, scene, emitPulse, heart, discover, newDive, aim(x, y) { mouseNdc.set(x, y); }, fakeThrow(power = 0.8) { throwTrident(power); } };
