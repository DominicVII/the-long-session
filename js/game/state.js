// The career: everything that changes while you play, built from the day-541 record and kept in the save.
// Also the House: 181 seats, each leaning on today's bill, and what moves them.
import { weekendOf, weekendGoals } from './week.js';
import { fixSeats } from './party.js';
import { rng, clamp, hashStr, fmtTime, bus, freeLast } from '../util.js';
import { stageBill, advanceBill, toSenate, senateVote, voteToday, stageText } from './billstage.js';
import { draftBill, argsOf } from './lawbook.js';
import { carry } from './amend.js';
import { ensureLegislature, memberVoteModifier, recordRollCall, whipCount, legislatureDay } from './legislature_depth.js';
import { registry as corpusRegistry, enlivenWaiting, refresh as corpusRefresh } from './corpus.js';

export const REALMS = { reach: 'the Reach', marches: 'the Free Marches', horn: 'the Horn League', pale: 'the Pale', rift: 'the Rift', isles: 'the Salt Isles' };
export const IDEO = { FED: { econ: 35, lib: -20, def: 40, wel: -25 }, COM: { econ: -30, lib: 30, def: -20, wel: 45 }, OWN: { econ: 15, lib: 0, def: 10, wel: 15 }, IND: { econ: 0, lib: 0, def: 0, wel: 0 } };
const AXES = ['econ', 'lib', 'def', 'wel'];
export function fit(party, pos) {
  const a = IDEO[party] || IDEO.IND; let d = 0, na = 0, nb = 0;
  for (const k of AXES) { const b = pos?.[k] || 0; d += a[k] * b; na += a[k] * a[k]; nb += b * b; }
  return na && nb ? d / Math.sqrt(na * nb) : 0;
}
export const BAND = 0.05; // |lean| under this: could go either way

// the relief act that came out of Congress before the save, waiting on the President's desk
function reliefAct() {
  return {
    id: 466, title: 'Federal Commonwealth Relief Act', party: 'COM', sponsor: 'the Commonwealth caucus', house: [100, 82], senate: [32, 8],
    clauses: ['relief money to the counties the northern frost reached first', 'bread held at the ration price through the winter', 'a commonwealth fund for the families of the dead', 'section 6: a right of way for the relief convoys across private land', 'paid for by a levy on grain sold to the Pale'],
    note: 'Before the final vote, Aldo Rinaldi moved to strike section 6, the right of way. Rejected, 71 to 111.',
  };
}

// the statute book keeps one line an act: when an act passes, then is signed or vetoed, the second record
// completes the first instead of standing beside it (an act already signed is not signed again)
export function enact(s, e) {
  const id = e?.text?.id, L = s.statute || (s.statute = []);
  const i = id != null ? L.findIndex((x) => x.text?.id === id) : -1;
  if (i < 0) { L.unshift(e); return e; }
  const old = L[i];
  if (old.fate && e.fate && old.fate === e.fate) return old;
  const m = { ...old, ...e, pos: e.pos || old.pos || null, kind: e.kind || old.kind, text: { ...(old.text || {}), ...(e.text || {}) } };
  L.splice(i, 1); L.unshift(m); return m;
}
// for reading: one line an act, the latest word on it (saves written before enact() may hold two or three)
export function actsOf(list) {
  const out = [], at = new Map();
  for (const x of list || []) {
    const k = x.text?.id != null ? 'i' + x.text.id : 't' + x.title;
    if (!at.has(k)) { at.set(k, out.length); out.push(x); continue; }
    const j = at.get(k), y = out[j];
    if (!y.fate && x.fate) out[j] = { ...x, pos: x.pos || y.pos, day: y.day };
  }
  return out;
}
export class Career {
  constructor(seed, saved) {
    this.seed = seed;
    this.byId = new Map(seed.people.map(p => [p.id, p]));
    this.s = saved && saved.v === 1 ? saved : Career.fresh(seed);
    // Visiting Esopus is always optional — strip any forced daily district-trip event from saved careers
    if (Array.isArray(this.s.events)) this.s.events = this.s.events.filter((e) => e && e.key !== 'visit' && e.key !== 'esopus' && e.room !== 'district');
    if (!Number.isFinite(this.s.flood)) this.s.flood = 1;
    this.house = new House(this);
    // the living corpus: the registry of every bill so far, and the waiting bills from before it written again
    try { corpusRegistry(this); const rr = rng('corpus:' + this.s.day); enlivenWaiting(this, this.s.bill, rr); for (const h of this.s.hopper || []) enlivenWaiting(this, h, rr); corpusRefresh(this); } catch (e) { console.warn('corpus', e); }
    // the day's goal names the bill as it now stands (the corpus may have written the opening bill afresh)
    { const g = this.s.goals?.find((x) => x.key === 'vote' && !x.done), t = this.s.bill?.title; if (g && t && /^Carry the .+ at /.test(g.t) && !g.t.includes(t)) g.t = g.t.replace(/^Carry the .+ at /, `Carry the ${t} at `); }
    // a new career begins on a bill of its own, drawn from the country as it stands, not on the old one
    if (!saved && seed.from?.fresh) {
      const r = rng('first:' + (seed.from.seedNo ?? 0));
      this.s.bill = this.inventBill(r); this.s.bill.voteHour = 17; this.s.hopper = [];
      for (let i = 0; i < 3; i++) { const nb = this.inventBill(r); nb.id += 100 + i; this.s.hopper.push(nb); }
      const g = this.s.goals.find((x) => x.key === 'vote'); if (g) g.t = `Carry the ${this.s.bill.title} at 5 pm`;
      this.house = new House(this);
    }
  }

  static fresh(seed) {
    const y = seed.you;
    return {
      v: 1, day: seed.clock.day, minute: seed.clock.minute, started: seed.clock.day,
      approval: y.approval ?? 60, standing: y.standing ?? 50, mood: seed.mood ?? 0, cash: y.cash ?? 0, hunger: 0.55,
      money: { ...seed.money }, bread: seed.world?.bread ?? 2, realms: { ...seed.realms }, followers: y.followers ?? 0,
      rel: {}, asked: {}, talked: {},
      bill: structuredClone(seed.bill), hopper: structuredClone(seed.hopper || []), whip: { d: {}, n: {}, result: null },
      desk: seed.clock.day === 541 && seed.bill?.title === 'Public Land Regulation Act' ? [reliefAct()] : [],
      mail: structuredClone(seed.mail || []),
      journal: [], wire: [], vox: [], feed: [],
      goals: [
        { key: 'desk', t: 'Sign or veto the act on your desk', room: 'exec', done: false },
        { key: 'cabinet', t: 'Convene the cabinet', room: 'cabinet', done: false },
        { key: 'press', t: 'Take questions in the Press Room', room: 'press', done: false },
        { key: 'mail', t: 'Clear your inbox', done: false },
        { key: 'vote', t: `Carry the ${seed.bill.title} at ${seed.bill.voteHour > 12 ? seed.bill.voteHour - 12 + ' pm' : seed.bill.voteHour + ' am'}`, room: 'floor', done: false },
      ].filter((g) => g.key !== 'desk' || (seed.clock.day === 541 && seed.bill?.title === 'Public Land Regulation Act')),
      events: (seed.events || []).filter((e) => e && e.room !== 'district').map((e, i) => ({ ...e, key: e.room === 'exec' ? 'reach' : 'ev' + i, state: 'pending' })),
      relics: [], flags: { reachStance: null, families: [] }, log: [], statute: [],
      riteSince: y.riteSince ?? 0, pos: null, car: null,
      flood: 1,   // the river at Esopus: 1 the morning after the storm, draining to 0 over dry days
    };
  }

  get day() { return this.s.day; }
  person(id) { return this.byId.get(id) || this.extra?.get(id) || null; }
  // people who came into being after the record was written (neighbours, visitors, pages, officers)
  know(p) { if (!p || p.id == null || this.byId.has(p.id)) return; (this.extra = this.extra || new Map()).set(p.id, p); }
  rel(id) { const r = this.s.rel[id]; if (r) return r; const p = this.byId.get(id); return p?.rel ? p.rel.slice() : [0, 0, 0, 0]; }
  bumpRel(id, da, dr = 0, df = 0) {
    const r = this.rel(id).slice(); r[0] = clamp(Math.round(r[0] + da), -100, 100); r[1] = clamp(Math.round(r[1] + dr), 0, 100); r[2] = (r[2] || 0) + df; r[3] = (r[3] || 0) + (da || dr ? 0 : 0);
    this.s.rel[id] = r; return r;
  }
  met(id) { const r = this.rel(id).slice(); r[3] = (r[3] || 0) + 1; this.s.rel[id] = r; }
  nudge(k, v, lo = -100, hi = 100) { this.s[k] = clamp(this.s[k] + v, lo, hi); bus.emit('stat', k, this.s[k], v); }
  time() { return fmtTime(((this.s.minute % 1440) + 1440) % 1440); }
  note(t) { this.s.journal.unshift({ day: this.s.day, at: this.time(), t }); if (this.s.journal.length > 220) this.s.journal.length = 220; }
  log(t, kind = '') { this.s.log.push({ t, kind, at: this.time() }); }
  wire(h, paper = 'The Wire') { this.s.wire.unshift({ d: this.s.day, at: this.time(), h, paper }); if (this.s.wire.length > 70) this.s.wire.length = 70; bus.emit('wire', h); }
  goal(key) { return this.s.goals.find(g => g.key === key); }
  done(key) { const g = this.goal(key); if (g && !g.done) { g.done = true; bus.emit('goal', g); } }
  event(key) { return this.s.events.find(e => e.key === key); }
  unread() { return this.s.mail.filter(m => !m.answered).length; }

  // ------------------------------------------------- promises made at the lectern, kept or broken by the day
  promise(k, t, paper) {
    const L = this.s.flags.promises || (this.s.flags.promises = []);
    if (L.some(x => x.k === k && x.state === 'open')) return;
    L.push({ k, t, paper: paper || 'The Wire', day: this.s.day, state: 'open' });
    this.note(`Promised the press: “${t}.”`);
  }
  pending(k) { return (this.s.flags.promises || []).find(x => x.k === k && x.state === 'open') || null; }
  keep(k, ok) {
    const pr = this.pending(k); if (!pr) return null;
    pr.state = ok ? 'kept' : 'broken';
    if (ok) {
      this.nudge('approval', 1.2, 0, 100); this.s.standing = clamp(this.s.standing + 0.5, 0, 100);
      this.log(`You told the press “${pr.t}”, and it held.`, 'press');
      this.wire(`“${pr.t},” the President said this morning. It held.`, pr.paper);
    } else {
      this.nudge('approval', -2.5, 0, 100);
      this.log(`You told the press “${pr.t}”. It did not hold.`, 'press');
      this.wire(`“${pr.t},” the President said. It did not happen.`, pr.paper);
      this.note(`Broke a promise to the press: “${pr.t}.”`);
    }
    bus.emit('promise', pr);
    return pr;
  }
  // the end of the day: whatever is still open was not kept
  settle() { for (const pr of (this.s.flags.promises || [])) if (pr.state === 'open') this.keep(pr.k, false); }

  // ------------------------------------------------- a new day
  newDay() {
    const s = this.s, r = rng('day' + (s.day + 1));
    s.influence = Math.min(100, (Number.isFinite(s.influence) ? s.influence : 40) + 3 + (s.whip?.result?.passed ? 4 : 0));   // influence comes back a little each morning
    s.day += 1; s.minute = 8 * 60 + 5; s.log = []; s.asked = {}; s.talked = {}; s.hunger = 0.3; s.riteSince += 1;
    // the bill moves through its stages over weeks; the House takes up the next only when it is done with this one
    const res = s.whip.result;
    if (s.senateBill && !s.senateBill.done && s.day > s.senateBill.voteDay) senateVote({ career: this, bus }, true);
    let nextBill = true;
    const wkend = weekendOf(s.day); s.weekend = wkend;
    if (wkend) nextBill = false;   // the chambers do not sit at the weekend: the bill waits for Monday
    else if (s.bill?.stage) {
      if (res) {
        const b = s.bill;
        if (res.passed) { const d = toSenate(this, res, r); enact(s, { title: b.title, kind: b.kind, day: s.day - 1, pos: b.pos ? { ...b.pos } : null, text: { id: b.id, domain: b.domain, sponsor: b.sponsor, state: b.state, why: b.why, cost: b.cost, clauses: (b.clauses || []).slice(0, 8) }, aye: res.aye, no: res.no, fate: 'before the Senate' }); this.log(`The ${b.title} goes to the Senate, which votes in ${d} days.`, 'vote'); }
        else enact(s, { title: b.title, kind: b.kind, day: s.day - 1, pos: b.pos ? { ...b.pos } : null, text: { id: b.id, domain: b.domain, sponsor: b.sponsor }, aye: res.aye, no: res.no, fate: 'rejected' });
      } else nextBill = advanceBill(this, r) === 'next';
    } else {
    if (res?.passed && res.senate?.passed) s.desk.push({ id: s.bill.id, title: s.bill.title, party: s.bill.party, sponsor: s.bill.sponsor, house: [res.aye, res.no], senate: [res.senate.aye, res.senate.no], clauses: s.bill.clauses || [], note: s.bill.why || '', ...carry(s.bill) });
    enact(s, res ? { title: s.bill.title, day: s.day - 1, pos: s.bill.pos ? { ...s.bill.pos } : null, text: { id: s.bill.id, domain: s.bill.domain, sponsor: s.bill.sponsor, state: s.bill.state, why: s.bill.why, cost: s.bill.cost, clauses: (s.bill.clauses || []).slice(0, 8), house: s.bill.house, senate: s.bill.senate }, aye: res.aye, no: res.no, fate: res.passed ? (res.senate?.passed ? 'carried' : 'failed in the Senate') : 'rejected' } : { title: s.bill.title, day: s.day - 1, fate: 'not called' });
    }
    if (nextBill) s.bill = s.hopper.length ? s.hopper.shift() : this.inventBill(r);
    // a bill waiting from before the living corpus (the old formula bills) is written again when its turn comes
    try { corpusRegistry(this); if (nextBill) enlivenWaiting(this, s.bill, r); for (const h of s.hopper || []) enlivenWaiting(this, h, r); corpusRefresh(this); } catch (e) { console.warn('corpus', e); }
    stageBill(s.bill, s, r);
    if (s.hopper.length < 3) { const nb = this.inventBill(r); nb.id = 5000 + s.day; s.hopper.push(nb); }
    s.bill.voteHour = 17; s.whip = wkend && s.whip ? s.whip : nextBill || !s.whip ? { d: {}, n: {}, result: null } : { ...s.whip, result: null };   // the count you built on a bill carries over its weeks
    this.house = new House(this);
    // the realm that is worst with us sends someone
    const realm = Object.entries(s.realms).sort((a, b) => a[1] - b[1])[0]?.[0] || 'reach';
    // Visiting Esopus is optional: never force a daily district-trip event
    // (a delegation comes only while talks are open with a realm: diplomacy.js puts it on the day)
    s.events = [];
    s.goals = [];
    // F6: event-driven goals from live world state & promises (no identical boilerplate every day)
    const eventDrivenGoals = true;
    if (s.desk.length) s.goals.push({ key: 'desk', t: s.desk.length > 1 ? `Sign or veto ${s.desk.length} acts on your desk` : `Sign or veto the ${s.desk[0].title || 'act'} on your desk`, room: 'exec', done: false });
    const hotDispute = (s.geo?.disputes || []).find((d) => d && d.stage !== 'resolved' && d.heat >= 45);
    if (hotDispute) s.goals.push({ key: 'border', t: `Address the ${hotDispute.provinceName} border dispute (${hotDispute.stage})`, room: 'sitroom', done: false });
    if (s.un?.activeRes) s.goals.push({ key: 'un', t: 'Attend the tabled United Nations resolution roll call', room: 'un', done: false });
    const expiringTr = (s.geo?.treatyRegistry || []).find((t) => t && t.status === 'expiring');
    if (expiringTr) s.goals.push({ key: 'treaty', t: `Review expiring ${expiringTr.kind} treaty (${expiringTr.a}–${expiringTr.b})`, room: 'exec', done: false });
    const openPromise = (s.promises || []).find((pr) => pr && !pr.done);
    if (openPromise) s.goals.push({ key: 'promise', t: `Keep your commitment: ${openPromise.text}`, done: false });
    s.goals.push({ key: 'cabinet', t: 'Convene the cabinet', room: 'cabinet', done: false }, { key: 'press', t: 'Take questions in the Press Room', room: 'press', done: false }, { key: 'mail', t: 'Clear your inbox', done: false }, ...(voteToday(s) ? [{ key: 'vote', t: `Carry the ${s.bill.title} at 5 pm`, room: 'floor', done: false }] : []));
    s.flags = { reachStance: null, families: [] };
    s.mail = this.inventMail(r);
    this.officeGoals?.(s);
    weekendGoals(s);   // Saturday is district day, Sunday a day of rest (week.js)
    // a member, a senator or a governor has a different day (careers.js)
    return s;
  }

  inventBill(r) { return draftBill(this, r); }

  inventMail(r) {
    const P = this.seed.people, out = [];
    let id = 9000 + this.s.day * 20;
    const at = (h, m) => fmtTime(h * 60 + m);
    const members = P.filter(p => p.kind === 'member' && p.lines);
    for (const p of [r.pick(members), r.pick(members)]) out.push({ id: id++, from: p.name, fromId: p.id, subject: 'Nothing urgent', body: p.lines.say || p.lines.now || 'Saw your name on the board and thought I would say hello.', day: this.s.day, at: at(7, r.int(0, 59)), kind: 'note', read: false, answered: false, options: ['Write back warmly', 'Leave it'] });
    const press = P.filter(p => p.kind === 'press');
    if (press.length) { const p = r.pick(press); out.push({ id: id++, from: p.name, fromId: p.id, subject: 'Query, on deadline', body: `Filing tonight on the ${this.s.bill.title}. Anything you want to say before I write it without you?`, day: this.s.day, at: at(7, 40), kind: 'press', read: false, answered: false, options: ['Give them a line', 'Background only', 'No comment'] }); }
    const realm = r.pick(Object.keys(REALMS));
    out.push({ id: id++, from: `The mission of ${REALMS[realm]}`, subject: `Cable — ${REALMS[realm]}`, body: `Overnight, by their clock. They note the weather, the grain price and the border, in that order. They would like an answer by the end of the week.`, day: this.s.day, at: at(6, 15), kind: 'cable', read: false, answered: false, options: ['Acknowledge it', 'Pass it to the Foreign advisor'], realm });
    const hh = this.seed.town?.hh || [];
    if (false && hh.length) { const h = r.pick(hh); out.push({ id: id++, from: `${h.people[0]}, ${h.street}, Esopus`, subject: 'From home', body: `Writing about ${h.need}. ${h.kid} ${h.kidNews}. We are managing.`, day: this.s.day, at: at(6, 50), kind: 'home', read: false, answered: false, options: ['Have the counter look into it', 'Write back yourself'] }); }
    // people write when they have something new to say: no one repeats a letter they have sent, nobody writes twice inside
    // a few days, and the press asks again only when the bill on the desk has changed
    const said = (this.s.mailSaid ||= {}), day = this.s.day;
    const keyOf = (m) => String(m.fromId ?? m.from);
    const sig = (m) => (m.subject + '|' + String(m.body || '').slice(0, 160)).toLowerCase();
    const kept = out.filter((m) => {
      const k = keyOf(m), last = said[k];
      const gap = /^The mission of/.test(m.from) ? 3 : 5;
      if (last && (last.sig === sig(m) || day - last.d < gap)) return false;
      said[k] = { sig: sig(m), d: day };
      return true;
    });
    const ks = Object.keys(said); if (ks.length > 400) for (const k of ks.slice(0, ks.length - 400)) delete said[k];
    return kept;
  }

  serialize() { return this.s; }
}

// ------------------------------------------------------------------ the House
export class House {
  constructor(career) {
    this.c = career; const seed = career.seed;
    this.bill = career.s.bill;
    const by = seed.seats?.by || { FED: 80, COM: 82, OWN: 19 };
    const states = seed.states || [];
    const members = seed.people.filter(p => p.kind === 'member');
    // seats: named members first, in their states; the rest split by each state's lean
    const left = {}; for (const st of states) left[st.n] = st.seats;
    const seats = [];
    for (const p of members) { if (left[p.state] > 0) left[p.state]--; seats.push({ state: p.state, party: p.party, id: p.id, name: p.name }); }
    const partyLeft = { ...by }; for (const p of members) partyLeft[p.party] = (partyLeft[p.party] || 0) - 1;
    const generic = [];
    for (const st of states) for (let i = 0; i < left[st.n]; i++) generic.push({ state: st.n, lean: st.lean ?? 50, k: hashStr(st.n + i) % 1000 });
    // OWN leftovers go to the President's home state; FED to the highest-lean seats; COM to the rest
    generic.sort((a, b) => b.lean - a.lean || a.k - b.k);
    let own = Math.max(0, partyLeft.OWN || 0);
    const home = seed.you.state;
    for (const g of generic) if (own > 0 && g.state === home) { g.party = 'OWN'; own--; }
    for (const g of generic) if (!g.party && own > 0) { g.party = 'OWN'; own--; }
    let fed = Math.max(0, partyLeft.FED || 0);
    for (const g of generic) if (!g.party && fed > 0) { g.party = 'FED'; fed--; }
    for (const g of generic) if (!g.party) g.party = 'COM';
    const r = rng('names'), first = seed.namePool?.first || ['Anna'], last = freeLast(seed.namePool?.last || ['Smit'], seed);
    for (const g of generic) seats.push({ state: g.state, party: g.party, id: null, name: `${r.pick(first)} ${r.pick(last)}` });
    this.seats = seats;
    fixSeats(career.s, seats);   // who has crossed the floor since (party.js)
    this.leans();
  }

  // each seat's lean on today's bill: fit, party, what the bill does at home, your standing, the country's mood,
  // and what you have done today
  leans() {
    const b = this.bill, s = this.c.s, W = s.whip;
    const opp = (p) => p !== b.party && p !== 'IND';
    let V = b; try { V = b.gain ? b : argsOf(this.c, b) || b; } catch (e) { V = b; }
    const gain = new Set(V.gain || []), lose = new Set(V.lose || []);
    const base = this.seats.map((st, i) => {
      const seedSalt = this.c.seed?.from?.seedNo ?? s.saveSeed ?? 0;
      const r = rng('lean' + b.id + ':' + i + ':' + seedSalt);
      let l = fit(st.party, b.pos) * 0.8 + (st.party === b.party ? 0.32 : opp(st.party) ? -0.1 : 0) + (r() - 0.5) * 0.7;
      l += gain.has(st.state) ? 0.22 : lose.has(st.state) ? -0.26 : 0;   // a member answers to home first
      if (st.id != null) {
        const p = this.c.person(st.id), rel = this.c.rel(st.id), tr = p?.traits || {};
        l += rel[0] / 100 * 0.14 + ((tr.loyalty ?? 50) - 50) / 420 * (st.party === b.party ? 1 : -1);
      }
      try { l += memberVoteModifier({ career: this.c, seed: this.c.seed }, st, b) * 0.5; } catch (e) { /* safe fallback */ }
      return l;
    });
    // calibrate: the count opens a few short of a majority (fewer when you are popular, more when the country is sour)
    const need = Math.floor(this.seats.length / 2) + 1;
    const short = clamp(Math.round(7 - (s.approval - 50) / 25 - s.mood / 12), 2, 13);
    const sorted = base.slice().sort((x, y) => y - x);
    const pivot = sorted[need - short - 1] ?? 0; // that many seats clear the band
    const off = BAND + 0.001 - pivot;
    this.lean = base.map((l, i) => l + off + (W.d[i] || 0) + (s.approval - 60) / 900);
  }
  vote(i) { const l = this.lean[i] + (this.bias?.[i] || 0) + (this.pocket?.[i] || 0) + this.pull(i); return l > BAND ? 'y' : l < -BAND ? 'n' : 'u'; }   // bias: what each member's own mind says (see minds.js)
  // what the money spent in a seat's state does to it (interests.js keeps the account): half as much on a named member
  pull(i) { const L = this.c.s.lobby, st = this.seats[i]; if (!L?.press || L.bill !== this.bill?.id || !st) return 0; const m = L.press[st.state] || 0; return st.id != null ? m / 2 : m; }
  count() { let y = 0, n = 0, u = 0; for (let i = 0; i < this.seats.length; i++) { const v = this.vote(i); if (v === 'y') y++; else if (v === 'n') n++; else u++; } return { aye: y, no: n, und: u, need: Math.floor(this.seats.length / 2) + 1, total: this.seats.length }; }
  seatOf(id) { return this.seats.findIndex(st => st.id === id); }
  stance(id) { const i = this.seatOf(id); return i < 0 ? null : this.vote(i); }
  push(i, d) { const W = this.c.s.whip; W.d[i] = (W.d[i] || 0) + d; this.lean[i] += d; }
  // move up to n seats that are not yet aye, nearest the line first, from a state or party when given
  swing(n, { state = null, party = null, d = 0.12 } = {}) {
    const cand = [];
    for (let i = 0; i < this.seats.length; i++) {
      const st = this.seats[i]; if (st.id != null || this.vote(i) === 'y') continue;
      if (state && st.state !== state) continue; if (party && st.party !== party) continue;
      cand.push(i);
    }
    cand.sort((a, b) => this.lean[b] - this.lean[a]);
    let moved = 0;
    for (const i of cand.slice(0, n)) { const was = this.vote(i); this.push(i, d); if (this.vote(i) !== was) moved++; }
    if (moved < n && (state || party)) moved += this.swing(n - moved, { d }); // spill over into the rest of the House
    return moved;
  }
  // a named member who has been asked; returns how many seats came with them
  win(id, firm = true) {
    const i = this.seatOf(id); if (i < 0) return 0;
    const p = this.c.person(id);
    this.push(i, Math.max(0, BAND + 0.2 - this.lean[i]) + (firm ? 0.1 : 0));
    const k = Math.round(clamp((p?.influence ?? 30) / 30, 0, 3));
    return k ? this.swing(k, { state: p?.state }) : 0;
  }
  lose(id, d = 0.12) { const i = this.seatOf(id); if (i >= 0) this.push(i, -d); }
  // the roll: undecided seats break by a coin weighted by their lean
  roll() {
    const b = this.bill, s = this.c.s;
    const seedSalt = this.c.seed?.from?.seedNo ?? s.saveSeed ?? 0;
    const r = rng('roll' + b.id + ':' + s.day + ':' + seedSalt + ':' + Math.round(s.approval ?? 60));
    const list = this.seats.map((st, i) => {
      let v = this.vote(i);
      if (v === 'u') v = r() < 0.5 + this.lean[i] * 6 ? 'y' : 'n';
      return { name: st.name, party: st.party, state: st.state, id: st.id, v };
    });
    if (s.office === 'house' && s.myVote && (s.myVoteFor != null ? s.myVoteFor === b.id : s.myVoteDay === s.day)) list.push({ name: this.c.seed.you.name, party: this.c.seed.you.party, state: s.officeState, id: 'you', v: s.myVote });   // your own seat
    const aye = list.filter(x => x.v === 'y').length, no = list.length - aye;
    const passed = aye > no;
    // the Senate takes it up the same evening, leaning on the House margin and your standing
    const sen = this.c.seed.senate || [];
    const rs = rng('senate' + b.id + ':' + seedSalt + ':' + Math.round(s.standing ?? 50));
    const margin = (aye - no) / list.length;
    let sAye = 0;
    for (const [, party] of sen) { const l = fit(party, b.pos) * 0.7 + (party === b.party ? 0.3 : -0.08) + margin * 2.2 + (s.approval - 60) / 400 + (rs() - 0.5) * 0.8; if (l > -0.02) sAye++; }
    if (s.office === 'senate' && s.mySVote && s.mySVoteDay === s.day) sAye += s.mySVote === 'y' ? 1 : 0;
    const sN = sen.length + (s.office === 'senate' && s.mySVote && s.mySVoteDay === s.day ? 1 : 0);
    const senate = { aye: sAye, no: sN - sAye, passed: sAye > sN - sAye };
    const res = { aye, no, passed, list, senate };
    try { recordRollCall({ career: this.c, seed: this.c.seed }, b, res); } catch (e) { /* safe fallback */ }
    return res;
  }
  whipSheet() { return whipCount({ career: this.c, seed: this.c.seed }, this.bill); }
}
