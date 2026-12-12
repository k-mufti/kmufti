import { initCaustics, duoInks, duoSpeed } from './caustics.js';
import { initHelper } from './helper.js';
import { initHalftones, reinkHalftones } from './riso.js';
import { initDesk, addFiles, loadPdf, versionsOf } from './desk.js';
import { initMatch } from './match.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const LAYOUTS = ['poster', 'zine', 'proof', 'duo', 'arch', 'bento', 'horizon'];
const PAPER = ['poster', 'zine', 'proof'];

// ---------- layout switcher, remembered ----------
let bubbleLoading = null;
function setLayout(l) {
  document.body.dataset.layout = l;
  document.body.classList.toggle('paper', PAPER.includes(l));
  localStorage.setItem('resume.layout', l);
  $$('.switch button').forEach((b) => b.setAttribute('aria-selected', b.dataset.layout === l));
  // the 3D title pulls in three.js, so only load it the first time Duotone is opened
  if (l === 'duo' && !bubbleLoading && location.hash !== '#match') bubbleLoading = import('./bubble.js').then((m) => m.initBubble($('.l-duo'))).catch((e) => console.error('3D title failed, keeping flat one', e));
}
$$('.switch button').forEach((b) => b.addEventListener('click', () => setLayout(b.dataset.layout)));
setLayout(LAYOUTS.includes(localStorage.getItem('resume.layout')) ? localStorage.getItem('resume.layout') : 'poster');

initCaustics();
initHelper();   // the tesseract help button, bottom left of the hero
initHalftones();

// ---------- duotone speed slider, remembered ----------
const spd = $('#duoSpeed'), spdOut = spd.nextElementSibling;
function setSpeed(v) { duoSpeed.v = +v; spd.value = v; spdOut.textContent = (+v).toFixed(1) + '×'; localStorage.setItem('resume.speed', v); }
spd.addEventListener('input', () => setSpeed(spd.value));
setSpeed(localStorage.getItem('resume.speed') ?? 1);
const soft = $('#duoSoft'), softOut = soft.nextElementSibling;
function setSoft(v) { duoSpeed.soft = +v; soft.value = v; softOut.textContent = Math.round(v * 100) + '%'; localStorage.setItem('resume.soft', v); }
soft.addEventListener('input', () => setSoft(soft.value));
setSoft(localStorage.getItem('resume.soft') ?? 0);

// ---------- themes: each is its own printed world (stock, inks, how inks sit, typeface) ----------
// blue = main ink, pink = second ink, yellow = third ink; dark stocks print in 'screen' (light ink on dark)
const THEMES = [
  { id: 'classic',   name: 'Classic riso',  paper: '#f5efe3', hi: '#fffaf0', blue: '#0078bf', pink: '#ff48b0', yellow: '#ffe800', key: '#2a2a2a', dark: false, font: "'Anton', sans-serif", scale: 1 },
  { id: 'midnight',  name: 'Midnight fluo', paper: '#121014', hi: '#201c24', blue: '#ff48b0', pink: '#ffe800', yellow: '#5ec8e5', key: '#d8d2c4', dark: true,  font: "'Anton', sans-serif", scale: 1 },
  { id: 'cyanotype', name: 'Cyanotype',     paper: '#173d7f', hi: '#21509a', blue: '#f4f1e8', pink: '#9fd8ff', yellow: '#ffd36b', key: '#cfe2ff', dark: true,  font: "'Space Mono', monospace", weight: 700, scale: .6 },
  { id: 'newsprint', name: 'Newsprint',     paper: '#e7e2d2', hi: '#f2eee2', blue: '#141414', pink: '#e3262b', yellow: '#9a9a9a', key: '#141414', dark: false, font: "'Playfair Display', serif", weight: 900, style: 'italic', scale: .82 },
  { id: 'acid',      name: 'Acid',          paper: '#d6ff3a', hi: '#eaff9c', blue: '#111111', pink: '#ff2bd6', yellow: '#00c2ff', key: '#111111', dark: false, font: "'Rubik Mono One', sans-serif", scale: .5 },
  { id: 'bubblegum', name: 'Bubblegum',     paper: '#ffc9df', hi: '#ffe2ee', blue: '#6a2bd9', pink: '#ff3b3b', yellow: '#fff07a', key: '#4a1f8f', dark: false, font: "'Anton', sans-serif", scale: 1 },
  { id: 'phosphor',  name: 'Phosphor',      paper: '#0a120c', hi: '#132017', blue: '#39ff7a', pink: '#ffb000', yellow: '#39c6ff', key: '#6fbf86', dark: true,  font: "'VT323', monospace", scale: 1.15 },
  { id: 'sepia',     name: 'Sepia',         paper: '#e4cc9c', hi: '#f0e0bd', blue: '#5a3a22', pink: '#9e2a2b', yellow: '#c7902f', key: '#4a2e1a', dark: false, font: "'Playfair Display', serif", weight: 900, style: 'italic', scale: .82 },
  { id: 'kraft',     name: 'Kraft',         paper: '#c9a57a', hi: '#d8b98f', blue: '#1d1d1d', pink: '#d6331f', yellow: '#2f5d8a', key: '#1d1d1d', dark: false, font: "'Archivo Black', sans-serif", scale: .6 },
  { id: 'matcha',    name: 'Matcha',        paper: '#dfe8cf', hi: '#ecf2e1', blue: '#1f4d2b', pink: '#ff6f59', yellow: '#f2c14e', key: '#1f4d2b', dark: false, font: "'Fraunces', serif", weight: 900, style: 'italic', scale: .75 },
  { id: 'vapor',     name: 'Vaporwave',     paper: '#1b0b3a', hi: '#2a1656', blue: '#ff71ce', pink: '#01cdfe', yellow: '#fffb96', key: '#e9d8ff', dark: true,  font: "'Monoton', cursive", scale: .5 },
  { id: 'blood',     name: 'Blood orange',  paper: '#ff5a1f', hi: '#ff7a45', blue: '#1b1033', pink: '#c2005b', yellow: '#ffe066', key: '#1b1033', dark: false, font: "'Bebas Neue', sans-serif", scale: 1.1 },
  { id: 'chalk',     name: 'Chalkboard',    paper: '#1f2b24', hi: '#2a3a31', blue: '#f4f1e8', pink: '#f7a1c4', yellow: '#ffe28a', key: '#d9d6cc', dark: true,  font: "'Permanent Marker', cursive", scale: .7 },
  { id: 'gold',      name: 'Gold leaf',     paper: '#0b0b0b', hi: '#1a1a1a', blue: '#d4af37', pink: '#b87333', yellow: '#c0c0c0', key: '#cbb27a', dark: true,  font: "'Cinzel', serif", weight: 900, scale: .6 },
  { id: 'deepsea',   name: 'Deep sea',      paper: '#062b2f', hi: '#0b3d42', blue: '#06d6a0', pink: '#ef476f', yellow: '#ffd166', key: '#9fe3d3', dark: true,  font: "'Bungee', sans-serif", scale: .55 },
  { id: 'lavender',  name: 'Lavender',      paper: '#e6dcff', hi: '#f1ebff', blue: '#3a2d8f', pink: '#ff8fab', yellow: '#9be7c4', key: '#3a2d8f', dark: false, font: "'Pacifico', cursive", scale: .7 },
];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const inksEl = $('.inks');
inksEl.innerHTML = THEMES.map((t) => `<button data-ink="${t.id}" title="${t.name}" aria-label="${t.name}" style="--sw-paper:${t.paper}"><i style="background:${t.blue};mix-blend-mode:${t.dark ? 'screen' : 'multiply'}"></i><i style="background:${t.pink};mix-blend-mode:${t.dark ? 'screen' : 'multiply'}"></i><i style="background:${t.yellow};mix-blend-mode:${t.dark ? 'screen' : 'multiply'}"></i></button>`).join('');
function setInks(id) {
  const t = THEMES.find((x) => x.id === id) || THEMES[0];
  const st = document.documentElement.style;
  const set = (k, v) => st.setProperty(k, v);
  set('--r-blue', t.blue); set('--r-pink', t.pink); set('--r-yellow', t.yellow);
  set('--r-paper', t.paper); set('--r-paper-hi', t.hi); set('--r-key', t.key);
  set('--blend', t.dark ? 'screen' : 'multiply'); set('--paper-blend', t.dark ? 'soft-light' : 'multiply');
  set('--poster', t.font); set('--pweight', t.weight || 400); set('--pstyle', t.style || 'normal'); set('--pscale', t.scale);
  document.body.classList.toggle('dark-stock', t.dark);
  duoInks.blue = rgb(t.blue); duoInks.pink = rgb(t.pink); duoInks.paper = rgb(t.paper); duoInks.screen = t.dark ? 1 : 0;
  localStorage.setItem('resume.inks', t.id);
  inksEl.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.ink === t.id));
  reinkHalftones();
}
inksEl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setInks(b.dataset.ink); });
setInks(localStorage.getItem('resume.inks') || 'classic');
// web fonts arrive late; halftones don't depend on them, but re-ink once they're in so nothing is stale
document.fonts?.ready.then(reinkHalftones);

// ---------- upload: every PDF goes onto the desk ----------
const input = $('#file');
const isPdf = (x) => x.type === 'application/pdf' || /\.pdf$/i.test(x.name);
input.addEventListener('change', () => { const fs = [...input.files].filter(isPdf); input.value = ''; if (fs.length) take(fs); });

let depth = 0;
addEventListener('dragenter', (e) => { e.preventDefault(); if (++depth === 1) document.body.classList.add('dragging'); });
addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; document.body.classList.remove('dragging'); } });
// dropping onto a sheet in an open pile makes the file that resume's newest version
let overCard = null;
const cardAt = (e) => e.target.closest?.('.card');
addEventListener('dragover', (e) => {
  e.preventDefault();
  const c = cardAt(e);
  if (c !== overCard) { overCard?.classList.remove('drop-into'); c?.classList.add('drop-into'); overCard = c; }
});
addEventListener('drop', (e) => {
  e.preventDefault(); depth = 0; document.body.classList.remove('dragging');
  const into = cardAt(e)?.querySelector('.card-open')?.dataset.group || null;
  overCard?.classList.remove('drop-into'); overCard = null;
  const fs = [...(e.dataTransfer?.files || [])].filter(isPdf);
  if (fs.length) take(fs, into); else if (e.dataTransfer?.files?.length) nudge('That isn’t a PDF');
});

// each drop zone keeps its own idle wording
$$('.drop-s').forEach((s) => (s.dataset.idle = s.textContent));
const say = (t) => $$('.drop-s').forEach((s) => (s.textContent = t ?? s.dataset.idle));
function nudge(msg) {
  say(msg); $$('.drop').forEach((d) => d.classList.add('nope'));
  setTimeout(() => { say(null); $$('.drop').forEach((d) => d.classList.remove('nope')); }, 1800);
}

let busy = false;
async function take(files, into = null) {
  if (busy) return;
  busy = true;
  $$('.drop').forEach((d) => d.classList.add('busy'));
  let res = { filed: [], failed: files.map((f) => f.name) };
  try { res = await addFiles(files, say, into); } catch (e) { console.error(e); }
  $$('.drop').forEach((d) => d.classList.remove('busy'));
  say(null);
  busy = false;
  if (res.dupes?.length && !res.filed.length && !res.failed.length) nudge(res.dupes.length > 1 ? 'Already have those' : 'Already have that one');
  else if (res.failed.length) nudge(res.failed.length === files.length ? 'Couldn’t read that PDF' : `Couldn’t read ${res.failed.length} of them`);
}

// ---------- one resume opened full-size, over everything ----------
const hall = $('#hall');
let openId = 0, openedFrom = null;
async function openResume(r) {
  const my = ++openId;
  openedFrom = r.group || r.id;
  // every version of this resume, newest last; click one to swap to it
  const vs = versionsOf(r);
  const strip = $('#versions');
  strip.hidden = vs.length < 2;
  strip.innerHTML = vs.length < 2 ? '' : `<span>VERSIONS</span>` + vs.map((v, i) =>
    `<button data-v="${v.id}" aria-pressed="${v.id === r.id}">v${i + 1}<small>${new Date(v.added).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</small></button>`).join('');
  strip.onclick = (e) => { const b = e.target.closest('button'); const v = b && vs.find((x) => x.id === b.dataset.v); if (v && v.id !== r.id) openResume(v); };
  const pages = $('#pages');
  pages.innerHTML = '';
  $('#fname').textContent = r.name;
  hall.hidden = false; hall.scrollTop = 0;
  document.body.classList.add('viewing');
  hall.classList.remove('in'); void hall.offsetWidth; hall.classList.add('in');
  try {
    const pdf = await loadPdf(await r.file.arrayBuffer());
    const cssW = Math.min(780, innerWidth * 0.8);
    const dpr = Math.min(devicePixelRatio || 1, 2.5);
    for (let i = 1; i <= pdf.numPages; i++) {
      if (my !== openId) return;   // closed or another one opened meanwhile
      const page = await pdf.getPage(i);
      const v1 = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: (cssW / v1.width) * dpr });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(vp.width); canvas.height = Math.ceil(vp.height);
      const sheet = document.createElement('div');
      sheet.className = 'sheet';
      sheet.style.setProperty('--i', i - 1);
      sheet.appendChild(canvas);
      pages.appendChild(sheet);
      await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
    }
  } catch (e) { console.error(e); pages.textContent = 'Couldn’t open this PDF.'; }
}
// closing: the pages on screen fly back down onto the sheet you opened, like a pile closing
let closingView = false;
async function closeResume() {
  if (hall.hidden || closingView) return;
  closingView = true; openId++;
  const card = document.querySelector(`.card-open[data-group="${CSS.escape(openedFrom || '')}"] img`);
  const t = card?.getBoundingClientRect();
  const onScreen = [...hall.querySelectorAll('.sheet')].filter((sh) => { const b = sh.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight; });
  hall.querySelectorAll('.sheet').forEach((sh) => sh.classList.toggle('gone', !onScreen.includes(sh)));
  onScreen.forEach((sh, i) => {
    const b = sh.getBoundingClientRect();
    const fx = t ? t.left + t.width / 2 - (b.left + b.width / 2) : 0;
    const fy = t ? t.top + t.height / 2 - (b.top + b.height / 2) : innerHeight;
    sh.style.setProperty('--fx', fx + 'px'); sh.style.setProperty('--fy', fy + 'px');
    sh.style.setProperty('--fs', t ? t.width / b.width : 0.3);
    sh.style.setProperty('--j', onScreen.length - 1 - i);
  });
  const ms = 250 + Math.max(0, onScreen.length - 1) * 18;
  hall.classList.add('closing');
  setTimeout(() => hall.classList.add('bare'), ms * 0.5);   // the backdrop drops away halfway, so you see them land
  await new Promise((r) => setTimeout(r, ms + 10));
  hall.hidden = true;
  hall.classList.remove('closing', 'bare');
  hall.querySelectorAll('.sheet.gone').forEach((x) => x.classList.remove('gone'));
  document.body.classList.remove('viewing');
  closingView = false;
}
$('#again').addEventListener('click', closeResume);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !hall.hidden) closeResume(); });

initDesk(openResume);
initMatch(openResume);
