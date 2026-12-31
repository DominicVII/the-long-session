// Rallies at the Kings Bend Ground. In the weeks before an election the candidates (yours and everyone else's) hold
// evening rallies there: a stand, a crowd that turns up or does not, and a speech that runs while you watch from the
// terraces or walk away. Your own rally is yours to give: you pick what to talk about, and the crowd decides how
// it went. The Ground also shows the Kings' matches when they play at home.
import { rng, bus, clamp, dateOf, lastName } from '../util.js';

const AT = 18 * 60 + 30, LEN = 75;
const RAL = (G) => (G.career.s.rallies ||= []);
const ground = (G) => G.city?.stadium || null;
const inSeason = (G) => { const s = G.career.s, L = (s.election?.day ?? 1e9) - s.day; return L >= 1 && L <= 45; };
export const tonight = (G) => RAL(G).find((r) => r.d === G.career.s.day && !r.done);

// who speaks: the chair's contenders and the home state's governor race first, then the Senate, then the House
async function speakers(G) {
  const CA = await import('./careers.js'), F = await import('./folk.js'), s = G.career.s, E = s.election?.congress, home = 'Nieuw Oranje', used = new Set([G.seed.you?.name]), out = [];
  const parties = Object.keys(G.seed.parties || {}).filter((x) => x !== 'IND');
  const race = (key, title, st) => {
    if (!CA.isUp(G, key)) return; const h = CA.holderOf(G, key), pp = h ? (G.seed.people || []).find((x) => x.name === h.n)?.party || F.leanOf(G, h.n) : null;
    if (h && h.n !== G.seed.you?.name) { used.add(h.n); out.push({ name: h.n, party: pp, race: title, inc: true }); }
    const c = F.pickFor(G, E, key, st, parties.find((x) => x !== pp) || parties[0], used, h ? 1 : 0); out.push({ name: c.name, party: c.party, race: title, trade: c.trade });
  };
  try { race('pres', 'the chair', null); race('gov:' + home, 'governor of ' + home, home); } catch (e) { }
  return out;
}

async function plan(G) {
  const s = G.career.s, D = dateOf(s.day); if (!inSeason(G) || D.weekday === 'Sunday' || RAL(G).some((r) => r.d === s.day)) return;
  const r = rng('rally:' + s.day); if (r() > 0.6) return;
  const sp = await speakers(G); if (!sp.length) return;
  const who = sp[(s.day + Math.floor(r() * 3)) % sp.length];
  RAL(G).push({ d: s.day, at: AT, end: AT + LEN, who, where: 'ground' });
  const t = `${who.name} holds a rally at the Kings Bend Ground tonight at half past six${who.race ? ', for ' + who.race : ''}.`; G.career.wire?.(t, 'The Esopus Courier');
}
// your own: tonight if it is early enough, otherwise tomorrow evening
export function bookYours(G) {
  const s = G.career.s, m = ((G.clock.minute % 1440) + 1440) % 1440, d = m < 17 * 60 ? s.day : s.day + 1;
  const mine = RAL(G).find((r) => r.d === d); if (mine?.you) return 'You already have the Ground booked.';
  if (mine) RAL(G).splice(RAL(G).indexOf(mine), 1);
  RAL(G).push({ d, at: AT, end: AT + LEN, you: true, who: { name: G.seed.you?.name, party: G.seed.you?.party, race: s.running ? 'your race' : '' }, where: 'ground' });
  G.career.wire?.(`${G.seed.you?.name} has booked the Kings Bend Ground for a rally ${d === s.day ? 'tonight' : 'tomorrow evening'} at half past six.`, 'The Esopus Courier');
  return `The Ground is yours ${d === s.day ? 'tonight' : 'tomorrow'} at half past six. Be at the stand on time; the crowd will not wait long.`;
}

// what a candidate says: their party, the bread, the river, the bill before the House
function speech(G, w) {
  const s = G.career.s, P = G.seed.parties?.[w.party]?.name || 'my party', bread = Number(s.bread || 2.6).toFixed(2), r = rng('sp:' + w.name + s.day), bill = s.bill?.title;
  const L = [
    `Good evening, Esopus! I am ${w.name}, and I am standing for ${w.race || 'office'}.`,
    `Bread is ${bread} this week. I do not need to tell you that. You tell me, every day, at every door.`,
    r() < 0.5 ? 'The river came up to the second step on Main Street. It will come again. The road and the levee are not a favour; they are the job.' : 'The wharves want work, not speeches. I will be brief, then, and then I will be at the wharf at seven tomorrow.',
    bill ? `The House has the ${bill} before it. ${r() < 0.5 ? 'I would have voted for it, and I will tell you why.' : 'I would not have voted for it, and I will tell you why.'}` : 'The House has argued all season about who gets the credit. I would rather argue about who gets the work.',
    `${P} did not send me here to be polite to the sitting government. ${w.inc ? 'I have held this office and I will hold it better.' : 'I have not held this office, and that is the point.'}`,
    'Thank you. Go home safe, and vote.',
  ];
  return L;
}

const live = new Map();   // rally -> { npc, crowd, extras, i, t }
export const rallyOn = () => live.size > 0;   // the pitch is the rally's tonight (the Ground's League match keeps to the screen)
function start(G, R) {
  const S = ground(G), cast = G.cast; if (!S || !cast) return;
  const pod = { x: S.cx + 7.2, y: 0.24, z: S.cz, yaw: -Math.PI / 2 };
  const pool = cast.list.filter((n) => n.wset === 'esopus' && n.state !== 'gone' && n.p).slice(0, 18), r = rng('crowd:' + R.d);
  const turnout = R.you ? clamp(0.35 + (G.career.s.approval - 40) / 80, 0.2, 1) : 0.6 + r() * 0.3, come = pool.filter(() => r() < turnout);
  const L = { crowd: [], extras: [], i: 0, t: 0, npc: null };
  come.forEach((n, i) => { const a = (i / Math.max(1, come.length)) * Math.PI * 0.9 - Math.PI * 0.45, d = 5 + (i % 3) * 1.3; const g = { type: 'spot', key: 'rally:' + i, x: pod.x - Math.cos(a) * d, y: 0.24, z: pod.z + Math.sin(a) * d * 1.4, yaw: Math.PI / 2 }; cast.summon(n, g); if (Math.hypot(n.pos.x - g.x, n.pos.z - g.z) > 60) n.placeAt(g); L.crowd.push(n); });
  for (let i = 0; i < Math.round(8 * turnout); i++) { const g = { type: 'spot', key: 'rallyx:' + i, x: pod.x - 9 - (i % 4) * 1.1, y: 0.24, z: pod.z - 4 + Math.floor(i / 4) * 1.6 + (i % 2) * 0.5, yaw: Math.PI / 2 }; try { const n = cast.spawn({ id: 'rallyx:' + R.d + ':' + i, name: 'a supporter', role: 'town', seed: 7700 + i + R.d, x: g.x, y: g.y, z: g.z }); cast.summon(n, g); n.placeAt(g); L.extras.push(n); } catch (e) { } }
  if (!R.you) { try { const p = (G.seed.people || []).find((x) => x.name === R.who.name); const n = cast.spawn({ id: 'rally:speaker:' + R.d, name: R.who.name, title: `Candidate for ${R.who.race || 'office'}`, role: 'member', seed: 5100 + R.d, look: p?.look || null, p: p || undefined, party: R.who.party, x: pod.x, y: pod.y, z: pod.z }); const g = { type: 'spot', key: 'rally:stand', ...pod }; cast.summon(n, g); n.placeAt(g); L.npc = n; } catch (e) { } }
  L.count = L.crowd.length + L.extras.length; L.lines = R.you ? [] : speech(G, R.who); live.set(R, L);
  const near = G.player?.body?.pos && Math.hypot(G.player.body.pos.x - S.cx, G.player.body.pos.z - S.cz) < 120;
  G.ui?.toast?.(R.you ? `Your rally at the Kings Bend Ground is starting. ${L.count} people have come. Go to the stand.` : `${R.who.name}'s rally has begun at the Kings Bend Ground.${near ? '' : ' Mark the way from the phone, or let it go.'}`, '', 5000);
  if (R.you) G.waypoint = { x: pod.x - 1.2, y: 0.3, z: pod.z, label: 'Your rally: the stand' };
}
function finish(G, R) {
  const L = live.get(R); R.done = true; if (!L) return;
  for (const n of L.crowd) G.cast.summon(n, null); for (const n of L.extras) G.cast.remove(n); if (L.npc) G.cast.remove(L.npc);
  if (!R.you) G.career.log(`${R.who.name} held a rally at the Kings Bend Ground; about ${L.count * 40} came.`, 'town');
  else if (!R.spoke) { G.career.nudge('approval', -0.6, 0, 100); G.career.log('You booked the Ground for a rally and did not come. The crowd went home.', 'campaign'); G.career.wire?.(`The crowd at the Kings Bend Ground waited for ${G.seed.you?.name}, who did not come.`, 'The Esopus Courier'); }
  live.delete(R);
}

// your speech: what you talk about, and whether you keep it to what you mean
async function yourSpeech(G, R) {
  R.spoke = true; const C = G.career, s = C.s, ui = G.ui, L = live.get(R), r = rng('mine:' + s.day), bread = Number(s.bread || 2.6).toFixed(2);
  const crowd = L?.count ?? 0;
  const a = await ui.say({ name: 'The Kings Bend Ground', role: `${crowd * 40 || 'A few hundred'} people`, line: 'The stand, the lamps, the faces. Somebody at the back has a sign with your name spelled wrong. What do you open with?', choices: [{ t: `Bread: it is ${bread}, and what you will do about it` }, { t: 'The river road and the levee' }, { t: s.bill ? `The ${s.bill.title}` : 'The House, and what it has failed to do' }, { t: 'A joke about your opponent' }] });
  const b = await ui.say({ name: 'The Kings Bend Ground', role: 'The crowd', line: a === 3 ? 'Half of them laugh. The other half look at each other. A man near the front shouts that it was not funny the first time either.' : 'They listen. A woman near the front nods at the right places; a man at the back is already arguing with his neighbour, which is a good sign.', choices: [{ t: 'Keep to it: what you will do, and when' }, { t: 'Promise them everything' }, { t: 'Tell them about yourself' }] });
  ui.endTalk();
  let d = (a === 3 ? -0.6 : 0.6) + (b === 0 ? 0.8 : b === 1 ? (r() < 0.5 ? 0.6 : -1.2) : 0.2) + crowd / 30;
  const dumb = b === 1 && d < 0;
  C.nudge('approval', d * 0.6, 0, 100); if (s.camp) s.camp.rallies = (s.camp.rallies || 0) + 1; if (s.camp && d > 0) s.camp.rallyGood = (s.camp.rallyGood || 0) + d;
  const t = dumb ? `${G.seed.you?.name} promised the Kings Bend Ground everything, and the Courier has a list.` : d > 1 ? `${G.seed.you?.name} drew a crowd at the Kings Bend Ground and kept it.` : `${G.seed.you?.name} spoke at the Kings Bend Ground to a polite crowd.`;
  C.wire?.(t, 'The Esopus Courier'); C.log(t, 'campaign'); G.waypoint = null;
  await ui.say({ name: 'Afterwards', role: 'The Ground', line: dumb ? 'On the way out a reporter reads you back three of the promises. You do not remember making the third.' : d > 1 ? 'People stay behind to shake your hand. A boy asks for your autograph on a League ticket.' : 'They clap, and go home. It was fine. Fine is not nothing.', choices: [{ t: 'Go' }] }); ui.endTalk();
}

let barkT = 0;
function tick(G, dt) {
  const s = G.career.s, m = ((G.clock.minute % 1440) + 1440) % 1440, pp = G.player?.body?.pos, S = ground(G);
  for (const R of RAL(G)) {
    if (R.done) continue;
    if (R.d < s.day || (R.d === s.day && m >= R.end)) { finish(G, R); continue; }
    if (R.d === s.day && m >= R.at && !live.has(R)) start(G, R);
    const L = live.get(R); if (!L || !pp || !S) continue;
    const dist = Math.hypot(pp.x - S.cx - 7.2, pp.z - S.cz);
    if (R.you && !R.spoke && dist < 3 && !G.ui?.busy) yourSpeech(G, R);
    if (!R.you && dist < 45 && L.lines.length) { L.t -= dt; if (L.t <= 0) { const line = L.lines[L.i % L.lines.length]; L.i++; L.t = 7 + line.length * 0.05; bus.emit('bark', { name: R.who.name, text: line, why: 'rally' }); L.npc?.speak?.(Math.min(5, 1 + line.length * 0.04)); if (L.i >= L.lines.length * 2) L.lines = []; } }
  }
}

// the gate of the Ground: what is on
export async function stadiumScene(G, sp) {
  const ui = G.ui, s = G.career.s, R = tonight(G), m = ((G.clock.minute % 1440) + 1440) % 1440;
  const P = await import('./pong.js'), LG = s.league, N = LG?.tonight?.d === s.day ? LG.tonight : null, T = LG?.teams || [];
  const kings = N?.m?.find((x) => [T[x.a]?.st, T[x.b]?.st].includes('Nieuw Oranje'));
  const ch = [];
  if (R) ch.push({ t: R.you ? 'Your rally: go to the stand' : `${R.who.name}'s rally`, sub: m >= R.at ? 'On now' : `Half past six`, k: 'rally' });
  const hm = (x) => `${((Math.floor(x / 60) + 11) % 12) + 1}:${String(Math.round(x % 60)).padStart(2, '0')}`;
  const pitch = !!R && !R.done && m >= R.at;   // a rally has the pitch: the match keeps to the screen
  if (kings) ch.push({ t: `The Kings: ${T[kings.a].name} v ${T[kings.b].name}`, sub: kings.done ? 'Finished: watch the replay' : pitch ? `The rally has the pitch: ${m >= kings.at ? 'on now' : 'from ' + hm(kings.at)} on the screen in the gatehouse` : m >= kings.at ? '\u25cf Live on the court: take your seat in the stands' : `First serve at ${hm(kings.at)}: take your seat in the stands`, k: 'kings' });
  if (kings && !kings.done && m >= kings.at && !pitch) ch.push({ t: 'Follow it on the screen in the gatehouse', sub: 'The League channel: the commentary, the numbers and the Vox', k: 'tv' });
  if (!R && s.running && inSeason(G)) ch.push({ t: 'Book the Ground for your own rally', sub: 'Half past six, tonight or tomorrow', k: 'book' });
  ch.push({ t: 'Step onto the court \u00b7 the court desk', sub: 'Play a League or Academy match yourself, enter a side, or open the Owner\u2019s Override', k: 'court' });
  ch.push({ t: 'Enter the Concourse & Home Locker Room', sub: 'Trophy hall, concession stand, live league board, and the club locker room', k: 'concourse' });
  ch.push({ t: 'Leave' });
  const i = await ui.say({ name: 'Kings Bend Ground', role: 'The gate', line: R || kings ? 'The gatekeeper nods you through.' : 'The gates are chained. A poster for the Kings\u2019 next home match, and another for a rally, half torn.', choices: ch });
  ui.endTalk();
  const k = ch[i]?.k;
  if (k === 'rally' && R) { const S = ground(G); if (S) G.waypoint = { x: S.cx + (R.you ? 6 : 2), y: 0.3, z: S.cz, label: R.you ? 'The stand' : 'The terraces' }; }
  const asOn = () => ({ ...kings, d: N.d, season: N.season, phase: N.phase, round: N.round, live: !kings.done });
  if (k === 'kings') { if (kings.done) P.watchMatch(G, asOn()); else { const GR = await import('./ground.js'); if (!GR.takeSeat(G)) { if (m >= kings.at) P.watchMatch(G, asOn()); else ui.toast(`The match is on the screen in the gatehouse from ${hm(kings.at)}. Come back then.`, '', 5000); } } }
  if (k === 'tv') P.watchMatch(G, asOn());
  if (k === 'book') ui.toast(bookYours(G), '', 5000);
  if (k === 'concourse') { const m = await import('../world/stadiuminterior.js'); return m.enterStadiumInterior(G, sp); }
  if (k === 'court') { const CP = await import('./courtplay.js'); CP.courtDesk(G); }
}

export function startRallies(G) {
  bus.on('newday', () => { plan(G).catch(() => { }); });
  setTimeout(() => plan(G).catch(() => { }), 3000);
  let last = performance.now(); (G.tickers ||= []).push(() => { const t = performance.now(); if (t - last < 500) return; const d = Math.min(2, (t - last) / 1000); last = t; try { tick(G, d); } catch (e) { console.warn('rallies', e); } });
}
