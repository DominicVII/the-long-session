// The offices at work, on their own. Through the working day each office does what it is for, and does it in person:
// the head of state's people go round the House counting and courting votes; the Speaker walks over to the Senate
// to settle when the Senate will take a bill up; the minority leader comes to the Speaker with an amendment and a
// threat; lobbyists catch members from the states their trade lives in; a senator looks in on the House members
// from home; the press chase whoever is worth a quote; the Court's marshal serves notice of a challenge. You can
// see them go from room to room, hear them if you are near, follow them on the phone, and the outcome is real:
// counts move, the Senate's calendar shifts, a bill is amended, the wire reports it. Some of it comes to you.
import { bus, rng, clamp, lastName, fmtTime } from '../util.js';
import { fit } from './state.js';
import { argsOf, caseFor } from './lawbook.js';
import * as AMD from './amend.js';

const pick = (r, a) => a[Math.floor(r() * a.length)];
const sideOf = (pos, party) => fit(party || 'IND', pos || {}) >= 0 ? 'y' : 'n';
const WORD = { y: 'for', n: 'against', u: 'undecided on' };

// who holds which office, among the people in the building today
function offices(G) {
  const L = G.cast.list.filter((n) => n.state !== 'gone' && n.p), by = (re) => L.find((n) => re.test(n.p.role || n.title || ''));
  const s = G.career.s;
  const admin = G.isHead ? G.cast.list.find((n) => n.staff?.k === 'polit' && n.state !== 'gone') : by(/Chief of Staff/) || by(/Deputy to the/);
  return {
    speaker: L.find((n) => n.role === 'speaker'), majL: by(/Majority Leader/), minL: by(/Minority Leader/), proTem: by(/pro tempore/),
    chiefJ: by(/Chief Justice/), marshal: L.find((n) => n.role === 'marshal'), admin,
    members: L.filter((n) => n.role === 'member'), senators: L.filter((n) => n.role === 'senator' && /Senator/.test(n.p.role || '')),
    lobby: L.filter((n) => n.role === 'public' && /delegate|chair|owner|sheriff|schoolteacher|clerk|petitioner/i.test(n.p.role || '')),
    press: L.filter((n) => n.role === 'press'),
    office: s.office,
  };
}
const free = (G, n) => n && n.state !== 'gone' && !n.script && !n._errand && G.talking !== n && !n.held;
const roomOf = (G, n) => G.B.rooms.find((r) => r.key === n.roomKey)?.name || (n.inside ? 'the Capitol' : 'outside');
const title = (n) => n.p?.role && !/^Senator from/.test(n.p.role) ? `${n.p.role}, ${n.p.name}` : n.role === 'member' ? `Rep. ${n.p.name}` : n.role === 'senator' ? `Sen. ${n.p.name}` : n.p?.name || n.name;
const short = (n) => n.role === 'member' ? `Rep. ${lastName(n.p.name)}` : n.role === 'senator' && /Senator/.test(n.p.role || '') ? `Sen. ${lastName(n.p.name)}` : n.p?.name || n.name;
// lobbyists, by trade
const ORG_OF = [[/union|delegate/i, 'teamsters'], [/county chair/i, 'grange'], [/owner/i, 'chamber'], [/sheriff/i, 'sheriffs'], [/teacher|clerk|petitioner/i, 'liberties']];

export function startStatecraft(G) {
  if (G._statecraft) return; const S = G._statecraft = { live: [], next: 0, seq: 0, youDay: -1 };
  const s0 = G.career.s; s0.corridor ||= [];
  G.tickers.push((dt, blocks, minute) => { try { tick(G, S, dt, minute); } catch (e) { console.warn('statecraft', e); } });
  // a pledge you gave in a corridor is remembered at the roll
  bus.on('newday', () => {
    const s = G.career.s;
    for (const pl of s.pledges || []) if (!pl.kept && pl.day === s.day - 1) {
      const kept = pl.bill === s.myVoteFor ? s.myVote === pl.v : null;
      if (kept === false) { G.career.bumpRel(pl.to, -12, -8); G.career.log(`You promised ${pl.toName} your vote ${WORD[pl.v]} the ${pl.title}, and voted the other way. They will remember it.`, 'vote'); }
      pl.kept = kept !== false;
    }
    s.corridor = (s.corridor || []).filter((x) => x.d >= s.day - 3);
  });
}

// ------------------------------------------------------------------ the clock of errands
function tick(G, S, dt, minute) {
  const C = G.career, s = C.s, h = ((minute % 1440) + 1440) % 1440 / 60;
  for (const E of S.live.slice()) step(G, S, E, dt, minute);
  if (G.testing && !G._statecraftOn) return;
  if (h < 9 || h > 18.3 || G.inShop || minute < S.next) return;
  S.next = minute + 18 + Math.floor(Math.random() * 30);
  if (S.live.filter((e) => !e.you).length >= 3) return;
  const E = plan(G, S, h);
  if (E) begin(G, S, E, minute);
}

// what each office wants to do now, given the bill, the count, the Senate and the calendar
function plan(G, S, h, force) {
  const C = G.career, s = C.s, H = C.house, O = offices(G), r = Math.random, b = s.bill ? argsOf(C, s.bill) : null;
  const open = b && !s.whip?.result && h < 16.5, c = open ? H.count() : null;
  const adminParty = G.isHead ? G.seed.you.party : O.admin?.p?.party || 'COM', adminSide = b ? sideOf(b.pos, adminParty) : 'y';
  const cands = [];
  const add = (w, fn) => { if (w > 0) cands.push({ w, fn, k: (String(fn).match(/(\w+Errand)/) || [])[1] }); };
  // the administration courts the undecided, and the ones leaning the wrong way
  if (open && free(G, O.admin)) {
    const targets = O.members.filter((n) => free(G, n) && H.stance(n.p.id) !== adminSide).sort((a, z) => (H.stance(a.p.id) === 'u' ? 0 : 1) - (H.stance(z.p.id) === 'u' ? 0 : 1));
    if (targets.length) add(3 + (Math.abs(c.aye - c.need) < 6 ? 3 : 0), () => whipErrand(G, O.admin, targets[Math.floor(r() * Math.min(3, targets.length))], b, adminSide));
    if (free(G, O.speaker) && !(s.sap?.bill === b.id)) add(1.6, () => sapErrand(G, O.admin, O.speaker, b, adminSide));
  }
  // the Speaker settles the Senate's calendar with the Majority Leader
  if (free(G, O.speaker) && free(G, O.majL) && (s.senateBill && !s.senateBill.done || open && b.stage !== 'committee')) add(2, () => conferenceErrand(G, O.speaker, O.majL, b));
  // the minority comes to the Speaker with an amendment
  if (open && free(G, O.minL) && free(G, O.speaker) && AMD.untried(s.bill, b.args?.ask).length && !AMD.takenUpOn(s.bill, s.day)) add(1.8 + (Math.abs(c.aye - c.need) < 5 ? 2 : 0), () => amendErrand(G, O.minL, O.speaker, b));
  // lobbyists find members whose states have a stake
  if (open) for (const L of O.lobby.filter((n) => free(G, n))) {
    const ok = ORG_OF.find(([re]) => re.test(L.p.role || '')); if (!ok) continue;
    const m = O.members.filter((n) => free(G, n) && (b.gain?.includes(n.p.state) || b.lose?.includes(n.p.state)));
    if (m.length) { add(1.2, () => lobbyErrand(G, L, pick(r, m), b, ok[1])); break; }
  }
  // a senator looks in on the House members from home
  if (open) { const pairs = []; for (const sn of O.senators.filter((n) => free(G, n))) for (const m of O.members.filter((n) => free(G, n) && n.p.state && n.p.state === sn.p.state)) pairs.push([sn, m]); if (pairs.length) add(1.1, () => { const [sn, m] = pick(r, pairs); return homeErrand(G, sn, m, b); }); }
  // the press chase a quote
  { const rep = O.press.find((n) => free(G, n)), tgt = [O.speaker, O.majL, O.minL].filter((n) => free(G, n)); if (rep && tgt.length && b) add(1, () => pressErrand(G, rep, pick(r, tgt), b)); }
  // the Court's marshal serves notice of a challenge to a recent law
  { const law = (s.statute || []).find((x) => x.day >= s.day - 6 && /signed|carried/.test(x.fate || '') && !x.challenged && /Order|Franchise|Ballot|Press|Libel|Tax|Revenue|Judiciary|Court|Pension|Banking|Militia|Constabulary/.test(x.title));
    if (law && free(G, O.marshal) && free(G, O.speaker)) add(1.4, () => courtErrand(G, O.marshal, O.speaker, law)); }
  // and now and then, to you
  if (open && !G.isHead && ['house', 'senate'].includes(s.office) && S.youDay !== s.day && h > 9.5 && !s.myVote && !G.car?.driving && G.player?.state !== 'seat' && !G.ui.busy) {
    const who = [O.admin, O.minL, O.speaker].filter((n) => free(G, n) && n.inside);
    if (who.length && G.room) add(force === 'you' ? 100 : 1.5, () => youErrand(G, S, pick(r, who), b, adminSide, adminParty));
  }
  if (force && force !== 'you') { const f = cands.find((x) => x.k === force); return f ? f.fn() : null; }
  if (!cands.length) return null;
  let t = r() * cands.reduce((a, x) => a + x.w, 0); for (const x of cands) { t -= x.w; if (t <= 0) return x.fn(); }
  return cands[0].fn();
}

// ------------------------------------------------------------------ walking over, talking, and the result
function begin(G, S, E, minute) {
  E.id = ++S.seq; E.t = 0; E.phase = 'walk'; E.li = 0; E.lt = 0; E.started = minute;
  E.a._errand = E; if (E.b && E.b !== 'you') E.b._errand = E;
  // the one being called on waits where they are
  if (E.b && E.b !== 'you' && E.b.state !== 'sit') { const p = E.b.pos; G.cast.summon(E.b, { type: 'spot', key: 'wait:' + E.id, x: p.x, y: p.y, z: p.z, yaw: E.b.yaw }); }
  aim(G, E);
  E.where = E.b === 'you' ? 'where you are' : roomOf(G, E.b);
  S.live.push(E);
  G.career.s.corridor.unshift({ d: G.career.s.day, at: G.career.time(), t: E.now, where: E.where, id: E.id, live: true });
}
function aim(G, E) {
  const tp = E.b === 'you' ? G.player.body.pos : E.b.pos, ap = E.a.pos;
  let dx = ap.x - tp.x, dz = ap.z - tp.z; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
  const d = E.b !== 'you' && E.b.state === 'sit' ? 1.15 : 1.0;
  E.tgt = { x: tp.x + dx * d, y: E.b === 'you' ? E.a.pos.y : tp.y, z: tp.z + dz * d };
  G.cast.summon(E.a, { type: 'spot', key: 'errand:' + E.id + ':' + Math.round(E.t), x: E.tgt.x, y: E.b === 'you' ? E.a.pos.y : tp.y, z: E.tgt.z, yaw: Math.atan2(-dx, -dz) });
}
function step(G, S, E, dt, minute) {
  E.t += dt;
  const P = G.player.body.pos, near = (n) => n && n !== 'you' && Math.hypot(n.pos.x - P.x, n.pos.z - P.z) < 14 && Math.abs(n.pos.y - P.y) < 3;
  if (E.phase === 'walk') {
    if (E.b === 'you') {
      // you can be caught only in the building and not mid-something; if you walk off, they give up after a while
      if (E.t > 150 || G.car?.driving || !G.room) return finish(G, S, E, null);
      if (E.t - (E.re || 0) > 4) { E.re = E.t; aim(G, E); }
      if (Math.hypot(E.a.pos.x - P.x, E.a.pos.z - P.z) < 2.6 && !G.ui.busy && !G.talking) { E.phase = 'you'; youTalk(G, S, E); }
      return;
    }
    const d = Math.hypot(E.a.pos.x - E.tgt.x, E.a.pos.z - E.tgt.z);
    // in the slow world of a long walk nobody waits forever: out of your sight, they simply arrive
    const far = (n) => !n.shown || Math.hypot(n.pos.x - P.x, n.pos.z - P.z) > 28, unseen = far(E.a) && far(E.b);
    if (d < 1.4 && E.a.state !== 'walk') E.phase = 'talk';
    else if (E.t > 45 && unseen) { E.a.placeAt({ type: 'spot', key: 'errand:' + E.id, x: E.tgt.x, y: E.tgt.y, z: E.tgt.z, yaw: E.a.yaw }); E.phase = 'talk'; }
    else if (E.t > 150) { if (unseen || d > 6) E.a.placeAt({ type: 'spot', key: 'errand:' + E.id, x: E.tgt.x, y: E.tgt.y, z: E.tgt.z, yaw: E.a.yaw }); E.phase = 'talk'; }
    if (E.phase === 'talk') { E.lt = 0; face(E.a, E.b); face(E.b, E.a); }
    return;
  }
  if (E.phase === 'talk') {
    E.lt -= dt; if (E.lt > 0) return;
    const ln = E.lines[E.li++];
    if (!ln) return finish(G, S, E, E.outcome());
    const [who, text] = ln, n = who === 'a' ? E.a : E.b;
    n.speak(Math.min(5, 0.8 + text.length * 0.045)); face(n, n === E.a ? E.b : E.a);
    if (near(n)) bus.emit('bark', { npc: n, name: n.p?.name || n.name, text, why: 'office' });
    E.lt = 2.4 + text.length * 0.05;
    return;
  }
}
function face(n, m) { if (!n || !m || m === 'you' || n === 'you') return; n.yaw = Math.atan2(m.pos.x - n.pos.x, m.pos.z - n.pos.z); if (n.rig) n.rig.mesh.rotation.y = n.yaw; }
function finish(G, S, E, res) {
  S.live = S.live.filter((x) => x !== E);
  E.a._errand = null; G.cast.summon(E.a, null);
  if (E.b && E.b !== 'you') { E.b._errand = null; if (E.b.script?.key === 'wait:' + E.id) G.cast.summon(E.b, null); }
  const s = G.career.s, rec = s.corridor.find((x) => x.id === E.id);
  if (rec) { rec.live = false; rec.t = res || `${E.now.replace(/ is (going|on the way)/, ' went')}, and nothing came of it.`; rec.done = G.career.time(); }
  if (res) { G.career.log(res, 'corridor'); bus.emit('corridor', { t: res }); bus.emit('whip'); }
}

// ------------------------------------------------------------------ the errands
function whipErrand(G, A, M, b, side) {
  const C = G.career, H = C.house, r = Math.random, v = H.stance(M.p.id), head = G.isHead ? 'You' : `The ${G.headTitle}`, want = side === 'y' ? 'aye' : 'no';
  const offer = b.args?.ask?.length ? pick(r, b.args.ask) : 'a word in the right ear on your district';
  return { k: 'whip', a: A, b: M, now: `${title(A)} is on the way to ${short(M)} (${M.p.state}), to ask for a vote ${side === 'y' ? 'for' : 'against'} the ${b.title}.`,
    lines: [['a', `${lastName(M.p.name)}. A minute. ${head} would like you ${want} on the ${b.title}, and would like to know what it would take.`],
      ['b', caseFor(b, M, v === 'u' ? 'u' : v, r) || `I have not decided. My state has views and I have to live with them.`],
      ['a', side === 'y' ? `${pick(r, b.args?.pro || ['It is a good bill.'])} And ${offer} is not out of the question.` : `${pick(r, b.args?.con || ['It is a bad bill.'])} Vote no and ${offer} can be found.`],
      ['b', '…']],
    outcome() {
      const p = M.p, loyal = (p.traits?.loyalty ?? 50) / 100, same = p.party === (A.p?.party || G.seed.you.party);
      const yes = r() < 0.25 + (same ? 0.3 : 0) + loyal * 0.25 + (v === 'u' ? 0.2 : -0.1);
      this.lines[3][1] = yes ? pick(r, [`All right. Tell ${G.isHead ? 'them' : 'the ' + G.headTitle} I will be there, and that I will want ${offer}.`, `You have it. Do not make me regret it.`]) : pick(r, [`No. Tell ${G.isHead ? 'them' : 'the ' + G.headTitle} I said so politely.`, `Not on this one. Come back with a better bill.`]);
      if (yes) { if (side === 'y') H.win(p.id, true); else H.lose(p.id, 0.3); return `${title(A)} brought ${short(M)} round ${side === 'y' ? 'to aye' : 'to no'} on the ${b.title}, for ${offer}.`; }
      C.bumpRel(p.id, 0, -1); return `${short(M)} sent ${A.p?.name || A.name} away: still ${WORD[v] || 'undecided on'} the ${b.title}.`;
    } };
}
function sapErrand(G, A, Sp, b, side) {
  const C = G.career, H = C.house, s = C.s, head = G.isHead ? 'You' : `The ${G.headTitle}`;
  const veto = side === 'n' && !G.isHead;
  return { k: 'sap', a: A, b: Sp, now: `${title(A)} is going to the Speaker with the administration's position on the ${b.title}.`,
    lines: [['a', `Speaker ${lastName(Sp.p.name)}. The position of the administration on the ${b.title}, in writing.`],
      ['b', `Read it to me. I would rather hear it than find it in the Record.`],
      ['a', veto ? `${head} will not sign it as it stands. ${pick(Math.random, b.args?.con || ['It costs too much.'])}` : `${head} supports it, and will sign it. ${pick(Math.random, b.args?.pro || ['It is a good bill.'])}`],
      ['b', veto ? 'A veto threat a week before the roll. I will tell the House, and the House will remember who told it.' : 'Then say so on the steps. Half my waverers listen to the steps, not to me.']],
    outcome() {
      s.sap = { bill: b.id, v: veto ? 'veto' : 'sign', day: s.day };
      const party = A.p?.party || G.seed.you.party;
      H.seats.forEach((st, i) => { if (st.party === party && H.vote(i) === 'u') H.push(i, veto ? -0.05 : 0.05); });
      C.wire(veto ? `The ${G.headTitle} will veto the ${b.title} as written` : `The administration backs the ${b.title}`, 'The Republic Record');
      return veto ? `The administration told the Speaker the ${b.title} will be vetoed as written. The ${party} undecided moved against it.` : `The administration told the Speaker it backs the ${b.title}. The ${party} undecided moved toward it.`;
    } };
}
function conferenceErrand(G, Sp, M, b) {
  const C = G.career, s = C.s, sb = s.senateBill && !s.senateBill.done ? s.senateBill : null, r = Math.random;
  const temper = (M.p.traits?.temper ?? 50) > 60;
  return { k: 'conference', a: Sp, b: M, now: `The Speaker, ${Sp.p.name}, is walking over to the Senate to see the Majority Leader${sb ? ` about the ${sb.title}` : b ? ` about the ${b.title}` : ''}.`,
    lines: sb ? [['a', `${M.p.name.split(' ')[0]}, the ${sb.title}. It has been in your chamber ${s.day - (sb.voteDay - 4)} days. My members passed it ${sb.house?.[0]} to ${sb.house?.[1]} and they want to know it was not for nothing.`],
      ['b', temper ? `Your members can read the calendar like anyone else. The Senate is not a stamp.` : `I know. I have four senators who want something for their states first.`],
      ['a', `Then give them a day and a vote. A bill that sits in the Senate dies in the Senate.`], ['b', '…']]
      : [['a', `The ${b.title} comes to the floor soon. When it reaches you, what does it meet?`], ['b', `${pick(r, b.args?.con || ['Questions.'])} That is what my side will say. I will need answers before I schedule it.`], ['a', 'You will have them.'], ['b', '…']],
    outcome() {
      if (sb) {
        const soon = r() < (temper ? 0.35 : 0.65);
        if (soon) { sb.voteDay = Math.max(s.day + 1, sb.voteDay - 1); this.lines[3][1] = `Fine. I will call it on day ${sb.voteDay}. Do not make me sorry.`; C.wire(`Senate sets an earlier vote on the ${sb.title}`, 'The Republic Record'); return `The Speaker and the Senate Majority Leader agreed: the Senate votes on the ${sb.title} on day ${sb.voteDay}.`; }
        sb.voteDay += 1; this.lines[3][1] = 'It waits its turn. Tell your members to be patient; it is good for them.'; return `The Senate Majority Leader would not hurry the ${sb.title}: it slips to day ${sb.voteDay}.`;
      }
      return `The Speaker and the Senate Majority Leader went over the ${b.title} before it reaches the Senate.`;
    } };
}
function amendErrand(G, ML, Sp, b) {
  const C = G.career, H = C.house, s = C.s, r = Math.random, fresh = AMD.untried(s.bill, b.args.ask), ask = pick(r, fresh.length ? fresh : b.args.ask), c = H.count(), tight = c.aye < c.need + 3;
  const minParty = ML.p.party;
  return { k: 'amend', a: ML, b: Sp, now: `The Minority Leader, ${ML.p.name}, is going to the Speaker with an amendment to the ${b.title}.`,
    lines: [['a', `Speaker ${lastName(Sp.p.name)}. My side will offer an amendment to the ${b.title}: ${ask}. Take it, and some of us can vote for the thing.`],
      ['b', tight ? `You know the count as well as I do.` : `I have the votes. Why would I take anything?`],
      ['a', tight ? `Because I know the count as well as you do.` : `Because you will need us on the next one, and I have a long memory.`], ['b', '…']],
    outcome() {
      // the bill it was offered on: if the House has moved on to another, the offer lapses
      const bill = s.bill && (s.bill === b || (b.id != null && s.bill.id === b.id)) ? s.bill : null;
      if (!bill) { this.lines[3][1] = 'That bill is gone from the floor. Bring it to me on the next one.'; return `The minority's amendment to the ${b.title} came too late: the House had moved on.`; }
      const take = tight ? r() < 0.75 : r() < 0.25;
      // entered in the bill's own record: the words, the mover, the Speaker who took or refused it, the day
      const rec = { t: ask, by: ML.p.name, party: minParty, via: `Speaker ${lastName(Sp.p.name)}`, clause: `as amended: ${ask}` };
      if (take) {
        AMD.enter(C, bill, { ...rec, status: 'adopted' });
        const moved = H.swing(3, { party: minParty, d: 0.14 });
        this.lines[3][1] = `Then put it in. In writing, by four o'clock, and if your people do not vote aye I will strip it out again.`;
        C.wire(`Speaker accepts minority amendment to the ${bill.title}: ${ask}`, 'The Republic Record');
        return `The Speaker accepted the minority's amendment to the ${bill.title} (${ask}); ${moved} of their members came over.`;
      }
      AMD.enter(C, bill, { ...rec, status: 'refused' });
      H.seats.forEach((st, i) => { if (st.party === minParty && H.vote(i) === 'u') H.push(i, -0.04); });
      this.lines[3][1] = 'No. Offer it on the floor if you like, and lose it on the floor.';
      return `The Speaker refused the minority's amendment to the ${bill.title}; their undecided hardened against it.`;
    } };
}
function lobbyErrand(G, L, M, b, orgK) {
  const C = G.career, H = C.house, s = C.s, r = Math.random;
  const org = { teamsters: 'the Teamsters and Dockmen', grange: 'the Grange Union', chamber: 'the Chamber of Commerce', sheriffs: 'the Sheriffs\u2019 Association', liberties: 'the Liberties Society' }[orgK];
  const forIt = (b.orgsFor || []).includes(orgK) || (!(b.orgsAgainst || []).includes(orgK) && b.gain?.includes(M.p.state));
  const home = M.p.state, theirs = b.gain?.includes(home) ? 'gains' : 'pays';
  return { k: 'lobby', a: L, b: M, now: `${L.p.name}, ${L.p.role} for ${org}, is waiting for ${short(M)} (${home}) about the ${b.title}.`,
    lines: [['a', `${lastName(M.p.name)}. ${L.p.name}, for ${org}. You know ${home} ${theirs} on the ${b.title}. We would like you ${forIt ? 'for' : 'against'} it.`],
      ['b', `Everyone would like something. What does ${org} do for ${home}?`],
      ['a', forIt ? `Our people in ${home} remember who stood with them. So does our money, in the autumn.` : `Our people in ${home} carry the cost of it. They vote, and so do their wives.`], ['b', '…']],
    outcome() {
      const yes = r() < 0.45; s.orgs ||= {}; const o = s.orgs[orgK] ||= { spent: 0, backing: 0, met: 0 }; o.spent += 20; o.met = (o.met || 0) + 1;
      this.lines[3][1] = yes ? `Tell your people I heard them.` : `I vote for ${home}, not for ${org}. Good day.`;
      if (yes) { const i = H.seatOf(M.p.id); if (i >= 0) H.push(i, forIt ? 0.1 : -0.1); return `${org} worked ${short(M)} on the ${b.title}, and it took: they lean ${forIt ? 'toward it' : 'away from it'} now.`; }
      return `${org} worked ${short(M)} on the ${b.title}; it did not take.`;
    } };
}
function homeErrand(G, Sn, M, b) {
  const C = G.career, H = C.house, r = Math.random, sv = sideOf(b.pos, Sn.p.party);
  return { k: 'home', a: Sn, b: M, now: `Sen. ${Sn.p.name} has come over from the Senate to see ${short(M)}, both of ${M.p.state}.`,
    lines: [['a', `How does ${M.p.state} go on the ${b.title} in the House?`], ['b', caseFor(b, M, H.stance(M.p.id) || 'u', r) || 'Undecided.'],
      ['a', `When it comes to us I will be ${sv === 'y' ? 'for it' : 'against it'}. Two of us voting apart from the same state makes a story for the Courier, and neither of us needs that.`], ['b', '…']],
    outcome() {
      const i = H.seatOf(M.p.id), was = H.vote(i), together = r() < 0.5;
      this.lines[3][1] = together ? `Then we go together. Tell them at home it was your idea.` : `I will vote as the district tells me. You do the same with the state.`;
      if (together && i >= 0) { H.push(i, sv === 'y' ? 0.09 : -0.09); return `Sen. ${lastName(Sn.p.name)} and ${short(M)} of ${M.p.state} agreed to vote together on the ${b.title} (was ${WORD[was]}).`; }
      return `Sen. ${lastName(Sn.p.name)} could not bring ${short(M)} into line on the ${b.title}.`;
    } };
}
function pressErrand(G, R0, T, b) {
  const C = G.career, r = Math.random, v = sideOf(b.pos, T.p.party), q = pick(r, v === 'y' ? (b.args?.pro || ['It is a good bill.']) : (b.args?.con || ['It is a bad bill.']));
  const paper = pick(r, ['The Republic Record', 'The Commonwealth Courier', 'The Esopus Courier']);
  return { k: 'press', a: R0, b: T, now: `${R0.p.name} of the press is after ${title(T)} for a quote on the ${b.title}.`,
    lines: [['a', `${T.p.role ? T.p.role.replace(/ of the .*/, '') : ''} ${lastName(T.p.name)}, one line for ${paper}. Where do you stand on the ${b.title}?`.trim()], ['b', q], ['a', 'Can I use that?'], ['b', pick(r, ['You just did.', 'Every word.', 'With my name on it.'])]],
    outcome() { C.wire(`${lastName(T.p.name)} on the ${b.title}: \u201c${q.split(/(?<=[.!?])\s/)[0]}\u201d`, paper); return `${T.p.name} gave ${paper} a line on the ${b.title}.`; } };
}
function courtErrand(G, Mr, Sp, law) {
  const C = G.career, r = Math.random;
  return { k: 'court', a: Mr, b: Sp, now: `The Marshal of the Court is carrying a notice to the Speaker about the ${law.title}.`,
    lines: [['a', `Speaker ${lastName(Sp.p.name)}. Notice from the Chief Justice: the Court has agreed to hear a challenge to the ${law.title}.`], ['b', `On what ground?`],
      ['a', pick(r, ['That it reaches past what the compact gives the Congress.', 'That it takes property without a hearing.', 'That it binds the states in a matter the states keep.'])], ['b', 'Then the Court will do as it does. Tell the Chief Justice the House will send counsel.']],
    outcome() { law.challenged = C.s.day; C.wire(`The High Bench will hear a challenge to the ${law.title}`, 'The Republic Record'); return `The Court agreed to hear a challenge to the ${law.title}; the Marshal served notice on the Speaker.`; } };
}

// someone comes to find you
function youErrand(G, S, A, b, side, adminParty) {
  S.youDay = G.career.s.day;
  const role = A === offices(G).admin ? 'admin' : A.role === 'speaker' ? 'speaker' : 'minority';
  const want = role === 'admin' ? side : role === 'speaker' ? sideOf(b.pos, A.p.party) : sideOf(b.pos, A.p.party);
  return { k: 'you', you: true, a: A, b: 'you', role, want, bill: b, now: `${title(A)} is looking for you, about the ${b.title}.`, lines: [], outcome: () => null };
}
async function youTalk(G, S, E) {
  const C = G.career, s = C.s, b = E.bill, A = E.a, r = Math.random, sir = G.address || 'Representative', want = E.want === 'y' ? 'aye' : 'no';
  G.player.state === 'walk' && (G.player.state = 'talk'); A.hold?.(true); face(A, { pos: G.player.body.pos }); G.talking = A;
  const role = E.role === 'admin' ? (G.isHead ? 'Your political director' : `for the ${G.headTitle}`) : A.p.role;
  const say = (line, choices) => { A.speak(Math.min(5, 0.8 + line.length * 0.045)); return G.ui.say({ name: A.p.name, role, line, choices }); };
  const offer = b.args?.ask?.length ? pick(r, b.args.ask) : 'something for your district';
  let res = null;
  try {
    const open = E.role === 'admin' ? `${sir}. I was hoping to catch you. The ${G.headTitle} is counting on the ${b.title}, and the count is close. We would like you ${want}.`
      : E.role === 'speaker' ? `${sir}, walk with me a moment. The ${b.title}: I have ${C.house.count().aye} and I need ${C.house.count().need}. Where are you?`
      : `${sir}. A word, from the other side of the aisle. On the ${b.title}, you and I could do some good by voting ${want}.`;
    const i = await say(open + ` ${pick(r, want === 'aye' ? (b.args?.pro || ['It is a good bill.']) : (b.args?.con || ['It is a bad bill.']))}`, [
      { t: `You have my vote: ${want}.`, sub: 'you are committed; break it at the roll and they will remember' },
      { t: `What is in it for my district?` }, { t: `I have not decided.` }, { t: `No. I am voting the other way.` }]);
    if (i === 1) {
      const j = await say(`${offer[0].toUpperCase() + offer.slice(1)}. I can promise that much, and I keep what I promise.`, [{ t: `Then you have my vote: ${want}.` }, { t: `Not enough.` }]);
      if (j === 0) { pledge(G, A, b, E.want, offer); res = `You promised ${A.p.name} your vote ${WORD[E.want]} the ${b.title}, for ${offer}.`; await say(`Good. I will hold you to it, and you hold me to mine.`, [{ t: 'Go on' }]); }
      else { C.bumpRel(A.p.id, -1, 0); await say('Then think about it. The roll is at five.', [{ t: 'Go on' }]); res = `${A.p.name} offered you ${offer} for your vote on the ${b.title}. You turned it down.`; }
    } else if (i === 0) { pledge(G, A, b, E.want, null); res = `You promised ${A.p.name} your vote ${WORD[E.want]} the ${b.title}.`; await say(`Thank you. That is worth more today than you know.`, [{ t: 'Go on' }]); }
    else if (i === 2) { await say(`Then decide soon. Everyone else will have decided for you by four.`, [{ t: 'Go on' }]); res = `${A.p.name} asked for your vote on the ${b.title}; you are still undecided.`; }
    else { C.bumpRel(A.p.id, -4, 0); await say(`I see. Well. At least you told me to my face.`, [{ t: 'Go on' }]); res = `You told ${A.p.name} you are voting against what they asked on the ${b.title}.`; }
  } finally { G.ui.endTalk?.(); G.talking = null; A.hold?.(false); if (G.player.state === 'talk') G.player.state = 'walk'; }
  finish(G, S, E, res);
}
function pledge(G, A, b, v, offer) {
  const C = G.career, s = C.s;
  (s.pledges ||= []).push({ to: A.p.id, toName: A.p.name, bill: b.id, title: b.title, v, offer, day: s.day });
  try { import('./stance.js').then((m) => m.declare(G, v, offer ? `${A.p.name} asked, and promised ${offer}.` : `${A.p.name} asked.`)); } catch (e) { /* */ }
  C.bumpRel(A.p.id, 6, 4);
}

// ------------------------------------------------------------------ the phone: what the offices are doing, now and today
export function corridorView(G, body) {
  const s = G.career.s, S = G._statecraft || { live: [] }, el = (t, a, ...c) => { const e = document.createElement(t); if (a) Object.assign(e.style, a.style || {}); if (a?.class) e.className = a.class; for (const x of c) if (x != null) e.append(x); return e; };
  body.append(el('h3', null, 'Around the Capitol'), el('p', { class: 'note' }, 'What the offices are doing on their own: who has gone to see whom, about what, and what came of it.'));
  if (S.live.length) body.append(el('div', { style: { fontSize: '11px', letterSpacing: '.12em', opacity: 0.7, margin: '10px 0 4px' } }, 'NOW'));
  for (const E of S.live) {
    const row = el('div', { class: 'item' }, el('div', null, E.now), el('div', { class: 'note' }, E.phase === 'walk' ? `on the way · ${E.where}` : `talking now · ${E.where}`));
    if (E.b !== 'you') { const go = document.createElement('button'); go.className = 'btn small'; go.textContent = 'Go there'; go.onclick = () => { const p = E.b.pos; G.waypoint = { x: p.x, y: p.y, z: p.z, label: E.where }; G.ui.toast(`Waypoint: ${E.where}`); }; row.append(go); }
    body.append(row);
  }
  const done = (s.corridor || []).filter((x) => !x.live && x.d === s.day);
  body.append(el('div', { style: { fontSize: '11px', letterSpacing: '.12em', opacity: 0.7, margin: '14px 0 4px' } }, 'TODAY'));
  if (!done.length) body.append(el('p', { class: 'note' }, 'Nothing settled yet today.'));
  for (const x of done) body.append(el('div', { class: 'item' }, el('div', null, x.t), el('div', { class: 'note' }, `${x.at}${x.where ? ' · ' + x.where : ''}`)));
  import('./duties.js').then((m) => m.dutiesView(G, body, el));
}
export { plan as _plan, begin as _begin };
