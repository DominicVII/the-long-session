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

// ------------------------------------------------------------------ truly random procedural street encounters
// Never hijacks G.waypoint (so notifications & top-center HUD are never blocked) and composes fresh,
// unscripted encounters from live world state, random named citizens, random stakes, and chaotic outcomes.
const ACTORS_A = ['a baker', 'a dockworker', 'a cadet on liberty', 'a street musician', 'a cab driver', 'a shopkeeper', 'a retired colonel', 'a newspaper boy', 'a young student', 'a horse trader', 'a travelling merchant', 'a factory foreman', 'a local artist', 'a league fan in team colours', 'a telegraph clerk', 'a stray hound and its owner'];
const SPOTS_W = ['by the lamp-post', 'near the corner awning', 'outside the corner shop', 'beside the kerb', 'by the fountain steps', 'across the crossing', 'under the arcade'];
const SUBJECTS = [
  { kind: 'windfall', verb: 'dropped a ledger and a satchel of bills in the wind', stakes: () => 5 + Math.floor(Math.random() * 45) },
  { kind: 'debate', verb: 'started a loud, spontaneous argument over the day’s news and prices', stakes: () => 0 },
  { kind: 'motor', verb: 'has a sputtering motorcar stuck halfway across the lane', stakes: () => 0 },
  { kind: 'wager', verb: 'is taking wild on-the-spot street bets on tonight’s games', stakes: () => 10 + Math.floor(Math.random() * 40) },
  { kind: 'auction', verb: 'is holding an impromptu kerbside auction of oddities and heirlooms', stakes: () => 8 + Math.floor(Math.random() * 32) },
  { kind: 'commotion', verb: 'is chasing a runaway crate rolling straight down the slope', stakes: () => 0 },
  { kind: 'celebration', verb: 'just heard unexpected good news and is buying a round for strangers', stakes: () => 0 },
  { kind: 'heckler', verb: 'is calling out politicians and passing notables from an upturned barrel', stakes: () => 0 },
  { kind: 'discovery', verb: 'turned up an old brass Republic medallion wedged between the paving stones', stakes: () => 15 + Math.floor(Math.random() * 35) },
  { kind: 'injury', verb: 'twisted an ankle stepping off the kerb and dropped a stack of parcels', stakes: () => 0 },
  { kind: 'performer', verb: 'struck up an unplanned street tune that drew half the block', stakes: () => 1 + Math.floor(Math.random() * 5) },
  { kind: 'rumour', verb: 'is whispering a hot tip about the markets and the evening vote', stakes: () => 0 },
];

function generateRandomEvent(G, town) {
  const s = S(G), r = () => Math.random();
  const fem = r() < 0.5;
  const whoName = `${pk(fem ? FIRST_F : FIRST_M, r)} ${pk(LAST, r)}`;
  const role = pk(ACTORS_A, r);
  const where = pk(SPOTS_W, r);
  const subj = pk(SUBJECTS, r);
  const amt = subj.stakes();
  const crowdN = 2 + Math.floor(r() * 8);
  const bread = Number(s.eco?.bread ?? 2.4).toFixed(2);
  const title = `${cap(role)} ${where}`;
  const hint = `${whoName} (${role}) ${subj.verb}. (Bread is ƒ${bread} today; ${crowdN} people have stopped to watch.)`;
  const wildOdds = 0.25 + r() * 0.65;
  const repSwing = +(1 + r() * 4).toFixed(1);
  const opts = [
    {
      t: amt > 0 ? `Step in and take a chance (ƒ${amt})` : 'Jump straight into the middle of it',
      cash: amt > 0 && (subj.kind === 'wager' || subj.kind === 'auction' || subj.kind === 'performer') ? -amt : 0,
      winCash: subj.kind === 'wager' ? amt * (2 + Math.floor(r() * 2)) : subj.kind === 'windfall' ? Math.floor(amt * 0.4) : 0,
      odds: wildOdds,
      rep: repSwing,
      min: 5 + Math.floor(r() * 20),
      out: subj.kind === 'wager'
        ? `The street bet breaks your way — ${whoName} laughs and counts out ƒ${amt * 2} into your palm.`
        : subj.kind === 'discovery'
        ? `You inspect the medallion with ${whoName}; a passing collector offers to log it in the town chronicle.`
        : `${whoName} grins as the whole corner breaks into cheers. Word spreads fast down the block.`,
      fail: `It goes sideways in the best possible street fashion — ${whoName} shrugs, the crowd roars with laughter, and everyone scatters.`,
      deed: `Stepped into an unplanned commotion with ${whoName} in ${town}.`,
    },
    {
      t: 'Talk it through calmly with ' + whoName.split(' ')[0],
      odds: 0.55 + r() * 0.35,
      rep: +(0.8 + r() * 2.2).toFixed(1),
      min: 5 + Math.floor(r() * 10),
      out: `${whoName} listens, nods, and shakes your hand before the crowd drifts back to its business.`,
      fail: `${whoName} talks right over you, and someone in the back cracks a joke at your expense.`,
      deed: `Spoke with ${whoName} during a street happening in ${town}.`,
    },
    {
      t: 'Leave them to it',
      rep: 0,
      out: 'You carry on down the street while the chatter fades behind you.',
    },
  ];
  return { k: 'rand:' + subj.kind + ':' + Math.floor(r() * 1e6), t: title, hint, n: crowdN, opts };
}

let active = null;
function endEvent(G) {
  if (!active) return;
  G.crowd?.disperse(active.g);
  G.director.spots = G.director.spots.filter((x) => x !== active.sp);
  active = null;
}
export async function eventScene(G, sp) {
  const e = active; if (!e || e.sp !== sp) return; const s = S(G), E = e.E;
  const opts = E.opts;
  const i = await G.ui.say({ name: E.t, role: `${e.town} · ${e.where}`, line: E.hint, choices: opts });
  const o = opts[i]; if (!o) return G.ui.endTalk();
  if (o.cash && (s.cash || 0) < -o.cash) { G.ui.endTalk(); G.ui.toast('Your purse is short.'); return; }
  const ok = o.odds == null || Math.random() < o.odds;
  if (o.cash) s.cash += o.cash;
  if (ok && o.winCash) s.cash += o.winCash;
  if (o.min) G.clock.minute += o.min;
  if (ok && o.appr) G.career.nudge('approval', o.appr, 0, 100);
  if (o.deed && ok) deed(G, e.town, o.deed, o.rep); else if (o.rep) { (s.rep ||= {})[e.town] = clamp((s.rep[e.town] || 0) + (ok ? o.rep : o.rep * 0.35), -100, 100); }
  endEvent(G);
  await G.ui.say({ name: E.t, role: e.town, line: ok ? o.out : o.fail, choices: [{ t: 'Go on' }] });
  G.ui.endTalk(); bus.emit('talk', { event: E.k });
}
function spawn(G, town) {
  endEvent(G);
  const A = G.crowd?.areas.find((a) => a.name === (town === 'Esopus' ? 'esopus' : town)); if (!A) return;
  const pos = G.player.body.pos;
  for (let tries = 0; tries < 30; tries++) {
    const l = A.lanes[Math.floor(Math.random() * A.lanes.length)], u = Math.random(), x = l.x0 + (l.x1 - l.x0) * u, z = l.z0 + (l.z1 - l.z0) * u, d = Math.hypot(x - pos.x, z - pos.z);
    if (d < 22 || d > 85) continue;
    const E = generateRandomEvent(G, town);
    const g = G.crowd.gather(x, z, E.n), sp = { kind: 'event', x, y: pos.y + 1, z, r: 6, label: E.t, room: G.room?.key };
    const street = d < 45 ? 'just up the street' : 'a block or so off';
    active = { E, g, sp, x, z, town, t: E.t, hint: E.hint, where: street, until: G.clock.minute + 20 + Math.floor(Math.random() * 25) };
    G.director.spots.push(sp);
    // Quiet non-blocking brief toast (3.2s) and NEVER hijack G.waypoint so notifications stay completely clear
    G.ui.toast(`${E.t}, ${street}.`, '', 3200);
    return;
  }
}
export function startStreetLife(G) {
  let last = 0, nextGap = 35 + Math.floor(Math.random() * 55);
  setInterval(() => {
    try {
      const town = townHere(G); if (!G.crowd?.ready) return;
      if (active && (active.town !== town || G.clock.minute > active.until)) endEvent(G);
      if (!town || active || G.ui.layers?.size) return;
      const h = ((G.clock.minute % 1440) + 1440) % 1440 / 60; if (h < 7 || h > 22) return;
      if (G.clock.minute - last < nextGap) return;
      if (Math.random() < 0.35) { last = G.clock.minute; nextGap = 35 + Math.floor(Math.random() * 70); spawn(G, town); }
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
