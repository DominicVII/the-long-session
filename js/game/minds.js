// Minds: one small neural net per person, as the original game gave them, carried over with what each had
// learned. 14 inputs, 11 hidden, 6 outputs: agree, warmth, heat, attend, vote-lean, speak-lean. They train on
// their own hour and their own life, and on you only when you speak to them. On top of the net each person
// keeps thoughts and experiences, invents concepts that can spread and become real, works the building for
// their own ends, and says so on Vox. Nobody speaks as a hive.
import { voxThread } from './livetalk.js';
import { clamp, rng, hashStr, lastName, bus } from '../util.js';
import { fit } from './state.js';
import { focalHour } from './focal.js';
import { shift as shiftTie } from './ties.js';
const firstNameOf = (p) => String(p?.name || 'them').split(' ')[0];

const NET_IN = 14, NET_H = 11, NET_OUT = 6;
export const NET_NAMES = ['agree', 'warmth', 'heat', 'attend', 'vote', 'speak'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const chance = (p) => Math.random() < p;

function netSeed(id) { let s = ((hashStr(String(id)) >>> 0) ^ 0x9e3779b9) >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296 * 2 - 1; }; }

export class Minds {
  constructor(G) {
    this.G = G; this.autoT = 12; this.hour = -1;
    const s = G.career.s;
    if (!s.minds) s.minds = {};            // id -> { brain, thoughts, experiences, concepts, goalAt }
    if (!s.concepts) { s.concepts = {}; for (const p of G.seed.people) for (const c of p.concepts || []) s.concepts['c' + p.id + '_' + hashStr(c.t)] = { t: c.t, d: c.d, by: p.id, day: c.day, heat: c.heat || 1, real: !!c.real, adopters: [p.id] }; }
    if (!s.vox) s.vox = [];
    this.people = G.seed.people.filter((p) => p.kind === 'member' || p.kind === 'civ' || p.kind === 'press' || p.kind === 'envoy');
    this.members = G.seed.people.filter((p) => p.kind === 'member');
    this.bias();
  }
  get s() { return this.G.career.s; }
  of(p) {
    const S = this.s.minds; let m = S[p.id];
    if (!m) m = S[p.id] = { brain: null, thoughts: (p.thoughts || []).map((t) => ({ t: t.t, day: t.d })), experiences: (p.experiences || []).map((t) => ({ t: t.t, day: t.d })), concepts: (p.concepts || []).map((c) => ({ ...c })), goalAt: p.goalAt || 0 };
    if (!m.brain) m.brain = this.netInit(p);
    return m;
  }
  // their net: the one they brought with them, or a fresh one from who they are
  netInit(p) {
    const b = p.brain;
    if (b && b.w1 && b.w1.length === NET_H && b.w1[0].length === NET_IN && b.w2 && b.w2.length === NET_OUT && b.self) return { w1: b.w1.map((r) => r.slice()), b1: b.b1.slice(), w2: b.w2.map((r) => r.slice()), b2: b.b2.slice(), n: b.n || 0, self: b.self.slice(), inner: b.inner || '' };
    const r = netSeed(p.id), w1 = [], b1 = [], w2 = [], b2 = [];
    for (let i = 0; i < NET_H; i++) { b1[i] = r() * 0.08; w1[i] = []; for (let j = 0; j < NET_IN; j++) w1[i][j] = r() * 0.28; }
    for (let i = 0; i < NET_OUT; i++) { b2[i] = r() * 0.04; w2[i] = []; for (let j = 0; j < NET_H; j++) w2[i][j] = r() * 0.28; }
    const stubborn = clamp(((p.traits?.conviction) ?? 50) / 50 - 0.5 + r() * 0.2, -1, 1);
    return { w1, b1, w2, b2, n: 0, self: [r() * 0.3, r() * 0.2, 0.35 + Math.abs(r()) * 0.4, stubborn], inner: '' };
  }
  // what the net sees: the colleague they lean on, their body, the country's mood, their own temper, how today's
  // bill sits with them, what you just said (only if they are listening), their creed, themselves, the party line, the hour
  features(p, u) {
    const G = this.G, C = G.career, s = C.s, m = this.of(p), self = m.brain.self, b = s.bill && !s.whip.result ? s.bill : null;
    const posObj = Array.isArray(p.pos) ? { econ: p.pos[0], lib: p.pos[1], def: p.pos[2], wel: p.pos[3] } : null;
    let align = 0; if (b && posObj) { let d = 0, na = 0, nb = 0; for (const k of ['econ', 'lib', 'def', 'wel']) { const x = posObj[k] || 0, y = b.pos?.[k] || 0; d += x * y; na += x * x; nb += y * y; } align = na && nb ? d / Math.sqrt(na * nb) : 0; }
    const listening = self[2] < 0.55;
    const intent = u && listening ? ({ greet: 0.15, praise: 0.8, apology: 0.45, agree: 0.85, offer: 0.55, insult: -0.9, threat: -1, disagree: -0.4, request: 0.1, question: 0.05 }[u.intent] || 0) : 0;
    const line = b ? clamp(fit(p.party, b.pos) + (p.party === b.party ? 0.3 : 0), -1, 1) : 0;
    const hour = clamp((((G.clock?.minute ?? 480) % 1440) / 60 - 12) / 8, -1, 1);
    const body = clamp(Math.max(0, hour) * 0.5 + (Math.abs(hour - 0.05) < 0.12 ? 0.3 : 0) - 0.1, -1, 1);   // tired late, hungry at noon
    const peers = this.members, c = peers.length ? peers[Math.abs(hashStr(String(p.id))) % peers.length] : null;
    const peer = c && c !== p ? clamp((C.rel(c.id)[0] - C.rel(p.id)[0]) / 160 + (c.party === p.party ? 0.25 : -0.15), -1, 1) : 0;
    return [peer, body, clamp(s.mood / 50, -1, 1), clamp((p.traits?.conviction ?? 50) / 50 - 1, -1, 1), clamp((p.traits?.loyalty ?? 50) / 50 - 1, -1, 1), align,
      intent * (1 - Math.max(0, self[2])), p.creed === 'latin' ? 0.35 : 0, clamp(self[0], -1, 1), clamp(self[1], -1, 1), clamp(self[2], -1, 1), clamp(self[3], -1, 1), line, hour];
  }
  forward(brain, x) {
    const h = new Array(NET_H), y = new Array(NET_OUT);
    for (let i = 0; i < NET_H; i++) { let v = brain.b1[i]; for (let j = 0; j < NET_IN; j++) v += brain.w1[i][j] * x[j]; h[i] = Math.tanh(v); }
    for (let i = 0; i < NET_OUT; i++) { let v = brain.b2[i]; for (let j = 0; j < NET_H; j++) v += brain.w2[i][j] * h[j]; y[i] = Math.tanh(v); }
    return { h, y };
  }
  step(brain, x, t, lr = 0.07) {
    const { h, y } = this.forward(brain, x), dy = [], dh = [];
    for (let i = 0; i < NET_OUT; i++) dy[i] = (y[i] - t[i]) * (1 - y[i] * y[i]);
    for (let j = 0; j < NET_H; j++) { let v = 0; for (let i = 0; i < NET_OUT; i++) v += brain.w2[i][j] * dy[i]; dh[j] = v * (1 - h[j] * h[j]); }
    for (let i = 0; i < NET_OUT; i++) { brain.b2[i] -= lr * dy[i]; for (let j = 0; j < NET_H; j++) brain.w2[i][j] -= lr * dy[i] * h[j]; }
    for (let i = 0; i < NET_H; i++) { brain.b1[i] -= lr * dh[i]; for (let j = 0; j < NET_IN; j++) brain.w1[i][j] -= lr * dh[i] * x[j]; }
    brain.n = (brain.n || 0) + 1; return y;
  }
  feel(p, u = null) { const m = this.of(p), y = this.forward(m.brain, this.features(p, u)).y; return { agree: y[0], warm: y[1], heat: y[2], attend: y[3], vote: y[4], speak: y[5], n: m.brain.n || 0 }; }
  voteLean(p) { return this.forward(this.of(p).brain, this.features(p, { intent: 'inform' })).y[4]; }
  // what is in their head that is not about you
  innerLine(p) {
    const L = p.lines || {}, b = this.s.bill && !this.s.whip.result ? this.s.bill.title : null, m = this.of(p);
    const pool = [L.thought, L.hope && 'I keep hoping ' + String(L.hope).replace(/^That /i, '').replace(/\.$/, ''), p.fear && 'What I will not look at is ' + p.fear.t, p.goal && 'I came here to ' + p.goal.t.replace(/^to /, ''),
      L.vision && String(L.vision).slice(0, 110), L.town && 'Nobody in this building has to live in ' + L.town, b && 'I am still on the ' + b + ' and I have not moved',
      p.life?.hobby && 'I would rather be ' + p.life.hobby, p.life?.team && p.life.team + ' play tonight. The House does not.', p.life?.music && 'I keep hearing ' + p.life.music,
      m.thoughts[0]?.t, 'I have not eaten. That is not a metaphor.', 'I was in the middle of a thought that was not about you.', 'The call at four is still sitting on me.'].filter(Boolean);
    return pick(pool);
  }
  // they train on their own hour; you are not in it unless you spoke
  anomalous(p, t) {
    const m = this.of(p), x = this.features(p, null), wob = Math.sin(t * 0.13 + (hashStr(String(p.id)) % 97) * 1.618);
    this.step(m.brain, x, [clamp(x[5] * 0.72 + x[0] * 0.22, -1, 1), clamp(x[2] * 0.4 - x[1] * 0.25, -1, 1), clamp(x[1] + wob * 0.12, -1, 1), clamp(0.12 + Math.abs(wob) * 0.35, -1, 1), clamp(x[5] * 0.82 + x[12] * 0.12, -1, 1), clamp(x[10] * 0.28 + wob * 0.2, -1, 1)], 0.026);
    if (wob > 0.55) m.brain.inner = this.innerLine(p);
  }
  // what you said to them teaches them something, less if they are stubborn
  train(p, u) {
    const m = this.of(p), brain = m.brain, x = this.features(p, u);
    const kind = u?.intent ? ({ praise: 0.8, apology: 0.5, agree: 0.7, offer: 0.4, greet: 0.2, insult: -0.85, threat: -1, disagree: -0.35 }[u.intent] || 0) : 0;
    const stub = brain.self[3], other = brain.self[2], pull = clamp(kind * (1 - Math.max(0, stub)), -1, 1);
    const y = this.step(brain, x, [clamp(x[5] * 0.35 + pull * 0.4 + stub * -0.15, -1, 1), clamp(pull * (1 - other * 0.5), -1, 1), clamp((u?.heat ? 0.55 : 0) - pull * 0.3, -1, 1), clamp(0.2 - other * 0.7 + (u?.aboutThem ? 0.25 : 0), -1, 1), clamp(x[5] * 0.55 + x[12] * 0.25 + pull * 0.2, -1, 1), clamp(pull * 0.3 + stub * 0.15, -1, 1)], 0.08 * (1 - Math.max(0, stub) * 0.5));
    brain.self[2] = clamp(brain.self[2] - 0.08, 0, 1);   // being spoken to pulls them out of themselves a little
    return y;
  }
  // ---------------------------------------------------------------- peer hearing: what one person says to another
  // carries weight. Every listener (citizen, legislator, witness, the same rules for all) weighs the speaker's
  // argument by who the speaker is to them (their tie, party, workplace, neighbourhood, standing), by their own
  // conviction, loyalty and openness, and learns from it: their net moves, they remember it, and the tie moves.
  // Deterministic, no allocation beyond the net's own forward pass, bounded per-day budgets.
  peerPerson(x) {
    if (!x) return null;
    if (x.p && x.p.id != null && (x.p.kind || x.p.traits || x.p.party)) return x.p;
    if (x.id != null && (x.kind || x.traits)) return x;
    // anyone else with an id (townspeople, staff) gets a steady mind of their own, made once and saved with the rest
    const id = x.p?.id ?? x.id; if (id == null) return null;
    const k = 'c:' + id, P = (this._castP ||= new Map()); let q = P.get(k); if (q) return q;
    const s = this.s, m = s.minds[k], name = x.p?.name || x.name || String(id);
    const h = (salt) => (hashStr(salt + ':' + id) % 1000) / 1000;
    q = { id: k, name, kind: 'cast', party: x.p?.party || x.party || null, state: x.p?.state || null, pos: x.p?.pos || null, job: x.job || null, wset: x.wset || null,
      traits: x.p?.traits || { conviction: m?._tr?.[0] ?? Math.round(30 + h('conv') * 50), loyalty: m?._tr?.[1] ?? Math.round(30 + h('loy') * 50), temper: Math.round(25 + h('tmp') * 55) } };
    if (!m) s.minds[k] = { brain: null, thoughts: [], experiences: [], concepts: [], goalAt: 0, _tr: [q.traits.conviction, q.traits.loyalty] };
    P.set(k, q); return q;
  }
  // a tie for a pair nobody has one for yet: from what they share, the same way ties.js starts one (steady, no dice)
  peerTieW(ln, sn, lp, sp) {
    const T = (this.s.ties ||= {}), a = String(ln.id ?? ln.name ?? lp.id), b = String(sn.id ?? sn.name ?? sp.id), k = a < b ? a + '|' + b : b + '|' + a;
    let t = T[k];
    if (!t) {
      const w = (ln.job?.hmI != null && ln.job.hmI === sn.job?.hmI ? 22 : 0) + (ln.job?.place && ln.job.place === sn.job?.place ? 14 : 0) + (lp.party && lp.party === sp.party ? 6 : 0) + (lp.state && lp.state === sp.state ? 5 : 0) + Math.round(((hashStr('tie:' + k) % 1000) / 1000 - 0.5) * 30);
      t = T[k] = { w: clamp(w, -60, 70), mem: [], since: this.s.day };
    }
    return [t, k];
  }
  // how the words lean on the matter at hand: -1 against .. +1 for (a bill, a vote, the speaker's point)
  peerArg(text, u, ctx) {
    if (typeof ctx.stance === 'number') return clamp(ctx.stance, -1, 1);
    const t = text.toLowerCase();
    let a = 0;
    if (/\b(for it|support|aye|vote for|pass it|about time|honest bill|good bill|should pass|in favou?r|first honest|i liked it|well done|right thing)\b/.test(t)) a += 0.6;
    if (/\b(against|oppose|nay|vote against|kill it|bad bill|should fail|favour to somebody|do not trust|don't trust|i did not like|stays? in committee|not agreed|fails)\b/.test(t)) a -= 0.6;
    if (u.intent === 'agree' || u.intent === 'praise') a += 0.45; else if (u.intent === 'disagree') a -= 0.45; else if (u.intent === 'insult' || u.intent === 'threat') a -= 0.3;
    if (!a && ctx.prev != null) a = ctx.prev;          // an opener with no clear lean carries the speaker's own lean
    return clamp(a, -1, 1);
  }
  peerHear(listener, speaker, utterance, context = {}) {
    const G = this.G; if (!listener || !speaker || listener === speaker || !G.career?.s) return null;
    const ln = listener, sn = speaker, lp = this.peerPerson(ln), sp = this.peerPerson(sn);
    if (!lp || !sp || lp === sp || lp.id === sp.id) return null;
    const text = typeof utterance === 'string' ? utterance : String(utterance?.t ?? utterance?.text ?? '');
    if (!text) return null;
    const u = typeof utterance === 'object' && utterance?.intent ? utterance : this.intentOf(text);
    const surf = context.surface || 'talk';
    // budgets: a mind takes in so much in a day, and hears any one voice so many times
    const day = this.s.day, bud = (this._peerBud ||= new Map()); if (this._peerDay !== day) { bud.clear(); this._peerDay = day; }
    const nb = bud.get(lp.id) || 0; if (nb >= 36) return null;
    const pk = lp.id + '>' + sp.id + ':' + surf, pb = bud.get(pk) || 0; if (pb >= 6) return null;
    bud.set(lp.id, nb + 1); bud.set(pk, pb + 1);

    const m = this.of(lp), brain = m.brain, tr = lp.traits || {};
    const [tie] = this.peerTieW(ln, sn, lp, sp), tw = tie.w / 100;
    // credibility of the speaker, as this listener weighs them
    const sameParty = !!(lp.party && sp.party && lp.party === sp.party && lp.party !== 'IND');
    const sameWork = !!((ln.job?.place && ln.job.place === sn.job?.place) || (lp.cmte && lp.cmte === sp.cmte));
    const sameHood = !!((ln.job?.hmI != null && ln.job.hmI === sn.job?.hmI) || (ln.wset && ln.wset === sn.wset && ln.wset === 'esopus') || (lp.state && lp.state === sp.state));
    const rep = clamp(((sp.standing ?? sp.reputation ?? 50) - 50) / 100 + (sp.kind === 'member' ? 0.08 : 0), -0.5, 0.5);
    let cred = 0.45 + tw * 0.35 + (sameParty ? 0.15 : lp.party && sp.party ? -0.08 : 0) + (sameWork ? 0.1 : 0) + (sameHood ? 0.06 : 0) + rep * 0.2;
    if (surf === 'floor' || surf === 'committee') cred += 0.08;          // said on the record, in the room
    if (surf === 'vox') cred -= 0.05;                                     // read at a distance
    cred = clamp(cred, 0.05, 1);
    // the listener: conviction holds them, loyalty to their own side holds them against outsiders, openness lets it in
    const conv = clamp((tr.conviction ?? 50) / 100, 0, 1), loy = clamp((tr.loyalty ?? 50) / 100, 0, 1);
    const stub = clamp(brain.self[3] ?? 0, -1, 1), open = clamp(1 - conv * 0.55 - Math.max(0, stub) * 0.3 - (loy > 0.6 && lp.party && sp.party && !sameParty ? 0.15 : 0), 0.12, 1);

    const bill = context.bill ?? !!(this.s.bill && !this.s.whip?.result && (surf === 'floor' || surf === 'committee' || context.subj === 'bill' || context.subj === 'vote' || /\bbill\b/i.test(text)));
    const arg = this.peerArg(text, u, context);
    const hostile = u.intent === 'insult' || u.intent === 'threat';
    // what the listener thinks now, and where the speaker's words would pull them
    const x = this.features(lp, null);
    x[6] = clamp((hostile ? -0.8 : arg) * open, -1, 1);                    // what they just heard, if they are open to it
    const before = this.forward(brain, x).y;
    const own = bill ? before[4] : before[0];
    const gap = arg - own;                                                 // how far the argument is from where they stand
    const pull = clamp(arg * cred * open * (0.55 + 0.45 * Math.min(1, Math.abs(gap))), -1, 1);
    const w = cred * open;
    const t0 = before;
    const T = this._peerT ||= new Array(NET_OUT);
    T[0] = clamp(t0[0] * (1 - 0.45 * w) + pull * 0.7, -1, 1);                                  // agree
    T[1] = clamp(t0[1] + (hostile ? -0.6 : (Math.sign(gap) === Math.sign(own) || Math.abs(gap) < 0.5 ? 0.35 : -0.1)) * w * 0.5, -1, 1);   // warmth
    T[2] = clamp(t0[2] + ((u.heat ? 0.35 : 0) + (hostile ? 0.4 : 0) - (Math.abs(gap) < 0.3 ? 0.15 : 0)) * w, -1, 1);  // heat
    T[3] = clamp(t0[3] + 0.2 * w, -1, 1);                                                      // attend
    T[4] = bill ? clamp(t0[4] * (1 - 0.5 * w) + pull * 0.75, -1, 1) : t0[4];                    // vote lean
    T[5] = clamp(t0[5] + (Math.abs(gap) > 0.6 ? 0.2 : 0.05) * w, -1, 1);
    const lr = 0.11 * w * (1 - Math.max(0, stub) * 0.5);
    this.step(brain, x, T, lr); const after = this.forward(brain, x).y;   // step() returns the outputs from before the update
    brain.self[2] = clamp(brain.self[2] - 0.02 * w, 0, 1);
    const dVote = after[4] - before[4], dAgree = after[0] - before[0];
    const moved = Math.abs(bill ? dVote : dAgree);
    const aligned = Math.abs(gap) < 0.35, persuaded = !hostile && moved > 0.004 && Math.sign(bill ? dVote : dAgree) === Math.sign(arg || 1);
    // a seated member's lean on the bill follows what their mind now says, a little
    if (bill && lp.kind === 'member' && this.s.bill && !this.s.whip?.result) { const H = G.career.house, i = H?.seatOf?.(lp.id) ?? -1; if (i >= 0 && H.push) { const d = clamp(dVote * 0.25, -0.03, 0.03); if (Math.abs(d) > 0.0005) { H.lean[i] += d; (H.c.s.whip && (H.c.s.whip.d[i] = (H.c.s.whip.d[i] || 0) + d)); } } }
    // the tie: agreement and persuasion warm it, hostility and a trusted voice pushing hard against them cool it
    let d = 0, why;
    const sN = lastName(sp.name || ''), where = surf === 'floor' ? 'on the floor' : surf === 'committee' ? 'in committee' : surf === 'vox' ? 'on Vox' : surf === 'gossip' ? 'in passing' : 'in conversation';
    if (hostile) { d = -2.5 * (0.5 + conv * 0.5); why = `${sN} was harsh ${where}`; }
    else if (aligned) { d = 0.8 * cred + 0.3; why = `${sN} said what ${firstNameOf(lp)} already thought ${where}`; }
    else if (persuaded) { d = 0.6 * cred; why = `${sN}'s argument ${where} carried some weight`; }
    else { d = -0.5 * conv; why = `${sN} argued ${where} and did not move ${firstNameOf(lp)}`; }
    d = clamp(d, -3, 2);
    if (Math.abs(d) >= 0.05) shiftTie(G, ln, sn, d, why);
    // memory: what was said, by whom, and whether it moved them
    const q = text.length > 110 ? text.slice(0, 108).replace(/\s+\S*$/, '') + '\u2026' : text;
    const verdict = hostile ? 'It offended me.' : persuaded && !aligned ? 'It moved me.' : aligned ? 'I agreed already.' : 'It did not move me.';
    this.remember(lp, 'experience', `${sp.name || 'Someone'} said ${where}: \u201c${q}\u201d ${verdict}`);
    const P = (this.peerStats ||= { heard: 0, moved: 0, ties: 0, bySurface: {} }); P.heard++; if (persuaded) P.moved++; P.ties++; P.bySurface[surf] = (P.bySurface[surf] || 0) + 1;
    return { cred, open, arg, dVote, dAgree, tie: d, persuaded, aligned, hostile };
  }
  // at night they turn it over: their own line, not yours
  ruminate(p) {
    const m = this.of(p), brain = m.brain, r = Math.random(), late = ((this.G.clock.minute % 1440) > 18 * 60) ? 0.05 : -0.015;
    brain.self[0] = clamp(brain.self[0] * 0.9 + (r - 0.42) * 0.18, -1, 1); brain.self[1] = clamp(brain.self[1] + late + (r - 0.5) * 0.06, -1, 1); brain.self[2] = clamp(brain.self[2] * 0.94 + 0.08 + (r - 0.5) * 0.1, 0, 1);
    if (p.goal && chance(0.2)) brain.self[3] = clamp(brain.self[3] + 0.04, -1, 1);
    const x = this.features(p, null);
    this.step(brain, x, [clamp(x[5] * 0.6 + brain.self[3] * 0.2, -1, 1), clamp(-0.05 + brain.self[0] * 0.2, -1, 1), clamp(brain.self[1] * 0.25, -1, 1), clamp(-0.25 - brain.self[2] * 0.4, -1, 1), clamp(x[5] * 0.7 + x[12] * 0.2, -1, 1), clamp(brain.self[3] * 0.25, -1, 1)], 0.035);
    brain.inner = this.innerLine(p);
  }
  // what kind of thing did you just say?
  intentOf(text) {
    const t = String(text).toLowerCase();
    const intent = /\b(thank|grateful|well done|proud of|admire|good work|brilliant|you were right)\b/.test(t) ? 'praise' : /\b(sorry|apolog|forgive|my fault|i was wrong)\b/.test(t) ? 'apology' : /\b(or else|regret|destroy|ruin you|finish you|remember this|warn(ing)? you|i will end)\b/.test(t) ? 'threat'
      : /\b(fool|liar|coward|idiot|useless|disgrace|pathetic|traitor)\b/.test(t) ? 'insult' : /\b(i agree|you are right|you're right|with you|exactly|quite right)\b/.test(t) ? 'agree' : /\b(i disagree|you are wrong|you're wrong|nonsense|no\b.*\bwon't)\b/.test(t) ? 'disagree'
      : /\b(i can offer|i will give|in return|deal|i'll get you|trade|amendment for)\b/.test(t) ? 'offer' : /\b(will you|would you|can you|could you|i need|vote for|support)\b/.test(t) ? 'request' : /\?/.test(t) ? 'question' : /\b(hello|good (morning|afternoon|evening)|how are you)\b/.test(t) ? 'greet' : 'inform';
    return { intent, heat: /!|\b(damn|hell|never)\b/.test(t), aboutThem: /\byou(r)?\b/.test(t) };
  }
  remember(p, kind, text) {
    const m = this.of(p), e = { t: String(text).slice(0, 220), day: this.s.day, at: this.G.career.time() }, L = kind === 'experience' ? m.experiences : m.thoughts;
    if (L[0]?.t === e.t) return; L.unshift(e); if (L.length > (kind === 'experience' ? 40 : 24)) L.length = kind === 'experience' ? 40 : 24;
  }
  // a new name for something, coined from their own hope, fear and town
  invent(p) {
    const m = this.of(p); if (m.concepts.length >= 12) return null;
    const L = p.lines || {}, town = L.town || p.state || 'home', r = rng('invent:' + p.id + ':' + this.s.day + ':' + m.concepts.length);
    const stems = [['the ' + town + ' Compact', 'a private pact that ' + town + ' gets named before any whip count'], ['Second Ledger', 'a shadow count of who actually keeps faith with their district'],
      ['Quiet Majority Index', 'a measure of people who stopped writing letters but did not stop counting'], ['Corridor Doctrine', 'the rule that what you will not say on Vox you must still be willing to say face to face'],
      ['Guilder Silence', 'the habit upstairs of refusing to say the index out loud when it hurts'], ['Homeward Clause', 'a personal amendment: every bill must answer what it does for ' + town],
      ['Uncounted Hour', 'the hour after midnight when the building tells the truth to itself'], ['Rival Mirror', 'the idea that your rival is the person who keeps you honest by opposing you'],
      ['Soft Veto of Fear', 'how ' + (p.fear?.t || 'private dread') + ' quietly kills votes before the floor'], ['Hope Inventory', 'a list of things still worth wanting: ' + String(L.hope || 'one clean win').slice(0, 80)],
      ['Vision Draft', 'a one-page picture of the Republic as I would leave it: ' + String(L.vision || 'district first').slice(0, 80)], ['No-Hive Rule', 'nobody may speak my line for me; autonomy is the point']];
    const taken = new Set(Object.values(this.s.concepts).map((c) => String(c.t).replace(/ \u00b7 .*$| \(mine\)| \u2014 working name| v\d+$/g, '')));
    const free = stems.filter((x) => !taken.has(x[0]) && x[0] !== 'No-Hive Rule'); if (!free.length) return null;
    const pair = r.pick(free); let title = (pair[0] + r.pick(['', ' (mine)', ' \u2014 working name', ' v' + (m.concepts.length + 1), ''])).trim();
    if (m.concepts.some((c) => c.t === title) || Object.values(this.s.concepts).some((c) => c.t === title)) title += ' \u00b7 ' + lastName(p.name);
    const c = { t: title, d: pair[1], day: this.s.day, heat: 1, real: false };
    m.concepts.unshift(c); this.s.concepts['c' + p.id + '_' + this.s.day + '_' + m.concepts.length] = { ...c, by: p.id, adopters: [p.id] };
    this.remember(p, 'thought', 'I invented a name for something: ' + c.t + ' \u2014 ' + c.d);
    return c;
  }
  // a post that uses a coined word spreads it; said often enough by enough people, it becomes real
  cite(post) {
    const low = String(post.t).toLowerCase(), C = this.G.career;
    for (const c of Object.values(this.s.concepts)) {
      if (!c?.t || low.indexOf(c.t.toLowerCase()) < 0) continue;
      c.heat = (c.heat || 0) + 1; const who = post.mine ? 0 : post.by; if (!c.adopters.includes(who)) c.adopters.push(who);
      if (!c.real && (c.heat >= 4 || (c.adopters.length >= 3 && c.heat >= 2))) {
        c.real = true; const inv = C.person(c.by);
        C.note(`A concept left one mind and entered the building: \u201c${c.t}\u201d${inv ? ' (first named by ' + lastName(inv.name) + ')' : ''}.`);
        C.wire(`People have started saying \u201c${c.t}\u201d like it was always a thing.`);
        if (inv) { this.remember(inv, 'experience', `My idea \u201c${c.t}\u201d became real enough to name out loud.`); C.bumpRel(inv.id, 0, 1); }
        if (this.s.bill && !this.s.whip.result && chance(0.45)) C.note(`\u201c${c.t}\u201d is starting to frame talk around the ${this.s.bill.title}.`);
      }
    }
  }
  post(p, t, k = 'human', extra = {}) {
    const s = this.s; s.voxId = (s.voxId || 0) + 1;
    const v = { id: s.voxId, by: p ? p.id : 0, t: String(t).slice(0, 280), day: s.day, at: this.G.career.time(), min: this.absMin(), k, likes: 0, dislikes: 0, reposts: 0, replies: [], who: {}, you: {}, mine: !p, ...extra };
    s.vox.unshift(v); if (s.vox.length > 120) s.vox.length = 120; this.cite(v); bus.emit('vox', v); return v;
  }
  absMin() { return this.s.day * 1440 + ((this.G.clock?.minute ?? 0) % 1440); }
  // ---------------------------------------------------------------- Vox, live: people read the feed all day, and
  // like, dislike, repost and answer what they read, in their own temper, and keep answering when answered
  postBy(v) { return v.mine ? null : this.G.career.person(v.by); }
  // how someone takes a post: their own net, their party against the author's, what they think of you, its subject
  stance(p, v) {
    const C = this.G.career, f = this.feel(p), au = this.postBy(v), mine = !!v.mine;
    let x = f.agree * 0.5 + f.warm * 0.2 + (Math.random() - 0.5) * 0.7;
    if (mine) x += C.rel(p.id)[0] / 120 + (this.s.approval - 55) / 160 + (p.party === this.G.seed.you.party ? 0.25 : -0.12);
    else if (au) x += (au.party === p.party ? 0.35 : -0.2) + (C.rel(au.id)[0] - C.rel(p.id)[0]) / 400;
    if (v.k === 'bill' && this.s.bill) { const H = C.house, i = H.seatOf(p.id); if (i >= 0) x += (H.vote(i) === 'y') === /voting for|aye/i.test(v.t) ? 0.3 : -0.2; }
    return x;
  }
  replyLine(p, v, x, toYou) {
    const L = p.lines || {}, au = this.postBy(v), youName = `${this.G.title || 'the member'} ${lastName(this.G.seed.you?.name || '')}`.trim(), name = v.mine ? youName : au ? lastName(au.name) : 'they', c = this.of(p).concepts[0];
    const yes = [`Hear, hear. ${L.town ? L.town + ' feels the same.' : ''}`, `${name} is right, and I do not say that often.`, 'Exactly so.', `Said better than the caucus would have.`, L.hope ? `Yes. ${String(L.hope).replace(/^That /i, '')}` : 'Agreed.'];
    const no = [`With respect, no. ${L.thought || ''}`, `${name} has not been to ${L.town || 'my district'} lately.`, 'That is a slogan, not a plan.', `Say that to the people paying for it.`, p.fear ? `And what about ${p.fear.t}?` : 'No.'];
    const ans = [`I heard you. ${x > 0 ? 'We agree more than the papers think.' : 'We still disagree.'}`, x > 0 ? 'Then let us talk before the vote.' : `You will have to do better than that.`, L.say || 'Noted.'];
    return pick(toYou ? ans : x > 0 ? yes : no).trim();
  }
  react(p, v) {
    if (!v.who) v.who = {};if (v.who[p.id] || v.by === p.id) return;
    if (!v.mine && v.by) { const au0 = this.postBy(v); if (au0 && au0 !== p) { try { this.peerHear(p, au0, v.t, { surface: 'vox', bill: v.k === 'bill' }); } catch (e) { console.warn('peer vox', e); } } }
    const x = this.stance(p, v);
    if (x > 0.35) { v.likes++; v.who[p.id] = 'l'; if (x > 0.9 && Math.random() < 0.25) { v.reposts++; v.who[p.id] = 'r'; this.post(p, v.t, 'repost', { repostOf: v.id, repostBy: v.mine ? 0 : v.by }); } }
    else if (x < -0.35) { v.dislikes++; v.who[p.id] = 'd'; }
    else v.who[p.id] = 'seen';
    if (Math.abs(x) > 0.65 && Math.random() < 0.3) this.reply(p, v, x);
    if (v.mine) { this.s.followers = Math.max(0, Math.round((this.s.followers || 0) + (x > 0.35 ? 9 : x < -0.35 ? -4 : 1))); if (x > 0.9) this.G.career.nudge('approval', 0.02, 0, 100); if (x < -0.9) this.G.career.nudge('approval', -0.02, 0, 100); }
  }
  // an answer, in their own words; through the model on this machine when it is there
  async reply(p, v, x, toYou = false) {
    const r = { by: p.id, t: this.replyLine(p, v, x, toYou), day: this.s.day, at: this.G.career.time(), min: this.absMin(), likes: 0, dislikes: 0, who: {}, you: {} };
    v.replies.push(r); if (v.replies.length > 40) v.replies.shift();
    this.remember(p, 'experience', `I answered on Vox: \u201c${r.t.slice(0, 100)}\u201d`); bus.emit('vox', v);
    try { const au1 = this.postBy(v); if (au1 && au1.id !== p.id) this.peerHear(au1, p, r.t, { surface: 'vox', bill: v.k === 'bill' }); for (const q of v.replies.slice(-4, -1)) { const o = q.by && !q.mine ? this.G.career.person(q.by) : null; if (o && o.id !== p.id && o !== au1) this.peerHear(o, p, r.t, { surface: 'vox' }); } } catch (e) { console.warn('peer vox reply', e); }
    const LT = this.G.livetalk;
    if (LT?.up && !LT.busy) {   // live talk through Vox: whenever the model is there and free, the answer is written live
      try {
        const TH = voxThread(this.G, v), thread = TH.text;   // the post and every earlier reply, word for word
        LT.busy = true; const t = await LT.chat([{ role: 'system', content: LT.system({ p, id: p.id, name: p.name, role: p.role }, { vox: { to: toYou ? null : (v.replies.length > 1 ? v.replies[v.replies.length - 2] : null), author: v.mine ? null : this.postBy(v)?.name, toYou } }) }, { role: 'user', content: `The thread so far, exactly as written:\n${thread}\n\nWrite your reply to ${TH.lastYours && (toYou || TH.last?.mine) ? `${this.G.seed.you.name}, whose last words here were: "${TH.lastYours.t}"` : `${TH.last?.who || 'the last speaker'}, who wrote: "${TH.last?.t || v.t}"`}. Answer what was actually said there; do not change the subject.` }], { max: 70, ms: 25000 });
        if (t) { r.t = t.replace(/^["\u201c]|["\u201d]$/g, '').slice(0, 280); r.live = true; bus.emit('vox', v); }
      } catch (e) { /* the template stands */ } finally { LT.busy = false; }
    }
    return r;
  }
  // you: like, dislike, repost, answer. Answering someone gets an answer back, later
  you(v, what, text) {
    const C = this.G.career, au = this.postBy(v); v.you = v.you || {};
    if (what === 'like' || what === 'dislike') { const was = v.you.r; if (was === 'like') v.likes--; if (was === 'dislike') v.dislikes--; if (was === what) v.you.r = null; else { v.you.r = what; if (what === 'like') v.likes++; else v.dislikes++; if (au) { C.bumpRel(au.id, what === 'like' ? 1 : -2); this.train(au, { intent: what === 'like' ? 'praise' : 'disagree', aboutThem: true }); } } }
    else if (what === 'repost' && !v.you.rp) { v.you.rp = 1; v.reposts++; this.post(null, v.t, 'repost', { repostOf: v.id, repostBy: v.mine ? 0 : v.by }); if (au) C.bumpRel(au.id, 2); }
    else if (what === 'reply' && text) {
      const r = { by: 0, t: String(text).slice(0, 280), day: this.s.day, at: C.time(), min: this.absMin(), likes: 0, dislikes: 0, who: {}, you: {}, mine: true }; v.replies.push(r);
      if (au) { this.train(au, this.intentOf(text)); this.remember(au, 'experience', `${this.G.seed.you.name} answered me on Vox: \u201c${text.slice(0, 100)}\u201d`); (this.s.voxDue = this.s.voxDue || []).push({ post: v.id, who: au.id, at: this.absMin() + 6 + Math.random() * 25 }); }
      for (const q of v.replies) if (q.by && q.by !== au?.id && Math.random() < 0.35) (this.s.voxDue = this.s.voxDue || []).push({ post: v.id, who: q.by, at: this.absMin() + 10 + Math.random() * 40 });
      if (this.s.running && this.s.camp) this.s.camp.posts++;
    }
    bus.emit('vox', v);
  }
  // you, on one reply in a thread: like, dislike, repost it as a post of yours, answer that person
  youReply(v, q, what, text) {
    const C = this.G.career, who = q.by ? C.person(q.by) : null; q.you = q.you || {};
    if (what === 'like' || what === 'dislike') { const was = q.you.r; if (was === 'like') q.likes--; if (was === 'dislike') q.dislikes--; if (was === what) q.you.r = null; else { q.you.r = what; if (what === 'like') q.likes++; else q.dislikes++; if (who) { C.bumpRel(who.id, what === 'like' ? 1 : -2); this.train(who, { intent: what === 'like' ? 'praise' : 'disagree', aboutThem: true }); } } }
    else if (what === 'repost' && !q.you.rp) { q.you.rp = 1; q.reposts = (q.reposts || 0) + 1; this.post(null, q.t, 'repost', { repostOf: v.id, repostBy: q.by || 0 }); if (who) C.bumpRel(who.id, 2); }
    else if (what === 'reply' && text && who) {
      const t = String(text).slice(0, 280), r = { by: 0, t: `@${String(who.handle || who.name).replace(/^@+/, '')} ${t}`, to: q.by, day: this.s.day, at: C.time(), min: this.absMin(), likes: 0, dislikes: 0, who: {}, you: {}, mine: true }; v.replies.push(r);
      this.train(who, this.intentOf(t)); this.remember(who, 'experience', `${this.G.seed.you.name} answered what I said on Vox (\u201c${q.t.slice(0, 60)}\u201d): \u201c${t.slice(0, 100)}\u201d`);
      (this.s.voxDue = this.s.voxDue || []).push({ post: v.id, who: who.id, at: this.absMin() + 5 + Math.random() * 20 });
    }
    bus.emit('vox', v);
  }
  // every few minutes of game time somebody somewhere is reading the feed
  voxTick() {
    const s = this.s, now = this.absMin(), feed = s.vox.filter((v) => v.id && now - (v.min ?? now) < 2 * 1440).slice(0, 30); if (!feed.length) return;
    const readers = this.people.length ? this.people : this.members;
    for (let k = 0; k < 3 + Math.floor(Math.random() * 4); k++) { const p = pick(readers), v = feed[Math.min(feed.length - 1, Math.floor(Math.pow(Math.random(), 1.6) * feed.length))]; try { this.react(p, v); } catch (e) { /* one reader */ } }
    // a reply someone owes you
    for (const d of (s.voxDue || []).filter((x) => x.at <= now)) { const v = s.vox.find((x) => x.id === d.post), p = this.G.career.person(d.who); if (v && p) { const mine = v.replies.filter((q) => q.mine).slice(-1)[0], x = mine ? this.stance(p, { ...v, t: mine.t, mine: true }) : 0; this.reply(p, v, x, true); } }
    s.voxDue = (s.voxDue || []).filter((x) => x.at > now);
    // replies get liked too
    for (const v of feed.slice(0, 8)) for (const q of v.replies.slice(-6)) if (Math.random() < 0.15) { const p = pick(readers); if (!q.who[p.id] && q.by !== p.id) { const x = this.stance(p, { ...v, t: q.t, mine: !!q.mine, by: q.by }); if (x > 0.3) q.likes++; else if (x < -0.3) q.dislikes++; q.who[p.id] = 1; if (q.mine) bus.emit('vox', v); else if (q.by) { const qa = this.G.career.person(q.by); if (qa && qa !== p) { try { this.peerHear(p, qa, q.t, { surface: 'vox' }); } catch (e) { } } } } }
  }
  // how much a bill matters to someone: their own bill, their state's, their committee's
  stake(p, b) { return (b.sponsorId === p.id ? 3 : 0) + (b.state && b.state === p.state ? 2 : 0) + (b.domain && p.cmte && String(b.domain).toLowerCase().includes(String(p.cmte).toLowerCase().slice(0, 4)) ? 1 : 0) + (Math.abs(this.voteLean(p)) > 0.6 ? 1 : 0); }

  // one person, somewhere in the building, does something of their own
  autonomy() {
    const G = this.G, C = G.career, s = this.s, H = C.house, b = s.bill && !s.whip.result ? s.bill : null, live = this.members; if (live.length < 3) return;
    const p = pick(live), m = this.of(p), L = p.lines || {}, sn = lastName(p.name);
    if (chance(0.11 + (p.traits?.ambition ?? 40) / 500)) {
      const inv = this.invent(p);
      if (inv && chance(0.55)) { this.post(p, pick([`I do not have a party word for this. I am calling it ${inv.t}: ${inv.d}`, `${inv.t} \u2014 ${inv.d} That is mine. Not a caucus line.`, `Write this down: ${inv.t}. ${L.thought || inv.d}`])); C.wire(`${sn} named something new: ${inv.t}.`, 'Vox'); return; }
    }
    if (chance(0.18)) this.remember(p, 'thought', pick([L.thought, L.hope && 'Still hoping: ' + L.hope, L.vision && 'Holding the picture: ' + L.vision, p.goal && `Goal: ${p.goal.t} (${Math.round(m.goalAt || 0)}). Fear: ${p.fear?.t || 'none I will name'}`].filter(Boolean)));
    const st = b ? this.stake(p, b) : 0, myI = H.seatOf(p.id), mine = myI >= 0 ? H.vote(myI) : 'u';
    if (b && st >= 3 && mine !== 'u' && chance(0.7)) {       // somebody with everything riding on it goes and works the building
      const und = live.filter((x) => x !== p && H.seatOf(x.id) >= 0 && H.vote(H.seatOf(x.id)) === 'u');
      if (und.length) {
        const t = pick(und), ti = H.seatOf(t.id), dir = mine === 'y' ? 1 : -1, hard = (p.traits?.temper ?? 50) > 62 && chance(0.4);
        H.push(ti, dir * (hard ? 0.03 : 0.05));
        if (hard) { C.note(`${sn} has been leaning on ${lastName(t.name)} over the ${b.title}.`); this.remember(p, 'experience', `I leaned on ${lastName(t.name)} over the ${b.title} \u2014 from my own stake, not a whip sheet`); this.remember(t, 'experience', `${sn} leaned on me over the ${b.title}`); this.train(t, { intent: 'threat', heat: true, aboutThem: true }); }
        else { C.note(`${sn} has been trading for votes on the ${b.title}.`); this.remember(p, 'experience', `Traded with ${lastName(t.name)} for the ${b.title} because ${L.thought || p.goal?.t || 'it matters at home'}`); this.remember(t, 'experience', `${sn} offered something real on the ${b.title}`); this.train(t, { intent: 'offer', aboutThem: true }); }
        m.goalAt = clamp((m.goalAt || 0) + 4, 0, 100); bus.emit('whip'); return;
      }
    }
    if (b && st >= 2 && chance(0.5)) {                        // or says it where the country can hear
      this.remember(p, 'experience', `Went public on the ${b.title} because it touches what I came here for`);
      const f = this.feel(p), c = m.concepts[0];
      this.post(p, pick([mine === 'y' ? `I am voting for the ${b.title}. ${L.town ? L.town + ' sent me here for exactly this.' : 'I can say why at home.'}` : mine === 'n' ? `I cannot vote for the ${b.title}. ${L.town ? 'Not and go home to ' + L.town + '.' : 'Not as it stands.'}` : `I have not decided on the ${b.title}, and I will not be told.`,
        `${f.heat > 0.3 ? 'I am angry about this and I am saying so.' : 'Plainly:'} ${L.thought || 'the count is not the country.'}`, c ? `Apply ${c.t} to the ${b.title} and see what is left.` : L.say].filter(Boolean)), 'bill'); return;
    }
    if (p.goal && chance(0.35)) {                             // people chase their own ambitions when nothing is on the calendar
      m.goalAt = clamp((m.goalAt || 0) + 2 + Math.random() * 5, 0, 100);
      if (m.goalAt >= 100 && !m.goalDone) { m.goalDone = true; C.note(`${p.name} got what they came here for \u2014 ${p.goal.t}.`); this.remember(p, 'experience', 'I managed it: ' + p.goal.t); this.post(p, `It is done. ${L.hope ? String(L.hope).replace(/^That /i, '') : 'I said I would.'}`, 'warm'); C.wire(`${p.name} has managed ${p.goal.t}.`); }
      else if (chance(0.4)) this.remember(p, 'thought', `Still working toward ${p.goal.t} (${Math.round(m.goalAt)})`);
      return;
    }
    if (chance(0.3)) { const f = this.feel(p); if (f.speak > 0.05) { const c = Object.values(s.concepts).find((x) => x.by !== p.id && !x.adopters.includes(p.id) && chance(0.4)); this.post(p, c ? `${lastName(C.person(c.by)?.name || 'Someone')} calls it ${c.t}. I have been turning that over.` : (m.brain.inner || L.say || L.thought || 'Not everything I think is for Vox.')); } }
  }
  // each seat's lean carries a little of what its member's own net says about the vote
  bias() { const H = this.G.career.house; H.bias = H.seats.map((st) => { if (st.id == null) return 0; const p = this.G.career.person(st.id); return p ? this.voteLean(p) * 0.03 : 0; }); }

  tick(dtMin, t) {
    const s = this.s, hour = Math.floor(s.day * 24 + (this.G.clock.minute % 1440) / 60);
    this.voxT = (this.voxT ?? 4) - dtMin; if (this.voxT <= 0) { this.voxT = 5 + Math.random() * 8; try { this.voxTick(); } catch (e) { console.warn('vox', e); } }
    this.autoT -= dtMin; if (this.autoT <= 0) { this.autoT = 18 + Math.random() * 26; try { this.autonomy(); } catch (e) { console.warn('autonomy', e); } }
    if (hour !== this.hour) { this.hour = hour; for (const p of this.people) this.anomalous(p, hour); try { focalHour(this, hour); } catch (e) { console.warn('focal minds', e); } if (hour % 24 === 22) for (const p of this.members) this.ruminate(p); this.bias(); }
  }
}
