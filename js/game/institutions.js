// Institutions, boards and the benefactors cycle.
// The republic's colleges, the Military College, the Naval Academy and its civic guilds, and the mutuals, banks and major
// firms of the cities, are run by the people in them. Nobody is the protagonist here: every citizen, student, graduate,
// worker, stockholder, officer and benefactor obeys the same rules, the player included.
// - People who study at, graduate from or lead an institution build standing, a career network and wealth over time.
//   Successful alumni rise onto the Benefactors Roll and endow their alma maters (now and then a rival), so better-funded
//   institutions draw stronger talent, turn out wealthier and more influential alumni, and compete across generations.
// - Leadership is chosen by internal votes, never public political elections: an institution's own faculty, students,
//   cadets, midshipmen, members and board vote for its president, the Military College's Commandant, the Naval Academy's
//   Commodore and the academy captains; a firm, bank or mutual's stockholders, partners and members vote for its board
//   and chief, weighted by their stake. Anyone inside, the player too, may vote and stand.
// - Schools compete on test scores, lectures, drills and the Pong Classic. The two academies carry federal base funding;
//   every school competes for federal grants and benefactor endowments on performance. Firms compete and draw the
//   highest-rated workers from the job-merit book into their top executive and board seats.
import { el, clamp, rng, bus } from '../util.js';
import { benefactorsOf, recordTreasuryGift, rankedRoll } from './benefactors.js';
import { ranked as meritRanked, standingOf } from './jobmerit.js';
import { endowFlowPerDay } from './school_finance.js';

const fmt = (n) => '\u0192' + Math.round(n || 0).toLocaleString('en-US');
const keyOf = (name) => String(name || '').trim().toLowerCase();
const hash = (t) => { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const r1 = (x) => Math.round(x * 10) / 10;
const TERM = 60, POLL = 6, GRANT_EVERY = 30, MAX_LOG = 40;
const LEDGER = 'The Capitol Ledger';

const FIRST = ['Ada', 'Aletta', 'Ambrose', 'Anneliese', 'Arjen', 'Bastiaan', 'Beatrix', 'Bram', 'Caleb', 'Clara', 'Cornelis', 'Delia', 'Dirk', 'Els', 'Evert', 'Femke', 'Gerrit', 'Hanna', 'Hendrik', 'Hester', 'Ida', 'Jan', 'Johanna', 'Joris', 'Katrijn', 'Kees', 'Lies', 'Lucas', 'Maarten', 'Marit', 'Neeltje', 'Pieter', 'Roos', 'Sander', 'Sofie', 'Teun', 'Willem', 'Wim'];
const LAST = ['de Wit', 'van Dam', 'Brouwer', 'Hendriks', 'Jansen', 'de Groot', 'Visser', 'Bos', 'Kuiper', 'Hoek', 'Schouten', 'van Rijn', 'Mol', 'Verhoef', 'Dekker', 'Blom', 'Hasbrouck', 'Ten Broeck', 'Roosa', 'Elmendorf', 'DuBois', 'Bevier', 'LeFevre', 'Schoonmaker', 'Van Alst', 'Coffin', 'Merritt', 'Ostrander', 'Thayer', 'Winslow'];
const genName = (k) => FIRST[Math.floor(hash('if' + k) * FIRST.length)] + ' ' + LAST[Math.floor(hash('il' + k) * LAST.length)];

// ---------------------------------------------------------------- the institutions and the firms
// kind: academy | college | guild
export const INST_DEF = [
  { id: 'mil', name: 'The Military College', city: 'Nieuw Oranje', kind: 'academy', head: 'Commandant', roll: 412, federal: 900, captains: ['Captain of Cadets', 'Captain of the Assault Course'] },
  { id: 'nav', name: 'The Naval Academy', city: 'Nieuw Oranje', kind: 'academy', head: 'Commodore', roll: 236, federal: 900, captains: ['Captain of Midshipmen', 'Captain of Seamanship'] },
  { id: 'esopus', name: 'Esopus University', city: 'Nieuw Oranje', kind: 'college', head: 'Rector', roll: 1840 },
  { id: 'haven', name: 'Havenport College of Navigation and Trade', city: 'Havenport', kind: 'college', head: 'Rector', roll: 1120 },
  { id: 'coal', name: 'Coalport School of Mines', city: 'Coalport', kind: 'college', head: 'Rector', roll: 760 },
  { id: 'haarlem', name: 'Nieuw Haarlem College', city: 'Nieuw Haarlem', kind: 'college', head: 'Rector', roll: 690 },
  { id: 'river', name: 'Riverbend College of Medicine', city: 'Riverbend', kind: 'college', head: 'Rector', roll: 540 },
  { id: 'guild', name: "The Merchants' Guild of Esopus", city: 'Nieuw Oranje', kind: 'guild', head: 'Master', roll: 310 },
  { id: 'wrights', name: "The Shipwrights' Guild of Havenport", city: 'Havenport', kind: 'guild', head: 'Master', roll: 220 },
];
const STOCK_CITY = { dock: 'Nieuw Oranje', line: 'Havenport', seam: 'Coalport', grange: 'Grantham', ord: 'Ordway', press: 'Nieuw Oranje', isle: 'Vlissingen', silv: 'Kestrel' };
const MUTUAL_DEF = [
  { id: 'mut:esopus', name: 'Esopus Mutual Assurance', city: 'Nieuw Oranje', kind: 'mutual', head: 'Chairman', chief: 'Chairman' },
  { id: 'mut:coal', name: 'Coalport Mutual', city: 'Coalport', kind: 'mutual', head: 'Chairman', chief: 'Chairman' },
  { id: 'mut:haven', name: "Havenport Mariners' Mutual", city: 'Havenport', kind: 'mutual', head: 'Chairman', chief: 'Chairman' },
  { id: 'bank:esopus', name: 'The Esopus Exchange Bank', city: 'Nieuw Oranje', kind: 'bank', head: 'Chairman', chief: 'Managing Director' },
  { id: 'bank:river', name: 'Riverbend Savings Bank', city: 'Riverbend', kind: 'bank', head: 'Chairman', chief: 'Managing Director' },
];

const rivalOf = (id) => (id === 'mil' ? 'nav' : id === 'nav' ? 'mil' : null);

// ---------------------------------------------------------------- the book
export function instOf(G) {
  const s = G.career.s;
  const I = (s.institutions ||= { v: 1, inst: {}, firms: {}, people: {}, votes: {}, hist: [], log: [], placements: [], risen: {}, born: s.day });
  I.inst ||= {}; I.firms ||= {}; I.people ||= {}; I.votes ||= {}; I.hist ||= []; I.log ||= []; I.placements ||= []; I.risen ||= {};
  if (!I.seeded) seedAll(G, I);
  syncFirms(G, I);
  return I;
}
const note = (I, s, t, k) => { I.log.push({ d: s.day, t, k }); if (I.log.length > MAX_LOG) I.log.splice(0, I.log.length - MAX_LOG); };

function seedAll(G, I) {
  const s = G.career.s, seed = G.seed, day = s.day || 1;
  I.seeded = 1;
  const pool = (seed.people || []).filter((p) => p.name && p.kind !== 'envoy' && keyOf(p.name) !== keyOf(seed.you?.name));
  const take = (k) => pool.length ? pool[Math.floor(hash(k) * pool.length)].name : genName(k);
  for (const d of INST_DEF) {
    const r = rng('inst:' + d.id);
    const x = (I.inst[d.id] = { id: d.id, name: d.name, city: d.city, kind: d.kind, headTitle: d.head, roll: d.roll, federal: d.federal || 0,
      tests: 62 + r() * 18, lectures: 60 + r() * 20, drills: d.kind === 'academy' ? 64 + r() * 20 : 0, pong: 50, talent: 55 + r() * 20,
      endowment: Math.round(d.roll * (20 + r() * 40)), grants: 0, alumniN: Math.round(d.roll * (4 + r() * 3)), score: 0, rank: 0, members: [], faculty: [], alumni: [] });
    // faculty and the board: people of the republic, plus a few scholars
    const fac = new Set();
    for (let i = 0; i < 4 && pool.length; i++) fac.add(take(d.id + ':fac:' + i));
    for (let i = 0; i < 3; i++) fac.add(genName(d.id + ':prof:' + i));
    x.faculty = [...fac];
    // students on the roll
    for (let i = 0; i < 6; i++) x.members.push(genName(d.id + ':stu:' + i));
    if (d.id === 'nav' && s.naval?.superintendent?.name) x.seedHead = s.naval.superintendent.name;
    if (d.id === 'mil') { try { const nm = pool.find((p) => /veteran|officer|colonel/i.test(p.bg || '')); if (nm) x.seedHead = nm.name; } catch (e) { } }
    // the alumni of the years before: graduates at every stage of a career
    const n = 9;
    for (let i = 0; i < n; i++) {
      const fromPool = i < 3 && pool.length;
      const name = fromPool ? take(d.id + ':alum:' + i) : genName(d.id + ':alum:' + i);
      if (I.people[keyOf(name)]?.alma) continue;
      const age = 24 + Math.floor(r() * 36);
      I.people[keyOf(name)] = { name, alma: d.id, role: 'alumnus', grad: day - (age - 22) * 12, age, standing: 20 + r() * 40, wealth: Math.round(800 + r() * r() * 90000), network: 10 + r() * 40, lead: 0 };
      x.alumni.push(keyOf(name));
    }
  }
  // the player's own place, only from what the record shows
  playerTies(G, I, true);
  // leadership at the start: whoever the institution had
  for (const d of INST_DEF) {
    const x = I.inst[d.id];
    const posts = [d.head, ...(d.captains || [])];
    x.posts = {};
    posts.forEach((post, i) => {
      const name = (i === 0 && x.seedHead) || x.faculty[i % x.faculty.length] || genName(d.id + post);
      x.posts[post] = { name, since: day - Math.floor(hash(d.id + post) * TERM) };
      const p = person(I, name); p.lead = 1; if (!p.inst) p.inst = d.id;
    });
    delete x.seedHead;
  }
  // first votes already on the calendar, staggered so the republic always has a board race somewhere
  INST_DEF.forEach((d, i) => openVotes(G, I, 'inst', d.id, day - 6 + ((i * 7) % 40), true));
}

function person(I, name, o = {}) {
  const k = keyOf(name);
  return (I.people[k] ||= { name, alma: null, role: o.role || 'citizen', standing: 20, wealth: 2000, network: 10, lead: 0, ...o });
}

// firms: the listed companies (stockholders), the mutuals (members) and the banks (shareholders and partners)
function syncFirms(G, I) {
  const s = G.career.s, seed = G.seed, day = s.day || 1;
  const stocks = [...(seed.market?.stocks || []), ...(s.town?.listed || [])].filter((st, i, a) => st.t && a.findIndex((q) => q.k === st.k) === i && a.findIndex((q) => q.t === st.t) === i);
  const defs = [];
  for (const st of stocks) if (st.t) defs.push({ id: 'co:' + st.k, stock: st.k, name: st.t, city: STOCK_CITY[st.k] || st.city || 'Nieuw Oranje', kind: 'company', head: 'Chairman', chiefTitle: 'Chief', chief: st.chief });
  for (const m of MUTUAL_DEF) defs.push({ ...m, chiefTitle: m.kind === 'bank' ? 'Managing Director' : 'Chief Underwriter', chief: null });
  for (const b of (s.mkt?.listed || [])) if (b.k && b.t && !defs.some((q) => q.stock === b.k)) defs.push({ id: 'co:' + b.k, stock: b.k, name: b.t, city: 'Nieuw Oranje', kind: 'company', head: 'Chairman', chiefTitle: 'Chief', chief: b.chief });
  // businesses on the player's own books in the capital are major firms too once they are held as shares
  let i = 0;
  for (const d of defs) {
    if (I.firms[d.id]) { i++; continue; }
    const r = rng('firm:' + d.id);
    const f = (I.firms[d.id] = { id: d.id, stock: d.stock || null, name: d.name, city: d.city, kind: d.kind, headTitle: d.head || 'Chairman', chiefTitle: d.chiefTitle || 'Chief',
      perf: 55 + r() * 25, worth: Math.round(40000 + r() * 120000), holders: {}, board: [], execs: [], posts: {} });
    const pool = (seed.people || []).filter((p) => p.name && p.kind !== 'envoy' && keyOf(p.name) !== keyOf(seed.you?.name));
    const add = (nm, stake, role) => { if (!nm) return; const k = keyOf(nm); f.holders[k] ||= { name: nm, stake: 0, role }; f.holders[k].stake += stake; };
    // holders: partners, members, stockholders inside the firm
    const nh = d.kind === 'mutual' ? 9 : 7;
    for (let j = 0; j < nh; j++) {
      const nm = j < 3 && pool.length ? pool[Math.floor(hash(d.id + ':h:' + j) * pool.length)].name : genName(d.id + ':h:' + j);
      add(nm, Math.round((d.kind === 'mutual' ? 1 : 20) + r() * (d.kind === 'mutual' ? 3 : 380)), d.kind === 'mutual' ? 'member' : d.kind === 'bank' && j % 3 === 0 ? 'partner' : 'stockholder');
    }
    const chief = d.chief || genName(d.id + ':chief');
    add(chief, Math.round(60 + r() * 200), d.kind === 'mutual' ? 'member' : 'stockholder');
    f.posts[f.headTitle] = { name: genName(d.id + ':chair'), since: day - Math.floor(r() * TERM) };
    if (keyOf(f.posts[f.headTitle].name) === keyOf(chief)) f.posts[f.headTitle].name = genName(d.id + ':chair2');
    add(f.posts[f.headTitle].name, Math.round(40 + r() * 150), d.kind === 'mutual' ? 'member' : 'stockholder');
    f.posts[f.chiefTitle] = { name: chief, since: day - Math.floor(r() * TERM) };
    f.board = [f.posts[f.headTitle].name, chief];
    for (let j = 0; f.board.length < 5 && j < 12; j++) { const nm = Object.values(f.holders)[j]?.name; if (nm && !f.board.some((b) => keyOf(b) === keyOf(nm))) f.board.push(nm); }
    openVotes(G, I, 'firm', d.id, day - 8 + ((i * 5) % 36), true);
    i++;
  }
  playerTies(G, I, false);
}

// the player is inside an institution or firm only by what the record shows, like anyone else
function playerTies(G, I, seeding) {
  const s = G.career.s, you = G.seed.you || {}, nm = you.name; if (!nm) return;
  const k = keyOf(nm), bg = String(you.bg || '');
  const join = (id, role) => { const x = I.inst[id]; if (!x) return; x.playerRole ||= role; const p = person(I, nm); if (!p.alma) { p.alma = id; p.role = role; p.player = 1; } };
  const c = s.college;
  if (c && ((c.sat || 0) > 0 || (c.course?.runs || 0) > 0 || c.scholar)) join('mil', (c.course?.runs || 0) > 0 ? 'cadet on the course' : 'attending lectures');
  if (s.naval?.scholar || s.naval?.enlisted) join('nav', 'midshipman');
  if (/developer|business|merchant|bank|trade|owner/i.test(bg)) join('guild', 'member');
  if (/teacher|scholar|student|professor|economist|lawyer/i.test(bg)) join('esopus', 'alumnus');
  if (/veteran|navy|sailor/i.test(bg) && !I.inst.mil?.playerRole) join('mil', 'alumnus');
  // firms: shares in the stock book, and businesses you own
  for (const f of Object.values(I.firms)) {
    let stake = 0, role = f.kind === 'mutual' ? 'member' : 'stockholder';
    if (f.stock) stake = s.mkt?.stocks?.[f.stock]?.own || 0;
    const lb = (s.mkt?.listed || []).find((b) => f.stock && b.k === f.stock);
    if (lb && keyOf(lb.chief) === k && !(stake > 0)) { stake = 1; role = 'owner'; }
    if (stake > 0) f.holders[k] = { name: nm, stake, role, player: 1 }; else if (f.holders[k]?.player) delete f.holders[k];
  }
}

// ---------------------------------------------------------------- electorates (internal only)
export function electorate(G, scope, id) {
  const I = instOf(G), out = [];
  if (scope === 'inst') {
    const x = I.inst[id]; if (!x) return out;
    const seen = new Set();
    const add = (nm, w, role) => { const k = keyOf(nm); if (!nm || seen.has(k)) return; seen.add(k); out.push({ name: nm, w, role }); };
    for (const nm of x.faculty) add(nm, 3, 'faculty');
    for (const nm of x.members) add(nm, 1, x.kind === 'academy' ? (id === 'nav' ? 'midshipman' : 'cadet') : x.kind === 'guild' ? 'member' : 'student');
    for (const k of x.alumni) { const p = I.people[k]; if (p && !p.player) add(p.name, 2, 'alumnus on the board'); }
    for (const ps of Object.values(x.posts || {})) add(ps.name, 3, 'officer');
    if (x.playerRole) add(G.seed.you.name, x.playerRole === 'alumnus' || x.playerRole === 'member' ? 2 : 1, x.playerRole);
  } else {
    const f = I.firms[id]; if (!f) return out;
    for (const h of Object.values(f.holders)) if (h.stake > 0) out.push({ name: h.name, w: h.stake, role: h.role, player: !!h.player });
  }
  return out;
}
export function playerEligible(G, scope, id) {
  const you = keyOf(G.seed.you?.name);
  return electorate(G, scope, id).find((e) => keyOf(e.name) === you) || null;
}

// ---------------------------------------------------------------- votes
const voteKey = (scope, id, post) => scope + ':' + id + ':' + post;
function postsOf(I, scope, id) {
  if (scope === 'inst') { const d = INST_DEF.find((q) => q.id === id); return d ? [d.head, ...(d.captains || [])] : []; }
  const f = I.firms[id]; return f ? [f.headTitle, f.chiefTitle] : [];
}
function openVotes(G, I, scope, id, closeDay, quiet = false) {
  const s = G.career.s;
  postsOf(I, scope, id).forEach((post, i) => {
    const k = voteKey(scope, id, post);
    if (I.votes[k] && !I.votes[k].done) return;
    const E = electorate(G, scope, id);
    const cur = (scope === 'inst' ? I.inst[id] : I.firms[id]).posts?.[post]?.name;
    const cands = [];
    const addC = (nm) => { if (nm && !cands.some((c) => keyOf(c.name) === keyOf(nm))) cands.push({ name: nm, merit: candMerit(G, I, scope, id, nm) }); };
    addC(cur);
    // challengers: from inside, the strongest of the electorate and, for firms, the best-rated workers
    const inside = E.filter((e) => !e.player).map((e) => e.name);
    inside.sort((a, b) => candMerit(G, I, scope, id, b) - candMerit(G, I, scope, id, a) || a.localeCompare(b));
    for (const nm of inside.slice(0, 4)) if (cands.length < 3) addC(nm);
    if (scope === 'firm') { try { for (const w of topWorkers(G).slice(0, 3)) if (cands.length < 4 && hash(k + w.name + closeDay) < 0.5) addC(w.name); } catch (e) { } }
    I.votes[k] = { k, scope, id, post, open: closeDay - POLL + i * 2, close: closeDay + i * 2, cands, ballots: {}, npc: null, done: 0 };
    if (!quiet) note(I, s, 'Polls open: ' + raceName(I, I.votes[k]), 'open');
  });
}
function candMerit(G, I, scope, id, nm) {
  const p = I.people[keyOf(nm)];
  let m = 40 + hash('merit:' + nm) * 25;
  if (p) m += (p.standing || 0) * 0.25 + (p.lead ? 6 : 0) + Math.min(12, Math.log10(1 + (p.wealth || 0)) * 2);
  try { const st = standingOf(G, nm); if (st) m += (st.approval - 60) * 0.5; } catch (e) { }
  return r1(m);
}
function raceName(I, v) {
  const o = v.scope === 'inst' ? I.inst[v.id] : I.firms[v.id];
  return v.post + ' of ' + (o?.name || v.id);
}
function castNpc(G, I, v) {
  const E = electorate(G, v.scope, v.id), you = keyOf(G.seed.you?.name), t = {};
  for (const c of v.cands) t[c.name] = 0;
  for (const e of E) {
    if (keyOf(e.name) === you) continue;
    let best = null, bs = -1e9;
    for (const c of v.cands) { const sc = c.merit + hash('vote:' + v.k + ':' + v.close + ':' + e.name + ':' + c.name) * 22; if (sc > bs) { bs = sc; best = c.name; } }
    if (best) t[best] += e.w;
  }
  v.npc = t;
}
function conclude(G, I, v) {
  const C = G.career, s = C.s;
  if (!v.npc) castNpc(G, I, v);
  const t = { ...v.npc };
  for (const [who, c] of Object.entries(v.ballots || {})) t[c] = (t[c] || 0) + who_w(G, v, who);
  const order = Object.entries(t).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const o = v.scope === 'inst' ? I.inst[v.id] : I.firms[v.id];
  // one person holds one post in an institution or firm: skip anyone already holding another post there
  const held = new Set(Object.entries(o.posts || {}).filter(([q]) => q !== v.post).map(([, q]) => keyOf(q.name)));
  const win = (order.find(([n]) => !held.has(keyOf(n))) || order[0] || [])[0] || v.cands[0]?.name;
  const prev = o.posts?.[v.post]?.name;
  o.posts ||= {}; o.posts[v.post] = { name: win, since: s.day };
  if (v.scope === 'firm' && v.post === o.chiefTitle && !o.board.some((b) => keyOf(b) === keyOf(win))) o.board.push(win);
  const p = person(I, win); p.lead = 1; if (v.scope === 'inst') p.inst = v.id;
  v.done = 1; v.result = { win, prev, tally: order.map(([n, w]) => [n, r1(w)]), day: s.day, total: r1(order.reduce((a, [, w]) => a + w, 0)) };
  I.hist.push({ d: s.day, k: v.k, scope: v.scope, id: v.id, post: v.post, win, prev, tally: v.result.tally }); if (I.hist.length > 30) I.hist.shift();
  const tot = v.result.total || 1, share = Math.round((order[0]?.[1] || 0) / tot * 100);
  const how = v.scope === 'inst' ? 'in an internal vote of its faculty, students and board' : 'in an internal vote of its ' + (o.kind === 'mutual' ? 'members' : 'stockholders and partners');
  const line = prev && keyOf(prev) === keyOf(win) ? v.post + ' ' + win + ' is returned at ' + o.name + ' with ' + share + '% ' + how
    : win + ' is elected ' + v.post + ' of ' + o.name + ' with ' + share + '% ' + how + (prev ? ', succeeding ' + prev : '');
  note(I, s, line, 'election');
  C.wire(line, LEDGER);
  // the next term
  delete I.votes[v.k];
  openVotes(G, I, v.scope, v.id, s.day + TERM, true);
  // keep the finished record under a history key so it can be shown
  I.votes[v.k + '#' + s.day] = v;
  const olds = Object.keys(I.votes).filter((q) => q.includes('#')); if (olds.length > 24) olds.sort((a, b) => I.votes[a].result.day - I.votes[b].result.day).slice(0, olds.length - 24).forEach((q) => delete I.votes[q]);
}
function who_w(G, v, who) {
  const e = electorate(G, v.scope, v.id).find((q) => keyOf(q.name) === keyOf(who));
  return e ? e.w : 0;
}

// the player votes, only if inside
export function castVote(G, k, cand) {
  const I = instOf(G), v = I.votes[k], s = G.career.s;
  if (!v || v.done) return { ok: false, why: 'That poll is closed.' };
  if (s.day < v.open) return { ok: false, why: 'The poll opens on day ' + v.open + '.' };
  const e = playerEligible(G, v.scope, v.id); if (!e) return { ok: false, why: 'Only those inside may vote: its own ' + (v.scope === 'inst' ? 'faculty, students, members and board.' : 'stockholders, partners and members.') };
  if (!v.cands.some((c) => c.name === cand)) return { ok: false, why: 'Not a candidate.' };
  v.ballots[G.seed.you.name] = cand;
  return { ok: true, w: e.w };
}
// the player stands, only if inside
export function standFor(G, k) {
  const I = instOf(G), v = I.votes[k], s = G.career.s, you = G.seed.you.name;
  if (!v || v.done) return { ok: false, why: 'That poll is closed.' };
  if (s.day >= v.close) return { ok: false, why: 'Nominations have closed.' };
  if (!playerEligible(G, v.scope, v.id)) return { ok: false, why: 'Only those inside may stand.' };
  if (v.cands.some((c) => keyOf(c.name) === keyOf(you))) return { ok: false, why: 'You are already standing.' };
  v.cands.push({ name: you, merit: candMerit(G, I, v.scope, v.id, you) + Math.min(10, (s.standing || 0) / 10), player: 1 });
  note(I, s, you + ' stands for ' + raceName(I, v), 'stand');
  return { ok: true };
}
// the player endows an institution from their own purse
export function endow(G, id, amount) {
  const I = instOf(G), s = G.career.s, x = I.inst[id], a = Math.round(Number(amount));
  if (!x) return { ok: false, why: 'No such institution.' };
  if (!(a > 0)) return { ok: false, why: 'Name an amount.' };
  if ((s.cash || 0) < a) return { ok: false, why: 'Your purse is short.' };
  s.cash = r1(s.cash - a); x.endowment += a;
  const p = person(I, G.seed.you.name); p.given = (p.given || 0) + a;
  const line = G.seed.you.name + ' endows ' + x.name + ' with ' + fmt(a);
  note(I, s, line, 'endow'); if (a >= 500) G.career.wire(line, LEDGER);
  return { ok: true };
}

// ---------------------------------------------------------------- performance and competition
function pongShare(G) {
  const S = G.career.s.naval?.series; if (!S) return null;
  const a = S.college || 0, b = S.naval || 0; if (!a && !b) return null;
  return { mil: a / (a + b), nav: b / (a + b) };
}
function scoreInst(G, I) {
  const s = G.career.s, P = pongShare(G);
  const L = Object.values(I.inst);
  const maxEnd = Math.max(1, ...L.map((x) => x.endowment + x.grants));
  for (const x of L) {
    if (x.kind === 'academy') {
      const c = s.college;
      if (x.id === 'mil' && c) {
        if ((c.asked || 0) >= 5) x.tests = clamp(x.tests * 0.95 + (c.right / Math.max(1, c.asked)) * 100 * 0.05, 0, 100);
        if (c.course?.best) x.drills = clamp(x.drills * 0.9 + clamp(100 - (c.course.best - 60) * 0.5, 30, 100) * 0.1, 0, 100);
      }
      x.pong = P ? 30 + P[x.id] * 70 : 50;
    } else {
      const lg = s.league?.teams?.find((t) => t.st === x.city);
      x.pong = lg ? clamp(50 + ((lg.w || 0) - (lg.l || 0)) * 4, 10, 95) : 50;
    }
    const money = (x.endowment + x.grants) / maxEnd;
    x.score = r1(x.kind === 'academy'
      ? x.tests * 0.3 + x.lectures * 0.2 + x.drills * 0.25 + x.pong * 0.15 + money * 10
      : x.tests * 0.4 + x.lectures * 0.3 + x.pong * 0.1 + x.talent * 0.1 + money * 10);
  }
  L.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  L.forEach((x, i) => { x.rank = i + 1; });
  return L;
}
export const rankings = (G) => scoreInst(G, instOf(G)).map((x) => ({ ...x }));

function topWorkers(G) {
  try { return meritRanked(G).filter((p) => p && p.name).slice(0, 12); } catch (e) { return []; }
}

// ---------------------------------------------------------------- the daily life of institutions
export function instDay(G) {
  const C = G.career, s = C.s, I = instOf(G);
  if (I.day === s.day) return;
  I.day = s.day;
  playerTies(G, I, false);
  const r = rng('instday:' + s.day + ':' + Object.keys(I.people).length);
  const L = scoreInst(G, I);
  const avgScore = L.reduce((a, x) => a + x.score, 0) / Math.max(1, L.length);

  // institutions live: funding draws talent, talent lifts scores, scores draw funding
  const maxEnd = Math.max(1, ...L.map((x) => x.endowment + x.grants + x.federal * 30));
  for (const x of L) {
    const fund = (x.endowment + x.grants + x.federal * 30) / maxEnd;
    x.talent = clamp(x.talent + (fund * 80 - x.talent) * 0.02 + (r() - 0.5) * 1.2, 10, 100);
    const pull = (x.talent - 60) * 0.03 + (r() - 0.5) * 1.4;
    x.tests = clamp(x.tests + pull + (avgScore - x.tests) * 0.01, 20, 100);
    x.lectures = clamp(x.lectures + pull * 0.8 + (r() - 0.5) * 1.2, 20, 100);
    if (x.kind === 'academy') x.drills = clamp(x.drills + pull + (r() - 0.5) * 1.4, 20, 100);
    x.endowment = Math.max(0, Math.round(x.endowment * 1.0004 + x.federal + endowFlowPerDay(G, x)));   // the academies' federal base funding, every day
  }

  // students graduate into alumni
  if (s.day % 10 === 0) for (const x of L) {
    const nm = genName(x.id + ':grad:' + s.day);
    if (!I.people[keyOf(nm)]?.alma) {
      I.people[keyOf(nm)] = { name: nm, alma: x.id, role: 'alumnus', grad: s.day, age: 22, standing: 15 + x.talent * 0.2, wealth: Math.round(300 + x.talent * 10), network: 5 + x.talent * 0.2, lead: 0 };
      x.alumni.push(keyOf(nm)); x.alumniN++;
      if (x.members.length > 8) x.members.shift();
      x.members.push(genName(x.id + ':stu:' + s.day));
    }
    if (x.alumni.length > 24) x.alumni.splice(0, x.alumni.length - 24);
  }

  // alumni build standing, networks and wealth: faster from a stronger, better-funded school
  const benef = (() => { try { return benefactorsOf(G); } catch (e) { return null; } })();
  for (const p of Object.values(I.people)) {
    const x = p.alma && I.inst[p.alma]; if (!x) continue;
    p.age = (p.age || 22) + 1 / 12;
    const q = (x.score || 60) / 60, lead = p.lead ? 1.35 : 1;
    p.network = clamp((p.network || 10) + 0.05 * q * lead, 0, 100);
    p.standing = clamp((p.standing || 20) + 0.04 * q * lead + (p.network - 40) * 0.002, 0, 100);
    const earn = (6 + (p.standing / 100) * 40 + (p.network / 100) * 25) * q * lead * (0.7 + r() * 0.6);
    p.wealth = Math.round((p.wealth || 0) + earn);
  }

  // successful alumni rise onto the Benefactors Roll, and endow their alma maters
  const roll = (() => { try { return rankedRoll(G); } catch (e) { return []; } })();
  for (const p of Object.values(I.people)) {
    const x = p.alma && I.inst[p.alma]; if (!x) continue;
    const k = keyOf(p.name);
    const onRoll = benef?.donors?.[k]?.total > 0;
    if (!I.risen[k] && !p.player && p.wealth >= 45000 && p.standing >= 45 && !onRoll) {
      const gift = Math.round(p.wealth * 0.02 / 10) * 10;
      if (gift >= 50) {
        const res = recordTreasuryGift(G, { name: p.name, role: 'alumnus of ' + x.name, means: p.wealth }, gift, { quiet: true });
        if (res.ok) {
          p.wealth -= gift; I.risen[k] = s.day;
          const d = benefactorsOf(G).donors[k]; if (d) d.alma = x.name;
          const line = p.name + ', an alumnus of ' + x.name + ', rises onto the Benefactors Roll with ' + fmt(gift) + ' to the treasury';
          note(I, s, line, 'rise'); C.wire(line, LEDGER);
        }
      }
    }
    const risen = I.risen[k] || onRoll;
    if (risen && !p.player && p.wealth > 30000 && r() < 0.06) {
      const rival = rivalOf(x.id);
      const toRival = r() < 0.15;
      const tgt = toRival && rival ? I.inst[rival] : (r() < 0.12 ? L[Math.floor(r() * L.length)] : x);
      const a = Math.round(p.wealth * (0.03 + r() * 0.05) / 10) * 10;
      if (a >= 100) {
        p.wealth -= a; tgt.endowment += a; tgt.lastEndow = { name: p.name, a, d: s.day };
        const line = p.name + (p.alma === tgt.id ? ', an alumnus of ' + tgt.name + ',' : ' (' + x.name + ')') + ' endows ' + tgt.name + ' with ' + fmt(a);
        note(I, s, line, 'endow'); if (a >= 1500) C.wire(line, LEDGER);
      }
    }
  }

  // federal grants on performance, competed for by every school and academy
  if (s.day % GRANT_EVERY === 0) {
    const pool = Math.round(6000 + (s.money?.treasury || 0) * 0.01);
    const top = scoreInst(G, I).slice(0, 3);
    const wsum = top.reduce((a, x) => a + x.score, 0) || 1;
    const got = top.map((x) => { const a = Math.round(pool * x.score / wsum / 10) * 10; x.grants += a; x.lastGrant = { a, d: s.day }; return x.name + ' ' + fmt(a); });
    const line = 'Federal grants on performance awarded: ' + got.join(', ');
    note(I, s, line, 'grant'); C.wire(line, LEDGER);
  }

  // firms compete, and draw the best-rated workers into top seats
  const workers = topWorkers(G);
  const firms = Object.values(I.firms);
  for (const f of firms) {
    const boardMerit = f.board.map((nm) => { const st = (() => { try { return standingOf(G, nm); } catch (e) { return null; } })(); return st ? st.approval : 60; });
    const bm = boardMerit.reduce((a, b) => a + b, 0) / Math.max(1, boardMerit.length);
    f.perf = clamp(f.perf + (bm - f.perf) * 0.03 + (r() - 0.5) * 1.5, 10, 100);
    f.worth = Math.round(f.worth * (1 + (f.perf - 60) * 0.0004));
    // live stakes follow the stock book
    if (f.stock && s.mkt?.stocks?.[f.stock]) { /* player stake refreshed in playerTies */ }
  }
  firms.sort((a, b) => b.perf - a.perf || a.name.localeCompare(b.name)); firms.forEach((f, i) => { f.rank = i + 1; });
  if (workers.length && s.day % 4 === 0) {
    const f = firms[Math.floor(r() * Math.min(4, firms.length))];
    const w = workers.find((q) => !f.execs.some((e) => keyOf(e.name) === keyOf(q.name)) && !f.board.some((b) => keyOf(b) === keyOf(q.name)));
    if (w && f) {
      const seat = f.execs.length < 2 ? 'executive' : 'board director';
      f.execs.push({ name: w.name, seat, from: w.employer, rating: Math.round(w.approval), d: s.day }); if (f.execs.length > 4) f.execs.shift();
      if (seat === 'board director' && f.board.length < 7) f.board.push(w.name);
      const hk = keyOf(w.name); f.holders[hk] ||= { name: w.name, stake: f.kind === 'mutual' ? 1 : 15, role: f.kind === 'mutual' ? 'member' : 'stockholder' };
      I.placements.push({ d: s.day, name: w.name, rating: Math.round(w.approval), from: w.employer, firm: f.name, city: f.city, seat });
      if (I.placements.length > 24) I.placements.shift();
      note(I, s, w.name + ' (' + Math.round(w.approval) + ' job approval at ' + w.employer + ') is recruited to ' + f.name + ' in ' + f.city + ' as ' + seat, 'place');
    }
  }

  // votes: open polls, close polls
  for (const v of Object.values(I.votes)) {
    if (v.done) continue;
    if (!v.npc && s.day >= v.open) { castNpc(G, I, v); note(I, s, 'Polls open: ' + raceName(I, v) + ', ' + v.cands.map((c) => c.name).join(', '), 'open'); }
    if (s.day >= v.close) conclude(G, I, v);
  }
  scoreInst(G, I);
}

export function startInstitutions(G) {
  try {
    const I = instOf(G);
    // on first sight, let the cycle run a little so the record is not empty
    if (!I.warm) { I.warm = 1; const d0 = G.career.s.day; for (let i = 0; i < 12; i++) { G.career.s.day = d0 - 12 + i; I.day = null; try { warmDay(G); } catch (e) { console.warn('institutions warm', e); } } G.career.s.day = d0; I.day = d0; }
  } catch (e) { console.warn('institutions', e); }
  bus.on('newday', () => { try { instDay(G); } catch (e) { console.warn('institutions day', e); } });
}
// warm-up runs the same day, quietly
function warmDay(G) { const C = G.career, w = C.wire, l = C.log; C.wire = () => {}; try { instDay(G); } finally { C.wire = w; C.log = l; } }

// ---------------------------------------------------------------- what people say
export function instTalk(G, n) {
  const I = instOf(G), s = G.career.s;
  const nm = n?.p?.name || n?.name;
  const L = scoreInst(G, I), top = L[0];
  const parts = [];
  const me = nm && I.people[keyOf(nm)];
  if (me?.alma && I.inst[me.alma]) parts.push('I read at ' + I.inst[me.alma].name + '; ' + (I.risen[keyOf(nm)] ? 'I give back to it when I can, and my name is on the Benefactors Roll.' : 'it did well by me.'));
  parts.push(top.name + ' leads the schools just now, on its tests, lectures' + (top.kind === 'academy' ? ', drills' : '') + ' and Pong.');
  const mc = I.inst.mil, nv = I.inst.nav;
  if (mc?.posts && nv?.posts) parts.push('The Commandant is ' + mc.posts.Commandant?.name + ' and the Commodore is ' + nv.posts.Commodore?.name + ', both chosen by their own academies.');
  const open = Object.values(I.votes).filter((v) => !v.done && s.day >= v.open).sort((a, b) => a.close - b.close)[0];
  if (open) parts.push('There is a board race on for ' + raceName(I, open) + ', closing day ' + open.close + '; only those inside have a vote.');
  const last = I.hist[I.hist.length - 1];
  if (last) parts.push('Last result: ' + last.win + ' took ' + last.post + ' of ' + ((last.scope === 'inst' ? I.inst[last.id] : I.firms[last.id])?.name || '') + '.');
  const pl = I.placements[I.placements.length - 1];
  if (pl) parts.push(pl.name + ', rated ' + pl.rating + ' at ' + pl.from + ', has gone to ' + pl.firm + ' in ' + pl.city + ' as ' + pl.seat + '.');
  return parts.join(' ');
}
export function instBrief(G) { try { const t = instTalk(G, null); return t ? 'Institutions and boards: ' + t : ''; } catch (e) { return ''; } }

// ---------------------------------------------------------------- the Institutions section (Purse / Economy)
export function institutionsBlock(G, redraw) {
  const I = instOf(G), s = G.career.s, out = [], you = G.seed.you.name;
  const H = (t) => el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  const line = (t, attr = {}) => el('div', { class: 'm', ...attr, style: { margin: '2px 2px' } }, t);
  const msg = () => G._instMsg || '';
  out.push(H('Institutions, Boards and the Benefactors Cycle'));
  out.push(el('div', { class: 'm', 'data-inst-msg': '1', 'aria-live': 'polite', style: { color: 'var(--gold2)' } }, msg())); G._instMsg = '';
  out.push(el('div', { class: 'm', style: { margin: '2px 2px', opacity: 0.85 } }, 'Internal governance only: institutions are run by their own faculty, students, members and boards, and firms by their stockholders, partners and members. Alumni who prosper rise onto the Benefactors Roll and endow their schools.'));

  // rankings
  const L = scoreInst(G, I);
  out.push(H('Institutional rankings'));
  for (const x of L) {
    const posts = Object.entries(x.posts || {}).map(([p, q]) => p + ' ' + q.name).join(' \u00b7 ');
    const box = el('div', { class: 'item', 'data-inst': x.id, style: x.rank === 1 ? { border: '1px solid var(--gold)', borderRadius: '10px', padding: '8px' } : null },
      el('div', { class: 'h' }, '#' + x.rank + ' ' + x.name + ' \u00b7 ' + x.city),
      el('div', null, 'Score ' + x.score + ' \u00b7 tests ' + Math.round(x.tests) + ' \u00b7 lectures ' + Math.round(x.lectures) + (x.kind === 'academy' ? ' \u00b7 drills ' + Math.round(x.drills) : '') + ' \u00b7 Pong ' + Math.round(x.pong) + ' \u00b7 talent ' + Math.round(x.talent)),
      el('div', null, (x.federal ? 'Federal base funding ' + fmt(x.federal) + ' a day \u00b7 ' : '') + 'grants ' + fmt(x.grants) + ' \u00b7 endowments ' + fmt(x.endowment) + ' \u00b7 alumni ' + x.alumniN.toLocaleString('en-US')),
      el('div', { class: 'm' }, posts + (x.playerRole ? ' \u00b7 you: ' + x.playerRole : '')));
    const acts = el('div', { class: 'acts', style: { display: 'flex', gap: '6px', marginTop: '4px' } });
    for (const a of [250, 1000]) acts.append(el('button', { class: 'btn small', 'data-endow': x.id + ':' + a, disabled: (s.cash || 0) < a ? true : null, onclick: () => { const r = endow(G, x.id, a); G._instMsg = r.ok ? 'Endowed ' + x.name + ' with ' + fmt(a) + '.' : r.why; redraw?.(); } }, 'Endow ' + fmt(a)));
    box.append(acts);
    out.push(box);
  }

  // alumni on the benefactors roll
  const risen = Object.entries(I.risen).map(([k, d]) => ({ p: I.people[k], d })).filter((q) => q.p);
  out.push(H('Alumni risen onto the Benefactors Roll'));
  if (!risen.length) out.push(line('No alumnus has risen onto the roll yet; fortunes are still being made.'));
  for (const q of risen.slice(-8).reverse()) out.push(line('Day ' + q.d + ': ' + q.p.name + ' \u00b7 ' + (I.inst[q.p.alma]?.name || ''), { 'data-inst-risen': keyOf(q.p.name) }));

  // votes
  const votes = Object.values(I.votes);
  const open = votes.filter((v) => !v.done).sort((a, b) => a.close - b.close);
  out.push(H('Internal board and leadership votes'));
  for (const v of open) {
    const o = v.scope === 'inst' ? I.inst[v.id] : I.firms[v.id];
    const e = playerEligible(G, v.scope, v.id);
    const isOpen = s.day >= v.open;
    const box = el('div', { class: 'item', 'data-inst-vote': v.k },
      el('div', { class: 'h' }, raceName(I, v) + (o?.city ? ' \u00b7 ' + o.city : '')),
      el('div', { class: 'm' }, (isOpen ? 'Polls open' : 'Polls open day ' + v.open) + ' \u00b7 closes day ' + v.close + ' \u00b7 ' + (v.scope === 'inst' ? 'voters: its faculty, students, members and board' : 'voters: its ' + (o?.kind === 'mutual' ? 'members' : 'stockholders and partners') + ', by stake')),
      el('div', null, 'Standing: ' + v.cands.map((c) => c.name).join(', ')));
    if (isOpen && v.npc) { const t = { ...v.npc }; for (const [w, c] of Object.entries(v.ballots)) t[c] = (t[c] || 0) + who_w(G, v, w); box.append(el('div', { class: 'm' }, 'Count so far: ' + Object.entries(t).sort((a, b) => b[1] - a[1]).map(([n, w]) => n + ' ' + Math.round(w)).join(' \u00b7 '))); }
    if (e) {
      const acts = el('div', { class: 'acts', style: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' } });
      box.append(el('div', { class: 'm', style: { color: 'var(--gold2)' } }, 'You are inside (' + e.role + ', weight ' + Math.round(e.w) + ')' + (v.ballots[you] ? ': you voted for ' + v.ballots[you] : '')));
      if (isOpen) for (const c of v.cands) acts.append(el('button', { class: 'btn small' + (v.ballots[you] === c.name ? ' primary' : ''), 'data-inst-cast': v.k + '|' + c.name, onclick: () => { const r = castVote(G, v.k, c.name); G._instMsg = r.ok ? 'Your vote for ' + c.name + ' is recorded (weight ' + Math.round(r.w) + ').' : r.why; redraw?.(); } }, 'Vote ' + c.name));
      if (!v.cands.some((c) => keyOf(c.name) === keyOf(you))) acts.append(el('button', { class: 'btn small', 'data-inst-stand': v.k, onclick: () => { const r = standFor(G, v.k); G._instMsg = r.ok ? 'You stand for ' + raceName(I, v) + '.' : r.why; redraw?.(); } }, 'Stand yourself'));
      box.append(acts);
    } else box.append(el('div', { class: 'm', style: { opacity: 0.7 } }, 'You are not inside this ' + (v.scope === 'inst' ? 'institution' : 'firm') + ', so you have no vote here.'));
    out.push(box);
  }
  const done = votes.filter((v) => v.done).sort((a, b) => b.result.day - a.result.day).slice(0, 6);
  if (done.length) { out.push(H('Recent internal results')); for (const v of done) out.push(line('Day ' + v.result.day + ': ' + v.post + ' of ' + ((v.scope === 'inst' ? I.inst[v.id] : I.firms[v.id])?.name || v.id) + ' \u2014 ' + v.result.tally.map(([n, w]) => n + ' ' + Math.round(w)).join(', '), { 'data-inst-result': v.k })); }

  // firms
  out.push(H('City firms, banks and mutuals'));
  const firms = Object.values(I.firms).sort((a, b) => b.perf - a.perf);
  for (const f of firms) {
    const mine = f.holders[keyOf(you)];
    out.push(el('div', { class: 'item', 'data-firm': f.id },
      el('div', { class: 'h' }, '#' + (f.rank || '-') + ' ' + f.name + ' \u00b7 ' + f.city + ' \u00b7 ' + f.kind),
      el('div', null, 'Performance ' + Math.round(f.perf) + ' \u00b7 worth ' + fmt(f.worth) + ' \u00b7 ' + Object.entries(f.posts).map(([p, q]) => p + ' ' + q.name).join(' \u00b7 ')),
      el('div', { class: 'm' }, 'Board: ' + f.board.join(', ') + (f.execs.length ? ' \u00b7 recruited: ' + f.execs.map((e) => e.name + ' (' + e.seat + ')').join(', ') : '') + (mine ? ' \u00b7 you hold ' + mine.stake + ' as ' + mine.role : ''))));
  }

  // placements
  out.push(H('Where the best workers go'));
  if (!I.placements.length) out.push(line('No top-rated worker has been recruited yet.'));
  for (const p of I.placements.slice().reverse().slice(0, 10)) out.push(line('Day ' + p.d + ': ' + p.name + ' \u00b7 rated ' + p.rating + ' at ' + p.from + ' \u2192 ' + p.firm + ', ' + p.city + ' (' + p.seat + ')', { 'data-inst-place': keyOf(p.name) }));

  const recent = I.log.slice().reverse().slice(0, 8);
  if (recent.length) { out.push(H('The institutions lately')); for (const x of recent) out.push(line('Day ' + x.d + ': ' + x.t)); }
  return out;
}
