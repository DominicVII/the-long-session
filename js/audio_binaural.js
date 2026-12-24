// Warm stereo binaural / Hemi-Sync ambient audio bed.
// A warm harmonic carrier (~160-200 Hz: fundamental plus soft octave and fifth) split across the ears with a subtle
// 10-12 Hz difference (high-alpha / SMR range), so the beat is heard only as a gentle stereo pulse. It runs through the
// game's master gain, so the volume slider and mute silence it too. Off by default; toggle with G.binaural.toggle()
// or the optional key in MERGE_NOTES. The choice is remembered in the game store.
const CARRIER = 180, BEAT = 11;

export class BinauralBed {
  constructor(G) { this.G = G; this.on = !!G.store?.get?.('binaural', false); this.nodes = null; this.level = 0.05; }
  build() {
    const snd = this.G.sound, c = snd?.ctx; if (!c || this.nodes) return !!this.nodes;
    const out = c.createGain(); out.gain.value = 0;
    out.connect(snd.master || c.destination);
    const merge = c.createChannelMerger(2);
    const mk = (freq, ch, type, amp) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = freq; g.gain.value = amp;
      const pan = c.createStereoPanner ? null : null;
      o.connect(g).connect(merge, 0, ch); o.start(); return o;
    };
    const L = CARRIER - BEAT / 2, R = CARRIER + BEAT / 2;
    const osc = [
      mk(L, 0, 'sine', 0.8), mk(R, 1, 'sine', 0.8),
      mk(L * 2, 0, 'sine', 0.18), mk(R * 2, 1, 'sine', 0.18),
      mk(L * 1.5, 0, 'sine', 0.08), mk(R * 1.5, 1, 'sine', 0.08),
    ];
    // a slow swell so it feels alive rather than static
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.012; lfo.connect(lg).connect(out.gain); lfo.start();
    const warm = c.createBiquadFilter(); warm.type = 'lowpass'; warm.frequency.value = 900;
    merge.connect(warm).connect(out);
    this.nodes = { out, osc, lfo };
    return true;
  }
  apply() {
    if (!this.nodes) return;
    const muted = (this.G.sound?.volume ?? 1) <= 0;
    const v = this.on && !muted ? this.level : 0;
    this.nodes.out.gain.setTargetAtTime(v, this.G.sound.ctx.currentTime, 0.8);
  }
  set(on) {
    this.on = !!on; try { this.G.store?.set?.('binaural', this.on); } catch (e) { }
    if (this.on) this.build();
    this.apply();
    try { this.G.ui?.toast?.(this.on ? 'Ambient binaural bed on' : 'Ambient binaural bed off', '', 1800); } catch (e) { }
    return this.on;
  }
  toggle() { return this.set(!this.on); }
  update() {
    if (this.on && !this.nodes) this.build();   // the audio context starts on the first gesture
    const muted = (this.G.sound?.volume ?? 1) <= 0;
    if (this.nodes && (muted !== this._muted || this._wasOn !== this.on)) this.apply();
    this._muted = muted; this._wasOn = this.on;
  }
}

export function startBinaural(G, { key = null } = {}) {
  if (!G || G.binaural) return G?.binaural || null;
  const bed = G.binaural = new BinauralBed(G);
  (G.tickers ||= []).push(() => { try { bed.update(); } catch (e) { } });
  if (key && typeof window !== 'undefined') window.addEventListener('keydown', (e) => {
    if (e.code !== key || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    bed.toggle();
  });
  return bed;
}

export const BINAURAL = { carrier: CARRIER, beat: BEAT, left: CARRIER - BEAT / 2, right: CARRIER + BEAT / 2 };
