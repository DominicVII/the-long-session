// Sound, made as it plays: persistent location-aware ambient beds (interiors, city, Navy Yard, Fort Steadfast),
// rain and wind, footsteps on marble, wood and grass, thunder, gavel, pen, state car, phone. No recordings.
import { clamp, bus } from './util.js';
import { BUGLE_CALLS, scheduledBaseCall, isMarchingHour } from './game/mil_audio.js';

const MAX_ONESHOTS = 24;

export class Sound {
  constructor(G) {
    this.G = G; this.volume = G.store.get('vol', 0.7); this.ctx = null; this.t = 0;
    this.zone = 'city';
    this._active = 0;
    this._last = new WeakMap();
    this._lastCallKey = '';
    this._nextHarborAt = 0;
    this._nextMarchAt = 0;
    this._marchBeat = 0;
    this._harborIdx = 0;
    bus.on('step', (e) => e.player && this.step(e));
    bus.on('thunder', (indoor) => this.thunder(indoor));
    bus.on('sfx', (k) => this.sfx(k));
    bus.on('horn', (pos, mine) => this.horn(pos, mine));
    bus.on('crash', (imp) => this.crash(imp));
    bus.on('ui-pick', () => this.blip(1100, 0.035, 0.05));
    bus.on('notify', () => this.chime());
    bus.on('land', (v) => this.thump(70, 0.12, clamp(v / 12, 0.1, 0.5)));
    bus.on('splash', () => this.splash());
    bus.on('bugle', (name) => this.bugleCall(name));
    bus.on('pa', (msg, naval) => this.paAnnounce(msg, naval));
  }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    let c;
    try { c = this.ctx = new AC({ latencyHint: 'interactive' }); }
    catch (e) { try { c = this.ctx = new AC(); } catch (e2) { return; } }
    this.master = c.createGain(); this.master.gain.value = this.volume;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
    this.master.connect(comp).connect(c.destination);
    // 2 seconds of shared white noise, reused by beds and one-shots
    const n = c.sampleRate * 2, buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    // Lightweight mono room tail (0.45 s instead of 1.8 s stereo) so reverb stays warm without stalling video
    const rl = Math.floor(c.sampleRate * 0.45), ir = c.createBuffer(1, rl, c.sampleRate);
    const a = ir.getChannelData(0);
    for (let i = 0; i < rl; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 3.0);
    this.verb = c.createConvolver(); this.verb.buffer = ir; this.verbIn = c.createGain(); this.verbIn.gain.value = 0.34; this.verbIn.connect(this.verb).connect(this.master);
    // Persistent ambient beds (steady low-CPU looped noise through fixed filter/gain pairs)
    const bed = (type, f, q) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = Math.random(); const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(this.master); s.start(); return { s, fl, g }; };
    this.rain = bed('lowpass', 5000, 0.4); this.rainHi = c.createBiquadFilter(); this.rainHi.type = 'highpass'; this.rainHi.frequency.value = 350; this.rain.fl.disconnect(); this.rain.fl.connect(this.rainHi).connect(this.rain.g);
    this.wind = bed('bandpass', 320, 0.6);
    this.murmur = bed('bandpass', 620, 0.9);
    this.hum = bed('lowpass', 160, 0.5);
    this.roomBed = bed('lowpass', 190, 0.5);   // steady interior room tone so rooms never drop to dead silence
    this.locBed = bed('lowpass', 280, 0.65);   // persistent outdoor location bed (city, Esopus Navy Yard, Fort Steadfast)
    // the engine
    const o1 = c.createOscillator(), o2 = c.createOscillator(); o1.type = 'sawtooth'; o2.type = 'square';
    const ef = c.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 500; ef.Q.value = 2;
    const eg = c.createGain(); eg.gain.value = 0; this.engPan = c.createStereoPanner ? c.createStereoPanner() : null;
    o1.connect(ef); const og2 = c.createGain(); og2.gain.value = 0.5; o2.connect(og2).connect(ef);
    if (this.engPan) ef.connect(eg).connect(this.engPan).connect(this.master); else ef.connect(eg).connect(this.master);
    o1.start(); o2.start(); this.eng = { o1, o2, ef, eg };
  }
  setVolume(v) {
    this.volume = v; this.G.store.set('vol', v);
    if (this.master && this.ctx) {
      this._last.set(this.master.gain, v);
      this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
    }
  }
  get now() { return this.ctx.currentTime; }
  // Dirty-checked parameter smoothing: skip redundant WebAudio automation events on unchanged values
  set(p, v, tc = 0.25) {
    if (!p || !this.ctx) return;
    const prev = this._last.get(p);
    const eps = Math.abs(v) > 10 ? 2.0 : 0.0015;
    if (prev !== undefined && Math.abs(prev - v) <= eps) return;
    this._last.set(p, v);
    p.setTargetAtTime(v, this.ctx.currentTime, tc);
  }
  _detectZone(cp, indoor) {
    if (indoor) return 'indoor';
    if (!cp) return 'city';
    const ny = this.G.city?.navyYard;
    if (ny && cp.x >= (ny.x0 ?? 700) - 45 && cp.x <= (ny.x1 ?? 868) + 45 && cp.z >= (ny.z0 ?? 66) - 45 && cp.z <= (ny.z1 ?? 214) + 45) return 'navyyard';
    if (!ny && cp.x >= 660 && cp.x <= 910 && cp.z >= 30 && cp.z <= 255) return 'navyyard';
    const ft = this.G.city?.fort;
    if (ft && cp.x >= (ft.x0 ?? 380) - 35 && cp.x <= (ft.x1 ?? 560) + 35 && cp.z >= (ft.z0 ?? 40) - 35 && cp.z <= (ft.z1 ?? 210) + 35) return 'fort';
    if (!ft && cp.x >= 350 && cp.x <= 590 && cp.z >= 15 && cp.z <= 240) return 'fort';
    const af = this.G.city?.airAcademy;
    if (af && cp.x >= (af.x0 ?? 726) - 35 && cp.x <= (af.x1 ?? 820) + 35 && cp.z >= (af.z0 ?? -432) - 35 && cp.z <= (af.z1 ?? -340) + 35) return 'afacademy';
    if (!af && cp.x >= 690 && cp.x <= 855 && cp.z >= -465 && cp.z <= -305) return 'afacademy';
    if (cp.x >= 740 && cp.x <= 890 && cp.z >= -250 && cp.z <= -55) return 'navalacademy';
    return 'city';
  }

  update(dt) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    this.t -= dt; if (this.t > 0) return; this.t = 0.15;
    const G = this.G, sky = G.sky, indoor = !!G.camIndoor, rain = sky?.w?.rain ?? 0;
    const cp = G.camera?.position || { x: 0, y: 0, z: 0 };
    const nowMs = performance.now();
    const zone = this.zone = this._detectZone(cp, indoor);

    // Weather beds
    this.set(this.rain.g.gain, G._rainSealed ? 0 : rain * (indoor ? 0.015 : 0.30));
    this.set(this.rain.fl.frequency, indoor ? 380 : 5200);
    this.set(this.wind.g.gain, indoor ? 0.012 : 0.045 + 0.11 * (sky?.wind || 0));
    this.set(this.wind.fl.frequency, 220 + 180 * Math.sin(nowMs / 3200) ** 2, 0.45);

    // Persistent interior room tone vs location-aware outdoor bed
    if (zone === 'indoor') {
      const roomTone = (G.room?.reverb ?? 0.3) > 0.45 ? 0.026 : 0.021;
      this.set(this.roomBed.g.gain, roomTone, 0.4);
      this.set(this.roomBed.fl.frequency, (G.room?.reverb ?? 0.3) > 0.45 ? 215 : 175, 0.5);
      this.set(this.locBed.g.gain, 0, 0.4);
    } else {
      this.set(this.roomBed.g.gain, 0, 0.4);
      if (zone === 'navyyard') {
        // Esopus Navy Yard waterfront: steady harbor wash + gentle swell
        const swell = 0.85 + 0.15 * Math.sin(nowMs / 2700);
        this.set(this.locBed.fl.frequency, 360 + 90 * Math.sin(nowMs / 3900) ** 2, 0.5);
        this.set(this.locBed.g.gain, 0.046 * swell, 0.45);
      } else if (zone === 'navalacademy') {
        // Naval Academy waterfront & basin: gentle harbor lap + open parade air
        const swell = 0.88 + 0.12 * Math.sin(nowMs / 3100);
        this.set(this.locBed.fl.frequency, 330 + 70 * Math.sin(nowMs / 4200) ** 2, 0.5);
        this.set(this.locBed.g.gain, 0.040 * swell, 0.45);
      } else if (zone === 'fort' || zone === 'afacademy') {
        // Fort Steadfast / Air Force Academy parade ground: open field air & base hum
        this.set(this.locBed.fl.frequency, zone === 'afacademy' ? 275 : 250, 0.5);
        this.set(this.locBed.g.gain, 0.036, 0.45);
      } else {
        // City / town / academy grounds: steady ambient air & distant town wash
        const hr = G.clock?.hour ?? 12;
        const night = hr < 6 || hr >= 22;
        this.set(this.locBed.fl.frequency, night ? 210 : 285, 0.5);
        this.set(this.locBed.g.gain, night ? 0.022 : 0.034, 0.45);
      }
    }

    // Room/crowd murmur
    let near = 0;
    const castList = G.cast?.list || [];
    for (let i = 0; i < castList.length; i++) {
      const n = castList[i];
      if (n.shown && n.state !== 'gone' && n.dist < 16) near++;
    }
    const crowd = indoor ? clamp(near / 20, 0, 1) : clamp(near / 36, 0, 0.55);
    this.set(this.murmur.g.gain, crowd * 0.088 * (0.82 + 0.18 * Math.sin(nowMs / 1400)), 0.35);

    // Distant traffic hum (keeps a low floor outdoors so streets never go flat)
    let td = 1e9;
    const trafficList = G.traffic?.list || [];
    for (let i = 0; i < trafficList.length; i++) {
      const t = trafficList[i];
      const d = Math.hypot(t.pos.x - cp.x, t.pos.z - cp.z);
      if (d < td) td = d;
    }
    this.set(this.hum.g.gain, indoor ? 0.006 : clamp(1 - td / 95, 0, 1) * 0.11 + 0.022, 0.35);

    // Scheduled military & naval base soundscapes (bugle calls, 1MC/PA, harbor ambience, marching cadence)
    if (zone !== 'indoor' && zone !== 'city' && this._active < MAX_ONESHOTS - 6) {
      const hr = ((G.clock?.minute ?? 0) % 1440) / 60;
      const gDay = G.career?.s?.day || 1;
      const call = scheduledBaseCall(zone, hr);
      if (call) {
        const ck = gDay + ':' + zone + ':' + call.key;
        if (this._lastCallKey !== ck) {
          this._lastCallKey = ck;
          if (call.pipe) this.boatswainPipe(call.pipe);
          if (call.bugle) this.bugleCall(call.bugle, call.pipe ? 0.85 : 0);
          if (call.pa) this.paAnnounce(call.pa, zone === 'navyyard' || zone === 'navalacademy', !!call.pipe);
        }
      }
      // Harbor ambience at Esopus Navy Yard & Naval Academy basin (gulls, foghorn, rigging clank)
      if ((zone === 'navyyard' || zone === 'navalacademy') && nowMs >= this._nextHarborAt) {
        const kinds = ['gull', 'rigging', 'foghorn', 'gull', 'rigging'];
        const kind = kinds[this._harborIdx++ % kinds.length];
        this.harborCue(kind);
        this._nextHarborAt = nowMs + 8500 + ((this._harborIdx * 2731) % 7500);
      }
      // Cadence & formation marching footsteps during PT / parade / drill hours (120 BPM)
      if (isMarchingHour(zone, hr) && nowMs >= this._nextMarchAt && this._active < MAX_ONESHOTS - 8) {
        this.marchStep(this._marchBeat++);
        this._nextMarchAt = nowMs + 500;
      }
    }

    // State car engine
    const car = G.car, dc = car?.body?.pos ? car.body.pos.distanceTo(cp) : 1e9;
    const on = !!(car && (car.driving || Math.abs(car.vF) > 0.5) && dc < 60);
    const rpm = car?.rpm || 0.15, thr = car?.throttle || 0;
    this.set(this.eng.o1.frequency, 34 + rpm * 120, 0.08); this.set(this.eng.o2.frequency, 17 + rpm * 60, 0.08);
    this.set(this.eng.ef.frequency, 300 + thr * 900 + rpm * 400, 0.08);
    this.set(this.eng.eg.gain, on ? (car.driving ? 0.06 + thr * 0.05 : 0.05) * clamp(1 - dc / 60, 0, 1) : 0, 0.1);
  }

  _trackOneShot(src, nodes) {
    this._active++;
    let done = false;
    const cleanup = () => {
      if (done) return;
      done = true;
      this._active = Math.max(0, this._active - 1);
      for (let i = 0; i < nodes.length; i++) { try { nodes[i]?.disconnect?.(); } catch (e) { /* */ } }
    };
    if (src) src.onended = cleanup;
    return cleanup;
  }

  // ---- one-shots
  burst(dur, type, f, q, gain, { delay = 0, verb = 0, pan = 0, decay = dur } = {}) {
    const c = this.ctx; if (!c || this._active >= MAX_ONESHOTS) return null;
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = decay > 0.4; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = c.createGain(), t0 = c.currentTime + delay;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(gain, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t0 + decay);
    const nodes = [s, fl, g];
    let out = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); out = p; nodes.push(p); }
    s.connect(fl).connect(g); out.connect(this.master);
    if (verb) { const v = c.createGain(); v.gain.value = verb; out.connect(v).connect(this.verbIn); nodes.push(v); }
    this._trackOneShot(s, nodes);
    s.start(t0, Math.random() * 1.5, decay + 0.05);
    return { s, fl, g };
  }
  tone(f, dur, gain, { type = 'sine', delay = 0, verb = 0, to = null } = {}) {
    const c = this.ctx; if (!c || this._active >= MAX_ONESHOTS) return;
    const o = c.createOscillator(); o.type = type; const g = c.createGain(), t0 = c.currentTime + delay;
    o.frequency.setValueAtTime(f, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(gain, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    const nodes = [o, g];
    o.connect(g).connect(this.master);
    if (verb) { const v = c.createGain(); v.gain.value = verb; g.connect(v).connect(this.verbIn); nodes.push(v); }
    this._trackOneShot(o, nodes);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }
  thump(f, dur, gain, o = {}) { this.tone(f, dur, gain, { ...o, to: f * 0.55 }); }
  brass(f, dur, gain, delay = 0) {   // a brass note: a buzz through a soft filter, held, with a breath at the start (not horn(): that is the car's)
    const c = this.ctx; if (!c || this._active >= MAX_ONESHOTS) return;
    const t0 = c.currentTime + delay, o = c.createOscillator(), o2 = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o2.type = 'triangle'; o.frequency.setValueAtTime(f * 0.985, t0); o.frequency.linearRampToValueAtTime(f, t0 + 0.05); o2.frequency.setValueAtTime(f, t0);
    fl.type = 'lowpass'; fl.frequency.setValueAtTime(f * 2.2, t0); fl.frequency.linearRampToValueAtTime(f * 4, t0 + 0.08); fl.Q.value = 0.8;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(gain, t0 + 0.035); g.gain.setValueAtTime(gain * 0.85, t0 + Math.max(0.05, dur - 0.08)); g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    o.connect(fl); o2.connect(fl); fl.connect(g).connect(this.master); const v = c.createGain(); v.gain.value = 0.35; g.connect(v).connect(this.verbIn);
    this._trackOneShot(o, [o, o2, fl, g, v]);
    o.start(t0); o2.start(t0); o.stop(t0 + dur + 0.05); o2.stop(t0 + dur + 0.05);
  }
  blip(f, dur, gain) { this.tone(f, dur, gain); }
  step(e) {
    if (!this.ctx) return;
    const sp = clamp(e.speed / 6, 0.15, 1), surf = e.surface || 'stone', verb = e.indoor ? (this.G.room?.reverb ?? 0.3) : 0.02;
    if (surf === 'water') { this.burst(0.24, 'lowpass', 800 + Math.random() * 400, 0.7, 0.07 + 0.1 * sp, { verb }); this.burst(0.12, 'bandpass', 2300 + Math.random() * 500, 0.9, 0.03 + 0.05 * sp); return; }
    const k = surf === 'marble' ? [2600, 1.4, 0.05, 95] : surf === 'wood' ? [900, 1.1, 0.06, 120] : surf === 'grass' ? [1300, 0.5, 0.09, 0] : surf === 'carpet' ? [600, 0.6, 0.05, 80] : [1800, 0.9, 0.06, 90];
    this.burst(k[2], surf === 'grass' ? 'lowpass' : 'bandpass', k[0] * (0.9 + Math.random() * 0.2), k[1], 0.05 + 0.09 * sp, { verb });
    if (k[3]) this.thump(k[3], 0.07, 0.06 * sp, { verb: verb * 0.5 });
    if ((this.G.sky?.w?.rain ?? 0) > 0.3 && !e.indoor) this.burst(0.08, 'highpass', 2500, 0.5, 0.03 * sp);
  }
  thunder(indoor) {
    if (!this.ctx) return;
    const d = 0.25 + Math.random() * 1.6, g = indoor ? 0.14 : 0.28;
    const b = this.burst(4.5, 'lowpass', indoor ? 180 : 320, 0.7, g, { delay: d, decay: 4.5 });
    if (b) { const t = this.now + d; b.g.gain.setValueAtTime(g, t + 0.05); for (let i = 1; i < 5; i++) b.g.gain.linearRampToValueAtTime(g * (0.35 + Math.random() * 0.65) * (1 - i / 6), t + i * 0.6); b.g.gain.exponentialRampToValueAtTime(0.0008, t + 4.4); }
    this.burst(0.25, 'bandpass', 1400, 0.6, indoor ? 0.03 : 0.12, { delay: d });
  }
  horn(pos, mine) {
    if (!this.ctx) return;
    const cp = this.G.camera.position, d = pos ? Math.hypot(pos.x - cp.x, pos.z - cp.z) : 0;
    const g = (mine ? 0.09 : 0.07) * clamp(1 - d / 120, 0, 1); if (g < 0.003) return;
    this.tone(392, 0.45, g, { type: 'square' }); this.tone(494, 0.45, g * 0.8, { type: 'square' });
  }
  crash(imp) { if (!this.ctx) return; const g = clamp(imp / 16, 0.1, 0.8); this.burst(0.5, 'lowpass', 1600, 0.6, g * 0.5); this.thump(60, 0.3, g * 0.5); this.burst(0.25, 'highpass', 3000, 0.4, g * 0.15, { delay: 0.04 }); }
  chime() { if (!this.ctx) return; this.tone(880, 0.35, 0.035); this.tone(1320, 0.45, 0.03, { delay: 0.12 }); }
  splash() { if (!this.ctx) return; this.burst(0.9, 'lowpass', 1400, 0.5, 0.25); this.burst(0.4, 'bandpass', 3200, 0.6, 0.08, { delay: 0.1 }); }
  sfx(k) {
    if (!this.ctx) return;
    const room = this.G.room?.reverb ?? 0.35;
    switch (k) {
      case 'gavel': for (const t of [0, 0.32]) { this.thump(210, 0.12, 0.25, { delay: t, verb: room + 0.3 }); this.burst(0.04, 'bandpass', 2600, 1, 0.12, { delay: t, verb: room }); } break;
      case 'pen': for (let i = 0; i < 12; i++) this.burst(0.03 + Math.random() * 0.03, 'bandpass', 3800 + Math.random() * 1500, 2, 0.025, { delay: i * 0.085 + Math.random() * 0.03 }); break;
      case 'stamp': this.thump(85, 0.18, 0.3, { verb: room }); this.burst(0.08, 'lowpass', 900, 0.6, 0.2); break;
      case 'click': this.burst(0.03, 'highpass', 2400, 0.7, 0.07); this.tone(1800, 0.02, 0.03); break;
      case 'door': this.thump(120, 0.14, 0.18); this.burst(0.07, 'bandpass', 1200, 0.8, 0.08, { delay: 0.02 }); break;
      case 'phone': this.blip(1500, 0.04, 0.04); this.blip(1900, 0.05, 0.035); break;
      case 'tick': this.blip(1200, 0.03, 0.04); break;
      case 'send': { const b = this.burst(0.3, 'bandpass', 600, 1.2, 0.07); if (b) b.fl.frequency.exponentialRampToValueAtTime(3200, this.now + 0.28); break; }
      case 'ring': for (const t of [0, 0.45]) { this.tone(440, 0.35, 0.03, { delay: t }); this.tone(480, 0.35, 0.03, { delay: t }); } break;
      case 'chime': this.chime(); break;
      case 'strike': this.tone(523, 1.8, 0.05, { verb: 0.35 }); this.tone(1046, 1.1, 0.014, { verb: 0.35 }); this.tone(1568, 0.6, 0.006, { verb: 0.3 }); break;   // the long-case clock
      case 'record': {
        // Continuous Record Player: plays full multi-bar compositions indefinitely until the user clicks again to stop
        if (this._recordTimer) {
          clearInterval(this._recordTimer); this._recordTimer = null; this._recordPlaying = false;
          this.tone(240, 0.14, 0.025, { type: 'sine', verb: 0.1 });
          break;
        }
        const TRACKS = [
          { tempo: 0.36, mel: [392,494,587,659, 587,523,494,440, 392,440,494,587, 784,698,659,587, 523,587,659,784, 659,587,523,494, 440,494,523,587, 494,440,392,392], bass: [196,196,220,220, 196,196,247,262, 262,262,220,220, 196,220,196,196] },
          { tempo: 0.42, mel: [330,392,440,523, 494,440,392,330, 294,330,392,440, 523,494,440,392, 440,523,587,659, 587,523,494,440, 392,440,494,440, 392,330,294,330], bass: [165,165,196,196, 147,147,165,165, 220,220,196,196, 165,147,165,165] },
          { tempo: 0.34, mel: [262,330,392,523, 494,392,330,294, 330,392,440,523, 587,523,494,392, 523,587,659,784, 698,659,587,523, 440,494,523,440, 392,330,294,262], bass: [131,131,165,165, 175,175,196,196, 131,131,175,175, 196,196,131,131] },
        ];
        this._recordIdx = ((this._recordIdx || 0) + 1) % TRACKS.length;
        this._recordPlaying = true;
        let step = 0;
        const playBar = () => {
          if (!this._recordPlaying) return;
          const tr = TRACKS[this._recordIdx];
          for (let k = 0; k < 4; k++) {
            const idx = (step + k) % tr.mel.length;
            const f = tr.mel[idx];
            const d = k * tr.tempo;
            this.tone(f, tr.tempo * 1.15, 0.026, { delay: d, type: 'triangle', verb: 0.32 });
            if (k % 2 === 0) {
              const bf = tr.bass[Math.floor(idx / 2) % tr.bass.length];
              this.tone(bf, tr.tempo * 2.1, 0.020, { delay: d, type: 'sine', verb: 0.25 });
              this.tone(bf * 1.5, tr.tempo * 1.8, 0.011, { delay: d + 0.02, type: 'triangle', verb: 0.28 });
            }
          }
          step = (step + 4) % tr.mel.length;
          if (step === 0) this._recordIdx = (this._recordIdx + 1) % TRACKS.length;
        };
        playBar();
        this._recordTimer = setInterval(playBar, Math.round(TRACKS[this._recordIdx].tempo * 4000));
        break;
      }
      case 'bell': for (const [f, t] of [[2637, 0], [3136, 0.11], [2637, 0.24]]) this.tone(f, 0.9, 0.05, { delay: t, verb: 0.2 }); break;   // the bell over a shop door
      case 'schoolbell': for (let i = 0; i < 9; i++) { const t = i * 0.19 + (i % 2) * 0.02; this.tone(1180, 0.5, 0.032, { delay: t, verb: 0.25 }); this.tone(2950, 0.3, 0.012, { delay: t, verb: 0.2 }); this.tone(1770, 0.4, 0.014, { delay: t }); } break;   // a hand bell, rung in the passage
      case 'drip': this.tone(1500, 0.07, 0.018, { to: 700 }); this.tone(2300, 0.05, 0.006, { delay: 0.01 }); break;   // a drop into the bucket
      case 'coin': for (const [f, t] of [[2093, 0], [2637, 0.07]]) this.tone(f, 0.22, 0.025, { delay: t }); this.burst(0.05, 'highpass', 5000, 0.8, 0.03); break;
      case 'bugle': for (const [f, t, d] of [[392, 0, 0.18], [523, 0.2, 0.18], [659, 0.4, 0.36], [523, 0.8, 0.18], [659, 1.0, 0.18], [784, 1.2, 0.6], [659, 1.85, 0.18], [523, 2.05, 0.55]]) this.brass(f, d, 0.045, t); break;   // the College's own call, on the four notes a bugle has
      case 'whistle': {
        if (this._active >= MAX_ONESHOTS) break;
        const c = this.ctx, t0 = c.currentTime, o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain();
        o.frequency.value = 2900; l.frequency.value = 28; lg.gain.value = 140; l.connect(lg).connect(o.frequency);
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.045, t0 + 0.02); g.gain.setValueAtTime(0.045, t0 + 0.42); g.gain.linearRampToValueAtTime(0.0001, t0 + 0.52);
        o.connect(g).connect(this.master);
        this._trackOneShot(o, [o, l, lg, g]);
        o.start(t0); l.start(t0); o.stop(t0 + 0.6); l.stop(t0 + 0.6);
        break;
      }   // the pea whistle
      case 'pock': this.thump(460, 0.075, 0.32, { verb: 0.42 }); this.burst(0.034, 'bandpass', 1850, 1.8, 0.24, { verb: 0.38 }); this.burst(0.016, 'highpass', 3200, 1.2, 0.16, { verb: 0.28 }); break;   // the ball off a paddle, across a ground
      case 'cheer': for (let i = 0; i < 6; i++) this.burst(1.3 + Math.random() * 0.7, 'bandpass', 650 + i * 210 + Math.random() * 120, 0.8, 0.032, { delay: i * 0.05 + Math.random() * 0.08, verb: 0.55, decay: 1.1 }); this.burst(0.5, 'highpass', 2600, 0.5, 0.02, { delay: 0.05, verb: 0.4 }); break;   // a crowd on its feet
      case 'groan': this.burst(1.1, 'lowpass', 520, 0.7, 0.05, { verb: 0.5, decay: 0.9 }); this.burst(0.8, 'bandpass', 380, 1.2, 0.03, { delay: 0.1, verb: 0.5 }); break;   // the other half of the crowd
      case 'hangup': this.blip(480, 0.12, 0.05); this.tone(480, 0.12, 0.05, { delay: 0.2 }); break;
      case 'defense_chant': {
        // Basketball/arena "DE-FENSE! boom-boom" bass drum + organ stabs
        for (let r = 0; r < 2; r++) {
          const d = r * 1.15;
          this.tone(92, 0.22, 0.085, { delay: d, type: 'sine', verb: 0.2 });
          this.tone(74, 0.24, 0.085, { delay: d + 0.28, type: 'sine', verb: 0.2 });
          this.tone(220, 0.16, 0.045, { delay: d + 0.56, type: 'sawtooth', verb: 0.25 });
          this.tone(262, 0.18, 0.045, { delay: d + 0.78, type: 'sawtooth', verb: 0.25 });
        }
        break;
      }
      case 'buzzer': {
        // Authentic arena horn / end-of-set buzzer
        this.tone(118, 0.65, 0.075, { type: 'sawtooth', verb: 0.35 });
        this.tone(121, 0.65, 0.065, { type: 'square', verb: 0.35 });
        this.tone(236, 0.62, 0.04, { type: 'sawtooth', verb: 0.35 });
        break;
      }
      case 'swish_fanfare': {
        // Crisp stadium stinger on big points / aces / match winners
        [523, 659, 784, 1046].forEach((f, i) => {
          this.tone(f, 0.22, 0.052, { delay: i * 0.075, type: 'triangle', verb: 0.32 });
          this.tone(f / 2, 0.24, 0.032, { delay: i * 0.075, type: 'sawtooth', verb: 0.28 });
        });
        break;
      }
      case 'walkup_riff': {
        // Upbeat ballpark organ changeover riff
        [330, 392, 440, 494, 523, 494, 440, 523].forEach((f, i) => {
          this.tone(f, 0.18, 0.048, { delay: i * 0.11, type: 'sawtooth', verb: 0.3 });
        });
        break;
      }
      case 'organ_charge': for (const [f, t, d] of [[392, 0, 0.14], [523, 0.15, 0.14], [659, 0.30, 0.14], [784, 0.45, 0.28], [659, 0.76, 0.14], [784, 0.92, 0.48]]) { this.tone(f, d, 0.09, { delay: t, type: 'triangle', verb: 0.5 }); this.tone(f * 2, d, 0.035, { delay: t, type: 'sine', verb: 0.45 }); } break;
      case 'stadium_horn': this.brass(261.6, 0.65, 0.12, 0); this.brass(329.6, 0.65, 0.10, 0.04); this.brass(392.0, 0.75, 0.11, 0.08); break;
      case 'rally_beat': this.thump(140, 0.08, 0.14, { verb: 0.35 }); this.burst(0.04, 'bandpass', 1200, 1.2, 0.08, { delay: 0.18, verb: 0.35 }); break;
      case 'reveille': this.bugleCall('reveille'); break;
      case 'retreat': this.bugleCall('retreat'); break;
      case 'taps': this.bugleCall('taps'); break;
      case 'bosun': this.boatswainPipe('all_hands'); break;
      case 'foghorn': this.harborCue('foghorn'); break;
      case 'gull': this.harborCue('gull'); break;
    }
  }

  // Procedural bugle calls on real schedule (Reveille, Retreat, Taps, Mess, Colors) — respects MAX_ONESHOTS
  bugleCall(name = 'reveille', startOffset = 0) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const seq = BUGLE_CALLS[name] || BUGLE_CALLS.reveille;
    // Play notes via lightweight setTimeout scheduling so long calls like Taps never saturate MAX_ONESHOTS
    for (let i = 0; i < seq.length; i++) {
      const [f, t, d, gs] = seq[i];
      const ms = Math.max(0, Math.round((startOffset + t) * 1000));
      setTimeout(() => {
        if (!this.ctx || this.ctx.state !== 'running' || this._active >= MAX_ONESHOTS - 2) return;
        this.brass(f, d, 0.036 * gs, 0);
      }, ms);
    }
  }
  // Procedural US Navy Boatswain's Pipe ("All Hands", "Attention", "Watch Relief")
  boatswainPipe(kind = 'watch') {
    const c = this.ctx; if (!c || c.state !== 'running' || this._active >= MAX_ONESHOTS - 3) return;
    const t0 = c.currentTime;
    const o = c.createOscillator(), lfo = c.createOscillator(), lfoG = c.createGain(), g = c.createGain();
    o.type = 'sine';
    lfo.frequency.value = kind === 'all_hands' ? 24 : 18;
    lfoG.gain.value = 110;
    lfo.connect(lfoG).connect(o.frequency);
    o.frequency.setValueAtTime(2450, t0);
    o.frequency.exponentialRampToValueAtTime(3480, t0 + 0.18);
    o.frequency.setValueAtTime(3480, t0 + 0.45);
    o.frequency.exponentialRampToValueAtTime(2600, t0 + 0.68);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(0.032, t0 + 0.03);
    g.gain.setValueAtTime(0.030, t0 + 0.58);
    g.gain.linearRampToValueAtTime(0.0001, t0 + 0.72);
    o.connect(g).connect(this.master);
    const v = c.createGain(); v.gain.value = 0.25; g.connect(v).connect(this.verbIn);
    this._trackOneShot(o, [o, lfo, lfoG, g, v]);
    o.start(t0); lfo.start(t0); o.stop(t0 + 0.76); lfo.stop(t0 + 0.76);
  }
  // Procedural 1MC / Base PA chime + subtle intercom static burst + HUD toast
  paAnnounce(text, naval = false, piped = false) {
    const c = this.ctx;
    if (c && c.state === 'running' && this._active < MAX_ONESHOTS - 4) {
      if (!piped) {
        if (naval) {
          this.tone(784, 0.22, 0.024, { type: 'sine', verb: 0.2 });
          this.tone(659, 0.28, 0.022, { type: 'sine', delay: 0.18, verb: 0.2 });
        } else {
          this.tone(660, 0.20, 0.022, { type: 'triangle', verb: 0.2 });
          this.tone(523, 0.28, 0.020, { type: 'triangle', delay: 0.16, verb: 0.2 });
        }
      }
      // Brief bandpass PA mic key click
      this.burst(0.06, 'bandpass', 1800, 2.2, 0.018, { delay: piped ? 0.7 : 0.36 });
    }
    if (text && this.G?.ui?.toast) {
      try { this.G.ui.toast(text, 5200); } catch (e) { /* */ }
    }
  }
  // Procedural Harbor Ambience: sea gulls, deep foghorn/ship horn, rigging halyard clank & timber creak
  harborCue(kind = 'gull') {
    const c = this.ctx; if (!c || c.state !== 'running' || this._active >= MAX_ONESHOTS - 4) return;
    const t0 = c.currentTime;
    if (kind === 'gull') {
      const o = c.createOscillator(), fl = c.createBiquadFilter(), g = c.createGain();
      o.type = 'sawtooth';
      fl.type = 'bandpass'; fl.frequency.value = 2100; fl.Q.value = 3.2;
      o.frequency.setValueAtTime(1650, t0);
      o.frequency.exponentialRampToValueAtTime(2550, t0 + 0.14);
      o.frequency.exponentialRampToValueAtTime(1320, t0 + 0.42);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0.016, t0 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0006, t0 + 0.46);
      o.connect(fl).connect(g).connect(this.master);
      const v = c.createGain(); v.gain.value = 0.28; g.connect(v).connect(this.verbIn);
      this._trackOneShot(o, [o, fl, g, v]);
      o.start(t0); o.stop(t0 + 0.5);
    } else if (kind === 'foghorn') {
      // Distant resonant ship / harbor foghorn (low dual-harmonic brass drone)
      this.tone(92, 1.85, 0.024, { type: 'sawtooth', verb: 0.42 });
      this.tone(138, 1.75, 0.014, { type: 'triangle', delay: 0.04, verb: 0.38 });
    } else {
      // Rigging halyard metallic ping against mast + subtle wooden hull creak
      this.tone(1180, 0.24, 0.010, { type: 'triangle', verb: 0.22 });
      this.tone(1690, 0.16, 0.007, { type: 'sine', delay: 0.09, verb: 0.18 });
      this.tone(108, 0.32, 0.012, { type: 'sine', delay: 0.18, to: 82 });
    }
  }
  // Procedural 120 BPM formation marching footsteps & subtle cadence downbeat
  marchStep(beat = 0) {
    const c = this.ctx; if (!c || c.state !== 'running' || this._active >= MAX_ONESHOTS - 6) return;
    const left = (beat & 1) === 0;
    const downbeat = (beat % 4) === 0;
    this.burst(0.055, 'bandpass', left ? 1150 : 1320, 1.1, downbeat ? 0.028 : 0.020, { verb: 0.08 });
    if (downbeat) this.thump(92, 0.09, 0.022, { verb: 0.06 });
  }

}
