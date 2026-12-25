// The sound of a grand ceremony, heard from where you stand: the crowd's murmur and its roar, applause that rolls through
// the stands, the band's march, a drum roll before each name, a bugle fanfare, a gun salute and the bells after.
// One handle per ceremony, placed in the world; it fades with distance and goes quiet indoors. Built on the game's own
// AudioContext (volume and mute apply); every call is safe before the context is running.
import { CrowdAudio } from './crowdaudio.js';
import { compose, playScore, midiHz } from './marching_band.js';

export function ceremonySound(G, { key = 'ceremony', x = 0, z = 0, band = true, reach = 140, loud = 1 } = {}) {
  const crowd = new CrowdAudio(G);
  const H = { x, z, on: false, music: null, tune: 0, lvl: 0, key, band, reach, loud };
  const snd = () => G.sound || null;
  const ctx = () => snd()?.ctx || null;
  const audible = () => { const c = ctx(); return !!(c && c.state === 'running' && snd().master); };
  // how loud it is where the listener stands: full within 15 m, gone at reach; nothing indoors
  function near() {
    const p = G.camRig?.camera?.position || G.player?.body?.pos; if (!p) return 0;
    if (G.player?.indoor || G.camIndoor) return 0;
    const d = Math.hypot(p.x - H.x, p.z - H.z);
    return Math.max(0, Math.min(1, 1 - (d - 15) / Math.max(20, H.reach - 15))) * H.loud;
  }
  function tone(type, f, t0, dur, g, dest) {
    const c = ctx(), o = c.createOscillator(), a = c.createGain();
    o.type = type; o.frequency.value = f; a.gain.setValueAtTime(0.0001, t0); a.gain.exponentialRampToValueAtTime(g, t0 + 0.03); a.gain.setTargetAtTime(0.0001, t0 + dur * 0.8, dur * 0.15);
    o.connect(a).connect(dest); o.start(t0); o.stop(t0 + dur + 0.3);
  }
  function noiseHit(t0, dur, f, g, type = 'lowpass', dest) {
    const c = ctx(), s = snd(), src = c.createBufferSource(); src.buffer = s.noise; src.loop = true;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; const a = c.createGain();
    a.gain.setValueAtTime(0.0001, t0); a.gain.exponentialRampToValueAtTime(g, t0 + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(fl).connect(a).connect(dest); src.start(t0, (t0 * 7.3) % 1); src.stop(t0 + dur + 0.05);
  }
  const out = () => { const c = ctx(); if (!H.bus) { H.bus = c.createGain(); H.bus.gain.value = 0; H.bus.connect(snd().master); } return H.bus; };

  Object.assign(H, {
    start() { H.on = true; crowd.setOn(true); crowd.setEnergy(0.45); return H; },
    at(nx, nz) { H.x = nx; H.z = nz; },
    // call every frame: distance, the band's next march, the crowd's level
    tick() {
      if (!H.on || !audible()) return;
      const c = ctx(), v = near();
      H.lvl = v;
      out().gain.setTargetAtTime(v, c.currentTime, 0.3);
      if (crowd.built) crowd.out.gain.setTargetAtTime(v > 0.001 ? Math.min(1, v * 1.4) : 0, c.currentTime, 0.4);
      if (H.band) {
        if (!H.music || c.currentTime > H.music.end - 0.2) { try { H.music?.stop(); } catch (e) { /* */ } H.music = playScore(c, out(), compose(H.key + ':' + (++H.tune)), { gain: 0.42 }); }
      }
    },
    bandOn(on) { H.band = on; if (!on) { try { H.music?.stop(); } catch (e) { /* */ } H.music = null; } },
    hush() { crowd.setEnergy(0.1, true); },
    murmur(e = 0.5) { crowd.setEnergy(e); },
    applause(k = 1, dur = 3) { if (near() > 0) crowd.applause(dur, k); },
    cheer(k = 1) { if (near() > 0) crowd.roar(k); },
    // a snare roll building for the given seconds, then a cymbal crash
    drumroll(sec = 2.2) {
      if (!audible() || near() <= 0) return; const c = ctx(), t = c.currentTime, d = out();
      const n = Math.round(sec * 22);
      for (let i = 0; i < n; i++) noiseHit(t + i / 22, 0.06, 2600, 0.05 + 0.18 * (i / n), 'highpass', d);
      noiseHit(t + sec, 1.6, 5200, 0.22, 'highpass', d); noiseHit(t + sec, 0.4, 140, 0.3, 'lowpass', d);
    },
    // a bugle call: the rising notes of a salute
    fanfare() {
      if (!audible() || near() <= 0) return; const c = ctx(), t = c.currentTime + 0.05, d = out();
      const notes = [[60, 0.22], [64, 0.22], [67, 0.22], [72, 0.6], [67, 0.22], [72, 1.1]];
      let k = 0; for (const [m, len] of notes) { tone('sawtooth', midiHz(m), t + k, len, 0.07, d); tone('square', midiHz(m + 12), t + k, len, 0.015, d); k += len + 0.04; }
    },
    // n guns, one every 2.4 s: the thump, the crack and the roll back off the buildings
    salute(n = 7) {
      if (!audible()) return; const c = ctx(), d = out();
      for (let i = 0; i < n; i++) { const t = c.currentTime + 0.3 + i * 2.4; tone('sine', 48, t, 0.7, 0.5, d); noiseHit(t, 0.25, 1800, 0.35, 'lowpass', d); noiseHit(t + 0.05, 2.2, 380, 0.16, 'lowpass', d); }
    },
    // the chapel's bells, a peal down the scale
    bells(rounds = 3) {
      if (!audible()) return; const c = ctx(), d = out(), scale = [79, 77, 76, 74, 72, 71, 69, 67];
      for (let r = 0; r < rounds; r++) scale.forEach((m, i) => { const t = c.currentTime + 0.2 + (r * scale.length + i) * 0.42; tone('sine', midiHz(m), t, 2.2, 0.06, d); tone('sine', midiHz(m) * 2.76, t, 1.0, 0.018, d); });
    },
    stop(after = 0) {
      const go = () => { H.on = false; try { H.music?.stop(); } catch (e) { /* */ } H.music = null; crowd.setOn(false); try { H.bus?.gain.setTargetAtTime(0, ctx().currentTime, 0.6); } catch (e) { /* */ } };
      if (after > 0) setTimeout(go, after); else go();
    },
  });
  return H;
}
