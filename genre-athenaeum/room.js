import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, canvasTex, woodTex, plank, Builder, lerp, weather, noise3 } from './util.js';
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
  const stoneT = canvasTex(512, 512, (g, w, h) => {
    const q = rng(17); g.fillStyle = '#d8d2c8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const x = q() * w, y = q() * h, R = 20 + q() * 70, k = g.createRadialGradient(x, y, 0, x, y, R), dk = q() < .55;
      k.addColorStop(0, dk ? 'rgba(90,82,74,.28)' : 'rgba(255,246,226,.3)'); k.addColorStop(1, 'rgba(128,120,110,0)'); g.fillStyle = k; g.fillRect(x - R, y - R, 2 * R, 2 * R); }
    for (let i = 0; i < 5200; i++) { g.globalAlpha = .1 + q() * .4; g.fillStyle = q() < .6 ? '#6d665f' : '#fffaf0'; const z = .6 + q() * 1.8; g.fillRect(q() * w, q() * h, z, z); }
    for (let i = 0; i < 60; i++) { // lichen and mineral bloom
      const x = q() * w, y = q() * h, R = 4 + q() * 15; g.fillStyle = q() < .55 ? '#8f9277' : '#f2e9d6';
      for (let k = 0; k < 26; k++) { const a = q() * 6.3, d = q() * R; g.globalAlpha = .1 + q() * .3; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1 + q() * 3, 0, 7); g.fill(); } }
    for (let i = 0; i < 130; i++) { const x = q() * w, y = q() * h, z = 1.5 + q() * 5; g.globalAlpha = .55; g.fillStyle = '#3c3530'; g.beginPath(); g.ellipse(x, y, z, z * .7, q() * 3, 0, 7); g.fill(); g.fillStyle = '#f5efe2'; g.globalAlpha = .4; g.beginPath(); g.ellipse(x + 1.4, y + 1.6, z * .8, z * .5, q() * 3, 0, 7); g.fill(); } // pits
    g.globalAlpha = .6; g.strokeStyle = '#2e2823';
    for (let i = 0; i < 24; i++) { let x = q() * w, y = q() * h, a = q() * 6; g.lineWidth = .7 + q(); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 14; k++) { a += (q() - .5) * .9; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); } g.stroke(); }
  }, { repeat: true });
  // cracked leather, neutral so the tint does the colour
  const leatherT = canvasTex(1024, 1024, (g, w, h) => {
    const q = rng(18); g.fillStyle = '#cfcac2'; g.fillRect(0, 0, w, h);
    const blot = (n, col, a, R0, R1) => { for (let i = 0; i < n; i++) { const x = q() * w, y = q() * h, R = R0 + q() * R1; for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
      const k = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, R); k.addColorStop(0, `rgba(${col},${a * (.4 + q() * .6)})`); k.addColorStop(1, `rgba(${col},0)`); g.fillStyle = k; g.fillRect(x + dx - R, y + dy - R, 2 * R, 2 * R); } } };
    blot(26, '58,46,36', .5, 40, 130); blot(22, '255,244,222', .55, 40, 110);
    for (let i = 0; i < 620; i++) {                       // creases and cracks
      let x = q() * w, y = q() * h, a = q() * 6.3; g.lineWidth = .5 + q() * 1.5; g.strokeStyle = q() < .7 ? `rgba(46,34,26,${.16 + q() * .36})` : `rgba(255,246,228,${.14 + q() * .3})`;
      g.beginPath(); g.moveTo(x, y); for (let k = 0, n = 4 + q() * 16; k < n; k++) { a += (q() - .5) * 1.3; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); } g.stroke();
    }
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(238,220,190,${.3 + q() * .4})`; g.beginPath(); g.ellipse(q() * w, q() * h, 2 + q() * 9, 1 + q() * 4, q() * 3, 0, 7); g.fill(); } // scuffed through
    for (let i = 0; i < 9000; i++) { g.fillStyle = q() < .5 ? 'rgba(30,22,16,.16)' : 'rgba(255,250,238,.15)'; g.fillRect(q() * w, q() * h, 1.6, 1.6); }
  }, { repeat: true });
  const clothT = canvasTex(512, 512, (g, w, h) => {
    const q = rng(19); g.fillStyle = '#ece8e0'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const up = (x + y) / 4 % 2, v = q(); g.fillStyle = up ? `rgba(255,248,232,${.1 + v * .3})` : `rgba(40,28,18,${.1 + v * .32})`; g.fillRect(x, y, up ? 4 : 3, up ? 3 : 4); }
    for (let i = 0; i < 24; i++) { const x = q() * w, y = q() * h, R = 20 + q() * 70, k = g.createRadialGradient(x, y, 0, x, y, R), d = q() < .5; k.addColorStop(0, d ? 'rgba(50,36,24,.36)' : 'rgba(250,240,220,.4)'); k.addColorStop(1, 'rgba(128,120,110,0)'); g.fillStyle = k; g.fillRect(x - R, y - R, 2 * R, 2 * R); }
    for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(255,246,226,${.2 + q() * .35})`; g.lineWidth = .8; const x = q() * w, y = q() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + q() * 20 - 10, y + q() * 20 - 10, x + q() * 30 - 15, y + q() * 30 - 15); g.stroke(); } // loose threads
  }, { repeat: true });
  const scuff = t => { const g = t.image.getContext('2d'), q = rng(20), { width: w, height: h } = t.image;
    for (let i = 0; i < 260; i++) { const x = q() * w, y = q() * h, l = 8 + q() * q() * 130, a = (q() - .5) * .7; g.globalAlpha = .12 + q() * .32; g.strokeStyle = q() < .6 ? '#d9b285' : '#21120a'; g.lineWidth = .5 + q() * 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    for (let i = 0; i < 70; i++) { g.globalAlpha = .05 + q() * .1; g.fillStyle = q() < .5 ? '#1c0f07' : '#c9a273'; g.beginPath(); g.ellipse(q() * w, q() * h, 3 + q() * 26, 2 + q() * 9, 0, 0, 7); g.fill(); }
    g.globalAlpha = 1; };
  [wood, darkW, floorW, floorW].forEach(scuff);
  const mats = {
    wood: std({ map: wood, bumpMap: wood, bumpScale: 1.2 }),
    dark: std({ map: darkW, bumpMap: darkW, bumpScale: 1.2 }),
    floor: std({ map: floorW, bumpMap: floorW, bumpScale: 1.4, roughness: .62 }),
    stone: std({ map: stoneT, bumpMap: stoneT, bumpScale: 5, roughness: .92 }), ash: std({ color: 0x1d1512, roughness: 1 }),
    bark: std({ color: 0x6a4630, map: darkW, bumpMap: darkW, bumpScale: 5, roughness: 1 }),
    brass: std({ color: 0xc99447, metalness: .75, roughness: .36, emissive: 0x3a2008, emissiveIntensity: .5 }),
    wax: std({ color: 0xf4e3c0, emissive: 0x9a5a22, emissiveIntensity: .35, roughness: .6 }),
    cloth: std({ map: clothT, bumpMap: clothT, bumpScale: 1.6, roughness: .97 }), leather: std({ map: leatherT, bumpMap: leatherT, bumpScale: 2.4, roughness: .62 }), gloss: std({ roughness: .28 }),
    paper: std({ color: 0xe9d8b2, roughness: 1 }), leaf: std({ roughness: .9, side: THREE.DoubleSide }),
    plaster: std({ color: 0x6b4a30, roughness: 1 }),
  };
  mats.leaf.userData.noCast = true;
  mats.cloth.userData.box = 1.5; mats.leather.userData.box = .75; mats.stone.userData.box = 1.15;
  weather(mats.wood, .32, .06); weather(mats.dark, .34, .06); weather(mats.floor, .5, .07, .8); weather(mats.cloth, .36, .1, 1.6);
  weather(mats.leather, .55, .05, 1.8); weather(mats.stone, .55, .2, 2.6); weather(mats.brass, .5, .1, 3); weather(mats.gloss, .35, .06, 3); weather(mats.bark, .5, .25, 4); weather(mats.wax, .12, .03, 4);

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
  for (let i = 0; i < 26; i++) B.add(new THREE.SphereGeometry(.16 + r() * .14, 10, 7), mats.snow ||= std({ color: 0x9fb2c0, emissive: 0x2c4456, emissiveIntensity: .4 }),
    -1.8 + i * .145, win.y0 + .04, BACK - .24, { s: [1.5, .45 + r() * .5, .6] });

  // night outside: sky, then four stands of firs going off into the snow haze, each on its own plane
  const layer = (size, z, w, h, y, draw, tint = 1) => {
    const t = canvasTex(size, size, draw);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: z > -14, depthWrite: false, color: new THREE.Color(tint, tint, tint), toneMapped: true }));
    m.position.set(0, y, z); m.renderOrder = z + 20 - 30; scene.add(m); return m;
  };
  const skyMesh = layer(512, -14.5, 8, 11, 4.4, (g, w, h) => {
    const k = g.createLinearGradient(0, 0, 0, h);
    k.addColorStop(0, '#050c18'); k.addColorStop(.35, '#0b1c2e'); k.addColorStop(.62, '#1a3443'); k.addColorStop(.8, '#2c4a54'); k.addColorStop(1, '#31505a');
    g.fillStyle = k; g.fillRect(0, 0, w, h);
    const q = rng(8);
    const mo = g.createRadialGradient(322, 128, 4, 322, 128, 170);
    mo.addColorStop(0, 'rgba(206,218,205,.62)'); mo.addColorStop(.07, 'rgba(160,185,186,.4)'); mo.addColorStop(.3, 'rgba(90,126,138,.2)'); mo.addColorStop(1, 'rgba(60,100,120,0)');
    g.fillStyle = mo; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = q() * w, y = q() * h * .75, R = 30 + q() * 80, c = g.createRadialGradient(x, y, 0, x, y, R); // cloud
      c.addColorStop(0, q() < .5 ? 'rgba(8,18,30,.17)' : 'rgba(70,98,110,.07)'); c.addColorStop(1, 'rgba(8,18,30,0)'); g.fillStyle = c; g.fillRect(x - R, y - R, R * 2, R * 2); }
    for (let i = 0; i < 46; i++) { g.globalAlpha = .12 + q() * .4; g.fillStyle = '#cfdde0'; g.beginPath(); g.arc(q() * w, q() * h * .45, .4 + q() * .7, 0, 7); g.fill(); }
  });
  // one fir, built from drooping boughs: dark needles first, a little snow on the upper side
  const fir = (g, q, x, by, ht, dark, mid, snow, snowA) => {
    g.lineCap = 'round'; g.strokeStyle = dark; g.lineWidth = ht * .022; g.beginPath(); g.moveTo(x, by); g.lineTo(x + (q() - .5) * 4, by - ht); g.stroke();
    const tiers = Math.round(ht / 8);
    for (let t = 0; t < tiers; t++) {
      const f = t / tiers, y = by - ht * .98 + f * ht * .93, wide = ht * (.03 + .23 * f ** .9) * (.8 + q() * .35);
      for (const s of [-1, 1]) for (let b = 0; b < 3; b++) {
        const L = wide * (.55 + q() * .5), drop = L * (.32 + q() * .22), yy = y + (q() - .5) * 8;
        g.globalAlpha = .85; g.strokeStyle = q() < .6 ? dark : mid; g.lineWidth = 2.2 + ht * .017 * q();
        g.beginPath(); g.moveTo(x, yy); g.quadraticCurveTo(x + s * L * .5, yy + drop * .25, x + s * L, yy + drop); g.stroke();
        for (let n = 0; n < 4; n++) { const k = .35 + q() * .65; g.lineWidth = 1.1; g.globalAlpha = .6; g.beginPath(); g.moveTo(x + s * L * k, yy + drop * k * k); g.lineTo(x + s * L * k + s * 3, yy + drop * k * k + 4 + q() * ht * .03); g.stroke(); }
        if (q() < .62) { g.globalAlpha = snowA * (.35 + q() * .65); g.strokeStyle = snow; g.lineWidth = 1 + ht * .009 * q();
          g.beginPath(); g.moveTo(x + s * L * .28, yy + drop * .04 - 2); g.quadraticCurveTo(x + s * L * .6, yy + drop * .3 - 2, x + s * L * .96, yy + drop * .9 - 2); g.stroke(); }
      }
    }
    g.globalAlpha = 1;
  };
  const drift = (g, w, h, y, top, bot, q) => {
    const k = g.createLinearGradient(0, y - 40, 0, h); k.addColorStop(0, top); k.addColorStop(1, bot); g.fillStyle = k;
    const p = q() * 6; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / w * 7 + p) * h * .018 + Math.sin(x / w * 17 + p) * h * .006); g.lineTo(w, h); g.fill();
  };
  const haze = (g, w, h, y0, y1, col) => { const k = g.createLinearGradient(0, y0, 0, y1); k.addColorStop(0, col.replace('A', '0')); k.addColorStop(1, col.replace('A', '.75')); g.globalCompositeOperation = 'source-atop'; g.fillStyle = k; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'; };
  // far layers get small canvases on purpose: the softness is the distance
  layer(384, -13, 7, 9, 3.9, (g, w, h) => { const q = rng(41); for (let i = 0; i < 26; i++) fir(g, q, q() * w, h * .8 + q() * 8, 95 + q() * 95, '#16303d', '#1d3a47', '#4d6b76', .3); drift(g, w, h, h * .79, '#2c4650', '#263e49', q); haze(g, w, h, h * .35, h * .85, 'rgba(44,74,84,A)'); });
  layer(512, -11.5, 6.6, 9, 4.0, (g, w, h) => {
    const q = rng(42); for (let i = 0; i < 11; i++) fir(g, q, (i < 6 ? .02 + q() * .42 : .68 + q() * .3) * w, h * .8 + q() * 12, 150 + q() * 130, '#0f2631', '#173440', '#5a7680', .4);
    drift(g, w, h, h * .79, '#304a55', '#263f4a', q); haze(g, w, h, h * .4, h * .9, 'rgba(38,66,77,A)');
    // somebody else is awake too
    const cx = w * .565, cy = h * .765; g.fillStyle = '#0d1a20'; g.fillRect(cx - 20, cy - 16, 40, 22);
    g.fillStyle = '#4c6872'; g.beginPath(); g.moveTo(cx - 27, cy - 13); g.lineTo(cx, cy - 33); g.lineTo(cx + 27, cy - 13); g.lineTo(cx + 24, cy - 9); g.lineTo(cx, cy - 27); g.lineTo(cx - 24, cy - 9); g.fill();
    g.fillStyle = '#0d1a20'; g.beginPath(); g.moveTo(cx - 24, cy - 10); g.lineTo(cx, cy - 27); g.lineTo(cx + 24, cy - 10); g.fill();
    const gl = g.createRadialGradient(cx, cy - 5, 1, cx, cy - 5, 52); gl.addColorStop(0, 'rgba(255,176,84,.38)'); gl.addColorStop(1, 'rgba(255,150,60,0)'); g.fillStyle = gl; g.fillRect(cx - 60, cy - 60, 120, 120);
    g.fillStyle = '#ffc673'; g.fillRect(cx - 12, cy - 9, 8, 9); g.fillRect(cx + 4, cy - 9, 8, 9);
  });
  layer(1024, -9.6, 6.4, 9, 4.2, (g, w, h) => { const q = rng(43); for (const x of [.1, .22, .34, .72, .84, .93]) fir(g, q, x * w + q() * 20, h * .86, 330 + q() * 260, '#0a1a22', '#10262f', '#6d8790', .42); drift(g, w, h, h * .84, '#385560', '#253f4b', q); haze(g, w, h, h * .55, h, 'rgba(30,54,66,A)'); });
  layer(1024, -7.9, 6, 8, 4.6, (g, w, h) => { const q = rng(44); for (const [x, t] of [[.17, 700], [.8, 800], [.71, 230]]) fir(g, q, x * w, h * .93, t, '#060f15', '#0b1a21', '#8298a0', .4); drift(g, w, h, h * .9, '#3e5963', '#22394a', q); });
  // the glass: frost creeping in from the edges, and a breath of firelight on it
  layer(512, BACK - .02, 3.7, 6.5, 4.45, (g, w, h) => {
    const q = rng(45);
    const k = g.createRadialGradient(w / 2, h * .95, 10, w / 2, h * .95, w * .42); k.addColorStop(0, 'rgba(255,150,64,.1)'); k.addColorStop(1, 'rgba(255,150,64,0)'); g.fillStyle = k; g.fillRect(0, 0, w, h);
    const cols = [0, .333, .667, 1], rows = [.03, .31, .48, .65, .83, 1];
    for (let a = 0; a < 3; a++) for (let b = 0; b < 5; b++) for (const [ix, iy] of [[0, 1], [1, 1]]) {
      const x = cols[a + ix] * w, y = rows[b + iy] * h, big = iy ? 1 : .5, R = (30 + q() * 30) * (iy ? 1 : .35);
      const f = g.createRadialGradient(x, y, 0, x, y, R); f.addColorStop(0, 'rgba(150,180,195,.1)'); f.addColorStop(1, 'rgba(170,198,208,0)'); g.fillStyle = f; g.fillRect(x - R, y - R, 2 * R, 2 * R);
      g.strokeStyle = 'rgba(185,208,218,.11)'; g.lineWidth = .8;
      for (let n = 0; n < 9 * big; n++) { const an = Math.atan2(iy ? -1 : 1, ix ? -1 : 1) + (q() - .5) * 1.5, L = R * (.4 + q() * .5); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(an) * L, y + Math.sin(an) * L); g.stroke();
        for (let m = .4; m < 1; m += .2) for (const s of [-.7, .7]) { g.beginPath(); g.moveTo(x + Math.cos(an) * L * m, y + Math.sin(an) * L * m); g.lineTo(x + Math.cos(an) * L * m + Math.cos(an + s) * 5, y + Math.sin(an) * L * m + Math.sin(an + s) * 5); g.stroke(); } }
    }
  }).renderOrder = 3;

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
    g.fillStyle = '#2d1606'; let px = 62; do g.font = `700 ${--px}px "Cinzel Decorative", Georgia, serif`; while (g.measureText(G.name).width > 390); g.textAlign = 'center'; g.textBaseline = 'middle';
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
      B.add(plank(w * .52, .012, .505), mats.cloth, p.x, y + .004, p.z, { ry, tint: 0x9a2c22, vary: .05 });      // runner
      B.add(plank(w * .52, rise, .012), mats.cloth, p.x - Math.sin(ry) * .25, y - rise / 2, p.z - Math.cos(ry) * .25, { ry, tint: 0x86271e, vary: .05 });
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
  B.add(new RoundedBoxGeometry(4, .22, .95, 4, .09), mats.cloth, 0, .6, BACK + .55, { tint: 0x8c2f28 });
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
  wearRug(rugT);
  function wearRug(t) {
    const g = t.image.getContext('2d'), q = rng(46), W = 1024; g.setTransform(1, 0, 0, 1, W / 2, W / 2); g.globalAlpha = 1;
    const ang = () => q() * 6.283;
    for (let i = 0; i < 46; i++) { const a = ang(), R = 130 + q() * 350, x = Math.cos(a) * R, y = Math.sin(a) * R, z = 22 + q() * 75; // sun-faded and muddy patches
      const k = g.createRadialGradient(x, y, 0, x, y, z), d = q() < .45; k.addColorStop(0, d ? 'rgba(38,24,14,.5)' : 'rgba(170,140,100,.38)'); k.addColorStop(1, 'rgba(120,95,66,0)'); g.fillStyle = k; g.fillRect(x - z, y - z, 2 * z, 2 * z); }
    for (let i = 0; i < 15; i++) {                                                     // threadbare: warp showing through
      const a = i < 8 ? 1.57 + (q() - .5) * 1.3 : ang(), R = 230 + q() * 220, cx = Math.cos(a) * R, cy = Math.sin(a) * R, z = 24 + q() * 46;
      for (let k = 0; k < z * 22; k++) { const b = ang(), d = Math.sqrt(q()) * z * (.6 + .4 * Math.sin(b * 3 + i)); g.globalAlpha = .35 * (1 - d / z) + .08; g.fillStyle = q() < .7 ? '#a58a63' : '#5b4630'; g.fillRect(cx + Math.cos(b) * d, cy + Math.sin(b) * d * .7, 5 + q() * 6, 1.5); }
    }
    g.globalAlpha = 1;
    const k = g.createRadialGradient(0, -16, 150, 0, -16, 300); k.addColorStop(0, 'rgba(12,8,5,.92)'); k.addColorStop(.4, 'rgba(20,13,8,.5)'); k.addColorStop(1, 'rgba(20,13,8,0)'); g.fillStyle = k; g.beginPath(); g.arc(0, 0, 300, 0, 7); g.fill(); // soot
    for (let i = 0; i < 46; i++) { const a = ang(), R = 200 + q() * q() * 210, x = Math.cos(a) * R, y = Math.sin(a) * R - 16, z = 1.5 + q() * 5; g.fillStyle = 'rgba(60,32,14,.7)'; g.beginPath(); g.arc(x, y, z * 1.7, 0, 7); g.fill(); g.fillStyle = '#0c0705'; g.beginPath(); g.arc(x, y, z, 0, 7); g.fill(); } // spark burns
    for (let i = 0; i < 500; i++) { const a = ang(), R = 190 + q() * 190; g.globalAlpha = .12 + q() * .3; g.fillStyle = '#b9b0a4'; g.fillRect(Math.cos(a) * R, Math.sin(a) * R, 1 + q() * 3, 1 + q() * 2); } // ash
    for (let i = 0; i < 26000; i++) { const a = ang(), R = Math.sqrt(q()) * 508; g.globalAlpha = .05 + q() * .13; g.fillStyle = q() < .55 ? '#1a0e07' : '#e8cfa4'; const L = 3 + q() * 5, b = a + 1.57; g.fillRect(Math.cos(a) * R, Math.sin(a) * R, Math.abs(Math.cos(b)) * L + 1.2, Math.abs(Math.sin(b)) * L + 1.2); } // pile
    // ragged edge and what is left of the fringe
    g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 1;
    for (let i = 0; i < 260; i++) { const a = ang(), R = 494 + q() * 18, z = 2 + q() * 6; g.beginPath(); g.ellipse(Math.cos(a) * R, Math.sin(a) * R, z, z * .6, a, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#a98a5c';
    for (let i = 0; i < 620; i++) { const a = i / 620 * 6.283; if (Math.sin(a * 5 + 1) + Math.sin(a * 13) > 1.25) continue; g.lineWidth = 1 + q(); g.beginPath(); g.moveTo(Math.cos(a) * 485, Math.sin(a) * 485); g.lineTo(Math.cos(a + (q() - .5) * .02) * (500 + q() * 11), Math.sin(a + (q() - .5) * .02) * (500 + q() * 11)); g.stroke(); }
    t.needsUpdate = true;
  }
  const ringG = new THREE.RingGeometry(.01, 3.2, 120, 26).rotateX(-Math.PI / 2), rp = ringG.attributes.position;
  for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), z = rp.getZ(i), R = Math.hypot(x, z) / 3.2;
    rp.setY(i, .012 + .022 * Math.max(0, noise3(x * 1.5, 1, z * 1.5)) + .045 * R ** 12 * Math.max(0, noise3(x * .9, 4, z * .9))); }
  ringG.computeVertexNormals();
  const rug = new THREE.Mesh(ringG, weather(std({ map: rugT, bumpMap: rugT, bumpScale: 3.5, roughness: 1, alphaTest: .5 }), .45, .12, 1.4));
  rug.position.set(FIRE.x, .012, FIRE.z + .1); rug.receiveShadow = true; scene.add(rug);

  // ---------- wingback armchairs ----------
  for (const s of [-1, 1]) armchair(s * 4.0, -.15, s * -.72, s < 0 ? 0xa08d68 : 0xa3512f);
  function armchair(x, z, ry, tint) {
    const M = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z).multiply(new THREE.Matrix4().makeScale(1.06, 1.06, 1.06));
    const put = (g, mat, px, py, pz, o = {}) => {
      const m = new THREE.Matrix4().compose(V(px, py, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), V(1, 1, 1));
      const inv = M.clone().invert();
      B.add(g, mat, 0, 0, 0, { matrix: M.clone().multiply(m), tint: o.tint ?? tint, vary: .04, shade: mat !== mats.leather ? null : w => {
        const l = w.clone().applyMatrix4(inv), n = noise3(l.x * 6, l.y * 6, l.z * 6) * .5 + noise3(l.x * 17, l.y * 17, l.z * 17) * .3;
        let k = lerp(.5, 1, Math.min(1, l.y / .75)) + n * .16;                                            // grubby near the floor
        k += .38 * Math.exp(-(l.x ** 2 + (l.z - .15) ** 2) / .14) * (l.y > .8 && l.y < .95 ? 1 : 0);       // the seat
        k += .42 * Math.max(0, l.y - 1.04) / .1 * (Math.abs(l.x) > .5 && l.y < 1.2 && l.z > .05 ? .8 + n : 0); // ends of the arms
        k += .25 * Math.exp(-(l.x ** 2 / .12 + (l.y - 1.72) ** 2 / .05));                                  // where heads rest
        if (Math.abs(l.x) < .5 && l.y > .9) k *= lerp(.62, 1.08, Math.min(1, Math.max(0, (l.z + .52 + (l.y - 1.3) * .14) / .16)));  // dirt in the button folds
        return k; } });
    };
    put(new RoundedBoxGeometry(1.2, .3, 1.1, 4, .08), mats.leather, 0, .48, 0);
    put(new RoundedBoxGeometry(.98, .24, 1.06, 5, .11), mats.leather, 0, .72, .08);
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
    put(g, mats.leather, 0, 1.32, -.44, { rx: -.14 });
    for (const s of [-1, 1]) {
      put(new RoundedBoxGeometry(.16, .95, .5, 4, .075), mats.leather, s * .58, 1.42, -.24, { ry: s * -.2, rx: -.1 });       // wing
      put(new RoundedBoxGeometry(.2, .46, 1.02, 4, .08), mats.leather, s * .6, .72, .03);                                    // arm
      put(new THREE.CapsuleGeometry(.135, .86, 6, 16), mats.leather, s * .63, .98, .06, { rx: Math.PI / 2 });
      put(new THREE.CylinderGeometry(.1, .1, .03, 16), mats.wood, s * .63, .98, .625, { rx: Math.PI / 2, tint: 0xffffff });
      for (const zz of [-.42, .42]) put(new THREE.LatheGeometry([[.05, 0], [.03, .05], [.06, .16], [.09, .28], [.08, .34]].map(q => new THREE.Vector2(...q)), 10), mats.wood, s * .48, 0, zz, { tint: 0xffffff });
    }
    put(pillow(.58), mats.cloth, 0, 1.06, -.1, { rx: -.35, rz: .12, tint: tint === 0xa3512f ? 0x355a55 : 0x6b2a23 });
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
