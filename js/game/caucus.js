// The party in session. You call your own members to the Caucus Room and take the chair at the head of the table;
// they come in, sit, and argue the day's business among themselves (the bill, the count, the price of a vote, who is
// unhappy) while you listen, as at the cabinet table. The camera turns to whoever speaks; the mouse looks round the room,
// a click on anyone catches their eye (they turn to you when the item is done), V switches between your own eyes and
// the view over the room. You decide only where the chair must: hold the line, a free vote, or what it will take.
import * as THREE from 'three';
import { el, clamp, rng, bus, sleep, fmtTime, lastName } from '../util.js';
import { caseFor, argsOf } from './lawbook.js';

const Y = 3;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pick = (a, r) => a[Math.floor(r() * a.length)];

export function canCaucus(G) {
  const s = G.career.s; return !!s.bill && ['house', 'senate', 'sov', 'gov'].includes(s.office);
}

export async function caucusScene(G) {
  const { ui, player, career: C, cast, cap, seed } = G, s = C.s;
  if (s.flags?.caucusDay === s.day) { ui.toast('The party has met today. They will not come twice.'); return; }
  const party = seed.you.party, pname = seed.parties?.[party]?.name || 'the party';
  // who comes: your own members, those in the building first, then whoever can be fetched
  const mine = cast.list.filter((n) => n.p && n.p.party === party && (n.role === 'member' || n.role === 'senator' || n.role === 'speaker') && !n.deleg);
  mine.sort((a, b) => (a.state === 'gone') - (b.state === 'gone') || (b.p.influence ?? 0) - (a.p.influence ?? 0));
  const ppl = mine.slice(0, 10);
  if (ppl.length < 3) { ui.toast(`Not enough of ${pname} in the building to call a meeting.`); return; }
  const chairs = (cap.seats.caucus || []).filter((q) => q.kind === 'chair');
  const head = cap.caucusHead;
  await ui.fade(true); ui.bars(true);
  ppl.forEach((n, i) => { const seat = chairs[i]; if (!seat) return; seat.taken = null; const g = { type: 'seat', key: 'cau:' + i, seat }; cast.summon(n, g); n.placeAt(g); n.show?.(true); });
  player.place(head.x - 0.6, Y, head.z, Math.PI / 2); player.sitOn(head);
  G.camRig._resume = G.camRig._resume || 'third';
  const EYE = { x: head.x + 0.15, y: Y + 1.22, z: head.z }, OVER = { x: -23.2, y: Y + 3.6, z: 59.8 }, ROOM = { x: -30, y: Y + 0.9, z: 53 };
  G.camRig.setShot({ pos: V(EYE.x, EYE.y, EYE.z), look: V(ROOM.x, ROOM.y, ROOM.z), fov: 52 }, 0.01);
  await sleep(300); await ui.fade(false);
  s.flags ||= {}; s.flags.caucusDay = s.day;

  let asked = null, eyes = true;
  const PM = await import('./proceedings.js');
  const mouse = PM.roomMouse(G, { pos: EYE, look: ROOM, fov: 52, whileTalking: true, hint: 'click: they will turn to you after this item', only: (n) => ppl.includes(n),
    pick: (n) => { asked = n; ui.toast(`You catch ${n.name.split(' ')[0]}\u2019s eye. They will turn to you when this is done.`, '', 3500); } });
  const vb = el('button', { class: 'btn small', style: { position: 'fixed', top: '14px', left: '50%', transform: 'translateX(-50%)', zIndex: 40 }, onclick: () => flip() }, el('kbd', null, 'V'), ' The view over the room');
  G._meeting = 'caucus';
  const rb = el('button', { class: 'btn small', style: { position: 'fixed', top: '14px', left: 'calc(50% + 150px)', zIndex: 40 }, onclick: () => import('../ui/reader.js').then((m) => m.toggleReader(G)) }, el('kbd', null, 'B'), ' Read the bill');
  document.body.append(rb);
  const SS = await import('./sessionspeech.js');
  const sbx = el('div', { style: { position: 'fixed', top: '52px', left: '50%', transform: 'translateX(-50%)', width: 'min(560px, 92vw)', zIndex: 40, color: '#f0e6d2' } }, SS.speakBox(G, 'caucus', { people: ppl }));
  document.body.append(sbx);
  document.body.append(vb);
  const flip = () => { eyes = !eyes; mouse.setPos(eyes ? EYE : OVER, eyes ? 52 : 44); vb.lastChild.textContent = eyes ? ' The view over the room' : ' Through your own eyes'; G.camRig.setShot({ pos: mouse.pos, look: G.camRig.shot?.look || ROOM, fov: eyes ? 52 : 44 }, 0.6); };
  const vkey = (e) => { if (e.code !== 'KeyV') return; const t = e.target; if (t && /INPUT|TEXTAREA/.test(t.tagName)) return; e.stopImmediatePropagation(); e.preventDefault(); if (e.type === 'keydown' && !e.repeat) flip(); };
  window.addEventListener('keydown', vkey, true); window.addEventListener('keyup', vkey, true);
  const turnTo = (n) => { if (!n?.head || mouse.looking) return; const h = n.head; G.camRig.setShot({ pos: mouse.pos, look: { x: h.x, y: h.y - 0.3, z: h.z }, fov: eyes ? 34 : 26 }, 0.8); };
  const aside = async () => { while (asked) { const n = asked; asked = null; ui.endTalk(); const TK = await import('./talk.js'); n._ctx = `The ${pname} caucus is sitting round the table in the Caucus Room, and the chair has turned to you between speakers. Answer as a member of the party, on the business in hand: the ${s.bill?.title || 'bill'}.`; await TK.talkTo(G, n); n._ctx = null; } };
  // a line from someone at the table: it is spoken, the camera turns to them, and it moves on by itself unless you stop it
  const role = (n) => `${n.p.state ? n.p.state + ' \u00b7 ' : ''}${doubtSet.has(n) ? 'for it, with doubts' : { y: 'for it', n: 'against it', u: 'undecided' }[st(n)] || ''}`;
  const doubtSet = new Set();
  const hear = async (n, line, choices) => {
    turnTo(n); n.speak(Math.min(6, 0.8 + line.length * 0.045));
    const auto = !choices, ms = 2200 + line.length * 42;
    let timer = null;
    if (auto) timer = setTimeout(() => { const a = document.activeElement; if (a && /INPUT|TEXTAREA/.test(a.tagName)) return; if (ui.choices) ui.pick(0); }, ms);
    const r = await ui.say({ name: n.name, role: role(n), line, choices: choices || [{ t: 'Go on' }] });
    clearTimeout(timer); await aside(); return r;
  };
  const st = (n) => C.house?.stance(n.p.id) || 'u';
  const H = C.house, b = argsOf(C, s.bill), r = rng('caucus:' + s.day);
  const cnt = () => H.count();
  const chairN = ppl[0];
  const ayes = ppl.filter((n) => st(n) === 'y'), noes = ppl.filter((n) => st(n) === 'n'), und = ppl.filter((n) => st(n) === 'u');
  const nm = (n) => lastName(n.name);
  const eco = s.eco || {}, bread = Number(s.bread || 2.6).toFixed(2), unemp = ((eco.unemp ?? 0.08) * 100).toFixed(1);
  const domain = (b.domain || 'the country').toLowerCase();
  try {
    const c0 = cnt();
    await hear(chairN, `Order. ${pname} is in session, and the chair is here, so mind yourselves. One item: the ${b.title}. The roll is at ${fmtTime((b.voteHour || 17) * 60)}. The House stands ${c0.aye} for, ${c0.no} against, ${c0.und} still saying nothing. ${c0.need} carries it. Around this table: ${ayes.length} for, ${noes.length} against, ${und.length} who have not told me.`);
    if (b.does) await hear(chairN, `For those who have not read it: it ${b.does}${b.clauses?.[0] ? ', ' + b.clauses[0] : ''}. ${b.cost ? (b.cost < 0 ? `It raises \u0192${Math.abs(b.cost).toLocaleString('en-US')} a year.` : `It costs \u0192${b.cost.toLocaleString('en-US')}.`) : ''} ${b.gain?.length ? `${b.gain.slice(0, 3).join(', ')} ${b.gain.length === 1 ? 'does' : 'do'} well out of it` : ''}${b.lose?.length ? `; ${b.lose.slice(0, 3).join(', ')} ${b.lose.length === 1 ? 'pays' : 'pay'} for it` : ''}. ${ppl.some((x) => b.lose?.includes(x.p.state)) ? 'Some of you sit for those states, and I know it.' : ''}`.replace(/\s+/g, ' ').trim());
    // the debate: they answer each other, for and against, the undecided in between
    const order = [];
    const A = ayes.filter((n) => n !== chairN), N = noes.filter((n) => n !== chairN), U = und.filter((n) => n !== chairN);
    // a table that agrees still argues: when nobody is against, the least certain of the ayes say what troubles them
    const leanOf = (n) => { const i = H.seatOf(n.p.id); return i < 0 ? 0 : H.lean[i]; };
    const doubt = doubtSet;
    if (N.length + U.length < 2) { A.sort((a, c) => leanOf(a) - leanOf(c)); for (const d of A.splice(0, Math.min(2, Math.max(0, A.length - 1)))) { doubt.add(d); U.push(d); } }
    for (let i = 0; i < 6; i++) { const L = [A, N, U][i % 3]; if (L.length) order.push(L.shift()); }
    while (order.length < 4 && (A.length || N.length || U.length)) order.push((A.length ? A : N.length ? N : U).shift());
    let prev = chairN; const usedLines = new Set();
    for (const n of order) {
      const v = st(n), tr = n.p.traits || {}, hot = (tr.temper ?? 50) > 62, me = n.p.state || 'my state';
      const sideOf = (x) => doubt.has(x) ? 'd' : st(x), mine = sideOf(n);
      const reply = prev !== chairN && sideOf(prev) !== mine ? (hot ? `${nm(prev)} can say that with a straight face. I cannot. ` : `With respect to ${nm(prev)}: `) : prev !== chairN ? `${nm(prev)} has it right, and I will add one thing. ` : '';
      let line;
      const own = b.args ? caseFor(b, n, doubt.has(n) ? 'doubt' : v, r, usedLines) : null;
      if (own) line = reply + own;
      else if (v === 'y') line = reply + pick([`The ${b.title} is what we told ${me} we would do. If we lose it with our own votes we will not get to try again before the election.`, `${unemp}% out of work and bread at ${bread}. People in ${me} are not asking us whether the act is perfect, they are asking whether we did anything.`, `I have read every clause. The part on ${domain} is the best thing this House has written in a session. Vote for it and stop admiring the problem.`], r);
      else if (v === 'n') line = reply + pick([`I was sent here by ${me}, not by this table. The ${b.title} costs ${me} more than it gives it, and I will say so in the roll.`, `Read section by section, it hands the ${domain} to the people who already run it. I will not put our name on that.`, `We are being told to vote for it because it is ours. That is the worst reason there is, and the country can smell it.`], r);
      else if (doubt.has(n)) line = reply + pick([`I will vote aye, and I want it written down that I said this: the part on ${domain} will cost ${me} before it pays. Somebody at this table should have a plan for the year in between.`, `Aye from me, because it is ours. But I have had three letters from ${me} this week and none of them thanked us. Ask yourselves why.`, `I am for it. I am not for how fast it is going. Bills that run this fast come back to bite the people who carried them.`], r);
      else line = reply + pick([`I could be brought round. ${me} needs a road mended and a school roof, and I would like to hear somebody at this table say the words.`, `I have not decided, and I resent being counted before I have. Tell me what happens to ${domain} in ${me} the morning after it passes.`, `My mail is split down the middle. I will go where the chair goes if the chair tells me why.`], r);
      if (hot && r() < 0.5 && prev && prev !== n) line += ` And ${nm(prev)} knows it.`;
      await hear(n, line);
      // someone across the table cannot help it
      if (r() < 0.45) { const other = ppl.find((x) => x !== n && st(x) !== v && x !== chairN); if (other) await hear(other, pick([`Hear, hear\u2014no. Not hear, hear.`, `That is not what you said in committee, ${nm(n)}.`, `Sit down, ${nm(n)}; we have all read it.`, `Then vote your conscience and let the rest of us vote ours.`], r)); }
      prev = n;
    }
    // the chair turns to you
    const c1 = cnt(), short = Math.max(0, c1.need - c1.aye);
    const i = await hear(chairN, `${short ? `We are ${short} short in the House.` : 'We have the votes in the House, if nobody wanders.'} The table would like to hear from the head of it.`, [
      { t: 'The party votes aye. All of us.', sub: 'A whipped vote: the waverers come in; those against resent it' },
      { t: 'A free vote. Every member to their own conscience.', sub: 'They will remember you trusted them; the count does not move' },
      { t: 'Tell me what it would take.', sub: 'Promises to the undecided: a road, a school roof, a hearing' },
    ]);
    if (i === 0) {
      let came = 0; for (const n of ppl) { const v = st(n); if (v === 'u') { H.win(n.p.id, true); came++; } else if (v === 'n') { C.bumpRel(n.p.id, -6, 0); H.push(H.seatOf(n.p.id), 0.08); } else C.bumpRel(n.p.id, 2, 0); }
      const more = H.swing(2, { party }); bus.emit('whip');
      C.log(`You whipped the ${pname} caucus on the ${b.title}: ${came} at the table came in, ${more} more across the party.`, 'whip');
      const loud = noes[0] || ppl[ppl.length - 1];
      await hear(loud, st(loud) === 'y' ? 'Then aye. But I will be counting the favours, and so will my state.' : `Noted, chair. ${loud.p.state || 'My state'} will hear that I was told to.`);
    } else if (i === 1) {
      for (const n of ppl) C.bumpRel(n.p.id, 5, 0);
      C.nudge('approval', 0.4, 0, 100); C.log(`You gave the ${pname} caucus a free vote on the ${b.title}.`, 'whip');
      await hear(ppl[Math.min(1, ppl.length - 1)], 'That is the first time in a while anyone at the head of this table has trusted us. We will not waste it.');
    } else {
      const u = und[0] || noes[0] || ppl[1];
      const price = b.args?.ask?.length ? pick(b.args.ask, r) : pick(['a road from the county seat to the railway', 'a new roof on the school before the frost', 'a hearing for the mill that closed', 'the post office kept open'], r);
      const j = await hear(u, `For ${u.p.state || 'my state'}? ${price[0].toUpperCase() + price.slice(1)}. In writing, before the roll.`, [{ t: 'In writing. You have it.', sub: 'a promise: kept if you deliver within the week' }, { t: 'I do not buy votes.' }]);
      if (j === 0) { H.win(u.p.id, true); C.bumpRel(u.p.id, 8, 0); (s.promises ||= []).push({ t: `${price} for ${u.p.state || 'their state'} (${u.name})`, d: s.day, due: s.day + 7 }); bus.emit('whip'); C.log(`You promised ${u.name} ${price}. They will vote aye.`, 'whip'); await hear(u, 'Then aye, and I will tell them at home who to thank.'); }
      else { C.bumpRel(u.p.id, -3, 0); await hear(u, 'Then I will decide at the roll, like everybody else.'); }
    }
    // other business: whoever is unhappy says so
    const sore = ppl.filter((n) => (n.p.traits?.loyalty ?? 50) < 40 && n !== chairN)[0];
    if (sore) await hear(sore, pick([`Other business. Some of us were not asked before the act was written. Next time, ask.`, `Other business: the committee seats. Some states have three and some have none. I will not say which; you can count.`, `Other business: we read about this act in the Record before we read it here. That is not how a party works.`], r));
    const c2 = cnt();
    await hear(chairN, `Then we stand ${c2.aye} for in the House, ${c2.need} needed. The caucus is adjourned. Go and find your members.`, [{ t: 'Adjourn' }]);
  } finally { mouse.stop(); vb.remove(); rb.remove(); sbx.remove(); G._meeting = null; import('../ui/reader.js').then((m) => { if (m.readerOpen()) m.toggleReader(G); }); window.removeEventListener('keydown', vkey, true); window.removeEventListener('keyup', vkey, true); }
  ui.endTalk();
  C.note(`The ${pname} caucus met on the ${b.title}.`); C.wire(`${pname} meets behind closed doors on the ${b.title}`, 'The Republic Record');
  await ui.fade(true);
  for (const n of ppl) cast.summon(n, null);
  player.stand(); G.camRig.clearShot(0.8); ui.bars(false);
  await sleep(200); await ui.fade(false);
}
