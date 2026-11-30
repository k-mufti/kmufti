import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Trace lettering off a canvas into real outlines, so the 3D title is cut from the same typeface as every sign in the room.
function outlines(text, font, px) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), pad = 24; g.font = font;
  c.width = Math.ceil(g.measureText(text).width) + pad * 2; c.height = Math.ceil(px * 1.5); g.font = font; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.fillText(text, pad, px * 1.1);
  const step = 2, d = g.getImageData(0, 0, c.width, c.height).data, W = Math.floor(c.width / step), H = Math.floor(c.height / step), at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : d[(y * step * c.width + x * step) * 4 + 3];
  const pts = new Map(), links = new Map(), key = (x, y, v) => (y * (W + 4) + x) * 2 + v;
  const cut = (x0, y0, x1, y1, k) => { if (!pts.has(k)) { const a = at(x0, y0), b = at(x1, y1), t = (127.5 - a) / (b - a); pts.set(k, [(x0 + (x1 - x0) * t) * step, (y0 + (y1 - y0) * t) * step]); } return k; };
  const join = (a, b) => { (links.get(a) || links.set(a, []).get(a)).push(b); (links.get(b) || links.set(b, []).get(b)).push(a); };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const n = (at(x, y) > 127 ? 1 : 0) | (at(x + 1, y) > 127 ? 2 : 0) | (at(x + 1, y + 1) > 127 ? 4 : 0) | (at(x, y + 1) > 127 ? 8 : 0); if (!n || n === 15) continue;
    const T = () => cut(x, y, x + 1, y, key(x, y, 0)), R = () => cut(x + 1, y, x + 1, y + 1, key(x + 1, y, 1)), B = () => cut(x, y + 1, x + 1, y + 1, key(x, y + 1, 0)), L = () => cut(x, y, x, y + 1, key(x, y, 1));
    ({ 1: () => join(L(), T()), 2: () => join(T(), R()), 3: () => join(L(), R()), 4: () => join(R(), B()), 5: () => { join(L(), T()); join(R(), B()); }, 6: () => join(T(), B()), 7: () => join(L(), B()),
      8: () => join(B(), L()), 9: () => join(T(), B()), 10: () => { join(T(), R()); join(B(), L()); }, 11: () => join(R(), B()), 12: () => join(L(), R()), 13: () => join(T(), R()), 14: () => join(L(), T()) })[n]();
  }
  const seen = new Set(), loops = [];
  for (const s of links.keys()) { if (seen.has(s)) continue; const loop = []; let cur = s; while (cur != null && !seen.has(cur)) { seen.add(cur); loop.push(pts.get(cur)); cur = links.get(cur).find(k => !seen.has(k)); } if (loop.length > 8) loops.push(thin(smooth(loop), .5)); }
  return { loops: loops.filter(l => l.length > 3), width: c.width - pad * 2, base: px * 1.1, pad };
}
// the pixel grid leaves a faint wobble; average it out before simplifying
function smooth(p) { for (let k = 0; k < 2; k++) p = p.map((q, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length]; return [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4]; }); return p; }
function thin(p, eps) {                                    // Douglas-Peucker, on a closed loop split in two
  const run = (a, b) => { let far = -1, best = eps; const [x0, y0] = p[a], [x1, y1] = p[b % p.length], L = Math.hypot(x1 - x0, y1 - y0) || 1e-6;
    for (let i = a + 1; i < b; i++) { const q = p[i], dist = Math.hypot(x1 - x0, y1 - y0) < 1e-6 ? Math.hypot(q[0] - x0, q[1] - y0) : Math.abs((x1 - x0) * (y0 - q[1]) - (x0 - q[0]) * (y1 - y0)) / L; if (dist > best) { best = dist; far = i; } }
    return far < 0 ? [p[a]] : [...run(a, far), ...run(far, b)]; };
  const h = p.length >> 1; return [...run(0, h), ...run(h, p.length)];
}
const inside = ([x, y], l) => { let r = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [a, b] = l[i], [c, e] = l[j]; if ((b > y) !== (e > y) && x < (c - a) * (y - b) / (e - b) + a) r = !r; } return r; };
const area = l => Math.abs(l.reduce((s, [x, y], i) => { const [a, b] = l[(i + 1) % l.length]; return s + x * b - a * y; }, 0)) / 2;

// one line of text, centred on x, standing on y = 0, `size` tall per em
function line(text, font, size, depth) {
  const px = 220, { loops, width, base, pad } = outlines(text, font(px), px), k = size / px;
  const V = ([x, y]) => new THREE.Vector2((x - pad - width / 2) * k, (base - y) * k);
  const info = loops.map(l => ({ l, up: loops.filter(o => o !== l && inside(l[0], o)), a: area(l) })), shapes = [];
  for (const o of info.filter(o => o.up.length % 2 === 0)) { const s = new THREE.Shape(o.l.map(V));
    for (const h of info) if (h.up.length === o.up.length + 1 && h.up.includes(o.l)) s.holes.push(new THREE.Path(h.l.map(V))); shapes.push(s); }
  return new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: size * .03, bevelSize: size * .016, bevelOffset: size * .004, bevelSegments: 4, curveSegments: 1 });
}

export function makeTitle(scene) {
  const SC = px => `${px}px "IM Fell English SC"`, IT = px => `italic ${px}px "IM Fell English"`;
  const face = new THREE.MeshStandardMaterial({ color: 0xf3c873, roughness: .34, metalness: .3, emissive: 0x7a3c08, emissiveIntensity: .42 }), edge = new THREE.MeshStandardMaterial({ color: 0x8a4f1c, roughness: .6, metalness: .2, emissive: 0x3a1503, emissiveIntensity: .6 });
  const soft = new THREE.MeshStandardMaterial({ color: 0xf6e4bb, roughness: .6, emissive: 0x7a4a18, emissiveIntensity: .5 });
  // unit width: the longer word, "Athenaeum", is 1 wide
  const b = line('Athenaeum', SC, 1, .3); b.computeBoundingBox(); const bw = b.boundingBox.max.x - b.boundingBox.min.x, a = line('Genre', SC, 1, .3);
  a.computeBoundingBox(); a.translate(0, .8, 0);
  const t = line('Every book is home in the', IT, .27, .035); t.translate(0, 1.64, .1);
  const group = new THREE.Group(), big = new THREE.Mesh(b, [face, edge]), top = new THREE.Mesh(a, [face, edge]), small = new THREE.Mesh(t, soft), inner = new THREE.Group();
  inner.add(big, top, small); inner.scale.setScalar(1 / bw); inner.position.y = -.82 / bw; group.add(inner); group.visible = false; scene.add(group);
  const lamp = new THREE.PointLight(0xffc27a, 0, 0, 1.5); scene.add(lamp);
  return { group, lamp, aspect: 1.9 / bw, small, soft };
}
