// The press conference, open: each reporter brings their own question about whatever is actually happening (the
// bill, the desk, the war, bread, the polls, abroad, the corridor, what you did today, what you promised them last
// time), in their own paper's voice, and does not ask what has been asked before. With live talk on, they put it
// in their own words, told what was asked and answered at earlier conferences; without it, the question is
// composed from today's facts and an angle, and remembered, so it is not heard again. You answer in your own
// words, or with one of the lines offered; your words are judged the way a speech is, and the reporter may press.
import { rng, clamp, lastName } from '../util.js';
import { topicsOf } from './newsdesk.js';
import { score, reception } from './address.js';

const norm = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const pick = (r, a) => a[Math.floor(r() * a.length)];
const cap = (t) => String(t || '').charAt(0).toUpperCase() + String(t || '').slice(1);
const sent = (t, n = 160) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); const m = s.match(/^.*?[.!?](?=\s|$)/); const o = (m ? m[0] : s); return o.length > n ? o.slice(0, n - 1).replace(/\s+\S*$/, '') + '\u2026' : o; };

// a reporter's paper: friendly, hostile, money or the towns
export function slantOf(n) {
  const o = String(n?.p?.outlet || ''), L = n?.p?.lines || {};
  if (/record|herald|loyal/i.test(o)) return { k: 'friend', lean: 1 };
  if (/courier|commonwealth|clarion|opposition/i.test(o)) return { k: 'foe', lean: -1 };
  if (/ledger|exchange|money|bourse|financ|trade/i.test(o)) return { k: 'money', lean: 0 };
  if (/gazette|county|town|valley|river|post/i.test(o)) return { k: 'towns', lean: 0 };
  const h = [...String(n?.p?.name || o)].reduce((a, c) => a + c.charCodeAt(0), 0);
  return [{ k: 'friend', lean: 1 }, { k: 'foe', lean: -1 }, { k: 'money', lean: 0 }, { k: 'towns', lean: 0 }][h % 4];
}
const WANTS = { friend: { bill: 3, you: 3, polls: 2, abroad: 2, eco: 1 }, foe: { promise: 4, back: 3, eco: 3, war: 3, corridor: 3, you: 2, bill: 2 }, money: { eco: 4, bill: 3, desk: 2, abroad: 2, war: 1 }, towns: { eco: 3, trip: 4, war: 2, bill: 2, back: 2 } };

// ------------------------------------------------------------------ what there is to ask about today
export function beatsOf(G, canned = []) {
  const C = G.career, s = C.s, T = [], A = G.address || 'sir', YN = G.seed.you?.name || '';
  for (const t of topicsOf(G)) T.push({ k: t.k, title: t.title, facts: t.facts, about: t.title });
  // the structured questions keep their lines (and their promises): attach them to their beat
  for (const q of canned) {
    const k = /bill|act|law/i.test(q.topic) && !/desk/i.test(q.q) ? (/is on your desk/.test(q.q) ? 'desk' : 'bill') : /bread/i.test(q.topic) ? 'eco' : /war/i.test(q.topic) ? 'war' : /esopus/i.test(q.topic) ? 'trip' : /engine/i.test(q.topic) ? 'engine' : /numbers/i.test(q.topic) ? 'polls' : 'misc';
    const b = T.find((x) => x.k === k);
    if (b && !b.canned) { b.canned = q; b.facts = (b.facts || '') + ' ' + q.q; }
    else T.push({ k, title: q.topic, facts: q.q, about: q.topic, canned: q });
  }
  // what you told them before, and whether it held
  for (const pr of (s.flags.promises || []).filter((x) => x.state !== 'open' && x.day >= s.day - 4).slice(-3)) {
    T.push({ k: 'promise', title: 'your word', about: `the promise "${pr.t}"`, facts: `On day ${pr.day} ${YN} told ${pr.paper}: "${pr.t}." It ${pr.state === 'kept' ? 'held' : 'did not happen'}.`, pr });
  }
  for (const m of (s.pressMem || []).filter((x) => x.d < s.day && x.d >= s.day - 5 && x.a && !x.back).slice(-4)) {
    T.push({ k: 'back', title: m.title || 'what you said', about: `what you said on ${m.title || 'that'}`, facts: `On day ${m.d}, asked by ${m.outlet} about ${m.title}, ${YN} answered: "${sent(m.a, 200)}". Since then: ${(s.log || []).filter((x) => x.d > m.d).slice(-2).map((x) => x.t).join(' ') || 'little has visibly changed.'}`, m });
  }
  const st = (s.wire || []).filter((w) => w.d === s.day && !/President on|said this morning/.test(w.h)).slice(-3);
  for (const w of st) T.push({ k: 'story', title: sent(w.h, 70), about: 'a story on the wire', facts: `On the wire today${w.paper ? ' (' + w.paper + ')' : ''}: ${w.h}` });
  if (!T.length) T.push({ k: 'misc', title: 'the day', about: 'the day', facts: `A quiet day in the capital. ${A} has said little in public.` });
  return T;
}

// the beat this reporter goes for: what their paper wants, not what was asked lately, not what has been asked today
function choose(G, n, beats, today, r) {
  const s = G.career.s, sl = slantOf(n), W = WANTS[sl.k] || {}, mem = s.pressMem || [];
  let best = null, bs = -1e9;
  for (const b of beats) {
    if (today.has(b.k + ':' + b.title)) continue;
    const recent = mem.filter((m) => m.k === b.k && m.title === b.title && m.d >= s.day - 2).length, mine = mem.filter((m) => m.outlet === n.p.outlet && m.k === b.k && m.d >= s.day - 3).length;
    const sc = (W[b.k] || 1) + (b.canned ? 1.2 : 0) - recent * 2.2 - mine * 3 + r() * 2;
    if (sc > bs) { bs = sc; best = b; }
  }
  return best || beats[Math.floor(r() * beats.length)];
}

// ------------------------------------------------------------------ the question, offline: composed, never the same twice
const OPEN = {
  friend: ['{A}, thank you.', '{A}, good {tod}.', '{A}, if I may.', '{A}, {outlet}.'],
  foe: ['{A}, {outlet}.', '{A}, a straight question, I hope for a straight answer.', '{A}, people are asking.', '{A}.', 'With respect, {A}.'],
  money: ['{A}, {outlet}, on the numbers.', '{A}, follow the money for a moment.', '{A}.', '{A}, the markets are watching this.'],
  towns: ['{A}, from {outlet}. My readers are a long way from this room.', '{A}, out in the towns they want to know.', '{A}.', '{A}, a question from the country.'],
};
const ASK = {
  bill: { friend: ['Is this the bill that defines your term?', 'What do you say to members who are still undecided?', 'How confident are you of the count?'], foe: ['Who is paying for this, and have you told them?', 'How many of those votes did you buy, and with what?', 'If it fails, whose fault is it?', 'Why should anyone trust a count your own whip will not show us?'], money: ['What does it cost, and where does the money come from?', 'Which industries win and which lose by it?', 'Has the Treasury signed off on these numbers?'], towns: ['What changes for a family in the towns if it passes?', 'Why should a farmer two hundred miles from here care?', 'Who in the country asked for this?'] },
  desk: { friend: ['When will you sign it?', 'Is there anything in it you would change?'], foe: ['Have you read every clause, or only the summary?', 'Will you veto it, or do you not have the nerve?', 'What is in it you would rather we did not notice?'], money: ['What does it do to the budget?', 'Who lobbied you on it this week?'], towns: ['What does it mean for the towns?', 'Who did you hear from outside this building before deciding?'] },
  eco: { friend: ['Are things getting better?', 'What do you say to people who still feel the pinch?'], foe: ['How do you explain the price of bread to a family that cannot pay it?', 'Why is more of the country out of work this week?', 'Is the government simply out of ideas on prices?'], money: ['When does the price come down, and what is the mechanism?', 'Is the treasury position sustainable?', 'Are you going to intervene in the grain market?'], towns: ['When will people in the towns feel it at the shop?', 'What do you say to the families queuing for the ration?'] },
  war: { friend: ['Is the end in sight?', 'What do you say to the families of the fallen?'], foe: ['How many more dead before you talk peace?', 'Who decided this, and will they answer for it?', 'Is the war being run, or just endured?'], money: ['What is the war costing the treasury a week?', 'Will you borrow to pay for it?'], towns: ['The towns are burying their sons. What do you say to them?', 'Will the draft reach the towns next?'] },
  polls: { friend: ['What will you do with the mandate?', 'Do you take the numbers as an endorsement?'], foe: ['Why are you losing the country?', 'Is it time to change course?', 'Who do you blame for the numbers?'], money: ['Do the numbers change your budget plans?'], towns: ['Do you think the country outside the capital agrees with you?'] },
  you: { friend: ['How did today go, in your own words?', 'Was today a turning point?'], foe: ['What did today actually achieve?', 'Was that leadership or theatre?'], money: ['Did today cost anything we will see in the budget?'], towns: ['Will anyone outside this building notice what happened today?'] },
  abroad: { friend: ['Are the realms taking us more seriously?'], foe: ['Are we one cable from a crisis?', 'Who is actually running foreign policy?'], money: ['What does it mean for the ports and the trade?'], towns: ['Does any of that reach the towns?'] },
  corridor: { friend: ['Is the government working together?'], foe: ['Were deals made in that corridor that we will never see?', 'Who walked to whom, and what was promised?'], money: ['Did money change hands in that meeting?'], towns: ['Why is it always the corridors, never the country?'] },
  trip: { friend: ['Will you go to the people yourself?'], foe: ['Why has it taken this long?', 'Will you go, or send a photograph?'], money: ['What is the damage going to cost?'], towns: ['When will you come and see it with your own eyes?', 'What do you say to the families who lost everything?'] },
  engine: { friend: ['How does the Engine help the government?'], foe: ['Who governs here, you or the machine in the basement?', 'What has the Engine told you that we do not know?'], money: ['What does the Engine cost to run?'], towns: ['Do the towns get any say in what the Engine decides?'] },
  promise: { friend: ['What happened there?'], foe: ['Why should anyone believe what you say at this lectern today?', 'Will you apologise for it?', 'What else have you said that will not happen?'], money: ['What did that cost?'], towns: ['People in the towns heard you say it. What do you tell them now?'] },
  back: { friend: ['Do you stand by that?', 'Has it worked out the way you said?'], foe: ['Do you stand by that, now?', 'Was that true when you said it?', 'What changed?'], money: ['What has it cost since?'], towns: ['Has anything changed out in the towns since you said that?'] },
  story: { friend: ['Is it accurate?', 'What is the government\u2019s response?'], foe: ['Did you know about it, and when?', 'Will anyone resign?', 'Why did we hear it from the wire and not from you?'], money: ['Does it move the markets?'], towns: ['What does it mean for ordinary people?'] },
  misc: { friend: ['What is on your mind today?'], foe: ['What exactly have you done this week?'], money: ['Any word on the budget?'], towns: ['What do you want the country to hear today?'] },
};
const LEADS = {
  bill: (b) => `On ${/^the /i.test(b.title) ? b.title : 'the ' + b.title}.`, desk: (b) => `On ${/^the /i.test(b.title) ? b.title : 'the ' + b.title}, on your desk.`, eco: (b) => sent(b.facts, 130), war: (b) => sent(b.facts, 130), polls: (b) => sent(b.facts, 140),
  you: (b) => `Today you ${sent(String(b.facts).replace(/^Today [^:]*:\s*/, '').replace(/^You /, ''), 120).replace(/^[A-Z]/, (c) => c.toLowerCase())}`, abroad: (b) => sent(b.facts, 140), corridor: (b) => sent(b.facts, 140),
  trip: (b) => sent(b.facts, 140), engine: () => 'On the Engine.', promise: (b) => `You told ${b.pr.paper} "${b.pr.t}". It ${b.pr.state === 'kept' ? 'held' : 'did not happen'}.`,
  back: (b) => `${b.m.d === b._day - 1 ? 'Yesterday' : 'On day ' + b.m.d} you told ${b.m.outlet === b._outlet ? 'me' : b.m.outlet}, on ${b.m.title}: "${sent(b.m.a, 110)}"`,
  story: (b) => sent(b.facts.replace(/^On the wire today[^:]*:\s*/, 'The wire is reporting: '), 150), misc: () => '',
};
export function composeQ(G, n, b, r) {
  const s = G.career.s, sl = slantOf(n).k, seen = new Set((s.pressMem || []).map((m) => norm(m.q)));
  const h = (s.clock?.min ?? G.clock?.minute ?? 600) % 1440 / 60, tod = h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening';
  b._day = s.day; b._outlet = n.p.outlet;
  const opens = OPEN[sl] || OPEN.friend, asks = ((ASK[b.k] || ASK.misc)[sl] || []).concat(...Object.values(ASK[b.k] || ASK.misc)), lead = (LEADS[b.k] || LEADS.misc)(b) || '';
  for (let i = 0; i < 40; i++) {
    const q = [pick(r, opens).replace('{A}', G.address || 'Sir').replace('{outlet}', n.p.outlet).replace('{tod}', tod), lead, pick(r, i < 20 ? (ASK[b.k] || ASK.misc)[sl] || asks : asks)].filter(Boolean).join(' ').replace(/\s+/g, ' ');
    if (!seen.has(norm(q))) return q;
  }
  return `${G.address || 'Sir'}, ${n.p.outlet}. ${lead} ${pick(r, asks)} And I would like an answer this time.`.replace(/\s+/g, ' ');
}

// ------------------------------------------------------------------ the question, live
export async function askQ(G, n, b, today, onText) {
  const C = G.career, s = C.s, r = rng('pq:' + s.day + ':' + n.name + ':' + b.k + ':' + today.size), LT = G.livetalk, fb = composeQ(G, n, b, r);
  if (!LT?.up) return { text: fb, live: false };
  const before = (s.pressMem || []).slice(-14).map((m) => `- day ${m.d}, ${m.outlet}: "${sent(m.q, 160)}"${m.a ? ` \u2014 answered: "${sent(m.a, 120)}"` : ''}`).join('\n');
  const now = [...(today.qs || [])].map((q) => `- "${sent(q, 140)}"`).join('\n');
  const sl = slantOf(n).k, angle = { friend: 'Your paper is friendly to the government, but you are still a reporter: ask something real.', foe: 'Your paper is the opposition\u2019s voice: press hard, hold them to account, no softballs.', money: 'Your paper follows the money: costs, who pays, who gains, the numbers.', towns: 'Your paper speaks for the towns and the country outside the capital: how it lands on ordinary people.' }[sl];
  const ins = `You are at a press conference in the Press Room of the Capitol. ${G.seed.you.name}, the ${G.title}, has just called on you from the lectern. Ask ONE question, one to three sentences, spoken, in your own voice, as a reporter for ${n.p.outlet}. ${angle}
Your subject: ${b.about}. What is known: ${b.facts}
Questions already asked at earlier press conferences (never ask any of these again, or the same thing in other words; if you return to one, press on what has happened since or on what was not answered):
${before || '- none yet'}
Already asked in this room today (ask something different):
${now || '- none yet'}
Address them as "${G.address}". Ask only the question: no stage directions, no quotation marks, no preamble about yourself.`;
  const res = await LT.line(n, ins, fb, onText, 0, 160, true);
  let q = String(res.text || fb).replace(/^["\u201c]|["\u201d]$/g, '').trim();
  if (!res.live || !q || (s.pressMem || []).some((m) => norm(m.q) === norm(q))) q = fb;
  return { text: q, live: res.live && q !== fb };
}

// ------------------------------------------------------------------ your answer, in your own words: judged like a speech
export function judge(G, n, said) {
  const C = G.career, sc = score(said), words = said.split(/\s+/).filter(Boolean).length, v = reception(G, n, sc);
  const dodge = words < 4 || /^(no comment|next|pass|i will not answer|not today)/i.test(said.trim());
  const ap = clamp(dodge ? -0.4 : v * 0.7 + sc.long * 0.3, -1.2, 1.2), stn = clamp(dodge ? -0.2 : 0.2 + sc.long * 0.5 + Math.max(0, v) * 0.3, -0.5, 1);
  C.nudge('approval', ap, 0, 100); C.s.standing = clamp(C.s.standing + stn, 0, 100);
  if (sc.tone < -0.4) C.nudge('mood', -0.3);
  return { v, dodge, words, ap };
}
export function remember(G, n, b, q, a) {
  const s = G.career.s; s.pressMem = s.pressMem || [];
  s.pressMem.push({ d: s.day, who: n.name, outlet: n.p.outlet, k: b.k, title: b.title, q: String(q).slice(0, 400), a: a ? String(a).slice(0, 400) : '', back: b.k === 'back' });
  if (s.pressMem.length > 90) s.pressMem.splice(0, s.pressMem.length - 90);
}

// the reporter presses, or lets it go
export async function pressOn(G, n, b, q, a, j, onText) {
  const r = rng('po:' + G.career.s.day + ':' + n.name + ':' + q.length), sl = slantOf(n).k, LT = G.livetalk, A = G.address || 'Sir';
  const want = j.dodge || (sl === 'foe' && j.v < 0.3) || r() < 0.3;
  if (!want) return null;
  const seen = new Set((G.career.s.pressMem || []).filter((m) => m.d >= G.career.s.day - 6).map((m) => norm(m.q)));
  const pool = (j.dodge ? [`${A}, that is not an answer.`, `With respect, ${A}, the question stands.`, `So that is a no comment?`, `${A}, you have not answered the question.`].map((x) => x + ' ' + pick(r, (ASK[b.k] || ASK.misc)[sl] || ASK.misc.foe))
    : [`So to be clear, ${A}: ${sent(a, 80).replace(/[.!?]$/, '')}?`, `And if that does not happen, what then?`, `Can you give us a date?`, `Who will answer for it if you are wrong?`, `Is that a promise?`, `Does your own party agree with you on that?`, `What do you say to those who do not believe you?`, `How will we know whether it worked?`, `Have you told the cabinet that?`, `And what will it cost?`, `Is that your view, or the government's?`]).filter((x) => !seen.has(norm(x)));
  if (!pool.length) return null;
  const fb = pick(r, pool);
  if (!LT?.up) return fb;
  const res = await LT.line(n, `You are at a press conference. You asked ${G.seed.you.name} (${G.title}): "${q}"\nThe answer was: "${a}"\nAsk ONE short follow-up, one or two sentences, pressing on what the answer dodged or left open, in your own voice as a reporter for ${n.p.outlet}. Address them as "${A}". Only the question.`, fb, onText, 0, 120, true);
  return String(res.text || fb).replace(/^["\u201c]|["\u201d]$/g, '').trim() || fb;
}
export { choose };
