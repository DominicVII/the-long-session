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
  const s = G.career.s; return ['house', 'senate', 'sov'].includes(s.office);
}
// the head of government leads the party; a member sits at the table and the party's own leader takes the chair
export const leadsParty = (G) => G.career.s.office === 'sov' || !!G.career.s.flags?.partyLead;
// the party's weekly sitting: Tuesday morning, before the House sits
export const PARTY_DAY = 'Tuesday', PARTY_HOUR = 8.5;

export async function caucusScene(G) {
  const { ui, player, career: C, cast, cap, seed } = G, s = C.s;
  if (s.flags?.caucusDay === s.day) { ui.toast('The party has met today. They will not come twice.'); return; }
  const party = seed.you.party, pname = seed.parties?.[party]?.name || 'the party';
  const PN = /^the /i.test(pname) ? 'The' + pname.slice(3) : 'The ' + pname;
  // who comes: your own members, those in the building first, then whoever can be fetched
  const mine = cast.list.filter((n) => n.p && n.p.party === party && (n.role === 'member' || n.role === 'senator' || n.role === 'speaker') && !n.deleg);
  mine.sort((a, b) => (a.state === 'gone') - (b.state === 'gone') || (b.p.influence ?? 0) - (a.p.influence ?? 0));
  const lead = leadsParty(G), hasBill = !!s.bill && !s.whip?.result;
  const ppl = mine.slice(0, lead ? 10 : 9);
  if (!lead) { const L = ppl.findIndex((n) => /Leader|Whip|Speaker/.test(n.p.role || '')); if (L > 0) ppl.unshift(...ppl.splice(L, 1)); }
  if (ppl.length < 3) { ui.toast(`Not enough of ${pname} in the building to call a meeting.`); return; }
  const chairs = (cap.seats.caucus || []).filter((q) => q.kind === 'chair');
  const head = cap.caucusHead;
  await ui.fade(true); ui.bars(true);
  const mySeat = lead ? head : chairs[chairs.length - 1];
  ppl.forEach((n, i) => { const seat = lead ? chairs[i] : i === 0 ? head : chairs[i - 1]; if (!seat || seat === mySeat) return; seat.taken = null; const g = { type: 'seat', key: 'cau:' + i, seat }; cast.summon(n, g); n.placeAt(g); n.show?.(true); });
  if (lead) player.place(head.x - 0.6, Y, head.z, Math.PI / 2); else player.place(mySeat.x, Y, mySeat.z, mySeat.ry ?? 0);
  player.sitOn(mySeat);
  G.camRig._resume = G.camRig._resume || 'third';
  const EYE = lead ? { x: head.x + 0.15, y: Y + 1.22, z: head.z } : { x: mySeat.x - 0.2, y: Y + 1.22, z: mySeat.z }, OVER = { x: -23.2, y: Y + 3.6, z: 59.8 }, ROOM = { x: -30, y: Y + 0.9, z: 53 };
  G.camRig.setShot({ pos: V(EYE.x, EYE.y, EYE.z), look: V(ROOM.x, ROOM.y, ROOM.z), fov: 52 }, 0.01);
  await sleep(300); await ui.fade(false);
  s.flags ||= {}; s.flags.caucusDay = s.day; C.done?.('caucus');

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
  window.addEventListener('keydown', vkey, true); window.addEventListener('keyup', vkey, true); mouse.setFlip(flip);   // the controller's view button does what V does
  const turnTo = (n) => { if (!n?.head || mouse.looking) return; const h = n.head; G.camRig.setShot({ pos: mouse.pos, look: { x: h.x, y: h.y - 0.3, z: h.z }, fov: eyes ? 34 : 26 }, 0.8); };
  const aside = async () => { while (asked) { const n = asked; asked = null; ui.endTalk(); const TK = await import('./talk.js'); n._ctx = `${PN} caucus is sitting round the table in the Caucus Room, and the chair has turned to you between speakers. Answer as a member of the party, on the business in hand: the ${s.bill?.title || 'bill'}.`; await TK.talkTo(G, n); n._ctx = null; } };
  // a line from someone at the table: it is spoken, the camera turns to them, and it moves on by itself unless you stop it
  const role = (n) => !hasBill ? `${n.p.state || ''}${n === chairN ? (lead ? '' : ' \u00b7 in the chair') : ''}` : `${n.p.state ? n.p.state + ' \u00b7 ' : ''}${doubtSet.has(n) ? 'for it, with doubts' : { y: 'for it', n: 'against it', u: 'undecided' }[st(n)] || ''}`;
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
  const H = C.house, b = hasBill ? argsOf(C, s.bill) : {}, r = rng('caucus:' + s.day);
  const cnt = () => H.count();
  const chairN = ppl[0];
  const ayes = ppl.filter((n) => st(n) === 'y'), noes = ppl.filter((n) => st(n) === 'n'), und = ppl.filter((n) => st(n) === 'u');
  const nm = (n) => lastName(n.name);
  const eco = s.eco || {}, bread = Number(s.bread || 2.6).toFixed(2), unemp = ((eco.unemp ?? 0.08) * 100).toFixed(1);
  const domain = (b.domain || 'the country').toLowerCase();

  // ---- a week with no bill to whip: the party's own business
  const general = async () => {
    const PT = await import('./party.js'), CR = await import('./careers.js'), CM = await import('./committees.js');
    const sc = PT.seatsOf(G), held = sc[party] || 0, total = Object.values(sc).reduce((a, v) => a + v, 0) || 1, cs = CR.careerOf(G);
    const pn = (k) => seed.parties?.[k]?.name || k, rival = Object.entries(sc).filter(([k]) => k !== party && k !== 'IND').sort((a, c) => c[1] - a[1])[0];
    const left = (cs.election?.day ?? s.day + 30) - s.day, when = left <= 0 ? 'tonight' : left === 1 ? 'tomorrow' : `in ${left} days`;
    const others = ppl.filter((n) => n !== chairN), loy = (n) => n.p.traits?.loyalty ?? 55;
    await hear(chairN, `Order. ${pname} is in session. There is no bill of ours to count this week, so the party\u2019s own business. We hold ${held} of ${total} seats in the House${rival ? `; the ${pn(rival[0])} holds ${rival[1]}` : ''}. The country gives the government ${Math.round(cs.approval ?? 50)} in a hundred, and the election is ${when}. Three items: what we take up next, how we go to the country, and anything members wish to raise.`);
    // 1. what the party takes up next: three members, three fields, each from where they come from
    const fields = CM.COMMITTEES.filter((c) => c.k !== 'foreign' || seed.realms);
    const pitchers = others.slice().sort((a, c) => (c.p.influence ?? 0) - (a.p.influence ?? 0)).slice(0, 3);
    const used = new Set(), pitches = pitchers.map((n) => { const h = Math.abs([...(n.p.state || n.name)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) | 0, 7)); let c = fields[h % fields.length]; for (let k = 1; used.has(c.k) && k < fields.length; k++) c = fields[(h + k) % fields.length]; used.add(c.k); return { n, c }; });
    const why = (c, st) => ({ ways: `the tariff is choking ${st} and the banks lend to nobody under fifty`, armed: `${st} sends more than its share to the frontier and gets the least back`, judic: `the courts in ${st} are a year behind, and a year is a long time to wait for justice`, health: `the schools in ${st} are falling down round the children, and the aged are on relief they cannot live on`, works: `the levees in ${st} will not stand another spring like the last`, land: `${st} is land and timber and nothing else, and the prices are a scandal`, foreign: `the realms are buying our grain cheap and selling us their iron dear` }[c.k] || 'it is overdue');
    for (const { n, c } of pitches) await hear(n, `${c.field[0].toUpperCase() + c.field.slice(1)}. Because ${why(c, n.p.state || 'my state')}. If we do not take it up, the other side will, and they will do it badly.`);
    const choose = async () => {
      const opts = pitches.map(({ n, c }) => ({ t: `${c.field[0].toUpperCase() + c.field.slice(1)} (${lastName(n.name)})`, sub: `Bills on it come up more often for three weeks` }));
      if (lead) { const k = await hear(chairN, 'The chair will hear the head of the table on it.', [...opts, { t: 'None of them yet. The party waits a week.' }]); return k < pitches.length ? k : -1; }
      const u = await hear(chairN, 'Does any member wish to speak for one of these?', [...opts.map((o) => ({ ...o, t: 'Speak for ' + o.t[0].toLowerCase() + o.t.slice(1) })), { t: 'Say nothing' }]);
      const fav = pitches.reduce((bi, x, k) => ((x.n.p.influence ?? 0) > (pitches[bi].n.p.influence ?? 0) ? k : bi), 0);
      if (u >= pitches.length) return fav;
      const heed = r() < clamp(0.35 + (C.rel(chairN.p.id)?.[0] ?? 0) / 160 + ((s.standing ?? 50) - 50) / 220, 0.1, 0.85);
      return heed ? u : fav;
    };
    const k = await choose();
    if (k >= 0) {
      const { n, c } = pitches[k]; s.plank = { k: c.k, field: c.field, kinds: c.kinds, by: n.name, d: s.day };
      C.bumpRel(n.p.id, 6, 0); for (const x of pitches) if (x !== pitches[k]) C.bumpRel(x.n.p.id, -2, 0);
      await hear(chairN, `Then ${c.field} it is, for the next three weeks. ${lastName(n.name)}, you will draft with the committee. The rest of you, find your members and tell them why.`);
      C.log(`${pname} takes up ${c.field}, on ${n.name}\u2019s motion.`, 'whip');
    } else await hear(chairN, 'Then we wait a week and see what the country asks for. Noted.');
    // 2. how the party goes to the country
    if (left > 0 && left <= 60) {
      const ld = others.filter((n) => loy(n) >= 55), loose = others.filter((n) => loy(n) < 55);
      const sp = loose[0] || others[others.length - 1];
      await hear(sp, `On the election. Some of us sit in close seats. I would sooner run on my own name than on the party\u2019s; the party is not popular where I come from.`);
      const opts = [{ t: 'Everyone runs on the party\u2019s record', sub: 'The loyal are pleased; members in close seats resent it' }, { t: 'Every member runs their own race', sub: 'The close seats are grateful; the party holds together less tightly' }];
      let j;
      if (lead) j = await hear(chairN, 'The head of the table?', opts);
      else { const u = await hear(chairN, 'Does any member wish to speak to it?', [...opts.map((o) => ({ ...o, t: 'Urge it: ' + o.t[0].toLowerCase() + o.t.slice(1) })), { t: 'Say nothing' }]); const own = (cs.approval ?? 50) >= 50 ? 0 : 1; j = u < 2 && r() < clamp(0.35 + (C.rel(chairN.p.id)?.[0] ?? 0) / 160, 0.1, 0.8) ? u : own; await hear(chairN, j === 0 ? 'The chair\u2019s view: we run together, on what we have done.' : 'The chair\u2019s view: every member knows their own seat best. Run your own race.'); }
      if (j === 0) { for (const n of ld) C.bumpRel(n.p.id, 3, 0); for (const n of loose) C.bumpRel(n.p.id, -3, 0); s.partyLine = { how: 'record', d: s.day }; }
      else { for (const n of loose) C.bumpRel(n.p.id, 4, 0); for (const n of others) { if (n.p.traits) n.p.traits.loyalty = clamp((n.p.traits.loyalty ?? 55) - 1, 0, 100); } s.partyLine = { how: 'own', d: s.day }; }
    }
    // 3. a member's grievance: settle it, or let it fester (loyalty is what keeps a member from crossing the floor)
    const sore = others.filter((n) => n !== pitches[k]?.n).sort((a, c) => loy(a) - loy(c))[0];
    if (sore) {
      const g = pick([`the committee seats: ${sore.p.state || 'my state'} has none, and some states have three`, `we read about the party\u2019s business in the Record before we hear it in this room`, `nobody at this table has set foot in ${sore.p.state || 'my state'} since the last election`, `the party\u2019s money all goes to the safe seats and none to the close ones`], r);
      await hear(sore, `Other business. I will say it plainly, since nobody else will: ${g}. I have been patient. I am running out of it.`);
      let j;
      if (lead) j = await hear(chairN, 'The chair will take that up with the head of the table.', [{ t: 'Put it right. They are owed it.', sub: `${lastName(sore.name)} grows more loyal; others notice who is listened to` }, { t: 'The party cannot run on complaints.', sub: `${lastName(sore.name)} grows less loyal and may look across the floor` }]);
      else { const u = await hear(chairN, 'Does any member wish to speak to that?', [{ t: `Back ${lastName(sore.name)}: they have a point`, sub: `They will remember it; the chair may not thank you` }, { t: 'Say nothing' }]); if (u === 0) { C.bumpRel(sore.p.id, 6, 0); C.bumpRel(chairN.p.id, -2, 0); } j = u === 0 && r() < 0.55 ? 0 : r() < 0.5 ? 0 : 1; }
      if (j === 0) { if (sore.p.traits) sore.p.traits.loyalty = clamp(loy(sore) + 6, 0, 100); C.bumpRel(sore.p.id, lead ? 6 : 2, 0); await hear(chairN, `${lastName(sore.name)} has a fair point, and it will be put right before the next sitting. Minute it.`); await hear(sore, 'Then I will believe it when I see it. But thank you.'); C.log(`${pname} promised to put right ${sore.name}\u2019s complaint.`, 'whip'); }
      else { if (sore.p.traits) sore.p.traits.loyalty = clamp(loy(sore) - 4, 0, 100); C.bumpRel(sore.p.id, lead ? -5 : -1, 0); await hear(chairN, 'The member is heard. The party has larger business. Moving on.'); await hear(sore, 'Moving on. Yes. I expect I will be, one of these days.'); }
    }
    // 4. a name from across the floor, if there is one worth asking
    try { const cand = cast.list.filter((n) => n.p && n.p.party && n.p.party !== party && n.p.party !== 'IND' && (n.role === 'member' || n.role === 'senator')).map((n) => ({ n, o: PT.courtOdds(G, n.p.id) })).filter((x) => x.o && x.o.o > 0.12).sort((a, c) => c.o.o - a.o.o)[0];
      if (cand) await hear(chairN, `One more thing. ${cand.n.name} of the ${pn(cand.n.p.party)} has been seen in our cloakroom twice this week. ${lead ? 'If the head of the table were to ask them to coffee, they might say yes.' : 'Somebody should ask them to coffee.'}`); } catch (e) { }
    await hear(chairN, `${PN} is adjourned. Same time next ${PARTY_DAY}.`, [{ t: 'Adjourn' }]);
  };
  try {
    if (!hasBill) await general(); else {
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
    let i;
    if (!lead) {
      // a member does not decide for the party: you can only urge, and the chair weighs you against everyone else
      const u = await hear(chairN, `${short ? `We are ${short} short in the House.` : 'We have the votes in the House, if nobody wanders.'} Does any member wish to speak before the chair decides?`, [
        { t: 'Urge a whipped vote: the party votes aye together', sub: 'The chair decides; your standing with them counts' },
        { t: 'Urge a free vote', sub: 'Every member to their own conscience' },
        { t: 'Say nothing; leave it to the chair' }]);
      const rel = C.rel(chairN.p.id)?.[0] ?? 0, own = short > 0 ? 0 : 1;
      const heed = u < 2 && r() < clamp(0.3 + rel / 160 + ((s.standing ?? 50) - 50) / 220, 0.1, 0.85);
      i = u < 2 && heed ? u : own;
      if (u < 2 && heed) { C.bumpRel(chairN.p.id, 1, 0); await hear(chairN, `The member puts it well, and the chair agrees. ${i === 0 ? 'The party votes aye. All of us.' : 'A free vote, then.'}`); }
      else if (u < 2) await hear(chairN, `I have heard the member. ${i === 0 ? 'But we are short, and the party votes aye.' : 'But the chair will not whip a vote it already has. Members are free.'}`);
      else await hear(chairN, i === 0 ? 'Then the party votes aye. All of us.' : 'Then it is a free vote. Every member to their conscience.');
    } else i = await hear(chairN, `${short ? `We are ${short} short in the House.` : 'We have the votes in the House, if nobody wanders.'} The table would like to hear from the head of it.`, [
      { t: 'The party votes aye. All of us.', sub: 'A whipped vote: the waverers come in; those against resent it' },
      { t: 'A free vote. Every member to their own conscience.', sub: 'They will remember you trusted them; the count does not move' },
      { t: 'Tell me what it would take.', sub: 'Promises to the undecided: a road, a school roof, a hearing' },
    ]);
    if (i === 0) {
      let came = 0; for (const n of ppl) { const v = st(n); if (v === 'u') { H.win(n.p.id, true); came++; } else if (v === 'n') { C.bumpRel(n.p.id, -6, 0); H.push(H.seatOf(n.p.id), 0.08); } else C.bumpRel(n.p.id, 2, 0); }
      const more = H.swing(2, { party }); bus.emit('whip');
      C.log(`${lead ? 'You' : lastName(chairN.name)} whipped the ${pname} caucus on the ${b.title}: ${came} at the table came in, ${more} more across the party.`, 'whip');
      const loud = noes[0] || ppl[ppl.length - 1];
      await hear(loud, st(loud) === 'y' ? 'Then aye. But I will be counting the favours, and so will my state.' : `Noted, chair. ${loud.p.state || 'My state'} will hear that I was told to.`);
    } else if (i === 1) {
      for (const n of ppl) C.bumpRel(n.p.id, 5, 0);
      C.nudge('approval', 0.4, 0, 100); C.log(`${lead ? 'You' : lastName(chairN.name)} gave the ${pname} caucus a free vote on the ${b.title}.`, 'whip');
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
    }
  } finally { mouse.stop(); vb.remove(); rb.remove(); sbx.remove(); G._meeting = null; import('../ui/reader.js').then((m) => { if (m.readerOpen()) m.toggleReader(G); }); window.removeEventListener('keydown', vkey, true); window.removeEventListener('keyup', vkey, true); }
  ui.endTalk();
  if (hasBill) { C.note(`${PN} caucus met on the ${b.title}.`); C.wire(`${pname} meets behind closed doors on the ${b.title}`, 'The Republic Record'); }
  else { C.note(`${PN} met on its own business${s.plank?.d === s.day ? `: it takes up ${s.plank.field}` : ''}.`); C.wire(`${pname} meets in the Caucus Room${s.plank?.d === s.day ? `; members say ${s.plank.field} comes next` : ''}`, 'The Republic Record'); }
  await ui.fade(true);
  for (const n of ppl) cast.summon(n, null);
  player.stand(); G.camRig.clearShot(0.8); ui.bars(false);
  await sleep(200); await ui.fade(false);
}

export { CAUCUSES, ensureLegislature, whipCount, caucusForMember } from './legislature_depth.js';

export function caucusMemberReason(G, member, bill, stance) {
  const s = G?.career?.s || {};
  const state = member?.state || member?.p?.state || 'my district';
  const rec = s.leg?.memberRecords?.[String(member?.id ?? member?.p?.id ?? '')];
  const sponsor = bill?.sponsor || 'the sponsor';
  const grudge = rec?.grudges?.[sponsor] || 0;
  const favors = rec?.favorsOwed || 0;
  const loyalty = rec ? Math.round(rec.partyLoyalty * 100) : 72;
  if (stance === 'y') {
    if (favors > 0) return `I committed to back ${bill?.title || 'this bill'} to honor our floor coalition for ${state} (party loyalty ${loyalty}%).`;
    return `${state} stands to gain from ${bill?.domain || 'this measure'}, and I will hold my aye vote for ${sponsor}.`;
  }
  if (stance === 'n') {
    if (grudge > 0) return `I cannot back ${sponsor} after our last split; ${state} will not carry the cost of ${bill?.title || 'this bill'}.`;
    return `My voters in ${state} cannot absorb the burden of ${bill?.title || 'this bill'} without amendments.`;
  }
  return `I am still weighing ${bill?.title || 'this bill'} against my commitments in ${state} before the roll is called.`;
}
