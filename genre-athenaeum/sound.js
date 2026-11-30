// All synthesised: a fire, wind at the window, and paper.
let ctx, master, crackleTimer;
function noise(seconds, brown) {
  const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  return b;
}
function loop(buf, freq, type, gain, q = .5) {
  const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = gain;
  s.connect(f).connect(g).connect(master); s.start();
  return { f, g };
}
let white;
function pop() {
  const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = white;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 3800; f.Q.value = 1.5 + Math.random() * 3;
  const g = ctx.createGain(), v = .03 + Math.random() ** 4 * .35, len = .006 + Math.random() * .03;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random(), len + .02);
}
export function startSound() {
  if (ctx) return ctx.resume();
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  master.gain.linearRampToValueAtTime(.8, ctx.currentTime + 3);
  const brown = noise(6, true); white = noise(2, false);
  loop(brown, 420, 'lowpass', .3);
  const wind = loop(brown, 520, 'bandpass', .22, 2.2);
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .07; lg.gain.value = 190;
  lfo.connect(lg).connect(wind.f.frequency); lfo.start();
  const tick = () => {
    if (ctx.state === 'running') { const n = Math.random() < .15 ? 4 : 1; for (let i = 0; i < n; i++) setTimeout(pop, i * 35); }
    crackleTimer = setTimeout(tick, 50 + Math.random() ** 2 * 520);
  };
  tick();
}
export function setMuted(m) {
  if (!ctx) return;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(m ? 0 : .8, ctx.currentTime, .15);
}
// paper sliding: for a book leaving or landing on a shelf
export function page() {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = white;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .8;
  f.frequency.setValueAtTime(1800, t); f.frequency.linearRampToValueAtTime(4200, t + .16);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .05); g.gain.exponentialRampToValueAtTime(.0001, t + .24);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random(), .3);
}
