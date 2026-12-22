// Rooms at work. When a room is sitting, the people in it do their jobs out loud: the High Court hears argument in the
// day's cases, the committee takes testimony on the bill, the Senate and the House debate it, and the cabinet works
// through the business on the President's desk. What they say is built from the day's real matter (the bill and
// its clauses, the acts lately signed, the treasury, the count, the events), it goes in order like a real
// proceeding, and when the model is running they say it in their own words, but on the matter, not small talk.
import { rng, bus, dateOf, lastName, fmtTime } from '../util.js';
import { fit, REALMS } from './state.js';
import { randomLook } from '../actors/rig.js';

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
export function sitting(G, room) { const h = hour(G); return (SIT[room] || []).some(([a, b]) => h >= a && h < b); }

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
  B.push(['chief', `Very well. ${R ? 'Counsel ' + rN : 'Counsel'}, for the Republic.`]);
  B.push(['resp', `Chief Justice, may it please the Court. The Republic\u2019s answer is that ${C.resp}. The House acted within its powers and in plain view.`]);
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
function committeeBeats(G, people, k) {
  const s = G.career.s, b = s.bill || {}, r = rng('cmte:' + s.day + ':' + k), H = G.career.house;
  const cl = b.clauses || [], W = people.witness?.[0], wN = W ? (W.p?.name || W.name) : 'the witness', wT = W?.p?.role || 'for the department';
  const mem = people.member || [], st = (n) => (H && n.p?.id != null ? H.stance(n.p.id) : null);
  const where = (n) => n?.p?.state ? `the Member from ${n.p.state}` : 'the Member';
  const B = [];
  B.push(['chair', `The committee will come to order. We continue the hearing on the ${b.title}. The witness, ${wN}, is still under oath.`]);
  B.push(['witness', `Thank you, Chair. The ${b.title} does ${['nothing', 'one thing', 'two things', 'three things', 'four things', 'five things', 'six things'][cl.length] || cl.length + ' things'}. ${cl[0] ? cap(cl[0]) + '. ' : ''}${cl[1] ? cap(cl[1]) + '. ' : ''}The department\u2019s estimate of the cost is ${b.cost ?? 'in my written statement'}.`]);
  for (let i = 0; i < Math.min(3, mem.length || 2); i++) {
    const m = mem[i], v = m ? st(m) : null, hostile = v === 'n' || (v == null && r() < 0.5), key = `m${i}`;
    B.push(['chair', `The Chair recognizes ${where(m)} for five minutes.`]);
    if (hostile) {
      B.push([key, pick(r, [`${wN}, the third clause \u2014 ${cl[2] || 'the section on the money'} \u2014 who asked for that? Because it was not my county.`, `You say ${b.cost ?? 'a modest sum'}. Your own department said more last spring. Which number do you want on the record?`, `Who in ${m?.p?.state || 'my state'} gets anything from this, ${wN}? Name one town.`, `Why must ${cl[4] ? lc(cl[4]) : 'all of it happen at once'}? What is the hurry?`])]);
      B.push(['witness', pick(r, [`It was asked for by ${b.sponsor || 'the sponsor'}, Member, for ${b.town || 'the towns most affected'}. I will not pretend otherwise.`, `The spring figure did not include the sale of the land. With it, the number I gave is the right one.`, `${b.town || 'Port Bridge'}, Member, and the counties around it. I take your point that it is not yours.`, `Because every session it waits, the people it is for wait too.`])]);
      B.push([key, pick(r, ['I yield back, and I am not satisfied.', 'We will see what the count says. I yield back.', 'I have more, Chair, but my time is gone.'])]);
    } else {
      B.push([key, pick(r, [`${wN}, tell this committee what ${b.why ? 'is happening in ' + (b.town || 'the town') : 'happens if we do nothing'}.`, `Walk us through ${cl[1] ? lc(cl[1]) : 'the second clause'}. Plainly, for the people watching.`, `What would you change in it, if you could change one thing?`])]);
      B.push(['witness', pick(r, [b.why || 'People are waiting on it, Member. That is the short of it.', `${cap(cl[1] || 'The second clause')}. In plain words: the Republic keeps what it needs and pays its own way.`, `I would phase it over two sessions. But I was not asked to write it, only to answer for it.`])]);
      B.push([key, 'Thank you. I yield back.']);
    }
  }
  B.push(['chair', `Without objection, the witness\u2019s full statement will be entered into the record. The committee stands in recess for ten minutes.`]);
  return { title: `Hearing on the ${b.title}`, about: `The committee is taking testimony on the ${b.title} (${cl.slice(0, 3).join('; ')}), sponsored by ${b.sponsor || 'its sponsor'}. ${wN} is the witness.`, beats: B };
}

// ------------------------------------------------------------------ debate in the Senate, and on the House floor
function debateBeats(G, people, k, house) {
  const s = G.career.s, b = s.bill || {}, r = rng((house ? 'floor:' : 'sen:') + s.day + ':' + k), cl = b.clauses || [];
  const chairT = house ? 'The Chair' : 'The Chair', title = (n) => house ? `the Member from ${n?.p?.state || 'the floor'}` : `the Senator from ${n?.p?.state || 'the floor'}`;
  const mem = people.member || [], parties = G.seed.parties || {};
  const favour = (n) => { const p = n?.p?.party || 'IND', l = fit(p, b.pos || {}) + (p === b.party ? 0.3 : 0) + (rng('fv' + (n?.p?.id ?? 0) + b.id)() - 0.5) * 0.5; return l > 0; };
  const B = [];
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
      `I oppose the bill as written. ${cap(cl[4] || 'Doing it all at once')} is reckless. Do it in three sessions and I will vote for it.`,
      `${house ? 'Speaker' : 'President'}, the cost is ${b.cost ?? 'unknown'}, and that is the department\u2019s guess. I will vote no, and I would ask my colleagues from ${m?.p?.state || 'the coast'} to do the same.`,
    ])]);
    if (r() < 0.4) B.push(['chair', pick(r, [`The ${house ? 'Member' : 'Senator'}\u2019s time has expired.`, `Does the ${house ? 'Member' : 'Senator'} yield?`, 'Without objection.'])]);
  }
  if (!house) B.push(['leader', pick(r, [`I ask unanimous consent that the vote on the ${b.title} occur at ${fmtTime((b.voteHour || 17) * 60 + 60)}, with the time equally divided.`, `I suggest the absence of a quorum.`])]);
  B.push(['chair', house ? `The question is on passage of the bill. The vote will be at ${fmtTime((b.voteHour || 17) * 60)}. Debate continues.` : 'Without objection, so ordered.']);
  const p = parties[b.party]?.name || b.party;
  return { title: house ? `The House debates the ${b.title}` : `The Senate debates the ${b.title}`, about: `The ${house ? 'House' : 'Senate'} is debating the ${b.title}, sponsored by ${b.sponsor || 'its sponsor'} of the ${p}: ${cl.slice(0, 3).join('; ')}.`, beats: B };
}

// ------------------------------------------------------------------ the cabinet at its business
function cabinetBeats(G, people, k) {
  const s = G.career.s, b = s.bill || {}, r = rng('cab:' + s.day + ':' + k), H = G.career.house, c = H?.count?.() || { aye: 0, no: 0, und: 0, need: 91 };
  const ev = (s.events || []).filter((e) => e.state !== 'done' && e.state !== 'missed'), desk = (s.desk || [])[0], d = dateOf(s.day, G.seed.clock.year0 || 1812);
  const B = [];
  B.push(['chief', pick(r, [`All right. Three things before the President is free. The count on the ${b.title}, the money, and ${ev[0] ? lc(ev[0].t) : 'the realms'}.`, `Let us go round the table. Keep it short; the vote is at ${fmtTime((b.voteHour || 17) * 60)}.`])]);
  B.push(['treasury', `Treasury: we stand at ${Math.round(s.money?.treasury ?? 0)} in the account. Bread is ${Number(s.bread || 0).toFixed(2)} in the capital. The ${b.title} costs ${b.cost ?? 'what the department says'}, and ${(b.cost || 0) > 600 ? 'I cannot find it without cutting something else' : 'we can carry it'}.`]);
  B.push(['chief', `And the count?`]);
  B.push(['count', `${c.aye} aye, ${c.no} no, ${c.und} still open. ${c.aye >= c.need ? 'It carries if nobody moves.' : `We need ${c.need - c.aye} more to carry it.`}`]);
  if (desk) B.push(['ag', `Attorney General: the ${desk.title} on the desk is lawful as written, but section ${(desk.clauses || []).findIndex((x) => /right of way|section 6/i.test(x)) + 1 || 6} will be in the High Court within the month if it is signed.`]);
  else B.push(['ag', `Attorney General: the Court has two cases on our acts this week. I expect to win one of them.`]);
  B.push(['state', ev.find((e) => e.key === 'reach') ? `State: ${REALMS[ev.find((e) => e.key === 'reach').realm || 'reach'] || 'the Reach'} sends a delegation at six. They will ask about the border, then the grain, in that order. My advice is to give them neither today.` : `State: nothing from abroad that cannot wait until tomorrow. The missions are quiet${d.holiday ? ' for ' + d.holiday.name : ''}.`]);
  B.push(['war', ev.find((e) => /esopus|river|storm|flood/i.test(e.t || '')) ? `War: the engineers are on the river road at Esopus. The levee holds for now; if the rain keeps on, I want the reserve out by tonight.` : `War: the garrisons report nothing out of order. I would like the budget line settled before the Senate gets to it.`]);
  B.push(['chief', pick(r, [`Then the President hears the count and the money first. Anything else goes in the memo.`, `Good. Write it down; the President will want it in one page.`])]);
  return { title: 'The cabinet at its business', about: `The cabinet is working through the day\u2019s business: the count on the ${b.title} (${c.aye} aye, ${c.no} no), the treasury and bread, the Court docket, and ${ev[0] ? lc(ev[0].t) : 'the realms'}.`, beats: B };
}

// ------------------------------------------------------------------ who is in the room, by part
function castOf(G, room) {
  const list = (G.cast?.list || []).filter((n) => n.shown !== false && n.state !== 'gone' && n.goal?.type !== 'gone' && n.roomKey === room && !n.script?.deleg);
  const by = (f) => list.filter(f), role = (n) => String(n.p?.role || n.title || '');
  if (room === 'court') return { chief: by((n) => /Chief Justice/.test(role(n))), justice: by((n) => n.role === 'justice' && !/Chief/.test(role(n))), marshal: by((n) => n.role === 'marshal'), pet: by((n) => n.work === 'pet'), resp: by((n) => n.work === 'resp') };
  if (room === 'committee') { const mem = by((n) => n.role === 'member' || (n.p?.kind === 'member')); return { chair: mem.slice(0, 1), member: mem.slice(1).concat(mem.slice(0, 1)), witness: by((n) => n.work === 'witness') }; }
  if (room === 'senate') { const sen = by((n) => n.role === 'senator'); return { chair: sen.filter((n) => /President pro tempore|Deputy to the Sovereign/.test(role(n))), clerk: sen.filter((n) => /Secretary of the Senate/.test(role(n))), leader: sen.filter((n) => /Leader/.test(role(n))), member: sen.filter((n) => !/President pro tempore|Deputy to the Sovereign|Secretary of the Senate/.test(role(n))) }; }
  if (room === 'floor') return { chair: by((n) => n.role === 'speaker'), clerk: [], member: by((n) => n.role === 'member') };
  // the cabinet: ministers on the sofas of the office, and the staff in the Cabinet Room
  const all = by((n) => n.role === 'cabinet' || n.role === 'staff'), t = (re) => all.filter((n) => re.test(role(n)) || re.test(n.staff?.title || ''));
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
  const Y = rm.y0, day = G.career.s.day, want = room === 'court' ? [['pet', 'Counsel for the petitioner', -22, -47.0, Math.PI], ['resp', 'Counsel for the Republic', -18.6, -45.6, Math.PI]] : room === 'committee' ? [['witness', `Witness, for the department of ${G.career.s.bill?.domain || 'the interior'}`, 18.5, -11.8, Math.PI]] : [];
  for (const [k, title, x, z, yaw] of want) {
    const id = `work:${room}:${k}`; if (cast.list.some((n) => n.id === id)) continue;
    const r = rng(id + ':' + day), fem = r() < 0.5, name = `${pick(r, FIRSTS)} ${pick(r, LASTS)}`, seed = 17000 + Math.floor(r() * 9000);
    const n = cast.spawn({ id, name, title, role: 'worker', seed, party: 'IND', x, y: Y, z, look: randomLook(seed, { fem }) });
    if (n.p) { n.p.name = name; n.p.role = title; n.p.lines = n.p.lines || {}; n.p.lines.bio = `${name}, ${lc(title)}, at work in ${rm.name}.`; }
    n.work = k; n.workRoom = room;
    const g = { type: 'spot', key: id, x, y: Y, z, yaw }; cast.summon(n, g); try { n.placeAt(g); } catch (e) { }
  }
}
function dropExtras(G, room) { const cast = G.cast; if (!cast) return; for (const n of cast.list.slice()) if (n.workRoom === room && !G.talking) cast.remove(n); }

// ------------------------------------------------------------------ the running proceeding in the room you are in
export function startProceedings(G) {
  const S = { room: null, k: 0, i: 0, beats: null, next: 0, about: '', pre: null, heard: [] };
  G.proceedings = S;
  // people in a sitting room keep to their work: no greetings across the well of the Court
  if (G.cast) G.cast.quiet = (n) => !!n.roomKey && !!SIT[n.roomKey] && sitting(G, n.roomKey) && n.roomKey !== 'exec';
  const LT = () => G.livetalk;
  const line = (P, part, text) => {
    const n = who(P, part); if (!n) return false;
    const say = (t) => { n.speak?.(Math.min(6, 1 + t.length * 0.045)); bus.emit('bark', { npc: n, name: n.p?.name || n.name, text: t, why: 'work' }); S.heard.push(`${n.p?.name || n.name}: ${t}`); if (S.heard.length > 6) S.heard.shift(); S.next = performance.now() + 1600 + t.length * 58; };
    // in their own words when the model is free, but held to the beat
    const L = LT();
    if (L?.up && !L.busy && n.p && Math.random() < 0.5) {
      S.next = performance.now() + 15000;
      L.line(n, `${S.about}\nWhat has just been said:\n${S.heard.slice(-4).join('\n') || '(the proceeding is opening)'}\n\nIt is your turn, in your part here. What you are to say, in substance: "${text}"\nSay it in your own words as you would at work in this room: one to three sentences, on the matter only. No small talk, no greeting, nothing about yourself.`, text, null, 14000, 120)
        .then((a) => say(a?.text || text)).catch(() => say(text));
    } else say(text);
    return true;
  };
  setInterval(() => {
    if (!G.ready || !G.player || G.talking || G.ui?.busy) return;
    const P0 = G.player.body?.pos; if (!P0) return;
    const room = G.B?.roomAt(P0.x, P0.y + 0.6, P0.z)?.key || null;
    // the parts for the people in every sitting room, so that if you speak to one, they answer from their work
    for (const n of G.cast?.list || []) { const rk = n.roomKey; n._work = rk && SIT[rk] && sitting(G, rk) && (n.role !== 'worker' || n.workRoom) ? (BUILD_ABOUT[rk] || null) : null; }
    if (room !== S.room) {
      if (S.room && S.room !== room) dropExtras(G, S.room);
      S.room = room; S.beats = null; S.heard = [];
      if (room && BUILD[room] && sitting(G, room)) { extras(G, room); S.next = performance.now() + 2500; }
      return;
    }
    if (!room || !BUILD[room] || !sitting(G, room)) { S.beats = null; return; }
    if (performance.now() < S.next) return;
    const P = castOf(G, room);
    if (!S.beats || S.i >= S.beats.length) {
      if (S.beats) S.k++;
      const m = BUILD[room](G, P, S.k); S.beats = m.beats; S.i = 0; S.about = m.about; BUILD_ABOUT[room] = m.about;
      G.ui?.toast?.(`In session \u00b7 ${m.title}`, '', 5000);
    }
    const [part, text] = S.beats[S.i++];
    if (!line(P, part, text)) S.next = performance.now() + 600;
  }, 400);
  // the business each room is on, known before you walk in
  const prime = () => { for (const k of Object.keys(BUILD)) try { BUILD_ABOUT[k] = BUILD[k](G, castOf(G, k), 0).about; } catch (e) { } };
  bus.on('newday', prime); setTimeout(prime, 3000);
}
const BUILD_ABOUT = {};
export function workOf(room) { return BUILD_ABOUT[room] || null; }
