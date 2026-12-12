// The desk: every resume you upload is kept in this browser (IndexedDB), read, and filed into
// a big field pile (CS/Tech, Finance…) and a smaller pile inside it (AI, iOS, Systems design…).
// Desk → field piles → sub piles → the sheets fanned out → one opened full-size.

import { classify, SORT_VERSION, versionKey } from './sort.js';

const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.4.168/build/';
let pdfjs = null;
export async function loadPdf(data) {
  pdfjs ||= await import(PDFJS + 'pdf.min.mjs').then((m) => { m.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs'; return m; });
  return pdfjs.getDocument({ data }).promise;
}

// ---------- storage ----------
const dbp = new Promise((res, rej) => {
  const r = indexedDB.open('resume-desk', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('resumes', { keyPath: 'id' });
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
function store(mode, fn) {
  return dbp.then((db) => new Promise((res, rej) => {
    const t = db.transaction('resumes', mode);
    const req = fn(t.objectStore('resumes'));
    t.oncomplete = () => res(req.result);
    t.onerror = () => rej(t.error);
  }));
}
const getAll = () => store('readonly', (s) => s.getAll());
const put = (r) => store('readwrite', (s) => s.put(r));
const del = (id) => store('readwrite', (s) => s.delete(id));

// ---------- reading a PDF: text for the classifier, page 1 for the pile ----------
async function readFile(file) {
  const pdf = await loadPdf(await file.arrayBuffer());
  let text = '';
  for (let i = 1; i <= Math.min(pdf.numPages, 4); i++) {
    const c = await (await pdf.getPage(i)).getTextContent();
    text += ' ' + c.items.map((x) => x.str).join(' ');
  }
  const page = await pdf.getPage(1);
  const v1 = page.getViewport({ scale: 1 });
  const vp = page.getViewport({ scale: 420 / v1.width });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(vp.width); canvas.height = Math.ceil(vp.height);
  await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
  return { text, thumb: canvas.toDataURL('image/jpeg', 0.85), pages: pdf.numPages };
}

// ---------- the desk ----------
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const TILT = [-5, 3.5, -1.5, 6, -3];
let items = [];
let at = null;            // the pile that's fanned out: { field, sub }, or null
let onOpen = () => {};

// versions: resumes sharing a group are versions of one; the newest is the one on the pile
const groupOf = (r) => r.group || r.id;
export function latestResumes() {
  const m = new Map();
  for (const r of items) { const g = groupOf(r); if (!m.has(g) || m.get(g).added < r.added) m.set(g, r); }
  return [...m.values()].sort((a, b) => b.added - a.added);
}
export function versionsOf(r) { const g = groupOf(r); return items.filter((x) => groupOf(x) === g).sort((a, b) => a.added - b.added); }
// every version sits in the pile its first version was filed in
function syncGroups() {
  const changed = [];
  const first = new Map();
  for (const r of [...items].sort((a, b) => a.added - b.added)) {
    const f = first.get(groupOf(r));
    if (!f) { first.set(groupOf(r), r); continue; }
    if (r.field !== f.field || r.sub !== f.sub) { r.field = f.field; r.sub = f.sub; changed.push(r); }
  }
  return changed;
}

function groupBy(list, key) {
  const m = new Map();
  for (const r of list) { if (!m.has(r[key])) m.set(r[key], []); m.get(r[key]).push(r); }
  return [...m].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
}

function pileHTML(name, list, data) {
  const top = list.slice(0, 5).reverse();   // newest ends up on top
  return `<button class="pile" ${data}>
    <span class="pile-paper">${top.map((r, i) => `<img src="${r.thumb}" alt="" style="--t:${TILT[(i + name.length) % TILT.length]}deg;--k:${top.length - 1 - i}">`).join('')}</span>
    <span class="pile-name">${esc(name)}</span>
    <span class="pile-n mono">${list.length} resume${list.length === 1 ? '' : 's'}</span>
  </button>`;
}

// every field is a big heading with its piles in a row under it (like genres);
// clicking a pile deals its sheets out beside it in the row, clicking it again closes it
function render({ piles = false } = {}) {
  const desk = $('#desk'), grid = $('#deskGrid');
  desk.hidden = items.length === 0 && !document.body.classList.contains('popup');
  const heads = latestResumes();
  if (!heads.length) { grid.innerHTML = ''; return; }
  if (at && !heads.some((r) => r.field === at.field && r.sub === at.sub)) at = null;

  const card = (r, i) => {
    const n = versionsOf(r).length;
    return `<div class="card${n > 1 ? ' has-v' : ''}" style="--i:${i};--t:${TILT[i % TILT.length] * .4}deg">
    <button class="card-open" data-open="${r.id}" data-group="${esc(groupOf(r))}"><span class="card-paper"><img src="${r.thumb}" alt=""></span><span class="card-name">${esc(r.name)}</span></button>
    ${n > 1 ? `<span class="card-v mono">v${n}</span>` : ''}
    <button class="card-x mono" data-del="${r.id}" aria-label="Remove ${esc(r.name)}">×</button>
  </div>`;
  };
  grid.innerHTML = groupBy(heads, 'field').map(([f, inField]) => `<section class="genre" data-genre="${esc(f)}">
      <h2 class="genre-name">${esc(f)}</h2>
      <div class="genre-row">${groupBy(inField, 'sub').map(([s, l]) => {
        const open = at?.field === f && at?.sub === s;
        const pile = pileHTML(s, l, `data-field="${esc(f)}" data-sub="${esc(s)}"${open ? ' aria-expanded="true"' : ''}`);
        // an opened pile becomes a bundle: the pile, then its sheets, pushing the rest of the row along
        return open ? `<div class="bundle spread">${pile}${l.map(card).join('')}</div>` : pile;
      }).join('')}</div>
    </section>`).join('');

  grid.classList.toggle('in', false); void grid.offsetWidth;
  if (piles) grid.classList.add('in');
  // deal the sheets out from the pile they came from
  const bundle = at && grid.querySelector('.bundle');
  if (bundle) {
    bundle.scrollIntoView({ block: 'nearest', inline: 'nearest' });   // instant, so the deal starts from where the pile really is
    aimAtPile(bundle);
    bundle.classList.add('in');
  }
}

// each sheet's offset back to its pile: where it deals out from, and where it flies back to
function aimAtPile(bundle) {
  const p = bundle.querySelector('.pile-paper').getBoundingClientRect(), cx = p.left + p.width / 2, cy = p.top + p.height / 2;
  bundle.querySelectorAll('.card').forEach((c) => {
    const b = c.getBoundingClientRect();
    c.style.setProperty('--fx', `${cx - (b.left + b.width / 2)}px`);
    c.style.setProperty('--fy', `${cy - (b.top + b.height / 2)}px`);
  });
}

// the sheets fly back onto the pile (farthest first), then the bundle is gone
let closing = false;
function closeBundle() {
  const bundle = $('#deskGrid .bundle');
  if (!bundle) return Promise.resolve();
  const cards = [...bundle.querySelectorAll('.card')];
  cards.forEach((c, i) => c.style.setProperty('--j', cards.length - 1 - i));
  aimAtPile(bundle);
  const ms = 250 + Math.max(0, cards.length - 1) * 18;
  bundle.style.animationDuration = ms + 'ms';   // the box goes when the last sheet is home
  bundle.classList.add('closing');
  return new Promise((r) => setTimeout(r, ms + 10));
}

let markReady;
export async function initDesk(open) {
  onOpen = open;
  $('#deskGrid').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.sub) {
      if (closing) return;
      const same = at?.field === b.dataset.field && at?.sub === b.dataset.sub;
      if (at) { closing = true; await closeBundle(); closing = false; }
      at = same ? null : { field: b.dataset.field, sub: b.dataset.sub };
    } else if (b.dataset.open) { const r = items.find((x) => x.id === b.dataset.open); if (r) onOpen(r); return; }
    else if (b.dataset.del) {
      const r = items.find((x) => x.id === b.dataset.del);
      const n = r ? versionsOf(r).length : 0;
      if (!r || !confirm(n > 1 ? `Remove the newest version (v${n}) of “${r.name}”? v${n - 1} goes back on top.` : `Remove “${r.name}”?`)) return;
      await del(r.id); items = items.filter((x) => x !== r);
    }
    render();
  });
  try { items = (await getAll()).sort((a, b) => b.added - a.added); } catch (e) { console.error('storage unavailable', e); }
  const dirty = new Set();
  // resumes from before versions existed: same name key → same resume
  const byKey = new Map();
  for (const r of [...items].sort((a, b) => a.added - b.added)) {
    if (r.group) continue;
    const k = versionKey(r.name);
    r.group = byKey.get(k) || r.id; byKey.set(k, r.group); dirty.add(r);
  }
  // anything filed under older rules gets re-sorted with the current ones
  for (const r of items) if (r.v !== SORT_VERSION) { Object.assign(r, classify(r.text || '', r.name)); dirty.add(r); }
  syncGroups().forEach((r) => dirty.add(r));
  dirty.forEach((r) => put(r).catch(console.error));
  render({ piles: true });
  markReady();
}

// files in, filed, shown; progress goes to say(text).
// a file whose name matches a resume you already have (or dropped onto its sheet: intoGroup) becomes its newest version
export async function addFiles(files, say, intoGroup = null) {
  const filed = [], failed = [], dupes = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    say(files.length > 1 ? `filing ${i + 1} of ${files.length}…` : 'reading…');
    try {
      const { text, thumb, pages } = await readFile(f);
      const key = versionKey(f.name);
      const head = latestResumes().find((x) => intoGroup ? groupOf(x) === intoGroup : versionKey(x.name) === key);
      if (head && head.text === text) { dupes.push(f.name); continue; }   // the exact same resume again
      const id = crypto.randomUUID();
      const r = { id, name: f.name.replace(/\.pdf$/i, ''), file: f, text, thumb, pages, added: Date.now(), ...classify(text, f.name),
        group: head ? groupOf(head) : id };
      if (head) { r.field = head.field; r.sub = head.sub; }   // a new version stays in its resume's pile
      await put(r);
      items.unshift(r); filed.push(r);
    } catch (e) { console.error(e); failed.push(f.name); }
  }
  if (filed.length) {
    // all into one pile → open that pile and scroll to its row, so you see where they went
    const same = filed.every((r) => r.field === filed[0].field && r.sub === filed[0].sub);
    at = same ? { field: filed[0].field, sub: filed[0].sub } : null;
    render({ piles: true });
    const target = (same && [...document.querySelectorAll('.genre')].find((g) => g.dataset.genre === filed[0].field)) || $('#desk');
    requestAnimationFrame(() => target.scrollIntoView({ behavior: 'smooth' }));
  }
  return { filed, failed, dupes };
}

// resolves once the stored resumes are loaded
export const ready = new Promise((r) => (markReady = r));
