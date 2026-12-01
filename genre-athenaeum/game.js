import * as THREE from 'three';
import { makePhysics, clearance } from './physics.js';
import { makeBooks, wrap, deal, remember } from './books.js';
import { makeTitle } from './title3d.js';
import { GENRES } from './genres.js';
import { CASES, CASE, FIRE } from './room.js';
import { canvasTex, clamp, rng } from './util.js';
import { page, thump, knock, chime, boing, rush, scoreTimes } from './sound.js';

const KEY = 'genre-athenaeum-2', $ = id => document.getElementById(id);
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };

export function makeGame({ scene, camera, canvas, slots, fire }) {
  const saved = read(), seed = saved?.seed ?? (Math.random() * 2 ** 31 | 0);
  const n = saved ? saved.n : deal();                     // which books are in this library
  const phys = makePhysics(), B = makeBooks(scene, slots, seed, phys, n), { books } = B;
  const st = { time: 0, thrown: 0, burned: 0, run: 0, best: 0, ...(saved?.st || {}) };   // for the ending
  let errors = 0, held = null, live = false, done = false;

  if (saved?.b?.length === books.length) {
    errors = saved.errors || 0;
    for (const b of books) B.leave(b);
    saved.b.forEach(([where, at, tries, gold], i) => { const b = books[i]; b.tries = tries; b.gold = !!gold;
      if (where === 's' && slots[at] && !slots[at].book) { B.put(b, slots[at]); b.locked = slots[at].genre === b.genre; b.bloom = b.locked ? 1 : 0; }
      else { const f = Array.isArray(at) && at.length === 7 ? at : [(i * 37 % 41 - 20) / 9, 1 + i % 7 * .3, .5 + i % 5 * .15, 0, 0, .707, .707];
        phys.add(b, { p: { x: f[0], y: f[1], z: f[2] }, q: { x: f[3], y: f[4], z: f[5], w: f[6] }, asleep: Array.isArray(at) }); } });
    for (const b of books) B.settle(b);
    B.refresh();
  }
  const placed = () => books.filter(b => b.locked).length;
  let snap = null;                                        // set while previewing: nothing is saved then
  let gone = false;                          // starting over: the page saves as it leaves, and must not put this library back
  function save() {
    if (gone) return;
    if (snap) return;
    try { localStorage.setItem(KEY, JSON.stringify({ seed, n, errors, st, b: books.map(b => [b.slot ? 's' : 'f', b.slot ? b.slot.i : b.body ? [...b.body.position.toArray(), ...b.body.quaternion.toArray()].map(n => +n.toFixed(3)) : 0, b.tries, b.gold ? 1 : 0]) })); } catch {}
  }
  function hud() { $('count').textContent = `${placed()} of ${B.N} shelved`; $('errors').textContent = errors === 1 ? '1 wrong turn' : `${errors} wrong turns`; }
  let saveT; const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(save, 2500); };
  addEventListener('pagehide', save);
  // a passing remark; while one is up, the hints wait
  let sayUntil = 0, shown = ''; function say(text, ms = 3600) { sayUntil = performance.now() + ms; show(text); }
  function show(text) { if (text === shown) return; shown = text; if (text) $('say').textContent = text; $('say').classList.toggle('on', !!text); }
  // ---------- hints: one at a time, each waits until you have actually done it, and they never come back unless asked ----------
  const HK = 'genre-athenaeum-hints', STEPS = [
    ['pick', () => !held && !drag, 'Click any book to read its title.'],
    ['flip', () => held && !drag, 'Click the book again to read the back.'],
    ['shelve', () => held && !drag, 'Now click the bookcase where you think it belongs.'],
    ['drag', () => !held && !drag, 'You can also drag a book straight to a shelf. Try it.'],
    ['throw', () => !held && !drag, 'Last one: let go while you swing it, and it flies.']];
  let learned; const readHints = () => { try { learned = new Set(JSON.parse(localStorage.getItem(HK)) || []); } catch { learned = new Set(); } }; readHints();
  const keepHints = () => { try { localStorage.setItem(HK, JSON.stringify([...learned])); } catch {} };
  function did(id) { if (snap || learned.has(id)) return; learned.add(id); if (id === 'shelve') learned.add('pick').add('flip'); if (id === 'throw') learned.add('drag'); keepHints();
    if (STEPS.every(([k]) => learned.has(k)) && !learned.has('done')) { learned.add('done'); keepHints(); say("That's everything. Take your time.", 4500); } }
  function once(id, text) { if (snap || learned.has(id)) return; learned.add(id); keepHints(); say(text, 5200); }
  function hints() {
    if (performance.now() < sayUntil) return;
    if (!live || snap || end || done || learned.has('done')) return show('');
    const next = STEPS.find(([k]) => !learned.has(k)); if (!next) return show('');
    if (next[1]()) return show(next[2]);
    show(!held && !drag && (next[0] === 'flip' || next[0] === 'shelve') ? 'Click a book to pick it up again.' : held && !drag && STEPS.indexOf(next) > 2 ? 'Click a bookcase, or empty space to put the book down.' : drag ? 'Let go over a bookcase to try that shelf.' : '');
  }
  function replayHints() { learned = new Set(); keepHints(); sayUntil = 0; shown = ''; }

  // ---------- the book in your hand ----------
  const hand = new THREE.Group(); hand.visible = false; scene.add(hand);
  const face = () => canvasTex(512, 720, () => {});
  const texF = face(), texB = face(), texS = canvasTex(128, 720, () => {});
  const mk = map => new THREE.MeshStandardMaterial({ map, roughness: .85, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .42 });
  const pageM = new THREE.MeshStandardMaterial({ color: 0xb9b1a2, roughness: 1 });
  const hm = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [mk(texF), mk(texB), pageM, pageM, pageM, mk(texS)]);
  hand.add(hm);
  const handPose = { k: 1, p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1 }; let flip = 0, flipTo = 0;

  function dusty(g, w, h, seed) {
    const q = rng(seed); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#85847f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { const x = q() * w, y = q() * h, R = 20 + q() * 130, k = g.createRadialGradient(x, y, 0, x, y, R), d = q() < .5; k.addColorStop(0, d ? 'rgba(60,57,54,.2)' : 'rgba(190,186,176,.22)'); k.addColorStop(1, 'rgba(130,128,124,0)'); g.fillStyle = k; g.fillRect(x - R, y - R, 2 * R, 2 * R); }
    for (let i = 0; i < 2200; i++) { g.fillStyle = q() < .5 ? 'rgba(40,38,36,.15)' : 'rgba(235,230,218,.17)'; g.fillRect(q() * w, q() * h, 1 + q() * 2, 1); }
    for (let i = 0; i < 70; i++) { const e = Math.floor(q() * 4), t = q(); g.fillStyle = 'rgba(205,198,184,.35)'; g.beginPath(); g.ellipse(e < 2 ? t * w : e === 2 ? 2 : w - 2, e < 2 ? (e ? h - 2 : 2) : t * h, 3 + q() * 9, 2 + q() * 5, 0, 0, 7); g.fill(); }
  }
  function dress(b) {
    const g = texF.image.getContext('2d'), w = 512, h = 720, ink = '#262321'; dusty(g, w, h, b.i + 5);
    g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 4; g.strokeRect(34, 34, w - 68, h - 68); g.lineWidth = 1.5; g.strokeRect(46, 46, w - 92, h - 92);
    for (const [x, y] of [[46, 46], [w - 46, 46], [46, h - 46], [w - 46, h - 46]]) { g.beginPath(); g.arc(x, y, 13, 0, 7); g.fillStyle = '#85847f'; g.fill(); g.stroke(); g.beginPath(); g.arc(x, y, 5, 0, 7); g.fillStyle = ink; g.fill(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; let size = 78, lines;
    do { size -= 3; g.font = `600 ${size}px "Lora", Georgia, serif`; lines = wrap(g, b.title, 370); } while (size > 30 && (lines.length * size * 1.1 > 340 || lines.some(l => g.measureText(l).width > 380)));
    const y0 = 290 - (lines.length - 1) * size * .55; lines.forEach((l, k) => g.fillText(l, w / 2, y0 + k * size * 1.1, 390));
    g.lineWidth = 2.5; g.beginPath(); g.moveTo(170, 520); g.quadraticCurveTo(220, 506, 256, 520); g.quadraticCurveTo(292, 534, 342, 520); g.stroke();
    g.font = '500 36px "Lora", Georgia, serif'; wrap(g, b.author, 370).forEach((l, k) => g.fillText(l, w / 2, 578 + k * 42, 380)); texF.needsUpdate = true;
    const k = texB.image.getContext('2d'); dusty(k, w, h, b.i + 305); k.strokeStyle = ink; k.lineWidth = 2; k.strokeRect(46, 46, w - 92, h - 92); k.fillStyle = ink; k.textAlign = 'center'; k.textBaseline = 'middle';
    k.font = '500 41px "Lora", Georgia, serif'; const bl = wrap(k, b.blurb, 370); bl.forEach((l, n) => k.fillText(l, w / 2, h / 2 + (n - (bl.length - 1) / 2) * 60)); texB.needsUpdate = true;
    const s = texS.image.getContext('2d'); dusty(s, 128, h, b.i + 605); s.save(); s.translate(64, h / 2); s.rotate(Math.PI / 2); s.fillStyle = ink; s.textAlign = 'center'; s.textBaseline = 'middle'; s.font = '600 54px "Lora", Georgia, serif'; s.fillText(b.title, 0, 0, 620); s.restore(); texS.needsUpdate = true;
    $('title').textContent = b.title; $('author').textContent = b.author; $('blurb').textContent = b.blurb;
  }
  function take(b) {
    const from = { p: b.p.clone(), q: b.q.clone() };
    B.leave(b); b.anim = b.act = null; b.held = true; b.s = 1; held = b; B.hover = null; dress(b);
    hm.scale.set(.1, 1, .72); hand.visible = true; handPose.p.copy(from.p); handPose.q.copy(from.q); handPose.k = 0; flip = flipTo = 0;
    $('card').classList.add('on'); page(); B.refresh(); did('pick');
  }
  function release() {                                   // the instance takes over exactly where the hand was
    const b = held; held = null; b.held = false; b.p.copy(hand.position); b.q.copy(hand.quaternion); b.s = hand.scale.x / b.h; hand.visible = false; $('card').classList.remove('on'); return b;
  }
  const FLAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(.2, .3, 1.2));
  function putDown() { const b = release(); B.loose(b, { p: { x: (Math.random() - .5) * 2.4, y: 1.5, z: .9 }, q: FLAT, v: { x: 0, y: -1, z: 0 }, w: { x: Math.random() * 2, y: Math.random(), z: 1 } }, .45); saveSoon(); }

  // ---------- dust and sparkle ----------
  const DN = 900, dp = new Float32Array(DN * 3), dc = new Float32Array(DN * 4), dv = [], dg = new THREE.BufferGeometry();
  for (let i = 0; i < DN; i++) dv.push({ v: new THREE.Vector3(), life: 0, max: 1, dust: 1 });
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('c', new THREE.BufferAttribute(dc, 4));
  const puffs = new THREE.Points(dg, new THREE.ShaderMaterial({ uniforms: { uPx: { value: 1 } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 c; uniform float uPx; varying vec4 vC; void main(){ vC=c; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=uPx*(c.a<0.?1.:2.4)/-mv.z*(1.-.0*c.a); vC.a=abs(c.a); }',
    fragmentShader: 'varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vC.rgb,smoothstep(.5,0.,d)*vC.a); }' }));
  puffs.frustumCulled = false; puffs.renderOrder = 6; scene.add(puffs); let di = 0;
  function puff(p, color, n, spread = .3, dust = true) {
    for (let k = 0; k < n; k++) { const i = di++ % DN, d = dv[i]; d.life = d.max = dust ? .7 + Math.random() * .8 : .8 + Math.random() * .9; d.dust = dust;
      dp.set([p.x + (Math.random() - .5) * spread, p.y + (Math.random() - .5) * spread * 1.6, p.z + .06 + Math.random() * .1], i * 3);
      d.v.set((Math.random() - .5) * .8, dust ? Math.random() * .4 : Math.random() * 1.1, .25 + Math.random() * .6);
      dc.set([color.r, color.g, color.b, 0], i * 4); }
  }
  const DUSTC = new THREE.Color(.36, .33, .3);

  // ---------- pointing ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(9, 9), cases = CASES.map((c, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(CASE.W, CASE.H * 3 + .1)); m.position.set(c.x, c.y + CASE.H * 1.5, CASE.z + CASE.D); m.updateMatrixWorld(); m.userData.case = i; return m; });
  const plaques = CASES.map((c, i) => { c.plaque.userData.case = i; return c.plaque; });
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(PITCH(), .62, .4), new THREE.MeshBasicMaterial({ color: 0xffc46a, transparent: true, opacity: .16, depthWrite: false, blending: THREE.AdditiveBlending }));
  function PITCH() { return .25; }
  ghost.visible = false; ghost.renderOrder = 2; scene.add(ghost);
  let over = null;                                        // { hand } | { book } | { case, slot }

  let drag = null, press = null;                          // press: pointer is down, not yet decided whether it is a click or a drag
  function bestSlot(c, p) {
    const all = slots.filter(s => s.genre === c), open = all.filter(s => !s.book?.locked);
    return (open.length ? open : all).sort((a, b) => Math.hypot(a.x - p.x, a.y + .3 - p.y) - Math.hypot(b.x - p.x, b.y + .3 - p.y))[0];
  }
  function look() {
    ray.setFromCamera(ndc, camera); over = null;
    if (held || drag) {
      if (!drag && handPose.k > .6 && ray.intersectObject(hm).length) over = { hand: true };
      else {
        const h = ray.intersectObjects(plaques)[0] || ray.intersectObjects(cases)[0];
        if (h) { const c = h.object.userData.case;
          over = { case: c, slot: bestSlot(c, h.point) }; }
      }
    }
    if (!over && !drag) { const h = ray.intersectObject(B.hit).find(h => !books[h.instanceId].held && !books[h.instanceId].act); if (h && !(held && books[h.instanceId].slot)) over = { book: books[h.instanceId], point: h.point }; }
    B.hover = over?.book && !over.book.locked && !over.book.anim ? over.book : null;
    CASES.forEach((c, i) => { const on = over?.case === i; const M = c.plaque.material[4]; if (!M.emissiveMap) { M.emissiveMap = M.map; M.emissive.setHex(0xffc070); M.emissiveIntensity = 0; M.needsUpdate = true; } M.emissiveIntensity += ((on ? .9 : 0) - M.emissiveIntensity) * .25; });
    ghost.visible = !!over?.slot; if (over?.slot) ghost.position.set(over.slot.x, over.slot.y + .32, over.slot.z - .18);
    canvas.style.cursor = drag ? 'grabbing' : B.hover ? 'grab' : over?.hand || B.hover || over?.case != null ? 'pointer' : 'default';
    const t = $('tip'), b = drag ? drag.b : over?.book;
    if (b && (drag || !b.anim)) { t.hidden = false; t.textContent = b.title; t.classList.toggle('carry', !!drag); t.style.setProperty('--g', b.locked ? '#' + new THREE.Color(GENRES[b.genre].color).offsetHSL(0, 0, .2).getHexString() : '#9a9a9a');
      t.style.left = (ndc.x + 1) / 2 * innerWidth + 'px'; t.style.top = (1 - ndc.y) / 2 * innerHeight + 'px'; } else t.hidden = true;
  }

  // b is already out of the physics and off any shelf, drawn at b.p
  function place(b, genre, slot) {
    b.thrown = 0;
    if (genre !== b.genre) return jam(b, genre, slot);
    did('shelve'); const misfit = slot.book; b.gold = b.tries === 0; b.locked = true; if (b.gold) st.best = Math.max(st.best, ++st.run); else st.run = 0;
    if (misfit) B.leave(misfit);
    B.put(b, slot); B.send(b, .5, .12, () => { knock(); chime(genre); const c = new THREE.Color(GENRES[genre].color).offsetHSL(0, .1, .22); puff(b.p, DUSTC, 16, .3); puff(b.p, c, 16, .35, false); });
    pulse = 1;
    if (misfit) { if (held || drag) B.loose(misfit, { p: { x: misfit.p.x, y: misfit.p.y, z: OUT }, q: misfit.q, v: { x: 0, y: 1.5, z: 3.5 }, w: { x: 3, y: 1, z: 1 } }, .15); else { take(misfit); once('misfit', 'That one was on the wrong shelf, so now it is in your hand.'); } }
    hud(); save();
    const n = books.filter(x => x.genre === genre && x.locked).length, all = placed();
    if (n === 20) { const nth = GENRES.filter((_, i) => books.filter(x => x.genre === i && x.locked).length === 20).length; setTimeout(() => celebrate(genre, nth), 480); }
    if (all === B.N) { done = true; flare(genre, 5); }
    else if (n === 20) { flare(genre, 4); say(`${GENRES[genre].name} is whole again.`); }
  }
  // a whole bookcase done: the rush
  let rushT = -1, rush0 = 0, rushAmt = 1, rushEnd = 0; const rushHue = new THREE.Color();
  const bright = g => new THREE.Color(GENRES[g].color).offsetHSL(0, .15, .25), burst = new THREE.Vector3();
  function sparks(g, n) { const c = CASES[g], col = bright(g); for (let i = 0; i < n; i++) { burst.set(c.x + (Math.random() - .5) * CASE.W, c.y + Math.random() * CASE.H * 3, CASE.z + CASE.D); puff(burst, col, 5, .4, false); } }
  function celebrate(genre, nth) {
    rushT = 0; rush0 = performance.now(); rushAmt = .5 + nth * .075; rushHue.set(GENRES[genre].color).offsetHSL(0, .15, .12); rush(genre, nth);
    const { beats, final } = scoreTimes(nth); rushEnd = final;
    setTimeout(() => sparks(genre, 8 + nth * 4), 450);
    if (nth === 8) beginEnding(.45 + final + .12 + 3.4);      // it leaves the fire on the last chord and arrives with the last bell
    if (nth === 8) beats.forEach((b, i) => setTimeout(() => { sparks(i, 14); pulse = .6 + i * .12; rushHue.copy(bright(i)); }, 450 + b * 1000));     // one bookcase to a chord
    setTimeout(() => { pulse = .6 + nth * .2; if (nth === 8) { rushHue.setRGB(1, .72, .34); for (let g = 0; g < 8; g++) sparks(g, 10); } else if (final) sparks(genre, nth * 3); }, 450 + final * 1000 + (nth === 8 ? 120 : 0));
  }
  function rushNow(dt) {
    if (rushT < 0) return null; rushT = (performance.now() - rush0) / 1000; const T = rushT; if (T > 4 + rushEnd + 3) { rushT = -1; return { blur: 0, glow: 0, hue: rushHue }; }
    const swell = (at, len) => { const u = clamp((T - at + .5) / .55); return T < at - .5 ? 0 : u * u * (3 - 2 * u) * (T < at + .25 ? 1 : Math.exp(-(T - at - .25) * len)); };
    // exactly one blur: as the music starts, or for the finale, on the chord where everyone lands
    const all = rushEnd > 5, blur = swell(all ? .6 + rushEnd : .5, 2), glow = all ? Math.max(swell(.5, .25), swell(.6 + rushEnd, .7)) : swell(.5, .9);
    return { blur: blur * rushAmt, glow: glow * rushAmt, hue: rushHue };
  }
  // ---------- the ending: the game's name rises out of the fire and arrives with the last chord ----------
  const title = makeTitle(scene); let end = null;         // { T, arrive, gone }
  function beginEnding(arrive) { end = { T: 0, t0: performance.now(), arrive, gone: 0, told: false }; $('end').classList.remove('on'); document.body.classList.add('ending'); sayUntil = 0; show(''); }
  function closeEnding(now) { $('end').classList.remove('on'); document.body.classList.remove('ending'); if (now || !end) { end = null; title.group.visible = false; title.lamp.intensity = 0; } else end.gone ||= .0001; }
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  function tell() {
    const gold = books.filter(b => b.gold).length, worst = books.reduce((m, b) => b.tries > m.tries ? b : m, books[0]), m = Math.round(st.time / 60);
    const rows = [[gold, 'right on the first try'], [errors, errors === 1 ? 'wrong turn' : 'wrong turns'], [st.best, 'longest streak'], [st.time > 20 ? m < 1 ? '<1 min' : m < 60 ? `${m} min` : `${Math.floor(m / 60)}h ${m % 60}m` : '–', 'by the fire']];
    $('stats').replaceChildren(...rows.map(([n, l]) => { const d = document.createElement('div'), a = document.createElement('b'), c = document.createElement('span'); a.textContent = n; c.textContent = l; d.append(a, c); return d; }));
    const odd = []; if (worst.tries > 1) odd.push(`${worst.title} took ${worst.tries + 1} tries to place.`); if (st.burned) odd.push(`The fire gave back ${plural(st.burned, 'book')}.`); else if (st.thrown) odd.push(`${plural(st.thrown, 'book')} took flight.`);
    $('endline').textContent = `${B.N} books, eight genres, one warm room. ${odd.slice(0, 2).join(' ')}`.trim(); $('end').classList.add('on');
  }
  const TA = new THREE.Vector3(), TB = new THREE.Vector3(), TQ = new THREE.Quaternion(), TE = new THREE.Euler(), EMB = new THREE.Color(1, .5, .12);
  function runEnding(dt, t) {
    if (!end) return; end.T = (performance.now() - end.t0) / 1000;   // real time, so it lands with the music however slow the frames are
    const rise = Math.min(3.4, end.arrive), k = clamp((end.T - (end.arrive - rise)) / rise), e = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, g = title.group; g.visible = k > 0;
    if (end.gone) end.gone = Math.min(1, end.gone + dt / 1.8);
    const D = 13.2, hy = Math.tan(camera.fov * Math.PI / 360) * D, hx = hy * camera.aspect, width = Math.min(hx * 2 * .62, hy * 2 * .5 / title.aspect), out = end.gone * end.gone;
    TA.set(FIRE.x, .7, FIRE.z); TB.set(0, hy * .2 + Math.sin(t * .8) * .03 + out * hy * 1.6, -D).applyMatrix4(camera.matrixWorld);
    g.position.lerpVectors(TA, TB, e); g.position.y += Math.sin(e * Math.PI) * .9; g.scale.setScalar(Math.max(.001, width * (.015 + .985 * e) * (1 - out * .3)));
    TQ.setFromRotationMatrix(camera.matrixWorld); TE.set(-.05 + Math.sin(t * .6) * .02 - ndc.y * .03 * (Math.abs(ndc.y) < 2 ? 1 : 0), (1 - e) * 1.1 + Math.sin(t * .45) * .06 + (Math.abs(ndc.x) < 2 ? ndc.x * .12 : 0), 0); g.quaternion.setFromEuler(TE).premultiply(TQ);
    title.lamp.position.set(g.position.x + Math.sin(t * .5) * 1.5, g.position.y + 2, g.position.z + 4.5); title.lamp.intensity = 26 * e * (1 - out); title.small.visible = k > .97;
    title.soft.emissiveIntensity = .5 * clamp((end.T - end.arrive) / 1.2);
    if (k > .01 && k < 1) for (let i = 0; i < 2; i++) { burst.set(g.position.x + (Math.random() - .5) * width * e, g.position.y + (Math.random() - .5) * width * .3 * e, g.position.z); puff(burst, EMB, 1, .3, false); }
    if (!end.told && end.T > end.arrive + 1.5) { end.told = true; tell(); }
    if (end.gone >= 1) { end = null; g.visible = false; title.lamp.intensity = 0; }
  }
  // the wrong shelf: it shoves itself in, sticks, shudders, and the case spits it across the room
  const OUT = CASE.z + CASE.D + .42;
  function jam(b, genre, slot) {
    B.leave(b); b.anim = null; let T = 0, stage = 0; const p0 = b.p.clone(), q0 = b.q.clone(), s0 = b.s, ID = new THREE.Quaternion(), w = new THREE.Vector3(), e = new THREE.Euler(), face = slot.z - b.d / 2;
    b.act = dt => {
      T += dt; const y = slot.y + b.h / 2;
      if (T < .42) { const k = T / .42, u = 1 - (1 - k) ** 3; w.set(slot.x, y, face + .6); b.p.lerpVectors(p0, w, u); b.p.y += Math.sin(k * Math.PI) * .25; b.q.slerpQuaternions(q0, ID, u); b.s = s0 + (1 - s0) * u; return; }
      b.s = 1;
      if (T < .56) { const k = (T - .42) / .14; b.p.set(slot.x, y, face + .6 - .42 * k * k); b.q.identity(); return; }
      if (stage === 0) { stage = 1; knock(); puff(b.p, DUSTC, 8, .3); }
      if (T < 1.16) {
        const k = (T - .56) / .6, shove = Math.abs(Math.sin(k * Math.PI * 3)), n = Math.floor(k * 3); if (n + 1 > stage) { stage = n + 1; knock(); shake = Math.max(shake, .25); }
        b.p.set(slot.x + Math.sin(T * 74) * .022 * (.4 + k), y + Math.sin(T * 61) * .01, face + .24 - shove * .08); b.q.setFromEuler(e.set(Math.sin(T * 57) * .03, 0, Math.sin(T * 66) * .075 * (.4 + k)));
        b.flash = k * .75; wrongGlow = { genre, k }; return;
      }
      b.act = null; b.flash = .9; errors++; b.tries++; st.run = 0; once('wrong', 'Not that shelf. It is back on the floor, so try it somewhere else.');
      B.loose(b, { p: { x: slot.x, y, z: OUT + .1 }, q: b.q, v: { x: -slot.x * .28 + (Math.random() - .5) * 3, y: CASES[genre].level ? 2.2 : 1.6, z: 8 + Math.random() * 2.5 },
        w: { x: 6 + Math.random() * 8, y: (Math.random() - .5) * 12, z: (Math.random() - .5) * 14 } }, .07);
      boom(slot.x, y, OUT - .2, genre); boing(); shake = 1; hud(); saveSoon();
    };
  }
  // the "wrong" effect: a red ring, a stamped cross, sparks, and the sign goes red
  let shake = 0, wrongGlow = null; const fx = [], RED = new THREE.Color(1, .16, .08);
  const crossT = canvasTex(256, 256, (g) => { g.lineCap = 'round'; for (const [w, c] of [[50, 'rgba(50,6,4,.75)'], [32, '#e2341f']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(62, 66); g.quadraticCurveTo(120, 118, 196, 192); g.moveTo(194, 60); g.quadraticCurveTo(140, 130, 58, 196); g.stroke(); } });
  function boom(x, y, z) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, .35, .12), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    const x2 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: crossT, transparent: true, depthWrite: false, depthTest: false }));
    ring.position.set(x, y, z); x2.position.set(x, y, z + .05); ring.renderOrder = x2.renderOrder = 12; scene.add(ring, x2); fx.push({ ring, x2, T: 0 });
    const p = new THREE.Vector3(x, y, z); puff(p, RED, 34, .4, false); puff(p, DUSTC, 22, .5);
  }
  function runFx(dt) {
    for (const f of [...fx]) { f.T += dt; const k = f.T / .5, u = f.T / 1.05;
      f.ring.scale.setScalar(.15 + 1.5 * (1 - (1 - Math.min(1, k)) ** 3)); f.ring.material.opacity = Math.max(0, 1 - k);
      const pop = u < .12 ? u / .12 * 1.25 : 1.25 - Math.min(1, (u - .12) / .1) * .25; f.x2.scale.setScalar(.95 * pop); f.x2.rotation.z = Math.sin(f.T * 34) * .12 * Math.max(0, 1 - u * 2); f.x2.material.opacity = Math.min(1, (1 - u) * 2.5);
      if (u >= 1) { for (const m of [f.ring, f.x2]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } fx.splice(fx.indexOf(f), 1); } }
  }

  // the fire answers: a small leap for every book, the genre's own color when a case is finished
  let pulse = 0, tintT = 0; const tint = new THREE.Color(1, 1, 1), WHITE = new THREE.Color(1, 1, 1);
  function flare(g, secs) { const c = new THREE.Color(GENRES[g].color), m = Math.max(c.r, c.g, c.b); tint.setRGB(.25 + c.r / m * .9, .25 + c.g / m * .9, .25 + c.b / m * .9); tintT = secs; pulse = 2; }

  // ---------- drag: the book stays under the cursor, so mouse up is book up. It moves on an upright
  // sheet at the depth it was grabbed, straight up and down; the floor and furniture only ever push it nearer ----------
  const aimAt = new THREE.Vector3(), tmp = new THREE.Vector3(), CURTAIN = -3.75;
  function dragPoint(z0) {
    ray.setFromCamera(ndc, camera); const o = ray.ray.origin, d = ray.ray.direction, at = z => (z - o.z) / d.z;
    let t = at(z0);
    for (let i = 0; i < 4; i++) { tmp.copy(d).multiplyScalar(t).add(o); const y = clearance(tmp.x, tmp.z); if (tmp.y < y && d.y < 0) t = (y - o.y) / d.y; }
    aimAt.copy(d).multiplyScalar(t).add(o); aimAt.z = Math.min(aimAt.z, 1.4); const wide = .436 * (16 - aimAt.z) - .7; aimAt.x = clamp(aimAt.x, -wide, wide); aimAt.y = clamp(aimAt.y, .15, 7.6); return aimAt;
  }
  function startDrag(b, at) {
    let z0 = at ? clamp(at.z, CURTAIN, 1.3) : 0;
    if (b.held) { z0 = -1; dragPoint(z0); release(); B.loose(b, { p: aimAt.clone(), q: FLAT }, .28); at = aimAt; }
    else if (b.slot) { const p = b.p.clone(); B.loose(b, { p: { x: p.x, y: p.y, z: OUT + .1 }, q: b.q }, .16); at = { x: at.x, y: at.y, z: OUT + .1 + b.d / 2 }; page(); }
    did('drag'); b.thrown = 0; phys.grab(b, at); drag = { b, z0: Math.max(z0, CURTAIN) };
  }
  function endDrag() {
    const { b } = drag, v = phys.letGo(); look(); drag = null; const sp = v.length();
    if (over?.slot) {          // let go over a bookcase: that is the spot it tries, however fast the hand was moving
      B.leave(b); b.anim = null; place(b, over.case, over.slot); return; }
    if (sp > 4) { st.thrown++; did('throw'); }
    b.thrown = 1.5;                                       // for a moment, hitting a bookcase counts as trying it
    const k = Math.min(1.15, 15 / Math.max(sp, .01)); b.body.velocity.set(v.x * k, v.y * k, v.z * k - Math.max(0, v.y) * .45 - (b.p.z < -3 ? sp * .3 : 0));
    const a = b.body.angularVelocity; a.set(a.x + v.z * .35, a.y + (Math.random() - .5) * sp * .3, a.z - v.x * .35); saveSoon();
  }
  const aim = e => ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
  canvas.addEventListener('pointermove', e => { aim(e);
    if (press && !drag && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 7 && press.b && (press.b.held || press.b.slot || press.b.body) && !press.b.act) startDrag(press.b, press.at); });
  canvas.addEventListener('pointerleave', () => { if (!drag) ndc.set(9, 9); });
  canvas.addEventListener('pointerdown', e => {
    if (!live || e.button) return; aim(e); look(); canvas.setPointerCapture(e.pointerId);
    const b = over?.hand ? held : over?.book && !over.book.locked && !over.book.act ? over.book : null;
    press = { x: e.clientX, y: e.clientY, b, at: over?.point?.clone() };
  });
  const up = e => {
    if (!press) return; const pr = press; press = null; if (drag) return endDrag(); if (e.type === 'pointercancel') return;
    aim(e); look();
    if (over?.hand) { flipTo = flipTo ? 0 : 1; page(); did('flip'); }
    else if (held && over?.slot) place(release(), over.case, over.slot);
    else if (pr.b && !pr.b.held && !pr.b.anim) { if (held) putDown(); take(pr.b); save(); }
    else if (held && !over) putDown();
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  addEventListener('blur', () => { if (drag) { endDrag(); press = null; } });
  addEventListener('keydown', e => { if (!live || !held || drag) return; if (e.key === 'Escape') putDown(); else if (e.key === 'f' || e.key === 'F' || (e.key === ' ' && e.target.tagName !== 'BUTTON')) { e.preventDefault(); flipTo = flipTo ? 0 : 1; page(); did('flip'); } });
  canvas.addEventListener('contextmenu', e => { e.preventDefault(); if (held && !drag) putDown(); });
  let lastThud = 0; phys.onImpact = (b, v) => { const n = performance.now(); if (n - lastThud < 45 || !live) return; lastThud = n; thump(Math.min(1, v / 9)); if (v > 4.5) puff(b.p, DUSTC, 6, .4); };

  // the fallback for "where is that last book": every loose book comes to the rug in neat stacks, and everything unsorted lights up
  const STACKS = [[0, 1.02], [-.73, 1.02], [.73, 1.02], [-1.46, 1.02], [1.46, 1.02], [-2.19, 1.02], [2.19, 1.02], [-1.1, .44], [1.1, .44], [-.37, .46], [.37, .46], [-1.83, .44], [1.83, .44],
    [-2.5, -.35], [2.5, -.35], [-2.35, -1.02], [2.35, -1.02], [-1.85, -2.2], [1.85, -2.2], [-4.2, 1.3], [4.2, 1.3], [-2.9, -3.1], [2.9, -3.1]];
  const HIDDEN = new Set([13, 17, 18, 19, 60, 74, 75, 76, 77, 78]);       // shelf spots the armchairs cover: a wrong book there comes along too
  function gather() {
    if (!live || drag || done || end) return;
    const stray = books.filter(b => b.slot && !b.locked), loose = books.filter(b => b.body || stray.includes(b) && HIDDEN.has(b.slot.i)), wrong = stray.filter(b => !HIDDEN.has(b.slot.i));
    for (const b of loose) { if (b.anim) B.settle(b); B.leave(b); }
    // low stacks at the front first; taller ones only when there are a lot of books
    const high = Math.max(1, Math.ceil(loose.length / STACKS.length), Math.min(4, Math.ceil(loose.length / 13)));
    loose.forEach((b, i) => {
      const k = Math.floor(i / high), [x, z] = STACKS[k]; let y = .046; for (let j = k * high; j < i; j++) y += loose[j].t + .002;
      phys.add(b, { p: { x, y: y + b.t / 2, z }, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (b.yaw || 0) * .25, Math.PI / 2, 'YXZ')), asleep: true });
      b.thrown = 0; B.send(b, .55 + i % 12 * .05, 1);
    });
    for (const b of [...loose, ...wrong]) b.glow = 5;
    page(); setTimeout(thump, 600, .5);
    const n = loose.length, m = wrong.length;
    say(n && m ? `${plural(n, 'book')} on the rug, ${m} still on the wrong shelves.` : n ? `${plural(n, 'book')} on the rug.` : m ? `${plural(m, 'book')} left, all on the wrong shelves.` : held ? 'The last one is in your hand.' : 'Nothing left to find.', 5500);
    saveSoon();
  }

  // testing: show the room with n bookcases finished, without touching the real library. 0 puts everything back.
  function preview(n) {
    closeEnding(true); if (drag) { phys.letGo(); drag = null; } press = null;
    if (held) { const b = release(); B.loose(b, { p: { x: 0, y: 1.2, z: .9 }, q: FLAT }); }
    for (const b of books) if (b.act) { b.act = null; B.loose(b, { p: { x: 0, y: 1, z: .9 }, q: FLAT }); }
    snap ||= books.map(b => ({ slot: b.slot, p: b.body && b.body.position.clone(), q: b.body && b.body.quaternion.clone(), locked: b.locked, gold: b.gold, flash: 0 }));
    for (const b of books) { B.leave(b); b.anim = null; b.thrown = 0; b.s = 1; }
    const mine = new Set(); for (let g = 0; g < n; g++) books.filter(b => b.genre === g).forEach((b, k) => { mine.add(b); const from = { p: b.p.clone(), q: b.q.clone() };
      B.put(b, slots.filter(s => s.genre === g)[k]); b.locked = true; b.gold = k % 3 > 0; if (g === n - 1) { b.p.copy(from.p); b.q.copy(from.q); B.send(b, .5 + k * .03, .35); } else B.settle(b); });
    books.forEach((b, i) => { if (mine.has(b)) return; const o = snap[i]; b.locked = o.locked; b.gold = o.gold;
      if (o.slot && !o.slot.book) B.put(b, o.slot);
      else phys.add(b, o.p ? { p: o.p, q: o.q, asleep: true } : { p: { x: (i * 37 % 41 - 20) / 9, y: .7 + i % 9 * .25, z: .4 + i % 6 * .16 }, q: FLAT });
      B.settle(b); });
    for (const b of books) b.bloom = b.locked && !b.anim ? 1 : 0;
    B.refresh(); hud(); if (!n) snap = null;
  }

  hud();
  const HP = new THREE.Vector3(), HQ = new THREE.Quaternion(), tq = new THREE.Quaternion(), eu = new THREE.Euler();
  return {
    B, books, slots, puffs, phys, celebrate, preview, get held() { return held; }, get progress() { return placed() / B.N; }, resumed: !!saved,
    start() { live = true; $('hud').hidden = $('gather').hidden = false; if (placed() === B.N) { done = true; beginEnding(5); return; } if (placed() || errors) say('Right where you left it.', 2600); },
    closeEnding, replayHints, gather, restart() { if (snap) { closeEnding(true); return preview(0); } gone = true; remember(books); try { localStorage.removeItem(KEY); } catch {} location.reload(); },
    update(dt, t) {
      if (drag) phys.pull(dragPoint(drag.z0), dt);
      phys.step(dt);
      for (const { b, genre } of [...phys.hits]) if (b.body && b.thrown > 0 && b !== drag?.b) { const s = bestSlot(genre, b.p); B.settle(b); B.leave(b); place(b, genre, s); }
      // the fire does not want books
      for (const body of phys.bodies) { const p = body.position; if (body.sleepState !== 2 && body !== drag?.b.body && Math.hypot(p.x - FIRE.x, p.z - FIRE.z) < .82 && p.y < .95) {
        const a = Math.random() * Math.PI; body.velocity.set(Math.cos(a) * 3, 5.5 + Math.random() * 1.5, Math.abs(Math.sin(a)) * 2.6 + .6); body.angularVelocity.set(Math.random() * 10, Math.random() * 6, Math.random() * 10); body.book.thrown = 0; st.burned++; pulse = 1.6; knock(); puff(body.book.p, new THREE.Color(1, .5, .12), 22, .4, false); } }
      if (live && !done && !snap && !document.hidden) st.time += dt;
      if (live) look(); runEnding(dt, t); hints();
      const moving = B.update(dt); runFx(dt); shake *= Math.exp(-dt * 7);
      if (wrongGlow) { const M = CASES[wrongGlow.genre].plaque.material[4]; M.emissive.setHex(0xff2a12); M.emissiveIntensity = 1.5; wrongGlow.k += dt; if (wrongGlow.k > 1.35) { M.emissive.setHex(0xffc070); M.emissiveIntensity = 0; wrongGlow = null; } }
      if (held) {
        flip += (flipTo - flip) * (1 - Math.exp(-dt * 9)); handPose.k = Math.min(1, handPose.k + dt / .55);
        const k = 1 - (1 - handPose.k) ** 3, D = 6, hy = Math.tan(camera.fov * Math.PI / 360) * D, gap = Math.tan(Math.atan(2.4 / (camera.position.z - CASE.z - CASE.D))) * D * 2;
        const sc = Math.min(hy * 1.22, gap * .92 / .72);           // as big as fits between the bookcases
        HP.set(-camera.position.x * .28, hy * .04 + Math.sin(t * 1.3) * .012, -D).applyMatrix4(camera.matrixWorld);
        eu.set(.02 + Math.sin(t * .9) * .012, -Math.PI / 2 + .1 + flip * (Math.PI - .2) + Math.sin(t * .7) * .025, 0); HQ.setFromEuler(eu).premultiply(tq.setFromRotationMatrix(camera.matrixWorld));
        hand.position.lerpVectors(handPose.p, HP, k); hand.position.y += Math.sin(k * Math.PI) * .3; hand.quaternion.slerpQuaternions(handPose.q, HQ, k); hand.scale.setScalar(1 + (sc - 1) * k);
      }
      let any = false;
      for (let i = 0; i < DN; i++) { const d = dv[i]; if (d.life <= 0) { dc[i * 4 + 3] = 0; continue; } any = true; d.life -= dt; d.v.multiplyScalar(Math.exp(-dt * 2)); d.v.y -= d.dust ? dt * .12 : dt * .5;
        for (let a = 0; a < 3; a++) dp[i * 3 + a] += d.v.getComponent(a) * dt; const a = clamp(d.life / d.max); dc[i * 4 + 3] = d.dust ? a * a * .34 : -a; }
      dg.attributes.position.needsUpdate = dg.attributes.c.needsUpdate = true;
      pulse *= Math.exp(-dt * 1.6); tintT = Math.max(0, tintT - dt); fire.uni.uTint.value.lerp(tintT > 0 ? tint : WHITE, 1 - Math.exp(-dt * 2.5));
      return { moving, pulse, shake, rush: rushNow(dt), dim: end ? clamp((end.T - end.arrive + 2.4) / 3) * (1 - end.gone) : 0 };
    },
  };
}
