import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, clamp, canvasTex } from './util.js';
import { GENRES } from './genres.js';
import { CASES, CASE } from './room.js';
import { LIBRARY } from './library.js';

const ROWS = [7, 7, 6], PER = 20, PITCH = .266, N = GENRES.length * PER;
const DUST = [0x7a7b7e, 0x85868a, 0x6a6c70, 0x8f9093, 0x5d5f64];
const SERIF = '"Lora", Georgia, serif';

function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export function wrap(g, text, max) {
  const out = []; let line = '';
  for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; }
  out.push(line); return out;
}

// The shelves: 160 fixed slots. Trinkets fill the leftovers and are part of the room.
export function makeSlots(builder, mats, flames) {
  const r = rng(77), slots = [];
  CASES.forEach((c, genre) => ROWS.forEach((n, row) => {
    const y = c.y + (2 - row) * CASE.H + .03, left = row % 2 === 0, inner = CASE.W - .24, gap = inner - n * PITCH;
    const x0 = left ? c.x - inner / 2 : c.x + inner / 2 - n * PITCH;
    for (let i = 0; i < n; i++) slots.push({ i: slots.length, genre, x: x0 + (i + .5) * PITCH, y, z: CASE.z + CASE.D - .07, book: null });
    trinket(left ? c.x + inner / 2 - gap / 2 + .02 : c.x - inner / 2 + gap / 2, y, CASE.z + .34, Math.min(.12, gap * .42), n < 7);
  }));
  function trinket(x, y, z, rad, big) {
    const k = r();
    if (big && k < .5) { builder.add(new THREE.CylinderGeometry(.05, .055, .26, 12), mats.wax, x, y + .13, z); flames.push({ x, y: y + .31, z, s: .85 }); }
    else if (k < .6) builder.add(new THREE.SphereGeometry(rad, 16, 12), mats.gloss, x, y + rad, z, { tint: 0x6f9a94 });
    else builder.add(new THREE.LatheGeometry([[0, 0], [.8, 0], [1, .3], [1, 1.7], [.6, 2], [.6, 2.3], [.75, 2.35]].map(p => new THREE.Vector2(p[0] * rad, p[1] * rad)), 14), mats.gloss, x, y, z, { tint: [0x9c6b3f, 0x4f6f63, 0xb89a63][Math.floor(r() * 3)] });
  }
  return slots;
}

const PILES = [[-1.75, -2.2, 3], [-2.35, -1.5, 5], [-1.75, -.4, 3], [-2.5, -.45, 4], [-1.9, .5, 4], [-2.1, 1.35, 5], [-1.3, 1.4, 3], [-1.15, .6, 1], [-.5, 1.4, 2], [.3, 1.4, 1], [1.3, 1.25, 3],
  [.35, .65, 3], [1.95, .55, 4], [2.5, -.4, 5], [1.75, -.45, 3], [1.75, -2.2, 4], [2.4, -1.5, 3], [2.05, 1.4, 4], [-5.35, -2.2, 4], [5.35, -2.3, 4], [-3.5, -3.1, 4], [3.5, -3.1, 3], [-4.3, 1.3, 4], [4.3, 1.3, 5]];

// Twenty books per shelf that this player has not had yet
const READ = 'genre-athenaeum-read', had = () => { try { const h = JSON.parse(localStorage.getItem(READ)); return LIBRARY.map((_, g) => Array.isArray(h?.[g]) ? h[g] : []); } catch { return LIBRARY.map(() => []); } };
export function deal() { const h = had(); return LIBRARY.map((L, g) => shuffle(L.map((_, i) => i).filter(i => !h[g].includes(i)), Math.random).slice(0, PER)); }
// a library is over. When too few are left for another one, everything comes back except the books just played
export function remember(books) {
  const h = had().map((list, g) => { const now = books.filter(b => b.genre === g).map(b => b.no), all = [...new Set([...list, ...now])]; return LIBRARY[g].length - all.length < PER ? now : all; });
  try { localStorage.setItem(READ, JSON.stringify(h)); } catch {}
}

// picks: which books, by their place in library.js. Libraries begun before the list grew have none, and are dealt as they were then.
export function makeBooks(scene, slots, seed, phys, picks) {
  const r = rng(seed), books = [];
  GENRES.forEach((G, gi) => (picks ? picks[gi] : shuffle([...Array(24).keys()], r).slice(0, PER)).forEach(no => {
    const [title, author, blurb] = LIBRARY[gi][no];
    books.push({ i: books.length, no, genre: gi, title, author, blurb, tries: 0, locked: false, gold: false, bloom: 0,
      t: .175 + r() * .065, h: .5 + r() * .18, d: .4 + r() * .06, yaw: (r() - .5) * .8, jx: (r() - .5) * .12, jz: (r() - .5) * .1, lift: 0, glow: 0, flash: 0, thrown: 0, act: null,
      dust: new THREE.Color(DUST[Math.floor(r() * DUST.length)]),
      col: new THREE.Color(G.color).offsetHSL((r() - .5) * .03, (r() - .5) * .12, (r() - .5) * .1),
      p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1, anim: null });
  }));

  // half go on shelves, never under their own sign; the rest are on the floor
  const ids = shuffle([...books.keys()], r), shelf = ids.slice(0, N / 2), floor = ids.slice(N / 2);
  const free = shuffle([...slots.keys()], r);
  for (const id of shelf) {
    let k = free.findIndex(s => slots[s].genre !== books[id].genre);
    if (k < 0) { floor.push(id); continue; }
    put(books[id], slots[free.splice(k, 1)[0]]);
  }
  // stacked on the floor, asleep until somebody disturbs them
  let pi = 0, left = PILES[0][2], y = .046; const E = new THREE.Euler();
  for (const id of floor) {
    const b = books[id]; if (left-- <= 0) { pi = (pi + 1) % PILES.length; left = PILES[pi][2] - 1; y = .046; }
    phys.add(b, { p: { x: PILES[pi][0] + b.jx, y: y + b.t / 2, z: PILES[pi][1] + b.jz }, q: new THREE.Quaternion().setFromEuler(E.set(0, b.yaw, Math.PI / 2, 'YXZ')), asleep: true });
    y += b.t + .001;
  }

  function put(b, slot) { leave(b); slot.book = b; b.slot = slot; }
  function leave(b) { if (b.slot) { b.slot.book = null; b.slot = null; } if (b.body) phys.remove(b); }
  // hand a book over to the physics; it glides from wherever it was drawn last
  function loose(b, o, glide = 0) { leave(b); phys.add(b, o); if (glide) send(b, glide, 0); else { b.anim = null; b.s = 1; } }
  const rest = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  function home(b) {
    if (b.slot) { rest.p.set(b.slot.x, b.slot.y + b.h / 2, b.slot.z - b.d / 2); rest.q.identity(); }
    else if (b.body) { const k = b.body.sleepState === 2 ? [b.body.position, b.body.quaternion] : [b.body.interpolatedPosition, b.body.interpolatedQuaternion]; rest.p.copy(k[0]); rest.q.copy(k[1]); }
    return rest;
  }
  function send(b, dur = .55, arc = .5, done = null) { b.anim = { k: 0, dur, arc, done, p: b.p.clone(), q: b.q.clone(), s: b.s }; }
  function settle(b) { const h = home(b); b.p.copy(h.p); b.q.copy(h.q); b.s = 1; b.anim = null; }

  // ---------- instanced pieces ----------
  const cover = mergeGeometries([new THREE.BoxGeometry(.1, 1, 1).translate(.45, 0, 0), new THREE.BoxGeometry(.1, 1, 1).translate(-.45, 0, 0), new THREE.BoxGeometry(1, 1, .07).translate(0, 0, .465)]);
  const pages = new THREE.BoxGeometry(.82, .94, .9).translate(0, 0, -.02);
  const gilt = mergeGeometries([[.445, .022], [.41, .01], [-.41, .01], [-.445, .022]].map(([y, h]) => new THREE.BoxGeometry(1.015, h, .02).translate(0, y, .498)));
  const stripe = new THREE.BoxGeometry(1.03, .05, .03).translate(0, -.34, .498);
  const mk = (g, o, cast = true) => { const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial(o), N); m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const C = mk(cover, { roughness: .72 }), P = mk(pages, { roughness: 1 }), G = mk(gilt, { roughness: .4, metalness: .45 }, false);
  const S = mk(stripe, { roughness: .25, metalness: .65, color: 0xffcf5e, emissive: 0x6b4206 }, false);

  // spine lettering: one atlas, a cell per book
  const atlas = canvasTex(2048, 1920, (g, w, h) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    for (const b of books) {
      const x = b.i % 8 * 256, y = Math.floor(b.i / 8) * 96; let size = 50, lines;
      do { size -= 2; g.font = `600 ${size}px ${SERIF}`; lines = wrap(g, b.title, 236); } while (size > 18 && (lines.length > 2 || lines.some(l => g.measureText(l).width > 240) || lines.length * size > 84));
      lines = lines.slice(0, 3);
      lines.forEach((l, k) => g.fillText(l, x + 128, y + 48 + (k - (lines.length - 1) / 2) * size * .95, 244));
    }
  });
  const tg = new THREE.PlaneGeometry(1, 1).rotateZ(-Math.PI / 2).scale(.88, .68, 1).translate(0, .03, .506);
  const cell = new Float32Array(N * 2); books.forEach(b => cell.set([b.i % 8, 19 - Math.floor(b.i / 8)], b.i * 2));
  tg.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 2));
  const tm = new THREE.MeshStandardMaterial({ map: atlas, transparent: true, depthWrite: false, roughness: .6 });
  tm.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=(uv+cell)/vec2(8.,20.);'); };
  const T = new THREE.InstancedMesh(tg, tm, N); T.frustumCulled = false; T.renderOrder = 1; scene.add(T);

  // plain boxes to point at
  const H = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), N);
  H.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e3);

  const m = new THREE.Matrix4(), s = new THREE.Vector3() , col = new THREE.Color();
  const RED = new THREE.Color(1.6, .12, .06), LIT = new THREE.Color(2.6, 1.5, .5), PAGE0 = new THREE.Color(0x8f8a80), PAGE1 = new THREE.Color(0xe8d6ab), G0 = new THREE.Color(0x8d867c), GOLD = new THREE.Color(0xe6bb62), TX0 = new THREE.Color(0x2c2b2a), TX1 = new THREE.Color(0xf6e4b8);
  function write(b) {
    const i = b.i; s.set(b.t, b.h, b.d).multiplyScalar(b.held ? 0 : b.s);
    const p = b.p; m.compose(b.lift && b.slot ? p.clone().add(new THREE.Vector3(0, 0, .12 * b.lift)) : b.lift ? p.clone().add(new THREE.Vector3(0, .04 * b.lift, .1 * b.lift)) : p, b.q, s);
    for (const im of [C, P, G, T, H]) im.setMatrixAt(i, m);
    if (!b.gold) m.scale(s.set(0, 0, 0)); S.setMatrixAt(i, m);
    const c = b.bloom, up = b.lift * .35;
    C.setColorAt(i, col.lerpColors(b.dust, b.col, c).multiplyScalar(1 + up).lerp(RED, b.flash).lerp(LIT, b.glow > 0 ? Math.min(1, b.glow) * (.5 + .3 * Math.sin(b.glow * 7)) : 0)); P.setColorAt(i, col.lerpColors(PAGE0, PAGE1, c).multiplyScalar(1 + up));
    G.setColorAt(i, col.lerpColors(G0, GOLD, c)); T.setColorAt(i, col.lerpColors(TX0, TX1, c));
  }
  function flush() { for (const im of [C, P, G, S, T, H]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; } }
  for (const b of books) { settle(b); write(b); } flush();

  return {
    N, books, put, loose, leave, send, settle, home, hit: H, hover: null,
    refresh() { for (const b of books) write(b); flush(); },
    update(dt) {
      let moving = false, dirty = false;
      for (const b of books) {
        let d = false; const want = this.hover === b ? 1 : 0;
        if (Math.abs(b.lift - want) > .004) { b.lift += (want - b.lift) * (1 - Math.exp(-dt * 16)); d = true; } else if (b.lift !== want) { b.lift = want; d = true; }
        if (b.flash > 0 && !b.act) { b.flash = Math.max(0, b.flash - dt * 1.6); d = true; }
        if (b.glow > 0) { b.glow = Math.max(0, b.glow - dt); d = true; }
        if (b.thrown > 0) b.thrown -= dt;
        if (b.act) { moving = d = true; b.act(dt); }
        else if (b.anim) {
          const a = b.anim; a.k = Math.min(1, a.k + dt / a.dur); const k = a.k, e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2, h = home(b);
          b.p.lerpVectors(a.p, h.p, e); b.p.y += Math.sin(k * Math.PI) * a.arc; if (b.slot) b.p.z += Math.sin(k * Math.PI) * a.arc * 1.2;
          b.q.slerpQuaternions(a.q, h.q, e); b.s = a.s + (1 - a.s) * e;
          moving = d = true; if (k >= 1) { settle(b); a.done?.(); }
        } else if (b.body && (b.body.sleepState !== 2 || b.wasAwake)) { b.wasAwake = b.body.sleepState !== 2; const h = home(b); b.p.copy(h.p); b.q.copy(h.q); moving = d = true; }
        const bl = b.locked && !b.anim ? 1 : 0; if (b.bloom !== bl) { b.bloom = clamp(b.bloom + dt / .9 * Math.sign(bl - b.bloom)); d = true; }
        if (d) { write(b); dirty = true; }
      }
      if (dirty) flush();
      return moving;
    },
  };
}
