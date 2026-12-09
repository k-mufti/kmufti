// Real halftone, drawn like a riso screen: a shape is painted in greys off-screen, then re-drawn as
// a rotated grid of ink dots whose size follows how dark each spot is.
// <canvas class="ht" data-shape="sun|column|blob|wave" data-ink="#0078bf" data-angle="15" data-step="7">

export const INK = { pink: '#ff48b0', blue: '#0078bf', yellow: '#ffe800', purple: '#765ba7', teal: '#00838a' };

const SHAPES = {
  // a sun disc, heavy ink at the top fading toward the bottom
  sun(g, w, h) {
    const r = Math.min(w, h) * 0.48, cx = w / 2, cy = h / 2;
    const gr = g.createLinearGradient(0, cy - r, 0, cy + r);
    gr.addColorStop(0, '#000'); gr.addColorStop(0.55, '#555'); gr.addColorStop(1, '#d8d8d8');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  },
  // a soft round blob of tone
  blob(g, w, h) {
    const r = Math.min(w, h) * 0.5;
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, r);
    gr.addColorStop(0, '#111'); gr.addColorStop(0.6, '#777'); gr.addColorStop(1, '#fff');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  },
  // a fluted column, lit from the right, standing on its base
  column(g, w, h) {
    const cw = w * 0.42, x0 = (w - cw) / 2, capH = h * 0.07, baseH = h * 0.07, top = h * 0.04, bot = h * 0.97;
    const shade = (x, wd) => { const gr = g.createLinearGradient(x, 0, x + wd, 0); gr.addColorStop(0, '#111'); gr.addColorStop(0.45, '#777'); gr.addColorStop(0.8, '#e8e8e8'); gr.addColorStop(1, '#888'); return gr; };
    g.fillStyle = shade(x0 - cw * 0.3, cw * 1.6); g.fillRect(x0 - cw * 0.3, top, cw * 1.6, capH * 0.45);
    g.beginPath(); g.moveTo(x0 - cw * 0.22, top + capH * 0.45); g.lineTo(x0 + cw * 1.22, top + capH * 0.45); g.lineTo(x0 + cw, top + capH); g.lineTo(x0, top + capH); g.fill();
    g.fillStyle = shade(x0, cw); g.fillRect(x0, top + capH, cw, bot - baseH - top - capH);
    g.fillStyle = 'rgba(0,0,0,.28)';
    for (let i = 1; i < 8; i++) g.fillRect(x0 + (cw * i) / 8 - cw * 0.018, top + capH, cw * 0.036, bot - baseH - top - capH);
    g.fillStyle = shade(x0 - cw * 0.25, cw * 1.5); g.fillRect(x0 - cw * 0.12, bot - baseH, cw * 1.24, baseH * 0.5); g.fillRect(x0 - cw * 0.25, bot - baseH * 0.5, cw * 1.5, baseH * 0.5);
  },
  // horizontal bands, darker toward the bottom, for a sea/horizon
  wave(g, w, h) {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#111');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  },
};

function render(cv) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
  if (!w || !h) return;
  cv.width = w; cv.height = h;
  const off = document.createElement('canvas'); off.width = w; off.height = h;
  const g = off.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  (SHAPES[cv.dataset.shape] || SHAPES.blob)(g, w, h);
  const px = g.getImageData(0, 0, w, h).data;

  const step = (+cv.dataset.step || 7) * dpr;
  const a = ((+cv.dataset.angle || 15) * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  const live = getComputedStyle(document.documentElement).getPropertyValue('--r-' + cv.dataset.ink).trim();
  ctx.fillStyle = live || INK[cv.dataset.ink] || cv.dataset.ink || INK.blue;
  ctx.beginPath();
  const n = Math.ceil(Math.hypot(w, h) / step / 2) + 1, cx = w / 2, cy = h / 2;
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const x = cx + (i * ca - j * sa) * step, y = cy + (i * sa + j * ca) * step;
    if (x < -step || y < -step || x > w + step || y > h + step) continue;
    const sx = Math.min(w - 1, Math.max(0, x | 0)), sy = Math.min(h - 1, Math.max(0, y | 0));
    const ink = 1 - px[(sy * w + sx) * 4] / 255;
    if (ink < 0.04) continue;
    const r = step * 0.62 * Math.sqrt(ink);
    ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  ctx.fill();
}

let all = [];
export function reinkHalftones() { all.forEach((c) => { if (c.clientWidth) render(c); }); }

export function initHalftones(root = document) {
  all = [...root.querySelectorAll('canvas.ht')];
  const ro = new ResizeObserver((es) => es.forEach((e) => { if (e.contentRect.width) render(e.target); }));
  all.forEach((c) => ro.observe(c));
}
