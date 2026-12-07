(function () {
  "use strict";

  /* =========================================================================
     The Table — ONE jigsaw puzzle that everybody solves together.

     There is a single puzzle in the world at a time. The server (server.js)
     owns it: every piece position, who is holding what, and whether a piece
     has been placed. This page is a view onto that table plus a pair of hands.

     Two rules do most of the work:
       - A piece can be held by one person at a time. If someone else has it,
         you can see it move but you cannot take it.
       - A placed piece is permanent. Nobody can pull it back out, which is
         what makes the table safe to leave unattended overnight.

     Everything is drawn in fixed stage units (2200x1240) and scaled as one
     unit, so a piece is in the same spot for everyone. The stage size and
     board rect below MUST match the constants in server.js.
     ========================================================================= */

  const STAGE_W = 2200;
  const STAGE_H = 1240;

  const isLocal = location.hostname === "localhost" || location.hostname === "127.0.0.1";
  // Same-origin in production (nginx proxies it); the dev port locally.
  const API = (isLocal ? `${location.protocol}//${location.hostname}:8023` : "") + "/puzzle/api";
  const WS_URL = isLocal
    ? `ws://${location.hostname}:8023/puzzle/api/socket`
    : `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/puzzle/api/socket`;

  // Dev-only shortcut: /puzzle/?solve walks every loose piece home so the
  // finish -> shelve -> next-puzzle handover can be exercised without solving
  // 50 pieces by hand. Gated to localhost, so it does nothing in production.
  const DEV_SOLVE = isLocal && new URLSearchParams(location.search).has("solve");
  let devSolveDone = false;

  /* ---------- Who you are ------------------------------------------------ */
  // A stable id keeps your placed-piece tally attached to you across reloads.
  const ADJECTIVES = ["quiet", "slow", "corner", "edge", "late", "early", "patient", "restless", "tidy", "stubborn", "sleepy", "keen"];
  const NOUNS = ["otter", "heron", "moth", "fox", "wren", "badger", "crane", "hare", "finch", "marten", "swift", "vole"];
  const COLORS = ["#e8b45e", "#7fae52", "#5fb4e8", "#e2604f", "#c58ce0", "#4fd0b0", "#f0a83a", "#e87fa8", "#8fa8f0", "#d8d24a"];

  function store(key, fallback) {
    try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
  }
  function remember(key, value) {
    try { localStorage.setItem(key, value); } catch { /* private mode */ }
  }
  const pick = (a) => a[(Math.random() * a.length) | 0];

  let myId = store("kmufti-puzzle-id", "");
  if (!myId) {
    myId = "p" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    remember("kmufti-puzzle-id", myId);
  }
  // Your name and colour are the ones you have across all of kmufti.com
  // (../you.js). The old Jigsaw-only keys are the fallback if it didn't load.
  const You = window.KmuftiYou;
  let myName = You ? You.name() : store("kmufti-puzzle-name", "");
  if (!myName) { myName = pick(ADJECTIVES) + " " + pick(NOUNS); remember("kmufti-puzzle-name", myName); }
  let myColor = You ? You.color() : store("kmufti-puzzle-color", "");
  if (!/^#[0-9a-f]{6}$/i.test(myColor)) { myColor = pick(COLORS); remember("kmufti-puzzle-color", myColor); }
  let soundOn = store("kmufti-puzzle-sound", "on") !== "off";

  /* ---------- Elements --------------------------------------------------- */
  const svg = document.getElementById("stage");
  const defs = document.getElementById("defs");
  const boardLayer = document.getElementById("boardOutline");
  const placedLayer = document.getElementById("placedLayer");
  const looseLayer = document.getElementById("looseLayer");
  const cursorLayer = document.getElementById("cursorLayer");
  const tableEl = document.getElementById("table");
  const veil = document.getElementById("veil");
  const veilText = document.getElementById("veilText");
  let soldOutNow = false; // out of new puzzles: the table is covered
  const titleEl = document.getElementById("puzzleTitle");
  const presenceEl = document.getElementById("presence");
  const runningEl = document.getElementById("running");
  const youIcon = document.getElementById("youIcon");
  const youName = document.getElementById("youName");
  const shelfJump = document.getElementById("shelfJump");
  const shuffleBtn = document.getElementById("shuffleBtn");
  const shelfArea = document.getElementById("shelfArea");
  const shelfEl = document.getElementById("shelf");
  const boxView = document.getElementById("boxView");
  const boxStage = document.getElementById("boxStage");
  const boxFrame = document.querySelector(".box-frame");
  const boxInfo = document.getElementById("boxInfo");
  const boxClose = document.getElementById("boxClose");
  const boxPrev = document.getElementById("boxPrev");
  const boxNext = document.getElementById("boxNext");

  const SVGNS = "http://www.w3.org/2000/svg";
  const el = (name, attrs) => {
    const n = document.createElementNS(SVGNS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  };

  /* ---------- World state ------------------------------------------------ */
  let board = null;          // { x, y, w, h }
  let cols = 0, rows = 0, pw = 0, ph = 0;
  let pieces = [];           // server-known [{ x, y, r, placed, g }] - g: the group it's joined into, r: degrees turned
  let nodes = [];            // per piece: { g, hold }
  let total = 0, placedCount = 0;
  let holders = new Map();   // pieceIndex -> peerId
  const peers = new Map();   // peerId -> { name, color, x, y, el }
  let drag = null;           // { i, offX, offY, members, from } - i is the piece under your hand
  let finaleEl = null;
  let ws = null, retry = 0, helloSent = false;
  let hard = { on: false, voters: [], of: 0 }; // hard mode and who wants it switched

  /* =========================================================================
     Cutting the pieces

     The tab pattern lives on the SHARED edges between neighbours (the server
     picks it and sends it to everyone), so two touching pieces always agree
     on the shape of the edge they share: the same curve is traced forwards by
     one piece and backwards by the other.
     ========================================================================= */

  // One knob, in normalised edge space: x runs 0..1 along the edge, y is a
  // fraction of the knob's full depth (the neck sits at ~0.21, the tip
  // reaches 1). The control points that overshoot their endpoint are what
  // pinch the neck, so it reads as a jigsaw tab and not a bump.
  const KNOB = [
    [0.20, 0.00, 0.50, 0.21, 0.44, 0.21],
    [0.32, 0.21, 0.32, 1.00, 0.50, 1.00],
    [0.68, 1.00, 0.68, 0.21, 0.56, 0.21],
    [0.50, 0.21, 0.80, 0.00, 1.00, 0.00],
  ];

  // Cubic segments for the edge from a to b. `sign` is 0 (flat border edge)
  // or ±1 for the two directions a knob can point. Depth is measured off the
  // SHORT side of a piece so knobs stay the same size on oblong pieces.
  function edgeSegs(ax, ay, bx, by, sign, depth) {
    const dx = bx - ax, dy = by - ay;
    if (!sign) return [[ax + dx / 3, ay + dy / 3, ax + (dx * 2) / 3, ay + (dy * 2) / 3, bx, by]];
    const len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len;   // along the edge
    const nx = -uy, ny = ux;              // perpendicular to it
    const d = sign * depth;
    const at = (u, v) => [ax + ux * u * len + nx * v * d, ay + uy * u * len + ny * v * d];
    return KNOB.map((k) => {
      const c1 = at(k[0], k[1]), c2 = at(k[2], k[3]), p = at(k[4], k[5]);
      return [c1[0], c1[1], c2[0], c2[1], p[0], p[1]];
    });
  }

  // Walk the same curve the other way: a cubic reversed is its control points
  // swapped, ending at the previous segment's endpoint.
  function revSegs(segs, ax, ay) {
    const out = [];
    for (let i = segs.length - 1; i >= 0; i--) {
      const s = segs[i], prev = i > 0 ? segs[i - 1] : null;
      out.push([s[2], s[3], s[0], s[1], prev ? prev[4] : ax, prev ? prev[5] : ay]);
    }
    return out;
  }

  const r2 = (n) => Math.round(n * 100) / 100;
  const draw = (segs) => segs.map((s) => `C${r2(s[0])} ${r2(s[1])} ${r2(s[2])} ${r2(s[3])} ${r2(s[4])} ${r2(s[5])}`).join("");

  // The outline of piece (c,r) in ASSEMBLED coordinates — i.e. where it sits
  // when the puzzle is finished. Loose pieces are the same path translated,
  // which is why the image window inside a piece always shows the right crop:
  // the whole group moves, picture and all.
  function piecePath(c, r, edges, depth, geo) {
    const x0 = geo.x + c * geo.pw, y0 = geo.y + r * geo.ph;
    const x1 = x0 + geo.pw, y1 = y0 + geo.ph;
    const top = edgeSegs(x0, y0, x1, y0, edges.h[r][c], depth);
    const right = edgeSegs(x1, y0, x1, y1, edges.v[r][c + 1], depth);
    const bottom = edgeSegs(x0, y1, x1, y1, edges.h[r + 1][c], depth);
    const left = edgeSegs(x0, y0, x0, y1, edges.v[r][c], depth);
    return `M${r2(x0)} ${r2(y0)}` + draw(top) + draw(right) +
      draw(revSegs(bottom, x0, y1)) + draw(revSegs(left, x0, y0)) + "Z";
  }

  /* =========================================================================
     Building the table
     ========================================================================= */
  function buildScene(init) {
    board = init.board;
    cols = init.puzzle.cols;
    rows = init.puzzle.rows;
    pw = board.w / cols;
    ph = board.h / rows;
    total = init.pieces.length;
    placedCount = init.placedCount;
    pieces = init.pieces.map((p, i) => ({ x: p.x, y: p.y, r: p.r || 0, placed: p.placed, g: Number.isInteger(p.g) ? p.g : i }));
    nodes = [];
    holders = new Map();
    drag = null;

    boardLayer.textContent = "";
    placedLayer.textContent = "";
    looseLayer.textContent = "";
    // Keep the two shadow filters; drop the clip paths from the last puzzle.
    Array.from(defs.querySelectorAll("clipPath, image")).forEach((n) => n.remove());

    // The picture, defined once and reused by every piece through <use>, so a
    // 30-piece puzzle still only loads one image.
    const img = el("image", {
      id: "puzImg", x: board.x, y: board.y, width: board.w, height: board.h,
      preserveAspectRatio: "none",
    });
    img.setAttribute("href", init.puzzle.image);
    img.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", init.puzzle.image);
    defs.appendChild(img);

    // Where the picture goes: an empty slot with a faint grid, like the lid
    // outline people lay out first.
    boardLayer.appendChild(el("rect", {
      class: "board-slot", x: board.x, y: board.y, width: board.w, height: board.h, rx: 4,
    }));
    for (let c = 1; c < cols; c++) {
      boardLayer.appendChild(el("line", {
        class: "board-grid", x1: board.x + c * pw, y1: board.y, x2: board.x + c * pw, y2: board.y + board.h,
      }));
    }
    for (let r = 1; r < rows; r++) {
      boardLayer.appendChild(el("line", {
        class: "board-grid", x1: board.x, y1: board.y + r * ph, x2: board.x + board.w, y2: board.y + r * ph,
      }));
    }

    const depth = 0.21 * Math.min(pw, ph);
    for (let i = 0; i < total; i++) {
      const c = i % cols, r = (i / cols) | 0;
      const d = piecePath(c, r, init.edges, depth, { x: board.x, y: board.y, pw, ph });

      const clip = el("clipPath", { id: `pc-${i}`, clipPathUnits: "userSpaceOnUse" });
      clip.appendChild(el("path", { d }));
      defs.appendChild(clip);

      const g = el("g", { class: "piece" });
      g.dataset.i = String(i);

      const window_ = el("g", { "clip-path": `url(#pc-${i})` });
      const use = el("use");
      use.setAttribute("href", "#puzImg");
      use.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", "#puzImg");
      window_.appendChild(use);
      // Bevel: a fat light stroke drawn INSIDE the clip, so only its inner
      // half survives — the piece looks cut rather than pasted.
      window_.appendChild(el("path", { class: "pc-bevel", d }));
      g.appendChild(window_);

      g.appendChild(el("path", { class: "pc-edge", d }));
      const hold = el("path", { class: "pc-hold", d, stroke: "none" });
      g.appendChild(hold);
      g.appendChild(el("path", { class: "pc-hit", d }));

      // A piece turns about its own centre (in the finished picture's
      // coordinates; the translate in applyPiece carries it to where it lies).
      const home = homeOf(i);
      g.style.transformOrigin = `${r2(home.x + pw / 2)}px ${r2(home.y + ph / 2)}px`;
      nodes[i] = { g, hold, d, rot: pieces[i].r };
      applyPiece(i, true);
    }

    for (const id in init.held) holders.set(Number(id), init.held[id]);
    holders.forEach((by, i) => paintHold(i, by));

    beltOrder = beltShuffle(init.puzzle.id);
    beltTrack.textContent = "";      // rebuilt: pieces may have turned or changed puzzle
    refreshBelt();
    soldOutNow = !!init.soldOut;
    titleEl.textContent = soldOutNow ? "The Table" : `“${init.puzzle.title}”`;
    renderShelf(init.shelf || []);
    // Out of new puzzles: keep the table covered with a note instead.
    veilText.textContent = init.soldOut ? "ran out, come back soon when new puzzles are in" : "";
    veil.classList.toggle("sold-out", !!init.soldOut);
    veil.classList.toggle("gone", !init.soldOut);
    beltEl.style.display = soldOutNow ? "none" : "";
    document.getElementById("shuffleBtn").style.display = soldOutNow ? "none" : "";
    showHard(init.hard);
    paintRunning();
    if (DEV_SOLVE && !devSolveDone) { devSolveDone = true; setTimeout(() => window.solve(), 700); }
  }

  // Put a piece where the server says it is, in the layer it belongs to.
  function applyPiece(i, insert) {
    const p = pieces[i], n = nodes[i];
    if (!p || !n) return;
    const home = homeOf(i);
    // n.rot keeps counting past 360 so a turn from 270 to 0 animates as one
    // more quarter turn, not three back.
    const want = p.r || 0, delta = ((want - (n.rot % 360)) % 360 + 540) % 360 - 180;
    n.rot += delta;
    n.g.style.transform = `translate(${r2(p.x - home.x)}px, ${r2(p.y - home.y)}px)` +
      (n.rot ? ` rotate(${n.rot}deg)` : "");
    const layer = p.placed ? placedLayer : looseLayer;
    n.g.classList.toggle("placed", p.placed);
    if (insert || n.g.parentNode !== layer) layer.appendChild(n.g);
  }

  function homeOf(i) {
    return { x: board.x + (i % cols) * pw, y: board.y + ((i / cols) | 0) * ph };
  }

  // Every piece joined to piece i (itself included). Joined pieces always sit
  // as they do in the finished picture, so one spot places them all.
  function membersOf(i) {
    const g = pieces[i].g, out = [];
    for (let k = 0; k < pieces.length; k++) if (pieces[k].g === g) out.push(k);
    return out;
  }
  // A quarter-turned offset - MUST match turn() in server.js. Joined pieces
  // keep the finished picture's layout, turned by the group's angle.
  function turn(dx, dy, r) {
    switch (r) {
      case 90: return { x: -dy, y: dx };
      case 180: return { x: -dx, y: -dy };
      case 270: return { x: dy, y: -dx };
      default: return { x: dx, y: dy };
    }
  }
  function moveGroup(members, i, x, y) {
    const hi = homeOf(i), r = pieces[i].r || 0;
    for (const k of members) {
      const hk = homeOf(k), o = turn(hk.x - hi.x, hk.y - hi.y, r);
      pieces[k].x = x + o.x;
      pieces[k].y = y + o.y;
      applyPiece(k);
    }
  }
  const inDrag = (k) => drag && drag.members.includes(k);

  // Holding a piece holds everything joined to it.
  function paintHold(i, by) {
    if (!pieces[i]) return;
    for (const k of membersOf(i)) paintHoldOne(k, by);
  }
  function paintHoldOne(i, by) {
    const n = nodes[i];
    if (!n) return;
    if (by == null) {
      n.g.classList.remove("held");
      n.hold.setAttribute("stroke", "none");
      return;
    }
    const peer = peers.get(by);
    n.hold.setAttribute("stroke", by === myId ? myColor : (peer ? peer.color : "#ffffff"));
    // Your own piece stays grabbable (you're the one holding it); everyone
    // else's is locked out until they let go.
    n.g.classList.toggle("held", by !== myId);
    if (by === myId) n.g.classList.add("dragging");
    looseLayer.appendChild(n.g); // whoever picks it up brings it to the top
  }

  /* =========================================================================
     Hands: dragging a piece
     ========================================================================= */
  function stageXY(e) {
    const rect = svg.getBoundingClientRect();
    const scale = rect.width / STAGE_W;
    return { x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale };
  }

  let lastCursorSend = 0, lastMoveSend = 0;

  svg.addEventListener("pointerdown", (e) => {
    if (e.button != null && e.button !== 0) return;
    unlockSound();
    const hit = e.target.closest ? e.target.closest(".piece") : null;
    if (!hit || !board) return;
    const i = Number(hit.dataset.i);
    const p = pieces[i];
    if (!p || p.placed) return;
    if (holders.has(i) && holders.get(i) !== myId) return; // in someone else's hands
    const at = stageXY(e);
    const members = membersOf(i);
    drag = {
      i, offX: at.x - p.x, offY: at.y - p.y, members,
      from: members.map((k) => [k, pieces[k].x, pieces[k].y]),
      // for telling a tap (turn it, in hard mode) from a drag
      sx: e.clientX, sy: e.clientY, t0: performance.now(), moved: false,
    };
    for (const k of members) {
      nodes[k].g.classList.add("dragging");
      looseLayer.appendChild(nodes[k].g);
    }
    send({ t: "grab", p: i });
    try { svg.setPointerCapture(e.pointerId); } catch { /* not captureable */ }
    e.preventDefault();
  });

  window.addEventListener("pointermove", (e) => {
    if (!board) return;
    const at = stageXY(e);
    const now = performance.now();
    const onStage = at.x >= 0 && at.y >= 0 && at.x <= STAGE_W && at.y <= STAGE_H;
    if (onStage && e.target && e.target.closest && e.target.closest("#stage")) {
      myAt = at; myOnTable = true;
      if (myBubbleG) myBubbleG.style.transform = `translate(${at.x}px, ${at.y}px)`;
    }

    if (drag && drag.fly) {
      // mid-flight off the belt: just move where it's heading (flyStep)
      drag.fly.tx = at.x - drag.offX; drag.fly.ty = at.y - drag.offY;
    } else if (drag) {
      const p = pieces[drag.i];
      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > TAP_SLOP) drag.moved = true;
      if (!drag.moved && hard.on && !drag.fromBelt) return; // might still be a tap: don't nudge it
      moveGroup(drag.members, drag.i, at.x - drag.offX, at.y - drag.offY);
      moveGhost(e);
      if (now - lastMoveSend > 30) {
        lastMoveSend = now;
        send({ t: "move", x: Math.round(p.x), y: Math.round(p.y) });
      }
    }
    if (now - lastCursorSend > 40) {
      lastCursorSend = now;
      send({ t: "cursor", x: Math.round(at.x), y: Math.round(at.y) });
    }
  });

  const TAP_SLOP = 7, TAP_MS = 450;
  function endDrag(e) {
    if (!drag) return;
    const i = drag.i, p = pieces[i];
    const tap = hard.on && !drag.fromBelt && !drag.moved && performance.now() - drag.t0 < TAP_MS;
    // let go mid-flight: it lands where it was heading
    if (drag.fly) { p.x = drag.fly.tx; p.y = drag.fly.ty; applyPiece(i); drag.fly = null; }
    for (const k of drag.members) nodes[k].g.classList.remove("dragging");
    // Let go over the belt: changed your mind - it goes back where it was.
    if (e && overBelt(e)) {
      for (const [k, x, y] of drag.from) { pieces[k].x = x; pieces[k].y = y; applyPiece(k); }
    }
    dropGhost();
    drag = null;
    refreshBelt();
    send({ t: "drop", x: Math.round(p.x), y: Math.round(p.y) });
    if (tap) send({ t: "rotate", p: i });
    if (e) { try { svg.releasePointerCapture(e.pointerId); } catch { /* fine */ } }
  }
  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);

  // Park your cursor off the table when you leave it, so your arrow doesn't
  // sit frozen mid-board for everyone else.
  svg.addEventListener("pointerleave", () => {
    myOnTable = false;
    if (!myThinking) send({ t: "cursor", x: -150, y: -150 });
  });

  /* =========================================================================
     Quick thoughts — type a line and it floats over your cursor for a few
     seconds, for everyone. Relayed by the server, never kept.
     ========================================================================= */
  const thoughtForm = document.getElementById("thoughtForm");
  const thoughtInput = document.getElementById("thoughtInput");
  let myAt = null, myOnTable = false, myThinking = 0, myBubbleG = null;

  const thoughtMs = (text) => Math.min(6500, 2600 + text.length * 60);

  // A bubble just above-right of a cursor's tip, inside that cursor's <g> so
  // it rides along as the cursor moves.
  function showBubble(host, text, color) {
    const old = host.querySelector(".thought");
    if (old) old.remove();
    const g = el("g", { class: "thought" });
    const pop = el("g", { class: "thought-pop" });
    const box = el("rect", { class: "thought-bg", rx: 20, height: 54 });
    const tail = el("path", { class: "thought-bg", d: "M16 -14 L4 -2 L30 -14 Z" });
    const t = el("text", { class: "thought-text", x: 21 });
    t.textContent = text;
    pop.appendChild(tail); pop.appendChild(box); pop.appendChild(t);
    g.appendChild(pop);
    host.appendChild(g);
    const w = Math.max(44, (t.getComputedTextLength ? t.getComputedTextLength() : text.length * 13) + 42);
    box.setAttribute("x", 0); box.setAttribute("y", -66); box.setAttribute("width", w);
    t.setAttribute("y", -38);
    box.style.stroke = tail.style.stroke = color;
    clearTimeout(host._thoughtTimer);
    host._thoughtTimer = setTimeout(() => {
      g.classList.add("fading");
      setTimeout(() => g.remove(), 260);
    }, thoughtMs(text));
  }

  function myBubbleHost() {
    if (!myBubbleG) myBubbleG = el("g", { class: "cursor me" });
    if (!myBubbleG.isConnected) cursorLayer.appendChild(myBubbleG);
    const at = myAt || { x: STAGE_W / 2, y: STAGE_H / 2 };
    myBubbleG.style.transform = `translate(${at.x}px, ${at.y}px)`;
    return myBubbleG;
  }

  thoughtForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = thoughtInput.value.replace(/\s+/g, " ").trim().slice(0, 80);
    thoughtInput.value = "";
    thoughtInput.blur();
    if (!text) return;
    // Typed it down here with the mouse off the table? Your arrow pops back to
    // where it last was for the length of the bubble, so there's something to
    // hang it on.
    const at = myAt || { x: STAGE_W / 2, y: STAGE_H / 2 };
    if (!myOnTable) send({ t: "cursor", x: Math.round(at.x), y: Math.round(at.y) });
    send({ t: "thought", text });
    showBubble(myBubbleHost(), text, myColor);
    const mine = ++myThinking;
    setTimeout(() => {
      if (myThinking !== mine) return;
      myThinking = 0;
      if (!myOnTable) send({ t: "cursor", x: -150, y: -150 });
    }, thoughtMs(text) + 300);
  });
  thoughtInput.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { thoughtInput.value = ""; thoughtInput.blur(); }
    e.stopPropagation();
  });
  // There's nothing else to type on the table, so the box is always
  // listening: start typing anywhere and the letters land in it. Enter on its
  // own just opens it.
  document.addEventListener("keydown", (e) => {
    const printable = e.key.length === 1;
    if (!printable && e.key !== "Enter") return;
    if (e.metaKey || e.ctrlKey || e.isComposing) return;
    const a = document.activeElement;
    if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.tagName === "SELECT" || a.isContentEditable)) return;
    if (a && a.tagName === "BUTTON" && (e.key === "Enter" || e.key === " ")) return;
    if (!boxView.hidden) return;
    e.preventDefault();
    thoughtInput.focus({ preventScroll: true });
    if (printable && thoughtInput.value.length < 80) {
      thoughtInput.value += e.key;
      thoughtInput.setSelectionRange(thoughtInput.value.length, thoughtInput.value.length);
    }
  });

  /* =========================================================================
     The conveyor belt

     A second way to reach the pieces: every loose piece that isn't joined to
     anything sits on a belt under the table (scroll it to see more), while the table keeps its
     scatter exactly as it was. Same pieces, not copies - hover one on the
     belt and it lights up where it lies; pick it up off the belt and that
     piece leaves its spot for your hand. Placed and joined pieces drop off,
     so the belt thins out as the puzzle comes together. It folds away.
     ========================================================================= */
  const beltEl = document.getElementById("belt");
  const beltWindow = document.getElementById("beltWindow");
  const beltTrack = document.getElementById("beltTrack");
  const beltCount = document.getElementById("beltCount");
  const beltFold = document.getElementById("beltFold");
  let beltFolded = store("kmufti-puzzle-belt-fold", "") === "1";
  let beltOrder = [];          // the order pieces ride in: shuffled, never the grid
  let beltOffset = 0;          // px scrolled
  const beltOn = () => !beltFolded;

  function showFold() {
    document.body.classList.toggle("belt-folded", beltFolded);
    beltFold.title = beltFolded ? "show the belt" : "hide the belt";
    beltFold.setAttribute("aria-label", beltFold.title);
    beltFold.setAttribute("aria-expanded", String(!beltFolded));
  }
  beltFold.addEventListener("click", () => {
    beltFolded = !beltFolded;
    remember("kmufti-puzzle-belt-fold", beltFolded ? "1" : "");
    showFold();
    refreshBelt();
  });
  showFold();

  // A fixed shuffle per puzzle, so the belt order is the same for everyone
  // and never gives away where a piece goes.
  function beltShuffle(seed) {
    let h = 2166136261 >>> 0;
    for (const ch of String(seed)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    const rnd = () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; };
    const order = pieces.map((_, i) => i);
    for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; }
    return order;
  }

  // One belt item: the piece, cut out, drawn from the same clip and picture
  // as on the table.
  function beltPiece(i) {
    const home = homeOf(i), m = 0.24 * Math.min(pw, ph);
    const r = pieces[i].r || 0, side = r % 180 !== 0;   // on its side: tall, not wide
    const w = (side ? ph : pw) + 2 * m, h = (side ? pw : ph) + 2 * m;
    const cx = home.x + pw / 2, cy = home.y + ph / 2;
    const vb = `${r2(cx - w / 2)} ${r2(cy - h / 2)} ${r2(w)} ${r2(h)}`;
    const item = document.createElementNS(SVGNS, "svg");
    item.setAttribute("viewBox", vb);
    item.setAttribute("class", "belt-piece");
    item.dataset.i = String(i);
    item.dataset.r = String(r);
    item.style.width = (BELT_H * w / h).toFixed(1) + "px";
    const body = el("g", r ? { transform: `rotate(${r} ${r2(cx)} ${r2(cy)})` } : {});
    const win = el("g", { "clip-path": `url(#pc-${i})` });
    const use = el("use");
    use.setAttribute("href", "#puzImg");
    use.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", "#puzImg");
    win.appendChild(use);
    body.appendChild(win);
    body.appendChild(el("path", { class: "pc-edge", d: nodes[i].d }));
    item.appendChild(body);
    return item;
  }
  const BELT_H = 78;

  let beltPending = false;
  function refreshBelt() {
    if (beltPending) return;
    beltPending = true;
    requestAnimationFrame(() => { beltPending = false; buildBelt(); });
  }
  function buildBelt() {
    if (!board) { beltTrack.textContent = ""; beltCount.textContent = ""; return; }
    // folded: leave the pieces where they are so they can fade out (and back
    // in when it opens)
    if (!beltOn()) return;
    const want = beltOrder.filter((i) => pieces[i] && !pieces[i].placed && membersOf(i).length === 1 &&
      !holders.has(i) && !inDrag(i));
    // keep the items already riding where they are; add and drop the rest
    const have = new Map([...beltTrack.children].map((c) => [Number(c.dataset.i), c]));
    const wantSet = new Set(want);
    for (const [i, c] of have) {
      if (!wantSet.has(i) || Number(c.dataset.r || 0) !== (pieces[i].r || 0)) { c.remove(); have.delete(i); }
    }
    for (const i of want) if (!have.has(i)) beltTrack.appendChild(beltPiece(i));
    beltCount.textContent = want.length ? `${want.length} loose` : "nothing loose";
    beltEl.classList.toggle("empty", !want.length);
    slideBelt(0);                         // settle it: centred if it all fits
  }

  // The belt stays still until you scroll it with a wheel or trackpad.
  // Items loop round: whoever leaves on the left comes back in on the right.
  function slideBelt(dx) {
    const fits = beltTrack.scrollWidth <= beltWindow.clientWidth;
    beltTrack.classList.toggle("fits", fits);
    if (fits) { beltOffset = 0; beltTrack.style.transform = ""; return; }
    beltOffset += dx;
    const gap = 14;
    let first = beltTrack.firstElementChild;
    while (first && beltOffset > first.getBoundingClientRect().width + gap) {
      beltOffset -= first.getBoundingClientRect().width + gap;
      beltTrack.appendChild(first);
      first = beltTrack.firstElementChild;
    }
    while (beltOffset < 0 && beltTrack.lastElementChild) {
      const last = beltTrack.lastElementChild;
      beltTrack.insertBefore(last, beltTrack.firstElementChild);
      beltOffset += last.getBoundingClientRect().width + gap;
    }
    beltTrack.style.transform = `translateX(${-beltOffset.toFixed(1)}px)`;
    beltEl.style.setProperty("--tread", `${-beltOffset.toFixed(1)}px`);
  }
  window.addEventListener("resize", () => slideBelt(0));
  beltWindow.addEventListener("wheel", (e) => {
    e.preventDefault();
    slideBelt(Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY);
  }, { passive: false });

  function overBelt(e) {
    const r = beltEl.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  }

  // Pick a piece up off the belt: that piece leaves its spot on the table
  // and follows your hand.
  // Over the belt it's shown as a floating copy (the table can't draw past
  // its own edge); over the table it's the real piece.
  beltTrack.addEventListener("pointerdown", (e) => {
    if (e.button != null && e.button !== 0) return;
    unlockSound();
    const item = e.target.closest ? e.target.closest(".belt-piece") : null;
    if (!item || !board || drag) return;
    const i = Number(item.dataset.i), p = pieces[i];
    if (!p || p.placed || (holders.has(i) && holders.get(i) !== myId)) return;
    const at = stageXY(e);
    beacon(null);
    drag = { i, offX: pw / 2, offY: ph / 2, members: [i], from: [[i, p.x, p.y]], fromBelt: true };
    // Mark it as dragging first: that switches off the table's 70ms
    // smoothing, which would otherwise drag it over on its own schedule.
    const g = nodes[i].g;
    g.classList.add("dragging");
    looseLayer.appendChild(g);
    drag.ghost = item.cloneNode(true);
    drag.ghost.classList.add("belt-ghost");
    document.body.appendChild(drag.ghost);
    // Then it lifts from where it lies and flies to your hand (FLY_MS),
    // still chasing the cursor while it travels so it never trails behind.
    drag.fly = { x0: p.x, y0: p.y, tx: at.x - pw / 2, ty: at.y - ph / 2, t0: performance.now() };
    flyStep();
    item.remove();
    refreshBelt();
    send({ t: "grab", p: i });
    e.preventDefault();
  });

  // The flight from the table to your hand: a quick ease-out (0.18s), so it
  // leaves fast and settles gently into your hand. The copy over the belt
  // flies with it.
  const FLY_MS = 180;
  function flyStep() {
    if (!drag || !drag.fly) return;
    const f = drag.fly, p = pieces[drag.i];
    const t = FLY_MS ? Math.min(1, (performance.now() - f.t0) / FLY_MS) : 1;
    const k = 1 - (1 - t) ** 3;
    p.x = f.x0 + (f.tx - f.x0) * k;
    p.y = f.y0 + (f.ty - f.y0) * k;
    applyPiece(drag.i);
    // the copy shows only where the table can't draw: below its edge
    const r = svg.getBoundingClientRect(), sc = r.width / STAGE_W;
    const sx = r.left + (p.x + pw / 2) * sc, sy = r.top + (p.y + ph / 2) * sc;
    const inside = sx >= r.left && sx <= r.right && sy >= r.top && sy <= r.bottom;
    drag.ghost.style.display = inside ? "none" : "block";
    drag.ghost.style.transform = `translate(${sx}px, ${sy}px) translate(-50%, -50%)`;
    const now = performance.now();
    if (now - lastMoveSend > 30 || t === 1) { lastMoveSend = now; send({ t: "move", x: Math.round(p.x), y: Math.round(p.y) }); }
    if (t < 1) requestAnimationFrame(flyStep);
    else drag.fly = null;
  }


  // Hover a piece on the belt and the same piece lights up on the table,
  // lifted to the top of the pile so a buried one shows too.
  let beaconOn = null;
  function beacon(i) {
    if (beaconOn != null && nodes[beaconOn]) nodes[beaconOn].g.classList.remove("beacon");
    beaconOn = i;
    if (i != null && nodes[i]) { nodes[i].g.classList.add("beacon"); looseLayer.appendChild(nodes[i].g); }
  }
  beltTrack.addEventListener("pointerover", (e) => {
    const item = e.target.closest ? e.target.closest(".belt-piece") : null;
    if (!drag) beacon(item ? Number(item.dataset.i) : null);
  });
  beltWindow.addEventListener("pointerleave", () => beacon(null));

  function moveGhost(e) {
    if (!drag || !drag.ghost) return;
    const r = svg.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    drag.ghost.style.display = inside ? "none" : "block";
    drag.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
  }
  function dropGhost() {
    if (drag && drag.ghost) { drag.ghost.remove(); drag.ghost = null; }
  }

  /* =========================================================================
     Other people
     ========================================================================= */
  function addPeer(p) {
    if (p.id === myId) return;
    let entry = peers.get(p.id);
    if (!entry) {
      const g = el("g", { class: "cursor" });
      const arrow = el("path", {
        class: "cursor-arrow",
        d: "M0 0 L0 34 L9 26 L15 40 L22 37 L16 24 L27 24 Z",
      });
      const tag = el("rect", { class: "cursor-tag", x: 20, y: 30, height: 26, width: 10 });
      const name = el("text", { class: "cursor-name", x: 27, y: 43 });
      // cursor tag: a little "it!" heart that sits on whoever's it
      const it = el("g", { class: "it-badge" });
      const heart = el("path", { class: "it-heart", d: "M0 6 C-12 -6 -24 4 -12 16 L0 26 L12 16 C24 4 12 -6 0 6 Z" });
      const itTxt = el("text", { class: "it-text", x: 0, y: 15 });
      itTxt.textContent = "it!";
      it.appendChild(heart); it.appendChild(itTxt);
      g.appendChild(arrow); g.appendChild(tag); g.appendChild(name); g.appendChild(it);
      cursorLayer.appendChild(g);
      entry = { el: g, arrow, tag, name, x: p.x, y: p.y };
      peers.set(p.id, entry);
    }
    entry.name_ = p.name;
    entry.color = p.color;
    entry.arrow.setAttribute("fill", p.color);
    entry.tag.setAttribute("fill", p.color);
    entry.name.textContent = p.name;
    entry.tag.setAttribute("width", Math.max(24, p.name.length * 11.5 + 14));
    entry.el.style.transform = `translate(${p.x}px, ${p.y}px)`;
    entry.el.classList.toggle("is-it", p.id === itId);
    renderPresence();
  }

  function dropPeer(id) {
    const p = peers.get(id);
    if (!p) return;
    p.el.remove();
    peers.delete(id);
    renderPresence();
  }

  /* Cursor tag — the server decides who's it; we just draw the heart. */
  let itId = null;
  const myItBadge = document.getElementById("myIt");
  const tagNote = document.getElementById("tagNote");
  let tagNoteTimer = 0;
  function setIt(id, by) {
    itId = id;
    peers.forEach((p, pid) => p.el.classList.toggle("is-it", pid === id));
    myItBadge.hidden = id !== myId;
    if (!by) return;
    const who = (pid) => pid === myId ? "you" : (peers.get(pid) ? peers.get(pid).name_ : "someone");
    const msg = id === myId ? `${who(by)} tagged you — you're it!`
      : by === myId ? `you tagged ${who(id)}!`
      : `${who(by)} tagged ${who(id)}`;
    tagNote.textContent = msg;
    tagNote.classList.remove("show"); void tagNote.offsetWidth; tagNote.classList.add("show");
    clearTimeout(tagNoteTimer);
    tagNoteTimer = setTimeout(() => tagNote.classList.remove("show"), 2200);
    const p = peers.get(id);
    if (p) { p.el.classList.remove("tagged"); void p.el.getBoundingClientRect(); p.el.classList.add("tagged"); }
  }
  window.addEventListener("pointermove", (e) => {
    if (myItBadge.hidden) return;
    myItBadge.style.transform = `translate(${e.clientX + 14}px, ${e.clientY - 30}px)`;
  });

  function renderPresence() {
    const n = peers.size + 1;
    presenceEl.textContent = n === 1 ? "just you at the table" : `${n} at the table`;
  }

  /* =========================================================================
     The shelf — every puzzle this table has finished

     Archived puzzles do NOT store the cut they were solved with; that would be
     hundreds of bytes per entry to record something nobody can tell apart. We
     re-derive a cut from a seed built out of the entry's own id and finish
     time, so a given shelf entry looks the same every time anyone opens it —
     just not identical to the tabs those particular hands pushed together.
     ========================================================================= */
  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Same shape the server builds: 0 on the border, ±1 everywhere inside.
  function seededEdges(cols, rows, seed) {
    const rnd = mulberry32(seed);
    const h = [], v = [];
    for (let r = 0; r <= rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) row.push(r === 0 || r === rows ? 0 : (rnd() < 0.5 ? -1 : 1));
      h.push(row);
    }
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c <= cols; c++) row.push(c === 0 || c === cols ? 0 : (rnd() < 0.5 ? -1 : 1));
      v.push(row);
    }
    return { h, v };
  }

  let shelfList = [];

  function boxGeo(e) {
    const w = e.boardW || 840, h = e.boardH || 560;
    return { x: 0, y: 0, w, h, pw: w / e.cols, ph: h / e.rows };
  }
  function entryEdges(e) {
    return seededEdges(e.cols, e.rows, hashSeed(`${e.id}:${e.finishedAt}`));
  }
  function puzzleImage(e, geo, id) {
    const img = el("image", { x: 0, y: 0, width: geo.w, height: geo.h, preserveAspectRatio: "none" });
    if (id) img.setAttribute("id", id);
    img.setAttribute("href", e.image);
    img.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", e.image);
    return img;
  }

  // On the shelf a finished puzzle is just the picture with its seams — no
  // card, no caption. Nothing moves, so nothing needs clipping.
  function shelfThumb(e) {
    const geo = boxGeo(e), edges = entryEdges(e);
    const depth = 0.21 * Math.min(geo.pw, geo.ph);
    const svg = el("svg", { viewBox: `0 0 ${geo.w} ${geo.h}`, width: geo.w, height: geo.h });
    svg.appendChild(puzzleImage(e, geo));
    for (let i = 0; i < e.cols * e.rows; i++) {
      svg.appendChild(el("path", { class: "seam", d: piecePath(i % e.cols, (i / e.cols) | 0, edges, depth, geo) }));
    }
    return svg;
  }

  // Wide enough that the seams still read at the narrowest a column gets.
  const COL_TARGET = 300;
  function shelfCols() {
    const w = shelfEl.clientWidth || window.innerWidth;
    return Math.max(1, Math.min(6, Math.round(w / COL_TARGET)));
  }

  let shelfCount = 0;

  function renderShelf(list) {
    shelfList = list;
    shelfEl.textContent = "";
    if (!list.length) {
      shelfCount = 0;
      const p = document.createElement("p");
      p.className = "shelf-empty";
      p.textContent = "nothing finished yet";
      shelfEl.appendChild(p);
      return;
    }
    // Oldest first, each one going to whichever column is shortest so far,
    // and every column stacking upward (column-reverse). Packing in that
    // order is what keeps the wall still: a new puzzle only ever lands on
    // top of a column, so puzzle number 30 sits where it has always sat.
    const cols = shelfCols();
    shelfCount = cols;
    const colEls = [];
    for (let c = 0; c < cols; c++) {
      const d = document.createElement("div");
      d.className = "shelf-col";
      colEls.push(d);
      shelfEl.appendChild(d);
    }
    // Column heights in units of column width - the pictures all render at
    // the same width, so their aspect ratios are all the comparison needs.
    const fill = new Array(cols).fill(0);
    const oldestFirst = list.slice().reverse();
    oldestFirst.forEach((e) => {
      let c = 0;
      for (let j = 1; j < cols; j++) if (fill[j] < fill[c]) c = j;
      fill[c] += (e.boardH || 560) / (e.boardW || 840) + 0.1;
      const b = document.createElement("button");
      b.className = "box";
      b.title = e.title;
      b.appendChild(shelfThumb(e));
      b.addEventListener("click", () => openBox(e));
      colEls[c].appendChild(b);
    });
  }

  // Only when the number of columns actually changes - a few pixels of width
  // should not reshuffle the wall. Watching the shelf itself rather than the
  // window also covers the case where it is measured before the first layout
  // has settled and comes back as a single column.
  if (window.ResizeObserver) {
    new ResizeObserver(() => {
      if (shelfList.length && shelfCols() !== shelfCount) renderShelf(shelfList);
    }).observe(shelfEl);
  } else {
    window.addEventListener("resize", () => {
      if (shelfList.length && shelfCols() !== shelfCount) renderShelf(shelfList);
    });
  }

  /* ---------- One puzzle, zoomed, with who solved it and a replay -------- */
  let boxPieces = [];   // the clipped piece groups in the zoom view
  let replayTimer = null;

  // Where the open puzzle sits on the shelf, so the arrows know what's either
  // side of it. -1 when nothing is open.
  let boxIndex = -1;

  function stepBox(delta) {
    if (boxIndex < 0) return;
    const i = boxIndex + delta;
    if (i < 0 || i >= shelfList.length) return;
    openBox(shelfList[i]);
  }

  function openBox(e) {
    stopReplay();
    boxIndex = shelfList.indexOf(e);
    // The list runs newest first, but the arrows follow the wall: left goes
    // back through the older puzzles, right comes forward to the newer ones.
    boxPrev.disabled = boxIndex < 0 || boxIndex >= shelfList.length - 1;
    boxNext.disabled = boxIndex <= 0;
    const geo = boxGeo(e), edges = entryEdges(e);
    const depth = 0.21 * Math.min(geo.pw, geo.ph);

    boxStage.textContent = "";
    const svg = el("svg", { viewBox: `0 0 ${geo.w} ${geo.h}`, width: geo.w, height: geo.h });
    const defs = el("defs");
    defs.appendChild(puzzleImage(e, geo, "bx-img"));
    svg.appendChild(defs);
    svg.appendChild(el("rect", { class: "box-slot", x: 0, y: 0, width: geo.w, height: geo.h }));

    boxPieces = [];
    for (let i = 0; i < e.cols * e.rows; i++) {
      const d = piecePath(i % e.cols, (i / e.cols) | 0, edges, depth, geo);
      const clip = el("clipPath", { id: `bx-${i}`, clipPathUnits: "userSpaceOnUse" });
      clip.appendChild(el("path", { d }));
      defs.appendChild(clip);

      const g = el("g", { class: "rp-piece" });
      const win = el("g", { "clip-path": `url(#bx-${i})` });
      const use = el("use");
      use.setAttribute("href", "#bx-img");
      use.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", "#bx-img");
      win.appendChild(use);
      win.appendChild(el("path", { class: "seam-lit", d }));
      g.appendChild(win);
      g.appendChild(el("path", { class: "seam", d }));
      const flash = el("path", { class: "rp-flash", d });
      g.appendChild(flash);
      svg.appendChild(g);
      boxPieces[i] = { g, flash };
    }
    boxStage.appendChild(svg);

    boxInfo.textContent = "";

    // Left, against the picture's left edge: what it is.
    const left = document.createElement("div");
    left.className = "box-left";
    const h = document.createElement("h2");
    h.className = "box-title";
    h.textContent = `“${e.title}”`;
    const meta = document.createElement("p");
    meta.className = "box-meta";
    const when = new Date(e.finishedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }).toLowerCase();
    meta.append(`${e.pieces} pieces`, document.createElement("br"), `${fmtClock(e.ms)} · ${when}`);
    left.append(h, meta);

    // Right, against its right edge: who did it.
    const right = document.createElement("div");
    right.className = "box-right";
    if (e.lastBy && e.lastBy.name) {
      const last = document.createElement("p");
      last.className = "box-last";
      const b = document.createElement("b");
      b.textContent = e.lastBy.name;
      last.append("last piece: ", b);
      right.appendChild(last);
    }
    const crew = document.createElement("div");
    crew.className = "box-crew";
    for (const c of e.contributors || []) {
      const one = document.createElement("span");
      const nm = document.createElement("span");
      nm.className = "crew-name";
      nm.style.color = c.color;   // a contributor's colour is their name
      nm.textContent = c.name;
      const ct = document.createElement("span");
      ct.className = "crew-count";
      ct.textContent = c.count;
      one.append(nm, ct);
      crew.appendChild(one);
    }
    right.appendChild(crew);

    const mid = document.createElement("div");
    mid.className = "box-mid";
    const btn = document.createElement("button");
    btn.className = "replay-btn";
    btn.textContent = "replay";
    btn.addEventListener("click", () => runReplay(e, btn));
    mid.appendChild(btn);

    boxInfo.append(left, mid, right);
    boxView.hidden = false;
    requestAnimationFrame(fitFrame);
    window.addEventListener("resize", fitFrame);
  }

  function fitFrame() {
    boxFrame.style.width = "";
    const svg = boxStage.querySelector("svg");
    if (!svg) return;
    const w = svg.getBoundingClientRect().width;
    if (w) boxFrame.style.width = Math.round(w) + "px";
  }

  function closeBox() {
    stopReplay();
    boxIndex = -1;
    window.removeEventListener("resize", fitFrame);
    boxFrame.style.width = "";
    boxView.hidden = true;
    boxStage.textContent = "";
    boxInfo.textContent = "";
    boxPieces = [];
  }
  function stopReplay() {
    if (replayTimer) { clearTimeout(replayTimer); replayTimer = null; }
  }

  // The replay is not a recording — it's the order log, replayed. Each entry
  // is [pieceIndex, who, msSinceStart], so we know exactly which piece landed
  // when. We ignore the timestamps and space every piece evenly: most tables
  // sit untouched for hours between visits, and honouring the real gaps would
  // make almost every replay a long stall followed by a rush.
  async function runReplay(entry, btn) {
    stopReplay();
    btn.disabled = true;
    btn.textContent = "…";
    let order;
    try {
      const res = await fetch(`${API}/replay?at=${entry.finishedAt}`);
      order = (await res.json()).order;
    } catch { order = null; }
    if (!order || !order.length) {
      btn.textContent = "replay";
      btn.disabled = false;
      return;
    }

    const tint = new Map();
    for (const c of entry.contributors || []) tint.set(c.name, c.color);

    for (const p of boxPieces) if (p) p.g.classList.add("pending");
    btn.textContent = "replay";

    const step = Math.min(220, Math.max(70, 8000 / order.length));
    let k = 0;
    const next = () => {
      if (k >= order.length) {
        replayTimer = null;
        btn.disabled = false;
        return;
      }
      const [idx, who] = order[k++];
      const p = boxPieces[idx];
      if (p) {
        p.g.classList.remove("pending");
        p.g.classList.add("landing");
        setTimeout(() => p.g.classList.remove("landing"), 260);
        const colour = tint.get(who);
        if (colour) {
          p.flash.setAttribute("stroke", colour);
          p.flash.style.opacity = "1";
          setTimeout(() => { p.flash.style.opacity = "0"; }, 90);
        }
      }
      replayTimer = setTimeout(next, step);
    };
    next();
  }

  boxClose.addEventListener("click", closeBox);
  boxView.addEventListener("click", (e) => { if (e.target === boxView) closeBox(); });
  boxPrev.addEventListener("click", () => stepBox(1));
  boxNext.addEventListener("click", () => stepBox(-1));
  document.addEventListener("keydown", (e) => {
    if (boxView.hidden) return;
    if (e.key === "Escape") closeBox();
    // Left goes back towards the oldest, right forward towards the newest.
    else if (e.key === "ArrowLeft") stepBox(1);
    else if (e.key === "ArrowRight") stepBox(-1);
  });
  shelfJump.addEventListener("click", () => shelfArea.scrollIntoView({ behavior: "smooth", block: "start" }));

  // The server keeps its own gap between shuffles; greying the button out for
  // the same stretch just means you can see that rather than guess at it.
  shuffleBtn.addEventListener("click", () => {
    send({ t: "shuffle" });
    shuffleBtn.disabled = true;
    setTimeout(() => { shuffleBtn.disabled = false; }, 4000);
  });

  /* ---------- Hard mode: voted in (and out) by whoever's at the table ----- */
  // More than half the people here vote and it flips: on, every loose piece
  // is tipped out turned (tap to turn it back); off, they all stand upright.
  const hardBtn = document.getElementById("hardBtn");
  function showHard(s) {
    if (!s) return;
    const was = hard.on;
    hard = { on: !!s.on, voters: s.voters || [], of: s.of || 0 };
    const mine = hard.voters.includes(myId);
    const want = hard.on ? "easy mode" : "hard mode";
    hardBtn.textContent = hard.voters.length ? `${want} ${hard.voters.length}/${hard.of}` : want;
    hardBtn.classList.toggle("voted", mine);
    hardBtn.title = mine ? "you voted - click to take it back"
      : hard.on ? "vote to go back to upright pieces"
      : "vote for hard mode: pieces come turned, tap one to turn it";
    hardBtn.style.display = soldOutNow ? "none" : "";
    document.body.classList.toggle("hard-mode", hard.on);
    if (was !== hard.on) paintRunning();
  }
  hardBtn.addEventListener("click", () => {
    send({ t: "vote", want: !hard.voters.includes(myId) });
  });

  /* ---------- Your name (the colour stays whatever you were dealt) ------- */
  youName.value = myName;
  youIcon.setAttribute("fill", myColor);
  // typed is false when the die below filled the box, so a rolled name isn't
  // recorded as one you chose (you.js keeps that flag; analytics.js sends it).
  function commitName(typed = true) {
    const v = youName.value.trim().slice(0, 18) || myName;
    youName.value = v;
    if (v === myName) return;
    myName = You ? You.setName(v, typed) : v;
    if (!You) remember("kmufti-puzzle-name", myName);
    send({ t: "name", name: myName, color: myColor });
  }
  // Renamed somewhere else (the hub, or another tab): tell the table.
  You?.onChange(({ name }) => {
    if (name === myName) return;
    myName = name;
    if (document.activeElement !== youName) youName.value = myName;
    send({ t: "name", name: myName, color: myColor });
  });
  // Wrapped, not passed straight in: the listener's Event would land in
  // commitName's `typed` argument.
  youName.addEventListener("change", () => commitName());
  youName.addEventListener("blur", () => commitName());
  youName.addEventListener("keydown", (e) => { if (e.key === "Enter") youName.blur(); });
  // The die: a random name, everywhere at once (the onChange above tells the
  // table). It sits inside the name's <label>, so stop the click focusing it.
  const youRoll = document.getElementById("youRoll");
  youRoll?.addEventListener("click", (e) => {
    e.preventDefault();
    const fresh = () => You ? You.randomName() : pick(ADJECTIVES) + " " + pick(NOUNS);
    let n = fresh();
    for (let i = 0; i < 5 && n === myName; i++) n = fresh();
    youName.value = n;
    commitName(false);
    youRoll.classList.remove("rolling");
    void youRoll.offsetWidth;                  // restart the spin
    youRoll.classList.add("rolling");
  });

  /* ---------- How long it took, for the solved card ----------------------- */
  // Clock style, so a solve reads as a time and not a rounded-off label:
  // 0:07, 2:31, 1:04:22. Past a day the hours roll into a day count —
  // "2d 3:04:22" reads better than a bare 51:04:22.
  function fmtClock(ms) {
    const total = Math.max(0, Math.round(ms / 1000));
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const m = Math.floor((total % 3600) / 60);
    const sec = total % 60;
    const pad = (n) => String(n).padStart(2, "0");
    if (d) return `${d}d ${h}:${pad(m)}:${pad(sec)}`;
    return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
  }

  /* ---------- The running clock, under the title -------------------------- */
  // A table can stay up for days, so the header carries how long this one has
  // been going. It freezes the moment the puzzle is solved: after that the
  // number belongs to the finished picture, not to a clock still ticking.
  let tableStartedAt = null;
  let tableSolvedAt = 0;

  function paintRunning() {
    if (!tableStartedAt || soldOutNow) { runningEl.textContent = ""; return; }
    const end = tableSolvedAt || Date.now();
    const t = fmtClock(end - tableStartedAt);
    runningEl.textContent = (tableSolvedAt ? `solved in ${t}` : `${t} on the table`) +
      (hard.on && !tableSolvedAt ? " · hard mode, tap a piece to turn it" : "");
  }
  setInterval(paintRunning, 1000);

  /* =========================================================================
     The last piece
     ========================================================================= */
  function celebrate(entry, nextIn) {
    if (finaleEl) finaleEl.remove();
    placedLayer.classList.add("solved-lift");

    finaleEl = document.createElement("div");
    finaleEl.className = "finale";
    const h = document.createElement("h2");
    h.textContent = "solved";
    const took = document.createElement("p");
    took.className = "finale-time";
    took.textContent = fmtClock(entry.ms);
    const next = document.createElement("p");
    next.className = "finale-next";
    finaleEl.append(h, took, next);
    tableEl.appendChild(finaleEl);

    let left = Math.ceil((nextIn || 15000) / 1000);
    const tick = () => {
      next.textContent = left > 0 ? `a new one in ${left}…` : "clearing the table…";
      if (left-- > 0) setTimeout(tick, 1000);
    };
    tick();
  }

  function clearFinale() {
    if (finaleEl) { finaleEl.remove(); finaleEl = null; }
    placedLayer.classList.remove("solved-lift");
  }

  /* =========================================================================
     Sound — one clip: a piece going home.

     Decoded once into Web Audio buffers rather than played through <audio>
     elements, so a flurry of placements overlaps cleanly instead of each one
     cutting off the last. Browsers start the context suspended until the
     visitor interacts, so the first pointerdown resumes it.
     ========================================================================= */
  const SOUNDS = { click: "sounds/piece-click.wav" };
  let actx = null;
  const clips = {};

  (function loadSounds() {
    if (!soundOn) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      actx = new Ctx();
    } catch { actx = null; return; }
    for (const name of Object.keys(SOUNDS)) {
      fetch(SOUNDS[name])
        .then((r) => r.arrayBuffer())
        .then((b) => actx.decodeAudioData(b))
        .then((buf) => { clips[name] = buf; })
        .catch(() => { /* a missing clip just means silence */ });
    }
  })();

  function unlockSound() {
    if (actx && actx.state === "suspended") actx.resume().catch(() => {});
  }
  // Browsers keep the context suspended until the visitor interacts. Listen
  // page-wide, not just on the table, so clicking anything at all wakes it.
  document.addEventListener("pointerdown", unlockSound);
  document.addEventListener("keydown", unlockSound);

  function play(name, gain) {
    if (!soundOn || !actx || !clips[name] || actx.state !== "running") return;
    try {
      const src = actx.createBufferSource();
      src.buffer = clips[name];
      const amp = actx.createGain();
      amp.gain.value = gain == null ? 1 : gain;
      src.connect(amp).connect(actx.destination);
      src.start();
    } catch { /* sound is a nicety */ }
  }

  /* =========================================================================
     The socket
     ========================================================================= */
  function send(obj) {
    if (ws && ws.readyState === 1) {
      try { ws.send(JSON.stringify(obj)); } catch { /* closing */ }
    }
  }

  // Ask the server to place each loose piece, one at a time, the same way a
  // pair of hands would: grab, then drop it on its home. Re-runnable from the
  // console as solve(), and only defined on localhost.
  if (DEV_SOLVE) {
    window.solve = async function solve(delay = 55) {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      for (let pass = 0; pass < 3; pass++) {
        const todo = [];
        pieces.forEach((p, i) => { if (!p.placed && !holders.has(i)) todo.push(i); });
        if (!todo.length) return;
        for (const i of todo) {
          if (pieces[i].placed) continue;
          const home = homeOf(i);
          send({ t: "grab", p: i });
          await wait(20);
          send({ t: "drop", x: Math.round(home.x), y: Math.round(home.y) });
          await wait(delay);
        }
        await wait(250);
      }
    };
  }

  function connect() {
    try { ws = new WebSocket(WS_URL); } catch { return scheduleReconnect(); }
    helloSent = false;

    ws.onopen = () => {
      retry = 0;
      helloSent = true;
      send({ t: "hello", id: myId, name: myName, color: myColor });
    };

    ws.onmessage = (ev) => {
      let m;
      try { m = JSON.parse(ev.data); } catch { return; }
      handle(m);
    };

    ws.onclose = () => {
      veilText.textContent = "reconnecting…";
      veil.classList.remove("gone");
      scheduleReconnect();
    };
    ws.onerror = () => { try { ws.close(); } catch { /* already gone */ } };
  }

  function scheduleReconnect() {
    retry = Math.min(retry + 1, 6);
    setTimeout(connect, 400 * retry * retry);
  }

  // The page's build, as the server saw it the first time we connected. A
  // different one later means a deploy landed: reload to pick it up (once
  // you've let go of whatever you're holding).
  let myBuild = null;
  function checkBuild(v) {
    if (!v) return;
    if (!myBuild) { myBuild = v; return; }
    if (v === myBuild) return;
    const go = () => {
      if (drag || document.activeElement === thoughtInput || document.activeElement === youName) return setTimeout(go, 1000);
      location.reload();
    };
    go();
  }

  function handle(m) {
    switch (m.t) {
      case "build": checkBuild(m.v); break;
      case "init": {
        checkBuild(m.build);
        const isNewPuzzle = board && m.puzzle.id !== titleEl.dataset.id;
        tableStartedAt = m.startedAt || Date.now();
        tableSolvedAt = m.solvedAt || 0;
        paintRunning();
        peers.clear();
        cursorLayer.textContent = "";
        for (const p of m.peers) addPeer(p);
        setIt(m.it || null, null);
        renderPresence();

        if (finaleEl || isNewPuzzle) {
          // The finished picture slides off the table, then the next one
          // drops in — the changeover you'd see in a real room.
          clearFinale();
          placedLayer.classList.add("slide-off");
          looseLayer.classList.add("slide-off");
          setTimeout(() => {
            placedLayer.classList.remove("slide-off");
            looseLayer.classList.remove("slide-off");
            buildScene(m);
            titleEl.dataset.id = m.puzzle.id;
            placedLayer.classList.add("drop-in");
            looseLayer.classList.add("drop-in");
            setTimeout(() => {
              placedLayer.classList.remove("drop-in");
              looseLayer.classList.remove("drop-in");
            }, 700);
          }, 900);
        } else {
          buildScene(m);
          titleEl.dataset.id = m.puzzle.id;
          if (m.solvedAt) celebrate(
            { title: m.puzzle.title, pieces: m.pieces.length, ms: Date.now() - m.startedAt,
              lastBy: { name: "someone" }, contributors: m.contributors },
            8000,
          );
        }
        break;
      }

      case "join": addPeer(m.peer); break;
      case "it": setIt(m.id, m.by); break;
      case "thought": {
        const p = peers.get(m.id);
        if (p && typeof m.text === "string") showBubble(p.el, m.text.slice(0, 80), p.color);
        break;
      }
      case "left": dropPeer(m.id); holders.forEach((by, i) => { if (by === m.id) { holders.delete(i); paintHold(i, null); } }); break;
      case "renamed": {
        const p = peers.get(m.id);
        if (p) addPeer({ id: m.id, name: m.name, color: m.color, x: p.x, y: p.y });
        break;
      }

      case "tick": {
        for (const [id, x, y] of m.cur) {
          const p = peers.get(id);
          if (!p) continue;
          p.x = x; p.y = y;
          p.el.style.transform = `translate(${x}px, ${y}px)`;
        }
        for (const [i, x, y] of m.pos) {
          if (inDrag(i)) continue;                 // your own hand wins locally
          if (!pieces[i] || pieces[i].placed) continue;
          pieces[i].x = x; pieces[i].y = y;
          applyPiece(i);
        }
        break;
      }

      case "shuffled": {
        for (const [i, x, y] of m.pos) {
          if (inDrag(i)) continue;                // your own hand wins locally
          if (!pieces[i] || pieces[i].placed) continue;
          pieces[i].x = x; pieces[i].y = y;
          applyPiece(i);
        }
        play("click", 0.4);
        break;
      }

      case "held":
        holders.set(m.p, m.by);
        paintHold(m.p, m.by);
        refreshBelt();             // in someone's hand: off the belt for now
        break;

      case "freed":
        // A late answer to a drop we sent: click fast and you've already
        // picked the same piece up again. It mustn't knock it out of your
        // hand (the server knows you're holding it), or every click after
        // gets cancelled the same way and the piece seems frozen.
        if (drag && drag.members.includes(m.p)) break;
        holders.delete(m.p);
        paintHold(m.p, null);
        refreshBelt();
        if (drag && drag.i === m.p) { for (const k of drag.members) nodes[k].g.classList.remove("dragging"); drag = null; }
        break;

      // Pieces clicked together somewhere on the table: one group from now on.
      case "joined": {
        for (const [i, x, y] of m.pos) {
          if (!pieces[i]) continue;
          pieces[i].g = m.g;
          pieces[i].x = x; pieces[i].y = y;
          applyPiece(i);
        }
        for (const i of m.ps) if (pieces[i]) pieces[i].g = m.g;
        // Everything already in the group it joined keeps its spot; make sure
        // it's on top with the newcomers so the group reads as one.
        for (const i of membersOf(m.ps[0])) {
          const n = nodes[i];
          if (!n) continue;
          looseLayer.appendChild(n.g);
          n.g.classList.add("join-flash");
          setTimeout(() => n.g.classList.remove("join-flash"), 340);
        }
        play("click", m.by === myId ? 0.7 : 0.4);
        refreshBelt();             // joined pieces leave the belt
        break;
      }

      case "deny": {
        // Someone beat you to it (or it's already home). Put it back where it
        // was before your hand landed on it.
        if (drag && drag.i === m.p) {
          for (const [k, x, y] of drag.from) {
            pieces[k].x = x; pieces[k].y = y;
            nodes[k].g.classList.remove("dragging");
            applyPiece(k);
          }
          dropGhost();
          drag = null;
          refreshBelt();
        }
        break;
      }

      case "placed": {
        // One piece, or a whole joined group going home at once.
        const ps = m.ps || [m.p];
        for (const i of ps) {
          holders.delete(i);
          paintHoldOne(i, null);
        }
        if (drag && ps.includes(drag.i)) drag = null;
        for (const i of ps) {
          const p = pieces[i];
          if (p) {
            p.placed = true;
            p.x = homeOf(i).x;
            p.y = homeOf(i).y;
          }
          const n = nodes[i];
          if (n) {
            n.g.classList.remove("dragging");
            applyPiece(i);
            n.g.classList.add("snap-flash");
            setTimeout(() => n.g.classList.remove("snap-flash"), 300);
          }
        }
        placedCount = m.count;
        refreshBelt();
        play("click", m.by.id === myId ? 1 : 0.55);
        break;
      }

      // Tapped in hard mode: a group turned a quarter turn.
      case "turned": {
        for (const [i, x, y] of m.pos) {
          if (!pieces[i]) continue;
          pieces[i].x = x; pieces[i].y = y; pieces[i].r = m.r;
          applyPiece(i);
        }
        play("click", 0.3);
        refreshBelt();
        break;
      }

      case "hard": showHard(m); break;

      case "solved":
        tableSolvedAt = m.entry.finishedAt || Date.now();
        paintRunning();
        celebrate(m.entry, m.nextIn);
        break;
    }
  }

  /* ---------- Go -------------------------------------------------------- */
  renderPresence();
  connect();
})();
