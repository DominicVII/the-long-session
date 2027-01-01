// Renderer, post-processing chain, quality tiers and budget-aware adaptive resolution/effects.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { clamp } from '../util.js';
import { patchPCSS, AerialPerspectiveShader, aaaUniforms } from './aaa.js';

patchPCSS(THREE);

export const QUALITY = {
  low:    { pr: 0.75, ao: false, bloom: false, atmo: false, pcss: 1.0, skyTier: 0, foliageSSS: 0, waterDetail: 0, shadow: 1024, soft: false, msaa: 0, crowd: 40,  far: 220, lights: 4,  shadowSpan: 55,  lodScale: 0.65, faceDetailDist: 8,  npcMidHz: 8,  npcFarHz: 2 },
  medium: { pr: 1.0,  ao: false, bloom: false, atmo: false, pcss: 1.0, skyTier: 0, foliageSSS: 0, waterDetail: 0, shadow: 1536, soft: true,  msaa: 2, crowd: 70,  far: 320, lights: 6,  shadowSpan: 72,  lodScale: 0.85, faceDetailDist: 12, npcMidHz: 10, npcFarHz: 3 },
  high:   { pr: 1.25, ao: true,  bloom: true,  atmo: true,  pcss: 2.2, skyTier: 1, foliageSSS: 1, waterDetail: 1, shadow: 2048, soft: true,  msaa: 4, crowd: 100, far: 440, lights: 8,  shadowSpan: 88,  lodScale: 1.0,  faceDetailDist: 16, npcMidHz: 12, npcFarHz: 3 },
  ultra:  { pr: 1.5,  ao: true,  bloom: true,  atmo: true,  pcss: 3.4, skyTier: 2, foliageSSS: 1, waterDetail: 1, shadow: 3072, soft: true,  msaa: 4, crowd: 140, far: 600, lights: 10, shadowSpan: 112, lodScale: 1.25, faceDetailDist: 20, npcMidHz: 15, npcFarHz: 4 },
};

// Citizen hooks for the citizens-depth branch: faceDetailDist = metres within which high face detail (ARKit-52) runs;
// npcMidHz / npcFarHz = pose update rate for mid-range and distant people. Read by that branch after merge; unused here.
export const TIER_ORDER = ['low', 'medium', 'high', 'ultra'];

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uVignette: { value: 0.28 }, uGrain: { value: 0.028 },
    uSat: { value: 1.03 }, uContrast: { value: 1.02 }, uTint: { value: new THREE.Vector3(1.01, 1.0, 0.985) },
    uFlash: { value: 0 }, uHurt: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uCA: { value: 0.0009 },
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
      col *= 1.0 - uVignette * smoothstep(0.14, 0.78, r2*2.2);
      col = mix(col, col*vec3(1.0,0.55,0.5), uHurt * smoothstep(0.1,0.6,r2*2.0));
      float g = h(vUv*uRes + fract(uTime*7.13)*vec2(91.7,37.1)) - 0.5;
      col += g * uGrain * (1.0 - l*0.6);
      gl_FragColor = vec4(clamp(col,0.0,1.0), 1.0);
    }`,
};

export class Renderer {
  constructor(canvas, qualitySetting) {
    this.canvas = canvas;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.localClippingEnabled = true;   // the state car's coachwork is cut away behind the windscreen when you sit inside it
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.AgXToneMapping ?? THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.06;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.info.autoReset = true;
    r.xr.enabled = true;   // [WebXR]
    this.maxDPR = Math.min(window.devicePixelRatio || 1, 2);
    this.scale = 1; // dynamic resolution scale (0.6..1)
    this.ft = 16; this._lastAdjust = 0; this._overMs = 0; this._underMs = 0;
    this.autoRes = true;
    this.mode = 'auto';        // persisted setting: 'auto' | 'low' | 'medium' | 'high' | 'ultra'
    this._ceiling = 'high';    // highest tier adaptive quality may restore to
    this.canDrop = () => false;
    this.onDrop = null;
    this.onQualityChange = null;
    this._slow = 0; this._t0 = 0; this._lastDrop = 0;
    this._rt = null;
    this.setQuality(qualitySetting);
  }

  setQuality(setting, { internal = false } = {}) {
    if (!internal) {
      if (setting === 'auto') {
        this.mode = 'auto';
        this._ceiling = 'high';
        this.qualityName = 'high';
      } else {
        const valid = QUALITY[setting] ? setting : 'high';
        this.mode = valid;
        this._ceiling = valid;
        this.qualityName = valid;
      }
    } else {
      this.qualityName = QUALITY[setting] ? setting : 'medium';
    }
    this.q = QUALITY[this.qualityName];
    aaaUniforms.uFoliageSSS.value = this.q.foliageSSS || 0;
    aaaUniforms.uWaterDetail.value = this.q.waterDetail || 0;
    aaaUniforms.uSkyTier.value = this.q.skyTier || 0;
    this.r.toneMapping = this.q.skyTier > 0 ? (THREE.AgXToneMapping ?? THREE.ACESFilmicToneMapping) : THREE.ACESFilmicToneMapping;
    this.r.toneMappingExposure = this.q.skyTier > 0 ? 1.06 : 1.04;
    this.r.shadowMap.type = this.q.soft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.r.shadowMap.needsUpdate = true;
    this.scale = 1;
    this._overMs = 0;
    this._underMs = 0;
    if (this.scene) this.buildComposer(this.scene, this.camera);
    this.onQualityChange?.(this.qualityName, this.q);
  }

  pixelRatio() { return clamp(this.q.pr * this.scale, 0.5, this.maxDPR); }

  buildComposer(scene, camera) {
    this.scene = scene; this.camera = camera;
    if (this.ao) { this.ao.dispose?.(); this.ao = null; }
    if (this.atmoPass) { this.atmoPass.dispose?.(); this.atmoPass = null; }
    if (this.bloom) { this.bloom.dispose?.(); this.bloom = null; }
    if (this.composer) { this.composer.dispose?.(); this.composer = null; }
    if (this._rt) {
      if (this._rt.depthTexture) this._rt.depthTexture.dispose();
      this._rt.dispose();
      this._rt = null;
    }
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight);
    const pr = this.pixelRatio();
    this.r.setPixelRatio(pr);
    this.r.setSize(w, h, false);
    const rt = this._rt = new THREE.WebGLRenderTarget(Math.max(1, Math.round(w * pr)), Math.max(1, Math.round(h * pr)), {
      type: THREE.HalfFloatType,
      samples: this.q.msaa,
    });
    // the ambient occlusion reads the depth the main pass already drew, so the scene is drawn once, not twice
    if (this.q.ao) rt.depthTexture = new THREE.DepthTexture(rt.width, rt.height);
    const c = this.composer = new EffectComposer(this.r, rt);
    c.setPixelRatio(pr); c.setSize(w, h);
    c.addPass(new RenderPass(scene, camera));
    this.ao = null;
    if (this.q.ao) {
      const ao = this.ao = new GTAOPass(scene, camera, w, h);
      ao.setGBuffer(rt.depthTexture);
      const draw = ao.render.bind(ao);
      ao.render = (r, wb, rb, dt, mask) => {
        const d = rb.depthTexture;
        if (d && ao.depthTexture !== d) { ao.depthTexture = d; ao.gtaoMaterial.uniforms.tDepth.value = d; ao.pdMaterial.uniforms.tDepth.value = d; }
        draw(r, wb, rb, dt, mask);
      };
      const size = ao.setSize.bind(ao);
      ao.setSize = (W, H) => size(Math.max(1, Math.round(W * 0.5)), Math.max(1, Math.round(H * 0.5)));
      ao.output = GTAOPass.OUTPUT.Default;
      ao.blendIntensity = 0.72;
      ao.updateGtaoMaterial({ radius: 0.42, distanceExponent: 1.4, thickness: 1.15, scale: 1.0, samples: this.qualityName === 'ultra' ? 14 : 8 });
      ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 10 });
      c.addPass(ao);
    }
    this.atmoPass = null;
    if (this.q.atmo && rt.depthTexture) {
      const ap = this.atmoPass = new ShaderPass(AerialPerspectiveShader);
      ap.uniforms.tDepth.value = rt.depthTexture;
      const apDraw = ap.render.bind(ap);
      ap.render = (r, wb, rb, dt, mask) => {
        if (this._rt?.depthTexture) ap.uniforms.tDepth.value = this._rt.depthTexture;
        const cam = this.camera;
        if (cam) {
          ap.uniforms.uInvViewProj.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
          ap.uniforms.uCamPos.value.copy(cam.position);
          const n = cam.near || 0.15, f = cam.far || 440;
          const zNdc = (f + n) / (f - n) - (2 * f * n) / ((f - n) * 48.0);
          ap.uniforms.uMinDepth.value = clamp(zNdc * 0.5 + 0.5, 0.0, 0.999);
        }
        apDraw(r, wb, rb, dt, mask);
      };
      c.addPass(ap);
    }
    this.bloom = null;
    if (this.q.bloom) {
      this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.22, 0.55, 0.96);
      c.addPass(this.bloom);
    }
    c.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    this.grade.uniforms.uRes.value.set(w * pr, h * pr);
    this.grade.uniforms.uCA.value = this.q.skyTier > 0 ? 0.0007 : 0.0;
    this.grade.uniforms.uGrain.value = this.q.skyTier > 0 ? 0.022 : 0.0;
    c.addPass(this.grade);
  }

  resize() {
    if (!this.composer || this.r.xr?.isPresenting) return;   // [WebXR]
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight);
    const pr = this.pixelRatio();
    this.r.setPixelRatio(pr);
    this.r.setSize(w, h, false);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.grade.uniforms.uRes.value.set(w * pr, h * pr);
    if (this.camera) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  }

  // Called every frame with the real frame time in ms. Zero allocations.
  // Enforces 60 FPS target: anything above Medium auto-downgrades effects (AO -> Bloom -> tier) before costing FPS.
  track(ms, now) {
    const clamped = Math.min(ms, 120);
    this.ft = this.ft * 0.92 + clamped * 0.08;
    if (this.r.xr?.isPresenting) return;   // [WebXR]
    if (!this._t0) this._t0 = now;
    if (!this.autoRes) return;

    const target = 1000 / 58; // ~17.2 ms budget (headroom for steady 60 FPS)
    const idx = TIER_ORDER.indexOf(this.qualityName);
    const aboveMedium = idx > 1; // high or ultra

    // Accumulate over-budget / under-budget durations
    if (this.ft > target * 1.15) {
      this._overMs += clamped;
      this._underMs = 0;
    } else if (this.ft < target * 0.72) {
      this._underMs += clamped;
      this._overMs = Math.max(0, this._overMs - clamped * 2);
    } else {
      this._overMs = Math.max(0, this._overMs - clamped);
      this._underMs = Math.max(0, this._underMs - clamped);
    }

    // 1) Fast zero-stutter effect shed on High/Ultra before FPS drops
    if (aboveMedium && now - this._t0 > 4000 && this._overMs > 2200) {
      if (this.atmoPass && this.atmoPass.enabled) {
        this.atmoPass.enabled = false;
        this._overMs = 0;
        return;
      }
      if (this.ao && this.ao.enabled) {
        this.ao.enabled = false;
        this._overMs = 0;
        return;
      }
      if (this.bloom && this.bloom.enabled) {
        this.bloom.enabled = false;
        this._overMs = 0;
        return;
      }
    }

    // 2) Dynamic resolution scaling every 1.6s
    if (now - this._lastAdjust >= 1600) {
      this._lastAdjust = now;
      let s = this.scale;
      if (this.ft > target * 1.15 && s > 0.6) s = Math.max(0.6, +(s - 0.1).toFixed(2));
      else if (this.ft < target * 0.75 && s < 1) s = Math.min(1, +(s + 0.05).toFixed(2));
      if (s !== this.scale) { this.scale = s; this.resize(); }
    }

    // 3) Tier auto-downgrade: always allowed above Medium, and allowed down to Low in Auto mode
    const canStepDown = (aboveMedium || this.mode === 'auto') && this.canDrop();
    if (now - this._t0 > 8000 && this.scale <= 0.62 && canStepDown) {
      this._slow = this.ft > target * 1.35 ? this._slow + clamped : Math.max(0, this._slow - clamped * 2);
      if (this._slow > 5000 && now - this._lastDrop > 14000 && idx > 0) {
        const minIdx = this.mode === 'auto' ? 0 : 1; // pinned High/Ultra auto-downgrades to Medium floor; Auto can reach Low
        if (idx > minIdx) {
          this._slow = 0;
          this._lastDrop = now;
          this.setQuality(TIER_ORDER[idx - 1], { internal: true });
          this.resize();
          this.onDrop?.(this.qualityName);
        }
      }
    } else {
      this._slow = 0;
    }

    // 4) Gentle recovery when GPU has clear headroom
    if (this._underMs > 6000 && this.scale >= 0.99) {
      if (this.bloom && !this.bloom.enabled) {
        this.bloom.enabled = true;
        this._underMs = 0;
      } else if (this.ao && !this.ao.enabled) {
        this.ao.enabled = true;
        this._underMs = 0;
      } else if (this.atmoPass && !this.atmoPass.enabled) {
        this.atmoPass.enabled = true;
        this._underMs = 0;
      } else if (this.mode === 'auto' && now - this._lastDrop > 25000) {
        const ceilIdx = TIER_ORDER.indexOf(this._ceiling);
        if (idx < ceilIdx) {
          this._underMs = 0;
          this._lastDrop = now;
          this.setQuality(TIER_ORDER[idx + 1], { internal: true });
          this.resize();
        }
      }
    }
  }

  render(dt, t) {
    if (this.r.xr?.isPresenting) { this.r.render(this.scene, this.camera); return; }   // [WebXR]
    this.grade.uniforms.uTime.value = t;
    this.composer.render(dt);
  }
}
