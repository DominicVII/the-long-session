// The United Nations: the General Assembly, the Security Council and the rostrum.
//
// Every founding realm and every risen / breakaway power from listForeignNations(G) sits here as its own nation. Each
// delegation votes and speaks from its own interests: its standing with the Republic and with the other members
// (geopolitics relations, pacts and alliances), its wars, its rivalries, its lean (trade, arms, science, balance), its
// own language and titles, and the Jupiter Sentience drives of its ambassador. Nobody votes as a puppet of the Republic.
//
// A resolution that carries has teeth: a ceasefire ends the war it names (diplomacy, the Situation Room conflict and the
// geopolitics war list) and is written into the annals as history; border recognition and peacekeeping record binding
// territorial rulings (s.un.territorialRulings, mirrored on s.geo.unRulings for the world map); sanctions and sovereignty
// guarantees move relations, trade and deterrence.
//
// State lives compactly in G.career.s.un. The module is self-contained: it imports only util, state, foreign_nations and
// geopolitics, and calls js/game/un_charter.js hooks only if that module is present.
import { clamp, rng, el } from '../util.js';
import { REALMS } from './state.js';
import { listForeignNations, NATIONS, FOUNDING, RISEN, generateDelegation, titleFor, speakForeign } from './foreign_nations.js';
import { geoOf, nameOf } from './geopolitics.js';
import { generateResolutionText, committeeForKind } from './un_charter.js';

export const UN_VERSION = 1;
export const UN_HALL = 'the UN Assembly Hall';
const MAX_RES = 40, MAX_SPEECH = 24, MAX_RULING = 24, MAX_SANCTION = 16;

const cap = (t) => { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); };
const r1 = (v) => Math.round(v * 10) / 10;
const pk = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
const dayOf = (G) => G?.career?.s?.day ?? 1;
const unSalt = (G) => `${G?.seed?.from?.seedNo ?? G?.career?.s?.saveSeed ?? 0}:${Math.round(G?.career?.s?.un?.standing ?? 50)}:${G?.career?.s?.un?.resolutions?.length ?? 0}`;

// ------------------------------------------------------------------ resolution kinds
// chamber: where it is voted. binding: a Security Council decision binds; a General Assembly resolution recommends.
export const UN_KINDS = {
  ceasefire:    { t: 'Ceasefire and peace', chamber: 'both', topic: 'peace', words: ['peace', 'war', 'ceasefire', 'arms'] },
  maritime:     { t: 'Freedom of the sea lanes', chamber: 'GA', topic: 'sea', words: ['sea', 'trade', 'ship'] },
  corridor:     { t: 'Grain and humanitarian corridor', chamber: 'GA', topic: 'grain', words: ['grain', 'bread', 'peace'] },
  tariff:       { t: 'Tariff truce', chamber: 'GA', topic: 'trade', words: ['trade', 'gold', 'treaty'] },
  arms:         { t: 'Limitation of arms', chamber: 'both', topic: 'arms', words: ['arms', 'peace', 'law'] },
  sovereignty:  { t: 'Charter of sovereignty', chamber: 'GA', topic: 'law', words: ['law', 'honour', 'home'] },
  border:       { t: 'Border recognition and territorial settlement', chamber: 'both', topic: 'border', words: ['border', 'law', 'treaty'] },
  peacekeeping: { t: 'Peacekeeping force and demilitarized zone', chamber: 'SC', topic: 'peace', words: ['peace', 'border', 'arms'] },
  sanctions:    { t: 'Sanctions', chamber: 'SC', topic: 'trade', words: ['trade', 'law', 'gold'] },
  guarantee:    { t: 'Sovereignty guarantee', chamber: 'SC', topic: 'law', words: ['honour', 'law', 'friend'] },
};
export const GA_KINDS = Object.keys(UN_KINDS).filter((k) => UN_KINDS[k].chamber !== 'SC');
export const IMPORTANT_GA_KINDS = Object.freeze(['ceasefire', 'border', 'arms', 'sovereignty', 'peacekeeping', 'sanctions']);
export const SC_KINDS = ['ceasefire', 'peacekeeping', 'sanctions', 'arms', 'border', 'guarantee'];

export const ROSTRUM_TOPICS = {
  peace: 'A call for peace among the nations',
  trade: 'Open trade and fair dealing',
  sovereignty: 'The sovereignty of every nation, great and small',
  relief: 'Bread, relief and the care of refugees',
  arms: 'Restraint in arms',
  republic: 'The Republic and its place among the nations',
};

// ------------------------------------------------------------------ optional charter hooks (Grande Inquisitore's lane)
let charterP = null;
const charterQueue = [];
function charterCall(fn, G, arg) {
  if (charterP === null) {
    charterP = import('./un_charter.js').catch(() => null);
    charterP.then((m) => { for (const [f, g, a] of charterQueue.splice(0)) { try { m?.[f]?.(g, a); } catch (e) { console.warn('un charter', e); } } });
  }
  charterQueue.push([fn, G, arg]);
  if (charterQueue.length > 60) charterQueue.shift();
}

// ------------------------------------------------------------------ state
export function ensureUN(G) {
  const s = G?.career?.s; if (!s) return null;
  const u = (s.un && typeof s.un === 'object') ? s.un : (s.un = {});
  u.v = UN_VERSION;
  if (!u.session || typeof u.session !== 'object') u.session = {};
  const S = u.session;
  if (!Number.isFinite(S.no)) S.no = Math.max(1, Math.floor(((s.day ?? 1) - 1) / 365) + 1);
  if (!Number.isFinite(S.opened)) S.opened = s.day ?? 1;
  if (!S.president) S.president = 'us';
  if (!Number.isFinite(S.meetings)) S.meetings = 0;
  if (!Array.isArray(u.resolutions)) u.resolutions = [];
  if (u.activeRes === undefined) u.activeRes = null;
  if (!Number.isFinite(u.vetoes)) u.vetoes = 0;
  if (!Number.isFinite(u.standing)) u.standing = 50;
  if (!Number.isFinite(u.lastVoteDay)) u.lastVoteDay = 0;
  if (!Array.isArray(u.speeches)) u.speeches = [];
  if (!Array.isArray(u.delegates)) u.delegates = [];
  if (!Array.isArray(u.territorialRulings)) u.territorialRulings = [];
  if (!Array.isArray(u.sanctions)) u.sanctions = [];
  if (!Array.isArray(u.peace)) u.peace = [];
  if (!Number.isFinite(u.seq)) u.seq = u.resolutions.length;
  if (!Number.isFinite(u.tickDay)) u.tickDay = s.day ?? 1;
  if (!u.delegateMemory || typeof u.delegateMemory !== 'object') u.delegateMemory = {};
  if (!Array.isArray(u.vetoLedger)) u.vetoLedger = [];
  if (!Array.isArray(u.compliance)) u.compliance = [];
  if (!Array.isArray(u.autonomousLog)) u.autonomousLog = [];
  syncDelegates(G, u);
  if (G && typeof G === 'object') G.un = u;
  return u;
}

// ------------------------------------------------------------------ members: the live roster, never a fixed list
function geoKeyOf(G, n) {
  if (FOUNDING.includes(n.id)) return n.id;
  if (n.geoId) return n.geoId;
  const gn = G?.career?.s?.geo?.n || {};
  for (const [k, v] of Object.entries(gn)) if (RISEN[v?.name] === n.id) return k;
  return null;
}
function delegateFor(G, id, geoKey) {
  let d = null;
  try { d = generateDelegation(id, { size: 1, seed: 7 }); } catch (e) { d = null; }
  const m = d?.members?.[0];
  let title = null; try { title = titleFor(id, 'ambassador', { fem: m?.fem }); } catch (e) { title = null; }
  const N = NATIONS[id] || {};
  return {
    id, geoKey, name: m?.name || ('Ambassador of ' + (N.name || id)), fem: !!m?.fem,
    title: title?.native || 'Ambassador', titleEn: title?.english || (cap(N.name || id) + ' ambassador'),
    language: N.lang?.name || m?.language || '', nation: N.name || id,
    key: m?.key || ('f:' + id + ':gen:700'),
  };
}
function syncDelegates(G, u) {
  const live = [];
  let roster = [];
  try { roster = listForeignNations(G) || []; } catch (e) { roster = []; }
  if (!roster.length) roster = Object.keys(REALMS).map((id) => ({ id, name: REALMS[id], live: true }));
  for (const n of roster) {
    if (!n || !n.live || n.potential) continue;
    if (!NATIONS[n.id] && !REALMS[n.id]) continue;
    if (live.some((x) => x.id === n.id)) continue;
    live.push(n);
  }
  const keep = [];
  for (const n of live) {
    const gk = geoKeyOf(G, n);
    let d = u.delegates.find((x) => x && x.id === n.id);
    if (!d) d = delegateFor(G, n.id, gk);
    d.geoKey = gk || d.geoKey || null;
    d.founding = FOUNDING.includes(n.id);
    d.from = n.from || null;
    keep.push(d);
  }
  u.delegates = keep;
  return keep;
}

export function unMembers(G) {
  const u = ensureUN(G); if (!u) return [];
  const s = G.career.s;
  const rep = { id: 'us', geoKey: 'us', name: cap(G.seed?.nation?.name || 'the Republic'), founding: true, republic: true, delegate: null };
  return [rep, ...u.delegates.map((d) => ({ id: d.id, geoKey: d.geoKey, name: d.nation, founding: !!d.founding, republic: false, delegate: d, from: d.from }))];
}
const memberName = (G, id) => (id === 'us' ? cap(G.seed?.nation?.name || 'the Republic') : (NATIONS[id]?.name ? cap(NATIONS[id].name) : cap(nameOf(G, id))));

// ------------------------------------------------------------------ live posture
function geoRel(G, a, b) {
  const g = G.career.s.geo; if (!g || !a || !b) return null;
  if (a === b) return 100;
  const v = g.rel?.[pk(a, b)];
  return Number.isFinite(v) ? v : null;
}
// standing of member m toward member o, -100..100, from each one's own side of the record
function stanceBetween(G, m, o) {
  const s = G.career.s;
  if (m === o) return 100;
  if (m === 'us' || o === 'us') {
    const other = m === 'us' ? o : m;
    if (REALMS[other] && s.realms?.[other] != null) return s.realms[other];
    const gk = geoKeyFor(G, other);
    const v = geoRel(G, 'us', gk); return v == null ? 0 : v;
  }
  const v = geoRel(G, geoKeyFor(G, m), geoKeyFor(G, o));
  return v == null ? 0 : v;
}
function geoKeyFor(G, id) {
  if (id === 'us') return 'us';
  if (FOUNDING.includes(id)) return id;
  const u = G.career.s.un; const d = u?.delegates?.find((x) => x.id === id);
  return d?.geoKey || null;
}
function warsNow(G) {
  const s = G.career.s, out = [];
  const add = (a, b, src) => { if (!a || !b || a === b) return; const k = pk(a, b); const w = out.find((x) => x.key === k); if (w) { if (!w.src.includes(src)) w.src.push(src); return; } out.push({ key: k, a, b, src: [src] }); };
  for (const [k, R] of Object.entries(s.dip?.realms || {})) if (R?.war) add('us', k, 'diplomacy');
  if (s.conflict?.war && s.conflict.k) add('us', s.conflict.k, 'conflict');
  if (s.war && typeof s.war === 'object') { const k = s.war.k || s.war.foe || s.war.realm; if (k && s.war.war !== false && s.war.active !== false) add('us', k, 'war'); }
  for (const w of s.geo?.war || []) {
    const a = w.a === 'us' ? 'us' : idOfGeo(G, w.a), b = w.b === 'us' ? 'us' : idOfGeo(G, w.b);
    if (a && b) add(a, b, 'geo');
  }
  return out;
}
function idOfGeo(G, gk) {
  if (gk === 'us') return 'us';
  if (REALMS[gk]) return gk;
  const n = G.career.s.geo?.n?.[gk];
  return (n && RISEN[n.name]) || gk;
}
const atWarWith = (wars, a, b) => wars.some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a));
const warsOfMember = (wars, a) => wars.filter((w) => w.a === a || w.b === a).map((w) => (w.a === a ? w.b : w.a));
function alliesOf(G, id) {
  const g = G.career.s.geo; if (!g) return [];
  const gk = geoKeyFor(G, id);
  return (g.pact || []).filter((p) => p.t === 'alliance' && (p.a === gk || p.b === gk)).map((p) => idOfGeo(G, p.a === gk ? p.b : p.a));
}
function leanOf(G, id) { const gk = geoKeyFor(G, id); return G.career.s.geo?.n?.[gk]?.lean || 'balance'; }
function innerOf(G, d) {
  // Jupiter Sentience drives of the ambassador, read without advancing them
  try {
    const prof = G.foreignNations?.getForeignCitizenProfile?.({ id: d.key, name: d.name, realm: d.id }) || null;
    if (prof?.inner) return prof.inner;
  } catch (e) { }
  const r = rng('un:inner:' + d.id);
  return { drives: { duty: 0.3 + r() * 0.4, ambition: 0.3 + r() * 0.4, conscience: 0.3 + r() * 0.4 }, values: { loyalty: 0.5 + r() * 0.3 }, mood: 0 };
}

export function unWars(G) { ensureUN(G); return warsNow(G).map((w) => ({ a: w.a, b: w.b, aName: memberName(G, w.a), bName: memberName(G, w.b), sources: w.src.slice() })); }

// ------------------------------------------------------------------ voting
// how a member votes on a resolution, from its own interests
function voteScore(G, m, res, wars) {
  const s = G.career.s, r = rng('un:vote:' + m.id + ':' + res.id + ':' + s.day + ':' + unSalt(G));
  const sponsor = res.sponsor || 'us', target = res.target || null;
  const K = res.kind;
  let sc = 0;
  const toSponsor = m.id === sponsor ? 100 : stanceBetween(G, m.id, sponsor);
  const toTarget = target ? (m.id === target ? 100 : stanceBetween(G, m.id, target)) : 0;
  const lean = leanOf(G, m.id);
  const mine = warsOfMember(wars, m.id);
  if (m.id === sponsor) return 100;
  switch (K) {
    case 'ceasefire': {
      sc += 25 + toSponsor * 0.25;
      if (target && m.id === target) { const w = wars.find((x) => (x.a === m.id && x.b === (res.against || sponsor)) || (x.b === m.id && x.a === (res.against || sponsor))); sc += w ? 10 : 20; sc += stanceBetween(G, m.id, res.against || sponsor) * 0.3; }
      else if (target) { sc += -toTarget * 0.35; if (alliesOf(G, m.id).includes(target)) sc -= 25; if (alliesOf(G, m.id).includes(res.against || sponsor)) sc += 10; }
      if (mine.length) sc += 8;
      break;
    }
    case 'maritime': sc += 10 + toSponsor * 0.2 + (lean === 'trade' ? 25 : lean === 'arms' ? -12 : 0) + (['horn', 'isles'].includes(m.id) ? 20 : 0); break;
    case 'corridor': sc += 25 + toSponsor * 0.15 + (mine.length ? 10 : 0); break;
    case 'tariff': sc += 5 + toSponsor * 0.25 + (lean === 'trade' ? 25 : lean === 'arms' ? -10 : 0); break;
    case 'arms': sc += -5 + toSponsor * 0.2 + (lean === 'arms' ? -30 : lean === 'trade' ? 10 : 5) + (mine.length ? -15 : 5); break;
    case 'sovereignty': sc += 15 + (m.founding ? -5 : 20) + toSponsor * 0.1; break;
    case 'border': {
      sc += 5 + toSponsor * 0.2;
      if (target && m.id === target) sc += 35;
      else if (target) { sc += -toTarget * 0.3; if (res.against && m.id === res.against) sc -= 30; }
      break;
    }
    case 'peacekeeping': {
      sc += 10 + toSponsor * 0.2;
      const bell = target && mine.includes(target) || (res.against && mine.includes(res.against));
      if (target && (m.id === target || m.id === res.against)) sc += bell ? -10 : 5;
      else if (target) sc += -toTarget * 0.2;
      if (lean === 'arms') sc -= 10;
      break;
    }
    case 'sanctions': {
      if (target && m.id === target) sc -= 100;
      else if (target) { sc += -toTarget * 0.6 + toSponsor * 0.15; if (alliesOf(G, m.id).includes(target)) sc -= 40; if (lean === 'trade') sc -= 8; }
      break;
    }
    case 'guarantee': {
      if (target && m.id === target) sc += 80;
      else if (target) { sc += toTarget * 0.5 + toSponsor * 0.1; if (alliesOf(G, m.id).includes(target)) sc += 25; if (mine.includes(target)) sc -= 40; }
      break;
    }
    default: sc += toSponsor * 0.2;
  }
  // sanctions already in force colour how a member sees the sponsor
  const u = s.un;
  if (u?.sanctions?.some((x) => x.target === m.id && x.by === sponsor && x.until >= s.day)) sc -= 15;
  // the ambassador's own temper
  const d = u?.delegates?.find((x) => x.id === m.id);
  if (d) { const I = innerOf(G, d); sc += ((I.drives?.conscience ?? 0.5) - 0.5) * 12 + ((I.drives?.ambition ?? 0.5) - 0.5) * -6 + (I.mood || 0) * 6; }
  sc += delegateMemoryModifier(u, m.id, res);
  sc += (r() - 0.5) * 24;
  return sc;
}

function rollCall(G, res, chamber) {
  const members = unMembers(G), wars = warsNow(G), s = G.career.s;
  const votes = [];
  for (const m of members) {
    const sc = voteScore(G, m, res, wars);
    const v = sc >= 8 ? 'aye' : sc <= -8 ? 'nay' : 'abstain';
    votes.push({ id: m.id, name: m.name, vote: v, score: r1(sc) });
  }
  // the Republic's own vote: the player decides for the sponsor side by default
  const rep = votes.find((x) => x.id === 'us');
  if (rep) { rep.vote = res.republicVote || (res.sponsor === 'us' ? 'aye' : 'abstain'); }
  const aye = votes.filter((x) => x.vote === 'aye').length, nay = votes.filter((x) => x.vote === 'nay').length, abstain = votes.filter((x) => x.vote === 'abstain').length;
  const isProcedural = !!res.procedural;
  const isImportantGA = chamber === 'GA' && !isProcedural && IMPORTANT_GA_KINDS.includes(res.kind);
  let vetoBy = null;
  if (chamber === 'SC' && !isProcedural) {
    // Charter Art. 27(3): substantive Security Council votes fail on a permanent member's nay (abstention is not a veto)
    const vetoer = votes.find((x) => x.vote === 'nay' && x.id !== res.sponsor && (x.id === 'us' || FOUNDING.includes(x.id)) && x.id !== undefined);
    if (vetoer && res.sponsor !== vetoer.id) vetoBy = vetoer.id;
  }
  // Charter Art. 18(2) & GA Rule 83: two-thirds of members present and voting for important questions; Art. 27(2) majority for SC
  const presentAndVoting = Math.max(1, aye + nay);
  const need = chamber === 'SC'
    ? Math.floor(members.length / 2) + 1
    : isImportantGA
      ? Math.ceil((presentAndVoting * 2) / 3)
      : Math.floor(presentAndVoting / 2) + 1;
  const carried = !vetoBy && aye >= need && aye > nay;
  const voteRule = chamber === 'SC'
    ? (isProcedural ? 'SC Procedural (Art. 27(2), no veto)' : 'SC Substantive (Art. 27(3), permanent veto applies)')
    : (isImportantGA ? 'GA Important Question (Art. 18(2), two-thirds present & voting)' : 'GA Ordinary Question (Art. 18(3), simple majority)');
  return { votes, aye, nay, abstain, vetoBy, carried, need, isProcedural, isImportantGA, voteRule };
}

// ------------------------------------------------------------------ effects
function annals(G, text) {
  const s = G.career.s;
  if (!Array.isArray(s.annals)) s.annals = Array.isArray(G.seed?.annals) ? G.seed.annals.map((a) => ({ ...a })) : [];
  s.annals.push({ d: s.day, t: String(text).slice(0, 300) });
}
function logLine(G, text) { try { G.career.log?.(text, 'foreign'); G.career.note?.(text); } catch (e) { } }
function wire(G, text) { try { G.career.wire?.(text, 'The Republic Record'); } catch (e) { } }
function nudge(G, k, v, lo, hi) { try { if (G.career.nudge) G.career.nudge(k, v, lo, hi); else G.career.s[k] = clamp((G.career.s[k] || 0) + v, lo, hi); } catch (e) { } }
function shiftRel(G, id, d) {
  const s = G.career.s; if (!id || id === 'us' || !d) return;
  if (REALMS[id]) { s.realms ||= {}; s.realms[id] = r1(clamp((s.realms[id] || 0) + d, -100, 100)); }
  const g = s.geo, gk = geoKeyFor(G, id);
  if (g && gk) { const key = pk('us', gk); g.rel ||= {}; g.rel[key] = r1(clamp((g.rel[key] ?? 0) + d, -100, 100)); if (g.seen && REALMS[id]) g.seen[id] = g.rel[key]; }
}
function treasury(G, d) { const s = G.career.s; if (!d) return; s.money ||= {}; s.money.treasury = Math.round((s.money.treasury || 0) + d); }

// end a war between two members everywhere it is recorded
export function unEndWar(G, a, b, why = 'a United Nations ceasefire') {
  const s = G.career.s, ended = [];
  const pair = (x, y) => (x === a && y === b) || (x === b && y === a);
  const foreign = a === 'us' ? b : b === 'us' ? a : null;
  if (foreign) {
    const R = s.dip?.realms?.[foreign];
    if (R?.war) { R.war = false; R.warSince = undefined; R.issue = R.issue?.type === 'peace' ? null : R.issue; ended.push('diplomacy'); }
    if (s.conflict && s.conflict.k === foreign) { s.conflict = null; ended.push('conflict'); }
    if (s.war && typeof s.war === 'object') { const k = s.war.k || s.war.foe || s.war.realm; if (k === foreign) { s.war = null; ended.push('war'); } }
    const w = G.seed?.world; if (w && w.foe === foreign) { w.heat = clamp((w.heat || 0) - 40, 0, 100); }
  }
  const g = s.geo;
  if (g?.war) {
    const before = g.war.length;
    g.war = g.war.filter((w) => !pair(idOfGeo(G, w.a), idOfGeo(G, w.b)));
    if (g.war.length !== before) { ended.push('geo'); const ga = geoKeyFor(G, a), gb = geoKeyFor(G, b); if (ga && gb) { g.pact ||= []; g.pact.push({ a: ga, b: gb, t: 'treaty', from: s.day, until: s.day + 180, peace: 1 }); } }
  }
  if (ended.length) {
    const u = ensureUN(G);
    u.peace.push({ a, b, day: s.day, why: String(why).slice(0, 80) }); if (u.peace.length > 20) u.peace.shift();
    const line = 'Peace between ' + memberName(G, a) + ' and ' + memberName(G, b) + ': ' + why + '. From this day the war is history.';
    annals(G, line); logLine(G, line); wire(G, 'The United Nations: ' + line);
    nudge(G, 'mood', 4, -50, 50); nudge(G, 'approval', 2, 0, 100);
    charterCall('recordUNTreatyFiling', G, { day: s.day, realm: memberName(G, a) + ' and ' + memberName(G, b), type: 'Ceasefire', terms: why });
  }
  return { ended: ended.length > 0, where: ended };
}

function addRuling(G, res, kind) {
  const u = ensureUN(G), s = G.career.s;
  const ruling = { id: 'UNR-' + res.code, kind, res: res.code, day: s.day, a: res.target || null, b: res.against || null,
    holder: kind === 'border' ? (res.holder || res.target || null) : null, zone: kind === 'peacekeeping' ? 'demilitarized zone' : kind === 'border' ? 'recognised border' : 'buffer zone',
    binding: !!res.binding, until: s.day + (kind === 'peacekeeping' ? 180 : 720) };
  u.territorialRulings.push(ruling); if (u.territorialRulings.length > MAX_RULING) u.territorialRulings.shift();
  // mirrored where the world map and geopolitics read the world, without changing their own logic
  if (s.geo) { const g = s.geo; g.unRulings = Array.isArray(g.unRulings) ? g.unRulings : []; g.unRulings.push({ ...ruling, a: geoKeyFor(G, ruling.a) || ruling.a, b: geoKeyFor(G, ruling.b) || ruling.b }); if (g.unRulings.length > MAX_RULING) g.unRulings.shift(); }
  try { G.unHooks?.territorialRuling?.(G, ruling); } catch (e) { console.warn('un ruling hook', e); }
  return ruling;
}

function applyEffects(G, res) {
  const s = G.career.s, u = ensureUN(G), sponsor = res.sponsor || 'us', target = res.target || null;
  const out = { notes: [] };
  const ours = sponsor === 'us';
  switch (res.kind) {
    case 'ceasefire': {
      const a = target || 'us', b = res.against || (a === 'us' ? null : 'us');
      const wars = warsNow(G);
      const pairs = [];
      if (b && atWarWith(wars, a, b)) pairs.push([a, b]);
      else if (!b) for (const w of wars) if (w.a === a || w.b === a) pairs.push([w.a, w.b]);
      if (!pairs.length && a === 'us' && !b) for (const w of wars) if (w.a === 'us' || w.b === 'us') pairs.push([w.a, w.b]);
      for (const [x, y] of pairs) {
        const resp = ceasefireResponse(G, x, y, res);
        if (resp.outcome === 'accepted') {
          const e = unEndWar(G, x, y, 'ceasefire under ' + res.code + ', ' + res.title);
          if (e.ended) out.notes.push('Both ' + memberName(G, x) + ' and ' + memberName(G, y) + ' accepted the ceasefire; hostilities ended.');
        } else if (resp.outcome === 'delayed') {
          out.notes.push(memberName(G, resp.holdout) + ' requested conditional disengagement terms; ceasefire delayed pending verification.');
        } else {
          out.notes.push(memberName(G, resp.holdout) + ' defied ' + res.code + ' and continued operations, triggering UN non-compliance.');
        }
      }
      if (!pairs.length) out.notes.push('No war was under way between the parties; the resolution stands as a pledge of peace.');
      if (target && target !== 'us') shiftRel(G, target, 6);
      if (b && b !== 'us') shiftRel(G, b, 6);
      break;
    }
    case 'border': {
      const rl = addRuling(G, res, 'border'); out.ruling = rl;
      out.notes.push('Territorial settlement recorded: ' + rl.id + '.');
      if (target && target !== 'us') shiftRel(G, target, 4);
      if (res.against && res.against !== 'us' && res.against !== target) shiftRel(G, res.against, -3);
      break;
    }
    case 'peacekeeping': {
      const rl = addRuling(G, res, 'peacekeeping'); out.ruling = rl;
      out.notes.push('Peacekeeping authorised; demilitarized zone recorded: ' + rl.id + '.');
      if (ours) treasury(G, -150);
      nudge(G, 'mood', 1, -50, 50);
      break;
    }
    case 'sanctions': {
      if (target) {
        u.sanctions.push({ target, by: sponsor, day: s.day, until: s.day + 90, res: res.code }); if (u.sanctions.length > MAX_SANCTION) u.sanctions.shift();
        if (s.geo) { const g = s.geo; g.unSanctions = Array.isArray(g.unSanctions) ? g.unSanctions : []; g.unSanctions.push({ target: geoKeyFor(G, target) || target, by: sponsor, until: s.day + 90 }); if (g.unSanctions.length > MAX_SANCTION) g.unSanctions.shift(); }
        if (target !== 'us') shiftRel(G, target, -12);
        // the target's trade suffers; members that trade with it feel it too
        if (target === 'us') treasury(G, -300); else if (ours) treasury(G, -40);
        for (const al of alliesOf(G, target)) if (al !== 'us' && al !== sponsor) shiftRel(G, al, -2);
        out.notes.push('Sanctions on ' + memberName(G, target) + ' for 90 days.');
      }
      break;
    }
    case 'guarantee': {
      if (target) {
        u.territorialRulings.push({ id: 'UNG-' + res.code, kind: 'guarantee', res: res.code, day: s.day, a: target, b: null, binding: !!res.binding, until: s.day + 365 });
        if (u.territorialRulings.length > MAX_RULING) u.territorialRulings.shift();
        if (target !== 'us') shiftRel(G, target, 10);
        for (const w of warsOfMember(warsNow(G), target)) if (w !== 'us') shiftRel(G, w, -4);   // deterrence: those at war with the guaranteed nation take note
        out.notes.push('Sovereignty of ' + memberName(G, target) + ' guaranteed for a year.');
      }
      break;
    }
    case 'maritime': for (const m of unMembers(G)) if (['horn', 'isles'].includes(m.id)) shiftRel(G, m.id, 4); if (s.eco?.sec?.ship) s.eco.sec.ship.cap = clamp(s.eco.sec.ship.cap * 1.02, 0.5, 2); out.notes.push('Sea lanes affirmed open.'); break;
    case 'corridor': treasury(G, ours ? -120 : 0); nudge(G, 'mood', 2, -50, 50); for (const m of unMembers(G)) if (!m.republic) shiftRel(G, m.id, 2); out.notes.push('A grain and humanitarian corridor is opened.'); break;
    case 'tariff': for (const m of unMembers(G)) if (!m.republic) shiftRel(G, m.id, 3); treasury(G, -60); out.notes.push('A tariff truce is agreed.'); break;
    case 'arms': nudge(G, 'mood', 1, -50, 50); for (const m of unMembers(G)) if (!m.republic && leanOf(G, m.id) === 'arms') shiftRel(G, m.id, -3); out.notes.push('Arms limitation adopted.'); break;
    case 'sovereignty': for (const m of unMembers(G)) if (!m.republic && !m.founding) shiftRel(G, m.id, 5); out.notes.push('The charter of sovereignty is affirmed.'); break;
  }
  if (ours) { u.standing = r1(clamp(u.standing + (res.chamber === 'SC' ? 3 : 2), 0, 100)); nudge(G, 'approval', 0.5, 0, 100); }
  return out;
}

function applyFailure(G, res) {
  const u = ensureUN(G);
  if ((res.sponsor || 'us') === 'us') u.standing = r1(clamp(u.standing - (res.vetoBy ? 3 : 1.5), 0, 100));
  if (res.target && res.target !== 'us' && ['sanctions', 'ceasefire'].includes(res.kind)) shiftRel(G, res.target, res.kind === 'sanctions' ? 2 : -1);
}

// ------------------------------------------------------------------ docket
function nextCode(u, chamber) { u.seq = (u.seq || 0) + 1; return 'UN-' + chamber + '-' + String(u.seq).padStart(3, '0'); }

export function unPropose(G, o = {}) {
  const u = ensureUN(G), s = G.career.s;
  const kind = UN_KINDS[o.kind] ? o.kind : 'ceasefire';
  const chamber = o.chamber === 'SC' || o.chamber === 'GA' ? o.chamber : (UN_KINDS[kind].chamber === 'SC' ? 'SC' : 'GA');
  const members = unMembers(G).map((m) => m.id);
  let target = o.target && members.includes(o.target) ? o.target : null;
  let against = o.against && members.includes(o.against) ? o.against : null;
  if (kind === 'ceasefire' && !target) {
    const w = warsNow(G)[0];
    if (w) { target = w.a === 'us' ? w.b : w.a; against = w.a === 'us' ? 'us' : w.a; if (against === target) against = w.b; }
  }
  if (['sanctions', 'guarantee', 'border', 'peacekeeping'].includes(kind) && !target) target = members.find((x) => x !== 'us') || null;
  const res = {
    id: 'r' + ((u.seq || 0) + 1), code: nextCode(u, chamber), kind, chamber, day: s.day,
    title: String(o.title || (UN_KINDS[kind].t + (target ? ': ' + memberName(G, target) : ''))).slice(0, 120),
    sponsor: o.sponsor && members.includes(o.sponsor) ? o.sponsor : 'us', target, against,
    status: 'tabled', binding: chamber === 'SC' && !o.procedural, procedural: !!o.procedural, remarks: [],
  };
  if (o.holder) res.holder = o.holder;
  const cmte = committeeForKind(res.kind);
  res.committee = { id: cmte.id, num: cmte.num, name: cmte.name, stage: 'referred' };
  res.document = generateResolutionText(G, { ...res, sponsorName: memberName(G, res.sponsor), targetName: res.target ? memberName(G, res.target) : null, againstName: res.against ? memberName(G, res.against) : null });
  u.resolutions.unshift(res); if (u.resolutions.length > MAX_RES) u.resolutions.length = MAX_RES;
  u.activeRes = res.id;
  u.session.meetings++;
  return res;
}
const findRes = (u, id) => u.resolutions.find((x) => x.id === id || x.code === id) || null;
export const unActiveResolution = (G) => { const u = ensureUN(G); return u.activeRes ? findRes(u, u.activeRes) : null; };

// ------------------------------------------------------------------ remarks: emergent, in the hall, on the topic
function nativePhrase(id, intent, seed) {
  try { const f = speakForeign(id, { intent, seed, mode: 'native' }); return f ? { native: f.native, english: f.english, text: f.text } : null; } catch (e) { return null; }
}
function remarkFor(G, m, res, phase) {
  const s = G.career.s, d = m.delegate;
  const topic = res ? UN_KINDS[res.kind] : null;
  const wars = warsNow(G);
  const mine = warsOfMember(wars, m.id);
  const toSponsor = res ? stanceBetween(G, m.id, res.sponsor || 'us') : stanceBetween(G, m.id, 'us');
  const r = rng('un:remark:' + m.id + ':' + (res?.id || 'floor') + ':' + s.day + ':' + phase + ':' + unSalt(G));
  const subj = res ? (res.target ? memberName(G, res.target) : 'the question') : 'the business of the day';
  const lean = leanOf(G, m.id);
  let stance;
  if (res) { const sc = voteScore(G, m, res, wars); stance = m.id === res.sponsor ? 'for' : sc >= 8 ? 'for' : sc <= -8 ? 'against' : 'undecided'; } else stance = toSponsor > 20 ? 'for' : toSponsor < -20 ? 'against' : 'undecided';
  const topicWord = topic ? topic.t.toLowerCase() : 'the session';
  const priority = ({ trade: 'open sea lanes and harbour commerce', arms: 'frontier deterrence and garrison strength', science: 'technical exchange and academy parity', balance: 'treaty equilibrium and Charter law' })[lean] || 'sovereign stability';
  const lines = {
    for: [
      'In ' + UN_HALL + ', ' + m.name + ' speaks for ' + topicWord + ' — our priority remains ' + priority + '.',
      'For ' + m.name + ', ' + topicWord + ' aligns directly with our mandate on ' + priority + ' (Day ' + s.day + ').',
      m.name + ' will vote aye. ' + cap(topicWord) + ' serves every nation in this hall, ours included.',
      'We came to ' + UN_HALL + ' to settle this, not to prolong it. ' + m.name + ' supports the resolution on ' + topicWord + '.',
    ],
    against: [
      m.name + ' cannot support ' + topicWord + ' as it is written. It asks too much of ' + (res?.target === m.id ? 'us' : 'those who keep their own counsel') + '.',
      'From our seat in ' + UN_HALL + ': ' + m.name + ' votes no. ' + cap(subj) + ' must answer to its own people first.',
      'We have heard the sponsors. ' + m.name + ' is not persuaded, and we will say so when the roll is called.',
    ],
    undecided: [
      m.name + ' will hear the debate on ' + topicWord + ' before it decides.',
      'Our delegation reserves its vote. Much depends on what ' + cap(subj) + ' does next.',
      'We listen. ' + cap(UN_HALL) + ' deserves patience before a vote.',
    ],
  };
  let text = lines[stance][Math.floor(r() * 3)];
  if (mine.length) text += ' ' + m.name + ' is at war with ' + mine.map((x) => memberName(G, x)).join(' and ') + ', and speaks with that in mind.';
  else if (lean === 'trade' && topic && ['trade', 'sea'].includes(topic.topic)) text += ' Our merchants live by open trade.';
  else if (lean === 'arms' && topic && topic.topic === 'arms') text += ' We will not disarm while our borders are watched.';
  const nat = d ? nativePhrase(d.id, stance === 'against' ? 'polite' : 'greet', s.day) : null;
  if (nat?.native) text = nat.native + ' — ' + text;
  return { id: m.id, name: m.name, speaker: d ? d.title + ' ' + d.name : m.name, title: d?.title || '', language: d?.language || '', place: UN_HALL, stance, text: text.slice(0, 420), day: s.day };
}

export function unRemarks(G, resId = null, n = 3) {
  const u = ensureUN(G);
  const res = resId ? findRes(u, resId) : unActiveResolution(G);
  const members = unMembers(G).filter((m) => !m.republic);
  const s = G.career.s;
  const r = rng('un:remarks:' + (res?.id || 'floor') + ':' + s.day + ':' + (res?.remarks?.length || 0));
  const pool = members.slice();
  const out = [];
  // parties to the question speak first
  if (res) for (const id of [res.target, res.against]) { const i = pool.findIndex((m) => m.id === id); if (i >= 0 && out.length < n) out.push(pool.splice(i, 1)[0]); }
  while (pool.length && out.length < n) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  const remarks = out.map((m) => remarkFor(G, m, res, 'debate'));
  if (res) { res.remarks = [...(res.remarks || []), ...remarks.map((x) => ({ id: x.id, t: x.text.slice(0, 200) }))].slice(-8); }
  return remarks;
}

// ------------------------------------------------------------------ voting a resolution
export function unVote(G, resId = null, o = {}) {
  const u = ensureUN(G), s = G.career.s;
  const res = resId ? findRes(u, resId) : unActiveResolution(G);
  if (!res) return { ok: false, line: 'There is no resolution on the table.' };
  if (res.status !== 'tabled') return { ok: false, line: res.code + ' has already been voted (' + res.status + ').', res };
  if (o.republicVote) res.republicVote = o.republicVote;
  if (typeof o.procedural === 'boolean') res.procedural = o.procedural;
  const chamber = o.chamber === 'SC' || o.chamber === 'GA' ? o.chamber : res.chamber;
  const R = rollCall(G, res, chamber);
  res.chamber = chamber;
  res.votes = R.votes.map((v) => [v.id, v.vote]);
  res.aye = R.aye; res.nay = R.nay; res.abstain = R.abstain;
  res.vetoBy = R.vetoBy; res.status = R.vetoBy ? 'vetoed' : R.carried ? 'adopted' : 'rejected';
  res.voted = s.day;
  res.voteRule = R.voteRule;
  if (R.vetoBy) {
    u.vetoes++;
    const vReason = vetoReasonFor(G, R.vetoBy, res);
    res.vetoExplanation = vReason;
    u.vetoLedger.unshift({ day: s.day, code: res.code, title: res.title, vetoBy: R.vetoBy, vetoByName: memberName(G, R.vetoBy), reason: vReason });
    if (u.vetoLedger.length > 24) u.vetoLedger.length = 24;
    charterCall('recordUNVeto', G, { day: s.day, code: res.code, title: res.title, vetoBy: memberName(G, R.vetoBy), reason: vReason });
  }
  updateDelegateMemories(u, res, R, s.day);
  if (res.status === 'adopted') registerComplianceMandate(G, u, res, s.day);
  u.lastVoteDay = s.day;
  if (u.activeRes === res.id) u.activeRes = null;
  delete res.republicVote;
  const fx = res.status === 'adopted' ? applyEffects(G, res) : (applyFailure(G, res), { notes: [] });
  const line = res.code + ' (' + res.title + ') ' + (res.status === 'adopted' ? 'is adopted' : res.status === 'vetoed' ? 'is vetoed by ' + memberName(G, R.vetoBy) : 'is rejected') + ': ' + R.aye + ' aye, ' + R.nay + ' nay, ' + R.abstain + ' abstain.';
  logLine(G, (chamber === 'SC' ? 'Security Council ' : 'General Assembly ') + line); wire(G, 'United Nations: ' + line);
  if (res.status === 'adopted' && !['ceasefire'].includes(res.kind)) annals(G, 'United Nations ' + (chamber === 'SC' ? 'Security Council' : 'General Assembly') + ' ' + line);
  charterCall('recordUNResolution', G, { code: res.code, chamber, day: s.day, title: res.title, sponsor: memberName(G, res.sponsor), outcome: res.status, aye: R.aye, nay: R.nay, abstain: R.abstain, vetoBy: R.vetoBy ? memberName(G, R.vetoBy) : null, summary: (fx.notes || []).join(' ') });
  return { ok: true, res, chamber, ...R, status: res.status, effects: fx.notes || [], line };
}

export function unWithdraw(G, resId = null) {
  const u = ensureUN(G); const res = resId ? findRes(u, resId) : unActiveResolution(G);
  if (!res || res.status !== 'tabled') return false;
  res.status = 'withdrawn'; if (u.activeRes === res.id) u.activeRes = null; return true;
}

// ------------------------------------------------------------------ rostrum
export function unSpeak(G, topic = 'peace', o = {}) {
  const u = ensureUN(G), s = G.career.s;
  const key = ROSTRUM_TOPICS[topic] ? topic : 'peace';
  const title = ROSTRUM_TOPICS[key];
  const me = G.seed?.you?.name || 'The delegate of the Republic';
  const text = String(o.text || (me + ' addresses ' + UN_HALL + ': ' + title.toLowerCase() + '.')).slice(0, 400);
  const members = unMembers(G).filter((m) => !m.republic);
  const reactions = [];
  const wars = warsNow(G);
  for (const m of members) {
    const rel = stanceBetween(G, m.id, 'us');
    const lean = leanOf(G, m.id);
    let sc = rel * 0.6;
    if (key === 'peace') sc += warsOfMember(wars, m.id).length ? 15 : 5;
    if (key === 'trade') sc += lean === 'trade' ? 15 : lean === 'arms' ? -5 : 0;
    if (key === 'arms') sc += lean === 'arms' ? -20 : 5;
    if (key === 'sovereignty') sc += m.founding ? 0 : 15;
    if (key === 'relief') sc += 10;
    if (key === 'republic') sc += rel * 0.2 - 5;
    const r = rng('un:react:' + m.id + ':' + s.day + ':' + key)();
    sc += (r - 0.5) * 20;
    const mood = sc > 15 ? 'applause' : sc < -15 ? 'cool' : 'polite';
    const line = mood === 'applause' ? m.name + ' applauds the address on ' + title.toLowerCase() + '.' : mood === 'cool' ? m.name + ' sits unmoved; its delegation confers in low voices.' : m.name + ' listens politely and notes the words for its government.';
    reactions.push({ id: m.id, name: m.name, speaker: m.delegate ? m.delegate.title + ' ' + m.delegate.name : m.name, reaction: mood, score: r1(sc), text: line });
    if (mood === 'applause') shiftRel(G, m.id, 2); else if (mood === 'cool') shiftRel(G, m.id, -1);
  }
  const warm = reactions.filter((x) => x.reaction === 'applause').length, cool = reactions.filter((x) => x.reaction === 'cool').length;
  u.standing = r1(clamp(u.standing + warm * 0.8 - cool * 0.6, 0, 100));
  if (warm > cool) nudge(G, 'approval', 0.5, 0, 100);
  const speech = { day: s.day, topic: key, title, text, warm, cool };
  u.speeches.unshift(speech); if (u.speeches.length > MAX_SPEECH) u.speeches.length = MAX_SPEECH;
  logLine(G, 'Address from the rostrum of ' + UN_HALL + ': ' + title + ' (' + warm + ' applauded, ' + cool + ' cool).');
  charterCall('recordUNSpeech', G, { day: s.day, chamber: 'GA', speaker: me, nation: memberName(G, 'us'), topic: title, excerpt: text });
  return { topic: key, title, text, reactions, warm, cool, standing: u.standing };
}

// ------------------------------------------------------------------ summaries
function stanceLabel(v) { return v >= 60 ? 'close' : v >= 25 ? 'warm' : v > -25 ? 'correct' : v > -60 ? 'cold' : 'hostile'; }
export function unDossier(G) {
  const u = ensureUN(G), s = G.career.s;
  const wars = warsNow(G);
  const members = unMembers(G).map((m) => {
    const rel = m.republic ? null : stanceBetween(G, m.id, 'us');
    const d = m.delegate;
    return {
      id: m.id, geoKey: m.geoKey, name: m.name, founding: m.founding, republic: m.republic, from: m.from || null,
      seat: m.republic || m.founding ? 'permanent member' : 'member',
      relation: rel == null ? null : r1(rel), stance: rel == null ? 'host' : stanceLabel(rel),
      wars: warsOfMember(wars, m.id).map((x) => memberName(G, x)), allies: alliesOf(G, m.id).map((x) => memberName(G, x)), lean: m.republic ? null : leanOf(G, m.id),
      delegate: d ? { name: d.name, title: d.title, titleEn: d.titleEn, language: d.language } : null,
      sanctioned: u.sanctions.some((x) => x.target === m.id && x.until >= s.day),
    };
  });
  const active = u.activeRes ? findRes(u, u.activeRes) : null;
  const brief = (x) => ({ id: x.id, code: x.code, kind: x.kind, chamber: x.chamber, title: x.title, status: x.status, day: x.day, sponsor: x.sponsor, target: x.target, against: x.against, aye: x.aye ?? null, nay: x.nay ?? null, abstain: x.abstain ?? null, vetoBy: x.vetoBy ?? null });
  return {
    place: UN_HALL,
    session: { ...u.session, label: 'General Assembly, session ' + u.session.no },
    members,
    wars: wars.map((w) => ({ a: w.a, b: w.b, aName: memberName(G, w.a), bName: memberName(G, w.b) })),
    activeRes: active ? brief(active) : null,
    docket: u.resolutions.filter((x) => x.status === 'tabled').map(brief),
    adopted: u.resolutions.filter((x) => x.status === 'adopted').map(brief),
    past: u.resolutions.filter((x) => x.status !== 'tabled').map(brief),
    vetoes: u.vetoes, standing: u.standing, lastVoteDay: u.lastVoteDay,
    territorialRulings: u.territorialRulings.map((x) => ({ ...x })),
    sanctions: u.sanctions.filter((x) => x.until >= s.day).map((x) => ({ ...x })),
    peace: u.peace.map((x) => ({ ...x })),
    speeches: u.speeches.slice(0, 8).map((x) => ({ ...x })),
    kinds: { GA: GA_KINDS.slice(), SC: SC_KINDS.slice() },
  };
}
export const unOverview = (G) => unDossier(G);

// ------------------------------------------------------------------ tick: once a day, no frame churn
export function unTick(G, dt = 0) {
  const s = G?.career?.s; if (!s) return null;
  const u = ensureUN(G);
  if (u.tickDay >= s.day) return u;
  const days = Math.min(30, s.day - u.tickDay);
  u.tickDay = s.day;
  syncDelegates(G, u);
  // a new session each year
  const no = Math.max(1, Math.floor((s.day - 1) / 365) + 1);
  if (no !== u.session.no) { u.session.no = no; u.session.opened = s.day; }
  // tabled resolutions left unvoted for 10 days lapse
  for (const x of u.resolutions) if (x.status === 'tabled' && s.day - x.day > 10) { x.status = 'lapsed'; if (u.activeRes === x.id) u.activeRes = null; }
  u.sanctions = u.sanctions.filter((x) => x.until >= s.day);
  u.territorialRulings = u.territorialRulings.filter((x) => x.until >= s.day);
  if (s.geo?.unSanctions) s.geo.unSanctions = s.geo.unSanctions.filter((x) => x.until >= s.day);
  if (s.geo?.unRulings) s.geo.unRulings = s.geo.unRulings.filter((x) => x.until >= s.day);
  // sanctions bite a little each day
  for (const x of u.sanctions) if (x.target === 'us') treasury(G, -2 * days);
  // standing drifts back toward neutral
  u.standing = r1(u.standing + (50 - u.standing) * 0.01 * days);
  try { unComplianceAudit(G); } catch (e) { /* safe */ }
  try { if (u.activeRes) { const ar = findRes(u, u.activeRes); if (ar && ar.status === 'tabled' && (!ar.remarks || ar.remarks.length < 3)) unRemarks(G, ar.id, 2); } } catch (e) { /* safe */ }
  try { unAutonomousTick(G); } catch (e) { /* safe */ }
  return u;
}

export function startUN(G) {
  ensureUN(G);
  return { ensureUN: () => ensureUN(G), dossier: () => unDossier(G), tick: (dt) => unTick(G, dt) };
}

// ------------------------------------------------------------------ sheets
const small = { fontSize: '13px' };
function button(label, fn, cls = '') { return el('button', { class: 'btn small ' + cls, onclick: fn }, label); }
function head(t) { return el('div', { style: { margin: '12px 0 4px', font: '600 11px/1 var(--sans,system-ui)', letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.7 } }, t); }
function line(t, style = small) { return el('div', { style }, t); }

function memberTable(G, doc) {
  const D = unDossier(G);
  doc.append(head('Member states (' + D.members.length + ')'));
  for (const m of D.members) {
    const bits = [m.name, m.republic ? 'host' : m.stance + (m.relation == null ? '' : ' (' + Math.round(m.relation) + ')')];
    if (m.delegate) bits.push(m.delegate.title + ' ' + m.delegate.name + (m.delegate.language ? ', ' + m.delegate.language : ''));
    if (m.wars.length) bits.push('at war with ' + m.wars.join(', '));
    if (m.allies.length) bits.push('allied with ' + m.allies.join(', '));
    if (m.sanctioned) bits.push('under UN sanctions');
    if (!m.founding && !m.republic) bits.push('risen power' + (m.from ? ' from ' + m.from : ''));
    doc.append(line(bits.join(' · ')));
  }
}

function resolutionPanel(G, doc, redraw, chamber, msg) {
  const u = ensureUN(G);
  const res = unActiveResolution(G);
  if (!res) return;
  doc.append(head('On the table: ' + res.code));
  doc.append(line(res.title + ' · sponsored by ' + memberName(G, res.sponsor) + (res.target ? ' · concerning ' + memberName(G, res.target) : '') + (res.against && res.against !== res.target ? ' and ' + memberName(G, res.against) : ''), { fontWeight: '600' }));
  for (const x of res.remarks || []) doc.append(line(memberName(G, x.id) + ': ' + x.t, { ...small, fontStyle: 'italic' }));
  const row = el('div', { class: 'acts' });
  row.append(button('Hear the ambassadors', () => { unRemarks(G, res.id, 3); redraw(); }));
  row.append(button('Call the roll-call vote', () => { const v = unVote(G, res.id, { chamber }); msg.text = v.line + (v.effects?.length ? ' ' + v.effects.join(' ') : ''); redraw(); }, 'primary'));
  row.append(button('Withdraw', () => { unWithdraw(G, res.id); redraw(); }));
  doc.append(row);
}

function chamberSheet(G, chamber) {
  ensureUN(G);
  if (!G.ui?.sheet) return Promise.resolve(unDossier(G));
  return G.ui.sheet((doc, done) => {
    const msg = { text: '' };
    let kind = chamber === 'SC' ? 'ceasefire' : 'ceasefire', target = null;
    const redraw = () => {
      doc.replaceChildren(); doc.dataset.timestop = '1';
      const D = unDossier(G);
      doc.append(el('div', { class: 'kick' }, chamber === 'SC' ? 'The United Nations · Security Council' : 'The United Nations · General Assembly'));
      doc.append(el('h2', null, chamber === 'SC' ? 'The Security Council in session' : D.session.label));
      doc.append(line('UN standing ' + Math.round(D.standing) + ' · vetoes cast ' + D.vetoes + (D.lastVoteDay ? ' · last vote day ' + D.lastVoteDay : '')));
      if (msg.text) doc.append(line(msg.text, { ...small, color: 'var(--gold)', fontWeight: '600' }));
      doc.append(head(chamber === 'SC' ? 'Wars and crises before the Council' : 'Wars under way'));
      if (!D.wars.length) doc.append(line('No war is under way. The peace holds.'));
      for (const w of D.wars) doc.append(line(w.aName + ' and ' + w.bName + ' are at war.'));
      const active = unActiveResolution(G);
      if (active) resolutionPanel(G, doc, redraw, chamber, msg);
      else {
        doc.append(head('Table a resolution'));
        const kinds = chamber === 'SC' ? SC_KINDS : GA_KINDS;
        const kr = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px' } });
        for (const k of kinds) kr.append(button(UN_KINDS[k].t, () => { kind = k; redraw(); }, k === kind ? 'primary' : ''));
        doc.append(kr);
        const tr = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' } });
        tr.append(button('No particular nation', () => { target = null; redraw(); }, target ? '' : 'primary'));
        for (const m of D.members) tr.append(button(m.name, () => { target = m.id; redraw(); }, target === m.id ? 'primary' : ''));
        doc.append(tr);
        doc.append(button('Table: ' + UN_KINDS[kind].t, () => { const res = unPropose(G, { kind, chamber, target }); msg.text = res.code + ' is tabled: ' + res.title + '.'; redraw(); }, 'primary'));
      }
      memberTable(G, doc);
      if (D.territorialRulings.length) { doc.append(head('Territorial rulings')); for (const x of D.territorialRulings.slice(-6).reverse()) doc.append(line(x.id + ' · ' + x.zone + ' · ' + (x.a ? memberName(G, x.a) : '') + (x.b ? ' / ' + memberName(G, x.b) : '') + ' · day ' + x.day)); }
      if (D.past.length) { doc.append(head('Resolutions voted')); for (const x of D.past.slice(0, 8)) doc.append(line(x.code + ' · ' + x.title + ' · ' + x.status + (x.aye != null ? ' (' + x.aye + '/' + x.nay + '/' + x.abstain + ')' : ''))); }
      doc.append(el('div', { class: 'acts' }, button('Leave the hall', () => done(null))));
    };
    redraw();
  });
}

export function unGeneralAssemblySheet(G) { return chamberSheet(G, 'GA'); }
export function unSecurityCouncilSheet(G) { return chamberSheet(G, 'SC'); }

export function unRostrumSpeech(G, topic = null) {
  ensureUN(G);
  if (!G.ui?.sheet) return Promise.resolve(topic ? unSpeak(G, topic) : { topics: { ...ROSTRUM_TOPICS } });
  return G.ui.sheet((doc, done) => {
    let result = null;
    const redraw = () => {
      doc.replaceChildren(); doc.dataset.timestop = '1';
      doc.append(el('div', { class: 'kick' }, 'The United Nations · the rostrum of ' + UN_HALL));
      doc.append(el('h2', null, 'Address the General Assembly'));
      if (!result) {
        doc.append(line('Choose the subject of your address.'));
        const row = el('div', { class: 'acts' });
        for (const [k, t] of Object.entries(ROSTRUM_TOPICS)) row.append(button(t, () => { result = unSpeak(G, k); redraw(); }));
        doc.append(row);
      } else {
        doc.append(line(result.text, { fontWeight: '600' }));
        doc.append(head('How the delegations received it'));
        for (const x of result.reactions) doc.append(line(x.speaker + ' (' + x.name + '): ' + x.text));
        doc.append(line('UN standing now ' + Math.round(result.standing) + '.'));
      }
      doc.append(el('div', { class: 'acts' }, button('Step down', () => done(result))));
    };
    redraw();
  });
}

export default { ensureUN, unDossier, unOverview, unGeneralAssemblySheet, unSecurityCouncilSheet, unRostrumSpeech, unTick, unPropose, unVote, unRemarks, unSpeak, unMembers, unWars, unEndWar, startUN };

// ------------------------------------------------------------------ Additive UN Depth: Memory, Blocs, Committee, Veto Fallout, Compliance
const MAX_MEM_VOTES = 24;
const MAX_COMPLIANCE = 24;
const BLOC_MAP = {
  us: 'republic_aligned',
  marches: 'maritime_trade',
  horn: 'maritime_trade',
  isles: 'maritime_trade',
  reach: 'continental_security',
  pale: 'northern_compact',
  rift: 'non_aligned',
};

export function delegateBlocOf(id) {
  if (BLOC_MAP[id]) return BLOC_MAP[id];
  const r = rng('unbloc:' + String(id || 'x'));
  const pool = ['maritime_trade', 'continental_security', 'non_aligned', 'northern_compact'];
  return pool[Math.floor(r() * pool.length)];
}

export function ensureDelegateMemory(u, id) {
  if (!u || !id) return null;
  u.delegateMemory ||= {};
  let m = u.delegateMemory[id];
  if (!m) {
    m = u.delegateMemory[id] = {
      id,
      bloc: delegateBlocOf(id),
      votes: [],
      grudges: {},
      gratitude: {},
      complianceScore: 82,
      vetoesCast: 0,
    };
  }
  return m;
}

function delegateMemoryModifier(u, memberId, res) {
  if (!u || !memberId || !res) return 0;
  const mem = u.delegateMemory?.[memberId];
  if (!mem) return 0;
  let mod = 0;
  const sp = res.sponsor || 'us';
  // Grudges and gratitude toward sponsor
  if (mem.grudges?.[sp]) mod -= clamp(mem.grudges[sp] * 4, 0, 16);
  if (mem.gratitude?.[sp]) mod += clamp(mem.gratitude[sp] * 3, 0, 12);
  // Bloc solidarity with sponsor
  if (delegateBlocOf(sp) === mem.bloc) mod += 5;
  // Consistency with recent votes on same resolution kind
  const prior = (mem.votes || []).filter((v) => v.kind === res.kind);
  if (prior.length) {
    const ayes = prior.filter((v) => v.vote === 'aye').length;
    mod += ((ayes / prior.length) - 0.5) * 8;
  }
  // Committee endorsement boost if reviewed in committee
  if (res.committeeReport?.favorable) mod += 5;
  else if (res.committeeReport && !res.committeeReport.favorable) mod -= 4;
  return r1(clamp(mod, -22, 22));
}

function vetoReasonFor(G, vetoerId, res) {
  const name = memberName(G, vetoerId);
  if (res.target === vetoerId) return `${name} invokes Article III against measures directly encroaching upon its sovereign jurisdiction.`;
  if (res.kind === 'sanctions') return `${name} rejects coercive commercial sanctions as destabilizing to regional trade and treaty obligations.`;
  if (res.kind === 'peacekeeping' || res.kind === 'border') return `${name} objects to external territorial mandates without prior bilateral consent of the affected realms.`;
  return `${name} casts a formal Security Council veto citing vital national security interests under Article III.`;
}

function updateDelegateMemories(u, res, R, day) {
  if (!u || !R?.votes) return;
  const sp = res.sponsor || 'us';
  for (const row of R.votes) {
    const mem = ensureDelegateMemory(u, row.id);
    if (!mem) continue;
    mem.votes.unshift({ code: res.code, kind: res.kind, day, vote: row.vote, sponsor: sp, status: res.status });
    if (mem.votes.length > MAX_MEM_VOTES) mem.votes.length = MAX_MEM_VOTES;
    if (R.vetoBy === row.id) mem.vetoesCast = (mem.vetoesCast || 0) + 1;
    // If someone vetoed a resolution this delegate supported, record a grudge
    if (R.vetoBy && R.vetoBy !== row.id && row.vote === 'aye') {
      mem.grudges[R.vetoBy] = clamp((mem.grudges[R.vetoBy] || 0) + 2, 0, 10);
    }
    // If a member voted for sanctions against this delegate, record grudge
    if (res.kind === 'sanctions' && res.target === row.id && sp !== row.id) {
      mem.grudges[sp] = clamp((mem.grudges[sp] || 0) + 3, 0, 10);
    }
    // If a member voted aye on a resolution sponsored by this delegate, record gratitude
    if (row.id !== sp && row.vote === 'aye' && res.status === 'adopted') {
      const spMem = ensureDelegateMemory(u, sp);
      if (spMem) spMem.gratitude[row.id] = clamp((spMem.gratitude[row.id] || 0) + 1, 0, 10);
    }
  }
}

export function unCommitteeReview(G, resId = null) {
  const u = ensureUN(G);
  if (!u) return { ok: false, line: 'UN unavailable.' };
  const res = resId ? findRes(u, resId) : unActiveResolution(G);
  if (!res || res.status !== 'tabled') return { ok: false, line: 'No tabled resolution to refer to committee.' };
  const day = dayOf(G);
  const cmte = committeeForKind(res.kind);
  const r = rng('uncmte:' + res.code + ':' + day + ':' + unSalt(G));
  const members = unMembers(G);
  let aye = 0, nay = 0, abstain = 0;
  for (const m of members) {
    const sc = delegateMemoryModifier(u, m.id, res) + (r() - 0.46) * 26;
    if (sc >= 4) aye++; else if (sc <= -8) nay++; else abstain++;
  }
  const amendments = [
    'added a thirty-day Secretariat verification clause',
    'clarified Article I sovereign-ratification safeguards',
    'inserted humanitarian grain and medical exemptions',
    'established a joint neutral observer panel',
  ];
  const amendment = amendments[Math.floor(r() * amendments.length)];
  const favorable = aye >= nay;
  res.committee = { id: cmte.id, num: cmte.num, name: cmte.name, stage: 'reported' };
  res.committeeReport = { day, committee: `${cmte.num} (${cmte.name})`, aye, nay, abstain, favorable, amendment };
  if (res.document && Array.isArray(res.document.operative)) {
    res.document.committeeAmendment = amendment;
  }
  charterCall('recordUNCommitteeReport', G, { day, code: res.code, committee: res.committeeReport.committee, aye, nay, amendment });
  return { ok: true, res, report: res.committeeReport };
}

export function unEmergencyReferral(G, resId) {
  const u = ensureUN(G);
  if (!u) return { ok: false, line: 'UN unavailable.' };
  const prev = findRes(u, resId);
  if (!prev || prev.status !== 'vetoed') return { ok: false, line: 'Only a vetoed Security Council resolution can be referred under Uniting for Peace.' };
  const res = unPropose(G, {
    kind: prev.kind,
    chamber: 'GA',
    target: prev.target,
    against: prev.against,
    sponsor: 'us',
    title: `Emergency Assembly Referral: ${prev.title}`,
  });
  return { ok: true, res };
}

function registerComplianceMandate(G, u, res, day) {
  if (!u || !res) return;
  u.compliance ||= [];
  u.compliance.unshift({
    code: res.code,
    kind: res.kind,
    title: res.title,
    target: res.target || 'all',
    against: res.against || null,
    adoptedDay: day,
    dueDay: day + 30,
    untilDay: day + 180,
    lastAuditDay: day,
    status: 'compliant',
    violations: 0,
    note: 'Mandate entered into force; Secretariat monitoring active.',
  });
  if (u.compliance.length > MAX_COMPLIANCE) u.compliance.length = MAX_COMPLIANCE;
}

export function unComplianceAudit(G) {
  const u = ensureUN(G);
  if (!u || !Array.isArray(u.compliance) || !u.compliance.length) return [];
  const day = dayOf(G);
  const wars = warsNow(G);
  const audited = [];
  for (const c of u.compliance) {
    if (day > c.untilDay) { c.status = 'expired'; continue; }
    if (day - (c.lastAuditDay || 0) < 10) continue;
    c.lastAuditDay = day;
    let violated = false;
    if (c.kind === 'ceasefire' && c.target && c.against && atWarWith(wars, c.target, c.against)) violated = true;
    if (c.kind === 'peacekeeping' && c.target && warsOfMember(wars, c.target).length > 0) violated = true;
    if (violated) {
      c.violations = (c.violations || 0) + 1;
      c.status = 'non_compliant';
      c.note = `Hostilities persist in breach of ${c.code}; Secretariat has issued a formal notice of non-compliance.`;
      if (c.target && c.target !== 'all') {
        const mem = ensureDelegateMemory(u, c.target);
        if (mem) mem.complianceScore = clamp((mem.complianceScore ?? 80) - 6, 0, 100);
      }
    } else {
      c.status = 'compliant';
      c.note = `All parties verified in adherence to ${c.code} as of Day ${day}.`;
      if (c.target && c.target !== 'all') {
        const mem = ensureDelegateMemory(u, c.target);
        if (mem) mem.complianceScore = clamp((mem.complianceScore ?? 80) + 1, 0, 100);
      }
    }
    audited.push(c);
    charterCall('recordUNComplianceReport', G, { day, code: c.code, title: c.title, target: c.target === 'all' ? 'Member States' : memberName(G, c.target), status: c.status, note: c.note });
  }
  return audited;
}

export function unResolutionDocument(G, resId = null) {
  const u = ensureUN(G);
  if (!u) return null;
  const res = resId ? findRes(u, resId) : (unActiveResolution(G) || u.resolutions[0] || null);
  if (!res) return null;
  if (!res.document) {
    res.document = generateResolutionText(G, {
      ...res,
      sponsorName: memberName(G, res.sponsor),
      targetName: res.target ? memberName(G, res.target) : null,
      againstName: res.against ? memberName(G, res.against) : null,
    });
  }
  return res.document;
}

// ------------------------------------------------------------------ Autonomous UN Delegates Daily Tick
function logUNAuto(G, u, actor, action, why, day) {
  const rec = { day, arena: 'un', actor: String(actor).slice(0, 80), action: String(action).slice(0, 160), why: String(why).slice(0, 180) };
  u.autonomousLog ||= [];
  u.autonomousLog.unshift(rec);
  if (u.autonomousLog.length > 48) u.autonomousLog.length = 48;
  const s = G?.career?.s;
  if (s) {
    s.autonomousLog ||= [];
    s.autonomousLog.unshift(rec);
    if (s.autonomousLog.length > 80) s.autonomousLog.length = 80;
  }
  return rec;
}

export function unAutonomousTick(G) {
  const u = ensureUN(G);
  if (!u) return [];
  const day = dayOf(G);
  if (u.lastAutoDay === day) return [];
  u.lastAutoDay = day;
  const r = rng('unauto:' + day + ':' + unSalt(G));
  const members = unMembers(G).filter((m) => !m.republic);
  if (!members.length) return [];
  const events = [];

  // 1. If a tabled resolution has waited >= 2 days, delegates review it in committee and bring it to a vote
  const active = unActiveResolution(G);
  if (active && active.status === 'tabled') {
    if (!active.committeeReport && day - (active.day || day) >= 1) {
      const cr = unCommitteeReview(G, active.id);
      if (cr.ok) {
        events.push(logUNAuto(G, u, cr.report.committee, `Reported ${active.code} ("${active.title}") out of committee (${cr.report.aye}-${cr.report.nay})`, `Delegates amended the draft (${cr.report.amendment}) to build plenary support.`, day));
      }
    } else if (day - (active.day || day) >= 2 && r() < 0.65) {
      const vr = unVote(G, active.id);
      if (vr.ok) {
        events.push(logUNAuto(G, u, active.chamber === 'SC' ? 'Security Council' : 'General Assembly', `Voted on ${active.code}: ${vr.status} (${vr.aye} aye, ${vr.nay} nay, ${vr.abstain} abstain)`, vr.vetoBy ? `Blocked by permanent-member veto from ${memberName(G, vr.vetoBy)}.` : `Applied ${vr.voteRule || 'Charter voting rules'}.`, day));
        // Autonomous Uniting for Peace reaction if vetoed
        if (vr.status === 'vetoed' && r() < 0.55) {
          const em = unEmergencyReferral(G, active.id);
          if (em.ok) {
            events.push(logUNAuto(G, u, 'General Assembly Coalition', `Invoked Uniting for Peace on ${active.code} -> ${em.res.code}`, `Delegations bypassed the Security Council deadlock following ${memberName(G, vr.vetoBy)}'s veto.`, day));
          }
        }
      }
    }
    return events;
  }

  // 2. Otherwise, a foreign delegation autonomously drafts & tables its own resolution based on its bloc & motives
  if (!active && r() < 0.28) {
    const sponsor = members[Math.floor(r() * members.length)];
    const mem = ensureDelegateMemory(u, sponsor.id);
    const wars = warsNow(G);
    let kind = 'maritime', chamber = 'GA', target = null, against = null, why = '';
    if (wars.length) {
      kind = 'ceasefire'; chamber = 'SC'; target = wars[0].a; against = wars[0].b;
      why = `Active hostilities between ${memberName(G, target)} and ${memberName(G, against)} threatened regional trade.`;
    } else if (mem && Object.keys(mem.grudges || {}).length) {
      const rival = Object.keys(mem.grudges).sort((a, b) => (mem.grudges[b] || 0) - (mem.grudges[a] || 0))[0];
      kind = 'sanctions'; chamber = 'SC'; target = rival;
      why = `Persistent diplomatic grievances (${mem.grudges[rival]}) led ${sponsor.name} to seek Council pressure.`;
    } else if (mem?.bloc === 'maritime_trade') {
      kind = r() > 0.5 ? 'maritime' : 'tariff'; chamber = 'GA';
      why = `The Maritime Trade bloc pushed open sea lanes and tariff ceilings.`;
    } else {
      kind = r() > 0.5 ? 'corridor' : 'arms'; chamber = 'GA';
      why = `${sponsor.name} sought multilateral safeguards under its ${mem?.bloc || 'non_aligned'} posture.`;
    }
    const res = unPropose(G, { kind, chamber, sponsor: sponsor.id, target, against });
    events.push(logUNAuto(G, u, sponsor.delegate ? `${sponsor.delegate.title} ${sponsor.delegate.name} (${sponsor.name})` : sponsor.name, `Tabled ${res.code}: "${res.title}" in the ${chamber === 'SC' ? 'Security Council' : 'General Assembly'}`, why, day));
  }
  return events;
}

// F4: Belligerent ceasefire decision (accept, delay, or break) from motives, standing, and compliance score
export function ceasefireResponse(G, a, b, res) {
  const u = ensureUN(G), s = G.career.s;
  const evalSide = (id) => {
    if (id === 'us') return { id, decision: 'accept', score: 0.9 };
    const mem = ensureDelegateMemory(u, id);
    const comp = (mem?.complianceScore ?? 75) / 100;
    const rel = stanceBetween(G, id, res?.sponsor || 'us') / 120;
    const lean = leanOf(G, id);
    const r = rng('cf:' + id + ':' + (res?.code || '0') + ':' + s.day + ':' + unSalt(G))();
    const p = clamp(0.55 + comp * 0.25 + rel * 0.18 + (lean === 'arms' ? -0.14 : 0.06) + (res?.chamber === 'SC' ? 0.10 : 0), 0.15, 0.95);
    if (r < p) return { id, decision: 'accept', score: r1(p) };
    if (r < Math.min(0.96, p + 0.22)) return { id, decision: 'delay', score: r1(p) };
    return { id, decision: 'break', score: r1(p) };
  };
  const ra = evalSide(a), rb = evalSide(b);
  if (ra.decision === 'break' || rb.decision === 'break') {
    const holdout = ra.decision === 'break' ? a : b;
    const mem = ensureDelegateMemory(u, holdout);
    if (mem) mem.complianceScore = clamp((mem.complianceScore ?? 80) - 10, 0, 100);
    return { outcome: 'broken', holdout, sides: [ra, rb] };
  }
  if (ra.decision === 'delay' || rb.decision === 'delay') {
    const holdout = ra.decision === 'delay' ? a : b;
    return { outcome: 'delayed', holdout, sides: [ra, rb] };
  }
  return { outcome: 'accepted', holdout: null, sides: [ra, rb] };
}
