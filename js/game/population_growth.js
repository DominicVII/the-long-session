import { faceProfileOf } from '../actors/face52.js';
// JAP-89: real citizens on the street, and a population that grows only from its own children.
//
//  - The citizen register (G.seed.npcs) is the one list of real people. Every street walker, gathered onlooker and
//    beat officer is bound to a record in it (ensureRegister fills in the lives of records that lack them).
//  - Every record carries a life: birth day, sex, look, job (trade, employer, wage), home, daily routine, household and
//    family links, money, a personal history, a mood, memories of meeting you, and a permanent standing Vox account.
//  - The children of the world (the town houses, the families on the record, and children born in play) are real
//    records too, aged 0-17. On each birthday a person is a year older. At 18 a child becomes a full adult citizen:
//    same identity, parents, siblings and childhood; a calling of their own, a wage, an adult routine, a home.
//  - New births come only from existing male-female couples of childbearing age. No adult is ever spawned from outside.
//  - Saved compactly in the career (s.cit): only what changed from the deterministic start is written.
import { rng, bus } from '../util.js';
import { sexOfName } from './names.js';

const ESOPUS = 'Esopus';
const YEAR = 365;
const hash = (t) => { let h = 2166136261; for (const ch of String(t)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const R = (k) => rng('jap89:' + k);
const pick = (a, r) => a[Math.floor(r() * a.length)];
const last = (n) => { const p = String(n || '').trim().split(/\s+/); return p.length > 1 ? p[p.length - 1] : p[0]; };
const first = (n) => String(n || '').trim().split(/\s+/)[0];
const isPlayer = (G, c) => !!c && (c.player === true || c.name === G.seed?.you?.name);
const cap = (t) => String(t).replace(/^./, (x) => x.toUpperCase());

// ------------------------------------------------------------------ sex, looks
export function sexOf(c) {
  if (!c) return 0;
  if (c.fem === 0 || c.fem === 1) return c.fem;
  if (Array.isArray(c.look) && (c.look[6] === 0 || c.look[6] === 1)) return c.look[6] ? 1 : 0;
  const s = sexOfName(c.name); if (s != null) return s;
  return hash('sex:' + c.name) % 2;
}
const SKIN = [0xecc9b0, 0xe2b694, 0xd29c74, 0xbb845c, 0x9c6644, 0x7a4d32, 0x583624, 0xe8c0a2];
const SUIT = [0x1d2330, 0x2a2d33, 0x3a3f47, 0x21262e, 0x4a3b2e, 0x2e3a4a, 0x5a5e66, 0x6b5a48, 0x2f4a3a, 0x6b2f2f];
const HAIR = [0x1a1410, 0x3a2a20, 0x5b3d26, 0x8a6a45, 0xb9925e, 0x2b1d14, 0x7a3b1e];
function lookFor(key, fem, age, parents = []) {
  const r = R('look:' + key), pk = (a) => a[Math.floor(r() * a.length)];
  const pl = parents.filter((p) => Array.isArray(p?.look));
  const skin = pl.length && r() < 0.85 ? pl[Math.floor(r() * pl.length)].look[0] : pk(SKIN);
  const hair = pl.length && r() < 0.8 ? pl[Math.floor(r() * pl.length)].look[3] : pk(HAIR);
  const fp = faceProfileOf(key, { fem, age });
  const EYES = [0x4a3a2a, 0x3d5a7a, 0x5a6a3a, 0x2a1a10, 0x6b4e2e, 0x4c6b58];
  const L = [skin, pk(SUIT), pk([0xf2f2ee, 0xe8eef6, 0xf4efe3, 0xdfe7ef]), hair, +fp.height.toFixed(3), +fp.build.toFixed(3), fem ? 1 : 0, fp.hairStyle % 7, r() < 0.2 ? 1 : 0, pk(EYES), !fem && age > 25 && fp.beardStyle > 0 ? 1 : 0, fem ? 1 : 5, +fp.skullW.toFixed(4), +fp.jawW.toFixed(4), +fp.browH.toFixed(4), +fp.noseL.toFixed(4), +fp.lipF.toFixed(4), +fp.cheek.toFixed(4), Math.max(0, Math.min(1, (age - 18) / 70))];
  if (age < 18) { const k = 0.55 + (age / 18) * 0.45; L[4] = +((fem ? 1.62 : 1.74) * k).toFixed(3); L[10] = 0; L[8] = age > 7 && r() < 0.12 ? 1 : 0; L[7] = fem ? 4 : 0; }
  L[18] = Math.max(0, Math.min(1, (age - 18) / 70));
  return L;
}
const FIRST_M = ['Bram', 'Cornelis', 'Dirk', 'Elias', 'Floris', 'Gerrit', 'Hendrik', 'Isaak', 'Jan', 'Kasper', 'Lucas', 'Maarten', 'Niek', 'Otto', 'Pieter', 'Soren', 'Teun', 'Willem', 'Abel', 'Joris'];
const FIRST_F = ['Anke', 'Betje', 'Cora', 'Dora', 'Elsje', 'Fenna', 'Grietje', 'Hester', 'Ida', 'Johanna', 'Klara', 'Lotte', 'Margriet', 'Nell', 'Ottoline', 'Femke', 'Roos', 'Sanne', 'Trijntje', 'Wies'];

// ------------------------------------------------------------------ the saved ledger (compact)
export function ledger(G) {
  const s = G.career.s;
  const L = (s.cit ||= {});
  L.v = 1; L.d0 ??= s.day;
  L.kids ||= [];      // children born in play: [id, name, fem, born, fatherId, motherId, street, town]
  L.seeded ??= 0;
  L.grown ||= {};     // id -> [grownDay, path, trade, employer, wage]
  L.life ||= {};      // id -> small deltas { sp, job, cash, home, dn, h, mem: [[day, text]], dead }
  L.pairs ||= [];     // marriages formed in play: [aId, bId, day]
  L.born ||= 0; L.came ||= 0;
  L.last ??= s.day;
  return L;
}

// ------------------------------------------------------------------ standing Vox accounts
const slug = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
function handles(G) { return (G._voxHandles ||= new Map()); }
export function voxFor(G, c) {
  if (c.voxAccount?.handle) return c.voxAccount;
  const L = ledger(G), H = handles(G), d = L.life[c.id] || {};
  const id = 'vox:' + c.id;
  let h = d.h;
  if (!h) {
    const f = slug(first(c.name)), l = slug(last(c.name));
    const tag = String(c.job?.trade || c.role || '').toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3)[0];
    const tries = [f + l, f + '_' + l, (f[0] || 'x') + l, tag ? f + l + '_' + tag : f + l + (hash(c.id) % 97), f + l + (hash(c.id) % 997)];
    h = tries.find((t) => t && (!H.has('@' + t) || H.get('@' + t) === id)) || (f + l + hash(id).toString(36));
    let k = 1; while (H.has('@' + h) && H.get('@' + h) !== id) h = f + l + hash(id).toString(36) + (k++);
  }
  h = '@' + String(h).replace(/^@+/, '');
  H.set(h, id);
  const job = c.job?.trade || c.role || (c.stage === 'child' ? 'at school' : 'citizen');
  c.voxAccount = { id, handle: h, displayName: d.dn || c.name, createdAt: L.d0, bio: `${c.name}, ${job}${c.home?.town ? ', ' + c.home.town : ''}.`.slice(0, 160) };
  return c.voxAccount;
}
export function playerVox(G) {
  const L = ledger(G), you = G.seed.you || {}, H = handles(G);
  const Y = (L.you ||= { dn: you.name || 'You', h: null, lock: 0, at: L.d0 });
  if (!Y.h) { const base = slug(you.name) || 'citizen'; let h = base, k = 1; while (H.has('@' + h) && H.get('@' + h) !== 'vox:you') h = base + (++k); Y.h = h; }
  H.set('@' + Y.h, 'vox:you');
  const acc = { id: 'vox:you', handle: '@' + Y.h, displayName: Y.dn || you.name, createdAt: Y.at, bio: `${you.name || 'You'}, ${you.role || 'citizen'}.`, locked: !!Y.lock };
  G.career.s.voxAccount = acc;
  return acc;
}
export function setPlayerVox(G, { displayName, handle } = {}) {
  const L = ledger(G), Y = (L.you ||= { dn: G.seed.you?.name, h: null, lock: 0, at: L.d0 }), H = handles(G);
  if (displayName != null && String(displayName).trim()) Y.dn = String(displayName).trim().slice(0, 40);
  if (handle != null && String(handle).trim() && !Y.lock) {
    const h = slug(String(handle).replace(/^@+/, '')).slice(0, 24);
    if (!h) return { ok: false, why: 'A handle needs letters or numbers.' };
    if (H.has('@' + h) && H.get('@' + h) !== 'vox:you') return { ok: false, why: '@' + h + ' is already someone’s standing account.' };
    if (Y.h) H.delete('@' + Y.h);
    Y.h = h; Y.lock = 1;
  }
  try { G.saver?.save?.('vox-account'); } catch (e) { }
  return { ok: true, account: playerVox(G) };
}

// ------------------------------------------------------------------ the register
function reg(G) { G.seed ||= {}; if (!Array.isArray(G.seed.npcs)) G.seed.npcs = []; return G.seed.npcs; }
export const cidOf = (c) => String(c?.id ?? ('n:' + c?.name));
function index(G) {
  const N = reg(G); if (G._citIdx && G._citIdxN === N.length) return G._citIdx;
  const m = new Map(); for (const c of N) if (c) { if (c.id == null) c.id = 'n:' + c.name; m.set(String(c.id), c); }
  G._citIdx = m; G._citIdxN = N.length; return m;
}
export const citizenById = (G, id) => index(G).get(String(id)) || null;

const TRADES = [['dockhand', 'the wharf', 38], ['seamstress', 'a tailor’s shop', 34], ['schoolteacher', 'the town school', 46], ['carter', 'the carting yard', 36], ['bookkeeper', 'the Exchange', 52], ['nurse', 'the clinic', 48], ['baker’s hand', 'the bakery', 32], ['clerk', 'the Exchange', 44], ['typist', 'the county office', 38], ['mechanic', 'the motor works', 50], ['printer', 'the Courier', 42], ['railwayman', 'the station', 47], ['mason', 'the builders’ yard', 45], ['shop hand', 'a shop on Main Street', 33], ['farm hand', 'a farm outside town', 30], ['mill hand', 'the mill', 37]];
const STREETS = ['Elm Street', 'Mill Road', 'Church Lane', 'Water Street', 'Orchard Row', 'Depot Street', 'River Road', 'Main Street', 'Canal Street'];
const TEMPER = ['quiet and watchful', 'quick to laugh', 'plain-spoken', 'careful with money', 'sociable', 'stubborn', 'gentle', 'restless'];
const LIKES = ['the river at dusk', 'a game of cards', 'the League on a Saturday', 'the choir', 'a long walk', 'the market on a Friday', 'old stories', 'the café by the bridge'];
const yearOf = (G, day) => (G.seed.clock?.year0 || 1812) + Math.floor((day - 1) / YEAR);
export function ageOn(G, c, day = G.career.s.day) { if (c.born == null) return c.age ?? 30; return Math.max(0, Math.floor((day - c.born) / YEAR)); }

function routine(c) {
  if (c.stage === 'child') { c.routine = c.age < 5 ? [['home', 0, 24]] : [['home', 0, 8], ['school', 8, 15], ['street', 15, 17.5], ['home', 17.5, 24]]; return; }
  const J = c.job || { start: 8, end: 17 };
  c.routine = [['home', 0, J.start - 1], ['commute', J.start - 1, J.start], ['work', J.start, J.end], ['errands', J.end, J.end + 1.5], ['leisure', J.end + 1.5, 21.5], ['home', 21.5, 24]];
}
export function whereAt(c, hour) { for (const [w, a, b] of c.routine || []) if (hour >= a && hour < b) return w; return 'home'; }
export function outAt(c, hour) { const w = whereAt(c, hour); return w === 'commute' || w === 'errands' || w === 'leisure' || w === 'street' || (w === 'work' && hash(c.id) % 5 === 0); }

function applyDeltas(G, c) {
  const d = ledger(G).life[c.id]; if (!d) return;
  if (d.job) c.job = { ...(c.job || {}), ...d.job };
  if (d.home) c.home = { ...(c.home || {}), ...d.home };
  if (d.cash != null) c.cash = d.cash;
  if (d.mem) c.memory = d.mem.map(([day, t]) => ({ day, t }));
}

function fillLife(G, c, day) {
  if (c.life89) { applyDeltas(G, c); return c; }
  const L = ledger(G), r = R('life:' + cidOf(c) + ':' + c.name);
  c.id = cidOf(c);
  c.fem = sexOf(c);
  if (c.stage == null) c.stage = 'adult';
  if (c.born == null) {
    const age = Number.isFinite(c.age) ? c.age : 19 + Math.floor(r() * 55);
    c.born = L.d0 - Math.round(age * YEAR) - Math.floor(r() * YEAR);
  }
  c.age = ageOn(G, c, day);
  if (c.stage === 'child' && c.age >= 18) c.stage = 'adult';
  if (!Array.isArray(c.look)) c.look = lookFor(c.id + c.name, c.fem, c.age);
  else if (c.stage === 'child') { c.look = c.look.slice(); }
  const town = c.town || (c.st && c.st !== 'Nieuw Oranje' ? c.st : ESOPUS);
  if (!c.home || typeof c.home !== 'object') { const st = STREETS[Math.floor(r() * STREETS.length)]; c.home = { town, street: st, addr: `${1 + Math.floor(r() * 80)} ${st}` }; }
  if (!c.home.town) c.home.town = town;
  if (c.stage !== 'child' && !c.job) {
    const t = TRADES[Math.floor(r() * TRADES.length)], role = String(c.role || '').trim();
    const trade = role && !/^(civ|town|member|citizen)$/i.test(role) ? role : t[0];
    const start = 6 + Math.floor(r() * 4), end = start + 8 + Math.floor(r() * 2);
    c.job = { trade, employer: t[1], wage: Math.round(t[2] * (0.85 + r() * 0.5)), start, end };
  }
  if (c.stage === 'child' && !c.job) c.job = { trade: c.age < 5 ? 'at home with the family' : 'schoolchild', employer: c.age < 5 ? 'home' : 'the town school', wage: 0, start: 8, end: 15 };
  if (c.cash == null) c.cash = c.stage === 'child' ? Math.round(r() * 5) : Math.round(40 + r() * 1800);
  c.family ||= { parents: [], siblings: [], spouse: null, children: [] };
  for (const k of ['parents', 'siblings', 'children']) c.family[k] ||= [];
  if (c.family.spouse === undefined) c.family.spouse = null;
  c.traits ||= { temper: pick(TEMPER, r), likes: pick(LIKES, r), ambition: Math.round(r() * 100), study: Math.round(r() * 100) };
  if (!c.history) {
    const by = yearOf(G, c.born), pn = c.family.parents.map((id) => citizenById(G, id)?.name).filter(Boolean);
    c.history = c.stage === 'child' || c.family.parents.length ? `Born in ${by}${pn.length ? ', child of ' + pn.join(' and ') : ''}, in ${c.home.town}.` : `Born in ${by}. Has lived in ${c.home.town} most of their life, earning a living as ${/^[aeiou]/i.test(c.job.trade) ? 'an' : 'a'} ${String(c.job.trade).toLowerCase()} at ${c.job.employer}.`;
  }
  c.mood ||= pick(['content', 'tired', 'hopeful', 'worried about money', 'cheerful', 'busy'], r);
  c.memory ||= [];
  c.citizen = true; c.realPerson = true; c.life89 = 1;
  routine(c);
  applyDeltas(G, c);
  voxFor(G, c);
  return c;
}

function seedChildren(G) {
  const L = ledger(G);   // idempotent: ids already in the register are skipped, so a loaded save gets the same children back
  const N = reg(G), day = L.d0;
  const find = (nm) => N.find((x) => x.name === nm);
  const addAdultByName = (nm) => {
    const have = find(nm); if (have) return have;
    const p = (G.seed.people || []).find((x) => x.name === nm);
    const c = p ? { id: 'p:' + (p.id ?? nm), name: nm, look: Array.isArray(p.look) ? p.look.slice() : null, age: Number.isFinite(p.kin?.age) && p.kin.age < 110 ? p.kin.age : undefined, role: p.role, st: p.state } : { id: 'h:' + nm, name: nm };
    N.push(c); G._citIdx = null; return c;
  };
  const mk = (id, nm, fem, age, parents, street, town) => {
    if (N.some((x) => String(x.id) === id)) return null;
    const born = day - Math.round(age * YEAR) - Math.floor(R('kb:' + id)() * YEAR);
    const c = { id, name: nm, fem, born, age, stage: age >= 18 ? 'adult' : 'child', family: { parents: parents.map(cidOf), siblings: [], spouse: null, children: [] }, home: { town, street, addr: street } };
    if (age >= 18) { c.stage = 'adult'; c.grownBefore = 1; }
    N.push(c); G._citIdx = null;
    for (const p of parents) { const pc = fillLife(G, p, day); if (!pc.family.children.includes(id)) pc.family.children.push(id); }
    return c;
  };
  for (const [i, h] of (G.seed.town?.hh || []).entries()) {
    const ppl = (h.people || []).map(addAdultByName);
    for (const p of ppl) { p.home = { town: ESOPUS, street: h.street, addr: `the ${h.fam} house, ${h.street}` }; }
    if (ppl.length === 2 && sexOf(fillLife(G, ppl[0], day)) !== sexOf(fillLife(G, ppl[1], day))) { ppl[0].family.spouse = ppl[1].id; ppl[1].family.spouse = ppl[0].id; }
    if (!h.kid) continue;
    const fem = sexOfName(h.kid) ?? (hash(h.kid) % 2);
    const age = 8 + Math.floor(R('hhk:' + i)() * 10);
    const c = mk(`kid:hh:${i}`, `${h.kid} ${h.fam}`, fem, age, ppl.slice(0, 2), h.street, ESOPUS);
    if (c && h.kidNews) c.history = `Born in ${yearOf(G, c.born)}, of the ${h.fam} house on ${h.street}; ${h.kidNews}.`;
  }
  for (const p of G.seed.people || []) for (const [j, k] of (p.kin?.kids || []).entries()) {
    const m = /^(.*?)\s*\((\d+|\?)\)\s*$/.exec(String(k)); if (!m) continue;
    const age = m[2] === '?' ? 10 : +m[2]; if (age > 80) continue;
    const par = addAdultByName(p.name), parents = [par];
    const sp = typeof p.kin.spouse === 'string' && !/\(former\)/.test(p.kin.spouse) ? p.kin.spouse.replace(/,.*$/, '').trim() : null;
    if (sp) {
      const s = addAdultByName(sp);
      // biological children come only from male-female couples: the spouse is a parent only when the pair is male-female
      if (sexOf(fillLife(G, par, day)) !== sexOf(fillLife(G, s, day))) { parents.push(s); par.family.spouse = s.id; s.family.spouse = par.id; }
    }
    const fem = sexOfName(m[1]) ?? (hash(m[1]) % 2);
    const kn = /\s/.test(m[1]) ? m[1] : `${m[1]} ${last(p.name)}`;
    const town = p.lines?.town || p.state || ESOPUS;
    mk(`kid:p:${p.id ?? p.name}:${j}`, kn, fem, age, parents, town, town);
  }
  L.seeded = 1; G._citIdx = null;
}

function restoreBorn(G) {
  const L = ledger(G), N = reg(G);
  for (const k of L.kids) {
    const [id, name, fem, born, faId, moId, street, town] = k;
    if (N.some((x) => String(x.id) === id)) continue;
    N.push({ id, name, fem, born, stage: 'child', family: { parents: [faId, moId].filter(Boolean), siblings: [], spouse: null, children: [] }, home: { town, street, addr: street } });
    for (const pid of [faId, moId]) { const p = N.find((x) => String(x.id) === pid); if (p) { p.family ||= { parents: [], siblings: [], spouse: null, children: [] }; p.family.children ||= []; if (!p.family.children.includes(id)) p.family.children.push(id); } }
  }
  G._citIdx = null;
}

function promote(G, c, day, quiet = false) {
  const L = ledger(G);
  let g = L.grown[c.id];
  if (!g) {
    const r = R('grow:' + c.id + ':' + day), t = c.traits || {};
    const firms = G.career.s.town?.firms ? Object.values(G.career.s.town.firms).filter((f) => f.open) : [];
    let path, trade, employer, wage;
    const roll = r();
    if ((t.study ?? 50) > 62 || roll < 0.18) { path = 'college'; trade = 'student'; employer = roll < 0.5 ? 'the state college' : 'the Academy'; wage = 12; }
    else if ((t.ambition ?? 50) > 75 && roll < 0.45) { path = 'public service'; trade = pick(['clerk at the county office', 'post office clerk', 'watch recruit'], r); employer = 'the county'; wage = 40; }
    else if (roll > 0.9) { path = 'sport'; trade = 'League hopeful'; employer = 'the town club'; wage = 30; }
    else if (firms.length && roll > 0.6) { const f = firms[Math.floor(r() * firms.length)]; path = 'business'; trade = 'hand'; employer = f.name; wage = 36; }
    else { const tr = TRADES[Math.floor(r() * TRADES.length)]; path = 'trade'; trade = tr[0]; employer = tr[1]; wage = tr[2] - 4; }
    g = L.grown[c.id] = [day, path, trade, employer, wage];
    L.came++;
    if (!quiet) { try { const pn = (c.family?.parents || []).map((id) => citizenById(G, id)?.name).filter(Boolean); G.career.wire?.(`${c.home?.town || ESOPUS}: ${c.name}${pn.length ? ', the child of ' + pn.join(' and ') + ',' : ''} comes of age at eighteen and starts out as ${/^[aeiou]/.test(trade) ? 'an' : 'a'} ${trade} at ${employer}.`, `The ${c.home?.town || ESOPUS} Courier`); } catch (e) { } }
  }
  const [, path, trade, employer, wage] = g;
  const childHist = c.history && !c.grownFrom ? c.history : (c.childhood || '');
  c.childhood = childHist;
  c.stage = 'adult'; c.grownFrom = 'child'; c.grownDay = g[0]; c.path = path;
  c.job = { trade, employer, wage, start: path === 'college' ? 9 : 7, end: path === 'college' ? 16 : 17 };
  c.role = trade;
  if (Array.isArray(c.look)) { c.look = c.look.slice(); c.look[4] = c.fem ? 1.6 : 1.74; c.look[18] = 0; }
  c.history = `${childHist} Came of age in ${yearOf(G, g[0])} and took up as ${trade} at ${employer}.`.trim();
  routine(c); c.voxAccount = null; voxFor(G, c);
}

export function ensureRegister(G) {
  if (!G?.career?.s || !G.seed) return [];
  ledger(G);
  const N = reg(G), day = G.career.s.day;
  // the people you meet as full characters (the cast) are citizens too
  for (const n of G.cast?.list || []) {
    if (!n?.name || n.child || /^school:kid/.test(String(n.id))) continue;
    if (n.name === G.seed.you?.name) continue;
    if (!N.some((c) => c && c.name === n.name)) { N.push({ id: 'cast:' + n.id, name: n.name, look: Array.isArray(n.look) ? n.look.slice() : null, role: n.job?.trade || n.title, town: n.wset === 'esopus' ? ESOPUS : null, castId: n.id, home: n.job?.home ? { town: ESOPUS, street: n.job.home, addr: n.job.home } : undefined, job: n.job?.trade ? { trade: n.job.trade, employer: n.job.place || 'Esopus', wage: 40, start: Math.round(n.job.start || 8), end: Math.round(n.job.end || 17) } : undefined }); G._citIdx = null; }
  }
  seedChildren(G); restoreBorn(G);
  const L = ledger(G);
  for (const c of N) {
    if (!c || !c.name) continue;
    fillLife(G, c, day);
    c.age = ageOn(G, c, day);
    if (c.stage === 'child' && c.age >= 18) promote(G, c, day, true);
    else if (c.stage === 'adult' && L.grown[c.id] && c.grownFrom !== 'child') promote(G, c, day, true);
  }
  for (const c of N) if (c?.family?.parents?.length) { const sib = new Set(); for (const pid of c.family.parents) for (const k of citizenById(G, pid)?.family?.children || []) if (k !== c.id) sib.add(k); c.family.siblings = [...sib]; }
  for (const [a, b] of L.pairs) { const A = citizenById(G, a), B = citizenById(G, b); if (A && B) { A.family.spouse = B.id; B.family.spouse = A.id; } }
  playerVox(G);
  G._citIdx = null; index(G);
  return N;
}

// ------------------------------------------------------------------ time: birthdays, coming of age, marriages, births
function couples(G) {
  const N = reg(G), out = [], seen = new Set();
  const ok = (a, b) => a && b && a !== b && !isPlayer(G, a) && !isPlayer(G, b) && !a.dead && !b.dead && a.stage !== 'child' && b.stage !== 'child' && sexOf(a) !== sexOf(b);
  const add = (a, b) => { if (!ok(a, b)) return; const k = [a.id, b.id].sort().join('|'); if (seen.has(k)) return; seen.add(k); out.push(sexOf(a) === 0 ? [a, b] : [b, a]); };
  for (const c of N) if (c?.family?.spouse) add(c, citizenById(G, c.family.spouse) || N.find((x) => x.name === c.family.spouse));
  for (const p of G.seed.people || []) {
    const sp = typeof p.kin?.spouse === 'string' && !/\(former\)/.test(p.kin.spouse) ? p.kin.spouse.replace(/,.*$/, '').trim() : null; if (!sp) continue;
    add(N.find((x) => x.name === p.name), N.find((x) => x.name === sp));
  }
  for (const h of G.seed.town?.hh || []) { const [x, y] = (h.people || []).map((nm) => N.find((c) => c.name === nm)); add(x, y); }
  return out;
}
function birth(G, fa, mo, day) {
  const L = ledger(G), r = R('birth:' + day + ':' + fa.id + ':' + mo.id), fem = r() < 0.5 ? 1 : 0;
  const surname = last(fa.name), pool = fem ? FIRST_F : FIRST_M, taken = new Set(reg(G).map((c) => c.name));
  let nm = `${pick(pool, r)} ${surname}`; for (let k = 0; taken.has(nm) && k < 30; k++) nm = `${pick(pool, r)} ${surname}`;
  const id = `kid:born:${day}:${L.kids.length}`;
  const town = mo.home?.town || fa.home?.town || ESOPUS, street = mo.home?.street || fa.home?.street || 'Main Street';
  L.kids.push([id, nm, fem, day, fa.id, mo.id, street, town]); L.born++;
  restoreBorn(G);
  const c = citizenById(G, id);
  if (c) { fillLife(G, c, day); c.look = lookFor(id + nm, fem, 0, [fa, mo]); c.history = `Born in ${yearOf(G, day)}, child of ${fa.name} and ${mo.name}.`; }
  try { G.career.wire?.(`${town}: ${fa.name} and ${mo.name} have a ${fem ? 'daughter' : 'son'}, ${nm}.`, `The ${town} Courier`); } catch (e) { }
  return c;
}
function marry(G, day) {
  const L = ledger(G), N = reg(G);
  const single = N.filter((c) => c && c.stage === 'adult' && !c.dead && !c.family?.spouse && !isPlayer(G, c) && c.age >= 20 && c.age <= 45);
  for (const a of single.filter((c) => c.grownFrom === 'child')) {
    const r = R('marry:' + a.id + ':' + day); if (r() > 0.0015) continue;
    const kin = (x, y) => (x.family?.parents || []).some((p) => (y.family?.parents || []).includes(p)) || (x.family?.parents || []).includes(y.id) || (y.family?.parents || []).includes(x.id) || (x.family?.siblings || []).includes(y.id) || (x.family?.children || []).includes(y.id) || last(x.name) === last(y.name);
    const b = single.find((o) => o !== a && !o.family.spouse && sexOf(o) !== sexOf(a) && Math.abs(o.age - a.age) <= 8 && o.home?.town === a.home?.town && !kin(a, o));
    if (!b) continue;
    L.pairs.push([a.id, b.id, day]); a.family.spouse = b.id; b.family.spouse = a.id;
    a.history += ` Married ${b.name} in ${yearOf(G, day)}.`; b.history += ` Married ${a.name} in ${yearOf(G, day)}.`;
  }
}
export function tickDay(G, day = G.career.s.day) {
  const L = ledger(G);
  ensureRegister(G);
  if (day <= L.last) { return; }
  for (let d = L.last + 1; d <= day; d++) {
    for (const c of reg(G)) {
      if (!c?.life89) continue;
      const a0 = c.age; c.age = ageOn(G, c, d);
      if (c.stage === 'child' && c.age >= 18) promote(G, c, d);
      else if (c.age !== a0 && Array.isArray(c.look) && c.age >= 18) c.look[18] = Math.max(0, Math.min(1, (c.age - 18) / 70));
    }
    marry(G, d);
    for (const [fa, mo] of couples(G)) {
      if (mo.age < 19 || mo.age > 43) continue;
      if ((mo.family?.children || []).length >= 6) continue;
      if (R('fert:' + d + ':' + fa.id + ':' + mo.id)() < 0.11 / YEAR) birth(G, fa, mo, d);
    }
    try { G.family?.tickFamilyDay?.(G, d); } catch (e) { console.warn('family tick', e); }   // [jupiter/family]
    L.last = d;
  }
  G._streetPool = null;
}

// ------------------------------------------------------------------ street binding
const hourNow = (G) => ((((G.clock?.minute ?? G.career?.s?.minute ?? 600) % 1440) + 1440) % 1440) / 60;
export function streetPool(G, hour) {
  ensureRegister(G);
  const N = reg(G).filter((c) => c?.life89 && !c.dead && c.name !== G.seed.you?.name);
  const out = N.filter((c) => outAt(c, hour) && (c.stage !== 'child' || c.age >= 6));
  return out.length >= 12 ? out : N.filter((c) => c.stage !== 'child' || c.age >= 6);
}
export function bindStreet(G, p, hour, used) {
  const hh = Math.floor(hour);
  if (!G._streetPool || G._streetPoolH !== hh || G._streetPoolD !== G.career.s.day) { G._streetPool = streetPool(G, hour); G._streetPoolH = hh; G._streetPoolD = G.career.s.day; }
  const pool = G._streetPool; if (!pool.length) return null;
  let c = null;
  for (let k = 0; k < 30; k++) { const x = pool[Math.floor(Math.random() * pool.length)]; if (!used || !used.has(x.id)) { c = x; break; } }
  if (!c && used) { if (p.cid && used.has(p.cid) && p.citizen) return p.citizen; p.cid = null; p.citizen = null; return null; }   // everyone out is already on the pavement: no cloned copies
  if (!c) c = pool[Math.floor(Math.random() * pool.length)];
  if (p.cid && used) used.delete(p.cid);
  p.cid = c.id; p.citizen = c; if (used) used.add(c.id);
  p.look = c.fem ? 1 : 0;
  p.persona = { name: c.name, trade: c.job?.trade, fem: !!c.fem, cid: c.id };
  return c;
}
export function remember(G, c, t) {
  if (!c) return; const L = ledger(G);
  const d = (L.life[c.id] ||= {}); d.mem ||= []; d.mem.push([G.career.s.day, String(t).slice(0, 120)]); if (d.mem.length > 6) d.mem.shift();
  c.memory = d.mem.map(([day, t2]) => ({ day, t: t2 }));
}

export function familyNames(G, c) {
  const nm = (id) => citizenById(G, id)?.name || null, fam = c.family || {};
  return { parents: (fam.parents || []).map(nm).filter(Boolean), sib: (fam.siblings || []).map(nm).filter(Boolean), kids: (fam.children || []).map(nm).filter(Boolean), sp: fam.spouse ? (nm(fam.spouse) || (typeof fam.spouse === 'string' && !citizenById(G, fam.spouse) ? fam.spouse : null)) : null };
}

export function stats(G) {
  ensureRegister(G);
  const N = reg(G).filter((c) => c?.life89 && !c.dead), L = ledger(G);
  const children = N.filter((c) => c.stage === 'child'), adults = N.filter((c) => c.stage !== 'child');
  const you = playerVox(G);
  const hs = [...N.map((c) => c.voxAccount?.handle), you.handle];
  return {
    day: G.career.s.day, year: yearOf(G, G.career.s.day),
    population: N.length + 1, adults: adults.length + 1, children: children.length,
    grownUp: N.filter((c) => c.grownFrom === 'child').length, bornInPlay: L.born, marriagesInPlay: L.pairs.length,
    externalAdultsSpawned: 0,
    voxAccounts: N.filter((c) => c.voxAccount?.handle).length + 1, voxUnique: new Set(hs).size === hs.length,
    playerVox: you,
  };
}

// ------------------------------------------------------------------ street talk with the real citizen
export async function citizenTalk(G, sp, SL) {
  const p = sp.ped; ensureRegister(G);
  let c = (p.cid && citizenById(G, p.cid)) || null;
  if (!c) c = bindStreet(G, p, hourNow(G), G.crowd?._used);
  if (!c) return;
  p.citizen = c;
  const town = SL.townHere(G) || c.home?.town || ESOPUS, v = SL.rep(G, town), E = G.career.s.eco || {};
  const F = familyNames(G, c), vx = voxFor(G, c), met = (c.memory || []).length;
  const doing = whereAt(c, hourNow(G));
  const doingWord = { home: 'just out from home', commute: 'on my way to work', work: 'out for a minute between jobs', errands: 'running errands after work', leisure: 'out for the evening', school: 'at school', street: 'out after school' }[doing] || 'out';
  G.crowd?.hold(p, true);
  try {
    const child = c.stage === 'child';
    const trade = child ? `${c.age < 5 ? 'a small child' : 'a schoolchild of ' + c.age}` : `${/^[aeiou]/i.test(c.job?.trade || '') ? 'an' : 'a'} ${c.job?.trade || 'citizen'}${c.job?.employer ? ' at ' + c.job.employer : ''}`;
    const known = G.isHead ? ' They know your face from every front page.' : v >= 20 ? ' They know who you are, and smile.' : v <= -6 ? ' They know who you are, and their face closes.' : '';
    const greet = met ? '“You again. We spoke before.”' : child ? '“Hello.”' : `“Yes? I’m ${doingWord}.”`;
    const asked = {};
    const opts = () => [{ t: child ? 'Where are you off to?' : 'What do you do?', k: 'do' }, { t: 'Where do you live?', k: 'home' }, { t: 'Tell me about your family.', k: 'fam' }, { t: 'How has your life gone?', k: 'life' }, { t: `What is the talk in ${town}?`, k: 'talk' }, { t: 'What do you make of me?', k: 'me' }, ...(!child && G.court?.courtChoices ? G.court.courtChoices(G, { id: c.id, name: c.name, role: 'town', p: c }, c) : []), { t: 'Good day.', k: 'bye' }].filter((o) => !asked[o.k] || o.k === 'bye' || String(o.k).startsWith('rom:'));
    let line = `${c.name}, ${c.age}, ${trade}.${known} ${greet}`;
    for (let round = 0; round < 8; round++) {
      const ch = opts(), i = await G.ui.say({ name: c.name, role: `${child ? 'Aged ' + c.age : cap(c.job?.trade || 'Citizen')} · ${c.home?.town || town} · ${vx.handle}`, line, choices: ch });
      const k = ch[i]?.k; if (!k || k === 'bye') break; if (String(k).startsWith('rom:')) { line = await G.court.courtAct(G, { id: c.id, name: c.name, role: 'town', p: c }, c, k); continue; } asked[k] = 1;
      if (k === 'do') line = child ? `“I go to ${c.age < 5 ? 'the nursery' : 'school'}. I’m ${c.age}.”` : `“${cap(c.job.trade)}, at ${c.job.employer}. ${c.job.start}:00 to ${c.job.end}:00, about ƒ${c.job.wage} a week.${E.unemp > 0.09 ? ' Glad of it, the way things are.' : ' It keeps the house.'}”`;
      if (k === 'home') line = `“${cap(c.home?.addr || c.home?.street || 'Here')}, in ${c.home?.town || town}.${F.sp ? ` With ${c.fem ? 'my husband' : 'my wife'}, ${F.sp}.` : ''}”`;
      if (k === 'fam') {
        const bits = [];
        if (F.parents.length) bits.push(`my parents, ${F.parents.join(' and ')}`);
        if (F.sp) bits.push(`${c.fem ? 'my husband' : 'my wife'}, ${F.sp}`);
        if (F.sib.length) bits.push(`${F.sib.length > 1 ? 'my brothers and sisters' : 'my brother or sister'}, ${F.sib.join(', ')}`);
        if (F.kids.length) bits.push(`my children, ${F.kids.join(', ')}`);
        line = bits.length ? `“There is ${bits.join('; ')}.”` : `“I keep to myself, mostly.${c.traits?.likes ? ' I like ' + c.traits.likes + '.' : ''}”`;
      }
      if (k === 'life') line = `“${c.history || ''} I am ${c.traits?.temper || 'plain'}, and ${c.mood || 'well enough'} today.${c.grownFrom ? ' I was a child on these streets not so long ago.' : ''}”`;
      if (k === 'talk') {
        const h = await SL.heardOf(G, town), d = h.find((x) => x.town !== town) || h[0];
        line = d ? `“${d.town === town ? 'Everyone is saying' : `They say over in ${d.town}`} that you ${d.t.replace(/^You /, '').replace(/^./, (x) => x.toLowerCase())}${d.d > 0 ? ' Good for you.' : ' Not the done thing.'}”` : `“Bread is ${Number(E.bread ?? 2.6).toFixed(2)}. That is the talk.”`;
      }
      if (k === 'me') line = met ? '“You stopped me before. I remember.”' : v >= 20 ? `“You are ${SL.repWord(v)} here. People remember what you did.”` : v <= -6 ? `“Honestly? ${cap(SL.repWord(v))}.”` : '“I do not know you well enough to say.”';
    }
    remember(G, c, `Stopped in the street in ${town} by ${G.seed.you?.name || 'you'}.`);
  } finally { G.crowd?.hold(p, false); G.ui.endTalk(); }
}

export function startPopulation(G) {
  try {
    ensureRegister(G); tickDay(G, G.career.s.day);
    // the stadium and other places fill the register later: fold newcomers in as they arrive
    let n0 = reg(G).length; setInterval(() => { try { if (reg(G).length !== n0 || reg(G).some((c) => c && !c.life89)) { n0 = reg(G).length; ensureRegister(G); } if (G.career.s.day > ledger(G).last) tickDay(G, G.career.s.day); } catch (e) { console.warn('population poll', e); } }, 5000);
  } catch (e) { console.warn('population', e); }
  bus.on('newday', (d) => { try { tickDay(G, d ?? G.career.s.day); } catch (e) { console.warn('population day', e); } });
  G.population = { stats: () => stats(G), ensure: () => ensureRegister(G), tick: (d) => tickDay(G, d), citizen: (id) => citizenById(G, id), setPlayerVox: (o) => setPlayerVox(G, o), playerVox: () => playerVox(G) };
  // street crowd: bind every walker and onlooker to a real citizen
  G.populationBind = (p, hour, used) => bindStreet(G, p, hour, used);
  G.populationGather = (n) => { const pool = streetPool(G, hourNow(G)); const out = [], seen = new Set(); for (let k = 0; k < n * 8 && out.length < n && pool.length; k++) { const c = pool[Math.floor(Math.random() * pool.length)]; if (!seen.has(c.id)) { seen.add(c.id); out.push(c); } } return out; };
  if (G.crowd) G.crowd.G = G;
  if (typeof window !== 'undefined') { window.__onu ||= {}; window.__onu.populationStats = G.population.stats; window.__onu.citizens = () => reg(G); }
}
