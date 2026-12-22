// Street life: what happens between the places you mean to go.
//  - Anyone on the pavement can be stopped and talked to. Each has a name, a trade, a temper, and the talk of the town.
//  - Things happen in the street (a cart down at the crossing, a purse snatched, a man collapsed, a fire in a back
//    room, a lost child, a crowd with placards). People gather round. What you do about it is remembered.
//  - Each town keeps its own opinion of you. Shopkeepers charge by it; strangers greet you by it.
//  - What you do travels: the town where it happened knows at once, the rest hear of it a day or more later,
//    by how far off they are, and they say so.
import { bus, clamp, rng, sleep } from '../util.js';

const FIRST_M = ['Bram', 'Cornelis', 'Dirk', 'Elias', 'Frans', 'Gerrit', 'Hal', 'Isaak', 'Jan', 'Klaas', 'Lou', 'Maarten', 'Ned', 'Otto', 'Piet', 'Rufus', 'Silas', 'Teun', 'Walt', 'Abe'];
const FIRST_F = ['Anke', 'Betje', 'Cora', 'Dora', 'Elsje', 'Fenna', 'Grietje', 'Hattie', 'Ida', 'Jo', 'Klara', 'Lena', 'Mae', 'Nell', 'Ola', 'Pearl', 'Roos', 'Sanne', 'Tilly', 'Willa'];
const LAST = ['Brower', 'Coster', 'De Witt', 'Elting', 'Freer', 'Groot', 'Hasbrouck', 'Jansen', 'Kip', 'Lefever', 'Mabie', 'Noorman', 'Oosterhout', 'Polhemus', 'Quick', 'Roosa', 'Schoonmaker', 'Ten Broeck', 'Van Aken', 'Wynkoop', 'Dubois', 'Hardenbergh', 'Swart', 'Bogardus'];
const TRADES = ['a dockhand', 'a seamstress', 'a schoolteacher', 'a carter', 'a bookkeeper', 'a nurse at the clinic', 'out of work since spring', 'a baker\u2019s hand', 'a clerk at the Exchange', 'a retired lock-keeper', 'a typist', 'a mechanic', 'a student', 'a widow with a boarding house', 'a printer at the Courier', 'a grocer\u2019s boy', 'a railwayman', 'a mason', 'a deacon', 'a fruit seller'];
const pk = (a, r) => a[Math.floor(r() * a.length)];
const cap = (t) => String(t).replace(/^./, (x) => x.toUpperCase());

export function townHere(G) { const k = G.room?.key || ''; return k === 'district' ? 'Esopus' : k.startsWith('city:') ? k.slice(5) : null; }
const S = (G) => G.career.s;
export function rep(G, town) { return (S(G).rep ||= {})[town] ?? 0; }
export function repWord(v) { return v >= 45 ? 'a friend of this town' : v >= 20 ? 'well thought of' : v >= 6 ? 'liked' : v > -6 ? 'a stranger' : v > -20 ? 'not much liked' : 'a name people spit after'; }
export function priceFactor(G, town) { const v = rep(G, town); return v >= 45 ? 0.75 : v >= 20 ? 0.9 : v <= -20 ? 1.2 : 1; }
export function deed(G, town, t, d) {
  const s = S(G); (s.rep ||= {})[town] = clamp((s.rep[town] || 0) + d, -100, 100);
  (s.deeds ||= []).unshift({ town, t, d, day: s.day }); if (s.deeds.length > 40) s.deeds.length = 40;
  G.career.log(`${town}: ${t}`, 'town');
}
// how long before a town hears of something done in another
async function lag(from, to) { if (from === to) return 0; try { const C = await import('./cities.js'); const h = C.trip(from === 'Esopus' ? C.homeState : from, to === 'Esopus' ? C.homeState : to).hours; return Math.max(1, Math.round(h / 3)); } catch (e) { return 2; } }
export async function heardOf(G, town) {
  const s = S(G), out = [];
  for (const d of s.deeds || []) { if (s.day - d.day > 30) continue; if (s.day - d.day >= await lag(d.town, town)) out.push(d); if (out.length >= 3) break; }
  return out;
}

// ------------------------------------------------------------------ anyone in the street
function personaOf(G, p) {
  if (p.persona?.name) return p.persona;
  const r = rng('pp:' + (p.pid ||= Math.floor(Math.random() * 1e9))), fem = p.look % 2 === 1;
  p.persona = { name: `${pk(fem ? FIRST_F : FIRST_M, r)} ${pk(LAST, r)}`, trade: pk(TRADES, r), fem, temper: r(), asked: {} };
  return p.persona;
}
export async function passerScene(G, sp) {
  const p = sp.ped, s = S(G), town = townHere(G) || 'Esopus', P = personaOf(G, p), v = rep(G, town), E = s.eco || {};
  G.crowd?.hold(p, true);
  try {
    const known = G.isHead ? 'They know your face from every front page' : v >= 20 ? 'They know who you are, and smile' : v <= -6 ? 'They know who you are, and their face closes' : 'They do not seem to know you';
    const open = P.temper < 0.25 ? '\u201cMake it quick, I am late.\u201d' : P.temper > 0.75 ? `\u201cWell! Afternoon to you.\u201d` : '\u201cYes?\u201d';
    const ch = () => [{ t: 'What do you do?', k: 'do' }, { t: `What is the talk in ${town}?`, k: 'talk' }, { t: 'What do you make of me?', k: 'me' }, { t: 'Anything going on round here?', k: 'on' }, { t: 'Good day.', k: 'bye' }].filter((c) => !P.asked[c.k] || c.k === 'bye');
    let line = `${P.name}, by the look of it ${P.trade}. ${known}. ${open}`;
    for (let round = 0; round < 6; round++) {
      const c = ch(), i = await G.ui.say({ name: P.name, role: `${cap(P.trade)} \u00b7 ${town}`, line, choices: c, persona: P });
      const k = c[i]?.k; if (!k || k === 'bye') break; P.asked[k] = 1;
      if (k === 'do') line = `\u201c${cap(P.trade)}. ${/out of work/.test(P.trade) ? `The Labour Exchange has my name on a card. ${E.unemp > 0.08 ? 'So have half the men on this street.' : 'Something will turn up.'}` : E.unemp > 0.09 ? 'Glad to have it, the way things are.' : P.temper > 0.5 ? 'It is honest, and it pays on Fridays.' : 'It pays. Not enough.'}\u201d`;
      if (k === 'talk') { const h = await heardOf(G, town), d = h.find((x) => x.town !== town) || h[0];
        line = d ? `\u201c${d.town === town ? 'Everyone is saying' : `They say over in ${d.town}`} that you ${d.t.replace(/^You /, '').replace(/^./, (x) => x.toLowerCase())}${d.d > 0 ? ' Good for you.' : ' Not the done thing.'}\u201d`
          : `\u201c${pk([`Bread is ${(E.bread ?? 2.6).toFixed?.(2) ?? E.bread}. That is the talk.`, `The bill. Nobody can tell me what is in it.`, `${E.unemp > 0.08 ? 'Who is laying off next.' : 'Who is hiring, for once.'}`, `The river was up again last week.`, `The new chaplain at the church. Very young.`], rng(P.name + s.day))}\u201d`; }
      if (k === 'me') { line = v >= 20 ? `\u201cYou are ${repWord(v)} here. People remember what you did.\u201d` : v <= -6 ? `\u201cHonestly? ${repWord(v).replace(/^./, (x) => x.toUpperCase())}. You will have to earn it back.\u201d` : `\u201cI do not know you well enough to say. Do something for ${town} and I will tell you.\u201d`; if (P.temper > 0.6) deed(G, town, `Stopped to talk with ${P.name} in the street.`, 0.4); }
      if (k === 'on') { const e = active; line = e && e.town === town ? `\u201c${cap(e.where)}. ${e.hint}\u201d They point the way.` : '\u201cQuiet today. Try the square at lunch, or the station when the trains come in.\u201d'; if (e && e.town === town) G.waypoint = { x: e.x, y: 0.15, z: e.z, label: e.t }; }
    }
  } finally { G.crowd?.hold(p, false); G.ui.endTalk(); }
}

// ------------------------------------------------------------------ chance encounters
const EVENTS = [
  { k: 'cart', t: 'A cart down at the crossing', hint: 'A grocer\u2019s cart has lost a wheel and the street is full of cabbages.', n: 6,
    opts: [{ t: 'Get a shoulder under it with the others', rep: 3, min: 20, out: 'Four of you lift; a boy knocks the pin home. The grocer presses an apple on you.', deed: 'Helped lift a grocer\u2019s cart off the crossing.' },
      { t: 'Direct the traffic round it', rep: 2, min: 10, out: 'You stand in the road like a constable until it is cleared. Several drivers wave.', deed: 'Directed the traffic round a broken cart.' },
      { t: 'Walk on', rep: -0.5, out: 'Someone mutters as you pass.' }] },
  { k: 'purse', t: 'Shouting: a purse snatched', hint: 'A woman is shouting that a boy has taken her purse.', n: 5,
    opts: [{ t: 'Go after the boy', rep: 5, odds: 0.55, min: 15, out: 'Two streets on you have him by the collar; the purse comes back with everything in it. He is thirteen.', fail: 'He is over a fence and gone. The woman thanks you for trying.', deed: 'Ran down a purse-snatcher in the street.' },
      { t: 'Give her the fare home and the price of a meal \u00b7 \u01920', rep: 3, cash: -10, out: 'She will not take it, then she does.', deed: 'Gave a robbed woman her fare home.' },
      { t: 'Take her to the constable', rep: 1.5, min: 20, out: 'The desk sergeant writes it all down, slowly.', deed: 'Took a robbed woman to the police.' }] },
  { k: 'faint', t: 'A man down outside a shop', hint: 'An old man has collapsed on the pavement in the heat.', n: 7,
    opts: [{ t: 'Kneel, loosen his collar, send a boy for the clinic', rep: 5, min: 25, out: 'His colour comes back before the nurse does. He wants to know your name so he can vote for you, or against you, he has not decided.', deed: 'Saw to a man who collapsed in the street until the nurse came.' },
      { t: 'Hail a car and take him to the clinic yourself', rep: 6, min: 40, cash: -4, out: 'The clinic keeps him an hour and sends him home. His daughter will hear it was you.', deed: 'Took a collapsed man to the clinic.' },
      { t: 'Leave it to the people already helping', rep: 0, out: 'There are five people already. You are a sixth face.' }] },
  { k: 'quarrel', t: 'A quarrel about to come to blows', hint: 'Two men are squaring up over a debt outside the tavern.', n: 8,
    opts: [{ t: 'Step between them', rep: 3, odds: 0.7, out: 'It takes some talking. They shake on paying half now.', fail: 'You catch an elbow meant for someone else. The crowd laughs, not unkindly.', deed: 'Stepped between two men about to fight.' },
      { t: 'Settle the debt yourself \u00b7 \u019225', rep: 2, cash: -25, out: 'Both of them are ashamed, which is the point.', deed: 'Paid off a street quarrel over a debt.' },
      { t: 'Walk on', rep: 0, out: 'Behind you, the sound of a window breaking.' }] },
  { k: 'child', t: 'A child lost at the kerb', hint: 'A small girl is crying at the corner; she has lost her mother in the market.', n: 4,
    opts: [{ t: 'Walk her round the stalls until you find her mother', rep: 6, min: 30, out: 'Ten stalls on, a woman screams with relief. Half the market saw.', deed: 'Found a lost child\u2019s mother in the market.' },
      { t: 'Take her to the church', rep: 3, min: 15, out: 'The sexton knows the family. Of course he does.', deed: 'Took a lost child to the church.' }] },
  { k: 'fire', t: 'Smoke from a back room', hint: 'Smoke is coming out of the back of a shop and the keeper is shouting for buckets.', n: 10,
    opts: [{ t: 'Join the bucket line', rep: 6, min: 30, out: 'By the time the engine comes it is out. Your coat will never be the same.', deed: 'Stood in the bucket line at a shop fire.' },
      { t: 'Run to the alarm box on the corner', rep: 4, min: 5, out: 'The engine is there in six minutes. The fire captain wants to know who pulled it.', deed: 'Raised the alarm at a shop fire.' }] },
  { k: 'placards', t: 'Placards outside', hint: 'A dozen people with placards, about the bill and the price of bread.', n: 12,
    opts: [{ t: 'Speak to them', rep: 2, appr: 0.4, odds: 0.6, min: 20, out: 'You stand on a crate and take their questions. Some of them clap.', fail: 'They shout you down. You stay until they have finished shouting, which counts for something.', deed: 'Took questions from a crowd with placards in the street.' },
      { t: 'Take a leaflet and read it', rep: 1, out: 'It is better argued than the bill.' },
      { t: 'Cross the street', rep: -1, out: '\u201cThere goes one of them.\u201d' }] },
  { k: 'jobless', t: 'A man with a sign: WILL WORK', hint: 'A man with a sign round his neck: WILL WORK, ANY TRADE.', n: 3,
    opts: [{ t: 'Walk him to the Labour Exchange and see he is put on the board', rep: 4, min: 25, out: 'The clerk finds him a week\u2019s work on the wharf. It is a start.', deed: 'Walked a jobless man to the Labour Exchange.' },
      { t: 'Give him something \u00b7 \u01925', rep: 1.5, cash: -5, out: '\u201cI did not ask for that.\u201d He keeps it.' }] },
  { k: 'busker', t: 'A fiddler on the corner', hint: 'A fiddler on the corner, and a ring of people listening.', n: 9,
    opts: [{ t: 'Stand and listen a while \u00b7 drop \u01921 in the case', rep: 1, cash: -1, min: 10, out: 'A reel, then something slow from the old country. For a few minutes nobody is anyone.', deed: 'Stopped to hear the fiddler on the corner.' },
      { t: 'Walk on', rep: 0, out: 'The tune follows you down the block.' }] },
];
let active = null;
function endEvent(G) { if (!active) return; G.crowd?.disperse(active.g); G.director.spots = G.director.spots.filter((x) => x !== active.sp); if (G.waypoint?.label === active.t) G.waypoint = null; active = null; }
export async function eventScene(G, sp) {
  const e = active; if (!e || e.sp !== sp) return; const s = S(G), E = e.E;
  const opts = E.opts.map((o) => ({ ...o, t: o.t.replace('\u01920', `\u0192${Math.abs(o.cash || 0)}`) }));
  const i = await G.ui.say({ name: E.t, role: `${e.town} \u00b7 ${e.where}`, line: `${E.hint} ${G.isHead ? 'Someone sees who you are and the crowd parts.' : rep(G, e.town) >= 20 ? '\u201cHere is one who will help.\u201d' : 'Nobody expects anything of you.'}`, choices: opts });
  const o = opts[i]; if (!o) return G.ui.endTalk();
  if (o.cash && (s.cash || 0) < -o.cash) { G.ui.endTalk(); G.ui.toast('Your purse is short.'); return; }
  const ok = o.odds == null || Math.random() < o.odds;
  if (o.cash) s.cash += o.cash; if (o.min) G.clock.minute += o.min;
  if (ok && o.appr) G.career.nudge('approval', o.appr, 0, 100);
  if (o.deed && ok) deed(G, e.town, o.deed, o.rep); else if (o.rep) { (s.rep ||= {})[e.town] = clamp((s.rep[e.town] || 0) + (ok ? o.rep : o.rep * 0.4), -100, 100); }
  endEvent(G);
  await G.ui.say({ name: E.t, role: e.town, line: ok ? o.out : o.fail, choices: [{ t: 'Go on' }] });
  G.ui.endTalk(); bus.emit('talk', { event: E.k });
}
function spawn(G, town) {
  endEvent(G);
  const A = G.crowd?.areas.find((a) => a.name === (town === 'Esopus' ? 'esopus' : town)); if (!A) return;
  const pos = G.player.body.pos, s = S(G), seen = (s.evSeen ||= {});
  for (let tries = 0; tries < 30; tries++) {
    const l = A.lanes[Math.floor(Math.random() * A.lanes.length)], u = Math.random(), x = l.x0 + (l.x1 - l.x0) * u, z = l.z0 + (l.z1 - l.z0) * u, d = Math.hypot(x - pos.x, z - pos.z);
    if (d < 25 || d > 80) continue;
    const pool = EVENTS.filter((ev) => (seen[ev.k] || -9) < s.day - 1), E = pool[Math.floor(Math.random() * pool.length)]; if (!E) return; seen[E.k] = s.day;
    const g = G.crowd.gather(x, z, E.n), sp = { kind: 'event', x, y: pos.y + 1, z, r: 6, label: E.t, room: G.room?.key };
    const street = d < 45 ? 'just up the street' : 'a block or so off';
    active = { E, g, sp, x, z, town, t: E.t, hint: E.hint, where: street, until: G.clock.minute + 40 };
    G.director.spots.push(sp);
    G.ui.toast(`${E.t}, ${street}.`, 5000); if (!G.waypoint) G.waypoint = { x, y: 0.15, z, label: E.t };
    return;
  }
}
export function startStreetLife(G) {
  let last = 0;
  setInterval(() => {
    try {
      const town = townHere(G); if (!G.crowd?.ready) return;
      if (active && (active.town !== town || G.clock.minute > active.until)) endEvent(G);
      if (!town || active || G.ui.layers?.size) return;
      const h = ((G.clock.minute % 1440) + 1440) % 1440 / 60; if (h < 7 || h > 22) return;
      if (G.clock.minute - last < 50) return;
      if (Math.random() < 0.35) { last = G.clock.minute; spawn(G, town); }
    } catch (e) { console.warn('streetlife', e); }
  }, 6000);
  // gossip in the morning feed: what the towns are saying about you
  bus.on('newday', () => setTimeout(async () => {
    const s = S(G), d = (s.deeds || []).find((x) => s.day - x.day <= 2 && x.d >= 2); if (!d || !G.minds) return;
    const ppl = (G.seed.people || []).filter((p) => p.state === s.you?.state); const p = ppl[Math.floor(Math.random() * ppl.length)];
    try { G.minds.post(p || null, `Heard from ${d.town}: ${d.t.replace(/\.$/, '')}. Whatever you think of the politics, that was decent.`, 'human'); } catch (e) { }
  }, 7000));
}
export const _debug = { get active() { return active; }, spawn, endEvent };
