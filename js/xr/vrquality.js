// WebXR quality profiles for Meta Quest 2 standalone (XR2) and PC VR (Quest Link / Air Link).
// Keeps 72 Hz floor / 90 Hz target on Quest 2 with dynamic frame-budget throttling and clean desktop restore.

export const VR_TIERS = {
  quest2: {
    label: 'Quest 2',
    targetHz: 72,
    budgetMs: 13.8,
    fbScale: 0.85,
    foveation: 1.0,
    shadows: false,
    shadowSize: 0,
    shadowEvery: 0,
    far: 130,
    minFog: 0.0055,
    crowdMax: 14,
    npcDist: 28,
    cullInteriors: true,
  },
  perf: {
    label: 'Quest 2 Max FPS',
    targetHz: 90,
    budgetMs: 11.1,
    fbScale: 0.78,
    foveation: 1.0,
    shadows: false,
    shadowSize: 0,
    shadowEvery: 0,
    far: 95,
    minFog: 0.0075,
    crowdMax: 8,
    npcDist: 20,
    cullInteriors: true,
  },
  pcvr: {
    label: 'PC VR',
    targetHz: 90,
    budgetMs: 11.1,
    fbScale: 1.0,
    foveation: 0.5,
    shadows: true,
    shadowSize: 1024,
    shadowEvery: 3,
    far: 260,
    minFog: 0.0028,
    crowdMax: 40,
    npcDist: 55,
    cullInteriors: false,
  },
};

export function detectVRDevice() {
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
  const isQuest = /OculusBrowser|Quest/i.test(ua);
  const isMobileXR = isQuest || /Android.*Mobile|Pico|Vive Focus/i.test(ua);
  return {
    isQuest,
    isQuest2: /Quest 2/i.test(ua) || (isQuest && !/Quest 3|Quest Pro/i.test(ua)),
    isStandalone: isMobileXR,
    defaultTier: isMobileXR ? 'quest2' : 'pcvr',
  };
}

export class VRQuality {
  constructor(G) {
    this.G = G;
    this.device = detectVRDevice();
    this.active = false;
    this.tierName = this.device.defaultTier;
    this.tier = VR_TIERS[this.tierName];
    this.saved = null;
    this.multiview = false;
    this.ftEma = 11.1;
    this.overBudgetMs = 0;
    this.underBudgetMs = 0;
    this.stepLevel = 0; // 0 = nominal, 1..3 = progressively lighter dynamic steps
    this.lastAdjustAt = 0;
    this._npcCullTick = 0;
  }

  resolveTier(pref) {
    if (pref && pref !== 'auto' && VR_TIERS[pref]) return pref;
    return this.device.defaultTier;
  }

  // Must be called BEFORE renderer.xr.setSession(session) so framebufferScaleFactor takes effect.
  prepareSession(pref = 'auto') {
    const r = this.G.R?.r;
    if (!r) return;
    this.tierName = this.resolveTier(pref);
    this.tier = VR_TIERS[this.tierName];
    try {
      if (typeof r.xr.setFramebufferScaleFactor === 'function') {
        r.xr.setFramebufferScaleFactor(this.tier.fbScale);
      }
    } catch (e) { /* ignore if unsupported */ }
    try {
      const gl = r.getContext();
      this.multiview = !!(gl && (gl.getExtension('OVR_multiview2') || gl.getExtension('OCULUS_multiview')));
    } catch (e) { this.multiview = false; }
  }

  enter(pref = 'auto') {
    const G = this.G;
    const r = G.R?.r;
    if (!r) return;
    this.tierName = this.resolveTier(pref);
    this.tier = VR_TIERS[this.tierName];
    this.stepLevel = 0;
    this.ftEma = this.tier.budgetMs * 0.9;
    this.overBudgetMs = 0;
    this.underBudgetMs = 0;
    this.lastAdjustAt = performance.now();

    if (!this.saved) {
      this.saved = {
        shadowEnabled: r.shadowMap.enabled,
        shadowAuto: r.shadowMap.autoUpdate,
        sunCastShadow: G.sky?.sun?.castShadow ?? true,
        shadowEvery: G.sky?.shadowEvery ?? 2,
        camFar: G.camera?.far ?? 2600,
        crowdMax: G.crowd?.max ?? 60,
        autoRes: G.R?.autoRes ?? true,
        fogDensity: G.scene?.fog?.density ?? 0.002,
      };
    }

    this.active = true;
    this.applyTier();
  }

  applyTier() {
    const G = this.G;
    const r = G.R?.r;
    if (!r || !this.active) return;
    const T = this.tier;
    const step = this.stepLevel;

    // Foveated rendering (1.0 = max foveation on Quest 2 XR2)
    try {
      if (typeof r.xr.setFoveation === 'function') {
        const fov = Math.min(1.0, T.foveation + step * 0.15);
        r.xr.setFoveation(fov);
      }
    } catch (e) { /* not all runtimes support foveation */ }

    // Shadows: off on Quest 2, small/infrequent on PC VR
    const wantShadow = T.shadows && step === 0;
    r.shadowMap.enabled = wantShadow;
    if (G.sky?.sun) G.sky.sun.castShadow = wantShadow;
    if (G.sky && wantShadow) G.sky.shadowEvery = T.shadowEvery || 3;

    // Draw distance & fog
    const farScale = Math.max(0.55, 1 - step * 0.15);
    const far = Math.round(T.far * farScale);
    if (G.camera && G.camera.far !== far) {
      G.camera.far = far;
      G.camera.updateProjectionMatrix();
    }

    // Crowd cap
    if (G.crowd && this.saved) {
      const cScale = Math.max(0.35, 1 - step * 0.22);
      G.crowd.max = Math.max(4, Math.min(this.saved.crowdMax, Math.round(T.crowdMax * cScale)));
    }

    // Disable desktop dynamic resolution while in VR
    if (G.R) G.R.autoRes = false;
  }

  // Per-frame VR budget tracker and lightweight NPC/fog enforcement
  track(ms, now) {
    if (!this.active) return;
    const clamped = Math.min(100, Math.max(1, ms));
    this.ftEma = this.ftEma * 0.92 + clamped * 0.08;

    // Enforce minimum fog density so reduced far plane blends cleanly
    const fog = this.G.scene?.fog;
    if (fog && fog.density < this.tier.minFog) {
      fog.density = this.tier.minFog;
    }

    // Lightweight NPC distance culling (every 10 frames) to save skinning & draw calls on Quest 2
    this._npcCullTick = (this._npcCullTick + 1) % 10;
    if (this._npcCullTick === 0 && this.G.cast?.list) {
      const maxD = Math.max(14, this.tier.npcDist * Math.max(0.55, 1 - this.stepLevel * 0.15));
      for (const n of this.G.cast.list) {
        if (!n.rig?.mesh) continue;
        if (n.dist > maxD) {
          if (n.rig.mesh.visible) {
            n.rig.mesh.visible = false;
            n._xrCulled = true;
          }
        } else if (n._xrCulled) {
          n.rig.mesh.visible = !!n.shown;
          n._xrCulled = false;
        }
      }
    }

    // Dynamic auto-adjust if frame time stays over budget
    const budget = this.tier.budgetMs;
    if (this.ftEma > budget * 1.12) {
      this.overBudgetMs += clamped;
      this.underBudgetMs = 0;
    } else if (this.ftEma < budget * 0.78) {
      this.underBudgetMs += clamped;
      this.overBudgetMs = 0;
    } else {
      this.overBudgetMs = Math.max(0, this.overBudgetMs - clamped * 0.5);
      this.underBudgetMs = Math.max(0, this.underBudgetMs - clamped * 0.5);
    }

    if (now - this.lastAdjustAt < 2500) return;
    if (this.overBudgetMs > 2500 && this.stepLevel < 3) {
      this.stepLevel++;
      this.overBudgetMs = 0;
      this.lastAdjustAt = now;
      this.applyTier();
    } else if (this.underBudgetMs > 6000 && this.stepLevel > 0) {
      this.stepLevel--;
      this.underBudgetMs = 0;
      this.lastAdjustAt = now;
      this.applyTier();
    }
  }

  exit() {
    const G = this.G;
    const r = G.R?.r;
    this.active = false;
    // Restore any XR-culled NPCs
    if (G.cast?.list) {
      for (const n of G.cast.list) {
        if (n._xrCulled) {
          if (n.rig?.mesh) n.rig.mesh.visible = !!n.shown;
          n._xrCulled = false;
        }
      }
    }
    if (!this.saved || !r) return;
    r.shadowMap.enabled = this.saved.shadowEnabled;
    r.shadowMap.autoUpdate = this.saved.shadowAuto;
    r.shadowMap.needsUpdate = true;
    if (G.sky?.sun) G.sky.sun.castShadow = this.saved.sunCastShadow;
    if (G.sky) G.sky.shadowEvery = this.saved.shadowEvery;
    if (G.camera) {
      G.camera.far = this.saved.camFar;
      G.camera.updateProjectionMatrix();
    }
    if (G.crowd) G.crowd.max = this.saved.crowdMax;
    if (G.R) G.R.autoRes = this.saved.autoRes;
    if (G.scene?.fog) G.scene.fog.density = this.saved.fogDensity;
    this.saved = null;
  }

  summary() {
    return {
      tier: this.tierName,
      label: this.tier.label,
      fbScale: this.tier.fbScale,
      foveation: this.tier.foveation,
      multiview: this.multiview,
      stepLevel: this.stepLevel,
      ftEma: +this.ftEma.toFixed(2),
      budgetMs: this.tier.budgetMs,
      far: this.G.camera?.far ?? this.tier.far,
      crowdMax: this.G.crowd?.max ?? this.tier.crowdMax,
    };
  }
}
