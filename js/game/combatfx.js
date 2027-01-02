// AAA Combat VFX & Feel Engine — shared across Army, Navy, and Air combat.
// Real-world research basis (see /workspace/sandboxes/research/combat-vfx-20270101.md):
//   - Soft particles (Lorach / NVIDIA DX10 SDK; GPU Gems 3 Ch. 23): analytical ground & near-plane fade, zero extra depth pass
//   - 4x4 procedural flipbook smoke/fire with curl-flow frame blending (Klemen Lozar; Star Citizen VFX)
//   - Directional 6-way-inspired wrap-lit volumetric billboards + blackbody fire-to-smoke ramp (Frostbite / SIGGRAPH 2015-2026)
//   - Pooled PointLights for light-emitting muzzle flashes & detonations (zero shader recompile)
//   - Trauma-squared coherent 1D multi-octave noise camera shake (Squirrel Eiserloh, GDC 2016)
//   - Pooled InstancedMesh tracers, sparks/contrails/spray, shockwave rings, ballistic debris, polygonOffset scorch decals
// Zero per-frame allocations, zero Math.random, zero external assets, quality-tier & auto-downgrade aware.

// ---- Seeded deterministic PRNG (Mulberry32) — no Math.random ----
export function createRng(seed = 1337) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Quality Tiers tied to game's onu-next:quality setting ----
export const COMBAT_VFX_TIERS = {
  low: {
    name: 'low',
    smoke: 96,
    sparks: 64,
    tracers: 64,
    flashes: 16,
    lights: 1,
    shockwaves: 8,
    debris: 24,
    decals: 16,
    atlasSize: 256,
    heatHaze: false,
    particleScale: 0.65,
  },
  medium: {
    name: 'medium',
    smoke: 192,
    sparks: 128,
    tracers: 128,
    flashes: 24,
    lights: 2,
    shockwaves: 12,
    debris: 48,
    decals: 32,
    atlasSize: 256,
    heatHaze: true,
    particleScale: 0.85,
  },
  high: {
    name: 'high',
    smoke: 300,
    sparks: 200,
    tracers: 180,
    flashes: 32,
    lights: 4,
    shockwaves: 16,
    debris: 72,
    decals: 48,
    atlasSize: 512,
    heatHaze: true,
    particleScale: 1.0,
  },
  ultra: {
    name: 'ultra',
    smoke: 320,
    sparks: 220,
    tracers: 192,
    flashes: 32,
    lights: 4,
    shockwaves: 16,
    debris: 80,
    decals: 48,
    atlasSize: 512,
    heatHaze: true,
    particleScale: 1.0,
  },
};

const TIER_ORDER = ['low', 'medium', 'high', 'ultra'];

export function resolveCombatVfxTier(preferred) {
  let raw = preferred;
  if (!raw && typeof localStorage !== 'undefined') {
    try {
      const stored = JSON.parse(localStorage.getItem('onu-next:quality') || 'null');
      if (typeof stored === 'string') raw = stored;
    } catch { /* ignore */ }
  }
  const key = String(raw || 'medium').toLowerCase();
  if (key === 'auto') return COMBAT_VFX_TIERS.medium;
  return COMBAT_VFX_TIERS[key] || COMBAT_VFX_TIERS.medium;
}

export function createTierMonitor(initialTier = 'medium') {
  const t = resolveCombatVfxTier(initialTier).name;
  return { tier: t, emaMs: 16.7, lowFpsAccum: 0, downgrades: 0 };
}

export function stepTierMonitor(mon, dt) {
  const ms = Math.min(120, Math.max(1, dt * 1000));
  mon.emaMs = mon.emaMs * 0.92 + ms * 0.08;
  // Auto-downgrade if sustained rolling FPS < 45 (frame time > 22.2 ms) for > 2.0 s
  if (mon.emaMs > 22.2) {
    mon.lowFpsAccum += Math.min(0.1, Math.max(0, dt));
    if (mon.lowFpsAccum >= 2.0) {
      const idx = TIER_ORDER.indexOf(mon.tier);
      if (idx > 0) {
        mon.tier = TIER_ORDER[idx - 1];
        mon.downgrades++;
      }
      mon.lowFpsAccum = 0;
    }
  } else {
    mon.lowFpsAccum = Math.max(0, mon.lowFpsAccum - dt * 0.5);
  }
  return mon.tier;
}

// ---- Physical Constants & Vehicle VFX Helpers (pure JS, testable in Node) ----
export const KELVIN_WAKE_HALF_ANGLE_RAD = Math.asin(1 / 3); // 19.471 deg (Lord Kelvin 1887)

export function computeRotorWashIntensity(agl, collective = 0.6, rotorDiameter = 11.9) {
  // Ground-effect downwash couples strongly below ~2.2 rotor diameters (~26 m for ARH-66)
  const maxH = rotorDiameter * 2.35;
  if (agl >= maxH || agl < -1) return 0;
  const hNorm = Math.max(0, Math.min(1, 1 - Math.max(0, agl) / maxH));
  return Math.max(0, Math.min(1, hNorm * hNorm * (0.35 + 0.65 * Math.max(0, Math.min(1, collective)))));
}

// ---- Coherent 1D Multi-Octave Value Noise (Squirrel Eiserloh GDC 2016 trauma shake) ----
function hash1D(n, seed) {
  let x = (Math.imul(n | 0, 374761393) + Math.imul(seed | 0, 668265263)) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return (((x ^ (x >>> 16)) >>> 0) / 2147483648) - 1; // [-1, 1]
}

export function coherentNoise1D(x, seed = 101) {
  let sum = 0, amp = 0.65, freq = 1.0, norm = 0;
  for (let oct = 0; oct < 2; oct++) {
    const xf = x * freq;
    const i0 = Math.floor(xf);
    const f = xf - i0;
    const u = f * f * (3 - 2 * f); // smoothstep Hermite
    const v0 = hash1D(i0, seed + oct * 97);
    const v1 = hash1D(i0 + 1, seed + oct * 97);
    sum += (v0 + (v1 - v0) * u) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.13;
  }
  return sum / norm;
}

// ---- Pure-JS Combat Feel State (allocation-free, testable in Node) ----
export function createCombatFeelState(seed = 20261230) {
  return {
    seed: (seed >>> 0) || 1,
    rng: createRng(seed),
    noiseT: 0,
    trauma: 0,
    shakeX: 0,
    shakeY: 0,
    shakeRoll: 0,
    shakePitch: 0,
    shakeYaw: 0,
    recoilPitch: 0,
    recoilRoll: 0,
    recoilVelPitch: 0,
    recoilVelRoll: 0,
    hitMarkerT: 0,
    hitMarkerKind: 'hit', // 'hit' | 'crit' | 'kill'
    dmgDirT: 0,
    dmgDirAngle: 0,
    dmgIntensity: 0,
    streak: 0,
    streakT: 0,
    kills: 0,
    assists: 0,
    score: 0,
    feed: [],
  };
}

export function addTrauma(st, amount) {
  st.trauma = Math.min(1, Math.max(0, st.trauma + amount));
}

export function addRecoil(st, pitchKick, rollKick = 0) {
  st.recoilVelPitch += pitchKick;
  st.recoilVelRoll += rollKick;
}

export function triggerHitMarker(st, kind = 'hit') {
  st.hitMarkerKind = kind;
  st.hitMarkerT = kind === 'kill' ? 0.34 : kind === 'crit' ? 0.24 : 0.16;
}

export function triggerDamageDirection(st, relAngleRad, intensity = 0.7) {
  st.dmgDirAngle = relAngleRad;
  st.dmgIntensity = Math.min(1, Math.max(0.2, intensity));
  st.dmgDirT = 0.85;
}

export function recordCombatEvent(st, kind, label, points = 100) {
  if (kind === 'kill') {
    st.kills++;
    st.streak = st.streakT > 0 ? st.streak + 1 : 1;
    st.streakT = 8.0;
    st.score += points;
    triggerHitMarker(st, 'kill');
  } else if (kind === 'assist') {
    st.assists++;
    st.score += points;
    triggerHitMarker(st, 'hit');
  }
  const streakTag = kind === 'kill' && st.streak >= 2 ? ` (${st.streak}x STREAK)` : '';
  st.feed.unshift({ text: `+${points} ${kind.toUpperCase()} · ${label}${streakTag}`, kind, t: 4.5 });
  if (st.feed.length > 5) st.feed.length = 5;
}

export function stepCombatFeel(st, dt) {
  const cdt = Math.min(0.05, Math.max(0, dt));
  st.noiseT = (st.noiseT || 0) + cdt * 22.0;
  // Trauma decays smoothly; shake amplitude scales with trauma^2 using coherent 1D noise (GDC 2016)
  st.trauma = Math.max(0, st.trauma - cdt * 1.55);
  const s2 = st.trauma * st.trauma;
  if (s2 > 0.0001) {
    const seed = st.seed || 20261230;
    const t = st.noiseT;
    st.shakeX = coherentNoise1D(t, seed + 11) * s2 * 0.42;
    st.shakeY = coherentNoise1D(t + 17.3, seed + 29) * s2 * 0.42;
    st.shakeRoll = coherentNoise1D(t + 31.7, seed + 47) * s2 * 0.058;
    st.shakePitch = coherentNoise1D(t + 53.1, seed + 71) * s2 * 0.036;
    st.shakeYaw = coherentNoise1D(t + 79.4, seed + 97) * s2 * 0.032;
  } else {
    st.shakeX = 0; st.shakeY = 0; st.shakeRoll = 0; st.shakePitch = 0; st.shakeYaw = 0;
  }
  // Critically-damped spring recoil recovery
  const k = 95, damp = 18;
  st.recoilVelPitch += (-k * st.recoilPitch - damp * st.recoilVelPitch) * cdt;
  st.recoilPitch += st.recoilVelPitch * cdt;
  st.recoilVelRoll += (-k * st.recoilRoll - damp * st.recoilVelRoll) * cdt;
  st.recoilRoll += st.recoilVelRoll * cdt;

  if (st.hitMarkerT > 0) st.hitMarkerT = Math.max(0, st.hitMarkerT - cdt);
  if (st.dmgDirT > 0) st.dmgDirT = Math.max(0, st.dmgDirT - cdt);
  if (st.streakT > 0) { st.streakT = Math.max(0, st.streakT - cdt); if (st.streakT === 0) st.streak = 0; }
  for (let i = st.feed.length - 1; i >= 0; i--) {
    st.feed[i].t -= cdt;
    if (st.feed[i].t <= 0) st.feed.splice(i, 1);
  }
}

// ---- Pure-JS Ballistic Debris Stepper (reused by 3D pool & Node tests) ----
export function stepDebrisItem(d, dt, groundY = 0) {
  d.life -= dt;
  if (d.life <= 0) { d.alive = false; return; }
  const rest = groundY + d.size * (d.kind != null ? d.sy * 0.5 : 0.35);
  if (d.settled) { d.y = rest; return; }
  d.vy -= (d.kind != null ? 9.81 : 18.5) * dt;
  if (d.kind != null) {
    const drag = Math.exp(-0.85 * dt);
    d.vx *= drag; d.vz *= drag;
  }
  d.x += d.vx * dt;
  d.y += d.vy * dt;
  d.z += d.vz * dt;
  d.rx += d.vrx * dt;
  d.ry += d.vry * dt;
  if (d.y < rest) {
    d.y = rest;
    if (Math.abs(d.vy) > 1.2) {
      d.vy = -d.vy * 0.36;
      d.vx *= 0.62;
      d.vz *= 0.62;
      d.vrx *= 0.55;
      d.vry *= 0.55;
    } else {
      d.vy = 0;
      d.vx *= 0.85;
      d.vz *= 0.85;
      d.vrx *= 0.8;
      d.vry *= 0.8;
      if (d.kind != null && Math.abs(d.vx) + Math.abs(d.vz) < 0.65) {
        d.settled = true;
        d.vx = d.vz = d.vrx = d.vry = 0;
        d.rx = 0;
      }
    }
  }
}

// ---- Lightweight standalone WebAudio combat sfx (does not touch js/game/audio.js) ----
function createCombatSfx() {
  let ctx = null;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return ctx; }
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    try { ctx = new AC(); } catch { return null; }
    return ctx;
  }
  function tone(freq0, freq1, dur, gainPeak, type = 'triangle') {
    const c = ensure(); if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g); g.connect(c.destination);
    osc.start(now); osc.stop(now + dur + 0.02);
  }
  function noiseBurst(dur, gainPeak, cutoff = 900) {
    const c = ensure(); if (!c) return;
    const now = c.currentTime;
    const len = Math.max(256, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; data[i] = ((s / 1073741824) - 1) * (1 - i / len); }
    const src = c.createBufferSource(); src.buffer = buf;
    const flt = c.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.setValueAtTime(cutoff, now);
    const g = c.createGain(); g.gain.setValueAtTime(gainPeak, now); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(flt); flt.connect(g); g.connect(c.destination);
    src.start(now);
  }
  return {
    hit(kill = false) { tone(kill ? 1480 : 1120, kill ? 680 : 840, kill ? 0.11 : 0.055, kill ? 0.13 : 0.09, 'sine'); },
    gun(heavy = false) { noiseBurst(heavy ? 0.28 : 0.075, heavy ? 0.22 : 0.12, heavy ? 420 : 1600); if (heavy) tone(135, 38, 0.26, 0.18, 'sawtooth'); },
    missile() { noiseBurst(0.32, 0.14, 1800); tone(320, 920, 0.22, 0.07, 'sawtooth'); },
    explosion(big = false) { noiseBurst(big ? 0.65 : 0.34, big ? 0.26 : 0.16, big ? 280 : 520); tone(big ? 92 : 120, 24, big ? 0.55 : 0.3, big ? 0.22 : 0.14, 'triangle'); },
    lock() { tone(1760, 1760, 0.045, 0.05, 'square'); },
    damage() { tone(160, 62, 0.16, 0.16, 'sawtooth'); },
    dispose() { if (ctx) { ctx.close().catch(() => {}); ctx = null; } },
  };
}

// ---- Procedural Canvas Texture Generators (zero external assets, deterministic) ----
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// 4x4 volumetric flipbook atlas: R=right/left normal, G=top/bottom normal, B=thickness, A=billow alpha
function createSmokeFlipbookTexture(THREE, size = 256, seed = 707) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const cells = 4;
  const cell = size / cells;

  function v2(x, y, s) {
    let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function noise2(x, y, s) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = v2(ix, iy, s), b = v2(ix + 1, iy, s);
    const d = v2(ix, iy + 1, s), e = v2(ix + 1, iy + 1, s);
    return (a + (b - a) * ux) + ((d + (e - d) * ux) - (a + (b - a) * ux)) * uy;
  }
  function fbm(x, y, s) {
    return noise2(x, y, s) * 0.56 + noise2(x * 2.05 + 3.1, y * 2.05 + 1.7, s + 19) * 0.29 + noise2(x * 4.1 + 7.3, y * 4.1 + 5.2, s + 43) * 0.15;
  }

  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      const frame = cy * cells + cx;
      const t = frame / 15; // 0..1 evolution across flipbook
      const expand = 0.55 + 0.42 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5);
      const dissolve = Math.max(0, (t - 0.58) / 0.42);
      for (let py = 0; py < cell; py++) {
        const ny = (py + 0.5) / cell * 2 - 1;
        for (let px = 0; px < cell; px++) {
          const nx = (px + 0.5) / cell * 2 - 1;
          const r = Math.hypot(nx, ny);
          const wx = nx * 2.4 + t * 0.85;
          const wy = ny * 2.4 - t * 1.15;
          const n = fbm(wx + 4.0, wy + 4.0, seed + frame * 3);
          const radial = 1 - Math.max(0, Math.min(1, (r / expand - 0.25) / 0.78));
          let dens = radial * (0.45 + 0.85 * n) - dissolve * (0.65 - 0.35 * n);
          dens = Math.max(0, Math.min(1, dens * 1.35));
          // Directional normal estimate from lobe + fbm gradient for 6-way-inspired shading
          const nRight = fbm(wx + 4.14, wy + 4.0, seed + frame * 3);
          const nUp = fbm(wx + 4.0, wy + 4.14, seed + frame * 3);
          const gx = Math.max(-1, Math.min(1, -nx * 0.65 + (n - nRight) * 3.2));
          const gy = Math.max(-1, Math.min(1, -ny * 0.65 + (n - nUp) * 3.2));
          const thick = Math.max(0, Math.min(1, radial * (0.5 + 0.5 * n)));

          const idx = ((cy * cell + py) * size + (cx * cell + px)) * 4;
          data[idx] = Math.round((gx * 0.5 + 0.5) * 255);
          data[idx + 1] = Math.round((gy * 0.5 + 0.5) * 255);
          data[idx + 2] = Math.round(thick * 255);
          data[idx + 3] = Math.round(dens * 255);
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createRadialGlowTexture(THREE, size = 128) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.28, 'rgba(255,245,220,0.82)');
  g.addColorStop(0.62, 'rgba(255,210,160,0.28)');
  g.addColorStop(1.0, 'rgba(255,180,120,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createTracerTexture(THREE) {
  const c = makeCanvas(128, 32);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0.0, 'rgba(255,180,80,0.0)');
  g.addColorStop(0.35, 'rgba(255,215,120,0.55)');
  g.addColorStop(0.82, 'rgba(255,252,235,1.0)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 32);
  const vg = ctx.createLinearGradient(0, 0, 0, 32);
  vg.addColorStop(0.0, 'rgba(0,0,0,0)');
  vg.addColorStop(0.5, 'rgba(255,255,255,1)');
  vg.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, 128, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createMuzzleFlashTexture(THREE, size = 128) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const cx = size / 2, cy = size / 2;
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx * 0.65);
  core.addColorStop(0, 'rgba(255,255,245,1)');
  core.addColorStop(0.3, 'rgba(255,215,110,0.92)');
  core.addColorStop(0.7, 'rgba(255,110,25,0.32)');
  core.addColorStop(1, 'rgba(255,60,0,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);
  // Star-burst muzzle spikes
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    const sg = ctx.createLinearGradient(-cx * 0.95, 0, cx * 0.95, 0);
    sg.addColorStop(0, 'rgba(255,160,40,0)');
    sg.addColorStop(0.5, 'rgba(255,248,210,0.9)');
    sg.addColorStop(1, 'rgba(255,160,40,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.ellipse(0, 0, cx * 0.92, size * 0.055, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createShockwaveTexture(THREE, size = 128) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const g = ctx.createRadialGradient(cx, cx, cx * 0.58, cx, cx, cx);
  g.addColorStop(0.0, 'rgba(255,235,205,0.0)');
  g.addColorStop(0.55, 'rgba(255,220,175,0.18)');
  g.addColorStop(0.84, 'rgba(255,245,225,0.95)');
  g.addColorStop(0.95, 'rgba(255,210,160,0.45)');
  g.addColorStop(1.0, 'rgba(255,180,120,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createScorchDecalTexture(THREE, size = 128) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const cx = size / 2;
  const g = ctx.createRadialGradient(cx, cx, cx * 0.06, cx, cx, cx * 0.96);
  g.addColorStop(0.0, 'rgba(10,9,8,0.94)');
  g.addColorStop(0.32, 'rgba(22,19,16,0.82)');
  g.addColorStop(0.62, 'rgba(38,32,26,0.38)');
  g.addColorStop(1.0, 'rgba(40,34,28,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  // Radial soot streaks
  ctx.save();
  ctx.translate(cx, cx);
  for (let i = 0; i < 16; i++) {
    ctx.rotate((Math.PI * 2) / 16 + (i % 3) * 0.04);
    ctx.fillStyle = 'rgba(16,14,12,0.22)';
    ctx.beginPath();
    ctx.ellipse(cx * 0.48, 0, cx * 0.36, 2.5 + (i % 3), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

// ---- 3D Pooled & Instanced AAA Combat VFX System (Three.js r170, WebGL2) ----
export function createCombatFX(THREE, scene, hudHost, opts = {}) {
  const tierSpec = resolveCombatVfxTier(opts.quality);
  const tierMon = createTierMonitor(tierSpec.name);
  const MAX_SMOKE = opts.maxParticles ? Math.min(opts.maxParticles, tierSpec.smoke) : tierSpec.smoke;
  const MAX_SPARKS = tierSpec.sparks;
  const MAX_TRACERS = opts.maxTracers ? Math.min(opts.maxTracers, tierSpec.tracers) : tierSpec.tracers;
  const MAX_FLASHES = opts.maxFlashes ? Math.min(opts.maxFlashes, tierSpec.flashes) : tierSpec.flashes;
  const MAX_LIGHTS = tierSpec.lights;
  const MAX_SHOCKS = tierSpec.shockwaves;
  const MAX_DEBRIS = tierSpec.debris;
  const MAX_DECALS = tierSpec.decals;
  const groundY = opts.groundY ?? 0;

  const state = createCombatFeelState(opts.seed || 20261230);
  const sfx = opts.mute ? { hit() {}, gun() {}, missile() {}, explosion() {}, lock() {}, damage() {}, dispose() {} } : createCombatSfx();

  // Scratch math objects — NEVER allocated per frame
  const _obj = new THREE.Object3D();
  const _col = new THREE.Color();
  const _up = new THREE.Vector3(0, 1, 0);
  const _dir = new THREE.Vector3();
  const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  const _sunDir = new THREE.Vector3(0.45, 0.78, -0.42).normalize();
  if (opts.sunDir) _sunDir.set(opts.sunDir[0], opts.sunDir[1], opts.sunDir[2]).normalize();

  // Procedural textures (zero external files)
  const smokeAtlas = createSmokeFlipbookTexture(THREE, tierSpec.atlasSize, opts.seed || 707);
  const glowTex = createRadialGlowTexture(THREE, 128);
  const tracerTex = createTracerTexture(THREE);
  const flashTex = createMuzzleFlashTexture(THREE, 128);
  const shockTex = createShockwaveTexture(THREE, 128);
  const scorchTex = createScorchDecalTexture(THREE, 128);

  // 1. Volumetric-Looking Lit Flipbook Soft-Particle Billboards (1 draw call)
  const smokeGeo = new THREE.PlaneGeometry(1.0, 1.0);
  const aPosScale = new Float32Array(MAX_SMOKE * 4); // xyz = world pos, w = size
  const aParams = new Float32Array(MAX_SMOKE * 4);   // x = age (0..1), y = temp (0..1), z = spin, w = alphaMul
  const aTint = new Float32Array(MAX_SMOKE * 3);     // rgb smoke tint
  const attrPosScale = new THREE.InstancedBufferAttribute(aPosScale, 4);
  const attrParams = new THREE.InstancedBufferAttribute(aParams, 4);
  const attrTint = new THREE.InstancedBufferAttribute(aTint, 3);
  attrPosScale.setUsage(THREE.DynamicDrawUsage);
  attrParams.setUsage(THREE.DynamicDrawUsage);
  attrTint.setUsage(THREE.DynamicDrawUsage);
  smokeGeo.setAttribute('aPosScale', attrPosScale);
  smokeGeo.setAttribute('aParams', attrParams);
  smokeGeo.setAttribute('aTint', attrTint);

  const smokeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uAtlas: { value: smokeAtlas },
      uSunDir: { value: _sunDir },
      uGroundY: { value: groundY },
      uSoftRange: { value: 1.85 },
    },
    vertexShader: `
      attribute vec4 aPosScale;
      attribute vec4 aParams;
      attribute vec3 aTint;
      varying vec2 vUv;
      varying vec4 vParams;
      varying vec3 vTint;
      varying vec3 vWorldPos;
      varying float vViewDist;
      void main() {
        float sz = aPosScale.w;
        if (sz <= 0.0001) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }
        float c = cos(aParams.z), s = sin(aParams.z);
        vec2 rotPos = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * sz;
        vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 wp = aPosScale.xyz + camRight * rotPos.x + camUp * rotPos.y;
        vec4 mv = viewMatrix * vec4(wp, 1.0);
        gl_Position = projectionMatrix * mv;
        vUv = uv;
        vParams = aParams;
        vTint = aTint;
        vWorldPos = wp;
        vViewDist = -mv.z;
      }
    `,
    fragmentShader: `
      uniform sampler2D uAtlas;
      uniform vec3 uSunDir;
      uniform float uGroundY;
      uniform float uSoftRange;
      varying vec2 vUv;
      varying vec4 vParams;
      varying vec3 vTint;
      varying vec3 vWorldPos;
      varying float vViewDist;

      vec4 sampleFrame(float idx, vec2 uv) {
        float col = mod(idx, 4.0);
        float row = 3.0 - floor(idx * 0.25);
        vec2 tileUv = (vec2(col, row) + clamp(uv, 0.01, 0.99)) * 0.25;
        return texture2D(uAtlas, tileUv);
      }

      void main() {
        float age = clamp(vParams.x, 0.0, 1.0);
        float temp = clamp(vParams.y, 0.0, 1.0);
        float alphaMul = vParams.w;

        // 4x4 flipbook dual-frame sampling with curl/flow-vector UV blending (no frame popping)
        float f = age * 15.0;
        float f0 = floor(f);
        float f1 = min(15.0, f0 + 1.0);
        float frac = fract(f);

        vec4 s0Raw = sampleFrame(f0, vUv);
        vec2 flow = (s0Raw.rg * 2.0 - 1.0) * 0.035;
        vec4 s0 = sampleFrame(f0, vUv - flow * frac);
        vec4 s1 = sampleFrame(f1, vUv + flow * (1.0 - frac));
        vec4 s = mix(s0, s1, frac);

        float alpha = s.a * alphaMul * sin(clamp(age, 0.0, 1.0) * 3.14159265);
        // Soft particles: analytical ground-plane height fade + camera near-plane fade
        float groundFade = smoothstep(uGroundY - 0.15, uGroundY + uSoftRange, vWorldPos.y);
        float nearFade = smoothstep(1.0, 4.2, vViewDist);
        alpha *= groundFade * nearFade;
        if (alpha < 0.012) discard;

        // Six-way-inspired directional wrap lighting + forward-scattering rim glow
        vec3 nrm = normalize(vec3(s.r * 2.0 - 1.0, s.g * 2.0 - 1.0, 0.65));
        float ndl = dot(nrm, normalize(uSunDir)) * 0.5 + 0.5;
        float rim = pow(1.0 - clamp(s.b, 0.0, 1.0), 1.8) * 0.35;
        vec3 litSmoke = vTint * (0.36 + 0.72 * ndl + rim);

        // Blackbody fire-to-smoke temperature ramp
        float hot = temp * (1.0 - smoothstep(0.18, 0.78, age));
        vec3 fireCol = mix(vec3(1.0, 0.34, 0.04), vec3(1.0, 0.94, 0.68), clamp(hot * s.b * 1.45, 0.0, 1.0));
        vec3 col = mix(litSmoke, fireCol * 1.55, clamp(hot * 1.2, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
      }
    `,
  });

  const smokeMesh = new THREE.InstancedMesh(smokeGeo, smokeMat, MAX_SMOKE);
  smokeMesh.frustumCulled = false;
  smokeMesh.renderOrder = 12;
  for (let i = 0; i < MAX_SMOKE; i++) smokeMesh.setMatrixAt(i, _zeroMat);
  // Use identity matrix on smokeMesh instances; shader positions from aPosScale directly
  const _idMat = new THREE.Matrix4();
  for (let i = 0; i < MAX_SMOKE; i++) smokeMesh.setMatrixAt(i, _idMat);
  smokeMesh.instanceMatrix.needsUpdate = true;
  scene.add(smokeMesh);

  const smokes = Array.from({ length: MAX_SMOKE }, () => ({
    alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    life: 0, maxLife: 1, size0: 1, size1: 3, grav: 1.5, drag: 0.96,
    temp: 0, spin: 0, vspin: 0, alphaMul: 0.85, r: 0.35, g: 0.35, b: 0.35,
  }));
  let smokeCursor = 0;

  // 2. Pooled Additive Sparks / Contrails / Water Spray / Rotor Wash (1 draw call)
  const sparkGeo = new THREE.PlaneGeometry(1.0, 1.0);
  const sparkMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_SPARKS);
  sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sparkMesh.frustumCulled = false;
  sparkMesh.renderOrder = 13;
  for (let i = 0; i < MAX_SPARKS; i++) {
    sparkMesh.setMatrixAt(i, _zeroMat);
    sparkMesh.setColorAt(i, _col.setHex(0xffdd77));
  }
  scene.add(sparkMesh);

  const sparks = Array.from({ length: MAX_SPARKS }, () => ({
    alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    life: 0, maxLife: 0.5, size0: 0.4, size1: 0.05, grav: -18, drag: 0.95, stretch: 1,
  }));
  let sparkCursor = 0;

  // 3. Velocity-Stretched Additive Tracers (1 draw call)
  const tracerGeo = new THREE.PlaneGeometry(4.8, 0.32);
  tracerGeo.rotateY(Math.PI / 2);
  const tracerMat = new THREE.MeshBasicMaterial({
    map: tracerTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const tracerMesh = new THREE.InstancedMesh(tracerGeo, tracerMat, MAX_TRACERS);
  tracerMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  tracerMesh.frustumCulled = false;
  tracerMesh.renderOrder = 14;
  for (let i = 0; i < MAX_TRACERS; i++) {
    tracerMesh.setMatrixAt(i, _zeroMat);
    tracerMesh.setColorAt(i, _col.setHex(0xffdd77));
  }
  scene.add(tracerMesh);

  const tracers = Array.from({ length: MAX_TRACERS }, () => ({
    alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, scale: 1,
  }));
  let tracerCursor = 0;

  // 4. Light-Emitting Procedural Star Muzzle Flashes (1 draw call + pooled PointLights)
  const flashGeo = new THREE.PlaneGeometry(1.8, 1.8);
  const flashMat = new THREE.MeshBasicMaterial({
    map: flashTex,
    color: 0xfff2b2,
    transparent: true,
    opacity: 0.98,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flashMesh = new THREE.InstancedMesh(flashGeo, flashMat, MAX_FLASHES);
  flashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  flashMesh.frustumCulled = false;
  flashMesh.renderOrder = 15;
  for (let i = 0; i < MAX_FLASHES; i++) flashMesh.setMatrixAt(i, _zeroMat);
  scene.add(flashMesh);

  const flashes = Array.from({ length: MAX_FLASHES }, () => ({
    alive: false, x: 0, y: 0, z: 0, life: 0, maxLife: 0.06, size: 1, spin: 0,
  }));
  let flashCursor = 0;

  // Pooled dynamic PointLights (intensity=0 when idle -> zero shader recompilation!)
  const lightPool = Array.from({ length: MAX_LIGHTS }, () => {
    const light = new THREE.PointLight(0xffb85c, 0, 28, 1.8);
    light.position.set(0, -500, 0);
    scene.add(light);
    return { light, life: 0, maxLife: 0.08, peak: 0 };
  });
  let lightCursor = 0;

  function triggerLight(x, y, z, colorHex, peakIntensity, distance, life) {
    if (MAX_LIGHTS <= 0) return;
    const slot = lightPool[lightCursor];
    lightCursor = (lightCursor + 1) % MAX_LIGHTS;
    slot.light.color.setHex(colorHex);
    slot.light.position.set(x, y, z);
    slot.light.distance = distance;
    slot.light.intensity = peakIntensity;
    slot.peak = peakIntensity;
    slot.life = life;
    slot.maxLife = life;
  }

  // 5. Expanding Shockwave Rings (1 draw call)
  const shockGeo = new THREE.PlaneGeometry(1.0, 1.0);
  shockGeo.rotateX(-Math.PI / 2);
  const shockMat = new THREE.MeshBasicMaterial({
    map: shockTex,
    color: 0xffe6c0,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shockMesh = new THREE.InstancedMesh(shockGeo, shockMat, MAX_SHOCKS);
  shockMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shockMesh.frustumCulled = false;
  shockMesh.renderOrder = 11;
  for (let i = 0; i < MAX_SHOCKS; i++) {
    shockMesh.setMatrixAt(i, _zeroMat);
    shockMesh.setColorAt(i, _col.setHex(0xffe0b2));
  }
  scene.add(shockMesh);

  const shocks = Array.from({ length: MAX_SHOCKS }, () => ({
    alive: false, x: 0, y: 0, z: 0, life: 0, maxLife: 0.45, r0: 1, r1: 18,
  }));
  let shockCursor = 0;

  // 6. Ballistic Tumbling Debris: dirt clods, fractured rock and metal (1 draw call)
  // One irregular closed chunk normalized to 1 m; instance scale is its size in metres.
  const debrisBase = new THREE.IcosahedronGeometry(0.5, 1);
  const debrisGeo = debrisBase.index ? debrisBase.toNonIndexed() : debrisBase;
  {
    const pos = debrisGeo.attributes.position;
    const shapeRng = createRng(7319);
    const offsets = new Map();
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const key = [x.toFixed(4), y.toFixed(4), z.toFixed(4)].join(',');
      if (!offsets.has(key)) offsets.set(key, [0.76 + shapeRng() * 0.30, 0.82 + shapeRng() * 0.18]);
      const [r, shade] = offsets.get(key);
      pos.setXYZ(i, x * r + y * 0.12, Math.max(-0.25, y * r), z * r - x * 0.10);
      colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = shade;
    }
    debrisGeo.center();
    debrisGeo.computeBoundingBox();
    const size = debrisGeo.boundingBox.getSize(new THREE.Vector3());
    debrisGeo.scale(1 / size.x, 1 / size.y, 1 / size.z);
    debrisGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    // Non-indexed triangles give each fractured face its own outward normal.
    debrisGeo.deleteAttribute('normal');
    debrisGeo.computeVertexNormals();
    debrisGeo.computeBoundingBox();
    debrisGeo.computeBoundingSphere();
    if (debrisGeo !== debrisBase) debrisBase.dispose();
  }
  const debrisSurface = new Float32Array(MAX_DEBRIS * 3); // metalness, roughness, variation
  const debrisSurfaceAttr = new THREE.InstancedBufferAttribute(debrisSurface, 3);
  debrisSurfaceAttr.setUsage(THREE.DynamicDrawUsage);
  debrisGeo.setAttribute('aDebris', debrisSurfaceAttr);
  const debrisMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, vertexColors: true, roughness: 0.92, metalness: 0,
  });
  debrisMat.onBeforeCompile = (sh) => {
    const nl = '\n';
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>' + nl + 'attribute vec3 aDebris; varying vec3 vDebris; varying vec3 vDebrisPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + nl + 'vDebris = aDebris; vDebrisPos = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', ['#include <common>', 'varying vec3 vDebris; varying vec3 vDebrisPos;',
        'float debrisHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }'].join(nl))
      .replace('#include <color_fragment>', ['#include <color_fragment>',
        'float dGrain = debrisHash(floor(vDebrisPos * 15.0 + vDebris.z * 31.0));',
        'diffuseColor.rgb *= mix(0.84 + 0.24 * dGrain, 0.94 + 0.08 * dGrain, step(0.3, vDebris.x));'].join(nl))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + nl + 'roughnessFactor = vDebris.y;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>' + nl + 'metalnessFactor = vDebris.x;')
      .replace('#include <lights_fragment_end>', ['#include <lights_fragment_end>',
        '// Sky and ground bounce fill: combat scenes have no environment map for metal reflections.',
        'vec3 dN = normalize(normal * mat3(viewMatrix));',
        'float dUp = clamp(dN.y * 0.5 + 0.5, 0.0, 1.0);',
        'vec3 dSky = mix(vec3(0.30, 0.25, 0.19), vec3(0.76, 0.82, 0.90), dUp);',
        'reflectedLight.indirectDiffuse += diffuseColor.rgb * dSky * (1.0 - 0.45 * vDebris.x) * 0.65;',
        'float dRim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);',
        'reflectedLight.indirectSpecular += diffuseColor.rgb * dSky * vDebris.x * (0.45 + 0.45 * dRim);'].join(nl));
  };
  debrisMat.customProgramCacheKey = () => 'combat-debris-lit-v2';
  const debrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, MAX_DEBRIS);
  debrisMesh.name = 'combat-debris';
  debrisMesh.receiveShadow = true;
  debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  debrisMesh.frustumCulled = false;
  for (let i = 0; i < MAX_DEBRIS; i++) {
    debrisMesh.setMatrixAt(i, _zeroMat);
    debrisMesh.setColorAt(i, _col.setHex(0x987653));
    debrisSurface.set([0, 0.92, i / MAX_DEBRIS], i * 3);
  }
  scene.add(debrisMesh);

  const debris = Array.from({ length: MAX_DEBRIS }, () => ({
    alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    rx: 0, ry: 0, vrx: 0, vry: 0, life: 0, maxLife: 2.2, size: 1,
    kind: 0, settled: false, sx: 1, sy: 1, sz: 1,
  }));
  let debrisCursor = 0;

  // 7. Ground Impact Scorch / Crater Decals with polygonOffset (1 draw call)
  const decalGeo = new THREE.PlaneGeometry(1.0, 1.0);
  decalGeo.rotateX(-Math.PI / 2);
  const decalMat = new THREE.MeshBasicMaterial({
    map: scorchTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const decalMesh = new THREE.InstancedMesh(decalGeo, decalMat, MAX_DECALS);
  decalMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  decalMesh.frustumCulled = false;
  decalMesh.renderOrder = 2;
  for (let i = 0; i < MAX_DECALS; i++) decalMesh.setMatrixAt(i, _zeroMat);
  scene.add(decalMesh);

  const decals = Array.from({ length: MAX_DECALS }, () => ({
    alive: false, x: 0, y: 0, z: 0, size: 3, rot: 0, life: 0, maxLife: 45,
  }));
  let decalCursor = 0;

  // ---- Spawn helpers (allocation-free, quality-tier scaled) ----
  function spawnSmoke(x, y, z, vx, vy, vz, life, size0, size1, grav, drag, hex, temp = 0, alphaMul = 0.85) {
    const idx = smokeCursor;
    smokeCursor = (smokeCursor + 1) % MAX_SMOKE;
    const p = smokes[idx];
    const rng = state.rng;
    p.alive = true; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
    p.life = life; p.maxLife = life; p.size0 = size0; p.size1 = size1;
    p.grav = grav; p.drag = drag; p.temp = temp; p.alphaMul = alphaMul;
    p.spin = rng() * Math.PI * 2;
    p.vspin = (rng() - 0.5) * 1.4;
    _col.setHex(hex);
    p.r = _col.r; p.g = _col.g; p.b = _col.b;
  }

  function spawnSpark(x, y, z, vx, vy, vz, life, size0, size1, grav, drag, hex, stretch = 1) {
    const idx = sparkCursor;
    sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
    const p = sparks[idx];
    p.alive = true; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
    p.life = life; p.maxLife = life; p.size0 = size0; p.size1 = size1;
    p.grav = grav; p.drag = drag; p.stretch = stretch;
    _col.setHex(hex);
    sparkMesh.setColorAt(idx, _col);
    if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
  }

  function spawnTracer(x, y, z, vx, vy, vz, life = 0.65, hex = 0xffe07a, scale = 1) {
    const idx = tracerCursor;
    tracerCursor = (tracerCursor + 1) % MAX_TRACERS;
    const p = tracers[idx];
    p.alive = true; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
    p.life = life; p.maxLife = life; p.scale = scale;
    _col.setHex(hex);
    tracerMesh.setColorAt(idx, _col);
    if (tracerMesh.instanceColor) tracerMesh.instanceColor.needsUpdate = true;
  }

  function spawnMuzzleFlash(x, y, z, size = 1.0, life = 0.055) {
    const f = flashes[flashCursor];
    flashCursor = (flashCursor + 1) % MAX_FLASHES;
    f.alive = true; f.x = x; f.y = y; f.z = z; f.size = size; f.life = life; f.maxLife = life;
    f.spin = state.rng() * Math.PI * 2;
    triggerLight(x, y, z, 0xffc66e, 3.2 * Math.min(2.2, size), 18 + size * 8, Math.max(0.055, life * 1.25));
    // Puff of gunsmoke from barrel
    spawnSmoke(x, y + 0.1, z, (state.rng() - 0.5) * 1.5, 0.8 + state.rng() * 0.9, (state.rng() - 0.5) * 1.5, 0.45, 0.55 * size, 1.5 * size, 0.6, 0.94, 0x8a8d92, 0.25, 0.42);
  }

  function spawnShockwave(x, y, z, radius = 14, life = 0.42, hex = 0xffe6c0) {
    const idx = shockCursor;
    shockCursor = (shockCursor + 1) % MAX_SHOCKS;
    const s = shocks[idx];
    s.alive = true; s.x = x; s.y = y; s.z = z;
    s.life = life; s.maxLife = life; s.r0 = Math.max(0.8, radius * 0.12); s.r1 = radius;
    _col.setHex(hex);
    shockMesh.setColorAt(idx, _col);
    if (shockMesh.instanceColor) shockMesh.instanceColor.needsUpdate = true;
  }

  function spawnDebris(x, y, z, count = 8, scale = 1.0) {
    const rng = state.rng;
    const n = Math.max(1, Math.round(count * COMBAT_VFX_TIERS[tierMon.tier].particleScale));
    for (let i = 0; i < n; i++) {
      const idx = debrisCursor;
      debrisCursor = (debrisCursor + 1) % MAX_DEBRIS;
      const d = debris[idx];
      const ang = (i / n + rng() * 0.65 / n) * Math.PI * 2 + idx * 0.37;
      const power = Math.sqrt(Math.max(0.25, Math.min(2.5, scale)));
      const spd = (5.0 + rng() * 5.5) * power;
      const kind = i % 3; // 0 dirt, 1 rock, 2 metal
      const spread = Math.min(Math.max(scale, 0), 2.5);
      d.alive = true; d.settled = false; d.kind = kind;
      d.x = x + (rng() - 0.5) * spread;
      d.y = Math.max(groundY + 0.15, y + rng() * spread * 0.25);
      d.z = z + (rng() - 0.5) * spread;
      d.vx = Math.cos(ang) * spd;
      d.vy = (2.8 + rng() * 3.0) * power;
      d.vz = Math.sin(ang) * spd;
      d.rx = rng() * 6; d.ry = rng() * 6;
      d.vrx = (rng() - 0.5) * 14; d.vry = (rng() - 0.5) * 14;
      const u = rng();
      d.size = i % 8 === 7 ? 0.32 + u * 0.10 : 0.09 + u * 0.19;
      d.life = 2.6 + rng() * 1.4; d.maxLife = d.life;
      const tint = 0.88 + rng() * 0.22;
      if (kind === 0) {
        d.sx = 0.92; d.sy = 0.68; d.sz = 0.84;
        _col.setHex(i % 2 ? 0xa57c50 : 0x946a43);
      } else if (kind === 1) {
        d.sx = 1.0; d.sy = 0.78; d.sz = 0.73;
        _col.setHex(i % 2 ? 0xaaa499 : 0x918b80);
      } else {
        d.sx = 0.55; d.sy = 0.28; d.sz = 1.0;
        _col.setHex(i % 2 ? 0x8fa0aa : 0xb0aaa0);
      }
      _col.multiplyScalar(tint);
      debrisSurface[idx * 3] = kind === 2 ? 0.72 : 0;
      debrisSurface[idx * 3 + 1] = kind === 2 ? 0.38 : kind === 1 ? 0.82 : 0.98;
      debrisSurface[idx * 3 + 2] = idx / MAX_DEBRIS;
      debrisMesh.setColorAt(idx, _col);
    }
    debrisSurfaceAttr.needsUpdate = true;
    if (debrisMesh.instanceColor) debrisMesh.instanceColor.needsUpdate = true;
  }

  function spawnScorchDecal(x, z, radius = 4.0, y = groundY + 0.06) {
    const idx = decalCursor;
    decalCursor = (decalCursor + 1) % MAX_DECALS;
    const d = decals[idx];
    d.alive = true; d.x = x; d.y = y; d.z = z;
    d.size = radius * 2;
    d.rot = state.rng() * Math.PI * 2;
    d.life = 45; d.maxLife = 45;
  }

  function spawnExplosion(x, y, z, scale = 1, isWater = false) {
    const rng = state.rng;
    const tMul = COMBAT_VFX_TIERS[tierMon.tier].particleScale;
    const nSmoke = Math.max(4, Math.round((8 + scale * 5) * tMul));
    const nSparks = Math.max(4, Math.round((10 + scale * 5) * tMul));

    // Volumetric lit flipbook fireball & smoke plume
    for (let i = 0; i < nSmoke; i++) {
      const ang = rng() * Math.PI * 2;
      const spd = (isWater ? 3.5 : 6.5) * scale * (0.25 + rng() * 0.85);
      const vy = (isWater ? 15 : 5.5) * scale * (0.35 + rng() * 0.95);
      const isFire = !isWater && i < nSmoke * 0.55;
      const hex = isWater ? (i % 2 === 0 ? 0xdff2fa : 0xffffff) : (isFire ? 0x453b34 : 0x2c2b2a);
      spawnSmoke(
        x + (rng() - 0.5) * scale * 1.2,
        y + rng() * scale * 0.7,
        z + (rng() - 0.5) * scale * 1.2,
        Math.cos(ang) * spd, vy, Math.sin(ang) * spd,
        (isWater ? 1.05 : (isFire ? 0.85 : 1.55)) + rng() * 0.7,
        (isWater ? 1.4 : 1.6) * scale,
        (isWater ? 4.8 : 5.6) * scale,
        isWater ? -16 : (isFire ? 2.8 : 1.8),
        0.95,
        hex,
        isFire ? 0.95 : 0.0,
        isWater ? 0.75 : 0.9
      );
    }
    // Additive embers / water spray droplets
    for (let i = 0; i < nSparks; i++) {
      const ang = rng() * Math.PI * 2;
      const spd = (isWater ? 8 : 12) * scale * (0.3 + rng() * 0.9);
      spawnSpark(
        x, y + 0.4 * scale, z,
        Math.cos(ang) * spd, (isWater ? 16 : 9) * scale * (0.35 + rng() * 0.9), Math.sin(ang) * spd,
        0.45 + rng() * 0.5,
        (isWater ? 0.65 : 0.48) * scale, 0.08,
        isWater ? -22 : -15, 0.95,
        isWater ? 0xdcf4ff : (i % 2 === 0 ? 0xffdd70 : 0xff7a22),
        1.4
      );
    }

    // Shockwave ring + point light + debris + ground scorch decal
    spawnShockwave(x, Math.max(groundY + 0.25, y + 0.2), z, (isWater ? 10 : 14) * scale, isWater ? 0.52 : 0.36, isWater ? 0xcceeff : 0xffdfb0);
    if (!isWater) {
      triggerLight(x, y + 1.5 * scale, z, 0xff8a30, 6.5 * Math.min(2.5, scale), 42 * Math.min(2.2, scale), 0.26);
      spawnDebris(x, y + 0.5, z, Math.min(12, Math.round(5 + scale * 3)), scale);
      if (y - groundY < 8 * scale) spawnScorchDecal(x, z, 2.8 * scale, groundY + 0.08);
      sfx.explosion(scale >= 1.6);
    }
  }

  function spawnImpactSparks(x, y, z, count = 8, hex = 0xffdd66) {
    const rng = state.rng;
    const n = Math.max(2, Math.round(count * COMBAT_VFX_TIERS[tierMon.tier].particleScale));
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2;
      const sp = 5 + rng() * 14;
      spawnSpark(x, y, z, Math.cos(a) * sp, 3 + rng() * 9, Math.sin(a) * sp, 0.25 + rng() * 0.28, 0.45, 0.05, -22, 0.94, hex, 1.3);
    }
    triggerLight(x, y, z, hex, 2.4, 12, 0.06);
  }

  function spawnContrail(x, y, z, vx = 0, vy = 0, vz = 0, scale = 1.0, hex = 0xedf4fa, alpha = 0.45) {
    spawnSmoke(x, y, z, vx, vy, vz, 0.95 + state.rng() * 0.4, 0.75 * scale, 2.4 * scale, 0.15, 0.97, hex, 0.0, alpha);
  }

  function spawnSmokePlume(x, y, z, scale = 1.0, isFire = false) {
    const rng = state.rng;
    spawnSmoke(
      x + (rng() - 0.5) * scale, y, z + (rng() - 0.5) * scale,
      (rng() - 0.5) * 1.4, 2.8 + rng() * 2.4, (rng() - 0.5) * 1.4,
      1.6 + rng() * 0.8, 1.1 * scale, 3.8 * scale, 1.1, 0.97,
      isFire ? 0x3b312a : 0x26282b, isFire ? 0.65 : 0.0, 0.78
    );
  }

  function spawnRotorWash(x, groundLevel, z, intensity = 0.8, radius = 6.5) {
    if (intensity <= 0.05) return;
    const rng = state.rng;
    const count = Math.max(1, Math.round(3 * intensity * COMBAT_VFX_TIERS[tierMon.tier].particleScale));
    for (let i = 0; i < count; i++) {
      const ang = rng() * Math.PI * 2;
      const r = radius * (0.4 + rng() * 0.55);
      const outSpd = (5.5 + rng() * 7.5) * intensity;
      spawnSmoke(
        x + Math.cos(ang) * r, groundLevel + 0.35, z + Math.sin(ang) * r,
        Math.cos(ang) * outSpd, 0.8 + rng() * 1.4, Math.sin(ang) * outSpd,
        0.75 + rng() * 0.45, 1.2 * intensity, 3.4 * intensity, 0.4, 0.93,
        0x9c8e78, 0.0, 0.42 * intensity
      );
    }
  }

  function spawnBowSpray(x, y, z, vx, vz, intensity = 0.7) {
    const rng = state.rng;
    const n = Math.max(1, Math.round(2 * intensity * COMBAT_VFX_TIERS[tierMon.tier].particleScale));
    for (let i = 0; i < n; i++) {
      spawnSpark(
        x + (rng() - 0.5) * 1.8, y + 0.6, z + (rng() - 0.5) * 1.8,
        vx + (rng() - 0.5) * 5.5, 3.2 + rng() * 4.5 * intensity, vz + (rng() - 0.5) * 5.5,
        0.55 + rng() * 0.35, 1.35 * intensity, 2.6 * intensity, -14, 0.95, 0xe8f6ff, 1.0
      );
    }
  }

  // ---- Reusable DOM HUD Overlay (hitmarker, damage arc, kill feed) ----
  let overlay = null, hitEl = null, dmgEl = null, feedEl = null;
  if (hudHost && typeof document !== 'undefined') {
    overlay = document.createElement('div');
    overlay.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:20;font-family:system-ui,-apple-system,sans-serif;';

    hitEl = document.createElement('div');
    hitEl.style.cssText = 'position:absolute;left:50%;top:50%;width:28px;height:28px;margin:-14px 0 0 -14px;opacity:0;transition:transform 60ms ease-out;';
    hitEl.innerHTML = '<svg viewBox="0 0 28 28" width="28" height="28"><g stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="4" y1="4" x2="10" y2="10"/><line x1="24" y1="4" x2="18" y2="10"/><line x1="4" y1="24" x2="10" y2="18"/><line x1="24" y1="24" x2="18" y2="18"/></g></svg>';
    overlay.appendChild(hitEl);

    dmgEl = document.createElement('div');
    dmgEl.style.cssText = 'position:absolute;left:50%;top:50%;width:180px;height:180px;margin:-90px 0 0 -90px;opacity:0;';
    dmgEl.innerHTML = '<svg viewBox="0 0 180 180" width="180" height="180"><path d="M55,18 A76,76 0 0,1 125,18" fill="none" stroke="#ff2e2e" stroke-width="10" stroke-linecap="round"/></svg>';
    overlay.appendChild(dmgEl);

    feedEl = document.createElement('div');
    feedEl.style.cssText = 'position:absolute;right:18px;top:62px;display:flex;flex-direction:column;gap:5px;align-items:flex-end;';
    overlay.appendChild(feedEl);

    hudHost.appendChild(overlay);
  }

  let lastFeedSig = '';

  function update(dt, camera = null) {
    const cdt = Math.min(0.05, Math.max(0, dt));
    stepCombatFeel(state, cdt);
    stepTierMonitor(tierMon, dt);

    // 1. Update volumetric lit flipbook smoke/fire billboards
    let sDirty = false;
    for (let i = 0; i < MAX_SMOKE; i++) {
      const p = smokes[i];
      if (!p.alive) continue;
      sDirty = true;
      p.life -= cdt;
      const i4 = i * 4, i3 = i * 3;
      if (p.life <= 0) {
        p.alive = false;
        aPosScale[i4 + 3] = 0;
        continue;
      }
      p.vy += p.grav * cdt;
      p.vx *= p.drag; p.vz *= p.drag;
      p.x += p.vx * cdt; p.y += p.vy * cdt; p.z += p.vz * cdt;
      p.spin += p.vspin * cdt;
      const u = 1 - (p.life / p.maxLife);
      const sz = p.size0 + (p.size1 - p.size0) * u;
      aPosScale[i4] = p.x; aPosScale[i4 + 1] = p.y; aPosScale[i4 + 2] = p.z; aPosScale[i4 + 3] = sz;
      aParams[i4] = u; aParams[i4 + 1] = p.temp; aParams[i4 + 2] = p.spin; aParams[i4 + 3] = p.alphaMul;
      aTint[i3] = p.r; aTint[i3 + 1] = p.g; aTint[i3 + 2] = p.b;
    }
    if (sDirty) {
      attrPosScale.needsUpdate = true;
      attrParams.needsUpdate = true;
      attrTint.needsUpdate = true;
    }

    // 2. Update additive sparks / spray
    let spDirty = false;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const p = sparks[i];
      if (!p.alive) continue;
      spDirty = true;
      p.life -= cdt;
      if (p.life <= 0) {
        p.alive = false;
        sparkMesh.setMatrixAt(i, _zeroMat);
        continue;
      }
      p.vy += p.grav * cdt;
      p.vx *= p.drag; p.vz *= p.drag;
      p.x += p.vx * cdt; p.y += p.vy * cdt; p.z += p.vz * cdt;
      const u = 1 - (p.life / p.maxLife);
      const sz = p.size0 + (p.size1 - p.size0) * u;
      _obj.position.set(p.x, p.y, p.z);
      if (camera) _obj.quaternion.copy(camera.quaternion);
      else _obj.rotation.set(0, 0, 0);
      _obj.scale.set(sz, sz * p.stretch, sz);
      _obj.updateMatrix();
      sparkMesh.setMatrixAt(i, _obj.matrix);
    }
    if (spDirty) sparkMesh.instanceMatrix.needsUpdate = true;

    // 3. Update velocity-stretched tracers
    let tDirty = false;
    for (let i = 0; i < MAX_TRACERS; i++) {
      const p = tracers[i];
      if (!p.alive) continue;
      tDirty = true;
      p.life -= cdt;
      if (p.life <= 0) {
        p.alive = false;
        tracerMesh.setMatrixAt(i, _zeroMat);
        continue;
      }
      p.x += p.vx * cdt; p.y += p.vy * cdt; p.z += p.vz * cdt;
      _obj.position.set(p.x, p.y, p.z);
      _dir.set(p.vx, p.vy, p.vz);
      const spd = _dir.length();
      if (spd > 0.001) {
        _dir.divideScalar(spd);
        _obj.quaternion.setFromUnitVectors(_up, _dir);
        _obj.rotateX(Math.PI / 2);
      }
      const s = p.scale * (0.45 + 0.55 * (p.life / p.maxLife));
      const lenScale = s * Math.min(2.6, Math.max(0.8, spd / 160));
      _obj.scale.set(s, s, lenScale);
      _obj.updateMatrix();
      tracerMesh.setMatrixAt(i, _obj.matrix);
    }
    if (tDirty) tracerMesh.instanceMatrix.needsUpdate = true;

    // 4. Update muzzle flashes & pooled PointLights
    let fDirty = false;
    for (let i = 0; i < MAX_FLASHES; i++) {
      const f = flashes[i];
      if (!f.alive) continue;
      fDirty = true;
      f.life -= cdt;
      if (f.life <= 0) {
        f.alive = false;
        flashMesh.setMatrixAt(i, _zeroMat);
        continue;
      }
      const s = f.size * (0.35 + 0.65 * (f.life / f.maxLife));
      _obj.position.set(f.x, f.y, f.z);
      if (camera) _obj.quaternion.copy(camera.quaternion);
      else _obj.rotation.set(0, f.spin, 0);
      _obj.rotateZ(f.spin);
      _obj.scale.set(s, s, s);
      _obj.updateMatrix();
      flashMesh.setMatrixAt(i, _obj.matrix);
    }
    if (fDirty) flashMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < lightPool.length; i++) {
      const slot = lightPool[i];
      if (slot.life <= 0) continue;
      slot.life -= cdt;
      if (slot.life <= 0) {
        slot.light.intensity = 0;
      } else {
        const k = slot.life / slot.maxLife;
        slot.light.intensity = slot.peak * k * k;
      }
    }

    // 5. Update shockwave rings
    let shDirty = false;
    for (let i = 0; i < MAX_SHOCKS; i++) {
      const s = shocks[i];
      if (!s.alive) continue;
      shDirty = true;
      s.life -= cdt;
      if (s.life <= 0) {
        s.alive = false;
        shockMesh.setMatrixAt(i, _zeroMat);
        continue;
      }
      const u = 1 - (s.life / s.maxLife);
      const ease = 1 - (1 - u) * (1 - u);
      const rad = s.r0 + (s.r1 - s.r0) * ease;
      _obj.position.set(s.x, s.y, s.z);
      _obj.rotation.set(0, 0, 0);
      _obj.scale.set(rad * 2, 1, rad * 2);
      _obj.updateMatrix();
      shockMesh.setMatrixAt(i, _obj.matrix);
    }
    if (shDirty) shockMesh.instanceMatrix.needsUpdate = true;

    // 6. Update ballistic tumbling debris
    let dDirty = false;
    for (let i = 0; i < MAX_DEBRIS; i++) {
      const d = debris[i];
      if (!d.alive) continue;
      dDirty = true;
      stepDebrisItem(d, cdt, groundY);
      if (!d.alive) {
        debrisMesh.setMatrixAt(i, _zeroMat);
        continue;
      }
      const f = Math.max(0, Math.min(1, d.life / 0.65));
      const s = d.size * f * f * (3 - 2 * f);
      const onGround = d.settled || d.y <= groundY + d.size * d.sy * 0.5 + 0.0001;
      _obj.position.set(d.x, onGround ? groundY + s * d.sy * 0.5 : d.y, d.z);
      _obj.rotation.set(d.rx, d.ry, 0);
      _obj.scale.set(s * d.sx, s * d.sy, s * d.sz);
      _obj.updateMatrix();
      debrisMesh.setMatrixAt(i, _obj.matrix);
    }
    if (dDirty) debrisMesh.instanceMatrix.needsUpdate = true;

    // 7. Update impact scorch decals
    let dcDirty = false;
    for (let i = 0; i < MAX_DECALS; i++) {
      const d = decals[i];
      if (!d.alive) continue;
      d.life -= cdt;
      if (d.life <= 0) {
        d.alive = false;
        decalMesh.setMatrixAt(i, _zeroMat);
        dcDirty = true;
        continue;
      }
      if (d.life > d.maxLife - 0.1 || d.life < 3.0) {
        dcDirty = true;
        const fade = d.life < 3.0 ? d.life / 3.0 : 1.0;
        _obj.position.set(d.x, d.y, d.z);
        _obj.rotation.set(0, d.rot, 0);
        _obj.scale.set(d.size * fade, 1, d.size * fade);
        _obj.updateMatrix();
        decalMesh.setMatrixAt(i, _obj.matrix);
      }
    }
    if (dcDirty) decalMesh.instanceMatrix.needsUpdate = true;

    // Update HUD overlay
    if (hitEl) {
      if (state.hitMarkerT > 0) {
        const isKill = state.hitMarkerKind === 'kill';
        const isCrit = state.hitMarkerKind === 'crit';
        hitEl.style.color = isKill ? '#ff3b30' : isCrit ? '#ffd60a' : '#ffffff';
        hitEl.style.opacity = String(Math.min(1, state.hitMarkerT * 6));
        hitEl.style.transform = isKill ? 'scale(1.3)' : 'scale(1.0)';
      } else {
        hitEl.style.opacity = '0';
      }
    }
    if (dmgEl) {
      if (state.dmgDirT > 0) {
        dmgEl.style.opacity = String(Math.min(0.95, state.dmgDirT * state.dmgIntensity * 1.4));
        dmgEl.style.transform = `rotate(${(state.dmgDirAngle * 180 / Math.PI).toFixed(1)}deg)`;
      } else {
        dmgEl.style.opacity = '0';
      }
    }
    if (feedEl) {
      const sig = state.feed.map(e => e.text).join('|');
      if (sig !== lastFeedSig) {
        lastFeedSig = sig;
        feedEl.innerHTML = state.feed.map(e =>
          `<div style="background:rgba(12,16,22,0.82);border-right:3px solid ${e.kind === 'kill' ? '#ff453a' : '#ffd60a'};color:#f5f0e4;padding:4px 10px;font-size:12px;font-weight:700;letter-spacing:0.6px;border-radius:3px;">${e.text}</div>`
        ).join('');
      }
    }
  }

  function dispose() {
    scene.remove(smokeMesh, sparkMesh, tracerMesh, flashMesh, shockMesh, debrisMesh, decalMesh);
    for (let i = 0; i < lightPool.length; i++) scene.remove(lightPool[i].light);
    smokeGeo.dispose(); smokeMat.dispose();
    sparkGeo.dispose(); sparkMat.dispose();
    tracerGeo.dispose(); tracerMat.dispose();
    flashGeo.dispose(); flashMat.dispose();
    shockGeo.dispose(); shockMat.dispose();
    debrisGeo.dispose(); debrisMat.dispose();
    decalGeo.dispose(); decalMat.dispose();
    smokeAtlas.dispose(); glowTex.dispose(); tracerTex.dispose();
    flashTex.dispose(); shockTex.dispose(); scorchTex.dispose();
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    sfx.dispose();
  }

  return {
    state,
    sfx,
    tier: tierMon,
    spawnTracer,
    spawnMuzzleFlash,
    spawnExplosion,
    spawnImpactSparks,
    spawnShockwave,
    spawnDebris,
    spawnScorchDecal,
    spawnContrail,
    spawnSmokePlume,
    spawnRotorWash,
    spawnBowSpray,
    hit(kind = 'hit') { triggerHitMarker(state, kind); sfx.hit(kind === 'kill'); },
    damageFrom(relAngleRad, intensity = 0.7) { triggerDamageDirection(state, relAngleRad, intensity); addTrauma(state, intensity * 0.55); sfx.damage(); },
    kill(label, points = 100) { recordCombatEvent(state, 'kill', label, points); sfx.hit(true); },
    assist(label, points = 50) { recordCombatEvent(state, 'assist', label, points); sfx.hit(false); },
    trauma(amount) { addTrauma(state, amount); },
    recoil(pitch, roll = 0) { addRecoil(state, pitch, roll); },
    update,
    dispose,
  };
}
