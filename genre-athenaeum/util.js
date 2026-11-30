import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

// Same room every visit: one seeded stream instead of Math.random.
export function rng(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function canvasTex(w, h, draw, { repeat = false, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Painted timber: long wandering grain, a few knots, all of it along U.
export function woodTex(seed, base, darks, lights) {
  const r = rng(seed);
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const knots = [...Array(3)].map(() => [r() * w, r() * h, 10 + r() * 14]);
    const bend = (x, y) => {
      for (const [kx, ky, kr] of knots) {
        const dx = (x - kx) / (kr * 3.2), dy = y - ky;
        y += Math.sign(dy || 1) * kr * 1.3 * Math.exp(-dx * dx) * Math.exp(-Math.abs(dy) / (kr * 2));
      }
      return y;
    };
    for (let i = 0; i < 420; i++) {
      const y0 = r() * h, amp = r() * 3, f = 2 + Math.floor(r() * 3), p = r() * 6.3;
      const pal = r() < .6 ? darks : lights;
      g.strokeStyle = pal[Math.floor(r() * pal.length)];
      g.globalAlpha = .06 + r() * .2; g.lineWidth = .6 + r() * 3.2;
      const a = r() < .4 ? 0 : r() * w, b = a === 0 ? w : Math.min(w, a + 100 + r() * 500);
      g.beginPath();
      for (let x = a; x <= b; x += 12) {
        const y = bend(x, y0 + Math.sin(x / w * 6.283 * f + p) * amp);
        x === a ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
    }
    for (const [x, y, k] of knots) for (let q = 1; q > .15; q -= .22) {
      g.globalAlpha = .3; g.strokeStyle = darks[0]; g.lineWidth = 2;
      g.beginPath(); g.ellipse(x, y, k * 1.5 * q, k * .7 * q, 0, 0, 7); g.stroke();
    }
  }, { repeat: true });
}

// A box whose grain runs down its longest side.
const R = rng(99);
export function plank(w, h, d, scale = .42) {
  const g = new THREE.BoxGeometry(w, h, d);
  const dims = [w, h, d], long = dims.indexOf(Math.max(...dims));
  const faces = [[2, 1], [2, 1], [0, 2], [0, 2], [0, 1], [0, 1]];
  const uv = g.attributes.uv, ox = R(), oy = R();
  for (let f = 0; f < 6; f++) for (let i = f * 4; i < f * 4 + 4; i++) {
    const [a, b] = faces[f];
    let u = uv.getX(i) * dims[a], v = uv.getY(i) * dims[b];
    if (b === long) [u, v] = [v, u];
    uv.setXY(i, u * scale * .5 + ox, v * scale + oy);
  }
  return g;
}

// Collects thousands of little parts and bakes them to one mesh per material.
export class Builder {
  constructor() { this.parts = new Map(); this.r = rng(7); }
  add(geo, mat, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, s = 1, tint = null, vary = .12, matrix = null, shade = null } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {};
    const m = matrix || new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
      Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
    g.applyMatrix4(m);
    const n = g.attributes.position.count, c = new THREE.Color(tint ?? 0xffffff);
    c.multiplyScalar(1 - vary / 2 + this.r() * vary);
    const col = new Float32Array(n * 3);
    const P = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const k = shade ? Math.max(.05, shade(v.fromBufferAttribute(P, i))) : 1;
      col.set([c.r * k, c.g * k, c.b * k], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
    if (mat.userData.box) boxUV(g, mat.userData.box);
    this.parts.get(mat).push(g);
  }
  bake(scene) {
    for (const [mat, list] of this.parts) {
      mat.vertexColors = true;
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      mesh.castShadow = !mat.userData.noCast; mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }
}

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), e = t => t * t * (3 - 2 * t);
  const u = e(x - i), v = e(y - j), w = e(z - k), L = lerp;
  return L(L(L(h3(i, j, k), h3(i + 1, j, k), u), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v),
    L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w) * 2 - 1;
}

// A fieldstone: a ball with a few worn-down faces, then weathered. Smooth, so no facets.
export function stone(seed, sx, sy, sz, detail = 9) {
  const r = rng(seed);
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-3);
  const p = g.attributes.position, v = new THREE.Vector3(), cuts = [];
  for (let i = 0; i < 9; i++) cuts.push([new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(), .6 + r() * .28]);
  const o = seed * 3.17, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const [d, k] of cuts) { const over = v.dot(d) - k; if (over > 0) v.addScaledVector(d, -over * .9); }
    v.multiplyScalar(1.12 + .1 * noise3(v.x * 1.6 + o, v.y * 1.6, v.z * 1.6) + .05 * noise3(v.x * 4.5 + o, v.y * 4.5, v.z * 4.5) - .05 * Math.max(0, .3 - Math.abs(noise3(v.x * 3.1, v.y * 3.1 + o, v.z * 3.1))) + .026 * noise3(v.x * 11, v.y * 11 + o, v.z * 11));
    p.setXYZ(i, v.x * sx, v.y * sy, v.z * sz);
    uv.set([(v.x * sx - v.z * sz * .5) * 1.6 + o, (v.y * sy + v.z * sz * .8) * 1.6 + o], i * 2);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// Project UVs straight onto each triangle, so cloth has the same weave on everything it covers.
function boxUV(g, k) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i += 3) {
    const ax = Math.abs(n.getX(i) + n.getX(i + 1) + n.getX(i + 2)), ay = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)), az = Math.abs(n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2));
    for (let j = i; j < i + 3; j++) {
      const x = p.getX(j), y = p.getY(j), z = p.getZ(j);
      if (ay >= ax && ay >= az) uv.setXY(j, x * k, z * k); else if (ax >= az) uv.setXY(j, z * k, y * k); else uv.setXY(j, x * k, y * k);
    }
  }
}

// Years of hands, boots and smoke: patchy fading and grime in world space, plus uneven sheen.
export function weather(mat, grime = .3, grain = .12, scale = 1) {
  const u = { uGrime: { value: grime }, uGrain: { value: grain }, uWs: { value: scale } };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; uniform float uGrime,uGrain,uWs;
      float wh(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float wn(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
        return mix(mix(mix(wh(i),wh(i+vec3(1,0,0)),f.x),mix(wh(i+vec3(0,1,0)),wh(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(wh(i+vec3(0,0,1)),wh(i+vec3(1,0,1)),f.x),mix(wh(i+vec3(0,1,1)),wh(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 wp=vWp*uWs; float wA=wn(wp*1.7)*.5+wn(wp*4.3+9.)*.3+wn(wp*11.+3.)*.2; float wB=wn(wp*60.)*.6+wn(wp*130.)*.4;
      float worn=smoothstep(.52,.72,wA), dirt=smoothstep(.5,.28,wA);
      diffuseColor.rgb*=1.-dirt*uGrime+worn*uGrime*.55; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33)))*vec3(1.08,1.,.88),worn*uGrime*.6);
      diffuseColor.rgb*=1.+(wB-.5)*uGrain*2.;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+(wA-.5)*.5+(wB-.5)*uGrain,.12,1.);');
  };
  return mat;
}
