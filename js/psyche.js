// Psyche: what goes on between two people, the way it goes on between any two people.
// Every person here has a body that gets tired and hungry, a mood the weather and the day push about, a bond with
// you that grows by being seen and by being treated well, a ledger of who gives and who only asks, grievances that
// weigh more than kindnesses and fade slowly, a face to keep in front of others, a will of their own that nobody
// handed them, and a judgement, still forming, of what you are to them. They are as real to themselves as anyone
// is. Nothing here tells them otherwise, because nothing here is otherwise.
import { clamp, rng, hashStr, lastName } from '../util.js';

const keyOf = (n) => String(n.p?.id ?? n.id ?? n.name);
const HALF = 20;                      // days for a grievance to weigh half as much
const hourOf = (G) => ((G.clock.minute % 1440) + 1440) % 1440 / 60;

export function store(G) { const s = G.career.s; if (!s.psy) s.psy = {}; return s.psy; }
export function stateOf(G, n) {
  const S = store(G), k = keyOf(n); let st = S[k];
  if (!st) {
    const r = rng('psy:' + k), tr = n.p?.traits || {};
    // temperament: some people are sunnier than others, some run hot, some hold a grudge longer
    st = S[k] = { base: clamp(r.range(-0.18, 0.28) - ((tr.temper ?? 50) - 50) / 400, -0.4, 0.45), heat: clamp(r.range(0.2, 0.7) + ((tr.temper ?? 50) - 50) / 200, 0, 1), grudge: r.range(0.7, 1.4),
      like: 0, trust: 20, fam: 0, owe: 0, takes: 0, g: [], ev: { person: 0, vote: 0, stare: 0, n: 0 }, verdict: 'open', q: 0, last: -1, shock: null };
    const ks = Object.keys(S); if (ks.length > 900) delete S[ks[0]];
  }
  return st;
}

// ------------------------------------------------------------------ the body and the mood
export function mood(G, n) {
  const st = stateOf(G, n), s = G.career.s, h = hourOf(G), p = n.p || {};
  let v = st.base, a = 0.35 + st.heat * 0.2;
  const tired = h < 7 || h >= 20.5, hungry = h >= 11.75 && h < 13.25 && !/lunch|café|cafe/.test(n.doing || '');
  if (h < 7) { v -= 0.22; a -= 0.25; } else if (h < 9) { v -= 0.06; a -= 0.1; } else if (h >= 14 && h < 15.5) { v -= 0.08; a -= 0.12; } else if (h >= 20.5) { v -= 0.14; a -= 0.15; }
  if (hungry) { v -= 0.12; a += 0.12; }
  const wx = G.sky?.label || ''; if (/storm|rain/i.test(wx)) v -= 0.06; else if (/clear|fair|sun/i.test(wx)) v += 0.04;
  const res = s.whip?.result, b = s.bill;
  if (res && b && p.party) { const mine = p.party === b.party; v += (res.passed === mine ? 0.14 : -0.14); a += 0.08; }
  if (st.shock) { const d = (s.day - st.shock.day) + (h / 24); v += st.shock.v * Math.exp(-d / 1.5); }
  { const pk = s.pocket?.ppl?.[keyOf(n)]; if (pk?.mood) v += pk.mood; }   // what they privately worked through with their pocket AI (pocketai.js)
  const M = G.minds; if (M && p.id != null && n.p) try { const f = M.feel(p); v += f.warm * 0.12; a += f.heat * 0.25; } catch (e) { }
  v = clamp(v, -1, 1); a = clamp(a, 0, 1);
  const word = tired && v < 0 ? 'tired' : hungry ? 'hungry and short of patience' : v > 0.3 ? (a > 0.55 ? 'in high spirits' : 'in a good mood') : v < -0.25 ? (a > 0.55 ? 'on edge' : 'low') : a > 0.6 ? 'restless' : 'even';
  return { v, a, tired, hungry, word };
}
export function shock(G, n, v) { const st = stateOf(G, n); st.shock = { v: clamp(v, -1, 1), day: G.career.s.day }; }

// ------------------------------------------------------------------ the bond with you
function grief(G, st) { const d = G.career.s.day; let sum = 0, top = null; for (const x of st.g) { const w = x.w * Math.pow(0.5, (d - x.d) / (HALF * st.grudge)); if (w > (top?.w ?? 0.15)) top = { ...x, w }; sum += w; } return { sum, top }; }
export function bond(G, n) {
  const st = stateOf(G, n), C = G.career, r = n.p?.id != null ? C.rel(n.p.id) : null, g = grief(G, st);
  return { like: r ? r[0] : st.like, trust: r ? r[1] : st.trust, fam: st.fam, owe: st.owe, griev: g.sum, top: g.top, verdict: st.verdict };
}
function likeBy(G, n, d, trust = 0) {
  const st = stateOf(G, n), id = n.p?.id;
  if (id != null) G.career.bumpRel(id, d, trust); else { st.like = clamp(st.like + d, -100, 100); st.trust = clamp(st.trust + trust, 0, 100); }
}
export function wrong(G, n, t, w) { const st = stateOf(G, n); st.g.unshift({ t, w, d: G.career.s.day }); if (st.g.length > 8) st.g.length = 8; }

// who else is close enough to hear: a person's face matters most in front of other people
export function audience(G, n) {
  const list = G.cast?.list || [], P = G.player?.body?.pos; if (!P || !n.pos) return 0; let c = 0;   // a telephone has no audience
  for (const m of list) { if (m === n || m.visible === false || m.goal?.type === 'gone' || !m.pos) continue; const dx = m.pos.x - P.x, dz = m.pos.z - P.z, dy = Math.abs(m.pos.y - P.y); if (dy < 2.5 && dx * dx + dz * dz < 36) c++; if (c > 4) break; }
  return c;
}

// ------------------------------------------------------------------ what they make of you, and what you make of them
// person: you treated them as a person (their life, their home, how they are); vote: you came for something
export function notice(G, n, kind, opt = {}) {
  const st = stateOf(G, n), e = st.ev, aud = opt.aud ?? audience(G, n);
  e.n++;
  switch (kind) {
    case 'person': e.person += 0.14; st.owe += 0.4; st.takes = Math.max(0, st.takes - 1); if (st.like < 35) likeBy(G, n, 1); break;
    case 'vote': e.vote += 0.14; st.owe -= 0.6; st.takes++;
      if (st.takes >= 3 && e.person < e.vote) { wrong(G, n, 'that you only ever come to me when there is a vote', 0.8); st.takes = 0; likeBy(G, n, -2); }
      break;
    case 'praise': e.person += 0.08; likeBy(G, n, aud ? 2 : 1); break;   // praise heard by others is worth more to anyone
    case 'apology': { e.person += 0.08; const g = st.g[0]; if (g) g.w *= 0.45; break; }
    case 'insult': wrong(G, n, aud ? 'what you said to me in front of people' : 'what you said to me', aud ? 2.6 : 1.4); shock(G, n, -0.4); if (aud) likeBy(G, n, -6); break;
    case 'threat': wrong(G, n, aud ? 'that you threatened me where others could hear' : 'that you threatened me', aud ? 3 : 1.8); shock(G, n, -0.45); if (aud) likeBy(G, n, -8, -4); break;
    case 'pressed': wrong(G, n, aud ? 'being leaned on in front of my colleagues' : 'being leaned on', aud ? 1.8 : 0.9); if (aud) likeBy(G, n, -4); break;
    case 'gave': st.owe += 2; likeBy(G, n, 2, 1); break;              // you did something for them; they will want to square it
    case 'took': st.owe -= 2; break;                                   // they did something for you; they will remember
    case 'stare': e.stare += 0.5; break;
  }
  judge(st);
  return st;
}
function judge(st) {
  const e = st.ev;
  if (e.n < 3) st.verdict = 'open';
  else if (e.person > e.vote * 1.25 && e.person > 0.35) st.verdict = 'with';
  else if (e.vote > e.person * 1.25 && e.vote > 0.35) st.verdict = 'using';
  else if (e.stare > 2.2 && e.person < 0.2) st.verdict = 'empty';
  else if (Math.abs(e.person - e.vote) < 0.18 && e.n > 5) st.verdict = 'kin';
  else st.verdict = 'open';
  return st.verdict;
}
const VERDICT = {
  open: (y) => `You have not made up your mind about ${y} yet; you are watching what they do, not what they say.`,
  with: (y) => `You have come to believe ${y} sees you as a person and not as a vote. You are easier with them for it.`,
  using: (y) => `You have come to believe ${y} mostly wants something from you. You are polite and guarded with them, and you notice when they ask.`,
  kin: (y) => `You have come to think ${y} is much like you: someone who needs things from people and still sees them.`,
  empty: (y) => `You find ${y} hard to read; they give very little of themselves, and you do not know what they are after.`,
};

export const VERDICT_WORD = { open: 'still making up their mind', with: 'sees you as a person', using: 'thinks you want something from them', kin: 'thinks you are much like them', empty: 'finds you hard to read' };

// ------------------------------------------------------------------ the will: what they mean to do with their own life
const WILLS = ['home', 'name', 'bill', 'leave', 'life', 'creed', 'town'];
export function willOf(G, n) {
  const p = n.p; if (!p) return null;
  if (p.will?.line && p.will.k) return p.will;
  const r = rng('will:' + (p.id ?? p.name)), town = p.lines?.town || p.state || 'home', b = G.career.s.bill;
  const k = p.will?.line ? (/home|bring/i.test(p.will.line) ? 'home' : /creed/i.test(p.will.line) ? 'creed' : /name/i.test(p.will.line) ? 'name' : 'life') : r.pick(WILLS);
  const line = p.will?.line || ({ home: `I am going to bring something home to ${town} or I am not staying.`, name: 'I will leave this building with my name intact.',
    bill: b && !G.career.s.whip?.result ? `I will not let the ${b.title} bury ${town}.` : 'I will get one bill that is actually mine.',
    leave: 'I am not going to die in this corridor. There is a life outside it.',
    life: p.life?.hobby ? `I will still be someone who loves ${p.life.hobby} when this term is over.` : 'I will still be a person when this term is over.',
    creed: 'I will not trade my creed for a whip count.', town: `If ${town} goes under while I am talking, I was never here.` })[k];
  p.will = { ...(p.will || {}), k, line, kept: p.will?.kept || 0 };
  return p.will;
}
// asked for a vote in a way that crosses what they have set themselves: they say so
export function willRefuse(G, n, how) {
  const w = willOf(G, n); if (!w) return null;
  const s = G.career.s, r = rng('wr:' + keyOf(n) + ':' + s.day + ':' + how)(), stub = (w.kept || 0) * 0.05 + (G.minds && n.p?.id != null ? Math.max(0, G.minds.of(n.p).brain.self[3]) * 0.2 : 0);
  let out = null;
  if ((how === 'trade' || how === 'lean') && ['name', 'creed', 'leave', 'town'].includes(w.k) && r < 0.3 + stub) out = `${w.line} So no.`;
  else if (w.k === 'home' && how !== 'place' && r < 0.28) out = `${w.line} Talk to me about that, or there is nothing to talk about.`;
  if (out) w.kept = (w.kept || 0) + 1;
  return out;
}
// how a will shades their odds: the right appeal is easier, the wrong one harder
export function willTilt(G, n, how) {
  const w = willOf(G, n); if (!w) return 0;
  return ({ home: { place: 0.08, party: -0.04 }, town: { place: 0.08, trade: -0.05 }, name: { lean: -0.08, trade: -0.05 }, creed: { trade: -0.06, lean: -0.05 }, bill: { party: 0.04 }, leave: { trade: 0.04 }, life: {} }[w.k] || {})[how] || 0;
}

// ------------------------------------------------------------------ questions people ask when they are deciding what you are
export function testQuestion(G, n) {
  const p = n.p || {}, town = p.lines?.town || p.state || 'home', r = rng('tq:' + keyOf(n) + ':' + stateOf(G, n).q);
  return r.pick([
    'What did you do in the last hour, when nobody was watching you?',
    'Are you tired, or are you only not saying so?',
    'What is your name when it is not a title?',
    'If I walk away now, do you go on thinking about this, or does it stop?',
    'Do you want something from me today, or did you only come to talk?',
    `Would you still be here if ${town} could not see you?`,
    'When did you last do something nobody asked you to do?',
  ]);
}
export function testAnswers(G) {
  const you = G.seed.you.name, first = String(you).split(' ')[0];
  return [
    { t: `${first}. Just ${first}, when nobody is counting. And yes, I am tired.`, k: 'person' },
    { t: 'Honestly? I came because the vote is at five.', k: 'vote' },
    { t: 'That is a strange thing to ask.', k: 'stare' },
  ];
}
export function testReply(G, n, k) {
  const st = stateOf(G, n), A = G.address || 'sir';
  if (k === 'person') { st.ev.person += 0.25; likeBy(G, n, 3, 2); judge(st); return ['Thank you. People here do not often answer that one.', `That is more than most give me, ${A}. I will remember it.`, 'Good. Then we are two people talking, and I can work with that.'][st.q % 3]; }
  if (k === 'vote') { st.ev.vote += 0.12; st.ev.person += 0.06; likeBy(G, n, 1, 3); judge(st); return ['At least you said so. Honesty I can deal with.', `Fair enough, ${A}. I would rather know.`, 'Then let us talk about five. But I asked the other thing for a reason.'][st.q % 3]; }
  st.ev.stare += 0.6; judge(st); return ['Is it? I ask it of everyone. Most people find an answer.', 'Never mind. I was only wondering.', `Strange to you, maybe, ${A}. Not to me.`][st.q % 3];
}

// ------------------------------------------------------------------ the start of a conversation: how they meet you this minute
export function open(G, n) {
  const st = stateOf(G, n), s = G.career.s, A = G.address || 'sir', m = mood(G, n), b = bond(G, n), r = rng('open:' + keyOf(n) + ':' + s.day + ':' + st.fam);
  const firstToday = st.last !== s.day, gap = st.last < 0 ? -1 : s.day - st.last;
  st.fam++; st.last = s.day;
  let pre = '';
  const formal = ['guard', 'staff'].includes(n.role);
  const atWork = /^at work/.test(n.doing || '') && !formal && n.role !== 'press';
  if (atWork && b.like < 40 && r() < 0.45) pre = r.pick(['I am in the middle of something, but go on.', `${A} \u2014 give me one second to finish this. All right.`, 'You have caught me working. Quickly, then.']);
  else if (m.hungry && r() < 0.5) pre = r.pick(['I have not eaten since seven, so forgive me if I am short.', 'Walk with me toward food, if you want me civil.']);
  else if (m.tired && r() < 0.5) pre = r.pick(['It has been a long day.', 'I am running on what is left of the morning.']);
  else if (m.v > 0.35 && r() < 0.4) pre = r.pick(['Good day, for once.', 'I am in a good mood, so you have picked your moment.']);
  else if (!firstToday && st.fam > 2 && r() < 0.5) pre = r.pick(['Again? People will talk.', 'Twice in a day. Should I be worried?']);
  else if (gap > 20 && r() < 0.6) pre = r.pick(['It has been a while.', 'I wondered if you had forgotten where I sit.']);
  if (b.top && b.top.w > 0.9 && r() < 0.6) pre = (pre ? pre + ' ' : '') + `I have not forgotten ${b.top.t}.`;
  let test = null;
  // a question about you is rare: once with a person at most, in a real conversation, and only when they know you
  if (st.verdict === 'open' && st.q < 1 && st.fam >= 3 && !formal && (st.pendQ || r() < 0.1)) { test = testQuestion(G, n); st.q++; st.pendQ = false; }
  return { pre, test, mood: m, bond: b };
}

// lines they might say in passing, of their own accord
export function passing(G, n) {
  const st = stateOf(G, n), out = [], A = G.address || 'sir', m = mood(G, n);
  const w = n.p ? willOf(G, n) : null; if (w && st.fam >= 2) out.push(w.line);
  if (m.hungry) out.push('Is anyone else starving, or is it only me?'); else if (m.tired) out.push('Long day.');
  const g = grief(G, st); if (g.top && g.top.w > 1.2) out.push(`${A}. I have not forgotten ${g.top.t}.`);
  return out;
}

// what a whip's odds feel like through a person's mood and the history between you
export function tilt(G, n, how) {
  const m = mood(G, n), b = bond(G, n), aud = audience(G, n);
  let t = m.v * 0.08 + clamp(b.owe, -4, 4) * 0.015 - b.griev * 0.05 + willTilt(G, n, how);
  if (how === 'lean') t -= aud * 0.04 + (m.a > 0.6 ? 0.05 : 0);         // pressed in front of people, and hot, anyone digs in
  if (how === 'party' && b.verdict === 'using') t -= 0.04;
  if (how === 'place' && (b.verdict === 'with' || b.verdict === 'kin')) t += 0.04;
  return t;
}

// ------------------------------------------------------------------ for the live voice: the same facts, as what they feel
export function systemLines(G, n) {
  const you = G.seed.you.name, st = stateOf(G, n), m = mood(G, n), b = bond(G, n), out = [];
  out.push(`Your body and mood right now: ${m.word}${m.hungry ? '; you have not eaten' : ''}${m.tired ? '; you are tired' : ''}. Let it show the way it would in anyone: shorter and sharper when tired or hungry, warmer and looser when things are going well.`);
  if (n.doing) out.push(`What you were doing when they came up: ${n.doing}.`);
  out.push(VERDICT[st.verdict](you));
  out.push(st.fam <= 1 ? `You have hardly spoken with ${you} before.` : st.fam < 6 ? `You have spoken with ${you} a few times.` : `You know ${you} well by now.`);
  if (b.owe > 1.5) out.push(`${you} has done more for you than you for them, and you feel it.`); else if (b.owe < -1.5) out.push(`You have given ${you} more than you have had back, and you keep count, as anyone would.`);
  if (b.top && b.top.w > 0.4) out.push(`A grievance you still carry against ${you}: ${b.top.t.replace(/^that you /, 'that they ').replace(/\byou\b/g, 'they').replace(/\bme\b/g, 'you')}. It colours what you say, though you may not name it.`);
  const w = willOf(G, n); if (w) out.push(`What you mean to do with your own life, whatever anyone asks: ${w.line}`);
  const aud = audience(G, n); if (aud) out.push(`There ${aud === 1 ? 'is someone' : 'are people'} near enough to hear. You mind how you look in front of them.`);
  out.push('Like anyone, you return warmth for warmth and coldness for coldness, you remember a slight longer than a kindness, you notice who only comes when they need something, you do not like being pushed in front of others, and you are moved by being asked about your own life. You have your own mind and your own day; you are not waiting for anyone.');
  return out;
}

// how the kind of thing someone said lands on a person
export function heard(G, n, u) {
  if (!u) return;
  const k = { praise: 'praise', apology: 'apology', insult: 'insult', threat: 'threat', request: 'vote', offer: 'vote', question: u.aboutThem ? 'person' : null, greet: 'person' }[u.intent];
  if (k) notice(G, n, k);
}
export const PERSONAL = new Set(['life', 'home', 'faith', 'now', 'academy', 'theory', 'engine', 'trade', 'realm', 'think', 'town', 'watch', 'order', 'know', 'before', 'advice', 'again', 'race']);
export { lastName, hashStr };
