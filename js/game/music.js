// Music: named people write songs, book studios, press records with labels, play halls, and are heard on the radio.
// One set of rules for everybody. Whoever holds the largest share of a studio, label or hall runs it; anybody with the money may
// buy into one, put capital in, open one, or take work there. Anybody may write and record. The player is one name among the rest.
// No dice anywhere: the same country on the same day gives the same figures; a song's tune comes from a hash of its name.
// Money is only ever moved. Listeners buy records, tickets and radio time; pressing works, outfitters, papers and the unnamed
// hands are paid; amusement duty goes to the treasury. Those outside the trade are booked in M.ext, so the whole sums.
import { el, clamp, rng, hashStr } from '../util.js';

const r2 = (n) => Math.round(n * 100) / 100;
const r3 = (n) => Math.round(n * 1000) / 1000;
const fmt = (n) => { const v = Math.round(n), a = Math.abs(v), t = String(a); return 'ƒ' + (v < 0 ? '-' : '') + (a < 1000 ? t : t.replace(/\B(?=(\d{3})+(?!\d))/g, ',')); };
const fmt2 = (n) => '\u0192' + Number(n).toFixed(2);
const NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const pick = (L, x) => L[Math.floor(x * L.length) % L.length];

// ------------------------------------------------------------------ the kinds of music, and how each is played
export const GENRES = {
  jazz:      { t: 'Jazz',      bpm: 128, wave: 'triangle', scale: [0, 2, 3, 5, 7, 9, 10], prog: [2, 7, 0, 0], words: ['Blue', 'Midnight', 'Esopus', 'Swing', 'Late', 'Brass'], ends: ['Hour', 'Stomp', 'Lane', 'Rag', 'Serenade'] },
  blues:     { t: 'Blues',     bpm: 76,  wave: 'sawtooth', scale: [0, 3, 5, 6, 7, 10],    prog: [0, 0, 5, 7], words: ['River', 'Low', 'Hard', 'Empty', 'Long', 'Coal'], ends: ['Road Blues', 'Bottom', 'Morning', 'Freight', 'Lament'] },
  classical: { t: 'Classical', bpm: 84,  wave: 'sine',     scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 5, 3, 7], words: ['Nocturne', 'Sonata', 'Adagio', 'Prelude', 'Etude', 'Aria'], ends: ['in D', 'for Strings', 'of the Capitol', 'at Dusk', 'No. 3'] },
  folk:      { t: 'Folk',      bpm: 100, wave: 'triangle', scale: [0, 2, 4, 7, 9],        prog: [0, 3, 7, 0], words: ['Harvest', 'Old', 'Mill', 'Mountain', 'Winter', 'Ferry'], ends: ['Song', 'Road', 'Ballad', 'Reel', 'Hymn'] },
  rock:      { t: 'Rock',      bpm: 142, wave: 'sawtooth', scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 3, 7, 5], words: ['Iron', 'Loud', 'Electric', 'Wild', 'Night', 'Runaway'], ends: ['Thunder', 'Train', 'Engine', 'Fire', 'Riot'] },
  soul:      { t: 'Soul',      bpm: 92,  wave: 'triangle', scale: [0, 2, 3, 5, 7, 9, 10], prog: [0, 9, 5, 7], words: ['Sweet', 'Hold', 'Golden', 'Tender', 'True', 'Warm'], ends: ['Love', 'Heart', 'Devotion', 'Promise', 'Flame'] },
  country:   { t: 'Country',   bpm: 112, wave: 'triangle', scale: [0, 2, 4, 5, 7, 9, 11], prog: [0, 7, 5, 0], words: ['Dusty', 'Prairie', 'Lonesome', 'County', 'Porch', 'Saddle'], ends: ['Waltz', 'Trail', 'Two-Step', 'Home', 'Letters'] },
  chamber:   { t: 'Chamber',   bpm: 72,  wave: 'sine',     scale: [0, 2, 3, 5, 7, 8, 11], prog: [0, 8, 3, 7], words: ['Quartet', 'Largo', 'Minuet', 'Canon', 'Pavane', 'Trio'], ends: ['for Four', 'in G Minor', 'of Winter', 'Op. 7', 'at Court'] },
};
export const GENRE_KEYS = Object.keys(GENRES);
export const KINDS = {
  studio: { t: 'Recording studio',   open: 900,  upkeep: 3, crew: 3, unit: 'a session' },
  label:  { t: 'Record label',       open: 1100, upkeep: 3, crew: 3, unit: 'a copy pressed' },
  venue:  { t: 'Music hall',         open: 1000, upkeep: 4, crew: 4, unit: 'a ticket' },
};
const FOUND = [['studio', 'Capitol Sound Studio', 3], ['studio', 'Wharfside Recording Rooms', 2], ['label', 'Oranje Gramophone Co.', 3], ['label', 'Esopus Record Works', 2], ['venue', 'The Palm Court Ballroom', 4], ['venue', 'Rotunda Concert Hall', 3]];
const MAX_FIRMS = 12, MAX_LEVEL = 4, PREMIUM = 1.1, CATALOG_MAX = 7, DUTY = 0.05;
const RADIO0 = 30, PRESS_COST = 0.3, VENUE_CUT = 0.35;
export const PRICE = { single: 1.2, album: 3.4 };

export const playerName = (G) => G.seed?.you?.name || 'You';
const isP = (G, who) => who === playerName(G);
const goingWage = (G) => r2(5 * clamp(G.career.s.eco?.wage || 1, 0.6, 1.8));

// ------------------------------------------------------------------ people: only real named people of this world
const PEOPLE = new WeakMap();
export function peopleOf(G) {
  const sd = G.seed; if (sd && PEOPLE.has(sd)) return PEOPLE.get(sd); const out0 = peopleOf_(G); if (sd) PEOPLE.set(sd, out0); return out0;
}
function peopleOf_(G) {
  const me = playerName(G), out = [];
  for (const n of [...(G.seed?.npcs || []), ...(G.seed?.people || [])]) if (n?.name && n.name !== me && !out.includes(n.name)) out.push(n.name);
  for (const hh of G.seed?.town?.hh || []) for (const n of hh.people || []) if (n !== me && !out.includes(n)) out.push(n);
  return out;
}
// which kind of music a person leans to, and their gift for it: from their name, fixed for good
export const genreOf = (who) => GENRE_KEYS[hashStr('mg' + who) % GENRE_KEYS.length];
export const talentOf = (who) => 0.35 + (hashStr('mt' + who) % 1000) / 1000 * 0.45;
// the working musicians among the people: those with the most gift, spread across the kinds of music
export function musiciansOf(G) {
  const P = peopleOf(G).map((n) => ({ n, t: talentOf(n), g: genreOf(n) })).sort((a, b) => b.t - a.t || (a.n < b.n ? -1 : 1));
  const out = [], per = {};
  for (const p of P) { if ((per[p.g] || 0) >= 2) continue; per[p.g] = (per[p.g] || 0) + 1; out.push(p.n); if (out.length >= 10) break; }
  return out;
}

// ------------------------------------------------------------------ state: written to the save only once something happens
const DRAFTS = new WeakMap();
function found(G) {
  const P = peopleOf(G), w = goingWage(G), mus = musiciansOf(G);
  const M = { v: 1, day: null, n: 0, seq: 1, co: [], ar: {}, wk: [], cat: [], chart: [], purse: {}, ext: {}, carry: 0, shifted: {}, shows: [], last: null, news: [] };
  FOUND.forEach(([k, name, hands], i) => {
    M.co.push({ id: 'mu' + (i + 1), k, name, sh: { [P.length ? P[(i * 3 + 1) % P.length] : name]: 100 }, cash: 700, lvl: 1, wage: w, hands, price: 1, ad: 0, crew: P.length ? [P[(i * 5 + 9) % P.length]] : [], offer: {}, in: 0, out: 0, open: 700, pl: [], fill: 1, shift: 0 });
  });
  for (const n of mus) M.ar[n] = { sk: r3(talentOf(n)), rep: 10, g: genreOf(n), lab: null, cut: 0, songs: 0 };
  const labels = M.co.filter((c) => c.k === 'label');
  mus.forEach((n, i) => { if (i % 3 !== 2) { const L = labels[i % labels.length]; M.ar[n].lab = L.id; M.ar[n].cut = 0.25; } });
  return M;
}
export function peek(G) { const s = G.career.s; if (s.music) return s.music; let M = DRAFTS.get(s); if (!M) DRAFTS.set(s, M = found(G)); return M; }
function own(G) { const s = G.career.s; return (s.music ||= peek(G)); }

// ------------------------------------------------------------------ money: a person's purse is the one every other trade uses
export function capitalOf(G, who) {
  const s = G.career.s; if (isP(G, who)) return s.cash || 0;
  const M = peek(G); return r2((s.sfm?.cap?.[who] || 0) + (M.purse[who] || 0));
}
function purse(G, who, amt) {
  const s = G.career.s; if (isP(G, who)) { s.cash = r2((s.cash || 0) + amt); return; }
  const M = own(G);
  if (s.sfm?.init) { s.sfm.cap[who] = r2((s.sfm.cap[who] || 0) + (M.purse[who] || 0) + amt); delete M.purse[who]; }
  else M.purse[who] = r2((M.purse[who] || 0) + amt);
}
// an account is a firm, {p: name} for a person, or the name of an outside payee
function move(G, from, to, amt) {
  amt = r2(amt); if (!(amt > 0) || from === to) return 0;
  const M = own(G);
  const post = (a, v) => {
    if (typeof a === 'string') M.ext[a] = r2((M.ext[a] || 0) + v);
    else if (a.p != null) purse(G, a.p, v);
    else { a.cash = r2(a.cash + v); if (v > 0) a.in = r2(a.in + v); else a.out = r2(a.out - v); }
  };
  post(from, -amt); post(to, amt); return amt;
}
const spendable = (G, who) => Math.max(0, capitalOf(G, who));
function payFrom(G, who, to, amt) { amt = r2(Math.min(amt, spendable(G, who))); return amt > 0 ? move(G, { p: who }, to, amt) : 0; }

// ------------------------------------------------------------------ standing of a firm
const firm = (M, id) => M.co.find((c) => c.id === id);
export const holders = (co) => { const t = Object.values(co.sh).reduce((a, b) => a + b, 0) || 1; return Object.entries(co.sh).map(([name, u]) => ({ name, pct: u / t * 100 })).sort((a, b) => b.pct - a.pct || (a.name < b.name ? -1 : 1)); };
const HC = new WeakMap();
export const managerOf = (co) => { let c = HC.get(co); if (!c || c.v !== MVER) { c = { v: MVER, m: holders(co)[0]?.name || null }; HC.set(co, c); } return c.m; };
let MVER = 0;
export const stakeOf = (co, who) => holders(co).find((h) => h.name === who)?.pct || 0;
export const valueOf = (G, co) => Math.round(co.cash + KINDS[co.k].open * co.lvl * 0.6 + (co.k === 'label' ? peek(G).cat.filter((r) => r.lab === co.id).length * 40 : 0));
export const weekNet = (co) => (co.pl.length ? r2(co.pl.reduce((a, b) => a + b, 0) / co.pl.length) : 0);
// the firm grades itself: its pay against the going wage, how busy it is, its size
export function gradeOf(G, co) {
  const q = 46 + co.lvl * 7 + clamp((co.wage / goingWage(G) - 1) * 60, -20, 15) + (co.fill - 0.5) * 26;
  const g = Math.round(clamp(q, 0, 100));
  return { score: g, mark: g >= 78 ? 'A' : g >= 62 ? 'B' : g >= 46 ? 'C' : 'D' };
}
const pull = (G, co) => (gradeOf(G, co).score / 60) * (1 + Math.sqrt(co.ad) / 7) / Math.pow(co.price, 2.2);
export const studioFee = (G, st) => r2(34 * Math.pow(st.lvl, 0.25) * st.price);
export const sessionCap = (st) => st.lvl + 1;
export const pressCap = (lb) => 45 * lb.lvl;
export const seatsOf = (v) => 120 * v.lvl;
export const rosterCap = (lb) => 2 + lb.lvl;
export const basePrice = (r) => PRICE[r.k] * (r.price || 1);

// ------------------------------------------------------------------ the music itself: title, key, tempo, chords, melody
export function motifOf(who, title, genre) {
  const Gn = GENRES[genre] || GENRES.folk, R = rng('mus:' + who + ':' + title);
  const key = Math.floor(R() * 12), minor = ['blues', 'chamber', 'rock'].includes(genre);
  const prog = Gn.prog.map((d) => (d + Math.floor(R() * 2)) % 7);
  const mel = []; for (let i = 0; i < 16; i++) mel.push(Gn.scale[Math.floor(R() * Gn.scale.length)] + (R() < 0.25 ? 12 : 0));
  return { key: NOTES[key], root: key, minor, bpm: Math.round(Gn.bpm * (0.9 + R() * 0.2)), prog, mel, wave: Gn.wave };
}
function titleOf(who, genre, n) {
  const Gn = GENRES[genre] || GENRES.folk, R = rng('ttl:' + who + ':' + genre + ':' + n);
  return pick(Gn.words, R()) + ' ' + pick(Gn.ends, R());
}
// a work in progress is kept as [id, who, genre, kind, title, studio, sessions done, session quality sum, day begun, booked studio]
const WK = ['id', 'who', 'g', 'k', 'title', 'st', 'sess', 'sq', 'd', 'book'];
class Work {
  constructor(a) { this.a = a; }
  get tracks() { return this.k === 'album' ? 8 : 2; }
  get need() { return this.k === 'album' ? 3 : 1; }
}
WK.forEach((key, i) => Object.defineProperty(Work.prototype, key, { get() { return this.a[i]; }, set(v) { this.a[i] = v; }, enumerable: true }));
function mkWork(o, a0 = null) { return new Work(a0 || [o.id, o.who, o.g, o.k, o.title, o.st ?? null, o.sess || 0, o.sq || 0, o.d, o.book || 0]); }
const works = (M) => M.wk.map((arr) => new Work(arr));
// a record is kept as [id, who, genre, kind, title, label, artist cut, studio, day out, quality, stock, sold, week of sales, advertising, price, critics, radio, takings]
const RK = ['id', 'who', 'g', 'k', 'title', 'lab', 'cut', 'st', 'd', 'q', 'stock', 'sold', 'wk', 'ad', 'price', 'crit', 'plays', 'rev'];
class Rec {
  constructor(a) { this.a = a; }
  get tracks() { return this.k === 'album' ? 8 : 2; }
  toJSON() { return Object.fromEntries(RK.map((k) => [k, this[k]]).concat([['tracks', this.tracks]])); }
}
RK.forEach((key, i) => Object.defineProperty(Rec.prototype, key, { get() { return this.a[i]; }, set(v) { this.a[i] = v; }, enumerable: true }));
const mkRec = (a) => new Rec(a);
const RW = new WeakMap();
const wrapRec = (a) => { let r = RW.get(a); if (!r) RW.set(a, r = mkRec(a)); return r; };
const recs = (M) => M.cat.map(wrapRec);
const findRec = (M, id) => { const a = M.cat.find((x) => x[0] === id); return a ? wrapRec(a) : undefined; };
const artist = (M, who) => (M.ar[who] ||= { sk: r3(talentOf(who)), rep: 5, g: genreOf(who), lab: null, cut: 0, songs: 0 });

// ------------------------------------------------------------------ the things anybody may do (the same for everyone)
const res = (ok, msg) => ({ ok, msg });
const done = (G, msg) => { own(G).n++; return res(true, msg); };
function run(G, who, id) { const co = firm(peek(G), id); if (!co) return [null, res(false, 'No such business.')]; if (managerOf(co) !== who) return [null, res(false, 'Only the largest holder runs it.')]; own(G); return [co]; }
export const offersShares = (G, co, who) => co.offer[who] ?? !isP(G, who);

export function buyStake(G, who, id, pct = 10) {
  const co = firm(peek(G), id); if (!co) return res(false, 'No such business.');
  const seller = holders(co).find((h) => h.name !== who && offersShares(G, co, h.name)); if (!seller) return res(false, 'Nobody is offering a share of it.');
  const take = Math.min(pct, seller.pct), price = r2(valueOf(G, co) * take / 100 * PREMIUM);
  if (capitalOf(G, who) < price) return res(false, 'That share costs ' + fmt(price) + '.');
  own(G); move(G, { p: who }, { p: seller.name }, price);
  const total = Object.values(co.sh).reduce((a, b) => a + b, 0), units = total * take / 100;
  co.sh[seller.name] -= units; if (co.sh[seller.name] < 1e-6) delete co.sh[seller.name];
  MVER++; co.sh[who] = r3((co.sh[who] || 0) + units); co.sh[seller.name] = r3(co.sh[seller.name]);
  return done(G, who + ' bought ' + Math.round(take) + '% of ' + co.name + ' from ' + seller.name + ' for ' + fmt(price) + '.');
}
export function offerStake(G, who, id, yes) { const co = firm(peek(G), id); if (!co || !co.sh[who]) return res(false, 'No share to offer.'); own(G); co.offer[who] = !!yes; return done(G, yes ? 'Your share is open to offers.' : 'Your share is not for sale.'); }
export function invest(G, who, id, amt) {
  const co = firm(peek(G), id); if (!co || !(amt > 0)) return res(false, 'Nothing to invest in.');
  if (capitalOf(G, who) < amt) return res(false, 'You need ' + fmt(amt) + '.');
  const value = Math.max(100, valueOf(G, co)), total = Object.values(co.sh).reduce((a, b) => a + b, 0);
  own(G); move(G, { p: who }, co, amt); MVER++; co.sh[who] = r3((co.sh[who] || 0) + total * amt / value);
  return done(G, who + ' put ' + fmt(amt) + ' into ' + co.name + ' and holds ' + Math.round(stakeOf(co, who)) + '%.');
}
export function setWage(G, who, id, wage) { const [co, no] = run(G, who, id); if (!co) return no; co.wage = r2(clamp(wage, 1, 30)); return done(G, co.name + ' pays ' + fmt2(co.wage) + ' a day.'); }
export const maxHands = (co) => KINDS[co.k].crew * co.lvl + 2;
export function setHands(G, who, id, n) { const [co, no] = run(G, who, id); if (!co) return no; co.hands = Math.round(clamp(n, 0, maxHands(co))); return done(G, co.name + ' will take on up to ' + co.hands + ' hands.'); }
export function setPrice(G, who, id, p) { const [co, no] = run(G, who, id); if (!co) return no; co.price = [0.9, 1, 1.1].includes(p) ? p : 1; return done(G, co.name + ': ' + (co.price < 1 ? 'cheap' : co.price > 1 ? 'dear' : 'fair') + ' prices.'); }
export function setAd(G, who, id, amt) { const [co, no] = run(G, who, id); if (!co) return no; co.ad = [0, 3, 8].includes(amt) ? amt : 0; return done(G, co.ad ? co.name + ' spends ' + fmt(co.ad) + ' a day on advertising.' : co.name + ' stops advertising.'); }
export const expandCost = (G, co) => Math.round(KINDS[co.k].open * co.lvl * 0.6);
export function expand(G, who, id) {
  const [co, no] = run(G, who, id); if (!co) return no; if (co.lvl >= MAX_LEVEL) return res(false, 'It is as large as the building allows.');
  const c = expandCost(G, co); if (co.cash < c) return res(false, 'Expanding costs ' + fmt(c) + ' from the reserve.');
  move(G, co, 'outfitters', c); co.lvl++; co.hands = Math.min(maxHands(co), co.hands + KINDS[co.k].crew - 1);
  return done(G, co.name + ' is enlarged to size ' + co.lvl + ' for ' + fmt(c) + '.');
}
export const openCost = (kind) => KINDS[kind].open + 300;
export function openFirm(G, who, kind) {
  if (!KINDS[kind]) return res(false, 'No such trade.'); const M0 = peek(G);
  if (M0.co.length >= MAX_FIRMS) return res(false, 'There is no room left to open another.');
  const cost = openCost(kind); if (capitalOf(G, who) < cost) return res(false, 'Opening one costs ' + fmt(cost) + '.');
  const M = own(G), co = { id: 'mu' + (M.co.length + 1), k: kind, name: String(who).split(' ').pop() + ' ' + KINDS[kind].t.replace(/^(\w)/, (m) => m.toUpperCase()), sh: { [who]: 100 }, cash: 0, lvl: 1, wage: goingWage(G), hands: KINDS[kind].crew - 1, price: 1, ad: 0, crew: [], offer: {}, in: 0, out: 0, open: 0, pl: [], fill: 1, shift: 0 };
  M.co.push(co); move(G, { p: who }, 'outfitters', cost - 300); move(G, { p: who }, co, 300);
  return done(G, who + ' opened ' + co.name + ' for ' + fmt(cost) + ', ' + fmt(300) + ' of it working capital.');
}
export function takeJob(G, who, id, yes = true) {
  const co = firm(peek(G), id); if (!co) return res(false, 'No such business.');
  if (yes && co.crew.includes(who)) return res(false, 'Already on the books.');
  if (yes && co.crew.length >= maxHands(co)) return res(false, 'No place on the crew.');
  const M = own(G); for (const c of M.co) c.crew = c.crew.filter((n) => n !== who); if (yes) co.crew.push(who);
  return done(G, yes ? who + ' is on the books at ' + co.name + ': ' + fmt2(co.wage) + ' each working day.' : who + ' left ' + co.name + '.');
}
export function workShift(G, who, id) {
  const co = firm(peek(G), id); if (!co) return res(false, 'No such business.');
  const day = G.career.s.day; if (peek(G).shifted?.[who] === day) return res(false, 'One shift a day.');
  if (co.cash < co.wage) return res(false, 'It cannot pay a shift today.');
  const M = own(G); M.shifted = { [who]: day }; co.shift++; move(G, co, { p: who }, co.wage);
  return done(G, 'A shift at ' + co.name + ': ' + fmt2(co.wage) + ' paid. The extra hand counts in tonight\'s work.');
}

// --- artists: writing, recording, pressing, signing, shows, advertising a record
export function compose(G, who, genre = null, kind = 'single') {
  if (!who) return res(false, 'Nobody to write it.');
  const M0 = peek(G); if (works(M0).some((w) => w.who === who)) return res(false, who + ' is still working on a record.');
  if (works(M0).length >= 14) return res(false, 'Every studio diary is full this week.');
  const M = own(G), A = artist(M, who), g = GENRES[genre] ? genre : A.g, k = kind === 'album' ? 'album' : 'single';
  A.songs++; const title = titleOf(who, g, A.songs);
  const w = mkWork({ id: 'w' + M.seq++, who, g, k, title, d: G.career.s.day });
  M.wk.push(w.a);
  return { ...done(G, who + ' wrote ' + (k === 'album' ? 'the album' : 'the single') + ' "' + title + '" (' + GENRES[g].t + ', ' + w.tracks + ' tracks).'), id: w.id };
}
// a session is booked for tonight; whoever pays is the artist's label, if signed, else the artist
export function bookSession(G, who, studioId, workId = null) {
  const M0 = peek(G), st = firm(M0, studioId); if (!st || st.k !== 'studio') return res(false, 'No such studio.');
  const w = works(M0).find((x) => (workId ? x.id === workId : x.who === who)); if (!w || w.who !== who) return res(false, who + ' has nothing to record.');
  if (w.sess >= w.need) return res(false, 'It is recorded already.');
  if (w.book) return res(false, 'A session is already booked.');
  const A = M0.ar[who] || {}, L = A.lab ? firm(M0, A.lab) : null, fee = studioFee(G, st);
  if ((L ? L.cash : capitalOf(G, who)) < fee) return res(false, 'A session at ' + st.name + ' costs ' + fmt2(fee) + '.');
  own(G); w.book = studioId;
  return done(G, who + ' booked a session at ' + st.name + ' for ' + fmt2(fee) + (L ? ', paid by ' + L.name : '') + '.');
}
function qualityOf(G, w, A, L) {
  const sq = w.sess ? w.sq / w.sess : 0.4;
  const lq = L ? 0.04 * (L.lvl - 1) + (gradeOf(G, L).score - 50) / 500 : 0;
  return Math.round(clamp(100 * (0.5 * A.sk + 0.38 * sq + 0.12 * Math.min(1, 0.4 + A.rep / 120)) + 100 * lq, 1, 99));
}
const criticOf = (w, q) => Math.round(clamp(q + ((hashStr('cr' + w.who + w.title) % 13) - 6), 1, 99));
export function release(G, who, workId = null, run = null) {
  const M0 = peek(G), w = works(M0).find((x) => (workId ? x.id === workId : x.who === who)); if (!w || w.who !== who) return res(false, 'No record of theirs to release.');
  if (w.sess < w.need) { const n = w.need - w.sess; return res(false, 'It still needs ' + n + ' session' + (n > 1 ? 's' : '') + '.'); }
  const M = own(G), A = artist(M, who), L = A.lab ? firm(M, A.lab) : null;
  const copies = Math.round(clamp(run ?? (L ? 18 * L.lvl + A.rep * 0.4 : 10 + A.rep * 0.25), 4, 400));
  const cost = r2(copies * PRESS_COST * (w.k === 'album' ? 1.6 : 1));
  const paid = L ? move(G, L, 'pressing works', Math.min(cost, L.cash)) : payFrom(G, who, 'pressing works', cost);
  const got = Math.max(1, Math.floor(copies * (cost ? paid / cost : 1)));
  const q = qualityOf(G, w, A, L);
  const rec = mkRec(['r' + M.seq++, who, w.g, w.k, w.title, L ? L.id : null, L ? A.cut : 0, w.st, G.career.s.day, q, got, 0, '', 0, 1, criticOf(w, q), 0, 0]);
  M.cat.push(rec.a); M.wk = M.wk.filter((x) => x !== w.a);
  trimCatalog(M);
  say(G, M, (w.k === 'album' ? 'Album' : 'Single') + ' out: ' + who + ' releases "' + rec.title + '" (' + GENRES[rec.g].t + (L ? ', ' + L.name : ', self-released') + '). The critics give it ' + rec.crit + '/100.', rec.k === 'album' || rec.q > 70);
  return { ...done(G, '"' + rec.title + '" is pressed (' + got + ' copies) and released.'), id: rec.id };
}
const runsLabel = (M, r, who) => { const L = r.lab ? firm(M, r.lab) : null; return L ? managerOf(L) === who : r.who === who; };
export function advertise(G, who, recId, amt = 3) {
  const M0 = peek(G), r = findRec(M0, recId); if (!r) return res(false, 'No such record.');
  if (who !== r.who && !runsLabel(M0, r, who)) return res(false, 'Only the artist, or whoever runs the label, advertises it.');
  own(G); r.ad = [0, 3, 8].includes(amt) ? amt : 3;
  return done(G, r.ad ? '"' + r.title + '" is advertised at ' + fmt(r.ad) + ' a day.' : '"' + r.title + '" is no longer advertised.');
}
export function setRecordPrice(G, who, recId, p) {
  const M0 = peek(G), r = findRec(M0, recId); if (!r) return res(false, 'No such record.');
  if (!runsLabel(M0, r, who)) return res(false, r.lab ? 'Whoever runs the label sets the price.' : 'Only the artist sets the price.');
  own(G); r.price = [0.9, 1, 1.1].includes(p) ? p : 1; return done(G, '"' + r.title + '" sells at ' + fmt2(basePrice(r)) + '.');
}
export function signArtist(G, who, labelId, artistName, cut = 0.25) {
  const [L, no] = run(G, who, labelId); if (!L) return no; if (L.k !== 'label') return res(false, 'Only a label signs artists.');
  const M = peek(G); if (!artistName) return res(false, 'No such artist.');
  if (M.ar[artistName]?.lab) return res(false, artistName + ' is already signed.');
  if (Object.values(M.ar).filter((a) => a.lab === L.id).length >= rosterCap(L)) return res(false, L.name + ' has no room on its roster (size ' + L.lvl + ' holds ' + rosterCap(L) + ').');
  artist(M, artistName).lab = L.id; M.ar[artistName].cut = clamp(cut, 0.1, 0.5);
  return done(G, L.name + ' signed ' + artistName + ', ' + Math.round(M.ar[artistName].cut * 100) + '% of record sales to the artist.');
}
export function dropArtist(G, who, labelId, artistName) {
  const [L, no] = run(G, who, labelId); if (!L) return no; const A = peek(G).ar[artistName]; if (A?.lab !== L.id) return res(false, 'Not on this label.');
  A.lab = null; A.cut = 0; return done(G, L.name + ' released ' + artistName + ' from the contract.');
}
// a show is booked for tonight at a hall; the hall's manager or the artist may book it
export function bookShow(G, who, venueId, artistName = who) {
  const M0 = peek(G), v = firm(M0, venueId); if (!v || v.k !== 'venue') return res(false, 'No such hall.');
  if (who !== artistName && managerOf(v) !== who) return res(false, 'Only the artist or whoever runs the hall books it.');
  if (!artistName) return res(false, 'No artist.');
  if (M0.shows.some((s) => s[0] === venueId)) return res(false, 'The hall is booked tonight.');
  if (M0.shows.some((s) => s[1] === artistName)) return res(false, artistName + ' plays elsewhere tonight.');
  const M = own(G); M.shows.push([venueId, artistName]); artist(M, artistName);
  return done(G, artistName + ' plays ' + v.name + ' tonight.');
}
function trimCatalog(M) {
  while (M.cat.length > CATALOG_MAX) {
    let i = recs(M).findIndex((r) => r.stock < 1); if (i < 0) i = 0;
    const r = mkRec(M.cat.splice(i, 1)[0]), T = (M.arch ||= { n: 0, sold: 0, rev: 0 }); T.n++; T.sold += r.sold; T.rev = r2(T.rev + r.rev);
  }
}
function say(G, M, text, loud = true) {
  M.news.unshift([G.career.s.day, text]); if (M.news.length > 3) M.news.length = 3;
  if (loud) { try { G.career.wire?.(text, 'The Esopus Courier'); } catch (e) { /* the wire is optional */ } }
}

// ------------------------------------------------------------------ owners and musicians who are not at the keyboard decide for themselves
function decideFirm(G, co, i) {
  const who = managerOf(co); if (!who || isP(G, who) || (G.career.s.day + i) % 5) return;
  const M = own(G);
  if (co.cash < co.wage * co.hands * 3 && capitalOf(G, who) > 400) invest(G, who, co.id, 200);
  const gw = goingWage(G); if (Math.abs(co.wage - gw) > 0.2) setWage(G, who, co.id, gw);
  if (co.fill < 0.35 && co.price > 0.9) setPrice(G, who, co.id, 0.9); else if (co.fill > 0.85 && co.price < 1.1) setPrice(G, who, co.id, 1.1); else if (co.fill >= 0.35 && co.fill <= 0.85 && co.price !== 1) setPrice(G, who, co.id, 1);
  const a = co.fill < 0.5 && co.cash > 300 ? 3 : 0; if (a !== co.ad) setAd(G, who, co.id, a);
  if (co.k === 'label') {
    const roster = Object.values(M.ar).filter((x) => x.lab === co.id).length;
    if (roster < rosterCap(co) && co.cash > 300) {
      const free = Object.entries(M.ar).filter(([n, x]) => !x.lab && n !== who && x.rep >= 12).sort((x, y) => y[1].rep - x[1].rep || (x[0] < y[0] ? -1 : 1))[0];
      if (free) signArtist(G, who, co.id, free[0], 0.25);
    }
    const best = recs(M).filter((r) => r.lab === co.id && r.stock >= 1 && G.career.s.day - r.d < 40).sort((x, y) => y.q - x.q)[0];
    if (best && !best.ad && co.cash > 400) advertise(G, who, best.id, 3);
  }
  if (co.pl.length >= 7 && weekNet(co) > 3 && co.fill > 0.7 && co.cash > expandCost(G, co) * 1.4) expand(G, who, co.id);
}
function decideArtist(G, who, i) {
  const M = own(G), s = G.career.s, A = M.ar[who]; if (!A || isP(G, who)) return;
  const L = A.lab ? firm(M, A.lab) : null;
  const w = works(M).find((x) => x.who === who);
  if (!w) {
    const last = [...recs(M)].reverse().find((r) => r.who === who);
    const gap = 16 + (hashStr('gp' + who) % 14);
    if (last && s.day - last.d < gap) return;
    if ((s.day + i) % 3) return;
    const funds = L ? L.cash : capitalOf(G, who);
    if (funds < 80) return;
    compose(G, who, A.g, A.songs % 3 === 2 ? 'album' : 'single');
    return;
  }
  if (w.sess < w.need) {
    if (w.book) return;
    const sts = M.co.filter((c) => c.k === 'studio').sort((a, b) => pull(G, b) - pull(G, a) || (a.id < b.id ? -1 : 1));
    const funds = L ? L.cash : capitalOf(G, who);
    const st = sts.find((c) => studioFee(G, c) <= funds * 0.5); if (st) bookSession(G, who, st.id, w.id);
    return;
  }
  release(G, who, w.id);
}
function decideShows(G) {
  const M = own(G), s = G.career.s;
  const stars = Object.entries(M.ar).filter(([, a]) => a.rep >= 8).sort((a, b) => b[1].rep - a[1].rep || (a[0] < b[0] ? -1 : 1)).map(([n]) => n);
  M.co.filter((c) => c.k === 'venue').forEach((v, i) => {
    if (M.shows.some((x) => x[0] === v.id) || (s.day + i) % 2) return;
    const k = stars.length ? (s.day * 3 + i * 5) % stars.length : 0;
    const who = stars.length ? [...stars.slice(k), ...stars.slice(0, k)].find((n) => !M.shows.some((x) => x[1] === n) && n !== playerName(G)) : null;
    if (who) M.shows.push([v.id, who]);
  });
}
function investors(G) {
  const M = own(G); if (G.career.s.day % 7) return;
  const best = [...M.co].sort((a, b) => weekNet(b) - weekNet(a))[0]; if (!best || weekNet(best) <= 0) return;
  const me = playerName(G), price = valueOf(G, best) * 0.05 * PREMIUM;
  const who = peopleOf(G).filter((n) => n !== me && n !== managerOf(best) && capitalOf(G, n) > price * 3).sort((a, b) => capitalOf(G, b) - capitalOf(G, a))[0];
  if (who) buyStake(G, who, best.id, 5);
}

// ------------------------------------------------------------------ one day of the trade. Returns what the treasury is owed.
export function musicDay(G) {
  const s = G.career.s, M = own(G); if (M.day === s.day) return { tax: 0, cause: null };
  const E = s.eco || {}, gw = goingWage(G), day = s.day, prevDay = M.day;
  const before = Object.fromEntries(M.co.map((c) => [c.id, c.cash]));
  M.co.forEach((c, i) => decideFirm(G, c, i)); investors(G);
  M.wk = works(M).filter((w) => day - w.d < 45 || w.sess >= w.need).map((w) => w.a);   // a record left unrecorded for six weeks is set aside
  Object.keys(M.ar).forEach((n, i) => decideArtist(G, n, i)); decideShows(G);
  let taxed = 0; const duty = (from, gross) => { taxed += move(G, from, 'treasury', gross * DUTY); };
  const hands = (co, want = co.hands) => {
    move(G, co, 'outfitters', Math.min(co.cash, KINDS[co.k].upkeep * co.lvl));
    move(G, co, 'papers', Math.min(co.cash, co.ad));
    const active = Math.max(0, Math.min(co.hands, want, Math.floor(co.cash / Math.max(1, co.wage))));
    const named = co.crew.slice(0, active); for (const n of named) move(G, co, { p: n }, co.wage);
    move(G, co, 'crews', co.wage * Math.max(0, active - named.length));
    return active + co.shift;
  };
  const booked = {}; for (const w of works(M)) if (w.book) booked[w.book] = (booked[w.book] || 0) + 1;
  for (const sh of M.shows) booked[sh[0]] = (booked[sh[0]] || 0) + 1;
  for (const c of M.co) if (c.k === 'label') booked[c.id] = recs(M).some((r) => r.lab === c.id && day - r.d < 60) ? c.hands : 1;
  const crewOf = {}; for (const c of M.co) crewOf[c.id] = hands(c, booked[c.id] ? c.hands : Math.min(1, c.hands));
  const skillOf = (co) => clamp(0.6 + 0.4 * co.wage / gw, 0.7, 1.15);

  // 1. sessions booked for tonight
  let sessions = 0; const used = {};
  for (const w of works(M)) {
    if (!w.book) continue; const st = firm(M, w.book); w.book = 0; if (!st) continue;
    used[st.id] = used[st.id] || 0; if (used[st.id] >= sessionCap(st)) continue;
    const A = M.ar[w.who] || {}, L = A.lab ? firm(M, A.lab) : null, fee = studioFee(G, st);
    let paid = L ? move(G, L, st, Math.min(fee, L.cash)) : payFrom(G, w.who, st, fee);
    if (L && paid < fee * 0.5) paid = r2(paid + payFrom(G, w.who, st, fee - paid));   // a label short of money: the artist pays the session
    if (paid < fee * 0.5) continue;
    used[st.id]++; sessions++;
    const sq = clamp((0.35 + 0.15 * st.lvl) * skillOf(st) * (crewOf[st.id] > 0 ? 1 : 0.8) * (paid / fee), 0.1, 1);
    w.sess++; w.sq = r3(w.sq + sq); w.st = st.id;
    if (M.ar[w.who]) M.ar[w.who].sk = r3(Math.min(0.98, M.ar[w.who].sk + 0.004));
  }
  for (const st of M.co.filter((c) => c.k === 'studio')) st.fill = r2(st.fill * 0.8 + 0.2 * clamp((used[st.id] || 0) / sessionCap(st), 0, 1));

  // 2. records: listeners buy; labels press more while a record still sells; artists advertise their own
  const spend = clamp(E.sec?.town?.out || 1, 0.4, 1.8), mood = 0.7 + 0.6 * (E.conf ?? 0.5);
  const taste = {}; for (const g of GENRE_KEYS) taste[g] = 0.85 + 0.3 * ((hashStr('taste' + g + Math.floor(day / 30)) % 100) / 100);
  const ap = new Map(); for (const r of recs(M)) ap.set(r.id, appeal(G, r, day, taste));
  const pullSum = [...ap.values()].reduce((a, b) => a + b, 0) || 1;
  const buyers = 26 * spend * mood;
  let sold = 0, sales = 0, pressed = 0; const labelPressed = {};
  for (const r of recs(M)) {
    const L = r.lab ? firm(M, r.lab) : null;
    if (L) {
      move(G, L, 'papers', Math.min(L.cash, r.ad));
      const want = day - r.d < 60 ? Math.ceil(weekSold(r) / 2) : 0;
      const room = pressCap(L) - (labelPressed[L.id] || 0);
      if (want > r.stock && room > 0) {
        const n = Math.min(want - r.stock, room), c = n * PRESS_COST * (r.k === 'album' ? 1.6 : 1), paid = move(G, L, 'pressing works', Math.min(c, Math.max(0, L.cash - 50)));
        const got = c ? Math.floor(n * paid / c) : 0; r.stock += got; pressed += got; labelPressed[L.id] = (labelPressed[L.id] || 0) + got;
      }
    } else if (r.ad) payFrom(G, r.who, 'papers', r.ad);
    const want = buyers * ap.get(r.id) / pullSum * Math.min(2, 0.5 + M.cat.length / 8);
    let q = Math.min(r.stock, Math.floor(want));
    if (!q && r.stock && want > 0 && (hashStr(r.id + ':' + day) % 1000) / 1000 < want) q = 1;
    r.wk = [...String(r.wk || '').slice(-6), Math.min(9, q)].join('');   // the last seven days of sales, one digit a day (9 = nine or more)
    if (!q) continue;
    const gross = r2(q * basePrice(r));
    if (L) { move(G, 'listeners', L, gross); duty(L, gross); move(G, L, { p: r.who }, gross * (r.cut || 0.25)); }
    else { move(G, 'listeners', { p: r.who }, gross); duty({ p: r.who }, Math.min(gross, spendable(G, r.who))); }
    r.stock -= q; r.sold += q; r.rev = r2(r.rev + gross); sold += q; sales += gross;
    if (M.ar[r.who]) M.ar[r.who].rep = r3(Math.min(100, M.ar[r.who].rep + q * 0.08));
  }
  for (const L of M.co.filter((c) => c.k === 'label')) L.fill = r2(L.fill * 0.8 + 0.2 * clamp((labelPressed[L.id] || 0) / pressCap(L) + recs(M).filter((r) => r.lab === L.id && weekSold(r) > 0).length / 6, 0, 1));

  // 3. radio: the stations pay for what they play, split by the contract
  let played = 0;
  const weights = recs(M).filter((r) => day - r.d < 120).map((r) => [r, Math.pow(r.q / 50, 2) * (1 + r.ad / 4) * (1 + (M.ar[r.who]?.rep || 0) / 50) * Math.exp(-(day - r.d) / 45)]);
  const wsum = weights.reduce((a, [, w]) => a + w, 0) || 1;
  for (const [r, w] of weights) {
    const p = r2(RADIO0 * spend * w / wsum); if (p < 0.01) continue;
    const L = r.lab ? firm(M, r.lab) : null; r.plays = r2(r.plays * 0.9 + p); played += p;
    if (L) { move(G, 'radio', L, p); move(G, L, { p: r.who }, p * (r.cut || 0.25)); } else move(G, 'radio', { p: r.who }, p);
  }

  // 4. tonight's shows
  let shows = 0, tickets = 0, gate = 0; const hall = {};
  for (const [sv, sw] of M.shows) { const sh = { v: sv, who: sw };
    const v = firm(M, sh.v); if (!v) continue; const A = artist(M, sh.who);
    const seats = seatsOf(v), price = r2(2.5 * v.price);
    const draw = clamp((0.12 + A.rep / 70) * (gradeOf(G, v).score / 60) * (1 + Math.sqrt(v.ad) / 7) / Math.pow(v.price, 1.6) * mood, 0.03, 1);
    const n = Math.min(seats, Math.round(seats * draw)); if (!n) continue;
    const gross = r2(n * price); move(G, 'listeners', v, gross); duty(v, gross);
    const art = r2(gross * (1 - VENUE_CUT));
    move(G, v, { p: sh.who }, art);
    const L = A.lab ? firm(M, A.lab) : null;
    if (L) move(G, { p: sh.who }, L, Math.min(art * 0.1, spendable(G, sh.who)));   // a signed artist's label takes a tenth of the artist's gate
    A.rep = r3(Math.min(100, A.rep + n / seats * 1.5));
    shows++; tickets += n; gate += gross; hall[v.id] = n / seats;
    if (n >= seats) say(G, M, 'Sold out: ' + sh.who + ' filled all ' + seats + ' seats at ' + v.name + '.', true);
  }
  M.shows = [];
  for (const v of M.co.filter((c) => c.k === 'venue')) v.fill = r2(v.fill * 0.8 + 0.2 * (hall[v.id] || 0.2));

  // 5. renown fades slowly; profits above a working reserve go to the holders
  if (day % 7 === 0) for (const a of Object.values(M.ar)) a.rep = r3(Math.max(2, a.rep * 0.97));
  for (const c of M.co) {
    c.pl.push(Math.round(c.cash - before[c.id])); if (c.pl.length > 5) c.pl.shift(); c.shift = 0;
    const excess = c.cash - 700 * c.lvl;
    if (excess > 4) { const out = excess * 0.25; for (const h of holders(c)) move(G, c, { p: h.name }, out * h.pct / 100); }
  }

  // 6. the chart: the week's sales and radio play, counted together
  const prevTop = M.chart[0]?.id;
  M.chart = recs(M).map((r) => ({ id: r.id, pts: r2(weekSold(r) + r.plays * 0.05) })).sort((a, b) => b.pts - a.pts || (a.id < b.id ? -1 : 1)).slice(0, 8);
  if (M.chart[0] && M.chart[0].id !== prevTop && prevTop != null) { const top = findRec(M, M.chart[0].id); if (top) say(G, M, 'Number one on the chart: "' + top.title + '" by ' + top.who + '.', true); }

  const due = taxed + M.carry, whole = Math.floor(due); M.carry = r2(due - whole);
  M.last = { sessions, sold, sales: r2(sales), pressed, radio: r2(played), shows, tickets, gate: r2(gate), tax: whole };
  M.day = day; M.n++;
  if (typeof window !== 'undefined' && !window.ONUM_MUSIC) startMusic(G);
  return { tax: whole, cause: null };
}
export function weekSold(r) { const w = r.wk; if (!w) return 0; let t = 0; for (let i = 0; i < w.length; i++) t += w.charCodeAt(i) - 48; return t; }
function appeal(G, r, day, taste) {
  const M = peek(G), A = M.ar[r.who] || { rep: 5 }, age = day - r.d;
  const fresh = Math.exp(-age / (r.k === 'album' ? 50 : 30));
  const L = r.lab ? firm(M, r.lab) : null;
  return Math.pow(r.q / 50, 2.2) * (0.6 + A.rep / 40) * (1 + Math.sqrt(r.ad + (L ? L.ad : 0)) / 3) * fresh * (taste[r.g] || 1) / Math.pow(r.price || 1, 1.8) * Math.pow(r.crit / 60, 0.5);
}

// ------------------------------------------------------------------ what the views read (cached until something changes)
const SNAPS = new WeakMap();
export function snapshot(G) {
  const M = peek(G), key = M.n + ':' + G.career.s.day + ':' + Math.round(capitalOf(G, playerName(G)));
  const hit = SNAPS.get(M); if (hit && hit.key === key) return hit.v;
  const name = (id) => firm(M, id)?.name || null;
  const v = {
    day: M.day, last: M.last, news: M.news.slice(), chart: M.chart.map((c, i) => { const r = findRec(M, c.id); return { ...c, rank: i + 1, who: r?.who, title: r?.title }; }),
    firms: M.co.map((c) => ({ id: c.id, kind: c.k, name: c.name, manager: managerOf(c), holders: holders(c), cash: c.cash, lvl: c.lvl, wage: c.wage, hands: c.hands, price: c.price, ad: c.ad, crew: c.crew.slice(), value: valueOf(G, c), grade: gradeOf(G, c), week: weekNet(c),
      cap: c.k === 'studio' ? sessionCap(c) : c.k === 'label' ? pressCap(c) : seatsOf(c), roster: c.k === 'label' ? Object.entries(M.ar).filter(([, a]) => a.lab === c.id).map(([n]) => n) : [] })),
    artists: Object.entries(M.ar).map(([n, a]) => ({ name: n, ...a, label: a.lab ? name(a.lab) : null, genre: GENRES[a.g].t })).sort((a, b) => b.rep - a.rep || (a.name < b.name ? -1 : 1)),
    works: works(M).map((w) => ({ id: w.id, who: w.who, g: w.g, k: w.k, title: w.title, tracks: w.tracks, st: w.st, need: w.need, sess: w.sess, d: w.d, book: w.book, studio: w.st ? name(w.st) : null })),
    catalog: [...recs(M)].reverse().map((r) => ({ ...r.toJSON(), wk: undefined, label: r.lab ? name(r.lab) : 'Self-released', genre: GENRES[r.g].t, motif: motifOf(r.who, r.title, r.g), unit: basePrice(r), rank: (M.chart.findIndex((c) => c.id === r.id) + 1) || null })),
    archive: M.arch || { n: 0, sold: 0, rev: 0 }, shows: M.shows.map(([v, who]) => ({ v, who, venue: name(v) })),
  };
  SNAPS.set(M, { key, v }); return v;
}

// ------------------------------------------------------------------ playable preview: the record's own tune, on Web Audio, only when asked
let ACTX = null, PLAYING = [];
export function previewScore(rec) {
  const m = rec.motif || motifOf(rec.who, rec.title, rec.g), beat = 60 / m.bpm, f0 = 261.63 * Math.pow(2, m.root / 12) / 2;
  const hz = (semi) => f0 * Math.pow(2, semi / 12), notes = [], chords = [];
  const SC = (GENRES[rec.g] || GENRES.folk).scale, third = m.minor ? 3 : 4;
  for (let bar = 0; bar < 4; bar++) {
    const d = m.prog[bar % m.prog.length], root = SC[d % SC.length];
    const t3 = SC[(d + 2) % SC.length] - SC[d] + (d + 2 >= SC.length ? 12 : 0);
    chords.push({ t: bar * 4 * beat, dur: 4 * beat, hz: [hz(root), hz(root + (t3 || third)), hz(root + 7)] });
    for (let i = 0; i < 4; i++) notes.push({ t: (bar * 4 + i) * beat, dur: beat * 0.9, hz: hz(12 + m.mel[(bar * 4 + i) % m.mel.length]) });
  }
  return { notes, chords, wave: m.wave, seconds: 16 * beat, key: m.key, bpm: m.bpm };
}
export function stopPreview() { for (const n of PLAYING) { try { n.stop(); } catch (e) { } } PLAYING = []; }
export function playPreview(rec) {
  try {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext); if (!AC) return { ok: false, msg: 'No sound on this device.' };
    ACTX ||= new AC(); if (ACTX.state === 'suspended') ACTX.resume?.();
    stopPreview();
    const S = previewScore(rec), t0 = ACTX.currentTime + 0.05, master = ACTX.createGain(); master.gain.value = 0.18; master.connect(ACTX.destination);
    const tone = (hz, t, dur, wave, vol) => { const o = ACTX.createOscillator(), g = ACTX.createGain(); o.type = wave; o.frequency.value = hz; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05); PLAYING.push(o); };
    for (const c of S.chords) for (const h of c.hz) tone(h / 2, t0 + c.t, c.dur, 'sine', 0.35);
    for (const n of S.notes) tone(n.hz, t0 + n.t, n.dur, S.wave, 0.6);
    return { ok: true, msg: 'Playing "' + rec.title + '" in ' + S.key + ', ' + S.bpm + ' to the minute.', score: S };
  } catch (e) { return { ok: false, msg: 'The preview could not play.' }; }
}

// ------------------------------------------------------------------ the phone views
let SAID = { text: '', at: 0 }, TAB = 'charts';
export function mountMusic(G, host, redraw) {
  if (typeof window !== 'undefined' && !window.ONUM_MUSIC) startMusic(G);
  const V = snapshot(G), me = playerName(G), cash = capitalOf(G, me), M = peek(G);
  const again = () => { if (redraw) redraw(); else mountMusic(G, host); };
  const note = (t) => el('p', { class: 'note', style: { fontSize: '12.5px', opacity: 0.85, margin: '4px 0' } }, t);
  const head = (t) => el('h3', { style: { margin: '12px 0 4px', color: 'var(--gold, #c9a45c)' } }, t);
  const line = (k, v) => el('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '10px', padding: '3px 0', borderBottom: '1px solid rgba(255,255,255,.06)' } }, el('span', null, k), el('b', { style: { textAlign: 'right' } }, v));
  const say_ = (r) => { SAID = { text: r?.msg || '', at: Date.now() }; G.ui?.toast?.(SAID.text, '', 3600); again(); };
  const msg = note(Date.now() - SAID.at < 8000 ? SAID.text : ''); msg.style.color = '#e8c56a'; msg.dataset.muMsg = '1';
  const btn = (act, label, fn) => el('button', { class: 'btn small', 'data-mu': act, style: { margin: '2px 4px 2px 0' }, onclick: () => say_(fn()) }, label);
  const co = (id) => M.co.find((c) => c.id === id);
  const tabs = el('div', { style: { display: 'flex', gap: '4px', flexWrap: 'wrap', margin: '6px 0' } });
  for (const [k, t] of [['charts', 'Charts'], ['catalog', 'Catalog'], ['artists', 'Artists'], ['firms', 'Studios, labels & halls'], ['mine', 'Your music']]) tabs.append(el('button', { class: 'btn small' + (TAB === k ? ' primary' : ''), 'data-mu': 'tab:' + k, onclick: () => { TAB = k; again(); } }, t));
  const out = [head('Music: records, studios, labels and halls'), tabs, msg];
  const L = V.last;
  out.push(L ? line('Yesterday', L.sessions + ' sessions \u00b7 ' + L.sold + ' records sold (' + fmt(L.sales) + ') \u00b7 radio ' + fmt(L.radio) + ' \u00b7 ' + L.shows + ' shows, ' + L.tickets + ' tickets \u00b7 duty ' + fmt(L.tax)) : note('The first day of the music trade is counted tonight.'));
  const preview = (r) => btn('play:' + r.id, '\u25b6 Play preview', () => playPreview(r));
  const recLine = (r) => el('div', { class: 'item', 'data-mu-rec': r.id }, el('div', { class: 'h' }, '"' + r.title + '" \u00b7 ' + r.who),
    el('div', { class: 'm' }, (r.k === 'album' ? 'Album' : 'Single') + ' \u00b7 ' + r.genre + ' \u00b7 ' + r.tracks + ' tracks \u00b7 ' + r.label + ' \u00b7 day ' + r.d + ' \u00b7 quality ' + r.q + ' \u00b7 critics ' + r.crit + ' \u00b7 sold ' + r.sold + ' \u00b7 ' + r.stock + ' in stock \u00b7 ' + fmt2(r.unit) + (r.rank ? ' \u00b7 chart #' + r.rank : '')),
    el('div', { class: 'm' }, 'In ' + r.motif.key + ', ' + r.motif.bpm + ' bpm' + (r.st ? ' \u00b7 recorded at ' + (co(r.st)?.name || 'a studio') : '')), preview(r));
  if (TAB === 'charts') {
    out.push(head('The chart'));
    if (!V.chart.length) out.push(note('No records are out yet.'));
    for (const c of V.chart) { const r = V.catalog.find((x) => x.id === c.id); out.push(el('div', { class: 'item', 'data-mu-chart': String(c.rank) }, el('div', { class: 'h' }, c.rank + '. "' + c.title + '" \u00b7 ' + c.who), el('div', { class: 'm' }, (r ? r.genre + ' \u00b7 ' + r.label + ' \u00b7 ' : '') + c.pts + ' points this week'), r ? preview(r) : null)); }
    if (V.news.length) { out.push(head('In the papers')); for (const n of V.news.slice(0, 5)) out.push(note('Day ' + n[0] + ': ' + n[1])); }
  } else if (TAB === 'catalog') {
    out.push(head('The catalog (' + V.catalog.length + ' records' + (V.archive.n ? ', ' + V.archive.n + ' archived' : '') + ')'));
    for (const r of V.catalog.slice(0, 30)) out.push(recLine(r));
  } else if (TAB === 'artists') {
    out.push(head('Artists'));
    for (const a of V.artists) out.push(el('div', { class: 'item', 'data-mu-artist': a.name }, el('div', { class: 'h' }, a.name), el('div', { class: 'm' }, GENRES[a.g].t + ' \u00b7 skill ' + Math.round(a.sk * 100) + ' \u00b7 renown ' + Math.round(a.rep) + ' \u00b7 ' + (a.label ? a.label + ', ' + Math.round(a.cut * 100) + '% royalty' : 'unsigned'))));
    if (V.works.length) { out.push(head('Being written and recorded')); for (const w of V.works) out.push(note(w.who + ': "' + w.title + '" (' + GENRES[w.g].t + ' ' + w.k + ', ' + w.tracks + ' tracks) \u00b7 ' + w.sess + '/' + w.need + ' sessions' + (w.studio ? ' at ' + w.studio : '') + (w.book ? ' \u00b7 booked tonight at ' + co(w.book)?.name : ''))); }
  } else if (TAB === 'firms') {
    for (const f of V.firms) {
      const mine = f.manager === me, holds = f.holders.find((h) => h.name === me)?.pct || 0, c = co(f.id);
      const d = el('div', { class: 'item', 'data-mu-firm': f.id }, el('div', { class: 'h' }, f.name + ' \u00b7 ' + KINDS[f.kind].t),
        el('div', { class: 'm' }, 'Run by ' + f.manager + (holds ? ' \u00b7 you hold ' + Math.round(holds) + '%' : '') + ' \u00b7 size ' + f.lvl + ' \u00b7 grade ' + f.grade.mark + ' \u00b7 reserve ' + fmt(f.cash) + ' \u00b7 worth ' + fmt(f.value) + ' \u00b7 week ' + fmt(f.week)),
        el('div', { class: 'm' }, (f.kind === 'studio' ? f.cap + ' sessions a night, ' + fmt2(studioFee(G, c)) + ' a session' : f.kind === 'label' ? 'presses ' + f.cap + ' a day \u00b7 roster ' + f.roster.length + '/' + rosterCap(c) + (f.roster.length ? ': ' + f.roster.join(', ') : '') : f.cap + ' seats') + ' \u00b7 pay ' + fmt2(f.wage) + ' \u00b7 ' + (f.price < 1 ? 'cheap' : f.price > 1 ? 'dear' : 'fair') + (f.ad ? ' \u00b7 ads ' + fmt(f.ad) + '/day' : '')));
      const row = el('div');
      if (!mine) row.append(btn('stake:' + f.id, 'Buy 10% (' + fmt(f.value * 0.1 * PREMIUM) + ')', () => buyStake(G, me, f.id, 10)));
      row.append(btn('invest:' + f.id, 'Invest \u0192200', () => invest(G, me, f.id, 200)));
      row.append(btn('job:' + f.id, f.crew.includes(me) ? 'Leave the crew' : 'Take a job', () => takeJob(G, me, f.id, !f.crew.includes(me))));
      if (f.crew.includes(me)) row.append(btn('shift:' + f.id, 'Work a shift', () => workShift(G, me, f.id)));
      if (mine) {
        row.append(btn('wage+:' + f.id, 'Pay +1', () => setWage(G, me, f.id, f.wage + 1)), btn('wage-:' + f.id, 'Pay -1', () => setWage(G, me, f.id, f.wage - 1)));
        row.append(btn('price:' + f.id, 'Change prices', () => setPrice(G, me, f.id, f.price === 1 ? 0.9 : f.price === 0.9 ? 1.1 : 1)));
        row.append(btn('ad:' + f.id, 'Change advertising', () => setAd(G, me, f.id, f.ad === 0 ? 3 : f.ad === 3 ? 8 : 0)));
        row.append(btn('expand:' + f.id, 'Expand (' + fmt(expandCost(G, c)) + ')', () => expand(G, me, f.id)));
        if (f.kind === 'label') { const free = V.artists.find((a) => !a.lab); if (free) row.append(btn('sign:' + f.id, 'Sign ' + free.name, () => signArtist(G, me, f.id, free.name, 0.25))); for (const n of f.roster) row.append(btn('drop:' + f.id + ':' + n, 'Release ' + n, () => dropArtist(G, me, f.id, n))); }
        if (f.kind === 'venue') { row.append(btn('book:' + f.id, 'Book yourself tonight', () => bookShow(G, me, f.id, me))); const star = V.artists.find((a) => a.name !== me); if (star) row.append(btn('bookstar:' + f.id, 'Book ' + star.name + ' tonight', () => bookShow(G, me, f.id, star.name))); }
      }
      d.append(row); out.push(d);
    }
    out.push(head('Open your own'), note('Your purse: ' + fmt(cash) + '.'));
    const o = el('div'); for (const k of Object.keys(KINDS)) o.append(btn('open:' + k, 'Open a ' + KINDS[k].t.toLowerCase() + ' (' + fmt(openCost(k)) + ')', () => openFirm(G, me, k)));
    out.push(o);
  } else {
    const A = M.ar[me], w = works(M).find((x) => x.who === me);
    out.push(head('Your music'), note('Your purse: ' + fmt(cash) + '.' + (A ? ' ' + GENRES[A.g].t + ' \u00b7 skill ' + Math.round(A.sk * 100) + ' \u00b7 renown ' + Math.round(A.rep) + ' \u00b7 ' + (A.lab ? 'signed to ' + co(A.lab)?.name : 'unsigned') : '')));
    if (!w) { const g = el('div'); for (const k of GENRE_KEYS) g.append(btn('compose:' + k, 'Write a ' + GENRES[k].t.toLowerCase() + ' single', () => compose(G, me, k, 'single'))); g.append(btn('compose:album', 'Write an album', () => compose(G, me, A?.g || null, 'album'))); out.push(g); }
    else {
      out.push(note('"' + w.title + '" (' + GENRES[w.g].t + ' ' + w.k + ', ' + w.tracks + ' tracks): ' + w.sess + '/' + w.need + ' sessions recorded' + (w.book ? ', booked tonight at ' + co(w.book)?.name : '') + '.'));
      const g = el('div');
      if (w.sess < w.need && !w.book) for (const st of V.firms.filter((f) => f.kind === 'studio')) g.append(btn('session:' + st.id, 'Book ' + st.name + ' (' + fmt2(studioFee(G, co(st.id))) + ')', () => bookSession(G, me, st.id, w.id)));
      if (w.sess >= w.need) g.append(btn('release', 'Press and release it', () => release(G, me, w.id)));
      out.push(g);
    }
    const vg = el('div'); for (const v of V.firms.filter((f) => f.kind === 'venue')) vg.append(btn('play-at:' + v.id, 'Play ' + v.name + ' tonight', () => bookShow(G, me, v.id, me))); out.push(head('Play a hall'), vg);
    const mineRecs = V.catalog.filter((r) => runsLabel(M, r, me) || r.who === me);
    if (mineRecs.length) { out.push(head('Your records')); for (const r of mineRecs) { const d = recLine(r); d.append(btn('recad:' + r.id, r.ad ? 'Stop advertising it' : 'Advertise it (\u01923/day)', () => advertise(G, me, r.id, r.ad ? 0 : 3)), btn('recprice:' + r.id, 'Change its price', () => setRecordPrice(G, me, r.id, r.price === 1 ? 0.9 : r.price === 0.9 ? 1.1 : 1))); out.push(d); } }
  }
  host.replaceChildren(...out);
}
// the Finance app: what you hold in the music trade
export function mountMusicFinance(G, host, redraw) {
  const V = snapshot(G), me = playerName(G), M = peek(G);
  const head = (t) => el('h3', { style: { margin: '12px 0 4px', color: 'var(--gold, #c9a45c)' } }, t);
  const held = V.firms.filter((f) => f.holders.some((h) => h.name === me));
  const out = [head('Music holdings')];
  if (!held.length) out.push(el('p', { class: 'note', style: { fontSize: '12.5px', opacity: 0.85 } }, 'You hold no studio, label or hall yet. Stakes, owner controls and recording are in the Music section of the Economy page.'));
  for (const f of held) {
    const pct = f.holders.find((h) => h.name === me).pct;
    const d = el('div', { class: 'item', 'data-mu-holding': f.id }, el('div', { class: 'h' }, f.name + ' \u00b7 ' + Math.round(pct) + '%'), el('div', { class: 'm' }, KINDS[f.kind].t + ' \u00b7 grade ' + f.grade.mark + ' \u00b7 reserve ' + fmt(f.cash) + ' \u00b7 your share worth ' + fmt(f.value * pct / 100) + ' \u00b7 week ' + fmt(f.week) + (f.manager === me ? ' \u00b7 you run it' : '')));
    d.append(el('button', { class: 'btn small', 'data-mu': 'fin-invest:' + f.id, onclick: () => { const r = invest(G, me, f.id, 200); G.ui?.toast?.(r.msg, '', 3600); SAID = { text: r.msg, at: Date.now() }; if (redraw) redraw(); else mountMusicFinance(G, host); } }, 'Invest \u0192200'));
    if (f.manager === me) d.append(el('button', { class: 'btn small', 'data-mu': 'fin-expand:' + f.id, style: { marginLeft: '4px' }, onclick: () => { const r = expand(G, me, f.id); G.ui?.toast?.(r.msg, '', 3600); if (redraw) redraw(); else mountMusicFinance(G, host); } }, 'Expand'));
    out.push(d);
  }
  const recs = V.catalog.filter((r) => r.who === me);
  if (recs.length) out.push(el('div', { class: 'item' }, el('div', { class: 'm' }, 'Your records: ' + recs.length + ' \u00b7 ' + recs.reduce((a, r) => a + r.sold, 0) + ' copies sold')));
  host.replaceChildren(...out);
}

export function startMusic(G) {
  const me = () => playerName(G);
  const api = {
    snapshot: () => snapshot(G), state: () => peek(G), day: () => musicDay(G), capital: (who = me()) => capitalOf(G, who), musicians: () => musiciansOf(G),
    buyStake: (who, id, pct) => buyStake(G, who, id, pct), offerStake: (who, id, y) => offerStake(G, who, id, y), invest: (who, id, amt) => invest(G, who, id, amt), open: (who, kind) => openFirm(G, who, kind),
    wage: (who, id, w) => setWage(G, who, id, w), hands: (who, id, n) => setHands(G, who, id, n), price: (who, id, p) => setPrice(G, who, id, p), ad: (who, id, a) => setAd(G, who, id, a), expand: (who, id) => expand(G, who, id),
    job: (who, id, y) => takeJob(G, who, id, y), shift: (who, id) => workShift(G, who, id),
    compose: (who, g, k) => compose(G, who, g, k), session: (who, st, w) => bookSession(G, who, st, w), release: (who, w, run) => release(G, who, w, run), advertise: (who, r, a) => advertise(G, who, r, a), recordPrice: (who, r, p) => setRecordPrice(G, who, r, p),
    sign: (who, l, a, c) => signArtist(G, who, l, a, c), drop: (who, l, a) => dropArtist(G, who, l, a), show: (who, v, a) => bookShow(G, who, v, a), preview: (r) => playPreview(r), score: (r) => previewScore(r), mount: (h, r) => mountMusic(G, h, r),
  };
  G.music = api; if (typeof window !== 'undefined') window.ONUM_MUSIC = api;
  return api;
}
