// The Committee Information Docket, the King's Seat, and presence in the formal rooms.
//
// The docket is a pamphlet the player can open at any time while a formal room is sitting — in person (J, or the
// Docket button on the HUD) or while watching from the gallery or the television (the Docket button on the panel at
// the foot of the screen). It follows the proceedings engine live: the bill and its clauses with the clause under
// discussion marked, the amendments, the order of speakers, standing objections, the vote, and the record of what was
// said, including what the person in the King's Seat said on the record.
//
// The King's Seat is a throne set at the side of each formal room (the committee room, the High Court, the Senate, the
// House floor). Sitting in it lets whoever sits there seek the floor, speak on the record, vote, object, and — under the Crown —
// override the proceeding. What he says is entered in the docket and put before the next speakers, who answer it.
//
// Presence has two modes. A watcher may come in, stay silent and leave whenever he likes, with no consequence. A
// seated member of the body (membership is set per body and kept in the save) or someone compelled to defend a bill
// must attend: if the sitting ends without him, the docket records "Absent — Mandatory/Compelled", the business goes
// on without him, his standing suffers in proportion, and the members remark on it.
//
// The form of government decides authority. In a republic the president has no seat and no vote in committee or at the
// Court (separation of powers): he is an observer there unless summoned. Under the Crown the Sovereign may enter,
// sit, speak, vote and override any proceeding at will, whatever his membership or the schedule; the override is
// recorded in the docket and sets aside every attendance penalty.
import * as THREE from 'three';
import * as CM from './committees.js';
import { bus, rng, fmtTime, lastName } from '../util.js';
import { fit, IDEO } from './state.js';
import * as CORPUS from './corpus.js';
import { seatOccupiedBy } from '../actors/npc.js';

// a bill's cost in guilders; a bill that raises money says so
const costText = (c) => (c == null || c === '' ? null : typeof c === 'number' ? (c < 0 ? `\u0192${Math.round(-c).toLocaleString('en-US')} a year raised` : `\u0192${Math.round(c).toLocaleString('en-US')}`) : String(c));

export const BODIES = ['committee', 'court', 'senate', 'floor', 'cabinet'];
export const BODY_NAME = { committee: 'the committee', court: 'the High Court', senate: 'the Senate', floor: 'the House', cabinet: 'the cabinet', exec: 'the cabinet' };
const BODY_TITLE = { committee: 'The Committee', court: 'The High Court', senate: 'The Senate', floor: 'The House', cabinet: 'The Cabinet', exec: 'The Cabinet' };
const SIT = { court: [[10, 12], [13.5, 16.5]], committee: [[9.5, 12], [14, 16.5]], senate: [[10, 12.5], [14, 18.3]], floor: [[10, 12.5], [14, 16.6]], cabinet: [[9, 11.5], [14, 15.5]], exec: [[9, 11.5], [14, 15.5]] };
const norm = (room) => (room === 'exec' ? 'cabinet' : room);
const hour = (G) => ((((G.clock?.minute ?? G.career.s.minute ?? 0) % 1440) + 1440) % 1440) / 60;
const now = (G) => { try { return G.career.time(); } catch (e) { return fmtTime(Math.round(hour(G) * 60)); } };
const cap = (t) => String(t || '').charAt(0).toUpperCase() + String(t || '').slice(1);
const you = (G) => G.seed?.you?.name || 'the member';

export function sitting(G, room) { room = norm(room); if (G.career.s.weekend) return false; const h = hour(G); return (SIT[room] || []).some(([a, b]) => h >= a && h < b); }
function windowOf(G, room) { const h = hour(G); return (SIT[norm(room)] || []).findIndex(([a, b]) => h >= a && h < b); }

// ------------------------------------------------------------------ the form of government, and your authority
export function govForm(G) {
  const s = G.career.s, form = String(G.seed?.nation?.form || '');
  return s.office === 'sov' || /monarch|crown|king|sovereign|empire/i.test(form) ? 'monarchy' : 'republic';
}
export const isKing = (G) => govForm(G) === 'monarchy' && G.career.s.office === 'sov';
const isPresident = (G) => govForm(G) === 'republic' && ['pres', 'sov'].includes(G.career.s.office);

// ------------------------------------------------------------------ the saved record
export function D(G) {
  const s = G.career.s, d = (s.docket ||= {});
  d.member ||= {}; d.log ||= []; d.objections ||= []; d.votes ||= {}; d.overrides ||= []; d.attendance ||= []; d.compelled ||= {}; d.seen ||= {}; d.recog ||= {};
  return d;
}

// membership by office, before anything is configured
export function defaultMember(G, body) {
  const s = G.career.s; body = norm(body);
  if (body === 'committee') return s.office === 'house' || !!s.onCmte;
  if (body === 'floor') return s.office === 'house';
  if (body === 'senate') return s.office === 'senate';
  if (body === 'cabinet') return !!G.isHead;
  return false;   // the Court: nobody sits on it unless appointed
}
export function isMember(G, body) { body = norm(body); const m = D(G).member; return typeof m[body] === 'boolean' ? m[body] : defaultMember(G, body); }
export function setMembership(G, body, on) {
  body = norm(body); if (!BODIES.includes(body)) return false;
  D(G).member[body] = !!on;
  record(G, body, 'The Clerk', `${you(G)} is ${on ? 'entered as a seated member of' : 'struck from the roll of'} ${BODY_NAME[body]}.`, 'roll');
  bus.emit('docket'); syncSchedule(G); return true;
}

// compelled: summoned to defend a bill, or scheduled to appear before the body
export function compelled(G, body) {
  const s = G.career.s, d = D(G); body = norm(body);
  if (d.compelled[body] === s.day) return true;
  const rooms = body === 'cabinet' ? ['cabinet', 'exec'] : [body];
  const due = [...(s.events || []), ...(s.goals || [])].some((e) => e && rooms.includes(e.room) && (e.d == null || e.d === s.day || e.day == null || e.day === s.day) && !['done', 'missed'].includes(e.state) && !e.done && /defend|appear|testify|summon|answer for|before the/i.test(`${e.t || ''} ${e.d && typeof e.d === 'string' ? e.d : ''}`));
  if (due) return true;
  return false;
}
export function setCompelled(G, body, on) { const d = D(G); body = norm(body); if (on) d.compelled[body] = G.career.s.day; else delete d.compelled[body]; syncSchedule(G); }

// your standing in a body: what you may do there
export function presence(G, body) {
  body = norm(body);
  const king = isKing(G), member = isMember(G, body), comp = compelled(G, body), pres = isPresident(G);
  const sep = pres && !member && (body === 'committee' || body === 'court');   // separation of powers
  const sovereign = king;   // the King's Seat and the override take precedence over membership and schedule
  const vote = sovereign || (!sep && member);
  const speak = sovereign || member || comp;
  const mandatory = !sovereign && (member || comp);
  const mode = sovereign ? 'sovereign' : member ? 'member' : comp ? 'compelled' : 'watcher';
  const label = sovereign ? 'Sovereign — unrestricted authority under the Crown' : member ? 'Seated member — attendance mandatory' : comp ? 'Compelled to appear — attendance mandatory' : sep ? 'Watcher — the executive has no seat or vote here (separation of powers)' : 'Watcher — free to come, stay silent and leave';
  return { body, form: govForm(G), king, member, compelled: comp, separation: sep, sovereign, vote, speak, mandatory, mode, label };
}

// the schedule shows where you are obliged to be
export function scheduleOf(G) {
  const s = G.career.s, out = [];
  for (const body of BODIES) {
    const p = presence(G, body);
    if (p.mode === 'watcher') continue;
    const w = (SIT[body] || []).map(([a, b]) => `${fmtTime(a * 60)}–${fmtTime(b * 60)}`).join(', ');
    const absent = D(G).attendance.find((x) => x.body === body && x.day === s.day && x.status === 'absent');
    out.push({ body, mode: p.mode, text: `${BODY_TITLE[body]} sits ${w} · ${p.sovereign ? 'the Sovereign: may attend, speak, vote or override at will' : p.mode === 'member' ? 'you are a seated member — attendance mandatory' : 'you are compelled to appear — attendance mandatory'}${absent ? ' · Absent — Mandatory/Compelled' : ''}` });
  }
  return out;
}
function syncSchedule(G) {
  const s = G.career.s; if (!Array.isArray(s.goals)) return;
  s.goals = s.goals.filter((g) => !g.docket);
  for (const x of scheduleOf(G)) if (x.mode !== 'sovereign') s.goals.push({ key: 'docket:' + x.body, t: x.text, room: x.body, done: false, docket: true });
}

// ------------------------------------------------------------------ the record
function record(G, body, who, text, kind = 'said', extra = {}) {
  const d = D(G), s = G.career.s;
  const e = { day: s.day, at: now(G), body: norm(body), who, text: String(text || ''), kind, ...extra };
  d.log.push(e); if (d.log.length > 240) d.log.splice(0, d.log.length - 240);
  bus.emit('docket');
  return e;
}
export function remarks(G, body, n = 14) { const b = norm(body); return D(G).log.filter((e) => e.body === b && e.day === G.career.s.day).slice(-n); }

// ------------------------------------------------------------------ the bill before the body
function billOf(G, body) {
  const s = G.career.s; body = norm(body);
  if (body === 'committee') { const S = CM.now(G); if (S) return S.bill || { title: `oversight of ${S.c.field}`, oversight: true, clauses: [], domain: S.c.field }; if (!s.bill?.stage || s.bill.stage === 'committee') return s.bill; return (s.hopper || [])[0] || s.bill; }
  if (body === 'senate' && s.senateBill) return s.senateBill;
  return s.bill || null;
}
function billNo(G, b) { if (!b) return ''; const id = b.id ?? b.no ?? 1; return `${b.chamber === 'senate' ? 'S.' : 'H.R.'} ${id}`; }

function amendmentsOf(b) {
  const out = []; if (!b) return out;
  const detailed = new Set((b.amended || []).filter((a) => a && typeof a === 'object').map((a) => a.d ?? a.day));
  for (const a of b.amended || []) {
    if (typeof a === 'number' && detailed.has(a)) continue;   // the same amendment, entered with its text
    if (a && typeof a === 'object') out.push({ day: a.d ?? a.day ?? null, at: a.at || '', sponsor: a.by || a.sponsor || 'Filed at the clerk’s table', text: a.t || a.text || String(a.title || ''), status: a.status || 'adopted' });
    else out.push({ day: typeof a === 'number' ? a : null, at: '', sponsor: 'The clerk’s table', text: `Amendment entered on day ${a}`, status: 'adopted' });
  }
  for (const a of b.amendments || []) if (a) out.push({ day: a.d ?? null, at: a.at || '', sponsor: a.by || a.sponsor || 'A member', text: a.t || a.text || String(a), status: a.status || 'pending' });
  for (const a of D_pending(b)) out.push(a);
  return out;
}
const D_pending = (b) => (b && Array.isArray(b._docketAmend) ? b._docketAmend : []);

// ------------------------------------------------------------------ speaker order, from the proceeding running in the room
function proceedingOf(G, body) {
  const S = G.proceedings; if (!S) return null;
  if (S.watching === body || S.room === body || (body === 'cabinet' && S.room === 'exec')) return S;
  return S;
}
const PART_NAME = (G, body, part, P) => {
  if (part === 'chair') return body === 'court' ? 'The Chief Justice' : 'The Chair';
  if (part === 'chief') return body === 'court' ? 'The Chief Justice' : 'The Chief of Staff';
  if (part === 'witness') return 'The witness';
  if (part === 'clerk') return 'The Clerk';
  if (part === 'marshal') return 'The Marshal';
  if (part === 'YOU') return you(G);
  if (part === 'VOTE') return 'The roll call';
  if (part === 'KING') return you(G);
  const m = /^(j|m)(\d+)$/.exec(part);
  if (m) return m[1] === 'j' ? `Justice ${+m[2] + 1}` : `Member ${+m[2] + 1}`;
  return cap(part);
};
function speakerOrder(G, body) {
  const S = proceedingOf(G, body), d = D(G), s = G.career.s;
  const out = { floor: null, queue: [], source: 'none' };
  const rec = d.recog[body];
  if (S?.beats && (S.room === body || S.watching === body)) {
    const B = S.beats, i = Math.max(0, (S.i || 1) - 1);
    const nameOf = (k) => { const [part] = B[k] || []; if (part === 'YOU' || part === 'KING') return you(G); const sp = S.heard?.[Math.max(0, S.heard.length - ((S.i || 1) - k))] ; return sp ? sp.split(':')[0] : PART_NAME(G, body, part); };
    out.floor = rec?.state === 'recognized' ? `${you(G)} (recognized by the Chair)` : nameOf(i);
    for (let k = i + 1; k < Math.min(B.length, i + 7); k++) { const [part] = B[k]; out.queue.push(part === 'YOU' ? `${you(G)} — your five minutes` : part === 'VOTE' ? 'The roll call' : nameOf(k)); }
    out.source = 'proceeding';
  } else {
    const last = remarks(G, body, 1)[0];
    out.floor = rec?.state === 'recognized' ? `${you(G)} (recognized by the Chair)` : last ? last.who : sitting(G, body) ? 'The Chair' : 'The body is not sitting';
  }
  if (rec?.state === 'seeking') out.queue.unshift(`${you(G)} — seeking the floor`);
  return out;
}

// ------------------------------------------------------------------ the vote
function voteOf(G, body) {
  const d = D(G), s = G.career.s; body = norm(body);
  let v = d.votes[body];
  if (!v || v.day !== s.day) {
    v = d.votes[body] = { day: s.day, aye: 0, no: 0, abstain: 0, yours: null, open: true, result: null, members: null };
    // the members' votes as they stand on the bill: the count of the House, scaled to the body
    try {
      const c = G.career.house?.count?.();
      if (c && body !== 'court') {
        const total = body === 'committee' ? 15 : body === 'senate' ? 34 : (c.aye + c.no + c.und) || 181;
        const all = (c.aye + c.no + c.und) || 1, f = total / all;
        v.projected = { aye: Math.round(c.aye * f), no: Math.round(c.no * f), undecided: Math.round(c.und * f) };
      }
    } catch (e) { /* no count */ }
    if (body === 'committee' && s.cmteReport && s.cmteReport.day === s.day) { v.aye = s.cmteReport.aye; v.no = s.cmteReport.no; v.open = false; v.result = s.cmteReport.ok ? 'Reported favourably' : 'Held in committee'; }
  }
  return v;
}

// ------------------------------------------------------------------ the snapshot the pamphlet shows
export function snapshot(G, body = null) {
  body = norm(body || currentBody(G) || 'committee');
  const s = G.career.s, d = D(G), b = billOf(G, body), SIT = body === 'committee' ? CM.now(G) : null;
  const clauses = (b?.clauses || []).map((t, i) => ({ n: i + 1, text: cap(t) }));
  // the clause under discussion: the last one named in the record, else the first
  let active = 0;
  const words = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
  const said = [...remarks(G, body, 8).map((e) => e.text), ...((proceedingOf(G, body)?.heard) || []).slice(-6)].reverse();
  for (const text of said) { const e = { text }; const m = /\b(first|second|third|fourth|fifth|sixth) (clause|section)|\b(clause|section) (\d)/i.exec(e.text); if (m) { active = m[1] ? words.indexOf(m[1].toLowerCase()) : (+m[4] - 1); break; } }
  if (SIT?.i != null && !active) active = 0;
  const v = voteOf(G, body), p = presence(G, body);
  const att = d.attendance.filter((x) => x.body === body).slice(-4);
  return {
    body, title: BODY_TITLE[body], sitting: sitting(G, body), day: s.day, at: now(G),
    bill: b ? { title: b.title, no: (() => { try { return CORPUS.codeOf(G.career, b) || billNo(G, b); } catch (e) { return billNo(G, b); } })(), lineage: (() => { try { return CORPUS.lineageLines(G.career, b); } catch (e) { return []; } })(), preamble: b.preamble || '', sponsor: b.sponsor || (b.oversight ? '—' : 'its sponsor'), party: b.party || '', summary: b.why || (b.oversight ? `An oversight hearing on ${b.domain}.` : `A bill on ${b.domain || 'the matter before the body'}${costText(b.cost) ? `, cost ${costText(b.cost)}` : ''}.`), stage: b.stage || (body === 'committee' ? 'committee' : ''), cost: b.cost ?? null, oversight: !!b.oversight } : null,
    committee: SIT ? `The Committee on ${SIT.c.t}` : null,
    clauses: clauses.map((c) => ({ ...c, active: c.n - 1 === active })),
    amendments: amendmentsOf(b),
    speakers: speakerOrder(G, body),
    objections: d.objections.filter((o) => o.body === body && o.day === s.day),
    vote: { aye: v.aye, no: v.no, abstain: v.abstain, yours: v.yours, open: v.open, result: v.result, projected: v.projected || null, override: v.override || null },
    remarks: remarks(G, body, 16),
    presence: p, seated: seatedWhere(G), recognized: d.recog[body]?.state || null,
    attendance: att, schedule: scheduleOf(G), stances: (() => { try { return stances(G, body); } catch (e) { return []; } })(), tally: (() => { try { return tallyMembers(G, body); } catch (e) { return null; } })(),
    overrides: d.overrides.filter((o) => o.body === body).slice(-3),
  };
}

// ------------------------------------------------------------------ where you are
export function currentBody(G) {
  const S = G.proceedings;
  if (S?.watching && BODIES.includes(norm(S.watching))) return norm(S.watching);
  const k = norm(G.room?.key || S?.room || '');
  if (BODIES.includes(k)) return k;
  if (typeof document !== 'undefined' && document.getElementById?.('watch') && (document.body.classList.contains('onair'))) return 'committee';
  return null;
}
export function seatedWhere(G) {
  const st = G.player?.state === 'seat' ? G.player.seat : null;
  if (!st) return null;
  if (st.kind === 'king') return { kind: 'king', body: norm(st.room) };
  if (st.kind === 'memberSeat') return { kind: 'member', body: norm(st.room) };
  return null;
}
const inBody = (G, body) => { const S = G.proceedings; return S?.watching === body || norm(S?.room) === body || norm(G.room?.key) === body || seatedWhere(G)?.body === body; };

// ------------------------------------------------------------------ attendance: watched through each sitting
function attendTick(G) {
  const s = G.career.s, d = D(G);
  for (const body of BODIES) {
    const key = body, w = windowOf(G, body), id = `${s.day}:${w}`;
    const seen = d.seen[key];
    if (w >= 0) {
      if (!seen || seen.id !== id) { if (seen && !seen.closed) closeSitting(G, body, seen); d.seen[key] = { id, present: false, closed: false }; }
      if (inBody(G, body)) d.seen[key].present = true;
    } else if (seen && !seen.closed) closeSitting(G, body, seen);
  }
}
function closeSitting(G, body, seen) {
  seen.closed = true;
  const s = G.career.s, d = D(G), p = presence(G, body);
  if (seen.present) { d.attendance.push({ body, day: s.day, id: seen.id, status: 'present', mode: p.mode }); return { status: 'present' }; }
  if (!p.mandatory) { d.attendance.push({ body, day: s.day, id: seen.id, status: 'not required', mode: p.mode }); return { status: 'not required' }; }   // a watcher, or the Sovereign
  // absent when attendance was mandatory: recorded, the business goes on without you, and it costs you
  const kind = p.member ? 'Mandatory' : 'Compelled';
  d.attendance.push({ body, day: s.day, id: seen.id, status: 'absent', mode: p.mode, label: `Absent — ${kind}` });
  record(G, body, 'The Clerk', `${you(G)}: Absent — ${kind}. ${BODY_TITLE[body]} proceeded without ${p.member ? 'its member' : 'the witness'}.`, 'absent');
  const hit = p.member ? -1.5 : -2.2;
  try { G.career.nudge('standing', hit, 0, 100); } catch (e) { }
  if (Number.isFinite(s.influence)) s.influence = Math.max(0, s.influence - (p.member ? 0.5 : 1));
  if (!p.member && p.compelled && s.bill) {   // a bill left undefended loses ground
    try { G.career.house?.seats?.forEach((st, j) => G.career.house.push(j, -0.015)); bus.emit('whip'); } catch (e) { }
    s.bill.undefended = (s.bill.undefended || 0) + 1;
  }
  const line = p.member ? `I see ${you(G)}'s chair is empty again. A member who does not attend cannot complain of what we decide.` : `The one who was to answer for the ${s.bill?.title || 'bill'} is not here. The record will show it went undefended.`;
  record(G, body, body === 'court' ? 'A Justice' : 'A member', line, 'remark');
  bus.emit('bark', { name: body === 'court' ? 'A Justice' : 'A member', text: line, why: 'work' });
  try { G.career.note(`Absent from ${BODY_NAME[body]} — ${kind}. Standing ${hit}.`); } catch (e) { }
  syncSchedule(G);
  return { status: 'absent', label: `Absent — ${kind}`, hit };
}
// for tests and the end of a sitting: close the body's current sitting now
export function conclude(G, body) { body = norm(body); const seen = D(G).seen[body]; if (!seen || seen.closed) return null; if (inBody(G, body)) seen.present = true; return closeSitting(G, body, seen); }
export function openSitting(G, body) { body = norm(body); const s = G.career.s, w = Math.max(0, windowOf(G, body)); D(G).seen[body] = { id: `${s.day}:${w}`, present: inBody(G, body), closed: false }; }

// ------------------------------------------------------------------ acting from the seat or the docket
function chairName(G, body) { return body === 'court' ? 'The Chief Justice' : 'The Chair'; }
function chairSay(G, body, text) { record(G, body, chairName(G, body), text, 'chair'); bus.emit('bark', { name: chairName(G, body), text, why: 'work' }); }

export function seekFloor(G, body = null) {
  body = norm(body || currentBody(G) || 'committee');
  const d = D(G), p = presence(G, body), seat = seatedWhere(G);
  record(G, body, you(G), `${seat?.kind === 'king' ? 'From the King\u2019s Seat, ' : ''}${you(G)} seeks recognition.`.replace('\\u2019', '\u2019'), 'seek');
  if (p.sovereign) {
    d.recog[body] = { state: 'recognized', day: G.career.s.day };
    chairSay(G, body, `The Chair recognizes the Sovereign, ${you(G)}. ${BODY_TITLE[body]} will hear ${G.address || 'Your Majesty'}.`);
    return { ok: true, recognized: true };
  }
  if (p.speak) {
    d.recog[body] = { state: 'recognized', day: G.career.s.day };
    const as = p.member ? `the ${body === 'senate' ? 'Senator' : 'Member'} ${you(G)}` : `${you(G)}, who appears to answer for the bill`;
    chairSay(G, body, `The Chair recognizes ${as}.`);
    return { ok: true, recognized: true };
  }
  d.recog[body] = { state: 'denied', day: G.career.s.day };
  chairSay(G, body, p.separation ? `The Chair notes the ${G.headTitle || 'President'} in the room. Under the separation of powers the executive has no seat in ${BODY_NAME[body]}; ${G.address || 'sir'} may observe, but the floor is not ${G.address === 'Mr. President' ? 'his' : 'theirs'} to take.` : `The Chair notes the request. ${you(G)} attends as an observer and is not recognized; the floor belongs to the members.`);
  return { ok: false, recognized: false };
}

// The person in the King's Seat speaks on the record. Recorded in the docket and put before the next speakers.
export function speakOnRecord(G, text, body = null) {
  body = norm(body || currentBody(G) || 'committee');
  text = String(text || '').trim(); if (!text) return null;
  const d = D(G), p = presence(G, body), seat = seatedWhere(G);
  const rec = d.recog[body];
  if (rec?.state !== 'recognized' && !p.sovereign) {
    const r = seekFloor(G, body); if (!r.recognized) { record(G, body, you(G), `(from ${seat?.kind === 'king' ? 'the King\u2019s Seat' : 'the floor'}, not recognized) ${text}`.replace('\\u2019', '\u2019'), 'aside'); return { ok: false, recorded: false }; }
  }
  if (p.sovereign && rec?.state !== 'recognized') d.recog[body] = { state: 'recognized', day: G.career.s.day };
  const where = seat?.kind === 'king' ? 'from the King’s Seat' : seat?.kind === 'member' ? 'from his member’s chair' : 'on the record';
  const e = record(G, body, you(G), text, 'king', { where, onRecord: true });
  bus.emit('bark', { name: you(G), text, why: 'you' });
  d.recog[body] = { state: 'spoke', day: G.career.s.day };
  (d.pendingReply ||= {})[body] = { text, day: G.career.s.day, answered: 0 };
  // the proceeding itself hears it: entered among what has just been said, so the model's speakers answer it
  const S = G.proceedings; if (S?.heard) { S.heard.push(`${you(G)} (${where === 'on the record' ? 'on the record' : where + ', on the record'}): ${text}`); if (S.heard.length > 8) S.heard.shift(); }
  try { G.career.note(`On the record in ${BODY_NAME[body]} ${where}: “${text.slice(0, 140)}”`); } catch (er) { }
  bus.emit('docket:spoke', { body, text });
  try { persuade(G, body, text, you(G), { byYou: true }); } catch (e) { }
  return { ok: true, recorded: true, entry: e };
}

// the next speaker answers what the person in the King's Seat said: a reply beat put in front of the proceeding's next line
export function replyBeat(G, body) {
  body = norm(body); const d = D(G), pr = d.pendingReply?.[body];
  if (!pr || pr.day !== G.career.s.day || pr.answered >= 2) return null;
  pr.answered++;
  const t = pr.text.length > 110 ? pr.text.slice(0, 107) + '…' : pr.text;
  const r = rng(`reply:${G.career.s.day}:${pr.answered}:${t.length}`);
  const lines = pr.answered === 1 ? [
    `Chair, on what ${you(G)} has just put on the record — “${t}” — I would answer directly: the committee has heard it, and it goes to the heart of the clause before us.`,
    `Before I go on, Chair, ${you(G)} said from the King’s Seat: “${t}”. I take the point, and I will address it.`,
  ] : [
    `And to return to ${you(G)}’s remark, “${t}”: that is a matter for the vote, and the count will show where the members stand.`,
  ];
  return [pr.answered === 1 ? 'm0' : 'chair', lines[Math.floor(r() * lines.length)]];
}
export function contextFor(G, body) {
  body = norm(body); const mine = D(G).log.filter((e) => e.body === body && e.day === G.career.s.day && e.kind === 'king').slice(-2);
  return mine.length ? `\n${you(G)} has spoken on the record ${mine[mine.length - 1].where || ''}: ${mine.map((e) => '“' + e.text + '”').join(' ')}\nRespond directly to what ${you(G)} said, as well as to your own part.` : '';
}

export function castVote(G, choice, body = null) {
  body = norm(body || currentBody(G) || 'committee');
  const p = presence(G, body), v = voteOf(G, body);
  choice = /^a|y/i.test(choice) ? 'aye' : /^n/i.test(choice) ? 'no' : 'abstain';
  if (!p.vote) {
    record(G, body, 'The Clerk', `${you(G)} offered a vote of ${choice}, which is not counted: ${p.separation ? 'the executive has no vote in ' + BODY_NAME[body] + ' under the separation of powers' : 'only a seated member votes here'}.`, 'note');
    return { ok: false, reason: p.separation ? 'separation' : 'not a member' };
  }
  if (v.yours) { if (v.yours === 'aye') v.aye--; else if (v.yours === 'no') v.no--; else v.abstain--; }
  v.yours = choice; if (choice === 'aye') v.aye++; else if (choice === 'no') v.no++; else v.abstain++;
  record(G, body, 'The Clerk', `${you(G)}${p.sovereign && !p.member ? ', the Sovereign,' : ''} votes ${choice}. The ayes are ${v.aye}, the noes ${v.no}, abstentions ${v.abstain}.`, 'vote');
  bus.emit('sfx', 'gavel');
  return { ok: true, vote: { aye: v.aye, no: v.no, abstain: v.abstain, yours: choice } };
}

export function object(G, text = '', body = null) {
  body = norm(body || currentBody(G) || 'committee');
  const d = D(G), p = presence(G, body);
  const o = { body, day: G.career.s.day, at: now(G), by: you(G), text: String(text || 'Objection to the proceeding as it stands.'), status: p.sovereign ? 'sustained by the Crown' : p.member || p.compelled ? 'standing — pending the Chair’s ruling' : 'noted — an observer’s objection is entered but not ruled on' };
  d.objections.push(o);
  record(G, body, you(G), `Objection: ${o.text} (${o.status})`, 'objection');
  chairSay(G, body, p.sovereign ? 'The objection of the Sovereign is sustained.' : p.member || p.compelled ? 'The objection is noted and stands until the Chair rules.' : 'Noted for the record.');
  return o;
}
// the body's own roll call (the committee vote) goes into the tally
export function rollCall(G, body, { aye, no, me, ok }) {
  const v = voteOf(G, body);
  v.aye = aye; v.no = no;
  try { v.members = tallyMembers(G, norm(body)).members; } catch (e) { } v.open = false; v.result = ok ? 'Reported favourably' : 'Held in committee';
  if (me) v.yours = me === 'present' ? 'abstain' : me;
  record(G, body, 'The Clerk', `On the roll call the ayes are ${aye}, the noes ${no}.${v.yours ? ` ${you(G)} voted ${v.yours}.` : ''}`, 'vote');
}
// members' objections raised in the proceeding are picked up from what is said
function hearObjection(G, body, who, text) {
  if (!/\bobject(ion)?\b|point of order/i.test(text) || /without objection/i.test(text)) return;
  const d = D(G); if (d.objections.some((o) => o.body === body && o.text === text)) return;
  d.objections.push({ body, day: G.career.s.day, at: now(G), by: who, text, status: 'standing' });
}

export function override(G, how = 'carry', body = null) {
  body = norm(body || currentBody(G) || 'committee');
  if (!isKing(G)) { record(G, body, 'The Clerk', `${you(G)} has no power to override ${BODY_NAME[body]}: under the Republic the powers are separate.`, 'note'); return { ok: false, reason: 'republic' }; }
  const d = D(G), s = G.career.s, v = voteOf(G, body), b = billOf(G, body);
  const result = how === 'halt' ? 'The proceeding is halted by the Crown' : how === 'reject' ? 'The measure is rejected by the Crown' : 'The measure is carried by the Crown';
  v.override = result; v.open = false; v.result = result;
  const o = { body, day: s.day, at: now(G), how, result, bill: b?.title || null };
  d.overrides.push(o);
  record(G, body, `${you(G)}, the Sovereign`, `By sovereign authority, the proceeding of ${BODY_NAME[body]} is overridden: ${result.toLowerCase()}${b?.title ? ` (${b.title})` : ''}.`, 'override');
  chairSay(G, body, `The Chair yields to the Sovereign. ${result}.`);
  // an override sets aside any attendance penalty recorded today in this body
  for (const a of d.attendance) if (a.body === body && a.day === s.day && a.status === 'absent' && !a.waived) { a.waived = true; a.label += ' (set aside by the Crown)'; try { G.career.nudge('standing', 1.5, 0, 100); } catch (e) { } }
  bus.emit('sfx', 'gavel'); syncSchedule(G);
  return { ok: true, result };
}

// ------------------------------------------------------------------ the pamphlet on screen
let panel = null, timer = 0, shownBody = null;
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const CSS = `#docket{position:fixed;top:64px;right:14px;width:min(440px,94vw);max-height:calc(100vh - 150px);overflow:auto;z-index:34;background:linear-gradient(180deg,#f6efdc,#ece1c6);color:#241a10;border:1px solid #8a6a2c;border-radius:6px;box-shadow:0 10px 34px rgba(0,0,0,.55),inset 0 0 0 4px #f6efdc,inset 0 0 0 5px rgba(138,106,44,.55);padding:16px 18px 14px;font:14px/1.42 Georgia,'Times New Roman',serif}
#docket h2{margin:0;font-size:19px;letter-spacing:.04em;text-align:center}#docket .sub{text-align:center;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#7a5a1e;margin:2px 0 8px}
#docket h3{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#7a1c24;border-bottom:1px solid rgba(138,106,44,.45);margin:12px 0 5px;padding-bottom:2px}
#docket ol.cl{margin:4px 0 0 20px;padding:0}#docket ol.cl li{margin:2px 0;padding:1px 4px}#docket ol.cl li.on{background:#f1d98a;border-left:3px solid #9a1c24;font-weight:600}
#docket .k{color:#5a4520;font-size:12.5px}#docket .rec{border-left:3px solid #c9a45c;padding-left:7px;margin:3px 0}#docket .rec.king{border-color:#9a1c24;background:rgba(154,28,36,.07)}#docket .rec.absent{border-color:#9a1c24;color:#7a1c24;font-weight:600}
#docket .rec b{color:#5a2a12}#docket .tally{display:flex;gap:8px;margin-top:4px}#docket .tally span{flex:1;text-align:center;border:1px solid #8a6a2c;border-radius:4px;padding:4px 2px;background:#fff8e6}#docket .tally b{display:block;font-size:18px}
#docket .acts{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}#docket button{font:600 12px system-ui;color:#f6efdc;background:#5a1c22;border:1px solid #c9a45c;border-radius:5px;padding:5px 9px;cursor:pointer}#docket button.gold{background:#7a5a1e}#docket button:disabled{opacity:.45;cursor:default}
#docket input[type=text]{flex:1;min-width:150px;font:13px Georgia,serif;padding:5px 7px;border:1px solid #8a6a2c;border-radius:4px;background:#fffdf6;color:#241a10}
#docket .x{position:absolute;top:6px;right:10px;background:none;border:none;color:#5a1c22;font-size:18px;padding:0 4px}
#docket .mode{font-size:12.5px;padding:4px 7px;border-radius:4px;background:rgba(138,106,44,.14);margin-top:4px}
#docket .mrow{display:grid;grid-template-columns:1fr 84px 118px;gap:6px;align-items:center;font-size:12.5px;margin:2px 0}#docket .sb{position:relative;height:6px;background:linear-gradient(90deg,#9a3a3a,#d8c9a0,#2f6b3a);border-radius:3px}#docket .sb i{position:absolute;top:-3px;width:4px;height:12px;background:#1c140d;border-radius:2px;margin-left:-2px}#docket .sl.aye{color:#245a2e}#docket .sl.no{color:#8a1c24}#docket .sl.abstain{color:#6a5a30}
#docketBtn{position:fixed;right:14px;bottom:86px;z-index:19;font:600 12px system-ui;color:#f1e7cf;background:rgba(60,28,26,.86);border:1px solid #e8cf96;border-radius:6px;padding:6px 10px;cursor:pointer}
#dkPtr{position:fixed;z-index:60;width:22px;height:22px;pointer-events:none;filter:drop-shadow(0 1px 2px #000)}`;

function render(G) {
  if (!panel) return;
  const snap = snapshot(G, shownBody || currentBody(G));
  const p = snap.presence, b = snap.bill, seat = snap.seated;
  const top = panel.scrollTop;
  const am = snap.amendments.length ? snap.amendments.map((a) => `<div class="rec"><b>${esc(a.sponsor)}</b>${a.day != null ? ` <span class="k">· day ${esc(a.day)}${a.at ? ' ' + esc(a.at) : ''}</span>` : ''} — ${esc(a.text)} <i class="k">[${esc(a.status)}]</i></div>`).join('') : '<div class="k">No amendments offered.</div>';
  const ob = snap.objections.length ? snap.objections.map((o) => `<div class="rec"><b>${esc(o.by)}</b> <span class="k">· ${esc(o.at)}</span> — ${esc(o.text)} <i class="k">[${esc(o.status)}]</i></div>`).join('') : '<div class="k">No standing objections.</div>';
  const rm = snap.remarks.length ? snap.remarks.map((e) => `<div class="rec ${e.kind === 'king' ? 'king' : e.kind === 'absent' ? 'absent' : ''}"><span class="k">${esc(e.at)}</span> <b>${esc(e.who)}</b>${e.where ? ` <span class="k">(${esc(e.where)})</span>` : ''}: ${esc(e.text)}</div>`).join('') : '<div class="k">Nothing said yet.</div>';
  const sp = snap.speakers;
  const v = snap.vote;
  const acts = [];
  const canAct = !!seat || p.sovereign || p.member;
  acts.push(`<button data-a="seek">Seek the floor</button>`);
  acts.push(`<input type="text" id="dkSay" maxlength="300" placeholder="Speak on the record…">`, `<button data-a="say">Enter on the record</button>`);
  acts.push(`<button data-a="aye" ${p.vote ? '' : 'disabled title="No vote here"'}>Aye</button><button data-a="no" ${p.vote ? '' : 'disabled title="No vote here"'}>Nay</button><button data-a="abstain" ${p.vote ? '' : 'disabled title="No vote here"'}>Abstain</button>`);
  acts.push(`<button data-a="object">Raise an objection</button>`);
  if (p.king) acts.push(`<button class="gold" data-a="ovr">Override (the Crown)</button>`);
  for (const bd of BODIES) acts.push(`<button class="gold" data-m="${bd}" title="Configure your membership of ${BODY_NAME[bd]}">${isMember(G, bd) ? '☑' : '☐'} ${esc(BODY_TITLE[bd].replace('The ', ''))}</button>`);
  if (seat) acts.push(`<button data-a="stand">Stand up</button>`);
  panel.innerHTML = `<button class="x" data-a="close" title="Close (J)">×</button>
    <div class="sub">Information Docket · ${esc(snap.committee || snap.title)} · ${snap.sitting ? 'in session' : 'not sitting'} · ${esc(snap.at)}</div>
    <h2>${b ? esc(b.title) : 'The business of the day'}</h2>
    <div class="mode">${esc(p.label)}${seat ? ` · seated in ${seat.kind === 'king' ? 'the King’s Seat' : 'your member’s chair'}` : ''}${snap.recognized === 'recognized' ? ' · you have the floor' : ''}</div>
    <h3>The bill</h3>
    ${b && b.lineage && b.lineage.length ? `<div class='lineage'><b>Relation to earlier law:</b> ${b.lineage.map(esc).join(' · ')}</div>` : ''}
    ${b ? `<div><b>${esc(b.no)}</b> · Sponsor: ${esc(b.sponsor)}${b.stage ? ` · Stage: ${esc(b.stage)}` : ''}</div><div class="k">${esc(b.summary)}</div>` : '<div class="k">No bill before the body.</div>'}
    ${snap.clauses.length ? `<ol class="cl">${snap.clauses.map((c) => `<li class="${c.active ? 'on' : ''}">${esc(c.text)}${c.active ? ' <span class="k">◀ under discussion</span>' : ''}</li>`).join('')}</ol>` : ''}
    <h3>Amendments</h3>${am}
    <h3>Order of speakers</h3><div><b>The floor:</b> ${esc(sp.floor || '—')}</div>${sp.queue.length ? `<div class="k">To follow: ${sp.queue.map(esc).join(' · ')}</div>` : ''}
    <h3>Standing objections</h3>${ob}
    <h3>The members and their stances</h3>${(snap.stances || []).length ? `<div class="rost">${snap.stances.map((m) => `<div class="mrow"><span>${esc(m.name)}${m.party ? ` <span class="k">(${esc(m.party)}${m.state ? ', ' + esc(m.state) : ''})</span>` : ''}${m.quiet ? ' <span class="k">· listening</span>' : ''}</span><span class="sb ${m.vote}"><i style="left:${((m.score + 1) / 2 * 100).toFixed(0)}%"></i></span><span class="sl ${m.vote}">${esc(m.label)} <span class="k">${m.score > 0 ? '+' : ''}${m.score.toFixed(2)}</span></span></div>`).join('')}</div><div class="k">If the vote were called now: ${snap.tally.aye} aye, ${snap.tally.no} no, ${snap.tally.abstain} undecided/abstain — each member's own vote.</div>` : '<div class="k">No members seated yet.</div>'}
    <h3>The vote</h3><div class="tally"><span>Ayes<b>${v.aye}</b></span><span>Nays<b>${v.no}</b></span><span>Abstentions<b>${v.abstain}</b></span></div>
    <div class="k">${v.yours ? `Your vote: ${esc(v.yours)}. ` : ''}${v.result ? esc(v.result) + '. ' : ''}${v.projected && v.open ? `Projected count of the House: ${v.projected.aye} aye, ${v.projected.no} no, ${v.projected.undecided} undecided.` : ''}</div>
    ${snap.attendance.length ? `<h3>Attendance</h3>${snap.attendance.map((a) => `<div class="rec ${a.status === 'absent' ? 'absent' : ''}">Day ${a.day}: ${esc(a.label || cap(a.status))}</div>`).join('')}` : ''}
    ${snap.schedule.length ? `<h3>Your schedule</h3>${snap.schedule.map((x) => `<div class="k">${esc(x.text)}</div>`).join('')}` : ''}
    <h3>On the record</h3>${rm}
    <h3>From your seat</h3><div class="acts">${acts.join('')}</div>`;
  panel.scrollTop = top;
  panel.querySelectorAll('button').forEach((btn) => { btn.onclick = () => onBtn(G, btn); });
  const inp = panel.querySelector('#dkSay'); if (inp) inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') onBtn(G, panel.querySelector('[data-a=say]')); if (e.key === 'Escape') closeDocket(G); };
}

function onBtn(G, btn) {
  const a = btn.dataset.a, body = shownBody || currentBody(G) || 'committee';
  if (btn.dataset.m) { setMembership(G, btn.dataset.m, !isMember(G, btn.dataset.m)); render(G); return; }
  if (a === 'close') return closeDocket(G);
  if (a === 'seek') seekFloor(G, body);
  if (a === 'say') { const inp = panel.querySelector('#dkSay'); const t = inp?.value || ''; if (t.trim()) { speakOnRecord(G, t, body); inp.value = ''; } }
  if (a === 'aye' || a === 'no' || a === 'abstain') castVote(G, a, body);
  if (a === 'object') { const inp = panel.querySelector('#dkSay'); object(G, inp?.value || '', body); if (inp) inp.value = ''; }
  if (a === 'ovr') override(G, 'carry', body);
  if (a === 'stand') standUp(G);
  render(G);
}

export function docketOpen() { return !!panel; }
export function openDocket(G, body = null) {
  if (typeof document === 'undefined') return;
  if (!document.getElementById('docketCss')) { const st = document.createElement('style'); st.id = 'docketCss'; st.textContent = CSS; document.head.append(st); }
  shownBody = body ? norm(body) : null;
  if (!panel) { panel = document.createElement('div'); panel.id = 'docket'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Information Docket'); document.body.append(panel); }
  render(G);
  clearInterval(timer); timer = setInterval(() => { if (!panel) return; render(G); }, 700);
  // the pointer is free for the pamphlet's buttons
  try { if (G.input?.locked) { G._noMenuOnUnlock = true; G.input.releaseLock(); setTimeout(() => { G._noMenuOnUnlock = false; }, 400); } } catch (e) { }
}
export function closeDocket(G) { clearInterval(timer); panel?.remove(); panel = null; shownBody = null; }
export function toggleDocket(G, body = null) { if (panel) closeDocket(G); else openDocket(G, body); }

// a Docket button on the panel at the foot of the screen while watching a sitting or the television
function watchButton(G) {
  if (typeof document === 'undefined') return;
  const box = document.getElementById('watch'), a = box?.querySelector('.a');
  if (!a || a.querySelector('[data-docket]')) return;
  const btn = document.createElement('button'); btn.type = 'button'; btn.dataset.docket = '1'; btn.textContent = 'Docket (J)';
  btn.onclick = () => toggleDocket(G, G.proceedings?.watching || null);
  a.append(btn);
}
// the HUD button while you are in a formal room
function hudButton(G) {
  if (typeof document === 'undefined') return;
  let btn = document.getElementById('docketBtn');
  const body = currentBody(G), show = !!body && !document.getElementById('watch');
  if (show && !btn) { btn = document.createElement('button'); btn.id = 'docketBtn'; btn.type = 'button'; btn.textContent = 'Docket (J)'; btn.onclick = () => toggleDocket(G); document.body.append(btn); }
  if (!show && btn) btn.remove();
}

// ------------------------------------------------------------------ the seats: the King's Seat, and a member's chair
const SPOTS = {
  committee: { king: [14.4, -15.2, Math.PI / 2], member: [14.2, -11.9, Math.PI / 2] },
  court: { king: [-35.5, -47.5, Math.PI / 2], member: [-35.5, -42.5, Math.PI / 2] },
  senate: { king: [-2.5, -35, Math.PI], member: [20.5, -35, Math.PI] },
  floor: { king: [-20.5, 29.5, 0], member: [24.5, 29.5, 0] },
};
function placard(text) {
  try {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
    if (!x || !x.fillRect) return null;
    x.fillStyle = '#2a1a0c'; x.fillRect(0, 0, 512, 128); x.strokeStyle = '#d4af55'; x.lineWidth = 8; x.strokeRect(6, 6, 500, 116);
    x.fillStyle = '#f0d79a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 54px Georgia, serif'; x.fillText(text, 256, 66);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  } catch (e) { return null; }
}
function throne(G, body, [x, z, yaw], gy) {
  const g = new THREE.Group(); g.name = 'kingsSeat:' + body;
  const walnut = new THREE.MeshStandardMaterial({ color: 0x3b2414, roughness: 0.45, metalness: 0.05 });
  const crimson = new THREE.MeshStandardMaterial({ color: 0x7a1220, roughness: 0.85 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd4af55, roughness: 0.3, metalness: 0.85 });
  const add = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  // the dais, two low steps
  add(new THREE.BoxGeometry(2.0, 0.12, 2.2), walnut, 0, 0.06, -0.1);
  add(new THREE.BoxGeometry(1.6, 0.12, 1.7), walnut, 0, 0.18, -0.15);
  add(new THREE.BoxGeometry(1.62, 0.02, 1.72), crimson, 0, 0.245, -0.15);
  // the chair: seat, tall carved back, arms, gold finials and a crown rail
  add(new THREE.BoxGeometry(0.86, 0.16, 0.8), walnut, 0, 0.5, -0.2);
  add(new THREE.BoxGeometry(0.76, 0.1, 0.7), crimson, 0, 0.62, -0.2);
  add(new THREE.BoxGeometry(0.9, 1.7, 0.12), walnut, 0, 1.35, -0.58);
  add(new THREE.BoxGeometry(0.7, 1.3, 0.05), crimson, 0, 1.3, -0.5);
  add(new THREE.BoxGeometry(1.0, 0.12, 0.16), gold, 0, 2.24, -0.58);
  for (const sx of [-0.42, 0.42]) { add(new THREE.BoxGeometry(0.1, 0.1, 0.7), walnut, sx, 0.86, -0.2); add(new THREE.BoxGeometry(0.1, 0.36, 0.1), walnut, sx, 0.7, 0.12); add(new THREE.SphereGeometry(0.07, 10, 8), gold, sx, 2.36, -0.58); }
  add(new THREE.SphereGeometry(0.09, 12, 8), gold, 0, 2.42, -0.58);
  for (const sx of [-0.34, 0.34]) for (const sz of [-0.5, 0.12]) add(new THREE.BoxGeometry(0.09, 0.26, 0.09), walnut, sx, 0.37, sz);
  // a small desk in front with the placard
  add(new THREE.BoxGeometry(1.1, 0.06, 0.42), walnut, 0, 0.98, 0.72);
  for (const sx of [-0.48, 0.48]) add(new THREE.BoxGeometry(0.06, 0.74, 0.36), walnut, sx, 0.6, 0.72);
  const tex = placard("The King's Seat");
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.175), new THREE.MeshStandardMaterial(tex ? { map: tex, roughness: 0.4, metalness: 0.3 } : { color: 0x2a1a0c }));
  pl.position.set(0, 1.1, 0.935); g.add(pl);
  const pl2 = pl.clone(); pl2.rotation.x = -0.5; pl2.position.set(0, 1.02, 0.72); g.add(pl2);
  g.position.set(x, gy, z); g.rotation.y = yaw;
  G.scene?.add(g);
  return g;
}
function memberChair(G, body, [x, z, yaw], gy) {
  const g = new THREE.Group(); g.name = 'memberChair:' + body;
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a2f1a, roughness: 0.6 }), lea = new THREE.MeshStandardMaterial({ color: 0x2d3a2a, roughness: 0.8 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.52), lea); seat.position.set(0, 0.45, 0); g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.6, 0.06), wood); back.position.set(0, 0.78, -0.25); g.add(back);
  for (const sx of [-0.24, 0.24]) for (const sz of [-0.22, 0.22]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.05), wood); l.position.set(sx, 0.21, sz); g.add(l); }
  g.position.set(x, gy, z); g.rotation.y = yaw; G.scene?.add(g); return g;
}
export function buildSeats(G) {
  if (G._docketSeats || !G.scene) return G._docketSeats;
  const out = (G._docketSeats = { king: {}, member: {} });
  for (const [body, S] of Object.entries(SPOTS)) {
    const rm = G.B?.rooms?.find((r) => r.key === body); let y0 = rm?.y0 ?? 3;
    // the House floor's King's Seat and member's chair stand on the side galleries (at the upper level), not down in the pit
    if (body === 'floor') { try { const q = G.phys?.groundAt?.(S.king[0], S.king[1], 4.2, 0); if (q > -1e8 && q > y0 + 1.5) y0 = q; } catch (e) { } }
    for (const kind of ['king', 'member']) {
      const [x, z, yaw] = S[kind];
      let gy = y0; try { const q = G.phys?.groundAt?.(x, z, y0 + 1.2, 0); if (q > -1e8 && Math.abs(q - y0) < 1.5) gy = q; } catch (e) { }
      const top = kind === 'king' ? gy + 0.24 : gy;
      const seat = { x, y: top + 0.46 + (kind === 'king' ? 0.12 : 0), z, yaw, room: body, kind: kind === 'king' ? 'king' : 'memberSeat', id: `${kind}:${body}`, taken: null, foot: top };
      (G.extraSeats ||= []).push(seat); out[kind][body] = seat;
      try { if (kind === 'king') throne(G, body, [x, z, yaw], gy); else memberChair(G, body, [x, z, yaw], gy); } catch (e) { console.warn('seat mesh', e); }
      try { const fx = Math.sin(yaw), fz = Math.cos(yaw); if (kind === 'king') G.phys?.addBox?.(x - 0.5, gy, z - 0.5, x + 0.5, gy + 1.2, z + 0.5, 'chair'); void fx; void fz; } catch (e) { }
    }
  }
  return out;
}

// the King's Seat or member's chair you are standing beside, if any
export function nearestFormalSeat(G, reach = 1.7) {
  const p = G.player; if (!p?.body) return null; const pp = p.body.pos; let best = null, bd = reach;
  for (const st of G.extraSeats || []) {
    if (st.kind !== 'king' && st.kind !== 'memberSeat') continue;
    const fy = st.foot ?? st.y - 0.46; if (Math.abs(pp.y - fy) > 1.3) continue;
    const d = Math.hypot(st.x - pp.x, st.z - pp.z); if (d < bd) { bd = d; best = st; }
  }
  return best;
}
// sitting down and standing up
export function onSit(G, seat) {
  if (!seat || (seat.kind !== 'king' && seat.kind !== 'memberSeat')) return;
  const body = norm(seat.room);
  record(G, body, 'The Clerk', seat.kind === 'king' ? `${you(G)} takes the King’s Seat.` : `${you(G)} takes ${isMember(G, body) ? 'his' : 'a'} member’s chair.`, 'seat');
  if (seat.kind === 'king' || isMember(G, body)) G.ui?.toast?.(`${seat.kind === 'king' ? 'The King’s Seat' : 'Your member’s chair'} · J opens the Docket · move or Space to stand`, '', 4200);
}
export function standUp(G) {
  const p = G.player; if (!p || p.state !== 'seat') return false;
  const seat = p.seat; try { p.stand(); } catch (e) { p.state = 'walk'; p.seat = null; }
  if (p.state !== 'walk') { p.state = 'walk'; if (seat) seat.taken = null; p.seat = null; }
  if (seat && (seat.kind === 'king' || seat.kind === 'memberSeat')) record(G, seat.room, 'The Clerk', `${you(G)} rises from ${seat.kind === 'king' ? 'the King’s Seat' : 'the chair'}.`, 'seat');
  return true;
}


// ------------------------------------------------------------------ individual stances: every seated member votes for himself
// Each member already seated in the room (speaking or quiet) has his own leaning, priorities, regard for you and a live
// stance on the bill from -1 (against) to +1 (for). Every remark in the debate moves each of them separately, by how the
// argument sits with his own priorities, so one argument can bring one member toward Aye and push another toward Nay.
// The committee's vote is the sum of these individual votes.
const AX = ['econ', 'lib', 'def', 'wel'];
const clamp1 = (x) => Math.max(-1, Math.min(1, x));
const TOPIC = [
  ['econ', /\b(cost|costs|spend|spending|money|tax|taxes|tariff|treasury|pay|pays|paid|price|budget|debt|econom\w*|trade|market)\b/i],
  ['lib', /\b(liberty|freedom|rights?|press|speech|police|order|courts?|judge|charter|privacy)\b/i],
  ['def', /\b(army|defen[cs]e|war|soldiers?|frontier|militia|arsenal|navy|security|garrison)\b/i],
  ['wel', /\b(welfare|poor|relief|pension\w*|schools?|health|bread|counties|families|workers?|roads?|jobs?)\b/i],
];
const FOR_RE = /\b(support|supports|in favou?r|vote aye|vote for|pass (it|this)|carry (it|this)|report it|well drawn|pays its own way|worth (doing|having)|I will vote aye|for the bill|back (it|this))\b/i;
const AGAINST_RE = /\b(oppose|opposition|against|vote no|vote nay|object|giveaway|reckless|stall|kill (it|this)|not satisfied|reject|too much|waste|will not have it|strike)\b/i;

function billKey(G, body) { const b = billOf(G, body); return String(b?.id ?? b?.title ?? 'none'); }

// the members already seated in the body: the committee table's members, the senators, the House members, the justices
export function membersIn(G, body) {
  body = norm(body); const list = G.cast?.list || [];
  const here = list.filter((n) => n && n.state !== 'gone' && n.p && (n.roomKey === body || n.seat?.room === body || n.workRoom === body));
  let m = [];
  if (body === 'committee') m = here.filter((n) => n.work !== 'public' && n.work !== 'witness' && !/^iw/.test(String(n.work || '')) && (n.work === 'member' || n.role === 'member' || n.p.kind === 'member'));
  else if (body === 'senate') m = here.filter((n) => n.role === 'senator' || n.work === 'senator');
  else if (body === 'floor') m = here.filter((n) => n.role === 'member' || n.p.kind === 'member');
  else if (body === 'court') m = here.filter((n) => n.role === 'justice' || n.work === 'justice');
  else m = here.filter((n) => n.role === 'cabinet' || n.work === 'cabinet');
  m = m.filter((n, i, a) => a.indexOf(n) === i && n.work !== 'public');
  if (!m.length && body === 'committee') {
    // nobody seated yet (before you walk in): the sitting committee's own roster
    try { const S = CM.now(G); const R = CM.rosterOf(G, S?.c?.k || CM.committeeOf(billOf(G, body))?.k || 'ways'); m = (R.members || []).filter((x) => !x.you).map((x) => ({ id: 'r:' + (x.id ?? x.name), name: x.name, p: { id: x.id, name: x.name, party: x.party, state: x.state, kind: 'member' }, _roster: true })); } catch (e) { }
  }
  return m;
}
const mkey = (n) => String(n.p?.id ?? n.id ?? n.p?.name ?? n.name);

function stanceStore(G, body) {
  const d = D(G), s = G.career.s; d.stance ||= {};
  let st = d.stance[body]; const bk = billKey(G, body);
  if (!st || st.bill !== bk) st = d.stance[body] = { bill: bk, day: s.day, m: {} };
  return st;
}
function prioritiesOf(G, n) {
  const p = n.p || {}, base = IDEO[p.party] || IDEO.IND, r = rng('prio:' + mkey(n));
  const pr = {}; for (const k of AX) pr[k] = (base[k] || 0) + (r() - 0.5) * 50;
  const tr = p.traits || {}; if (tr.conviction != null) pr.conviction = tr.conviction;
  return pr;
}
function entryOf(G, body, n, st) {
  const k = mkey(n); if (st.m[k]) { st.m[k].name = n.p?.name || n.name; return st.m[k]; }
  const b = billOf(G, body) || {}, p = n.p || {};
  const lean = clamp1(fit(p.party || 'IND', b.pos || {}) + (p.party && p.party === b.party ? 0.2 : 0) + (rng('lean:' + k + ':' + st.bill)() - 0.5) * 0.3);
  let rel = 0; try { rel = p.id != null ? (G.career.rel(p.id)?.[0] || 0) : 0; } catch (e) { }
  const H = G.career.house; let hs = null; try { hs = p.id != null && H ? H.stance(p.id) : null; } catch (e) { }
  const base = hs === 'y' ? Math.max(lean, 0.35) : hs === 'n' ? Math.min(lean, -0.35) : lean;
  // each member answers the bill's own numbered sections, and the law it amends or repeals, by his own priorities
  let cl = 0; try { cl = CORPUS.clauseLean(G.career, b, prioritiesOf(G, n), p.state || ''); } catch (er) { }
  const base2 = clamp1(base + cl);
  return (st.m[k] = { name: p.name || n.name, party: p.party || 'IND', state: p.state || '', base: +base2.toFixed(3), score: +base2.toFixed(3), rel, prio: prioritiesOf(G, n), spoke: false, moves: 0 });
}
export const stanceLabel = (x) => (x > 0.12 ? 'Leaning Aye' : x < -0.12 ? 'Leaning Nay' : 'Undecided');
export function memberVote(x) { return x > 0.12 ? 'aye' : x < -0.12 ? 'no' : 'abstain'; }

export function stances(G, body = 'committee') {
  body = norm(body); const st = stanceStore(G, body), said = new Set(D(G).log.filter((e) => e.body === body && e.day === G.career.s.day).map((e) => e.who));
  return membersIn(G, body).map((n) => { const e = entryOf(G, body, n, st); const spoke = e.spoke || said.has(e.name); return { key: mkey(n), name: e.name, party: e.party, state: e.state, score: +e.score.toFixed(3), label: stanceLabel(e.score), vote: memberVote(e.score), rel: e.rel, spoke, quiet: !spoke, priorities: AX.map((k) => k + ' ' + Math.round(e.prio[k])).join(', ') }; });
}

// how a remark reads: which way it argues, and which priorities it touches
export function readArgument(text) {
  const t = String(text || ''); const f = FOR_RE.test(t), a = AGAINST_RE.test(t);
  const dir = f && !a ? 1 : a && !f ? -1 : 0;
  const topic = {}; let any = false; for (const [k, re] of TOPIC) if (re.test(t)) { topic[k] = 1; any = true; }
  return { dir, topic, any };
}
// a remark moves every member separately; returns each member's change
export function persuade(G, body, text, speaker = '', opt = {}) {
  body = norm(body); const st = stanceStore(G, body), arg = readArgument(text), out = [];
  const mine = speaker === you(G) || opt.byYou;
  const strength = Math.min(0.32, 0.12 + String(text || '').length / 1400) * (opt.weight ?? 1);
  for (const n of membersIn(G, body)) {
    const e = entryOf(G, body, n, st); if ((n.p?.name || n.name) === speaker) { e.spoke = true; continue; }
    let appeal;
    if (arg.any) { let dot = 0, nn = 0, tt = 0; for (const k of AX) { const pv = e.prio[k] / 50; dot += pv * (arg.topic[k] || 0); nn += pv * pv; tt += arg.topic[k] || 0; } appeal = tt ? dot / Math.sqrt(Math.max(nn, 0.01) * tt) : 0; }
    else appeal = 0.35 + e.base * 0.3 * (arg.dir || 1);   // no topic named: members follow their own leaning
    let dir = arg.dir;
    if (!dir) dir = 0.25;   // a remark that takes no side still nudges, weakly, toward the bill
    let d = dir * appeal * strength * 1.6;
    if (mine) d *= 1 + Math.max(-0.6, Math.min(0.6, (e.rel || 0) / 120));   // regard for you
    const conv = e.prio.conviction != null ? 1 - (e.prio.conviction - 50) / 160 : 1;
    d *= conv;
    d = Math.max(-0.3, Math.min(0.3, d));
    const before = e.score; e.score = +clamp1(e.score + d).toFixed(4); if (Math.abs(d) > 0.001) e.moves++;
    out.push({ name: e.name, before: +before.toFixed(3), after: +e.score.toFixed(3), delta: +(e.score - before).toFixed(3) });
  }
  bus.emit('docket');
  return out;
}

// the roll: each member's own vote, summed
export function tallyMembers(G, body = 'committee') {
  const L = stances(G, body); const t = { aye: 0, no: 0, abstain: 0, members: L.map((m) => ({ name: m.name, vote: m.vote, score: m.score })) };
  for (const m of L) t[m.vote]++;
  return t;
}

// ------------------------------------------------------------------ start
export function startDocket(G) {
  D(G);
  try { buildSeats(G); } catch (e) { console.warn('docket seats', e); }
  G.docket = { snapshot: (b) => snapshot(G, b), open: (b) => openDocket(G, b), close: () => closeDocket(G), toggle: (b) => toggleDocket(G, b), presence: (b) => presence(G, b), setMembership: (b, on) => setMembership(G, b, on), speak: (t, b) => speakOnRecord(G, t, b) };
  // what is said in a sitting goes into the record
  bus.on('bark', ({ npc, name, text, why }) => {
    if (!text || why === 'you') return;
    const b = norm(npc?.roomKey || G.proceedings?.watching || '');
    if (!BODIES.includes(b) || !sitting(G, b)) return;
    if (why !== 'work' && why !== 'answer' && why !== 'room') return;
    const last = D(G).log[D(G).log.length - 1]; if (last && last.text === text) return;
    record(G, b, name || npc?.p?.name || '', text, 'said'); hearObjection(G, b, name || '', text);
    try { persuade(G, b, text, name || npc?.p?.name || ''); } catch (e) { }
  });
  bus.on('newday', () => syncSchedule(G));
  setTimeout(() => syncSchedule(G), 3500);
  // E beside the King's Seat (or the member's chair) sits you in it, whatever else the prompt logic makes of the spot;
  // E again, or the Docket's Stand up button, stands you back up. Handled on the key itself, and the press is taken out of
  // the frame's input so it is not acted on twice.
  if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyE' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target; if (t && (/INPUT|TEXTAREA/.test(t.tagName) || t.isContentEditable)) return;
    if (!G.ready || !G.player || G.ui?.busy || G.talking || document.getElementById('watch')) return;
    const p = G.player;
    if (p.state === 'seat' && p.seat && (p.seat.kind === 'king' || p.seat.kind === 'memberSeat')) {
      standUp(G); G.input?.edge?.delete('KeyE'); e.preventDefault(); return;
    }
    if (p.state !== 'walk') return;
    const seat = nearestFormalSeat(G);
    if (!seat) return;
    const f = G.focus?.();
    if (f && f.kind === 'npc') return;                       // someone in front of you to talk to comes first
    if (f && f.kind === 'sit' && f.seat && f.seat !== seat) { const pp = p.body.pos; if (Math.hypot(f.seat.x - pp.x, f.seat.z - pp.z) + 0.05 < Math.hypot(seat.x - pp.x, seat.z - pp.z)) return; }
    if (seat.taken && seat.taken !== 'you') { try { if (seatOccupiedBy(seat, null, G.cast)) return; } catch (er) { return; } }
    p.sitOn(seat); G.input?.edge?.delete('KeyE'); e.preventDefault();
  }, true);
  // J opens the docket in a formal room, while watching, or while seated in the King's Seat
  if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyJ' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target; if (t && /INPUT|TEXTAREA/.test(t.tagName)) return;
    if (!panel && !currentBody(G) && !seatedWhere(G)) return;
    e.preventDefault(); toggleDocket(G);
  }, true);
  let lastSeat = null;
  setInterval(() => {
    if (!G.ready || !G.career) return;
    try { attendTick(G); } catch (e) { console.warn('attendance', e); }
    const st = G.player?.state === 'seat' ? G.player.seat : null;
    if (st !== lastSeat) { if (st) onSit(G, st); lastSeat = st; }
    try { watchButton(G); hudButton(G); } catch (e) { }
  }, 500);
}
