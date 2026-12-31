// People talk to each other, out loud, in real time. A knot of people near you is a real conversation: one opens on
// something (the bill, bread, the river, the realms, a member's vote, what you did today, their own towns), the next
// answers what was just said, agreeing or not as their own views go, and it runs on until it runs out. Each line is
// spoken in that person's own voice. They do what you can do: now and then one of them addresses the whole room,
// and the room hears them as it hears you.
import { bus, rng, clamp, firstName, lastName } from '../util.js';
import { lean, bread, worstRealm, billNow } from './topics.js';
import { townLine } from './pulse.js';
import * as GS from './generative_speech.js';   // JAP-88
import { generateFamilyLine, tickFamilyEvents, tickFamilyGreetings } from './family_dialogue.js';

// what people talk about depends on who they are: the Capitol's people talk shop (you come up now and then, as one
// subject of many); townspeople talk about their own lives, the League, prices, the weather and each other
const SUBJ = ['bill', 'bill', 'bread', 'realm', 'river', 'town', 'work', 'work', 'vote', 'league', 'weather', 'lunch', 'you'];
const TOWN_SUBJ = ['league', 'league', 'weather', 'prices', 'family', 'family', 'trade', 'trade', 'gossip', 'gossip', 'film', 'sunday', 'town', 'bread', 'river'];
const CAP_ROLES = new Set(['member', 'senator', 'justice', 'marshal', 'speaker', 'press', 'cabinet', 'civ', 'envoy', 'staff', 'guard', 'public']);
const townish = (ns) => ns.every((n) => !CAP_ROLES.has(n.role));
// how people speak of you when you are not in the conversation: your title and surname, as the papers have it
export function youRef(G) { const s = G.career?.s || {}, ln = lastName(G.seed.you?.name || ''); return s.office === 'house' ? `Representative ${ln}` : s.office === 'senate' ? `Senator ${ln}` : s.office === 'gov' ? `Governor ${ln}` : s.office === 'sov' ? `the ${G.title || 'President'}` : ln ? `${firstName(G.seed.you.name)} ${ln}` : 'the member'; }
const pickR = (r, a) => a[Math.floor(r() * a.length)];
const fn = (n) => firstName(n.p?.name || n.name || '') || 'friend';

function opener(G, n, subj, r) {
  const s = G.career.s, yl = youRef(G), b = billNow(G), w = worstRealm(G), L = lean(G, n, subj);
  const hard = L > 0.25, soft = L < -0.25;
  switch (subj) {
    case 'bill': return b ? pickR(r, [`Have you read the ${b.title}? ${hard ? 'It is the first honest bill this session.' : soft ? 'Every clause is a favour to somebody.' : 'I have read it twice and I still do not know what it costs.'}`, `They say the ${b.title} comes up ${s.bill?.stage === 'floor' ? 'on the floor this week' : 'out of committee soon'}. ${hard ? 'About time.' : soft ? 'I hope it stays there.' : 'We will see.'}`]) : null;
    case 'bread': return `${bread(G)}. ${hard ? 'Somebody in this building should be counting loaves, not votes.' : soft ? 'It was worse in the Pale winter.' : 'My neighbours buy half a loaf now and say nothing.'}`;
    case 'you': { const j = (s.journal || [])[0]?.t; return j && r() < 0.6 ? `Did you hear what ${yl} did? ${j.replace(/\.$/, '')}. ${hard ? 'I liked it.' : soft ? 'I did not like it.' : 'I am still thinking about it.'}` : `What do you make of ${yl}? ${hard ? 'I think they mean it.' : soft ? 'All talk, so far.' : 'I have not decided.'}`; }
    case 'realm': return w ? `${w.t[0].toUpperCase() + w.t.slice(1)} again. ${w.v < -40 ? (hard ? 'If they come over the line we should be ready.' : 'Talk to them. They are people like us with worse rulers.') : 'Quiet, for now.'}` : null;
    case 'river': return (s.flood || 0) > 0.25 ? `The river is up. ${hard ? 'We were promised a levee in my father\u2019s time.' : 'It always goes down. It is what it leaves that I mind.'}` : `The river is back in its bed. ${soft ? 'Everyone has already forgotten.' : 'Until the spring.'}`;
    case 'town': { const t = n.p?.lines?.town || n.p?.state; return t ? `I had a letter from home, from ${t}. ${pickR(r, ['The mill is on short time again.', 'My sister is getting married in the spring.', 'They have paved the main street at last.', 'Nobody there believes a word that comes out of this building.'])}` : null; }
    case 'work': return pickR(r, ['I have been here since seven and I have not done one useful thing.', 'They moved my desk again. Third time this year.', 'I have a stack of letters this high and every one wants something.', 'Is it me, or is everyone in this building tired?']);
    case 'league': { const L = s.league, T = L?.teams, R = L?.results?.[0], N = L?.tonight?.m?.[0];
      if (R && T) { const A = T[R.a], B2 = T[R.b], w = R.sc[0] > R.sc[1] ? A : B2, lo = w === A ? B2 : A, mine = n.p?.state && [A.st, B2.st].includes(n.p.state);
        return pickR(r, [`Did you see the ${A.name} and the ${B2.name}? ${Math.max(...R.sc)}\u2013${Math.min(...R.sc)}. ${mine ? (w.st === n.p.state ? 'I nearly lost my voice.' : 'I am not talking about it.') : `${R.longest > 14 ? `There was a rally of ${R.longest}.` : 'Not much of a game.'}`}`, `The ${w.name} again. ${hard ? 'They are the real thing this year.' : 'They will not last the season.'}`, `${R.pa} was something last night. ${soft ? 'Lucky, mind.' : 'Best player in the League.'}`]); }
      return N && T ? `Who do you have tonight, the ${T[N.a].name} or the ${T[N.b].name}?` : 'When does the League start up again?'; }
    case 'weather': { const wx = String(G.sky?.label || '').toLowerCase(); return wx ? pickR(r, [`${wx[0].toUpperCase() + wx.slice(1)} again. ${hard ? 'I like it, honestly.' : 'I am sick of it.'}`, `They say it turns by the weekend.`, `Did you get caught in it this morning?`]) : 'Lovely day for it.'; }
    case 'lunch': return pickR(r, ['Where are you eating today?', 'The canteen has the fish again.', 'I brought soup. I always bring soup.', 'Is the café across the plaza any good?']);
    case 'prices': return pickR(r, [`${bread(G)}. ${hard ? 'And the rent went up again.' : 'We manage.'}`, 'Have you seen what they want for shoes now?', 'Coal is dear this year. We will feel it in the winter.', 'The grocer put everything up a penny and thought nobody would notice.']);
    case 'family': return pickR(r, ['My boy starts at the school next month. I cannot believe it.', 'My mother is coming to stay. For a fortnight. Pray for me.', 'We are thinking of a dog. The children have not stopped asking.', 'My daughter wants to be an engineer. I told her to go for it.', 'My brother is getting married in the spring, finally.', 'The baby kept us up all night again.']);
    case 'trade': { const job = n.job?.g?.name || n.job?.name, d = n.doing || ''; return job ? pickR(r, [`Busy day at ${job}. ${hard ? 'Good for business.' : 'My feet are finished.'}`, `${job} is hiring again, if you know anyone.`, `The owner at ${job} wants to open a second shop.`]) : /home/.test(d) ? 'My day off. I am doing nothing at all and I am enjoying it.' : pickR(r, ['I am thinking of going into business for myself.', 'They are cutting hours at the works.', 'I finally got the raise.']); }
    case 'gossip': { const o = (G.cast?.list || []).filter((x) => x !== n && x.p?.name && x.doing && !CAP_ROLES.has(x.role)); const x = o.length ? pickR(r, o) : null; return x ? pickR(r, [`Have you seen ${firstName(x.p.name)} lately? ${x.doing.replace(/^at work: /, 'At work, ').replace(/^./, (c) => c.toUpperCase())}.`, `${x.p.name} owes me money. Do not tell anyone I said so.`, `${firstName(x.p.name)} and the new neighbour, you know. Everyone knows.`]) : null; }
    case 'film': return pickR(r, ['Have you been to the Rex this week?', 'There is a new picture at the Rex. My sister cried the whole way through.', 'I fell asleep at the pictures last night.']);
    case 'sunday': return pickR(r, ['Are you going on Sunday?', 'The new preacher goes on too long.', 'Sunday dinner at ours, if you want to come.']);
    case 'vote': { const m = (G.seed.people || []).filter((x) => x.kind === 'member'); const x = m.length ? pickR(r, m) : null; return x ? `${x.name} is wavering, they say. ${hard ? 'Somebody should go and see them.' : 'Let them waver.'}` : null; }
  }
  return null;
}
// something of their own: what is on their mind, from their own life
function own(G, n, r) {
  const L = n.p?.lines || {}, c = [L.now, L.thought, L.want, L.hope, L.town && `Back in ${L.town} they would laugh at all this.`].filter((x) => typeof x === 'string' && x.length > 8 && x.length < 220);
  const gen = ['I need a coffee before the next one.', 'Did anyone eat? I have not eaten since breakfast.', 'My feet are killing me. Marble floors.', 'I have to write to my mother tonight.', 'Who has the time? My watch stopped.', 'The heating in the west wing is broken again.', 'I keep meaning to go to the river walk on a Sunday and never do.', 'My daughter wants to be a reporter. God help us.'];
  return c.length && r() < 0.7 ? c[Math.floor(r() * c.length)] : gen[Math.floor(r() * gen.length)];
}
function reply(G, n, prev, subj, r) {
  const L = lean(G, n, subj), agree = Math.sign(L) === Math.sign(lean(G, prev, subj)) || Math.abs(L) < 0.15, nm = fn(prev);
  const A = agree ? ['That is what I keep saying.', `You are right, ${nm}.`, 'I said the same thing at lunch.', 'Exactly. And nobody listens.', 'Yes. Though I would not say it so loud in here.']
    : [`I do not agree, ${nm}.`, 'That is not how I see it.', `Come on, ${nm}. You do not believe that.`, 'With respect, no.', 'You would say that.', `${nm}, you have been in this building too long.`, 'I could not disagree more.', 'Tell that to the people back home.'];
  A.push(...(agree ? ['Mm. Fair.', `Well put, ${nm}.`, 'I will drink to that.', 'Somebody had to say it.'] : ['Hm. No.', 'I am not so sure.', 'That is one way of seeing it.']));
  const B = { bill: agree ? ['Let it pass and let us see.', 'If it fails I will be surprised.', 'My district wants it, and that is enough for me.', 'The committee has done honest work on it.', 'It is not perfect. Nothing that passes ever is.'] : ['Read the third clause again.', 'It helps people who already have help.', 'Nobody has costed it properly.', 'It will be in the courts within a year.', 'Wait until the amendments come.'], bread: agree ? ['And wages have not moved since the spring.'] : ['People will manage. They always do.'], you: agree ? ['They have a way with a room.', 'Give them a year.', 'They actually read the bills. That is rare.', 'They remembered my name. Twice.'] : ['A year from now nobody will remember.', 'Watch what they do, not what they say.', 'Everyone is popular in the first year.', 'I have seen a dozen like them come and go.'], realm: agree ? ['We should be ready either way.'] : ['Nobody wants a war but the papers.'], river: agree ? ['And the county will not pay for it.'] : ['The engineers know what they are doing.'], town: ['Home is far away from here.', 'I miss it every day.', 'Send them my regards.'], work: ['Everyone is tired. It is that time of year.', 'Go home early. Nobody will notice.', 'Mine moved twice. I keep a map now.', 'Take the stairs. The lift has a mind of its own.', 'Put it in writing and it goes to the bottom of the pile.', 'At least the coffee is hot.', 'Ask the clerk. The clerk knows everything.', 'I have stopped counting the letters.', 'It is the recess I am living for.'], vote: agree ? ['I will have a word.'] : ['Leave them alone. They will come round or they will not.'] , league: agree ? ['Best side in the League this year.', 'I was there in my head the whole match.', 'Next week we take them apart.'] : ['They got lucky.', 'Wait till the semi-finals.', 'You always back the wrong side.'], weather: ['It will turn.', 'My knees knew it was coming.', 'Better than last year.'], lunch: ['Anywhere but the canteen.', 'I will come with you.'], prices: agree ? ['Every week it is something.', 'Wages have not moved, that is the thing.'] : ['It is the same everywhere.', 'It will settle.'], family: ['That is lovely.', 'Give them my love.', 'They grow up so fast.', 'Good luck with that.'], trade: ['Better busy than idle.', 'Ask for more money while they need you.', 'I would do it, if I had the nerve.'], gossip: ['No!', 'I did not hear it from you.', 'That does not surprise me at all.', 'Leave them alone, they are happy.'], film: ['I will go Saturday.', 'Books are better.', 'I love the Rex. The seats are terrible.'], sunday: ['We will see you there.', 'Only if you are cooking.'] }[subj] || ['Hm.', 'True enough.', 'Mm.'];
  return `${pickR(r, A)} ${pickR(r, B)}`;
}

export function startChatter(G) {
  const C = G.cast; if (!C) return;
  const convs = new Map(); let last = 0;
  const near = () => { const P = G.player?.body?.pos; return P; };
  const say = (n, text) => {
    const k = n.knot; n.speak?.(0); if (k) { k.speaker = n; k.t = 1.2 + text.length * 0.06; }
    bus.emit('bark', { npc: n, name: n.p?.name || n.name, text, why: 'chat' });
  };
  // everyone else in the knot hears the line, and it carries weight with them (minds.peerHear)
  const heard = (k, n, text, subj) => {
    const M = G.minds; if (!M?.peerHear || !text) return;
    let prev = null; try { prev = clamp(lean(G, n, subj || 'bill'), -1, 1); } catch (e) { }
    for (const m of k.members) { if (m === n || !m.shown) continue; try { M.peerHear(m, n, text, { surface: 'chatter', subj, prev }); } catch (e) { console.warn('peer chat', e); } }
  };
  const step = (k, cv) => {
    const here = [...k.members].filter((m) => (m.state === 'idle' || m.state === 'sit') && m.shown); const S0 = townish(here) ? TOWN_SUBJ : SUBJ;
    if (here.length < 2) { convs.delete(k); return; }
    const r = rng('chat:' + cv.seed + ':' + cv.turn + ':' + cv.used.size);
    const prev = cv.last, n = here.filter((m) => m !== prev)[Math.floor(r() * (here.length - (prev ? 1 : 0)))] || here[0];
    // at the Ground on a League night, they talk about the match in front of them
    if (n.watching && G._groundChat) { let t = null; for (let i = 0; i < 5 && (!t || cv.used.has(t)); i++) t = G._groundChat(n, prev, r); if (t && !cv.used.has(t)) { cv.used.add(t); cv.heard.push(`${n.p?.name || n.name}: ${t}`); cv.last = n; cv.turn++; cv.at = performance.now() + 1400 + t.length * 62; say(n, t); heard(k, n, t, 'league'); return; } }
    let text = cv.turn === 0 ? opener(G, n, cv.subj, r) : reply(G, n, prev, cv.subj, r);
    let famText = null; try { famText = generateFamilyLine(G, n, { subj: cv.subj, turn: cv.turn, partner: prev }); } catch (_) { }
    // JAP-88: NPC-to-NPC talk is generated from each speaker's own drives, memories and surroundings (the old lines stay as a safety net)
    if (famText) text = famText;
    else { try { const agree = prev ? (Math.sign(lean(G, n, cv.subj)) === Math.sign(lean(G, prev, cv.subj)) || Math.abs(lean(G, n, cv.subj)) < 0.15) : undefined; const g = GS.banter(G, n, { turn: cv.turn, prev: cv.heard.length ? cv.heard[cv.heard.length - 1].replace(/^[^:]+: /, '') : '', subj: cv.subj, agree, toName: '' }); if (g) text = g; } catch (e) { console.warn('generative banter', e); } }
    for (let tries = 0; text && cv.used.has(text) && tries < 6; tries++) text = r() < 0.5 ? reply(G, n, prev || n, cv.subj, r) : own(G, n, r);
    if (cv.turn > 0 && r() < 0.18 && !text) text = own(G, n, r) || text;
    // the town's clock and news come into the talk: the weather, the Ground, what happened this week
    if (S0 === TOWN_SUBJ && r() < 0.14 && !text) { const tl = townLine(G, r); if (tl && !cv.used.has(tl)) text = tl; }
    if (text && cv.used.has(text)) { cv.turn = 0; cv.subj = pickR(r, S0.filter((x) => x !== cv.subj)); text = opener(G, n, cv.subj, r); }
    for (let k2 = 0; !text && k2 < 4; k2++) { cv.subj = pickR(r, S0); text = opener(G, n, cv.subj, r); } if (!text) text = own(G, n, r) || 'Long day.';
    const Lt = G.livetalk;
    const go = (t) => { cv.used.add(t); cv.heard.push(`${n.p?.name || n.name}: ${t}`); cv.last = n; cv.turn++; cv.at = performance.now() + 1400 + t.length * 62; say(n, t); heard(k, n, t, cv.subj); };
    if (Lt?.up && !Lt.busy && n.p && cv.turn > 0) { cv.at = performance.now() + 14000; Lt.line(n, `You are talking with colleagues, standing together. Not with ${G.seed.you.name}. The conversation so far:\n${cv.heard.slice(-4).join('\n')}\nAnswer ${prev ? (prev.p?.name || prev.name) : 'them'} in one or two sentences, in your own voice and from your own views, the way people really talk.`, text).then((a) => go(a?.text || text)).catch(() => go(text)); }
    else go(text);
    if (cv.turn > 5 + Math.floor(r() * 4)) { cv.turn = 0; cv.subj = pickR(r, S0); }
  };
  G._chat = () => {
    // JAP-88: NPC-to-NPC conversation is autonomous and independent of where the player is (generative_speech.tickAutonomousConversations).
    return;
    const t = performance.now(); if (t - last < 400) return; last = t;
    if (G.talking || G.ui?.busy || G.proceedings?.watching || t < (G._hush || 0)) return;
    if (G.proceedings?.room && G.proceedings.sits?.(G.proceedings.room)) return;   // the room you are in is sitting: nobody talks over it
    const P = near(); if (!P) return;
    try { tickFamilyEvents(G, C.list || [], t); tickFamilyGreetings(G, C.list || [], P, t); } catch (_) { }
    // anyone standing or sitting together near you can strike up a conversation, not only the Capitol's knots
    if (!G._pairsAt || t > G._pairsAt) { G._pairsAt = t + 2500; G._pairs ||= new Map();
      const idle = (C.list || []).filter((m) => m.shown && !m.knot && !CAP_ROLES.has(m.role) && !C.quiet?.(m) && (m.state === 'idle' || m.state === 'sit') && Math.hypot(m.pos.x - P.x, m.pos.z - P.z) < 12);   // nobody chats across a sitting
      for (const [key, k] of G._pairs) if ([...k.members].some((m) => !idle.includes(m))) { G._pairs.delete(key); convs.delete(k); }
      for (let i = 0; i < idle.length; i++) for (let j = i + 1; j < idle.length; j++) { const a = idle[i], b2 = idle[j]; if (Math.hypot(a.pos.x - b2.pos.x, a.pos.z - b2.pos.z) > 2.4) continue; const key = Math.min(a.id, b2.id) + ':' + Math.max(a.id, b2.id); if (!G._pairs.has(key) && G._pairs.size < 4) G._pairs.set(key, { x: (a.pos.x + b2.pos.x) / 2, y: a.pos.y, z: (a.pos.z + b2.pos.z) / 2, members: new Set([a, b2]), speaker: null, t: 0, adhoc: true }); } }
    const ks = [...(C.knots || []), ...(G._pairs ? G._pairs.values() : [])].map((k, i) => ({ k, i, d: Math.hypot(k.x - P.x, k.z - P.z) })).sort((a, b) => a.d - b.d);
    ks.forEach(({ k, i, d }, rank) => {
      const cv = convs.get(k);
      if (d > 10 || rank > 1 || Math.abs((k.y ?? P.y) - P.y) > 3) { if (cv) convs.delete(k); return; }
      if (!cv) { const sd = Math.floor(t) * 31 + i * 977; convs.set(k, { seed: sd, turn: 0, subj: pickR(rng('s' + sd), townish([...k.members]) ? TOWN_SUBJ : SUBJ), heard: [], used: new Set(), last: null, at: t + 600 + rank * 2600 }); return; }
      if (t >= cv.at) step(k, cv);
      else if (k.speaker && cv.last) { k.speaker = cv.last; k.t = Math.max(k.t, 0.5); }
    });
  };
}
