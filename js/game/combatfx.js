// AAA Combat Feel Engine — shared across Army, Navy, and Air combat.
// Zero per-frame allocations: pooled InstancedMesh tracers, impact particles (fire/smoke/sparks/water plumes),
// and muzzle flashes; trauma-squared camera shake & spring recoil kick; reusable DOM HUD hit markers,
// radial damage direction indicator, and kill/assist feed. Pure-JS state core is importable in Node tests.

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

// ---- Pure-JS Combat Feel State (allocation-free, testable in Node) ----
export function createCombatFeelState(seed = 20261230) {
  return {
    rng: createRng(seed),
    trauma: 0,
    shakeX: 0,
    shakeY: 0,
    shakeRoll: 0,
    recoilPitch: 0,
    recoilRoll: 0,
    recoilVelPitch: 0,
    recoilVelRoll: 0,
    hitMarkerT: 0,
    hitMarkerKind: 'hit', // 'hit' | 'crit' | 'kill'
    dmgDirT: 0,
    dmgDirAngle: 0, // radians relative to player forward (0 = ahead, PI = behind, +PI/2 = right)
    dmgIntensity: 0,
    streak: 0,
    streakT: 0,
    kills: 0,
    assists: 0,
    score: 0,
    feed: [], // capped ring of { text, kind, t }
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
  // Trauma decays smoothly; shake amplitude scales with trauma^2 for punchy AAA feel
  st.trauma = Math.max(0, st.trauma - cdt * 1.65);
  const s2 = st.trauma * st.trauma;
  if (s2 > 0.0001) {
    st.shakeX = (st.rng() * 2 - 1) * s2 * 0.45;
    st.shakeY = (st.rng() * 2 - 1) * s2 * 0.45;
    st.shakeRoll = (st.rng() * 2 - 1) * s2 * 0.055;
  } else {
    st.shakeX = 0; st.shakeY = 0; st.shakeRoll = 0;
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

// ---- 3D Pooled InstancedMesh FX + Reusable DOM HUD Overlay ----
export function createCombatFX(THREE, scene, hudHost, opts = {}) {
  const MAX_TRACERS = opts.maxTracers || 256;
  const MAX_PARTICLES = opts.maxParticles || 512;
  const MAX_FLASHES = opts.maxFlashes || 32;
  const state = createCombatFeelState(opts.seed || 20261230);
  const sfx = opts.mute ? { hit() {}, gun() {}, missile() {}, explosion() {}, lock() {}, damage() {}, dispose() {} } : createCombatSfx();

  // Scratch math objects — NEVER allocated per frame
  const _obj = new THREE.Object3D();
  const _col = new THREE.Color();
  const _up = new THREE.Vector3(0, 1, 0);
  const _dir = new THREE.Vector3();
  const _zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

  // 1. Pooled Tracers (InstancedMesh)
  const tracerGeo = new THREE.BoxGeometry(0.18, 0.18, 4.2);
  const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false });
  const tracerMesh = new THREE.InstancedMesh(tracerGeo, tracerMat, MAX_TRACERS);
  tracerMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  tracerMesh.frustumCulled = false;
  for (let i = 0; i < MAX_TRACERS; i++) {
    tracerMesh.setMatrixAt(i, _zeroMat);
    tracerMesh.setColorAt(i, _col.setHex(0xffdd77));
  }
  scene.add(tracerMesh);

  const tracers = Array.from({ length: MAX_TRACERS }, () => ({
    alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, scale: 1,
  }));
  let tracerCursor = 0;

  // 2. Pooled Impact Particles (sparks, fireballs, smoke, water plumes)
  const partGeo = new THREE.IcosahedronGeometry(0.65, 0);
  const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
  const partMesh = new THREE.InstancedMesh(partGeo, partMat, MAX_PARTICLES);
  partMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  partMesh.frustumCulled = false;
  for (let i = 0; i < MAX_PARTICLES; i++) {
    partMesh.setMatrixAt(i, _zeroMat);
    partMesh.setColorAt(i, _col.setHex(0xff8833));
  }
  scene.add(partMesh);

  const particles = Array.from({ length: MAX_PARTICLES }, () => ({
    alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    life: 0, maxLife: 1, size0: 1, size1: 0.1, grav: -9.8, drag: 0.98, hex: 0xff8833,
  }));
  let partCursor = 0;

  // 3. Pooled Muzzle Flashes
  const flashGeo = new THREE.OctahedronGeometry(0.85, 0);
  const flashMat = new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: 0.95, depthWrite: false });
  const flashMesh = new THREE.InstancedMesh(flashGeo, flashMat, MAX_FLASHES);
  flashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  flashMesh.frustumCulled = false;
  for (let i = 0; i < MAX_FLASHES; i++) flashMesh.setMatrixAt(i, _zeroMat);
  scene.add(flashMesh);

  const flashes = Array.from({ length: MAX_FLASHES }, () => ({
    alive: false, x: 0, y: 0, z: 0, life: 0, maxLife: 0.06, size: 1,
  }));
  let flashCursor = 0;

  // ---- Spawn helpers (allocation-free) ----
  function spawnTracer(x, y, z, vx, vy, vz, life = 0.65, hex = 0xffe07a, scale = 1) {
    const p = tracers[tracerCursor];
    tracerCursor = (tracerCursor + 1) % MAX_TRACERS;
    p.alive = true; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
    p.life = life; p.maxLife = life; p.scale = scale;
    _col.setHex(hex);
    tracerMesh.setColorAt(tracerCursor === 0 ? MAX_TRACERS - 1 : tracerCursor - 1, _col);
    if (tracerMesh.instanceColor) tracerMesh.instanceColor.needsUpdate = true;
  }

  function spawnMuzzleFlash(x, y, z, size = 1.0, life = 0.055) {
    const f = flashes[flashCursor];
    flashCursor = (flashCursor + 1) % MAX_FLASHES;
    f.alive = true; f.x = x; f.y = y; f.z = z; f.size = size; f.life = life; f.maxLife = life;
  }

  function spawnParticle(x, y, z, vx, vy, vz, life, size0, size1, grav, drag, hex) {
    const idx = partCursor;
    const p = particles[idx];
    partCursor = (partCursor + 1) % MAX_PARTICLES;
    p.alive = true; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
    p.life = life; p.maxLife = life; p.size0 = size0; p.size1 = size1; p.grav = grav; p.drag = drag; p.hex = hex;
    _col.setHex(hex);
    partMesh.setColorAt(idx, _col);
    if (partMesh.instanceColor) partMesh.instanceColor.needsUpdate = true;
  }

  function spawnExplosion(x, y, z, scale = 1, isWater = false) {
    const rng = state.rng;
    const n = Math.min(28, Math.round(12 + scale * 8));
    for (let i = 0; i < n; i++) {
      const ang = rng() * Math.PI * 2;
      const spd = (isWater ? 4 : 8) * scale * (0.3 + rng() * 0.9);
      const vy = (isWater ? 14 : 6) * scale * (0.4 + rng() * 0.9);
      const hex = isWater
        ? (i % 3 === 0 ? 0xd8eef8 : 0xffffff)
        : (i % 3 === 0 ? 0xffcc44 : i % 3 === 1 ? 0xff5518 : 0x3b3b3b);
      spawnParticle(
        x + (rng() - 0.5) * scale, y + rng() * scale * 0.6, z + (rng() - 0.5) * scale,
        Math.cos(ang) * spd, vy, Math.sin(ang) * spd,
        (isWater ? 0.9 : 0.65) + rng() * 0.55,
        (isWater ? 0.8 : 1.1) * scale,
        (isWater ? 2.4 : 2.8) * scale,
        isWater ? -18 : (i % 3 === 2 ? 2.5 : -12),
        0.95,
        hex
      );
    }
    if (!isWater) sfx.explosion(scale >= 1.6);
  }

  function spawnImpactSparks(x, y, z, count = 8, hex = 0xffdd66) {
    const rng = state.rng;
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const sp = 5 + rng() * 14;
      spawnParticle(x, y, z, Math.cos(a) * sp, 3 + rng() * 9, Math.sin(a) * sp, 0.25 + rng() * 0.25, 0.35, 0.05, -22, 0.94, hex);
    }
  }

  // ---- Reusable DOM HUD Overlay (hitmarker, damage arc, kill feed) ----
  let overlay = null, hitEl = null, dmgEl = null, feedEl = null;
  if (hudHost && typeof document !== 'undefined') {
    overlay = document.createElement('div');
    overlay.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:20;font-family:system-ui,-apple-system,sans-serif;';

    // Hit marker X at screen center
    hitEl = document.createElement('div');
    hitEl.style.cssText = 'position:absolute;left:50%;top:50%;width:28px;height:28px;margin:-14px 0 0 -14px;opacity:0;transition:transform 60ms ease-out;';
    hitEl.innerHTML = '<svg viewBox="0 0 28 28" width="28" height="28"><g stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="4" y1="4" x2="10" y2="10"/><line x1="24" y1="4" x2="18" y2="10"/><line x1="4" y1="24" x2="10" y2="18"/><line x1="24" y1="24" x2="18" y2="18"/></g></svg>';
    overlay.appendChild(hitEl);

    // Damage direction radial arc
    dmgEl = document.createElement('div');
    dmgEl.style.cssText = 'position:absolute;left:50%;top:50%;width:180px;height:180px;margin:-90px 0 0 -90px;opacity:0;';
    dmgEl.innerHTML = '<svg viewBox="0 0 180 180" width="180" height="180"><path d="M55,18 A76,76 0 0,1 125,18" fill="none" stroke="#ff2e2e" stroke-width="10" stroke-linecap="round"/></svg>';
    overlay.appendChild(dmgEl);

    // Kill / Assist feed
    feedEl = document.createElement('div');
    feedEl.style.cssText = 'position:absolute;right:18px;top:62px;display:flex;flex-direction:column;gap:5px;align-items:flex-end;';
    overlay.appendChild(feedEl);

    hudHost.appendChild(overlay);
  }

  let lastFeedSig = '';

  function update(dt) {
    const cdt = Math.min(0.05, Math.max(0, dt));
    stepCombatFeel(state, cdt);

    // Update tracers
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
      if (_dir.lengthSq() > 0.0001) {
        _dir.normalize();
        _obj.quaternion.setFromUnitVectors(_up, _dir);
        _obj.rotateX(Math.PI / 2);
      }
      const s = p.scale * (0.4 + 0.6 * (p.life / p.maxLife));
      _obj.scale.set(s, s, s);
      _obj.updateMatrix();
      tracerMesh.setMatrixAt(i, _obj.matrix);
    }
    if (tDirty) tracerMesh.instanceMatrix.needsUpdate = true;

    // Update particles
    let pDirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (!p.alive) continue;
      pDirty = true;
      p.life -= cdt;
      if (p.life <= 0) {
        p.alive = false;
        partMesh.setMatrixAt(i, _zeroMat);
        continue;
      }
      p.vy += p.grav * cdt;
      p.vx *= p.drag; p.vz *= p.drag;
      p.x += p.vx * cdt; p.y += p.vy * cdt; p.z += p.vz * cdt;
      const u = 1 - (p.life / p.maxLife);
      const s = p.size0 + (p.size1 - p.size0) * u;
      _obj.position.set(p.x, p.y, p.z);
      _obj.rotation.set(u * 2, u * 3, 0);
      _obj.scale.set(s, s, s);
      _obj.updateMatrix();
      partMesh.setMatrixAt(i, _obj.matrix);
    }
    if (pDirty) partMesh.instanceMatrix.needsUpdate = true;

    // Update muzzle flashes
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
      const s = f.size * (f.life / f.maxLife);
      _obj.position.set(f.x, f.y, f.z);
      _obj.rotation.set(0, f.life * 40, 0);
      _obj.scale.set(s, s, s * 1.4);
      _obj.updateMatrix();
      flashMesh.setMatrixAt(i, _obj.matrix);
    }
    if (fDirty) flashMesh.instanceMatrix.needsUpdate = true;

    // Update DOM HUD
    if (hitEl) {
      if (state.hitMarkerT > 0) {
        const isKill = state.hitMarkerKind === 'kill';
        const isCrit = state.hitMarkerKind === 'crit';
        hitEl.style.opacity = String(Math.min(1, state.hitMarkerT * 5));
        hitEl.style.color = isKill ? '#ff3b30' : isCrit ? '#ffd60a' : '#ffffff';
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
    scene.remove(tracerMesh); scene.remove(partMesh); scene.remove(flashMesh);
    tracerGeo.dispose(); tracerMat.dispose();
    partGeo.dispose(); partMat.dispose();
    flashGeo.dispose(); flashMat.dispose();
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    sfx.dispose();
  }

  return {
    state,
    sfx,
    spawnTracer,
    spawnMuzzleFlash,
    spawnExplosion,
    spawnImpactSparks,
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
