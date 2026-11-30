// All synthesised: a fire, wind at the window, and paper.
let ctx, master, muffle, fx, crackleTimer;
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
  master = ctx.createGain(); master.gain.value = 0; muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 20000; muffle.Q.value = .4;
  master.connect(muffle).connect(ctx.destination);
  fx = ctx.createGain(); fx.gain.value = .8;
  const soft = ctx.createDynamicsCompressor(); soft.threshold.value = -12; soft.ratio.value = 4; soft.release.value = .4; fx.connect(soft).connect(ctx.destination);       // the whoosh goes around the muffling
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
  fx.gain.setTargetAtTime(m ? 0 : .8, ctx.currentTime, .1);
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

function thud(freq, gain, len) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * .45, t + len);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(master); o.start(t); o.stop(t + len + .02);
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), h = ctx.createGain(); s.buffer = white; f.type = 'lowpass'; f.frequency.value = freq * 8;
  h.gain.setValueAtTime(gain * .35, t); h.gain.exponentialRampToValueAtTime(.0001, t + len * .5); s.connect(f).connect(h).connect(master); s.start(t, Math.random(), len);
}
export const thump = (v = 1) => thud(105 - 15 * v, .08 + .45 * v, .2);   // a book on the floorboards
export const knock = () => thud(210, .22, .09); // a book against the shelf
// a soft bell; each case has its own note, all from one pentatonic scale
export function chime(genre, chord) {
  if (!ctx || ctx.state !== 'running') return;
  const notes = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  (chord ? [0, 2, 4, 5] : [0]).forEach((k, n) => {
    const f = notes[(genre + k) % 8], t = ctx.currentTime + n * .13;
    [[1, .07], [2.01, .022], [3.9, .008]].forEach(([m, v]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + 1.6 / m); o.connect(g).connect(master); o.start(t); o.stop(t + 1.7); });
  });
}

// the bookcase spitting one back out: a wooden twang with a sour note under it
export function boing() {
  thud(150, .55, .28);
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  [[196, 'triangle', .13], [207, 'triangle', .1], [98, 'square', .035]].forEach(([f, type, v]) => { const o = ctx.createOscillator(), g = ctx.createGain(), w = ctx.createOscillator(), wg = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f * .6, t + .5); w.frequency.value = 23; wg.gain.value = f * .09; w.connect(wg).connect(o.frequency);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .55); o.connect(g).connect(master); o.start(t); w.start(t); o.stop(t + .6); w.stop(t + .6); });
}

// a bookcase is finished: the room ducks underwater, a breath in, a whoosh past your ears, then a warm ring as it opens back up
export function rush(genre, nth = 1) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime, hit = t + .45, f = muffle.frequency;
  f.cancelScheduledValues(t); f.setValueAtTime(20000, t); f.exponentialRampToValueAtTime(260, hit); f.setValueAtTime(260, hit + .35); f.exponentialRampToValueAtTime(20000, hit + 1.5);
  const air = (from, peak, to, t0, t1, t2, vol, pan0, pan1) => {
    const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); n.buffer = white; n.loop = true; b.type = 'bandpass'; b.Q.value = .9;
    b.frequency.setValueAtTime(from, t0); b.frequency.exponentialRampToValueAtTime(peak, t1); b.frequency.exponentialRampToValueAtTime(to, t2);
    g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t1); g.gain.exponentialRampToValueAtTime(.0001, t2);
    p.pan.setValueAtTime(pan0, t0); p.pan.linearRampToValueAtTime(pan1, t2);
    n.connect(b).connect(g).connect(p).connect(fx); n.start(t0, Math.random()); n.stop(t2 + .05);
  };
  air(300, 2600, 900, t, hit, hit + .12, .3, 0, 0);
  air(700, 5200, 160, t + .08, hit + .07, hit + .95, .24, -.6, .5);
  air(500, 3400, 120, t + .1, hit + .1, hit + 1.1, .19, .6, -.5);
  const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(96, hit); o.frequency.exponentialRampToValueAtTime(48, hit + 1.3);   // the drop in your chest
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.1, hit + .25); g.gain.exponentialRampToValueAtTime(.0001, hit + 1.5); o.connect(g).connect(fx); o.start(t); o.stop(hit + 1.6);
  magic(genre, hit, nth);
}

// What rings out when a bookcase is finished. It is one piece of music, and every bookcase plays a bit more of it:
// more chords, more players, louder, and the key climbs, until the eighth gets the whole orchestra.
// Chords are semitones above the key note: b = bass, v = four voices that move as little as possible between chords.
const CH = { I: { b: -12, v: [0, 7, 12, 16] }, i0: { b: -12, v: [0, 4, 7, 12] }, IV: { b: -7, v: [0, 5, 9, 12] }, V: { b: -5, v: [-1, 7, 11, 14] }, Vs: { b: -5, v: [0, 7, 12, 14] },
  vi: { b: -3, v: [0, 4, 9, 12] }, I6: { b: -8, v: [0, 7, 12, 16] }, ii: { b: -10, v: [2, 5, 9, 14] } };
const SCORE = [null,
  { key: 0, chords: ['i0'], beat: 1.0, parts: 'breath' },
  { key: 0, chords: ['IV', 'I'], beat: 1.0, parts: 'breath breathHigh' },
  { key: 2, chords: ['IV', 'I'], beat: 1.0, parts: 'breath breathHigh strings' },
  { key: 2, chords: ['IV', 'V', 'I'], beat: .95, parts: 'breath breathHigh strings bass' },
  { key: 4, chords: ['IV', 'V', 'I'], beat: .95, parts: 'breath breathHigh strings bass kalimba' },
  { key: 4, chords: ['vi', 'IV', 'V', 'I'], beat: .92, parts: 'breath breathHigh strings bass kalimba lead' },
  { key: 5, chords: ['vi', 'IV', 'Vs', 'V', 'I'], beat: .92, parts: 'breath breathHigh strings bass kalimba lead choir bowl drum' },
  { key: 7, chords: ['vi', 'IV', 'I6', 'ii', 'IV', 'Vs', 'V', 'I'], beat: 1.08, parts: 'breath breathHigh strings bass kalimba lead counter choir bells bowl drum cymbal ember' }];
// the tune, two notes to a chord, always arriving on the third of the key; shorter versions play its tail
const TUNE = [[12, 16], [21, 19], [19, 24], [26, 24], [21, 24], [24, 26], [23, 26], [28, null]], COUNTER = [[9, 12], [12, 12], [16, 12], [17, 14], [17, 21], [19, 17], [14, 19], [19, null]];
export const scoreTimes = nth => { const S = SCORE[nth], n = S.chords.length; return { beats: S.chords.map((_, i) => i * S.beat), final: (n - 1) * S.beat }; };
let hall;
function magic(genre, t0, nth) {
  if (!hall) {
    const len = ctx.sampleRate * 3.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const k = i / len; lp += ((Math.random() * 2 - 1) - lp) * (.6 - .5 * k); d[i] = lp * (1 - k) ** 2.6 * Math.min(1, i / 900); } }
    hall = ctx.createConvolver(); hall.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .55; hall.connect(wet).connect(fx);
  }
  const S = SCORE[nth], N = S.chords.length, beat = S.beat, all = nth === 8, has = p => S.parts.split(' ').includes(p), f = n => 130.81 * 2 ** ((n + S.key) / 12);
  const bus = ctx.createGain(), send = ctx.createGain(); bus.gain.value = .5 + nth * .085; bus.connect(fx); bus.connect(send); send.gain.value = .55 + nth * .07; send.connect(hall);
  const out = (g, pan = 0) => { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(bus); };
  // a held note: ens = how many slightly detuned players, all speaking together
  const hold = (n, type, at, dur, vol, { atk = .28, rel = .7, open = 1200, pan = 0, ens = 2, vib = 5 } = {}) => { for (let k = 0; k < ens; k++) {
    const o = ctx.createOscillator(), q = ctx.createBiquadFilter(), g = ctx.createGain(), c = ens > 1 ? (k / (ens - 1) - .5) : 0, end = at + dur + rel, peak = at + Math.min(atk, dur * .8);
    o.type = type; o.frequency.value = f(n); o.detune.value = c * 13; q.type = 'lowpass'; q.Q.value = .4; q.frequency.setValueAtTime(open * .4, at); q.frequency.linearRampToValueAtTime(open, peak + .1); q.frequency.linearRampToValueAtTime(open * .45, end);
    if (vib) { const w = ctx.createOscillator(), wg = ctx.createGain(); w.frequency.value = 4.7 + c; wg.gain.setValueAtTime(0, at); wg.gain.linearRampToValueAtTime(vib, at + Math.min(.8, dur)); w.connect(wg).connect(o.detune); w.start(at); w.stop(end + .02); }
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol / ens ** .7, peak); g.gain.linearRampToValueAtTime(vol * .85 / ens ** .7, at + dur); g.gain.setTargetAtTime(0, at + dur, rel / 4);
    o.connect(q).connect(g); out(g, pan + c * .3); o.start(at); o.stop(end + .3); } };
  const pluck = (n, at, vol, len, pan, over = [[1, 1, 1], [2, .16, .4], [6.2, .07, .06]]) => over.forEach(([m, v, l]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f(n) * m;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol * v, at + .005); g.gain.exponentialRampToValueAtTime(.0001, at + len * l); o.connect(g); out(g, pan); o.start(at); o.stop(at + len * l + .05); });
  const BELL = [[1, 1, 1], [2.756, .25, .4], [5.4, .07, .2]];
  const wash = (type, hz, at, peakAt, end, vol) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = white; s.loop = true; b.type = type; b.frequency.value = hz; b.Q.value = .5;
    g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(vol, peakAt); g.gain.exponentialRampToValueAtTime(.0001, end); s.connect(b).connect(g); out(g); s.start(at, Math.random()); s.stop(end + .05); };
  const drum = (at, vol, n = -12) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f(n) * 1.25, at); o.frequency.exponentialRampToValueAtTime(f(n), at + .08); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .012); g.gain.exponentialRampToValueAtTime(.0001, at + 1.2); o.connect(g); out(g); o.start(at); o.stop(at + 1.3); };

  S.chords.forEach((name, i) => {
    const C = CH[name], last = i === N - 1, at = t0 + i * beat + (last && all ? .12 : 0), dur = last ? 1.5 + nth * .36 : beat, d = all ? .5 + .5 * i / (N - 1) : N > 1 ? .7 + .3 * i / (N - 1) : 1, ti = TUNE.length - N + i;
    const tail = { rel: last ? 1.4 + nth * .14 : .55 };
    // warm breath: first chord arrives out of nothing
    C.v.forEach((n, k) => hold(n, 'triangle', at, dur, .045 * d, { ...tail, atk: i ? .22 : .6, open: 700 + nth * 60, pan: (k - 1.5) * .25, vib: 3 }));
    if (has('breathHigh')) hold(C.v[2] + 12, 'sine', at, dur, .02 * d, { ...tail, atk: .4, open: 3000, ens: 1, vib: 4 });
    if (has('strings')) C.v.forEach((n, k) => hold(n + (k > 1 && nth > 5 ? 12 : 0), 'sawtooth', at, dur, (.017 + nth * .0012) * d, { ...tail, atk: i ? .16 : .4, open: 900 + nth * 130, pan: (k - 1.5) * .4, ens: all ? 3 : 2, vib: 9 }));
    if (has('bass')) { hold(C.b, 'triangle', at, dur, .085 * d, { ...tail, atk: .1, open: 420, ens: 1, vib: 0 }); if (nth > 5) hold(C.b, 'sawtooth', at, dur, .022 * d, { ...tail, atk: .16, open: 380, ens: 2, pan: .2 }); }
    if (has('choir')) [C.v[1] + 12, C.v[3] + 12].forEach((n, k) => hold(n, 'triangle', at, dur, (all ? .024 : .016) * d, { ...tail, atk: .35, open: 1500, pan: k - .5, ens: 3, vib: 7 }));
    if (has('kalimba')) { const steps = last ? [0, 1, 2, 3] : [0, 2, 1, 3].slice(0, nth > 5 ? 4 : 2), w = beat / (nth > 5 ? 4 : 2);
      steps.forEach((k, j) => pluck(C.v[k] + 12, at + j * (last ? beat / 4 : w), (.05 + nth * .003) * d, 1.2, (k - 1.5) * .3)); }
    if (has('lead')) (name === 'vi' && !all ? [21, 24] : TUNE[ti]).forEach((n, j) => { if (n != null) hold(n, 'sawtooth', at + j * beat / 2, last ? dur : beat / 2, (all ? .03 : .019) * d, { ...tail, rel: last ? 2 : .2, atk: .09, open: 2100, pan: -.15, ens: 2, vib: 10 }); });
    if (has('counter')) COUNTER[ti].forEach((n, j) => { if (n != null) hold(n, 'triangle', at + j * beat / 2, last ? dur : beat / 2, .04 * d, { ...tail, rel: last ? 2 : .2, atk: .07, open: 1300, pan: .35, ens: 2, vib: 5 }); });
    if (has('bells')) { pluck(C.v[3] + 24, at, .02 * d, 2.2, .5, BELL); pluck(C.v[1] + 24, at + beat / 2, .014 * d, 2, -.5, BELL); }
    if (has('drum')) drum(at, (all ? .17 : .1) * d, C.b);
    if (last && has('bowl')) [[1, 1, 1], [1.004, .8, 1], [2.71, .3, .7]].forEach(o => pluck(0, at, .08, 5.5, 0, [o]));
    if (last && nth > 2) pluck(C.v[3] + 12, at, .03, 2.5, .2, BELL);
  });
  const end = t0 + (N - 1) * beat + (all ? .12 : 0);
  if (has('drum')) for (let k = 0, n = all ? 14 : 6; k < n; k++) drum(end - (n - k) * .075, (.02 + .1 * k / n) * (all ? 1.2 : .7), -5);   // roll into the last chord
  if (has('cymbal')) wash('highpass', 5200, end - 2.2, end + .03, end + 3.6, .085);
  if (has('ember')) wash('lowpass', 620, end - 1.2, end + .2, end + 3, .3);
  if (all) {                                             // everyone lands together: full chord, octaves, and a last run to the top
    [-24, -12, 0, 4, 7, 12, 16, 19, 24].forEach((n, k) => hold(n, k % 2 ? 'sawtooth' : 'triangle', end, 4.4, .027, { atk: .06, rel: 3, open: 2400, pan: (k - 4) * .18, ens: 2, vib: 7 }));
    [12, 16, 19, 24, 28, 31, 36, 40].forEach((n, k) => pluck(n, end + .2 + k * .135, .06 - k * .004, 1.8, (k - 3.5) * .22));
    [36, 31, 28, 24].forEach((n, k) => pluck(n, end + 2.1 + k * .42, .02, 2.6, (1.5 - k) * .4, BELL)); drum(end, .34, -12);
  }
}
