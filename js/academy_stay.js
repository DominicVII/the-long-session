// JAP-111: Military Academy Full-Schedule Stay Mode ("Follow Academy Schedule" / "Academy Residence Mode").
//
// While it is on, the Military College is your anchor for the day, the way the residence by the Capitol is otherwise:
//  - each new morning wakes you at the cadet quarters on the parade ground at 06:30, in time for Reveille;
//  - the whole Academy day is listed in the pocket notepad's Today page and in the Academy sheet, and you are guided
//    period by period (a short notice and a waypoint when each period begins);
//  - only genuinely mandatory outside obligations (a floor vote in the House, a delegation received in person, a court
//    summons, a declared emergency) are surfaced, as a leave notice you may accept or decline. Nothing else moves you.
// It is open to anyone: a cadet enrolled there, someone intending to enrol, an officer, or whoever holds the highest
// office. Turning it on or off is always your own choice.
//
// Save footprint: s.academyStayMode = 1 while on (absent while off). Nothing else is kept.
//
// JAP-112: the same mode for the Naval Academy. s.academyStayMode is 'military' or 'naval' while on (the old 1 / true
// still means the Military College), absent while off. At the Naval Academy you wake at the midshipmen's quarters by the
// courtyard at 06:30 and the day follows the Naval Academy schedule (courtyard drill, classes, wardroom dinner,
// seamanship drill, colours and parade, evening study, taps).
import { dateOf, fmtTime, bus } from '../util.js';
import { PERIODS as SIDE_PERIODS, dayKind, timetableOf } from './classroom_schedule.js';

export const MODE_LABEL = 'Follow Academy Schedule';
export const MODE_ALT = 'Academy Residence Mode';
export const WAKE_MIN = 6 * 60 + 30;

// ------------------------------------------------------------------ state (compact)
export const CAMPUSES = ['military', 'naval'];
export const CAMPUS_NAME = { military: 'the Military College', naval: 'the Naval Academy' };
const normCampus = (a) => (a === 'naval' || a === 'naval_academy' || a === 'na' ? 'naval' : 'military');
// which academy the mode holds you at: 'military', 'naval', or null when off
export function stayCampus(G) {
  const v = G?.career?.s?.academyStayMode;
  if (v === 'naval' || v === 'naval_academy') return 'naval';
  if (v === 1 || v === true || v === 'military' || v === 'military_college') return 'military';
  if (v && typeof v === 'object' && v.on) return normCampus(v.acad);
  return null;
}
export function stayOn(G, acad) { const c = stayCampus(G); return acad ? c === normCampus(acad) : !!c; }
// setStay(G, true) keeps the old meaning (Military College). setStay(G, true, '', 'naval') takes up the Naval Academy.
export function setStay(G, on, why = '', acad = null) {
  const s = G?.career?.s; if (!s) return false;
  const was = stayCampus(G);
  const want = on ? (acad ? normCampus(acad) : (was || 'military')) : null;
  if (want) s.academyStayMode = want === 'military' ? 1 : 'naval'; else delete s.academyStayMode;
  if (was !== want) {
    try { G.career.log?.(want ? 'You took up ' + CAMPUS_NAME[want] + ' schedule: the campus is your quarters while it holds.' : 'You left ' + CAMPUS_NAME[was || 'military'] + ' schedule.', 'town'); } catch (e) { /* */ }
    try { bus.emit('academystay', !!want); } catch (e) { /* */ }
    try { G.saver?.save?.('event'); } catch (e) { /* */ }
  }
  void why;
  return !!want;
}
// toggles one academy: on -> off; off or the other academy -> this academy
export const toggleStay = (G, acad = 'military') => setStay(G, !stayOn(G, acad), '', acad);
export const modeLabel = (acad) => (normCampus(acad) === 'naval' ? 'Follow Naval Academy Schedule' : MODE_LABEL);

// who you are to the Academy, for the wording only (never a gate)
export function standingLine(G) {
  const s = G?.career?.s || {};
  const you = s.academyLife?.you;
  if (Array.isArray(you) && you[14] === 0 && you[0] === 0) return 'You are enrolled at the Military College.';
  if (Array.isArray(you) && you[14] === 0 && you[0] === 1) return 'You are enrolled at the Naval Academy.';
  if (G?.isHead) return 'You hold the highest office, and the Military College keeps its schedule for you.';
  const svc = s.service;
  if (svc && (svc.officer || svc.branch)) return 'You serve, and the Military College keeps its schedule for you.';
  return 'You may follow the Military College schedule while you attend, or while you intend to enrol.';
}

// ------------------------------------------------------------------ places on campus
const PARADE = { x: 615, y: 0.15, z: -104, label: 'the parade ground' };
const QUARTERS = { x: 569.5, y: 0.15, z: -108, yaw: -Math.PI / 2, label: 'the cadet barracks on the parade ground' };
const HALL_DOOR = { x: 615, y: 0.9, z: -134.6, label: 'the Lecture Theatre in the Hall of the Military College' };
const CMD_DOOR = { x: 672.4, y: 0.55, z: -146.8, label: 'the School Halls of the Command Building' };
const SIDE_NAME = { strategy: 'Strategy Hall', eng: 'Engineering & Artillery Hall', const: 'Constitutional & History Hall', strategy2: 'Military Intelligence Hall' };
function doorOf(o, label, fb) { const d = o?.door; return d && Number.isFinite(d.x) ? { x: d.x, y: (o.fy ?? 0) + 0.1, z: d.z, label } : fb; }
export function placeOf(G, key, acad = null) {
  if (normCampus(acad || stayCampus(G) || 'military') === 'naval') return navalPlaceOf(key);
  const c = G?.city || {};
  switch (key) {
    case 'quarters': return QUARTERS;
    case 'parade': return PARADE;
    case 'lecture': return HALL_DOOR;
    case 'mess': return doorOf(c.collegeMess, 'the Cadets\u2019 Mess', { x: 615, y: 0.15, z: -120, label: 'the Cadets\u2019 Mess' });
    case 'library': return doorOf(c.collegeLibrary, 'the Library', { x: 615, y: 0.15, z: -120, label: 'the Library' });
    case 'chapel': return doorOf(c.collegeChapel, 'the Chapel', PARADE);
    default:
      if (key && key.startsWith('side:')) return { ...CMD_DOOR, label: (SIDE_NAME[key.slice(5)] || 'a School Hall') + ', the Command Building' };
      return PARADE;
  }
}
// JAP-112: the Naval Academy (world/navalcampus.js NAVAL): grounds x 772..872, z -236..-62; the courtyard is the parade
// square x 792..852, z -150..-104, centre (822, -127), with the First Consul statue in its middle.
const NQ_COURT = { x: 822, y: 0.1, z: -116, label: 'the Naval Academy courtyard' };
const NQ_QUARTERS = { x: 806, y: 0.1, z: -110, yaw: Math.PI, label: "the midshipmen's quarters by the Naval Academy courtyard" };
const NQ_HALL = { x: 822, y: 0.1, z: -153.5, label: 'the Academic Hall of the Naval Academy' };
const NQ_WARD = { x: 791.5, y: 0.1, z: -129, yaw: -Math.PI / 2, label: "the wardroom in the Commodore's Hall" };
const NQ_SEA = { x: 834, y: 0.1, z: -193, label: 'the seamanship ground' };
const NQ_RANGE = { x: 794, y: 0.1, z: -193, label: 'the marksmanship range' };
const NQ_STAND = { x: 844.5, y: 0.1, z: -102.6, label: 'the reviewing stand' };
const NAVAL_SUBJECTS = ['Navigation', 'Seamanship', 'Gunnery', 'Naval History'];
const NAVAL_SIDE = ['na:nav', 'na:hist'];
export function navalPlaceOf(key) {
  switch (key) {
    case 'quarters': return NQ_QUARTERS;
    case 'courtyard': case 'parade': return NQ_COURT;
    case 'lecture': case 'library': case 'chapel': return NQ_HALL;
    case 'mess': return NQ_WARD;
    case 'seamanship': return NQ_SEA;
    case 'range': return NQ_RANGE;
    case 'stand': return NQ_STAND;
    default:
      if (key && key.startsWith('side:')) return { ...NQ_HALL, label: (key === 'side:na:nav' ? 'Navigation & Seamanship Hall' : 'Naval History & Strategy Hall') + ', the Naval Academy' };
      return NQ_COURT;
  }
}
export function onNavalCampus(G) {
  const p = G?.player?.body?.pos; if (!p) return false;
  return p.x > 770 && p.x < 874 && p.z > -238 && p.z < -56;
}
export function onCampus(G) {
  if (stayCampus(G) === 'naval') return onNavalCampus(G);
  if (G?.inCollege) return true;
  const p = G?.player?.body?.pos; if (!p) return false;
  if (Math.hypot(p.x + 4900, p.z + 3000) < 60) return true;   // the lecture theatre interior, off the map
  return p.x > 530 && p.x < 720 && p.z > -250 && p.z < -55;
}

// ------------------------------------------------------------------ the Academy day
const hm = (m) => fmtTime(Math.round(m));
const SIDE_ROOMS = ['strategy', 'eng', 'const', 'strategy2'];
// class blocks: alternate the Lecture Theatre and the side classrooms so the day crosses every hall
function classBlock(G, kind, i, start, end, name) {
  const side = i % 2 === 1, room = SIDE_ROOMS[(i >> 1) % SIDE_ROOMS.length];
  let topic = '';
  try { const tt = timetableOf('mc:' + room, kind === 'saturday' ? 'saturday' : 'weekday'); topic = tt[i]?.topic || ''; } catch (e) { /* */ }
  return { start, end, name, activity: (side ? 'Class in ' + SIDE_NAME[room] : 'Lecture in the Lecture Theatre') + (topic ? ': ' + topic : ''), place: side ? 'side:' + room : 'lecture', kind: 'class' };
}
// returns the full day as [{ start, end, name, activity, place, kind }] in minutes from midnight
export function academyDay(G, day = G?.career?.s?.day ?? 1, acad = null) {
  if (normCampus(acad || stayCampus(G) || 'military') === 'naval') return navalDay(G, day);
  const dt = dateOf(day), wd = dt.weekday, out = [];
  const add = (start, end, name, activity, place, kind) => out.push({ start, end, name, activity, place, kind });
  if (dt.holiday || wd === 'Sunday') {
    add(7 * 60, 8 * 60, 'Late reveille', 'Reveille and breakfast in the mess', 'mess', 'mess');
    add(9 * 60, 10 * 60 + 30, 'Chapel', (dt.holiday?.name ? dt.holiday.name + ': ' : '') + 'Chapel service', 'chapel', 'chapel');
    add(12 * 60, 13 * 60, 'Dinner', 'Dinner in the mess', 'mess', 'mess');
    add(13 * 60, 18 * 60, 'Personal time', 'Personal time, sport and the library', 'library', 'study');
    add(18 * 60, 19 * 60 + 30, 'Evening mess', 'Evening mess', 'mess', 'mess');
    add(19 * 60 + 30, 21 * 60 + 30, 'Evening study', 'Quiet study in the library', 'library', 'study');
    add(22 * 60, 24 * 60, 'Taps', 'Taps and quarters', 'quarters', 'quarters');
    return out;
  }
  const sat = wd === 'Saturday', P = sat ? SIDE_PERIODS.saturday : SIDE_PERIODS.weekday;
  add(WAKE_MIN, 7 * 60 + 15, 'Reveille', 'Reveille and morning roll call, then drill on the parade ground', 'parade', 'drill');
  add(7 * 60 + 15, sat ? 8 * 60 : 7 * 60 + 45, 'Breakfast', 'Breakfast in the mess', 'mess', 'mess');
  P.forEach((p, i) => { if (sat || p[1] <= 12) classBlockTo(G, out, sat ? 'saturday' : 'weekday', i, p); });
  if (sat) {
    add(12 * 60, 13 * 60, 'Dinner', 'Dinner in the mess', 'mess', 'mess');
    add(13 * 60, 18 * 60, 'Saturday afternoon', 'Sport, the ranges and personal time', 'parade', 'drill');
  } else {
    add(12 * 60, 13 * 60, 'Dinner', 'Dinner in the mess', 'mess', 'mess');
    P.forEach((p, i) => { if (p[0] >= 13) classBlockTo(G, out, 'weekday', i, p); });
  }
  add(18 * 60, 19 * 60 + 30, 'Evening parade', 'Evening parade on the parade ground, then evening mess', 'parade', 'parade');
  add(19 * 60 + 30, 21 * 60 + 30, 'Evening study', G?.isHead ? 'Evening study in the library, and the officer briefing' : 'Evening study in the library', 'library', 'study');
  add(21 * 60 + 30, 22 * 60, 'Free time', 'Free time before quarters', 'quarters', 'quarters');
  add(22 * 60, 24 * 60, 'Taps', 'Taps and quarters', 'quarters', 'quarters');
  return out;
}
function classBlockTo(G, out, kind, i, p) { out.push(classBlock(G, kind, i, Math.round(p[0] * 60), Math.round(p[1] * 60), p[2])); }

// JAP-112: the Naval Academy day
function navalClass(G, kind, i, p, afternoon) {
  const subj = NAVAL_SUBJECTS[i % NAVAL_SUBJECTS.length];
  const side = i % 2 === 1, room = NAVAL_SIDE[(i >> 1) % NAVAL_SIDE.length];
  let topic = '';
  try { const tt = timetableOf(room, kind === 'saturday' ? 'saturday' : 'weekday'); topic = tt[i]?.topic || ''; } catch (e) { /* */ }
  if (afternoon && i % 3 === 2) return { start: Math.round(p[0] * 60), end: Math.round(p[1] * 60), name: p[2], activity: 'Seamanship drill on the seamanship ground', place: 'seamanship', kind: 'drill' };
  return { start: Math.round(p[0] * 60), end: Math.round(p[1] * 60), name: p[2], activity: (side ? 'Class in the ' : 'Lecture in the Academic Hall: ') + (side ? (room === 'na:nav' ? 'Navigation & Seamanship Hall' : 'Naval History & Strategy Hall') + ': ' : '') + subj + (topic ? ' (' + topic + ')' : ''), place: side ? 'side:' + room : 'lecture', kind: 'class' };
}
export function navalDay(G, day = G?.career?.s?.day ?? 1) {
  const dt = dateOf(day), wd = dt.weekday, out = [];
  const add = (start, end, name, activity, place, kind) => out.push({ start, end, name, activity, place, kind });
  if (dt.holiday || wd === 'Sunday') {
    add(7 * 60, 8 * 60, 'Late call', 'Late call and breakfast in the wardroom', 'mess', 'mess');
    add(9 * 60, 10 * 60 + 30, 'Chapel', (dt.holiday?.name ? dt.holiday.name + ': ' : '') + 'Chapel service', 'chapel', 'chapel');
    add(12 * 60, 13 * 60, 'Wardroom dinner', 'Dinner in the wardroom', 'mess', 'mess');
    add(13 * 60, 18 * 60, 'Personal time', 'Personal time, the boats and the library', 'library', 'study');
    add(18 * 60, 19 * 60 + 30, 'Evening colours', 'Evening colours, then supper in the wardroom', 'courtyard', 'parade');
    add(19 * 60 + 30, 21 * 60 + 30, 'Evening study', 'Evening study', 'library', 'study');
    add(22 * 60, 24 * 60, 'Taps', 'Taps and quarters', 'quarters', 'quarters');
    return out;
  }
  const sat = wd === 'Saturday', P = sat ? SIDE_PERIODS.saturday : SIDE_PERIODS.weekday;
  add(WAKE_MIN, 7 * 60 + 15, 'Quarters & courtyard drill', "Quarters and morning roll call, then midshipmen's drill in the courtyard", 'courtyard', 'drill');
  add(7 * 60 + 15, sat ? 8 * 60 : 7 * 60 + 45, 'Breakfast', 'Breakfast in the wardroom', 'mess', 'mess');
  P.forEach((p, i) => { if (sat || p[1] <= 12) out.push(navalClass(G, sat ? 'saturday' : 'weekday', i, p, false)); });
  add(12 * 60, 13 * 60, 'Wardroom dinner', 'Dinner in the wardroom and the mess', 'mess', 'mess');
  if (sat) add(13 * 60, 18 * 60, 'Saturday afternoon', 'Boat work, the ranges and personal time', 'seamanship', 'drill');
  else P.forEach((p, i) => { if (p[0] >= 13) out.push(navalClass(G, 'weekday', i, p, true)); });
  add(18 * 60, 19 * 60 + 30, 'Colours & parade', 'Evening colours and the parade in the courtyard, then supper', 'courtyard', 'parade');
  add(19 * 60 + 30, 21 * 60 + 30, 'Evening study', G?.isHead ? 'Evening study, and the officers’ briefing' : 'Evening study', 'library', 'study');
  add(21 * 60 + 30, 22 * 60, 'Free time', 'Free time before quarters', 'quarters', 'quarters');
  add(22 * 60, 24 * 60, 'Taps', 'Taps and quarters', 'quarters', 'quarters');
  return out;
}

// the block of the Academy day at a minute, with its index; before reveille it is the night in quarters
export function periodAt(G, minute = G?.clock?.minute ?? G?.career?.s?.minute ?? 0, day, acad = null) {
  const list = academyDay(G, day, acad), m = ((minute % 1440) + 1440) % 1440;
  for (let i = 0; i < list.length; i++) if (m >= list[i].start && m < list[i].end) return { ...list[i], i, list };
  return { start: 0, end: list[0].start, name: 'Night', activity: 'Night in quarters', place: 'quarters', kind: 'quarters', i: -1, list };
}
export function periodLine(b) { return hm(b.start) + (b.end < 24 * 60 ? '\u2013' + hm(b.end) : '') + ' \u00b7 ' + b.name + ': ' + b.activity; }

// ------------------------------------------------------------------ mandatory outside obligations
// Only these count: a floor vote in the House today, a delegation that must be received in person, a court summons,
// a declared emergency. Everything else (errands, visits, trips, optional sittings) stays off the Academy day.
export function mandatoryLeaves(G) {
  const s = G?.career?.s || {}, out = [];
  const voteGoal = (s.goals || []).find((g) => g.key === 'vote');
  if (!s.weekend && s.bill && (!s.bill.stage || s.bill.stage === 'vote') && !s.whip?.result && !(voteGoal && voteGoal.done)) {
    const at = Math.round((s.bill.voteHour || 17) * 60);
    out.push({ key: 'vote', at, mandatory: true, t: 'The House votes on the ' + s.bill.title + ' at ' + hm(at), where: 'the floor of the House, the Capitol' });
  }
  for (const e of s.events || []) {
    if (!e || (e.state !== 'pending' && e.state !== 'active')) continue;
    if (e.key === 'reach' || e.room === 'exec') out.push({ key: 'reach', at: Math.round((e.hour ?? 18) * 60), mandatory: true, t: e.t + ' (received in person)', where: 'the Executive office, the Capitol' });
    else if (/court|summon|hearing|trial/i.test(String(e.t) + ' ' + String(e.key))) out.push({ key: 'court', at: Math.round((e.hour ?? 12) * 60), mandatory: true, t: e.t, where: 'the court' });
    else if (/emergenc/i.test(String(e.t))) out.push({ key: 'emergency', at: Math.round((e.hour ?? 12) * 60), mandatory: true, t: e.t, where: 'outside the Academy' });
  }
  if (s.emergency || s.sitroom?.emergency) out.push({ key: 'emergency', at: null, mandatory: true, t: 'A declared emergency', where: 'the situation room' });
  return out;
}

// ------------------------------------------------------------------ mornings
// Called by director.dayEnd after the new day is set up and before the morning placement.
export function morningFor(G) {
  if (!stayOn(G)) return null;
  const s = G.career.s;
  s.minute = WAKE_MIN;
  if (G.clock) G.clock.minute = WAKE_MIN;
  return stayCampus(G) === 'naval' ? { ...NQ_QUARTERS } : { ...QUARTERS };
}

// ------------------------------------------------------------------ guidance through the day
let _lastIdx = null, _lastDay = null, _acc = 0, _leaveKey = '';
function guide(G) {
  if (!stayOn(G)) { _lastIdx = null; return; }
  const s = G.career.s, day = s.day, m = G.clock?.minute ?? s.minute ?? 0;
  const b = periodAt(G, m, day);
  if (day !== _lastDay) { _lastDay = day; _lastIdx = b.i; _leaveKey = ''; if (day != null) announce(G, b, true); }
  else if (b.i !== _lastIdx) { _lastIdx = b.i; announce(G, b, false); }
  // mandatory leave notices: once per obligation per day
  const L = mandatoryLeaves(G);
  const key = L.map((x) => x.key + '@' + x.at).join('|');
  if (L.length && key !== _leaveKey) {
    _leaveKey = key;
    const soon = L.find((x) => x.at == null || x.at + 30 >= m) || L[0];
    try { bus.emit('notify', { from: 'The Academy Adjutant', text: 'Leave notice (mandatory outside duty): ' + soon.t + ', at ' + soon.where + '. The Academy schedule holds otherwise; whether you go is your call.' }); } catch (e) { /* */ }
  }
}
function announce(G, b, morning) {
  const at = placeOf(G, b.place);
  try { G.ui?.toast?.((morning ? (stayCampus(G) === 'naval' ? 'Quarters at the Naval Academy. ' : 'Reveille at the Military College. ') : 'Academy schedule \u00b7 ') + periodLine(b) + ' \u00b7 ' + at.label, 'gold', morning ? 7000 : 5500); } catch (e) { /* */ }
  if (onCampus(G) && at && Number.isFinite(at.x) && b.place !== 'quarters') G.waypoint = { x: at.x, y: at.y ?? 0.1, z: at.z, label: at.label };
}

export function initAcademyStay(G) {
  if (!G || G._jap111) return; G._jap111 = true;
  // an old or hand-edited save: keep only the compact form
  // an old or hand-edited save: keep only the compact form (1 = Military College, 'naval' = Naval Academy)
  const s = G.career?.s; if (s && s.academyStayMode !== undefined) { const c = stayCampus(G); if (!c) delete s.academyStayMode; else if (c === 'naval') s.academyStayMode = 'naval'; else if (s.academyStayMode !== 1) s.academyStayMode = 1; }
  // JAP-112: the Naval Academy courtyard drill (navaldrill.js was never started anywhere) and the graduation fixes
  import('./navaldrill.js').then((m) => m.initNavalDrill(G)).catch((e) => console.warn('naval drill', e));
  import('./graduation_live.js').then((m) => m.initGraduationLive(G)).catch((e) => console.warn('graduation live', e));
  (G.tickers ||= []).push((dt) => { _acc += dt; if (_acc < 1) return; _acc = 0; try { guide(G); } catch (e) { if (!G._jap111w) { G._jap111w = 1; console.warn('academy stay', e); } } });
}

// ------------------------------------------------------------------ the sheet (desk, registrar, pocket)
// JAP-112: openStaySheet(G, 'naval') shows the Naval Academy; with no academy it shows the one the mode holds, else the Military College.
export async function openStaySheet(G, acad = null) {
  const ui = G.ui; if (!ui?.sheet) return;
  const A = normCampus(acad || stayCampus(G) || 'military'), naval = A === 'naval';
  const quarters = naval ? NQ_QUARTERS : QUARTERS, label = modeLabel(A);
  for (;;) {
    const on = stayOn(G, A), day = academyDay(G, undefined, A), now = periodAt(G, undefined, undefined, A), leaves = mandatoryLeaves(G), m = G.clock?.minute ?? 0;
    const pick = await ui.sheet((doc, done) => {
      const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; };
      doc.append(el('div', 'kick', CAMPUS_NAME[A].replace(/^t/, 'T') + ' \u00b7 ' + MODE_ALT), el('h2', null, label + ': ' + (on ? 'on' : 'off')));
      doc.append(el('p', 'note', standingLine(G).replace(/Military College/g, naval ? 'Naval Academy' : 'Military College') + ' While it is on, each morning wakes you at ' + quarters.label + ' at 06:30 and the day follows ' + CAMPUS_NAME[A] + ' schedule. Only a mandatory outside duty is raised, as a leave notice.'));
      const list = el('div'); list.style.cssText = 'margin:10px 0;font-size:13px';
      for (const b of day) { const r = el('div', null, (m >= b.start && m < b.end ? '\u25b8 ' : '\u00b7 ') + periodLine(b) + ' \u00b7 ' + placeOf(G, b.place, A).label); if (m >= b.start && m < b.end) r.style.fontWeight = '700'; list.append(r); }
      doc.append(list);
      if (leaves.length) { doc.append(el('div', 'note', 'Mandatory outside duties today:')); for (const l of leaves) doc.append(el('div', null, '\u25aa ' + l.t + ' \u00b7 ' + l.where)); }
      else doc.append(el('p', 'note', 'No mandatory outside duty today: the whole day stays at ' + CAMPUS_NAME[A] + '.'));
      const col = el('div'); col.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-top:12px';
      const btn = (t, k, primary) => { const b = el('button', 'btn' + (primary ? ' primary' : ''), t); b.type = 'button'; b.onclick = () => done(k); col.append(b); };
      btn(on ? 'Turn off ' + label : 'Turn on ' + label, 'toggle', true);
      if (on && !onCampus(G)) btn('Go to the Academy now', 'go');
      if (on) btn('Go to the current period: ' + placeOf(G, now.place, A).label, 'now');
      btn('Close', 'close');
      doc.append(col);
    });
    if (!pick || pick === 'close') return;
    if (pick === 'toggle') { const v = toggleStay(G, A); ui.toast?.(v ? label + ' is on. Tomorrow you wake at ' + CAMPUS_NAME[A] + ' at 06:30.' : label + ' is off.', 'gold', 5000); }
    else if (pick === 'go' || pick === 'now') {
      const at = pick === 'go' ? quarters : placeOf(G, periodAt(G, undefined, undefined, A).place, A);
      try { if (G.car?.driving) G.car.exit?.(true); await ui.fade?.(true, 400); G.teleport(at.x, at.y ?? 0.15, at.z, at.yaw ?? 0); await ui.fade?.(false, 500); } catch (e) { /* */ }
      ui.toast?.('You are at ' + at.label + '.', '', 4000); return;
    }
  }
}

// a compact block for the pocket notepad's Today page (DOM only when called): one toggle per academy (JAP-112)
export function fillPocketDay(G, dayEl, el) {
  if (!dayEl || !el) return;
  const cur = stayCampus(G);
  const dt = el('dt', null, 'Academy'), dd = el('dd');
  const css = 'font:inherit;cursor:pointer;background:none;border:1px solid rgba(138,95,22,.5);border-radius:4px;padding:1px 6px;margin:1px 4px 1px 0;color:inherit';
  for (const A of CAMPUSES) {
    const on = cur === A, label = A === 'naval' ? 'Follow Naval Academy Schedule' : MODE_LABEL + ' (Military College)';
    const b = el('button', { type: 'button', class: 'pk-academy-toggle pk-academy-' + A }, (on ? '\u2611 ' : '\u2610 ') + label);
    b.style.cssText = css;
    b.onclick = () => { const v = toggleStay(G, A); try { G.ui?.toast?.(v ? modeLabel(A) + ' is on.' : modeLabel(A) + ' is off.', 'gold', 3500); } catch (e) { /* */ } dayEl.dataset.academy = String(Date.now()); };
    dd.append(b);
  }
  if (cur) {
    const now = periodAt(G), m = G.clock?.minute ?? 0;
    dd.append(el('div', { style: { fontStyle: 'italic' } }, CAMPUS_NAME[cur].replace(/^t/, 'T') + ' day'));
    for (const x of now.list) { const c = m >= x.start && m < x.end; dd.append(el('div', { class: c ? 'pk-academy-now' : null, style: c ? { fontWeight: '700' } : (m >= x.end ? { opacity: '.55' } : null) }, (c ? '\u25b8 ' : '') + periodLine(x))); }
    for (const l of mandatoryLeaves(G)) dd.append(el('div', { style: { fontStyle: 'italic' } }, 'Leave notice (mandatory): ' + l.t));
    const more = el('button', { type: 'button' }, 'Academy schedule\u2026'); more.style.cssText = css; more.onclick = () => openStaySheet(G, cur); dd.append(more);
  }
  dayEl.append(dt, dd);
}
export const pocketKey = (G) => (stayOn(G) ? stayCampus(G) + ':' + periodAt(G).i + ':' + mandatoryLeaves(G).length : '0');
