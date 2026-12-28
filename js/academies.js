// The two academies of the Republic: the Military College on the River Road and the Naval Academy down the River Road by the river, the rival of the Military College up the road.
// Their uniforms, their rolls, the Naval Academy's Commodore, a midshipman's bursary, and the two sides they put up for
// the annual Pong Classic at the Kings Bend Ground, played like the old Army and Navy game.
import { rng, hashStr } from '../util.js';
import { randomLook } from '../actors/rig.js';
import { milestone } from './pulse.js';

export const UNIFORMS = {
  college: { name: 'Military College', nick: 'Cadets', coat: 0x2f3527, greatcoat: 0x3d4147, facing: 0x7a1f2b, rank: 0xc9a14a, shirt: 0xe9e6dc, tie: 0x3a0f16, col: '#9b2335', alt: '#d4af37',
    dress: 'olive service tunic with crimson facings, gold lace for rank, greatcoats in the wet' },
  naval: { name: 'Naval Academy', nick: 'Midshipmen', coat: 0x14213d, greatcoat: 0x0f1830, facing: 0xc9a14a, rank: 0xc9a14a, white: 0xeeece4, shirt: 0xffffff, tie: 0x0b1020, col: '#1f4a8a', alt: '#f4f1e6',
    dress: 'navy-blue jacket with gold braid and anchors, the midshipman\u2019s cap, dress whites for the Classic' },
};

// a cadet or midshipman as they are dressed: o {cap, coat (greatcoat), age, officer, white}
export function uniformLook(acad, seed, fem, o = {}) {
  const U = UNIFORMS[acad], L = randomLook(seed, { fem }), r = rng('uni:' + seed);
  L[1] = o.coat ? U.greatcoat : o.white && U.white ? U.white : U.coat; L[2] = U.shirt; L[10] = 0; L[8] = r() < (o.age ? 0.25 : 0.06) ? 1 : 0;
  L[18] = o.age ?? 0.05 + r() * 0.1;
  if (L[18] < 0.3 && (L[3] === 0x6e6e6e || L[3] === 0xa8a8a8)) L[3] = [0x1a1410, 0x3a2a20, 0x5b3d26, 0x8a6a45][Math.floor(r() * 4)];   // no grey heads among the young
  L[4] = fem ? 1.6 + r() * 0.14 : 1.7 + r() * 0.16; L[5] = 0.92 + r() * 0.12;
  if (fem) { L[19] = 2; L[7] = 2; } else { L[11] = 1; L[7] = o.age ? (r() < 0.5 ? 0 : 6) : (r() < 0.8 ? 0 : 5); }
  L[22] = o.cap ? 1 : 0; L[23] = o.officer ? U.rank : U.facing;
  return L;
}

const FIRST = ['Anneke', 'Caleb', 'Delia', 'Evert', 'Hester', 'Ilse', 'Jonah', 'Marit', 'Owen', 'Piet', 'Ruth', 'Silas', 'Tamsin', 'Wim'];
const LAST = ['Van Alst', 'Brouwer', 'Coffin', 'Delaney', 'Hasbrouck', 'Kuiper', 'Lowell', 'Merritt', 'Ostrander', 'Roosa', 'Schoonmaker', 'Ten Broeck', 'Thayer', 'Winslow'];
const nameFor = (k) => `${FIRST[hashStr('nf' + k) % FIRST.length]} ${LAST[hashStr('nl' + k) % LAST.length]}`;
export const GRAD_DAYS = 60, BURSARY = 240;

export function navalOf(G) {
  const s = G.career.s;
  const N = (s.naval ||= { founded: s.day, roll: 236, superintendent: { rank: 'Commodore', name: nameFor('supt:' + (G.seed.from?.seedNo ?? 0)) }, midshipmen: [0, 1, 2, 3, 4, 5].map((k) => nameFor('mid:' + k)), scholar: null, series: { college: 0, naval: 0, log: [] } });
  const b = N.scholar;
  if (b && !b.done && s.day >= b.grad) { b.done = true; milestone(G, `Midshipman ${b.name}, on your bursary at the Naval Academy, passed out and joins the river fleet`); }
  return N;
}
export function endowMidshipman(G) {
  const s = G.career.s, N = navalOf(G);
  if (N.scholar && !N.scholar.done) return `${N.scholar.name} already studies on your bursary.`;
  if ((s.cash || 0) < BURSARY) return `A bursary is \u0192${BURSARY}, and your purse is short.`;
  s.cash -= BURSARY; N.scholar = { name: nameFor('bursar:' + s.day), day: s.day, grad: s.day + GRAD_DAYS, done: false };
  G.career.log(`Endowed a bursary at the Naval Academy for Midshipman ${N.scholar.name}.`, 'money');
  milestone(G, `A new bursary at the Naval Academy: Midshipman ${N.scholar.name} enters this term`);
  return `${N.superintendent.rank} ${N.superintendent.name} writes to thank you. Midshipman ${N.scholar.name} enters this term.`;
}

// the two sides for the Classic: three a side, drawn up afresh each League season
export function classicTeams(G, season) {
  const s = G.career.s; navalOf(G);
  const make = (k) => { const U = UNIFORMS[k], r = rng('classic:' + k + ':' + season + ':' + (G.seed.from?.seedNo ?? 0));
    const serviceAcad = k === 'college' ? 'college' : 'naval';
    const enrolled = (s.acadService?.students || []).filter((x) => x?.acad === serviceAcad && x.status === 'student').slice().sort((a, b) => hashStr(a.id + ':' + season) - hashStr(b.id + ':' + season));
    const players = enrolled.slice(0, 3).map((st) => { const apt = st.apt || {}, base = (q, d) => Math.max(0.72, Math.min(1.3, (apt[q] || d) + (r() - 0.5) * 0.18)); return { name: st.name, age: 18 + Math.max(1, st.year || 1), studentId: st.id, year: st.year || 1, reach: base('marks', 0.98), speed: base('drill', 0.98), nerve: base('tactics', 0.98), slip: base('assault', 0.98), w: 0, l: 0 }; });
    return { id: k, acad: k, st: U.name, name: `${U.name} ${U.nick}`, col: U.col, fans: k === 'college' ? (s.college?.roll || 412) * 4 : (s.naval?.roll || 236) * 5, shares: {}, owner: U.name, players, w: 0, l: 0, pf: 0, pa: 0 }; };
  return { college: make('college'), naval: make('naval') };
}
export function seriesLine(G) {
  const S = navalOf(G).series, a = S.college, b = S.naval;
  return !a && !b ? 'The Classic has not been played yet' : a === b ? `The series stands level, ${a} apiece` : a > b ? `The Military College leads the series ${a}\u2013${b}` : `The Naval Academy leads the series ${b}\u2013${a}`;
}
// the talk around the game, the week of it
export function rivalryBeat(G, teams, r = Math.random) {
  const [a, b] = [teams.college, teams.naval], S = navalOf(G).series, last = S.log[0];
  const pick = (x) => x[Math.floor(r() * x.length)];
  return pick([
    'Cadets and midshipmen have not spoken a civil word since Sunday',
    `The midshipmen painted an anchor on the College gate overnight; the cadets deny any interest in washing it off before they win`,
    `${a.players[0].name} says the Navy cannot return a low ball. ${b.players[0].name} says come and see`,
    last ? `Last time the ${last.winner} took it ${last.sc}. Nobody on the other side has forgotten` : 'This is the first meeting, and both messes mean to own the story of it',
  ]);
}
