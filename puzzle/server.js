// Zero-dependency Node backend for the shared jigsaw table.
//
// One puzzle exists at a time and EVERYONE works on the same one. The server
// is authoritative for every piece: where it sits, who is holding it, and
// whether it has been placed. Clients only ever ask.
//
//   GET  /api/archive       the shelf: summaries of finished puzzles (JSON)
//   WS   /api/socket        the table itself (see the protocol below)
//
// Protocol, client -> server (JSON text frames):
//   {t:"hello", id, name, color}   introduce yourself; server replies "init"
//   {t:"name",  name, color}       rename yourself
//   {t:"cursor", x, y}             your pointer, in stage units
//   {t:"grab", p}                  ask to pick up piece p (and everything joined to it)
//   {t:"move", x, y}               drag what you're holding (x, y = piece p's spot)
//   {t:"drop", x, y}               let go - server decides if it snaps home,
//                                  or onto a matching neighbour anywhere on the table
//   {t:"drop", x, y, box:true}     ...or drop it back in the box (onto the belt)
//   {t:"shuffle"}                  tip the loose pieces back into the box
//   {t:"thought", text}            a quick thought: a bubble over your cursor
//
// Protocol, server -> client:
//   {t:"init", ...}                whole world: puzzle, pieces, peers, shelf
//   {t:"join"|"left"|"renamed"}    presence deltas
//   {t:"tick", cur, pos}           batched cursors + piece positions (~50ms)
//   {t:"held", p, by} / {t:"freed", p}   p's whole group is meant
//   {t:"joined", g, ps, pos}       pieces ps clicked together into group g
//   {t:"boxed", p, pos}            p went back in the box (onto the belt)
//   {t:"placed", ps, by, count}    pieces went home - permanent
//   {t:"solved", entry, nextIn}    last piece placed; celebration window
//   {t:"deny", p}                  your grab lost the race; put it back
//   {t:"thought", id, text}        someone's quick thought (never stored)
//   {t:"build", v}                 the page's files changed: reload if v is new
//   {t:"it", id, by}               cursor tag: id is "it" now (by = who tagged them)
//
// Production: nginx serves the static hub and proxies /puzzle/api/* here
// (with the WebSocket Upgrade headers). A leading "/puzzle" is stripped below
// so the same routes work proxied or direct (local dev).
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = process.env.PORT || 8023;

/* ---------- Table geometry - MUST match app.js ---------- */
const STAGE_W = 2200;
const STAGE_H = 1240;
// How much of the desk the assembled picture covers. Every puzzle gets the
// same AREA, whatever shape it is.
//
// The obvious approach - fit the picture inside a fixed box - equalises the
// bounding BOX, not the area, and the difference is not subtle. A landscape
// picture fills such a box, while a portrait one is pinned by its height and
// leaves the whole width unused: it ends up at barely half the size for no
// reason a player can see. Solving instead for the dimensions that hit a
// target area makes a portrait, a square and a landscape puzzle equally big.
//
// The area is capped at roughly a third of the desk because every piece
// starts life scattered in the margin around the board, so the margin has to
// stay big enough to hold the whole picture again, cut up and spread out.
const BOARD_AREA = 930000;                 // stage units^2
const BOARD_LIMIT = { w: 2000, h: 1100 };  // a panorama or a tall poster still
                                           // has to leave the pieces somewhere

function centreBoard(w, h) {
  return { x: Math.round((STAGE_W - w) / 2), y: Math.round((STAGE_H - h) / 2), w, h };
}

// The board for an image of w:h - the target area at that aspect ratio, then
// reined in if an extreme shape would run off the desk.
function fitBoard(w, h) {
  const r = w / h;
  const bw = Math.sqrt(BOARD_AREA * r), bh = Math.sqrt(BOARD_AREA / r);
  const rein = Math.min(1, BOARD_LIMIT.w / bw, BOARD_LIMIT.h / bh);
  return centreBoard(Math.round(bw * rein), Math.round(bh * rein));
}

// How long the finished puzzle stays on the table before the next one drops.
const CELEBRATE_MS = Number(process.env.PUZZLE_CELEBRATE_MS || 15000);

const DATA_FILE = process.env.PUZZLE_DATA || path.join(__dirname, "table.json");
const ARCHIVE_FILE = process.env.PUZZLE_ARCHIVE || path.join(__dirname, "shelf.json");
const catalog = require("./catalog");

/* ========================================================================
   The queue + the shelf
   ======================================================================== */
// Adding a puzzle should be: drop an image in images/puzzles-queue/ and push
// (see catalog.js). Everything else is worked out here - the file's real
// pixel size, a sensible grid, and the order things play in.

// Pixel size straight from the file header. Beats making someone measure
// their own images, and a wrong number would stretch the picture.
function imageSize(file) {
  let buf;
  try { buf = fs.readFileSync(file); } catch { return null; }
  // PNG: IHDR sits at a fixed offset.
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  }
  // GIF: logical screen descriptor, little-endian.
  if (buf.length > 10 && buf.toString("ascii", 0, 3) === "GIF") {
    return { w: buf.readUInt16LE(6), h: buf.readUInt16LE(8) };
  }
  // JPEG: walk the markers to whichever SOF frame header comes first.
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
      }
      if (m === 0xd8 || (m >= 0xd0 && m <= 0xd9)) { i += 2; continue; }
      i += 2 + buf.readUInt16BE(i + 2);
    }
    return null;
  }
  // WebP: RIFF container, then one of three chunk layouts.
  if (buf.length > 30 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    const chunk = buf.toString("ascii", 12, 16);
    if (chunk === "VP8X") {
      return { w: (buf.readUIntLE(24, 3) & 0xffffff) + 1, h: (buf.readUIntLE(27, 3) & 0xffffff) + 1 };
    }
    if (chunk === "VP8 ") {
      return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
    }
    if (chunk === "VP8L" && buf[20] === 0x2f) {
      const bits = buf.readUInt32LE(21);
      return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
    }
  }

  // SVG: explicit width/height, else the viewBox.
  const text = buf.toString("utf8", 0, Math.min(buf.length, 4096));
  if (text.includes("<svg")) {
    const w = /\bwidth\s*=\s*["']([\d.]+)/.exec(text);
    const h = /\bheight\s*=\s*["']([\d.]+)/.exec(text);
    if (w && h) return { w: parseFloat(w[1]), h: parseFloat(h[1]) };
    const vb = /viewBox\s*=\s*["']\s*[\d.-]+\s+[\d.-]+\s+([\d.]+)\s+([\d.]+)/.exec(text);
    if (vb) return { w: parseFloat(vb[1]), h: parseFloat(vb[2]) };
  }
  return null;
}

// Pick the grid closest to the wanted piece count whose pieces come out most
// nearly square. A 3:2 picture at 50 lands on 9x6; a square one on 7x7.
function chooseGrid(w, h, target) {
  let best = null;
  for (let cols = 2; cols <= 24; cols++) {
    for (let rows = 2; rows <= 24; rows++) {
      const off = Math.abs(cols * rows - target) / target;
      const squareness = Math.abs(Math.log((w / cols) / (h / rows)));
      const score = off * 2 + squareness;
      if (!best || score < best.score) best = { cols, rows, score };
    }
  }
  return best;
}

const DEFAULT_PIECES = Number(process.env.PUZZLE_PIECES || 50);

// When the server first saw each file in the queue folder. The queue plays in
// that order (files that arrive together go alphabetically), and a queued
// puzzle counts as played once it has been solved since it arrived - so one
// dragged back from done-puzzles plays again. Lives beside the shelf, outside
// the repo.
const SEEN_FILE = process.env.PUZZLE_SEEN ||
  path.join(path.dirname(ARCHIVE_FILE), "queue-seen.json");
let seen = {};
try { seen = JSON.parse(fs.readFileSync(SEEN_FILE, "utf8")) || {}; } catch { /* first run */ }

function loadCatalog() {
  const { queue, done } = catalog.scan(__dirname);
  const now = Date.now();
  let changed = false;
  const here = new Set(queue.map((q) => q.file));
  for (const q of queue) if (!seen[q.file]) { seen[q.file] = now; changed = true; }
  for (const f of Object.keys(seen)) if (!here.has(f)) { delete seen[f]; changed = true; }
  if (changed) {
    try { fs.writeFileSync(SEEN_FILE + ".tmp", JSON.stringify(seen)); fs.renameSync(SEEN_FILE + ".tmp", SEEN_FILE); }
    catch (e) { console.error("queue-seen save failed:", e.message); }
  }
  queue.sort((a, b) => seen[a.file] - seen[b.file]); // stable: same arrival stays alphabetical

  const ready = (def) => {
    const size = imageSize(path.join(__dirname, def.image)) || { w: 1200, h: 800 };
    const w = def.imageW || size.w, h = def.imageH || size.h;
    const grid = def.cols && def.rows ? { cols: def.cols, rows: def.rows }
                                      : chooseGrid(w, h, def.pieces || DEFAULT_PIECES);
    return { ...def, imageW: w, imageH: h, cols: grid.cols, rows: grid.rows };
  };
  const out = { queue: queue.map(ready), done: done.map(ready) };
  console.log(`catalog: ${out.queue.length} queued (${out.queue.map((q) => q.id).join(", ")}), ${out.done.length} done`);
  return out;
}

let CATALOG = loadCatalog();
const allPuzzles = () => [...CATALOG.queue, ...CATALOG.done];

let shelf = []; // finished puzzles, newest first
try { shelf = JSON.parse(fs.readFileSync(ARCHIVE_FILE, "utf8")) || []; } catch { /* first run */ }

function saveShelf() {
  const tmp = ARCHIVE_FILE + ".tmp";
  try {
    fs.writeFileSync(tmp, JSON.stringify(shelf));
    fs.renameSync(tmp, ARCHIVE_FILE);
  } catch (e) { console.error("shelf save failed:", e.message); }
}

// The shelf card - everything except the per-piece `order` log, which is only
// needed for a solve replay and would bloat every page load.
function shelfCard(e) {
  const { order, ...rest } = e;
  rest.image = shelfImage(e);
  return rest;
}

// A shelf card remembers the image path it was solved with, and image files
// get renamed (the September piece-count renames left six old cards pointing
// at files that no longer exist, so the shelf showed them blank). The saved
// shelf lives on the server, outside the repo, so rather than hand-edit it,
// a stale path is repaired on the way out: first from the puzzle's current
// entry in the queue, then by finding a file with the same name plus a
// piece count ("cabin.svg" -> "cabin-50.svg"). Answers are cached; the cache
// is cleared whenever the queue is re-read.
const imageFix = new Map();
function shelfImage(e) {
  const img = e.image;
  if (!img) return img;
  if (imageFix.has(img)) return imageFix.get(img);
  let fixed = img;
  if (!fs.existsSync(path.join(__dirname, img))) {
    const def = allPuzzles().find((q) => q.id === e.id);
    if (def && def.image) {
      fixed = def.image;
    } else {
      const dir = path.dirname(img);
      const stem = path.basename(img).replace(/\.[^.]+$/, "");
      const re = new RegExp("^" + stem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[-_ ]+\\d{1,4}\\.[a-z]+$", "i");
      let files = [];
      try { files = fs.readdirSync(path.join(__dirname, dir)); } catch { /* no folder */ }
      const match = files.find((f) => re.test(f));
      if (match) fixed = path.posix.join(dir, match);
    }
    if (fixed !== img) console.log(`shelf: ${e.id} image ${img} -> ${fixed}`);
  }
  imageFix.set(img, fixed);
  return fixed;
}

/* ------------------------------------------------------------------------
   The hub's front-door count: how many times anyone has opened kmufti.com.
   Every open counts, the same person coming back included - it is a tally of
   visits, not of people, and nothing about a visitor is recorded.

   It lives in this backend because nginx already forwards /puzzle/api/ here,
   so the hub gets a counter without a fourth service or a new proxy rule.
   The file sits next to the shelf, which in production means it is outside
   the repo in /var/lib/kmufti-puzzle and survives a git pull.
   ------------------------------------------------------------------------ */
const VISITS_FILE = process.env.PUZZLE_VISITS ||
  path.join(path.dirname(ARCHIVE_FILE), "visits.json");
let visits = 0;
try { visits = JSON.parse(fs.readFileSync(VISITS_FILE, "utf8")).visits || 0; } catch { /* first run */ }

// Opens arrive in bursts and the number is nobody's idea of critical, so it
// is written at most once every few seconds rather than on every hit.
let visitsDirty = false;
function saveVisits() {
  if (!visitsDirty) return;
  visitsDirty = false;
  try {
    const tmp = VISITS_FILE + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify({ visits }));
    fs.renameSync(tmp, VISITS_FILE);
  } catch (e) { console.error("visits save failed:", e.message); }
}
setInterval(saveVisits, 5000).unref();
process.on("SIGTERM", () => { saveVisits(); process.exit(0); });
process.on("SIGINT", () => { saveVisits(); process.exit(0); });

/* ========================================================================
   Puzzle construction
   ======================================================================== */
// Tab directions live on the SHARED edges between pieces, so two neighbours
// always agree: +1 and -1 are the two ways a knob can point, 0 is a flat
// border edge. hEdge[r][c] is the edge above piece (c,r); vEdge[r][c] is the
// edge to its left. Sent to every client so all of us cut the same pieces.
function makeEdges(cols, rows) {
  const h = [], v = [];
  for (let r = 0; r <= rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) row.push(r === 0 || r === rows ? 0 : (Math.random() < 0.5 ? -1 : 1));
    h.push(row);
  }
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c <= cols; c++) row.push(c === 0 || c === cols ? 0 : (Math.random() < 0.5 ? -1 : 1));
    v.push(row);
  }
  return { h, v };
}

// Scatter a loose piece into the margin around the board - the way you tip a
// box out around the frame. Overlap is fine (that's what a real table looks
// like); we only keep pieces on the table and off the board outline.
function scatter(pw, ph, board) {
  const pad = 0.3 * Math.min(pw, ph); // keep the knobs on the table
  const minX = pad, maxX = STAGE_W - pw - pad;
  const minY = pad, maxY = STAGE_H - ph - pad;
  const keepOut = { x: board.x - 24, y: board.y - 24, w: board.w + 48, h: board.h + 48 };
  for (let i = 0; i < 80; i++) {
    const x = minX + Math.random() * (maxX - minX);
    const y = minY + Math.random() * (maxY - minY);
    const clear = x + pw < keepOut.x || x > keepOut.x + keepOut.w ||
                  y + ph < keepOut.y || y > keepOut.y + keepOut.h;
    if (clear) return { x, y };
  }
  return { x: minX, y: minY };
}

// `table` is the whole live world. Pieces carry `r`: their rotation in
// degrees, a quarter turn at a time (0, 90, 180, 270), clockwise on screen.
// Only hard mode turns them; a joined group always shares one r.
let table = null;

function newTable(def) {
  const cols = def.cols, rows = def.rows;
  const board = fitBoard(def.imageW || 1200, def.imageH || 800);
  const pw = board.w / cols, ph = board.h / rows;
  const edges = makeEdges(cols, rows);
  const pieces = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const s = scatter(pw, ph, board);
      // g: which group this piece belongs to. Every piece starts as a group
      // of one; pieces that click together share a g (see joinNeighbours).
      // boxed: still in the box - nobody has picked it up yet. The clients
      // show boxed pieces on a conveyor belt under the table instead of
      // scattered on it; picking one up takes it out of the box for good
      // (unless it's dropped back on the belt).
      pieces.push({ x: s.x, y: s.y, r: 0, placed: false, by: null, g: r * cols + c, boxed: true });
    }
  }
  return {
    def,
    cols, rows, board, pw, ph, edges, pieces,
    placedCount: 0,
    startedAt: Date.now(),
    contributors: {},   // clientId -> { name, color, count }
    order: [],          // [pieceIndex, name, msSinceStart] - kept for replays
    solvedAt: 0,        // non-zero during the celebration window
    hard: false,        // hard mode: pieces turned, tap to rotate (voted in)
  };
}

/* ---------- Save / restore so a restart doesn't wipe the table ---------- */
let saveTimer = null;
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => { saveTimer = null; saveTable(); }, 2000);
}
function saveTable() {
  if (!table) return;
  const snap = {
    id: table.def.id,
    cols: table.cols, rows: table.rows, edges: table.edges,
    boardW: table.board.w, boardH: table.board.h,
    pieces: table.pieces, placedCount: table.placedCount,
    startedAt: table.startedAt, contributors: table.contributors, order: table.order,
    hard: !!table.hard,
  };
  const tmp = DATA_FILE + ".tmp";
  try { fs.writeFileSync(tmp, JSON.stringify(snap)); fs.renameSync(tmp, DATA_FILE); }
  catch (e) { console.error("table save failed:", e.message); }
}
function restoreTable() {
  let snap;
  try { snap = JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); } catch { return null; }
  const def = allPuzzles().find((q) => q.id === snap.id);
  if (!def) return null; // that puzzle's image is gone - start fresh
  if (def.cols !== snap.cols || def.rows !== snap.rows) return null; // re-cut since
  // Piece positions are absolute table coordinates, so they only mean anything
  // against the board they were laid on. A snapshot from before the board was
  // recorded can't be placed at all, so it goes.
  if (!snap.boardW || !snap.boardH) return null;
  if (!Array.isArray(snap.pieces) || snap.pieces.length !== snap.cols * snap.rows) return null;

  const was = centreBoard(snap.boardW, snap.boardH);
  const now = fitBoard(def.imageW || 1200, def.imageH || 800);
  let board = was, pieces = snap.pieces;

  // If the board is sized differently than when this puzzle was laid out,
  // move it rather than binning days of work or freezing it at the old size:
  // solved pieces go to their new slots, loose ones get tipped back out.
  if (was.w !== now.w || was.h !== now.h) {
    const pw = now.w / snap.cols, ph = now.h / snap.rows;
    board = now;
    pieces = snap.pieces.map((p, i) => p.placed
      ? { ...p, x: now.x + (i % snap.cols) * pw, y: now.y + ((i / snap.cols) | 0) * ph }
      : { ...p, ...scatter(pw, ph, now), g: i });   // tipped out one by one, so groups come apart
    console.log(`resized ${snap.id}: board ${was.w}x${was.h} -> ${now.w}x${now.h}, ` +
                `${snap.placedCount || 0} placed pieces moved with it`);
  }
  // Saved before pieces could join up: every piece is its own group.
  pieces.forEach((p, i) => { if (!Number.isInteger(p.g)) p.g = i; });
  pieces.forEach((p) => { if (![0, 90, 180, 270].includes(p.r)) p.r = 0; });
  // Saved before the box existed: loose pieces that aren't joined to
  // anything go back in the box; groups somebody built stay on the table.
  if (pieces.every((p) => p.boxed === undefined)) {
    const size = {};
    for (const p of pieces) size[p.g] = (size[p.g] || 0) + 1;
    for (const p of pieces) p.boxed = !p.placed && size[p.g] === 1;
  }
  return {
    def, cols: snap.cols, rows: snap.rows, board,
    pw: board.w / snap.cols, ph: board.h / snap.rows,
    edges: snap.edges, pieces,
    placedCount: snap.placedCount || 0,
    startedAt: snap.startedAt || Date.now(),
    contributors: snap.contributors || {},
    order: snap.order || [],
    solvedAt: 0,
    hard: !!snap.hard,
  };
}

// Which puzzle to put out next: the first queued one nobody has solved since
// it arrived. With none left, replay whatever was solved longest ago, so the
// table is never empty.
function lastSolved(id) {
  let t = 0;
  for (const e of shelf) if (e.id === id && e.finishedAt > t) t = e.finishedAt;
  return t;
}
function pickPuzzle(skipId) {
  const fresh = CATALOG.queue.find((q) => q.id !== skipId && lastSolved(q.id) < (seen[q.file] || 0));
  if (fresh) return fresh;
  const replays = allPuzzles().filter((q) => q.id !== skipId)
    .sort((a, b) => lastSolved(a.id) - lastSolved(b.id));
  return replays[0] || allPuzzles()[0] || null;
}

table = restoreTable();
if (!table) {
  const first = pickPuzzle();
  if (!first) { console.error(`no puzzles: put images in ${catalog.QUEUE_DIR}/`); process.exit(1); }
  table = newTable(first);
}
// A replay nobody has touched yet gives way as soon as a new puzzle is queued.
function untouchedReplay() {
  if (table.solvedAt || table.placedCount > 0) return false;
  if (CATALOG.queue.some((q) => q.id === table.def.id)) return false;
  return CATALOG.queue.some((q) => lastSolved(q.id) < (seen[q.file] || 0));
}
if (untouchedReplay()) table = newTable(pickPuzzle(table.def.id));

// Out of new puzzles: the table holds a replay nobody can play, and players
// see "ran out" until something new is queued (then untouchedReplay swaps it).
let soldOut = false;
function refreshSoldOut() {
  soldOut = !CATALOG.queue.some((q) => q.id === table.def.id) &&
    !CATALOG.queue.some((q) => lastSolved(q.id) < (seen[q.file] || 0));
}
refreshSoldOut();
console.log(`table: ${table.def.id} - ${table.placedCount}/${table.pieces.length} placed`);

process.on("SIGTERM", () => { saveTable(); process.exit(0); });
process.on("SIGINT", () => { saveTable(); process.exit(0); });

// A push reaches a live table without a restart: the folders are checked
// every few seconds, new files join the queue, and taking the puzzle that's on
// the table out of the queue skips straight past it.
function catalogSig() {
  const list = (d) => { try { return fs.readdirSync(path.join(__dirname, d)).join("|"); } catch { return ""; } };
  let mtime = 0;
  try { mtime = fs.statSync(path.join(__dirname, "puzzles.json")).mtimeMs; } catch { /* none */ }
  return [list(catalog.QUEUE_DIR), list(catalog.DONE_DIR), mtime].join("#");
}
let lastSig = catalogSig();
setInterval(() => {
  const sig = catalogSig();
  if (sig === lastSig) return;
  lastSig = sig;
  CATALOG = loadCatalog();
  imageFix.clear();
  if (table.solvedAt) return; // the changeover is already coming
  const id = table.def.id;
  const queued = CATALOG.queue.some((q) => q.id === id);
  const exists = queued || CATALOG.done.some((q) => q.id === id);
  if (!exists || (table.def.where === "queue" && !queued) || untouchedReplay()) nextPuzzle();
  else {
    const was = soldOut;
    refreshSoldOut();
    if (was !== soldOut) for (const p of peers) if (p.id) send(p, initPayload(p));
  }
}, 10000).unref();

function homeOf(i) {
  const c = i % table.cols, r = (i / table.cols) | 0;
  return { x: table.board.x + c * table.pw, y: table.board.y + r * table.ph };
}

/* ========================================================================
   A minimal RFC 6455 WebSocket server
   ------------------------------------------------------------------------
   Everything here is duplex and high-frequency (cursors, drags), which is
   the one thing SSE + POST can't do well - hence a real socket. Kept small
   and dependency-free to match the rest of the hub: text frames, ping/pong,
   close, and continuation frames. That's all this app speaks.
   ======================================================================== */
const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const MAX_FRAME = 256 * 1024; // a cursor update is ~40 bytes; this is generous

function wsAccept(key) {
  return crypto.createHash("sha1").update(key + WS_GUID).digest("base64");
}

function encodeFrame(opcode, payload) {
  const len = payload.length;
  let header;
  if (len < 126) {
    header = Buffer.alloc(2); header[1] = len;
  } else if (len < 65536) {
    header = Buffer.alloc(4); header[1] = 126; header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10); header[1] = 127;
    header.writeUInt32BE(Math.floor(len / 4294967296), 2);
    header.writeUInt32BE(len >>> 0, 6);
  }
  header[0] = 0x80 | opcode; // FIN + opcode; we never fragment outbound
  return Buffer.concat([header, payload]);
}

// Feed socket bytes in, get complete messages out. Returns false on a protocol
// violation (the caller then closes the socket).
function makeParser(onMessage, onClose, onPing) {
  let buf = Buffer.alloc(0);
  let fragOp = 0, frags = [];
  return function feed(chunk) {
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
    for (;;) {
      if (buf.length < 2) return true;
      const b0 = buf[0], b1 = buf[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let len = b1 & 0x7f;
      let off = 2;
      if (len === 126) {
        if (buf.length < off + 2) return true;
        len = buf.readUInt16BE(off); off += 2;
      } else if (len === 127) {
        if (buf.length < off + 8) return true;
        const hi = buf.readUInt32BE(off), lo = buf.readUInt32BE(off + 4);
        len = hi * 4294967296 + lo; off += 8;
      }
      if (len > MAX_FRAME) return false;             // oversized: hang up
      if (!masked) return false;                     // clients MUST mask
      if (buf.length < off + 4) return true;
      const mask = buf.slice(off, off + 4); off += 4;
      if (buf.length < off + len) return true;       // wait for the rest
      const payload = Buffer.allocUnsafe(len);
      for (let i = 0; i < len; i++) payload[i] = buf[off + i] ^ mask[i & 3];
      buf = buf.slice(off + len);

      if (opcode === 0x8) { onClose(); return true; }
      if (opcode === 0x9) { onPing(payload); continue; }
      if (opcode === 0xa) continue;                  // pong - liveness only
      if (opcode === 0x0) {                          // continuation
        if (!fragOp) return false;
        frags.push(payload);
        if (fin) {
          const full = Buffer.concat(frags);
          frags = []; const op = fragOp; fragOp = 0;
          if (op === 0x1) onMessage(full.toString("utf8"));
        }
        continue;
      }
      if (opcode === 0x1 || opcode === 0x2) {
        if (!fin) { fragOp = opcode; frags = [payload]; continue; }
        if (opcode === 0x1) onMessage(payload.toString("utf8"));
        continue;
      }
      return false; // unknown opcode
    }
  };
}

/* ========================================================================
   Connected people
   ======================================================================== */
const peers = new Set(); // { socket, id, name, color, x, y, holding }
let nextSeat = 1;

/* Presence: who's on which project page right now, for the hub's tile
   badges. Memory only - an anonymous per-browser id and a timestamp, gone
   ~50s after the last heartbeat and never written to disk. Counting by id
   means one person with three tabs open is one user. */
const PRESENCE_TTL = 50 * 1000;
const presence = new Map(); // slug -> Map(id -> lastSeen)
const SLUG_RE = /^[a-z0-9-]{1,40}$/;
const ID_RE = /^[A-Za-z0-9_-]{4,40}$/;
function notePresence(slug, id, leave) {
  if (typeof slug !== "string" || !SLUG_RE.test(slug)) return;
  if (typeof id !== "string" || !ID_RE.test(id)) return;
  let room = presence.get(slug);
  if (leave) { if (room) room.delete(id); return; }
  if (!room) {
    if (presence.size >= 60) return; // a fixed set of projects; refuse junk slugs
    room = new Map(); presence.set(slug, room);
  }
  if (!room.has(id) && room.size >= 5000) return;
  room.set(id, Date.now());
}
function activeCounts() {
  const now = Date.now();
  const out = {};
  for (const [slug, room] of presence) {
    for (const [id, t] of room) if (now - t > PRESENCE_TTL) room.delete(id);
    if (!room.size) { presence.delete(slug); continue; }
    out[slug] = room.size;
  }
  return out;
}

function send(peer, obj) {
  try { peer.socket.write(encodeFrame(0x1, Buffer.from(JSON.stringify(obj)))); } catch { /* gone */ }
}
function broadcast(obj, except) {
  const frame = encodeFrame(0x1, Buffer.from(JSON.stringify(obj)));
  for (const p of peers) {
    if (p === except || !p.id) continue;
    try { p.socket.write(frame); } catch { /* gone */ }
  }
}
// Ping every 25s so proxies don't reap idle sockets.
setInterval(() => {
  const ping = encodeFrame(0x9, Buffer.alloc(0));
  for (const p of peers) { try { p.socket.write(ping); } catch { /* gone */ } }
}, 25000);

function cleanName(s) {
  return String(s || "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 18) || "someone";
}
function cleanColor(s) {
  return /^#[0-9a-fA-F]{6}$/.test(s || "") ? s : "#c9663a";
}

/* ---------- The 50ms tick: one small frame instead of a storm ---------- */
// Cursors and drags arrive continuously from everyone. Rather than relaying
// each one, we coalesce: only the LATEST position per cursor and per piece
// survives a tick, so ten people dragging is still one small frame.
const dirtyCursors = new Set(); // peers
const dirtyPieces = new Set();  // piece indices
setInterval(() => {
  if (!dirtyCursors.size && !dirtyPieces.size) return;
  const cur = [];
  for (const p of dirtyCursors) if (p.id) cur.push([p.id, Math.round(p.x), Math.round(p.y)]);
  const pos = [];
  for (const i of dirtyPieces) {
    const pc = table.pieces[i];
    if (pc) pos.push([i, Math.round(pc.x), Math.round(pc.y)]);
  }
  dirtyCursors.clear(); dirtyPieces.clear();
  if (cur.length || pos.length) broadcast({ t: "tick", cur, pos });
}, 50);

function peerList(except) {
  const out = [];
  for (const p of peers) {
    if (!p.id || p === except) continue;
    out.push({ id: p.id, name: p.name, color: p.color, x: Math.round(p.x), y: Math.round(p.y), holding: p.holding });
  }
  return out;
}

function heldMap() {
  const m = {};
  for (const p of peers) if (p.holding != null) m[p.holding] = p.id;
  return m;
}
function contributorList() {
  return Object.values(table.contributors)
    .map((c) => ({ name: c.name, color: c.color, count: c.count }))
    .sort((a, b) => b.count - a.count);
}

/* ---------- Build stamp: open tabs reload themselves after a deploy ----
   A short hash of the page's own files. Every init carries it, and when the
   files change on disk (a deploy pulled new ones) it's broadcast, so a tab
   still running the old code sees a different stamp and reloads. */
const BUILD_FILES = ["index.html", "app.js", "styles.css"].map((f) => path.join(__dirname, f));
function buildStamp() {
  const h = crypto.createHash("sha1");
  for (const f of BUILD_FILES) { try { h.update(fs.readFileSync(f)); } catch { /* missing */ } }
  return h.digest("hex").slice(0, 12);
}
let build = buildStamp();
setInterval(() => {
  const now = buildStamp();
  if (now !== build) { build = now; broadcast({ t: "build", v: build }); }
}, 15000);

function initPayload(peer) {
  return {
    t: "init",
    build,
    you: { id: peer.id, name: peer.name, color: peer.color },
    stage: { w: STAGE_W, h: STAGE_H },
    board: table.board,
    puzzle: {
      id: table.def.id, title: table.def.title, image: table.def.image,
      cols: table.cols, rows: table.rows,
    },
    edges: table.edges,
    pieces: table.pieces.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y), r: p.r, placed: p.placed, g: p.g, b: p.boxed ? 1 : 0 })),
    held: heldMap(),
    placedCount: table.placedCount,
    startedAt: table.startedAt,
    contributors: contributorList(),
    solvedAt: table.solvedAt,
    soldOut,
    hard: hardState(),
    peers: peerList(peer),
    it: itId,
    shelf: shelf.map(shelfCard), // all of it - a 24 cap quietly dropped the oldest
  };
}

/* ========================================================================
   Gameplay
   ======================================================================== */
/* ---------- Groups -----------------------------------------------------
   Pieces that have clicked together move as one. A group is every piece
   sharing a `g`, and its members always sit exactly as they do in the
   finished picture relative to each other: piece j is at piece i's spot plus
   (home j - home i). So one position pins down the whole group. */
function membersOf(i) {
  const g = table.pieces[i].g, out = [];
  for (let k = 0; k < table.pieces.length; k++) if (table.pieces[k].g === g) out.push(k);
  return out;
}

// Put the group containing `i` so that piece i sits at (x, y).
// A quarter-turned offset. Joined pieces sit as they do in the finished
// picture, turned by the group's angle - so the offset between two of them is
// their offset in the picture, turned the same way. Every piece turns about
// its own centre, so offsets between top-left corners turn just the same.
function turn(dx, dy, r) {
  switch (r) {
    case 90: return { x: -dy, y: dx };
    case 180: return { x: -dx, y: -dy };
    case 270: return { x: dy, y: -dx };
    default: return { x: dx, y: dy };
  }
}
function offsetOf(i, k) {
  const hi = homeOf(i), hk = homeOf(k);
  return turn(hk.x - hi.x, hk.y - hi.y, table.pieces[i].r || 0);
}

function placeGroup(members, i, x, y) {
  for (const k of members) {
    const o = offsetOf(i, k), pc = table.pieces[k];
    pc.x = x + o.x;
    pc.y = y + o.y;
  }
}

// Keep a whole group on the table: clamp piece i's spot so that no member
// wanders further off an edge than a lone piece is allowed to.
function clampGroup(members, i, x, y) {
  let minDx = 0, maxDx = 0, minDy = 0, maxDy = 0;
  for (const k of members) {
    const o = offsetOf(i, k);
    minDx = Math.min(minDx, o.x); maxDx = Math.max(maxDx, o.x);
    minDy = Math.min(minDy, o.y); maxDy = Math.max(maxDy, o.y);
  }
  return {
    x: clamp(x, -table.pw * 0.5 - minDx, STAGE_W - table.pw * 0.5 - maxDx),
    y: clamp(y, -table.ph * 0.5 - minDy, STAGE_H - table.ph * 0.5 - maxDy),
  };
}

function holderOf(pieceIndex) {
  const g = table.pieces[pieceIndex].g;
  for (const p of peers) if (p.holding != null && table.pieces[p.holding].g === g) return p;
  return null;
}

function clamp(v, lo, hi) {
  v = Number(v);
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

function snapDistance() {
  return Math.max(16, Math.min(table.pw, table.ph) * 0.25);
}

function onGrab(peer, i) {
  if (!Number.isInteger(i) || i < 0 || i >= table.pieces.length) return;
  if (table.solvedAt) return send(peer, { t: "deny", p: i });
  const piece = table.pieces[i];
  // Placed pieces are permanent: once a piece is home nobody can pull it back
  // out. That single rule is what makes the table safe to leave unattended.
  if (piece.placed) return send(peer, { t: "deny", p: i });
  const holder = holderOf(i);
  if (holder && holder !== peer) return send(peer, { t: "deny", p: i }); // someone else got there first
  if (peer.holding != null && peer.holding !== i) {        // one group at a time,
    const prev = peer.holding; peer.holding = null;        // like one pair of hands
    broadcast({ t: "freed", p: prev });
  }
  peer.holding = i;
  piece.boxed = false;               // out of the box (clients read "held" as that too)
  broadcast({ t: "held", p: i, by: peer.id });
}

function onMove(peer, x, y) {
  if (peer.holding == null) return;
  const i = peer.holding, piece = table.pieces[i];
  if (!piece || piece.placed) return;
  const members = membersOf(i);
  const at = clampGroup(members, i, x, y);
  placeGroup(members, i, at.x, at.y);
  for (const k of members) dirtyPieces.add(k);
}

// After a drop, click the group onto any loose neighbour lying where it
// belongs - the way two pieces you happen to push together on a real table
// stay together. The group that was just dropped is the one that moves (by a
// few units at most); whatever it joined stays where it lay. Repeats, since
// joining one neighbour can line the group up with another.
function joinNeighbours(i) {
  const snap = snapDistance();
  const joined = [];
  for (let pass = 0; pass < 8; pass++) {
    const members = membersOf(i);
    const mine = table.pieces[i].g;
    let hit = null;
    for (const j of members) {
      const c = j % table.cols, r = (j / table.cols) | 0;
      const around = [];
      if (c > 0) around.push(j - 1);
      if (c < table.cols - 1) around.push(j + 1);
      if (r > 0) around.push(j - table.cols);
      if (r < table.rows - 1) around.push(j + table.cols);
      for (const k of around) {
        const pk = table.pieces[k];
        // (boxed pieces join too: they lie on the table like any other, the
        // belt only mirrors them)
        const pj = table.pieces[j];
        // Only pieces turned the same way can fit together.
        if (pk.placed || pk.g === mine || holderOf(k) || (pk.r || 0) !== (pj.r || 0)) continue;
        // Where k would have to be for j and k to fit together.
        const o = offsetOf(j, k);
        const wantX = pj.x + o.x, wantY = pj.y + o.y;
        if (Math.abs(pk.x - wantX) <= snap && Math.abs(pk.y - wantY) <= snap) { hit = { j, k }; break; }
      }
      if (hit) break;
    }
    if (!hit) break;
    // Slide our group onto k's, then adopt k's group id.
    const { j, k } = hit;
    const o = offsetOf(k, j), pk = table.pieces[k];
    placeGroup(members, j, pk.x + o.x, pk.y + o.y);
    const theirs = pk.g;
    for (const m of members) table.pieces[m].g = theirs;
    joined.push(k);
  }
  return joined;
}

function onDrop(peer, x, y, box) {
  if (peer.holding == null) return;
  const i = peer.holding;
  const piece = table.pieces[i];
  peer.holding = null;
  if (!piece || piece.placed) return;
  let members = membersOf(i);
  // Dropped back on the belt: a single piece goes back in the box, with a
  // fresh spot in the margin for anyone looking at the table view. A group
  // stays a group, so it can't be boxed.
  if (box && members.length === 1) {
    const s = scatter(table.pw, table.ph, table.board);
    piece.x = s.x; piece.y = s.y; piece.boxed = true;
    broadcast({ t: "boxed", p: i, pos: [Math.round(s.x), Math.round(s.y)] });
    broadcast({ t: "freed", p: i });
    scheduleSave();
    return;
  }
  const at = clampGroup(members, i, x, y);
  placeGroup(members, i, at.x, at.y);
  if (settle(peer, i)) return;
  broadcast({ t: "freed", p: i });
  for (const k of membersOf(i)) dirtyPieces.add(k);
  scheduleSave();
}

// After a drop or a turn: home if it's lined up (and upright), else onto any
// matching neighbour. True if it went home.
function settle(peer, i) {
  let members = membersOf(i);
  // Home first: the whole group goes in at once if it's lined up with where
  // it belongs (and a group touching placed pieces in the right spot is, by
  // definition, lined up with home).
  const tryHome = () => {
    const home = homeOf(i), snap = snapDistance();
    if (table.pieces[i].r) return false; // only an upright piece goes home
    if (Math.abs(table.pieces[i].x - home.x) > snap || Math.abs(table.pieces[i].y - home.y) > snap) return false;
    members = membersOf(i);
    const c = table.contributors[peer.id] ||
      (table.contributors[peer.id] = { name: peer.name, color: peer.color, count: 0 });
    c.name = peer.name; c.color = peer.color;
    const t = Date.now() - table.startedAt;
    for (const k of members) {
      const pc = table.pieces[k], h = homeOf(k);
      pc.x = h.x; pc.y = h.y; pc.placed = true; pc.by = peer.name;
      table.placedCount++;
      c.count++;
      table.order.push([k, peer.name, t]);
    }
    broadcast({
      // p: the first of them, for any tab still running the one-piece client
      t: "placed", ps: members, p: members[0], by: { id: peer.id, name: peer.name, color: peer.color },
      count: table.placedCount, contributors: contributorList(),
    });
    scheduleSave();
    if (table.placedCount >= table.pieces.length) finish(peer);
    return true;
  };
  if (tryHome()) return true;

  // Otherwise, onto any matching neighbour lying loose on the table.
  const joined = joinNeighbours(i);
  if (joined.length) {
    members = membersOf(i);
    // A join can carry the group home too (it just slid a few units).
    if (tryHome()) return true;
    broadcast({
      t: "joined", g: table.pieces[i].g, ps: members, by: peer.id,
      pos: members.map((k) => [k, Math.round(table.pieces[k].x), Math.round(table.pieces[k].y)]),
    });
  }
  return false;
}

/* ---------- Hard mode ---------------------------------------------------- */
// Tap a piece: its whole group turns a quarter turn clockwise about the piece
// you tapped, the rest of the group swinging round with it.
function onRotate(peer, i) {
  if (!table.hard || table.solvedAt) return;
  if (!Number.isInteger(i) || i < 0 || i >= table.pieces.length) return;
  const piece = table.pieces[i];
  if (piece.placed || holderOf(i)) return;
  const members = membersOf(i);
  const r = ((piece.r || 0) + 90) % 360;
  for (const k of members) table.pieces[k].r = r;
  const at = clampGroup(members, i, piece.x, piece.y);
  placeGroup(members, i, at.x, at.y);
  broadcast({
    t: "turned", r, ps: members,
    pos: members.map((k) => [k, Math.round(table.pieces[k].x), Math.round(table.pieces[k].y)]),
  });
  settle(peer, i);
  scheduleSave();
}

// Tip a group out somewhere in the margin, as it's turned now.
function scatterGroup(members, i) {
  const r = table.pieces[i].r || 0;
  let minX = 0, maxX = 0, minY = 0, maxY = 0;
  for (const k of members) {
    const o = offsetOf(i, k);
    minX = Math.min(minX, o.x); maxX = Math.max(maxX, o.x);
    minY = Math.min(minY, o.y); maxY = Math.max(maxY, o.y);
  }
  // a piece on its side takes up a tall spot instead of a wide one
  const fw = r % 180 ? table.ph : table.pw, fh = r % 180 ? table.pw : table.ph;
  const s = scatter(maxX - minX + fw, maxY - minY + fh, table.board);
  placeGroup(members, i, s.x - minX - (table.pw - fw) / 2, s.y - minY - (table.ph - fh) / 2);
}

// Votes: the ids of people at the table who want the mode switched. More than
// half of everyone here and it flips (on or off); then the votes start over.
const switchVotes = new Set();
function seatedIds() {
  const ids = new Set();
  for (const p of peers) if (p.id) ids.add(p.id);
  return ids;
}
function hardState() {
  const ids = seatedIds();
  return { on: !!table.hard, voters: [...switchVotes].filter((id) => ids.has(id)), of: ids.size };
}
function checkVotes() {
  const ids = seatedIds();
  for (const id of [...switchVotes]) if (!ids.has(id)) switchVotes.delete(id);
  if (ids.size && switchVotes.size * 2 > ids.size && !table.solvedAt && !soldOut) {
    switchVotes.clear();
    setHard(!table.hard);
    return;
  }
  broadcast({ t: "hard", ...hardState() });
}
function onVote(peer, want) {
  if (want) switchVotes.add(peer.id); else switchVotes.delete(peer.id);
  checkVotes();
}

// Turning it on: every loose piece and group gets a new spot and a random
// turn (never upright); groups stay together. Turning it off: everything
// loose turns upright where it lies. Placed pieces never move.
function setHard(on) {
  table.hard = on;
  // The table is about to move under everyone's hands: let go first.
  for (const p of peers) if (p.holding != null) { p.holding = null; }
  const done = new Set();
  for (let i = 0; i < table.pieces.length; i++) {
    const p = table.pieces[i];
    if (p.placed || done.has(p.g)) continue;
    done.add(p.g);
    const members = membersOf(i);
    const r = on ? 90 * (1 + ((Math.random() * 3) | 0)) : 0;
    for (const k of members) table.pieces[k].r = r;
    if (on) scatterGroup(members, i);
    else {
      const at = clampGroup(members, i, p.x, p.y);
      placeGroup(members, i, at.x, at.y);
    }
  }
  saveTable();
  console.log(`hard mode ${on ? "on" : "off"}: ${table.def.id}`);
  for (const p of peers) if (p.id) send(p, initPayload(p));
}

// Last piece in: shelve it, tell the room, and set the next one going.
function finish(lastPeer) {
  const now = Date.now();
  table.solvedAt = now;
  const entry = {
    id: table.def.id,
    title: table.def.title,
    image: table.def.image,
    cols: table.cols, rows: table.rows,
    boardW: table.board.w, boardH: table.board.h,
    pieces: table.pieces.length,
    startedAt: table.startedAt,
    finishedAt: now,
    ms: now - table.startedAt,
    contributors: contributorList(),
    lastBy: { name: lastPeer.name, color: lastPeer.color },
    order: table.order,
  };
  shelf.unshift(entry);
  if (shelf.length > 200) shelf.length = 200;
  saveShelf();
  broadcast({ t: "solved", entry: shelfCard(entry), nextIn: CELEBRATE_MS });
  setTimeout(nextPuzzle, CELEBRATE_MS);
}

// Tip the loose pieces back out. Placed ones are permanent and never move,
// and a piece somebody is holding stays in their hand rather than being
// yanked out of it. One shuffle at a time for the whole room: it is a shared
// table, and a held-down button would make it unplayable for everyone else.
let lastShuffle = 0;
const SHUFFLE_GAP_MS = 4000;

function onShuffle(peer) {
  const now = Date.now();
  if (table.solvedAt || now - lastShuffle < SHUFFLE_GAP_MS) return;
  lastShuffle = now;

  // Groups go out whole: tipping the box doesn't undo work already joined.
  // Single pieces go back in the box (onto the belt).
  const pos = [], boxed = [];
  const done = new Set();
  for (let i = 0; i < table.pieces.length; i++) {
    const p = table.pieces[i];
    if (p.placed || done.has(p.g) || holderOf(i)) continue;
    done.add(p.g);
    const members = membersOf(i);
    scatterGroup(members, i);
    if (members.length === 1) { table.pieces[i].boxed = true; boxed.push(i); }
    for (const k of members) pos.push([k, Math.round(table.pieces[k].x), Math.round(table.pieces[k].y)]);
  }
  if (!pos.length) return;
  scheduleSave();
  broadcast({ t: "shuffled", pos, boxed, by: peer.name });
}

function nextPuzzle() {
  CATALOG = loadCatalog();
  imageFix.clear();             // images may have moved folders since
  lastSig = catalogSig();
  const def = pickPuzzle(table.def.id);
  if (!def) return;
  table = newTable(def);
  refreshSoldOut();
  switchVotes.clear();
  for (const p of peers) p.holding = null;
  saveTable();
  console.log(`next puzzle: ${table.def.id} (${table.pieces.length} pieces)`);
  for (const p of peers) if (p.id) send(p, initPayload(p));
}

/* ---------- Cursor tag --------------------------------------------------
   A tiny game on the side: once two people are at the table, one of them is
   "it". Bump your arrow into someone else's and now they're it. A short
   cooldown after each tag means no instant tag-backs. Nothing is stored. */
const TAG_ON = false;       // flip to true to bring cursor tag back
const TAG_RADIUS = 46;      // stage units, tip to tip
const TAG_COOLDOWN = 1500;  // ms
let itId = null;
let lastTagAt = 0;
const onTable = (p) => p.x >= 0 && p.y >= 0 && p.x <= STAGE_W && p.y <= STAGE_H;
function seated() { const out = []; for (const p of peers) if (p.id) out.push(p); return out; }
function pickIt() {
  if (!TAG_ON) return;
  const all = seated();
  if (all.length < 2) {
    if (itId !== null) { itId = null; broadcast({ t: "it", id: null }); }
    return;
  }
  if (all.some((p) => p.id === itId)) return;
  const pool = all.filter(onTable).length ? all.filter(onTable) : all;
  itId = pool[Math.floor(Math.random() * pool.length)].id;
  lastTagAt = Date.now();
  broadcast({ t: "it", id: itId, by: null });
}
function checkTag(mover) {
  if (!TAG_ON || !itId || Date.now() - lastTagAt < TAG_COOLDOWN || !onTable(mover)) return;
  const all = seated();
  const it = all.find((p) => p.id === itId);
  if (!it || !onTable(it)) return;
  // Either the chaser caught someone, or someone wandered into the chaser.
  const targets = mover === it ? all.filter((p) => p !== it && onTable(p)) : [mover];
  for (const t of targets) {
    if (t === it) continue;
    if (Math.hypot(t.x - it.x, t.y - it.y) <= TAG_RADIUS) {
      itId = t.id;
      lastTagAt = Date.now();
      broadcast({ t: "it", id: t.id, by: it.id });
      return;
    }
  }
}

/* ========================================================================
   Message routing
   ======================================================================== */
function handle(peer, raw) {
  let m;
  try { m = JSON.parse(raw); } catch { return; }
  if (!m || typeof m.t !== "string") return;

  if (m.t === "hello") {
    if (peer.id) return; // already seated
    peer.id = (typeof m.id === "string" && /^[A-Za-z0-9_-]{4,40}$/.test(m.id)) ? m.id : "s" + (nextSeat++);
    peer.name = cleanName(m.name);
    peer.color = cleanColor(m.color);
    send(peer, initPayload(peer));
    broadcast({ t: "join", peer: { id: peer.id, name: peer.name, color: peer.color, x: 0, y: 0, holding: null } }, peer);
    checkVotes();
    pickIt();
    return;
  }
  if (!peer.id) return; // everything else needs a hello first

  switch (m.t) {
    case "cursor":
      peer.x = clamp(m.x, -200, STAGE_W + 200);
      peer.y = clamp(m.y, -200, STAGE_H + 200);
      dirtyCursors.add(peer);
      checkTag(peer);
      break;
    case "grab": if (!soldOut) onGrab(peer, m.p | 0); break;
    case "move": onMove(peer, m.x, m.y); break;
    case "drop": onDrop(peer, m.x, m.y, m.box === true); break;
    case "shuffle": if (!soldOut) onShuffle(peer); break;
    case "rotate": if (!soldOut) onRotate(peer, m.p | 0); break;
    case "vote": if (!soldOut) onVote(peer, m.want === true); break;
    case "thought": {
      // A bubble over your cursor for a few seconds. Relayed, never kept.
      const now = Date.now();
      if (now - (peer.lastThought || 0) < 700) break;
      const text = String(m.text || "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
      if (!text) break;
      peer.lastThought = now;
      broadcast({ t: "thought", id: peer.id, text }, peer);
      break;
    }
    case "name":
      peer.name = cleanName(m.name);
      peer.color = cleanColor(m.color);
      if (table.contributors[peer.id]) {
        table.contributors[peer.id].name = peer.name;
        table.contributors[peer.id].color = peer.color;
      }
      broadcast({ t: "renamed", id: peer.id, name: peer.name, color: peer.color });
      break;
  }
}

/* ========================================================================
   HTTP + upgrade
   ======================================================================== */
const STATIC_DIR = path.join(__dirname, "..");
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif",
  ".wav": "audio/wav", ".mp3": "audio/mpeg", ".ttf": "font/ttf",
};
function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname.replace(/^\/+/, ""));
  if (rel === "" || rel.endsWith("/")) rel += "index.html";
  const filePath = path.join(STATIC_DIR, rel);
  if (!filePath.startsWith(STATIC_DIR)) { res.writeHead(403); return res.end(); }
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    res.end(data);
  });
}
function stripPrefix(pathname) {
  return pathname.startsWith("/puzzle/") ? pathname.slice(7) : pathname;
}

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, "http://x").pathname;
  // API routes are matched with the proxy prefix stripped; static files are
  // served from the real path so /puzzle/ still finds puzzle/index.html.
  const apiPath = stripPrefix(pathname);

  if (apiPath === "/api/replay" && req.method === "GET") {
    const at = Number(new URL(req.url, "http://x").searchParams.get("at"));
    const entry = shelf.find((e) => e.finishedAt === at);
    res.writeHead(entry ? 200 : 404, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-cache",
    });
    return res.end(JSON.stringify(entry ? { order: entry.order } : { error: "no such solve" }));
  }

  // The hub calls this once on load (POST to add this open, GET to just read
  // the total). CORS is open like the other read routes - the number is on
  // the front page anyway.
  if (apiPath === "/api/visits" && (req.method === "GET" || req.method === "POST")) {
    if (req.method === "POST") { visits++; visitsDirty = true; }
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-cache",
    });
    return res.end(JSON.stringify({ visits }));
  }

  // Who's on which project right now. Every project page loads presence.js,
  // which POSTs {slug, id} here every 20s (and {leave: true} on the way out);
  // the hub GETs /api/active and puts "N active users" on each tile.
  if (apiPath === "/api/presence" && req.method === "POST") {
    let body = "";
    req.on("data", (c) => { body += c; if (body.length > 512) req.destroy(); });
    req.on("end", () => {
      try {
        const m = JSON.parse(body);
        notePresence(m.slug, m.id, !!m.leave);
      } catch { /* junk in, nothing counted */ }
      res.writeHead(204, { "Cache-Control": "no-cache" });
      res.end();
    });
    return;
  }
  if (apiPath === "/api/active" && req.method === "GET") {
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-cache",
    });
    return res.end(JSON.stringify({ active: activeCounts() }));
  }

  if (apiPath === "/api/archive" && req.method === "GET") {
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-cache",
    });
    return res.end(JSON.stringify(shelf.map(shelfCard)));
  }
  if (req.method === "GET") return serveStatic(req, res, pathname); // dev only; nginx does this in prod
  res.writeHead(404); res.end("not found");
});

server.on("upgrade", (req, socket) => {
  const pathname = stripPrefix(new URL(req.url, "http://x").pathname);
  const key = req.headers["sec-websocket-key"];
  if (pathname !== "/api/socket" || !key || (req.headers.upgrade || "").toLowerCase() !== "websocket") {
    socket.write("HTTP/1.1 400 Bad Request\r\n\r\n"); return socket.destroy();
  }
  socket.write(
    "HTTP/1.1 101 Switching Protocols\r\n" +
    "Upgrade: websocket\r\nConnection: Upgrade\r\n" +
    `Sec-WebSocket-Accept: ${wsAccept(key)}\r\n\r\n`
  );
  socket.setNoDelay(true);

  const peer = { socket, id: null, name: "someone", color: "#c9663a", x: -150, y: -150, holding: null };
  peers.add(peer);

  const bye = () => {
    if (!peers.has(peer)) return;
    peers.delete(peer);
    dirtyCursors.delete(peer);
    // Walking away puts your piece back on the table for everyone else.
    if (peer.holding != null) { const i = peer.holding; peer.holding = null; broadcast({ t: "freed", p: i }); }
    if (peer.id) { broadcast({ t: "left", id: peer.id }); checkVotes(); pickIt(); }
    try { socket.destroy(); } catch {}
  };

  const feed = makeParser(
    (text) => { try { handle(peer, text); } catch (e) { console.error("handle:", e.message); } },
    bye,
    (payload) => { try { socket.write(encodeFrame(0xa, payload)); } catch {} }
  );

  socket.on("data", (chunk) => { if (feed(chunk) === false) bye(); });
  socket.on("error", bye);
  socket.on("close", bye);
});

server.listen(PORT, () => {
  console.log(`puzzle server on http://localhost:${PORT} - ${table.def.id}, ${table.pieces.length} pieces`);
});
