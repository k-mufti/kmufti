import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Ink lines from depth, a bloom for the candles, then a storybook grade.
export function makePost(renderer, scene, camera) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const composer = new EffectComposer(renderer);
  const ink = new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, tScene: { value: rt.texture }, tDepth: { value: rt.depthTexture },
      uPx: { value: new THREE.Vector2() }, uNear: { value: camera.near }, uFar: { value: camera.far } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tScene,tDepth; uniform vec2 uPx; uniform float uNear,uFar;
      float D(vec2 o){ float z=texture2D(tDepth,vUv+o*uPx).x*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
      void main(){
        vec3 c=texture2D(tScene,vUv).rgb;
        float d=D(vec2(0)); 
        // second derivative of 1/depth is zero on any flat plane, so only true creases and outlines draw
        float i=1./d, h=1./D(vec2(1,0))+1./D(vec2(-1,0))-2.*i, v=1./D(vec2(0,1))+1./D(vec2(0,-1))-2.*i;
        float e=smoothstep(.0011,.006,(abs(h)+abs(v))*d);
        float lum=dot(c,vec3(.3,.59,.11));
        e*=.62*(1.-smoothstep(.35,1.1,lum))*(1.-smoothstep(24.,30.,d));
        c=mix(c,c*vec3(.2,.13,.1),e);
        gl_FragColor=vec4(c,1.);
      }` }));
  composer.addPass(ink);
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4),   .3, .6, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uT: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uT;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb;
        float l=dot(c,vec3(.3,.59,.11));
        c=mix(c,vec3(l)*vec3(1.1,.97,.78),.14);              // a little sepia
        c+=vec3(.022,.011,.004)*(1.-l);                       // shadows never go dead black
        vec2 q=vUv-.5; c*=1.-dot(q,q)*.75;
        c+=(h(vUv*vec2(1920.,1080.))-.5)*.022;               // paper tooth
        gl_FragColor=vec4(c,1.); }` });
  composer.addPass(grade);
  return {
    bloom,
    resize(w, h, dpr) {
      rt.setSize(w * dpr, h * dpr);
      composer.setPixelRatio(dpr); composer.setSize(w, h);
      ink.material.uniforms.uPx.value.set(1 / (w * dpr), 1 / (h * dpr));
    },
    render() {
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
      renderer.setRenderTarget(null); composer.render();
    },
  };
}
