import * as THREE from 'three';
import { rng, lerp } from './util.js';

const NOISE = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+7.1; a*=.5; } return s; }`;

// The fire itself: three painted sheets at slightly different depths, so it has some body.
export function makeFire(scene, pos, builder, mats) {
  const group = new THREE.Group(); group.position.copy(pos); scene.add(group);
  const uni = { uT: { value: 0 }, uHeat: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } };
  const sheets = [];
  for (let k = 0; k < 3; k++) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...uni, uSeed: { value: k * 13.7 }, uK: { value: k } },
      transparent: true, depthWrite: false, blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vUv; uniform float uT,uSeed,uK,uHeat; uniform vec3 uTint; ${NOISE}
      void main(){
        vec2 p=vec2((vUv.x-.5)*2., vUv.y);
        float t=uT*(.95+.12*uK)+uSeed;
        p.x += (fbm(vec2(p.x*1.4, p.y*2.2-t*1.1))-.47)*.75*p.y;
        p.x += sin(t*1.3+p.y*4.)*.05*p.y;
        float tongues = fbm(vec2(p.x*2.6+uSeed, p.y*1.5-t*1.55));
        float wide = mix(.62,.86,uHeat)*sqrt(max(0.,1.-p.y))*(1.-.22*uK);
        float body = 1.-abs(p.x)/max(wide,.001);
        float f = body*1.15 + (tongues-.5)*1.5 - p.y*.95 + .12;
        f *= smoothstep(0.,.1,p.y);
        // stepped bands rather than a smooth ramp: reads as drawn, not rendered
        float a = smoothstep(.02,.09,f);
        vec3 c = vec3(.8,.1,.01);
        c = mix(c, vec3(1.5,.3,.02), smoothstep(.16,.24,f));
        c = mix(c, vec3(2.2,.78,.07), smoothstep(.36,.46,f));
        c = mix(c, vec3(2.9,1.75,.42), smoothstep(.62,.75,f));
        a *= mix(.96,.8,uK*.5);
        gl_FragColor = vec4(c*uTint*a, a*.95);
      }` });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), mat);
    m.position.z = .12 - k * .16; m.renderOrder = 5 + (2 - k);
    group.add(m); sheets.push(m);
  }

  // embers drifting up toward the rafters
  const N = 130, r = rng(5), seed = new Float32Array(N * 4), p0 = new Float32Array(N * 3);
  for (let i = 0; i < N * 4; i++) seed[i] = r();
  const eg = new THREE.BufferGeometry();
  eg.setAttribute('position', new THREE.BufferAttribute(p0, 3));
  eg.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const embers = new THREE.Points(eg, new THREE.ShaderMaterial({
    uniforms: { ...uni, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 seed; uniform float uT,uHeat,uPx; varying float vA;
      void main(){ float life=fract(uT*(.06+.09*seed.x)+seed.y); float h=life*life*.4+life;
        vec3 p=vec3((seed.z-.5)*.9,.35,(seed.w-.5)*.9);
        p.y+=h*mix(2.2,5.4,uHeat); p.x+=sin(uT*1.1+seed.x*40.)*.4*life+(seed.w-.5)*2.2*life; p.z+=cos(uT*.9+seed.z*30.)*.3*life;
        vA=(1.-life)*smoothstep(0.,.08,life)*step(seed.x,mix(.22,1.,uHeat));
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=uPx*(26.+26.*seed.w)/-mv.z; }`,
    fragmentShader: `varying float vA; uniform vec3 uTint; void main(){ float d=length(gl_PointCoord-.5);
      gl_FragColor=vec4(vec3(2.2,.85,.2)*uTint*smoothstep(.5,.0,d)*vA,1.); }` }));
  embers.frustumCulled = false; group.add(embers);

  const light = new THREE.PointLight(0xff9a48, 100, 0, 1.55);
  light.position.set(0, 2.3, .25); light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -.004; light.shadow.normalBias = .04;
  light.shadow.radius = 5; light.shadow.camera.near = 1.2; light.shadow.camera.far = 24;
  light.shadow.autoUpdate = false; light.shadow.needsUpdate = true;
  group.add(light);

  // stone ring + logs
  const sr = rng(31);
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 13; i++) {
    const a = (i + ring * .5) / 13 * Math.PI * 2, rad = 1.02 - ring * .04;
    const g = new THREE.DodecahedronGeometry(.25, 1), q = g.attributes.position;
    for (let j = 0; j < q.count; j++) {
      const n = 1 + Math.sin(q.getX(j) * 19 + i) * .07 + Math.sin(q.getY(j) * 23 + i * 2) * .06;
      q.setXYZ(j, q.getX(j) * n * 1.05, q.getY(j) * n * .66, q.getZ(j) * n * .9);
    }
    g.computeVertexNormals();
    const tone = .62 + sr() * .5;
    builder.add(g, mats.stone, pos.x + Math.cos(a) * rad, pos.y + .13 + ring * .23, pos.z + Math.sin(a) * rad,
      { ry: -a + Math.PI / 2, rz: (sr() - .5) * .2, tint: new THREE.Color(.36, .32, .3).multiplyScalar(tone) });
  }
  builder.add(new THREE.CylinderGeometry(.95, .95, .06, 30), mats.ash, pos.x, pos.y + .05, pos.z);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + .3;
    builder.add(new THREE.CylinderGeometry(.09, .12, 1.15, 9), mats.bark, pos.x + Math.cos(a) * .3, pos.y + .5, pos.z + Math.sin(a) * .3,
      { ry: -a, rz: .62 });
  }
  const coals = new THREE.Mesh(new THREE.CircleGeometry(.78, 30).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uT; uniform vec3 uTint; ${NOISE}
      void main(){ float d=length(vUv-.5)*2.; float n=fbm(vUv*9.+vec2(0.,uT*.06)); n=smoothstep(.42,.75,n)*(1.-d);
      gl_FragColor=vec4(vec3(2.6,.5,.06)*uTint*n*1.2,1.); }` }));
  coals.position.y = .14; group.add(coals);

  return {
    light, uni, group, embers,
    update(t, heat, camera) {
      uni.uT.value = t; uni.uHeat.value = heat;
      const w = lerp(1.3, 2.35, heat), h = lerp(1.0, 2.75, heat);
      for (const s of sheets) { s.scale.set(w, h, 1); s.position.y = .16; }
      const fl = 1 + Math.sin(t * 9.1) * .035 + Math.sin(t * 13.7 + 1) * .03 + Math.sin(t * 4.3) * .04;
      light.intensity = lerp(22, 52, heat) * fl;
      light.color.setRGB(1, lerp(.44, .5, heat), lerp(.14, .18, heat)).multiply(uni.uTint.value);
    },
  };
}

// Every candle and lantern flame in one draw call, plus a soft halo on each.
export function makeFlames(scene, list) {
  const N = list.length, pos = new Float32Array(N * 3), dat = new Float32Array(N * 2), r = rng(3);
  list.forEach((c, i) => { pos.set([c.x, c.y, c.z], i * 3); dat.set([r() * 40, c.s || 1], i * 2); });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('dat', new THREE.BufferAttribute(dat, 2));
  const uni = { uT: { value: 0 }, uPx: { value: 1 }, uLit: { value: 0 } };
  const vert = size => `attribute vec2 dat; uniform float uT,uPx,uLit; varying float vS; varying float vL;
    void main(){ vS=dat.x; float on=smoothstep(0.,.08,uLit-fract(dat.x*7.31)*.75+.12); vL=on*(.86+.14*sin(uT*7.+dat.x*9.)*sin(uT*3.1+dat.x));
    vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=uPx*${size}*dat.y/-mv.z; }`;
  const flame = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, vertexShader: vert('340.'),
    fragmentShader: `varying float vS,vL; uniform float uT; void main(){ vec2 p=gl_PointCoord-vec2(.5,.62); p.y=-p.y;
      p.x+=sin(uT*5.+vS)*.05*(p.y+.2); float w=.15*(1.-smoothstep(-.1,.46,p.y));
      float d=length(vec2(p.x,min(p.y,0.)))/max(w,.001)*(p.y<0.?1.1:1.);
      float f=1.-smoothstep(.7,1.,d); float core=1.-smoothstep(.0,.75,d);
      gl_FragColor=vec4((vec3(1.4,.6,.13)*f+vec3(1.4,1.2,.7)*core)*vL,1.); }` }));
  const halo = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.AdditiveBlending, vertexShader: vert('1750.'),
    fragmentShader: `varying float vL; void main(){ float d=length(gl_PointCoord-.5)*2.; float f=pow(max(0.,1.-d),2.6);
      gl_FragColor=vec4(vec3(1.,.46,.13)*f*.2*vL,1.); }` }));
  flame.renderOrder = 8; halo.renderOrder = 7;
  scene.add(flame, halo);
  return uni;
}

// Snow outside the glass, in two sizes.
export function makeSnow(scene) {
  const N = 900, r = rng(11), pos = new Float32Array(N * 3), s = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos.set([(r() - .5) * 8, r() * 9, -6.8 - r() * 3.6], i * 3); s[i] = r(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('s', new THREE.BufferAttribute(s, 1));
  const uni = { uT: { value: 0 }, uPx: { value: 1 } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false,
    vertexShader: `attribute float s; uniform float uT,uPx; varying float vA; void main(){ vec3 p=position;
      p.y=mod(p.y-uT*(.32+.4*s),9.); p.x+=sin(uT*.5+s*60.)*.35+sin(uT*.17+p.y)*.2; vA=.45+.5*s;
      vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=uPx*(50.+95.*s*s)/-mv.z; }`,
    fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(.86,.93,1.,smoothstep(.5,.12,d)*vA); }` }));
  m.frustumCulled = false; scene.add(m);
  return uni;
}
