// Neon pool light as a UI material: drop it on any <canvas class="caustic"> and it fills with
// moving turquoise water and bright caustic lines. data-persp="1" squashes it toward the top
// like a pool seen at an angle. Only canvases that are on screen and visible get rendered.
// It's drawn like a risograph print — two inks slightly out of register, ordered-dither tones,
// speckled ink, a little line "boil" — and animated on twos/threes: 12 fps by default
// (data-fps="24" on a canvas to change it).

const FS = `precision highp float;
uniform vec2 R; uniform float T, P, D; uniform vec3 IB, IP, PA; uniform float SC, SO;
vec2 h2(vec2 p){ p = vec2(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
float b2(vec2 a){ a = floor(a); return fract(dot(a, vec2(.5, a.y * .75))); }
float bayer4(vec2 a){ return b2(.5 * a) * .25 + b2(a); }      // ordered dither, 0..1
float cell(vec2 p, float sp){ vec2 i = floor(p), f = fract(p); float d1 = 8., d2 = 8.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = vec2(x,y); vec2 o = h2(i+g); o = .5+.45*sin(T*sp + 6.2831*o);
    float d = length(g + o - f); if(d < d1){ d2 = d1; d1 = d; } else if(d < d2) d2 = d; }
  return d2 - d1; }
void main(){
  vec2 uv = gl_FragCoord.xy / R;                 // 0..1, y up
  float depth = 1.;
  vec2 q = vec2((uv.x - .5) * R.x / R.y, uv.y);
  if (P > .5) { float z = 1. / (uv.y * 2.2 + .35); q = vec2((uv.x - .5) * z * 1.6, z * 1.4); depth = clamp(1.25 - uv.y, 0., 1.); }
  q *= 4.2;
  float frame = floor(T * 12.);
  q += (h2(vec2(frame, 3.)) - .5) * .025 * (1. - D);            // hand-drawn boil between frames (off in duotone)
  vec2 wob = vec2(vn(q * .7 + T * .25), vn(q * .7 - T * .22)) - .5;
  q += wob * .5;
  float e1 = cell(q, .9), e2 = cell(q * 1.8 + 3.7, 1.2);
  float e1p = cell(q + vec2(.07, -.05), .9);                    // pink ink plate, out of register

  // tone: deep cobalt -> turquoise, posterized into a few flat steps with an ordered dither
  vec3 deep = vec3(.13,.24,.82), mid = vec3(.04,.6,.92), hi = vec3(.3,.9,.94);
  float t = smoothstep(.0, .75, P > .5 ? depth : uv.y * .4 + .45);
  t += (smoothstep(.3, 1., vn(q * .35 + T * .05)) - .5) * .35;
  vec2 px = floor(gl_FragCoord.xy / 2.);
  float d = bayer4(px);
  float lv = 4.;
  float tq = floor(clamp(t, 0., 1.) * lv + d) / lv;
  vec3 c = tq < .5 ? mix(deep, mid, tq * 2.) : mix(mid, hi, tq * 2. - 1.);

  // ink lines, with speckle where the ink didn't take
  float fade = P > .5 ? mix(.4, 1., depth) : 1.;
  // SO (0..1) softens the strands: wider, feathered edges, speckle fades into an even tint
  float speck = mix(step(.16, hs(px * 1.37 + 9.1)), .8, SO);
  float cy = clamp(smoothstep(mix(.1, .28, SO), .02 * (1. - SO), e1) + smoothstep(mix(.065, .2, SO), .0, e2) * .6 * (1. - .5 * SO), 0., 1.) * speck;
  float pk = smoothstep(mix(.12, .3, SO), .03 * (1. - SO), e1p) * mix(step(.22, hs(px * .91 + 4.7)), .75, SO);
  c = mix(c, vec3(1., .42, .74), pk * .6 * fade);              // pink plate first
  c = mix(c, vec3(.82, 1., 1.), cy * fade);                     // then the light cyan/white plate

  // paper: static tooth, lighter fibres
  float paper = hs(px * .5 + 1.3) * .5 + vn(gl_FragCoord.xy * vec2(.02, .25)) * .5;
  c *= .93 + .1 * paper;

  if (D > .5) {
    // duotone: only two inks on cream paper. Blue carries the water tone (dithered),
    // the light lines knock the blue out to bare paper, the pink plate overprints off-register.
    vec3 sheet = PA;   // clean stock, no fibres
    float blue = (1. - tq) * .9 + .1;
    blue *= 1. - cy;
    float pink = pk * .85 + smoothstep(.3, .0, e1p) * .12 * step(.5, d);
    vec3 inkB = IB, inkP = IP;
    if (SC > .5) c = 1. - (1. - sheet) * (1. - inkB * blue) * (1. - inkP * pink);   // light inks on dark stock
    else c = sheet * mix(vec3(1.), inkB, blue) * mix(vec3(1.), inkP, pink);
  }
  gl_FragColor = vec4(c, 1.);
}`;
const VS = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';

const items = [];
// inks for the duotone mode, as 0..1 rgb; set from the palette picker
// playback speed of the duotone pool (1 = normal); set by the slider
export const duoSpeed = { v: 1, soft: 0 };
export const duoInks = { blue: [0, .47, .75], pink: [1, .28, .69], paper: [.965, .94, .885], screen: 0 };

function setup(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  return { canvas, gl, uR: gl.getUniformLocation(pr, 'R'), uT: gl.getUniformLocation(pr, 'T'), uP: gl.getUniformLocation(pr, 'P'), uD: gl.getUniformLocation(pr, 'D'), uIB: gl.getUniformLocation(pr, 'IB'), uIP: gl.getUniformLocation(pr, 'IP'), uPA: gl.getUniformLocation(pr, 'PA'), uSC: gl.getUniformLocation(pr, 'SC'), uSO: gl.getUniformLocation(pr, 'SO'), duo: canvas.dataset.duo === '1', persp: canvas.dataset.persp === '1', seen: false, offset: Math.random() * 50, fps: +canvas.dataset.fps || 12, last: -1e9, t: 0 };
}

let io = null, running = false;
export function initCaustics(root = document) {
  root.querySelectorAll('canvas.caustic').forEach(addCaustic);
}
// register one more pool canvas (also for canvases made after load, like the match result's)
export function addCaustic(c) {
  if (items.some((i) => i.canvas === c)) return;
  const it = setup(c); if (!it) return;
  items.push(it);
  io = io || new IntersectionObserver((es) => es.forEach((e) => { const it = items.find((i) => i.canvas === e.target); if (it) it.seen = e.isIntersecting; }));
  io.observe(c);
  if (!running) { running = true; requestAnimationFrame(frame); }
}
function frame(now) {
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  for (let k = items.length - 1; k >= 0; k--) {
    const it = items[k];
    if (!it.canvas.isConnected) { io.unobserve(it.canvas); items.splice(k, 1); continue; }   // replaced (a new match result)
    if (!it.seen || !it.canvas.offsetParent) continue;          // hidden layout or off screen
    if (now - it.last < 1000 / it.fps - 2) continue;            // hold each drawing for a few screen frames
    // own clock, so speed changes don't jump the water
    it.t += Math.min(now - it.last, 250) / 1000 * (it.duo ? duoSpeed.v : 1);
    it.last = now;
    const w = Math.max(1, Math.round(it.canvas.clientWidth * dpr)), h = Math.max(1, Math.round(it.canvas.clientHeight * dpr));
    if (it.canvas.width !== w || it.canvas.height !== h) { it.canvas.width = w; it.canvas.height = h; }
    const gl = it.gl;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(it.uR, w, h); gl.uniform1f(it.uT, it.t + it.offset); gl.uniform1f(it.uP, it.persp ? 1 : 0); gl.uniform1f(it.uD, it.duo ? 1 : 0); gl.uniform3fv(it.uIB, duoInks.blue); gl.uniform3fv(it.uIP, duoInks.pink); gl.uniform3fv(it.uPA, duoInks.paper); gl.uniform1f(it.uSC, duoInks.screen); gl.uniform1f(it.uSO, it.duo ? duoSpeed.soft : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  requestAnimationFrame(frame);
}
