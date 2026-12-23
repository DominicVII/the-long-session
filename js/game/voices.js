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
      const h = hashStr(String(n?.id ?? n?.p?.id ?? n?.name ?? 'x')) >>> 0, fem = isFem(n), age = n?.look?.[18] ?? n?.p?.look?.[18] ?? 0.45;
      const parts = chunks(String(text).replace(/[\u201c\u201d]/g, '"').replace(/[*#_`>]+/g, ' ').replace(/\s+/g, ' ').trim());
      const u = new SpeechSynthesisUtterance(parts[0] || '');
      // a woman speaks in a woman's voice and a man in a man's: never the other's. If the machine has none of the right
      // kind, the nearest voice is pitched up or down so that it still reads as theirs.
      // a child, boy or girl, has a high voice: the lighter voices, pitched up
      const kid = !!(n?.look?.[21] ?? n?.p?.look?.[21]);
      const want = fem || kid ? 'f' : 'm', pool = this.list.filter((v) => sexOf(v) === want), unknown = this.list.filter((v) => sexOf(v) === '?');
      const L = pool.length ? pool : unknown.length ? unknown : this.list; if (L.length) u.voice = L[h % L.length];
      const shift = pool.length ? 0 : (fem ? 0.35 : -0.3);
      const a = age > 2 ? (age - 45) / 400 : (age - 0.45) * 0.25;
      u.pitch = Math.max(0.3, Math.min(1.9, 1 + shift + ((h >> 4) % 100) / 100 * 0.24 - 0.12 - a + (kid ? 0.32 : 0)));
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
