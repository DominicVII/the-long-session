import { rng } from '../util.js';
// A bill's passage takes weeks, not a day. It is referred to committee and heard for some days, the committee votes
// to report it, it is debated on the floor, the House calls the roll on its vote day, and if it carries it goes to
// the Senate, which takes its own time before it votes. Only then does it reach the desk. The House takes up the
// next bill once it is done with one, so there is always something in committee or on the floor, and something in
// the Senate behind it.
import { referBillToCommittee, runCommitteeMarkup, generateFloorDebate, conveneConference, recordExecutiveVeto, attemptVetoOverride, worldSalt } from './legislature_depth.js';
import { fit } from './state.js';
import * as AMD from './amend.js';

export const STAGE_NAME = { committee: 'in committee', floor: 'in floor debate', vote: 'on its vote day' };
const N = (b) => b?.plan || { committee: 0, floor: 0 };

// a fresh bill: how long each stage will take, from what is at stake
export function stageBill(b, s, r) {
  if (!b || b.stage) return b;
  b.introDay = s.day;
  if (b.war) { b.stage = 'vote'; b.stageDay = 1; b.plan = { committee: 0, floor: 0 }; return b; }   // a declaration of war is not left in committee
  const big = b.stakes === 'landmark' ? 2 : b.stakes === 'minor' ? -1 : 0;
  b.plan = { committee: Math.max(3, 4 + Math.floor(r() * 3) + big), floor: Math.max(2, 2 + Math.floor(r() * 2) + Math.ceil(big / 2)) };
  b.stage = 'committee'; b.stageDay = 1;
  b.voteDay = s.day + b.plan.committee + b.plan.floor;
  return b;
}
// a roll call today on the House floor?
export const voteToday = (s) => !s.weekend && (!s.bill?.stage || s.bill.stage === 'vote');
export const lastCmteDay = (b) => !b?.stage || (b.stage === 'committee' && b.stageDay >= N(b).committee);
export function stageText(s, b = s.bill) {
  if (!b) return '';
  if (!b.stage || b.stage === 'vote') return `called at ${b.voteHour > 12 ? b.voteHour - 12 + ' pm' : (b.voteHour || 17) + ' am'} today`;
  if (b.stage === 'committee') return `in committee, hearing day ${b.stageDay} of ${N(b).committee}${lastCmteDay(b) ? ': the committee votes today' : ''}; on the floor from day ${s.day + (N(b).committee - b.stageDay) + 1}`;
  return `in floor debate, day ${b.stageDay} of ${N(b).floor}; the House votes on day ${b.voteDay ?? s.day + (N(b).floor - b.stageDay) + 1}`;
}
// a morning: move the bill on a stage, or report whether it died there. Returns 'next' when the House is done with it.
export function advanceBill(C, r) {
  const s = C.s, b = s.bill; if (!b?.stage) return 'next';
  if (b.stage === 'vote') return 'next';
  if (b.stage === 'committee') {
    if (b.stageDay < N(b).committee) { b.stageDay++; return 'stay'; }
    // the committee's vote: yours if you sat on it, otherwise the committee's own lean
    const rep = s.cmteReport && s.cmteReport.id === b.id ? s.cmteReport : null;
    const ok = rep ? rep.ok : (fit(b.party || 'IND', b.pos || {}) * 0.5 + 0.35 + (r() - 0.5) * 0.5) > 0;
    if (!ok) {
      C.log(`The ${b.title} died in committee.`, 'vote'); C.wire(`The ${b.title} dies in committee`, 'The Republic Record');
      s.statute.unshift({ title: b.title, day: s.day - 1, fate: 'died in committee' });
      return 'next';
    }
    if (!rep) { C.log(`The committee reported the ${b.title} to the floor.`, 'vote'); C.wire(`Committee sends the ${b.title} to the floor`, 'The Republic Record'); }
    b.stage = 'floor'; b.stageDay = 1; b.voteDay = s.day + N(b).floor; return 'stay';
  }
  if (b.stage === 'floor') {
    if (b.stageDay < N(b).floor) { b.stageDay++; return 'stay'; }
    b.stage = 'vote'; b.stageDay = 1; b.voteDay = s.day;
    C.wire(`The House votes today on the ${b.title}`, 'The Republic Record');
    return 'stay';
  }
  return 'next';
}
// the House carried it: to the Senate, which votes in a few days
export function toSenate(C, res, r) {
  const s = C.s, b = s.bill;
  const days = b.war ? 0 : 3 + Math.floor(r() * 3) + (b.stakes === 'landmark' ? 2 : 0);
  s.senateBill = { id: b.id, title: b.title, party: b.party, sponsor: b.sponsor, clauses: b.clauses || [], why: b.why || '', pos: b.pos, stakes: b.stakes,
    house: [res.aye, res.no], senate: res.senate, voteDay: s.day + days, done: false,
    // the bill as the House left it: its amendments and the text it was introduced with, and its number in the corpus
    ...AMD.carry(b) };
  return days;
}
// the Senate's own roll call on the bill it has had
export function senateVote(G, quiet) {
  const C = G.career, s = C.s, sb = s.senateBill; if (!sb || sb.done) return null;
  sb.done = true;
  // F3: recalculate each senator's vote fresh on the day of the Senate roll call
  const roster = G.seed?.senate || [];
  let sen;
  if (roster.length) {
    const rs = rng('senate-live:' + sb.id + ':' + s.day + ':' + worldSalt(G));
    const hTot = Math.max(1, (sb.house?.[0] || 0) + (sb.house?.[1] || 0));
    const margin = ((sb.house?.[0] || 0) - (sb.house?.[1] || 0)) / hTot;
    let aye = 0, no = 0;
    const roll = [];
    for (let i = 0; i < roster.length; i++) {
      const [sName, party] = roster[i];
      const l = fit(party, sb.pos) * 0.7 + (party === sb.party ? 0.30 : -0.08) + margin * 1.8 + ((s.approval ?? 60) - 60) / 360 + ((s.mood ?? 0) / 220) + (rs() - 0.5) * 0.72;
      const v = l > -0.02 ? 'y' : 'n';
      if (v === 'y') aye++; else no++;
      roll.push({ name: sName, party, v });
    }
    if (s.office === 'senate' && s.mySVote && s.mySVoteFor === sb.id) { if (s.mySVote === 'y') aye++; else no++; }
    sen = { aye, no, passed: aye > no, roll, recalcSenateRoll: true, day: s.day };
  } else {
    sen = { ...(sb.senate || { aye: 0, no: 0 }) };
    if (s.office === 'senate' && s.mySVote && s.mySVoteFor === sb.id) { if (s.mySVote === 'y') sen.aye++; else sen.no++; }
    sen.passed = sen.aye > sen.no;
  }
  const st = (s.statute || []).find((x) => x.text?.id === sb.id && x.fate === 'before the Senate');
  if (st) st.fate = sen.passed ? 'carried' : 'failed in the Senate';
  C.log(`The Senate ${sen.passed ? 'passed' : 'rejected'} the ${sb.title}, ${sen.aye} to ${sen.no}.`, 'vote');
  C.wire(sen.passed ? `Senate passes the ${sb.title}, ${sen.aye} to ${sen.no}` : `The ${sb.title} fails in the Senate, ${sen.aye} to ${sen.no}`, 'The Republic Record');
  if (sen.passed) {
    s.desk.push({ id: sb.id, title: sb.title, party: sb.party, sponsor: sb.sponsor, house: sb.house, senate: [sen.aye, sen.no], clauses: sb.clauses, note: sb.why, ...AMD.carry(sb) });
    const g = C.goal?.('desk'); if (g) { g.done = false; g.t = 'Sign or veto the acts on your desk'; } else if (['pres', 'sov'].includes(s.office) || !s.office) s.goals.unshift({ key: 'desk', t: `Sign or veto the ${sb.title}`, room: 'exec', done: false });
  }
  if (!quiet) { G.bus?.emit?.('notify', { from: 'The Senate', text: sen.passed ? `The Senate passes the ${sb.title}, ${sen.aye} to ${sen.no}. It goes to the desk${AMD.takenCount(sb) ? ' as the House amended it: ' + AMD.summary(sb).replace(/\.$/, '').toLowerCase() : ''}.` : `The Senate rejects the ${sb.title}, ${sen.aye} to ${sen.no}.` }); }
  s.senateBill = null;
  return sen;
}

// where a bill stands, as the steps of its road: each step done, the one it is on, and those still ahead
export function stageSteps(s, b = s.bill) {
  if (!b) return [];
  const P = N(b), res = s.whip?.result, st = b.stage || 'vote';
  const steps = [
    { k: 'intro', t: 'Introduced', d: b.introDay ? `day ${b.introDay}` : '' },
    { k: 'committee', t: 'Committee', d: P.committee ? `${P.committee} hearing days` : 'skipped' },
    { k: 'floor', t: 'Floor debate', d: P.floor ? `${P.floor} days` : 'skipped' },
    { k: 'vote', t: 'House roll call', d: res ? `${res.aye}\u2013${res.no}, ${res.passed ? 'carried' : 'fell'}` : `day ${b.voteDay ?? s.day}, ${b.voteHour > 12 ? b.voteHour - 12 + ' pm' : (b.voteHour || 17) + ' am'}` },
    { k: 'senate', t: 'Senate', d: res?.senate ? `${res.senate.aye}\u2013${res.senate.no}, ${res.senate.passed ? 'carried' : 'fell'}` : 'after the House' },
    { k: 'desk', t: 'The desk', d: 'signed or vetoed' },
  ];
  const at = res ? (res.passed ? (res.senate ? 5 : 4) : 3) : st === 'committee' ? 1 : st === 'floor' ? 2 : 3;
  steps.forEach((x, i) => { x.state = i < at ? 'done' : i === at ? 'now' : 'ahead'; if (res && !res.passed && i > 3) x.state = 'dead'; });
  if (st === 'committee' && steps[1].state === 'now') steps[1].d = `hearing day ${b.stageDay} of ${P.committee}`;
  if (st === 'floor' && steps[2].state === 'now') steps[2].d = `day ${b.stageDay} of ${P.floor}`;
  return steps;
}

export { referBillToCommittee, runCommitteeMarkup, generateFloorDebate, conveneConference, recordExecutiveVeto, attemptVetoOverride };
