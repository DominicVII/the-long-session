// Spoken voices: people say their lines aloud through the browser's own speech, each with a voice, pitch and
// pace of their own that stays theirs. Nothing is recorded and nothing leaves the machine.
import { hashStr, roundFloatText, bus } from '../util.js';
import { accentOf } from './origins.js';
import { hereditaryVoiceStyle } from './family_heredity.js';
import { voiceProfileOf } from '../actors/face52.js';

export function chunks(t, max = 180) {
  const sents = t.match(/[^.!?;:]+[.!?;:]*["')\]]*\s*/g) || [t], out = []; let cur = '';
  for (let x of sents) {
    while (x.length > max) { const k = x.lastIndexOf(' ', max) > 40 ? x.lastIndexOf(' ', max) : max; out.push((cur + x.slice(0, k)).trim()); cur = ''; x = x.slice(k); }
    if ((cur + x).length > max && cur) { out.push(cur.trim()); cur = ''; }
    cur += x;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean);
}

// Sentence-level streaming: from the text that has arrived so far, the sentences that are complete (they end in
// . ! ? or …, with any closing quote or bracket, and are followed by more text or by the end of the reply).
// A long opening sentence may be spoken from its first clause (, ; :) so the voice starts sooner. Abbreviations
// (Mr., Dr., No.), initials and decimals are not sentence ends. → { parts: [sentences ready to speak], upto: index in t }
const ABBR = /(?:^|[\s("'“])(?:mr|mrs|ms|mx|dr|st|jr|sr|prof|gen|sen|rep|gov|capt|col|lt|sgt|hon|rev|no|nos|vs|etc|e\.g|i\.e|fig|approx|dept|esq)\.$/i;
export function readySentences(t, { final = false, first = true, clauseAt = 90 } = {}) {
  t = String(t || ''); const parts = []; let start = 0, upto = 0;
  const emit = (end) => { const x = t.slice(start, end).trim(); if (x) parts.push(x); start = end; upto = end; };
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c !== '.' && c !== '!' && c !== '?' && c !== '…') continue;
    let j = i + 1; while (j < t.length && '.!?…'.includes(t[j])) j++;
    let k = j; while (k < t.length && /["'”)\]\u2019]/.test(t[k])) k++;
    const atEnd = k >= t.length;
    if (atEnd && !final) { i = j - 1; continue; }
    if (!atEnd && !/\s/.test(t[k])) { i = j - 1; continue; }
    const head = t.slice(start, j);
    if (c === '.' && j === i + 1 && (ABBR.test(head) || /(?:^|\s)[A-Z]\.$/.test(head))) { i = j - 1; continue; }
    emit(k); i = k - 1;
  }
  // a long first sentence with no end yet: speak it from a clause boundary
  if (first && !parts.length && !final) {
    const rest = t.slice(start); let cutAt = -1;
    for (const m of rest.matchAll(/[,;:](?=\s)/g)) { if (m.index >= 24) { cutAt = m.index + 1; break; } }
    if (cutAt > 0 && rest.length >= clauseAt * 0.6) emit(start + cutAt);
    else if (rest.length > clauseAt * 2.2) { const sp = rest.lastIndexOf(' ', clauseAt * 2); if (sp > 40) emit(start + sp); }
  }
  if (final && t.slice(start).trim()) emit(t.length);
  return { parts, upto };
}

// which of the machine's voices are women's and which are men's, by the names the systems give them
const FEM = /\b(female|woman|zira|aria|jenny|susan|hazel|libby|sonia|maisie|natasha|clara|ava|emma|michelle|ana|catherine|elsa|heera|neerja|linda|karen|moira|samantha|victoria|tessa|fiona|veena|kate|serena|allison|joanna|salli|kimberly|ivy|kendra|nicole|amy|emily|olivia|amelia|sara|sarah|nancy|jane|ashley|cora|elizabeth|monica|paulina|alice|ellen|anna|molly|isabella|jessa|leah|luna|nova|aurora|ruby|shelley|sandy|flo|grandma|zoe|evie|bella|hollie|yan|mia|sonia|abbi|bella|ada)\b/i;
const MASC = /\b(male|man|david|mark|george|james|ryan|guy|andrew|brian|christopher|eric|roger|steffan|thomas|william|liam|daniel|alex|fred|oliver|richard|ravi|sean|connor|mitchell|prabhat|tom|aaron|arthur|rishi|gordon|lee|ralph|albert|bruce|junior|matthew|joey|justin|kevin|davis|tony|jason|ethan|noah|ollie|elliot|alfie|reed|rocko|eddy|grandpa|ken|nathan|evan|jacob|ryan)\b/i;
const sexOf = (v) => { const n = v.name.replace(/\(.*?\)/g, ' '); if (/female/i.test(n) || FEM.test(n)) return 'f'; if (MASC.test(n)) return 'm'; return '?'; };
// a woman's name, when nothing else says (the Republic's names are Dutch, English, German and more)
const FNAME = /^(anneliese|merel|sanne|dagny|wies|trien|odile|greta|clara|agathe|elske|ilse|katrien|margit|rosalind|theda|vera|mirjam|ada|anna|anne|anouk|astrid|beatrix|bente|britt|carla|charlotte|daan?a|eline|elisabeth|ella|emma|esther|eva|fenna|femke|fleur|floor|freya|hanna|hannah|helga|ida|inge|ingrid|iris|isabel|jana|janna|jet|johanna|julia|juliana|karin|karen|katja|klara|lara|laura|lea|lieke|lisa|lotte|lucia|maaike|maria|marie|marit|marta|martha|mila|nina|noor|olga|petra|rosa|ruth|sara|sarah|sophie|saskia|silke|sofia|tess|tineke|ursula|wilma|yara|zoe|amelia|alice|grace|helen|jane|kate|mary|margaret|elizabeth|victoria|rachel|rebecca|susan|ellen|nora)$/i;
export function isFem(n) {
  const look = n?.look || n?.p?.look; if (look) return !!look[6];
  if (n?.fem != null) return !!n.fem;
  const first = String(n?.p?.name || n?.name || '').trim().split(/\s+/)[0] || '';
  return FNAME.test(first) || (/a$/i.test(first) && !/^(luca|nikola|joshua|elia|sasha|andrea|mustafa|ezra)$/i.test(first));
}

export class Voices {
  constructor(G) {
    this.G = G; this.on = G.store.get('voices', true); this.rate = G.store.get('voiceRate2', 1.3);   /* people speak briskly by default; the settings slider goes up to twice that */ this.cloud = !!G.store.get('voiceCloud', false); this.list = []; this._streams = new Set();
    this._gen = 0; this._q = 0; this._timers = new Set(); this._out = []; this._flushTimer = null; this._activeActor = null; this._activeCb = null; this._started = false; this._watch = null; this._silentSince = 0; this._openStreams = 0;
    const load = () => { try { this.list = (window.speechSynthesis?.getVoices() || []).filter((v) => /^en/i.test(v.lang)); if (!this.list.length) this.list = window.speechSynthesis?.getVoices() || []; } catch (e) { this.list = []; } };
    load(); try { window.speechSynthesis?.addEventListener('voiceschanged', load); } catch (e) { /* none */ }
  }
  get ok() { return typeof window.speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'; }
  set(on) { this.on = on; this.G.store.set('voices', on); if (!on) this.stop(); }
  // cloud voices (Edge's "Online (Natural)" voices) wait on the network before they speak: off unless allowed
  setCloud(on) { this.cloud = !!on; this.G.store.set('voiceCloud', this.cloud); }
  // stop whoever is speaking and every sentence stream still being written
  stop() {
    this._gen = (this._gen || 0) + 1;   // anything deferred or still queued from before is stale now
    this._clearTimers(); this._out = [];
    for (const st of [...(this._streams ||= new Set())]) { try { st.cancel(); } catch (e) { /* */ } } this._streams.clear();
    this._openStreams = 0;
    this._cancelIfBusy();
    this._q = 0;
    this._release();
  }
  _clearTimers() { for (const t of this._timers || []) clearTimeout(t); this._timers?.clear(); this._flushTimer = null; }
  // Edge/Windows stall the main thread on speechSynthesis.cancel(): only call it when something is actually speaking or queued
  _synthBusy() { try { const ss = window.speechSynthesis; return !!(ss && (ss.speaking || ss.pending)); } catch (e) { return false; } }
  _cancelIfBusy() {
    try {
      const ss = window.speechSynthesis; if (!ss) return false;
      if (!ss.speaking && !ss.pending) return false;   // idle: deferred utterances of ours are dropped by the generation token instead
      ss.cancel(); return true;
    } catch (e) { return false; }
  }
  // the live actor behind n: n itself when it is an NPC, else the cast member a descriptor { id, name, look } names
  _actor(n) {
    if (!n || typeof n !== 'object') return null;
    const live = (x) => x && (x.onAir !== undefined || typeof x.speak === 'function' || x.rig || x.pos);
    if (live(n)) return n;
    const L = this.G?.cast?.list; if (!Array.isArray(L)) return n;
    const id = n.id ?? n.p?.id;
    if (id != null) { const h = L.find((x) => x && (x.id === id || x.p?.id === id)); if (h) return h; }
    const nm = n.name ?? n.p?.name;
    if (nm) { const h = L.find((x) => x && (x.name === nm || x.p?.name === nm)); if (h) return h; }
    return n;
  }
  _mouth(a, talk, speaking) {
    if (!a || typeof a !== 'object') return;
    try {
      if (speaking || a.onAir) { a.onAir ||= { look: null, talk: 0 }; a.onAir.talk = talk; a.onAir.speaking = speaking; }
      if (typeof a.speak === 'function' || 'talkPlayer' in a) a.talkPlayer = talk;   // face to face, the mouth moves through talkPlayer
    } catch (e) { /* */ }
  }
  _hush(except) { const a = this._activeActor; if (a && a !== except) this._mouth(a, 0, false); if (a !== except) { this._activeActor = null; this._started = false; } }
  _release() { const a = this._activeActor; if (a) { this._mouth(a, 0, false); try { a.anim?.face52?.speak(null); } catch (x) { /* */ } } this._activeActor = null; this._started = false; this._stopWatch(); }
  _bind(u, gen, actor, text, cb) {
    u.onstart = (e) => {
      if (gen !== this._gen) return;
      this._started = true; this._activeActor = actor; this._silentSince = 0;
      if (actor) {
        const d = Math.max(0.9, Math.min(2.4, String(text || '').length * 0.045));
        this._mouth(actor, d, true);
        if (actor.onAir) { actor.onAir.wordPulse = 1; actor.onAir.charIndex = 0; }
        try { actor.anim?.face52?.speak(String(text || ''), { wpm: Math.round((u.rate || 1) * 155) }); } catch (x) { /* */ }
      }
      this._startWatch();
      try { cb.onStart?.(e); } catch (x) { /* */ }
      try { bus.emit('voice-start', { actor, text, gen }); } catch (x) { /* */ }
    };
    u.onboundary = (e) => {
      if (gen !== this._gen) return;
      const a = actor || this._activeActor;
      if (a) {
        this._mouth(a, 0.7, true);
        if (a.onAir) { a.onAir.wordPulse = (a.onAir.wordPulse || 0) + 1; if (e && e.charIndex != null) a.onAir.charIndex = e.charIndex; }
        try {
          const ci = e?.charIndex ?? 0;
          const rest = String(text || '').slice(ci);
          const m = /^[A-Za-z'\-]+/.exec(rest);
          if (m && m[0]) {
            a.anim?.face52?.onWordBoundary(m[0], Math.round((u.rate || 1) * 160));
            bus.emit('voice-viseme', { actor: a, word: m[0], charIndex: ci, gen });
          }
        } catch (x) { /* */ }
      }
      try { cb.onBoundary?.(e); } catch (x) { /* */ }
      try { bus.emit('voice-boundary', { actor: a, charIndex: e?.charIndex, gen }); } catch (x) { /* */ }
    };
    const done = (e) => {
      if (gen !== this._gen) return;
      this._q = Math.max(0, (this._q || 1) - 1);
      if (this._q === 0 && !(this._out?.length > 0) && !(this._openStreams > 0)) this._finish(e, cb);
    };
    u.onend = done; u.onerror = done;
  }
  _finish(e, cb) {
    const a = this._activeActor;
    if (a) this._mouth(a, 0, false);
    this._activeActor = null; this._started = false;
    this._stopWatch();
    try { cb?.onEnd?.(e); } catch (x) { /* */ }
    try { bus.emit('voice-end', { actor: a }); } catch (x) { /* */ }
  }
  // defer speak() off the click/render frame; one queue keeps the order; anything from an older generation is dropped
  _later(u, gen, delay) {
    (this._out ||= []).push({ u, gen });
    if (this._flushTimer != null) return;
    const id = setTimeout(() => {
      this._flushTimer = null; this._timers.delete(id);
      const batch = this._out || []; this._out = [];
      for (const it of batch) {
        if (it.gen !== this._gen) continue;
        try { window.speechSynthesis.speak(it.u); } catch (e) { /* */ }
      }
    }, delay);
    this._flushTimer = id;
    this._timers.add(id);
  }
  _startWatch() { if (this._watch != null) return; this._watch = setInterval(() => this._tick(), 250); }
  _stopWatch() { if (this._watch != null) { clearInterval(this._watch); this._watch = null; } this._silentSince = 0; }
  _tick() {
    const a = this._activeActor;
    if (!a && !(this._q > 0) && !(this._out?.length > 0)) { this._stopWatch(); return; }
    const synth = this._synthBusy();
    if (synth || this._out?.length > 0) {
      this._silentSince = 0;
      // a voice that never fires boundary events: keep the mouth going while the engine is speaking
      if (a && this._started && synth) {
        if (a.onAir && a.onAir.speaking && a.onAir.talk < 0.3) a.onAir.talk = 0.6;
        if ('talkPlayer' in a && a.onAir?.speaking && a.talkPlayer < 0.3) a.talkPlayer = 0.6;
      }
      return;
    }
    if (this._openStreams > 0) return;   // between streamed sentences
    const now = performance.now();
    if (!this._silentSince) { this._silentSince = now; return; }
    if (now - this._silentSince > 900) { this._q = 0; this._finish(null, this._activeCb); }   // onend never came
  }

  // the voices a person may be given: local (on this machine) voices first; cloud voices only if allowed, or if the
  // machine has no local voice at all
  pool() {
    const L = this.list || [], loc = L.filter((v) => v.localService === true);
    if (!loc.length) return L;
    return this.cloud ? [...loc, ...L.filter((v) => v.localService !== true)] : loc;
  }
  // the voice, pitch and pace that belong to this person (the same every time)
  style(n) {
    const cid = String(n?.id ?? n?.p?.id ?? n?.name ?? 'x'), h = hashStr(cid) >>> 0, fem = isFem(n), age = n?.look?.[18] ?? n?.p?.look?.[18] ?? 0.45;
    const vp = voiceProfileOf(cid, { fem, age });
    // a woman speaks in a woman's voice and a man in a man's: never the other's. If the machine has none of the right
    // kind, the nearest voice is pitched up or down so that it still reads as theirs.
    // a child, boy or girl, has a high voice: the lighter voices, pitched up
    const kid = !!(n?.look?.[21] ?? n?.p?.look?.[21]);
    const want = fem || kid ? 'f' : 'm';
    let base = this.pool();
    if (this.cloud) { const loc = base.filter((v) => v.localService === true); if (loc.some((v) => sexOf(v) === want)) base = loc; }
    const pool = base.filter((v) => sexOf(v) === want), unknown = base.filter((v) => sexOf(v) === '?');
    const L = pool.length ? pool : unknown.length ? unknown : base;
    const pickedVoice = L.length ? L[vp.voiceSlot % L.length] : null;
    const shift = pool.length ? 0 : (fem ? 0.35 : -0.3);
    const a = age > 2 ? (age - 45) / 400 : (age - 0.45) * 0.25;
    let acc = { pace: 0, pitch: 0 }; try { if (this.G?.career && n) acc = accentOf(this.G, n); } catch (e) { /* no origin */ }
    const out = { voice: pickedVoice, profile: vp,
      pitch: Math.max(0.3, Math.min(1.9, vp.pitch + shift + (kid ? 0.32 : 0) + (acc.pitch || 0) * 0.5)),
      rate: Math.max(0.6, Math.min(2.4, vp.rate * this.rate * (1 + (acc.pace || 0) * 0.5))),
      volume: Math.max(0, Math.min(1, (this.G.sound?.volume ?? 0.7) + 0.2)) };
    // Heredity takes priority for children with two recorded parents; contextual voice settings still apply.
    try { return hereditaryVoiceStyle(this.G, n, out, { kid, shift, accentPitch: (acc.pitch || 0) * 0.5, rateMultiplier: this.rate * (1 + (acc.pace || 0) * 0.5) }); } catch (_) { return out; }
  }
  _utt(t, st) { const u = new SpeechSynthesisUtterance(t); if (st.voice) u.voice = st.voice; u.pitch = st.pitch; u.rate = st.rate; u.volume = st.volume; return u; }
  // has this line just been spoken, sentence by sentence, as it streamed in? then it is not spoken again
  spokeStreamed(text) {
    const norm = (x) => String(x || '').replace(/[\u201c\u201d]/g, '"').replace(/[*#_`>]+/g, ' ').replace(/\s+/g, ' ').replace(/^["\s]+|["\s]+$/g, '').trim();
    const d = this._done; if (!d || performance.now() - d.t > 20000) return false;
    const a = norm(text), b = d.text; if (!a || !b) return false;
    return a === b || b.startsWith(a) || a.startsWith(b);
  }
  // a reply being written by the model: each sentence is spoken as soon as it is complete. → a stream:
  //   feed(textSoFar) as the text grows, end(fullText) when it is done, cancel() to drop it (and what it queued)
  stream(n, { interrupt = true, onStart, onBoundary, onEnd } = {}) {
    const V = this; let said = 0, dead = false, started = false, full = '', myGen = null, delay = 0;
    const clean = (x) => roundFloatText(String(x || '').replace(/<think>[\s\S]*?<\/think>/gi, ' ').replace(/[\u201c\u201d]/g, '"').replace(/[*#_`>]+/g, ' ').replace(/\s+/g, ' '));
    const style = this.ok ? this.style(n) : null;
    const actor = this._actor(n);
    const cb = { onStart, onBoundary, onEnd };
    const st = {
      _upto: 0,
      speak(parts) {
        if (!V.on || !V.ok || dead) return;
        for (const p of parts) for (const c of chunks(p)) {
          try {
            if (!started) {
              started = true;
              if (interrupt) {
                for (const o of [...V._streams]) if (o !== st) o.cancel();
                V._gen = (V._gen || 0) + 1; V._clearTimers(); V._out = [];
                delay = V._cancelIfBusy() ? 18 : 0;
                V._q = 0; V._hush(actor);
              }
              myGen = V._gen || 0; V._gen = myGen;
              V._openStreams = (V._openStreams || 0) + 1; st._counted = true;
              V._activeActor = actor; V._activeCb = cb; V._started = false;
              V._mouth(actor, 0, false);   // no mouth before the voice actually starts
            }
            if (myGen !== V._gen) return;   // something newer took over
            const u = V._utt(c, style); V._q = (V._q || 0) + 1; V._bind(u, myGen, actor, c, cb);
            V._later(u, myGen, delay); delay = 0; V._startWatch();
          } catch (e) { /* speech is a nicety */ }
        }
      },
      feed(t) {
        if (dead) return; full = clean(t);
        const th = full.search(/<think>/i), vis = th >= 0 ? full.slice(0, th) : full;
        const r = readySentences(vis.slice(st._upto), { first: said === 0 });
        if (r.parts.length) { said += r.parts.length; st._upto += r.upto; st.speak(r.parts); }
      },
      end(t) {
        if (dead) return; if (t != null) full = clean(t);
        const r = readySentences(full.slice(st._upto), { final: true, first: said === 0 });
        if (r.parts.length) { said += r.parts.length; st.speak(r.parts); }
        st._upto = full.length; dead = true; V._streams.delete(st);
        if (st._counted) { st._counted = false; V._openStreams = Math.max(0, V._openStreams - 1); }
        if (started) {
          V._done = { text: full.replace(/\s+/g, ' ').replace(/^["\s]+|["\s]+$/g, '').trim(), t: performance.now() }; V._last = null;
          if (myGen === V._gen && V._q === 0 && !(V._out?.length > 0) && !(V._openStreams > 0)) V._finish(null, cb);
        }
      },
      cancel() {
        if (dead) return;
        dead = true; V._streams.delete(st);
        if (st._counted) { st._counted = false; V._openStreams = Math.max(0, V._openStreams - 1); }
        if (started && myGen === V._gen) {
          V._gen = (V._gen || 0) + 1; V._clearTimers(); V._out = [];
          V._cancelIfBusy(); V._q = 0;
          if (V._activeActor === actor || !V._activeActor) V._release();
        }
      },
      get spoke() { return started; },
    };
    this._streams.add(st); return st;
  }
  // n: the person (their look decides the register). interrupt: cut off whoever is speaking
  say(n, text, { interrupt = true, queue = 3, onStart, onBoundary, onEnd } = {}) {
    if (!this.on || !this.ok || !text) return;
    if (this.spokeStreamed(text)) return;   // already spoken as it streamed in
    if (interrupt) for (const x of [...this._streams]) x.cancel();
    const now = performance.now(); if (text === this._last && now - this._lastT < 8000) return; this._last = text; this._lastT = now;   // the same line once
    if (!interrupt) { this._q = (this._q || 0); if ((window.speechSynthesis?.speaking || this._out?.length) && this._q >= queue) return; }
    try {
      const parts = chunks(roundFloatText(String(text).replace(/[\u201c\u201d]/g, '"').replace(/[*#_`>]+/g, ' ').replace(/\s+/g, ' ').trim()));
      if (!parts.length) return;
      const sty = this.style(n);
      const actor = this._actor(n);
      const cb = { onStart, onBoundary, onEnd };
      let delay = 0;
      if (interrupt) {
        this._gen = (this._gen || 0) + 1; this._clearTimers(); this._out = [];
        delay = this._cancelIfBusy() ? 18 : 0;
        this._q = 0;
        this._hush(actor);
      }
      const gen = this._gen || 0; this._gen = gen;
      if (interrupt || !this._activeActor) { this._activeActor = actor; this._activeCb = cb; if (interrupt) this._started = false; this._mouth(actor, 0, false); }
      for (const t of parts) {
        const u = this._utt(t, sty);
        this._q = (this._q || 0) + 1; this._bind(u, gen, actor, t, cb);
        this._later(u, gen, delay); delay = 0;
      }
      this._startWatch();
    } catch (e) { /* speech is a nicety */ }
  }
}
