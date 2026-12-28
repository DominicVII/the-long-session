// Rising to speak in a sitting. Anyone in the room can try; nothing is a wall. What changes is how the room takes
// it: judged the same way as anything you say aloud anywhere (your tone, what you argue, who likes you, how the
// country rates you), and on top of that, by your right to be heard there and the weight you carry. The head of
// state is heard in every chamber and at every table, and coldly at the Court, which hears counsel, not rulers. A
// member speaks on their own floor and in their committee; in the other chamber they are out of order. The chair
// recognises you or gavels you down; the room answers; and if you argued the bill, the undecided who heard it move.
import { bus, clamp, rng, el } from '../util.js';
import { score, reception } from './address.js';

const ROOM_NAME = { floor: 'the House', senate: 'the Senate', committee: 'the committee', court: 'the Court', cabinet: 'the cabinet', exec: 'the cabinet', caucus: 'the caucus' };
const FOR = /\b(vote (aye|yes|for)|support (it|this|the)|pass (it|this|the)|carry (it|this|the)|for (it|this bill|this act)|aye on|in favour|in favor)\b/i;
const AGAINST = /\b(vote (no|nay|against)|oppose|reject|against (it|this|the)|kill (it|this)|defeat (it|this|the)|no on|strike (it|this) down|vote it down)\b/i;

// your right to be heard in a room: 1 is your own chamber, 0 is none
export function rightIn(G, room) {
  const s = G.career.s, o = s.office, head = G.isHead;
  if (room === 'court') return head ? 0.25 : 0.05;
  if (head) return 1;
  if (room === 'floor') return o === 'house' ? 1 : o === 'senate' ? 0.25 : 0.1;
  if (room === 'committee') return o === 'house' ? (s.onCmte ? 1 : 0.75) : 0.25;
  if (room === 'senate') return o === 'senate' ? 1 : o === 'house' ? 0.2 : 0.1;
  if (room === 'caucus') return 1;
  if (room === 'cabinet' || room === 'exec') return 0.35;
  return 0.5;
}

export function sessionSpeech(G, room, said, opt = {}) {
  const C = G.career, s = C.s, H = C.house, you = G.seed.you, cast = G.cast;
  said = String(said || '').trim(); if (!said) return null;
  const right = rightIn(G, room), infl = Number.isFinite(s.influence) ? s.influence : 50;
  const weight = clamp(right * 0.55 + (infl - 50) / 220 + (s.approval - 50) / 220 + ((s.standing ?? 50) - 50) / 260, -0.4, 1.2);
  const hearers = cast.list.filter((n) => n.state !== 'gone' && n.p && (n.roomKey === room || (opt.people || []).includes(n)));
  const sc = score(said), r = rng('sess:' + s.day + ':' + said.length);
  const chairN = room === 'court' ? hearers.find((n) => /Chief Justice/.test(n.p.role || '')) : room === 'senate' ? hearers.find((n) => /pro tempore|Majority Leader|Deputy to/.test(n.p.role || '')) : room === 'floor' ? hearers.find((n) => n.role === 'speaker') : null;
  const sayAs = (n, t, why = 'answer') => { if (!n) { bus.emit('bark', { name: '', text: t, why: 'room' }); return; } n.speak?.(Math.min(6, 1 + t.length * 0.045)); bus.emit('bark', { npc: n, name: n.p?.name || n.name, text: t, why }); };
  // the chair first: recognised, or ruled out of order (you are heard anyway, and the room remembers both)
  const out = right < 0.4;
  if (chairN) sayAs(chairN, out ? pick(r, [`Order. The ${G.title || 'gentleman'} is not a member of ${ROOM_NAME[room]} and has no leave to speak. Order!`, `Out of order. ${room === 'court' ? 'This Court hears counsel, not the government in person.' : 'Take your seat.'}`]) : G.isHead && room !== 'caucus' ? `The chair recognises the ${G.headTitle || 'head of state'}. ${ROOM_NAME[room][0].toUpperCase() + ROOM_NAME[room].slice(1)} will come to order to hear them.` : `The chair recognises ${G.title ? 'the ' + G.title : 'the member'} from ${s.officeState || you.state || 'their state'}.`, 'work');
  if (out) bus.emit('sfx', 'gavel');
  setTimeout(() => bus.emit('bark', { name: you.name, text: said, why: 'you' }), chairN ? 1800 : 0);
  const hear = 2.5 + said.length * 0.045 + (chairN ? 1.8 : 0);
  G._hush = performance.now() + hear * 1000 + 6000;
  // each hearer takes it as they would anywhere, and then as the room takes a speaker of your weight
  const rx = hearers.map((n) => { const v = reception(G, n, sc, r) + (weight - 0.55) * 0.7 + (out ? -0.35 : 0); n.listenT = hear + 4; return { n, v }; });
  const avg = rx.length ? rx.reduce((a, x) => a + x.v, 0) / rx.length : 0;
  const side = FOR.test(said) && !AGAINST.test(said) ? 1 : AGAINST.test(said) && !FOR.test(said) ? -1 : 0;
  setTimeout(() => {
    for (const { n, v } of rx) { if (v > 0.2) n.clapT = 1.5 + v * 2.5; if (n.p?.id != null) C.bumpRel(n.p.id, Math.round(v * 3)); }
    const howl = out ? (avg > 0.25 ? 'The gavel, and under it, a few who agree with you anyway.' : 'The gavel. Muttering. Someone laughs.') : avg > 0.35 ? (room === 'court' ? 'The bench is silent. One justice writes something down.' : 'The room applauds.') : avg > 0.1 ? 'Some applause, and a murmur under it.' : avg > -0.15 ? 'A murmur. Nobody is sure what to make of it.' : 'Silence, then a voice from the back.';
    bus.emit('bark', { name: '', text: howl, why: 'room' }); bus.emit('sfx', avg > 0.1 && !out ? 'applause' : 'murmur');
    const loud = rx.filter((x) => x.n !== chairN).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, rx.length > 6 ? 2 : 1);
    loud.forEach(({ n, v }, i) => setTimeout(() => {
      const fb = v > 0.45 ? pick(r, ['Hear, hear!', 'Put that in the record, every word.', 'That is the first thing said in here this week worth saying.']) : v > 0.15 ? pick(r, ['Well said. Now let us see the votes follow.', 'Fine words. I will hold you to them.']) : v > -0.15 ? pick(r, ['We have heard it. Now may we get on?', 'Is there a question in that, or only a speech?']) : pick(r, ['Sit down!', 'Nobody sent you here to lecture us.', out ? 'You have no business speaking in this room.' : 'We have heard enough of that.']);
      const L = G.livetalk;
      if (L?.up) L.line(n, `${you.name} (${G.address}) has just risen in ${ROOM_NAME[room]} during the sitting${s.bill?.title ? `, on the ${s.bill.title}${(s.bill.clauses || [])[0] ? ` (a clause before it: ${(s.bill.clauses || [])[0]})` : ''}` : ''}${out ? ', without the right to speak there, and was ruled out of order' : ''} and said: "${said}"\nAnswer aloud from your seat in one or two sentences, in your own voice and views; ${v > 0.2 ? 'you are moved by it' : v < -0.2 ? 'you disagree, or object to them speaking' : 'you are not convinced either way'}.`, fb, null, 0, 120, true).then((a) => sayAs(n, a?.text || fb)).catch(() => sayAs(n, fb));
      else sayAs(n, fb);
    }, 1400 + i * 4200));
    // the business at hand moves, if you argued it, in proportion to how the room took you
    let moved = 0;
    const decided = side && s.bill && s.whip?.result && ['floor', 'committee', 'caucus'].includes(room);
    if (side && s.bill && !s.whip?.result && ['floor', 'committee', 'caucus'].includes(room)) {
      const scale = (room === 'floor' ? 1 : room === 'committee' ? 0.6 : 0.5) * clamp(avg + 0.15, -0.5, 1);
      H.seats.forEach((st, i) => { if (room === 'caucus' && st.party !== you.party) return; const v0 = H.vote(i); if (v0 !== 'u' && Math.abs(H.lean[i]) > 0.12) return; H.push(i, side * 0.05 * scale * (0.6 + r() * 0.8)); if (H.vote(i) !== v0) moved++; });
      bus.emit('whip');
    }
    if (side && room === 'senate' && s.senateBill && !s.senateBill.done && s.senateBill.senate) { const d = Math.round(side * clamp(avg + 0.1, -0.5, 1) * 3); s.senateBill.senate.aye = Math.max(0, s.senateBill.senate.aye + d); s.senateBill.senate.no = Math.max(0, s.senateBill.senate.no - d); moved = Math.abs(d); }
    C.nudge('standing', clamp(avg * 2 * (0.5 + sc.long) + (out ? -1.5 : 0), -3, 2.5), 0, 100);
    if (Number.isFinite(s.influence)) s.influence = clamp(s.influence + (avg > 0.25 ? 1 : avg < -0.1 ? -1 : 0), 0, 100);
    const res = `You spoke in ${ROOM_NAME[room]}${out ? ', out of order,' : ''}: \u201c${said.slice(0, 120)}${said.length > 120 ? '\u2026' : ''}\u201d ${howl}${moved ? ` ${moved} ${room === 'senate' ? 'senators' : 'members'} moved ${side > 0 ? 'toward' : 'against'} the bill.` : decided ? ' The vote on the bill has already been taken; it moved nobody\u2019s vote, only their opinion of you.' : side ? ' Nobody changed their vote, but they heard you.' : ''}`;
    C.note(res); C.log(res, 'speech');
    if (rx.length >= 5 || G.isHead) C.wire(`${you.name} ${out ? 'is gavelled down in' : 'speaks in'} ${ROOM_NAME[room]}: \u201c${said.slice(0, 70)}${said.length > 70 ? '\u2026' : ''}\u201d`, 'The Republic Record');
    opt.done?.({ avg, moved, out });
  }, hear * 1000);
  return { right, weight };
}
function pick(r, a) { return a[Math.floor(r() * a.length)]; }

// a line to type into, at the foot of a sitting: what you say is said to the whole room
export function speakBox(G, room, o = {}) {
  const right = rightIn(G, room);
  const wrap = el('div', { style: { display: 'flex', gap: '6px', marginTop: '6px', width: '100%' } });
  const inp = el('input', { type: 'text', maxlength: '600', placeholder: right >= 0.4 ? `Rise and speak to ${ROOM_NAME[room]}\u2026` : `Speak out of turn in ${ROOM_NAME[room]} (you have no seat here)\u2026`, 'aria-label': 'Speak to the room', autocomplete: 'off', style: { flex: '1', minWidth: '0', padding: '7px 10px', borderRadius: '6px', border: '1px solid rgba(255,255,255,.2)', background: 'rgba(0,0,0,.35)', color: 'inherit', font: 'inherit' } });
  const send = () => { const v = inp.value.trim(); if (!v) return; inp.value = ''; inp.blur(); sessionSpeech(G, room, v, o); };
  inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); send(); } else if (e.key === 'Escape') inp.blur(); });
  inp.addEventListener('keyup', (e) => e.stopPropagation());
  wrap.append(inp, el('button', { type: 'button', class: 'btn small', onclick: send }, right >= 0.4 ? 'Speak' : 'Speak anyway'));
  return wrap;
}
