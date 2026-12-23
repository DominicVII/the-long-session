// Renderer, post-processing chain, quality tiers and dynamic resolution.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { clamp } from '../util.js';

export const QUALITY = {
  low:    { pr: 0.7, ao: false, bloom: false, shadow: 1024, soft: false, msaa: 0, crowd: 40,  far: 220, lights: 4 },
  medium: { pr: 1.0, ao: false, bloom: true,  shadow: 2048, soft: true,  msaa: 2, crowd: 70,  far: 320, lights: 6 },
  high:   { pr: 1.25, ao: true, bloom: true,  shadow: 2048, soft: true,  msaa: 4, crowd: 100, far: 420, lights: 8 },
  ultra:  { pr: 2.0, ao: true,  bloom: true,  shadow: 4096, soft: true,  msaa: 4, crowd: 140, far: 600, lights: 8 },
};

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uVignette: { value: 0.32 }, uGrain: { value: 0.035 },
    uSat: { value: 0.98 }, uContrast: { value: 1.04 }, uTint: { value: new THREE.Vector3(1, 1, 1) },
    uFlash: { value: 0 }, uHurt: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uCA: { value: 0.0012 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uVignette, uGrain, uSat, uContrast, uFlash, uHurt, uCA; uniform vec3 uTint; uniform vec2 uRes;
    varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float r2 = dot(c,c);
      vec2 off = c * uCA * (1.0 + r2*4.0);
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + off).r; col.g = texture2D(tDiffuse, vUv).g; col.b = texture2D(tDiffuse, vUv - off).b;
      float l = dot(col, vec3(0.2126,0.7152,0.0722));
      col = mix(vec3(l), col, uSat);
      col = (col - 0.5) * uContrast + 0.5;
      col *= uTint;
      col = mix(col, vec3(1.0, 0.97, 0.94), clamp(uFlash,0.0,1.0)*0.55);
      col *= 1.0 - uVignette * smoothstep(0.12, 0.75, r2*2.2);
      col = mix(col, col*vec3(1.0,0.55,0.5), uHurt * smoothstep(0.1,0.6,r2*2.0));
      float g = h(vUv*uRes + fract(uTime*7.13)*vec2(91.7,37.1)) - 0.5;
      col += g * uGrain * (1.0 - l*0.6);
      gl_FragColor = vec4(clamp(col,0.0,1.0), 1.0);
    }`,
};

export class Renderer {
  constructor(canvas, qualityName) {
    this.canvas = canvas;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.localClippingEnabled = true;   // the state car's coachwork is cut away behind the windscreen when you sit inside it
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;   // keeps skin warm and stone true, where AgX greyed them
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.info.autoReset = true;
    this.maxDPR = Math.min(window.devicePixelRatio || 1, 2);
    this.scale = 1; // dynamic resolution scale (0.5..1)
    this.ft = 16; this._acc = 0; this._n = 0; this._lastAdjust = 0;
    this.autoRes = true;
    // when even the lowest resolution is too slow, quality steps down a tier (see track); main.js says when that is allowed
    this.canDrop = () => false; this.onDrop = null; this._slow = 0; this._t0 = 0; this._lastDrop = 0;
    this.setQuality(qualityName);
  }

  setQuality(name) {
    this.qualityName = QUALITY[name] ? name : 'high';
    this.q = QUALITY[this.qualityName];
    this.r.shadowMap.type = this.q.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.r.shadowMap.needsUpdate = true;
    this.scale = 1;
    if (this.scene) this.buildComposer(this.scene, this.camera);
  }

  pixelRatio() { return clamp(this.q.pr * this.scale, 0.45, this.maxDPR) ; }

  buildComposer(scene, camera) {
    this.scene = scene; this.camera = camera;
    if (this.composer) { this.composer.dispose?.(); }
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight);
    const pr = this.pixelRatio();
    this.r.setPixelRatio(pr);
    this.r.setSize(w, h, false);
    const rt = new THREE.WebGLRenderTarget(w * pr, h * pr, { type: THREE.HalfFloatType, samples: this.q.msaa });
    // the ambient occlusion reads the depth the main pass already drew, so the scene is drawn once, not twice
    if (this.q.ao) rt.depthTexture = new THREE.DepthTexture(w * pr, h * pr);
    const c = this.composer = new EffectComposer(this.r, rt);
    c.setPixelRatio(pr); c.setSize(w, h);
    c.addPass(new RenderPass(scene, camera));
    this.ao = null;
    if (this.q.ao) {
      const ao = this.ao = new GTAOPass(scene, camera, w, h);
      ao.setGBuffer(rt.depthTexture);   // normals come from that depth as well
      const draw = ao.render.bind(ao);
      ao.render = (r, wb, rb, dt, mask) => {   // the composer swaps its two targets: read the depth of the one drawn into this frame
        const d = rb.depthTexture;
        if (d && ao.depthTexture !== d) { ao.depthTexture = d; ao.gtaoMaterial.uniforms.tDepth.value = d; ao.pdMaterial.uniforms.tDepth.value = d; }
        draw(r, wb, rb, dt, mask);
      };
      const size = ao.setSize.bind(ao);
      ao.setSize = (W, H) => size(Math.max(1, Math.round(W * 0.5)), Math.max(1, Math.round(H * 0.5)));   // shading at half size, laid back over the full picture
      ao.output = GTAOPass.OUTPUT.Default;
      ao.blendIntensity = 0.85;
      ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: this.qualityName === 'ultra' ? 16 : 10 });
      ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
      c.addPass(ao);
    }
    this.bloom = null;
    if (this.q.bloom) {
      this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.32, 0.55, 0.92);
      c.addPass(this.bloom);
    }
    c.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    this.grade.uniforms.uRes.value.set(w * pr, h * pr);
    c.addPass(this.grade);
  }

  resize() {
    if (!this.composer) return;
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight);
    const pr = this.pixelRatio();
    this.r.setPixelRatio(pr);
    this.r.setSize(w, h, false);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.grade.uniforms.uRes.value.set(w * pr, h * pr);
    if (this.camera) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  }

  // Called every frame with the real frame time in ms.
  track(ms, now) {
    this.ft = this.ft * 0.95 + ms * 0.05;
    if (!this._t0) this._t0 = now;
    // still slow with the resolution at its floor: give up a tier of quality, at most once in 20 seconds
    if (now - this._t0 > 15000 && this.scale <= 0.56 && this.canDrop()) {
      this._slow = this.ft > 1000 / 28 ? this._slow + ms : Math.max(0, this._slow - ms * 2);
      const order = Object.keys(QUALITY), i = order.indexOf(this.qualityName);
      if (this._slow > 10000 && now - this._lastDrop > 20000 && i > 0) {
        this._slow = 0; this._lastDrop = now;
        this.setQuality(order[i - 1]); this.resize(); this.onDrop?.(this.qualityName);
      }
    } else this._slow = 0;
    if (!this.autoRes || now - this._lastAdjust < 2000) return;
    this._lastAdjust = now;
    const target = 1000 / 55;
    let s = this.scale;
    if (this.ft > target * 1.25 && s > 0.55) s = Math.max(0.55, s - 0.1);
    else if (this.ft < target * 0.8 && s < 1) s = Math.min(1, s + 0.05);
    if (s !== this.scale) { this.scale = s; this.resize(); }
  }

  render(dt, t) {
    this.grade.uniforms.uTime.value = t;
    this.composer.render(dt);
  }
}
