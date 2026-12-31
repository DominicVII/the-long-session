// Street life: what happens between the places you mean to go.
//  - Anyone on the pavement can be stopped and talked to. Each has a name, a trade, a temper, and the talk of the town.
//  - Things happen in the street (a cart down at the crossing, a purse snatched, a man collapsed, a fire in a back
//    room, a lost child, a crowd with placards). People gather round. What you do about it is remembered.
//  - Each town keeps its own opinion of you. Shopkeepers charge by it; strangers greet you by it.
//  - What you do travels: the town where it happened knows at once, the rest hear of it a day or more later,
//    by how far off they are, and they say so.
import * as THREE from 'three';
import { bus, clamp, rng, sleep } from '../util.js';
import { buildCharacter, randomLook } from '../actors/rig.js';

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
  const r = rng('pp:' + (p.pid ||= Math.floor(rng('sl:' + (G?.career?.s?.day || 1))() * 1e9))), fem = p.look % 2 === 1;
  p.persona = { name: `${pk(fem ? FIRST_F : FIRST_M, r)} ${pk(LAST, r)}`, trade: pk(TRADES, r), fem, temper: r(), asked: {} };
  return p.persona;
}
export async function passerScene(G, sp) {
  // JAP-89: the walker is a real citizen of the register; talk to that person, about their own life
  if (G.pop?.citizenTalk || true) { try { const PG = G.pop || await import('./population_growth.js'); if (PG.citizenTalk && G.population) return await PG.citizenTalk(G, sp, { townHere, rep, repWord, heardOf }); } catch (e) { console.warn('citizen talk', e); } }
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
  { kind: 'windfall', verb: 'dropped a ledger and a satchel of bills in the wind', stakes: () => 5 + Math.floor(rng('sl:' + (G?.career?.s?.day || 1))() * 45) },
  { kind: 'debate', verb: 'started a loud, spontaneous argument over the day’s news and prices', stakes: () => 0 },
  { kind: 'motor', verb: 'has a sputtering motorcar stuck halfway across the lane', stakes: () => 0 },
  { kind: 'wager', verb: 'is taking wild on-the-spot street bets on tonight’s games', stakes: () => 10 + Math.floor(rng('sl:' + (G?.career?.s?.day || 1))() * 40) },
  { kind: 'auction', verb: 'is holding an impromptu kerbside auction of oddities and heirlooms', stakes: () => 8 + Math.floor(rng('sl:' + (G?.career?.s?.day || 1))() * 32) },
  { kind: 'commotion', verb: 'is chasing a runaway crate rolling straight down the slope', stakes: () => 0 },
  { kind: 'celebration', verb: 'just heard unexpected good news and is buying a round for strangers', stakes: () => 0 },
  { kind: 'heckler', verb: 'is calling out politicians and passing notables from an upturned barrel', stakes: () => 0 },
  { kind: 'discovery', verb: 'turned up an old brass Republic medallion wedged between the paving stones', stakes: () => 15 + Math.floor(rng('sl:' + (G?.career?.s?.day || 1))() * 35) },
  { kind: 'injury', verb: 'twisted an ankle stepping off the kerb and dropped a stack of parcels', stakes: () => 0 },
  { kind: 'performer', verb: 'struck up an unplanned street tune that drew half the block', stakes: () => 1 + Math.floor(rng('sl:' + (G?.career?.s?.day || 1))() * 5) },
  { kind: 'rumour', verb: 'is whispering a hot tip about the markets and the evening vote', stakes: () => 0 },
];

function generateRandomEvent(G, town) {
  const s = S(G), r = rng('street:' + (s.day || 1) + ':' + town + ':' + (s.events?.length || 0));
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
  const econOut = s.eco?.sec?.town?.out ?? 1.0, appr = (s.approval ?? 50) / 100, moodF = ((s.mood ?? 0) + 100) / 200;
  const wildOdds = Math.max(0.18, Math.min(0.88, 0.32 + econOut * 0.16 + appr * 0.22 + moodF * 0.12 + (r() - 0.5) * 0.14));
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
      odds: Math.max(0.35, Math.min(0.92, 0.48 + appr * 0.26 + moodF * 0.14 + (r() - 0.5) * 0.1)),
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
  const ok = o.odds == null || rng('sl:' + (G?.career?.s?.day || 1))() < o.odds;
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
    const l = A.lanes[Math.floor(rng('sl:' + (G?.career?.s?.day || 1))() * A.lanes.length)], u = rng('sl:' + (G?.career?.s?.day || 1))(), x = l.x0 + (l.x1 - l.x0) * u, z = l.z0 + (l.z1 - l.z0) * u, d = Math.hypot(x - pos.x, z - pos.z);
    if (d < 22 || d > 85) continue;
    const E = generateRandomEvent(G, town);
    const g = G.crowd.gather(x, z, E.n), sp = { kind: 'event', x, y: pos.y + 1, z, r: 6, label: E.t, room: G.room?.key };
    const street = d < 45 ? 'just up the street' : 'a block or so off';
    active = { E, g, sp, x, z, town, t: E.t, hint: E.hint, where: street, until: G.clock.minute + 20 + Math.floor(rng('sl:' + (G?.career?.s?.day || 1))() * 25) };
    G.director.spots.push(sp);
    // Quiet non-blocking brief toast (3.2s) and NEVER hijack G.waypoint so notifications stay completely clear
    G.ui.toast(`${E.t}, ${street}.`, '', 3200);
    return;
  }
}

// ------------------------------------------------------------------ Uniformed Republic Police Officers on the beat
// JAP-89: each officer on the beat is a real citizen of the register (G.seed.npcs), in uniform on duty
function policeCitizen(G, bt, idx) {
  try {
    G.pop?.ensure?.();
    const N = G.seed?.npcs || []; if (!N.length) return null;
    const nm = bt.name.replace(/^(Ofc\.|Sgt\.)\s*[A-Z]\.\s*/, '');
    let c = N.find((x) => x && x.policeBeat === idx) || N.find((x) => x && typeof x.name === 'string' && x.name.endsWith(' ' + nm) && !x.policeBeat && (bt.fem ? x.fem === 1 : x.fem === 0));
    if (!c) {
      const pool = N.filter((x) => x && x.stage !== 'child' && !x.policeBeat && !x.dead && (bt.fem ? x.fem === 1 : x.fem === 0) && x.name !== G.seed.you?.name);
      c = pool[(idx * 37 + 11) % Math.max(1, pool.length)];
    }
    if (!c) return null;
    c.policeBeat = idx; c.job = { trade: bt.name.startsWith('Sgt') ? 'police sergeant' : 'police officer', employer: 'the Republic Police', wage: 52, start: 7, end: 19 };
    c.role = c.job.trade;
    return c;
  } catch (e) { console.warn('police citizen', e); return null; }
}
function startPolicePatrols(G) {
  if (!G?.scene || G._policeBeatStarted || typeof document === 'undefined') return;
  G._policeBeatStarted = true;
  const grp = new THREE.Group(); grp.name = 'republic-police-patrols'; G.scene.add(grp);
  const badgeMat = new THREE.MeshStandardMaterial({ color: 0xe6c14a, roughness: 0.25, metalness: 0.85 });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.5 });
  const beats = [
    { name: 'Ofc. H. Van Pelt',   x0: 0,   z0: -18, x1: 0,   z1: 28,  speed: 1.35, fem: false }, // Main Street North-South
    { name: 'Ofc. M. De Vries',   x0: -26, z0: 6,   x1: 28,  z1: 6,   speed: 1.25, fem: true  }, // Capitol Plaza Crosswalk
    { name: 'Sgt. R. Schuyler',   x0: -16, z0: -32, x1: 18,  z1: -32, speed: 1.15, fem: false }, // Capitol Steps Beat
    { name: 'Ofc. C. Kip',        x0: 54,  z0: -14, x1: 54,  z1: 32,  speed: 1.30, fem: false }, // Commercial Row
    { name: 'Ofc. E. Hasbrouck',  x0: -52, z0: -20, x1: -52, z1: 26,  speed: 1.28, fem: true  }, // West Avenue / Waterfront
    { name: 'Ofc. T. Bogardus',   x0: 604, z0: 14,  x1: 604, z1: 48,  speed: 1.32, fem: false }, // Kings Bend Stadium Gate
    { name: 'Ofc. W. Ten Broeck', x0: 668, z0: 12,  x1: 668, z1: 48,  speed: 1.22, fem: false }, // Stadium East Plaza
    { name: 'Sgt. L. Wynkoop',    x0: -14, z0: 46,  x1: 32,  z1: 46,  speed: 1.18, fem: true  }, // South Promenade
  ];
  const officers = beats.map((bt, idx) => {
    const cit = policeCitizen(G, bt, idx);
    const look = cit && Array.isArray(cit.look) ? cit.look.slice() : randomLook('police:' + bt.name + ':' + idx, { fem: bt.fem });
    look[1] = 0x132038; // crisp dark navy police tunic
    look[2] = 0x1b3054; // police shirt
    look[11] = 1;
    look[20] = 0x0f182a; // dark navy patrol trousers
    look[22] = 1;        // peaked police cap
    look[24] = 0x132038; // navy cap crown
    look[23] = 0xd4af37; // gold cap band
    look[29] = 0;
    const rig = buildCharacter(look, { detail: 0 });
    if (rig.bones?.chest) {
      const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 6), badgeMat);
      badge.rotation.x = Math.PI / 2; badge.position.set(0.068, 0.08, 0.145);
      const belt = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.038, 0.22), beltMat);
      belt.position.set(0, -0.18, 0);
      rig.bones.chest.add(badge, belt);
    }
    rig.mesh.position.set(bt.x0, 0.02, bt.z0);
    grp.add(rig.mesh);
    return { bt, rig, phase: idx * 1.15, citizen: cit };
  });
  let lastT = performance.now() / 1000;
  const tick = () => {
    const now = performance.now() / 1000;
    const dt = Math.min(0.1, now - lastT); lastT = now;
    const inDistrict = !G.room?.key || G.room.key === 'district';
    grp.visible = inDistrict;
    if (inDistrict) {
      for (const o of officers) {
        const { bt, rig } = o;
        const len = Math.max(1, Math.hypot(bt.x1 - bt.x0, bt.z1 - bt.z0));
        const cyc = ((now * bt.speed / len) + o.phase) % 2;
        const u = cyc <= 1 ? cyc : 2 - cyc;
        const dir = cyc <= 1 ? 1 : -1;
        const x = bt.x0 + (bt.x1 - bt.x0) * u;
        const z = bt.z0 + (bt.z1 - bt.z0) * u;
        const y = typeof G.city?.surf === 'function' ? G.city.surf(x, z) : 0.02;
        rig.mesh.position.set(x, y, z);
        rig.mesh.rotation.y = Math.atan2((bt.x1 - bt.x0) * dir, (bt.z1 - bt.z0) * dir);
        const a = Math.sin(now * 5.8 + o.phase) * 0.42;
        const b = rig.bones || {};
        if (b.thighL) b.thighL.rotation.x = a;
        if (b.thighR) b.thighR.rotation.x = -a;
        if (b.shinL) b.shinL.rotation.x = Math.max(0, -a * 0.6);
        if (b.shinR) b.shinR.rotation.x = Math.max(0, a * 0.6);
        if (b.upperArmL) b.upperArmL.rotation.x = -a * 0.55;
        if (b.upperArmR) b.upperArmR.rotation.x = a * 0.55;
      }
    }
    requestAnimationFrame(tick);
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(tick);
}

export function startStreetLife(G) {
  import('./population_growth.js').then((m) => { try { m.ensureRegister(G); } catch (e) { console.warn('population', e); } try { startPolicePatrols(G); } catch (e) { console.warn('police patrols', e); } }).catch(() => { try { startPolicePatrols(G); } catch (e) { console.warn('police patrols', e); } });
  let last = 0, nextGap = 35 + Math.floor(rng('sl:' + (G?.career?.s?.day || 1))() * 55);
  setInterval(() => {
    try {
      const town = townHere(G); if (!G.crowd?.ready) return;
      if (active && (active.town !== town || G.clock.minute > active.until)) endEvent(G);
      if (!town || active || G.ui.layers?.size) return;
      const h = ((G.clock.minute % 1440) + 1440) % 1440 / 60; if (h < 7 || h > 22) return;
      if (G.clock.minute - last < nextGap) return;
      if (rng('sl:' + (G?.career?.s?.day || 1))() < 0.35) { last = G.clock.minute; nextGap = 35 + Math.floor(rng('sl:' + (G?.career?.s?.day || 1))() * 70); spawn(G, town); }
    } catch (e) { console.warn('streetlife', e); }
  }, 6000);
  // gossip in the morning feed: what the towns are saying about you
  bus.on('newday', () => setTimeout(async () => {
    const s = S(G), d = (s.deeds || []).find((x) => s.day - x.day <= 2 && x.d >= 2); if (!d || !G.minds) return;
    const ppl = (G.seed.people || []).filter((p) => p.state === s.you?.state); const p = ppl[Math.floor(rng('sl:' + (G?.career?.s?.day || 1))() * ppl.length)];
    try { G.minds.post(p || null, `Heard from ${d.town}: ${d.t.replace(/\.$/, '')}. Whatever you think of the politics, that was decent.`, 'human'); } catch (e) { }
  }, 7000));
}
export const _debug = { get active() { return active; }, spawn, endEvent };

// ---- Organic free-will citizen flow: townspeople naturally drift toward the liveliest, easiest-to-reach destinations (matches, waterfront, square, shops, plaza) on their own free will
let _fwLast = 0;
export function tickFreeWillFlow(G) {
  const now = performance.now();
  if (now - _fwLast < 6500) return;
  _fwLast = now;
  const list = G.cast?.list; if (!list?.length) return;
  const mins = ((G.clock?.minute || 600) % 1440 + 1440) % 1440;
  const evening = mins >= 17 * 60 + 30 && mins <= 22 * 60 + 30;
  const matchLive = !!(G.ground?.gm && !G.ground.gm.done);
  const hubs = [];
  if (G.city?.stadium?.gate) hubs.push({ x: G.city.stadium.gate.x, z: G.city.stadium.gate.z, w: matchLive ? 4.2 : evening ? 2.2 : 0.7 });
  if (G.city?.wharf) hubs.push({ x: G.city.wharf.x + 12, z: G.city.wharf.z, w: evening ? 1.8 : 1.4 });
  for (const k of ['square', 'agency:federal', 'agency:county', 'station:esopus']) {
    const p = G.city?.agencies?.[k];
    if (p) hubs.push({ x: p.x, z: p.z, w: evening ? 1.1 : 1.8 });
  }
  hubs.push({ x: 78, z: 0, w: evening ? 0.9 : 1.6 }); // Capitol East Plaza
  if (!hubs.length) return;
  for (const n of list) {
    if (!n || n.seat || n.talking || n.watching || n.role === 'Guard' || n._fwLock > now) continue;
    if (rng('sl:' + (G?.career?.s?.day || 1))() > 0.14) continue;
    // Choose easiest high-gravity hub (water-flow weighting: attraction / distance)
    let best = null, bestScore = -1;
    for (const h of hubs) {
      const dist = Math.hypot((h.x - (n.x || 0)), (h.z - (n.z || 0))) + 18;
      const sc = (h.w * (0.65 + rng('sl:' + (G?.career?.s?.day || 1))() * 0.7)) / Math.pow(dist, 0.55);
      if (sc > bestScore) { bestScore = sc; best = h; }
    }
    if (best) {
      n.goal = { x: best.x + (rng('sl:' + (G?.career?.s?.day || 1))() - 0.5) * 14, z: best.z + (rng('sl:' + (G?.career?.s?.day || 1))() - 0.5) * 14 };
      n._fwLock = now + 22000 + rng('sl:' + (G?.career?.s?.day || 1))() * 25000;
    }
  }
}
