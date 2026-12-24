// Jobs and standing: every working person in the republic, the player or any citizen alike, carries a job approval
// rating for how they do their own work. The rating follows the same rules for everyone: their own effort and output,
// how the trade they work in is doing, and how they compare with the people around them. Strong work earns better pay,
// bonuses and a bigger share of the revenue for the employer; poor work cuts pay, drags the employer's revenue and is
// noticed in public. Employers watch the market: top performers are poached by competitors for better pay, and people
// who keep slipping can be outperformed, demoted or replaced. Nobody's seat is promised tomorrow.
import { el, clamp, rng, bus } from '../util.js';

const MAX_LOG = 14;
const fmt = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');
const keyOf = (name) => String(name || '').trim().toLowerCase();
const hash = (t) => { let h = 2166136261; for (const c of String(t)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const r1 = (x) => Math.round(x * 10) / 10;

export const TIERS = [[88, 'Star'], [76, 'Standout'], [60, 'Steady'], [45, 'Struggling'], [0, 'Under pressure']];
export const tierOf = (a) => (TIERS.find(([lo]) => a >= lo) || TIERS[4])[1];
const trendArrow = (t) => (t > 0.6 ? '\u25b2' : t < -0.6 ? '\u25bc' : '\u25ac');

// ---------------------------------------------------------------- employers and what they pay
// kind: company | shop | office | public | trade ; base: an ordinary day's wage in guilders for someone doing the job averagely
const EMPLOYERS = {};
const E_ = (name, kind, sec, base, rival = null, stock = null) => { EMPLOYERS[name] = { name, kind, sec, base, rival, stock }; };
E_('Oranje Dock', 'company', 'dock', 70, 'dock', 'dock');
E_('Harbour Stevedoring Co.', 'company', 'dock', 58, 'dock', null);
E_('Havenport Lines', 'company', 'ship', 72, 'ship', 'line');
E_('Coalport Seam', 'company', 'coal', 66, 'coal', 'seam');
E_('Black Ridge Collieries Co.', 'company', 'coal', 58, 'coal', null);
E_('Grange and Grain', 'company', 'farm', 60, 'farm', 'grange');
E_('Sandhill Agricultural Co.', 'company', 'farm', 52, 'farm', null);
E_('Holland Fields Co.', 'company', 'farm', 52, 'farm', null);
E_('Ordnance Works', 'company', 'arms', 80, 'arms', 'ord');
E_('Frontier Arms Co.', 'company', 'arms', 66, 'arms', null);
E_('Evening Press', 'company', 'print', 55, 'print', 'press');
E_('Salt Isle Fisheries', 'company', 'fish', 56, 'fish', 'isle');
E_('Grey Banks Fleet Co.', 'company', 'fish', 50, 'fish', null);
E_('Kestrel Silver', 'company', 'mine', 74, 'mine', 'silv');
E_('Riverside Flour Co.', 'company', 'mill', 52, 'mill', null);
E_('Union Milling Co.', 'company', 'mill', 52, 'mill', null);
E_('Main Street, Esopus', 'trade', 'town', 30, 'shop', null);
E_('The Executive', 'office', 'works', 120, 'staff', null);
E_('The House', 'office', 'works', 95, 'chamber', null);
E_('The Senate', 'office', 'works', 100, 'chamber', null);
E_('The High Court', 'office', 'works', 110, 'court', null);
E_('The State Houses', 'office', 'works', 90, 'gov', null);
E_('The Capitol staff', 'public', 'works', 42, 'staff', null);
E_('The Capitol Police', 'public', 'works', 40, 'capitol', null);
E_('The Press Gallery', 'public', 'print', 50, 'pressroom', null);
E_('The Foreign Corps', 'public', 'works', 70, null, null);
E_('The Counties', 'public', 'works', 55, 'county', null);
E_('The Schools', 'public', 'town', 34, 'school', null);
E_('Local 7', 'trade', 'town', 36, 'shop', null);
const SHOP_BASE = { bakery: 26, cafe: 24, barber: 26, apothecary: 34, tailor: 30, iron: 30, courier: 32, hotel: 28, grocer: 26, chandlery: 28, market: 25, wharf: 32, parish: 24, union: 34, campaign: 26, counter: 28, townhall: 36 };
const TRADE_NAME = { bakery: 'Baker', cafe: 'Café hand', barber: 'Barber', apothecary: 'Apothecary', tailor: 'Tailor', iron: 'Ironmonger', courier: 'Printer', hotel: 'Hotel clerk', grocer: 'Grocer', chandlery: 'Chandler', market: 'Stallholder', wharf: 'Weighman', parish: 'Sexton', union: 'Organiser', campaign: 'Campaign hand', counter: 'Counter clerk', townhall: 'Town clerk' };

const empInfo = (name, kind) => EMPLOYERS[name] || (kind === 'shop' ? { name, kind: 'shop', sec: 'town', base: 28, rival: 'shop' } : { name, kind: 'trade', sec: 'town', base: 32, rival: null });

// ---------------------------------------------------------------- who works where (read from the world, the same way for player and NPC)
function roleEmployer(p) {
  const role = String(p.role || ''), bg = String(p.bg || '');
  if (p.kind === 'envoy' || /envoy/i.test(role)) return ['Envoy', 'The Foreign Corps', 'public'];
  if (/chief justice|justice|marshal of the court/i.test(role)) return [role, 'The High Court', 'office'];
  if (/^governor/i.test(role)) return [role, 'The State Houses', 'office'];
  if (/senator|senate/i.test(role)) return [role || 'Senator', 'The Senate', 'office'];
  if (/speaker|member of the house/i.test(role) || (p.kind === 'member' && !role)) return [role || `Member of the House${p.dist ? ' for district ' + p.dist : ''}`, 'The House', 'office'];
  if (/chief of staff|deputy to the sovereign|counsel to the governor|secretary of the senate|governor's secretary/i.test(role)) return [role, 'The Executive', 'office'];
  if (/reporter|bureau|columnist|editor/i.test(role) || p.kind === 'press') return [role || 'Reporter', 'The Press Gallery', 'public'];
  if (/sheriff|police|marshal/i.test(role)) return [role, 'The Counties', 'public'];
  if (/teacher/i.test(role) || /teacher/.test(bg)) return [role || 'Schoolteacher', 'The Schools', 'public'];
  if (/union/i.test(role)) return [role, 'Local 7', 'trade'];
  if (/owner of the plant/i.test(role)) return [role, 'Ordnance Works', 'company'];
  if (/clerk|bookkeeper|secretary|counsel|chaplain|county chair|registered agent/i.test(role)) return [role, 'The Capitol staff', 'public'];
  if (/widow/i.test(role)) return null;
  if (/owner|business|merchant|tradesman|contractor|farmer/i.test(role + ' ' + bg)) return [role || bg.replace(/^an? /, ''), 'Main Street, Esopus', 'trade'];
  return [role || (bg ? bg.replace(/^an? /, '') : 'Works in the capital'), 'The Capitol staff', 'public'];
}

// the list of working people as the world stands today: [{ name, role, emp, kind, owner, player }]
export function roster(G) {
  const s = G.career.s, seed = G.seed, out = new Map();
  const you = keyOf(seed.you?.name);
  const add = (w) => { const k = keyOf(w.name); if (!k || out.has(k)) return; out.set(k, w); };
  // the town's people with jobs, from the street itself when it is loaded
  const castTown = (G.cast?.list || []).filter((n) => n.wset === 'esopus' && n.job?.place && n.name);
  const firms = s.town?.firms || {};
  const firmByName = (nm) => Object.values(firms).find((f) => f.name === nm);
  for (const n of castTown) {
    const J = n.job, f = firmByName(J.place);
    if (f && f.open === false) continue;   // laid off: looking for work, not at work
    const shop = !['parish', 'townhall', 'union', 'campaign'].includes(J.kind);
    add({ name: n.name, role: J.owner ? `Owner of ${J.place}` : (/ at /.test(J.trade) ? J.trade : `${J.trade} at ${J.place}`), emp: J.place, kind: shop ? 'shop' : 'public', owner: !!J.owner, shopKind: J.kind });
  }
  // shop owners on the town's books who are not on the street
  for (const f of Object.values(firms)) if (f.owner && f.open !== false) add({ name: f.owner, role: `Owner of ${f.name}`, emp: f.name, kind: 'shop', owner: true, shopKind: f.kind });
  // hands at the shops: the town's households, one grown person to each shop in turn, used until the street is loaded
  if (!castTown.length) {
    const blocks = (seed.town?.blocks || []).filter((b) => b.k && b.name && !['parish', 'townhall', 'union', 'campaign'].includes(b.k));
    const folk = [];
    for (const h of seed.town?.hh || []) for (const nm of h.people || []) folk.push(nm);
    folk.forEach((nm, i) => { const b = blocks[i % Math.max(1, blocks.length)]; if (!b) return; const f = firmByName(b.name); if (f && f.open === false) return; if (f?.owner && keyOf(f.owner) === keyOf(nm)) return;
      add({ name: nm, role: `${TRADE_NAME[b.k] || 'Shop assistant'} at ${b.name}`, emp: b.name, kind: 'shop', shopKind: b.k }); });
  }
  // the chiefs of the listed companies
  for (const x of seed.market?.stocks || []) if (x.chief) add({ name: x.chief, role: `Chief of ${x.t}`, emp: x.t, kind: 'company', chief: true });
  // the people on the record: chambers, courts, press, staff, trades
  for (const p of seed.people || []) {
    if (!p.name || keyOf(p.name) === you) continue;
    const re = roleEmployer(p); if (!re) continue;
    add({ name: p.name, role: re[0], emp: re[1], kind: re[2] });
  }
  for (const st of seed.staff || []) if (st.name && keyOf(st.name) !== you) add({ name: st.name, role: st.title, emp: 'The Executive', kind: 'office' });
  // pages, clerks and staffers in the building
  for (const n of G.cast?.list || []) if (/^page:/.test(String(n.id)) && n.name) add({ name: n.name, role: n.p?.role || n.title || 'Staffer', emp: 'The Capitol staff', kind: 'public' });
  // the player, by the same reading as anyone else
  const pw = playerWork(G);
  if (pw) out.set(you, { ...pw, name: seed.you.name, player: true });
  return [...out.values()];
}

function playerWork(G) {
  const s = G.career.s, seed = G.seed;
  const o = s.office;
  if (o === 'sov') return { role: G.title || 'Sovereign', emp: 'The Executive', kind: 'office' };
  if (o === 'house') return { role: 'Member of the House', emp: 'The House', kind: 'office' };
  if (o === 'senate') return { role: 'Senator', emp: 'The Senate', kind: 'office' };
  if (o === 'gov') return { role: 'Governor', emp: 'The State Houses', kind: 'office' };
  const p = (seed.people || []).find((x) => keyOf(x.name) === keyOf(seed.you?.name));
  if (p) { const re = roleEmployer(p); if (re) return { role: re[0], emp: re[1], kind: re[2] }; }
  const n = (G.cast?.list || []).find((x) => keyOf(x.name) === keyOf(seed.you?.name) && x.job?.place);
  if (n) return { role: n.job.trade, emp: n.job.place, kind: 'shop' };
  const w = s.folk?.work && Object.keys(s.folk.work)[0];
  if (w) return { role: `Works shifts (${w})`, emp: 'Main Street, Esopus', kind: 'trade' };
  return { role: 'Citizen, between posts', emp: 'Main Street, Esopus', kind: 'trade', idle: true };
}

// ---------------------------------------------------------------- the record
export function meritOf(G) {
  const s = G.career.s;
  const M = (s.jobMerit ||= { v: 1, day: null, ppl: {}, emp: {}, log: [], n: 0 });
  M.ppl ||= {}; M.emp ||= {}; M.log ||= []; delete M.gone;
  if (!M._open) { unpack(M); Object.defineProperty(M, '_open', { value: 1, enumerable: false, configurable: true });
    Object.defineProperty(M, 'toJSON', { value: function () { return packedCopy(this); }, enumerable: false, configurable: true }); }
  return M;
}

const D = new WeakMap();
const dv = (p) => { let d = D.get(p); if (!d) { d = {}; D.set(p, d); } return d; };
const nm = (p) => dv(p).n || '';
const KMAP = { s: 'shop', c: 'company', o: 'office', p: 'public', t: 'trade' };
const kindOfP = (p) => dv(p).k || KMAP[p.kk] || 'trade';
const KK = { shop: 's', company: 'c', office: 'o', public: 'p', trade: 't' };
function bind(p, d) {
  D.set(p, d);
  for (const [prop, f] of [['n', () => d.n || ''], ['r', () => d.r || ''], ['k', () => d.k || KMAP[p.kk] || 'trade'], ['o', () => d.o], ['chief', () => d.chief], ['sk', () => d.sk]])
    if (!Object.getOwnPropertyDescriptor(p, prop)) Object.defineProperty(p, prop, { get: f, enumerable: false, configurable: true });
}
// what is written to the save: employers once in a table, each person as a short row of numbers
// row: [approval, employer index, trend, flags, days low, days high]; flags: 1 demoted, 2 under pressure, 4 moved, 8 player, 16 away
function packedCopy(M) {
  const E = [];
  for (const p of Object.values(M.ppl)) if (p.e && !E.includes(p.e)) E.push(p.e);
  for (const e of Object.keys(M.emp)) if (!E.includes(e)) E.push(e);
  const ppl = {}, names = {};
  for (const [k, p] of Object.entries(M.ppl)) {
    const d = dv(p);
    const fl = (p.dm ? 1 : 0) | (p.press ? 2 : 0) | (p.moved ? 4 : 0) | (p.pl ? 8 : 0) | (p.away ? 16 : 0);
    const row = [Math.round(p.a), Math.max(0, E.indexOf(p.e)), +(p.t || 0).toFixed(1), fl, Math.min(15, p.low || 0), Math.min(15, p.hi || 0)];
    while (row.length > 3 && !row[row.length - 1]) row.pop();
    ppl[k] = row;
    if (d.n && d.n !== k.replace(/(^|[s'-])w/g, (c) => c.toUpperCase())) names[k] = d.n;
  }
  // employer revenue: [average approval, people, factor, base revenue, revenue, change]
  const emp = E.map((e) => { const x = M.emp[e]; return x ? [Math.round(x.avg), x.n, +(x.f ?? 1).toFixed(3), x.base, x.rev, x.d] : 0; });
  const out = { v: 2, day: M.day, n: M.n, E, ppl, emp, log: M.log };
  if (Object.keys(names).length) out.nm = names;
  return out;
}
function expandV2(M) {
  if (M.v !== 2 || !Array.isArray(M.E)) return;
  const E = M.E, rows = M.emp || [];
  const emp = {};
  E.forEach((e, i) => { const x = rows[i]; if (Array.isArray(x)) emp[e] = { avg: x[0], n: x[1], f: x[2], base: x[3], rev: x[4], d: x[5] }; });
  const ppl = {};
  for (const [k, row] of Object.entries(M.ppl)) {
    if (!Array.isArray(row)) { ppl[k] = row; continue; }
    const fl = row[3] || 0;
    const p = { a: row[0], e: E[row[1]] || null, t: row[2] || 0 };
    if (fl & 1) p.dm = 1; if (fl & 2) p.press = 1; if (fl & 4) p.moved = 1; if (fl & 8) p.pl = 1; if (fl & 16) p.away = 1;
    if (row[4]) p.low = row[4]; if (row[5]) p.hi = row[5];
    ppl[k] = p;
    bind(p, { n: M.nm?.[k] || k.replace(/(^|[s'-])w/g, (c) => c.toUpperCase()) });
  }
  M.ppl = ppl; M.emp = emp; M.v = 1; delete M.E; delete M.nm;
}
function unpack(M) {
  expandV2(M);
  for (const [k, q] of Object.entries(M.ppl)) {
    if (D.has(q)) continue;
    if (q.kk === undefined && q.n !== undefined && q.r !== undefined) {   // an earlier, fuller shape
      const d = { n: q.n, r: q.r, k: q.k, o: q.o, chief: q.chief, sk: q.sk, src: q.src };
      for (const f of ['n', 'r', 'k', 'o', 'chief', 'sk', 'src', 'since', 'payFrom']) delete q[f];
      bind(q, d); continue;
    }
    const d = { n: q.n || k.replace(/(^|[s'-])w/g, (c) => c.toUpperCase()), k: KMAP[q.kk] };
    const p = { a: q.a, e: q.e, t: q.t || 0, kk: q.kk };
    if (q.l) p.low = q.l; if (q.h) p.hi = q.h; if (q.dm) p.dm = 1; if (q.pr) p.press = q.pr; if (q.mv) p.moved = 1; if (q.pl) p.pl = 1; if (q.aw) p.away = 1;
    M.ppl[k] = p; bind(p, d);
  }
}

function rec(G, M, w) {
  const k = keyOf(w.name);
  let p = M.ppl[k];
  if (!p) {
    const h = hash('merit:' + k);
    p = M.ppl[k] = { a: r1(44 + h * 24), t: 0 }; bind(p, {});
    // a standing earned before this book was opened: people were already known for their work
    const r = rng('merit0:' + k);
    for (let i = 0; i < 20; i++) p.a = r1(clamp(p.a + (r() - 0.5) * 6 + (h - 0.5) * 1.2, 18, 96));
  }
  if (!D.has(p)) bind(p, {});
  const d = dv(p); d.n = w.name; d.r = String(w.role || '').slice(0, 48); d.k = w.kind; if (w.shopKind) d.sk = w.shopKind;
  // a move made by the market stands until the world itself moves them
  if (!p.e || (d.src && d.src !== w.emp && !p.moved)) p.e = w.emp;
  d.src = w.emp; if (w.owner) d.o = 1; else delete d.o; if (w.chief) d.chief = 1;
  if (w.player) p.pl = 1; else delete p.pl;
  if (w.idle) p.idle = 1; else delete p.idle;
  return p;
}

function sync(G) {
  const M = meritOf(G), R = roster(G), live = new Set();
  for (const w of R) { rec(G, M, w); live.add(keyOf(w.name)); }
  for (const k of Object.keys(M.ppl)) if (!live.has(k)) { M.ppl[k].away = 1; } else delete M.ppl[k].away;
  return M;
}

const people = (M) => Object.values(M.ppl).filter((p) => !p.away);
const byEmp = (M) => { const g = {}; for (const p of people(M)) (g[p.e] ||= []).push(p); return g; };

// pay for a day's work: the going wage of the post, scaled by the job approval, plus a bonus for standout work
export function payOf(G, p) {
  const E = empInfo(p.e, p.k), wage = G.career.s.eco?.wage || 1;
  let base = E.base * (p.sk && SHOP_BASE[p.sk] && p.k === 'shop' && !p.o ? SHOP_BASE[p.sk] / 28 : 1) * (p.o ? 1.35 : 1) * (p.chief ? 1.6 : 1);
  if (p.dm) base *= 0.8;
  const mult = 0.62 + 0.76 * (p.a / 100);
  const bonus = p.a >= 82 ? 0.12 : p.a >= 74 ? 0.05 : 0;
  return r1(base * wage * mult * (1 + bonus));
}
const payTier = (G, p) => { const E = empInfo(p.e, p.k), x = payOf(G, p) / (E.base * (G.career.s.eco?.wage || 1) * (p.chief ? 1.6 : 1) * (p.o ? 1.35 : 1)); return x >= 1.25 ? 'top of the scale' : x >= 1.02 ? 'above the going rate' : x >= 0.85 ? 'the going rate' : 'cut rate'; };

// the player's job approval follows their own public approval when they hold an office, the same way a firm's people
// are judged by results; out of office it moves on their own work like anyone else's
function playerTarget(G, p, own) {
  const s = G.career.s;
  if (s.office && s.office !== 'none' && Number.isFinite(s.approval)) return 0.35 * own + 0.65 * s.approval;
  return own;
}

// ---------------------------------------------------------------- one day of work, judged
export function meritDay(G) {
  const C = G.career, s = C.s, M = sync(G);
  if (M.day === s.day) return M;
  M.day = s.day; M.n = (M.n || 0) + 1;
  const E = s.eco || {}, r = rng('jobmerit:' + s.day + ':' + M.n);
  const groups = byEmp(M);
  const events = [];
  for (const p of people(M)) {
    const ei = empInfo(p.e, p.k), sec = E.sec?.[ei.sec];
    const trade = sec ? clamp((sec.out ?? 1) * 0.5 + (sec.cap ?? 1) * 0.5, 0.5, 1.6) : 1;
    const firm = p.k === 'shop' ? Object.values(s.town?.firms || {}).find((f) => f.name === p.e) : null;
    const health = firm ? clamp(firm.health ?? 1, 0.3, 1.2) : 1;
    const peers = groups[p.e] || [p];
    const peerAvg = peers.reduce((a, x) => a + x.a, 0) / peers.length;
    const talent = hash('talent:' + keyOf(p.n));
    // the day's own output: their talent and diligence, the state of their trade, and a day's luck
    let own = 50 + (talent - 0.5) * 44 + (trade - 1) * 18 + (health - 1) * 14 + (r() - 0.5) * 16;
    if (p.pl) own = playerTarget(G, p, own);
    if (p.idle) own -= 8;
    // competition: being behind the people beside you stings and shows; being ahead is noticed too
    const rival = clamp((p.a - peerAvg) * 0.25, -4, 4);
    const target = clamp(own + rival, 5, 99);
    const before = p.a;
    p.a = r1(clamp(p.a + (target - p.a) * 0.28, 0, 100));
    p.t = r1(p.t * 0.5 + (p.a - before) * 1.5);
    const payBefore = p.pay ?? payOf(G, p);
    p.pay = payOf(G, p); Object.defineProperty(p, 'pay', { value: p.pay, enumerable: false, writable: true, configurable: true });
    p.low = p.a < 45 ? (p.low || 0) + 1 : 0;
    p.hi = p.a >= 78 ? (p.hi || 0) + 1 : 0;
    if (p.dm && p.a >= 58) { delete p.dm; events.push({ d: s.day, k: 'restore', who: p.n, e: p.e }); }
    if (Math.abs(p.pay - payBefore) >= Math.max(1.5, payBefore * 0.06)) M.payMoves = (M.payMoves || 0) + 1;
  }
  // employers' revenue: the people who work there, and how well they work
  revenue(G, M);
  // the market for people
  turnover(G, M, r, events);
  notices(G, M, events);
  for (const ev of events) M.log.push(ev);
  if (M.log.length > MAX_LOG) M.log.splice(0, M.log.length - MAX_LOG);
  // keep the book bounded
  const ks = Object.keys(M.ppl); if (ks.length > 260) ks.filter((k) => M.ppl[k].away).slice(0, ks.length - 260).forEach((k) => delete M.ppl[k]);
  bus.emit('jobmerit', { day: s.day });
  return M;
}

function revenue(G, M) {
  const s = G.career.s, groups = byEmp(M);
  const firmAvg = {};
  for (const [e, L] of Object.entries(groups)) {
    const avg = L.reduce((a, p) => a + p.a, 0) / L.length;
    const prev = M.emp[e];
    const ei = empInfo(e, L[0].k);
    const base = prev?.base ?? (ei.stock ? (G.seed.market?.stocks || []).find((x) => x.k === ei.stock)?.rev : null) ?? Math.round(L.reduce((a, p) => a + payOf(G, p), 0) * 3.2 + 40);
    const f = prev?.f ?? 1;
    // strong work lifts revenue, poor work drags it; the firm drifts back toward its trade over time
    const nf = clamp(f + (avg - 58) / 100 * 0.035 - (f - 1) * 0.04, 0.7, 1.35);
    const rev = Math.round(base * nf), prevRev = prev?.rev ?? Math.round(base);
    M.emp[e] = { avg: r1(avg), n: L.length, f: +nf.toFixed(4), base, rev, d: rev - prevRev, kind: ei.kind };
    firmAvg[e] = avg;
    // the live economy feels it: shops on the town's books, listed companies, the player's own shops, and the trade
    try {
      if (ei.kind === 'shop') { const fm = Object.values(s.town?.firms || {}).find((x) => x.name === e); if (fm) fm.health = clamp((fm.health ?? 1) + (avg - 58) / 100 * 0.012, 0.2, 1.3); }
      if (ei.stock && s.mkt?.stocks?.[ei.stock]) { const st = s.mkt.stocks[ei.stock]; st.px = +Math.max(1, st.px * (1 + clamp((avg - 58) / 100 * 0.006, -0.01, 0.01))).toFixed(2); }
      if (s.biz?.shops && ei.kind === 'shop') { for (const sh of Object.values(s.biz.shops)) if (sh.name === e && sh.till != null) sh.till = r1(sh.till + (avg - 58) * 0.08 * Math.max(1, sh.hands || 1)); }
    } catch (err) { }
  }
  try {
    if (s.eco?.sec) {
      const bySec = {};
      for (const [e, L] of Object.entries(groups)) { const sec = empInfo(e, L[0].k).sec; (bySec[sec] ||= []).push(firmAvg[e]); }
      for (const [sec, L] of Object.entries(bySec)) { const S = s.eco.sec[sec]; if (!S) continue; const avg = L.reduce((a, b) => a + b, 0) / L.length; S.profit = +((S.profit || 0) + (avg - 58) * 0.01).toFixed(3); }
    }
  } catch (err) { }
  for (const e of Object.keys(M.emp)) if (!groups[e]) delete M.emp[e];
}

// competitors in the same line of work
function competitors(M, p) {
  const ei = empInfo(p.e, p.k), out = [];
  for (const [name, x] of Object.entries(EMPLOYERS)) if (name !== p.e && ei.rival && x.rival === ei.rival) out.push(name);
  if (ei.kind === 'shop' || p.k === 'shop') for (const [name, x] of Object.entries(M.emp)) if (name !== p.e && x.kind === 'shop') out.push(name);
  return [...new Set(out)];
}

// the line of work someone is in: rivals come from the same line
const lineOf = (p) => { const ei = empInfo(p.e, p.k); return ei.rival || (p.k === 'shop' ? 'shop' : null); };

function turnover(G, M, r, events) {
  const s = G.career.s, L = people(M).filter((p) => !p.idle);
  const lastMove = {}; for (const x of M.log) { for (const nm2 of [x.who, x.by]) if (nm2) lastMove[keyOf(nm2)] = Math.max(lastMove[keyOf(nm2)] ?? -1e9, x.d); }
  const recent = (p) => lastMove[keyOf(p.n)] != null && s.day - lastMove[keyOf(p.n)] < 6;
  let poached = 0, replaced = 0;
  // poaching: competitors come for the top performers who are not tied to their post by owning it or holding office, and pay more to get them
  const stars = L.filter((p) => p.a >= 72 && !p.pl && !p.o && p.k !== 'office' && !recent(p) && competitors(M, p).length).sort((a, b) => b.a - a.a);
  for (const p of stars) {
    if (poached >= 2) break;
    const chance = 0.45 + (p.hi || 0) * 0.05 - (p.chief ? 0.1 : 0);
    if (r() > chance) continue;
    const comps = competitors(M, p);
    comps.sort((a, b) => (M.emp[a]?.avg ?? 58) - (M.emp[b]?.avg ?? 58));
    const to = comps[Math.floor(r() * Math.min(2, comps.length))];
    const oldPay = p.pay ?? payOf(G, p), from = p.e, role = p.r;
    p.e = to; p.moved = 1;
    p.a = r1(clamp(p.a + 2, 0, 100)); p.pay = r1(Math.max(payOf(G, p), oldPay * 1.15)); p.hi = 0;
    Object.defineProperty(p, 'pay', { value: p.pay, enumerable: false, writable: true, configurable: true });
    events.push({ d: s.day, k: 'poach', who: p.n, r: role, from, to, pay: p.pay, was: oldPay, a: p.a });
    poached++;
  }
  // being outperformed: someone who keeps slipping loses ground to a rising rival in the same line of work, and may lose the post
  const weak = L.filter((p) => (p.low || 0) >= 2 && p.a < 45 && !p.pl && !recent(p)).sort((a, b) => a.a - b.a);
  for (const p of weak) {
    if (replaced >= 2) break;
    const office = p.k === 'office';
    if (r() > (office ? 0.3 : 0.55)) continue;
    const line = lineOf(p);
    const rising = L.filter((q) => q !== p && !q.pl && !q.o && q.a >= 62 && !recent(q) && q.e !== p.e && line && (lineOf(q) === line || competitors(M, p).includes(q.e))).sort((a, b) => b.a - a.a);
    const q = rising[0];
    if (office || p.chief) {
      // an office is held by election or appointment, and a chief answers to the board: the pressure is public, and a rising rival is named
      p.press = (p.press || 0) + 1;
      events.push({ d: s.day, k: 'pressure', who: p.n, r: p.r, e: p.e, by: q?.n || null, a: p.a });
      replaced++; continue;
    }
    if ((p.low || 0) >= 4 && q && r() < 0.6) {
      // replaced: the rising rival takes the post, and the one who slipped starts again lower down at the rival's old place
      const post = p.e, qFrom = q.e, role = p.r;
      q.e = post; q.moved = 1; q.pay = r1(payOf(G, q) * 1.08);
      Object.defineProperty(q, 'pay', { value: q.pay, enumerable: false, writable: true, configurable: true });
      // the one who slipped starts again lower down: at the rival's old place if that is not a step up, otherwise where they are, demoted
      p.e = empInfo(qFrom, q.k).base <= empInfo(post, p.k).base ? qFrom : post; p.moved = 1; p.dm = 1; dv(p).o = 0;
      p.a = r1(clamp(p.a + 6, 0, 100)); p.low = 0; p.pay = payOf(G, p);
      Object.defineProperty(p, 'pay', { value: p.pay, enumerable: false, writable: true, configurable: true });
      events.push({ d: s.day, k: 'replace', who: p.n, r: role, by: q.n, from: post, to: p.e, a: p.a });
    } else {
      p.dm = 1; p.pay = payOf(G, p);
      Object.defineProperty(p, 'pay', { value: p.pay, enumerable: false, writable: true, configurable: true });
      events.push({ d: s.day, k: 'demote', who: p.n, r: p.r, e: p.e, by: q?.n || null, a: p.a });
    }
    replaced++;
  }
  // standout earnings, noted now and then
  const top = L.slice().sort((a, b) => (b.pay || 0) - (a.pay || 0))[0];
  if (top && top.a >= 85 && r() < 0.3) events.push({ d: s.day, k: 'earn', who: top.n, r: top.r, e: top.e, pay: top.pay, a: top.a });
}

function notices(G, M, events) {
  const C = G.career;
  for (const ev of events) {
    if (ev.k === 'poach') C.wire(`${ev.who}${ev.r ? ', ' + ev.r + ',' : ''} hired away from ${ev.from} by ${ev.to} for ${fmt(ev.pay)} a day (was ${fmt(ev.was)}); job approval ${Math.round(ev.a)}`, 'The Capitol Ledger');
    else if (ev.k === 'replace') C.wire(`${ev.by} replaces ${ev.who} at ${ev.from}: outperformed after a run of poor work, ${ev.who} ${ev.to === ev.from ? 'starts again lower down there, demoted' : 'starts again at ' + ev.to}`, 'The Capitol Ledger');
    else if (ev.k === 'demote') C.wire(`${ev.who} at ${ev.e} is demoted and on reduced pay${ev.by ? ', with ' + ev.by + ' talked of as the one to watch' : ''}; job approval ${Math.round(ev.a)}`, 'The Capitol Ledger');
    else if (ev.k === 'pressure') C.wire(`${ev.who}, ${ev.r || ev.e}, is under public pressure over the work of the office${ev.by ? '; ' + ev.by + ' is named as a rising rival' : ''}`, 'The Capitol Ledger');
    else if (ev.k === 'earn') C.wire(`${ev.who}${ev.r ? ', ' + ev.r + ',' : ''} is among the best paid for the work: ${fmt(ev.pay)} a day at ${ev.e}, job approval ${Math.round(ev.a)}`, 'The Capitol Ledger');
    else if (ev.k === 'restore') C.log(`${ev.who} at ${ev.e} is back on full standing after better work.`, 'work');
  }
}

export function startJobMerit(G) {
  try { sync(G); } catch (e) { console.warn('jobmerit', e); }
  bus.on('newday', () => { try { meritDay(G); } catch (e) { console.warn('jobmerit day', e); } });
  // the street loads after the book: fold its people in once they are there
  setTimeout(() => { try { sync(G); } catch (e) { } }, 6000);
}

// ---------------------------------------------------------------- reading the book
export function standingOf(G, name) {
  const M = G.career?.s?.jobMerit; if (!M?.ppl) return null;
  const p = M.ppl[keyOf(name)]; if (!p || p.away) return null;
  return { name: p.n, role: p.r, employer: p.e, approval: p.a, trend: p.t, tier: tierOf(p.a), pay: p.pay ?? payOf(G, p), payTier: payTier(G, p), demoted: !!p.dm };
}
export function ranked(G) {
  const M = sync(G);
  return people(M).map((p) => ({ ...standingOf(G, p.n), player: !!p.pl, low: p.low || 0, pressure: p.press || 0 })).sort((a, b) => b.approval - a.approval);
}

// ---------------------------------------------------------------- what people say about it
export function jobTalk(G, n) {
  const s = G.career.s; if (!s.jobMerit?.ppl) { try { sync(G); } catch (e) { return null; } }
  const MM = meritOf(G), L = people(MM).sort((a, b) => b.a - a.a); if (!L.length) return null;
  const top = L[0];
  const me = n?.name || n?.p?.name, mine = me && MM.ppl[keyOf(me)] && !MM.ppl[keyOf(me)].away ? MM.ppl[keyOf(me)] : null;
  const you = MM.ppl[keyOf(G.seed.you?.name)];
  const recent = (MM.log || []).filter((x) => s.day - x.d <= 7).slice().reverse();
  const slip = L.filter((p) => p.a < 45).sort((a, b) => a.a - b.a)[0];
  const parts = [`${top.n}, ${top.r || 'at ' + top.e}, is the talk of the town for the work: job approval ${Math.round(top.a)} at ${top.e}, ${fmt(top.pay ?? payOf(G, top))} a day.`];
  const mv = recent.find((x) => x.k === 'poach' || x.k === 'replace');
  if (mv?.k === 'poach') parts.push(`${mv.who} was hired away from ${mv.from} by ${mv.to}; good hands get offers.`);
  if (mv?.k === 'replace') parts.push(`${mv.by} took ${mv.who}'s place at ${mv.from}. Nobody's seat is safe if the work slips.`);
  if (slip) parts.push(`${slip.n} at ${slip.e} is slipping, job approval ${Math.round(slip.a)}${slip.dm ? ', and has been demoted' : ''}. People notice when you are not pulling your weight; it is embarrassing.`);
  if (mine && keyOf(mine.n) !== keyOf(top.n)) parts.push(`Me? ${Math.round(mine.a)} at ${mine.e}, ${tierOf(mine.a).toLowerCase()}, ${(mine.t || 0) > 0.6 ? 'and rising' : (mine.t || 0) < -0.6 ? 'and slipping' : 'holding steady'}.`);
  if (you) parts.push(`Your own work is rated ${Math.round(you.a)} as ${you.r || 'you are'}, ${tierOf(you.a).toLowerCase()}.`);
  return parts.join(' ');
}
export function jobBrief(G) { try { const t = jobTalk(G, null); return t ? 'Jobs and standing: ' + t : ''; } catch (e) { return ''; } }

// ---------------------------------------------------------------- the Jobs & Standing sheet
export function jobsBlock(G) {
  const M = sync(G), out = [];
  const H = (t) => el('div', { class: 'm', style: { margin: '14px 2px 4px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  const L = people(M).sort((a, b) => b.a - a.a);
  const line = (p, tag) => el('div', { class: 'item', 'data-job': keyOf(p.n), style: p.pl ? { border: '1px solid var(--gold)', borderRadius: '10px', padding: '8px' } : null },
    el('div', { class: 'm' }, `${tag} \u00b7 ${tierOf(p.a)}${p.pl ? ' \u00b7 you' : ''}`),
    el('div', { class: 'h' }, `${p.n} \u00b7 ${p.r || ''}`),
    el('div', null, `${p.e} \u00b7 job approval ${Math.round(p.a)} ${trendArrow(p.t || 0)} \u00b7 ${fmt(p.pay ?? payOf(G, p))} a day, ${payTier(G, p)}`));
  const box = el('div', { 'data-jobs': 'standing', style: { border: '1px solid rgba(214,178,94,.35)', borderRadius: '10px', padding: '10px' } });
  out.push(H('Jobs & Standing'), box);
  const avg = L.length ? L.reduce((a, p) => a + p.a, 0) / L.length : 0;
  box.append(el('div', null, `${L.length} working people, each rated on their own work by the same rule, you included. Average job approval ${Math.round(avg)}. Strong work earns better pay and lifts the employer; slipping work cuts pay, drags revenue and is noticed.`));
  const you = M.ppl[keyOf(G.seed.you?.name)];
  if (you && !you.away) { const rank = L.indexOf(you) + 1; box.append(H('Your own work'), line(you, `#${rank} of ${L.length}`)); }
  box.append(H('Top performers'));
  L.slice(0, 6).forEach((p, i) => box.append(line(p, '#' + (i + 1))));
  const weak = L.filter((p) => p.a < 50 || p.dm || p.press).sort((a, b) => a.a - b.a).slice(0, 5);
  box.append(H('Under pressure'));
  if (!weak.length) box.append(el('div', { class: 'm', style: { margin: '2px 2px' } }, 'No one is under pressure for their work today.'));
  weak.forEach((p) => box.append(line(p, p.k === 'office' && p.press ? 'Under public pressure' : p.dm ? 'Demoted' : 'Slipping')));
  const moves = (M.log || []).filter((x) => x.k !== 'restore').slice().reverse().slice(0, 8);
  box.append(H('Recent hires, poachings and replacements'));
  if (!moves.length) box.append(el('div', { class: 'm', style: { margin: '2px 2px' } }, 'No moves yet. The market starts watching from tomorrow.'));
  for (const x of moves) {
    const t = x.k === 'poach' ? `${x.who} hired away from ${x.from} by ${x.to} for ${fmt(x.pay)} a day`
      : x.k === 'replace' ? `${x.by} replaced ${x.who} at ${x.from}`
      : x.k === 'demote' ? `${x.who} demoted at ${x.e}${x.by ? '; ' + x.by + ' rising' : ''}`
      : x.k === 'pressure' ? `${x.who} under public pressure${x.by ? '; ' + x.by + ' named as a rival' : ''}`
      : `${x.who} earning ${fmt(x.pay)} a day at ${x.e}`;
    box.append(el('div', { class: 'm', 'data-jobmove': x.k, style: { margin: '2px 2px' } }, `Day ${x.d}: ${t}`));
  }
  const emps = Object.entries(M.emp).sort((a, b) => b[1].avg - a[1].avg);
  if (emps.length) {
    box.append(H('Employers and their revenue'));
    for (const [e, x] of emps.slice(0, 6).concat(emps.length > 8 ? emps.slice(-2) : emps.slice(6))) box.append(el('div', { class: 'm', 'data-jobemp': e, style: { margin: '2px 2px' } }, `${e}: ${x.n} at work, average job approval ${Math.round(x.avg)} \u00b7 revenue ${fmt(x.rev)} a day (${x.d >= 0 ? '+' : ''}${fmt(x.d)})`));
  }
  box.append(H('Everyone at work'));
  L.forEach((p, i) => box.append(el('div', { class: 'm', 'data-joball': keyOf(p.n), style: { margin: '1px 2px' } }, `${i + 1}. ${p.n} \u00b7 ${p.r || ''} \u00b7 ${p.e} \u00b7 ${Math.round(p.a)} ${trendArrow(p.t || 0)} \u00b7 ${tierOf(p.a)} \u00b7 ${fmt(p.pay ?? payOf(G, p))}/day${p.pl ? ' \u00b7 you' : ''}`)));
  return out;
}
