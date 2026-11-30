import * as THREE from 'three';
import { buildRoom, FIRE, HALF } from './room.js';
import { makeFire, makeFlames, makeSnow } from './fire.js';
import { makeBooks } from './books.js';
import { makePost } from './post.js';
import { startSound, setMuted, page } from './sound.js';
import { lerp, clamp } from './util.js';

const $ = id => document.getElementById(id);
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0502);
const camera = new THREE.PerspectiveCamera(28, 1.78, 4, 45);

// the plaques are painted on canvas, so the lettering has to be here first
await Promise.race([document.fonts.load('62px "IM Fell English SC"'), new Promise(r => setTimeout(r, 2500))]);

const room = buildRoom(scene);
const fire = makeFire(scene, FIRE, room.B, room.mats);
const books = makeBooks(scene, room.B, room.mats, room.flames);
const snow = makeSnow(scene);
const flames = makeFlames(scene, room.flames);
room.B.bake(scene);

const hemi = new THREE.HemisphereLight(0x8fa6b8, 0x5a3418, .5); scene.add(hemi);
const key = new THREE.DirectionalLight(0xffc489, .5); key.position.set(0, 9, 14); scene.add(key);
const moon = new THREE.PointLight(0x86c4d8, 14, 0, 1.6); moon.position.set(0, 4.4, -5.2); scene.add(moon);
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
  snow.uPx.value = flames.uPx.value = px * .052; snow.uPx.value = px * .03; fire.embers.material.uniforms.uPx.value = px * .05;
}
addEventListener('resize', resize); resize();

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let mx = 0, my = 0, cx = 0, cy = 0, walk = 0, entered = false, target = 0, prog = 0;
addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });

const clock = new THREE.Clock(); let t = 0;
function frame() {
  const dt = Math.min(.05, clock.getDelta()); t += dt;
  walk = still && entered ? 1 : clamp(walk + (entered ? dt / 3.2 : 0));
  const w = 1 - (1 - walk) ** 3;
  if (!still) { cx = lerp(cx, mx, 1 - Math.exp(-dt * 2.5)); cy = lerp(cy, my, 1 - Math.exp(-dt * 2.5)); }
  camera.position.set(cx * .7, 6.2 - cy * .35, lerp(18.5, 16, w));
  camera.lookAt(cx * .15, lerp(2.5, 2.3, w), -6);

  prog = Math.abs(target - prog) < .0004 ? target : lerp(prog, target, 1 - Math.exp(-dt * 4));
  if (books.set(prog)) fire.light.shadow.needsUpdate = true;
  const cozy = prog;
  fire.update(t, cozy, camera);
  flames.uT.value = snow.uT.value = t; flames.uLit.value = lerp(.35, 1, cozy);
  hemi.intensity = lerp(.5, .42, cozy); hemi.color.setHex(0x8fa6b8).lerp(new THREE.Color(0xd9b48a), cozy);
  key.intensity = lerp(.34, .34, cozy);
  candles.forEach((l, i) => l.intensity = lerp(2, 5, cozy) * (1 + Math.sin(t * (3 + i * .37) + i) * .05));
  renderer.toneMappingExposure = lerp(.92, 1.02, cozy);
  post.render();
  requestAnimationFrame(frame);
}
frame();

$('enter').disabled = false; $('enter').textContent = 'Come in';
$('enter').onclick = () => { entered = true; $('door').classList.add('open'); $('peek').hidden = false; startSound(); };
let muted = false;
$('sound').onclick = () => { muted = !muted; if (!muted) startSound(); setMuted(muted); $('sound').textContent = muted ? 'Sound off' : 'Sound on'; $('sound').setAttribute('aria-pressed', !muted); };
let last = 0;
$('progress').oninput = e => { target = +e.target.value; if (Math.abs(target - last) > .03) { last = target; page(); } };

window.GA = { scene, camera, renderer, fire, room, post, go: v => { target = prog = v; }, skip: () => { entered = true; walk = 1; $('door').style.display = 'none'; } };
