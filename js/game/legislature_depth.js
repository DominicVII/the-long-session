// Deep Legislative Simulation: structured bill sections, committee referral & markup,
// amendments, whip counts, floor debate records, conference & veto overrides,
// persistent member voting histories, and caucus/leadership dynamics.
// Deterministic (0 Math.random), O(n) daily tick, bounded history arrays, legacy-save safe.
import { clamp, rng, dateOf } from '../util.js';
import { committeeOf, rosterOf } from './committees.js';
import * as AMD from './amend.js';

export const LEG_VERSION = 1;
const MAX_ROLLCALLS = 40;
const MAX_MEMBER_VOTES = 24;
const MAX_DEBATE_BILLS = 20;
const MAX_DEBATE_SPEECHES = 12;
const MAX_VETOES = 24;
const MAX_CONFERENCES = 20;
const MAX_REFERRALS = 32;

export const CAUCUSES = Object.freeze([
  { k: 'fiscal_hawks',       name: 'Fiscal Discipline Caucus',      partyBias: 'FED', axes: { econ: 45, wel: -35, def: 15, lib: -5 },  focus: 'balanced budgets, debt limits, and tariff discipline' },
  { k: 'commonwealth_labor', name: 'Commonwealth Labor Caucus',     partyBias: 'COM', axes: { econ: -40, wel: 55, lib: 25, def: -15 }, focus: 'wage floors, relief funds, and public works' },
  { k: 'coastal_trade',      name: 'Maritime & Trade Coalition',    partyBias: 'OWN', axes: { econ: 30, lib: 15, def: 10, wel: 5 },    focus: 'harbors, free navigation, and merchant credit' },
  { k: 'frontier_agrarians', name: 'Frontier & Agrarian Caucus',    partyBias: 'IND', axes: { econ: -15, wel: 30, lib: 10, def: 5 },   focus: 'grain prices, land grants, and rural rails' },
  { k: 'defense_realists',   name: 'National Defense Caucus',       partyBias: 'FED', axes: { def: 60, econ: 15, lib: -25, wel: -10 }, focus: 'naval readiness, garrisons, and frontier security' },
  { k: 'constitutionalists', name: 'Charter & Liberty Caucus',      partyBias: 'COM', axes: { lib: 55, def: -25, econ: -5, wel: 15 },  focus: 'charter limits, courts, and state autonomy' },
]);

const AXES = ['econ', 'lib', 'def', 'wel'];
const r2 = (v) => Math.round(v * 100) / 100;
const cap = (t) => { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); };
export function worldSalt(G) {
  const s = G?.career?.s;
  const seedNo = G?.seed?.from?.seedNo ?? s?.saveSeed ?? G?.seed?.you?.name ?? 0;
  return `${seedNo}:${Math.round(s?.approval ?? 60)}:${Math.round(s?.standing ?? 50)}:${Math.round(s?.mood ?? 0)}:${s?.leg?.rollCalls?.length ?? 0}`;
}

function dotFit(a, b) {
  if (!a || !b) return 0;
  let d = 0, na = 0, nb = 0;
  for (const k of AXES) {
    const x = a[k] || 0, y = b[k] || 0;
    d += x * y; na += x * x; nb += y * y;
  }
  return na && nb ? d / Math.sqrt(na * nb) : 0;
}

function membersList(G) {
  const seats = G?.career?.house?.seats;
  if (Array.isArray(seats) && seats.length) return seats;
  const people = G?.seed?.people || [];
  return people.filter((p) => p && (p.seat || p.role === 'rep' || p.role === 'member')).slice(0, 181);
}

export function caucusForMember(m) {
  if (!m) return CAUCUSES[0].k;
  const r = rng('caucus:' + String(m.id ?? m.name ?? '0'));
  const party = m.party || 'IND';
  let best = CAUCUSES[0].k, bestScore = -999;
  for (const c of CAUCUSES) {
    let sc = (c.partyBias === party ? 0.85 : 0) + (r() - 0.5) * 0.9;
    if (m.state && /port|coast|isle|bay|harbor/i.test(m.state) && c.k === 'coastal_trade') sc += 0.45;
    if (m.state && /west|north|plain|valley|farm/i.test(m.state) && c.k === 'frontier_agrarians') sc += 0.4;
    if (sc > bestScore) { bestScore = sc; best = c.k; }
  }
  return best;
}

function buildLeadership(G, leg) {
  const list = membersList(G);
  const byParty = { FED: [], COM: [], OWN: [], IND: [] };
  for (const m of list) (byParty[m.party] || byParty.IND).push(m);
  const partyOrder = Object.entries(byParty).sort((a, b) => b[1].length - a[1].length);
  const majParty = partyOrder[0]?.[0] || 'FED';
  const minParty = partyOrder[1]?.[0] || 'COM';
  const pickOfficer = (arr, idx, fallback) => {
    const p = arr[idx];
    return p ? { id: p.id, name: p.name, party: p.party, state: p.state || '' } : { id: null, name: fallback, party: majParty, state: '' };
  };
  const maj = byParty[majParty] || [];
  const min = byParty[minParty] || [];
  leg.leadership = {
    majorityParty: majParty,
    minorityParty: minParty,
    speaker: pickOfficer(maj, 0, 'The Speaker'),
    majorityLeader: pickOfficer(maj, 1, 'Majority Floor Leader'),
    majorityWhip: pickOfficer(maj, 2, 'Majority Whip'),
    minorityLeader: pickOfficer(min, 0, 'Minority Floor Leader'),
    minorityWhip: pickOfficer(min, 1, 'Minority Whip'),
    stability: Number.isFinite(leg.leadership?.stability) ? leg.leadership.stability : 72,
    revoltRisk: Number.isFinite(leg.leadership?.revoltRisk) ? leg.leadership.revoltRisk : 14,
    failedWhipStreak: Number.isFinite(leg.leadership?.failedWhipStreak) ? leg.leadership.failedWhipStreak : 0,
  };
}

function buildCaucuses(G, leg) {
  const list = membersList(G);
  const prev = leg.caucuses || {};
  const next = {};
  for (const c of CAUCUSES) {
    const members = list.filter((m) => caucusForMember(m) === c.k);
    const old = prev[c.k];
    const chair = members[0] ? { id: members[0].id, name: members[0].name, party: members[0].party, state: members[0].state || '' } : null;
    const whip = members[1] ? { id: members[1].id, name: members[1].name, party: members[1].party, state: members[1].state || '' } : null;
    next[c.k] = {
      k: c.k,
      name: c.name,
      partyBias: c.partyBias,
      focus: c.focus,
      size: members.length,
      chair,
      whip,
      cohesion: Number.isFinite(old?.cohesion) ? old.cohesion : 68,
      leverage: clamp(Math.round((members.length / Math.max(1, list.length)) * 180 + (old?.cohesion ?? 68) * 0.25), 10, 100),
      lastStance: old?.lastStance || null,
    };
  }
  leg.caucuses = next;
}

export function ensureLegislature(G) {
  const s = G?.career?.s;
  if (!s) return null;
  const leg = (s.leg && typeof s.leg === 'object') ? s.leg : (s.leg = {});
  leg.v = LEG_VERSION;
  if (!leg.memberRecords || typeof leg.memberRecords !== 'object') leg.memberRecords = {};
  if (!Array.isArray(leg.rollCalls)) leg.rollCalls = [];
  if (!leg.referrals || typeof leg.referrals !== 'object') leg.referrals = {};
  if (!leg.debates || typeof leg.debates !== 'object') leg.debates = {};
  if (!Array.isArray(leg.vetoes)) leg.vetoes = [];
  if (!Array.isArray(leg.conferences)) leg.conferences = [];
  if (!Array.isArray(leg.deals)) leg.deals = [];
  if (!Array.isArray(leg.autonomousLog)) leg.autonomousLog = [];
  if (!Number.isFinite(leg.reportSeq)) leg.reportSeq = 1;
  if (!Number.isFinite(leg.lastDay)) leg.lastDay = s.day || 1;
  if (!leg.caucuses || !Object.keys(leg.caucuses).length) buildCaucuses(G, leg);
  if (!leg.leadership || !leg.leadership.speaker) buildLeadership(G, leg);
  return leg;
}

export function ensureMemberRecord(G, m) {
  const leg = ensureLegislature(G);
  if (!leg || !m || m.id == null) return null;
  const key = String(m.id);
  let rec = leg.memberRecords[key];
  if (!rec) {
    const r = rng('mrec:' + key);
    rec = leg.memberRecords[key] = {
      id: m.id,
      name: m.name || 'Representative',
      party: m.party || 'IND',
      state: m.state || '',
      caucus: caucusForMember(m),
      votes: [],
      partyLoyalty: r2(0.68 + r() * 0.24),
      sovereignAlignment: r2((r() - 0.5) * 0.4),
      maverickScore: r2(0.08 + r() * 0.22),
      favorsOwed: 0,
      grudges: {},
      billsSponsored: 0,
    };
  }
  return rec;
}

// Persistent voting history & caucus modifier applied to House member leans (bounded -0.22..+0.22)
export function memberVoteModifier(G, member, bill) {
  const leg = ensureLegislature(G);
  if (!leg || !member || !bill) return 0;
  const rec = leg.memberRecords[String(member.id)];
  if (!rec) return 0;
  const caucusDef = CAUCUSES.find((c) => c.k === rec.caucus);
  const caucusFit = caucusDef && bill.pos ? dotFit(caucusDef.axes, bill.pos) * 0.10 : 0;
  const loyaltyPull = (bill.party && member.party === bill.party)
    ? (rec.partyLoyalty - 0.5) * 0.14
    : (bill.party ? -(rec.partyLoyalty - 0.5) * 0.08 : 0);
  // Past votes on the same domain create policy consistency
  let domainBias = 0;
  if (bill.domain && rec.votes.length) {
    const same = rec.votes.filter((v) => v.domain === bill.domain);
    if (same.length) {
      const ayes = same.filter((v) => v.v === 'y').length;
      domainBias = ((ayes / same.length) - 0.5) * 0.09;
    }
  }
  const sponsorKey = String(bill.sponsor || '');
  const grudge = sponsorKey && rec.grudges?.[sponsorKey] ? -clamp(rec.grudges[sponsorKey] * 0.03, 0, 0.10) : 0;
  const favor = clamp((rec.favorsOwed || 0) * 0.03, -0.06, 0.09);
  return r2(clamp(caucusFit + loyaltyPull + domainBias + grudge + favor, -0.22, 0.22));
}

export function recordRollCall(G, bill, result) {
  const leg = ensureLegislature(G);
  if (!leg || !bill || !result) return null;
  const day = G.career?.s?.day || 1;
  const list = Array.isArray(result.list) ? result.list : [];
  const partyTally = {};
  const caucusTally = {};

  for (const row of list) {
    if (!row || row.id === 'you' || row.id == null) continue;
    const p = row.party || 'IND';
    (partyTally[p] ||= { aye: 0, no: 0 })[row.v === 'y' ? 'aye' : 'no']++;
    const rec = ensureMemberRecord(G, row);
    if (!rec) continue;
    const ck = rec.caucus;
    (caucusTally[ck] ||= { aye: 0, no: 0 })[row.v === 'y' ? 'aye' : 'no']++;
    rec.votes.unshift({
      billId: bill.id,
      title: bill.title || 'Act',
      domain: bill.domain || '',
      day,
      v: row.v,
      passed: !!result.passed,
      partyBill: bill.party || null,
    });
    if (rec.votes.length > MAX_MEMBER_VOTES) rec.votes.length = MAX_MEMBER_VOTES;

    // Recompute loyalty & maverick scores from bounded history
    let withParty = 0, partyVotes = 0;
    for (const hv of rec.votes) {
      if (hv.partyBill) {
        partyVotes++;
        const expected = hv.partyBill === rec.party ? 'y' : 'n';
        if (hv.v === expected) withParty++;
      }
    }
    if (partyVotes > 0) {
      rec.partyLoyalty = r2(clamp(withParty / partyVotes, 0.15, 0.98));
      rec.maverickScore = r2(clamp(1 - rec.partyLoyalty, 0.02, 0.85));
    }
    // Sovereign alignment tracks agreement with player's declared/cast vote if present
    const myV = G.career?.s?.myVote;
    if (myV === 'y' || myV === 'n') {
      const delta = row.v === myV ? 0.06 : -0.05;
      rec.sovereignAlignment = r2(clamp((rec.sovereignAlignment || 0) + delta, -1, 1));
    }
    // Grudges when a bill they opposed passes sharply
    if (row.v === 'n' && result.passed && bill.sponsor) {
      const sk = String(bill.sponsor);
      rec.grudges[sk] = clamp((rec.grudges[sk] || 0) + 1, 0, 5);
      const gk = Object.keys(rec.grudges);
      if (gk.length > 8) delete rec.grudges[gk[0]];
    }
  }

  // Update caucus cohesion & leadership stability
  for (const [ck, t] of Object.entries(caucusTally)) {
    const c = leg.caucuses[ck];
    if (!c) continue;
    const tot = t.aye + t.no;
    if (tot > 0) {
      const unity = Math.max(t.aye, t.no) / tot;
      c.cohesion = Math.round(clamp(c.cohesion * 0.75 + unity * 100 * 0.25, 25, 99));
      c.lastStance = t.aye >= t.no ? 'aye' : 'no';
    }
  }
  if (leg.leadership) {
    const maj = leg.leadership.majorityParty;
    const majBill = bill.party === maj;
    if (majBill && !result.passed) {
      leg.leadership.failedWhipStreak = (leg.leadership.failedWhipStreak || 0) + 1;
      leg.leadership.stability = clamp(leg.leadership.stability - 8, 15, 100);
      leg.leadership.revoltRisk = clamp(leg.leadership.revoltRisk + 10, 0, 95);
    } else if (majBill && result.passed) {
      leg.leadership.failedWhipStreak = 0;
      leg.leadership.stability = clamp(leg.leadership.stability + 3, 15, 100);
      leg.leadership.revoltRisk = clamp(leg.leadership.revoltRisk - 4, 0, 95);
    }
  }

  const entry = {
    billId: bill.id,
    title: bill.title || 'Act',
    domain: bill.domain || '',
    party: bill.party || null,
    sponsor: bill.sponsor || null,
    day,
    aye: result.aye,
    no: result.no,
    passed: !!result.passed,
    senate: result.senate ? { aye: result.senate.aye, no: result.senate.no, passed: !!result.senate.passed } : null,
    partyTally,
    caucusTally,
  };
  leg.rollCalls.unshift(entry);
  if (leg.rollCalls.length > MAX_ROLLCALLS) leg.rollCalls.length = MAX_ROLLCALLS;
  return entry;
}

// Live Whip Count sheet for the current or specified bill
export function whipCount(G, bill = G?.career?.s?.bill) {
  const leg = ensureLegislature(G);
  const house = G?.career?.house;
  if (!leg || !house || !bill) return null;
  const seats = house.seats || [];
  const leans = house.lean || [];
  let firmAye = 0, leanAye = 0, undecided = 0, leanNo = 0, firmNo = 0;
  const byParty = {};
  const byCaucus = {};
  const swings = [];

  for (let i = 0; i < seats.length; i++) {
    const st = seats[i];
    const mod = memberVoteModifier(G, st, bill);
    const L = (leans[i] ?? 0) + mod * 0.5;
    const p = st.party || 'IND';
    const ck = leg.memberRecords[String(st.id)]?.caucus || caucusForMember(st);
    const bp = (byParty[p] ||= { aye: 0, no: 0, und: 0 });
    const bc = (byCaucus[ck] ||= { name: leg.caucuses[ck]?.name || ck, aye: 0, no: 0, und: 0 });

    if (L >= 0.22) { firmAye++; bp.aye++; bc.aye++; }
    else if (L >= 0.05) { leanAye++; bp.aye++; bc.aye++; }
    else if (L <= -0.22) { firmNo++; bp.no++; bc.no++; }
    else if (L <= -0.05) { leanNo++; bp.no++; bc.no++; }
    else { undecided++; bp.und++; bc.und++; }

    if (Math.abs(L) < 0.16) {
      const rec = leg.memberRecords[String(st.id)];
      swings.push({
        id: st.id,
        name: st.name,
        party: p,
        state: st.state || '',
        caucus: leg.caucuses[ck]?.name || ck,
        lean: r2(L),
        loyalty: rec?.partyLoyalty ?? 0.75,
        ask: L < 0 ? 'district carve-out or sunset clause' : 'committee assurance on implementation',
      });
    }
  }
  swings.sort((a, b) => Math.abs(a.lean) - Math.abs(b.lean));
  const total = seats.length;
  const neededToPass = Math.floor(total / 2) + 1;
  const projectedAye = firmAye + leanAye + Math.round(undecided * 0.5);
  return {
    billId: bill.id,
    title: bill.title,
    total,
    neededToPass,
    firmAye,
    leanAye,
    undecided,
    leanNo,
    firmNo,
    projectedAye,
    projectedNo: total - projectedAye,
    projectedMargin: projectedAye - (total - projectedAye),
    likelyPasses: projectedAye >= neededToPass,
    byParty,
    byCaucus,
    keySwingMembers: swings.slice(0, 8),
  };
}

// Committee referral & markup
export function referBillToCommittee(G, bill = G?.career?.s?.bill) {
  const leg = ensureLegislature(G);
  if (!leg || !bill) return null;
  const key = String(bill.id ?? bill.title);
  if (leg.referrals[key]) return leg.referrals[key];
  const day = G.career?.s?.day || 1;
  const primary = committeeOf(bill);
  const roster = rosterOf(G, primary.k);
  const sessionNo = Math.max(1, Math.floor((day - 1) / 365) + 1);
  const reportNo = `H. Rept. ${sessionNo}-${leg.reportSeq++}`;
  const ref = {
    billId: bill.id,
    title: bill.title,
    committeeKey: primary.k,
    committeeName: primary.t,
    chair: roster.chair ? { id: roster.chair.id, name: roster.chair.name, party: roster.chair.party } : null,
    referredDay: day,
    reportNo,
    stage: 'referred',
    reading: 1,
    readingLog: [{ reading: 1, label: 'First Reading (Introduction & Referral)', day }],
    clotureInvoked: false,
    hearingHeld: false,
    markupAmendments: [],
    committeeVote: null,
    reportedDisposition: null,
    dischargeSignatures: 0,
    dischargeRequired: Math.floor((G.career?.house?.seats?.length || 181) / 2) + 1,
  };
  leg.referrals[key] = ref;
  const keys = Object.keys(leg.referrals);
  if (keys.length > MAX_REFERRALS) delete leg.referrals[keys[0]];
  bill.committeeReportNo = reportNo;
  return ref;
}

export function runCommitteeMarkup(G, bill = G?.career?.s?.bill) {
  const leg = ensureLegislature(G);
  if (!leg || !bill) return null;
  const ref = referBillToCommittee(G, bill);
  if (ref.stage === 'reported') return ref;
  const day = G.career?.s?.day || 1;
  const r = rng('markup:' + String(bill.id) + ':' + day + ':' + worldSalt(G));
  const roster = rosterOf(G, ref.committeeKey);
  const members = roster.members?.length ? roster.members : membersList(G).slice(0, 19);
  const size = Math.max(11, Math.min(23, members.length));
  ref.hearingHeld = true;

  // Deterministic markup amendment proposals (1 to 2)
  const templates = [
    { kind: 'sunset', text: 'a three-session sunset and mandatory Treasury audit clause', leanShift: 0.04 },
    { kind: 'oversight', text: 'annual reporting to the Committee by the responsible Secretary', leanShift: 0.03 },
    { kind: 'exemption', text: 'a small-county compliance grace period of ninety days', leanShift: 0.05 },
    { kind: 'cap', text: 'a statutory ceiling on administrative overhead at four percent', leanShift: 0.04 },
  ];
  const nAmends = 1 + (r() > 0.45 ? 1 : 0);
  ref.markupAmendments = [];
  for (let i = 0; i < nAmends; i++) {
    const tpl = templates[Math.floor(r() * templates.length)];
    const mover = members[Math.min(members.length - 1, 1 + i)] || { name: 'the Ranking Member', party: 'COM' };
    const aye = Math.max(2, Math.min(size - 1, Math.round(size * (0.42 + r() * 0.34))));
    const no = size - aye;
    const adopted = aye > no;
    const aRec = {
      id: `cmte-${bill.id}-${i + 1}`,
      kind: tpl.kind,
      clause: tpl.text,
      mover: mover.name,
      party: mover.party,
      aye,
      no,
      adopted,
      day,
    };
    ref.markupAmendments.push(aRec);
    if (adopted && G.career) {
      try {
        AMD.enter(G.career, bill, { clause: tpl.text, who: mover.name, where: 'committee', outcome: 'adopted', day });
      } catch { /* fallback if bill shape minimal */ }
    }
  }

  // Final committee vote to report
  let cAye = 0, cNo = 0;
  for (let i = 0; i < size; i++) {
    const m = members[i];
    const base = m && bill.party && m.party === bill.party ? 0.68 : 0.36;
    const mod = m ? memberVoteModifier(G, m, bill) : 0;
    if (r() < clamp(base + mod, 0.12, 0.92)) cAye++; else cNo++;
  }
  const favorable = cAye >= cNo;
  ref.committeeVote = { aye: cAye, no: cNo, day };
  ref.stage = 'reported';
  ref.reading = 2;
  (ref.readingLog ||= []).push({ reading: 2, label: 'Second Reading (Committee Report & Floor Amendment)', day });
  ref.reportedDisposition = favorable
    ? (ref.markupAmendments.some((a) => a.adopted) ? 'reported favorably with amendments' : 'reported favorably')
    : 'reported unfavorably without recommendation';
  bill.committeeDisposition = ref.reportedDisposition;
  return ref;
}

export function proposeFloorAmendment(G, bill, spec = {}) {
  const leg = ensureLegislature(G);
  if (!leg || !bill) return null;
  const day = G.career?.s?.day || 1;
  const ref = referBillToCommittee(G, bill);
  const id = `flr-${bill.id}-${(ref.floorAmendments?.length || 0) + 1}`;
  const amend = {
    id,
    clause: spec.clause || 'a requirement for public quarterly accounting under this Act',
    mover: spec.mover || G.seed?.you?.name || 'the Sponsor',
    party: spec.party || G.seed?.you?.party || bill.party || 'IND',
    where: spec.where || 'floor',
    day,
    status: 'pending',
    aye: 0,
    no: 0,
  };
  (ref.floorAmendments ||= []).push(amend);
  if (ref.floorAmendments.length > 12) ref.floorAmendments.shift();
  return amend;
}

export function voteFloorAmendment(G, bill, amendId) {
  const leg = ensureLegislature(G);
  if (!leg || !bill) return null;
  const ref = referBillToCommittee(G, bill);
  const amend = (ref.floorAmendments || []).find((a) => a.id === amendId);
  if (!amend) return null;
  const day = G.career?.s?.day || 1;
  const r = rng('flramend:' + amend.id + ':' + day + ':' + worldSalt(G));
  const seats = membersList(G);
  let aye = 0, no = 0;
  for (const m of seats) {
    const sameParty = m.party === amend.party ? 0.24 : -0.10;
    const mod = memberVoteModifier(G, m, bill);
    if (r() < clamp(0.48 + sameParty + mod * 0.5, 0.1, 0.9)) aye++; else no++;
  }
  const adopted = aye > no;
  amend.aye = aye;
  amend.no = no;
  amend.status = adopted ? 'adopted' : 'rejected';
  if (G.career) {
    try {
      AMD.enter(G.career, bill, {
        clause: amend.clause,
        who: amend.mover,
        where: amend.where,
        outcome: adopted ? 'adopted' : 'refused',
        day,
      });
    } catch { /* ignore */ }
  }
  return amend;
}

// Floor debate Congressional Record generator (deterministic, bounded)
export function generateFloorDebate(G, bill = G?.career?.s?.bill, opt = {}) {
  const leg = ensureLegislature(G);
  if (!leg || !bill) return [];
  const key = String(bill.id ?? bill.title);
  if (leg.debates[key] && !opt.force) return leg.debates[key];
  const day = G.career?.s?.day || 1;
  const r = rng('debate:' + key + ':' + day + ':' + worldSalt(G));
  const ref = referBillToCommittee(G, bill);
  const wc = whipCount(G, bill);
  const lead = leg.leadership || {};
  const title = bill.title || 'the measure';
  const domain = bill.domain || 'public administration';
  const clauses = bill.clauses || [];
  const leadClause = clauses[0] ? AMD.clauseText(clauses[0]) : 'its principal provisions';

  const speeches = [
    {
      day, chamber: 'House', role: 'Chair',
      speaker: ref.chair?.name || lead.majorityLeader?.name || 'The Committee Chair',
      party: ref.chair?.party || lead.majorityParty || 'FED',
      stance: 'for',
      text: `Mr. Speaker, ${ref.reportNo} reports ${title} from the Committee on ${ref.committeeName} (${ref.reportedDisposition || 'for floor consideration'}). The condition of ${domain} requires clear statutory authority, beginning with ${leadClause}.`,
    },
    {
      day, chamber: 'House', role: 'Minority Leader',
      speaker: lead.minorityLeader?.name || 'The Minority Leader',
      party: lead.minorityParty || 'COM',
      stance: 'against',
      text: `Mr. Speaker, I reserve the balance of my time. While every member recognizes the urgency of ${domain}, this bill reaches too far without sufficient safeguards for the counties and the Treasury.`,
    },
  ];

  // Add 2-3 caucus spokespersons
  const caucusKeys = Object.keys(leg.caucuses || {});
  for (let i = 0; i < Math.min(3, caucusKeys.length); i++) {
    const ck = caucusKeys[Math.floor(r() * caucusKeys.length)];
    const c = leg.caucuses[ck];
    if (!c?.chair) continue;
    const cTally = wc?.byCaucus?.[ck];
    const forBill = cTally ? cTally.aye >= cTally.no : r() > 0.5;
    speeches.push({
      day, chamber: 'House', role: c.name,
      speaker: c.chair.name,
      party: c.chair.party,
      state: c.chair.state,
      stance: forBill ? 'for' : 'against',
      text: forBill
        ? `Speaking for the ${c.name} (${c.size} members), we stand behind ${title} because it honors our commitment to ${c.focus}.`
        : `The ${c.name} cannot endorse ${title} as drafted; our members were sent here to defend ${c.focus}, and we urge a no vote unless amended.`,
    });
  }

  // Closing floor manager yield-back
  speeches.push({
    day, chamber: 'House', role: 'Majority Whip',
    speaker: lead.majorityWhip?.name || 'The Majority Whip',
    party: lead.majorityParty || 'FED',
    stance: 'for',
    text: `Mr. Speaker, the debate has been thorough and the record is complete. I move the previous question and ask for the yeas and nays on ${title}.`,
  });

  leg.debates[key] = speeches.slice(0, MAX_DEBATE_SPEECHES);
  const dKeys = Object.keys(leg.debates);
  if (dKeys.length > MAX_DEBATE_BILLS) delete leg.debates[dKeys[0]];
  return leg.debates[key];
}

// Conference Committee (reconciling House & Senate versions)
export function conveneConference(G, bill, opts = {}) {
  const leg = ensureLegislature(G);
  if (!leg || !bill) return null;
  const day = G.career?.s?.day || 1;
  const r = rng('conf:' + String(bill.id) + ':' + day + ':' + worldSalt(G));
  const ref = referBillToCommittee(G, bill);
  const lead = leg.leadership || {};
  const houseClauses = (opts.houseClauses || bill.clauses || []).slice();
  const senateAddition = opts.senateAmendment || 'a Senate joint oversight commission with biennial review';
  const adoptedSenate = r() > 0.35;
  const finalClauses = adoptedSenate ? [...houseClauses, senateAddition] : houseClauses;

  const report = {
    billId: bill.id,
    title: bill.title,
    day,
    conferees: {
      house: [ref.chair?.name || lead.majorityLeader?.name || 'House Manager', lead.minorityLeader?.name || 'Ranking Conferee'],
      senate: ['Senate Floor Manager', 'Senate Ranking Conferee'],
    },
    senateAmendment: senateAddition,
    compromise: adoptedSenate
      ? 'House recedes to Senate amendment with clarifying oversight language'
      : 'Senate recedes from its amendment; House text adopted as engrossed',
    finalClauses,
    houseConcur: { aye: 0, no: 0, passed: true },
    senateConcur: { aye: 0, no: 0, passed: true },
  };
  const hTotal = Math.max(100, membersList(G).length || 181);
  const hAye = Math.round(hTotal * (0.53 + r() * 0.16));
  const sTotal = Math.max(20, (G.seed?.senate || []).length || 40);
  const sAye = Math.round(sTotal * (0.54 + r() * 0.18));
  report.houseConcur = { aye: hAye, no: hTotal - hAye, passed: hAye > hTotal - hAye };
  report.senateConcur = { aye: sAye, no: sTotal - sAye, passed: sAye > sTotal - sAye };
  report.adopted = report.houseConcur.passed && report.senateConcur.passed;
  if (report.adopted && adoptedSenate && Array.isArray(bill.clauses) && !bill.clauses.includes(senateAddition)) {
    bill.clauses.push(senateAddition);
  }
  bill.conferenceReport = report;
  leg.conferences.unshift(report);
  if (leg.conferences.length > MAX_CONFERENCES) leg.conferences.length = MAX_CONFERENCES;
  return report;
}

// Executive Veto & 2/3 Supermajority Override
export function recordExecutiveVeto(G, bill, reason = '') {
  const leg = ensureLegislature(G);
  if (!leg || !bill) return null;
  const day = G.career?.s?.day || 1;
  const entry = {
    billId: bill.id,
    title: bill.title || 'Act',
    party: bill.party || null,
    domain: bill.domain || '',
    vetoDay: day,
    reason: reason || `Returned without signature: the measure exceeds prudent fiscal and constitutional bounds on ${bill.domain || 'the Republic'}.`,
    overrideAttempted: false,
    overridden: false,
    houseOverride: null,
    senateOverride: null,
  };
  leg.vetoes.unshift(entry);
  if (leg.vetoes.length > MAX_VETOES) leg.vetoes.length = MAX_VETOES;
  return entry;
}

export function attemptVetoOverride(G, bill) {
  const leg = ensureLegislature(G);
  if (!leg || !bill) return null;
  const day = G.career?.s?.day || 1;
  let entry = leg.vetoes.find((v) => v.billId === bill.id);
  if (!entry) entry = recordExecutiveVeto(G, bill);
  const r = rng('override:' + String(bill.id) + ':' + day + ':' + worldSalt(G));
  const seats = membersList(G);
  const hTotal = seats.length || 181;
  const hNeed = Math.ceil((hTotal * 2) / 3);
  let hAye = 0;
  for (const m of seats) {
    const rec = ensureMemberRecord(G, m);
    const sovAlign = rec?.sovereignAlignment ?? 0;
    const partyPush = bill.party && m.party === bill.party ? 0.25 : -0.12;
    const base = 0.56 + partyPush - sovAlign * 0.25 + memberVoteModifier(G, m, bill) * 0.4;
    if (r() < clamp(base, 0.08, 0.94)) hAye++;
  }
  const hPassed = hAye >= hNeed;

  const sen = G.seed?.senate || [];
  const sTotal = sen.length || 40;
  const sNeed = Math.ceil((sTotal * 2) / 3);
  let sAye = 0;
  for (let i = 0; i < sTotal; i++) {
    const sp = sen[i]?.[1] || 'IND';
    const base = 0.55 + (bill.party && sp === bill.party ? 0.22 : -0.10) + (hPassed ? 0.08 : -0.12);
    if (r() < clamp(base, 0.10, 0.92)) sAye++;
  }
  const sPassed = hPassed && sAye >= sNeed;

  entry.overrideAttempted = true;
  entry.overrideDay = day;
  entry.houseOverride = { aye: hAye, no: hTotal - hAye, needed: hNeed, passed: hPassed };
  entry.senateOverride = { aye: sAye, no: sTotal - sAye, needed: sNeed, passed: sPassed };
  entry.overridden = hPassed && sPassed;

  if (entry.overridden && G.career?.s) {
    const st = G.career.s.statute || (G.career.s.statute = []);
    const idx = st.findIndex((x) => x?.text?.id === bill.id || x?.title === bill.title);
    if (idx >= 0) st[idx] = { ...st[idx], fate: 'overridden', overrideDay: day };
  }
  return entry;
}

// Structured statutory sections metadata for billtext.js
export function structuredBillSections(G, bill) {
  if (!bill) return null;
  const day = G?.career?.s?.day || 1;
  const sessionNo = Math.max(1, Math.floor((day - 1) / 365) + 1);
  const leg = G?.career?.s ? ensureLegislature(G) : null;
  const ref = leg ? (leg.referrals[String(bill.id ?? bill.title)] || null) : null;
  const clauses = (bill.clauses || []).map((c, idx) => ({
    secNo: idx + 4,
    amended: AMD.isAmendClause(c),
    text: AMD.clauseText(c),
    subsections: [
      { label: '(a)', text: `General Authority.—The responsible Secretary shall carry out ${AMD.clauseText(c).replace(/\.$/, '')}.` },
      { label: '(b)', text: 'Standards and Accounting.—All obligations incurred under subsection (a) shall be published in the quarterly Treasury Register.' },
    ],
  }));
  return {
    citation: `H.R. ${bill.id || 1}`,
    publicLaw: bill.house ? `P.L. ${sessionNo}-${bill.id || 1}` : null,
    sessionNo,
    reportNo: ref?.reportNo || bill.committeeReportNo || null,
    committeeDisposition: ref?.reportedDisposition || bill.committeeDisposition || null,
    conferenceReport: bill.conferenceReport || null,
    clauses,
    severability: 'If any provision of this Act, or the application thereof to any person or circumstance, is held invalid, the remainder of this Act shall not be affected thereby.',
  };
}

// Daily O(n) tick for legislative dynamics + autonomous legislators/party leaders
export function legislatureDay(G) {
  const leg = ensureLegislature(G);
  if (!leg) return null;
  const day = G.career?.s?.day || 1;
  if (leg.lastDay === day) return leg;
  leg.lastDay = day;
  const r = rng('legday:' + day + ':' + worldSalt(G));
  for (const c of Object.values(leg.caucuses || {})) {
    const drift = (68 - c.cohesion) * 0.04 + (r() - 0.5) * 2.2;
    c.cohesion = Math.round(clamp(c.cohesion + drift, 25, 99));
  }
  if (leg.leadership) {
    const avgCoh = Object.values(leg.caucuses || {}).reduce((a, c) => a + c.cohesion, 0) / Math.max(1, Object.keys(leg.caucuses || {}).length);
    leg.leadership.stability = Math.round(clamp(leg.leadership.stability + (avgCoh - 65) * 0.05 + (r() - 0.5) * 1.5, 15, 100));
    leg.leadership.revoltRisk = Math.round(clamp(100 - leg.leadership.stability + (leg.leadership.failedWhipStreak || 0) * 6, 0, 95));
  }
  try { autonomousLegislatureTick(G, leg, day); } catch (e) { /* safe */ }
  return leg;
}

// ---- Mason's Manual of Legislative Procedure: Quorum, Readings & Cloture ----
export function checkQuorum(G, chamber = 'house') {
  const day = G?.career?.s?.day || 1;
  const r = rng('quorum:' + chamber + ':' + day + ':' + worldSalt(G));
  const total = chamber === 'senate'
    ? Math.max(20, (G?.seed?.senate || []).length || 40)
    : Math.max(50, (G?.career?.house?.seats || []).length || 181);
  const required = Math.floor(total / 2) + 1;
  // Deterministic attendance (82%..96% on sitting days)
  const present = Math.min(total, Math.max(required, Math.round(total * (0.82 + r() * 0.14))));
  return { chamber, total, required, present, quorumMet: present >= required };
}

export function advanceReading(G, bill, targetReading = 3) {
  const ref = referBillToCommittee(G, bill);
  if (!ref) return null;
  const day = G?.career?.s?.day || 1;
  const labels = {
    1: 'First Reading (Introduction & Referral)',
    2: 'Second Reading (Floor Debate & Amendment)',
    3: 'Third Reading (Engrossment & Final Passage)',
  };
  ref.reading = Math.max(ref.reading || 1, Math.min(3, targetReading));
  ref.readingLog ||= [];
  if (!ref.readingLog.some((x) => x.reading === ref.reading)) {
    ref.readingLog.push({ reading: ref.reading, label: labels[ref.reading] || 'Reading', day });
  }
  return ref;
}

export function invokeCloture(G, bill, chamber = 'senate') {
  const leg = ensureLegislature(G);
  if (!leg || !bill) return null;
  const ref = referBillToCommittee(G, bill);
  const day = G?.career?.s?.day || 1;
  const r = rng('cloture:' + chamber + ':' + String(bill.id) + ':' + day + ':' + worldSalt(G));
  const q = checkQuorum(G, chamber);
  // Senate cloture requires 3/5 supermajority of seated senators; House previous question requires simple majority
  const needed = chamber === 'senate' ? Math.ceil(q.total * 0.6) : Math.floor(q.present / 2) + 1;
  const aye = Math.min(q.present, Math.round(q.present * (0.56 + r() * 0.22)));
  const no = q.present - aye;
  const invoked = q.quorumMet && aye >= needed;
  ref.clotureInvoked = invoked;
  ref.clotureRecord = { chamber, day, aye, no, needed, quorumPresent: q.present, invoked, rule: chamber === 'senate' ? 'Three-fifths Cloture' : 'Previous Question' };
  if (invoked) advanceReading(G, bill, 3);
  return ref.clotureRecord;
}

// ---- Autonomous Daily Agency: Legislators, Caucus Chairs & Party Leaders ----
const MAX_AUTO_LOG = 80;
const MAX_LEG_AUTO = 48;
const MAX_DEALS = 24;

export function recordAutonomousEvent(G, entry) {
  const s = G?.career?.s;
  if (!s || !entry) return null;
  if (!Array.isArray(s.autonomousLog)) s.autonomousLog = [];
  const rec = {
    day: entry.day ?? s.day ?? 1,
    arena: entry.arena || 'world',
    actor: String(entry.actor || 'Actor').slice(0, 80),
    action: String(entry.action || '').slice(0, 160),
    why: String(entry.why || '').slice(0, 180),
  };
  s.autonomousLog.unshift(rec);
  if (s.autonomousLog.length > MAX_AUTO_LOG) s.autonomousLog.length = MAX_AUTO_LOG;
  return rec;
}

export function getAutonomousChronicle(G, limit = 30) {
  const list = G?.career?.s?.autonomousLog;
  return Array.isArray(list) ? list.slice(0, limit) : [];
}

const AUTO_BILL_TEMPLATES = Object.freeze({
  fiscal_hawks:       { title: 'Treasury Debt Discipline Act',      domain: 'treasury',  clauses: ['cap annual discretionary appropriations at current revenue', 'require a balanced-budget audit before new borrowing'] },
  commonwealth_labor: { title: 'Commonwealth Relief & Wages Act',   domain: 'relief',    clauses: ['index county winter relief funds to grain prices', 'establish a public works wage floor across the provinces'] },
  coastal_trade:      { title: 'Free Harbours & Tonnage Act',       domain: 'commerce',  clauses: ['reduce coastal wharfage dues for domestic merchant vessels', 'fund channel dredging at the principal river ports'] },
  frontier_agrarians: { title: 'Frontier Grain & Rail Credit Act',  domain: 'land',      clauses: ['extend low-interest harvest credit to frontier counties', 'regulate freight rates on rural rail spurs'] },
  defense_realists:   { title: 'Garrison & Naval Readiness Act',    domain: 'defense',   clauses: ['modernize coastal artillery batteries and dockyard stores', 'fund officer staff exercises along the northern frontier'] },
  constitutionalists: { title: 'Charter Safeguards & Courts Act',   domain: 'justice',   clauses: ['require judicial review of emergency executive requisitions', 'guarantee county assembly representation on federal boards'] },
});

export function autonomousLegislatureTick(G, leg = ensureLegislature(G), day = G?.career?.s?.day || 1) {
  if (!leg || !G?.career?.s) return [];
  const s = G.career.s;
  const r = rng('legauto:' + day + ':' + worldSalt(G));
  const events = [];
  const caucusList = Object.values(leg.caucuses || {});
  if (!caucusList.length) return events;

  // 1. Caucus chair drafts & introduces an autonomous bill into the hopper if hopper has room
  s.hopper ||= [];
  if (s.hopper.length < 5 && r() < 0.34) {
    const c = caucusList[Math.floor(r() * caucusList.length)];
    const tpl = AUTO_BILL_TEMPLATES[c.k] || AUTO_BILL_TEMPLATES.coastal_trade;
    const sponsorName = c.chair?.name || c.name;
    const billId = 700 + ((day * 7 + Math.floor(r() * 90)) % 8000);
    const newBill = {
      id: billId,
      title: tpl.title,
      party: c.partyBias,
      domain: tpl.domain,
      sponsor: sponsorName,
      state: c.chair?.state || 'Esopus',
      introDay: day,
      pos: CAUCUSES.find((x) => x.k === c.k)?.axes || { econ: 0, lib: 0, def: 0, wel: 0 },
      clauses: [...tpl.clauses],
      why: `advanced by the ${c.name} to pursue ${c.focus}`,
      autonomous: true,
    };
    s.hopper.push(newBill);
    referBillToCommittee(G, newBill);
    const ev = {
      day, arena: 'legislature', actor: sponsorName,
      action: `Introduced "${newBill.title}" (H.R. ${billId}) and referred it to committee`,
      why: `The ${c.name} prioritized ${c.focus} with ${c.cohesion}% caucus cohesion.`,
    };
    events.push(ev);
  }

  // 2. Coalition-building & vote-trading (logrolling) between two caucuses
  if (caucusList.length >= 2 && r() < 0.40) {
    const a = caucusList[Math.floor(r() * caucusList.length)];
    let b = caucusList[Math.floor(r() * caucusList.length)];
    if (b.k === a.k) b = caucusList[(caucusList.indexOf(a) + 1) % caucusList.length];
    const deal = {
      id: `DEAL-${day}-${a.k}-${b.k}`,
      day,
      caucusA: a.k,
      caucusB: b.k,
      status: 'active',
      terms: `${a.name} backs ${b.name} priorities in exchange for floor support on ${a.focus}`,
    };
    leg.deals.unshift(deal);
    if (leg.deals.length > MAX_DEALS) leg.deals.length = MAX_DEALS;
    // Credit favorsOwed on chair records
    for (const ch of [a.chair, b.chair]) {
      if (ch?.id != null) {
        const rec = ensureMemberRecord(G, ch);
        if (rec) rec.favorsOwed = clamp((rec.favorsOwed || 0) + 1, -4, 6);
      }
    }
    const ev = {
      day, arena: 'legislature', actor: `${a.chair?.name || a.name} & ${b.chair?.name || b.name}`,
      action: `Struck a floor vote-trading coalition between ${a.name} and ${b.name}`,
      why: `Needed cross-caucus leverage (${a.size + b.size} combined seats) ahead of upcoming roll calls.`,
    };
    events.push(ev);
  }

  // 3. Deal-breaking & leadership reaction when cohesion drops or a prior roll call split a coalition
  const activeDeal = leg.deals.find((d) => d.status === 'active' && day - d.day >= 2);
  if (activeDeal && r() < 0.25) {
    const lastRoll = leg.rollCalls[0];
    const split = lastRoll && lastRoll.caucusTally?.[activeDeal.caucusA] && lastRoll.caucusTally?.[activeDeal.caucusB]
      && ((lastRoll.caucusTally[activeDeal.caucusA].aye >= lastRoll.caucusTally[activeDeal.caucusA].no) !== (lastRoll.caucusTally[activeDeal.caucusB].aye >= lastRoll.caucusTally[activeDeal.caucusB].no));
    if (split || (leg.leadership?.revoltRisk ?? 0) > 40) {
      activeDeal.status = 'broken';
      const ca = leg.caucuses[activeDeal.caucusA], cb = leg.caucuses[activeDeal.caucusB];
      if (ca?.chair?.id != null && cb?.chair?.name) {
        const rec = ensureMemberRecord(G, ca.chair);
        if (rec) rec.grudges[cb.chair.name] = clamp((rec.grudges[cb.chair.name] || 0) + 2, 0, 5);
      }
      const ev = {
        day, arena: 'legislature', actor: ca?.chair?.name || activeDeal.caucusA,
        action: `Broke the vote-trading pact with ${cb?.name || activeDeal.caucusB}`,
        why: split ? `Caucuses split on the recent roll call ("${lastRoll.title}"), eroding trust.` : 'Rising leadership revolt risk forced caucus members back to their base.',
      };
      events.push(ev);
    }
  }

  for (const ev of events) {
    leg.autonomousLog.unshift(ev);
    if (leg.autonomousLog.length > MAX_LEG_AUTO) leg.autonomousLog.length = MAX_LEG_AUTO;
    recordAutonomousEvent(G, ev);
  }
  return events;
}
