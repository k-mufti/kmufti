// Builds the Atlantis world in Node (no browser, no renderer) and dumps the static scene
// for Blender: targets (get lightmaps), ground, occluders, lamp emitters, and the lights.
// usage: node export.mjs <path/to/main.js> <outdir>
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [, , MAIN, OUT] = process.argv;
fs.mkdirSync(OUT, { recursive: true });

// ---- minimal browser stubs (nothing is ever drawn)
const ctx2d = new Proxy({}, { get: (t, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}) });
const fakeCanvas = () => ({ width: 1, height: 1, style: {}, getContext: () => ctx2d, addEventListener() {} });
const fakeImg = () => ({ addEventListener(type, fn) { if (type === 'load') setTimeout(() => fn({}), 0); }, removeEventListener() {}, set src(v) {}, width: 1, height: 1 });
globalThis.window = globalThis; globalThis.self = globalThis;
globalThis.ProgressEvent = class ProgressEvent { constructor(t, o) { Object.assign(this, { type: t }, o); } };
globalThis.document = {
  getElementById: () => fakeCanvas(), createElement: () => fakeCanvas(), createElementNS: (ns, n) => (n === 'img' ? fakeImg() : fakeCanvas()),
  body: { appendChild() {}, classList: { add() {}, remove() {}, toggle() {} } }, addEventListener() {},
};
Object.assign(globalThis, { innerWidth: 1280, innerHeight: 720, addEventListener() {}, requestAnimationFrame() {}, location: { search: '' },
  localStorage: { getItem: () => '1', setItem() {} } });

// ---- the game's own world code, cut before the renderer-dependent parts
let src = fs.readFileSync(MAIN, 'utf8');
const three = pathToFileURL(path.resolve('node_modules/three/build/three.module.js')).href;
const gltfl = pathToFileURL(path.resolve('node_modules/three/examples/jsm/loaders/GLTFLoader.js')).href;
src = src.replace(/^import[^\n]*\n/gm, '');
src = `import * as THREE from '${three}';\nimport { GLTFLoader } from '${gltfl}';\nimport fs from 'node:fs';\n` + src;
const r0 = src.indexOf('const renderer = new THREE.WebGLRenderer');
const r1 = src.indexOf('renderer.shadowMap.needsUpdate = true;', r0) + 'renderer.shadowMap.needsUpdate = true;'.length;
src = src.slice(0, r0) + 'const renderer = { shadowMap: {} };' + src.slice(r1);
src = src.slice(0, src.indexOf('/* ============================== trident'));
src += `\n;(${dump.toString()})({ THREE, fs, OUT: ${JSON.stringify(path.resolve(OUT))}, world, ground, glowMats, heart, watcher, UP, templeLights, sun, hemi, modelsReady, T });\n`;
const tmp = path.resolve(OUT, '_world.mjs');
fs.writeFileSync(tmp, src);
await import(pathToFileURL(tmp).href);

async function dump({ THREE, fs, OUT, world, ground, glowMats, heart, watcher, UP, templeLights, sun, hemi, modelsReady }) {
  await modelsReady;
  world.updateMatrixWorld(true);
  const skip = new Set();
  heart.traverse((o) => skip.add(o)); watcher.g.traverse((o) => skip.add(o));
  const lampMeshes = new Set(glowMats.map((m) => m.userData.mesh));
  const chunks = [], items = [];
  let off = 0;
  const put = (arr) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); const o = off; chunks.push(b); off += b.length; const pad = (4 - (off % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } return [o, arr.length]; };
  const albedo = (m) => {
    const c = m.color ? m.color.clone() : new THREE.Color(0.4, 0.4, 0.4);
    // the photo textures average out to a mid grey-green stone; tint on top
    return [c.r * 0.42, c.g * 0.44, c.b * 0.4];
  };
  const center = new THREE.Vector3(0, 0, -10), wp = new THREE.Vector3();
  world.traverse((o) => {
    if (!o.isMesh || skip.has(o) || o.isInstancedMesh) return;
    if (o.material && o.material.visible === false) return;
    const g = o.geometry;
    if (!g.attributes.position) return;
    let kind = 'occ';
    if (o.userData.bakeId) kind = 'target';
    else if (ground.includes(o)) kind = 'ground';
    else if (lampMeshes.has(o)) kind = 'emit';
    else { o.getWorldPosition(wp); if (wp.distanceTo(center) > 62) return; }   // far cliffs: lost in the fog anyway
    const it = { name: o.userData.bakeId || (kind + items.length), kind, matrix: o.matrixWorld.toArray(), albedo: albedo(o.material) };
    it.pos = put(new Float32Array(g.attributes.position.array));
    if (g.attributes.normal) it.nor = put(new Float32Array(g.attributes.normal.array));
    if (g.attributes.uv) it.uv0 = put(new Float32Array(g.attributes.uv.array));
    if (g.attributes.uv1) it.uv1 = put(new Float32Array(g.attributes.uv1.array));
    it.idx = put(g.index ? new Uint32Array(g.index.array) : Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i));
    if (kind === 'emit') { const e = o.material.emissive; it.emit = [e.r, e.g, e.b, 4]; }
    items.push(it);
  });
  const col = (c) => [c.r, c.g, c.b];
  const lights = {
    spots: UP.map((u) => ({ pos: u.l.position.toArray(), target: u.l.target.position.toArray(), color: col(u.l.color), intensity: u.power, angle: u.l.angle, penumbra: u.l.penumbra, decay: u.l.decay })),
    points: templeLights.map((l) => ({ pos: l.position.toArray(), color: col(l.color), intensity: 9, decay: l.decay })),
    sun: { pos: sun.position.toArray(), target: sun.target.position.toArray(), color: col(sun.color), intensity: 0.45 },
    hemi: { sky: col(hemi.color), ground: col(hemi.groundColor), intensity: 0.25 },
  };
  fs.writeFileSync(OUT + '/scene.bin', Buffer.concat(chunks));
  fs.writeFileSync(OUT + '/scene.json', JSON.stringify({ items, lights }));
  const count = (k) => items.filter((i) => i.kind === k).length;
  console.log('targets', count('target'), 'ground', count('ground'), 'occ', count('occ'), 'emit', count('emit'), 'bytes', off);
  process.exit(0);
}
