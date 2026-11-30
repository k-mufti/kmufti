import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
  add(geo, mat, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, s = 1, tint = null, vary = .12, matrix = null } = {}) {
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
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (!this.parts.has(mat)) this.parts.set(mat, []);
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
