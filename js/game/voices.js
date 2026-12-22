// Spoken voices: people say their lines aloud through the browser's own speech, each with a voice, pitch and
// pace of their own that stays theirs. Nothing is recorded and nothing leaves the machine.
import { hashStr } from '../util.js';

function chunks(t, max = 180) {
  const sents = t.match(/[^.!?;:]+[.!?;:]*["')\]]*\s*/g) || [t], out = []; let cur = '';
  for (let x of sents) {
    while (x.length > max) { const k = x.lastIndexOf(' ', max) > 40 ? x.lastIndexOf(' ', max) : max; out.push((cur + x.slice(0, k)).trim()); cur = ''; x = x.slice(k); }
    if ((cur + x).length > max && cur) { out.push(cur.trim()); cur = ''; }
    cur += x;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean);
}

export class Voices {
  constructor(G) {
    this.G = G; this.on = G.store.get('voices', true); this.rate = G.store.get('voiceRate', 1); this.list = [];
    const load = () => { try { this.list = (window.speechSynthesis?.getVoices() || []).filter((v) => /^en/i.test(v.lang)); if (!this.list.length) this.list = window.speechSynthesis?.getVoices() || []; } catch (e) { this.list = []; } };
    load(); try { window.speechSynthesis?.addEventListener('voiceschanged', load); } catch (e) { /* none */ }
  }
  get ok() { return typeof window.speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'; }
  set(on) { this.on = on; this.G.store.set('voices', on); if (!on) this.stop(); }
  stop() { try { window.speechSynthesis?.cancel(); } catch (e) { /* */ } }
  // n: the person (their look decides the register). interrupt: cut off whoever is speaking
  say(n, text, { interrupt = true, queue = 3 } = {}) {
    if (!this.on || !this.ok || !text) return;
    const now = performance.now(); if (text === this._last && now - this._lastT < 8000) return; this._last = text; this._lastT = now;   // the same line once
    if (!interrupt) { this._q = (this._q || 0); if (window.speechSynthesis?.speaking && this._q >= queue) return; }
    try {
      const h = hashStr(String(n?.id ?? n?.name ?? 'x')) >>> 0, fem = !!(n?.look && n.look[6]), age = n?.look?.[18] ?? 45;
      // the whole of it, in sentence-sized pieces: one long utterance is cut off partway by some browsers
      const parts = chunks(String(text).replace(/[\u201c\u201d]/g, '"').replace(/[*#_`>]+/g, ' ').replace(/\s+/g, ' ').trim());
      const u = new SpeechSynthesisUtterance(parts[0] || '');
      const pool = this.list.filter((v) => (fem ? /female|woman|zira|samantha|victoria|karen|moira|susan|hazel|libby|sonia|aria|jenny/i : /male|man\b|david|daniel|alex|fred|george|ryan|guy|mark|james|oliver/i).test(v.name));
      const L = pool.length ? pool : this.list; if (L.length) u.voice = L[h % L.length];
      u.pitch = Math.max(0.3, Math.min(1.8, (fem ? 1.12 : 0.82) + ((h >> 4) % 100) / 100 * 0.36 - 0.18 - (age - 45) / 400));
      u.rate = Math.max(0.6, Math.min(1.5, (0.94 + ((h >> 9) % 100) / 100 * 0.2) * this.rate));
      u.volume = Math.max(0, Math.min(1, (this.G.sound?.volume ?? 0.7) + 0.2));
      if (interrupt) { window.speechSynthesis.cancel(); this._q = 0; }
      this._q = (this._q || 0) + 1; u.onend = u.onerror = () => { this._q = Math.max(0, (this._q || 1) - 1); };
      window.speechSynthesis.speak(u);
      for (const t of parts.slice(1)) {
        const v = new SpeechSynthesisUtterance(t); v.voice = u.voice; v.pitch = u.pitch; v.rate = u.rate; v.volume = u.volume;
        this._q++; v.onend = v.onerror = () => { this._q = Math.max(0, (this._q || 1) - 1); }; window.speechSynthesis.speak(v);
      }
    } catch (e) { /* speech is a nicety */ }
  }
}
