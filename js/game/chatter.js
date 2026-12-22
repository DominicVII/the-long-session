// People talk to each other, out loud, in real time. A knot of people near you is a real conversation: one opens on
// something (the bill, bread, the river, the realms, a member's vote, what you did today, their own towns), the next
// answers what was just said, agreeing or not as their own views go, and it runs on until it runs out. Each line is
// spoken in that person's own voice. They do what you can do: now and then one of them addresses the whole room,
// and the room hears them as it hears you.
import { bus, rng, clamp, firstName, lastName } from '../util.js';
import { lean, bread, worstRealm, billNow } from './topics.js';

const SUBJ = ['bill', 'bread', 'you', 'realm', 'river', 'town', 'work', 'vote'];
const pickR = (r, a) => a[Math.floor(r() * a.length)];
const fn = (n) => firstName(n.p?.name || n.name || '') || 'friend';

function opener(G, n, subj, r) {
  const s = G.career.s, you = G.seed.you, yl = lastName(you.name), b = billNow(G), w = worstRealm(G), L = lean(G, n, subj);
  const hard = L > 0.25, soft = L < -0.25;
  switch (subj) {
    case 'bill': return b ? pickR(r, [`Have you read the ${b.title}? ${hard ? 'It is the first honest bill this session.' : soft ? 'Every clause is a favour to somebody.' : 'I have read it twice and I still do not know what it costs.'}`, `They say the ${b.title} comes up ${s.bill?.stage === 'floor' ? 'on the floor this week' : 'out of committee soon'}. ${hard ? 'About time.' : soft ? 'I hope it stays there.' : 'We will see.'}`]) : null;
    case 'bread': return `${bread(G)}. ${hard ? 'Somebody in this building should be counting loaves, not votes.' : soft ? 'It was worse in the Pale winter.' : 'My neighbours buy half a loaf now and say nothing.'}`;
    case 'you': { const j = (s.journal || [])[0]?.t; return j && r() < 0.6 ? `Did you hear what ${yl} did? ${j.replace(/\.$/, '')}. ${hard ? 'I liked it.' : soft ? 'I did not like it.' : 'I am still thinking about it.'}` : `What do you make of ${yl}? ${hard ? 'I think they mean it.' : soft ? 'All talk, so far.' : 'I have not decided.'}`; }
    case 'realm': return w ? `${w.t[0].toUpperCase() + w.t.slice(1)} again. ${w.v < -40 ? (hard ? 'If they come over the line we should be ready.' : 'Talk to them. They are people like us with worse rulers.') : 'Quiet, for now.'}` : null;
    case 'river': return (s.flood || 0) > 0.25 ? `The river is up. ${hard ? 'We were promised a levee in my father\u2019s time.' : 'It always goes down. It is what it leaves that I mind.'}` : `The river is back in its bed. ${soft ? 'Everyone has already forgotten.' : 'Until the spring.'}`;
    case 'town': { const t = n.p?.lines?.town || n.p?.state; return t ? `I had a letter from home, from ${t}. ${pickR(r, ['The mill is on short time again.', 'My sister is getting married in the spring.', 'They have paved the main street at last.', 'Nobody there believes a word that comes out of this building.'])}` : null; }
    case 'work': return pickR(r, ['I have been here since seven and I have not done one useful thing.', 'They moved my desk again. Third time this year.', 'I have a stack of letters this high and every one wants something.', 'Is it me, or is everyone in this building tired?']);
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
  const B = { bill: agree ? ['Let it pass and let us see.', 'If it fails I will be surprised.', 'My district wants it, and that is enough for me.', 'The committee has done honest work on it.', 'It is not perfect. Nothing that passes ever is.'] : ['Read the third clause again.', 'It helps people who already have help.', 'Nobody has costed it properly.', 'It will be in the courts within a year.', 'Wait until the amendments come.'], bread: agree ? ['And wages have not moved since the spring.'] : ['People will manage. They always do.'], you: agree ? ['They have a way with a room.', 'Give them a year.', 'They actually read the bills. That is rare.', 'They remembered my name. Twice.'] : ['A year from now nobody will remember.', 'Watch what they do, not what they say.', 'Everyone is popular in the first year.', 'I have seen a dozen like them come and go.'], realm: agree ? ['We should be ready either way.'] : ['Nobody wants a war but the papers.'], river: agree ? ['And the county will not pay for it.'] : ['The engineers know what they are doing.'], town: ['Home is far away from here.', 'I miss it every day.', 'Send them my regards.'], work: ['Everyone is tired. It is that time of year.', 'Go home early. Nobody will notice.'], vote: agree ? ['I will have a word.'] : ['Leave them alone. They will come round or they will not.'] }[subj] || ['Hm.'];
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
  const step = (k, cv) => {
    const here = [...k.members].filter((m) => m.state === 'idle' && m.shown);
    if (here.length < 2) { convs.delete(k); return; }
    const r = rng('chat:' + cv.seed + ':' + cv.turn + ':' + cv.used.size);
    const prev = cv.last, n = here.filter((m) => m !== prev)[Math.floor(r() * (here.length - (prev ? 1 : 0)))] || here[0];
    let text = cv.turn === 0 ? opener(G, n, cv.subj, r) : reply(G, n, prev, cv.subj, r);
    for (let tries = 0; text && cv.used.has(text) && tries < 6; tries++) text = r() < 0.5 ? reply(G, n, prev || n, cv.subj, r) : own(G, n, r);
    if (cv.turn > 0 && r() < 0.18) text = own(G, n, r) || text;
    if (text && cv.used.has(text)) { cv.turn = 0; cv.subj = pickR(r, SUBJ.filter((x) => x !== cv.subj)); text = opener(G, n, cv.subj, r); }
    if (!text) { cv.subj = pickR(r, SUBJ); text = opener(G, n, cv.subj, r) || 'Long day.'; }
    const Lt = G.livetalk;
    const go = (t) => { cv.used.add(t); cv.heard.push(`${n.p?.name || n.name}: ${t}`); cv.last = n; cv.turn++; cv.at = performance.now() + 1400 + t.length * 62; say(n, t); };
    if (Lt?.up && !Lt.busy && n.p && cv.turn > 0) { cv.at = performance.now() + 14000; Lt.line(n, `You are talking with colleagues, standing together. Not with ${G.seed.you.name}. The conversation so far:\n${cv.heard.slice(-4).join('\n')}\nAnswer ${prev ? (prev.p?.name || prev.name) : 'them'} in one or two sentences, in your own voice and from your own views, the way people really talk.`, text).then((a) => go(a?.text || text)).catch(() => go(text)); }
    else go(text);
    if (cv.turn > 5 + Math.floor(r() * 4)) { cv.turn = 0; cv.subj = pickR(r, SUBJ); }
  };
  G._chat = () => {
    const t = performance.now(); if (t - last < 400) return; last = t;
    if (G.talking || G.ui?.busy || G.proceedings?.watching || t < (G._hush || 0)) return;
    const P = near(); if (!P) return;
    const ks = (C.knots || []).map((k, i) => ({ k, i, d: Math.hypot(k.x - P.x, k.z - P.z) })).sort((a, b) => a.d - b.d);
    ks.forEach(({ k, i, d }, rank) => {
      const cv = convs.get(k);
      if (d > 10 || rank > 1 || Math.abs((k.y ?? P.y) - P.y) > 3) { if (cv) convs.delete(k); return; }
      if (!cv) { const sd = Math.floor(t) * 31 + i * 977; convs.set(k, { seed: sd, turn: 0, subj: pickR(rng('s' + sd), SUBJ), heard: [], used: new Set(), last: null, at: t + 600 + rank * 2600 }); return; }
      if (t >= cv.at) step(k, cv);
      else if (k.speaker && cv.last) { k.speaker = cv.last; k.t = Math.max(k.t, 0.5); }
    });
  };
}
