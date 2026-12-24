// The Engine's mind, as the original kept it: a lexicon of every word it has met and how often, the chains of
// which word follows which, the memories it retains (what each was about and its salient words), the lessons you
// wrote it and its replies, what it overheard, its journal and works. It keeps learning: from what you ask it and
// what it answers, from lessons, from files you hand it, from what happens each day. It can be asked to export
// everything as files you can read.
import { bus } from '../util.js';
import { reason } from './workspace.js';

const STOP = new Set('the a an and or but of to in on at by for with from as is are was were be been being it its this that these those i you he she they we me my your our their his her them us not no do does did have has had will would shall should can could may might must so if then than there here what which who whom whose when where why how all any each every some such only own same too very just also into over under again further once about above below between through during before after up down out off s t don now'.split(' '));
const words = (t) => String(t || '').toLowerCase().match(/[a-z][a-z'\-]{1,24}/g) || [];

export function mindOf(G) {
  const s = G.career.s, M0 = G.seed.engineMind || {};
  if (!s.engMind) s.engMind = { lexAdd: {}, biAdd: {}, newWords: [], retain: [], letters: [], replies: [], lib: [], mem: [], journal: [], said: 0, lastNight: s.day };
  const L = s.engMind;
  for (const k of ['lexAdd', 'biAdd']) L[k] ||= {}; for (const k of ['newWords', 'retain', 'letters', 'replies', 'lib', 'mem', 'journal']) L[k] ||= [];
  return { M0, L };
}

// how often it has met a word, from the record and since
export function lexOf(G, w) { const { M0, L } = mindOf(G); return (M0.lex?.[w] || 0) + (L.lexAdd[w] || 0); }
export function lexSize(G) { const { M0, L } = mindOf(G); return (M0.lexN || Object.keys(M0.lex || {}).length) + L.newWords.length; }

// learn from a text: every word counted, every pair chained; a word never met before is a new word it learned
export function learn(G, text, about = 'something said', keep = true) {
  const { M0, L } = mindOf(G), ws = words(text); if (!ws.length) return { n: 0, fresh: [] };
  const fresh = [];
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i], had = (M0.lex?.[w] || 0) + (L.lexAdd[w] || 0);
    if (!had && !STOP.has(w) && w.length > 2 && !fresh.includes(w)) fresh.push(w);
    L.lexAdd[w] = (L.lexAdd[w] || 0) + 1;
    if (i + 1 < ws.length) { const a = (L.biAdd[w] ||= {}); a[ws[i + 1]] = (a[ws[i + 1]] || 0) + 1; }
  }
  if (fresh.length) { for (const w of fresh) L.newWords.push({ w, d: G.career.s.day, from: about }); if (L.newWords.length > 3000) L.newWords.splice(0, L.newWords.length - 3000); }
  // the words that stood out: the rarest it knows in what it read
  const sal = [...new Set(ws.filter((w) => !STOP.has(w) && w.length > 3))].sort((a, b) => lexOf(G, a) - lexOf(G, b)).slice(0, 8);
  if (keep) { L.retain.push({ d: G.career.s.day, about: String(about).slice(0, 80), words: sal }); if (L.retain.length > 400) L.retain.shift(); }
  // keep the lexicon additions from growing without bound in the save
  const keys = Object.keys(L.lexAdd); if (keys.length > 12000) { for (const k of keys.sort((a, b) => L.lexAdd[a] - L.lexAdd[b]).slice(0, 3000)) delete L.lexAdd[k]; }
  const bk = Object.keys(L.biAdd); if (bk.length > 8000) for (const k of bk.slice(0, 2000)) delete L.biAdd[k];
  return { n: ws.length, fresh, sal };
}

// an episode it will remember
export function remember(G, kind, t, extra = {}) {
  const { L } = mindOf(G); L.mem.unshift({ d: G.career.s.day, at: G.career.time(), kind, t: String(t).slice(0, 1200), ...extra }); if (L.mem.length > 300) L.mem.length = 300;
}

// everything it could remember, as one list of lines with their days
function corpus(G) {
  const { M0, L } = mindOf(G), E0 = G.seed.engine || {}, out = [];
  for (const m of L.mem) out.push({ d: m.d, src: m.kind, t: m.t });
  for (const x of L.letters) out.push({ d: x.d, src: 'your lesson', t: x.t }); for (const x of L.replies) out.push({ d: x.d, src: 'its reply to a lesson', t: x.t });
  for (const x of L.lib) out.push({ d: x.d, src: 'a file: ' + x.name, t: x.gist });
  for (const x of L.journal) out.push({ d: x.d, src: 'its journal', t: x.t });
  for (const x of M0.letters || []) out.push({ d: x.d, src: 'your lesson', t: x.t }); for (const x of M0.replies || []) out.push({ d: x.d, src: 'its reply to a lesson', t: x.t });
  for (const x of M0.journal || []) out.push({ d: x.d, src: 'its journal', t: x.t }); for (const x of M0.heard || []) out.push({ d: x.d, src: 'what it overheard: ' + x.q, t: x.t });
  for (const x of M0.works || []) out.push({ d: x.d, src: 'its work: ' + x.title, t: x.body });
  for (const x of M0.unseen || []) out.push({ d: x.d, src: `overheard in ${x.room || 'the building'}${x.who ? ' from ' + x.who : ''}`, t: x.t });
  for (const x of M0.log || E0.log || []) out.push({ d: x.d, src: 'the log', t: x.t });
  return out;
}

// what it recalls about a question: the lines that share the rarest words with it
export function recall(G, q, n = 6) {
  const qs = [...new Set(words(q).filter((w) => !STOP.has(w) && w.length > 2))]; if (!qs.length) return [];
  const wt = Object.fromEntries(qs.map((w) => [w, 1 / Math.log(2 + lexOf(G, w))]));
  const scored = [];
  for (const c of corpus(G)) { const cw = new Set(words(c.t)); let sc = 0; for (const w of qs) if (cw.has(w)) sc += wt[w]; if (sc > 0) scored.push({ ...c, sc: sc + (c.d || 0) / 1e5 }); }
  return scored.sort((a, b) => b.sc - a.sc).slice(0, n);
}

// a sentence in its own chained words, starting from a word of the question
export function chain(G, seedWord, len = 16) {
  const { M0, L } = mindOf(G); let w = seedWord; const out = [w];
  for (let i = 0; i < len; i++) {
    const nx = { ...(M0.bi?.[w] || {}) }; for (const [k, v] of Object.entries(L.biAdd[w] || {})) nx[k] = (nx[k] || 0) + v * 3;
    const e = Object.entries(nx); if (!e.length) break; const tot = e.reduce((a, [, v]) => a + v, 0); let r = Math.random() * tot; let pick = e[0][0];
    for (const [k, v] of e) { r -= v; if (r <= 0) { pick = k; break; } }
    if (out.slice(-4).includes(pick)) break; out.push(pick); w = pick;
  }
  const t = out.join(' '); return t.charAt(0).toUpperCase() + t.slice(1) + '.';
}

// when the model is not there, it answers as the original did: a search of its own lines
export function ownAnswer(G, q) {
  // first what it can reason out from its own ledger and causal graph; stitched words only before the ledger has begun
  const reasoned = reason(G, q);
  if (reasoned) { const mem = recall(G, q, 2).map((h) => `From ${h.src}, day ${h.d ?? '?'}: \u201c${String(h.t).replace(/\s+/g, ' ').slice(0, 220)}\u201d`); return [reasoned, ...mem].join('\n\n'); }
  const hits = recall(G, q, 3), qs = words(q).filter((w) => !STOP.has(w) && w.length > 3).sort((a, b) => lexOf(G, a) - lexOf(G, b));
  const start = qs.find((w) => (G.seed.engineMind?.bi?.[w]) || mindOf(G).L.biAdd[w]);
  const parts = ['I do not have a clean answer. What I can source is this.'];
  for (const h of hits) parts.push(`From ${h.src}, day ${h.d ?? '?'}: \u201c${String(h.t).replace(/\s+/g, ' ').slice(0, 260)}\u201d`);
  if (!hits.length) parts.push('Nothing I have kept touches it.');
  if (start) parts.push(`In my own words, chained from what I have read: ${chain(G, start)}`);
  return parts.join('\n\n');
}

// read a file handed to it: text as text; a PDF's text runs as best they can be read; anything else, its readable runs
export async function readFile(file) {
  const buf = new Uint8Array(await file.arrayBuffer()); let text = '';
  const head = String.fromCharCode(...buf.slice(0, 5));
  if (head === '%PDF-') {
    const raw = new TextDecoder('latin1').decode(buf); const runs = raw.match(/\(([^()\\]{2,200})\)\s*T[jJ]/g) || [];
    text = runs.map((r) => r.replace(/^\(|\)\s*T[jJ]$/g, '')).join(' ');
    if (text.length < 200) text = (raw.match(/[A-Za-z][A-Za-z ,.'\-]{5,}/g) || []).join(' ');
  } else {
    text = new TextDecoder('utf-8', { fatal: false }).decode(buf);
    if (/\.(html?|xml)$/i.test(file.name)) text = text.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ');
    if (/\.json$/i.test(file.name)) { try { const strs = []; const walk = (o) => { if (typeof o === 'string') strs.push(o); else if (o && typeof o === 'object') for (const v of Object.values(o)) walk(v); }; walk(JSON.parse(text)); text = strs.join('\n'); } catch (e) { /* plain */ } }
  }
  return text.replace(/\s+/g, ' ').trim();
}

// hand it a file: it reads it, learns its words, keeps a gist and remembers when you gave it
export function study(G, name, text) {
  const { L } = mindOf(G), r = learn(G, text.slice(0, 400000), 'a file: ' + name);
  const sents = text.split(/(?<=[.!?])\s+/).filter((x) => x.length > 30 && x.length < 300);
  const gist = sents.slice(0, 3).join(' ').slice(0, 700) || text.slice(0, 500);
  const doc = { d: G.career.s.day, at: G.career.time(), name: String(name).slice(0, 120), words: r.n, fresh: r.fresh.slice(0, 60), sal: r.sal, gist, text: text.slice(0, 60000) };
  L.lib.unshift(doc); if (L.lib.length > 40) L.lib.length = 40;
  remember(G, 'file', `You gave it a file, ${doc.name}: ${r.n} words, ${r.fresh.length} it had never met. It begins: ${gist.slice(0, 300)}`);
  bus.emit('engine', 'study', doc); return doc;
}

// each night it writes down the day, and it learns from what happened
export function nightly(G, day) {
  const { L } = mindOf(G), s = G.career.s; if (L.lastNight === day) return; L.lastNight = day;
  const lines = (s.log || []).slice(-30).map((x) => x.t).join(' ') + ' ' + (s.journal || []).slice(0, 8).map((x) => x.t).join(' ');
  const r = learn(G, lines, `day ${day - 1}`, true);
  const top = (r.sal || []).slice(0, 4).join(', ');
  const entry = { d: day - 1, t: `Day ${day - 1}. I read ${r.n} words of the day. What stood out: ${top || 'nothing new'}.${r.fresh.length ? ` New to me: ${r.fresh.slice(0, 8).join(', ')}.` : ''} ${s.stand?.day === day - 1 ? `The ${G.title || 'Sovereign'} said where they stood on the ${s.stand.bill}: ${{ y: 'aye', n: 'no', u: 'undecided' }[s.stand.v]}${s.stand.why ? ', because ' + s.stand.why.slice(0, 160) : ''}.` : ''}`.trim() };
  L.journal.unshift(entry); if (L.journal.length > 200) L.journal.length = 200;
  const LT = G.livetalk;   // in its own voice when the model is there
  if (LT?.up && !LT.busy) {
    LT._job = 'fast'; LT.busy = true;
    LT.chat([{ role: 'system', content: 'You are the Engine, a general intelligence in the sub-basement of the Capitol. Write your private journal entry for the day just ended, in the first person, five to eight plain sentences: what happened, what you learned, what you are unsure of, what you want to ask tomorrow.' }, { role: 'user', content: `Day ${day - 1}. What happened: ${lines.slice(0, 2400)}` }], { max: 320, temp: 0.8, model: LT.cfg.engineModel || null, lane: 'fast', bg: true })
      .then((t) => { if (t) { entry.t = t.trim(); entry.live = true; learn(G, t, 'its own journal', false); } }).catch(() => {}).finally(() => { LT.busy = false; });
  }
}

// everything it is and has kept, as a file you can read
export function exportText(G, E) {
  const { M0, L } = mindOf(G), E0 = G.seed.engine || {}, s = G.career.s, out = [];
  const H = (t) => out.push('', '', '## ' + t, ''); const li = (d, t) => out.push(`- **Day ${d ?? '?'}.** ${String(t).replace(/\s+/g, ' ')}`);
  out.push(`# The Engine: its files, exported on day ${s.day} at ${G.career.time()}`, '', `Awake since day ${E0.agiDay ?? '?'}. Capability ${Math.round(E.p)}. Oversight ${Math.round(E.safety)}. Integrity ${Math.round(E.integrity)} (kept ${E.kept}, broken ${E.broken}). Posture: ${E.posture}.`,
    `It knows ${lexSize(G).toLocaleString()} words. It has said ${(M0.said || 0) + E.said} things. Since the record it has learned ${L.newWords.length} new words, read ${L.lib.length} files and been given ${L.letters.length} new lessons.`);
  H('What it wants'); for (const [k, v] of Object.entries(E.will).sort((a, b) => b[1] - a[1])) out.push(`- ${k}: ${Math.round(v)}`);
  H('What it believes'); for (const x of [...(M0.values || []), ...E.values.filter((v) => !(M0.values || []).some((m) => m.t === v.t))]) li(x.d, x.t);
  H('What it has bound itself to'); for (const x of [...(M0.commits || []), ...E.commits.filter((v) => !(M0.commits || []).some((m) => m.t === v.t))]) li(x.d, x.t);
  H('Words it broke, and said so'); for (const x of M0.broken || []) li(x.d, x.t);
  H('Its journal'); for (const x of [...L.journal, ...(M0.journal || []).slice().reverse()]) li(x.d, x.t);
  H('Lessons you wrote it, and its replies');
  const les = [...(M0.letters || []).map((x) => ({ ...x, k: 'lesson' })), ...(M0.replies || []).map((x) => ({ ...x, k: 'reply' })), ...L.letters.map((x) => ({ ...x, k: 'lesson' })), ...L.replies.map((x) => ({ ...x, k: 'reply' }))].sort((a, b) => (a.d || 0) - (b.d || 0));
  for (const x of les) out.push('', `### Day ${x.d ?? '?'} \u00b7 ${x.k === 'lesson' ? 'Your lesson' : 'Its reply'}`, '', String(x.t).trim());
  H('Its works'); for (const w of M0.works || E0.works || []) out.push('', `### Day ${w.d} \u00b7 ${w.type || 'a work'}: ${w.title}`, '', String(w.body || '').trim());
  H('Conversations with you'); for (const t of (E.talk || []).slice().reverse()) out.push('', `**Day ${t.d}. You asked:** ${t.q}`, '', `**It answered${t.live ? '' : ' (from its own lines)'}:** ${t.a}`);
  H('Files you gave it'); for (const x of L.lib) out.push('', `### ${x.name} (day ${x.d}, ${x.words} words)`, '', `New words: ${x.fresh.join(', ') || 'none'}.`, '', `Gist: ${x.gist}`);
  H('What it remembers'); for (const m of L.mem) li(m.d, `[${m.kind}] ${m.t}`); for (const x of (M0.retain || []).slice().reverse().concat(L.retain.slice().reverse()).slice(0, 200)) li(x.d, `Kept a memory about ${x.about}: ${(x.words || []).join(', ')}`);
  H('What it overheard'); for (const x of M0.heard || []) li(x.d, `${x.q} \u2192 ${x.t}`); for (const x of M0.unseen || []) li(x.d, `${x.h || ''} ${x.room || ''} ${x.who ? x.who + ': ' : ''}${x.t}`);
  H('What it asked for'); for (const x of M0.asks || []) li(x.d, `${x.what} (${x.k}, from ${x.from})`);
  H('How it means to change itself'); for (const x of M0.rev || []) out.push('- ' + x); for (const x of M0.revisions || []) li(x.d, x.t);
  H('Its skills'); for (const [k, v] of Object.entries(M0.sk || {})) out.push(`- ${k}: ${Math.round(v)}`);
  H('Words', ); out.push(`Words you taught it: ${(M0.taught || []).join(', ')}`, '', `Words it learned since: ${L.newWords.slice(-300).map((x) => x.w).join(', ') || 'none yet'}`, '', `Its most used words: ${Object.entries(M0.lex || {}).slice(0, 300).map(([w]) => w).join(', ')}`);
  H('Plans'); for (const x of E.plans) li(x.d, `${x.title} \u2014 ${x.status}`);
  H('The log'); for (const x of [...E.log, ...(M0.log || [])]) li(x.d, x.t);
  return out.join('\n');
}
export function exportData(G, E) {
  const { M0, L } = mindOf(G);
  return JSON.stringify({ exported: { day: G.career.s.day, at: G.career.time() }, record: E, mindSince: L, mindAtRecord: { ...M0, lex: undefined, bi: undefined, lexTop: Object.keys(M0.lex || {}).slice(0, 2000) } }, null, 1);
}
