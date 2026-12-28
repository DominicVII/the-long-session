import { benefactorTalk } from './benefactors.js';
import { jobTalk } from './jobmerit.js';
import { instTalk } from './institutions.js';
// Everyone has a mind to speak. Each person has things they like to talk about: their work, their post, their town,
// their faith, what they make of the country this week, and what they saw today. They remember what you talked about
// last time. People who leave office do not vanish: they keep a life in the capital or back home, and you can find
// them. Envoys are people too: each realm's ambassador is one person with a tenure, and when they are recalled the
// next one is somebody new who knows whom they replaced.
import { passing as psyPassing } from './psyche.js';
let keeperLine = () => '';
import('./places.js').then((m) => { keeperLine = m.keeperLine; }).catch(() => { });
import { rng, clamp, bus, lastName, firstName, dateOf, freeLast } from '../util.js';
import { REALMS } from './state.js';
import { reg } from './careers.js';
import { ecoLine } from './economy.js';
import { caseFor, argsOf } from './lawbook.js';
import * as PE from './peoples.js';

// the original's confessions, as the people of the Republic hold them
export const CREEDS = {
  latin: { t: 'the Latin Rite', adj: 'Catholic', holds: 'that God is the Most High, Christ is King, the Mass is the Mass, and no man in this building is God' },
  consul: { t: 'the Consular Rite', adj: 'Consular', holds: 'that God is the Most High and Christ is King, and that the First Consul, a man under God, gave the Republic precepts worth keeping' },
  circle: { t: 'the Open Circle', adj: 'Circular', holds: 'that every path is equally true except the one that says a path can be false' },
  self: { t: 'the Congregation of the Self', adj: 'Selfist', holds: 'that the highest sacrament is a morning routine and a personal brand' },
  study: { t: 'the Church of the Latest Study', adj: 'Studied', holds: 'that last Tuesday\u2019s paper is scripture until Wednesday\u2019s paper arrives' },
  flame: { t: 'the Civic Flame', adj: 'Civic', holds: 'that the Republic is the only altar worth kneeling at, and the anthem is a creed' },
  green: { t: 'the Green Observance', adj: 'Observant', holds: 'that the coast will absolve you if you confess in the right font' },
  poll: { t: 'the Chapel of the Numbers', adj: 'Numeric', holds: 'that four hundred strangers on a Tuesday night is a more honest prayer than a Mass' },
  kerk: { t: 'the Reformed Kerk', adj: 'Reformed', holds: 'that God is a committee and the minutes are the sacrament' },
  none: { t: 'no confession at all', adj: 'unchurched', holds: 'that the soul is a private hobby' },
};
const HOBBIES = ['fishing the river below the locks', 'singing bass in the parish choir', 'racing pigeons off the roof', 'chess at the café on Thursdays', 'rebuilding a skiff in the yard', 'keeping bees behind the house', 'the trotting races at Clearpoint', 'carving decoys', 'a vegetable plot that floods every spring', 'reading every almanac ever printed', 'the brass band', 'their grandchildren, endlessly'];
const DISHES = ['eel stew', 'pea soup thick enough to stand a spoon in', 'rye bread and smoked herring', 'apple dumplings', 'river perch fried in butter', 'pepper pot'];
const KIN = ['a wife', 'a husband', 'two boys', 'a daughter at the normal school', 'a mother who still lives over the shop', 'nobody, these days', 'three girls and a dog'];

const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
const sir = (G) => G.address || 'sir';
const day = (G) => G.career.s.day;
const keyOf = (n) => String(n.id ?? n.name);
const towns = (G) => (G.seed.states || []).map((x) => x.n).filter(Boolean);

// ------------------------------------------------------------------ a life for anyone who has none on the record
export function lifeOf(G, n) {
  const p = n.p; if (!p) return null;
  if (p.life && Object.keys(p.life).length) return p.life;
  const r = rng('life:' + (p.name || n.name));
  p.life = { hobby: pick(r, HOBBIES), dish: pick(r, DISHES), kin: pick(r, KIN) };
  if (!p.creed) { const st = (G.seed.states || []).find((x) => x.n === p.state); p.creed = r() < 0.6 && st?.creed ? st.creed : pick(r, Object.keys(CREEDS)); }
  return p.life;
}

// where a person leans on a subject: −1 to 1, their own, steady from day to day but moved by how things are
export function lean(G, n, subject) {
  const p = n.p || {}, r = rng('lean:' + (p.name || n.name) + ':' + subject)(), t = p.traits || {};
  let v = r * 2 - 1;
  if (subject === 'you' && n.id != null) v = v * 0.4 + (G.career.rel(n.id)[0] / 100) * 0.6;
  if (subject === 'you' && n.id == null) v = v * 0.5 + (G.career.s.approval - 50) / 60;
  if (subject === 'order') v += ((t.loyalty ?? 50) - 50) / 80;
  return clamp(v, -1, 1);
}

// ------------------------------------------------------------------ what is happening, as people talk about it
export function bread(G) { const b = Number(G.career.s.bread || 2.6); return b > 2.75 ? `Bread is ${b.toFixed(2)} and climbing` : b < 2.45 ? `Bread is down to ${b.toFixed(2)}, God be thanked` : `Bread is ${b.toFixed(2)}, which nobody likes and everybody pays`; }
export function worstRealm(G) { const R = G.career.s.realms || {}; let k = null, v = 999; for (const [a, b] of Object.entries(R)) if (b < v) { v = b; k = a; } return k ? { k, v, t: REALMS[k] || k } : null; }
export function billNow(G) { const s = G.career.s; return s.bill && !s.whip?.result ? s.bill : null; }

export function opinion(G, n, subject) {
  const s = G.career.s, A = sir(G), L = lean(G, n, subject);
  const hard = L > 0.35, soft = L < -0.35;
  switch (subject) {
    case 'bread': return `${bread(G)}. ${hard ? 'People will stand a lot, ' + A + ', but not an empty table. Somebody in this building should be counting loaves, not votes.' : soft ? 'It was worse in the Pale winter. We will live.' : 'My neighbours buy half a loaf now and say nothing about it. That is how you know.'}`;
    case 'bill': { const b = argsOf(G.career, billNow(G)); if (!b) return opinion(G, n, 'bread'); if (b.args) { const v = n.id != null && G.career.house?.stance(n.id) || (L > 0.35 ? 'y' : L < -0.35 ? 'n' : 'u'); return `The ${b.title}? ${caseFor(b, n, v, rng('op:' + (n.p?.name || n.name) + ':' + s.day))}`; } return `The ${b.title}? ${hard ? 'It is about time. If it fails I will think less of this House, and I do not think much of it now.' : soft ? 'I would not have written it. It helps the people who already have help.' : 'I read what the Courier said about it and I still do not know who it is for. Tell me and I will tell you what I think.'}`; }
    case 'you': return hard ? `You want the truth? People here think you mean it, ${A}. They have not decided if meaning it is enough.` : soft ? `They say you listen to the House more than the street, ${A}. I only say what they say.` : (() => { const b = billNow(G); return (s.flood || 0) > 0.15 ? `Half the street likes you. The other half is waiting to see the River Road mended, the road out to Esopus that the storm broke up. Send a crew to fix it and they come round.` : b ? `Half the street likes you. The other half is waiting to see which way you go on the ${String(b.title || 'bill').replace(/^the /i, '')}.` : Number(s.bread || 2.6) > 2.7 ? `Half the street likes you. The other half is waiting to see bread come down. ${bread(G)}.` : `Half the street likes you, and the other half has not made up its mind. They want to see something done that they can point at.`; })();
    case 'realm': { const w = worstRealm(G); if (!w) return opinion(G, n, 'you'); return w.v < -40 ? `${w.t}. ${hard ? 'If they come over the line we should be ready, and I would rather we were ready now.' : 'My cousin trades there. They are people like us with worse rulers. Talk to them, ' + A + '.'}` : `${w.t} is quiet, for once. ${hard ? 'Quiet is when they are planning something.' : 'Long may it last.'}`; }
    case 'storm': return (s.flood || 0) > 0.25 ? `The river. ${hard ? 'We were promised a levee in my father\u2019s time. The water does not read promises.' : 'It will go down. It always goes down. It is what it leaves that I mind.'}` : `The river is back in its bed. ${soft ? 'Everyone has forgotten already.' : 'Now is when you mend the banks, before anyone is frightened again.'}`;
    case 'faith': { const c = CREEDS[n.p?.creed] || CREEDS.consul; return c === CREEDS.none ? `I keep no confession, ${A}. I keep the law and my word, and I find that is plenty to keep.` : `I hold to ${c.t}: ${c.holds}. ${hard ? 'This country forgets that at its peril.' : 'I do not press it on anyone. It holds me up, that is all.'}`; }
    case 'order': { const u = s.uniform; return u ? `The new ${u.name.toLowerCase()}? ${L > 0 ? 'It looks like it means business. People stand up straighter at the door.' : 'It is warm in the Rotunda and it itches, ' + A + '. But it was decreed, and I wear what is decreed.'}` : `The old blues. ${L > 0 ? 'They have been good enough for forty years.' : 'If you ever change them, change the collars first. They cut.'}`; }
  }
  return `I have thoughts, ${A}. Most of them are not for a hallway.`;
}

// ------------------------------------------------------------------ what each kind of person likes to talk about
const SAW = ['a man from the docks asked for {M} by first name. I sent him round to the visitors\u2019 desk', 'the cleaners found a rosary in the gallery. It is at the desk if anyone asks', 'two reporters tried the basement steps again before seven', 'somebody left white flowers at the Bronze before dawn. Nobody saw who', '{M} was in the West Corridor after hours, twice this week, with the door shut', 'a boy from a school trip got lost under the dome and asked me if the Consul is buried here', 'the river smell gets into the Rotunda when the wind is east. It was east all night', 'a woman sat on the East Steps from six to nine and would not say whom she was waiting for', 'the lamps on the portico went out at four and came back at half past. Nobody owned to it', '{M} came in through the side door with a man I did not know, and left without him'];
function aMember(G, r) { const ms = (G.seed.people || []).filter((p) => p.kind === 'member' && p.name); return ms.length ? (ms[Math.floor(r() * ms.length)].name) : 'a member'; }

export function topicsFor(G, n) {
  const p = n.p; if (!p) return [];
  const s = G.career.s, A = sir(G), life = lifeOf(G, n), r = rng('topic:' + keyOf(n) + ':' + s.day), out = [];
  const T = (k, q, a) => out.push({ k, q, a });
  const o = n.police, J = n.job, F = n.former, E = n.envoyRec;
  if (o) {
    const watchHours = o.shift.includes('night') ? 'the long watch, ten at night to six' : 'the day watch, six to ten';
    T('watch', 'How is the watch?', `${cap(o.post)}, ${watchHours}. I watch ${o.watch}. ${cap(pick(r, SAW).replace('{M}', aMember(G, r)))}. ${o.note ? 'Me, I ' + String(o.note).replace(/^(\w+?)s\b/, '$1') + '.' : ''}`);
    T('home', 'Where is home for you?', `${o.from}, ${A}. ${o.years} years on the force. I have ${life.kin}, and on my day off it is ${life.hobby}. My father thought the Capitol Police was a soft job. He never stood a night on the East Door.`);
    T('order', 'What do you make of the uniform?', opinion(G, n, 'order'));
    T('know', 'Anything I should know?', `Off the record, ${A}? ${cap(pick(r, SAW.slice(4)).replace('{M}', aMember(G, r)))}. I wrote it in the book. Nobody reads the book.`);
  } else if (F) {
    T('now', 'What are you doing these days?', `${F.now.replace(/^./, (c) => c.toUpperCase())}. ${F.where}. It is a life, ${A}. It turns out there is one outside that building.`);
    const gov = /governor\u2019s chair in (.+)$/.exec(F.how || ''), body = /^Representative/.test(F.lastTitle) ? 'the House' : /^Senator/.test(F.lastTitle) ? 'the Senate' : /^Governor/.test(F.lastTitle) ? 'the governor\u2019s chair' : 'office';
    T('race', `Why did you leave ${body}?`, gov ? `I gave up ${F.lastTitle.replace(/^Representative for /, '')} after ${F.terms ? F.terms + ' terms' : 'all those years'} to run for governor of ${gov[1]}. ${F.lostTo ? F.lostTo + ' beat me. ' : ''}${F.margin || 'It was not close'}. I went home, slept for two days, and then the phone stopped ringing, which was worse.` : F.lostTo ? `${F.lostTo} beat me. ${F.margin || 'It was not close enough to argue about'}. I went home, slept for two days, and then the phone stopped ringing, which was worse.` : `I left it myself${F.terms ? ', after ' + F.terms + ' terms' : ''}. You know the saying, ${A}: nobody leaves office, office leaves you. I wanted to go before it did.`);
    T('again', 'Would you run again?', lean(G, n, 'again') > 0 ? `Ask me after the next election day. ${F.watch ? 'I have been watching ' + F.watch + '. They are vulnerable.' : 'There is a seat I am watching.'}` : `No. I have a garden now, ${A}, and the garden does not hold hearings.`);
    T('advice', 'Any advice for me?', pick(r, [`Keep the people who tell you no. You will run out of them fast.`, `Write down what you promised. They will.`, `Go home more than you think you need to. They notice when you do not.`, `Do not fall in love with the floor. It does not love anyone back.`]));
  } else if (E) {
    T('realm', `What does ${E.realmName} want?`, E.want);
    T('before', 'Who held your post before you?', E.before ? `${E.before.name}, until day ${E.before.until}. ${E.before.why}. I have read every cable they wrote. They liked you more than my government did.` : `Nobody. I am the first of my country accredited to this court. Be kind; I am writing the manual as I go.`);
    T('home', 'Do you miss home?', `${E.home}. I miss the bread more than the people, ${A}, and I will deny I said so.`);
  } else if (J?.kind || J?.trade) {
    const TR = { bakery: `Flour is up because the mills at the wharf flooded. ${bread(G)}. I bake at four so the street eats at six.`, cafe: 'Coffee from the Isles, when the boats come. Half the town sits in here and decides the country by noon.', barber: 'Everyone talks in the chair. I hear about the river, the Reach, and whose wife is unhappy. I repeat only the first two.', apothecary: 'Fevers after every flood. Willow bark, salt and clean water. The water is the hard part.', tailor: `Black for funerals, blue for the Capitol. ${G.title === 'Sovereign' ? 'Since the Crown, everyone wants a gold thread somewhere.' : 'Nobody wants anything new until the river goes down.'}`, iron: 'Nails, hinges and pumps. After a flood, pumps. I could sell a pump to a fish.', courier: 'We set the type at five for the late edition. Whatever you said today, ' + A + ', is in lead by six.', hotel: 'Lobbyists on the second floor, a delegation on the third, and a former member who has not paid since spring.', grocer: 'Eggs from Zeeland, potatoes from Marion, prices from God knows where.', chandlery: 'Rope, tar, lamp oil. The boatmen are the only people in Esopus who like a flood.', market: 'Market Row opens at six. By ten the good stalls are gone, so is the gossip.', wharf: 'I weigh the grain that comes in and the grain that leaves. Lately more leaves than comes in, and nobody asks me why.', parish: 'Bells, burials and the roof. The roof is the one that keeps me up.', union: 'Local 7. Dock workers, river men. They will vote how their wages tell them.', counter: 'Your counter, ' + A + '. Pensions, potholes and a man who writes every day about his neighbour\u2019s fence.', campaign: 'Envelopes, lists and coffee. A campaign is mostly envelopes.', townhall: 'The list of roads out is longer than the list of men to mend them.' };
    if (n.role !== 'tourist') T('trade', J.kind ? 'How is business?' : 'How is the work?', TR[J.kind] || `${J.trade}, at ${J.place}. ${J.start ? 'In by ' + Math.floor(J.start) + ', out when it is done.' : ''} It is honest work and it is never finished.`);
    if (n.role === 'wander') T('gossip', 'What is the gossip?', gossip(G, r));
    if (!n.realm) try { const cs = (G.career.s.cases || []), op = cs.filter((c) => ['open', 'working', 'promised'].includes(c.state)), dn = cs.filter((c) => c.state === 'done');
      const c = op.length ? op[Math.floor(r() * op.length)] : null, d = dn.length ? dn[dn.length - 1] : null;
      T('need', 'What does the street need from me?', c ? `The ${c.fam}s on ${c.street}: ${c.t}. ${c.state === 'working' ? 'They say it is in hand. We will see.' : c.state === 'promised' ? 'They say you promised to come yourself. They are watching the road.' : 'Nobody has done anything yet, ' + A + '. The counter has the letter.'}${d ? ` People did notice ${d.t} got fixed for the ${d.fam}s.` : ''}` : d ? `Honestly? Less than last month. ${d.t.replace(/^./, (x) => x.toUpperCase())} got fixed for the ${d.fam}s and the whole street heard.` : `Nothing that has a name yet. Ask me next week.`); } catch (e) { }
    if (n.role === 'tourist' && n.realm) { /* from abroad: their own topics, below */ }
    else if (n.role === 'tourist') { const st = (G.seed.states || []).find((x) => (n.title || '').includes(x.n)); T('home', 'Where are you from?', st ? `${st.n}. ${st.note} ${st.creed && CREEDS[st.creed] ? 'We are mostly ' + CREEDS[st.creed].adj + ' there.' : ''}` : (p.lines?.bio || 'Far enough to be tired.')); }
    else T('town', 'How is the town?', `${opinion(G, n, 'storm')} After work it is ${J.eveWhat || 'home'}, and then ${life.hobby}.`);
  } else if (n.role === 'member' || n.role === 'senator' || n.role === 'cabinet' || n.role === 'speaker' || n.role === 'justice') {
    T('gossip', 'What are you hearing?', gossip(G, r));
    if (billNow(G)) T('bill', `What do you make of the ${billNow(G).title}?`, opinion(G, n, 'bill'));
  }
  // someone from abroad: their country, how a guest is greeted there, their own words for things
  if (n.realm) try { PE.topics(G, n, T, A); } catch (e) { }
  // the Academy: a fellow's own field, and what anyone has heard of what is being found out
  if (n.keeper) try { T('engine', 'How is it tonight?', keeperLine(G, n)); } catch (e) { }
  if ((n.fellow) && G._benchQ && G.career.s.day - G._benchQ.day < 3) T('bench', 'About what I brought from the bench\u2026', G._benchQ.read);
  if (n.fellow) try { const th = academyTheory(G, n); if (th.length) T('theory', 'Who is right about it, do you think?', th.join(' ')); } catch (e) { }
  try { const v = academyVoice(G, p); if (v) T('academy', n.fellow ? 'What are you working on?' : 'What is the Academy finding out?', v); } catch (e) { }
  // the League: everyone has a side, usually their own state's
  try { const L = s.league, R = L?.results?.[0], T0 = L?.teams; if (R && T0 && !o && !E) { const A0 = T0[R.a], B0 = T0[R.b], w = R.sc[0] > R.sc[1] ? A0 : B0, mine = T0.find((t) => t.st === (p.state || life.state)), sc = `${Math.max(...R.sc)}\u2013${Math.min(...R.sc)}`;
    T('league', 'Did you see the League last night?', `${A0.name} and ${B0.name}, ${sc} to the ${w.name}${R.longest > 14 ? `, and a rally of ${R.longest} I will tell my grandchildren about` : ''}. ${mine ? (mine === w ? `I am a ${mine.name.replace(mine.st + ' ', '')} fan, so you can imagine.` : `I follow the ${mine.name}. ${mine.w > mine.l ? 'We are having a good year.' : 'Do not ask me about my side.'}`) : 'I watch whoever is on.'}`); } } catch (e) { }
  // what anyone may be asked
  try { const el2 = ecoLine(G, n); if (el2) T('economy', J?.kind ? 'How is trade, really?' : 'How is the economy treating you?', el2); } catch (e) { }
  const subj = pick(r, ['bread', 'realm', 'storm', 'you', 'bill']);
  T('think', 'What do you make of things?', opinion(G, n, subj));
  if (!out.some((x) => x.k === 'home')) T('life', `What do you do when you are not ${o ? 'on watch' : 'working'}?`, `${cap(life.hobby || 'Nothing worth saying')}. ${life.dish ? 'And ' + life.dish + ' on a Sunday, if anyone is cooking.' : ''}`);
  if (p.creed || life) T('faith', 'Are you a believer?', opinion(G, n, 'faith'));
  // the treasury's roll: people know who funds the state, and who gives the most
  try { const bt = benefactorTalk(G, n); if (bt) T('benefactors', 'Who gives to the treasury?', bt); } catch (e) { }
  try { const jt = jobTalk(G, n); if (jt) T('jobs', 'Who is doing well at their work?', jt); } catch (e) { }
  try { const it = instTalk(G, n); if (it) T('institutions', 'How are the colleges and the board races?', it); } catch (e) { }
  return out;
}
function gossip(G, r) {
  const ms = (G.seed.people || []).filter((p) => p.kind === 'member' && p.lines && (p.lines.now || p.lines.want));
  if (!ms.length) return 'Nothing I would repeat.';
  const m = ms[Math.floor(r() * ms.length)], t = m.lines.now || m.lines.want;
  return `They say ${m.name} is ${/^I /.test(t) ? 'going round telling people: \u201c' + t.slice(0, 140) + '\u201d' : 'saying this: \u201c' + t.slice(0, 140) + '\u201d'}. I only carry the papers, ${sir(G)}.`;
}
const cap = (t) => String(t || '').replace(/^./, (c) => c.toUpperCase());
let academyVoice = () => '', academyTheory = () => [];
import('./academy.js').then((m) => { academyVoice = m.voice; academyTheory = m.theoryLines; }).catch(() => { });

// ------------------------------------------------------------------ memory of every conversation
export function logTalk(G, n, k, q) {
  const s = G.career.s; s.talkLog = s.talkLog || {};
  const e = s.talkLog[keyOf(n)] = s.talkLog[keyOf(n)] || { name: n.p?.name || n.name, first: s.day, n: 0, about: [] };
  if (e.last !== s.day) e.n++;
  e.last = s.day; e.lastMin = Math.round(G.clock.minute % 1440);
  if (k) { e.about = e.about.filter((x) => x.k !== k); e.about.push({ k, q, d: s.day }); if (e.about.length > 8) e.about.shift(); }
  const ks = Object.keys(s.talkLog); if (ks.length > 400) delete s.talkLog[ks[0]];
  if (n.p && G.minds && n.p.id != null && k) try { G.minds.remember(n.p, 'experience', `${G.seed.you.name} asked me: \u201c${q}\u201d`); } catch (e2) { }
}
export function recall(G, n) {
  const s = G.career.s, e = s.talkLog?.[keyOf(n)], A = sir(G); if (!e || !e.n) return null;
  const ago = s.day - e.last, last = e.about[e.about.length - 1];
  const when = ago === 0 ? 'earlier today' : ago === 1 ? 'yesterday' : ago < 7 ? `${ago} days ago` : ago < 30 ? 'a few weeks back' : `back on day ${e.last}`;
  const about = last ? ({ watch: 'the watch', home: 'home', order: 'the uniform', know: 'what I had seen', trade: 'trade', town: 'the town', gossip: 'the gossip', bill: 'the bill', think: 'how things are', life: 'what I do with my days', faith: 'faith', now: 'what I do now', race: 'the race', again: 'running again', advice: 'advice', realm: 'my country', before: 'my predecessor' }[last.k] || 'all sorts') : null;
  if (ago === 0) return pick(Math.random, [`Back again, ${A}?`, `${A}. Twice in a day.`]);
  return pick(Math.random, [`${A}. We spoke ${when}${about ? ' \u2014 about ' + about : ''}.`, `Good to see you again, ${A}. ${about ? 'I have thought about what you asked, about ' + about + '.' : ''}`, `${A}. ${e.n > 3 ? 'You are getting to be a regular.' : 'You remembered me.'}`]);
}

// ------------------------------------------------------------------ in passing, they bring up what is theirs
export function passingLines(G, n) {
  const ts = topicsFor(G, n); if (!ts.length) { try { return psyPassing(G, n); } catch (e) { return []; } }
  const A = sir(G), first = (t) => String(t).split(/(?<=[.!?])\s/)[0];
  const own = ts.filter((t) => ['watch', 'trade', 'town', 'league', 'now', 'realm', 'gossip', 'think'].includes(t.k)).slice(0, 3).map((t) => `${A}. ${cap(first(t.a))}`).filter((t) => t.length < 170);
  try { own.push(...psyPassing(G, n)); } catch (e) { }
  if (n.fellow) try { own.push(...academyTheory(G, n)); } catch (e) { }
  { const s = G.career.s; if (s.groomed != null && s.day - s.groomed <= 1) { const r = Math.abs(Math.floor(Math.sin(n.id * 3.3 + s.day) * 1e4)) % 4; own.unshift([`${A}. New haircut? It suits you.`, `${A}, you had something done. I like it.`, `${A}. Very sharp today.`, `${A}. You look like the photographs.`][r]); } }
  try { const hd = dateOf(G.career.s.day, G.seed.clock.year0 || 1812).holiday; if (hd?.k === 'consul') { const r = Math.abs(Math.floor(Math.sin(n.id * 7.1 + G.career.s.day) * 1e4)) % 4; own.unshift([`${A}. A blessed ${hd.name} to you.`, `${A}. The flags are up on every street. My father hung ours at six this morning.`, `${A}. A man under God, he said. Not God. We remember that today too.`, `${A}. I laid a wreath at the bronze on the way in.`][r]); } else if (hd) own.unshift(`${A}. ${hd.name} \u2014 a good day to you.`); } catch (e) { }
  return own;
}

// ------------------------------------------------------------------ the people who left office, and where they are now
const AFTER = [
  ['hotel', 'lobbies for the shipping lines from a room at the Hotel Rivervue', 'You find them most days at the hotel bar', 'lobbying at the hotel bar'],
  ['courier', 'writes a column for the Esopus Courier and fights the editor over every comma', 'Weekdays at the Courier, in the back', 'writing a column at the Courier'],
  ['campaign', 'is already raising money to run again', 'At the campaign office, on the telephone', 'raising money at the campaign office'],
  ['union', 'organises for Local 7 on the docks', 'At the Union Hall, mornings', 'organising at the Union Hall'],
  ['townhall', 'sits on the county commission and chairs the roads committee', 'At the Town Hall', 'at the county commission'],
  ['parish', 'teaches the catechism class and keeps the parish books', 'At the parish', 'keeping the parish books'],
  ['cafe', 'is writing a memoir at a corner table and will not say what is in it', 'At the café, all day, the same table', 'writing a memoir at the café'],
  ['counter', 'helps at your district counter, answering letters about pensions', 'At your counter on Esopus Street', 'answering letters at your counter'],
];
const AWAY = ['went back to the farm', 'teaches law at the state college', 'runs the family mill again', 'is a deacon at home and says it is harder than the House', 'sits on a bank board and hates every minute', 'raises horses and writes angry letters to the papers'];
export function formers(G) {
  const s = G.career.s, R = reg(G), now = new Set(), past = new Map(), seedP = G.seed.people || [];
  for (const k of Object.keys(R)) { const hs = R[k].holders || [], l = hs[hs.length - 1]; if (l && l.t == null) now.add(l.n); }
  for (const [k, rec] of Object.entries(R)) for (const h of rec.holders || []) if (h.t != null && h.n !== G.seed.you.name && !now.has(h.n)) { const x = past.get(h.n) || { name: h.n, id: h.i, seats: [] }; x.seats.push({ key: k, title: rec.title, from: h.f, to: h.t, how: h.h || 'left' }); past.set(h.n, x); }
  for (const x of s.exOffice || []) if (!now.has(x.name) && x.name !== G.seed.you.name) { const y = past.get(x.name) || { name: x.name, id: x.id, seats: [] }; y.seats.push({ key: 'cab:' + x.title, title: x.title, from: 0, to: x.until, how: x.how }); y.lostTo0 = x.lostTo; past.set(x.name, y); }
  const relics = G.seed.relics || [], prev = s.formers || {};
  const out = [];
  for (const x of past.values()) {
    x.seats.sort((a, b) => a.to - b.to); const last = x.seats[x.seats.length - 1], r = rng('former:' + x.name);
    const rel = relics.find((y) => (y.d || '').includes(x.name)), m = rel ? /run for the governor's chair in ([A-Za-z ]+)/.exec(rel.d) : null;
    let lostTo = /beaten by (.+)$/.exec(last.how)?.[1] || x.lostTo0 || null, how = last.how;
    if (m) { const g = R['gov:' + m[1].trim()]; const w = g?.holders?.find((h) => (h.f == null || h.f <= last.to + 60) && (h.t == null || h.t >= last.to)) || g?.holders?.[g.holders.length - 1]; how = `Gave up the seat to run for the governor\u2019s chair in ${m[1].trim()}`; lostTo = w?.n && w.n !== x.name ? w.n : lostTo; }
    const terms = rel ? (/(\d+) terms/.exec(rel.d)?.[1] || null) : null;
    const pp = seedP.find((y) => y.name === x.name);
    const old = prev[x.name];
    const af = old?.af ?? Math.floor(r() * 99);
    out.push({ name: x.name, id: x.id, pid: pp?.id ?? null, party: pp?.party || null, state: pp?.state || (last.key.startsWith('cab:') ? '' : (last.key.split(':')[1] || '').replace(/ \d+$/, '')), lastTitle: last.title, until: last.to, how, lostTo, terms, af, seats: x.seats.map((y) => y.title), relic: rel?.d || null, margin: lostTo ? pick(r, ['Four thousand votes, give or take', 'Six hundred votes. Six hundred.', 'It was not close', 'A recount, and then another']) : null, watch: null });
  }
  out.sort((a, b) => (b.relic ? 1 : 0) - (a.relic ? 1 : 0) || b.until - a.until);
  s.formers = {}; for (const f of out) s.formers[f.name] = { af: f.af, until: f.until };
  return out;
}
function placeFor(G, f, i, shops) {
  const kinds = new Set(shops.map((x) => x.kind)), opts = AFTER.filter(([k]) => kinds.has(k));
  if (!opts.length) return null; const a = opts[(f.af + i) % opts.length];
  return { kind: a[0], now: a[1], where: a[2], doing: a[3], shop: shops.find((x) => x.kind === a[0]) };
}

// ------------------------------------------------------------------ envoys: one person each, with a tenure and a predecessor
const WANT = { reach: 'The Reach wants the river forts dismantled and its traders let through without the tariff. It will say it wants peace. It wants the tariff.', marches: 'The Marches want their grain sold at your price and their border drawn where their grandfathers drew it.', horn: 'The Horn wants a coaling station and a friend who answers letters.', pale: 'The Pale wants nothing from you but to be left out of everyone else\u2019s quarrels. That is a great deal, in the end.', rift: 'The Rift wants loans, and a seat at the table when the river treaty is written.', isles: 'The Isles want your navy elsewhere and your coffee buyers here.' };
const HOMES = { reach: 'Grey towns on the high bank, and a cathedral half finished for two centuries', marches: 'Wheat to the horizon and a wind that never stops', horn: 'Salt, heat, and the best harbour anyone has seen', pale: 'Snow seven months of the year. We are very good at waiting', rift: 'A city built down a cliff, with a staircase for a high street', isles: 'Green water and too many cousins' };
export function envoyOf(G, realm) {
  const s = G.career.s; s.envoys = s.envoys || {};
  let e = s.envoys[realm];
  const fresh = (before) => { const r = rng('envoy:' + realm + ':' + s.day + ':' + (before?.name || '')), NP = G.seed.namePool || {}; const used = new Set((G.seed.people || []).map((p) => p.name)); const nm = () => (PE.PEOPLES[realm] ? PE.nameFor(realm, r).name : pick(r, NP.first || ['Anna']) + ' ' + pick(r, freeLast(NP.last || ['Visser'], G.seed))); let name = 'An envoy'; for (let i = 0; i < 30; i++) { const t = nm(); if (!used.has(t) && t !== before?.name) { name = t; break; } } let att = nm(); for (let i = 0; i < 10 && (att === name || used.has(att)); i++) att = nm(); return { realm, name, attache: att, since: s.day, seed: Math.floor(r() * 1e6), temper: pick(r, ['patient', 'sharp', 'charming', 'severe', 'old-school', 'young and eager']), before: before ? { name: before.name, until: s.day, why: before.why || 'Recalled' } : null, met: 0 }; };
  if (!e) { const mail = (s.mail || []).concat(G.seed.mail || []).find((m) => m.realm === realm || (m.subject || '').includes(REALMS[realm] || '~~')); e = s.envoys[realm] = fresh(null); if (mail?.from) { e.name = mail.from.replace(/ of the .*$/, '').replace(/^(The )?(Ambassador|Charg\u00e9 d'affaires|Chargé d'affaires|Envoy|Minister|Plenipotentiary|Consul-General|High Commissioner|Legate|Nuncio|Count|Countess|Lord|Lady)\s+/i, '').trim() || e.name; } e.since = Math.max(1, s.day - 10 - (e.seed % 100)); }
  // a long tenure, or relations that have swung hard, and the realm sends somebody new
  const v = (s.realms || {})[realm] ?? 0, swung = e.v0 != null && Math.abs(v - e.v0) > 45, long = s.day - e.since > 120 + (e.seed % 90);
  if (swung || long) { const why = swung ? (v < e.v0 ? 'Recalled when relations broke down' : 'Moved on after relations were mended, to a bigger post') : 'Recalled after a long tenure, with a medal and a farewell dinner'; e.why = why; (e.past = e.past || []).push({ name: e.name, since: e.since, until: s.day, why }); const past = e.past; e = s.envoys[realm] = { ...fresh(e), past }; e.before.why = why; bus.emit('wire', { t: `${REALMS[realm] || realm} recalls ${past[past.length - 1].name}; ${e.name} presents credentials`, src: 'The Republic Record' }); }
  if (e.v0 == null) e.v0 = v;
  return e;
}
export function envoyRecord(G, realm) { const e = envoyOf(G, realm); return { ...e, realmName: REALMS[realm] || realm, want: WANT[realm] || `${REALMS[realm] || 'My country'} wants what every country wants from you: to be taken seriously.`, home: HOMES[realm] || 'Home is far' }; }

// ------------------------------------------------------------------ putting it in the world
export function startLives(G) {
  const cast = G.cast; if (!cast) return;
  const place = () => {
    // former office-holders, out in the town with lives of their own
    for (const n of cast.list.filter((x) => x.former)) cast.remove(n);
    const shops = cast.B?.places?.shops || [], all = formers(G).filter((f) => !cast.byId.has(f.pid)), H = towns(G);
    const today = all.slice(0, 7);
    all.forEach((f, i) => { const pl = i < today.length ? placeFor(G, f, i, shops) : null; f.now = pl ? pl.now : pick(rng('away:' + f.name), AWAY); f.where = pl ? pl.where : `Back home in ${f.state || pick(rng('h' + f.name), H)}`; f.kind = pl?.kind || null; });
    G.career.s.formerList = all.map((f) => ({ name: f.name, last: f.lastTitle, until: f.until, how: f.how, lostTo: f.lostTo, now: f.now, where: f.where, party: f.party, seats: f.seats, state: f.state || '' }));
    const cafe = shops.find((x) => x.kind === 'cafe'), exitN = cast.B.nodes.get('esW') || cast.B.nodes.get('esM');
    today.forEach((f, i) => {
      const pl = placeFor(G, f, i, shops); if (!pl?.shop) return;
      const sh = pl.shop, seedNo = 12000 + (f.af * 37 + i * 101);
      const sp = f.pid != null ? (G.seed.people || []).find((y) => y.id === f.pid) : null;
      const n = cast.spawn({ id: 'former:' + f.name, name: f.name, title: `Formerly ${f.lastTitle}`, role: 'worker', seed: seedNo, look: sp?.look || null, p: sp || undefined, party: f.party || 'IND', x: sh.work.x, y: sh.work.y, z: sh.work.z });
      n.former = f; n.p.name = f.name; n.p.role = `Formerly ${f.lastTitle}`; n.p.lines = n.p.lines || {}; if (f.state && !sp) { n.p.state = f.state; if (n.p.lines) n.p.lines.town = f.state; }   // they keep their own home state
      n.p.lines.bio = `${f.name}, formerly ${f.seats.join(', then ')}. ${f.how}${f.lostTo ? ', and lost to ' + f.lostTo : ''} (day ${f.until}). Now ${f.now}.`;
      const at = { ...(i % 2 ? sh.seat : sh.work) }; at.x += ((i % 3) - 1) * 0.9; at.z += (i % 2 ? 0.6 : -0.6);
      const exit = exitN ? { x: exitN.x, y: exitN.y, z: exitN.z } : { x: at.x, y: at.y, z: at.z }, enter = exit;
      const st = 9 + (f.af % 4) * 0.5, en = 15.5 + (f.af % 5) * 0.5;
      const gone = { type: 'gone', key: 'fgone:' + i, exit, enter };
      n.job = { trade: f.now, doing: pl.doing, place: sh.name, kind: null, start: st, end: en, home: f.state ? `rooms in the capital; home is ${f.state}` : 'rooms in the capital',
        g: { work: { type: 'spot', key: 'fwork:' + i, ...at, enter }, lunch: cafe && sh !== cafe ? { type: 'spot', key: 'flunch:' + i, ...cafe.seat, x: cafe.seat.x - 0.8 - (i % 2) * 0.8, enter } : null, eve: null, home: gone, bed: gone }, eveWhat: 'gone home' };
      // a life about the town, not a spot at one counter: the step, errands to the other shops, and a house to go home to
      const nd = (q) => cast.B.nodes.get(String(q.p).replace(/:p$/, ':o')), oN = nd(sh), others = shops.filter((x) => x !== sh && x.kind !== 'parish');
      if (oN) n.job.step = { type: 'spot', key: 'fstep:' + i, x: oN.x + ((i % 3) - 1) * 0.7, y: oN.y, z: oN.z, yaw: sh.side < 0 ? 0 : Math.PI };
      n.job.errands = [1, 4, 7].map((k) => others[(i * 3 + k) % Math.max(1, others.length)]).filter(Boolean).map((x, k) => { const q = nd(x); return q ? { g: { type: 'spot', key: 'ferr:' + i + ':' + k, x: q.x + (k - 1) * 0.6, y: q.y, z: q.z, yaw: x.side < 0 ? Math.PI : 0 }, to: x.name } : null; }).filter(Boolean);
      const homes = cast.B?.places?.homes || [], hm = homes.length ? homes[(i * 3 + 2) % homes.length] : null;
      if (hm) {
        const homeIn = { ...hm.parlour, x: hm.parlour.x + ((i % 3) - 1) * 0.6 }, door = cast.B.nodes.get(hm.s);
        n.job.g.home = { type: 'spot', key: 'fhome:' + i, ...homeIn, enter: door ? { x: door.x, y: door.y, z: door.z } : exit };
        n.job.g.bed = { type: 'gone', key: 'fbed:' + i, exit: { x: hm.bed.x, y: hm.bed.y, z: hm.bed.z }, enter: n.job.g.home.enter };
        n.job.home = `a house on Elm Street`; n.job.hmI = hm.i; n.job.eveWhat = 'at home on Elm Street';
      }
      n.wset = 'esopus';
      try { const g = cast.goalFor(n, cast.minute ?? G.clock.minute); n.placeAt(g.type === 'gone' ? { ...g, x: exit.x, y: exit.y, z: exit.z } : g); } catch (e) { }
    });
    // envoys: the realms' ambassadors as people
    for (const k of Object.keys(G.career.s.realms || {})) envoyOf(G, k);
    refreshPassing(G);
  };
  const refreshPassing = (G2) => { for (const n of cast.list) if (n.p) try { n.passing = passingLines(G2, n); } catch (e) { n.passing = null; } };
  try { place(); } catch (e) { console.warn('lives', e); }
  bus.on('newday', () => { try { place(); } catch (e) { console.warn('lives day', e); } });
  bus.on('talk-end', (n) => { try { n.passing = passingLines(G, n); } catch (e) { } });
}
