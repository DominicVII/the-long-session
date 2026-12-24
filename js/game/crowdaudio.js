// The stadium crowd, heard: a layered procedural crowd built on the game's own AudioContext (so the volume and mute
// settings apply). Layers: an ambient bed of filtered murmur that swells and drops with the match (a tense hush before
// a match-point serve), big-point roars made of multi-band noise swells and applause, collective "ooooh" gasps, and
// rhythmic chants (stomp, clap, and voiced calls of a player's or side's name). Nothing starts until the page has had
// a user gesture and the context is running; every call is safe before that.
import { clamp } from '../util.js';

export class CrowdAudio {
  constructor(G) { this.G = G; this.built = false; this.level = 0.35; this.on = false; this.chantTimer = null; this.last = {}; }
  snd() { return this.G.sound || null; }
  ready(poke = false) { const s = this.snd(); if (!s) return false; if (poke && !s.ctx) { try { s.start?.(); } catch (e) { } } if (!s.ctx || !s.master) return false; if (s.ctx.state !== 'running') { try { s.ctx.resume?.()?.catch?.(() => { }); } catch (e) { } return false; } return true; }
  build(poke = false) {
    if (this.built) return this.ready(poke); if (!this.ready(poke)) return false;
    const s = this.snd(), c = s.ctx; this.c = c;
    this.out = c.createGain(); this.out.gain.value = this.on ? 1 : 0; this.out.connect(s.master);
    const noise = (type, f, q) => { const src = c.createBufferSource(); src.buffer = s.noise; src.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; src.connect(fl).connect(g); try { src.start(0, Math.random()); } catch (e) { } return { src, fl, g }; };
    // ambient bed: low murmur + mid chatter + a slow swell from an LFO
    this.bedLo = noise('bandpass', 380, 0.7); this.bedMid = noise('bandpass', 900, 0.9); this.bedHi = noise('bandpass', 1800, 1.2);
    this.bedLo.g.connect(this.out); this.bedMid.g.connect(this.out); this.bedHi.g.connect(this.out);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.11; lg.gain.value = 0.25; lfo.connect(lg); lg.connect(this.bedMid.g.gain); try { lfo.start(); } catch (e) { }
    this.send = c.createGain(); this.send.gain.value = 0.5; if (s.verbIn) this.send.connect(s.verbIn);
    this.built = true;
    if (this.on) { this.out.gain.setTargetAtTime(1, c.currentTime, 0.5); this.setEnergy(this.level, false); }
    return true;
  }
  setOn(on) {
    this.on = on; if (!this.build()) return;
    const t = this.c.currentTime; this.out.gain.cancelScheduledValues(t); this.out.gain.setTargetAtTime(on ? 1 : 0, t, on ? 0.7 : 0.5);
    if (!on) this.stopChant();
  }
  // energy 0..1 sets the bed; hush drops it to a tense near-silence
  setEnergy(e, hush = false) {
    this.level = clamp(e, 0, 1);
    if (this.on && !this.built) { if (!this.build()) return; }
    if (!this.built || !this.ready()) return;
    const t = this.c.currentTime, L = hush ? 0.08 : 0.35 + this.level * 0.65, tc = hush ? 0.35 : 0.75;
    if (this.on && this.out.gain.value < 0.02) this.out.gain.setTargetAtTime(1, t, 0.6);
    this.bedLo.g.gain.setTargetAtTime(0.28 * L, t, tc); this.bedMid.g.gain.setTargetAtTime(0.20 * L, t, tc); this.bedHi.g.gain.setTargetAtTime(0.075 * L * L, t, tc);
  }
  burst(dur, type, f, q, gain, delay = 0, attack = 0.15, pan = 0) {
    const c = this.c, t0 = c.currentTime + delay, src = c.createBufferSource(); src.buffer = this.snd().noise; src.loop = true;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
    src.connect(fl).connect(g); node.connect(this.out); node.connect(this.send);
    try { src.start(t0, Math.random()); src.stop(t0 + dur + 0.05); } catch (e) { }
  }
  roar(strength = 1) {
    if (!this.build(true)) return; if (this.on) this.out.gain.setTargetAtTime(1, this.c.currentTime, 0.15); const k = clamp(strength, 0.3, 1.6);
    for (let i = 0; i < 7; i++) this.burst(2.2 + Math.random() * 1.8 * k, 'bandpass', 420 + i * 230 + Math.random() * 140, 0.8, 0.05 * k, Math.random() * 0.25, 0.25 + Math.random() * 0.3, (Math.random() - 0.5) * 0.8);
    this.burst(1.6, 'lowpass', 300, 0.6, 0.09 * k, 0, 0.3);
    this.applause(2.4 + k, k, 0.15);
    this.setEnergy(Math.min(1, this.level + 0.3));
  }
  applause(dur = 2.5, k = 1, delay = 0) {
    if (!this.build(true)) return; if (this.on) this.out.gain.setTargetAtTime(1, this.c.currentTime, 0.15); const n = Math.round(26 * dur);
    for (let i = 0; i < n; i++) { const d = delay + Math.pow(Math.random(), 0.8) * dur; this.burst(0.035 + Math.random() * 0.03, 'bandpass', 1400 + Math.random() * 2600, 1.4, 0.05 * k * (1 - d / (dur + delay) * 0.6), d, 0.004, (Math.random() - 0.5) * 1.2); }
  }
  gasp(k = 1) {
    if (!this.build(true)) return; if (this.on) this.out.gain.setTargetAtTime(1, this.c.currentTime, 0.15); const c = this.c, t0 = c.currentTime;
    // breathy noise sweeping down, plus a voiced "oh" from detuned formant-filtered saws
    const src = c.createBufferSource(); src.buffer = this.snd().noise; const fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.Q.value = 1.1; fl.frequency.setValueAtTime(1500, t0); fl.frequency.exponentialRampToValueAtTime(620, t0 + 0.9);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.09 * k, t0 + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.1);
    src.connect(fl).connect(g); g.connect(this.out); g.connect(this.send); try { src.start(t0, Math.random()); src.stop(t0 + 1.2); } catch (e) { }
    for (const [f, d] of [[220, 0], [233, 0.03], [196, 0.06], [246, 0.02]]) {
      const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 1.12, t0 + d); o.frequency.exponentialRampToValueAtTime(f * 0.86, t0 + 0.95);
      const fm = c.createBiquadFilter(); fm.type = 'bandpass'; fm.frequency.value = 520; fm.Q.value = 3.5;
      const vg = c.createGain(); vg.gain.setValueAtTime(0.0001, t0 + d); vg.gain.exponentialRampToValueAtTime(0.022 * k, t0 + d + 0.15); vg.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.0);
      o.connect(fm).connect(vg); vg.connect(this.out); vg.connect(this.send); try { o.start(t0 + d); o.stop(t0 + 1.1); } catch (e) { }
    }
  }
  // voiced call: a syllable shaped by two formant filters, pitch falling slightly
  voice(f0, t0, dur, vowel = 'o', gain = 0.03) {
    const c = this.c, o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t0); o.frequency.linearRampToValueAtTime(f0 * 0.94, t0 + dur);
    const F = { o: [500, 900], a: [750, 1250], e: [420, 2100] }[vowel] || [500, 900];
    const sum = c.createGain(); const env = c.createGain(); env.gain.setValueAtTime(0.0001, t0); env.gain.exponentialRampToValueAtTime(gain, t0 + 0.05); env.gain.setValueAtTime(gain, t0 + dur * 0.7); env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    for (const f of F) { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 5; o.connect(b).connect(sum); }
    sum.connect(env); env.connect(this.out); env.connect(this.send); try { o.start(t0); o.stop(t0 + dur + 0.05); } catch (e) { }
  }
  // rhythmic chant: syllables from the name, stomp-stomp-clap under each call
  chant(name, reps = 4, tempo = 0.52) {
    if (!this.build(true)) return; if (this.on) this.out.gain.setTargetAtTime(1, this.c.currentTime, 0.15);
    this.stopChant();
    const syll = Math.max(1, Math.min(4, String(name || '').replace(/[^a-z]/gi, '').replace(/[^aeiouy]+$/i, '').split(/[aeiouy]+/i).filter(Boolean).length || 1));
    const c = this.c, start = c.currentTime + 0.1, vowels = ['o', 'a', 'e'];
    for (let r = 0; r < reps; r++) {
      const t = start + r * tempo * (syll + 1);
      for (let s = 0; s < syll; s++) {
        const ts = t + s * tempo;
        for (const [f, d] of [[128, 0], [146, 0.012], [98, -0.008], [165, 0.02], [120, 0.03]]) this.voice(f * (s === syll - 1 ? 0.9 : 1.05), ts + d, tempo * 0.8, vowels[(s + r) % 3], 0.02);
        this.burst(0.16, 'lowpass', 150, 0.8, 0.16, ts - start, 0.005);   // stomp
      }
      const tc = t + syll * tempo; for (let i = 0; i < 8; i++) this.burst(0.04, 'bandpass', 1800 + Math.random() * 1500, 1.5, 0.05, tc - start + Math.random() * 0.05, 0.003, (Math.random() - 0.5));   // clap
    }
    this.chantUntil = start + reps * tempo * (syll + 1);
  }
  chanting() { return !!this.built && this.c.currentTime < (this.chantUntil || 0); }
  stopChant() { this.chantUntil = 0; }
}
