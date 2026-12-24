// The officials' staffs, and the Cannon Building as a self-sustaining office building on the world clock.
// Every office is treated alike: each suite's principal is whoever holds that office today (a Representative,
// a Senator, a committee chair, a Cabinet secretary), and whoever holds the Sovereign office has the personal
// staff of the Sovereign's Residence. Named chiefs of staff, legislative aides, clerks and assistants keep their
// principals' offices whether or not anyone is watching: they file records, research, carry folders between
// offices, committee rooms and briefing rooms, sit in on scheduled meetings, greet callers at reception, and the
// principals themselves come back to their offices for scheduled meetings and briefings.
import { rng, hashStr } from '../util.js';
import { randomLook } from '../actors/rig.js';
import { COMMITTEES, rosterOf } from './committees.js';

const FIRST_M = ['Pieter', 'Willem', 'Hendrik', 'Jan', 'Cornelis', 'Dirk', 'Thomas', 'Samuel', 'Elias', 'Maarten', 'Gerrit', 'Lucas'];
const FIRST_F = ['Anna', 'Marit', 'Sofie', 'Lotte', 'Eva', 'Hanna', 'Clara', 'Johanna', 'Femke', 'Els', 'Roos', 'Margriet'];
const LAST = ['Visser', 'de Vries', 'Bakker', 'Janssen', 'Smit', 'Meijer', 'de Boer', 'Mulder', 'Bos', 'Vos', 'Peters', 'Hendriks', 'van Dijk', 'Dekker', 'Brouwer', 'Kok', 'Willems', 'Jacobs'];

let G0 = null, W = null;
const hour = (G) => (((G.clock.minute % 1440) + 1440) % 1440) / 60;
const fmtH = (h) => { const hh = Math.floor(h), mm = Math.round((h - hh) * 60); const ap = hh >= 12 ? 'pm' : 'am'; const h12 = ((hh + 11) % 12) + 1; return mm ? h12 + ':' + String(mm).padStart(2, '0') + ' ' + ap : h12 + ' ' + ap; };
const spot = (p, yaw, key) => ({ type: 'spot', key, x: p.x, y: p.y, z: p.z, yaw });
const seatG = (s, key) => (s ? { type: 'seat', key: key || 'seat:' + s.x.toFixed(1) + ',' + s.z.toFixed(1), seat: s } : null);

// ---------------- who holds which suite ----------------
function principals(G) {
  const seed = G.seed || {}, ppl = seed.people || [], you = seed.you?.name;
  const members = ppl.filter((p) => p.kind === 'member' && p.name !== you);
  const senators = ppl.filter((p) => p.room === 'senate' && !/Speaker|Justice/.test(p.role || '') && p.name !== you);
  const cabinet = ppl.filter((p) => p.room === 'exec' && p.name !== you);
  const chairs = [];
  for (const c of COMMITTEES) { try { const r = rosterOf(G, c.k); if (r.chair && !r.chair.you) chairs.push({ name: r.chair.name, title: 'Chair of ' + (/^the /.test(c.t) ? c.t : 'the ' + c.t), kind: 'chair' }); } catch (e) { } }
  const s = G.career?.s;
  const sovName = G.isHead ? you : (s?.headName || 'the Sovereign');
  return { members, senators, cabinet, chairs, sovName };
}

function staffName(key, fem) { const r = rng('staffname:' + key); return (fem ? r.pick(FIRST_F) : r.pick(FIRST_M)) + ' ' + r.pick(LAST); }

function assign(G) {
  const CF = G.city?.cannonFloor; if (!CF) return null;
  const P = principals(G), suites = CF.suites;
  const yours = suites.find((x) => x.yours);
  // suites other than yours, in a fixed order
  const others = suites.filter((x) => !x.yours);
  const plan = [];   // { suite, principal: {name, title, kind} }
  const take = (arr, i) => arr.length ? arr[i % arr.length] : null;
  const titles = [
    () => { const c = take(P.chairs, 0); return c; },
    () => { const p = take(P.senators, 0); return p && { name: p.name, title: 'Senator', kind: 'senator' }; },
    () => { const p = take(P.cabinet, 0); return p && { name: p.name, title: p.role || 'Cabinet Secretary', kind: 'cabinet' }; },
    () => { const p = take(P.members, 0); return p && { name: p.name, title: 'Representative', kind: 'member' }; },
    () => { const p = take(P.senators, 1); return p && { name: p.name, title: 'Senator', kind: 'senator' }; },
  ];
  others.forEach((su, i) => { const p = titles[i % titles.length]() || { name: 'the Member', title: 'Representative', kind: 'member' }; plan.push({ suite: su, principal: p }); });
  // your own suite: you, under whatever office you hold
  if (yours) { const s = G.career.s; plan.push({ suite: yours, principal: { name: G.seed?.you?.name, title: s.office === 'none' ? 'Member' : (G.title || 'Member'), kind: 'you', you: true } }); }
  return plan;
}

// ---------------- the people ----------------
function spawnStaff(G, d) {
  const cast = G.cast; const look = randomLook(hashStr(d.id) % 100000, { fem: d.fem, suit: d.suit });
  const n = cast.spawn({ id: d.id, name: d.name, role: 'cannonstaff', kind: 'staff', title: d.title, look, seed: hashStr(d.id) % 100000, tie: d.tie ?? 0x3a3a4a, x: d.at.x, y: d.at.y, z: d.at.z });
  n.role = 'cannonstaff'; n.cs = d; n.title = d.title;
  if (n.p) { n.p.name = d.name; n.p.role = d.title; n.p.lines = { ...(n.p.lines || {}), bio: d.name + ', ' + d.title + '.' }; }
  n.name = d.name;
  return n;
}

function build(G) {
  const plan = assign(G); if (!plan || !G.cast) return null;
  const CF = G.city.cannonFloor, Q = G.cap?.sovQuarters;
  const W = { plan, staff: [], principals: [], log: [], meetings: [], day: -1, Q };
  for (const { suite, principal } of plan) {
    suite.principalName = principal.name; suite.principal = principal;
    const who = principal.you ? 'Your' : (/^(Senator|Chair)/.test(principal.title) ? principal.title.split(' ')[0] + ' ' + String(principal.name).split(' ').pop() + '\u2019s' : String(principal.name).split(' ').pop() + '\u2019s');
    suite.plate.paint([principal.you ? 'Your office' : principal.title.length > 22 ? principal.title.slice(0, 22) : principal.title, principal.name], { size: 58 });
    suite.innerPlate.paint([principal.name], { size: 70 });
    const fems = [hashStr(suite.key) % 2 === 0, hashStr(suite.key + 'b') % 2 === 1, hashStr(suite.key + 'c') % 2 === 0];
    const roles = principal.kind === 'cabinet' ? ['Chief of Staff', 'Departmental Clerk', 'Appointments Secretary'] : principal.kind === 'chair' ? ['Committee Clerk', 'Legislative Aide', 'Clerk'] : ['Chief of Staff', 'Legislative Aide', 'Clerk'];
    const rec = { suite, principal, staff: [], principalNpc: null };
    roles.forEach((role, i) => {
      const id = 'cs:' + suite.key + ':' + i, fem = fems[i];
      const at = i < 2 ? { x: suite.seats[i].x, y: suite.seats[i].y - 0.46, z: suite.seats[i].z } : suite.reception;
      const n = spawnStaff(G, { id, name: staffName(id, fem), fem, title: role + ' to ' + (principal.you ? 'your office' : principal.name), role, suite, principal, i, at, seat: i < 2 ? suite.seats[i] : null });
      rec.staff.push(n); W.staff.push(n);
    });
    // the principal: an existing person in the Capitol, given an office to come back to
    if (!principal.you) {
      const pn = G.cast.list.find((x) => (x.p?.name || x.name) === principal.name && x.role !== 'cannonstaff');
      if (pn) { pn.cannonOffice = rec; rec.principalNpc = pn; W.principals.push(pn); }
    }
    W.plan.find((p) => p.suite === suite).rec = rec;
  }
  // the Sovereign's personal staff at the residence (whoever holds the office)
  if (Q) {
    const sov = principals(G).sovName, HT = G.headTitle || 'Sovereign';
    const roles = [['Private Secretary', true], ['Personal Aide', false], ['Residence Steward', false]];
    W.sovStaff = roles.map(([role, fem], i) => {
      const id = 'cs:sov:' + i;
      const at = i === 0 && Q.staffSeat ? { x: Q.staffSeat.x, y: Y0(Q.staffSeat), z: Q.staffSeat.z } : { x: -36 + i * 1.4, y: Q.y, z: -1.5 + i };
      const n = spawnStaff(G, { id, name: staffName(id, fem), fem, title: role + ' to the ' + HT, role, sov: true, sovName: sov, i, at, seat: i === 0 ? Q.staffSeat : null });
      W.staff.push(n); return n;
    });
  }
  return W;
}
const Y0 = (s) => (s.foot ?? s.y - 0.46);

// ---------------- the day's schedule, from the clock alone ----------------
function schedule(G) {
  const day = G.career.s.day; if (W.day === day) return; W.day = day;
  const r = rng('cannon:' + day), bill = G.career.s.bill?.title || 'the bill before the House';
  W.meetings = [];
  W.plan.forEach(({ rec }, k) => {
    if (!rec) return;
    const t1 = 10 + r() * 1.5, t2 = 14 + r() * 2;
    rec.meetings = [
      { at: t1, len: 0.8, what: r.pick(['the morning staff briefing', 'a meeting with constituents from the district', 'a briefing on ' + bill, 'a meeting with a deputation of merchants']), brief: r() < 0.4 },
      { at: t2, len: 0.9, what: r.pick(['an afternoon meeting on ' + bill, 'a briefing with the committee staff', 'a meeting with the party whips', 'office hours for callers']), brief: r() < 0.5 },
    ];
    rec.brief = CF_brief(G, k);
  });
  W.sovMeetings = [{ at: 9.5, what: 'the morning papers and the day\u2019s diary' }, { at: 16.5, what: 'the evening briefing before dinner' }];
  W.log = [];
}
function CF_brief(G, k) { const b = G.city.cannonFloor.briefings; return b[k % Math.max(1, b.length)] || null; }

function note(G, text) { if (!W) return; const m = ((G.clock.minute % 1440) + 1440) % 1440; W.log.push({ t: fmtH(m / 60), text }); if (W.log.length > 40) W.log.shift(); }

// staff goals by hour
function staffGoal(G, n, h) {
  const d = n.cs, F = G.city.cannonFloor;
  if (d.sov) return sovStaffGoal(G, n, h);
  const rec = W.plan.find((p) => p.suite === d.suite)?.rec;
  if (h < 7.5 || h >= 19.5) { n.doing = h < 12 ? 'not in yet' : 'gone home for the evening'; return { type: 'gone', key: 'gone' }; }
  const slot = Math.floor(h * 4 + d.i * 0.37);            // a new errand every quarter hour
  const phase = ((slot + d.i) % 4 + 4) % 4;
  const meet = rec?.meetings?.find((m) => h >= m.at - 0.15 && h < m.at + m.len);
  if (h < 8.25) { n.doing = 'opening the office and sorting the morning post'; return d.seat ? seatG(d.seat) : spot(d.suite.reception, 0, 'rec'); }
  if (meet && d.i === 0) { n.doing = 'in ' + meet.what + ' with ' + d.principal.name; const b = meet.brief && rec.brief; return b ? spot(b.stand, 0, 'brief') : spot(d.suite.innerSpot, 0, 'inner'); }
  if (meet && d.i === 1) { n.doing = 'taking notes in ' + meet.what; return spot({ x: d.suite.innerSpot.x + 1.2, y: d.suite.innerSpot.y, z: d.suite.innerSpot.z }, Math.PI, 'inner2'); }
  if (d.role === 'Clerk' || /Clerk/.test(d.role)) {
    if (phase === 1) { n.doing = 'filing records in the cabinets'; return spot({ x: d.suite.x0 + 1.6, y: d.suite.reception.y, z: d.suite.reception.z - 0.4 }, -Math.PI / 2, 'file'); }
    if (phase === 3) { const b = rec?.brief; if (b) { n.doing = 'filing the briefing papers in ' + b.name; return spot(b.stand, 0, 'briefc'); } }
    n.doing = 'keeping the office records at the reception desk'; return d.seat ? seatG(d.seat) : spot(d.suite.clerkStand[1], Math.PI, 'cl');
  }
  if (d.i === 1) {   // legislative aide: research, then carry folders
    if (phase === 0) { n.doing = 'researching ' + (G.career.s.bill?.title || 'the day\u2019s bills') + ' for ' + d.principal.name; return d.seat ? seatG(d.seat) : spot(d.suite.reception, 0, 'aid'); }
    if (phase === 1) { n.doing = 'carrying a folder in to ' + d.principal.name + '\u2019s office'; return spot(d.suite.innerSpot, 0, 'carry1'); }
    if (phase === 2) { const o = otherSuite(d.suite, slot); n.doing = 'carrying papers over to Office ' + o.num; return spot(o.reception, 0, 'carry2:' + o.num); }
    const b = rec?.brief; n.doing = b ? 'taking a folder to ' + b.name : 'at the reception desk'; return b ? spot(b.stand, 0, 'briefa') : spot(d.suite.reception, 0, 'aid2');
  }
  // chief of staff / committee clerk: reception, the principal, meetings
  if (phase === 2) { n.doing = 'greeting callers at reception'; return spot(d.suite.reception, Math.PI, 'greet'); }
  if (phase === 1) { n.doing = 'going over the diary with ' + d.principal.name; return spot(d.suite.innerSpot, 0, 'diary'); }
  n.doing = 'running ' + (d.principal.you ? 'your' : d.principal.name + '\u2019s') + ' office from the reception desk';
  return d.seat ? seatG(d.seat) : spot(d.suite.reception, 0, 'chief');
}
function otherSuite(su, slot) { const L = G0.city.cannonFloor.suites.filter((x) => x !== su); return L[(slot + su.num) % L.length]; }

function sovStaffGoal(G, n, h) {
  const Q = W.Q, d = n.cs;
  if (h < 6.5 || h >= 23) { n.doing = 'off duty'; return { type: 'gone', key: 'gone' }; }
  const slot = Math.floor(h * 3 + d.i), phase = ((slot % 3) + 3) % 3;
  if (d.i === 0) { n.doing = phase === 1 ? 'laying out the day\u2019s papers in the study' : 'keeping the diary at the study table'; return d.seat && phase !== 1 ? seatG(d.seat) : spot({ x: -40, y: Q.y, z: 19.6 }, 0, 'sovsec'); }
  if (d.i === 1) { n.doing = phase === 0 ? 'attending in the sitting room' : phase === 1 ? 'bringing the post up to the study' : 'seeing to the bedroom fire and the lamps'; return phase === 0 ? spot({ x: -36, y: Q.y, z: 0.2 }, -Math.PI / 2, 'sovaide') : phase === 1 ? spot({ x: -37, y: Q.y, z: 16 }, 0, 'sovpost') : spot({ x: -37, y: Q.y, z: -19 }, 0, 'sovbed'); }
  n.doing = phase === 2 ? 'laying the sitting room for the evening' : 'keeping the residence'; return spot({ x: -42 + phase, y: Q.y, z: 3.5 }, Math.PI, 'sovstew');
}

// principals: scheduled time back in their Cannon offices
function principalGoal(G, n, h) {
  const rec = n.cannonOffice; if (!rec) return null;
  if (h < 7.5 || h >= 19.5) return null;
  const m = rec.meetings?.find((x) => h >= x.at && h < x.at + x.len);
  if (m) { n.doing = m.what + ' in ' + (m.brief && rec.brief ? rec.brief.name : 'Office ' + rec.suite.num); return m.brief && rec.brief ? spot(rec.brief.stand, Math.PI, 'pbrief') : spot(rec.suite.principalStand, Math.PI, 'poffice'); }
  if (h >= 12.6 && h < 13.4) { n.doing = 'at the desk in Office ' + rec.suite.num; return seatG(rec.suite.principal, 'pseat') ; }
  return null;
}

function tick(G) {
  if (!W) { W = build(G); if (!W) return; G.officeStaff = api(G); }
  schedule(G);
  const h = hour(G);
  // the building's own record of the day, independent of the player
  const q = Math.floor(h * 4);
  if (W.lastQ !== q) { W.lastQ = q; if (h >= 7.5 && h < 19.5) { const rec = W.plan[(q + W.day) % W.plan.length]?.rec; if (rec) note(G, ['The clerk in Office ' + rec.suite.num + ' filed the day\u2019s correspondence.', 'An aide carried a folder from Office ' + rec.suite.num + ' to the briefing room.', rec.principal.name + '\u2019s office took a call from the committee staff.', 'Reception in Office ' + rec.suite.num + ' signed in two callers.'][q % 4]); } }
}

function api(G) {
  return {
    get staff() { return W?.staff || []; },
    summary() {
      if (!W) return null;
      return { suites: W.plan.map(({ suite, principal, rec }) => ({ num: suite.num, principal: principal.name, title: principal.title, staff: (rec?.staff || []).map((n) => n.cs.name + ' (' + n.cs.role + ')'), meetings: rec?.meetings })),
        staff: W.staff.map((n) => ({ name: n.cs.name, role: n.cs.role, office: n.cs.sov ? 'Sovereign\u2019s Residence' : 'Office ' + n.cs.suite.num, doing: n.doing, state: n.state, pos: [+n.pos.x.toFixed(1), +n.pos.y.toFixed(1), +n.pos.z.toFixed(1)] })),
        principals: W.principals.map((n) => ({ name: n.name, office: n.cannonOffice?.suite.num, doing: n.doing })), sovStaff: (W.sovStaff || []).length, log: W.log.slice(-6) };
    },
  };
}

// ---------------- talk ----------------
export function staffChoices(G, n) {
  if (!n || n.role !== 'cannonstaff') return [];
  if (n.cs.sov) return [{ t: 'What is on the diary today?', k: 'csdiary' }, { t: 'How is the residence kept?', k: 'csres' }];
  return [{ t: 'What is on ' + (n.cs.principal.you ? 'my' : n.cs.principal.name + '\u2019s') + ' schedule today?', k: 'cssched' }, { t: 'What bills is the office working on?', k: 'csbills' }, { t: 'What is the office busy with?', k: 'csbiz' }];
}
export function staffAnswer(G, n, k) {
  const d = n.cs, s = G.career.s, bill = s.bill?.title || 'the bill before the House';
  if (d.sov) {
    const HT = G.headTitle || 'Sovereign';
    if (k === 'csdiary') return 'The ' + HT + '\u2019s diary: ' + (W?.sovMeetings || []).map((m) => fmtH(m.at) + ', ' + m.what).join('; ') + '. The office below keeps the rest of the day.';
    return 'We keep it as a home, not an office: the bed made, the fire laid, the papers on the study desk by eight, and the television ready for the evening news and the League. Whoever holds the office lives here.';
  }
  const rec = W?.plan.find((p) => p.suite === d.suite)?.rec, P = d.principal, who = P.you ? 'You' : P.name;
  if (k === 'cssched') { const ms = rec?.meetings || []; return who + (P.you ? ' have' : ' has') + ' ' + (ms.length ? ms.map((m) => fmtH(m.at) + ' ' + m.what + (m.brief && rec.brief ? ' in ' + rec.brief.name : ' in the office')).join(', and ') : 'nothing fixed today') + '. ' + (P.you ? '' : 'Otherwise ' + P.name + ' is in the chamber or the committee.'); }
  if (k === 'csbills') return 'Mostly ' + bill + '. The aide has been reading the amendments since morning, and the clerk files every letter that comes in about it.';
  const mates = (rec?.staff || []).filter((x) => x !== n).map((x) => x.cs.name + ', ' + (x.doing || 'at work'));
  return 'Office ' + d.suite.num + ' is busy: ' + (n.doing || 'at work') + '. ' + (mates.length ? 'With me: ' + mates.join('; ') + '.' : '') + (W?.log.length ? ' Earlier: ' + W.log[W.log.length - 1].text : '');
}

// ---------------- the private stair ----------------
export async function stairScene(G, sp) {
  const Q = G.cap?.sovQuarters; if (!Q) return;
  const HT = G.headTitle || 'Sovereign';
  if (sp.to === 'up' && !G.isHead && !G.career.s.flags?.sovGuest) {
    const keeper = (W?.sovStaff || [])[0]?.cs.name || 'the private secretary';
    await G.ui.say({ name: 'The private stair', role: HT + '\u2019s Residence', line: 'The stair to the ' + HT + '\u2019s residence is kept for whoever holds the office, and for their guests. ' + keeper + ' would have to send down for you.', choices: [{ t: 'Very well.' }] });
    G.ui.endTalk(); return;
  }
  await G.ui.fade(true);
  const to = sp.to === 'up' ? Q.landing : Q.foot;
  G.teleport(to.x, to.y, to.z, to.yaw);
  await new Promise((r) => setTimeout(r, 250)); await G.ui.fade(false);
}
export async function studyDeskScene(G) {
  const s = G.career.s, HT = G.headTitle || 'Sovereign';
  if (!G.isHead) { G.ui.toast('This is the ' + HT + '\u2019s own desk.', 4000); return; }
  const diary = (W?.sovMeetings || []).map((m) => fmtH(m.at) + ' \u2014 ' + m.what).join('\n');
  await G.ui.say({ name: 'The study desk', role: HT + '\u2019s Residence', line: 'The day\u2019s papers, laid out by the private secretary.\n' + diary + (s.desk?.length ? '\nOn the desk from below: ' + s.desk[0].title + '.' : ''), choices: [{ t: 'Leave the papers.' }] });
  G.ui.endTalk();
}

export function startOfficeStaff(G) {
  G0 = G;
  (G.tickers ||= []).push(() => { try { if (G.career?.s && G.cast) tick(G); } catch (e) { if (!G._csWarn) { G._csWarn = 1; console.warn('office staff', e); } } });
  // schedule hooks into the cast, chained so other duties keep working
  const cast = G.cast;
  if (cast && !cast._csHook) {
    cast._csHook = 1; const prev = cast.duties;
    cast.duties = (n, m) => {
      if (!W) return prev ? prev(n, m) : null;
      const h = (((m % 1440) + 1440) % 1440) / 60;
      if (n.role === 'cannonstaff') return staffGoal(G, n, h);
      if (n.cannonOffice) { const g = principalGoal(G, n, h); if (g) return g; }
      return prev ? prev(n, m) : null;
    };
  }
}
