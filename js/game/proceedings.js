// Rooms at work. When a room is sitting, the people in it do their jobs out loud: the High Court hears argument in the
// day's cases, the committee takes testimony on the bill, the Senate and the House debate it, and the cabinet works
// through the business on the President's desk. What they say is built from the day's real matter (the bill and
// its clauses, the acts lately signed, the treasury, the count, the events), it goes in order like a real
// proceeding, and when the model is running they say it in their own words, but on the matter, not small talk.
import * as CM from './committees.js';
import * as IN from './interests.js';
import { rng, bus, dateOf, lastName, fmtTime, freeFirst, freeLast } from '../util.js';
import { fit, REALMS } from './state.js';
import { randomLook, judicialRobeLook } from '../actors/rig.js';
import { firstFor } from './names.js';
import * as THREE from 'three';
import * as DK from './docket.js';
import * as CORPUS from './corpus.js';
import * as NU from './nuance.js';
import { signTexture } from '../world/furniture.js';
import { seatOccupiedBy, releaseSeat } from '../actors/npc.js';
import { commandingRoster, serviceName } from './garrison.js';

const pick = (r, a) => a[Math.floor(r() * a.length)];
const cap = (t) => String(t || '').charAt(0).toUpperCase() + String(t || '').slice(1);
const lc = (t) => String(t || '').charAt(0).toLowerCase() + String(t || '').slice(1);
const hour = (G) => ((G.clock.minute % 1440) + 1440) % 1440 / 60;

// when each room sits
const SIT = {
  court: [[10, 12], [13.5, 16.5]],
  committee: [[9.5, 12], [14, 16.5]],
  senate: [[10, 12.5], [14, 18.3]],
  floor: [[10, 12.5], [14, 16.6]],
  exec: [[9, 11.5], [14, 15.5]],
  cabinet: [[9, 11.5], [14, 15.5]],
};
export function sitting(G, room) { if (G.career.s.weekend) return false; const h = hour(G); return (SIT[room] || []).some(([a, b]) => h >= a && h < b); }

// ------------------------------------------------------------------ the High Court's docket
const Q_OF = [
  [/arms|war|defen/i, 'whether arms may be sold to a foreign realm without the Senate\u2019s advice and consent', 'the Charter gives the Senate a say over what passes between the Republic and other realms', 'the sale is commerce, and commerce belongs to the House'],
  [/regulation|emergency/i, 'whether the House may hand the writing of the rules to a department and call the result law', 'a rule no member voted on is not law, however it is printed', 'the House set the purpose and the limits; the department only fills in the detail'],
  [/charter|unity|establish/i, 'whether the charter was ratified as the Charter itself requires', 'two of the states never voted on it, and a union cannot be declared over their heads', 'the states that did not vote had the chance, and silence after notice is consent'],
  [/gas|light|rail|power|water/i, 'whether the Republic may fix the rates a private company charges under contracts made before the Act', 'a contract signed in good faith cannot be rewritten by a later statute', 'no one has a right to charge the public whatever they like for light and heat'],
  [/land|settle|westrun|rural|grant/i, 'whether land may be taken for settlement without paying its holders what it is worth', 'the Charter forbids a taking without just compensation, and a shilling an acre is not just', 'the land was the Republic\u2019s to lease and is the Republic\u2019s to sell'],
  [/coast|harbo|union|authoriz/i, 'whether the Act reaches beyond the powers the Charter gives the House', 'the House has only the powers it was given, and this was not one of them', 'the power to provide for the common welfare is broad enough to reach it'],
  [/school|church|creed|rite/i, 'whether the state may favour one creed in its schools', 'the Charter keeps the state from establishing a church, and this does by the back door', 'teaching a people its own history is not establishing a church'],
];
const PARTIES_V = ['Vermeulen', 'Brakke', 'de Groot', 'Hollis', 'Okafor', 'Rinaldi', 'Ten Boom', 'Marchetti', 'Aalders', 'Coalport Light', 'Haarlem Grain', 'Westrun Farmers', 'Port Bridge Settlers', 'Kestrel Shipwrights'];
function docket(G) {
  const s = G.career.s, seed = G.seed, acts = (seed.lastActs || []).concat(s.signed || []).filter((a) => a && a.title);
  const r = rng('docket:' + s.day), out = [];
  for (let i = 0; i < 2; i++) {
    const act = acts.length ? acts[Math.floor(r() * acts.length)] : { title: s.bill?.title || 'the Act' };
    const q = Q_OF.find(([re]) => re.test(act.title)) || Q_OF[5];
    const who = pick(r, PARTIES_V), state = pick(r, (seed.states || []).map((x) => x.n).filter(Boolean).concat(['Zeeland']));
    const name = r() < 0.7 ? `${who} v. the Republic` : `the State of ${state} v. the Republic`;
    out.push({ no: `${s.day}-${i + 1}`, name, act: act.title, q: q[1], pet: q[2], resp: q[3], state, who });
  }
  return out;
}
function courtBeats(G, people, k) {
  const C = docket(G)[k % 2], r = rng('court:' + G.career.s.day + ':' + k), J = people.justice || [];
  const chief = (people.chief || [])[0], jn = (i) => J.length ? J[i % J.length] : chief, nm = (n) => n ? 'Justice ' + lastName(n.p?.name || n.name) : 'a Justice';
  const P = people.pet?.[0], R = people.resp?.[0], pN = P ? lastName(P.p?.name || P.name) : 'counsel', rN = R ? lastName(R.p?.name || R.name) : 'counsel';
  const B = [];
  if (k === 0) B.push(['marshal', 'Oyez, oyez, oyez. All persons having business before the High Court of the Republic draw near and give their attention, for the Court is now sitting. God save the Republic and this honourable Court.']);
  B.push(['chief', `We will hear argument next in case ${C.no}, ${C.name}. The question is ${C.q}, under the ${C.act}. ${P ? 'Counsel ' + pN : 'Counsel'}, for the petitioner.`]);
  B.push(['pet', `Chief Justice, and may it please the Court. Our position is simple: ${C.pet}. The ${C.act} does exactly that, and nothing in its text saves it.`]);
  B.push(['j0', `Counsel, before you go on: if we agree with you, what is left of the ${C.act}? Do we strike the whole of it or only the section that offends?`]);
  B.push(['pet', pick(r, [`Only the section, Justice ${J[0] ? lastName(J[0].p?.name || J[0].name) : ''}. The rest can stand on its own, and the House can mend the part we ask you to strike.`, `The section, and the parts that cannot work without it. We do not ask the Court to undo more than the Charter requires.`])]);
  B.push(['j1', pick(r, [`But the House debated this for weeks. Why should nine of us undo what a hundred and eighty-one decided?`, `Is there any case of ours that went your way on facts like these? I cannot think of one.`, `Your brief says the harm is certain. Your record shows one family. Which is it?`])]);
  B.push(['pet', pick(r, [`Because the Charter is the law above the law, and when they conflict this Court has always said so. The number who voted does not change what the Charter says.`, `${C.who} is one family, Justice, and the Charter protects each of them, not only the many.`])]);
  B.push(['j2', `Counsel, your time is nearly gone. Put it in one sentence for me.`]);
  B.push(['pet', `In one sentence: ${C.pet}. I ask to reserve the balance of my time for rebuttal.`]);
  const isAG = R && /Attorney General/.test(String(R.title || R.p?.role || ''));
  B.push(['chief', `Very well. ${R ? (isAG ? 'General ' : 'Counsel ') + rN : 'Counsel'}, for the Republic.`]);
  B.push(['resp', `Chief Justice, may it please the Court.${isAG ? ' I appear for the Republic, as its Attorney General.' : ''} The Republic\u2019s answer is that ${C.resp}. The House acted within its powers and in plain view.`]);
  B.push(['j1', pick(r, [`If the Republic can do this, counsel, what can it not do? Give me the limit.`, `Then tell me where your reading of the power stops. Every power has to stop somewhere.`])]);
  B.push(['resp', pick(r, [`It stops where the Charter names a right, Justice. The petitioner has not shown us one here, only an interest.`, `It stops at the rights the Charter lists. This is not one of them, however much it costs ${C.who}.`])]);
  B.push(['j3', pick(r, [`The petitioner says the plain text is against you. Read me the words you rely on.`, `What did the Republic tell the House this would cost, and was it true?`, `Suppose the next Act does the same thing to a church. Is your answer the same?`])]);
  B.push(['resp', pick(r, [`The common-welfare clause, Justice, which this Court has read broadly since the founding.`, `The same, Justice. The rule cannot depend on whose ox is gored.`])]);
  B.push(['chief', `Thank you, counsel. Rebuttal, ${P ? 'Counsel ' + pN : 'counsel'}. Two minutes.`]);
  B.push(['pet', `Two points only. The Republic has not told you where its power stops, and that is the answer. And the Charter says what it says. We ask the Court to reverse.`]);
  B.push(['chief', `Thank you, counsel. The case is submitted.`]);
  B.push(['marshal', 'The Court will hear the next case after a short recess.']);
  return { title: `The High Court hears ${C.name}`, about: `The High Court is hearing argument in ${C.name}: ${C.q}, under the ${C.act}. The petitioner says ${C.pet}; the Republic answers that ${C.resp}.`, beats: B };
}

// ------------------------------------------------------------------ the committee's hearing on the bill
// the bill the committee is hearing: the sitting committee's own, or the House's bill while it is in committee
function heard(G) { const SIT = CM.now(G), s = G.career.s; if (SIT) return SIT.bill || null; return (!s.bill?.stage || s.bill.stage === 'committee' ? s.bill : (s.hopper || [])[0] || s.bill) || null; }
function committeeBeats(G, people, k) {
  const SIT = CM.now(G), s = G.career.s, b = SIT ? (SIT.bill || { title: `oversight of ${SIT.c.field}`, oversight: true, clauses: [], domain: SIT.c.field }) : (!s.bill?.stage || s.bill.stage === 'committee' ? s.bill : (s.hopper || [])[0] || s.bill) || {}, r = rng('cmte:' + s.day + ':' + k), H = G.career.house, CT = SIT ? `The Committee on ${SIT.c.t}` : 'The committee';
  const cl = b.clauses || [], W = people.witness?.[0], wN = W ? (W.p?.name || W.name) : 'the witness', wT = W?.p?.role || 'for the department';
  const mem = people.member || [], st = (n) => (H && n.p?.id != null ? H.stance(n.p.id) : null);
  const where = (n) => n?.p?.state ? `the Member from ${n.p.state}` : 'the Member';
  const B = [];
  B.push(['chair', b.oversight ? `${CT} will come to order. This is an oversight hearing on ${SIT.c.field}. The witness${W ? ', ' + wN + ',' : ''} is under oath.` : `${CT} will come to order. We continue the hearing on the ${b.title}. The witness${W ? ', ' + wN + ',' : ''} is still under oath.`]);
  B.push(['witness', `Thank you, Chair. The ${b.title} does ${['nothing', 'one thing', 'two things', 'three things', 'four things', 'five things', 'six things'][cl.length] || cl.length + ' things'}. ${cl[0] ? cap(cl[0]) + '. ' : ''}${cl[1] ? cap(cl[1]) + '. ' : ''}The department\u2019s estimate of the cost is ${NU.costText(b.cost) || 'in my written statement'}.`]);
  // the living corpus: members take up the numbered sections, and the earlier act this bill amends, repeals or extends
  try { const cb = b.oversight ? [] : CORPUS.debateLines(G.career, b, r); const mem0 = mem[0], mem1 = mem[1] || mem[0];
    if (cb.length) B.push(['chair', 'The Chair recognizes ' + where(mem0) + ' for five minutes.'], ['m0', cb[0]]);
    if (cb.length > 1) B.push([mem1 ? 'm1' : 'm0', cb[cb.length - 1]]);
    if (cb.length > 3) B.push(['m0', cb[2]]);
  } catch (e) { console.warn('corpus debate', e); }
  // the interests: a witness for the bill and one against it, at the witness table
  const iw = b.oversight ? [] : ['iw0', 'iw1'].filter((x) => people[x]?.[0]?._iw);
  if (iw.length) {
    B.push(['chair', `The committee will also hear ${iw.map((x) => { const w = people[x][0]._iw; return `${w.name}, ${w.role}, for ${IN.nameOf(w.org)}`; }).join('; and ')}.`]);
    for (const x of iw) B.push([x, IN.statement(G, people[x][0]._iw, b)]);
  }
  const usedN = new Set(), wA = W ? `${W.look?.[6] ? 'Ms.' : 'Mr.'} ${lastName(wN)}` : 'the witness';   // how a member addresses the witness
  for (let i = 0; i < Math.min(3, mem.length || 2); i++) {
    const m = mem[i], v = m ? st(m) : null, hostile = v === 'n' || (v == null && r() < 0.5), key = `m${i}`;
    if (i === 1 && iw.length) {   // the second member takes the interest on the other side of the question
      const wk = iw.find((x) => people[x][0]._iw.side === (v === 'y' ? -1 : 1)) || iw[0], [q, a] = IN.exchange(G, people[wk][0]._iw, b, m, r);
      B.push(['chair', `The Chair recognizes ${where(m)} for five minutes.`], [key, q], [wk, a], [key, pick(r, ['I yield back.', 'The record will show it. I yield back.', 'Thank you. I yield back.'])]);
      continue;
    }
    B.push(['chair', `The Chair recognizes ${where(m)} for five minutes.`]);
    // the in-between: members who want the bill, and members who could be brought round, argue the figure, the place and
    // the terms; the witness says what each change would do
    const ex = b.oversight ? null : NU.exchange(G, b, m, v || (hostile ? 'n' : 'u'), r, usedN, wA);
    if (ex && (!hostile || r() < 0.7)) {
      for (const [w, t] of ex.lines) B.push([w === 'm' ? key : 'witness', t]);
      const j = mem.findIndex((x, jj) => jj !== i && x && x !== m);
      if (ex.kind === 'fig' && j >= 0 && r() < 0.75) {   // another member takes the other end of the same figure
        const oe = NU.otherEnd(G, b, ex, mem[j], m, r, 'Member', usedN);
        if (oe) { B.push(['chair', `The Chair recognizes ${where(mem[j])}.`]); for (const [w, t] of oe) B.push([w === 'm' ? `m${j}` : w, t]); }
      }
      continue;
    }
    if (hostile) {
      B.push([key, pick(r, [`${wN}, the third clause \u2014 ${cl[2] || 'the section on the money'} \u2014 who asked for that? Because it was not my county.`, `You say ${NU.costText(b.cost) || 'a modest sum'}. Your own department said more last spring. Which number do you want on the record?`, `Who in ${m?.p?.state || 'my state'} gets anything from this, ${wN}? Name one town.`, `Why must ${cl[4] ? lc(cl[4]) : 'all of it happen at once'}? What is the hurry?`])]);
      B.push(['witness', pick(r, [`It was asked for by ${b.sponsor || 'the sponsor'}, Member, for ${b.town || 'the towns most affected'}. I will not pretend otherwise.`, `The spring figure did not include the sale of the land. With it, the number I gave is the right one.`, `${b.town || 'Port Bridge'}, Member, and the counties around it. I take your point that it is not yours.`, `Because every session it waits, the people it is for wait too.`])]);
      B.push([key, pick(r, ['I yield back, and I am not satisfied.', 'We will see what the count says. I yield back.', 'I have more, Chair, but my time is gone.'])]);
    } else {
      const ask = NU.asksOf(b, G.career)[0]?.t;
      const [q, a] = pick(r, [
        [`${wN}, tell this committee what ${b.why ? 'is happening in ' + (b.town || 'the town') : 'happens if we do nothing'}.`, b.why || 'People are waiting on it, Member. That is the short of it.'],
        [`If you could change one thing in it, ${wN}, what would it be?`, ask ? `${cap(ask)}. But I was sent to answer for the bill as it is written, not the one I would write.` : 'Nothing I would say in this room, Member. Ask me again when it has run a year.'],
      ]);
      B.push([key, q], ['witness', a], [key, 'Thank you. I yield back.']);
    }
  }
  const mine = ['house', 'senate'].includes(s.office) && (G.proceedings?.watching === 'committee' ? G.proceedings.member : G.proceedings?.room === 'committee');
  const inCmte = !b.oversight && (!b.stage || b.stage === 'committee'), lastDay = !b.stage || (b.stage === 'committee' && b.stageDay >= (b.plan?.committee || 0));
  if (mine && inCmte && (s.cmteAsked !== s.day || (lastDay && s.cmteDay !== s.day))) {
    if (s.cmteAsked !== s.day) B.splice(Math.min(B.length, 5), 0, ['chair', `The Chair recognizes the ${s.office === 'senate' ? 'Senator' : 'Member'} from ${s.officeState || G.seed.you.state || 'the floor'}, ${G.seed.you.name}, for five minutes.`], ['YOU', '']);
    if (lastDay && s.cmteDay !== s.day) B.push(['chair', `The question is on ordering the ${b.title} reported favourably to the ${s.office === 'senate' ? 'Senate' : 'House'}. The clerk will call the roll.`], ['VOTE', '']);
  }
  B.push(['chair', `Without objection, the witness\u2019s full statement will be entered into the record. The committee stands in recess for ten minutes.`]);
  return { title: b.oversight ? `${CT}: oversight hearing` : `${SIT ? SIT.c.t + ': h' : 'H'}earing on the ${b.title}`, about: `The committee is taking testimony on the ${b.title} (${cl.slice(0, 3).join('; ')}), sponsored by ${b.sponsor || 'its sponsor'}. ${wN} is the witness${iw.length ? `; ${iw.map((x) => `${people[x][0]._iw.name} testifies ${people[x][0]._iw.side > 0 ? 'for' : 'against'} it for ${IN.nameOf(people[x][0]._iw.org)}`).join(', and ')}` : ''}.`, beats: B };
}

// ------------------------------------------------------------------ debate in the Senate, and on the House floor
function debateBeats(G, people, k, house) {
  const s = G.career.s, b = (!house && s.senateBill ? { ...s.senateBill, voteHour: 18 } : s.bill) || {}, r = rng((house ? 'floor:' : 'sen:') + s.day + ':' + k), cl = b.clauses || [];
  const chairT = house ? 'The Chair' : 'The Chair', title = (n) => house ? `the Member from ${n?.p?.state || 'the floor'}` : `the Senator from ${n?.p?.state || 'the floor'}`;
  const mem = people.member || [], parties = G.seed.parties || {};
  const favour = (n) => { const p = n?.p?.party || 'IND', l = fit(p, b.pos || {}) + (p === b.party ? 0.3 : 0) + (rng('fv' + (n?.p?.id ?? 0) + b.id)() - 0.5) * 0.5; return l > 0; };
  const B = [];
  try { const cb = CORPUS.debateLines(G.career, b, r).slice(0, 3).map((t) => t.replace('this committee must settle', house ? 'this House must settle' : 'this chamber must settle')); cb.forEach((t, j) => { B.push(['chair', chairT + ' recognizes ' + title(mem[j % Math.max(1, mem.length)]) + '.'], ['m' + (j % Math.max(1, mem.length)), t]); }); } catch (e) { console.warn('corpus debate', e); }
  if (k === 0) B.push(['chair', house ? `The House will be in order. The Clerk will report the title of the bill.` : `The Senate will come to order. The clerk will report.`]);
  B.push(['clerk', `${house ? 'A bill' : 'Calendar number ' + (b.id || 1) + ', a bill'} to provide for ${lc(cl[0] || b.domain || 'the matter before us')}, and for other purposes: the ${b.title}.`]);
  for (let i = 0; i < Math.min(4, Math.max(2, mem.length)); i++) {
    const m = mem[i % Math.max(1, mem.length)], yes = m ? favour(m) : i % 2 === 0, who = `m${i % Math.max(1, mem.length)}`;
    B.push(['chair', `${chairT} recognizes ${title(m)}.`]);
    B.push([who, yes ? pick(r, [
      `${house ? 'Speaker' : 'President'}, I rise in support of the ${b.title}. ${b.why || ''} We have talked about it long enough.`,
      `I rise in support. ${cap(cl[0] || 'The first clause')} is the heart of it, and ${cl[1] ? lc(cl[1]) : 'the rest follows'}. It pays its own way.`,
      `People in ${m?.p?.state || 'my state'} have asked me one thing this session: will the Republic finally do something about ${b.domain || 'it'}. This is the something. I will vote aye.`,
    ]) : pick(r, [
      `I rise in opposition. Nobody doubts the need. But ${lc(cl.find((x) => b.town && x.includes(b.town)) || cl[2] || 'the money section')} is written for ${b.town || 'one town'}, and the rest of us are asked to pay for it.`,
      `${house ? 'Speaker' : 'President'}, the cost is ${NU.costText(b.cost) || 'unknown'}, and that is the department\u2019s guess. I will vote no, and I would ask my colleagues from ${m?.p?.state || 'the coast'} to do the same.`,
    ])]);
    // members on both sides say what they would change: the in-between, on the floor
    if (r() < 0.55) { const t = NU.floorLine(G, b, m, yes, r, house ? 'Speaker' : 'President'); if (t) B[B.length - 1][1] = t; }
    if (r() < 0.4) B.push(['chair', pick(r, [`The ${house ? 'Member' : 'Senator'}\u2019s time has expired.`, `Does the ${house ? 'Member' : 'Senator'} yield?`, 'Without objection.'])]);
  }
  if (!house) B.push(['leader', pick(r, [`I ask unanimous consent that the vote on the ${b.title} occur at ${fmtTime((b.voteHour || 17) * 60 + 60)}, with the time equally divided.`, `I suggest the absence of a quorum.`])]);
  B.push(['chair', house ? (b.stage && b.stage !== 'vote' ? `The House will vote on the bill on day ${b.voteDay}. Debate continues.` : `The question is on passage of the bill. The vote will be at ${fmtTime((b.voteHour || 17) * 60)}. Debate continues.`) : 'Without objection, so ordered.']);
  const p = parties[b.party]?.name || b.party;
  return { title: house ? `The House debates the ${b.title}` : `The Senate debates the ${b.title}`, about: `The ${house ? 'House' : 'Senate'} is debating the ${b.title}, sponsored by ${b.sponsor || 'its sponsor'} of the ${p}: ${cl.slice(0, 3).join('; ')}.`, beats: B };
}

// ------------------------------------------------------------------ the cabinet at its business
function cabinetBeats(G, people, k) {
  const s = G.career.s, b = s.bill || {}, r = rng('cab:' + s.day + ':' + k), H = G.career.house, c = H?.count?.() || { aye: 0, no: 0, und: 0, need: 91 };
  const ev = (s.events || []).filter((e) => e.state !== 'done' && e.state !== 'missed'), desk = (s.desk || [])[0], d = dateOf(s.day, G.seed.clock.year0 || 1812);
  const B = [];
  B.push(['chief', pick(r, [`All right. Three things before the President is free. The count on the ${b.title}, the money, and ${ev[0] ? lc(ev[0].t) : 'the realms'}.`, `Let us go round the table. Keep it short; the vote is at ${fmtTime((b.voteHour || 17) * 60)}.`])]);
  B.push(['treasury', `Treasury: we stand at \u0192${Math.round(s.money?.treasury ?? 0).toLocaleString('en-US')} in the account. Bread is ${Number(s.bread || 0).toFixed(2)} in the capital. The ${b.title} costs ${NU.costText(b.cost) || 'what the department says'}, and ${(b.cost || 0) > 600 ? 'I cannot find it without cutting something else' : 'we can carry it'}.`]);
  B.push(['chief', `And the count?`]);
  B.push(['count', `${c.aye} aye, ${c.no} no, ${c.und} still open. ${c.aye >= c.need ? 'It carries if nobody moves.' : `We need ${c.need - c.aye} more to carry it.`}`]);
  if (desk) B.push(['ag', `Attorney General: the ${desk.title} on the desk is lawful as written, but section ${(desk.clauses || []).findIndex((x) => /right of way|section 6/i.test(x)) + 1 || 6} will be in the High Court within the month if it is signed.`]);
  else B.push(['ag', `Attorney General: the Court has two cases on our acts this week. I expect to win one of them.`]);
  const dls = ev.filter((e) => e.key === 'reach' && e.state !== 'done' && e.state !== 'missed'), hr = (h) => ['noon', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][h - 12] || `${h > 12 ? h - 12 : h}`;
  B.push(['state', dls.length ? `State: ${dls.map((e) => `${REALMS[e.realm || 'reach'] || 'the Reach'} at ${hr(e.hour)}`).join(', and ')}${dls.length > 1 ? `: ${['', '', 'two', 'three', 'four', 'five', 'six'][dls.length] || dls.length} delegations, one after the other` : ' sends a delegation'}. ${dls.length > 1 ? 'Each will want an answer before the other is out of the building.' : 'They will ask about the border, then the grain, in that order. My advice is to give them neither today.'}` : `State: nothing from abroad that cannot wait until tomorrow. The missions are quiet${d.holiday ? ' for ' + d.holiday.name : ''}.`]);
  B.push(['war', ev.find((e) => /esopus|river|storm|flood/i.test(e.t || '')) ? `War: the engineers are on the river road at Esopus. The levee holds for now; if the rain keeps on, I want the reserve out by tonight.` : `War: the garrisons report nothing out of order. I would like the budget line settled before the Senate gets to it.`]);
  B.push(['chief', pick(r, [`Then the President hears the count and the money first. Anything else goes in the memo.`, `Good. Write it down; the President will want it in one page.`])]);
  return { title: 'The cabinet at its business', about: `The cabinet is working through the day\u2019s business: the count on the ${b.title} (${c.aye} aye, ${c.no} no), the treasury and bread, the Court docket, and ${ev[0] ? lc(ev[0].t) : 'the realms'}.`, beats: B };
}

// ------------------------------------------------------------------ who is in the room, by part
function castOf(G, room) {
  const list = (G.cast?.list || []).filter((n) => n.shown !== false && n.state !== 'gone' && n.goal?.type !== 'gone' && n.roomKey === room && !n.script?.deleg);
  const by = (f) => list.filter(f), role = (n) => String(n.p?.role || n.title || '');
  if (room === 'court') return { chief: by((n) => /Chief Justice/.test(role(n))), justice: by((n) => (n.role === 'justice' || n.work === 'justice') && !/Chief/.test(role(n))), marshal: by((n) => n.role === 'marshal'), pet: by((n) => n.work === 'pet'), resp: by((n) => n.work === 'resp') };
  if (room === 'committee') { const mem = by((n) => n.role === 'member' || n.p?.kind === 'member' || n.work === 'member'); return { chair: mem.slice(0, 1), member: mem.slice(1).concat(mem.slice(0, 1)), witness: by((n) => n.work === 'witness'), iw0: by((n) => n.work === 'iw0'), iw1: by((n) => n.work === 'iw1') }; }
  if (room === 'senate') { const sen = by((n) => n.role === 'senator' || n.work === 'senator'); return { chair: sen.filter((n) => /President pro tempore|Deputy to the Sovereign/.test(role(n))), clerk: sen.filter((n) => /Secretary of the Senate/.test(role(n))), leader: sen.filter((n) => /Leader/.test(role(n))), member: sen.filter((n) => !/President pro tempore|Deputy to the Sovereign|Secretary of the Senate/.test(role(n))) }; }
  if (room === 'floor') return { chair: by((n) => n.role === 'speaker'), clerk: [], member: by((n) => n.role === 'member') };
  // the cabinet: ministers on the sofas of the office, and the staff in the Cabinet Room
  const all = by((n) => n.role === 'cabinet' || n.role === 'staff' || n.work === 'cabinet'), t = (re) => all.filter((n) => re.test(role(n)) || re.test(n.staff?.title || ''));
  return { chief: t(/Chief of Staff/), treasury: t(/Treasury|Econom/), ag: t(/Attorney General|Legal|Counsel/), state: t(/Secretary of State|Foreign/), war: t(/War|Defen/), any: all };
}
const BUILD = { court: courtBeats, committee: committeeBeats, senate: (G, p, k) => debateBeats(G, p, k, false), floor: (G, p, k) => debateBeats(G, p, k, true), exec: cabinetBeats, cabinet: cabinetBeats };
// the part a beat names, to a person in the room: chief, j0.., pet, m0.., any
function who(P, part) {
  const m = /^(j|m)(\d+)$/.exec(part);
  if (m) { const L = m[1] === 'j' ? (P.justice || []) : (P.member || []); return L.length ? L[+m[2] % L.length] : (P.chair?.[0] || P.chief?.[0] || null); }
  const L = P[part]; if (L?.length) return L[0];
  if (part === 'clerk' || part === 'leader') return P.member?.[1] || P.chair?.[0] || null;
  if (part === 'marshal') return P.chief?.[0] || null;
  if (part === 'count') { const L2 = (P.any || []).filter((n) => !(P.chief || []).includes(n)); if (L2.length) return L2.find((n) => /polit|Political|State/.test(n.staff?.title || n.p?.role || '')) || L2[0]; }
  if (P.any?.length) return P.any[Math.floor(Math.random() * P.any.length)];
  return null;
}

// ------------------------------------------------------------------ the extras a proceeding needs: counsel, a witness
const FIRSTS = ['Margriet', 'Aurelio', 'Hester', 'Lucien', 'Ottilie', 'Bram', 'Isolde', 'Caspar', 'Femke', 'Jules'], LASTS = ['Hoorn', 'Valk', 'Brandt', 'Achterberg', 'Lindqvist', 'Moreau', 'Daalder', 'Kingsley', 'Ostrander', 'Vos'];
function extras(G, room) {
  const cast = G.cast, rm = G.B?.rooms?.find((x) => x.key === room); if (!cast || !rm) return;
  const Y = rm.y0, day = G.career.s.day, sitting = room === 'committee' ? CM.now(G) : null;
  const militaryWitness = sitting?.c?.k === 'armed' ? (commandingRoster(G, 'army')[0] || commandingRoster(G, 'navy')[0]) : null;
  const want = room === 'court' ? [['pet', 'Counsel for the petitioner', -22, -47.0, Math.PI], ['resp', 'Counsel for the Republic', -18.6, -45.6, Math.PI]] : room === 'committee' ? [['witness', `Witness, for the department of ${G.career.s.bill?.domain || 'the interior'}`, 18.5, -11.8, Math.PI]] : [];
  for (let [k, title, x, z, yaw] of want) {
    const id = `work:${room}:${k}`; if (cast.list.some((n) => n.id === id)) continue;
    const isMilitaryWitness = k === 'witness' && !!militaryWitness;
    // the government's own people do this work when the government is yours, unless they have skipped it today
    if (!isMilitaryWitness && G.isHead && (k === 'resp' || (k === 'witness' && G.career.s.bill?.stage === 'committee'))) {
      const sk = k === 'resp' ? 'legal' : 'econ', pl = G.career.s.duty?.[sk];
      if (cast.list.some((n) => n.staff?.k === sk && n.state !== 'gone') && !(pl?.blocks || []).some((B) => B.fate === 'skip')) continue;
      title = k === 'resp' ? 'Deputy Attorney General' : 'Deputy Secretary of the Treasury';
    } else if (k === 'resp') title = 'Attorney General';
    const r = rng(id + ':' + day);
    let fem = r() < 0.5, seed = 17000 + Math.floor(r() * 9000);
    const citizen = isMilitaryWitness ? (G.seed?.npcs || []).find((p) => serviceName(p?.name) === militaryWitness.displayName && Array.isArray(p.look)) : null;
    if (isMilitaryWitness) { fem = citizen ? !!citizen.look[6] : !!militaryWitness.fem; seed = militaryWitness.seed || seed; title = `${militaryWitness.rank} \u00b7 ${militaryWitness.unit.n} \u00b7 ${militaryWitness.unit.where}`; }
    let name = isMilitaryWitness ? militaryWitness.displayName : `${firstFor(FIRSTS, fem, (L) => pick(r, L))} ${pick(r, LASTS)}`;
    const look = citizen ? citizen.look.slice() : randomLook(seed, { fem });
    if (title === 'Attorney General') { name = G.career.s.agName || name; import('./duties.js').then((m) => { const ag = m.attorneyGeneral(G); if (ag && n.p) { n.p.name = ag.name; n.name = ag.name; } }); }
    const n = cast.spawn({ id, name, title, role: isMilitaryWitness ? 'military officer' : 'worker', seed, party: 'IND', x, y: Y, z, look });
    if (n.p) { n.p.name = name; n.p.role = title; n.p.lines = n.p.lines || {}; n.p.lines.bio = isMilitaryWitness
      ? `${name}, ${militaryWitness.rank} with the ${militaryWitness.unit.n}, posted at ${militaryWitness.unit.where}, appears before the Armed Services Committee at the Capitol and reports through the service command to the Secretary of War and Commander-in-Chief.`
      : `${name}, ${lc(title)}, at work in ${rm.name}.`; }
    n.work = k; n.workRoom = room;
    const g = { type: 'spot', key: id, x, y: Y, z, yaw }; cast.summon(n, g); try { n.placeAt(g); } catch (e) { }
  }
  // the committee hears the interests too: one for the bill and one against it, in the two witness chairs
  if (room === 'committee') {
    const hb = heard(G), seats = (G.cap?.seats?.committee || []).filter((x) => x.kind === 'witness');
    let W2 = []; try { W2 = IN.witnessesOf(G, hb); } catch (e) { console.warn('witnesses', e); }
    W2.forEach((w, j) => {
      const seat = seats[j], id = `work:committee:iw${j}`; if (!seat || seat.taken || cast.list.some((n) => n.id === id)) return;
      const n = cast.spawn({ id, name: w.name, title: w.role, role: 'worker', seed: w.seed, party: 'IND', x: seat.x, y: Y, z: seat.z, look: randomLook(w.seed, { fem: w.fem }) });
      if (n.p) { n.p.name = w.name; n.p.role = w.role; n.p.lines = n.p.lines || {}; n.p.lines.bio = IN.bioOf(G, w, hb); }
      n.work = 'iw' + j; n.workRoom = room; n._iw = w;
      const g = { type: 'seat', key: id, seat }; cast.summon(n, g); try { n.placeAt(g); } catch (e) { }
    });
  }
}
function dropExtras(G, room) { const cast = G.cast; if (!cast) return; for (const n of cast.list.slice()) if (n.workRoom === room && !G.talking) cast.remove(n); }

// ------------------------------------------------------------------ the running proceeding in the room you are in
export function startProceedings(G) {
  const S = { room: null, k: 0, i: 0, beats: null, next: 0, about: '', pre: null, heard: [] };
  G.proceedings = S;
  S.caseNow = () => docket(G)[S.k % 2];
  S.sits = (room) => !!SIT[room] && sitting(G, room);   // the case being argued, for the paper in your hand
  // people in a sitting room keep to their work: no greetings across the well of the Court
  if (G.cast) G.cast.quiet = (n) => !!n.roomKey && !!SIT[n.roomKey] && sitting(G, n.roomKey) && n.roomKey !== 'exec';
  const LT = () => G.livetalk;
  const line = (P, part, text) => {
    const n = who(P, part); if (!n) return false;
    const say = (t) => { n.speak?.(Math.min(6, 1 + t.length * 0.045)); bus.emit('bark', { npc: n, name: n.p?.name || n.name, text: t, why: 'work' }); S.heard.push(`${n.p?.name || n.name}: ${t}`); if (S.heard.length > 6) S.heard.shift(); S.next = performance.now() + 1000 + t.length * 40;
      // the seated members hear it, and on the floor or in committee it can move them (minds.peerHear)
      if ((S.room === 'floor' || S.room === 'senate' || S.room === 'committee') && G.minds?.peerHear) { try { const M = G.minds, sp = n.p || n; let k = 0;
        for (const m of P.member || []) { if (m === n || !m.p || m.p === sp) continue; if (k++ >= 40) break; M.peerHear(m, n, t, { surface: S.room === 'committee' ? 'committee' : 'floor', bill: true }); }
        } catch (e) { console.warn('peer floor', e); } } };
    // in their own words when the model is free, but held to the beat
    const L = LT();
    if (L?.up && !L.busy && n.p && Math.random() < 0.5) {
      S.next = performance.now() + 15000;
      L.line(n, `${S.about}\nWhat has just been said:\n${S.heard.slice(-4).join('\n') || '(the proceeding is opening)'}${(() => { try { return DK.contextFor(G, room); } catch (e) { return ''; } })()}\n\nIt is your turn, in your part here. What you are to say, in substance: "${text}"\nSay it in your own words as you would at work in this room: one to three sentences, on the matter only. No small talk, no greeting, nothing about yourself.`, text, null, 14000, 120)
        .then((a) => say(a?.text || text)).catch(() => say(text));
    } else say(text);
    return true;
  };
  setInterval(() => {
    if (!G.ready || !G.player || G.talking || G.ui?.busy || S.paused) return;
    const P0 = G.player.body?.pos; if (!P0) return;
    const room = G.B?.roomAt(P0.x, P0.y + 0.6, P0.z)?.key || null;
    // the hearing room is every committee's: its name is whichever committee is sitting in it
    if (room === 'committee') { const R = G.B.roomAt(P0.x, P0.y + 0.6, P0.z), C0 = CM.now(G), nm = C0 ? `The Committee on ${C0.c.t}` : 'The Committee Hearing Room'; if (R && R.name !== nm) R.name = nm; }
    // the parts for the people in every sitting room, so that if you speak to one, they answer from their work
    for (const n of G.cast?.list || []) { const rk = n.roomKey; n._work = rk && SIT[rk] && sitting(G, rk) && (n.role !== 'worker' || n.workRoom) ? (BUILD_ABOUT[rk] || null) : null; }
    try { tidyCommittee(G); tidySeats(G); } catch (e) { console.warn('tidy', e); }
    if (room !== S.room) {
      if (S.room && S.room !== room) dropExtras(G, S.room);
      S.room = room; S.beats = null; S.heard = [];
      if (room && BUILD[room] && sitting(G, room)) { extras(G, room); try { fill(G, room); } catch (e) { console.warn('fill', e); } try { plates(G, room); } catch (e) { console.warn('plates', e); } S.next = performance.now() + 2500; }
      return;
    }
    if (!room || !BUILD[room] || !sitting(G, room)) { S.beats = null; return; }
    if (performance.now() < S.next) return;
    if (G.voices?.on && G.voices?.ok && window.speechSynthesis?.speaking && (G.voices._q || 0) > 1) return;   // the last speaker is still being heard
    const P = castOf(G, room);
    if (!S.beats || S.i >= S.beats.length) {
      if (S.beats) S.k++;
      const m = BUILD[room](G, P, S.k); S.beats = m.beats; S.i = 0; S.about = m.about; BUILD_ABOUT[room] = m.about;
      G.ui?.toast?.(`In session \u00b7 ${m.title}`, '', 5000);
    }
    // the person in the King's Seat has spoken on the record: the next speakers answer what they said
    try { if (!S.replyAt || S.replyAt !== S.i) { const rb = DK.replyBeat(G, room); if (rb) { S.beats.splice(S.i, 0, rb); S.replyAt = S.i; } } } catch (e) { console.warn('docket reply', e); }
    const [part, text] = S.beats[S.i++];
    if (part === 'YOU' || part === 'VOTE') { S.next = performance.now() + 1e9; (part === 'YOU' ? yourTime(G, P) : yourVote(G, P)).catch((e) => console.warn('committee', e)).finally(() => { S.next = performance.now() + 1500; }); return; }
    if (!line(P, part, text)) S.next = performance.now() + 600;
  }, 400);
  // the business each room is on, known before you walk in
  const prime = () => { for (const k of Object.keys(BUILD)) try { BUILD_ABOUT[k] = BUILD[k](G, castOf(G, k), 0).about; } catch (e) { } };
  bus.on('newday', prime); setTimeout(prime, 3000);
}
const BUILD_ABOUT = {};
// for tests and the console: the beats a room would sit through now, without walking in
export const _beats = (G, room, k = 0) => (BUILD[room] ? BUILD[room](G, castOf(G, room), k) : null);
export function workOf(room) { return BUILD_ABOUT[room] || null; }

// ------------------------------------------------------------------ the rooms full: every seat taken while a room sits
// a chair is taken if flagged, or if anyone is sitting in it (never seat a second person on top of another)
function seatTaken(cast, seat) { if (!seat) return true; if (seatOccupiedBy(seat, null, cast)) return true; if (seat.taken) return true; return false; }
// committee seats hold only the committee: public-row fillers and filler sitters left from before are cleared,
// and when no committee is sitting no filler stays in the committee seats
export function tidyCommittee(G) {
  const cast = G.cast; if (!cast) return 0; let n0 = 0;
  const live = sitting(G, 'committee');
  for (const n of cast.list.slice()) {
    if (!/^fill:committee:/.test(String(n.id)) || G.talking === n) continue;
    const pub = n.work === 'public';
    const gone = n.state === 'gone';
    if (pub || !live || gone) { if (n.seat) releaseSeat(n.seat, cast); cast.remove(n); n0++; }
  }
  // seats flagged for someone no longer sitting there are freed
  for (const seat of G.cap?.seats?.committee || []) { const t = seat.taken; if (t && t !== 'you' && (t.state === 'gone' || (t.seat && t.seat !== seat) || !cast.list.includes(t))) seat.taken = null; }
  return n0;
}
// every formal room: a seat claimed by two people keeps only the one sitting in it; stale claims are freed
export function tidySeats(G) {
  const cast = G.cast; if (!cast) return 0; let fixed = 0;
  const seats = new Set(); for (const k of ['committee', 'court', 'senate', 'cabinet']) for (const st of G.cap?.seats?.[k] || []) seats.add(st);
  for (const n of cast.list) if (n.seat) seats.add(n.seat);
  for (const seat of seats) {
    const sitters = cast.list.filter((n) => n.state === 'sit' && n.state !== 'gone' && (n.seat === seat || (!n.seat && n.pos && Math.hypot(n.pos.x - seat.x, n.pos.z - seat.z) < 0.32)));
    if (sitters.length > 1) {
      const keep = sitters.includes(seat.taken) ? seat.taken : sitters[0];
      for (const n of sitters) if (n !== keep) { n.seat = null; n.state = 'idle'; if (n.anim) n.anim.sit = 0; if (n.script?.seat === seat) n.script = null; fixed++; }
      seat.taken = keep;
    }
    const t = seat.taken;
    if (t && t !== 'you' && (t.state === 'gone' || !cast.list.includes(t) || (t.state !== 'sit' && t.goal?.seat !== seat && t.goal?.type !== 'seat'))) { seat.taken = null; fixed++; }
  }
  return fixed;
}
const CAB_TITLES = ['Secretary of the Treasury', 'Secretary of State', 'Secretary of War', 'Attorney General', 'Secretary of the Interior', 'Secretary of Commerce', 'Secretary of Labour', 'Secretary of Agriculture', 'Postmaster General', 'Secretary of the Navy', 'Chief of Staff', 'Political Director'];
function fill(G, room) {
  const cast = G.cast, S0 = G.cap?.seats || {}, s = G.career.s, day = s.day, Y = G.B?.rooms?.find((x) => x.key === room)?.y0 ?? 3;
  if (!cast || !['committee', 'court', 'senate', 'cabinet'].includes(room)) return;
  const r = rng('fill:' + room + ':' + day), NP = G.seed.namePool || {}, fN = freeFirst(NP.first || ['Anna'], G.seed), lN = freeLast(NP.last || ['Vos'], G.seed);
  const states = (G.seed.states || []).map((x) => x.n), name = (fem) => `${firstFor(fN, fem, (L) => pick(r, L))} ${pick(r, lN)}`;
  let i = 0;
  const sit = (seat, title, work, party, nm) => {
    if (!seat || seatTaken(cast, seat)) return null;
    const id = `fill:${room}:${i++}`; if (cast.list.some((n) => n.id === id)) return null;
    const seed = 23000 + Math.floor(r() * 30000), fem = r() < 0.4, who = nm || name(fem);
    const n = cast.spawn({ id, name: who, title, role: 'worker', seed, party: party || 'IND', x: seat.x, y: Y, z: seat.z, look: randomLook(seed, { fem }), tie: party === 'FED' ? 0x8a1c1c : party === 'COM' ? 0x1c2a6a : 0x2a2d33 });
    if (/Justice/.test(title) && Array.isArray(n.look)) { n.look = judicialRobeLook(n.look, /Chief/.test(title), 1 + (i % 3)); try { n.setLevel?.(n.lvl ?? 2); if (n.rig) { for (let q = 0; q < (n.geos || []).length; q++) { if (n.geos[q] && n.geos[q] !== n.rig.mesh.geometry) n.geos[q].dispose?.(); n.geos[q] = null; } n.lvl = -1; n.setLevel?.(2); } } catch (e) { console.warn('robe', e); } }   // JAP-68: justices sitting on the bench wear the ceremonial robes
    if (n.p) { n.p.name = who; n.p.role = title; n.p.party = party || 'IND'; n.p.lines = n.p.lines || {}; n.p.lines.bio = `${who}, ${lc(title)}.`; }
    n.work = work; n.workRoom = room;
    const g = { type: 'seat', key: id, seat }; cast.summon(n, g); try { n.placeAt(g); } catch (e) { }
    return n;
  };
  const bench = (xs, zs, yaw, max, title) => { let k = 0; for (const z of zs) for (const x of xs) { if (k >= max) return; if (r() < 0.7) sit({ x, y: Y + 0.46, z, yaw, room, kind: 'bench', taken: null }, title, 'public'); k++; } };
  const mine = ['house', 'senate'].includes(s.office);
  if (room === 'committee') {
    const dais = (S0.committee || []).filter((x) => x.kind !== 'witness');
    // every seat at the committee table is an actual member of the committee now sitting, by name, who takes part
    let roster = []; try { const SIT = CM.now(G); roster = SIT ? (CM.rosterOf(G, SIT.c.k).members || []).filter((x) => !x.you) : []; } catch (e) { roster = []; }
    const seatedNames = new Set(cast.list.filter((n) => n.state !== 'gone' && (n.roomKey === 'committee' || n.seat?.room === 'committee')).map((n) => n.p?.name || n.name));
    const pool = roster.filter((x) => !seatedNames.has(x.name));
    dais.forEach((seat, k) => {
      if (mine && k === dais.length - 1) return;
      if (seatTaken(cast, seat)) return;
      if (roster.length) { const x = pool.shift(); if (!x) return; const n = sit(seat, k === 0 ? 'Chair of the Committee' : `Member for ${x.state || 'the House'}`, 'member', x.party, x.name); if (n && n.p && x.id != null) n.p.id = x.id; return; }
      const st = pick(r, states.length ? states : ['the coast']); sit(seat, k === 4 ? 'Chair of the Committee' : `Member for ${st}`, 'member', r() < 0.5 ? 'FED' : 'COM');
    });
    // no quiet filler in the public rows of the committee room
  } else if (room === 'court') {
    const B2 = S0.court || [], mid = B2[Math.floor(B2.length / 2)];
    const hasChief = cast.list.some((n) => n.roomKey === 'court' && /Chief Justice/.test(n.p?.role || n.title || ''));
    if (!hasChief) sit(mid, 'Chief Justice', 'justice');
    for (const seat of B2) sit(seat, 'Associate Justice', 'justice');
    bench([-32.6, -31.4, -28.1, -26.9, -17.1, -15.9, -12.6, -11.4], [-40, -38.4, -36.8], Math.PI, 16, 'In the public seats');
  } else if (room === 'senate') {
    const here = new Set(cast.list.map((n) => n.p?.name || n.name)), sen = (G.seed.senate || []).filter(([, , nm]) => !here.has(nm));
    const pro = cast.list.some((n) => n.roomKey === 'senate' && /President pro tempore|Deputy to the Sovereign/.test(n.p?.role || ''));
    let k = 0;
    for (const seat of (S0.senate || []).slice(0, 34)) { const e = sen[k++]; if (!e) break; sit(seat, k === 1 && !pro ? 'President pro tempore' : k === 2 ? 'Secretary of the Senate' : `Senator from ${e[0]}`, 'senator', e[1], e[2]); }
  } else if (room === 'cabinet') {
    const have = new Set(cast.list.filter((n) => n.roomKey === 'cabinet').map((n) => n.p?.role || n.title));
    const T = CAB_TITLES.filter((t) => !have.has(t)); let k = 0;
    for (const seat of (S0.cabinet || []).filter((x) => x.kind === 'cab' || x.room === 'cabinet')) { if (k >= T.length) break; if (sit(seat, T[k], 'cabinet')) k++; }
  }
}

// ------------------------------------------------------------------ your own five minutes at the hearing, and your vote
async function yourTime(G, P) {
  const wb = document.getElementById('watch'); if (wb) wb.style.display = 'none';
  try { return await yourTime2(G, P); } finally { G.ui.endTalk?.(); if (wb) wb.style.display = ''; }
}
async function yourTime2(G, P) {
  const C = G.career, s = C.s, b = s.bill || {}, ui = G.ui, W = P.witness?.[0], chair = P.chair?.[0];
  const wN = W ? (W.p?.name || W.name) : 'The witness', A = s.office === 'senate' ? 'Senator' : 'Member';
  const Q = [
    ['What does it cost, and who pays?', () => `About ${NU.costText(b.cost) || 'what the department says'}, ${A}. ${b.stakes === 'landmark' ? 'It is not small. The counties pay first.' : 'The treasury can bear it.'}`, 0.5, 'cost'],
    [`What does it do for ${s.officeState || 'my state'}?`, () => `For ${s.officeState || 'your state'}? ${fit(G.seed.you.party, b.pos || {}) > 0 ? 'More than for most, honestly.' : 'Less than you would like. I will not pretend.'}`, 1, 'home'],
    [`Isn\u2019t the third clause a giveaway?`, () => `${(b.clauses || [])[2] ? cap(b.clauses[2]) + ' was' : 'That clause was'} written by people who wanted it, ${A}. Not by me.`, 1.2, 'hostile'],
    ['Who asked for this bill?', () => `${b.sponsor || 'Its sponsor'} did, ${A}${b.town ? ', for ' + b.town : ''}.`, 0.3, 'who'],
    ['Would you stake your name on it?', () => `I am here under oath, ${A}. That is my name on the record.`, 0.8, 'name'],
    ['What happens if we do nothing?', () => b.why || 'It gets worse, slowly, and then all at once.', 0.6, 'nothing'],
  ];
  try { Q.splice(1, 0, ...NU.playerQuestions(G, b, A)); } catch (e) { console.warn('nuance', e); }
  const IWs = [P.iw0?.[0], P.iw1?.[0]].filter((n) => n?._iw);
  for (const n of IWs) { const w = n._iw; Q.push([`To ${w.name}, for ${IN.nameOf(w.org)}: ${w.side > 0 ? 'what is in this bill for your members?' : 'who is paying for you to be here?'}`, () => IN.answerYou(G, w, b, A), w.side > 0 ? 0.5 : 0.8, 'iw' + w.side, n]); }
  const used = new Set(); let tone = 0;
  const cam = (n) => { if (n?.pos && G.proceedings?.watching && !G.talking) G.camRig.setShot({ pos: G.proceedings.camPos, look: { x: n.pos.x, y: n.pos.y + 1.4, z: n.pos.z }, fov: 34 }, 0.7); };
  for (let k = 0; k < 3; k++) {
    const opts = Q.filter((q) => !used.has(q[3]));
    cam(chair);
    const i = await ui.say({ name: chair?.p?.name || 'The Chair', role: 'Chair of the Committee', line: k === 0 ? `The ${A} from ${s.officeState || G.seed.you.state} is recognised. Five minutes.` : `The ${A} has time remaining.`, choices: [...opts.map((q) => ({ t: q[0] })), { t: 'I yield back the balance of my time.' }], ask: 'Or put your own question to the witness\u2026' });
    let ans, qt, who2 = W;
    if (i && typeof i === 'object') {
      // a typed question goes to whichever witness it names, or to the department's
      const t = String(i.text).toLowerCase(); who2 = IWs.find((n) => [lastName(n._iw.name), n._iw.org.k].some((x) => x && t.includes(String(x).toLowerCase()))) || W;
      qt = i.text; cam(who2);
      const LT = G.livetalk; let r2 = null;
      if (LT?.up && who2) try { r2 = await LT.reply(who2, `(At the hearing on the ${b.title}, under oath${who2._iw ? `, testifying ${who2._iw.side > 0 ? 'for' : 'against'} it for ${IN.nameOf(who2._iw.org)}` : ''}, ${G.seed.you.name} asks you:) ${i.text}`, (t2) => ui.setLine?.(t2)); } catch (e) { }
      ans = r2?.text || (LT?.offline ? LT.offline(who2, i.text) : `I will have to come back to the committee on that, ${A}.`); C.nudge('standing', 0.6, 0, 100);
    } else {
      if (i == null || i >= opts.length) break;
      const q = opts[i]; used.add(q[3]); qt = q[0]; ans = q[1](); who2 = q[4] || W; C.nudge('standing', q[2], 0, 100); if (q[3] === 'hostile') tone--; else tone++;
    }
    cam(who2); who2?.speak?.(Math.min(6, 1 + ans.length * 0.04)); G.voices?.say?.(who2, ans);
    await ui.say({ name: who2 && who2 !== W ? (who2.p?.name || who2.name) : wN, role: who2?._iw ? `${who2._iw.role}, for ${IN.nameOf(who2._iw.org)}` : 'The witness', you: `You: ${qt}`, line: ans, choices: [{ t: 'Go on' }] });
  }
  ui.endTalk?.();
  s.cmteTone = tone; s.cmteAsked = s.day; C.done?.('hearing'); C.log(`You questioned ${wN} at the hearing on the ${b.title}.`, 'vote'); C.note(`Questioned ${wN} at the committee hearing on the ${b.title}.`);
  bus.emit('bark', { npc: chair, name: chair?.p?.name || 'The Chair', text: `The ${A}\u2019s time has expired. Thank you.`, why: 'work' });
}
async function yourVote(G, P) {
  const wb = document.getElementById('watch'); if (wb) wb.style.display = 'none';
  try { return await yourVote2(G, P); } finally { G.ui.endTalk?.(); if (wb) wb.style.display = ''; }
}
async function yourVote2(G, P) {
  const C = G.career, s = C.s, b = s.bill || {}, ui = G.ui, chair = P.chair?.[0], H = C.house;
  s.cmteDay = s.day;
  const i = await ui.say({ name: chair?.p?.name || 'The Chair', role: 'Chair of the Committee', line: `The clerk calls the roll on ordering the ${b.title} reported favourably. The clerk reaches your name.`, choices: [{ t: 'Aye.' }, { t: 'No.' }, { t: 'Present.' }] });
  ui.endTalk?.();
  const mem = (P.member || []).filter((n, k, a) => a.indexOf(n) === k);
  let aye = i === 0 ? 1 : 0, no = i === 1 ? 1 : 0;
  // the committee's vote is the true sum of each seated member's own vote, from his own evolving stance
  let indiv = null; try { indiv = DK.tallyMembers(G, 'committee'); } catch (e) { console.warn('docket tally', e); }
  let present = 0;
  if (indiv && indiv.members.length) { aye += indiv.aye; no += indiv.no; present = indiv.abstain; }
  else for (const n of mem) { const st = H && n.p?.id != null ? H.stance(n.p.id) : null; const y = st ? st === 'y' : (fit(n.p?.party || 'IND', b.pos || {}) + (rng('cv' + n.id + s.day)() - 0.5) * 0.6) > 0; if (y) aye++; else no++; }
  const ok = aye > no, me = ['aye', 'no', 'present'][i] || 'present';
  const line = `On this vote the ayes are ${aye}, the noes ${no}${present ? `, and ${present} present` : ''}. ${ok ? `The ${b.title} is ordered reported favourably.` : 'The motion is not agreed to. The bill stays in committee.'}`;
  bus.emit('bark', { npc: chair, name: chair?.p?.name || 'The Chair', text: line, why: 'work' }); chair?.speak?.(5);
  s.cmteReport = { id: b.id, day: s.day, ok, aye, no, me };
  try { DK.rollCall(G, 'committee', { aye, no, me, ok }); } catch (e) { console.warn('docket roll', e); }
  C.log(`Committee vote on the ${b.title}: ${aye} to ${no}, ${ok ? 'reported' : 'held in committee'}. You voted ${me}.`, 'vote');
  C.wire(ok ? `Committee reports the ${b.title}, ${aye} to ${no}` : `The ${b.title} stalls in committee, ${aye} to ${no}`, 'The Wire');
  if (H) H.seats.forEach((st, j) => { if (st.id != null && G.seed.people.find((x) => x.id === st.id)?.cmte) H.push(j, ok ? 0.02 : -0.02); });
  C.nudge('standing', i === 2 ? -0.3 : 0.6, 0, 100); bus.emit('whip');
}

// ------------------------------------------------------------------ the gallery: go and sit in on any room that sits, and watch
const WATCH = {
  floor: { name: 'The House Floor', at: [2, 3, 31.4, 0], cam: [[2, 7.6, 30.5], [2, 5.4, 56]], seat: 'The public gallery' },
  senate: { name: 'The Senate', at: [9, 3, -34.5, Math.PI], cam: [[9, 6.2, -33.2], [9, 4.0, -50]], seat: 'The Senate gallery' },
  court: { name: 'The High Court', at: [-22, 3, -37.5, Math.PI], cam: [[-22, 6.2, -41.5], [-22, 4.5, -53.6]], seat: 'The public benches' },
  committee: { name: 'The hearing room', at: [23, 3, -8, Math.PI], cam: [[23, 6.0, -7.4], [23, 4.6, -20.2]], seat: 'The public rows', dais: [[23, 4.95, -20.2], [23, 4.1, -11.5]] },
  cabinet: { name: 'The Cabinet Room', at: [-30, 3, 19, -Math.PI / 2], cam: [[-29.2, 5.2, 19], [-42, 3.9, 19]], seat: 'Against the wall', head: true },
};
const fmtH = (h) => fmtTime(Math.round(h * 60));
function nextSit(G, room) { const h = hour(G); for (const [a] of SIT[room] || []) if (a > h) return a; return null; }
export function galleryView(G) {
  const s = G.career.s, head = ['pres', 'sov'].includes(s.office);
  return G.ui.sheet((doc, done) => {
    const mk = (t, c) => { const n = document.createElement(t); if (c) n.className = c; return n; };
    const k = mk('div', 'kick'); k.textContent = 'The gallery'; const h = mk('h2'); h.textContent = 'Sit in and watch';
    const p0 = mk('p', 'note'); p0.textContent = 'Every room of the Republic that sits in public. Take a seat; they go on with their business in front of you.';
    doc.append(k, h, p0);
    for (const [room, W] of Object.entries(WATCH)) {
      if (W.head && !head) continue;
      const on = sitting(G, room), nx = nextSit(G, room), it = mk('div', 'item');
      const hh = mk('div', 'h'); hh.textContent = W.name + (on ? ' \u00b7 sitting now' : '');
      const m = mk('div', 'note'); m.textContent = on ? (BUILD_ABOUT[room] || 'In session.') : nx != null ? `Rises again at ${fmtH(nx)}. ${BUILD_ABOUT[room] || ''}` : 'Done for the day. It sits again tomorrow morning.';
      const a = mk('div', 'acts'); const b = mk('button', 'btn' + (on ? ' primary' : '')); b.textContent = on ? 'Go and watch' : nx != null ? 'Go and wait for it' : 'Not today'; b.disabled = !on && nx == null;
      b.onclick = () => { done(null); watch(G, room); };
      a.append(b); it.append(hh, m, a); doc.append(it);
    }
    const a = mk('div', 'acts'); const c = mk('button', 'btn'); c.textContent = 'Close'; c.onclick = () => done(null); a.append(c); doc.append(a);
  });
}
function ownSeat(G, room) {
  const cap = G.cap, s = G.career.s; if (!cap) return null;
  if (G.isHead && room === 'floor' && cap.headSeatHouse) { const h = cap.headSeatHouse; return { pos: [h.x, h.y + 1.42, h.z - 0.25], look: [2, 0.9, 40], label: `Your chair on the rostrum` }; }
  if (G.isHead && room === 'senate' && cap.headSeatSenate) { const h = cap.headSeatSenate; return { pos: [h.x, h.y + 1.25, h.z + 0.1], look: [9, 3.9, -42], label: `Your chair on the dais` }; }
  if (G.isHead && room === 'committee') return { pos: [23, 4.95, -20.2], look: [23, 4.1, -11.5], label: 'Your seat on the dais', fov: 60 };
  const desks = room === 'floor' && s.office === 'house' ? cap.seats.house : room === 'senate' && s.office === 'senate' ? cap.seats.senate : null;
  if (desks?.length) { const k = Math.abs([...(G.seed.you?.name || 'x')].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % desks.length, d = desks[k];
    return { pos: [d.x, d.y + 0.85, d.z], look: room === 'floor' ? [2, 1.2, 59.5] : [9, 4.6, -54.5], label: room === 'floor' ? 'Your desk on the floor' : 'Your desk in the Senate' }; }
  return null;
}
export async function watch(G, room, opt = {}) {
  const W = WATCH[room], S = G.proceedings; if (!W || !S) return;
  // the head of the government does not watch the cabinet from the wall: it is their table, and they take the chair at its head
  if (room === 'cabinet' && G.isHead) { stopWatch(G, true); const SC = await import('./scenes.js'); if (!G.career.goal('cabinet')?.done) return SC.cabinetScene(G); return SC.cabinetScene(G, { again: true }); }
  stopWatch(G, true);
  const s = G.career.s, member = !opt.public && room === 'committee' && ['house', 'senate'].includes(s.office);
  await G.ui.fade?.(true);
  G.teleport(W.at[0], W.at[1], W.at[2], W.at[3]);
  G.player.state = 'locked'; if (G.player.mesh) G.player.mesh.visible = false;
  // your own seat, where the office gives you one: the head of government's chair on the rostrum of the House and the
  // dais of the Senate; a member's desk on the floor of their own chamber. Anyone else watches from the gallery.
  const own = !opt.public && ownSeat(G, room);
  const [pos, look] = own ? [own.pos, own.look] : member ? W.dais : W.cam;
  S.watching = room; S.member = member; S.camPos = { x: pos[0], y: pos[1], z: pos[2] }; S.camLook = { x: look[0], y: look[1], z: look[2] }; S.follow = !(own && G.isHead);
  const baseFov = own?.fov || (room === 'committee' && member ? 58 : 46);
  G.camRig._resume = G.camRig._resume || 'third'; G.camRig.setShot({ pos: S.camPos, look: S.camLook, fov: baseFov }, 0.01);
  await G.ui.fade?.(false);
  // the panel at the foot of the screen: what is said, and what you can do
  if (!document.getElementById('watchCss')) { const st = document.createElement('style'); st.id = 'watchCss'; st.textContent = 'body.watching #subtitle{display:none!important}#watch{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;width:min(760px,94vw);z-index:20;background:rgba(12,10,8,.82);color:#f1e7cf;border:1px solid rgba(232,207,150,.35);border-radius:10px;padding:10px 14px;font:14px/1.45 var(--serif,Georgia,serif)}#watch .t{font:600 11px system-ui;letter-spacing:.14em;text-transform:uppercase;color:#e8cf96;margin-bottom:4px}#watch .ln{opacity:.6;margin:2px 0}#watch .ln:last-child{opacity:1}#watch .ln b{color:#e8cf96;font-weight:600}#watch .a{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}#watch button{font:600 12px system-ui;color:#f1e7cf;background:rgba(60,48,26,.8);border:1px solid #e8cf96;border-radius:6px;padding:6px 10px;cursor:pointer}'; document.head.append(st); }
  document.getElementById('watch')?.remove(); document.body.classList.add('watching');
  const box = document.createElement('div'); box.id = 'watch';
  const t = document.createElement('div'); t.className = 't'; const lines = document.createElement('div'); const a = document.createElement('div'); a.className = 'a';
  box.append(t, lines, a); document.body.append(box);
  const title = () => { t.textContent = `${own ? own.label : member ? 'Your seat on the dais' : W.seat} \u00b7 ${W.name} \u00b7 ${sitting(G, room) ? 'in session' : 'waiting for the sitting'}`; };
  title();
  const add = (who, text, npc) => { const d = document.createElement('div'); d.className = 'ln'; const b = document.createElement('b'); b.textContent = who ? who + ': ' : '';
    // the little square by the name: the speaker's party, in its colour, as the old sittings showed it
    { const pk = npc?.p?.party || npc?.party, pt = pk && G.seed.parties?.[pk]; if (pt) { const sq = document.createElement('span'); sq.textContent = pk; sq.title = pt.name + (npc.p?.state ? ', ' + npc.p.state : ''); sq.style.cssText = `display:inline-block;min-width:30px;text-align:center;font:700 9.5px/15px var(--sans,system-ui);letter-spacing:.06em;color:#fff;background:${pt.color};border-radius:3px;margin-right:6px;vertical-align:1px`; d.append(sq); } } d.append(b, text); lines.append(d); while (lines.children.length > 4) lines.firstChild.remove(); };
  if (!sitting(G, room)) { const nx = nextSit(G, room); add('', nx != null ? `The room is empty. It sits at ${fmtH(nx)}.` : 'The room has risen for the day.'); }
  const onBark = ({ npc, name, text, why }) => { if (why !== 'work' || !npc || npc.roomKey !== room) return; add(name, text, npc); if (S.follow && npc.pos && !G.talking) G.camRig.setShot({ pos: S.camPos, look: { x: npc.pos.x, y: npc.pos.y + 1.35, z: npc.pos.z }, fov: 34 }, 0.9); };
  const offBark = bus.on('bark', onBark);
  const btn2 = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = fn; a.append(b); return b; };
  const fb = btn2(S.follow ? 'The whole room' : 'Follow the speaker', () => { S.follow = !S.follow; fb.textContent = S.follow ? 'The whole room' : 'Follow the speaker'; if (!S.follow) { S.view = null; S.camLook = { x: look[0], y: look[1], z: look[2] }; G.camRig.setShot({ pos: S.camPos, look: S.camLook, fov: 46 }, 0.8); } });
  const nx = nextSit(G, room);
  if (!sitting(G, room) && nx != null) btn2(`Wait until ${fmtH(nx)}`, () => { const d = Math.floor(G.clock.minute / 1440) * 1440; G.clock.minute = d + Math.round(nx * 60) + 1; title(); S.room = null; add('', 'The doors open. The room fills.'); });
  // through your own eyes, from where you sit, or the view over the room: the button or V switches between them
  const over = { ...S.camPos }, eye = own ? { x: pos[0], y: pos[1], z: pos[2] } : member ? { x: pos[0], y: pos[1] - 0.35, z: pos[2] } : { x: W.at[0], y: W.at[1] + 1.22, z: W.at[2] };
  S.eyes = false;
  const eb = btn2('Through your own eyes', () => toggleEyes());
  const toggleEyes = () => { S.eyes = !S.eyes; S.camPos = S.eyes ? { ...eye } : { ...over }; eb.textContent = S.eyes ? 'The view over the room' : 'Through your own eyes';
    const L = S.camLook; G.camRig.setShot({ pos: S.camPos, look: L, fov: S.eyes ? 58 : 46 }, 0.6); };
  const vkey = (e) => { if (e.code !== 'KeyV' || G.ui.busy || G.talking) return; const tgt = e.target; if (tgt && /INPUT|TEXTAREA/.test(tgt.tagName)) return; e.stopImmediatePropagation(); e.preventDefault(); if (e.type === 'keydown' && !e.repeat) toggleEyes(); };
  window.addEventListener('keydown', vkey, true); window.addEventListener('keyup', vkey, true);
  import('./sessionspeech.js').then((m) => { if (document.getElementById('watch') === box) box.append(m.speakBox(G, room)); });
  btn2(room === 'court' ? 'Read the case (B)' : 'Read the bill (B)', () => import('../ui/reader.js').then((m) => m.toggleReader(G)));
  btn2('Another room', () => { stopWatch(G); galleryView(G); });
  btn2(member || own ? 'Leave your seat' : 'Leave the gallery', () => stopWatch(G));
  const esc = (e) => { if (e.code === 'Escape' && !G.ui.busy) { e.stopPropagation(); e.stopImmediatePropagation(); G.input?.edge?.delete('Escape'); stopWatch(G); } };
  window.addEventListener('keydown', esc, true);
  // the mouse is yours while you watch: point at anyone in the room to see who they are, click to speak with them
  G._noMenuOnUnlock = true; G.input?.releaseLock(); setTimeout(() => { G._noMenuOnUnlock = false; }, 400);
  const cv = G.input?.canvas || document.querySelector('canvas'), tip = document.createElement('div');
  tip.style.cssText = 'position:fixed;pointer-events:none;z-index:30;padding:4px 9px;border-radius:6px;background:rgba(20,16,12,.85);color:#f0e6d2;font:13px/1.3 var(--sans,system-ui);display:none;transform:translate(-50%,-130%);white-space:nowrap';
  document.body.append(tip);
  const v = new THREE.Vector3();
  const hit = (e) => {
    const r = cv.getBoundingClientRect(); let best = null, bd = 46;
    for (const n of G.cast.list) {
      if (n.state === 'gone' || !n.shown) continue;
      const h = n.head; v.set(h.x, h.y - 0.35, h.z); if (v.distanceTo(G.camera.position) > 45) continue;
      v.project(G.camera); if (v.z > 1 || v.z < -1) continue;
      const x = r.left + (v.x + 1) / 2 * r.width, y = r.top + (1 - v.y) / 2 * r.height, d = Math.hypot(x - e.clientX, (y - e.clientY) * 0.6);
      if (d < bd) { bd = d; best = { n, x, y }; }
    }
    return best;
  };
  const move = (e) => { if (G.ui.busy || G.talking) { tip.style.display = 'none'; return; } const b = hit(e); cv.style.cursor = b ? 'pointer' : ''; if (!b) { tip.style.display = 'none'; return; }
    const n = b.n; tip.textContent = `${n.p?.name || n.name}${n.title || n.p?.role ? ' \u00b7 ' + (n.title || n.p.role) : ''} \u2014 click to speak`; tip.style.left = b.x + 'px'; tip.style.top = (b.y - 20) + 'px'; tip.style.display = ''; };
  // and look where you like: drag to turn your head from your seat, the wheel to look closer or wider
  let drag = null, dragged = false, fov = baseFov;
  const dir0 = () => { const dx = S.camLook.x - S.camPos.x, dy = S.camLook.y - S.camPos.y, dz = S.camLook.z - S.camPos.z; return { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }; };
  const aim = () => { const d = S.view; S.camLook = { x: S.camPos.x + Math.sin(d.yaw) * Math.cos(d.pitch) * 10, y: S.camPos.y + Math.sin(d.pitch) * 10, z: S.camPos.z + Math.cos(d.yaw) * Math.cos(d.pitch) * 10 }; G.camRig.setShot({ pos: S.camPos, look: S.camLook, fov }, 0.01); };
  const down = (e) => { if (G.ui.busy || G.talking) return; drag = { x: e.clientX, y: e.clientY }; dragged = false; if (!S.view) S.view = dir0(); };
  const up = () => { drag = null; };
  const lookMove = (e) => { if (!drag || G.ui.busy || G.talking) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!dragged && Math.hypot(dx, dy) < 5) return;
    if (!dragged) dragged = true; };
  // turning your head: a drag of the mouse or a finger, or the right stick, all through the game's look input
  const seatLook = (dx, dy) => { if (G.talking || S.watching !== room) return; if (!S.view) S.view = dir0(); if (S.follow) { S.follow = false; fb.textContent = 'Follow the speaker'; } S.view.yaw -= dx; S.view.pitch = Math.max(-1.1, Math.min(0.9, S.view.pitch - dy)); aim(); };
  const wheel = (e) => { if (G.ui.busy || G.talking) return; e.preventDefault(); fov = Math.max(14, Math.min(70, fov * (e.deltaY > 0 ? 1.08 : 0.93))); if (!S.view) S.view = dir0(); if (S.follow) { S.follow = false; fb.textContent = 'Follow the speaker'; } aim(); };
  const noMenu = (e) => e.preventDefault();
  cv.addEventListener('mousedown', down); window.addEventListener('mouseup', up); window.addEventListener('mousemove', lookMove); cv.addEventListener('wheel', wheel, { passive: false }); cv.addEventListener('contextmenu', noMenu);
  const click = (e) => { if (dragged) { dragged = false; e.stopPropagation(); return; } if (e.button !== 0 || G.ui.busy || G.talking) return; const b = hit(e); if (!b) return; e.stopPropagation(); tip.style.display = 'none'; cv.style.cursor = '';
    const back = () => { box.style.display = ''; if (S.watching === room) G.camRig.setShot({ pos: S.camPos, look: S.camLook, fov }, 0.7); };
    box.style.display = 'none'; import('./talk.js').then((m) => m.talkTo(G, b.n, { afar: { pos: S.camPos, done: back } })); };
  cv.addEventListener('mousemove', move); cv.addEventListener('click', click, true);
  G._seatLook = seatLook; G._seatFlip = () => toggleEyes();
  S.unwatch = () => { if (G._seatLook === seatLook) { G._seatLook = null; G._seatFlip = null; } offBark(); document.body.classList.remove('watching'); window.removeEventListener('keydown', esc, true); window.removeEventListener('keydown', vkey, true); window.removeEventListener('keyup', vkey, true); box.remove(); cv.removeEventListener('mousemove', move); cv.removeEventListener('click', click, true); cv.removeEventListener('mousedown', down); window.removeEventListener('mouseup', up); window.removeEventListener('mousemove', lookMove); cv.removeEventListener('wheel', wheel); cv.removeEventListener('contextmenu', noMenu); tip.remove(); cv.style.cursor = ''; S.view = null; };
  S.room = null;   // the loop sees you arrive, fills the room and opens the sitting
}
export function stopWatch(G, quiet) {
  import('../ui/reader.js').then((m) => { if (m.readerOpen()) m.toggleReader(G); }).catch(() => { });
  const S = G.proceedings; if (!S?.watching) return;
  S.unwatch?.(); S.unwatch = null; S.watching = null;
  if (G.player.mesh) G.player.mesh.visible = true; G.player.state = 'walk';
  if (!quiet) G.camRig.clearShot(0.6);
}

// ------------------------------------------------------------------ nameplates: whoever sits on the dais, the bench or the rostrum has their name in front of them
const PLATE = { committee: { d: 0.84, h: 0.39 }, court: { d: 2.28, h: 0.6 }, floor: { d: 2.02, h: -0.2 } };
const plateTex = new Map();
function plateAt(G, seat, text, room) {
  const o = PLATE[room] || { d: 0.6, h: 0.35 }, P = G.__plates || (G.__plates = new Map());
  const key = seat.id || (seat.x.toFixed(2) + ',' + seat.z.toFixed(2)); const old = P.get(key);
  if (old && old.userData.text === text) return; if (old) { G.scene.remove(old); old.geometry.dispose(); old.material.dispose(); }
  let tex = plateTex.get(text); if (!tex) { tex = signTexture([text], { w: 640, h: 128, size: text.length > 22 ? 40 : 48, bg: '#241a10', fg: '#f0d79a' }); plateTex.set(text, tex); if (plateTex.size > 200) plateTex.delete(plateTex.keys().next().value); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(room === 'floor' ? 1.3 : 0.74, room === 'floor' ? 0.26 : 0.15), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.2 }));
  const fx = Math.sin(seat.yaw), fz = Math.cos(seat.yaw);
  m.position.set(seat.x + fx * o.d, seat.y + o.h, seat.z + fz * o.d); m.rotation.y = seat.yaw; m.rotation.order = 'YXZ'; m.rotation.x = room === 'committee' ? -0.3 : 0;
  m.userData.text = text; G.scene.add(m); P.set(key, m);
}
export function plates(G, room) {
  const cast = G.cast, S0 = G.cap?.seats || {}, s = G.career.s, sur = (n) => lastName(n.p?.name || n.name || '');
  const who = (seat) => cast.list.find((n) => n.seat === seat && n.state !== 'gone');
  if (room === 'committee') {
    const dais = (S0.committee || []).filter((x) => x.kind !== 'witness');
    dais.forEach((seat, k) => {
      const mine = ['house', 'senate'].includes(s.office) && k === dais.length - 1;
      const n = who(seat); const t = mine ? `${s.office === 'senate' ? 'Sen.' : 'Rep.'} ${lastName(G.seed.you.name)}` : n ? `${/Chair/.test(n.p?.role || '') ? 'The Chair, ' : (n.p?.party === 'FED' || n.p?.party === 'COM' ? 'Rep. ' : 'Mr. ')}${sur(n)}` : null;
      if (t) plateAt(G, seat, t, room);
    });
  } else if (room === 'court') {
    for (const seat of S0.court || []) { const n = who(seat); if (n) plateAt(G, seat, `${/Chief/.test(n.p?.role || n.title || '') ? 'The Chief Justice' : 'Justice ' + sur(n)}`, room); }
  } else if (room === 'floor') {
    const sp = G.cap?.speakerSeat; if (sp) { const sk = (G.seed.people || []).find((x) => /^Speaker/.test(x.role || '')); plateAt(G, sp, sk ? `The Speaker \u00b7 ${sk.name}` : 'The Speaker of the House', room); }
  }
}

// ------------------------------------------------------------------ the mouse in a room you sit in: look where you like, point at people, click one
// o: { pos, look, fov, pick(n) } → { stop(), view(): the current look target }. Drag (either button) turns your head,
// the wheel looks closer or wider, pointing at someone names them, clicking them calls o.pick(n).
export function roomMouse(G, o) {
  const cv = G.input?.canvas || document.querySelector('canvas'); G._noMenuOnUnlock = true; G.input?.releaseLock(); setTimeout(() => { G._noMenuOnUnlock = false; }, 400);
  const tip = document.createElement('div');
  tip.style.cssText = 'position:fixed;pointer-events:none;z-index:30;padding:4px 9px;border-radius:6px;background:rgba(20,16,12,.85);color:#f0e6d2;font:13px/1.3 var(--sans,system-ui);display:none;transform:translate(-50%,-130%);white-space:nowrap';
  document.body.append(tip);
  const v = new THREE.Vector3(); let pos = o.pos, fov = o.fov || 46, look = { ...o.look }, view = null, drag = null, dragged = false;
  const hit = (e) => { const r = cv.getBoundingClientRect(); let best = null, bd = 46;
    for (const n of G.cast.list) { if (n.state === 'gone' || !n.shown || (o.only && !o.only(n))) continue; const h = n.head; v.set(h.x, h.y - 0.35, h.z); if (v.distanceTo(G.camera.position) > 45) continue; v.project(G.camera); if (v.z > 1 || v.z < -1) continue;
      const x = r.left + (v.x + 1) / 2 * r.width, y = r.top + (1 - v.y) / 2 * r.height, d = Math.hypot(x - e.clientX, (y - e.clientY) * 0.6); if (d < bd) { bd = d; best = { n, x, y }; } }
    return best; };
  const aim = () => { look = { x: pos.x + Math.sin(view.yaw) * Math.cos(view.pitch) * 10, y: pos.y + Math.sin(view.pitch) * 10, z: pos.z + Math.cos(view.yaw) * Math.cos(view.pitch) * 10 }; G.camRig.setShot({ pos, look, fov }, 0.01); o.onLook?.(); };
  const dir0 = () => { const c = G.camRig.shot?.look || look, dx = c.x - pos.x, dy = c.y - pos.y, dz = c.z - pos.z; return { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }; };
  const free = () => !G.talking || o.whileTalking;
  const move = (e) => { if (drag || !free()) { tip.style.display = 'none'; return; } const b = hit(e); cv.style.cursor = b ? 'pointer' : ''; if (!b) { tip.style.display = 'none'; return; }
    const n = b.n; tip.textContent = `${n.p?.name || n.name}${n.title || n.p?.role || n.staff?.title ? ' \u00b7 ' + (n.staff?.title || n.title || n.p.role) : ''} \u2014 ${o.hint || 'click to speak'}`; tip.style.left = b.x + 'px'; tip.style.top = (b.y - 20) + 'px'; tip.style.display = ''; };
  const down = (e) => { drag = { x: e.clientX, y: e.clientY }; dragged = false; };
  const up = () => { drag = null; };
  const lookMove = (e) => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!dragged && Math.hypot(dx, dy) < 5) return;
    if (!dragged) { dragged = true; tip.style.display = 'none'; } };
  // the turning itself comes from the game's own look input: a drag of the mouse or a finger, or the right stick
  const seatLook = (dx, dy) => { if (!free()) return; if (!view) view = dir0(); view.yaw -= dx; view.pitch = Math.max(-1.1, Math.min(0.9, view.pitch - dy)); aim(); };
  G._seatLook = seatLook;
  const wheel = (e) => { e.preventDefault(); fov = Math.max(14, Math.min(70, fov * (e.deltaY > 0 ? 1.08 : 0.93))); if (!view) view = dir0(); aim(); };
  const click = (e) => { if (dragged) { dragged = false; e.stopPropagation(); return; } if (e.button !== 0 || !free()) return; const b = hit(e); if (!b) return; e.stopPropagation(); tip.style.display = 'none'; cv.style.cursor = ''; o.pick?.(b.n); };
  const noMenu = (e) => e.preventDefault();
  cv.addEventListener('mousemove', move); cv.addEventListener('mousedown', down); window.addEventListener('mouseup', up); window.addEventListener('mousemove', lookMove); cv.addEventListener('wheel', wheel, { passive: false }); cv.addEventListener('click', click, true); cv.addEventListener('contextmenu', noMenu);
  return {
    setFlip(fn) { G._seatFlip = fn; },
    stop() { if (G._seatLook === seatLook) { G._seatLook = null; G._seatFlip = null; } cv.removeEventListener('mousemove', move); cv.removeEventListener('mousedown', down); window.removeEventListener('mouseup', up); window.removeEventListener('mousemove', lookMove); cv.removeEventListener('wheel', wheel); cv.removeEventListener('click', click, true); cv.removeEventListener('contextmenu', noMenu); tip.remove(); cv.style.cursor = ''; },
    get looking() { return !!view; }, get fov() { return fov; }, reset() { view = null; fov = o.fov || 46; },
    get pos() { return pos; }, setPos(p, f) { pos = p; if (f) fov = f; if (view) aim(); },
  };
}

export function witnessGroundedClaim(G, b) {
  const s = G?.career?.s || {};
  const ref = s.leg?.referrals?.[String(b?.id ?? b?.title)];
  const clause0 = b?.clauses?.[0] ? String(b.clauses[0]).replace(/\.$/, '') : 'its operative section';
  const amendCount = (b?.amended || []).length + (ref?.markupAmendments?.length || 0);
  if (ref?.reportNo) {
    return `Under ${ref.reportNo}, ${b?.sponsor || 'the sponsor'} introduced ${b?.title || 'this measure'} on Day ${b?.introDay || ref.referredDay || s.day} to enact ${clause0}${amendCount ? `, with ${amendCount} recorded amendment(s) in the file` : ''}.`;
  }
  return `The record shows ${b?.sponsor || 'the sponsor'} filed ${b?.title || 'this bill'} regarding ${b?.domain || 'public policy'} (${clause0}); our testimony rests on those written clauses.`;
}
