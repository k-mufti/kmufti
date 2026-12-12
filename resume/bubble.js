// Bubbly 3D "RESUME" for the Duotone layout: the real Exo 2 Black Italic outlines,
// extruded with a deep rounded bevel and smoothed, so the letters read like inflated balloons.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import opentype from 'https://cdn.jsdelivr.net/npm/opentype.js@1.3.4/dist/opentype.module.js';

const FONT = 'https://cdn.jsdelivr.net/npm/@fontsource/exo-2@5.0.0/files/exo-2-latin-900-italic.woff';
const WORD = 'RESUME';
const FPS = 12;              // same stepped motion as the pool
const CENTER_Y = 0.44;       // where the title sits, from the top of the screen

// ---------- glyph outlines -> three.js shapes ----------
function contoursOf(path) {
  const out = []; let cur = null;                               // font y is down here; flip to y-up
  for (const c of path.commands) {
    if (c.type === 'M') { cur = new THREE.Path(); cur.moveTo(c.x, -c.y); out.push(cur); }
    else if (c.type === 'L') cur.lineTo(c.x, -c.y);
    else if (c.type === 'Q') cur.quadraticCurveTo(c.x1, -c.y1, c.x, -c.y);
    else if (c.type === 'C') cur.bezierCurveTo(c.x1, -c.y1, c.x2, -c.y2, c.x, -c.y);
  }
  return out;
}
const area = (pts) => { let a = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j].x - pts[i].x) * (pts[j].y + pts[i].y); return a / 2; };
function inside(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}
// one glyph's contours: the biggest one decides which winding is "solid"; the others are holes
function glyphShapes(path) {
  const clean = (pts) => { const o = pts.filter((q, i) => i === 0 || q.distanceTo(pts[i - 1]) > 1e-5); if (o.length > 1 && o[0].distanceTo(o[o.length - 1]) < 1e-5) o.pop(); return o; };
  const cs = contoursOf(path).map((p) => ({ p, pts: clean(p.getPoints(6)) })).filter((c) => c.pts.length > 2);
  if (!cs.length) return [];
  cs.forEach((c) => (c.a = area(c.pts)));
  const sign = Math.sign(cs.reduce((m, c) => (Math.abs(c.a) > Math.abs(m.a) ? c : m)).a);
  const outers = cs.filter((c) => Math.sign(c.a) === sign), holes = cs.filter((c) => Math.sign(c.a) !== sign);
  const shapes = outers.map((o) => { const s = new THREE.Shape(o.pts); s.src = o; return s; });
  for (const h of holes) {
    const s = shapes.find((sh) => inside(h.pts[0], sh.src.pts)) || shapes[0];
    s.holes.push(new THREE.Path(h.pts));
  }
  return shapes;
}

// ---------- scene ----------
export async function initBubble(layout) {
  const buf = await fetch(FONT).then((r) => r.arrayBuffer());
  const font = opentype.parse(buf);

  const canvas = document.createElement('canvas');
  canvas.className = 'duo-3d';
  layout.querySelector('.duo-type').after(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NoToneMapping;                  // keep the whites actually white
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);

  // letters, one geometry per glyph, laid out with the font's own advances (+ a little tracking)
  const size = 1, track = 0.04;
  const shapes = [];
  let pen = 0;
  for (const ch of WORD) {
    const g = font.charToGlyph(ch);
    for (const s of glyphShapes(g.getPath(pen, 0, size))) shapes.push(s);
    pen += (g.advanceWidth / font.unitsPerEm) * size + track;
  }
  let geo = new THREE.ExtrudeGeometry(shapes, {
    depth: 0.06, curveSegments: 10,
    bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.005, bevelOffset: 0, bevelSegments: 10,
  });
  geo.deleteAttribute('normal'); geo.deleteAttribute('uv');
  geo = mergeVertices(geo, 1e-4);
  geo.computeVertexNormals();                                   // smooth across face/bevel = puffy
  geo.computeBoundingBox();
  const bb = geo.boundingBox, w = bb.max.x - bb.min.x, h = bb.max.y - bb.min.y;
  geo.translate(-(bb.min.x + w / 2), -(bb.min.y + h / 2), -0.03);
  {
    const pos = geo.attributes.position, nor = geo.attributes.normal;
    const zf = bb.max.z - 0.03, zb = bb.min.z - 0.03;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      if (Math.abs(z - zf) < 1e-4) nor.setXYZ(i, 0, 0, 1);
      else if (Math.abs(z - zb) < 1e-4) nor.setXYZ(i, 0, 0, -1);
    }
    nor.needsUpdate = true;
  }

  // ---- printed-sticker look ----
  // body: white, lit in three flat bands (riso style). Shadows fall to a pale tint of the theme's
  // second ink, and the band edges are broken up by a fixed print grain, like a dithered screen.
  const shadeU = { value: new THREE.Vector3(.84, .84, .84) };   // neutral grey shade, so the white stays white
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, envMapIntensity: 0.2 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uShade = shadeU;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uShade;\nfloat grainH(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
  vec2 gp = floor(gl_FragCoord.xy / 1.5);
  float gr = grainH(gp), gr2 = grainH(gp * 1.7 + 31.);
  float lum = dot(gl_FragColor.rgb, vec3(.299, .587, .114));
  float band = clamp(floor(lum * 3. + (gr - .5) * 1.5 + .2) / 2., 0., 1.);       // grainy band edges
  vec3 col = mix(uShade, vec3(1.), band);
  col *= .9 + .13 * gr;                                                        // speckle over the flats
  col = mix(col, uShade * .82, step(.93, gr2) * .7);                           // a few darker ink specks
  gl_FragColor.rgb = min(col, vec3(1.));`);
  };
  const word = new THREE.Mesh(geo, mat);

  // ink outline: the same letters pushed out along their normals, drawn inside-out
  const lineMat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide });
  lineMat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.016;'); };
  const outline = new THREE.Mesh(geo, lineMat);

  // misregistered second plate: a flat offset copy behind, like the riso shadow on the other layouts
  const plateMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const plate = new THREE.Mesh(geo, plateMat);
  plate.position.set(0.055, -0.045, -0.14);


  const grainy = (m, amt) => { const prev = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { prev.call(m, sh, r); sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nfloat grainH(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }')
    .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.rgb *= ' + (1 - amt).toFixed(2) + ' + ' + (amt * 1.4).toFixed(2) + ' * grainH(floor(gl_FragCoord.xy / 1.5) + 7.);'); }; };
  grainy(lineMat, .25); grainy(plateMat, .3);

  const lift = new THREE.Group(); lift.add(plate, word);   // outline left out; add "outline" back here to restore it
  const group = new THREE.Group(); group.add(lift); scene.add(group);

  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(-2.5, 3, 4); scene.add(key);
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));

  // theme colours, read from CSS (resolves color-mix too) via a 1px canvas
  const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const toRGB = (css) => { probe.clearRect(0, 0, 1, 1); probe.fillStyle = '#000'; probe.fillStyle = css; probe.fillRect(0, 0, 1, 1); const d = probe.getImageData(0, 0, 1, 1).data; return [d[0] / 255, d[1] / 255, d[2] / 255]; };
  let lastTheme = '';
  function retint() {
    const paper = getComputedStyle(document.documentElement).getPropertyValue('--r-paper').trim();
    if (paper === lastTheme) return;
    lastTheme = paper;
    const pc = toRGB(paper);
    plateMat.color.setRGB(pc[0] * .62, pc[1] * .62, pc[2] * .62, THREE.SRGBColorSpace);    // shadow: paper, darkened
    lineMat.color.setRGB(pc[0] * .48, pc[1] * .48, pc[2] * .48, THREE.SRGBColorSpace);     // outline: a step deeper
  }

  // fit: word takes ~36% of the width (or ~19% of the height, whichever is tighter)
  function fit() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (!cw || !ch) return;
    renderer.setSize(cw, ch, false);
    camera.aspect = cw / ch;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const d = Math.max(w / 0.36 / (2 * t * camera.aspect), h / 0.19 / (2 * t));
    camera.position.set(0, 0, d);
    camera.updateProjectionMatrix();
    group.position.y = (0.5 - CENTER_Y) * 2 * d * t;
  }
  new ResizeObserver(fit).observe(canvas);
  fit();

  let mx = 0, my = 0;
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });

  document.body.classList.add('has-3d');
  let last = -1e9;
  renderer.setAnimationLoop((now) => {
    if (!canvas.offsetParent) return;                           // another layout is showing
    if (now - last < 1000 / FPS - 2) return;
    last = now;
    const t = now / 1000;
    retint();
    group.rotation.y = mx * 0.5 + Math.sin(t * 0.6) * 0.08;
    group.rotation.x = my * 0.35 + Math.sin(t * 0.45) * 0.05;
    lift.position.y = Math.sin(t * 1.1) * 0.03;
    renderer.render(scene, camera);
  });
}
