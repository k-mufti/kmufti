import * as THREE from 'three';
import { rng, lerp, clamp, stone } from './util.js';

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

  // sparks: tiny, hot, thrown up in bursts, streaking along their own path and dying red
  const N = 240, r = rng(5), seed = new Float32Array(N * 4), kin = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { seed.set([r(), r(), r(), r()], i * 4); kin.set([Math.floor(r() * 11) / 11 + r() * .035, r() ** 3], i * 2); }
  const eg = new THREE.InstancedBufferGeometry(); eg.instanceCount = N;
  eg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); eg.setIndex([0, 1, 2, 0, 2, 3]);
  eg.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); eg.setAttribute('kin', new THREE.InstancedBufferAttribute(kin, 2));
  const embers = new THREE.Mesh(eg, new THREE.ShaderMaterial({
    uniforms: { ...uni, uPx: { value: 1 }, uAspect: { value: 1.78 }, uPulse: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 seed; attribute vec2 kin; uniform float uT,uHeat,uPx,uAspect; varying float vL,vA; varying vec2 vQ;
      vec3 at(float life){ float rise=1.-pow(1.-life,2.2); float a=seed.z*6.283; float H=mix(1.1,3.6,uHeat)*(.35+.9*seed.w);
        vec3 p=vec3(cos(a)*.3,.45,sin(a)*.22); p.y+=rise*H;
        float sw=life*(5.+7.*seed.x)+seed.y*30.;
        p.x+=cos(a)*life*(.25+.6*seed.y)+sin(sw)*.16*life+sin(sw*2.7+1.)*.07*life;
        p.z+=sin(a)*life*.35+cos(sw*1.3)*.12*life; p.y-=life*life*life*.25*seed.x; return p; }
      void main(){ float period=1.7+kin.x*2.6; float cyc=uT/period+kin.x*7.; float life=fract(cyc); float run=floor(cyc);
        float lucky=fract(sin(run*12.9+seed.x*78.2)*43758.5);
        float L=min(1.,life*(1.3+seed.y)); vL=L; float on=step(lucky,mix(.16,.62,uHeat))*step(life*(1.3+seed.y),1.);
        vA=on*smoothstep(0.,.03,life)*pow(1.-L,.7)*(.55+.45*step(.35,fract(sin(floor(uT*17.+seed.w*50.)*3.7+seed.x*91.)*917.)));
        vec4 a=projectionMatrix*modelViewMatrix*vec4(at(L),1.), b=projectionMatrix*modelViewMatrix*vec4(at(max(0.,L-.022-.012*seed.x)),1.);
        vec2 A=a.xy/a.w,B=b.xy/b.w; vec2 d=(A-B)*vec2(uAspect,1.); float len=length(d); d=len>1e-5?d/len:vec2(0.,1.);
        vec2 nrm=vec2(-d.y,d.x); float w=uPx*(.6+1.9*kin.y)*(1.-.45*L);
        vec2 c=mix(B,A,position.y*.5+.5); c+=(d*position.y*w+nrm*position.x*w)/vec2(uAspect,1.);
        vQ=position.xy; gl_Position=vec4(c*a.w,a.z,a.w); }`,
    fragmentShader: `varying float vL,vA; varying vec2 vQ; uniform vec3 uTint; void main(){ float side=max(0.,1.-abs(vQ.x)), tail=smoothstep(-1.,.75,vQ.y)*smoothstep(1.,.7,vQ.y);
      float f=pow(side,1.6)*tail; vec3 c=mix(vec3(3.2,1.35,.28),vec3(2.4,.5,.04),smoothstep(0.,.3,vL)); c=mix(c,vec3(1.1,.09,.01),smoothstep(.35,.9,vL));
      gl_FragColor=vec4(c*uTint*f*vA,1.); }` }));
  embers.frustumCulled = false; embers.renderOrder = 9; group.add(embers);

  const light = new THREE.PointLight(0xff9a48, 100, 0, 1.55);
  light.position.set(0, 2.3, .25); light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -.004; light.shadow.normalBias = .04;
  light.shadow.radius = 5; light.shadow.camera.near = 1.2; light.shadow.camera.far = 24;
  light.shadow.autoUpdate = false; light.shadow.needsUpdate = true;
  group.add(light);

  // a hearth of flat slabs, a ring of fieldstones two courses high, and pebbles in the gaps
  const sr = rng(31);
  const soot = v => {
    const d = Math.hypot(v.x - pos.x, v.z - pos.z);
    return clamp(lerp(.16, 1, clamp((d - .72) / .42))) * lerp(.4, 1, clamp(v.y / .2));   // scorched inside, shaded at the foot
  };
  const TONES = [[.25, .235, .225], [.215, .205, .205], [.29, .255, .225], [.235, .21, .185], [.2, .2, .21]];
  const lay = (seed, a, rad, y, sx, sy, sz, det) => builder.add(stone(seed, sx, sy, sz, det), mats.stone,
    pos.x + Math.cos(a) * rad, pos.y + y, pos.z + Math.sin(a) * rad,
    { ry: -a + Math.PI / 2 + (sr() - .5) * .3, rz: (sr() - .5) * .22, rx: (sr() - .5) * .2, tint: new THREE.Color(...TONES[Math.floor(sr() * 5)]).multiplyScalar(1.3), vary: .3, shade: soot });
  const course = (seed, rad, y, sizes, hgt) => {
    const total = sizes.reduce((m, n) => m + n); let a = sr() * 6;
    sizes.forEach((w, i) => {
      const span = w / total * Math.PI * 2, len = span * rad * .5;
      lay(seed + i, a + span / 2, rad + (sr() - .5) * .07, y + (sr() - .5) * .03, len * 1.12, hgt * (.88 + sr() * .3), .2 + sr() * .06);
      a += span;
    });
  };
  course(100, 1.1, .17, [1.1, .8, 1.2, .9, 1.05, .75, 1.2, 1, .8, 1.15, .95, 1.1, .85, 1.1, .9], .2);
  course(200, 1.03, .43, [1, 1.2, .8, 1.1, .9, 1.2, .8, 1.1, 1.15, .85, 1, 1.15, .9], .15);
  for (let i = 0; i < 34; i++) { const z = .045 + sr() * .06; lay(300 + i, sr() * 6.3, 1.34 + sr() * .2, z * .5, z * 1.3, z * .8, z, 3); }
  for (let i = 0; i < 11; i++) lay(400 + i, i / 11 * 6.283 + .2, 1.2, .02, .36, .04, .3, 5);
  builder.add(new THREE.CylinderGeometry(1, 1, .06, 30), mats.ash, pos.x, pos.y + .05, pos.z);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + .3;
    builder.add(stone(500 + i, .105, .58, .105, 7), mats.bark, pos.x + Math.cos(a) * .3, pos.y + .5, pos.z + Math.sin(a) * .3,
      { ry: -a, rz: .62, shade: v => lerp(1, .35, clamp((v.y - .3) / .6)) });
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
  for (let i = 0; i < N; i++) { pos.set([(r() - .5) * 8, r() * 9, -6.7 - r() * 4.6], i * 3); s[i] = r(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('s', new THREE.BufferAttribute(s, 1));
  const uni = { uT: { value: 0 }, uPx: { value: 1 } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false,
    vertexShader: `attribute float s; uniform float uT,uPx; varying float vA; void main(){ vec3 p=position;
      p.y=mod(p.y-uT*(.32+.4*s),9.); p.x+=sin(uT*.5+s*60.)*.35+sin(uT*.17+p.y)*.2; vA=.16+.42*s;
      vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=uPx*(38.+70.*s*s)/-mv.z; }`,
    fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(.62,.72,.82,smoothstep(.5,.0,d)*vA); }` }));
  m.frustumCulled = false; scene.add(m);
  return uni;
}
