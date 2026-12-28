// Ties: who likes whom, and what passes between them. Nobody is handed their friends. Every pair of people has a tie
// that starts from what they share (the same street, the same trade, the same party, the same state) and then moves
// with what happens: an evening at the same rail, a favour, a warning, a slight, a falling-out, a making-up. People
// choose where to spend the evening by who they want to see. And they carry secrets, which travel the way secrets
// do: to a friend, who has a friend.
import { rng, bus, clamp } from '../util.js';
import { shared as sameSchool } from './alma.js';

const idOf = (n) => String(n.id ?? n.name);
const key = (a, b) => { const x = idOf(a), y = idOf(b); return x < y ? x + '|' + y : y + '|' + x; };
const first = (n) => String(n.name || '').split(' ')[0];
const townsfolk = (G) => (G.cast?.list || []).filter((n) => n.wset === 'esopus' && n.job);

export function tieOf(G, a, b) {
  const T = (G.career.s.ties ||= {}), k = key(a, b);
  if (!T[k]) {
    const r = rng('tie:' + k), pa = a.p || {}, pb = b.p || {};
    const w = (a.job?.hmI != null && a.job.hmI === b.job?.hmI ? 22 : 0) + (a.job?.place && a.job.place === b.job?.place ? 14 : 0) + (pa.party && pa.party === pb.party ? 6 : 0) + (pa.state && pa.state === pb.state ? 5 : 0) + (sameSchool(G, a, b) ? 5 : 0) + Math.round((r() - 0.5) * 30);
    T[k] = { w: clamp(w, -60, 70), mem: [], since: G.career.s.day };
  }
  return T[k];
}
export function shift(G, a, b, d, what) {
  const t = tieOf(G, a, b); t.w = clamp(t.w + d, -100, 100);
  if (what) { t.mem.unshift({ t: what, d, day: G.career.s.day }); if (t.mem.length > 6) t.mem.length = 6; }
  return t;
}
// the people someone is closest to, and furthest from
export function closest(G, n, k = 3) {
  return townsfolk(G).filter((o) => o !== n).map((o) => ({ o, w: tieOf(G, n, o).w })).sort((x, y) => y.w - x.w).slice(0, k);
}
export const word = (w) => (w >= 60 ? 'a close friend' : w >= 30 ? 'a friend' : w >= 10 ? 'friendly' : w > -15 ? 'an acquaintance' : w > -45 ? 'cool with' : 'at odds with');

// ---- secrets: small, real, and theirs
const SECRETS = [
  (n) => `${first(n)} owes the grocer three weeks and has started going to the market instead.`,
  (n) => `${first(n)} has been asking about work in another town, and has not told ${n.job?.place || 'the shop'}.`,
  (n) => `${first(n)} is sweet on someone at the café and walks the long way round to pass it.`,
  (n) => `${first(n)} sends money every month to a brother nobody in Esopus has met.`,
  (n) => `${first(n)} lost the lease money at cards and is paying it back in the dark.`,
  (n) => `${first(n)} cannot read well, and has the papers read out by a friend.`,
  (n) => `${first(n)} took the blame for a short till that was not theirs.`,
  (n) => `${first(n)} voted the other way last time, and lets the street think otherwise.`,
];
function seedSecrets(G) {
  const s = G.career.s; if (s.secrets?.length) return;
  s.secrets = []; const L = townsfolk(G), r = rng('secrets:' + s.day);
  L.forEach((n, i) => { if (r() < 0.45) s.secrets.push({ id: 'sec' + i, t: SECRETS[(i * 5 + Math.floor(r() * 8)) % SECRETS.length](n), about: idOf(n), knownBy: [idOf(n)], day: s.day, out: false }); });
}

// ---- an evening: everyone chooses where to go, and who they will see there
export function chooseEvenings(G) {
  const C = G.cast, H = C?.hangouts || []; if (!H.length) return;
  const L = townsfolk(G), s = G.career.s, r = rng('eve:' + s.day), wet = (G.sky?.w?.rain ?? 0) > 0.5;
  const pick = new Map(), fill = H.map(() => 0);
  const fav = (n) => H[((n.seed || 0) * 7 + 3) % H.length];
  // in a random order, so nobody always chooses first
  const order = L.slice().sort(() => r() - 0.5);
  for (const n of order) {
    if (!n.job?.g) continue;
    const mood = r();
    if (wet && mood < 0.35 || mood < 0.12) { pick.set(n, null); continue; }   // a night in
    // where my friends are going (if they have chosen), else where I like, sometimes somewhere new
    const fr = closest(G, n, 3).filter((x) => x.w > 15 && pick.get(x.o));
    let hg = fr.length && r() < 0.75 ? pick.get(fr[0].o) : r() < 0.7 ? fav(n) : H[Math.floor(r() * H.length)];
    // avoid someone I am at odds with, if they are already there
    const foe = closest(G, n, 99).filter((x) => x.w < -40 && pick.get(x.o) === hg); if (foe.length && r() < 0.7) hg = H[(H.indexOf(hg) + 1) % H.length];
    pick.set(n, hg);
  }
  for (const [n, hg] of pick) {
    const J = n.job;
    if (!hg) { J.g.eve = null; J.eveWhat = `at home${wet ? ', out of the rain' : ''}`; continue; }
    const k = H.indexOf(hg), idx = fill[k]++;
    J.g.eve = { ...C.hangSpot(hg, idx), enter: J.g.work?.enter };
    const with_ = [...pick].filter(([o, h]) => h === hg && o !== n).map(([o]) => o).sort((a, b) => tieOf(G, n, b).w - tieOf(G, n, a).w).slice(0, 2);
    J.eveWhat = `${hg.what.replace(/ with the regulars| with the usual crowd| with friends/, '')}${with_.length ? ` with ${with_.map(first).join(' and ')}` : ''}`;
    J.eveWith = with_.map(idOf);
  }
  C.lastMin = -1;
}

// ---- what passes between people who are together: every half hour, in every knot
const ACTS = [
  { k: 'warm', p: 0.6, d: [1, 3] },
  { k: 'favour', p: 0.08, d: [5, 8], t: (a, b) => `${first(a)} covered ${first(b)}'s shift` },
  { k: 'warn', p: 0.05, d: [4, 7], t: (a, b) => `${first(a)} warned ${first(b)} the foreman was counting hours` },
  { k: 'slight', p: 0.07, d: [-9, -4], t: (a, b) => `${first(a)} laughed at ${first(b)} in front of the others` },
  { k: 'fallout', p: 0.03, d: [-16, -10], t: (a, b) => `${first(a)} and ${first(b)} had words over money` },
  { k: 'makeup', p: 0.05, d: [10, 15], t: (a, b) => `${first(a)} and ${first(b)} shook on it and let it go` },
];
function tick(G) {
  const s = G.career.s, C = G.cast; if (!C?.knots) return;
  const r = rng('tick:' + s.day + ':' + Math.floor(G.clock.minute / 30));
  for (const k of C.knots) {
    const M = [...k.members].filter((n) => n.wset === 'esopus'); if (M.length < 2) continue;
    const a = M[Math.floor(r() * M.length)]; let b = M[Math.floor(r() * M.length)]; if (a === b) b = M[(M.indexOf(a) + 1) % M.length];
    const t = tieOf(G, a, b);
    let act = ACTS.find((x) => r() < x.p * (x.k === 'makeup' ? (t.w < -10 ? 3 : 0.1) : x.k === 'fallout' || x.k === 'slight' ? (t.w < 20 ? 1.5 : 0.5) : 1)) || ACTS[0];
    const d = act.d[0] + Math.floor(r() * (act.d[1] - act.d[0] + 1));
    shift(G, a, b, d, act.t ? act.t(a, b) : null);
    if (act.t && Math.abs(d) >= 8) (s.streetTalk ||= []).unshift({ d: s.day, t: act.t(a, b) + '.' });
    // a secret passes to a friend, if the one who knows it is loose-lipped and fond enough
    if (t.w > 25) for (const sec of s.secrets || []) {
      if (!sec.knownBy.includes(idOf(a)) || sec.knownBy.includes(idOf(b)) || sec.about === idOf(b)) continue;
      const loose = ((a.seed || 7) % 10) / 10;
      if (r() < 0.04 + loose * 0.1) { sec.knownBy.push(idOf(b)); if (sec.about === idOf(a)) shift(G, a, b, 4, `${first(a)} told ${first(b)} something private`); else shift(G, a, b, 2); }
      if (!sec.out && sec.knownBy.length >= 5) { sec.out = true; (s.streetTalk ||= []).unshift({ d: s.day, t: `Half of Esopus knows: ${sec.t}` }); const sub = C.list.find((n) => idOf(n) === sec.about); if (sub) for (const id of sec.knownBy) { const o = C.list.find((n) => idOf(n) === id); if (o && o !== sub && o.wset === 'esopus') shift(G, sub, o, -3); } }
    }
  }
  if ((s.streetTalk || []).length > 30) s.streetTalk.length = 30;
}

// what someone carries into a conversation: their people, and what they might let slip
export function linesFor(G, n) {
  if (n.wset !== 'esopus') return [];
  const s = G.career.s, out = [], fr = closest(G, n, 4);
  if (fr.length) out.push(`Your people in Esopus: ${fr.map((x) => `${x.o.name} (${word(x.w)}${tieOf(G, n, x.o).mem[0] ? '; lately ' + tieOf(G, n, x.o).mem[0].t : ''})`).join('; ')}.`);
  const foe = closest(G, n, 99).filter((x) => x.w < -30).slice(-1)[0]; if (foe) out.push(`Someone you cannot stand: ${foe.o.name}.`);
  const known = (s.secrets || []).filter((x) => x.knownBy.includes(idOf(n)));
  for (const x of known.slice(0, 3)) out.push(x.about === idOf(n) ? `A secret of your own, which you guard and tell only to someone you trust: ${x.t}` : `Something you were told in confidence (you might let it slip to someone you trust, or keep it): ${x.t}`);
  return out;
}

export function startTies(G) {
  seedSecrets(G);
  try { chooseEvenings(G); } catch (e) { console.warn('evenings', e); }
  bus.on('newday', () => { try { seedSecrets(G); chooseEvenings(G); } catch (e) { console.warn('ties day', e); } });
  let last = -1;
  (G.tickers ||= []).push(() => { const m = Math.floor(G.clock.minute / 30); if (m === last) return; last = m; try { tick(G); } catch (e) { console.warn('ties', e); } });
}
