// Screen furniture shared by every system: toasts, the conversation panel, paper sheets, fades and letterbox bars.
// Opening any of them frees the mouse and pauses the walker; number keys, a pad or a tap pick a choice.
import { $, el, clear, sleep, bus, roundFloatText } from '../util.js';

export class UI {
  constructor(input) {
    this.input = input;
    this.dEl = $('#dialog'); this.sEl = $('#sheet'); this.tEl = $('#toasts'); this.fEl = $('#fade'); this.lb = $('#letterbox');
    this.layers = new Set(); this.choices = null; this.hl = 0;
    window.addEventListener('keydown', (e) => {
      if (!this.choices || this.typing()) return;
      const n = /^Digit([1-9])$/.exec(e.code);
      if (n) { const i = +n[1] - 1; if (i < this.choices.length) { e.preventDefault(); this.pick(i); } return; }
      if (e.code === 'ArrowDown' || e.code === 'ArrowRight') { this.move(1); e.preventDefault(); }
      else if (e.code === 'ArrowUp' || e.code === 'ArrowLeft') { this.move(-1); e.preventDefault(); }
      else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); this.pick(this.hl); }
    });
    // Esc backs out of a conversation or prompt, and of a prompt left on screen after its choice was made.
    // Tab never walks the focus into the conversation's text box; while the phone is up beside a prompt, Tab or Esc
    // puts the phone away even when the cursor is in one of its fields.
    window.addEventListener('keydown', (e) => {
      const esc = e.code === 'Escape' || e.key === 'Escape', tab = e.code === 'Tab';
      if (!esc && !tab) return;
      if (document.querySelector('#flight-sortie, #naval-combat')) return;
      const G = typeof window !== 'undefined' ? window.__onu : null;
      const phone = G?.phone;
      if (phone?.isOpen) {
        if (e.repeat) return;
        if (esc && phone.app === 'stadium') { e.preventDefault(); if (phone._stadBack) phone._stadBack(); else phone.back(); return; }
        e.preventDefault();
        // swallow this keypress: otherwise the same Tab / Esc reaches the game next frame and reopens the phone or opens the menu
        this._swallow = e.code;
        phone.close();
        if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur?.();
        return;
      }
      if (tab) {
        if (this.layers.has('dialog')) {
          e.preventDefault();
          const a = document.activeElement; if (a && a.closest && a.closest('#dialog')) a.blur?.();
          // the text box had the keys, so the game never saw this Tab: open the phone here, as Tab does otherwise
          if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && !this.layers.has('sheet') && !this.layers.has('menu')) phone?.open();
        }
        return;
      }
      if (G?.menu?.isOpen || this.layers.has('menu') || this.layers.has('sheet') || this.layers.has('boot')) return;
      if (!this.layers.has('dialog')) return;
      e.preventDefault(); e.stopPropagation();
      this._swallow = 'Escape';
      if (e.repeat) return;
      this.backOut();
    }, true);
    // bubble phase, after the game's own key listener has recorded the press: drop a key this panel just handled
    window.addEventListener('keydown', (e) => {
      if (!this._swallow || e.code !== this._swallow) return;
      this._swallow = null;
      for (const c of ['Tab', 'Escape', 'KeyP']) { this.input?.edge?.delete(c); this.input?.down?.delete(c); }
    });
    window.addEventListener('keyup', () => { this._swallow = null; });
  }
  // hold V in a conversation to speak aloud; let go to send
  micKeys() { if (this._mk) return; this._mk = 1;
    window.addEventListener('keydown', (e) => { if (e.code === 'KeyV' && !e.repeat && this.layers.has('dialog') && !this.typing() && this._listen) { e.preventDefault(); this._listen(); } }, true);
    window.addEventListener('keyup', (e) => { if (e.code === 'KeyV' && this._rec) this._rec.stop(); }, true); }
  typing() { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA'); }
  get busy() { return this.layers.size > 0; }
  open(k) { this.layers.add(k); this.input.releaseLock(); bus.emit('ui', true); }
  close(k) { this.layers.delete(k); if (!this.busy) bus.emit('ui', false); }

  toast(text, cls = '', ms = 4200) {
    const t = el('div', { class: 'toast pill ' + cls }, roundFloatText(text));
    this.tEl.appendChild(t);
    while (this.tEl.children.length > 3) this.tEl.firstChild.remove();
    setTimeout(() => { t.style.transition = 'opacity .5s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 520); }, ms);
    return t;
  }
  async fade(on, ms = 460) { this.fEl.style.transitionDuration = ms + 'ms'; this.fEl.style.opacity = on ? '1' : '0'; await sleep(ms + 30); }
  bars(on) { this.lb.classList.toggle('on', !!on); }

  // the conversation panel. o: {name, role, rel, line, you, choices:[{t, dis, sub}]} → resolves with the index picked
  // every conversation is free: a scripted scene keeps its choices, and you can also say anything in your own words.
  // The one speaking answers you as themselves, and the scene goes on from where it was.
  async say(o) {
    try { this.onLine?.(o); } catch (e) { /* the voice is a nicety */ }
    if (o.ask || !o.name || !this.freeTalk) return this.sayRaw(o);
    let cur = o;
    for (;;) {
      const r = await this.sayRaw({ ...cur, ask: 'Or say it in your own words\u2026' });
      if (typeof r === 'number' || r == null) return r;
      // no time limit: the answer streams in as it comes, and you can stop waiting whenever you like
      const stopP = this.sayRaw({ name: o.name, role: o.role, rel: o.rel, you: `You: ${r.text}`, line: '\u2026', choices: [{ t: 'Stop waiting' }] }).then(() => { try { this.stopTalk?.(); } catch (e) { /* */ } return null; });
      const reply = await Promise.race([this.freeTalk(cur, r.text).catch(() => null), stopP]);
      cur = { ...o, you: `You: ${r.text}`, line: reply || '(You let it go.)' };
      try { this.onLine?.(cur); } catch (e) { /* */ }
    }
  }
  sayRaw(o) {
    this.micKeys();
    const d = this.dEl; clear(d); this.open('dialog');
    const hd = el('div', { class: 'hd' }, el('span', { class: 'nm' }, o.name || ''), o.role ? el('span', { class: 'rl' }, o.role) : null, o.rel != null ? el('span', { class: 'rel' }, o.rel) : null);
    d.append(hd);
    if (o.you) d.append(el('div', { class: 'you' }, o.you));
    const line = el('div', { class: 'line' }); d.append(line);
    this.typeLine(line, roundFloatText(o.line || ''));
    const ch = el('div', { class: 'ch' });
    const list = o.choices && o.choices.length ? o.choices : [{ t: 'Go on' }];
    const btns = list.map((c, i) => {
      const b = el('button', { class: 'btn', disabled: c.dis ? true : null, onclick: () => this.pick(i) }, el('kbd', null, String(i + 1)), c.t);
      if (c.sub) b.append(el('div', { style: { fontSize: '12px', color: 'var(--dim)', marginTop: '2px' } }, c.sub));
      ch.append(b); return b;
    });
    d.append(ch);
    // your own words: resolves with {text}
    if (o.ask) {
      const inp = el('input', { type: 'text', maxlength: '2000', placeholder: o.ask, 'aria-label': 'Say something in your own words', autocomplete: 'off' });
      const send = () => { const v = inp.value.trim(); if (!v || !this._res) return; const res = this._res; this.choices = null; this._res = null; bus.emit('ui-pick'); res({ text: v }); };
      inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); send(); } else if (e.key === 'Escape') inp.blur(); });
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      let mic = null;
      if (SR) {
        // speak aloud: the browser hears you and writes it down; it is sent when you stop
        const listen = () => { if (this._rec) return; const r = this._rec = new SR(); r.lang = 'en-GB'; r.interimResults = true; r.continuous = false; mic.classList.add('primary'); mic.textContent = 'Listening\u2026';
          r.onresult = (e) => { let t = ''; for (const x of e.results) t += x[0].transcript; inp.value = t; };
          r.onend = () => { this._rec = null; mic.classList.remove('primary'); mic.textContent = '\ud83c\udf99 Speak'; if (inp.value.trim()) send(); };
          r.onerror = (e) => { this.toast(e.error === 'not-allowed' ? 'The browser was not allowed to use the microphone. Allow it from the padlock in the address bar.' : 'Did not catch that.', '', 4000); };
          try { r.start(); } catch (e) { this._rec = null; } };
        mic = el('button', { class: 'btn', type: 'button', title: 'Speak aloud (or hold V)', onclick: () => (this._rec ? this._rec.stop() : listen()) }, '\ud83c\udf99 Speak');
        this._listen = listen;
      }
      // hands-free: the microphone opens by itself once the other has finished speaking, so talk runs like talk
      const hf = () => { try { return localStorage.getItem('onu.handsfree') === '1'; } catch (e) { return false; } };
      const hfBtn = SR ? el('button', { class: 'btn' + (hf() ? ' primary' : ''), type: 'button', title: 'Hands-free: listen as soon as they finish speaking', onclick: () => { try { localStorage.setItem('onu.handsfree', hf() ? '0' : '1'); } catch (e) { /* */ } hfBtn.classList.toggle('primary', hf()); if (hf()) armHF(); } }, 'Hands-free') : null;
      const armHF = () => { const t0 = performance.now(); const tick = () => { if (!hf() || !this._res || this._rec || !inp.isConnected) return; if (window.speechSynthesis?.speaking && performance.now() - t0 < 30000) { setTimeout(tick, 150); return; } listen(); }; setTimeout(tick, 250); };
      d.append(el('form', { class: 'ask', onsubmit: (e) => { e.preventDefault(); send(); } }, inp, mic, ...(hfBtn ? [hfBtn] : []), el('button', { class: 'btn', type: 'submit' }, 'Say it')));
      if (SR && hf()) armHF();
    }
    if (o.note) d.append(el('div', { class: 'asknote' }, o.note));
    this.lineEl = line;
    d.classList.remove('hide');
    this.btns = btns; this.choices = list; this.hl = list.findIndex(c => !c.dis); if (this.hl < 0) this.hl = 0;
    this.mark();
    return new Promise((res) => { this._res = res; setTimeout(() => this.autoGo(), 0); });
  }
  typeLine(elx, text) {
    clearInterval(this._tw); elx.textContent = '';
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || text.length > 420) { elx.textContent = text; return; }
    let i = 0; this._tw = setInterval(() => { i = Math.min(text.length, i + 3); elx.textContent = text.slice(0, i); if (i >= text.length) clearInterval(this._tw); }, 16);
  }
  // words arriving as they are spoken
  setLine(text) { clearInterval(this._tw); if (this.lineEl) { this.lineEl.textContent = text; this.lineEl.scrollTop = this.lineEl.scrollHeight; } }
  mark() { this.btns?.forEach((b, i) => b.classList.toggle('hl', i === this.hl)); }
  move(k) { if (!this.choices) return; const n = this.choices.length; for (let j = 0; j < n; j++) { this.hl = (this.hl + k + n) % n; if (!this.choices[this.hl].dis) break; } this.mark(); }
  // the phone is up: the conversation or sitting moves over beside it and keeps going; a line with nothing to decide
  // runs on by itself after time to read it, and a real choice waits for you
  phoneSide(on) { this.phoneUp = !!on; const d = this.dEl; if (!d) return;
    if (on && innerWidth > 760) { d.style.left = 'calc((100vw - 410px) / 2)'; d.style.width = 'min(780px, calc(100vw - 440px))'; } else { d.style.left = ''; d.style.width = ''; }
    this.autoGo(); }
  autoGo() { clearTimeout(this._autoT); if (!this.phoneUp || !this._res || !this.choices || this.choices.length !== 1 || !this.layers.has('dialog')) return;
    const res = this._res, len = (this.lineEl?.textContent || '').length + 40;
    this._autoT = setTimeout(() => { if (this._res === res && this.phoneUp) this.pick(0); }, Math.min(9000, 1800 + len * 45)); }
  pick(i) {
    clearTimeout(this._autoT);
    const c = this.choices?.[i]; if (!c || c.dis) return;
    const res = this._res; this.choices = null; this._res = null;
    bus.emit('ui-pick');
    res?.(i);
  }
  // Esc in a conversation: take the leave / back / not-now choice when the prompt offers one, otherwise end it safely
  backOut() {
    if (!this.layers.has('dialog')) return false;
    if (this._res && this.choices) {
      const back = /^(\d\s*)?(goodbye|carry on|not yet|not now|leave|leave it|stand up|go on|no\b|never mind|close|put the|back|step outside|step back|step out|dismissed|return later|continue|done|stop waiting|thank you)/i;
      let i = -1;
      for (let k = this.choices.length - 1; k >= 0; k--) { const c = this.choices[k]; if (c && !c.dis && back.test(String(c.t || '').trim())) { i = k; break; } }
      if (i >= 0) { this.pick(i); return true; }
      const res = this._res; this._res = null;
      this.endTalk();
      res(null);
      return true;
    }
    this.endTalk();
    return true;
  }
  endTalk() { if (this._rec) { try { this._rec.onend = null; this._rec.stop(); } catch (e) { } this._rec = null; } this._listen = null; clearInterval(this._tw); this.dEl.classList.add('hide'); clear(this.dEl); this.choices = null; this.close('dialog'); }

  // a paper (or dark) sheet: build(doc, done) fills it; resolves with what done() was given
  sheet(build, { dark = false, closable = true } = {}) {
    const s = this.sEl; clear(s); this.open('sheet');
    const doc = el('div', { class: 'doc' + (dark ? ' dark' : ''), role: 'document' });
    s.append(doc); s.classList.remove('hide');
    return new Promise((res) => {
      const done = (v) => { if (!this.layers.has('sheet')) return; s.classList.add('hide'); clear(s); this.close('sheet'); window.removeEventListener('keydown', esc, true); res(v); };
      const esc = (e) => { if (e.code === 'Escape' && closable) { e.stopPropagation(); e.preventDefault(); done(null); } };
      window.addEventListener('keydown', esc, true);
      if (closable) s.onclick = (e) => { if (e.target === s) done(null); };
      build(doc, done);
    });
  }
}

// helpers for building sheets
export const h2 = (t) => el('h2', null, t);
export const kick = (t) => el('div', { class: 'kick' }, t);
export const p = (t, style) => el('p', style ? { style } : null, t);
export const acts = (...b) => el('div', { class: 'acts' }, ...b);
export const btn = (t, fn, cls = '') => el('button', { class: 'btn ' + cls, onclick: fn }, t);
