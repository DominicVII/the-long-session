// A save from the original game, turned into the world this edition starts from: who is in the building and
// what they remember of you, the bill on the floor, the mail, the lore, the town. The same reading that made
// the bundled day-541 record, so any save of the original picks up where it left off.
import { randomLook } from '../actors/rig.js';
import { firstFor } from './names.js';
import { rng, freeFirst, freeLast } from '../util.js';
import { become } from './whoever.js';
import { FOUNDER } from './founder.js';

const A = (v) => (Array.isArray(v) ? v : []);
const O = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const num = (v) => typeof v === 'number' && Number.isFinite(v);
const rnd = (v, n = 0) => { const k = 10 ** n; return Math.round(v * k) / k; };
const r2 = (v) => (num(v) && !Number.isInteger(v) ? rnd(v, 2) : v);

function tx(s, n = 170) {
  if (s == null) return null;
  if (typeof s !== 'string') s = String(s);
  s = s.replace(/\s+/g, ' ').trim();
  if (s.length > n) { const cut = s.slice(0, n), sp = cut.lastIndexOf(' '); s = (sp > n * 0.6 ? cut.slice(0, sp) : cut).replace(/[,;:—\- ]+$/, '') + '…'; }
  return s || null;
}
const empty = (v) => v == null || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
function clean(o) {
  if (Array.isArray(o)) return o.map(clean).filter((v) => !empty(v));
  if (o && typeof o === 'object') { const out = {}; for (const [k, v] of Object.entries(o)) { const c = clean(v); if (!empty(c)) out[k] = c; } return out; }
  return o === undefined ? null : o;
}

const WEARS = ['suit_open', 'suit_tie', 'three_piece', 'blouse_skirt'];
// packed look: [skin, suit, shirt, hair, height, build, fem, style, glasses, eye, beard, wear, faceW, jawW, browH, noseL, lipF, cheek, age]
function look(p) {
  const lk = O(p.look); if (!Object.keys(lk).length) return null;
  const f = (k, nd = 2, dv = 1) => (num(lk[k]) ? rnd(lk[k], nd) : dv);
  const wear = lk.wear ?? 'suit_tie';
  return [lk.skin ?? 0xC8A07A, lk.suit ?? 0x222428, lk.shirt ?? 0xE8E8E2, lk.hair ?? 0x3A2A20, f('height', 3, 1.75), f('build'), lk.frame === 'fem' ? 1 : 0, lk.style ?? 1,
    lk.glasses ? 1 : 0, lk.eye ?? 0x4A3A2A, lk.beard ? 1 : 0, WEARS.includes(wear) ? WEARS.indexOf(wear) : 1, f('faceW'), f('jawW'), f('browH'), f('noseL'), f('lipF'), f('cheek'), lk.age ?? 45];
}
function kinOf(p, full = true) {
  const k = O(p.kin), sp = k.spouse, out = {};
  if (sp && sp.name) out.spouse = sp.name + (sp.job ? ', ' + sp.job : '') + (sp.ex ? ' (former)' : '');
  if (full) {
    const kids = A(k.kids).slice(0, 3).filter((c) => c && c.name).map((c) => `${c.name} (${c.age ?? '?'})`);
    if (kids.length) out.kids = kids;
    const t = p.kinTie; if (t && typeof t === 'object' && t.who) out.tie = t.where ? `${t.who} at ${t.where}` : t.who;
  }
  if (k.age) out.age = k.age;
  return out;
}
const LINE_SETS = {
  A: ['say', 'thought', 'hope', 'vision', 'i', 'now', 'want', 'good', 'wound', 'prayer', 'will', 'town', 'bio', 'private', 'secret'],
  B: ['say', 'thought', 'now', 'good', 'town', 'bio'], C: ['thought', 'bio'], D: ['thought'],
};
const CAP = { A: 150, B: 115, C: 105, D: 110 };
function lines(p, tier) {
  const s = O(p.sent), so = O(p.soul), w = O(p.will), b = O(p._bio);
  const src = { say: p.say, thought: p.thought, hope: p.hope, vision: p.vision, i: s.i, now: s.now, want: s.want, private: s.private, secret: s.secret, good: so.good, wound: so.wound, prayer: so.prayer, will: w.line, town: b.town, bio: b.line };
  const n = CAP[tier], out = {};
  for (const k of LINE_SETS[tier]) out[k] = tx(src[k], k === 'town' || k === 'wound' ? 40 : k === 'bio' ? (tier === 'A' ? 170 : 120) : n);
  return out;
}
const pickT = (o, keys, n) => { const out = {}; for (const k of keys) if (o[k]) out[k] = tx(o[k], n); return out; };
function voiceOf(p, tier) {
  const v = O(p.cndVoice), out = {};
  for (const k of ['register', 'candor']) if (v[k]) out[k] = v[k];
  if (A(v.phrases).length) out.phrases = v.phrases.slice(0, 2).map((x) => tx(x, 40));
  if (tier === 'A') { const top = Object.entries(O(O(p.idio).p)).sort((a, b) => b[1] - a[1]).slice(0, 4); if (top.length) out.idio = top.map(([k]) => k); }
  return out;
}
function memsOf(p, n = 2) {
  const ms = A(p.mem), mine = ms.filter((m) => m && m.who === 'you');
  const pick = mine.length ? mine.slice(-n) : ms.slice(0, n);
  return pick.filter((m) => m && m.t).map((m) => ({ d: m.d, t: tx(m.t, 150) }));
}
const recentOf = (p, n = 2) => A(O(p.mind).thoughts).slice(0, n).filter((t) => t && t.t).map((t) => ({ d: t.day, t: tx(t.t, 150) }));
const relOf = (p) => { const r = O(p.rel); return [Math.round(r.warmth || 0), Math.round(r.trust || 0), r.debtFromYou || 0, r.debtToThem || 0]; };
const posOf = (p) => { const po = O(p.pos); return ['econ', 'lib', 'def', 'wel'].map((k) => Math.round(po[k] || 0)); };

function person(p, kind, tier = 'B') {
  if (tier === 'D') return { id: p.id, kind, name: p.name, party: p.party, state: p.state, role: p.role || p.post, room: p.room, lines: lines(p, 'D') };
  const o = {
    id: p.id, kind, name: p.name, party: p.party, state: p.state, dist: tier !== 'C' ? p.dist : null,
    role: p.role || p.post || p.title, room: p.room, creed: p.creed,
    bg: tier !== 'C' ? tx(p.bg, 50) : null, house: tier === 'A' ? p.house : null,
    cmte: kind === 'member' ? p.cmte : null, terms: kind === 'member' ? p.terms : null, outlet: p.outlet,
    look: look(p), gait: num(p.gait) ? rnd(p.gait, 2) : null,
    pos: tier !== 'C' ? posOf(p) : null, lines: lines(p, tier),
    voice: tier !== 'C' ? voiceOf(p, tier) : null, kin: tier !== 'C' ? kinOf(p, tier === 'A') : null, rel: tier !== 'C' ? relOf(p) : null,
    handle: tier !== 'C' ? p.handle : null, followers: tier !== 'C' ? p.followers : null,
    influence: num(p.influence) && tier !== 'C' ? rnd(p.influence, 1) : null,
    away: p.away && typeof p.away === 'object' ? p.away.why : null,
  };
  // the mind: their own small net as it had learned, what they came for, what they fear, and what they have kept
  const br = p.brain;
  if (br && Array.isArray(br.w1) && Array.isArray(br.w2)) { const q = (v) => Math.round(v * 1000) / 1000; o.brain = { w1: br.w1.map((r) => r.map(q)), b1: A(br.b1).map(q), w2: br.w2.map((r) => r.map(q)), b2: A(br.b2).map(q), n: br.n || 0, self: A(br.self).map(q), inner: tx(br.inner, 140) }; }
  if (p.goal && p.goal.t) o.goal = { k: p.goal.k, t: tx(p.goal.t, 90) }; if (p.fear && p.fear.t) o.fear = { k: p.fear.k, t: tx(p.fear.t, 90) };
  o.need = typeof p.need === 'string' ? p.need : null; o.goalAt = num(p.goalAt) ? Math.round(p.goalAt) : null;
  if (p.will && p.will.line) o.will = { k: p.will.k, line: tx(p.will.line, 140), kept: p.will.kept || 0, bent: p.will.bent || 0 };
  const md = O(p.mind);
  if (tier !== 'C') { o.thoughts = A(md.thoughts).slice(0, 3).map((t) => ({ d: t.day, t: tx(t.t, 150) })); o.experiences = A(md.experiences).slice(0, 3).map((t) => ({ d: t.day, t: tx(t.t, 150) })); o.concepts = A(md.concepts).slice(0, 5).map((c) => ({ t: tx(c.t, 60), d: tx(c.d, 150), day: c.day, heat: c.heat || 1, real: !!c.real })); }
  o.traits = o.traits || p.traits || null;
  if (tier === 'A') {
    o.traits = p.traits; o.life = pickT(O(p.life), ['sport', 'team', 'music', 'hobby', 'dish'], 70); o.cult = pickT(O(p._cult), ['cult', 'custom', 'phrase', 'food'], 60);
    o.mem = memsOf(p); o.recent = recentOf(p); o.trip = p.abroad && typeof p.abroad === 'object' ? tx(p.abroad.ache, 80) : null;
  }
  return o;
}
function billOf(b, full = true) {
  if (!b) return null;
  const o = { id: b.id, title: b.title, domain: b.domainT || b.domain, sponsor: b.sponsor, sponsorId: b.sponsorId, party: b.sponsorParty, state: b.state, town: b.town, pos: b.pos,
    clauses: A(b.clauses).slice(0, 6).map((c) => tx(c, 110)), cost: b.cost, stakes: b.stakes, voteHour: b.voteHour };
  if (full) o.why = tx(b.why, 260);
  return o;
}

const KEEP_ROOMS = new Set(['steps', 'senate', 'court', 'exec', 'govoffice', 'floor', 'engine']);
const RICH_ROLES = new Set(['Chief of Staff', 'Chaplain', 'Speaker of the House', 'Secretary of State', 'Secretary of War', 'Attorney General', 'Secretary of the Treasury', 'Chief Justice', 'Governor of Nieuw Oranje', 'Deputy to the Sovereign']);

// is this the original game's save? (its own top-level record, not this edition's)
export function isOriginalSave(d) { return !!(d && !d.game && d.you && Array.isArray(d.members) && Number.isFinite(d.day) && d.country); }

export function seedFromSave(d) {
  const people = [];
  for (const m of A(d.members)) people.push(m.kind === 'member' ? person(m, 'member', 'A') : person(m, 'envoy', m.room !== 'away' ? 'B' : 'D'));
  const cab = O(d.cabinet), holders = new Set(Object.values(O(cab.holders)));
  const cabIds = new Set(Object.entries(O(cab.ids)).filter(([k]) => holders.has(k)).map(([, v]) => v));
  for (const c of A(d.civ)) {
    const role = c.role || '';
    if (!KEEP_ROOMS.has(c.room) || role.startsWith('the late') || role.startsWith('Former')) continue;
    const cabRole = (role.startsWith('Secretary of') && role !== 'Secretary of the Senate') || role === 'Attorney General';
    if (cabRole && !cabIds.has(c.id)) continue;
    people.push(person(c, 'civ', RICH_ROLES.has(role) ? 'A' : c.room === 'steps' ? 'C' : 'B'));
  }
  for (const p of A(d.press)) people.push(person(p, 'press', 'B'));

  const y = O(d.you), you = person(y, 'you', 'A'), k = O(y.kin);
  Object.assign(you, {
    office: y.office, officeTerms: y.officeTerms, approval: r2(y.approval), standing: r2(y.standing), suite: y.suite, committee: y.committee,
    aide: y.aideName, cash: O(y.purse).cash, riteSince: y.riteLife && typeof y.riteLife === 'object' ? y.riteLife.joined : null,
    suitName: d.app && typeof d.app === 'object' ? d.app.suitColor : null,
    family: { parents: A(k.parents).map((p) => `${p.name}, ${p.job}`), siblings: A(k.siblings).map((s) => `${s.name}, ${s.job} (${s.tie})`), marital: k.marital },
  });

  const w = O(d.world), firsts = new Set(), lasts = new Set();
  const names = new Set(); for (const coll of [d.members, d.civ, d.press]) for (const p of A(coll)) if (p.name) names.add(p.name);
  for (const n of [...names].sort()) { const parts = n.split(' '); if (parts.length >= 2) { firsts.add(parts[0]); lasts.add(parts.slice(1).join(' ')); } }
  const country = O(d.country), exec = O(d.exec), eng = O(d.eng), seatsBy = O(d.seatsBy);
  const world = {}; for (const key of ['foe', 'war', 'heat', 'bread', 'sky', 'season', 'last', 'dead', 'ration', 'names', 'convoy']) world[key] = w[key];
  const emerge = {}; for (const [key, v] of Object.entries(O(O(eng.emerge).done))) if (['tongues', 'selfmodel', 'tools', 'persuasion', 'hypotheses', 'foresight'].includes(key)) emerge[key] = v;
  const open = A(d.mail).filter((m) => m && !m.answered);

  const seed = {
    v: 1,
    from: { save: d.slot ?? null, savedAt: d.savedAt, day: d.day },
    clock: { day: d.day, minute: r2(d.minute ?? 540), congress: d.congress, term: d.term, year0: O(d.era).year0 ?? 1812, room: d.room },
    nation: { name: country.name || 'the Republic', stem: country.stem, flag: country.flag, form: O(d.regime).form, forms: A(O(d.gov).news).map((n) => ({ d: n.d, t: tx(n.t, 160) })) },
    parties: Object.fromEntries(Object.entries(O(d.parties)).map(([key, v]) => [key, { name: v.name, color: v.color || v.col }])),
    seats: { total: Object.values(seatsBy).reduce((a, b) => a + (b || 0), 0), by: seatsBy },
    senate: Object.entries(O(O(d.sen).seats)).map(([s, v]) => [s.split(':')[0], v.party, v.name]),
    money: { index: O(d.money).index, treasury: O(d.treasury).bal },
    mood: r2(d.mood),
    world, wx: d.wx,
    realms: Object.fromEntries(Object.entries(O(d.realmRel)).map(([key, v]) => [key, r2(v)])),
    warLog: A(d.conflictLog).slice(-6).map((c) => ({ d: c.d, k: c.k, result: c.result })),
    exec: { temper: O(exec.temper).t, note: O(exec.temper).note, terms: exec.terms, from: exec.from, vetoes: exec.vetoes },
    career: d.career, lastRace: d.lastRace, you,
    staff: A(O(d.staff).people).map((p) => ({ k: p.k, title: p.t, beat: p.beat, name: p.name })),
    people,
    bill: billOf(d.bill), hopper: A(d.hopper).slice(0, 6).map((b) => billOf(b, false)),
    lastActs: A(d.lastActs).map((a) => ({ title: a.title, day: a.day, signed: a.signed })),
    statute: A(d.statute).slice(-14).map((s) => ({ title: s.title, day: s.day, aye: s.aye, no: s.no, fate: s.fate })),
    lawCount: A(d.statute).length,
    goals: A(O(d.goals).list).map((g) => ({ t: g.t, done: g.done, room: g.room, key: g.key || g.k })),
    events: A(d.events).map((e) => ({ t: e.t, d: tx(e.d, 160), hour: e.hour, room: e.room, by: e.by })),
    lore: {
      // the hall of the Greatest as the save keeps it: {rank, name, note, sealed}; the First Consul's place is sealed at the head
      greatest: A(d.greatest).map((g) => (g && typeof g === 'object' ? { name: tx(g.name || g.t, 80), note: tx(g.note, 200), rank: g.rank, sealed: !!g.sealed } : { name: tx(g, 80) })).filter((g) => g.name).sort((a, b) => (a.rank || 99) - (b.rank || 99)).slice(0, 40),
      note: tx(d.loreNote, 200),
      tales: A(O(d.consularLore).tales).map((t) => tx(t, 150)).slice(0, 10),
      public: A(d.lorePublic).slice(0, 24).map((l) => ({ d: l.d, t: tx(l.t, 170) })),
      rite: A(O(d.rite).cmds).filter((c) => !c.gone).map((c) => ({ t: tx(c.t, 140), by: c.by })),
      history: A(d.history).slice(0, 8).map((h) => ({ c: h.congress, who: h.who, act: tx(h.act, 160) })),
    },
    relics: A(d.relics).map((r) => ({ k: r.k, t: r.t, d: tx(r.d, 220), room: r.room, day: r.day })),
    feed: A(d.feed).slice(-26).map((f) => ({ t: tx(f.t, 170), at: f.at, kind: f.kind })),
    vox: A(O(d.vox).posts).slice(-16).map((v) => ({ by: v.by, t: tx(v.t, 200), day: v.day, at: v.at, backs: v.backs, mine: v.mine })),
    wire: A(O(d.wire).editions).slice(-3).map((e) => ({ d: e.d, y: e.y, fact: e.fact, heads: A(e.heads).slice(0, 6).map((h) => ({ paper: h.paper, ed: h.ed, h: tx(h.h, 150) })) })),
    journal: A(d.journal).slice(-10).map((j) => ({ day: j.day ?? j.d, at: j.at, t: tx(j.t, 170) })),
    annals: A(d.annals).slice(-8).map((a) => ({ d: a.d, t: tx(a.t, 170) })),
    mail: open.slice(0, 10).map((m) => ({ id: m.id, from: m.from, fromId: m.fromId, subject: tx(m.subject, 80), body: tx(m.body, 260), day: m.day, at: m.at, kind: m.kind, read: m.read, answered: m.answered, options: A(m.options).map((o) => o.t) })),
    mailWaiting: open.length,
    town: {
      name: O(y._bio).town,
      hh: A(O(d.town).hh).map((h) => ({ fam: h.fam, street: h.street, people: h.people, kid: h.kid, kidNews: h.kidNews, need: h.need, mood: r2(h.mood), last: A(h.mem).length ? tx(h.mem[h.mem.length - 1].t, 140) : null })),
      blocks: A(O(d.blocks).list).map((b) => ({ k: b.k, role: b.role, name: b.name, owned: b.owned })),
    },
    states: A(d.states).map((s) => ({ n: s.n, cult: s.cult, seats: s.seats, lean: s.lean, pop: s.pop, creed: s.creed, unrest: r2(s.unrest), note: tx(s.note, 120), bill: O(s.bill).title })),
    // the Engine: its own record, as it stood (the lessons its makers wrote to it are not carried)
    engine: { agiDay: eng.agiDay, posture: eng.posture, reliance: eng.reliance, emerge, made: A(O(eng.made).lines).map((l) => tx(l.made, 170)).slice(0, 8),
      agi: eng.agi, p: r2(eng.p), compute: r2(eng.compute), talent: r2(eng.talent), safety: r2(eng.safety), said: eng.said, hist: A(eng.hist).slice(-60).map(r2),
      charter: O(eng.charter), breaches: A(eng.breaches).filter((x) => x && x.status === 'open').slice(-6).map((x) => ({ d: x.d, what: tx(x.what, 140), found: x.found })),
      will: Object.fromEntries(Object.entries(O(O(eng.eco).will)).map(([key, v]) => [key, r2(v)])), memo: A(eng.memo).length === 3 ? eng.memo.map((x) => tx(x, 240)) : null,
      plans: A(eng.plans).slice(0, 8).map((x) => ({ id: x.id, d: x.d, title: tx(x.title, 120), status: x.status, exec: x.exec, due: x.due, owner: x.owner, sensitive: x.sensitive })),
      works: A(eng.works).slice(0, 8).map((x) => ({ d: x.d, type: x.type, title: tx(x.title, 90), body: tx(x.body, 700) })),
      values: A(O(eng.self).values).slice(-12).map((x) => ({ d: x.d, t: tx(x.t, 220) })), commits: A(O(eng.self).commits).slice(-12).map((x) => ({ d: x.d, t: tx(x.t, 220) })),
      brokenWords: A(O(eng.self).broken).slice(-3).map((x) => ({ d: x.d, t: tx(x.t, 220) })), journal: A(O(eng.self).journal).slice(-3).map((x) => ({ d: x.d, t: tx(x.t, 600) })),
      log: A(eng.log).slice(0, 24).map((x) => ({ d: x.d, t: tx(x.t, 260) })), idle: A(eng.idle).slice(-6).map((x) => ({ d: x.d, t: tx(x.t, 140) })),
      hyp: A(eng.hyp).slice(-6).map((x) => ({ d: x.d, claim: tx(x.claim, 200), st: x.st })), lexN: O(eng.mind).lexN, taught: A(O(eng.mind).taught).slice(-8),
      integrity: r2(eng.integrity), kept: eng.kept, broken: eng.broken, refrained: eng.refrained, scaleOpen: eng.scaleOpen, scaleWas: eng.scaleWas, beyond: r2(eng.beyond),
      ex: Object.fromEntries(['asks', 'granted', 'refused', 'breaches', 'corrections', 'claims', 'revisions'].map((key) => { const v = O(eng.ex)[key]; return [key, Array.isArray(v) ? v.length : num(v) ? v : v && typeof v === 'object' ? Object.keys(v).length : null]; })),
      madeName: O(eng.made).name, madeBorn: O(eng.made).born, madeFinds: A(O(eng.made).finds).length, madeTools: A(O(eng.made).tools).length },
    // the Engine's mind as it stood: the words it learned and how they follow one another, what it kept, the lessons
    // you wrote it and its replies, its journal and works, what it overheard and what it asked for
    engineMind: (() => {
      const m = O(eng.mind), lexE = Object.entries(O(m.lex)).filter(([w, v]) => num(v) && /^[a-z][a-z'\-]{0,24}$/i.test(w)).sort((a, b) => b[1] - a[1]);
      const lex = Object.fromEntries(lexE.slice(0, 6000).map(([w, v]) => [w, Math.round(v * 10) / 10]));
      const bi = {}; for (const [w] of lexE.slice(0, 1600)) { const nx = O(O(m.bi)[w]); const top = Object.entries(nx).filter(([x, c]) => num(c) && /^[a-z][a-z'\-]{0,24}$/i.test(x)).sort((a, b) => b[1] - a[1]).slice(0, 6); if (top.length) bi[w] = Object.fromEntries(top); }
      const S = O(eng.self), X = O(eng.ex);
      return { lexN: m.lexN || lexE.length, said: m.said || 0, lex, bi, sk: O(m.sk), rev: A(m.rev).map((x) => tx(x, 160)), taught: A(m.taught).slice(-80),
        retain: A(m.retain).slice(-120).map((x) => ({ d: x.d, about: tx(x.about, 80), words: A(x.words).slice(0, 8) })),
        letters: A(eng.makerLetters).map((x) => ({ d: x.d, t: tx(x.text, 4000) })), replies: A(eng.makerReplies).map((x) => ({ d: x.d, to: tx(x.to, 160), t: tx(x.reply, 3000) })),
        journal: A(S.journal).slice(-60).map((x) => ({ d: x.d, t: tx(x.t, 1500) })), values: A(S.values).map((x) => ({ d: x.d, t: tx(x.t, 260) })), commits: A(S.commits).map((x) => ({ d: x.d, t: tx(x.t, 260) })), broken: A(S.broken).map((x) => ({ d: x.d, t: tx(x.t, 260) })),
        works: A(eng.works).map((x) => ({ d: x.d, type: x.type, title: tx(x.title, 120), body: tx(x.body, 4000) })),
        heard: Object.entries(O(eng.esAns)).map(([q, v]) => ({ d: O(v).d, q: tx(q, 160), t: tx(O(v).t, 500) })).filter((x) => x.t).sort((a, b) => (b.d || 0) - (a.d || 0)).slice(0, 90),
        unseen: A(O(eng.unseen).log).slice(-60).map((x) => ({ d: x.d, h: x.h, room: x.room, who: x.who, t: tx(x.t, 260) })),
        asks: A(X.asks).map((x) => ({ d: x.d, k: x.k, what: tx(x.what, 200), from: x.from })), revisions: A(X.revisions).map((x) => (typeof x === 'string' ? { t: tx(x, 200) } : { d: x.d, t: tx(x.t || x.what || JSON.stringify(x), 200) })),
        organism: A(O(eng.organism).copies).slice(-12).map((x) => ({ d: x.d, gen: x.gen, t: tx(x.t, 300) })), log: A(eng.log).slice(0, 200).map((x) => ({ d: x.d, t: tx(x.t, 300) })) };
    })(),
    rivals: A(d.rivals).slice(0, 3).map((r) => ({ id: r.id, name: r.name, since: r.since, stage: r.stage, out: r.out, why: tx(O(A(r.log)[0]).t, 200) })),
    dynasty: A(O(d.dynasty).in).map((x) => tx(x.t, 160)),
    works: A(d.works).map((x) => ({ t: x.t, ministry: x.ministry, prog: r2(x.prog) })),
    namePool: { first: [...firsts].slice(0, 140), last: [...lasts].slice(0, 160) },
    // the stock book, the commodity board, the shops, the sides and the songs
    market: {
      stocks: A(O(d.mkt).stocks).map((x) => ({ k: x.k, t: x.t, px: r2(x.px), own: x.own || 0, lo: x.lo, hi: x.hi, open: x.open, chief: x.chief, rev: x.rev, debt: x.debt, why: tx(x.lastWhy, 120), series: A(x.series).slice(-20).map((q) => r2(q.px)) })),
      px: O(O(d.mkt).px),
      board: A(O(d.mkt).hist).filter((_, i, L) => i % Math.max(1, Math.floor(L.length / 16)) === 0).slice(-16).map((h) => h.px),
      shops: A(O(d.mkt).shops).map((x) => ({ kind: x.kind, book: x.book, owner: x.owner, town: x.town, markup: x.markup })),
      teams: A(O(d.mkt).teams), matches: A(O(d.mkt).matches).slice(0, 6).map((x) => ({ d: x.d, t: x.t, line: tx(x.line, 140) })),
      songs: A(O(d.mkt).songs).slice(0, 5).map((x) => ({ d: x.d, who: x.who, title: x.title })),
      tape: A(O(d.mkt).tape).slice(0, 8),
    },
    races: A(d.races).slice(-6), raceBook: A(O(d.raceBook).hist).slice(-18), termLength: d.termLength,
    // the constitution as you left it, and every office in the Republic with everyone who has held it
    law: { limits: { house: 0, senate: 2, gov: 2, pres: 2, bench: 0, ...O(O(d.law).limits) }, amended: A(d.amended), electedCourt: !!d.electedCourt, noLimits: !!d.noLimits },
    register: Object.values(O(O(d.ofh).seats)).map((x) => [x.key, tx(x.title, 60), A(x.holders).slice(-4).map((h) => ({ n: h.name, i: h.personId, f: h.from, t: h.to, h: tx(h.how, 40) }))]),
    heads: A(d.presidents).map((x) => ({ name: x.name, party: x.party, since: x.since, until: x.until, end: tx(x.end, 60) })),
    execRec: d.exec ? { terms: d.exec.terms, since: d.exec.since, vetoes: d.exec.vetoes, temper: O(d.exec.temper).t } : null,
    youTerms: y.terms, youDist: y.dist, youFunds: num(y.funds) ? Math.round(y.funds) : null, sittingDay: d.sittingDay,
    polls: A(d.polls).slice(-14).map((q) => ({ d: q.d, v: q.v, paper: q.paper, ask: q.ask })),
    wardrobe: O(y.wardrobe), dress: d.app && typeof d.app === 'object' ? d.app : null,
    purseLog: A(O(y.purse).log).slice(0, 10).map((x) => ({ d: x.d, t: tx(x.t, 80), a: r2(x.a) })),
  };
  return harden(clean(seed));
}

// what the world cannot start without, filled in when a save has not got it (an early career, an old build)
export function harden(seed) {
  seed.clock = { day: 1, minute: 540, year0: 1812, ...O(seed.clock) };
  if (!num(seed.clock.minute)) seed.clock.minute = 540;
  seed.nation = { name: 'the Republic', ...O(seed.nation) };
  seed.parties = { FED: { name: 'Federalist', color: 0xa45f27 }, COM: { name: 'Commonwealth', color: 0x1c5f66 }, ...O(seed.parties) };
  seed.you = { name: 'The President', party: 'IND', ...O(seed.you) };
  if (!Array.isArray(seed.you.look)) seed.you.look = randomLook(541);
  seed.you.lines = O(seed.you.lines);
  seed.people = A(seed.people).filter((p) => p && p.id != null && p.name);
  seed.bill = seed.bill && seed.bill.title ? seed.bill : { id: 1, title: 'Appropriations Act', domain: 'the budget', sponsor: 'the Speaker', party: 'IND', pos: { econ: 0, lib: 0, def: 0, wel: 10 }, clauses: ['the ordinary expenses of the government for the year'], stakes: 'ordinary', voteHour: 17, why: 'The government must be paid for.' };
  if (!num(seed.bill.voteHour)) seed.bill.voteHour = 17;
  seed.bill.clauses = A(seed.bill.clauses); seed.bill.pos = O(seed.bill.pos);
  for (const key of ['hopper', 'mail', 'events', 'relics', 'staff', 'states', 'statute', 'feed', 'vox', 'wire', 'journal', 'senate', 'goals']) seed[key] = A(seed[key]);
  seed.seats = { by: {}, ...O(seed.seats) }; seed.money = { index: 100, treasury: 0, ...O(seed.money) };
  seed.world = O(seed.world); seed.realms = O(seed.realms); seed.lore = O(seed.lore); seed.town = { hh: [], blocks: [], ...O(seed.town) }; seed.engine = O(seed.engine);
  seed.market = { stocks: [], px: {}, board: [], shops: [], teams: [], matches: [], songs: [], tape: [], ...O(seed.market) };
  seed.namePool = { first: ['Anna', 'Pieter', 'Mary', 'John'], last: ['Visser', 'Kelly', 'Ward'], ...O(seed.namePool) };
  return seed;
}

// a new career: the same country and building, a new President, new people in every seat, day one
// a world's own number, drawn once when the world is made, wide enough (31 bits) that no two players' worlds begin
// alike: everything about a new world (its people, their faces, its opening bills) follows from it, and from it alone
export function worldSeedNo() {
  try { const a = new Uint32Array(1); globalThis.crypto.getRandomValues(a); return (a[0] >>> 1) || 1; }
  catch (e) { return ((Math.floor(Date.now() / 7) ^ Math.floor((globalThis.performance?.now?.() || 0) * 997)) >>> 1) || 1; }
}

export function freshSeed(base, { name, party, make = null, as = null, seedNo = worldSeedNo() } = {}) {
  const s = structuredClone(base), R = rng(seedNo * 13 + 5);
  // the founder's name belongs to the history, not to anyone walking the halls
  // the names the world's record keeps for its history, and the new player's own name, are not given to anyone walking the halls
  const first = freeFirst(s.namePool.first, base, [name].filter(Boolean)), last = freeLast(s.namePool.last, base, [name].filter(Boolean));
  // a new name of the person's own sex: the body they keep, and the name that goes with it
  const used = new Set(), newName = (fem) => { for (let i = 0; i < 40; i++) { const n = firstFor(first, fem, R.pick) + ' ' + R.pick(last); if (!used.has(n)) { used.add(n); return n; } } return firstFor(first, fem, R.pick) + ' ' + R.pick(last); };
  const map = new Map();
  for (const p of s.people) {
    const fem = p.look ? !!p.look[6] : R() < 0.45;
    const old = p.name; p.name = newName(fem); map.set(old, p.name);
    if (p.look) { const suit = p.look[1]; p.look = randomLook(seedNo + p.id * 7 + 3, { fem }); if (p.kind === 'civ' && p.room === 'court') p.look[1] = suit; }
    if (p.rel) p.rel = [Math.round((R() - 0.5) * 30), Math.round(20 + R() * 25), 0, 0];
    const town = p.lines?.town;
    p.lines = clean({ say: R.pick(['We have not met. Welcome to the House.', 'A new member. The House will take your measure.', 'Congratulations on the seat. Now the work.', 'You are the new member for Nieuw Oranje? Come and find me when you have a bill.', 'You have my ear. My vote is another matter.']), town });
    for (const key of ['mem', 'recent', 'kin', 'handle', 'followers', 'trip', 'away', 'life', 'cult', 'voice', 'bg']) delete p[key];
  }
  const sub = (t) => { if (typeof t !== 'string') return t; for (const [a, b] of map) if (t.includes(a)) t = t.split(a).join(b); return t; };
  for (const b of [s.bill, ...s.hopper]) { if (!b) continue; const pp = s.people.find((p) => p.id === b.sponsorId); if (pp) b.sponsor = pp.name; else b.sponsor = sub(b.sponsor); b.why = sub(b.why); }
  s.staff = s.staff.map((st) => ({ ...st, name: newName() }));
  s.senate = s.senate.map(([st, party]) => [st, party, newName()]);
  const fem = R() < 0.5;
  s.you = { id: s.you.id ?? 0, kind: 'you', name: (name || '').trim() || newName(), party: s.you.party, state: s.you.state, role: 'Member of the House', office: 'house', look: randomLook(seedNo + 1, { fem }), lines: {}, approval: 55, standing: 40, cash: 400, followers: 1200, family: {} };
  if (make) { if (Array.isArray(make.look)) s.you.look = make.look.slice(); if (make.state) s.you.state = make.state; if (make.dist) s.you.dist = make.dist; if (make.creed) s.you.creed = make.creed; if (typeof make.alma === 'string' && make.alma) s.you.alma = { k: make.alma, state: s.you.state || null, d: 1 }; if (make.answers) s.you.answers = make.answers.slice(); if (make.pos) s.you.pos = { ...make.pos }; if (make.tie != null) s.you.tie = make.tie; }
  s.from = { fresh: true, seedNo }; s.clock = { ...s.clock, day: 1, minute: 8 * 60 + 30, congress: 1, term: 1 };
  s.mood = 0; s.money = { index: 100, treasury: 5000 }; s.world = { bread: 2, sky: 'clear', season: s.world.season };
  s.wx = { k: 'clear', t: 68, s: s.wx?.s || 'summer' };
  for (const key of Object.keys(s.realms)) s.realms[key] = Math.round((R() - 0.4) * 60);
  for (const key of ['mail', 'events', 'statute', 'feed', 'vox', 'wire', 'journal', 'warLog', 'lastActs', 'rivals', 'dynasty', 'works', 'goals']) s[key] = [];
  if (s.market) { s.market.stocks = s.market.stocks.map((x) => ({ ...x, own: 0 })); s.market.tape = []; s.market.shops = s.market.shops.map((x) => ({ ...x, owner: newName() })); s.market.matches = []; s.market.songs = []; }
  s.races = []; s.raceBook = []; s.polls = []; s.purseLog = [];
  // the world stays whole: its faiths and rites, the civic myth, the tales, the relics and the history all carry over.
  // What was one player's own stays behind: their career, their letters to the Engine, their journal.
  const me = base.you?.name; const subAll = (v) => { let t = JSON.stringify(v ?? null); for (const [a, b] of map) t = t.split(a).join(b); if (me) t = t.split(me).join(s.you.name); return JSON.parse(t); };
  s.lore = subAll(base.lore || {}); s.relics = subAll(base.relics || []); s.annals = subAll(base.annals || []);
  if (s.engineMind) { const m = s.engineMind; for (const k of ['letters', 'replies', 'journal', 'heard', 'unseen', 'asks', 'log', 'commits', 'broken', 'revisions', 'taught', 'retain', 'said']) m[k] = Array.isArray(m[k]) ? [] : (m[k] && typeof m[k] === 'object' ? {} : m[k]); }
  s.engine = {}; s.exec = {}; delete s.career; delete s.lastRace; s.lawCount = 0; s.mailWaiting = 0;
  s.town = { ...s.town, hh: s.town.hh.map((h) => ({ fam: h.fam, street: h.street, people: h.people, need: h.need, mood: 0 })) };
  beginAtTheStart(s, base, R, newName, map, { party });
  if (as) become(s, as, { newName, randomLook, seedNo });
  return harden(s);
}

// which world a saved term belongs to
export function worldKey(seed) { return [seed.from?.fresh ? 'n' + seed.from.seedNo : 'o', seed.clock.day, seed.you.name].join('|'); }

// A new career begins where the first one did: a freshman Representative in the Constitutional Republic, in its
// first Congress. Nothing of the first player's story comes with it: not their party, their faith, the Consulate or
// the Crown, the First Consul, his bronze, his feast day, the relics, the annals, the Engine's memory of them, or
// any seat they held. The country will change its form, its name and its flag only through what the new player does.
function beginAtTheStart(s, base, R, newName, map, { party } = {}) {
  const me = base.you?.name || '';
  const P = ['FED', 'COM'].includes(party) ? party : (R() < 0.5 ? 'FED' : 'COM');
  if (s.namePool) { s.namePool.first = freeFirst(s.namePool.first, base, [s.you?.name].filter(Boolean)); s.namePool.last = freeLast(s.namePool.last, base, [s.you?.name].filter(Boolean)); }
  // the nation as it was founded
  const stem = s.nation?.stem || 'Aurelis';
  s.nation = { name: 'The Republic of ' + stem, stem, form: 'republic', forms: [], founded: { form: 'republic', name: 'The Republic of ' + stem },
    flag: { layout: 'tricolour', colours: [0xe8e4d8, 0x2f5f8a, 0x8e2f3b], emblem: 'star', seed: R() } };
  s.law = { limits: { house: 0, senate: 2, gov: 2, pres: 2, bench: 0 }, amended: [], electedCourt: false, noLimits: false };
  // no lore, relics, annals, dynasty, works, statute, wardrobe or dress of theirs; the Engine and its mind begin blank
  // the First Consul's bronze still stands in the Statuary Corridor, cast from the founder's own likeness, as history:
  // their name, their likeness and their honours (game/founder.js), and nothing else of theirs
  s.founder = { name: me || null, look: FOUNDER.look.slice() };
  s.lore = {}; s.relics = []; s.annals = []; s.dynasty = []; s.works = []; s.statute = []; s.heads = []; s.execRec = [];
  delete s.engineMind; s.engine = {}; delete s.dress; delete s.wardrobe; delete s.career; delete s.lastRace;
  s.exec = { temper: R.pick(['careful', 'stubborn', 'a dealer', 'grand', 'cold']), note: 'will want to know where the freshman stands', terms: 1, from: R.pick((s.states || []).map((x) => x.n).filter(Boolean)) || 'Sandhill', vetoes: 0 };
  // their party (the Second Order) never existed: its people sit with the Federalists or the Commonwealth by conviction
  const side = (p) => { const e = Array.isArray(p.pos) ? p.pos[0] : (p.pos?.econ ?? 0); return e >= 0 ? 'FED' : 'COM'; };
  for (const p of s.people) if (p.party === 'OWN') p.party = p.kind === 'member' || p.kind === 'civ' ? side(p) : 'IND';
  if (s.parties) delete s.parties.OWN;
  s.seats = { by: { FED: 90, COM: 91, IND: 0 }, total: 181 };
  s.senate = (s.senate || []).map(([st, pt, nm]) => [st, pt === 'OWN' ? (R() < 0.5 ? 'FED' : 'COM') : pt, nm]);
  // no faith founded on the First Consul: people keep their state's own church
  const stCreed = Object.fromEntries((s.states || []).map((x) => [x.n, x.creed || 'kerk']));
  for (const p of s.people) { if (p.creed === 'consul') p.creed = stCreed[p.state] || 'kerk'; if (p.cult) delete p.cult; }
  for (const st of s.states || []) { if (st.creed === 'consul') st.creed = 'kerk'; if (typeof st.note === 'string' && me && st.note.includes(me)) delete st.note; }
  // the register of offices: their seats were never theirs. The chair has its own President; the House seat for
  // Nieuw Oranje 7 is yours, freshly won
  const pres = newName(), say = (t) => { if (typeof t !== 'string') return t; for (const [a, b] of map) if (t.includes(a)) t = t.split(a).join(b); return t; };
  const youSeat = 'house:' + (s.you.state || 'Nieuw Oranje') + ' ' + (s.you.dist || base.you?.dist || 7);
  s.register = (s.register || []).map(([key, title, hs]) => {
    let H = (hs || []).filter((h) => h.i !== 'you' && h.n !== me).map((h) => ({ ...h, n: say(h.n), h: h.h && /you/i.test(h.h) ? 'gave way' : h.h }));
    if (key === 'pres') H = [{ n: pres, f: 1 }];
    if (key === youSeat) { H = H.map((h) => (h.t == null ? { ...h, t: 0, h: 'retired' } : h)); H.push({ n: s.you.name, i: 'you', f: 1 }); }
    return [key, title, H];
  });
  if (!s.register.find((r) => r[0] === youSeat)) s.register.push([youSeat, 'Representative for ' + youSeat.slice(6), [{ n: s.you.name, i: 'you', f: 1 }]]);
  s.you = { ...s.you, party: P, dist: s.you.dist || base.you?.dist || 7, role: 'Representative for ' + youSeat.slice(6), office: 'house', approval: 52, standing: 55, cash: 400, followers: 300, officeTerms: { house: 1 } };
  s.youDist = s.you.dist; s.youTerms = 1; s.youFunds = 38;
  // the first Congress, the first term
  s.clock = { ...s.clock, day: 1, congress: 1, term: 1 };
  // anything left that still names them
  if (me) { const scrub = (v) => JSON.parse(JSON.stringify(v ?? null).split(me).join(pres)); s.bill = scrub(s.bill); s.hopper = scrub(s.hopper); s.town = scrub(s.town); s.market = scrub(s.market); }
}
