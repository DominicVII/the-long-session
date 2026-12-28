// Spoken voices: people say their lines aloud through the browser's own speech, each with a voice, pitch and
// pace of their own that stays theirs. Nothing is recorded and nothing leaves the machine.
import { hashStr, roundFloatText } from '../util.js';
import { accentOf } from './origins.js';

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
    const load = () => { try { this.list = (window.speechSynthesis?.getVoices() || []).filter((v) => /^en/i.test(v.lang)); if (!this.list.length) this.list = window.speechSynthesis?.getVoices() || []; } catch (e) { this.list = []; } };
    load(); try { window.speechSynthesis?.addEventListener('voiceschanged', load); } catch (e) { /* none */ }
  }
  get ok() { return typeof window.speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'; }
  set(on) { this.on = on; this.G.store.set('voices', on); if (!on) this.stop(); }
  // cloud voices (Edge's "Online (Natural)" voices) wait on the network before they speak: off unless allowed
  setCloud(on) { this.cloud = !!on; this.G.store.set('voiceCloud', this.cloud); }
  // stop whoever is speaking and every sentence stream still being written
  stop() { for (const st of [...(this._streams ||= new Set())]) { try { st.cancel(); } catch (e) { /* */ } } this._streams.clear(); try { window.speechSynthesis?.cancel(); } catch (e) { /* */ } }
  // the voices a person may be given: local (on this machine) voices first; cloud voices only if allowed, or if the
  // machine has no local voice at all
  pool() {
    const L = this.list || [], loc = L.filter((v) => v.localService === true);
    if (!loc.length) return L;
    return this.cloud ? [...loc, ...L.filter((v) => v.localService !== true)] : loc;
  }
  // the voice, pitch and pace that belong to this person (the same every time)
  style(n) {
    const h = hashStr(String(n?.id ?? n?.p?.id ?? n?.name ?? 'x')) >>> 0, fem = isFem(n), age = n?.look?.[18] ?? n?.p?.look?.[18] ?? 0.45;
    // a woman speaks in a woman's voice and a man in a man's: never the other's. If the machine has none of the right
    // kind, the nearest voice is pitched up or down so that it still reads as theirs.
    // a child, boy or girl, has a high voice: the lighter voices, pitched up
    const kid = !!(n?.look?.[21] ?? n?.p?.look?.[21]);
    const want = fem || kid ? 'f' : 'm';
    let base = this.pool();
    if (this.cloud) { const loc = base.filter((v) => v.localService === true); if (loc.some((v) => sexOf(v) === want)) base = loc; }
    const pool = base.filter((v) => sexOf(v) === want), unknown = base.filter((v) => sexOf(v) === '?');
    const L = pool.length ? pool : unknown.length ? unknown : base;
    const shift = pool.length ? 0 : (fem ? 0.35 : -0.3);
    const a = age > 2 ? (age - 45) / 400 : (age - 0.45) * 0.25;
    let acc = { pace: 0, pitch: 0 }; try { if (this.G?.career && n) acc = accentOf(this.G, n); } catch (e) { /* no origin */ }
    return { voice: L.length ? L[h % L.length] : null,
      pitch: Math.max(0.3, Math.min(1.9, 1 + shift + ((h >> 4) % 100) / 100 * 0.24 - 0.12 - a + (kid ? 0.32 : 0) + (acc.pitch || 0))),
      rate: Math.max(0.6, Math.min(2.4, (0.94 + ((h >> 9) % 100) / 100 * 0.2) * this.rate * (1 + (acc.pace || 0)))),
      volume: Math.max(0, Math.min(1, (this.G.sound?.volume ?? 0.7) + 0.2)) };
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
  stream(n, { interrupt = true } = {}) {
    const V = this; let said = 0, dead = false, started = false, full = '';
    const clean = (x) => roundFloatText(String(x || '').replace(/<think>[\s\S]*?<\/think>/gi, ' ').replace(/[\u201c\u201d]/g, '"').replace(/[*#_`>]+/g, ' ').replace(/\s+/g, ' '));
    const style = this.ok ? this.style(n) : null;
    const st = {
      _upto: 0,
      speak(parts) {
        if (!V.on || !V.ok || dead) return;
        for (const p of parts) for (const c of chunks(p)) {
          try {
            if (!started) {
              started = true;
              if (interrupt) { for (const o of [...V._streams]) if (o !== st) o.cancel(); window.speechSynthesis.cancel(); V._q = 0; }
            }
            const u = V._utt(c, style); V._q = (V._q || 0) + 1; u.onend = u.onerror = () => { V._q = Math.max(0, (V._q || 1) - 1); };
            window.speechSynthesis.speak(u);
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
        if (started) { V._done = { text: full.replace(/\s+/g, ' ').replace(/^["\s]+|["\s]+$/g, '').trim(), t: performance.now() }; V._last = null; }
      },
      cancel() { if (dead) return; dead = true; V._streams.delete(st); if (started) { try { window.speechSynthesis.cancel(); } catch (e) { /* */ } V._q = 0; } },
      get spoke() { return started; },
    };
    this._streams.add(st); return st;
  }
  // n: the person (their look decides the register). interrupt: cut off whoever is speaking
  say(n, text, { interrupt = true, queue = 3 } = {}) {
    if (!this.on || !this.ok || !text) return;
    if (this.spokeStreamed(text)) return;   // already spoken as it streamed in
    if (interrupt) for (const x of [...this._streams]) x.cancel();
    const now = performance.now(); if (text === this._last && now - this._lastT < 8000) return; this._last = text; this._lastT = now;   // the same line once
    if (!interrupt) { this._q = (this._q || 0); if (window.speechSynthesis?.speaking && this._q >= queue) return; }
    try {
      const parts = chunks(roundFloatText(String(text).replace(/[\u201c\u201d]/g, '"').replace(/[*#_`>]+/g, ' ').replace(/\s+/g, ' ').trim()));
      const sty = this.style(n), u = this._utt(parts[0] || '', sty);
      if (interrupt) { window.speechSynthesis.cancel(); this._q = 0; }
      this._q = (this._q || 0) + 1; u.onend = u.onerror = () => { this._q = Math.max(0, (this._q || 1) - 1); };
      window.speechSynthesis.speak(u);
      for (const t of parts.slice(1)) {
        const v = this._utt(t, sty);
        this._q++; v.onend = v.onerror = () => { this._q = Math.max(0, (this._q || 1) - 1); }; window.speechSynthesis.speak(v);
      }
    } catch (e) { /* speech is a nicety */ }
  }
}
