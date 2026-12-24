// Geopolitics: every nation on the continent, ours included, plays the same game on the world clock.
// Each nation has its own economy, army, institutions and science, and its own ambitions. Each day the nations deal
// with each other on their own: trade pacts, treaties, alliances, border disputes, sanctions, espionage and scientific
// rivalry, mediation, and sometimes war. No nation waits for anyone. A nation's standing rises or falls with how it is
// governed and how it performs; nothing collapses on a timer, and a strong, well-governed power can last indefinitely.
// Weak, badly governed powers stagnate and can fracture, and new powers rise out of the fractures. Every nation pursues
// science: a Scientist Academy, self-learning and self-replicating systems, parallel and quantum computing, and the
// poaching of scientists, and turns breakthroughs into money, standing and leverage.
// Whoever holds diplomatic authority in our republic (the Sovereign, or the head of the government) can act directly:
// propose a pact, a treaty, an alliance or a research exchange, condemn a nation, mediate a quarrel, or sanction.
import { clamp, rng, bus, el } from '../util.js';
import { REALMS } from './state.js';

const cap = (t) => String(t || '').charAt(0).toUpperCase() + String(t || '').slice(1);
const pk = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
const pick = (r, a) => a[Math.floor(r() * a.length)];
const r2 = (x) => Math.round(x * 100) / 100;

// starting tempers of the founding nations: economy, army, institutions, science, and what each leans toward
const SEED = {
  us:      { e: 62, m: 55, i: 64, s: 58, lean: 'balance' },
  reach:   { e: 58, m: 60, i: 55, s: 42, lean: 'arms' },
  marches: { e: 52, m: 45, i: 66, s: 48, lean: 'trade' },
  horn:    { e: 70, m: 48, i: 56, s: 52, lean: 'trade' },
  pale:    { e: 55, m: 72, i: 50, s: 50, lean: 'arms' },
  rift:    { e: 46, m: 44, i: 48, s: 40, lean: 'science' },
  isles:   { e: 54, m: 50, i: 58, s: 46, lean: 'trade' },
};
const NEW_NAMES = ['the Grey Coast', 'the Amber Union', 'the Northwater League', 'the Verdant Compact', 'the Iron Cantons', 'the Lantern Republic', 'the Copper Dominion', 'the Tidewater Federation'];
export const ACT = {
  trade: { t: 'a trade pact', days: 120 }, treaty: { t: 'a treaty of friendship', days: 180 }, alliance: { t: 'an alliance', days: 240 },
  research: { t: 'a research exchange', days: 150 }, border: { t: 'a border dispute' }, sanction: { t: 'sanctions', days: 60 },
  spy: { t: 'espionage' }, condemn: { t: 'a condemnation' }, mediate: { t: 'a mediation' }, war: { t: 'war' }, peace: { t: 'peace' },
};

export function geoOf(G) {
  const s = G.career.s;
  if (!s.geo) {
    const g = s.geo = { v: 1, d: s.day, n: {}, rel: {}, pact: [], war: [], news: [], pend: [], born: 0, flow: {} };
    const r = rng('geo:init:' + (G.seed.from?.seedNo ?? 0));
    for (const k of ['us', ...Object.keys(REALMS)]) {
      const S = SEED[k] || { e: 50, m: 50, i: 50, s: 45, lean: 'balance' }, j = () => Math.round((r() - 0.5) * 8);
      g.n[k] = { e: S.e + j(), m: S.m + j(), i: S.i + j(), s: S.s + j(), lean: S.lean, ac: 0, ln: 0, rp: 0, pr: 0, qt: 0, sc: 20 + Math.round(r() * 15), p0: 0, hist: [], st: 'steady', since: s.day, born: null };
    }
    const ks = Object.keys(g.n);
    for (let a = 0; a < ks.length; a++) for (let b = a + 1; b < ks.length; b++) {
      const x = ks[a], y = ks[b];
      // our own standing with each realm is the standing the diplomacy already keeps
      g.rel[pk(x, y)] = x === 'us' || y === 'us' ? Math.round(s.realms?.[x === 'us' ? y : x] ?? 0) : Math.round((r() - 0.5) * 60);
    }
    for (const k of ks) g.n[k].p0 = power(g.n[k]);
    // the world did not begin today: run it forward quietly without altering saved player standings
    const savedRealms = s.realms ? { ...s.realms } : null;
    const back = Math.min(240, Math.max(0, s.day - 1));
    for (let d = s.day - back; d < s.day; d++) { try { step(G, g, d, true); } catch (e) { console.warn('geopolitics warm-up', e); break; } }
    if (savedRealms) s.realms = savedRealms;
    readOurs(G, g);
    g.news = g.news.slice(0, 12);
  }
  return s.geo;
}
export const nameOf = (G, k) => (k === 'us' ? cap(G.seed.nation?.name || 'the Republic') : G.career.s.geo?.n?.[k]?.name || cap(REALMS[k] || k));
const live = (g) => Object.keys(g.n).filter((k) => !g.n[k].dead);
export function power(N) { const sci = N.s * 0.6 + (N.ac ? 6 : 0) + N.ln * 0.06 + N.rp * 0.05 + N.pr * 0.05 + N.qt * 0.08; return r2(N.e * 0.3 + N.m * 0.25 + N.i * 0.25 + sci * 0.2); }
const rel = (g, a, b) => (a === b ? 100 : g.rel[pk(a, b)] ?? 0);
const setRel = (g, a, b, v) => { if (a !== b) g.rel[pk(a, b)] = r2(clamp(v, -100, 100)); };
const addRel = (g, a, b, d) => setRel(g, a, b, rel(g, a, b) + d);
const pactsOf = (g, a, b, t) => g.pact.filter((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a)).filter((p) => !t || p.t === t);
const atWar = (g, a, b) => g.war.some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a));
const warsOf = (g, k) => g.war.filter((w) => w.a === k || w.b === k);
const allies = (g, k) => g.pact.filter((p) => p.t === 'alliance' && (p.a === k || p.b === k)).map((p) => (p.a === k ? p.b : p.a));

function tell(G, t, o = {}) {
  const g = G.career.s.geo, s = G.career.s;
  g.news.unshift({ d: o.day ?? s.day, t, k: o.kind || 'world' }); if (g.news.length > 40) g.news.length = 40;
  if (o.quiet) return;
  if (o.wire !== false) try { G.career.wire(t, o.paper || 'The Wire'); } catch (e) { }
  if (o.dip !== false) try { const d = s.dip; if (d?.news) { d.news.unshift('Day ' + s.day + ': ' + t); if (d.news.length > 30) d.news.length = 30; } } catch (e) { }
}
// our standing with each realm stays the diplomacy system's: geopolitics reads it, and writes back only what its own
// acts changed since it last read, so the drift diplomacy applies is never overwritten
function syncOurs(G, g) {
  const s = G.career.s; if (!s.realms) return;
  for (const k of Object.keys(REALMS)) { if (!g.n[k] || g.n[k].dead) continue; const key = pk('us', k); if (g.rel[key] == null) continue;
    const was = g.seen?.[k]; const d = was == null ? 0 : g.rel[key] - was;
    if (d) s.realms[k] = r2(clamp((s.realms[k] ?? 0) + d, -100, 100));
    g.rel[key] = r2(s.realms[k] ?? g.rel[key]); (g.seen ||= {})[k] = g.rel[key]; }
}
function readOurs(G, g) { const s = G.career.s; if (!s.realms) return; g.seen ||= {}; for (const k of Object.keys(REALMS)) if (g.n[k] && !g.n[k].dead && s.realms[k] != null) { g.rel[pk('us', k)] = r2(s.realms[k]); g.seen[k] = r2(s.realms[k]); } }

// ------------------------------------------------------------------ one act between two nations
export function act(G, a, b, t, o = {}) {
  const g = G.career.s.geo, s = G.career.s, A = g.n[a], B = g.n[b]; if (!A || !B || A.dead || B.dead || a === b) return null;
  const day = o.day ?? s.day, r = rng('geo:act:' + a + b + t + day + (o.salt || '')), na = nameOf(G, a), nb = nameOf(G, b), v = rel(g, a, b);
  const out = { ok: false, t, a, b, line: '' };
  const say = (line, kind, wire) => { out.line = line; if (!o.quiet) tell(G, line, { kind, wire, quiet: o.silent, day }); };
  const pact = (type, days, lift) => { g.pact = g.pact.filter((p) => !(p.t === type && ((p.a === a && p.b === b) || (p.a === b && p.b === a)))); g.pact.push({ a, b, t: type, from: day, until: day + days }); addRel(g, a, b, lift); };
  switch (t) {
    case 'trade': case 'treaty': case 'alliance': case 'research': {
      if (atWar(g, a, b)) { out.line = nb + ' will not sign anything while there is fighting.'; break; }
      if (pactsOf(g, a, b, t).length) { out.line = na + ' and ' + nb + ' already have ' + ACT[t].t + '.'; out.ok = true; break; }
      const need = { trade: -25, treaty: -5, alliance: 30, research: -10 }[t];
      const lev = (power(A) - power(B)) * 0.3 + (o.player ? 4 : 0);
      const chance = clamp(0.5 + (v - need) / 90 + lev / 100, 0.05, 0.95);
      if (r() < chance) {
        pact(t, ACT[t].days, { trade: 8, treaty: 10, alliance: 14, research: 7 }[t]); out.ok = true;
        if (t === 'research') { const lo = A.s < B.s ? A : B, hi = lo === A ? B : A; lo.s = clamp(lo.s + 1.2, 0, 100); hi.s = clamp(hi.s + 0.4, 0, 100); for (const f of ['ln', 'pr', 'qt']) lo[f] = clamp(lo[f] + Math.max(0, hi[f] - lo[f]) * 0.05, 0, 100); }
        if (t === 'trade') { A.e = clamp(A.e + 0.8, 0, 100); B.e = clamp(B.e + 0.8, 0, 100); }
        say(na + ' and ' + nb + ' sign ' + ACT[t].t + '.', t);
      } else { addRel(g, a, b, -2); say(nb + ' declines ' + ACT[t].t + ' with ' + na + (v < need ? '; relations are too cold for it' : '') + '.', t, false); }
      break; }
    case 'border': {
      addRel(g, a, b, -8 - r() * 6); A.m = clamp(A.m + 0.3, 0, 100);
      out.ok = true; say(na + ' and ' + nb + ' dispute the line of their border' + (r() < 0.4 ? '; patrols are reinforced on both sides' : '') + '.', t);
      if (rel(g, a, b) < -70 && !atWar(g, a, b) && r() < 0.25) { const w = act(G, a, b, 'war', { quiet: true, silent: o.silent, day }); if (w?.ok) out.line += ' It comes to fighting.'; }
      break; }
    case 'sanction': {
      if (g.pact.some((p) => p.t === 'sanction' && p.a === a && p.b === b)) { out.line = na + ' already sanctions ' + nb + '.'; break; }
      g.pact = g.pact.filter((p) => !(p.t === 'trade' && ((p.a === a && p.b === b) || (p.a === b && p.b === a))));
      g.pact.push({ a, b, t: 'sanction', from: day, until: day + ACT.sanction.days }); addRel(g, a, b, -12); B.e = clamp(B.e - 1.5, 0, 100); A.e = clamp(A.e - 0.4, 0, 100);
      out.ok = true; say(na + ' imposes sanctions on ' + nb + '.', t); break; }
    case 'spy': {
      const caught = r() < 0.3 + B.i / 400;
      if (caught) { addRel(g, a, b, -10); say(nb + ' catches agents of ' + na + ' inside its scientific offices.', t); }
      else { const gain = 1 + Math.max(0, B.s - A.s) * 0.05 + (B.qt > A.qt ? 0.8 : 0); A.s = clamp(A.s + gain * 0.6, 0, 100); for (const f of ['ln', 'pr', 'qt']) if (B[f] > A[f]) A[f] = clamp(A[f] + (B[f] - A[f]) * 0.06, 0, 100); addRel(g, a, b, -3); say('Papers from the laboratories of ' + nb + ' turn up in the hands of ' + na + '.', t, r() < 0.5); }
      out.ok = true; break; }
    case 'condemn': { addRel(g, a, b, -6); out.ok = true; say(na + ' condemns ' + nb + (o.why ? ' for ' + o.why : '') + '.', t); break; }
    case 'mediate': {
      const c = o.c; if (!c || !g.n[c] || c === a || c === b) { out.line = 'There is no quarrel named to mediate.'; break; }
      const nc = nameOf(G, c);
      if (rel(g, a, b) > -20 && rel(g, a, c) > -20 && r() < 0.7) {
        addRel(g, b, c, 12); addRel(g, a, b, 3); addRel(g, a, c, 3);
        const w = g.war.find((x) => (x.a === b && x.b === c) || (x.a === c && x.b === b)); if (w && r() < 0.6) endWar(G, g, w, na + ' brokers a peace', o);
        out.ok = true; say(na + ' mediates between ' + nb + ' and ' + nc + '; tempers cool.', t);
      } else say('The offer of ' + na + ' to mediate between ' + nb + ' and ' + nc + ' is not taken up.', t, false);
      break; }
    case 'war': {
      if (atWar(g, a, b)) { out.line = na + ' and ' + nb + ' are already at war.'; break; }
      g.war.push({ a, b, since: day, la: 0, lb: 0 }); g.pact = g.pact.filter((p) => !((p.a === a && p.b === b) || (p.a === b && p.b === a)) || p.t === 'sanction');
      setRel(g, a, b, Math.min(v, -75)); out.ok = true; say('War: ' + na + ' and ' + nb + ' are fighting.', 'war');
      for (const al of allies(g, b)) if (al !== a && !atWar(g, a, al) && !g.n[al]?.dead && r() < 0.5) { g.war.push({ a, b: al, since: day, la: 0, lb: 0 }); tell(G, nameOf(G, al) + ' joins the war beside its ally ' + nb + '.', { kind: 'war', quiet: o.silent, day }); }
      break; }
    case 'peace': { const w = g.war.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a)); if (!w) { out.line = na + ' and ' + nb + ' are not at war.'; break; } endWar(G, g, w, 'terms are agreed', o); out.ok = true; out.line = 'Peace between ' + na + ' and ' + nb + '.'; break; }
  }
  if (a === 'us' || b === 'us') syncOurs(G, g);
  return out;
}
function endWar(G, g, w, why, o = {}) {
  const day = o.day ?? G.career.s.day; g.war = g.war.filter((x) => x !== w);
  setRel(g, w.a, w.b, -40); g.pact.push({ a: w.a, b: w.b, t: 'treaty', from: day, until: day + 90, peace: 1 });
  tell(G, 'Peace between ' + nameOf(G, w.a) + ' and ' + nameOf(G, w.b) + ': ' + why + '.', { kind: 'peace', quiet: o.silent, day });
  if (w.a === 'us' || w.b === 'us') syncOurs(G, g);
}

// ------------------------------------------------------------------ science: every nation on its own
function scienceDay(G, g, k, r, day, silent) {
  const N = g.n[k], q = { quiet: silent, day };
  const invest = (N.lean === 'science' ? 1.35 : 1) * (0.5 + N.e / 120) * (0.6 + N.i / 150);
  if (!N.ac && N.s > 38 && r() < 0.02 * invest) { N.ac = day; tell(G, nameOf(G, k) + ' founds a Scientist Academy.', { ...q, kind: 'sci' }); }
  const rate = 0.06 * invest * (N.ac ? 1.4 : 0.8);
  N.s = clamp(N.s + rate * (1 - N.s / 130) + (r() - 0.5) * 0.2, 0, 100);
  const stepF = (f, need, label, gate) => { if (N.s < need || (gate && !gate())) return; const before = N[f]; N[f] = clamp(N[f] + rate * 2.2 * (1 - N[f] / 140), 0, 100);
    for (const m of [25, 50, 75, 100]) if (before < m && N[f] >= m) tell(G, nameOf(G, k) + ': ' + label + ' ' + (m === 100 ? 'mastered' : 'reach ' + m + ' in the hundred') + '.', { ...q, kind: 'sci', wire: m >= 50 }); };
  stepF('pr', 40, 'parallel computing');
  stepF('ln', 48, 'self-learning systems', () => N.pr > 15);
  stepF('rp', 58, 'self-replicating systems', () => N.ln > 30);
  stepF('qt', 62, 'quantum computing', () => N.pr > 30);
  // breakthroughs become money and leverage
  if (N.ln > 50 || N.qt > 50) N.e = clamp(N.e + 0.03, 0, 100);
  // poaching: a nation behind in science courts the scientists of one ahead
  if (r() < 0.03) {
    const others = live(g).filter((x) => x !== k && g.n[x].sc > N.sc + 3 && !atWar(g, k, x));
    if (others.length) { const x = pick(r, others), X = g.n[x], pull = clamp(0.3 + (N.e - X.e) / 150 + (N.ac ? 0.15 : 0), 0.08, 0.8);
      if (r() < pull) { const n = 1 + Math.floor(r() * 3); X.sc = Math.max(4, X.sc - n); N.sc = Math.min(80, N.sc + n); N.s = clamp(N.s + n * 0.25, 0, 100);
        if (r() < 0.5) tell(G, nameOf(G, k) + ' recruits ' + (n === 1 ? 'a scientist' : n + ' scientists') + ' away from ' + nameOf(G, x) + '.', { ...q, kind: 'sci', wire: r() < 0.5 }); addRel(g, k, x, -2); }
    }
  }
  N.sc = clamp(N.sc + (N.ac ? 0.03 : 0) + (r() - 0.5) * 0.2, 4, 80);
}

// ------------------------------------------------------------------ what each nation decides to do, by its own interest
export function holdsAuthority(G) { const s = G.career.s; return s.office === 'sov' || !!G.isHead; }
function decide(G, g, a, r, day, silent) {
  const A = g.n[a], others = live(g).filter((x) => x !== a); if (!others.length) return;
  const b = pick(r, others), B = g.n[b], v = rel(g, a, b);
  if (atWar(g, a, b)) return;
  const o = { salt: a, day, silent };
  // offers to our republic wait for whoever holds its diplomatic authority
  const offer = (t) => { if (b === 'us' && !silent && holdsAuthority(G)) { if (!g.pend.some((p) => p.a === a && p.t === t)) { g.pend.push({ a, t, d: G.career.s.day }); tell(G, nameOf(G, a) + ' proposes ' + ACT[t].t + ' to ' + nameOf(G, 'us') + '.', { kind: 'offer' }); } return true; } return false; };
  const x = r(), pa = power(A), pb = power(B);
  if (v > 30 && x < 0.45) { const t = v > 55 && !pactsOf(g, a, b, 'alliance').length && r() < 0.35 ? 'alliance' : !pactsOf(g, a, b, 'trade').length ? 'trade' : 'treaty'; if (!offer(t)) act(G, a, b, t, o); return; }
  if (v > 5 && x < 0.3 && (A.s < B.s + 3 || A.lean === 'science')) { if (!offer('research')) act(G, a, b, 'research', o); return; }
  if (v > -10 && x < 0.2) { if (!offer('treaty')) act(G, a, b, 'treaty', o); return; }
  if (A.s + 6 < B.s && x < 0.42) { act(G, a, b, 'spy', o); return; }
  if (v < -35 && x < 0.55) { act(G, a, b, 'sanction', o); return; }
  if (v < -20 && x < 0.75) { act(G, a, b, 'border', o); return; }
  if (v < -60 && pa > pb * 1.18 && warsOf(g, a).length < 2 && x < 0.9 * (G.warAppetite ? G.warAppetite(a, b) : 1)) { act(G, a, b, 'war', o); return; }
  if (v < -15) { act(G, a, b, 'condemn', { ...o, why: pick(r, ['its conduct on the frontier', 'its treatment of traders', 'sheltering fugitives', 'its silence over the seized cargo']) }); return; }
  if (r() < 0.25) { const ks = live(g); for (let i = 0; i < 6; i++) { const c = pick(r, ks), d = pick(r, ks); if (c !== d && c !== a && d !== a && rel(g, c, d) < -30) { act(G, a, c, 'mediate', { ...o, c: d }); break; } } }
}

// ------------------------------------------------------------------ wars, economies, rise and fall
function warDay(G, g, r, day, silent) {
  for (const w of [...g.war]) {
    const A0 = g.n[w.a], B0 = g.n[w.b]; if (!A0 || !B0 || A0.dead || B0.dead) { g.war = g.war.filter((x) => x !== w); continue; }
    // wars on the Situation Room board are fought day by day in wargames.js (after this day), which moves the front and ends them
    if (G.warGamesDay) continue;
    const A = g.n[w.a], B = g.n[w.b]; if (!A || !B || A.dead || B.dead) { g.war = g.war.filter((x) => x !== w); continue; }
    const fa = A.m * (0.8 + r() * 0.4) * (1 + A.qt / 400 + A.ln / 500), fb = B.m * (0.8 + r() * 0.4) * (1 + B.qt / 400 + B.ln / 500);
    const loss = 0.4 + r() * 0.6; if (fa > fb) { w.lb += loss; B.m = clamp(B.m - loss * 0.5, 5, 100); A.m = clamp(A.m - loss * 0.2, 5, 100); } else { w.la += loss; A.m = clamp(A.m - loss * 0.5, 5, 100); B.m = clamp(B.m - loss * 0.2, 5, 100); }
    A.e = clamp(A.e - 0.12, 0, 100); B.e = clamp(B.e - 0.12, 0, 100); A.i = clamp(A.i - 0.03, 0, 100); B.i = clamp(B.i - 0.03, 0, 100);
    const days = day - w.since;
    if (days > 10 && (w.la + w.lb > 14 || days > 120) && r() < 0.2) endWar(G, g, w, w.la > w.lb ? nameOf(G, w.b) + ' holds the field' : nameOf(G, w.a) + ' holds the field', { day, silent });
  }
}
function nationDay(G, g, k, r, day, silent) {
  const N = g.n[k];
  const partners = g.pact.filter((p) => p.t === 'trade' && (p.a === k || p.b === k)).length;
  const sanctioned = g.pact.filter((p) => p.t === 'sanction' && p.b === k).length;
  const wars = warsOf(g, k).length;
  // the economy follows institutions, trade and peace; nothing is fixed
  const target = 35 + N.i * 0.35 + partners * 2.5 - sanctioned * 4 - wars * 5 + (N.ln > 40 ? 3 : 0);
  N.e = clamp(N.e + (target - N.e) * 0.02 + (r() - 0.5) * 0.8, 3, 100);
  // institutions: well-run states steady themselves; long wars and poverty wear them
  const it = 50 + (N.e - 50) * 0.2 - wars * 4 + (N.lean === 'balance' ? 2 : 0);
  N.i = clamp(N.i + (it - N.i) * 0.008 + (r() - 0.5) * 0.5 - (N.st === 'fracturing' ? 0.15 : 0), 3, 100);
  // armies follow the economy and the lean, and recover in peace
  const mt = 25 + N.e * 0.45 + (N.lean === 'arms' ? 12 : 0) + wars * 3;
  if (!wars) N.m = clamp(N.m + (mt - N.m) * 0.01, 3, 100);
  scienceDay(G, g, k, r, day, silent);
  // standing: judged on performance, never on age
  const p = power(N), before = N.st;
  N.hist.push(p); if (N.hist.length > 30) N.hist.shift();
  const dp = p - N.hist[0];
  let st = 'steady';
  if (N.i < 28 && N.e < 35) st = 'fracturing'; else if (dp > 2.5) st = 'rising'; else if (dp < -2.5) st = 'falling'; else if (Math.abs(dp) < 1 && N.hist.length >= 30) st = N.i > 60 && N.e > 55 ? 'enduring' : 'stagnant';
  if (st !== before) {
    if (N.hist.length >= 8) { const nm = nameOf(G, k), q = { quiet: silent, day };
      if (st === 'rising') tell(G, nm + ' is rising: its power has grown over the month.', { ...q, kind: 'rise' });
      else if (st === 'falling') tell(G, nm + ' is falling behind: its power has slipped over the month.', { ...q, kind: 'fall' });
      else if (st === 'fracturing') tell(G, nm + ' is fracturing: its institutions are failing and its provinces restive.', { ...q, kind: 'fall' });
      else if (st === 'enduring') tell(G, nm + ' endures: well governed and prosperous, it shows no sign of decline.', { ...q, kind: 'rise', wire: false });
    }
    N.st = st; N.since = day;
  }
  // fracture: only a failing state breaks, and only sometimes; a strong one never does
  if (st === 'fracturing' && r() < 0.02) fracture(G, g, k, r, day, silent);
}
function fracture(G, g, k, r, day, silent) {
  const N = g.n[k], q = { quiet: silent, day };
  const used = new Set(Object.values(g.n).map((x) => x.name));
  const nm = NEW_NAMES.find((x) => !used.has(x)); if (!nm || live(g).length >= 11) { N.i = clamp(N.i + 6, 0, 100); return; }
  const id = 'new' + (++g.born);
  const M = g.n[id] = { name: nm, e: clamp(N.e + 4, 5, 100), m: clamp(N.m * 0.45, 5, 100), i: clamp(N.i + 12, 5, 100), s: clamp(N.s * 0.7, 5, 100), lean: pick(r, ['trade', 'arms', 'science', 'balance']), ac: 0, ln: r2(N.ln * 0.3), rp: 0, pr: r2(N.pr * 0.3), qt: 0, sc: Math.max(4, Math.round(N.sc * 0.3)), p0: 0, hist: [], st: 'rising', since: day, born: day, from: k };
  M.p0 = power(M);
  N.m = clamp(N.m * 0.8, 5, 100); N.sc = Math.max(4, Math.round(N.sc * 0.75)); N.i = clamp(N.i + 8, 0, 100);
  for (const x of Object.keys(g.n)) if (x !== id) g.rel[pk(id, x)] = x === k ? -45 : Math.round((r() - 0.5) * 30);
  tell(G, nm[0].toUpperCase() + nm.slice(1) + ' breaks away from ' + nameOf(G, k) + ' and declares itself a power.', { ...q, kind: 'rise' });
  // a parent that has broken apart twice and is still failing falls from the ranks of powers; ours is modelled the same
  // way, but a fallen republic is refounded rather than erased, and pays for it in standing
  N.splits = (N.splits || 0) + 1;
  if (N.splits >= 2 && N.i < 22) {
    if (k === 'us') { N.i = 35; N.splits = 0; tell(G, nameOf(G, k) + ' is refounded after breaking apart; it starts again, weaker.', { ...q, kind: 'fall' }); }
    else { N.dead = day; g.war = g.war.filter((w) => w.a !== k && w.b !== k); g.pact = g.pact.filter((p) => p.a !== k && p.b !== k); tell(G, nameOf(G, k) + ' falls: its government is gone and its lands are divided.', { ...q, kind: 'fall' }); }
  }
}

function step(G, g, day, silent) {
  const r = rng('geo:day:' + day);
  for (const p of g.pact.filter((p) => p.until < day)) if (p.t !== 'sanction' && r() < 0.3) tell(G, cap(ACT[p.t].t) + ' between ' + nameOf(G, p.a) + ' and ' + nameOf(G, p.b) + ' runs out.', { kind: 'world', wire: false, quiet: silent, day });
  g.pact = g.pact.filter((p) => p.until >= day);
  for (const k of live(g)) nationDay(G, g, k, r, day, silent);
  warDay(G, g, r, day, silent);
  if (G.warGamesDay) { try { G.warGamesDay(day, silent); } catch (e) { console.warn('wargames day', e); } }
  const ks = live(g);
  for (let a = 0; a < ks.length; a++) for (let b = a + 1; b < ks.length; b++) { const x = ks[a], y = ks[b]; if (x === 'us' || y === 'us') continue;
    const rest = pactsOf(g, x, y).reduce((t, p) => t + ({ trade: 10, treaty: 12, alliance: 20, research: 8, sanction: -25 }[p.t] || 0), 0) - (atWar(g, x, y) ? 80 : 0);
    setRel(g, x, y, rel(g, x, y) + (rest - rel(g, x, y)) * 0.01); }
  // each nation acts on some days, never waiting for anyone; ours acts for itself unless its authority is in the chair
  for (const k of live(g)) { if (k === 'us' && !silent && holdsAuthority(G) && r() < 0.5) continue; if (r() < 0.42) decide(G, g, k, r, day, silent); }
}

// ------------------------------------------------------------------ ripple effects on our republic
export function ripple(G) {
  const g = G.career.s.geo; if (!g) return { trade: 1, price: 1, risk: 0, migrants: 0, pacts: 0 };
  const ps = g.pact, ours = (t) => ps.filter((p) => p.t === t && (p.a === 'us' || p.b === 'us')).length;
  const worldWars = g.war.length, sanc = ps.filter((p) => p.t === 'sanction').length;
  const trade = clamp(1 + ours('trade') * 0.04 + ours('treaty') * 0.02 + ours('alliance') * 0.02 - ours('sanction') * 0.08 - worldWars * 0.025 - sanc * 0.008 - warsOf(g, 'us').length * 0.08, 0.6, 1.35);
  const price = clamp(1 + worldWars * 0.012 + sanc * 0.004 - ours('trade') * 0.006, 0.9, 1.15);
  const migrants = worldWars + live(g).filter((k) => g.n[k].st === 'fracturing').length;
  return { trade: r2(trade), price: r2(price), risk: worldWars, migrants, pacts: ours('trade') + ours('treaty') + ours('alliance') };
}
export function applyRipple(G, E, cause) {
  const s = G.career.s, g = s.geo; if (!g || !E?.sec) return;
  const R = ripple(G), S = E.sec;
  for (const k of ['ship', 'dock']) if (S[k]) S[k].out = S[k].out * R.trade;
  if (S.arms && R.risk) S.arms.out = S.arms.out * (1 + Math.min(0.2, R.risk * 0.04));
  if (R.price !== 1 && E.grain != null) E.grain = clamp(E.grain / R.price, 0.3, 1.8);
  if (cause) { if (R.trade > 1.03) cause.push('pacts abroad kept the ships full'); else if (R.trade < 0.97) cause.push(R.risk ? 'wars and sanctions abroad emptied some of the shipping lanes' : 'sanctions abroad slowed the shipping'); }
  // people on the move from wars and fractures abroad
  if (R.migrants && s.day % 3 === 0) g.flow.migrants = (g.flow.migrants || 0) + R.migrants;
}
// the exchange: ordnance rises with wars abroad, shipping follows trade
export function marketDrift(G, k) {
  const g = G.career.s.geo; if (!g) return 0; const R = ripple(G);
  if (k === 'ord') return R.risk * 1.5;
  if (k === 'dock' || k === 'line' || k === 'isle') return (R.trade - 1) * 20;
  return 0;
}

// ------------------------------------------------------------------ the day
export function geoDay(G) {
  const g = geoOf(G), s = G.career.s; if (g.d >= s.day) return g;
  const days = Math.min(15, Math.max(1, s.day - g.d)), from = s.day - days;
  g.d = s.day;
  for (let i = 1; i <= days; i++) { readOurs(G, g); step(G, g, from + i, false); syncOurs(G, g); }
  g.pend = g.pend.filter((p) => s.day - p.d < 10 && g.n[p.a] && !g.n[p.a].dead);
  for (const N of Object.values(g.n)) for (const f of ['e', 'm', 'i', 's', 'ln', 'rp', 'pr', 'qt', 'sc']) N[f] = r2(N[f]);
  return g;
}
export function startGeopolitics(G) {
  try { geoOf(G); } catch (e) { console.warn('geopolitics', e); }
  bus.on('newday', () => { try { geoDay(G); } catch (e) { console.warn('geopolitics day', e); } });
  G.geopolitics = { geoOf: () => geoOf(G), day: () => geoDay(G), act: (a, b, t, o) => act(G, a, b, t, o), ripple: () => ripple(G), propose: (b, t, o) => propose(G, b, t, o) };
}

// ------------------------------------------------------------------ direct diplomacy by whoever holds authority
export function propose(G, b, t, o = {}) {
  if (!holdsAuthority(G)) return { ok: false, line: 'Direct diplomacy is for whoever holds diplomatic authority: the Sovereign, or the head of the government.' };
  geoDay(G);
  if (t === 'mediate' && !o.c) { const g = G.career.s.geo; o = { ...o, c: live(g).filter((x) => x !== 'us' && x !== b).sort((x, y) => rel(g, b, x) - rel(g, b, y))[0] }; }
  return act(G, 'us', b, t, { ...o, player: true });
}
export function answerOffer(G, i, yes) {
  const g = geoOf(G), p = g.pend[i]; if (!p) return null; g.pend.splice(i, 1);
  if (!holdsAuthority(G)) return { line: 'Only whoever holds diplomatic authority may answer.' };
  if (yes) return act(G, p.a, 'us', p.t, { player: true });
  addRel(g, 'us', p.a, -3); syncOurs(G, g); const line = nameOf(G, 'us') + ' declines ' + ACT[p.t].t + ' with ' + nameOf(G, p.a) + '.'; tell(G, line, { kind: 'offer' }); return { ok: false, line };
}

// ------------------------------------------------------------------ words for envoys, the news and the live voice
export function brief(G, k) {
  const g = geoOf(G); if (!g.n[k]) return '';
  const N = g.n[k], nm = nameOf(G, k);
  const ties = g.pact.filter((p) => p.a === k || p.b === k).slice(0, 4).map((p) => ACT[p.t].t + ' with ' + nameOf(G, p.a === k ? p.b : p.a));
  const w = warsOf(g, k).map((x) => nameOf(G, x.a === k ? x.b : x.a));
  return nm + ' is ' + (N.dead ? 'fallen' : N.st) + ' (power ' + Math.round(power(N)) + ').' + (ties.length ? ' It has ' + ties.join(', ') + '.' : '') + (w.length ? ' It is at war with ' + w.join(' and ') + '.' : '') + (N.ac ? ' It keeps a Scientist Academy.' : '');
}
export function worldLine(G) {
  const g = G.career.s.geo; if (!g || !g.news.length) return '';
  return 'The world lately: ' + g.news.slice(0, 3).map((n) => n.t).join(' ');
}
export function newsTopic(G) {
  const g = G.career.s.geo; if (!g || !g.news.length) return null;
  const top = live(g).sort((a, b) => power(g.n[b]) - power(g.n[a]))[0], lead = live(g).sort((a, b) => (g.n[b].s + g.n[b].qt) - (g.n[a].s + g.n[a].qt))[0];
  const R = ripple(G), head = g.news[0].t;
  return { k: 'world', title: 'The world abroad', gfx: { type: 'card', t: head },
    facts: g.news.slice(0, 4).map((n) => 'Day ' + n.d + ': ' + n.t).join(' ') + ' The strongest power is ' + nameOf(G, top) + '; ' + nameOf(G, lead) + ' leads in science. Wars under way: ' + R.risk + '. Trade flows at ' + Math.round(R.trade * 100) + '% of normal.',
    open: 'Abroad tonight. ' + head,
    pro: ['The world is rearranging itself, and we should be at the table while it does.', 'Pacts and academies decide who eats well next year. Watch who signs what.'],
    con: ['While they argue over borders, look at the price of bread here.', 'Every war abroad ends up on our quays and in our prices.'],
    mid: ['Powers rise and fall on how they are governed, not on how old they are.', 'Science is the new navy. Whoever builds the academies writes the next treaties.'] };
}

// ------------------------------------------------------------------ views
const Hd = (t) => el('div', { style: { margin: '14px 0 4px', font: '600 11px/1 var(--sans,system-ui)', letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.7 } }, t);
const STCOL = { rising: '#2e8b57', enduring: '#2b6cb0', steady: '#777', stagnant: '#a07a1c', falling: '#c0562b', fracturing: '#b02a2a' };
const small = { padding: '2px 4px' };
export function geoPanel(G, b, redraw) {
  const g = geoOf(G); try { geoDay(G); } catch (e) { }
  const R = ripple(G), box = el('div', { class: 'geo-panel' }); b.append(box); b = box;
  b.append(Hd('The powers of the world'));
  b.append(el('p', { style: { fontSize: '12.5px', opacity: 0.8, margin: '2px 0 6px' } }, 'Every nation, ours included, is judged on the same things: its economy, army, institutions and science. Strong, well-governed powers endure; nothing falls on a timer.'));
  const tbl = el('table', { style: { width: '100%', fontSize: '12.5px', borderCollapse: 'collapse' } });
  tbl.append(el('tr', null, ...['Nation', 'Power', 'Econ', 'Army', 'Order', 'Science', 'Standing'].map((t) => el('th', { style: { textAlign: 'left', ...small, borderBottom: '1px solid rgba(128,128,128,.4)' } }, t))));
  const ks = Object.keys(g.n).sort((x, y) => (g.n[y].dead ? -1 : power(g.n[y])) - (g.n[x].dead ? -1 : power(g.n[x])));
  for (const k of ks) { const N = g.n[k], td = (t, st) => el('td', { style: { ...small, ...(st || {}) } }, t);
    tbl.append(el('tr', { 'data-nation': k, style: { opacity: N.dead ? 0.5 : 1, fontWeight: k === 'us' ? '600' : '400' } }, td(nameOf(G, k) + (N.born ? ' (new)' : '')), td(N.dead ? '—' : String(Math.round(power(N)))), td(String(Math.round(N.e))), td(String(Math.round(N.m))), td(String(Math.round(N.i))), td(String(Math.round(N.s))),
      td(N.dead ? 'fallen' : N.st, { color: N.dead ? '#888' : STCOL[N.st] || '#777' }))); }
  b.append(tbl);
  b.append(Hd('The science race'));
  const sc = el('table', { style: { width: '100%', fontSize: '12px', borderCollapse: 'collapse' } });
  sc.append(el('tr', null, ...['Nation', 'Academy', 'Self-learning', 'Self-replicating', 'Parallel', 'Quantum', 'Scientists'].map((t) => el('th', { style: { textAlign: 'left', padding: '2px 3px', borderBottom: '1px solid rgba(128,128,128,.4)' } }, t))));
  for (const k of ks.filter((k) => !g.n[k].dead)) { const N = g.n[k], td = (t) => el('td', { style: { padding: '2px 3px' } }, t);
    sc.append(el('tr', null, td(nameOf(G, k)), td(N.ac ? 'founded' : '—'), td(Math.round(N.ln) + '%'), td(Math.round(N.rp) + '%'), td(Math.round(N.pr) + '%'), td(Math.round(N.qt) + '%'), td(String(Math.round(N.sc))))); }
  b.append(sc);
  b.append(Hd('Treaties, pacts and quarrels'));
  const ps = [...g.pact].sort((x, y) => y.from - x.from).slice(0, 18);
  if (!ps.length && !g.war.length) b.append(el('div', { style: { fontSize: '13px', opacity: 0.75 } }, 'No pacts stand between the nations yet.'));
  for (const w of g.war) b.append(el('div', { style: { fontSize: '13px', color: '#b02a2a' } }, 'War: ' + nameOf(G, w.a) + ' and ' + nameOf(G, w.b) + ', since day ' + w.since + '.'));
  for (const p of ps) b.append(el('div', { style: { fontSize: '13px' } }, cap(ACT[p.t].t) + ': ' + nameOf(G, p.a) + ' and ' + nameOf(G, p.b) + ', day ' + p.from + ' to ' + p.until + '.'));
  b.append(Hd('What the world does to trade'));
  b.append(el('div', { style: { fontSize: '13px' } }, 'Trade flows ' + Math.round(R.trade * 100) + '% of normal · prices ' + Math.round(R.price * 100) + '% · wars under way ' + R.risk + ' · people displaced by wars and fractures ' + (g.flow.migrants || 0) + '.'));
  b.append(Hd('Direct diplomacy'));
  if (!holdsAuthority(G)) b.append(el('p', { style: { fontSize: '13px', opacity: 0.75 } }, 'Direct diplomacy is conducted by whoever holds diplomatic authority. You read the outcomes on the Wire.'));
  else {
    if (g.pend.length) { b.append(el('div', { style: { fontSize: '13px', margin: '4px 0' } }, 'Offers waiting for your answer:'));
      g.pend.forEach((p, i) => { const row = el('div', { style: { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', fontSize: '13px', margin: '2px 0' } }, nameOf(G, p.a) + ' proposes ' + ACT[p.t].t + '.');
        row.append(el('button', { class: 'btn small primary', onclick: () => { G._geoMsg = answerOffer(G, i, true)?.line; redraw?.(); } }, 'Accept'), el('button', { class: 'btn small', onclick: () => { G._geoMsg = answerOffer(G, i, false)?.line; redraw?.(); } }, 'Decline')); b.append(row); }); }
    const sel = el('select', { class: 'geo-nation', style: { fontSize: '13px', padding: '3px' } });
    for (const k of live(g).filter((k) => k !== 'us')) sel.append(el('option', { value: k }, nameOf(G, k)));
    if (G._geoSel && [...sel.options].some((o) => o.value === G._geoSel)) sel.value = G._geoSel; sel.onchange = () => { G._geoSel = sel.value; };
    b.append(el('div', { style: { display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', margin: '4px 0' } }, 'With ', sel));
    const row = el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } });
    const btn = (t, label) => el('button', { class: 'btn small', 'data-geo': t, onclick: () => { const k = sel.value; G._geoSel = k; G._geoMsg = propose(G, k, t)?.line; redraw?.(); } }, label);
    row.append(btn('trade', 'Propose a trade pact'), btn('treaty', 'Propose a treaty'), btn('alliance', 'Propose an alliance'), btn('research', 'Propose a research exchange'), btn('condemn', 'Condemn'), btn('sanction', 'Sanction'), btn('mediate', 'Offer to mediate'), btn('spy', 'Send agents'));
    if (warsOf(g, 'us').length) row.append(btn('peace', 'Seek peace'));
    b.append(row);
  }
  if (G._geoMsg) { b.append(el('div', { class: 'm geo-msg', style: { color: 'var(--gold)', margin: '6px 0' } }, G._geoMsg)); G._geoMsg = null; }
  b.append(Hd('The world, lately'));
  for (const n of g.news.slice(0, 14)) b.append(el('div', { style: { fontSize: '12.5px', padding: '2px 0', opacity: 0.85 } }, 'Day ' + n.d + ': ' + n.t));
}
export function atlasLines(G, k) {
  const g = G.career.s.geo; if (!g || !g.n[k]) return [];
  const N = g.n[k], out = [];
  out.push(['Standing in the world.', (N.dead ? 'Fallen.' : cap(N.st) + '.') + ' Power ' + Math.round(power(N)) + ': economy ' + Math.round(N.e) + ', army ' + Math.round(N.m) + ', institutions ' + Math.round(N.i) + ', science ' + Math.round(N.s) + '.']);
  const ties = g.pact.filter((p) => p.a === k || p.b === k).map((p) => ACT[p.t].t + ' with ' + nameOf(G, p.a === k ? p.b : p.a));
  if (ties.length) out.push(['Its dealings.', cap(ties.join('; ')) + '.']);
  const w = warsOf(g, k).map((x) => nameOf(G, x.a === k ? x.b : x.a)); if (w.length) out.push(['At war.', 'With ' + w.join(' and ') + '.']);
  out.push(['Science.', (N.ac ? 'A Scientist Academy since day ' + N.ac + '. ' : 'No Scientist Academy yet. ') + 'Self-learning systems ' + Math.round(N.ln) + '%, self-replicating systems ' + Math.round(N.rp) + '%, parallel computing ' + Math.round(N.pr) + '%, quantum computing ' + Math.round(N.qt) + '%.']);
  if (N.born) out.push(['New.', 'Broke away from ' + nameOf(G, N.from) + ' on day ' + N.born + '.']);
  return out;
}
export function envoyChoices(G, n) {
  const k = n?.realm; if (!k || !REALMS[k]) return [];
  const g = geoOf(G), out = [];
  out.push({ t: 'How does your country stand in the world?', k: 'geo', gk: k, gq: 'stand' });
  if (holdsAuthority(G) && g.n[k] && !g.n[k].dead) for (const [t, label] of [['trade', 'Propose a trade pact'], ['treaty', 'Propose a treaty of friendship'], ['alliance', 'Propose an alliance'], ['research', 'Propose a research exchange']]) if (!pactsOf(g, 'us', k, t).length) out.push({ t: label + '.', k: 'geo', gk: k, gq: t });
  return out;
}
export function envoyAnswer(G, n, c) {
  const k = c.gk;
  if (c.gq === 'stand') return (brief(G, k) + ' ' + worldLine(G)).trim();
  const r = propose(G, k, c.gq);
  if (!r) return 'I will carry your words home.';
  return r.ok ? r.line + ' I will see the papers drawn up, ' + (G.address || 'sir') + '.' : r.line + ' Perhaps another season, ' + (G.address || 'sir') + '.';
}
