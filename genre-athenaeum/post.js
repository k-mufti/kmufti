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
      uPx: { value: new THREE.Vector2() }, uDim: { value: 0 }, uNear: { value: camera.near }, uFar: { value: camera.far } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tScene,tDepth; uniform vec2 uPx; uniform float uNear,uFar,uDim;
      float D(vec2 o){ float z=texture2D(tDepth,vUv+o*uPx).x*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
      void main(){
        vec3 c=texture2D(tScene,vUv).rgb;
        if(!(c.r>=0.&&c.g>=0.&&c.b>=0.)) c=vec3(0.); c=min(c,vec3(40.));   // one bad pixel would black out the bloom
        float d=D(vec2(0)); 
        // second derivative of 1/depth is zero on any flat plane, so only true creases and outlines draw
        float i=1./d, h=1./D(vec2(1,0))+1./D(vec2(-1,0))-2.*i, v=1./D(vec2(0,1))+1./D(vec2(0,-1))-2.*i;
        float e=smoothstep(.0011,.006,(abs(h)+abs(v))*d);
        float lum=dot(c,vec3(.3,.59,.11));
        e*=.62*(1.-smoothstep(.35,1.1,lum))*(1.-smoothstep(24.,30.,d));
        c=mix(c,c*vec3(.2,.13,.1),e);
        // the ending: everything behind the title sinks back, though the flames keep most of their light
        c*=mix(1.,mix(.3,.75,smoothstep(.8,1.8,lum)),uDim*smoothstep(13.6,14.6,d));
        gl_FragColor=vec4(c,1.);
      }` }));
  composer.addPass(ink);
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4),   .3, .6, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uCold: { value: 0 }, uRush: { value: 0 }, uGlow: { value: 0 }, uHue: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uRush,uGlow,uCold; uniform vec3 uHue;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb;
        if(uRush>.002){                                        // the rush: everything streaks toward the middle and the colors split
          vec2 dir=vUv-vec2(.5,.48); float far=smoothstep(.02,.62,length(dir)); float reach=uRush*(.015+.06*far), j=h(gl_FragCoord.xy*.013);
          vec3 acc=vec3(0.); float tot=0.;
          for(int i=0;i<18;i++){ float k=(float(i)+j)/18.; float w=1.-k*.65; vec2 o=dir*reach*k; float ca=1.+.1*uRush;
            acc+=w*vec3(texture2D(tDiffuse,vUv-o*ca).r,texture2D(tDiffuse,vUv-o).g,texture2D(tDiffuse,vUv-o*(2.-ca)).b); tot+=w; }
          c=mix(c,acc/tot,min(1.,uRush*3.));
        }
        if(uGlow>.002){ float g0=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g0),c,1.+.28*uGlow)*(1.+.12*uGlow); vec2 e=vUv-.5; c+=uHue*dot(e,e)*.65*uGlow; }
        float l=dot(c,vec3(.3,.59,.11));
        c=mix(c,vec3(l)*vec3(1.1,.97,.78),.14);              // a little sepia
        c+=vec3(.022,.011,.004)*(1.-l);                       // shadows never go dead black
        vec2 q=vUv-.5; c*=1.-dot(q,q)*.75;
        // an unsorted library is cold: blue-grey where no fire reaches, and the corners go dark. Anything warm keeps its color.
        float warm=clamp((c.r-c.b)*2.6-.1,0.,1.)*smoothstep(.1,.45,l);
        c=mix(c,vec3(l)*vec3(.66,.9,1.24),uCold*.48*(1.-warm));
        float far=length(q*vec2(1.12,1.)); c*=1.-uCold*(.04+.6*smoothstep(.28,.78,far));
        c+=(h(vUv*vec2(1920.,1080.))-.5)*.022;               // paper tooth
        gl_FragColor=vec4(c,1.); }` });
  composer.addPass(grade);
  return {
    bloom,
    cold(v) { grade.uniforms.uCold.value = v; },
    dim(v) { ink.material.uniforms.uDim.value = v; },
    rush(blur, glow, hue) { const u = grade.uniforms; u.uRush.value = blur; u.uGlow.value = glow; if (hue) u.uHue.value.copy(hue); },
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
