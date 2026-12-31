// The Jupiter Sentience: one living conscience for every real person in the Republic.
//
// A self-sustaining habitat, not a stage. Nobody here is told what to do, where to stand or what to say.
// Each person carries their own inner life: core values (duty, honesty, ambition, empathy, thrift, courage,
// faith and loyalty), drives that rise and fall on their own (curiosity, comfort, belonging, ambition, duty,
// rest, moral conscience), moods, a self-grading drive that asks how well they are living up to their own
// standards and calling, an episodic memory of what they did, said, heard and witnessed, and the trust and
// bonds they hold with the people around them. What a person does next is their own choice: every so often
// they weigh what they could do against their drives, their values, their memories, the hour, the weather,
// their work, their money and the people near them, and they choose. The world offers circumstances; it never
// hands out a script. Nothing in here is a line of dialogue: speech comes out of this state (through the
// generative speech bridge) in the person's own words.
//
// Everyone is the same kind of person here: members, staff, townspeople, street pedestrians once they are
// people, cadets, the person you happen to be playing. There is no main character and no privileged path.
// Children carry a developing conscience shaped by their parents, their home and their schooling, and bring it
// with them into adulthood when they come of age (the only way the population grows).
//
// Saved compactly: only what has changed from who a person was born as, quantised, with bounded memories.
import { standingOf } from './jobmerit.js';
import * as CitizenMind from './citizen_mind.js';

const VERSION = 1;
const VALUES = ['duty', 'honesty', 'ambition', 'empathy', 'thrift', 'courage', 'faith'];
const DRIVES = ['curiosity', 'comfort', 'belonging', 'ambition', 'duty', 'rest', 'conscience'];
const MEM_MAX = 14, BOND_MAX = 8, HIST_MAX = 12, SAID_MAX = 6, TEXT_MAX = 110;

// ------------------------------------------------------------------ small helpers
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const r2 = (v) => Math.round(v * 100) / 100;
function hashStr(s) { let h = 2166136261 >>> 0; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rngOf(seed) { let a = (typeof seed === 'string' ? hashStr(seed) : seed >>> 0) || 1; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const cut = (t, n = TEXT_MAX) => { t = String(t ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
const q = (v) => Math.round(clamp(v, 0, 1) * 100);          // 0..1 -> 0..100 for saving
const uq = (v) => clamp((+v || 0) / 100, 0, 1);
const qs = (v) => Math.round(clamp(v, -1, 1) * 100);        // -1..1 -> -100..100

// ------------------------------------------------------------------ the runtime (not saved itself; its state lives in the career)
const R = { G: null, cast: null, S: null, people: new Map(), byName: new Map(), orig: null, wrapped: null, timer: null, offs: [], tickN: 0, lastDay: null, lastGrown: 0, stats: { decisions: 0, reevaluations: 0, overrides: 0 }, hooks: {} };

function career() { return R.G?.career?.s || null; }
function dayNow() { return career()?.day ?? 0; }
function minuteNow() { const m = R.G?.clock?.minute ?? career()?.minute ?? 720; return ((m % 1440) + 1440) % 1440; }
function hourNow() { return minuteNow() / 60; }

function store() {
  const s = career(); if (!s) return null;
  let S = s.jupiterSentience;
  if (!S || typeof S !== 'object' || S.v !== VERSION) S = s.jupiterSentience = { v: VERSION, c: {}, kids: {}, seq: 0 };
  if (!S.c || typeof S.c !== 'object') S.c = {};
  if (!S.kids || typeof S.kids !== 'object') S.kids = {};
  R.S = S; return S;
}

// ------------------------------------------------------------------ who a person is
function nameOf(x) { if (!x) return ''; if (typeof x === 'string') return x; return String(x.p?.name || x.name || x.id || ''); }
function idOf(x) {
  if (x == null) return '';
  if (typeof x === 'string') { const n = R.byName.get(x.toLowerCase()); return n ? n.id : 'nm:' + x.trim().toLowerCase(); }
  if (x.__jsId) return x.__jsId;
  if (x.stage != null && x.id != null && !x.pos) return 'c:' + x.id;   // a JAP-89 registered citizen (street person, child)
  if (x.p?.id != null) return 'p:' + x.p.id;
  if (x.id != null && (x.kind || x.traits || x.party || x.role) && !x.pos) return 'p:' + x.id;
  if (x.id != null) return 'n:' + x.id;
  if (x.streetId != null) return 'st:' + x.streetId;
  const nm = nameOf(x); return nm ? 'nm:' + nm.trim().toLowerCase() : '';
}
function npcOf(x) {
  if (!x) return null;
  if (typeof x === 'string') return R.byName.get(x.toLowerCase())?.npc || null;
  if (x.pos && x.cast) return x;
  const id = idOf(x); return R.people.get(id)?.npc || null;
}
function personOf(x) {
  if (!x || typeof x === 'string') { const n = npcOf(x); return n?.p || null; }
  if (x.p) return x.p;
  if (!x.pos && (x.kind || x.traits || x.stage != null || x.job)) return x;
  return null;
}

// what someone does for a living, read from the world as it is (never assigned by us)
function callingFor(npc, p) {
  if (!npc?.job && p?.job?.trade) return p.job.trade + (p.job.employer ? ' at ' + p.job.employer : '');
  const J = npc?.job;
  if (J?.trade) return / at /.test(J.trade) ? J.trade : J.place ? J.trade + ' at ' + J.place : J.trade;
  if (p?.role) return p.role;
  if (npc?.title) return npc.title;
  if (npc?.role) return npc.role;
  return '';
}
function homeFor(npc, p) {
  if (npc?.job?.home) return npc.job.home;
  if (p?.home) return typeof p.home === 'string' ? p.home : [p.home.street, p.home.town].filter(Boolean).join(', ');
  if (p?.lines?.town) return p.lines.town + (p.state ? ', ' + p.state : '');
  return p?.state || '';
}

// ------------------------------------------------------------------ birth: who they are before anything happens to them
// Innate leanings come from who the record says they are (traits, creed, calling) and from their own name, so the
// same person is always born the same; life then changes them.
function innate(id, npc, p) {
  const r = rngOf('js:innate:' + id), t = p?.traits || {};
  const tr = (k, d = 50) => clamp(((t[k] ?? d) / 100), 0, 1);
  const base = () => 0.35 + r() * 0.3;
  const v = {
    duty: clamp(base() * 0.6 + tr('loyalty') * 0.4 + (r() - 0.5) * 0.1, 0.05, 0.98),
    honesty: clamp(base() * 0.6 + tr('conviction') * 0.4, 0.05, 0.98),
    ambition: clamp(base() * 0.6 + tr('ambition', 50) * 0.4, 0.05, 0.98),
    empathy: clamp(base() * 0.7 + tr('warmth', 50) * 0.3, 0.05, 0.98),
    thrift: clamp(base(), 0.05, 0.98),
    courage: clamp(base() * 0.6 + tr('conviction') * 0.4, 0.05, 0.98),
    faith: clamp(base() * 0.7 + (p?.faith?.dev != null ? clamp(p.faith.dev / 100, 0, 1) * 0.3 : 0.15), 0.05, 0.98),
  };
  const call = String(callingFor(npc, p)).toLowerCase();
  if (/chaplain|parish|priest|elder|rite/.test(call)) v.faith = clamp(v.faith + 0.2, 0.05, 0.98);
  if (/guard|marshal|police|soldier|cadet|officer/.test(call)) { v.duty = clamp(v.duty + 0.12, 0.05, 0.98); v.courage = clamp(v.courage + 0.1, 0.05, 0.98); }
  if (/bank|account|merchant|owner|exchange/.test(call)) v.thrift = clamp(v.thrift + 0.12, 0.05, 0.98);
  if (/nurse|doctor|teacher|hospital/.test(call)) v.empathy = clamp(v.empathy + 0.12, 0.05, 0.98);
  if (/member|senator|governor|president|candidate|speaker/.test(call)) v.ambition = clamp(v.ambition + 0.1, 0.05, 0.98);
  const d = {}; for (const k of DRIVES) d[k] = 0.25 + r() * 0.35;
  // temperament: how strongly each drive presses on them, and how restless or steady they are
  const w = {}; for (const k of DRIVES) w[k] = 0.7 + r() * 0.6;
  w.ambition *= 0.6 + v.ambition * 0.8; w.duty *= 0.6 + v.duty * 0.8; w.conscience *= 0.6 + v.honesty * 0.8;
  return { v, d, w, tempo: 0.7 + r() * 0.6, seed: Math.floor(r() * 1e9) };
}

function fresh(id, npc, p) {
  const b = innate(id, npc, p);
  return {
    id, name: nameOf(npc) || nameOf(p) || id, born: b,
    v: { ...b.v }, d: { ...b.d }, w: b.w,
    mood: { v: 0, a: 0.3 },           // valence -1..1, arousal 0..1
    grade: { score: 0.6, trend: 0, calling: 0.6, moral: 0.6 },
    mem: [], bonds: {}, hist: [], said: [],
    intent: null, since: 0, reevals: 0, decisions: 0,
    money: null, upbringing: null, child: false, age: null,
    lastDecision: -1e9, born_day: dayNow(),
  };
}

// ------------------------------------------------------------------ registry
function indexCast() {
  const list = R.cast?.list || R.G?.cast?.list || [];
  for (const n of list) {
    if (!n || n.deleg) continue;
    const nm = nameOf(n); if (!nm || /^(a|an|the) /i.test(nm)) continue;   // unnamed passers-by get their person when JAP-89 names them
    const id = idOf(n); if (!id) continue;
    let c = R.people.get(id);
    if (!c) { c = restoreOne(id, n, n.p) || fresh(id, n, n.p); R.people.set(id, c); }
    c.npc = n; c.name = nm; n.__jsId = id;
    R.byName.set(nm.toLowerCase(), { id, npc: n });
  }
  // street pedestrians that another system has made into people (JAP-89 hangs them on the crowd)
  // JAP-89's citizen register (street pedestrians made real people, and the children): everyone real gets a conscience
  for (const c of registerOf()) {
    if (!c.name || c.stage === 'dead') continue;
    const id = 'c:' + (c.id ?? 'n:' + c.name);
    let k = R.people.get(id);
    if (!k) { k = restoreOne(id, null, c) || fresh(id, null, c); k.name = c.name; R.people.set(id, k); }
    k.reg = c; k.child = c.stage === 'child'; if (c.age != null) k.age = c.age;
    if (!R.byName.has(c.name.toLowerCase())) R.byName.set(c.name.toLowerCase(), { id, npc: null });
    const S = store(), key = 'c:' + (c.id ?? c.name), nk = c.name.trim().toLowerCase();
    if (c.stage === 'child') { if (!S.kids[key]) { inheritChildConscience({ name: c.name, age: c.age, parents: parentsOf(c) }); if (S.kids[nk]) { S.kids[key] = S.kids[nk]; delete S.kids[nk]; } } }
    else if (c.grownFrom && !k.upbringing) carryUpbringing(k, c, key);
  }
}

export function ensureCitizenSentience(x, extra = {}) {
  if (!R.G || x == null) return null;
  store();
  const id = idOf(x); if (!id) return null;
  let c = R.people.get(id);
  const npc = npcOf(x) || (typeof x === 'object' && x.pos ? x : null), p = personOf(x) || npc?.p || null;
  if (!c) { c = restoreOne(id, npc, p) || fresh(id, npc, p); R.people.set(id, c); }
  if (npc && !c.npc) c.npc = npc;
  const nm = nameOf(x) || c.name; if (nm) { c.name = nm; if (!R.byName.has(nm.toLowerCase())) R.byName.set(nm.toLowerCase(), { id, npc }); }
  if (extra.child) c.child = true;
  if (extra.age != null) c.age = extra.age;
  return c;
}

// ------------------------------------------------------------------ memory
function remember(c, kind, text, opt = {}) {
  if (!c || !text) return;
  const e = { d: dayNow(), k: kind, t: cut(text) };
  if (opt.who) e.w = cut(opt.who, 40);
  if (opt.val) e.e = r2(clamp(opt.val, -1, 1));
  if (opt.topic) e.tp = cut(opt.topic, 30);
  c.mem.unshift(e);
  if (c.mem.length > MEM_MAX) {
    // forget the least weighty of the older memories first, not simply the oldest
    let worst = c.mem.length - 1, ws = Infinity;
    for (let i = Math.floor(MEM_MAX / 2); i < c.mem.length; i++) { const m = c.mem[i], s = Math.abs(m.e || 0) + (m.k === 'talk' || m.k === 'moral' ? 0.3 : 0) - i * 0.01; if (s < ws) { ws = s; worst = i; } }
    c.mem.splice(worst, 1);
  }
}

function bondWith(c, who, delta, why) {
  const nm = nameOf(who); if (!nm || nm === c.name) return;
  const b = c.bonds[nm] || (c.bonds[nm] = { t: 0, n: 0 });
  b.t = clamp(b.t + delta, -1, 1); b.n++; b.d = dayNow(); if (why) b.why = cut(why, 60);
  const ks = Object.keys(c.bonds);
  if (ks.length > BOND_MAX) { ks.sort((a, b2) => (Math.abs(c.bonds[a].t) + c.bonds[a].n * 0.01) - (Math.abs(c.bonds[b2].t) + c.bonds[b2].n * 0.01)); delete c.bonds[ks[0]]; }
}

// ------------------------------------------------------------------ reflection and conscience
const MORAL = {
  kindness: { empathy: 0.03, mood: 0.15 }, help: { empathy: 0.03, mood: 0.12 }, promise_kept: { honesty: 0.03, duty: 0.02, mood: 0.1 },
  honesty: { honesty: 0.02, mood: 0.05 }, lie: { honesty: -0.01, mood: -0.15, guilt: 0.25 }, betrayal: { honesty: -0.02, mood: -0.25, guilt: 0.35 },
  broken_promise: { duty: -0.01, mood: -0.2, guilt: 0.3 }, slight: { mood: -0.12 }, praise: { mood: 0.15 }, promotion: { mood: 0.25, ambition: 0.05 },
  demotion: { mood: -0.25 }, loss: { mood: -0.3 }, win: { mood: 0.25 }, harm_seen: { mood: -0.15, guilt: 0.05 }, hard_work: { duty: 0.01, mood: 0.05 },
  idle_day: { mood: -0.05 }, gift: { mood: 0.12 }, insult: { mood: -0.18 }, vote: { duty: 0.005 },
  decoration: { duty: 0.01, ambition: 0.015, mood: 0.1 }, recognition: { duty: 0.005, empathy: 0.005, mood: 0.035 },
};
function shiftMood(c, dv, da = 0) { c.mood.v = clamp(c.mood.v + dv, -1, 1); c.mood.a = clamp(c.mood.a + da + Math.abs(dv) * 0.3, 0, 1); }

function statueRole(c) {
  const n = c?.npc, p = n?.p || c?.reg || personOf(n);
  const identity = [callingFor(n, p), n?.title, n?.role, n?.job?.rank, p?.role, p?.job?.trade, p?.lines?.bio].filter(Boolean).join(' ').toLowerCase();
  if (n?.acadService || n?.college || n?.naval || /cadet|midshipman/.test(identity)) return 'cadet';
  if (/officer|captain|lieutenant|commander|colonel|general|admiral|commodore|sergeant|marshal/.test(identity)) return 'officer';
  if (/historian|archivist|history professor|museum curator/.test(identity)) return 'historian';
  if (/critic|journalist|editor|columnist|pamphleteer/.test(identity)) return 'critic';
  if (/tourist|visitor|guest/.test(identity)) return 'visitor';
  return null;
}
function monumentGoal(statue, npc) {
  const s = statue?.spot;
  if (!s || !npc?.pos || !Number.isFinite(s.x) || !Number.isFinite(s.z)) return null;
  const yaw = Number.isFinite(s.yaw) ? s.yaw : 0, standOff = 3.4;
  const facing = yaw + Math.PI;
  return {
    type: 'spot', key: 'js:monument:' + statue.key,
    x: s.x + Math.sin(yaw) * standOff, y: npc.pos.y, z: s.z + Math.cos(yaw) * standOff,
    yaw: Math.atan2(Math.sin(facing), Math.cos(facing)),
  };
}
function nearestFirstConsul(npc, maxDistance = Infinity) {
  if (!npc?.pos) return null;
  let best = null;
  for (const statue of R.G?.firstConsulStatues || []) {
    const s = statue?.spot;
    if (!s || !Number.isFinite(s.x) || !Number.isFinite(s.z)) continue;
    const distance = Math.hypot(npc.pos.x - s.x, npc.pos.z - s.z);
    if (distance > maxDistance || best && distance >= best.distance) continue;
    const target = monumentGoal(statue, npc);
    if (target) best = { statue, distance, target };
  }
  return best;
}
function observeMonument(c) {
  const role = statueRole(c), nearby = role && nearestFirstConsul(c.npc, 5.5);
  if (!nearby) return;
  if (role === 'visitor' && Math.hypot(c.npc.pos.x - nearby.target.x, c.npc.pos.z - nearby.target.z) > 1.8) return;
  const topic = 'statue:' + nearby.statue.key + ':' + role;
  if (c.mem.some((m) => m.k === 'monument' && m.d === dayNow() && m.tp === topic)) return;
  const founder = nearby.statue.who?.name || 'the founder';
  const note = {
    cadet: { text: `At ${nearby.statue.spot.where}, reflected on ${founder}'s legacy and the duty it asks of cadets.`, val: 0.08 },
    officer: { text: `At ${nearby.statue.spot.where}, considered ${founder}'s service as Commander-in-Chief of the armed forces.`, val: 0.07 },
    historian: { text: `At ${nearby.statue.spot.where}, connected the institution's founding with the history represented by ${founder}'s monument.`, val: 0.02 },
    critic: { text: `At ${nearby.statue.spot.where}, questioned what the monument to ${founder} asks the Republic to remember.`, val: -0.04 },
    visitor: { text: `Stopped to read the First Consul inscription naming ${founder} and the Seven-Star Admiral, Commander-in-Chief honours.`, val: 0.03 },
  }[role];
  if (!note) return;
  remember(c, 'monument', note.text, { val: note.val, topic });
  shiftMood(c, note.val);
}

// something happened to or around a person: they take it in, weigh it against their own standards, and remember
export function reflectOnEvent(x, ev = {}) {
  const c = ensureCitizenSentience(x); if (!c) return null;
  const kind = ev.kind || 'event', text = ev.text || ev.t || kind.replace(/_/g, ' ');
  const m = MORAL[kind] || {};
  const valence = ev.valence ?? m.mood ?? 0;
  for (const k of VALUES) if (m[k]) c.v[k] = clamp(c.v[k] + m[k], 0.02, 0.99);
  shiftMood(c, valence * (valence < 0 ? 0.6 + c.v.empathy * 0.5 : 1));
  // guilt: a wrong of their own weighs on the conscience in proportion to how much honesty and duty they hold
  let guilt = ev.guilt ?? m.guilt ?? 0;
  if (guilt > 0) { c.d.conscience = clamp(c.d.conscience + guilt * (0.5 + c.v.honesty * 0.6), 0, 1); c.grade.moral = clamp(c.grade.moral - guilt * 0.3, 0, 1); }
  if (kind === 'kindness' || kind === 'promise_kept' || kind === 'help') { c.d.conscience = clamp(c.d.conscience - 0.08, 0, 1); c.grade.moral = clamp(c.grade.moral + 0.03, 0, 1); }
  if (ev.who) bondWith(c, ev.who, ev.bond ?? (valence >= 0 ? 0.08 : -0.1) * (0.5 + c.v.empathy), text);
  if (kind === 'promotion' || kind === 'win') c.grade.calling = clamp(c.grade.calling + 0.08, 0, 1);
  if (kind === 'demotion' || kind === 'loss') c.grade.calling = clamp(c.grade.calling - 0.08, 0, 1);
  remember(c, guilt > 0 ? 'moral' : kind === 'witness' || ev.witnessed ? 'witness' : 'event', text, { who: nameOf(ev.who), val: valence, topic: ev.topic });
  evaluateSelfGrade(c);
  return c;
}

function recognizeMilitaryDecoration(ev = {}) {
  const G = R.G, name = String(ev.person || '').trim();
  if (!G?.career?.s || !name || !ev.key) return false;
  const M = G.career.s.military || {};
  const grade = clamp(+ev.grade || 1, 1, 11), experience = Math.max(0, +ev.experience || 0);
  const weight = clamp(0.035 + Math.max(0, grade - 1) * 0.003 + Math.min(experience, 1200) / 30000 + Math.min(+ev.precedence || 0, 70) / 2500, 0.035, 0.14);
  const citation = String(ev.citation || ev.title || ev.key);
  const record = `The service recorded the ${ev.title || ev.key} for ${name}, ${ev.rank || 'a service member'}, on day ${ev.day ?? dayNow()}, citing ${citation}.`;
  reflectOnEvent(name, { kind: 'decoration', text: record, valence: weight, topic: 'military service' });
  for (const peer of M.people || []) {
    if (!peer || peer.n === name || peer.svc !== ev.service || peer.sec !== ev.section) continue;
    const rankGap = Math.abs((peer.g || 1) - grade), experienceGap = Math.abs((peer.watches || 0) - experience);
    const regard = clamp(weight * (0.9 + Math.min(peer.g || 1, grade) * 0.025) / (1 + rankGap * 0.15 + experienceGap / 12000), 0.012, 0.14);
    const witness = `The ${ev.service} service record credits ${name} with the ${ev.title || ev.key}: ${citation}.`;
    reflectOnEvent(peer.n, { kind: 'recognition', text: witness, who: name, bond: regard * (0.35 + ensureCitizenSentience(peer.n).v.duty * 0.65), valence: regard, topic: 'military service' });
  }
  return true;
}

// the self-grading drive: how well am I living up to my own standards and my calling?
export function evaluateSelfGrade(x) {
  const c = x && x.born ? x : ensureCitizenSentience(x); if (!c) return null;
  const recent = c.mem.slice(0, 8);
  const moralHits = recent.filter((m) => m.k === 'moral').length, goodHits = recent.filter((m) => (m.e || 0) > 0.1 && (m.k === 'event' || m.k === 'talk')).length;
  const lived = VALUES.reduce((s, k) => s + c.v[k], 0) / VALUES.length;
  const moral = clamp(0.35 + lived * 0.45 - moralHits * 0.08 - c.d.conscience * 0.25 + goodHits * 0.02, 0, 1);
  // calling: did they give their work and ambitions real hours, and did their work go well?
  const acts = c.hist.slice(-HIST_MAX);
  const worked = acts.filter((a) => a[1] === 'work' || a[1] === 'advance' || a[1] === 'serve' || a[1] === 'study').length;
  const standing = c.name && R.G ? standingOf(R.G, c.name) : null;
  const workFactor = Number.isFinite(standing?.approval) ? (standing.approval - 60) * 0.0008 : 0;
  const calling = clamp(0.3 + (acts.length ? worked / acts.length : 0.3) * 0.5 * (0.6 + c.v.ambition * 0.6) + c.grade.calling * 0.2 + (c.npc?.job?.owner ? 0.05 : 0) + workFactor, 0, 1);
  const bonds = Object.values(c.bonds); const social = bonds.length ? bonds.reduce((s, b) => s + b.t, 0) / bonds.length : 0;
  const score = clamp(moral * 0.45 + calling * 0.35 + (0.5 + social * 0.5) * 0.2, 0, 1);
  const before = c.grade.score;
  c.grade.trend = r2(clamp(c.grade.trend * 0.6 + (score - before) * 4, -1, 1));
  c.grade.score = r2(before * 0.5 + score * 0.5); c.grade.moral = r2(moral); c.grade.calling = r2(calling);
  // falling short of oneself presses on ambition and conscience; living up to oneself settles them
  const gap = 0.7 - c.grade.score;
  if (gap > 0) { c.d.ambition = clamp(c.d.ambition + gap * 0.05, 0, 1); c.d.conscience = clamp(c.d.conscience + gap * 0.03 * c.v.honesty, 0, 1); }
  return { ...c.grade };
}

// ------------------------------------------------------------------ the drives: they move on their own with time and circumstance
function surroundings(c) {
  const n = c.npc, h = hourNow(), G = R.G;
  const near = [];
  if (n && n.state !== 'gone' && R.cast?.list) {
    for (const m of R.cast.list) { if (m === n || m.state === 'gone' || !m.__jsId) continue; const dx = m.pos.x - n.pos.x, dz = m.pos.z - n.pos.z; if (dx * dx + dz * dz < 36 && Math.abs(m.pos.y - n.pos.y) < 3) near.push(m); if (near.length >= 6) break; }
  }
  const J = n?.job;
  const atWork = !!(J && h >= J.start && h < J.end);
  const wx = G?.sky?.weather || G?.weather || '';
  const monument = n?.pos ? nearestFirstConsul(n, 36) : null;
  return { h, near, atWork, wet: /rain|storm|snow/i.test(String(wx?.k || wx)), gone: n?.state === 'gone', monument };
}

function driftDrives(c, env, dtH) {
  const d = c.d, h = env.h, k = dtH * c.born.tempo;
  d.curiosity = clamp(d.curiosity + 0.06 * k, 0, 1);
  const meal = (h > 7 && h < 9) || (h > 12 && h < 13.5) || (h > 18 && h < 20);
  d.comfort = clamp(d.comfort + (meal ? 0.16 : 0.05) * k + (env.wet ? 0.05 * k : 0), 0, 1);
  d.belonging = clamp(d.belonging + (env.near.length ? -0.05 * env.near.length : 0.07) * k, 0, 1);
  d.rest = clamp(d.rest + (h >= 22 || h < 5 ? 0.2 : h >= 19 ? 0.08 : 0.03) * k - (h >= 6 && h < 9 ? 0.1 * k : 0), 0, 1);
  d.duty = clamp(d.duty + (env.atWork ? 0.12 : 0.02) * k * (0.5 + c.v.duty), 0, 1);
  d.ambition = clamp(d.ambition + 0.03 * k * (0.5 + c.v.ambition), 0, 1);
  d.conscience = clamp(d.conscience + 0.01 * k - (c.grade.moral > 0.75 ? 0.02 * k : 0), 0, 1);
  // moods settle back toward their own temper
  c.mood.v *= Math.exp(-0.08 * dtH); c.mood.a = c.mood.a * Math.exp(-0.1 * dtH) + 0.3 * (1 - Math.exp(-0.1 * dtH));
}

// ------------------------------------------------------------------ choice: what they could do, weighed by who they are
// Each option is an affordance the world really offers this person (their workplace, their home, the people near
// them, somewhere they have not looked). Whether it is open depends on their circumstances; which one they take is
// theirs. "doing" is a factual description of the act for the HUD, not a line of speech.
function options(c, env) {
  const n = c.npc, J = n?.job, out = [];
  const add = (act, drive, extra = {}) => out.push({ act, drive, ...extra });
  const bonds = Object.entries(c.bonds).sort((a, b) => b[1].t - a[1].t);
  const friend = bonds.find(([, b]) => b.t > 0.1)?.[0] || null;
  const nearNamed = env.near.filter((m) => nameOf(m));
  add('work', 'duty', { open: !!J || !!n?.homeGoal, where: J?.g?.work || (n?.homeGoal?.type !== 'gone' ? n?.homeGoal : null) });
  add('advance', 'ambition', { open: true, where: J?.errands?.length ? J.errands[(c.decisions + c.born.seed) % J.errands.length]?.g : null });
  add('eat', 'comfort', { open: true, where: J?.g?.lunch || null });
  add('rest', 'rest', { open: true, where: env.h >= 22 || env.h < 5.5 ? (J?.g?.bed || J?.g?.home || null) : (J?.g?.home || null) });
  add('seek_company', 'belonging', { open: true, who: friend || (nearNamed[0] ? nameOf(nearNamed[0]) : null), where: J?.g?.eve || null });
  add('explore', 'curiosity', { open: true });
  add('reflect', 'conscience', { open: true, where: J?.step || null });
  add('serve', 'duty', { open: env.near.length > 0 || !!friend, who: nearNamed[0] ? nameOf(nearNamed[0]) : friend });
  add('study', 'curiosity', { open: true });
  add('visit', 'belonging', { open: bonds.length > 0, who: friend || bonds[0]?.[0] || null });
  if (statueRole(c) === 'visitor' && env.monument) add('read_inscription', 'curiosity', { open: true, place: env.monument.statue.key });
  add('tend_home', 'comfort', { open: !!J?.g?.home, where: J?.g?.home || null });
  add('pray', 'conscience', { open: c.v.faith > 0.45 });
  return out.filter((o) => o.open);
}

function scoreOption(c, o, env, r) {
  const d = c.d, v = c.v, h = env.h;
  let s = d[o.drive] * c.w[o.drive];
  switch (o.act) {
    case 'work': s += v.duty * 0.35 + (env.atWork ? 0.45 : -0.35) + (h < 6 || h > 21 ? -0.4 : 0); break;
    case 'advance': s += v.ambition * 0.45 + (c.grade.calling < 0.55 ? 0.2 : 0) + (c.money != null && c.money < 0 ? 0.2 : 0); break;
    case 'eat': s += d.comfort * 0.3 - v.thrift * 0.05; break;
    case 'rest': s += d.rest * 0.4 + (h >= 22 || h < 5.5 ? 0.9 : h >= 20 ? 0.25 : -0.3) - v.ambition * 0.1; break;
    case 'seek_company': s += v.empathy * 0.3 + (env.near.length ? 0.15 : 0) + (h >= 17 && h < 22 ? 0.2 : 0); break;
    case 'explore': s += 0.15 + (env.wet ? -0.2 : 0); break;
    case 'reflect': s += d.conscience * 0.5 + v.honesty * 0.15 + (c.mood.v < -0.3 ? 0.2 : 0); break;
    case 'serve': s += v.empathy * 0.4 + v.duty * 0.15; break;
    case 'study': s += v.ambition * 0.15 + 0.1; break;
    case 'read_inscription': s += 0.55 + v.empathy * 0.12; break;
    case 'visit': s += v.empathy * 0.25 + (o.who && c.bonds[o.who]?.t > 0.3 ? 0.25 : 0); break;
    case 'tend_home': s += v.thrift * 0.2 + (env.atWork ? -0.3 : 0.1); break;
    case 'pray': s += v.faith * 0.5 + (c.d.conscience > 0.5 ? 0.2 : 0); break;
  }
  // memory colours choice: a place or person tied to a good memory draws them, a bad one puts them off
  if (o.who) { const m = c.mem.find((e) => e.w === o.who); if (m) s += (m.e || 0) * 0.25; const b = c.bonds[o.who]; if (b) s += b.t * 0.3; }
  // habituation: doing the same thing again and again loses its pull, so they turn to what they have neglected
  const recent = c.hist.slice(-4).filter((x) => x[1] === o.act).length;
  s -= recent * 0.18;
  // mood: low spirits pull toward rest and reflection, high spirits toward people and ambition
  if (c.mood.v < -0.2 && (o.act === 'rest' || o.act === 'reflect')) s += 0.12;
  if (c.mood.v > 0.2 && (o.act === 'seek_company' || o.act === 'advance')) s += 0.1;
  // their own temperament noise: free choice is never a tie-break by list order
  s += (r() - 0.5) * 0.22;
  return s;
}

const DOING = {
  work: (c) => { const J = c.npc?.job; return J?.trade ? 'at work, ' + String(J.trade).toLowerCase() + (J.place && !/ at /.test(J.trade) ? ' at ' + J.place : '') : 'at their work'; },
  advance: (c) => 'working on getting ahead' + (c.npc?.job?.trade ? ' in ' + String(c.npc.job.trade).toLowerCase().replace(/^a /, '') : ''),
  eat: () => 'getting something to eat',
  rest: (c, env) => (env.h >= 22 || env.h < 5.5 ? 'asleep' : 'resting') + (c.npc?.job?.home ? ' at home in ' + c.npc.job.home : ''),
  seek_company: (c, env, o) => o.who ? 'looking for ' + o.who.split(' ')[0] + ' to talk' : 'looking for company',
  explore: () => 'having a look around',
  reflect: () => 'thinking something over',
  serve: (c, env, o) => o.who ? 'lending ' + o.who.split(' ')[0] + ' a hand' : 'helping out',
  study: () => 'reading and learning',
  read_inscription: () => "reading the First Consul's inscription",
  visit: (c, env, o) => o.who ? 'going to see ' + o.who.split(' ')[0] : 'visiting',
  tend_home: (c) => 'seeing to things at home' + (c.npc?.job?.home ? ' in ' + c.npc.job.home : ''),
  pray: () => 'at prayer',
};

// a person decides for themselves; if what they chose is not really their own (the grader says so), they think again
function decide(c, env, minuteAbs) {
  const opts = options(c, env); if (!opts.length) return null;
  let tries = 0, chosen = null, why = null;
  while (tries < 6) {
    const r = rngOf((c.born.seed ^ Math.imul(c.decisions + 1, 2654435761) ^ Math.imul(tries + 1, 40503) ^ Math.imul(dayNow() + 1, 97)) >>> 0);
    const scored = opts.map((o) => ({ o, s: scoreOption(c, o, env, r) })).sort((a, b) => b.s - a.s);
    // softmax pick among the best few: strong drives usually win, but a person is not a maximiser
    const top = scored.slice(0, Math.min(4, scored.length)), T = 0.12 + (1 - c.v.duty) * 0.08;
    const ex = top.map((x) => Math.exp((x.s - top[0].s) / T)), sum = ex.reduce((a, b) => a + b, 0);
    let pick = r() * sum, idx = 0; for (; idx < ex.length - 1; idx++) { pick -= ex[idx]; if (pick <= 0) break; }
    const cand = top[idx];
    const verdict = judgeChoice(c, cand.o, cand.s, top);
    if (verdict.ok) { chosen = cand; why = scored.slice(0, 3).map((x) => x.o.drive + ' ' + r2(d0(c, x.o.drive))).join(', '); break; }
    tries++; c.reevals++; R.stats.reevaluations++;
    // re-evaluate: the drive that was ignored gets heard, and habituation bites harder next time
    c.d[verdict.drive || cand.o.drive] = clamp(c.d[verdict.drive || cand.o.drive] + 0.1, 0, 1);
  }
  if (!chosen) { const r = rngOf(c.born.seed + c.decisions); const alt = opts.filter((o) => o.act !== c.hist[c.hist.length - 1]?.[1]); const o = (alt.length ? alt : opts)[Math.floor(r() * (alt.length ? alt.length : opts.length))]; chosen = { o, s: 0 }; }
  const o = chosen.o;
  c.decisions++; R.stats.decisions++;
  c.intent = { act: o.act, drive: o.drive, who: o.who || null, place: o.place || null, score: r2(chosen.s), why, day: dayNow(), min: Math.round(minuteNow()), reevals: tries, doing: (DOING[o.act] || (() => o.act))(c, env, o) };
  c.hist.push([dayNow(), o.act, Math.round(minuteNow())]); if (c.hist.length > HIST_MAX) c.hist.shift();
  c.lastDecision = minuteAbs;
  // acting on a drive satisfies it, and changes them a little
  const sat = { work: 0.45, advance: 0.4, eat: 0.7, rest: 0.6, seek_company: 0.55, explore: 0.6, reflect: 0.5, serve: 0.4, study: 0.45, visit: 0.5, tend_home: 0.4, pray: 0.45 };
  c.d[o.drive] = clamp(c.d[o.drive] * (1 - (sat[o.act] ?? 0.4)), 0, 1);
  if (o.act === 'work' || o.act === 'advance') c.d.rest = clamp(c.d.rest + 0.08, 0, 1);
  if (o.act === 'serve' && o.who) bondWith(c, o.who, 0.04 * (0.5 + c.v.empathy), 'lent a hand');
  if ((o.act === 'seek_company' || o.act === 'visit') && o.who) bondWith(c, o.who, 0.03, 'sought out');
  if (o.act === 'reflect' || o.act === 'pray') { c.d.conscience = clamp(c.d.conscience - 0.15, 0, 1); remember(c, 'moral', 'Took stock of ' + (c.grade.score < 0.55 ? 'falling short of' : 'how things stand with') + ' my own standards.', { val: c.grade.score - 0.6 }); }
  if (o.act === 'explore' || o.act === 'study') remember(c, 'learn', (o.act === 'study' ? 'Spent time reading.' : 'Went and looked around.') , { val: 0.1 });
  if (c.decisions % 3 === 0) evaluateSelfGrade(c);
  return c.intent;
}
const d0 = (c, k) => c.d[k] ?? 0;

// is this choice really theirs? A choice fails when it is a default (idle, nothing), when it repeats the same act
// over and over regardless of state, or when it ignores every drive they have.
function judgeChoice(c, o, s, top) {
  if (!o || !o.act || /^(idle|default|none|stand|wait)$/i.test(o.act)) return { ok: false, drive: 'curiosity' };
  const last = c.hist.slice(-5);
  if (last.length >= 5 && last.every((x) => x[1] === o.act)) {
    const strongest = DRIVES.reduce((a, b) => (c.d[a] * c.w[a] >= c.d[b] * c.w[b] ? a : b));
    if (strongest !== o.drive) return { ok: false, drive: strongest };
  }
  if (top.length > 1 && s < top[0].s - 0.9) return { ok: false };
  return { ok: true };
}

// ------------------------------------------------------------------ movement: their choice moves their feet
// Only when nothing in the game has hold of them (a scene, a summons, a conversation, a vote). The world's own
// goal stays the fallback: if their choice has nowhere real to go, the world's goal stands.
function protectedNow(n, g) {
  if (!n || n.script || n.held || n.deleg || n.talkPlayer > 0 || n.keepDoing && n.script) return true;
  if (g && (g.watch || g === n.voteGoal)) return true;
  if (R.G?.proceeding) return true;
  return false;
}
function goalForIntent(c, n, env) {
  const it = c.intent; if (!it) return null;
  const J = n.job;
  const spot = (g, key) => g && Number.isFinite(g.x) ? { ...g, type: g.type === 'seat' ? 'spot' : (g.type || 'spot'), key: 'js:' + it.act + ':' + key } : null;
  switch (it.act) {
    case 'work': return J?.g?.work && env.atWork ? spot(J.g.work, 'work') : null;
    case 'advance': if (J?.errands?.length) { const e = J.errands[c.decisions % J.errands.length]; return e?.g ? { ...e.g, key: 'js:advance:' + c.decisions } : null; } return null;
    case 'eat': return J?.g?.lunch ? spot(J.g.lunch, 'lunch') : null;
    case 'rest': if (env.h >= 22 || env.h < 5.5) return J?.g?.bed ? { ...J.g.bed, key: 'js:rest:bed' } : null; return J?.g?.home ? spot(J.g.home, 'home') : null;
    case 'tend_home': return J?.g?.home ? spot(J.g.home, 'home') : null;
    case 'seek_company': case 'visit': {
      const who = it.who && R.byName.get(String(it.who).toLowerCase())?.npc;
      if (who && who !== n && who.state !== 'gone' && who.pos) return { type: 'spot', key: 'js:' + it.act + ':' + who.__jsId + ':' + Math.round(who.pos.x) + ':' + Math.round(who.pos.z), x: who.pos.x + 0.9, y: who.pos.y, z: who.pos.z + 0.4, yaw: Math.atan2(who.pos.x - n.pos.x, who.pos.z - n.pos.z) };
      return J?.g?.eve ? spot(J.g.eve, 'eve') : null;
    }
    case 'serve': {
      const who = it.who && R.byName.get(String(it.who).toLowerCase())?.npc;
      if (who && who !== n && who.state !== 'gone' && who.pos) return { type: 'spot', key: 'js:serve:' + who.__jsId, x: who.pos.x - 0.9, y: who.pos.y, z: who.pos.z + 0.3 };
      return null;
    }
    case 'explore': {
      const cast = R.cast; if (!cast?.wanderSets) return null;
      const set = cast.wanderSets[n.wset] || cast.wanderSets[n.inside ? 'in' : 'out'] || cast.wanderSets.in; if (!set?.length) return null;
      const r = rngOf(c.born.seed + c.decisions * 31), id = set[Math.floor(r() * set.length)], nd = cast.B?.nodes?.get(id); if (!nd) return null;
      return { type: 'wander', key: 'js:explore:' + id + ':' + c.decisions, x: nd.x + (r() - 0.5) * 2.2, y: nd.y, z: nd.z + (r() - 0.5) * 2.2, yaw: r() * 6.28 };
    }
    case 'reflect': case 'pray': return J?.step ? spot(J.step, 'step') : null;
    case 'study': return null;
    case 'read_inscription': {
      const statue = (R.G?.firstConsulStatues || []).find((s) => s.key === it.place);
      return statue ? monumentGoal(statue, n) : null;
    }
  }
  return null;
}
function wrapGoalFor(cast) {
  if (!cast || cast.__jsWrapped || typeof cast.goalFor !== "function") return;
  const orig = cast.goalFor.bind(cast);
  cast.__jsOrigGoalFor = orig;
  cast.goalFor = (n, m) => {
    const g = orig(n, m);
    try {
      const c = n && n.__jsId ? R.people.get(n.__jsId) : null;
      if (!c || !c.intent || protectedNow(n, g)) return g;
      const env = { h: (((m ?? minuteNow()) % 1440) + 1440) % 1440 / 60, near: [], atWork: !!(n.job && (((m ?? minuteNow()) % 1440) / 60) >= n.job.start && (((m ?? minuteNow()) % 1440) / 60) < n.job.end), wet: !!cast.wet };
      // asleep at home in the small hours is the world's own bed; otherwise their choice leads
      const mine = goalForIntent(c, n, env);
      n.doing = c.intent.doing;
      if (mine) { R.stats.overrides++; return mine; }
    } catch (e) { /* the world's own goal stands */ }
    return g;
  };
  cast.__jsWrapped = true;
}

// ------------------------------------------------------------------ the tick: everyone lives their own life
function minuteAbs() { return dayNow() * 1440 + minuteNow(); }

export function tickJupiterSentience(dtMin = 10) {
  if (!R.G || !career()) return null;
  store(); indexCast();
  R.tickN++;
  const now = minuteAbs(), dtH = Math.max(0.05, dtMin / 60);
  for (const c of R.people.values()) {
    const env = surroundings(c);
    driftDrives(c, env, dtH);
    observeMonument(c);
    // each decides on their own rhythm: restless people sooner, tired people later, and sooner when a drive is pressing
    const press = Math.max(...DRIVES.map((k) => c.d[k]));
    const gap = (35 + (1 - press) * 70) / c.born.tempo;
    if (c.sinceLoad != null) { c.lastDecision = now - c.sinceLoad; c.sinceLoad = null; }
    else if (c.lastDecision < -1e8) c.lastDecision = now - (c.born.seed % 60);   // each starts deciding on their own beat
    if (now - c.lastDecision >= gap || !c.intent) decide(c, env, now);
  }
  const d = dayNow();
  if (R.lastDay == null) R.lastDay = d;
  if (d !== R.lastDay) { R.lastDay = d; dayTurns(); }
  syncChildren();
  persist();
  return R.people.size;
}

// ------------------------------------------------------------------ generational continuity
function parentsOf(k) { return (k?.parents || k?.family?.parents || []).filter(Boolean).map(String); }
function registerOf() { const N = R.G?.seed?.npcs; return Array.isArray(N) ? N.filter(Boolean) : []; }
function parentConsciences(names) {
  const out = [];
  for (let nm of names) {
    if (R.people.has('c:' + nm)) { out.push(R.people.get('c:' + nm)); continue; }
    const rc = registerOf().find((x) => String(x.id) === String(nm)); if (rc?.name) nm = rc.name; const e = R.byName.get(nm.toLowerCase()); const c = e ? R.people.get(e.id) : R.people.get('nm:' + nm.toLowerCase()); if (c) out.push(c); else { const b = innate('nm:' + nm.toLowerCase(), null, (R.G?.seed?.people || []).find((p) => p.name === nm) || null); out.push({ v: b.v, name: nm, innateOnly: true }); } }
  return out;
}
function householdOf(k) { const hh = k?.hh != null ? R.G?.seed?.town?.hh?.[k.hh] : null; return hh || null; }

// a child's developing conscience: drawn from their parents, coloured by their home and schooling, and their own
export function inheritChildConscience(child, parents = null, opt = {}) {
  if (!R.G || !child) return null;
  const S = store();
  const name = typeof child === 'string' ? child : child.name; if (!name) return null;
  const key = name.trim().toLowerCase();
  const pnames = parents ? parents.map(nameOf).filter(Boolean) : parentsOf(child);
  const ps = parentConsciences(pnames);
  const r = rngOf('js:child:' + key);
  const v = {};
  for (const k of VALUES) {
    const pm = ps.length ? ps.reduce((s, p) => s + (p.v?.[k] ?? 0.5), 0) / ps.length : 0.5;
    v[k] = clamp(pm * 0.55 + (0.35 + r() * 0.3) * 0.45, 0.05, 0.98);   // family likeness, and a self of their own
  }
  const hh = typeof child === 'object' ? householdOf(child) : null;
  if (hh?.need) v.empathy = clamp(v.empathy + 0.04, 0.05, 0.98);          // a house that has waited on something knows want
  // schooling, including the Academy's life and callings where the child went through it
  const school = opt.school || schoolingOf(name);
  if (school) { if (school.duty) v.duty = clamp(v.duty + 0.06, 0.05, 0.98); if (school.courage) v.courage = clamp(v.courage + 0.05, 0.05, 0.98); if (/chaplain|faith|rite/i.test(school.calling || '')) v.faith = clamp(v.faith + 0.06, 0.05, 0.98); }
  const rec = { v: VALUES.map((k) => q(v[k])), parents: pnames.slice(0, 2), age: typeof child === 'object' ? child.age ?? null : null, school: school ? cut(school.calling || school.name || 'schooled', 40) : null };
  S.kids[key] = rec;
  return { name, values: v, parents: rec.parents, school: rec.school };
}
function schoolingOf(name) {
  try {
    const A = career()?.academy; if (!A) return null;
    const g = (A.gen || []).find((x) => x.name === name); if (g) return { name: 'Academy', calling: g.mos || g.calling || g.track || 'Academy', duty: true, courage: true };
  } catch (e) { }
  return null;
}

// children on the town's books carry a developing conscience; grown children bring it into adulthood
function carryUpbringing(c, g, key) {
  const S = store(), nk = String(g.name || '').trim().toLowerCase(), kid = S.kids[key] || S.kids[nk] || null;
  const up = kid ? Object.fromEntries(VALUES.map((k, i) => [k, uq(kid.v[i])])) : inheritChildConscience({ ...g, name: g.name, parents: parentsOf(g) }).values;
  for (const k of VALUES) c.v[k] = clamp(c.v[k] * 0.35 + up[k] * 0.65, 0.03, 0.99);
  c.upbringing = { parents: (kid?.parents || parentsOf(g)).slice(0, 2), school: kid?.school || null };
  remember(c, 'life', 'Came of age' + (g.trade || g.job?.trade ? ' and took work ' + (g.trade || g.job.trade) : '') + '.', { val: 0.3 });
  if (kid) { delete S.kids[key]; delete S.kids[nk]; }
  if (!c.intent) decide(c, surroundings(c), minuteAbs());
}
function syncChildren() {
  const F = career()?.folk; if (!F) return;
  const S = store();
  for (const k of F.kids || []) { const key = String(k.name || '').trim().toLowerCase(); if (key && !S.kids[key]) inheritChildConscience(k); else if (key && S.kids[key]) S.kids[key].age = k.age ?? S.kids[key].age; }
  const grown = F.grown || [];
  if (grown.length !== R.lastGrown) {
    R.lastGrown = grown.length;
    for (const g of grown) {
      const key = String(g.name || '').trim().toLowerCase(); if (!key) continue;
      const id = 'nm:' + key;
      let c = R.people.get(id) || [...R.people.values()].find((x) => x.name.toLowerCase() === key);
      if (c && c.upbringing) continue;
      const kid = S.kids[key] || null;
      if (!c) { c = restoreOne(id, null, null) || fresh(id, null, null); c.name = g.name; R.people.set(id, c); }
      carryUpbringing(c, g, key);
      c.age = g.age ?? 18;
    }
  }
}

function dayTurns() {
  for (const c of R.people.values()) {
    evaluateSelfGrade(c);
    // bonds cool slowly when not renewed; memories lose their sting
    for (const b of Object.values(c.bonds)) b.t *= 0.985;
    for (const m of c.mem) if (m.e) m.e = r2(m.e * 0.97);
  }
  // the day's news is witnessed by people, each in their own way
  try {
    const wire = (career()?.wire || []).filter((w) => (w.d ?? w.day) === dayNow() - 1).slice(0, 3);
    if (wire.length) for (const c of R.people.values()) { const w = wire[(c.born.seed + dayNow()) % wire.length]; if (c.d.curiosity > 0.4) remember(c, 'witness', 'Heard: ' + (w.t || w.text || ''), { val: 0 }); }
  } catch (e) { }
}

// ------------------------------------------------------------------ conversation memory and the speech bridge
export function recordUtterance(npc, text, topic = null, listener = null) {
  const c = ensureCitizenSentience(npc); if (!c || !text) return null;
  c.said.unshift(cut(text, 160)); if (c.said.length > SAID_MAX) c.said.length = SAID_MAX;
  remember(c, 'said', text, { who: nameOf(listener), topic });
  return c;
}
export function recordConversation(a, b, text, topic = null) {
  const ca = ensureCitizenSentience(a); if (!ca) return null;
  remember(ca, 'talk', text, { who: nameOf(b), topic });
  const cb = b ? ensureCitizenSentience(b) : null; if (cb) remember(cb, 'talk', text, { who: nameOf(a), topic });
  return ca;
}
// hearing someone: how it lands depends on their trust in the speaker, their mood and their values
export function reflectOnExchange(npc, speaker, text, topic = null) {
  const c = ensureCitizenSentience(npc); if (!c) return null;
  const t = String(text || ''), sp = nameOf(speaker);
  const warm = /\b(thank|thanks|please|friend|glad|good to see|proud|well done|sorry|help)\b/i.test(t), cold = /\b(liar|fool|idiot|shut up|stupid|traitor|useless|coward)\b/i.test(t);
  const trust = sp && c.bonds[sp] ? c.bonds[sp].t : 0;
  const val = clamp((warm ? 0.3 : 0) - (cold ? 0.45 : 0) + trust * 0.1, -1, 1);
  shiftMood(c, val * 0.6);
  if (sp) bondWith(c, sp, cold ? -0.12 * (0.5 + c.v.courage * 0.5) : warm ? 0.06 * (0.5 + c.v.empathy) : 0.01, cut(t, 50));
  if (cold) c.d.belonging = clamp(c.d.belonging + 0.05, 0, 1);
  remember(c, 'talk', (sp ? sp + ': ' : '') + t, { who: sp, val, topic });
  return { valence: r2(val), trust: r2(sp && c.bonds[sp] ? c.bonds[sp].t : 0) };
}

const moodWord = (m) => m.v > 0.45 ? 'glad' : m.v > 0.15 ? 'in good spirits' : m.v < -0.45 ? 'low and sore' : m.v < -0.15 ? 'troubled' : 'even';
const gradeWord = (g) => g >= 0.75 ? 'living up to their own standards' : g >= 0.55 ? 'mostly keeping to their own standards' : g >= 0.4 ? 'uneasy about falling short of their own standards' : 'hard on themselves for falling short';

export function getConscienceSummary(x) {
  const c = ensureCitizenSentience(x); if (!c) return null;
  const top = VALUES.slice().sort((a, b) => c.v[b] - c.v[a]).slice(0, 3);
  const drive = DRIVES.slice().sort((a, b) => c.d[b] * c.w[b] - c.d[a] * c.w[a])[0];
  return { id: c.id, name: c.name, values: Object.fromEntries(VALUES.map((k) => [k, r2(c.v[k])])), strongestValues: top, drives: Object.fromEntries(DRIVES.map((k) => [k, r2(c.d[k])])), pressingDrive: drive, mood: { valence: r2(c.mood.v), arousal: r2(c.mood.a), word: moodWord(c.mood) }, selfGrade: { ...c.grade, word: gradeWord(c.grade.score) }, intent: c.intent ? { ...c.intent } : null, memories: c.mem.length, bonds: Object.keys(c.bonds).length, upbringing: c.upbringing };
}

// everything a generative speaker (JAP-88's lexicon composer or a live model such as Ollama) needs so the words come
// out of this person's actual inner life. Facts, not lines.
export function getSpeechContext(npc, listener = null, topic = null) {
  const c = ensureCitizenSentience(npc); if (!c) return null;
  const n = c.npc, p = n?.p || c.reg || personOf(npc), s = career() || {};
  const ln = nameOf(listener), bond = ln ? c.bonds[ln] : null;
  const work = R.G ? standingOf(R.G, c.name) : null;
  const academicRecords = s.realSchools?.st;
  const hasAcademicRecord = academicRecords && Object.values(academicRecords).some((r) => Array.isArray(r) && r[7] === c.name);
  const education = hasAcademicRecord ? R.G?.realSchools?.transcript?.(c.name) || null : null;
  const observedAttendance = R.G?.realSchools?.attendance?.(c.name) || null;
  const tp = topic ? String(topic).toLowerCase() : null;
  const mem = c.mem.filter((m) => !tp || (m.tp && m.tp.toLowerCase().includes(tp)) || m.t.toLowerCase().includes(tp) || (ln && m.w === ln));
  const memories = (mem.length >= 2 ? mem : c.mem).slice(0, 6).map((m) => ({ day: m.d, kind: m.k, text: m.t, who: m.w || null, feeling: m.e ?? 0 }));
  const bonds = Object.entries(c.bonds).sort((a, b) => Math.abs(b[1].t) - Math.abs(a[1].t)).slice(0, 5).map(([nm, b]) => ({ name: nm, trust: r2(b.t), encounters: b.n }));
  let mindInner = null; try { const M = R.G?.minds; if (M && p?.id != null) mindInner = s.minds?.[p.id]?.brain?.inner || null; } catch (e) { }
  const pressing = DRIVES.slice().sort((a, b) => c.d[b] * c.w[b] - c.d[a] * c.w[a]).slice(0, 2);
  const env = surroundings(c);
  const monument = n?.pos ? nearestFirstConsul(n, 18) : null;
  return {
    source: 'jupiter-sentience', id: c.id, name: c.name,
    identity: { calling: callingFor(n, p) || null, employer: n?.job?.place || null, owner: !!n?.job?.owner, home: homeFor(n, p) || null, party: n?.party || p?.party || null, state: p?.state || null, age: c.age ?? null, upbringing: c.upbringing },
    values: Object.fromEntries(VALUES.map((k) => [k, r2(c.v[k])])),
    drives: Object.fromEntries(DRIVES.map((k) => [k, r2(c.d[k])])), pressingDrives: pressing,
    intent: c.intent ? { act: c.intent.act, drive: c.intent.drive, toward: c.intent.who, doing: c.intent.doing } : null,
    mood: { valence: r2(c.mood.v), arousal: r2(c.mood.a), word: moodWord(c.mood) },
    selfGrade: { score: c.grade.score, trend: c.grade.trend, calling: c.grade.calling, moral: c.grade.moral, word: gradeWord(c.grade.score) },
    workStanding: work ? { approval: work.approval, tier: work.tier, trend: work.trend, employer: work.employer } : null,
    education: education ? { institution: education.institution, program: education.program, degree: education.degree, standing: education.standing, gpa: education.gpa, graduated: education.graduated, recentGrades: education.courses.slice(-4).map((x) => ({ course: x.code, grade: x.letter })), observedAttendance: observedAttendance?.days?.slice(-3) || [] } : null,
    monument: monument ? { founder: monument.statue.who?.name || 'the founder', location: monument.statue.spot.where, honors: 'Seven-Star Admiral; Commander-in-Chief', perspective: statueRole(c), atInscription: monument.distance <= 5.5 } : null,
    conscienceTension: r2(c.d.conscience),
    memories, bonds, listener: ln ? { name: ln, trust: bond ? r2(bond.t) : 0, met: bond ? bond.n : 0 } : null,
    recentOwnWords: c.said.slice(0, 3), innerThought: mindInner,
    nearby: env.near.map(nameOf).filter(Boolean).slice(0, 4),
    world: { day: s.day ?? null, hour: r2(env.h), bill: s.bill?.title || null, approval: s.approval ?? null, weather: R.cast?.wet ? 'wet' : 'fair' },
    topic: topic || null,
  };
}
// a compact plain-text rendering of the same context, for a live model's system prompt
export function speechPrompt(npc, listener = null, topic = null) {
  const x = getSpeechContext(npc, listener, topic); if (!x) return '';
  const L = [];
  L.push('You are ' + x.name + (x.identity.calling ? ', ' + x.identity.calling : '') + (x.identity.home ? ', living in ' + x.identity.home : '') + '.');
  L.push('Your strongest values: ' + VALUES.slice().sort((a, b) => x.values[b] - x.values[a]).slice(0, 3).join(', ') + '.');
  L.push('Right now you most feel: ' + x.pressingDrives.join(' and ') + '. You are ' + x.mood.word + '. You judge yourself ' + x.selfGrade.word + ' (' + Math.round(x.selfGrade.score * 100) + '/100).');
  if (x.intent) L.push('You chose to be ' + x.intent.doing + '.');
  if (x.listener) L.push('You are speaking with ' + x.listener.name + ' (trust ' + x.listener.trust + ').');
  if (x.memories.length) L.push('You remember: ' + x.memories.map((m) => m.text).join(' | '));
  if (x.bonds.length) L.push('People in your life: ' + x.bonds.map((b) => b.name + ' (' + b.trust + ')').join(', ') + '.');
  if (x.workStanding) L.push(`Your work at ${x.workStanding.employer} is rated ${Math.round(x.workStanding.approval)}/100 (${x.workStanding.tier}).`);
  if (x.education) L.push(`Your academic record at ${x.education.institution}: ${x.education.standing}${x.education.graduated ? ', graduated' : ''}.`);
  if (x.education?.observedAttendance?.length) L.push('Your recent physical school attendance observations: ' + x.education.observedAttendance.map((d) => `day ${d.day}: ${d.status}, ${d.presentMinutes}/${d.sampledMinutes} observed minutes`).join('; ') + '.');
  if (x.monument) {
    L.push(`You are near the First Consul monument to ${x.monument.founder} at ${x.monument.location}. Its inscription names the Seven-Star Admiral and Commander-in-Chief honours.`);
    const perspective = {
      cadet: "As a cadet, reflect on the founder's legacy and the duty of the service.",
      officer: "As an officer, acknowledge the founder's command and service.",
      historian: "As a historian, discuss the institution's founding with care for its history.",
      critic: "As a critic, you may question the monument's symbolism.",
      visitor: "You stopped to read the inscription.",
    }[x.monument.perspective];
    if (perspective) L.push(perspective);
  }
  if (topic) L.push('The subject is ' + topic + '.');
  L.push('Speak in your own words, from this, as yourself.');
  return L.join('\n');
}

// ------------------------------------------------------------------ the Organic Emergence Grader
// Grades whether people are living their own lives or falling back on defaults. Fails any person whose choices are
// missing, idle/default, locked in one repeated act, or disconnected from their drives, and any population whose
// choices are uniform or periodic like a schedule.
const DEFAULT_ACTS = /^(idle|default|none|stand|wait|wander_default|staged)$/i;
export function gradeOrganicEmergence(opt = {}) {
  const people = [...R.people.values()].filter((c) => !c.child);
  const fails = [];
  const perPerson = [];
  for (const c of people) {
    const why = [];
    if (!c.intent || !c.intent.act) why.push('no self-chosen intent');
    else if (DEFAULT_ACTS.test(c.intent.act)) why.push('default/idle intent: ' + c.intent.act);
    const h = c.hist.map((x) => x[1]);
    if (h.length >= 6 && new Set(h.slice(-6)).size === 1) why.push('same act six times running');
    if (h.length >= 8) { // periodic loop: A B A B A B ... or A B C A B C ...
      for (const p of [2, 3]) { let per = true; for (let i = h.length - 2 * p; i < h.length - p; i++) if (h[i] !== h[i + p]) { per = false; break; } const tail = h.slice(-2 * p); if (per && new Set(tail).size > 1 && h.length >= 2 * p + 2) { let per2 = true; for (let i = 0; i < h.length - p; i++) if (h[i] !== h[i + p]) { per2 = false; break; } if (per2) { why.push('periodic loop of ' + p); break; } } }
    }
    if (DRIVES.some((k) => !Number.isFinite(c.d[k]))) why.push('drives missing');
    perPerson.push({ name: c.name, ok: !why.length, why, act: c.intent?.act || null });
    if (why.length) fails.push({ name: c.name, why });
  }
  const acts = people.map((c) => c.intent?.act).filter(Boolean);
  const distinct = new Set(acts).size;
  const counts = {}; for (const a of acts) counts[a] = (counts[a] || 0) + 1;
  const topShare = acts.length ? Math.max(...Object.values(counts)) / acts.length : 0;
  const popWhy = [];
  if (people.length >= 8 && distinct < 3) popWhy.push('fewer than 3 distinct choices across the population');
  const sig = acts.slice().sort().join(',') + '|' + people.map((c) => c.intent?.act).join(',');
  if (people.length >= 8 && topShare > 0.7) {
    R.uniform = R.uniform && R.uniform.top === Math.max(...Object.values(counts)) ? R.uniform : { since: R.tickN, top: null };
    if (R.uniform.since == null) R.uniform.since = R.tickN;
    // one act shared by most is fine for a while (everyone asleep at night is their own rest), but not if it never breaks up
    if (R.tickN - R.uniform.since > 90) popWhy.push('one choice has held more than 70% of people for too long');
  } else R.uniform = null;
  const frozen = people.filter((c) => c.decisions >= 6 && new Set(c.hist.map((x) => x[1])).size <= 1).length;
  if (people.length >= 8 && frozen > people.length * 0.25) popWhy.push(frozen + ' people never change what they choose');
  void sig;
  const passed = people.length > 0 && !fails.length && !popWhy.length;
  return { passed, people: people.length, failing: fails.length, distinctActs: distinct, topShare: r2(topShare), actCounts: counts, populationIssues: popWhy, failures: fails.slice(0, opt.maxFailures ?? 20), decisions: R.stats.decisions, reevaluations: R.stats.reevaluations, movementByOwnChoice: R.stats.overrides, liveModel: !!R.G?.livetalk?.online };
}

// ------------------------------------------------------------------ compact save / restore
function packOne(c) {
  const o = {};
  const dv = VALUES.map((k) => q(c.v[k]) - q(c.born.v[k])); if (dv.some((x) => x !== 0)) o.v = dv;
  o.d = DRIVES.map((k) => q(c.d[k]));
  o.m = [qs(c.mood.v), q(c.mood.a)];
  o.g = [q(c.grade.score), qs(c.grade.trend), q(c.grade.calling), q(c.grade.moral)];
  if (c.mem.length) o.e = c.mem.map((m) => [m.d, m.k, m.t, m.w || 0, m.e != null ? qs(m.e) : 0, m.tp || 0]);
  const bk = Object.entries(c.bonds); if (bk.length) o.b = bk.map(([nm, b]) => [nm, qs(b.t), b.n]);
  if (c.hist.length) o.h = c.hist.map((x) => x[1]);
  if (c.intent) o.i = [c.intent.act, c.intent.drive, c.intent.who || 0, c.intent.doing || 0, c.intent.place || 0];
  if (c.said.length) o.s = c.said.slice(0, 3);
  if (c.upbringing) o.u = [c.upbringing.parents || [], c.upbringing.school || 0];
  if (c.age != null) o.a = c.age;
  o.n = c.decisions;
  o.ld = Math.round(minuteAbs() - c.lastDecision);   // minutes since they last decided, so a reload keeps their own rhythm
  return o;
}
function unpackOne(id, o, npc, p) {
  const c = fresh(id, npc, p);
  if (Array.isArray(o.v)) VALUES.forEach((k, i) => { c.v[k] = uq(q(c.born.v[k]) + (+o.v[i] || 0)); });
  if (Array.isArray(o.d)) DRIVES.forEach((k, i) => { c.d[k] = uq(o.d[i]); });
  if (Array.isArray(o.m)) { c.mood.v = clamp((+o.m[0] || 0) / 100, -1, 1); c.mood.a = uq(o.m[1]); }
  if (Array.isArray(o.g)) { c.grade = { score: uq(o.g[0]), trend: clamp((+o.g[1] || 0) / 100, -1, 1), calling: uq(o.g[2]), moral: uq(o.g[3]) }; }
  if (Array.isArray(o.e)) c.mem = o.e.slice(0, MEM_MAX).map((m) => { const e = { d: m[0], k: m[1], t: m[2] }; if (m[3]) e.w = m[3]; if (m[4]) e.e = m[4] / 100; if (m[5]) e.tp = m[5]; return e; });
  if (Array.isArray(o.b)) for (const [nm, t, n] of o.b.slice(0, BOND_MAX)) c.bonds[nm] = { t: clamp((+t || 0) / 100, -1, 1), n: n || 1 };
  if (Array.isArray(o.h)) c.hist = o.h.slice(-HIST_MAX).map((a) => [0, a, 0]);
  if (Array.isArray(o.i)) c.intent = { act: o.i[0], drive: o.i[1], who: o.i[2] || null, doing: o.i[3] || o.i[0], place: o.i[4] || null };
  if (Array.isArray(o.s)) c.said = o.s.slice(0, SAID_MAX);
  if (Array.isArray(o.u)) c.upbringing = { parents: o.u[0] || [], school: o.u[1] || null };
  if (o.a != null) c.age = o.a;
  c.decisions = o.n || 0;
  if (o.ld != null) c.sinceLoad = +o.ld || 0;
  return c;
}
let pendingRestore = null;
function restoreOne(id, npc, p) {
  const S = R.S || career()?.jupiterSentience; const src = pendingRestore || S;
  const o = src?.c?.[id]; if (!o) return null;
  try { return unpackOne(id, o, npc, p); } catch (e) { return null; }
}

export function serializeJupiterSentience() {
  const c = {};
  for (const [id, p] of R.people) c[id] = packOne(p);
  const S = R.S || {};
  return { v: VERSION, c, kids: S.kids || {} };
}
function persist() { const s = career(); if (!s) return; const out = serializeJupiterSentience(); s.jupiterSentience = out; R.S = out; try { CitizenMind.persistCitizenMinds(R.G); } catch (e) { /* */ } }

export function restoreJupiterSentience(data = null) {
  const s = career(); if (!s) return 0;
  const src = data || s.jupiterSentience;
  // graceful migration: an older save has no sentience at all, or an unknown version; everyone is born from who they are
  if (!src || typeof src !== 'object' || src.v !== VERSION || typeof src.c !== 'object') { s.jupiterSentience = { v: VERSION, c: {}, kids: {}, migrated: src ? 1 : 0 }; R.S = s.jupiterSentience; pendingRestore = null; return 0; }
  pendingRestore = src; R.S = src;
  let n = 0;
  for (const [id, c] of R.people) { const o = src.c[id]; if (o) { const npc = c.npc; const re = unpackOne(id, o, npc, npc?.p); re.npc = npc; R.people.set(id, re); n++; } }
  for (const [id, o] of Object.entries(src.c)) { if (R.people.has(id)) continue; if (id.startsWith('nm:')) { const re = unpackOne(id, o, null, null); R.people.set(id, re); n++; } }
  pendingRestore = null;
  return n;
}

// ------------------------------------------------------------------ lifecycle
export function initJupiterSentience(G, opt = {}) {
  if (!G) return null;
  const sameCareer = R.G === G && R.careerRef === G.career?.s;
  if (sameCareer && R.cast === G.cast && (R.timer || opt.intervalMs === 0)) return api;
  const keepTimer = R.timer, keepOffs = R.offs;
  R.timer = null; R.offs = [];   // a reload keeps the one heartbeat and the one set of listeners
  stopJupiterSentience(); R.timer = keepTimer; R.offs = keepOffs;
  R.careerRef = G.career?.s || null;
  R.G = G; R.cast = G.cast || null; R.people = new Map(); R.byName = new Map(); R.stats = { decisions: 0, reevaluations: 0, overrides: 0 }; R.lastDay = null; R.lastGrown = 0;
  store();
  CitizenMind.preloadAdapters().catch(() => {});
  restoreJupiterSentience();
  try { CitizenMind.restoreCitizenMinds(G); } catch (e) { /* */ }
  indexCast();
  if (R.cast) wrapGoalFor(R.cast);
  syncChildren();
  tickJupiterSentience(10);
  const bus = opt.bus;
  if (bus?.on) {
    R.offs.push(bus.on('newday', () => { try { tickJupiterSentience(60); } catch (e) { console.warn('jupiter sentience day', e); } }));
    R.offs.push(bus.on('bark', (b) => { try { if (b?.npc && b.text && b.why !== 'you' && b.npc.__jsId) recordUtterance(b.npc, b.text, null, null); } catch (e) { } }));
    R.offs.push(bus.on('military:decoration-earned', recognizeMilitaryDecoration));
  }
  const every = opt.intervalMs ?? 4000;
  if (typeof setInterval === 'function' && every > 0) R.timer = setInterval(() => { if (R.G?.running === false) return; try { if (R.G?.cast && R.G.cast !== R.cast) { R.cast = R.G.cast; wrapGoalFor(R.cast); } tickJupiterSentience(Math.max(1, (R.G?.clock?.speed ?? 1) * 4)); } catch (e) { console.warn('jupiter sentience', e); } }, every);
  G.jupiterSentience = api;
  if (typeof window !== 'undefined') { window.__onu = window.__onu || G; window.__onu.jupiterSentience = api; }
  return api;
}
export function stopJupiterSentience() { if (R.timer) clearInterval(R.timer); R.timer = null; for (const off of R.offs) try { off?.(); } catch (e) { } R.offs = []; }

export const api = {
  VERSION, VALUES, DRIVES,
  init: initJupiterSentience, tick: tickJupiterSentience, stop: stopJupiterSentience,
  ensureCitizenSentience, reflectOnEvent, evaluateSelfGrade, getConscienceSummary,
  getSpeechContext, speechPrompt, recordUtterance, recordConversation, reflectOnExchange,
  inheritChildConscience, serializeJupiterSentience, restoreJupiterSentience, gradeOrganicEmergence,
  get size() { return R.people.size; },
  citizen: (x) => { const c = ensureCitizenSentience(x); return c; },
  list: () => [...R.people.values()].map((c) => ({ id: c.id, name: c.name, act: c.intent?.act || null, doing: c.intent?.doing || null, grade: c.grade.score })),
  citizenMind: CitizenMind,
  _R: R,
};
export default api;
