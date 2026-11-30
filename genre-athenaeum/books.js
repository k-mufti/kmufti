import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, lerp, clamp } from './util.js';
import { GENRES } from './genres.js';
import { CASES, CASE, FIRE } from './room.js';

const ROWS = [7, 7, 6], PER = 20;
const DUST = [0x7a7b7e, 0x85868a, 0x6a6c70, 0x8f9093, 0x5d5f64];

// For now the books only know where they start and where they belong; the preview slider walks them home.
export function makeBooks(scene, builder, mats, flames) {
  const r = rng(77), N = GENRES.length * PER, books = [];
  for (let gi = 0; gi < GENRES.length; gi++) {
    const c = CASES[gi]; let k = 0;
    ROWS.forEach((n, row) => {
      const y = c.y + (2 - row) * CASE.H + .03, left = row % 2 === 0, inner = CASE.W - .24;
      let x = c.x - inner / 2 + (left ? 0 : inner - n * .266);
      for (let i = 0; i < n; i++, k++) {
        const t = .19 + r() * .07, h = .5 + r() * .18, d = .4 + r() * .06, lean = i === n - 1 && left && n < 7 ? -.14 : 0;
        x += .266 / 2;
        books.push({ genre: gi, t, h, d, dust: new THREE.Color(DUST[Math.floor(r() * DUST.length)]),
          col: new THREE.Color(GENRES[gi].color).offsetHSL((r() - .5) * .03, (r() - .5) * .12, (r() - .5) * .1),
          home: { p: new THREE.Vector3(x + lean * -.3, y + h / 2, CASE.z + CASE.D - .07 - d / 2 - r() * .03), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, lean)) } });
        x += .266 / 2;
      }
      // whatever space is left gets a trinket
      const gap = inner - n * .266, gx = left ? c.x + inner / 2 - gap / 2 + .02 : c.x - inner / 2 + gap / 2;
      trinket(gx, y, CASE.z + .34, Math.min(.12, gap * .42), n < 7);
    });
  }
  function trinket(x, y, z, rad, big) {
    const k = r();
    if (big && k < .5) { // candle, lit
      builder.add(new THREE.CylinderGeometry(.05, .055, .26, 12), mats.wax, x, y + .13, z);
      flames.push({ x, y: y + .31, z, s: .85 });
    } else if (k < .6) builder.add(new THREE.SphereGeometry(rad, 16, 12), mats.gloss, x, y + rad, z, { tint: 0x6f9a94 });
    else {
      builder.add(new THREE.LatheGeometry([[0, 0], [.8, 0], [1, .3], [1, 1.7], [.6, 2], [.6, 2.3], [.75, 2.35]].map(p => new THREE.Vector2(p[0] * rad, p[1] * rad)), 14), mats.gloss, x, y, z,
        { tint: [0x9c6b3f, 0x4f6f63, 0xb89a63][Math.floor(r() * 3)] });
    }
  }

  // half the shelf books sit on somebody else's shelf, the other half are in piles on the floor
  const ids = [...books.keys()]; for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const onShelf = ids.slice(0, N / 2), onFloor = ids.slice(N / 2);
  onShelf.forEach((id, i) => {
    const to = books[onShelf[(i + 1) % onShelf.length]].home, b = books[id];
    b.start = { p: to.p.clone(), q: to.q.clone() };
    b.start.p.y = to.p.y - books[onShelf[(i + 1) % onShelf.length]].h / 2 + b.h / 2;
  });
  const piles = [];
  for (const [x, z, n] of [[-1.75, -2.2, 3], [-2.35, -1.5, 5], [-1.75, -.4, 3], [-2.5, -.45, 4], [-1.9, .5, 4], [-2.1, 1.9, 5], [-1.3, 1.5, 3], [-.55, 1.15, 1], [-.45, 2, 2], [.5, 1.7, 1], [1.3, 1.25, 3],
    [1.05, 2.1, 3], [1.95, .55, 4], [2.5, -.4, 5], [1.75, -.45, 3], [1.75, -2.2, 4], [2.4, -1.5, 3], [2.05, 1.95, 4], [-5.35, -2.2, 4], [5.35, -2.3, 4], [-3.5, -3.1, 4], [3.5, -3.1, 3], [-5.1, .6, 4], [5.1, .7, 5]]) piles.push({ x, z, n, y: .04 });
  let pi = 0;
  onFloor.forEach(id => {
    while (pi < piles.length - 1 && piles[pi].n-- <= 0) pi++;
    const p = piles[pi], b = books[id], yaw = (r() - .5) * .9;
    b.start = { p: new THREE.Vector3(p.x + (r() - .5) * .12, p.y + b.t / 2, p.z + (r() - .5) * .1),
      q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, Math.PI / 2, 'YXZ')) };
    p.y += b.t + .004;
  });
  const order = [...books.keys()].sort((a, b) => rnd(a) - rnd(b)); function rnd(i) { return (i * 7919 + 13) % 163 / 163; }
  order.forEach((id, i) => books[id].turn = i);

  // a cloth cover, a block of pages, and gilt bands, each instanced
  const cover = mergeGeometries([new THREE.BoxGeometry(.1, 1, 1).translate(.45, 0, 0), new THREE.BoxGeometry(.1, 1, 1).translate(-.45, 0, 0), new THREE.BoxGeometry(1, 1, .07).translate(0, 0, .465)]);
  const pages = new THREE.BoxGeometry(.82, .94, .9).translate(0, 0, -.02);
  const gilt = mergeGeometries([[.34, .03], [.27, .015], [-.27, .015], [-.34, .03]].map(([y, h]) => new THREE.BoxGeometry(1.015, h, .02).translate(0, y, .498)));
  const mk = (g, m) => { const im = new THREE.InstancedMesh(g, m, N); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im; };
  const C = mk(cover, new THREE.MeshStandardMaterial({ roughness: .72 }));
  const P = mk(pages, new THREE.MeshStandardMaterial({ roughness: 1 }));
  const G = mk(gilt, new THREE.MeshStandardMaterial({ roughness: .4, metalness: .45 }));
  const m = new THREE.Matrix4(), s = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Quaternion(), col = new THREE.Color();
  const PAGE0 = new THREE.Color(0x8f8a80), PAGE1 = new THREE.Color(0xe8d6ab), G0 = new THREE.Color(0x8d867c), G1 = new THREE.Color(0xe6bb62);
  let shown = -1;
  return {
    count: N, books,
    set(progress) {
      if (progress === shown) return false; shown = progress;
      for (let i = 0; i < N; i++) {
        const b = books[i], raw = clamp(progress * (N + 6) - b.turn, 0, 6) / 6, k = raw * raw * (3 - 2 * raw);
        p.lerpVectors(b.start.p, b.home.p, k); p.y += Math.sin(k * Math.PI) * .5; p.z += Math.sin(k * Math.PI) * .9;
        q.slerpQuaternions(b.start.q, b.home.q, k); s.set(b.t, b.h, b.d);
        m.compose(p, q, s); C.setMatrixAt(i, m); P.setMatrixAt(i, m); G.setMatrixAt(i, m);
        const c = clamp(k * 3 - 2);
        C.setColorAt(i, col.lerpColors(b.dust, b.col, c)); P.setColorAt(i, col.lerpColors(PAGE0, PAGE1, c)); G.setColorAt(i, col.lerpColors(G0, G1, c));
      }
      for (const im of [C, P, G]) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
      return true;
    },
  };
}
