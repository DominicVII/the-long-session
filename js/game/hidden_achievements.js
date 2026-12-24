// Hidden Achievements.
// The player never sees how many achievements exist, and never sees a locked list. Only an achievement that has been
// earned ever appears, with a subtle toast at the moment it is unlocked. Earned achievements are saved in
// G.career.s.hiddenAchievements.
//
// The Founder's Pin: earned by keeping leadership approval between 98 and 100 for one full term. Each consecutive full
// term completed at 98-100% stacks another star on the pin. A term that falls outside 98-100 breaks the run of
// consecutive terms. An existing long-running Sovereign / First Consul save (day >= 500) is seeded with a baseline of
// 2 stars; every new player starts at 0. Every star beyond the baseline must be earned by consecutive full terms.
//
// Medals of Honor (military valor) and Civilian Medals of Honor: ultra-rare, awarded only for a specific, verified
// extraordinary act recorded in the world record. A nomination is not an award: Congress reviews the verified evidence
// and formally votes to certify that the act occurred and meets the strict standard. Only a certified vote awards it.
import { bus, clamp } from '../util.js';

const S = (G) => G?.career?.s;
const LEADER = new Set(['sov', 'pres', 'fc']);

// the catalogue is private: nothing here is ever listed to the player before it is earned
const CATALOGUE = {
  founders_pin: { name: "The Founder's Pin" },
  moh_military: { name: 'Medal of Honor', kind: 'military' },
  cmoh_military: { name: 'Congressional Medal of Honor', kind: 'military' },
  pmoh_military: { name: 'Presidential Medal of Honor', kind: 'military' },
  rmoh_military: { name: 'Republic Medal of Honor', kind: 'military' },
  moh_civilian: { name: 'Civilian Medal of Honor', kind: 'civilian' },
  cmoh_civilian: { name: 'Congressional Civilian Medal of Honor', kind: 'civilian' },
  pmoh_civilian: { name: 'Presidential Civilian Medal of Honor', kind: 'civilian' },
  rmoh_civilian: { name: 'Republic Civilian Medal of Honor', kind: 'civilian' },
};

export function hiddenOf(G) {
  const s = S(G); if (!s) return null;
  if (!s.hiddenAchievements || s.hiddenAchievements.v !== 1) s.hiddenAchievements = { v: 1, earned: {}, pin: null, reviews: [] };
  const H = s.hiddenAchievements;
  H.earned ||= {}; H.reviews ||= [];
  if (!H.pin) {
    const veteran = (s.day || 0) >= 500 && LEADER.has(s.office);
    H.pin = { stars: veteran ? 2 : 0, baseline: veteran ? 2 : 0, streak: 0, term: null, seeded: 1 };
    if (veteran) H.earned.founders_pin = { d: s.day, stars: 2, baseline: 1 };
  }
  return H;
}

function toast(G, text) { try { G.ui?.toast?.(text, 'gold'); } catch (e) { } }

// only earned achievements are ever returned
export function unlockedAchievements(G) {
  const H = hiddenOf(G); if (!H) return [];
  return Object.entries(H.earned).map(([k, e]) => ({ key: k, name: k === 'founders_pin' ? CATALOGUE.founders_pin.name + ' ' + '★'.repeat(Math.max(1, H.pin?.stars || e.stars || 1)) : (CATALOGUE[k]?.name || k), day: e.d }));
}

// ------------------------------------------------------------------ The Founder's Pin
function termKey(G) {
  const s = S(G);
  return LEADER.has(s.office) ? s.office + ':' + (s.offTerms?.[s.office] ?? 0) + ':' + (s.officeSince ?? 0) : null;
}
function inBand(s) { const a = +s.approval; return a >= 98 && a <= 100; }

export function trackFoundersPin(G) {
  const H = hiddenOf(G); if (!H) return;
  const s = S(G), P = H.pin, key = termKey(G), day = s.day || 0;
  if (!P.term) {
    if (key) P.term = { key, from: day, ok: inBand(s), last: day };
    P.lastOffice = s.office;
    return;
  }
  // sample approval while the term runs
  if (key === P.term.key) { if (!inBand(s)) P.term.ok = false; P.term.last = day; return; }
  // the term ended: it counts as full only if the leader stayed in the same leadership office into a new term
  const prevOffice = P.term.key.split(':')[0];
  // stayed on into a new term, or lost/left at the election that ended the term (a full term served either way)
  const endedAtElection = !key && (s.races || []).some((x) => x.seeking === prevOffice && Math.abs((s.day || 0) - (x.d || 0)) <= 3);
  const completedFull = (!!key && key !== P.term.key && s.office === prevOffice) || endedAtElection;
  if (completedFull && P.term.ok) {
    P.streak++;
    P.stars++;
    const first = !H.earned.founders_pin;
    H.earned.founders_pin = { d: day, stars: P.stars };
    toast(G, (first ? "Hidden achievement: The Founder's Pin " : "The Founder's Pin ") + '★'.repeat(P.stars));
    G.career?.log?.("The Founder's Pin: " + '★'.repeat(P.stars) + ' (' + P.streak + ' consecutive full term' + (P.streak === 1 ? '' : 's') + ' at 98-100% approval).', 'career');
  } else {
    P.streak = 0;   // a term outside 98-100, or leaving office, breaks the consecutive run; stars already earned stay
  }
  P.term = key ? { key, from: day, ok: inBand(s), last: day } : null;
}

// ------------------------------------------------------------------ Medals of Honor: evidence, then Congressional certification
// A qualifying act must be a specific recorded deed with witnesses, in extreme danger, with lives saved or the Republic
// defended. Generic service, participation, ribbons for attendance, or office held never qualify.
const MIL_ACT = /\b(under fire|under enemy fire|in combat|during the battle|battle of|bombardment|shelling)\b/i;
const CIV_ACT = /\b(fire|burning|blaze|flood|collapse|collapsed|drowning|sinking|wreck|riot|explosion|plague|epidemic)\b/i;
const SAVED = /\b(saved|rescued|pulled|carried|dragged)\b.*\b(lives|life|children|child|men|woman|man|family|crew|wounded|passengers|people)\b/i;
const DEFENCE = /\b(defen[cs]e of the Republic|held the line|held the bridge|held the fort|repelled)\b/i;
const RISK = /\b(at the risk of (his|her|their) own life|risking (his|her|their) own life|wounded|despite (his|her|their) wounds|grievously)\b/i;

function records(G) {
  const s = S(G), out = [];
  for (const d of s.deeds || []) out.push({ d: d.day, t: String(d.t || ''), src: 'deed', w: d.d });
  for (const m of s.milestones || []) out.push({ d: m.d, t: String(m.t || ''), src: 'milestone' });
  for (const p of s.military?.people || []) if (p.n === G.seed?.you?.name) for (const h of p.hist || []) out.push({ d: h.d, t: String(h.t || ''), src: 'service record' });
  for (const l of s.log || []) if (l && typeof l === 'object') out.push({ d: l.d ?? l.day, t: String(l.t || l.text || ''), src: 'log' });
  return out;
}

export function findValorEvidence(G) {
  const found = [];
  for (const r of records(G)) {
    const witnessed = /\b(witness|witnessed|witnesses|reported by|attested)\b/i.test(r.t) || r.src === 'service record';
    if (!witnessed) continue;
    if (MIL_ACT.test(r.t) && (SAVED.test(r.t) || DEFENCE.test(r.t)) && RISK.test(r.t)) found.push({ ...r, kind: 'military' });
    else if (CIV_ACT.test(r.t) && SAVED.test(r.t) && RISK.test(r.t)) found.push({ ...r, kind: 'civilian' });
  }
  return found;
}

// which medal fits the certified act: the strictest grade for the gravest verified act
function medalFor(ev) {
  const t = ev.t;
  const grave = (t.match(/\b(lives|children|crew|wounded|family|passengers|people)\b/gi) || []).length + (DEFENCE.test(t) ? 1 : 0);
  if (ev.kind === 'military') return grave >= 3 ? 'rmoh_military' : grave === 2 ? 'cmoh_military' : /president|sovereign|consul/i.test(t) ? 'pmoh_military' : 'moh_military';
  return grave >= 3 ? 'rmoh_civilian' : grave === 2 ? 'cmoh_civilian' : /president|sovereign|consul/i.test(t) ? 'pmoh_civilian' : 'moh_civilian';
}

// Congress reviews: members weigh the verified evidence on its merits. No acclamation, no favouritism: the player's
// approval and office do not enter the vote. Certification needs a two-thirds vote of the members who examined it.
function congressVote(G, review) {
  const s = S(G);
  const members = (G.seed?.members || G.seed?.house || []).length || 60;
  let yes = 0;
  const ev = review.evidence;
  const strength = clamp(0.45 + (SAVED.test(ev.t) ? 0.2 : 0) + (RISK.test(ev.t) ? 0.2 : 0) + (DEFENCE.test(ev.t) ? 0.1 : 0) + (ev.src === 'service record' ? 0.05 : 0), 0, 1);
  let a = (review.d * 2654435761 + ev.t.length * 40503) >>> 0;
  const rnd = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < members; i++) if (rnd() < strength) yes++;
  return { yes, no: members - yes, certified: yes >= Math.ceil(members * 2 / 3), members, day: s.day };
}

export function reviewMedals(G) {
  const H = hiddenOf(G); if (!H) return;
  const s = S(G);
  for (const ev of findValorEvidence(G)) {
    const id = ev.kind + ':' + ev.d + ':' + ev.t.slice(0, 60);
    if (H.reviews.some((r) => r.id === id)) continue;
    H.reviews.push({ id, d: s.day, kind: ev.kind, evidence: { d: ev.d, t: ev.t.slice(0, 200), src: ev.src }, status: 'before Congress', voteOn: (s.day || 0) + 7 });
  }
  for (const r of H.reviews) {
    if (r.status !== 'before Congress' || (s.day || 0) < r.voteOn) continue;
    const v = congressVote(G, r);
    r.vote = { yes: v.yes, no: v.no };
    if (!v.certified) { r.status = 'not certified'; continue; }
    r.status = 'certified';
    const k = medalFor({ ...r.evidence, kind: r.kind });
    if (H.earned[k]) continue;
    H.earned[k] = { d: s.day, evidence: r.evidence.t, vote: r.vote };
    toast(G, 'Hidden achievement: ' + CATALOGUE[k].name + ', certified by Congress ' + v.yes + ' to ' + v.no);
    G.career?.log?.('Congress certified the ' + CATALOGUE[k].name + ' by ' + v.yes + ' to ' + v.no + '.', 'career');
  }
  if (H.reviews.length > 20) H.reviews.length = 20;
}

let started = false, G0 = null;
export function hiddenDay(G) {
  try { trackFoundersPin(G); } catch (e) { console.warn('founders pin', e); }
  try { reviewMedals(G); } catch (e) { console.warn('medal review', e); }
}
export function startHiddenAchievements(G) {
  if (!S(G)) return;
  hiddenOf(G);
  G0 = G;
  if (started) return; started = true;
  bus.on('newday', () => setTimeout(() => hiddenDay(G0), 40));
  // approval moves within the day too; sample it lightly so a dip below 98 is not missed
  let last = 0;
  (G.tickers ||= []).push(() => { const t = performance.now(); if (t - last < 15000) return; last = t; try { const P = hiddenOf(G0)?.pin; if (P?.term && !inBand(S(G0))) P.term.ok = false; } catch (e) { } });
}
