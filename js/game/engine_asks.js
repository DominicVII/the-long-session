// What the Engine asked for, carried out. Two things from its Day 626 record had been approved or promised
// and never reached the world:
//   1. "A retraining drive in Nieuw Oranje" (filed day 541, approved by the keyholder on days 541 and 548).
//      In the original game an approved plan begins (engPlanRun); here approval only changed its status.
//   2. Day 620: "I will draft a formal request for additional funding and resources from the Academy to ensure
//      we can fully explore these options without compromising on safety or ethical considerations."
//      No such request was ever filed.
// Deterministic: no dice. Backward compatible: old plans gain fields, nothing already saved is removed.

const fin = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
const RETRAIN = /^A retraining drive in (.+?)\.?$/i;
export const FUNDING_TITLE = 'Formal request to the Academy: additional funding and resources for the research, with safety and ethical review kept in place.';
const FUNDING_PROMISE = /draft a formal request for additional funding and resources from the Academy/i;
const DRIVE_DAYS = 14;

function elog(G, day, t) { const E = G.career.s.eng; if (!E) return; E.log ||= []; E.log.unshift({ d: day, t }); if (E.log.length > 40) E.log.length = 40; }
function tell(G, day, t) {
  const a = G.career.s.agi; if (a?.log) { a.log.unshift({ d: day, t, kind: 'plan' }); if (a.log.length > 120) a.log.length = 120; }
  G.career.wire?.(t, 'The Gazette'); G.career.note?.(t);
}

// the drive itself: people out of work in that state are taught a trade, over DRIVE_DAYS days.
// The share reached follows how many are out of work (more idle hands, more reached) and never exceeds them.
function beginRetrain(G, x, day) {
  const s = G.career.s, E = s.eng, state = (x.title.match(RETRAIN) || [])[1] || 'Nieuw Oranje';
  const eco = s.eco, unemp = eco ? Math.max(0, fin(eco.unemp)) : 0;
  x.began = day; x.ends = day + DRIVE_DAYS; x.state = state; x.kind = 'retrain';
  x.why = `Approved by the keyholder; the plan had stayed "approved" without beginning. A retraining drive puts idle hands in ${state} to a trade.`;
  x.drive = { startUnemp: unemp, reached: 0 };
  elog(G, day, `The Engine began the plan you approved: ${x.title}.`);
  tell(G, day, `The Engine begins ${x.title.replace(/^A /, 'a ')}: ${(unemp * 100).toFixed(1)} in a hundred are out of work, and the drive runs ${DRIVE_DAYS} days.`);
}

function runRetrain(G, x, day) {
  const s = G.career.s, eco = s.eco; if (!eco || day <= x.began) return;
  const last = Math.min(day, x.ends); if (x.drive.through >= last) return;
  const days = last - (x.drive.through ?? x.began); x.drive.through = last;
  const u = Math.max(0, fin(eco.unemp));
  // each day the drive places a twentieth of those out of work, scaled by the days elapsed
  const placed = u * (1 - Math.pow(0.95, days));
  eco.unemp = Math.max(0, u - placed); x.drive.reached += placed;
  const st = (G.seed?.states || []).find((q) => q.n === x.state);
  if (st && typeof st.unrest === 'number') st.unrest = Math.max(0, st.unrest - Math.min(1.5, placed * 100 * 0.5) * days / DRIVE_DAYS * 2);
  if (day >= x.ends && !x.done) {
    x.done = day; x.outcome = `${(x.drive.reached * 100).toFixed(2)} in a hundred placed in work over ${DRIVE_DAYS} days.`;
    elog(G, day, `The retraining drive in ${x.state} is finished: ${x.outcome}`);
    tell(G, day, `The Engine's retraining drive in ${x.state} is finished: ${x.outcome}`);
  }
}

// day 620 promise: file the formal request once, for the keyholder to approve or refuse
function fileFunding(G, day) {
  const s = G.career.s, E = s.eng, a = s.agi; if (!E?.plans || !a) return;
  const promised = (E.commits || []).some((c) => FUNDING_PROMISE.test(c?.t || '')) || ((G.seed?.engine?.commits) || []).some((c) => FUNDING_PROMISE.test(c?.t || ''));
  if (!promised) return;
  a.seen ||= {}; if (a.seen['plan:funding-620'] || E.plans.some((p) => p.kind === 'funding')) { a.seen['plan:funding-620'] = 1; return; }
  a.seen['plan:funding-620'] = 1;
  E.plans.unshift({ d: day, status: 'open', kind: 'funding', owner: 'engine', title: FUNDING_TITLE, why: 'Promised on day 620: "I will draft a formal request for additional funding and resources from the Academy to ensure we can fully explore these options without compromising on safety or ethical considerations."' });
  elog(G, day, 'The Engine has filed a plan for your approval: ' + FUNDING_TITLE);
}

function runFunding(G, x, day) {
  const s = G.career.s, a = s.agi; if (!a || x.done) return;
  // the Academy answers from its research fund: a tenth of what it holds, moved to a ring-fenced grant, never below what a cluster costs
  const fund = Math.max(0, fin(a.fund)), keep = fin(a.cost, 26);
  const grant = Math.max(0, Math.min(fund * 0.1, fund - keep));
  a.fund = fund - grant;
  a.grant = { d: day, amount: +grant.toFixed(2), purpose: 'additional funding and resources requested by the Engine (day 620 promise)', review: 'safety and ethical review kept in place' };
  x.done = day; x.began = day;
  x.outcome = grant > 0 ? `The Academy set aside ${Math.round(grant)} guilders of its research fund as the grant.` : 'The Academy had no research funds to spare beyond the cost of a cluster.';
  elog(G, day, `The Academy answered the Engine's formal request: ${x.outcome}`);
  tell(G, day, `The Academy answered the Engine's formal request for additional funding: ${x.outcome}`);
}

export function asksDay(G, day = G.career.s.day) {
  const E = G.career.s.eng; if (!E?.plans) return;
  if (E.pause > day) return;
  fileFunding(G, day);
  for (const x of E.plans) {
    if (x.status !== 'approved') continue;
    if (RETRAIN.test(x.title || '')) { if (x.began == null) beginRetrain(G, x, day); else runRetrain(G, x, day); }
    else if (x.kind === 'funding' && !x.done) runFunding(G, x, day);
  }
}
