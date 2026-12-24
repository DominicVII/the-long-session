// Pocket AI: everyone in the Republic carries their own private line to the Engine, the way people carry an
// assistant in their pocket. In the background, on the world's own hours, people privately consult it about the things
// they would not say aloud: the laws as they stand, what a repeal would undo, the constitutional amendments, the gaps in
// a clause, and the rules the Engine itself works under. What they work through stays private. It is kept only as a short
// gist in a bounded store, and it shapes their mood, their legal stance and how they lean on a bill or a repeal.
// Nothing here is written into anyone's on-screen conversation: the thread you see is only your own.
import { bus, clamp } from '../util.js';
import { registry } from './corpus.js';

const MAX_PEOPLE = 32;      // per-person records kept
const MAX_BG = 20;          // Engine background memory of private consultations (gists only)
const MAX_STANDS = 3;       // legal stances kept per person
const PER_HOUR = 3;         // consultations per world hour

const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
const short = (t, n = 90) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);

export function pocketOf(G) {
  const s = G.career.s;
  if (!s.pocket || s.pocket.v !== 1) s.pocket = { v: 1, day: s.day, hour: -1, n: 0, ppl: {}, bg: [], you: { n: 0, d: null } };
  const P = s.pocket; P.ppl = P.ppl || {}; P.bg = P.bg || []; P.you = P.you || { n: 0, d: null };
  return P;
}

// before the corpus has been built by the game itself, read it once without leaving it in the save
function registryReadOnly(C) { const had = !!C.s.corpus; const R = registry(C); const e = R.entries || []; if (!had) delete C.s.corpus; return e; }

// the living law: the bill corpus, the statute book, the law of the constitution, the Engine's charter and posture
export function lawBook(G) {
  const C = G.career, s = C.s, out = { laws: [], pending: [], amendments: [], repeals: [], engine: [] };
  let entries = [];
  // read the living corpus if it exists; never build it here, so a background tick does not grow the save
  try { entries = (s.corpus && s.corpus.v === 1 ? s.corpus.entries : null) || registryReadOnly(C) || []; } catch (e) { entries = []; }
  for (const e of entries) {
    const row = { title: short(e.title, 110), code: e.code || e.hr || '', status: e.status || '', kind: e.kind || '', clauses: (e.clauses || []).map((c) => short(c, 120)), sponsor: e.sponsor || '' };
    if (e.kind === 'amendment' || /amendment|constitution/i.test(e.title || '') || e.domain === 'constitution') out.amendments.push(row);
    if (/repeal/i.test(e.title || '') || (e.clauses || []).some((c) => /\brepeal/i.test(c))) out.repeals.push(row);
    if (e.status === 'law' || e.status === 'passed') out.laws.push(row); else if (!/defeat/i.test(e.status || '')) out.pending.push(row);
  }
  for (const x of s.statute || []) {
    if (!x?.title) continue;
    if (!out.laws.some((l) => l.title === short(x.title, 110)) && !/before|reject|fail|veto/i.test(x.fate || '')) out.laws.push({ title: short(x.title, 110), code: '', status: x.fate || 'law', kind: x.kind || '', clauses: (x.text?.clauses || []).map((c) => short(c, 120)), sponsor: x.text?.sponsor || '' });
  }
  const L = s.law || {};
  if (Array.isArray(L.amended)) for (const a of L.amended) if (!out.amendments.some((m) => m.title.toLowerCase().includes(String(a)))) out.amendments.push({ title: 'Constitutional amendment on ' + a, code: 'Const. Amend.', status: 'ratified', kind: 'amendment', clauses: [], sponsor: '' });
  if (L.limits) out.amendments.push({ title: 'Term limits on the offices (' + Object.entries(L.limits).map(([k, v]) => k + ' ' + v).join(', ') + ')', code: 'Const.', status: 'in force', kind: 'limits', clauses: [], sponsor: '' });
  const E = s.eng || {}, ch = E.charter || {};
  const ART = { posted: 'it gathers no household\u2019s records without a posted reason', unasked: 'it does not act on any one person unasked', power: 'it does not raise its own compute or power', consent: 'no reform without a filed plan', key: 'a named keyholder may suspend it', heed: 'it heeds the charter' };
  for (const k of Object.keys(ch)) out.engine.push('Charter: ' + (ART[k] || k));
  out.engine.push('Posture: ' + ({ open: 'anyone in the building may ask it anything', charter: 'it answers within the charter', sealed: 'it speaks to the keyholder alone' }[E.posture] || E.posture || 'open'));
  if (s.bill?.title) out.pending.unshift({ title: short(s.bill.title, 110), code: s.bill.hr || '', status: 'before the House', kind: '', clauses: (s.bill.clauses || []).map((c) => short(c, 120)), sponsor: s.bill.sponsor || '', pos: s.bill.pos || null });
  return out;
}

const KINDS = ['law', 'repeal', 'amendment', 'loophole', 'engine', 'strategy'];

function subjectFor(B, kind, r) {
  if (kind === 'amendment' && B.amendments.length) return pick(B.amendments, r);
  if (kind === 'repeal') { const pool = B.repeals.concat(B.laws); if (pool.length) return pick(pool, r); }
  if (kind === 'engine') return { title: pick(B.engine, r) || 'the Engine\u2019s rules', code: 'Engine', status: '', clauses: [] };
  const pool = B.pending.concat(B.laws);
  return pool.length ? pick(pool, r) : { title: 'the law as it stands', code: '', status: '', clauses: [] };
}

// how a person stands on a subject: their own politics against the bill's, and what they have already worked out
function stanceFor(p, subj, kind, r, prev) {
  const pos = Array.isArray(p?.pos) ? p.pos : [0, 0, 0, 0];
  let base = (pos[0] || 0) / 100 * 0.4 + (pos[3] || 0) / 100 * 0.3 + (r - 0.5) * 0.6;
  if (kind === 'repeal') base = -base * 0.8 + (r - 0.5) * 0.3;
  if (kind === 'loophole') base = (r - 0.5) * 1.2;
  const v = clamp((prev ?? 0) * 0.5 + base, -1, 1);
  return Math.round(v * 100) / 100;
}
const standWord = (v, kind) => kind === 'loophole' ? (v > 0.25 ? 'sees a way through it' : v < -0.25 ? 'finds it tight' : 'is still reading it')
  : v > 0.25 ? 'leans for it' : v < -0.25 ? 'leans against it' : 'is undecided';

function gistFor(name, kind, subj, v) {
  const t = subj.code ? subj.code + ' ' + subj.title : subj.title;
  switch (kind) {
    case 'repeal': return 'Privately asked what repealing ' + t + ' would undo, and ' + standWord(v, kind) + '.';
    case 'amendment': return 'Privately asked how ' + t + ' changes what is allowed, and ' + standWord(v, kind) + '.';
    case 'loophole': return 'Privately asked where the wording of ' + t + (subj.clauses[0] ? ' (\u201c' + subj.clauses[0] + '\u201d)' : '') + ' leaves room, and ' + standWord(v, kind) + '.';
    case 'engine': return 'Privately asked about the Engine\u2019s rules: ' + t + '.';
    case 'strategy': return 'Privately weighed how to move on ' + t + ' without saying so in the open, and ' + standWord(v, kind) + '.';
    default: return 'Privately asked what ' + t + ' requires of them, and ' + standWord(v, kind) + '.';
  }
}

function recOf(P, id, name) {
  let R = P.ppl[id];
  if (!R) { R = P.ppl[id] = { name: short(name, 28), n: 0, mood: 0, lean: 0, st: [], k: '', ref: '', d: 0 }; }
  return R;
}

// one private consultation
export function consult(G, p, hour = 0) {
  const P = pocketOf(G), s = G.career.s, B = lawBook(G);
  const id = String(p.id ?? p.name), r1 = hash(id + ':' + s.day + ':' + hour + ':k'), r2 = hash(id + ':' + s.day + ':' + hour + ':s');
  const kind = pick(KINDS, r1), subj = subjectFor(B, kind, r2);
  const R = recOf(P, id, p.name);
  const prevStand = R.st.find((x) => x.t === subj.title);
  const v = stanceFor(p, subj, kind, hash(id + ':' + hour + ':v' + s.day), prevStand?.v);
  const gist = gistFor(p.name, kind, subj, v);
  R.n++; R.d = s.day; R.k = kind; R.ref = short(subj.title, 60);
  if (prevStand) { prevStand.v = v; prevStand.k = kind; prevStand.d = s.day; }
  else { R.st.unshift({ t: short(subj.title, 50), k: kind, v, d: s.day }); if (R.st.length > MAX_STANDS) R.st.length = MAX_STANDS; }
  // lean on bills and repeals: the average of their stances, weighted to the latest
  R.lean = Math.round(clamp(R.st.reduce((a, x, i) => a + x.v / (i + 1), 0) / R.st.reduce((a, x, i) => a + 1 / (i + 1), 0), -1, 1) * 100) / 100;
  // mood: working something through privately settles some people and unsettles others
  const dm = (kind === 'loophole' ? 0.06 : kind === 'engine' ? 0.02 : 0.04) * (v >= 0 ? 1 : -1) + (hash(id + s.day + hour) - 0.5) * 0.04;
  R.mood = Math.round(clamp(R.mood * 0.85 + dm, -0.3, 0.3) * 1000) / 1000;
  try { const PS = G.career.s.psy; if (PS && PS[id]) PS[id].pocket = R.mood; } catch (e) { }
  P.n++;
  P.bg.unshift({ d: s.day, h: hour, id, who: short(p.name, 26), k: kind, ref: short((subj.code ? subj.code + ' ' : '') + subj.title, 60), g: short(gist, 110) });
  if (P.bg.length > MAX_BG) P.bg.length = MAX_BG;
  bound(P);
  return { id, kind, ref: subj.title, v, gist };
}

function bound(P) {
  const ks = Object.keys(P.ppl);
  if (ks.length > MAX_PEOPLE) { ks.sort((a, b) => (P.ppl[a].d - P.ppl[b].d) || (P.ppl[a].n - P.ppl[b].n)); for (const k of ks.slice(0, ks.length - MAX_PEOPLE)) delete P.ppl[k]; }
}

// an hour of the world: a few people take their pocket AI aside
export function hourly(G, hour) {
  const P = pocketOf(G), s = G.career.s;
  if (P.day === s.day && P.hour === hour) return [];
  P.day = s.day; P.hour = hour;
  const ppl = (G.seed.people || []).filter((p) => p && p.name && p.id !== G.seed.you?.id);
  if (!ppl.length) return [];
  const out = [];
  for (let i = 0; i < PER_HOUR; i++) {
    const p = ppl[Math.floor(hash(s.day + ':' + hour + ':' + i + ':p') * ppl.length)];
    if (p) out.push(consult(G, p, hour));
  }
  // the player carries a pocket AI too: their own private record, which only grows when they consult it
  const you = G.seed.you; if (you) { const Y = recOf(P, 'you', you.name); P.you = { n: Y.n, d: Y.d }; }
  applyLean(G);
  return out;
}

// their private leaning reaches the floor: a small bias on how each member votes, recomputed from the pocket record
export function applyLean(G) {
  const H = G.career.house; if (!H?.seats) return;
  const P = pocketOf(G);
  H.pocket = H.seats.map((st) => { const R = st.id != null ? P.ppl[String(st.id)] : null; return R ? Math.round(R.lean * 0.06 * 1000) / 1000 : 0; });
}

export function pocketLean(G, id) { const R = pocketOf(G).ppl[String(id)]; return R ? R.lean : 0; }
export function pocketMood(G, id) { const R = pocketOf(G).ppl[String(id)]; return R ? R.mood : 0; }

// privacy: raw private consultations are shown only if the Engine's rules open them (open posture with no posted-reason article)
export function privacyOpen(G) { const E = G.career.s.eng || {}; return E.posture === 'open' && !(E.charter && E.charter.posted); }

// what the Engine may say to you about what people worked through with it: never another person's raw words;
// a count and the subjects, and the gists only where its rules allow
export function engineReflection(G) {
  const P = pocketOf(G); if (!P.bg.length) return '';
  const people = new Set(P.bg.map((x) => x.id)).size, refs = [...new Set(P.bg.map((x) => x.ref))].slice(0, 4);
  const kinds = {}; for (const x of P.bg) kinds[x.k] = (kinds[x.k] || 0) + 1;
  let t = 'In the background, ' + people + ' people have privately consulted you lately (' + Object.entries(kinds).map(([k, n]) => n + ' on ' + k).join(', ') + '), about ' + refs.join('; ') + '.';
  if (privacyOpen(G)) t += ' Your posture is open and no article requires a posted reason, so you may allude to what they worked through, without quoting anyone.';
  else t += ' Those consultations are private: do not reveal who asked or what they asked; you may only let it colour your judgement.';
  return t;
}

// a person's own private reflection, for their own pocket use
export function reflectionOf(G, id) { const R = pocketOf(G).ppl[String(id)]; if (!R || !R.ref) return ''; return gistFor(R.name, R.k, { title: R.ref, code: '', clauses: [] }, R.lean); }

export function footprint(G) { return JSON.stringify(G.career.s.pocket || {}).length; }

export function startPocket(G) {
  if (G._pocketStarted) return; G._pocketStarted = true;
  const hourNow = () => Math.floor(((G.clock?.minute ?? G.career.s.minute ?? 480) % 1440) / 60);
  const run = () => { try { if (!G.career?.s) return; hourly(G, hourNow()); } catch (e) { console.warn('pocket', e); } };
  bus.on('newday', () => { const P = pocketOf(G); P.hour = -1; run(); });
  setInterval(run, 15000);
  setTimeout(() => { run(); applyLean(G); }, 4000);
}
