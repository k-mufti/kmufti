import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, canvasTex, woodTex, plank, Builder, lerp } from './util.js';
import { GENRES } from './genres.js';

export const HALF = 8.8, BACK = -6, FLOOR2 = 3.3, FRONT = -4.3;
export const FIRE = new THREE.Vector3(0, 0, -1.1);
const CASE_W = 2.36, ROW_H = .8, CASE_D = .62;
const CASE_X = [-6.12, -3.68, 3.68, 6.12];
// [x, y of the first shelf board] for each of the eight cases
export const CASES = [0, 1].flatMap(level => CASE_X.map(x => ({ x, y: level ? FLOOR2 + .78 : .36, level })));
export const CASE = { W: CASE_W, H: ROW_H, D: CASE_D, z: BACK + .05 };

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const GREEN = [0x4d6b45, 0x64804f, 0x3c5a42, 0x7f8f5a];

export function buildRoom(scene) {
  const B = new Builder(), r = rng(21), flames = [];
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: .78, metalness: 0, ...o });
  const wood = woodTex(1, '#8a5a33', ['#4a2a13', '#5d3719', '#3b200e'], ['#a87445', '#b98550']);
  const darkW = woodTex(2, '#5f3a20', ['#2f1a0b', '#42260f', '#25140a'], ['#7d5230', '#8a5c36']);
  const floorW = woodTex(3, '#7c5231', ['#462a14', '#3a2110', '#5b3a1e'], ['#9b6e44', '#8f6339']);
  const mats = {
    wood: std({ map: wood, bumpMap: wood, bumpScale: 1.2 }),
    dark: std({ map: darkW, bumpMap: darkW, bumpScale: 1.2 }),
    floor: std({ map: floorW, bumpMap: floorW, bumpScale: 1.4, roughness: .62 }),
    stone: std({ roughness: .95 }), ash: std({ color: 0x1d1512, roughness: 1 }),
    bark: std({ color: 0x2c1a10, roughness: 1 }),
    brass: std({ color: 0xc99447, metalness: .75, roughness: .36, emissive: 0x3a2008, emissiveIntensity: .5 }),
    wax: std({ color: 0xf4e3c0, emissive: 0x9a5a22, emissiveIntensity: .35, roughness: .6 }),
    cloth: std({ roughness: .95 }), gloss: std({ roughness: .28 }),
    paper: std({ color: 0xe9d8b2, roughness: 1 }), leaf: std({ roughness: .9, side: THREE.DoubleSide }),
    plaster: std({ color: 0x6b4a30, roughness: 1 }),
  };
  mats.leaf.userData.noCast = true;

  // ---------- shell ----------
  for (let x = -HALF - .6, i = 0; x < HALF + .6; x += .42, i++) {       // floorboards run toward us
    let z = -6.2 - r() * 2;
    while (z < 14) { const l = 2.2 + r() * 2.4; B.add(plank(.405, .08, l - .012), mats.floor, x, -.04, z + l / 2, { vary: .34 }); z += l; }
  }
  const win = { w: 1.85, y0: 1.25, spring: 5.05 };
  const arch = (w, y0, sp) => { const s = new THREE.Path(); s.moveTo(-w, y0); s.lineTo(w, y0); s.lineTo(w, sp);
    s.bezierCurveTo(w, sp + w * .75, w * .5, sp + w * 1.1, 0, sp + w * 1.38);
    s.bezierCurveTo(-w * .5, sp + w * 1.1, -w, sp + w * .75, -w, sp); s.lineTo(-w, y0); return s; };
  const wall = new THREE.Shape([[-HALF - 1, -.2], [HALF + 1, -.2], [HALF + 1, 10], [-HALF - 1, 10]].map(p => new THREE.Vector2(...p)));
  wall.holes.push(arch(win.w, win.y0, win.spring));
  B.add(new THREE.ExtrudeGeometry(wall, { depth: .25, bevelEnabled: false, curveSegments: 24 }), mats.plaster, 0, 0, BACK - .3, { vary: 0 });
  for (let x = -HALF; x <= HALF; x += .46) {                            // wall boards
    if (Math.abs(x) < win.w + .3) { B.add(plank(.44, 1.2, .06), mats.dark, x, .6, BACK, { vary: .3 });
      B.add(plank(.44, 2, .06), mats.dark, x, 8.75, BACK, { vary: .3 }); continue; }
    B.add(plank(.44, 8.6, .06), mats.dark, x, 4.3, BACK, { vary: .3 });
  }
  for (const s of [-1, 1]) {
    for (let z = BACK; z < 8; z += .5) B.add(plank(.06, 8.6, .48), mats.dark, s * HALF, 4.3, z, { vary: .3 });
    for (const y of [.14, 1.5, FLOOR2 + .1, 7.5]) B.add(plank(.16, y < 1 ? .28 : .14, 14), mats.wood, s * (HALF - .08), y, 1);
    for (let z = -4; z < 4; z += 1.9) B.add(plank(.2, 8, .24), mats.wood, s * (HALF - .1), 4, z);
  }
  // window surround: carved ring, mullions, sill
  const ring = (w1, y1, w2, y2, mat, z, depth) => {
    const o = new THREE.Shape(arch(w1, y1, win.spring).getPoints(24)); o.holes.push(arch(w2, y2, win.spring));
    B.add(new THREE.ExtrudeGeometry(o, { depth, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 24 }), mat, 0, 0, z);
  };
  ring(win.w + .34, win.y0 - .12, win.w + .1, win.y0 + .02, mats.wood, BACK - .02, .2);
  ring(win.w + .14, win.y0 - .02, win.w - .06, win.y0 + .08, mats.dark, BACK - .1, .16);
  for (const x of [-.62, .62]) B.add(plank(.07, 4.7, .07), mats.dark, x, 3.6, BACK - .06);
  for (const y of [2.35, 3.5, 4.65]) B.add(plank(win.w * 2, .06, .06), mats.dark, 0, y, BACK - .06);
  const bar = (pts, rad = .035, mat = mats.dark) => B.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, rad, 6), mat);
  const wz = BACK - .06;
  for (const [a, b] of [[-1.85, -.62], [-.62, .62], [.62, 1.85]]) {
    const m = (a + b) / 2, top = m ? 5.75 : 6.5;
    bar([V(a, 4.8, wz), V(lerp(a, m, .3), lerp(4.8, top, .6), wz), V(m, top, wz)]);
    bar([V(b, 4.8, wz), V(lerp(b, m, .3), lerp(4.8, top, .6), wz), V(m, top, wz)]);
  }
  for (let i = 0; i < 26; i++) B.add(new THREE.SphereGeometry(.16 + r() * .14, 10, 7), mats.snow ||= std({ color: 0xdfeaf5, emissive: 0x4a6a86, emissiveIntensity: .45 }),
    -1.8 + i * .145, win.y0 + .04, BACK - .24, { s: [1.5, .45 + r() * .5, .6] });

  // night outside
  const sky = canvasTex(1024, 1024, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, 0, h);
    k.addColorStop(0, '#0f2c44'); k.addColorStop(.5, '#2a6474'); k.addColorStop(.8, '#79aaa5'); k.addColorStop(1, '#bcd6cc');
    g.fillStyle = k; g.fillRect(0, 0, w, h);
    const m = g.createRadialGradient(630, 260, 10, 630, 260, 330);
    m.addColorStop(0, 'rgba(240,248,235,.95)'); m.addColorStop(.17, 'rgba(225,243,232,.9)'); m.addColorStop(.19, 'rgba(180,220,220,.33)'); m.addColorStop(1, 'rgba(150,200,210,0)');
    g.fillStyle = m; g.fillRect(0, 0, w, h);
    const q = rng(8);
    for (let layer = 0; layer < 4; layer++) {
      const col = ['#5f938f', '#3d7176', '#275460', '#163a48'][layer], y0 = 620 + layer * 75;
      for (let i = 0; i < 26; i++) {
        const x = q() * w, ht = 130 + q() * 150 + layer * 25, by = y0 + q() * 60;
        for (let t = 0; t < 6; t++) {
          const yy = by - ht + t * ht / 6, ww = (t + 1.3) * ht * .042;
          g.fillStyle = col; g.beginPath(); g.moveTo(x, yy - ht * .12); g.lineTo(x + ww, yy + ht * .18); g.lineTo(x - ww, yy + ht * .18); g.fill();
          g.strokeStyle = 'rgba(226,240,240,.5)'; g.fillStyle = 'rgba(214,234,232,.28)'; g.beginPath(); g.moveTo(x, yy - ht * .12); g.lineTo(x - ww, yy + ht * .18); g.lineTo(x - ww * .25, yy + ht * .1); g.fill();
        }
      }
      g.fillStyle = ['#a9cbc6', '#b7d4cf', '#c8e0da', '#dcebe6'][layer]; g.globalAlpha = .5;
      g.beginPath(); g.ellipse(q() * w, y0 + 130, w * .8, 60, 0, 0, 7); g.fill(); g.globalAlpha = 1;
    }
    g.fillStyle = '#d7e8e4'; g.fillRect(0, 930, w, 100);
  });
  const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), new THREE.MeshBasicMaterial({ map: sky, color: new THREE.Color(.72, .76, .8) }));
  skyMesh.position.set(0, 4.6, -11); scene.add(skyMesh);

  // ceiling timbers
  B.add(plank(HALF * 2 + 2, .1, 20), mats.dark, 0, 8.75, 2, { vary: 0 });
  for (const z of [-5.6, -3.2]) {
    B.add(plank(HALF * 2, .34, .3), mats.wood, 0, 8.05, z);
    for (const s of [-1, 1]) {
      if (z < -4) bar([V(s * 8.6, 5.9, z), V(s * 7.9, 7.1, z), V(s * 6.4, 7.8, z), V(s * 4.6, 8, z)], .13, mats.wood);
      bar([V(s * 2.35, 6.2, z), V(s * 2.7, 7.2, z), V(s * 3.5, 7.8, z), V(s * 4.6, 8, z)], .1, mats.wood);
    }
  }

  // ---------- bookcases ----------
  const plaqueTex = (G) => canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = '#d9b777'; g.fillRect(0, 0, w, h);
    const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, 'rgba(255,240,200,.5)'); k.addColorStop(1, 'rgba(80,40,10,.4)');
    g.fillStyle = k; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#4b2a10'; g.lineWidth = 5; g.strokeRect(7, 7, w - 14, h - 14);
    g.fillStyle = '#2d1606'; g.font = '70px "IM Fell English SC", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const tw = g.measureText(G.name).width;
    g.lineWidth = 1.5; g.strokeStyle = '#2d1606'; g.strokeText(G.name, w / 2 + 27, h / 2 + 2);
    g.fillText(G.name, w / 2 + 27, h / 2 + 2);
    g.save(); g.translate(w / 2 - tw / 2 - 12, h / 2); g.scale(.5, .5); g.fillStyle = G.deep; g.strokeStyle = G.deep; G.icon(g); g.restore();
  });
  CASES.forEach((c, i) => {
    const { x, y, level } = c, z = CASE.z, top = y + ROW_H * 3, W = CASE_W, D = CASE_D;
    const base = level ? FLOOR2 : 0;
    B.add(plank(W, y - base, D + .08), mats.wood, x, (y + base) / 2, z + D / 2 + .02);        // plinth / cupboards
    for (const s of [-1, 1]) {
      B.add(plank(W / 2 - .16, y - base - .12, .05), mats.dark, x + s * W / 4, (y + base) / 2, z + D + .07);
      B.add(new THREE.SphereGeometry(.03, 8, 6), mats.brass, x + s * .12, (y + base) / 2, z + D + .12);
      B.add(plank(.1, top - y + .1, D), mats.wood, x + s * (W / 2 - .05), (y + top) / 2, z + D / 2);
      B.add(new THREE.CylinderGeometry(.055, .055, top - y, 10), mats.wood, x + s * (W / 2 - .05), (y + top) / 2, z + D);
      for (const yy of [y + .08, top - .06]) B.add(new THREE.BoxGeometry(.15, .14, .15), mats.wood, x + s * (W / 2 - .05), yy, z + D);
    }
    B.add(plank(W - .1, top - y, .04), mats.dark, x, (y + top) / 2, z + .03, { tint: 0x8a7a70 });
    for (let k = 0; k < 4; k++) B.add(plank(W - .1, .06, D - .02), mats.wood, x, y + k * ROW_H, z + D / 2);
    B.add(plank(W + .06, .3, D + .06), mats.wood, x, top + .17, z + D / 2);                    // cornice with its plaque
    B.add(plank(W + .18, .07, D + .18), mats.wood, x, top + .35, z + D / 2);
    const pl = new THREE.Mesh(new RoundedBoxGeometry(1.75, .33, .05, 2, .02), [0, 1, 2, 3, 4, 5].map(f => f === 4
      ? new THREE.MeshStandardMaterial({ map: plaqueTex(GENRES[i]), roughness: .5, metalness: .25 }) : mats.brass));
    level ? pl.position.set(x, top + .17, z + D + .06) : pl.position.set(x, FLOOR2 - .11, FRONT + .1); scene.add(pl);
    c.plaque = pl;
  });
  // top of the upstairs cases: trunks, globes, jars, trailing plants
  CASES.filter(c => c.level).forEach((c, i) => {
    const y = c.y + ROW_H * 3 + .39, z = c.z ?? CASE.z + .3;
    urn(c.x - .75, y, z, .9 + r() * .3); globe(c.x + .75 * (i % 2 ? 1 : .2), y, z);
    flames.push(candle(c.x + .2 * (i % 2 ? -1 : 2.4), y, z + .12, .3));
  });

  // ---------- balcony ----------
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape(); sh.moveTo(HALF, BACK); sh.lineTo(HALF, FRONT); sh.lineTo(3.2, FRONT);
    sh.quadraticCurveTo(2.25, FRONT, 2.25, FRONT - .95); sh.lineTo(2.25, BACK); sh.lineTo(HALF, BACK);
    const g = new THREE.ExtrudeGeometry(sh, { depth: .2, bevelEnabled: true, bevelSize: .05, bevelThickness: .03, bevelSegments: 2, curveSegments: 14 });
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * .21, (p.getY(i) + p.getZ(i)) * .42);
    g.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    if (s < 0) { g.applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.PI)); g.translate(0, 2 * FLOOR2 - .2, 0); }
    B.add(g, mats.wood, 0, s < 0 ? -FLOOR2 : FLOOR2, 0);
    const path = [];
    for (let x = 6.95; x > 3.2; x -= .2) path.push([x, FRONT]);
    for (let t = 0; t <= 1; t += .125) path.push([(1 - t) ** 2 * 3.2 + 2 * t * (1 - t) * 2.25 + t * t * 2.25, (1 - t) ** 2 * FRONT + 2 * t * (1 - t) * FRONT + t * t * (FRONT - .95)]);
    for (let z = FRONT - 1.1; z > BACK + .4; z -= .2) path.push([2.25, z]);
    const inset = path.map(([x, z]) => [s * (x + .05), z - .06]);
    const curve = y => new THREE.CatmullRomCurve3(inset.map(([x, z]) => V(x, y, z)));
    B.add(new THREE.TubeGeometry(curve(FLOOR2 + .74), 70, .055, 8), mats.wood, 0, 0, 0, { vary: 0 });
    B.add(new THREE.TubeGeometry(curve(FLOOR2 + .1), 70, .03, 6), mats.wood, 0, 0, 0, { vary: 0 });
    const c0 = curve(FLOOR2), L = c0.getLength(), n = Math.round(L / .24);
    for (let i = 0; i <= n; i++) { const q = c0.getPointAt(i / n); B.add(baluster(.72), mats.wood, q.x, FLOOR2, q.z); }
    // posts holding the balcony, with a carved bracket
    for (const x of [2.45, 4.9, 7.36]) {
      B.add(new THREE.CylinderGeometry(.085, .1, FLOOR2 - .3, 10), mats.wood, s * x, (FLOOR2 - .3) / 2, FRONT - .14);
      B.add(new THREE.BoxGeometry(.28, .3, .28), mats.wood, s * x, .15, FRONT - .14);
      B.add(new THREE.BoxGeometry(.26, .14, .26), mats.wood, s * x, FLOOR2 - .3, FRONT - .14);
    }
    garland(s);
    stairs(s);
  }
  function baluster(h) {
    const pts = [[.028, 0], [.035, .04], [.022, .09], [.036, .22], [.048, .34], [.03, .5], [.02, .6], [.032, .68], [.026, .72]];
    return new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b / .72 * h)), 8);
  }

  // ---------- staircases: sweep up the side walls, flaring at the foot ----------
  function stairs(s) {
    const curve = new THREE.QuadraticBezierCurve3(V(s * 6.05, 0, .7), V(s * 7.75, 0, -1), V(s * 7.75, 0, FRONT + .1));
    const n = 14, rise = FLOOR2 / n, wideAt = t => lerp(1.75, 1.36, Math.min(1, t * 2));
    for (let i = 0; i < n; i++) {
      const t = (i + .5) / n, p = curve.getPointAt(t), d = curve.getTangentAt(t), ry = Math.atan2(d.x, d.z);
      const w = wideAt(t), y = rise * (i + 1);
      B.add(plank(w, y - .05, .48), mats.dark, p.x, (y - .05) / 2, p.z, { ry, vary: .2 });
      B.add(plank(w + .1, .06, .5), mats.wood, p.x, y - .03, p.z, { ry, vary: .3 });
      B.add(plank(w * .52, .012, .505), mats.cloth, p.x, y + .004, p.z, { ry, tint: 0x7a2a22, vary: .05 });      // runner
      B.add(plank(w * .52, rise, .012), mats.cloth, p.x - Math.sin(ry) * .25, y - rise / 2, p.z - Math.cos(ry) * .25, { ry, tint: 0x6a231d, vary: .05 });
    }
    for (const side of [-1, 1]) {
      const at = t => { const p = curve.getPointAt(t), d = curve.getTangentAt(t), w = wideAt(t) / 2 - .02;
        return V(p.x + d.z * side * w, t * FLOOR2, p.z - d.x * side * w); };
      const pts = []; for (let t = 0; t <= 1.001; t += .05) pts.push(at(Math.min(t, 1)));
      B.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(p.x, p.y + .86, p.z))), 50, .05, 8), mats.wood, 0, 0, 0, { vary: 0 });
      for (let i = 1; i < 24; i++) { const p = at(i / 24); B.add(baluster(.82), mats.wood, p.x, p.y + .04, p.z); }
      for (const t of [0, 1]) { const p = at(t); newel(p.x, p.y, p.z + (t ? 0 : .06)); }
    }
  }
  function newel(x, y, z) {
    B.add(new THREE.BoxGeometry(.22, 1.05, .22), mats.wood, x, y + .52, z);
    B.add(new THREE.BoxGeometry(.28, .08, .28), mats.wood, x, y + 1.08, z);
    B.add(new THREE.SphereGeometry(.13, 14, 10), mats.wood, x, y + 1.22, z);
  }

  // ---------- window seat ----------
  B.add(plank(4.1, .5, .95), mats.wood, 0, .25, BACK + .55);
  for (const x of [-1.35, 0, 1.35]) B.add(plank(1.15, .34, .04), mats.dark, x, .25, BACK + 1.04);
  B.add(new RoundedBoxGeometry(4, .22, .95, 4, .09), mats.cloth, 0, .6, BACK + .55, { tint: 0x6d2f2a });
  for (const [x, t, rz] of [[-1.65, 0x3d6660, .12], [-1.15, 0xb98945, -.1], [1.2, 0x8a4a35, .1], [1.68, 0x3d6660, -.14]])
    B.add(pillow(.6), mats.cloth, x, .98, BACK + .34, { rx: -.28, rz, tint: t });
  for (const [x, h] of [[-1.35, .42], [-1.1, .28], [-.85, .52], [.9, .5], [1.12, .3], [1.36, .4]]) flames.push(candle(x, win.y0 + .02, BACK + .16, h));
  B.add(plank(4.3, .08, .5), mats.wood, 0, win.y0 - .04, BACK + .12);

  function pillow(size) {
    const g = new THREE.BoxGeometry(size, size, .2, 10, 10, 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / size * 2, v = p.getY(i) / size * 2, puff = (1 - u ** 4) * (1 - v ** 4);
      p.setXYZ(i, p.getX(i) * (1 - .1 * (1 - v * v)), p.getY(i) * (1 - .1 * (1 - u * u)), p.getZ(i) * (.15 + puff * 1.1));
    }
    g.computeVertexNormals(); return g;
  }

  // ---------- rug ----------
  const rugT = canvasTex(1024, 1024, (g, w) => {
    const c = w / 2; g.translate(c, c);
    const disc = (R, col) => { g.fillStyle = col; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); };
    const petals = (n, R, a, b, col) => { g.fillStyle = col; for (let i = 0; i < n; i++) { g.save(); g.rotate(i / n * Math.PI * 2); g.beginPath(); g.ellipse(0, -R, a, b, 0, 0, 7); g.fill(); g.restore(); } };
    disc(510, '#b98d52'); disc(498, '#4a1d19'); disc(470, '#c99f62'); disc(462, '#6e2a22');
    petals(40, 425, 15, 24, '#c99f62'); petals(40, 425, 8, 15, '#264a46'); disc(385, '#c99f62'); disc(377, '#22413f');
    petals(24, 322, 28, 46, '#8c6a3a'); petals(24, 322, 18, 34, '#3c6b63'); petals(24, 322, 7, 16, '#d8b878');
    disc(262, '#c99f62'); disc(254, '#7c3227'); petals(16, 200, 22, 40, '#c99f62'); petals(16, 200, 13, 28, '#4a1d19');
    const q = rng(4); g.globalAlpha = .09;
    for (let i = 0; i < 9000; i++) { const a = q() * 7, R = q() * 505; g.fillStyle = q() < .5 ? '#000' : '#ffe9c0'; g.fillRect(Math.cos(a) * R, Math.sin(a) * R, 5, 2); }
  });
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.15, .035, 80), [mats.cloth, std({ map: rugT, roughness: 1 }), mats.cloth]);
  rug.position.set(FIRE.x, .02, FIRE.z + .1); rug.receiveShadow = true; scene.add(rug);

  // ---------- wingback armchairs ----------
  for (const s of [-1, 1]) armchair(s * 4.0, -.15, s * -.72, s < 0 ? 0x8d7f62 : 0x8c4a30);
  function armchair(x, z, ry, tint) {
    const M = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z).multiply(new THREE.Matrix4().makeScale(1.06, 1.06, 1.06));
    const put = (g, mat, px, py, pz, o = {}) => {
      const m = new THREE.Matrix4().compose(V(px, py, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), V(1, 1, 1));
      B.add(g, mat, 0, 0, 0, { matrix: M.clone().multiply(m), tint: o.tint ?? tint, vary: .04 });
    };
    put(new RoundedBoxGeometry(1.2, .3, 1.1, 4, .08), mats.cloth, 0, .48, 0);
    put(new RoundedBoxGeometry(.98, .24, 1.06, 5, .11), mats.cloth, 0, .72, .08);
    // buttoned back
    const bw = 1.16, bh = 1.3, g = new THREE.BoxGeometry(bw, bh, .24, 40, 44, 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); const u = X / bw * 2, v = Y / bh * 2;
      if (Z > .05) {
        const a = X * 5.2 + Y * 5.2, b = X * 5.2 - Y * 5.2;
        Z += .075 * Math.abs(Math.sin(a * 1.1)) ** .6 * Math.abs(Math.sin(b * 1.1)) ** .6 - .04;
      }
      Y += (1 - u * u) * .13 * (v > 0 ? v : 0); Z -= Math.max(0, Math.abs(u) - .75) * .25;
      p.setXYZ(i, X, Y, Z);
    }
    g.computeVertexNormals();
    put(g, mats.cloth, 0, 1.32, -.44, { rx: -.14 });
    for (const s of [-1, 1]) {
      put(new RoundedBoxGeometry(.16, .95, .5, 4, .075), mats.cloth, s * .58, 1.42, -.24, { ry: s * -.2, rx: -.1 });       // wing
      put(new RoundedBoxGeometry(.2, .46, 1.02, 4, .08), mats.cloth, s * .6, .72, .03);                                    // arm
      put(new THREE.CapsuleGeometry(.135, .86, 6, 16), mats.cloth, s * .63, .98, .06, { rx: Math.PI / 2 });
      put(new THREE.CylinderGeometry(.1, .1, .03, 16), mats.wood, s * .63, .98, .625, { rx: Math.PI / 2, tint: 0xffffff });
      for (const zz of [-.42, .42]) put(new THREE.LatheGeometry([[.05, 0], [.03, .05], [.06, .16], [.09, .28], [.08, .34]].map(q => new THREE.Vector2(...q)), 10), mats.wood, s * .48, 0, zz, { tint: 0xffffff });
    }
    put(pillow(.58), mats.cloth, 0, 1.06, -.1, { rx: -.35, rz: .12, tint: tint === 0x8c4a30 ? 0x355a55 : 0x6b2a23 });
  }

  // ---------- side tables, lanterns, odds and ends ----------
  for (const s of [-1, 1]) {
    const x = s * 2.95, z = 1.0;
    B.add(new THREE.CylinderGeometry(.42, .42, .06, 24), mats.wood, x, .62, z);
    B.add(new THREE.LatheGeometry([[.24, 0], [.2, .05], [.05, .1], [.07, .25], [.045, .4], [.12, .6]].map(q => new THREE.Vector2(...q)), 14), mats.wood, x, 0, z);
    for (const [dx, dz, h] of [[-.1, -.1, .5], [.14, -.04, .36], [0, .15, .24]]) flames.push(candle(x + dx, .65, z + dz, h, true));
  }
  mug(-3.22, .65, 1.12); mug(3.2, .65, .85);
  for (const [x, z] of [[-1.75, -4.7], [1.75, -4.7], [-7.0, -4.75], [7.0, -4.75]]) lantern(x, 0, z, 1);
  for (const [x, y, z, s] of [[-4.28, 6.95, -3.2, .7], [4.28, 6.95, -3.2, .7], [-7.15, 7.0, -3.4, .65], [7.15, 7.0, -3.4, .65]]) {
    B.add(new THREE.CylinderGeometry(.012, .012, 8.1 - y, 5), mats.brass, x, (y + 8.1) / 2 + .2, z); lantern(x, y - .4, z, s);
  }
  for (const s of [-1, 1]) for (const [y, z] of [[2.35, -2.9], [5.6, -4.9], [5.6, -2.9]]) sconce(s, y, z);
  for (const s of [-1, 1]) sconceBack(s * 8.0, 5.3);
  for (const x of [-4.9, 4.9]) sconceBack(x, 5.6, true);
  bigPlant(-8.1, FLOOR2, -5.4, 1); bigPlant(8.1, FLOOR2, -5.4, 1);
  bigPlant(-2.35, 0, -4.75, .8); bigPlant(2.35, 0, -4.75, .8);
  painting(-8.05, 4.75, 0); painting(8.05, 4.75, 1);

  function candle(x, y, z, h, holder) {
    if (holder) { B.add(new THREE.CylinderGeometry(.09, .11, .03, 14), mats.brass, x, y + .015, z); B.add(new THREE.CylinderGeometry(.045, .03, .07, 10), mats.brass, x, y + .06, z); y += .06; }
    B.add(new THREE.CylinderGeometry(.042, .048, h, 12), mats.wax, x, y + h / 2, z);
    for (let i = 0; i < 3; i++) B.add(new THREE.SphereGeometry(.014, 6, 5), mats.wax, x + Math.cos(i * 2.1) * .043, y + h - .05 - i * .03, z + Math.sin(i * 2.1) * .043, { s: [1, 2.6, 1] });
    return { x, y: y + h + .055, z, s: 1 };
  }
  function lantern(x, y, z, s) {
    B.add(new THREE.CylinderGeometry(.17 * s, .19 * s, .05 * s, 6), mats.brass, x, y + .03 * s, z);
    for (let i = 0; i < 6; i++) B.add(new THREE.CylinderGeometry(.013 * s, .013 * s, .44 * s, 5), mats.brass, x + Math.cos(i / 6 * 6.283) * .15 * s, y + .27 * s, z + Math.sin(i / 6 * 6.283) * .15 * s);
    B.add(new THREE.ConeGeometry(.22 * s, .18 * s, 6), mats.brass, x, y + .58 * s, z);
    B.add(new THREE.TorusGeometry(.05 * s, .012 * s, 6, 12), mats.brass, x, y + .71 * s, z);
    B.add(new THREE.CylinderGeometry(.065 * s, .065 * s, .2 * s, 10), mats.wax, x, y + .15 * s, z);
    flames.push({ x, y: y + .31 * s, z, s: 1.25 * Math.max(s, .75) });
  }
  function sconce(s, y, z) {
    const x = s * (HALF - .2);
    B.add(new THREE.SphereGeometry(.1, 10, 8), mats.brass, x, y, z, { s: [.4, 1.6, 1] });
    bar([V(x, y, z), V(x - s * .12, y - .12, z), V(x - s * .26, y - .03, z)], .018, mats.brass);
    flames.push(candle(x - s * .26, y, z, .22, true));
  }
  function sconceBack(x, y, narrow) {
    const z = narrow ? CASE.z + CASE_D + .04 : BACK + .06;
    B.add(new THREE.SphereGeometry(.09, 10, 8), mats.brass, x, y, z, { s: [1, 1.7, .4] });
    for (const d of narrow ? [0] : [-.22, .22]) { bar([V(x, y, z), V(x + d * .6, y - .12, z + .12), V(x + d, y - .02, z + .2)], .016, mats.brass); flames.push(candle(x + d, y, z + .2, .2, true)); }
  }
  function urn(x, y, z, s) {
    const g = new THREE.LatheGeometry([[0, 0], [.1, 0], [.12, .03], [.17, .12], [.18, .22], [.13, .32], [.09, .36], [.12, .4]].map(q => new THREE.Vector2(q[0] * s, q[1] * s)), 16);
    B.add(g, mats.gloss, x, y, z, { tint: [0x5d7d72, 0xa4613d, 0xc2a372, 0x43586b][Math.floor(r() * 4)] });
    for (let i = 0; i < 16; i++) { const a = r() * 6.3, l = .25 + r() * .3; leafAt(V(x + Math.cos(a) * l * .55, y + .4 * s + l * .7, z + Math.sin(a) * l * .4), .16 + r() * .08, [0x9c8a5a, 0xb59a72, 0x7a8458][i % 3]); }
  }
  function globe(x, y, z) {
    B.add(new THREE.CylinderGeometry(.11, .14, .05, 14), mats.wood, x, y + .025, z); B.add(new THREE.CylinderGeometry(.02, .02, .1, 8), mats.brass, x, y + .1, z);
    B.add(new THREE.SphereGeometry(.18, 22, 16), mats.gloss, x, y + .32, z, { tint: 0x6f8f80 });
    B.add(new THREE.TorusGeometry(.2, .012, 6, 30), mats.brass, x, y + .32, z, { ry: .5, rx: .3 });
  }
  function mug(x, y, z) {
    B.add(new THREE.CylinderGeometry(.075, .065, .14, 16), mats.gloss, x, y + .07, z, { tint: 0x4e6f6a });
    B.add(new THREE.TorusGeometry(.045, .014, 6, 14), mats.gloss, x + .085, y + .075, z, { tint: 0x4e6f6a });
    B.add(new THREE.CircleGeometry(.066, 16), mats.gloss, x, y + .142, z, { rx: -Math.PI / 2, tint: 0x2a1409 });
  }
  function painting(x, y, k) {
    const t = canvasTex(256, 320, (g, w, h) => {
      const q = rng(60 + k), gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, k ? '#c9a06a' : '#4f7479'); gr.addColorStop(1, k ? '#5c3a26' : '#d9c9a0');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let l = 0; l < 4; l++) { g.fillStyle = k ? ['#8a6442', '#6d4c33', '#533826', '#38251a'][l] : ['#7fa09a', '#5a8079', '#3d605a', '#28443f'][l];
        g.beginPath(); g.moveTo(0, h); for (let i = 0; i <= 8; i++) g.lineTo(i * w / 8, h * (.42 + l * .14) - q() * 46); g.lineTo(w, h); g.fill(); }
      g.fillStyle = '#f3e6bd'; g.beginPath(); g.arc(w * .65, h * .2, 18, 0, 7); g.fill();
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.9, 1.12), std({ map: t })); m.position.set(x, y, BACK + .09); scene.add(m);
    for (const s of [-1, 1]) { B.add(new THREE.BoxGeometry(.09, 1.3, .08), mats.brass, x + s * .49, y, BACK + .08); B.add(new THREE.BoxGeometry(1.06, .09, .08), mats.brass, x, y + s * .6, BACK + .08); }
  }

  // ---------- greenery ----------
  function leafGeo() {
    const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(.34, .3, 0, 1); s.quadraticCurveTo(-.34, .3, 0, 0);
    const g = new THREE.ShapeGeometry(s, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, -.5 * p.getX(i) ** 2 - .12 * p.getY(i) ** 2);
    g.computeVertexNormals(); return g;
  }
  var LEAF;
  function leafAt(p, size, tint) {
    LEAF ||= leafGeo();
    B.add(LEAF, mats.leaf, p.x, p.y, p.z, { rx: (r() - .5) * 2.2, ry: (r() - .5) * 2.4, rz: r() * 6.3, s: size, tint, vary: .4 });
  }
  function vine(pts, n, size, tints) {
    const c = new THREE.CatmullRomCurve3(pts);
    B.add(new THREE.TubeGeometry(c, 30, .014, 5), mats.bark);
    for (let i = 0; i < n; i++) { const p = c.getPoint(r()); p.x += (r() - .5) * size * 1.3; p.y += (r() - .5) * size * 1.3; p.z += r() * size * .7; leafAt(p, size * (.6 + r() * .7), tints[Math.floor(r() * tints.length)]); }
  }
  function garland(s) {
    // swags over the balcony edge with little red berries
    for (const [a, b] of [[2.6, 4.7], [4.7, 6.9]]) {
      vine([V(s * a, FLOOR2 + .74, FRONT + .02), V(s * (a + b) / 2, FLOOR2 + .46, FRONT + .06), V(s * b, FLOOR2 + .74, FRONT + .02)], 50, .15, GREEN);
      for (let i = 0; i < 9; i++) { const t = r(), x = lerp(a, b, t); B.add(new THREE.SphereGeometry(.032, 8, 6), mats.gloss, s * x, FLOOR2 + .72 - .26 * Math.sin(t * Math.PI) + (r() - .5) * .08, FRONT + .16, { tint: 0xa52c22 }); }
    }
    // ivy framing the window
    vine([V(s * 2.2, 1.3, BACK + .15), V(s * 2.12, 3.4, BACK + .15), V(s * 2.1, 5, BACK + .15), V(s * 1.6, 6.6, BACK + .15), V(s * .5, 7.6, BACK + .15)], 120, .2, GREEN);
    vine([V(s * 8.5, 7.8, -3), V(s * 8.4, 6.2, -2.9), V(s * 8.45, 4.6, -2.8), V(s * 8.4, 3.6, -2.9)], 60, .24, GREEN);
    // strung lights across the beam
    const c = new THREE.CatmullRomCurve3([0, 1, 2, 3, 4].map(k => V(s * (.3 + k * 2.05), k % 2 ? 7.35 : 7.8, -3.0)));
    B.add(new THREE.TubeGeometry(c, 60, .01, 4), mats.bark);
    for (let i = 0; i < 18; i++) { const p = c.getPoint((i + .5) / 18); B.add(new THREE.SphereGeometry(.04, 8, 6), mats.wax, p.x, p.y - .05, p.z); flames.push({ x: p.x, y: p.y - .05, z: p.z + .05, s: .42 }); }
  }
  function bigPlant(x, y, z, s) {
    B.add(new THREE.LatheGeometry([[.16, 0], [.2, .05], [.25, .36], [.28, .4], [.25, .41], [.22, .36]].map(q => new THREE.Vector2(q[0] * s, q[1] * s)), 16), mats.gloss, x, y, z, { tint: 0x9a5a38 });
    for (let i = 0; i < 80; i++) { const a = r() * 6.3, l = r(); leafAt(V(x + Math.cos(a) * l * .42 * s, y + (.45 + (1 - l * .6) * r() * .85) * s, z + Math.sin(a) * l * .3 * s), .28 * s, GREEN[i % 4]); }
  }
  return { B, mats, flames, skyMesh };
}
