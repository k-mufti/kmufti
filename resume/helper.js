// The helper: a turning 5D cube in the hero's bottom-left corner (the page's answer to Vitalis's
// Vitaly orb). It's drawn like the pool's strands - a thick speckled ink stroke with a thin light
// line printed on top, a little off-register - in the hero's own inks (the pool's red line, white on top), and animated on twos like the pool (12 fps). Click it for a short "how this works" card.

const SIZE = 390;
const K = SIZE / 220;   // stroke widths were tuned at 220px

// ---------- colour: the site's own light inks - warm white and a light orange ----------
const WHITE = [1, 1, 1];
// everything else is printed with the hero's own inks, the same way the pool prints them
// (ink × paper on light stock, screened on dark stock), so it changes with the swatches
import { duoInks } from './caustics.js';
const print = (amtBlue, amtPink) => duoInks.paper.map((p, i) => {
  const b = 1 - amtBlue * (1 - duoInks.blue[i]), k = 1 - amtPink * (1 - duoInks.pink[i]);
  return duoInks.screen ? 1 - (1 - p) * (1 - amtBlue * duoInks.blue[i]) * (1 - amtPink * duoInks.pink[i]) : p * b * k;
});
// "Cut-out": orange strands with a dark glow, a white line on top, on near-black glass, all in the hero's inks.
// halo (the fuzzy glow), strand (the thick line), line (the thin top line), glass (the fill under it), dot (its dither)
const LOOK = () => ({ halo: print(1, 0), strand: duoInks.paper, line: WHITE, glass: print(.9, 0), ga: .95, dot: print(.5, 0) });
const ink = {};
let inkKey = '';
function reink() {
  const key = JSON.stringify(duoInks);
  if (key === inkKey) return false;
  inkKey = key;
  Object.assign(ink, LOOK());
  return true;
}
const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(v * 255)).join(',')},${a})`;

// ---------- the shapes (temporary: three to pick from) ----------
// all 4D, corners about 2 from the middle; each is { V: corners, E: edges as [i, j] }
const rot = (p, a, b, t) => { const c = Math.cos(t), s = Math.sin(t), x = p[a], y = p[b]; p[a] = x * c - y * s; p[b] = x * s + y * c; };
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
export const SHAPES = [
  { name: 'Tesseract', make() {     // the 4D cube: 16 corners, 32 edges
    const V = [];
    for (let i = 0; i < 16; i++) V.push([0, 1, 2, 3].map((k) => (i >> k & 1 ? 1 : -1)));
    const E = [];
    for (let i = 0; i < 16; i++) for (let k = 0; k < 4; k++) { const j = i ^ (1 << k); if (i < j) E.push([i, j]); }
    return { V, E };
  } },
  { name: 'Crystal', make() {       // the 16-cell: 8 corners, every one joined to all but its opposite; no 3D twin
    const V = [];
    for (let k = 0; k < 4; k++) for (const s of [1, -1]) { const p = [0, 0, 0, 0]; p[k] = 2 * s; V.push(p); }
    const E = [];
    for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) if (dist(V[i], V[j]) < 3.9) E.push([i, j]);
    return { V, E };
  } },
  { name: 'Rings', make() {         // a 5×5 duoprism: two pentagons multiplied together, 25 corners in neat
    // interlocking rings (as orderly as a tesseract, which is 4×4, but round instead of square)
    const n = 5, R = Math.SQRT2, V = [], E = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const a = i / n * Math.PI * 2, b = j / n * Math.PI * 2;
      V.push([R * Math.cos(a), R * Math.sin(a), R * Math.cos(b), R * Math.sin(b)]);
      E.push([i * n + j, ((i + 1) % n) * n + j], [i * n + j, i * n + (j + 1) % n]);
    }
    return { V, E };
  } },
];
let shapeId = Math.max(0, Math.min(2, +(localStorage.getItem('resume.helperShape') ?? 0) || 0));
let V, E;
const setShape = (id) => { shapeId = id; ({ V, E } = SHAPES[id].make()); };
setShape(shapeId);

// def (optional): how stretched each axis is, and how far out each corner is pushed
function project(t, def) {
  const turn = (p) => {
    rot(p, 0, 3, t * .55); rot(p, 1, 3, t * .32);   // the 4D turn
    rot(p, 0, 2, t * .21); rot(p, 1, 2, .55);       // a steady 3D tilt so it reads as a solid
    return p;
  };
  return V.map((v, i) => {
    const p = turn(v.slice());
    // perspective comes from the true shape, so stretching it can never blow the projection up
    const k4 = 1 / (2.6 - p[3]);
    const k3 = 1 / (2.4 - p[2] * k4);
    const q = def ? turn(v.map((c, k) => c * def.ax[k] * def.vs[i])) : p;
    return { x: q[0] * k4 * k3, y: q[1] * k4 * k3, w: k4 };   // w: nearer = drawn heavier
  });
}

// ---------- motion (temporary: three to pick from) ----------
// no more springs: every corner and axis breathes in and out on its own slow, overlapping waves,
// so sides grow and shrink without ever jumping. fps: how often it's redrawn; pace: how fast it morphs and turns
export const MOTIONS = [
  { name: 'Slow, 12 fps', fps: 12, pace: 1, turn: .5 },
  { name: 'Slow, smooth', fps: 60, pace: 1, turn: .5 },
  { name: 'Faster, smooth', fps: 60, pace: 2.2, turn: .9 },
];
let motionId = Math.max(0, Math.min(2, +(localStorage.getItem('resume.helperMotion') ?? 0) || 0));
const waves = (n) => Array.from({ length: n }, () => [Math.random() * 6.3, Math.random() * 6.3, .7 + Math.random() * .6, .3 + Math.random() * .3]);
const breathe = ([a, b, f1, f2], m, amp) => 1 + amp * Math.sin(m * f1 + a) * (.6 + .4 * Math.sin(m * f2 + b));

// ---------- drawing ----------
export function initHelper(host = document.getElementById('hero')) {
  if (!host) return;
  const wrap = document.createElement('div');
  wrap.className = 'helper';
  wrap.innerHTML = `
    <div class="help-card mono" id="helpCard" role="dialog" aria-label="How this works" hidden>
      <button class="help-x" aria-label="Close">×</button>
      <h3 class="help-title">How this works</h3>
      <ol>
        <li><b>Drop your resumes</b> anywhere on the page (PDFs). They stay in this browser: nothing is uploaded.</li>
        <li><b>They sort themselves</b> into piles by field. A file with the same name, or one dropped onto a sheet, becomes a new version.</li>
        <li><b>Click a resume</b> to open it full size and flip between its versions.</li>
        <li><b>Which resume?</b> Paste a job posting and get the one to send, its match %, and the words it's missing. Drag the bookmarklet to your bar to do it from any job site.</li>
        <li><b>Make it yours:</b> the swatches up top change the inks, the tabs change the cover.</li>
      </ol>
    </div>
    <button class="help-btn" aria-label="Which résumé? Match one to a job posting">
      <canvas width="${SIZE * 2}" height="${SIZE * 2}"></canvas>
      <span class="help-tag mono">WHICH RÉSUMÉ?</span>
    </button>`;
  host.appendChild(wrap);

  // temporary: pick a shape, a motion and how long the race takes (remembered); remove once chosen
  let raceSecs = Math.max(.4, Math.min(3, +(localStorage.getItem('resume.raceSecs') ?? 1.3) || 1.3));
  const pick = document.createElement('div');
  pick.className = 'tess-pick mono';
  const row = (label, list, cur, key) => `<span>${label}</span>` + list.map((x, i) => `<button data-${key}="${i}" title="${x.name}" aria-pressed="${i === cur}">${i + 1}</button>`).join('');
  pick.innerHTML = row('SHAPE', SHAPES, shapeId, 'shape') + row('MOTION', MOTIONS, motionId, 'motion')
    + `<span>RACE</span><input type="range" class="race-s" min="0.4" max="3" step="0.05" value="${raceSecs}"><output>${raceSecs.toFixed(2)}s</output>` + '<em></em>';
  pick.querySelector('.race-s').addEventListener('input', (e) => {
    raceSecs = +e.target.value; localStorage.setItem('resume.raceSecs', raceSecs);
    pick.querySelector('output').textContent = raceSecs.toFixed(2) + 's';
  });
  const label = () => (pick.querySelector('em').textContent = `${SHAPES[shapeId].name} · ${MOTIONS[motionId].name}`);
  label();
  wrap.appendChild(pick);
  pick.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.shape) {
      setShape(+b.dataset.shape); localStorage.setItem('resume.helperShape', shapeId);
      cornerW = waves(V.length); morph(); fitBase();
    } else { motionId = +b.dataset.motion; localStorage.setItem('resume.helperMotion', motionId); }
    pick.querySelectorAll('[data-shape]').forEach((x) => x.setAttribute('aria-pressed', +x.dataset.shape === shapeId));
    pick.querySelectorAll('[data-motion]').forEach((x) => x.setAttribute('aria-pressed', +x.dataset.motion === motionId));
    label();
  });


  const btn = wrap.querySelector('.help-btn'), card = wrap.querySelector('.help-card'), cv = btn.querySelector('canvas');

  // ---------- click: the shape grows until its glass fills the screen, and "Which résumé?" opens inside it ----------
  const ov = document.createElement('div');
  ov.className = 'which'; ov.hidden = true;
  ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Which résumé?');
  ov.innerHTML = `<div class="which-bar"><button class="which-how mono" aria-expanded="false">HOW THIS WORKS</button><button class="which-x mono">CLOSE ×</button></div><div class="which-in"></div>`;
  ov.appendChild(card);                                   // the how-this-works card lives in there now
  document.body.appendChild(ov);
  const setHow = (o) => { card.hidden = !o; ov.querySelector('.which-how').setAttribute('aria-expanded', o); };
  ov.querySelector('.which-how').addEventListener('click', () => setHow(card.hidden));
  card.querySelector('.help-x').addEventListener('click', () => setHow(false));
  // the zoom itself happens in frame(): zoom.to is where it's headed (0 = in its corner, 1 = filling the screen)
  const zoom = { e: 0, to: 0, done: null };
  let home = null;
  function openWhich() {
    if (zoom.to === 1) return;
    zoom.to = 1;
    zoom.done = () => {
      const m = document.getElementById('matcher');
      if (m) { home = { parent: m.parentNode, next: m.nextSibling }; ov.querySelector('.which-in').appendChild(m); }
      ov.hidden = false;
      ov.classList.remove('in'); void ov.offsetWidth; ov.classList.add('in');
      setTimeout(() => document.getElementById('jobText')?.focus({ preventScroll: true }), 300);
    };
    document.body.classList.add('which-open');
  }
  function closeWhich() {
    if (zoom.to === 0 || ov.hidden) return;
    setHow(false);
    ov.hidden = true;
    const m = document.getElementById('matcher');
    if (m && home) home.parent.insertBefore(m, home.next);
    zoom.to = 0;
    zoom.done = () => document.body.classList.remove('which-open');
  }
  btn.addEventListener('click', openWhich);
  ov.querySelector('.which-x').addEventListener('click', closeWhich);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !ov.hidden && document.getElementById('hall')?.hidden !== false) closeWhich(); });

  const dpr = 2, W = SIZE * dpr, g = cv.getContext('2d');
  const plate = () => { const c = document.createElement('canvas'); c.width = c.height = W; return c; };
  // speckle sheets: where the ink didn't take (the pool's strands are speckled the same way)
  const speckle = (p) => { const c = plate(), x = c.getContext('2d'), img = x.createImageData(W, W);
    for (let i = 0; i < img.data.length; i += 4) img.data[i + 3] = Math.random() < p ? 255 : 0;
    x.putImageData(img, 0, 0); return c; };
  const layers = [
    // [width, colour, alpha, speckle, offset]: a fuzzy halo, the orange strand, a white line on top off-register
    { w: 19, c: 'halo', a: .45, p: .55, d: [0, 0] },
    { w: 8, c: 'strand', a: 1, p: .24, d: [0, 0] },
    { w: 2.4, c: 'line', a: 1, p: .1, d: [1.4, -1.1] },
  ].map((l) => ({ ...l, sp: speckle(l.p), w: l.w * K, d: l.d.map((v) => v * K), cv: plate() }));

  // ---------- the shape doesn't hold still: corners and axes breathe on their own waves ----------
  let cornerW = waves(V.length), axisW = waves(4), m = Math.random() * 50;
  const def = { ax: [1, 1, 1, 1], vs: [] };
  function morph() {
    // only whole directions stretch and squash, never single corners, so edges stay parallel
    // and it always reads as a clean shape, just longer or flatter
    def.ax = axisW.map((w) => breathe(w, m * .6, .22));
    def.vs = cornerW.map(() => 1);
  }

  // ---------- the glass under it: its outer edge, redrawn every frame ----------
  // smoked glass with a sparse orange dither, filling exactly the shape's outer edge
  const PAD = 4 * dpr * K;   // just under the strands' glow, so the shape's own outer strands are the only edge
  let outline = [];
  function hull(pts) {                                  // convex hull (monotone chain)
    const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const crossZ = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const p of P) { while (lo.length > 1 && crossZ(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (const p of P.reverse()) { while (up.length > 1 && crossZ(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }
  function wrapAround(pts) {                            // hull pushed out by PAD at every corner
    const h = hull(pts.map((p) => [p.x * scale, p.y * scale]));
    const n = h.length;
    outline = h.map((c, i) => {
      const a = h[(i - 1 + n) % n], b = h[(i + 1) % n];
      // outward normals of the two sides meeting here (hull runs counter-clockwise in y-down = clockwise on screen)
      const n1 = [c[1] - a[1], a[0] - c[0]], n2 = [b[1] - c[1], c[0] - b[0]];
      const l1 = Math.hypot(...n1) || 1, l2 = Math.hypot(...n2) || 1;
      const m = [n1[0] / l1 + n2[0] / l2, n1[1] / l1 + n2[1] / l2], lm = Math.hypot(...m) || 1;
      const push = PAD / Math.max(.72, (m[0] / lm) * (n1[0] / l1) + (m[1] / lm) * (n1[1] / l1));   // keeps the gap even along both sides
      return [c[0] + (m[0] / lm) * push, c[1] + (m[1] / lm) * push];
    });
  }
  const shape = (ctx, inset = 0, dx = 0, dy = 0) => {
    const cx = outline.reduce((s, p) => s + p[0], 0) / outline.length, cy = outline.reduce((s, p) => s + p[1], 0) / outline.length;
    ctx.beginPath();
    outline.forEach((p, i) => { const d = Math.hypot(p[0] - cx, p[1] - cy) || 1, k = 1 - inset / d;
      ctx[i ? 'lineTo' : 'moveTo'](W / 2 + dx + cx + (p[0] - cx) * k, W / 2 + dy + cy + (p[1] - cy) * k); });
    ctx.closePath(); };

  const dots = speckle(.07), dx = dots.getContext('2d');   // the dither, re-tinted when the inks change
  const tintDots = () => { dx.globalCompositeOperation = 'source-in'; dx.fillStyle = css(ink.dot, .7); dx.fillRect(0, 0, W, W); };
  // the glass only: no rim of its own, the shape's outer strands are its edge
  function drawShape() { if (!ink.ga) return; g.save(); shape(g); g.fillStyle = css(ink.glass, ink.ga); g.fill(); g.clip(); if (!ink.noDots) g.drawImage(dots, 0, 0); g.restore(); }

  // fit: sized to how wide the shape usually is, and squeezed only on the frames where it plus its
  // outline wouldn't fit the canvas
  const room = W / 2 - 22 * dpr * K;   // the glow around the strands needs room too
  const extOf = (pts) => pts.reduce((m, p) => Math.max(m, Math.abs(p.x), Math.abs(p.y)), 0);
  let base = 1, scale = 1;
  const fitBase = () => { const exts = Array.from({ length: 400 }, (_, k) => extOf(project(k * .37))).sort((a, b) => a - b);
    base = room * .86 / exts[Math.floor(exts.length * .6)]; scale = base; };
  fitBase();

  // ---------- the stage: a full-screen canvas the shape moves onto while it stretches ----------
  // drawn at screen size (not a blown-up picture): the corners themselves move out until the
  // glass covers the whole screen, with the lines staying sharp
  const stage = document.createElement('canvas');
  stage.className = 'which-stage'; stage.hidden = true; stage.setAttribute('aria-hidden', 'true');
  document.body.appendChild(stage);
  const sg = stage.getContext('2d');
  let S = null;
  function buildStage() {
    const w = innerWidth, h = innerHeight;
    if (S && S.w === w && S.h === h) return;
    stage.width = w; stage.height = h;
    const pl = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const sp = (p) => { const c = pl(), x = c.getContext('2d'), img = x.createImageData(w, h);
      for (let i = 0; i < img.data.length; i += 4) img.data[i + 3] = Math.random() < p ? 255 : 0;
      x.putImageData(img, 0, 0); return c; };
    S = { w, h, layers: layers.map((l) => ({ cv: pl(), sp: sp(l.p) })), dots: sp(.07), inkKey: '' };
  }
  let race = null;   // who races where, picked fresh each time it opens
  const ease = (x) => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  // how big the shape must be (around the screen's middle) for its glass to cover every corner of the screen
  function fillScale(pts) {
    const h = hull(pts.map((p) => [p.x, p.y])), Q = [[-S.w / 2, -S.h / 2], [S.w / 2, -S.h / 2], [-S.w / 2, S.h / 2], [S.w / 2, S.h / 2]];
    let need = 0;
    h.forEach((a, i) => {
      const b = h[(i + 1) % h.length], n = [b[1] - a[1], a[0] - b[0]], d = n[0] * a[0] + n[1] * a[1];
      if (d > 1e-6) for (const q of Q) need = Math.max(need, (n[0] * q[0] + n[1] * q[1]) / d);
    });
    return need * 1.08;
  }
  function drawStage(pts) {
    buildStage();
    if (S.inkKey !== inkKey) {                          // dither in the current inks
      const x = S.dots.getContext('2d'); x.globalCompositeOperation = 'source-in'; x.fillStyle = css(ink.dot, .7); x.fillRect(0, 0, S.w, S.h); S.inkKey = inkKey;
    }
    const r = cv.getBoundingClientRect(), k = r.width / W;   // corner canvas → screen
    const from = scale * k, ccx = r.left + r.width / 2, ccy = r.top + r.height / 2;
    const hw = S.w / 2, hh = S.h / 2;
    // the race: every corner of the shape heads out on its own, at its own moment, but they all land
    // where a perfectly proportioned giant version of the shape would be (big enough that its glass
    // covers the whole screen), so it's never bent out of shape once it arrives
    if (!race || race.n !== pts.length) race = { n: pts.length, delay: pts.map(() => Math.random() * .35) };
    const big = fillScale(pts);
    const P = pts.map((p, i) => {
      const ax = ccx + p.x * from, ay = ccy + p.y * from;            // where it is in the corner
      const bx = hw + p.x * big, by = hh + p.y * big;                 // where it lands
      const u = Math.max(0, Math.min(1, (zoom.e - race.delay[i]) / (1 - .35)));
      const f = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;  // gets going, then eases in
      return { x: ax + (bx - ax) * f, y: ay + (by - ay) * f, w: p.w };
    });
    const e = ease(zoom.e);
    const thick = k * dpr * (1 + e * 1.4);              // lines get a bit heavier as it grows
    sg.clearRect(0, 0, S.w, S.h);
    // glass: exactly the shape's outer edge
    const h = hull(P.map((p) => [p.x, p.y]));
    if (ink.ga && h.length > 2) {
      sg.save(); sg.beginPath(); h.forEach((p, i) => sg[i ? 'lineTo' : 'moveTo'](p[0], p[1])); sg.closePath();
      sg.fillStyle = css(ink.glass, ink.ga); sg.fill(); sg.clip(); if (!ink.noDots) sg.drawImage(S.dots, 0, 0); sg.restore();
    }
    layers.forEach((l, li) => {
      const { cv: c, sp } = S.layers[li], x = c.getContext('2d');
      x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, S.w, S.h);
      x.lineCap = 'round'; x.strokeStyle = css(typeof l.c === 'string' ? ink[l.c] : l.c, l.a);
      const ox = l.d[0] * thick, oy = l.d[1] * thick;
      for (const [i, j] of E) {
        const a = P[i], b = P[j];
        x.lineWidth = l.w * thick * (a.w + b.w) * .9;
        x.beginPath(); x.moveTo(ox + a.x, oy + a.y); x.lineTo(ox + b.x, oy + b.y); x.stroke();
      }
      x.globalCompositeOperation = 'destination-out'; x.drawImage(sp, 0, 0);
      sg.drawImage(c, 0, 0);
    });
  }
  addEventListener('resize', () => { if (!stage.hidden) buildStage(); });

  let t = Math.random() * 20, last = 0, fast = 0;
  btn.addEventListener('pointerenter', () => (fast = 1));
  btn.addEventListener('pointerleave', () => (fast = 0));

  function draw(l, pts) {
    const ctx = l.cv.getContext('2d');
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, W);
    ctx.lineCap = 'round'; ctx.strokeStyle = css(typeof l.c === 'string' ? ink[l.c] : l.c, l.a);
    const cx = W / 2 + l.d[0] * dpr, cy = W / 2 + l.d[1] * dpr;
    for (const [i, j] of E) {
      const a = pts[i], b = pts[j];
      ctx.lineWidth = l.w * dpr * (a.w + b.w) * .9;
      ctx.beginPath(); ctx.moveTo(cx + a.x * scale, cy + a.y * scale); ctx.lineTo(cx + b.x * scale, cy + b.y * scale); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(l.sp, 0, 0);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const mo = MOTIONS[motionId];
    if (!wrap.offsetParent || now - last < 1000 / mo.fps - 2) return;
    const real = Math.min(now - last, 250) / 1000;     // the zoom runs on real time, not the speed slider
    const dt = real * (fast && zoom.to === 0 ? 2 : 1) * duoSpeedOf();
    last = now;
    t += dt * mo.turn; m += dt * mo.pace;
    morph();
    const pts = project(t, def);
    // size: shrinks at once when a stretch would leave the canvas, grows back gently (no popping)
    const fit = Math.min(base, room / extOf(pts));
    scale = fit < scale ? fit : scale + (fit - scale) * .3;
    if (reink()) tintDots();
    if (zoom.e !== zoom.to) {                            // stretching out to fill the screen, or back into the corner
      zoom.e = Math.max(0, Math.min(1, zoom.e + Math.sign(zoom.to - zoom.e) * real / raceSecs));
      if (zoom.e === zoom.to) { const d = zoom.done; zoom.done = null; d?.(); }
    }
    const away = zoom.e > 0 || zoom.to > 0;
    if (!away) race = null;
    stage.hidden = !away; cv.style.visibility = away ? 'hidden' : '';
    if (away) { drawStage(pts); return; }
    wrapAround(pts);
    g.clearRect(0, 0, W, W);
    drawShape();
    for (const l of layers) { draw(l, pts); g.drawImage(l.cv, 0, 0); }
  }
  requestAnimationFrame(frame);
}
// follow the hero's speed slider when it exists (Duotone), otherwise a steady 1
const duoSpeedOf = () => { const s = document.getElementById('duoSpeed'); return s ? Math.max(.15, +s.value || 1) : 1; };
