import * as THREE from 'three';
import { buildRoom, FIRE, HALF } from './room.js';
import { makeFire, makeFlames, makeSnow } from './fire.js';
import { makeSlots } from './books.js';
import { makeGame } from './game.js';
import { makePost } from './post.js';
import { startSound, setMuted } from './sound.js';
import { lerp, clamp } from './util.js';

const $ = id => document.getElementById(id);
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0502);
const camera = new THREE.PerspectiveCamera(28, 1.78, 4, 45);

// the plaques are painted on canvas, so the lettering has to be here first
const fonts = ['700 62px "Cinzel Decorative"', '900 62px "Cinzel Decorative"', '500 62px "Lora"', '600 62px "Lora"'].map(f => document.fonts.load(f));
await Promise.race([Promise.all(fonts), new Promise(r => setTimeout(r, 2500))]);

const room = buildRoom(scene);
const fire = makeFire(scene, FIRE, room.B, room.mats);
const slots = makeSlots(room.B, room.mats, room.flames);
const snow = makeSnow(scene);
const flames = makeFlames(scene, room.flames);
room.B.bake(scene);
const game = makeGame({ scene, camera, canvas, slots, fire });

const hemi = new THREE.HemisphereLight(0x8fa6b8, 0x5a3418, .5); scene.add(hemi);
const key = new THREE.DirectionalLight(0xffc489, .5); key.position.set(0, 9, 14); scene.add(key);
const moon = new THREE.PointLight(0x7fb0c8, 8, 0, 1.6); moon.position.set(0, 4.4, -5.2); scene.add(moon);
// a handful of lights standing in for all the candles
const candles = [[-5, 2.5, -4.6], [5, 2.5, -4.6], [-5, 6.5, -4.2], [5, 6.5, -4.2], [-8, 4.6, -3], [8, 4.6, -3], [-3, 1.5, 1.2], [3, 1.5, 1.2]]
  .map(p => { const l = new THREE.PointLight(0xffae5e, 1, 0, 1.7); l.position.set(...p); scene.add(l); return l; });

const post = makePost(renderer, scene, camera);

function resize() {
  const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio, 1.75);
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // always show the whole room, whichever way the window is short
  camera.fov = 2 * Math.atan(Math.max(.25, .436 / camera.aspect)) * 180 / Math.PI;
  camera.updateProjectionMatrix(); post.resize(w, h, dpr);
  const px = h * dpr / (2 * Math.tan(camera.fov * Math.PI / 360)) / 26;
  flames.uPx.value = px * .052; game.puffs.material.uniforms.uPx.value = px * 1.6; snow.uPx.value = px * .03; fire.embers.material.uniforms.uPx.value = 5.2 / h * Math.max(1, h / 800); fire.embers.material.uniforms.uAspect.value = camera.aspect;
}
addEventListener('resize', resize); resize();

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let mx = 0, my = 0, cx = 0, cy = 0, walk = 0, entered = false, target = null, prog = game.progress, shadowTick = 0;
addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });

const clock = new THREE.Clock(); let t = 0;
function frame() {
  const dt = Math.min(.05, clock.getDelta()); t += dt;
  walk = still && entered ? 1 : clamp(walk + (entered ? dt / 3.2 : 0));
  const w = 1 - (1 - walk) ** 3;
  if (!still) { cx = lerp(cx, mx, 1 - Math.exp(-dt * 2.5)); cy = lerp(cy, my, 1 - Math.exp(-dt * 2.5)); }
  camera.position.set(cx * .7, 6.2 - cy * .35, lerp(18.5, 16, w));
  camera.lookAt(cx * .15, lerp(2.5, 2.3, w), -6);

  camera.updateMatrixWorld();
  const g = game.update(dt, t), want = target ?? game.progress;
  prog = Math.abs(want - prog) < .0004 ? want : lerp(prog, want, 1 - Math.exp(-dt * 2));
  if (g.moving) { if (shadowTick++ % 3 === 0) fire.light.shadow.needsUpdate = true; } else if (shadowTick) { shadowTick = 0; fire.light.shadow.needsUpdate = true; }
  const cozy = prog;
  if (g.shake > .01 && !still) { camera.position.x += Math.sin(t * 71) * .045 * g.shake; camera.position.y += Math.sin(t * 83) * .035 * g.shake; camera.updateMatrixWorld(); }
  const cold = (1 - cozy) ** 1.25;                 // every single book takes a little of it away
  post.cold(cold); moon.intensity = lerp(7, 24, cold);
  post.dim(g.dim);
  if (g.rush) post.rush(still ? 0 : g.rush.blur, g.rush.glow, g.rush.hue);
  fire.update(t, Math.min(1.12, cozy + g.pulse * .07), camera);
  flames.uT.value = snow.uT.value = t; const lit = clamp(cozy / .56);      // a few candles to begin with, every one burning by the fourth or fifth bookcase
  flames.uLit.value = lerp(.03, .74, lit);
  hemi.intensity = lerp(.5, .42, cozy); hemi.color.setHex(0x7f9fc4).lerp(new THREE.Color(0xd9b48a), cozy);
  key.intensity = lerp(.34, .34, cozy);
  candles.forEach((l, i) => l.intensity = lerp(.9, 5, lit) * (1 + Math.sin(t * (3 + i * .37) + i) * .05));
  renderer.toneMappingExposure = lerp(1.28, 1.06, lit);
  post.render();
  requestAnimationFrame(frame);
}
frame();

$('enter').disabled = false; $('enter').textContent = game.resumed ? 'Come back in' : 'Come in';
$('enter').onclick = () => { entered = true; $('door').classList.add('open'); startSound(); setTimeout(game.start, still ? 100 : 1800); };
let muted = false;
$('sound').onclick = () => { muted = !muted; if (!muted) startSound(); setMuted(muted); $('sound').textContent = muted ? 'Sound off' : 'Sound on'; $('sound').setAttribute('aria-pressed', !muted); };
$('gather').onclick = () => { game.gather(); $('gather').blur(); };
$('help').onclick = () => { game.replayHints(); $('help').blur(); };
$('again').onclick = () => { if (confirm('Mix up every book and start a new library? This one will be lost.')) game.restart(); };
$('stay').onclick = () => game.closeEnding();
$('anew').onclick = () => { game.restart(); target = null; };

// for poking at the room from the console
window.GA = { scene, camera, renderer, fire, room, post, game, go: v => { target = prog = v; }, skip: () => { entered = true; walk = 1; $('door').style.display = 'none'; game.start(); } };

// on this computer only: keys 1-8 show the room, and play the music, for your 1st, 2nd... 8th finished bookcase; 0 goes back to your game
if (['localhost', '127.0.0.1'].includes(location.hostname)) addEventListener('keydown', e => {
  if (!entered || e.metaKey || e.ctrlKey || !/^[0-8]$/.test(e.key)) return; const n = +e.key;
  game.preview(n); target = n ? n / 8 : null; if (n) setTimeout(() => game.celebrate(n - 1, n), 480);
});
