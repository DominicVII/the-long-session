// The Bureau of State Intelligence: the nation's secret service, run from the War Ministry. Every nation keeps one,
// ours included, by the same rules.
//  - Officers are real named citizens of the roster (G.seed.npcs). Each has tradecraft (skill) and nerve, drawn from who
//    they are, and both grow with every day in the field.
//  - Posted to a realm, an officer builds a network there. The network's depth decides how true the reports are: the
//    real forces, treasury and plans of that realm, blurred by how little we know.
//  - Every day in the field an officer is exposed a little, by the realm's internal security against their tradecraft,
//    and faster while an operation runs hot. Exposure that reaches the full measure is arrest: nothing is rolled.
//  - Operations (sabotage, raids, theft of science, funding the opposition, turning an official, bringing an officer
//    home) succeed when tradecraft and network outweigh the target's defences, and their effects are real: readiness
//    lost to sabotage, supply cut in a live war, science gained, order shaken. A blown operation is a diplomatic incident.
//  - Foreign services run networks against us. Counter-intelligence, funded or not, decides how soon they are caught.
import { clamp, hashStr, bus } from '../util.js';
import { geoOf, nameOf } from './geopolitics.js';

const r1 = (x) => Math.round(x * 10) / 10;
const fmt = (n) => '\u0192' + Math.round(n || 0).toLocaleString('en-US');
export const OFFICE = 'Bureau of State Intelligence';
export const OPS = {
  sabotage: { t: 'Sabotage the arms depots', need: 46, days: 3, cost: 900, heat: 0.05, d: 'Their army\u2019s readiness falls while the depots are rebuilt.' },
  raid: { t: 'Special forces raid', need: 56, days: 2, cost: 1500, heat: 0.07, d: 'In a live war their supply on the front is cut; otherwise their depots burn.' },
  steal: { t: 'Steal their science', need: 40, days: 4, cost: 700, heat: 0.035, d: 'Our science gains on theirs, the more so where they lead.' },
  unrest: { t: 'Fund their opposition', need: 36, days: 6, cost: 1200, heat: 0.04, d: 'Their internal order weakens; their own security with it.' },
  turn: { t: 'Turn one of their officials', need: 60, days: 5, cost: 1000, heat: 0.04, d: 'A source inside their government: the network deepens at once.' },
  extract: { t: 'Bring a captured officer home', need: 50, days: 3, cost: 1600, heat: 0.08, d: 'One of ours held by them comes home.' },
};
export const CI = ['None', 'A desk', 'A bureau', 'A full service'];
const CI_COST = [0, 40, 110, 240];   // guilders a day
export const AGENT_RANKS = [
  { title: 'Probationary Agent', xp: 0, successes: 0, realms: 0 },
  { title: 'Field Agent', xp: 80, successes: 1, realms: 1 },
  { title: 'Senior Agent', xp: 240, successes: 3, realms: 1 },
  { title: 'Case Officer', xp: 480, successes: 6, realms: 2 },
  { title: 'Station Chief', xp: 800, successes: 10, realms: 3 },
  { title: 'Deputy Director', xp: 1250, successes: 16, realms: 4 },
];
const OP_RANK = { sabotage: 0, steal: 0, unrest: 1, raid: 2, turn: 2, extract: 3 };
const agentsOf = (I) => I.player ? [...I.agents, I.player] : I.agents;
const agentOf = (I, cid) => I.player?.cid === cid ? I.player : I.agents.find((a) => a.cid === cid);
export const agentRank = (a) => AGENT_RANKS[clamp(Math.floor(Number(a?.rank) || 0), 0, AGENT_RANKS.length - 1)].title;
export function nextAgentRank(a) {
  const next = AGENT_RANKS[clamp(Math.floor(Number(a?.rank) || 0) + 1, 0, AGENT_RANKS.length)];
  return next ? { ...next, remaining: Math.max(0, next.xp - (Number(a?.xp) || 0)) } : null;
}
export function agentOperations(a) {
  return Object.entries(OPS).filter(([key]) => !a?.playerAgent || (a.rank || 0) >= (OP_RANK[key] || 0));
}

export function intelOf(G) {
  const s = G.career.s;
  const I = (s.intel ||= { agents: [], ops: [], net: {}, log: [], ci: 1, foreign: {}, caught: 0, files: {} });
  if (!Array.isArray(I.agents)) I.agents = [];
  if (!Array.isArray(I.ops)) I.ops = [];
  if (!Array.isArray(I.log)) I.log = [];
  if (!Array.isArray(I.briefings)) I.briefings = [];
  I.net ||= {}; I.foreign ||= {}; I.files ||= {};
  I.ci = clamp(Number.isFinite(I.ci) ? Math.round(I.ci) : 1, 0, 3);
  I.caught = Math.max(0, Math.floor(Number(I.caught) || 0));
  return I;
}
const realms = (G) => Object.keys(geoOf(G).n || {}).filter((k) => k !== 'us');
const citizens = (G) => (Array.isArray(G.seed?.npcs) ? G.seed.npcs : []);
const say = (G, I, t, news) => { I.log.unshift({ d: G.career.s.day, t }); if (I.log.length > 60) I.log.length = 60; if (news) { const g = geoOf(G); (g.news ||= []).unshift({ d: G.career.s.day, t, k: 'intel' }); if (g.news.length > 40) g.news.length = 40; } };
// who a citizen is decides their tradecraft and nerve: steady, deterministic, their own
export function traitsOf(c) { const h = hashStr('intel:' + (c.name || c.id || '')); return { skill: 28 + (h % 37) + Math.min(10, ((c.age || 30) - 22) * 0.4), nerve: 30 + ((h >> 8) % 50) }; }

export function candidates(G, n = 6) {
  const I = intelOf(G), taken = new Set(agentsOf(I).map((a) => a.cid));
  return citizens(G).map((c, i) => ({ c, i })).filter(({ c }) => c && c.name && !taken.has(c.id || c.name) && (c.age || 30) >= 21 && (c.age || 30) <= 60 && !/sovereign|consul|senator|governor/i.test(c.role || ''))
    .map(({ c }) => ({ cid: c.id || c.name, name: c.name, role: c.role || 'Citizen', age: c.age || 30, ...traitsOf(c) }))
    .sort((a, b) => b.skill + b.nerve * 0.4 - (a.skill + a.nerve * 0.4)).slice(0, n);
}
const treasury = (G) => G.career.s.money?.treasury || 0;
function pay(G, f) { const s = G.career.s; s.money ||= {}; if ((s.money.treasury || 0) < f) return false; s.money.treasury -= f; return true; }
function remember(G, a, text) {
  if (!Array.isArray(a.history)) a.history = [];
  a.history.unshift({ d: G.career.s.day, t: text });
  if (a.history.length > 24) a.history.length = 24;
}

export function recruit(G, cid) {
  const I = intelOf(G), c = candidates(G, 40).find((x) => x.cid === cid); if (!c) return { ok: false, why: 'That citizen is not available to the Office.' };
  if (!pay(G, 400)) return { ok: false, why: 'The treasury cannot meet the cost of training (' + fmt(400) + ').' };
  const a = { cid: c.cid, name: c.name, skill: r1(c.skill), nerve: r1(c.nerve), state: 'home', realm: null, days: 0, exp: 0, ops: 0, joined: G.career.s.day, history: [] };
  remember(G, a, 'Recruited and trained by the ' + OFFICE + '.');
  I.agents.push(a);
  say(G, I, c.name + ' is taken on by the ' + OFFICE + ' and trained.');
  return { ok: true };
}
export function enlist(G) {
  const I = intelOf(G);
  if (I.player) return { ok: false, why: 'You are already on the Bureau rolls.' };
  const c = G.seed?.you || {}, name = c.name || G.career.s.name || 'You', day = G.career.s.day || 1;
  const t = traitsOf({ ...c, name });
  const a = {
    cid: 'bsi:player:' + (c.id || name), name, skill: r1(t.skill), nerve: r1(t.nerve),
    state: 'home', realm: null, days: 0, exp: 0, ops: 0, joined: day, history: [],
    playerAgent: true, rank: 0, xp: 0, successes: 0, failures: 0, serviceDays: 0, realms: [],
  };
  remember(G, a, 'Entered training as a probationary agent of the Bureau of State Intelligence.');
  I.player = a;
  say(G, I, name + ' enters Bureau training as a probationary agent.');
  return { ok: true };
}
export function post(G, cid, k) {
  const I = intelOf(G), a = agentOf(I, cid); if (!a || a.state === 'captured' || a.state === 'lost') return { ok: false, why: 'That officer cannot be posted.' };
  if (a.playerAgent && a.state === 'posted') return { ok: false, why: 'Recall from the current station before accepting another posting.' };
  if (!geoOf(G).n[k]) return { ok: false, why: 'No such realm.' };
  a.state = 'posted'; a.realm = k; a.days = 0;
  if (a.playerAgent) { a.realms ||= []; if (!a.realms.includes(k)) a.realms.push(k); }
  remember(G, a, 'Posted under cover in ' + nameOf(G, k) + '.'); say(G, I, a.name + ' goes under cover in ' + nameOf(G, k) + '.'); return { ok: true };
}
export function recall(G, cid) { const I = intelOf(G), a = agentOf(I, cid); if (!a || a.state !== 'posted') return { ok: false, why: 'Not in the field.' }; const realm = a.realm; a.state = 'home'; a.exp = Math.max(0, a.exp - 0.3); remember(G, a, 'Recalled from ' + nameOf(G, realm) + '.'); say(G, I, a.name + ' is brought home from ' + nameOf(G, realm) + '.'); a.realm = null; return { ok: true }; }

const security = (G, k) => { const N = geoOf(G).n[k] || {}; return clamp((N.i ?? 50) / 100, 0.1, 1); };
export function launch(G, cid, op, target) {
  const I = intelOf(G), a = agentOf(I, cid), O = OPS[op];
  if (!a || a.state !== 'posted') return { ok: false, why: 'The officer must be in the field, in the realm of the operation.' };
  if (!O) return { ok: false, why: 'No such operation.' };
  if (a.playerAgent && (a.rank || 0) < (OP_RANK[op] || 0)) return { ok: false, why: 'This assignment requires the ' + AGENT_RANKS[OP_RANK[op]].title + ' rank.' };
  if (I.ops.some((o) => o.cid === cid && !o.done)) return { ok: false, why: a.name + ' is already running an operation.' };
  if (op === 'extract' && !agentsOf(I).some((x) => x.state === 'captured' && x.realm === a.realm)) return { ok: false, why: 'None of ours is held in ' + nameOf(G, a.realm) + '.' };
  if (!pay(G, O.cost)) return { ok: false, why: 'The operation needs ' + fmt(O.cost) + ' from the treasury.' };
  I.ops.push({ id: 'op' + G.career.s.day + '-' + I.ops.length, cid, name: a.name, op, k: a.realm, start: G.career.s.day, left: O.days, done: false, target });
  remember(G, a, 'Started: ' + O.t + ' in ' + nameOf(G, a.realm) + '.');
  say(G, I, 'Operation begun in ' + nameOf(G, a.realm) + ': ' + O.t.toLowerCase() + ', run by ' + a.name + '.');
  return { ok: true };
}

// what we know of a realm: the truth, blurred by how shallow our network is
export function report(G, k) {
  const I = intelOf(G), q = clamp(I.net[k] || 0, 0, 100), g = geoOf(G), N = g.n[k]; if (!N) return null;
  const blur = (v, salt) => { const e = (1 - q / 100) * 0.35, h = ((hashStr(k + salt + Math.floor(G.career.s.day / 7)) % 2001) / 1000 - 1); return v * (1 + e * h); };
  let F = null; try { F = G.wargames?.forcesOf?.(k) || null; } catch (e) { F = null; }
  const wars = (g.war || []).filter((w) => w.a === k || w.b === k).map((w) => nameOf(G, w.a === k ? w.b : w.a));
  return { q: Math.round(q), name: nameOf(G, k), men: F ? Math.round(blur(F.men, 'm') / 100) * 100 : null, strength: F ? Math.round(blur(F.strength, 's')) : null, readiness: F ? Math.round(clamp(blur(F.readiness, 'r'), 0, 100)) : null,
    navy: F && Number.isFinite(F.n?.nav) ? Math.max(0, Math.round(blur(F.n.nav, 'nav'))) : null, air: F && Number.isFinite(F.n?.air) ? Math.max(0, Math.round(blur(F.n.air, 'air'))) : null,
    economy: Math.round(clamp(blur(N.e ?? 50, 'e'), 0, 100)), order: Math.round(clamp(blur(N.i ?? 50, 'i'), 0, 100)), science: Math.round(clamp(blur(N.s ?? 45, 'sc'), 0, 100)), wars, sab: Math.round((N.sab || 0) * 100),
    plans: q >= 45 ? planLine(G, k) : 'The network is too thin to learn their intentions.' };
}
function planLine(G, k) {
  const g = geoOf(G), rels = Object.entries(g.rel || {}).filter(([p]) => p.split('|').includes(k)).map(([p, v]) => [p.split('|').find((x) => x !== k), v]).sort((a, b) => a[1] - b[1]);
  const foe = rels[0]; return foe && foe[1] < -25 ? 'Their staff plans against ' + nameOf(G, foe[0]) + ' (relations ' + Math.round(foe[1]) + ').' : 'No war is being prepared; their staff is on the defensive.';
}

// ------------------------------------------------------------------ the day
export function intelDay(G) {
  const I = intelOf(G), g = geoOf(G), day = G.career.s.day;
  if (I.lastDay === day) return;
  // counter-intelligence is paid for every day
  const ciCost = CI_COST[I.ci] || 0; if (ciCost && !pay(G, ciCost)) { I.ci = Math.max(0, I.ci - 1); say(G, I, 'The treasury cannot keep counter-intelligence at its strength; it is cut back.'); }
  // depots rebuild
  for (const k of realms(G)) { const N = g.n[k]; if (N?.sab) { N.sab = r1(N.sab * 0.96 * 100) / 100; if (N.sab < 0.01) N.sab = 0; } }
  for (const a of agentsOf(I)) {
    if (a.playerAgent && a.state === 'captured') {
      a.detainedDays = (a.detainedDays || 0) + 1;
      if (a.detainedDays >= 10) {
        const realm = a.realm;
        a.state = 'home'; a.realm = null; a.exp = 0.25; a.detainedDays = 0;
        remember(G, a, 'Returned home after ten days in custody in ' + nameOf(G, realm) + '.');
        addRel(g, 'us', realm, -3);
        say(G, I, a.name + ' returns home after ten days in custody in ' + nameOf(G, realm) + '.', true);
      }
      continue;
    }
    if (a.state !== 'posted') continue;
    a.days++; a.skill = r1(Math.min(95, a.skill + 0.12));
    if (a.playerAgent) { a.serviceDays = (a.serviceDays || 0) + 1; a.xp = (a.xp || 0) + 2; considerPromotion(G, I, a); }
    const active = I.ops.find((o) => o.cid === a.cid && !o.done);
    const hot = active ? (OPS[active.op]?.heat || 0) : 0;
    I.net[a.realm] = r1(clamp((I.net[a.realm] || 0) + a.skill / 160, 0, 100));
    a.exp = r1(clamp(a.exp + security(G, a.realm) * (1 - a.skill / 120) * (0.012 + hot) * (1.25 - a.nerve / 200), 0, 1) * 1000) / 1000;
    if (a.exp >= 1) {
      a.state = 'captured'; I.net[a.realm] = r1((I.net[a.realm] || 0) * 0.5);
      remember(G, a, 'Captured in ' + nameOf(G, a.realm) + '; all active operations were compromised.');
      for (const o of I.ops) if (o.cid === a.cid && !o.done) { o.done = true; o.ok = false; o.why = 'the officer was arrested'; }
      addRel(g, 'us', a.realm, -9);
      say(G, I, nameOf(G, a.realm) + ' arrests ' + a.name + ', an officer of the ' + OFFICE + ', and expels two of our diplomats.', true);
    }
  }
  // operations come to their end
  for (const o of I.ops) {
    if (o.done) continue; const a = agentOf(I, o.cid); if (!a || a.state !== 'posted') { o.done = true; o.ok = false; continue; }
    if (--o.left > 0) continue;
    const O = OPS[o.op];
    if (!O) { o.done = true; o.ok = false; o.why = 'unknown operation'; continue; }
    const N = g.n[o.k] || {}, power = a.skill + (I.net[o.k] || 0) * 0.35 + a.nerve * 0.1, defence = O.need + (N.i ?? 50) * 0.22;
    o.done = true; o.ok = power >= defence; o.margin = r1(power - defence); a.ops++;
    if (o.ok) {
      const nm = nameOf(G, o.k);
      if (o.op === 'sabotage') { N.sab = clamp((N.sab || 0) + 0.1 + o.margin / 200, 0, 0.45); say(G, I, 'Fire and explosions at the arms depots of ' + nm + '; the cause is not known.', true); }
      if (o.op === 'raid') { const T = Object.values(G.career.s.wargames?.th || {}).find((t) => t.kind !== 'games' && (t.a === o.k || t.b === o.k)); if (T) { const sd = T.a === o.k ? 0 : 1; T.side[sd].supply = clamp(T.side[sd].supply - 25 - o.margin * 0.3, 5, 100); say(G, I, 'Supply columns of ' + nm + ' are ambushed far behind the front; the front starves for shells.', true); } else { N.sab = clamp((N.sab || 0) + 0.08, 0, 0.45); say(G, I, 'A night raid burns a supply depot of ' + nm + '.', true); } }
      if (o.op === 'steal') { const A = g.n.us || (g.n.us = {}); const gain = 1 + Math.max(0, (N.s || 45) - (A.s || 45)) * 0.06; A.s = clamp((A.s || 45) + gain, 0, 100); say(G, I, 'Our science gains ' + r1(gain) + ' from papers taken in ' + nm + '.'); }
      if (o.op === 'unrest') { N.i = clamp((N.i ?? 50) - 6 - o.margin * 0.08, 0, 100); say(G, I, 'Protests spread in ' + nm + '; the opposition there is suddenly well funded.', true); }
      if (o.op === 'turn') { I.net[o.k] = clamp((I.net[o.k] || 0) + 25, 0, 100); say(G, I, 'An official in ' + nm + ' now reports to the ' + OFFICE + '.'); }
      if (o.op === 'extract') { const c = I.agents.find((x) => x.state === 'captured' && x.realm === o.k); if (c) { c.state = 'home'; c.realm = null; c.exp = 0; remember(G, c, 'Extracted from ' + nm + ' by a successful recovery operation.'); say(G, I, c.name + ' is brought home from ' + nm + '.'); } }
      remember(G, a, 'Completed ' + O.t.toLowerCase() + ' in ' + nm + ' successfully.');
      a.exp = clamp(a.exp + OPS[o.op].heat * 2, 0, 0.99);
      if (a.playerAgent) {
        a.successes = (a.successes || 0) + 1;
        a.xp = (a.xp || 0) + 70 + Math.max(0, o.margin) * 0.5;
        a.realms ||= []; if (!a.realms.includes(o.k)) a.realms.push(o.k);
        considerPromotion(G, I, a);
      }
    } else {
      // a failed operation exposes the officer badly; the realm knows someone tried
      a.exp = clamp(a.exp + 0.35, 0, 1); addRel(g, 'us', o.k, -4);
      remember(G, a, 'Failed ' + O.t.toLowerCase() + ' in ' + nameOf(G, o.k) + '; the operation exposed the network.');
      say(G, I, 'The operation in ' + nameOf(G, o.k) + ' (' + O.t.toLowerCase() + ') fails: their defences were the stronger by ' + Math.abs(o.margin) + '.');
      if (a.playerAgent) { a.failures = (a.failures || 0) + 1; a.xp = (a.xp || 0) + 15; considerPromotion(G, I, a); }
    }
  }
  I.ops = I.ops.filter((o) => !o.done || day - o.start < 30);
  // foreign services work against us; our counter-intelligence finds them in time
  for (const k of realms(G)) {
    const N = g.n[k]; if (!N) continue; const hostile = (relOf(g, 'us', k) < -15 ? 1 : 0.3) * (0.5 + (N.s ?? 45) / 100);
    const F = (I.foreign[k] ||= { net: 0, found: 0 }); F.net = r1(clamp(F.net + hostile * 0.6, 0, 100));
    F.found = r1(F.found + (0.15 + I.ci * 0.45) * (1 + F.net / 60) * 0.05);
    if (F.found >= 1) { F.found = 0; I.caught++; const cut = F.net * 0.6; F.net = r1(F.net - cut); addRel(g, 'us', k, -5); say(G, I, 'Counter-intelligence arrests a network working for ' + nameOf(G, k) + ' inside the government.', true); }
    // what their network takes from us: our science, a little at a time
    if (F.net > 30) { const A = g.n.us; if (A && N.s < (A.s ?? 45)) N.s = clamp(N.s + F.net / 4000, 0, 100); }
  }
  I.briefings.unshift({
    day, posted: agentsOf(I).filter((a) => a.state === 'posted').length,
    captured: agentsOf(I).filter((a) => a.state === 'captured').length,
    caught: I.caught, realms: realms(G).length,
  });
  if (I.briefings.length > 30) I.briefings.length = 30;
  I.lastDay = day;
}
function considerPromotion(G, I, a) {
  if (!a.playerAgent) return;
  a.rank = Math.max(0, Math.floor(Number(a.rank) || 0));
  const next = AGENT_RANKS[a.rank + 1];
  if (!next || (a.xp || 0) < next.xp || (a.successes || 0) < next.successes || (a.realms?.length || 0) < next.realms) return;
  a.rank++;
  const text = 'Promoted to ' + agentRank(a) + ' after ' + a.successes + ' successful operations.';
  remember(G, a, text); say(G, I, a.name + ' is promoted to ' + agentRank(a) + '.', true);
}
function relOf(g, a, b) { return (g.rel || {})[a < b ? a + '|' + b : b + '|' + a] ?? 0; }
function addRel(g, a, b, d) { g.rel ||= {}; const key = a < b ? a + '|' + b : b + '|' + a; g.rel[key] = clamp((g.rel[key] ?? 0) + d, -100, 100); }

export function startIntel(G) {
  if (G._intelStarted) return; G._intelStarted = true;
  bus?.on?.('newday', () => { try { intelDay(G); } catch (e) { console.warn('intel day', e); } });
  G.intel = { of: () => intelOf(G), report: (k) => report(G, k), day: () => intelDay(G) };
}

export { fmt as intelFmt, CI_COST };
