// The evening news. A studio panel, one commentator from each of the papers and one from Vox, with an anchor in the
// middle who cannot keep them in order. They argue about what is really happening: the bill and its count, the
// bread and the jobs, the polls, what you did today, the realms, the corridor. They talk over each other. With live
// talk on, each of them answers the last in their own words; without it, from what they each believe.
// It is on the screens in the Press Room, the Cloakroom and the Staff Room; walk up to one and watch, the way you
// watch a sitting. The Press Room itself is fitted out as a working press room: cameras on the riser, lights, the
// microphones on the lectern, the cables, the reserved seats.
import * as THREE from 'three';
import { recentMilestones, pulseLine } from './pulse.js';
import { rng, clamp, el, bus, lastName, fmtTime } from '../util.js';
import * as OR from './origins.js';
import * as GEO from './geopolitics.js';
import { Builder } from '../world/kit.js';
import { G as FURN } from '../world/furniture.js';
import { randomLook } from '../actors/rig.js';

const Y = 3;
const RATE = 840 / 8100;   // game minutes a real second at the world's own pace (as main.js keeps it)
const OUTLETS = [
  { k: 'record', outlet: 'The Republic Record', lean: 1, col: '#9b2c2c', style: 'the government\u2019s friend at the table' },
  { k: 'ledger', outlet: 'The Capitol Ledger', lean: 0, col: '#a87b2c', style: 'the business paper: read by the mill owners and the bankers, and careful not to bite them' },
  { k: 'courier', outlet: 'The Commonwealth Courier', lean: -1, col: '#1f5f6a', style: 'the opposition\u2019s voice, and proud of it' },
  { k: 'home', outlet: null, lean: 0, col: '#4c6a2c', style: 'speaks for the towns, not the capital' },
  { k: 'vox', outlet: 'Vox', lean: 0.3, col: '#5b3fa0', style: 'reads the feed aloud and loves a fight' },
];
const FIRST = { f: ['Margot', 'Imke', 'Delphine', 'Rosalind', 'Tamsin', 'Liesbeth', 'Coralie', 'Annick', 'Saskia'], m: ['Bastiaan', 'Corwin', 'Evert', 'Laszlo', 'Rutger', 'Silas', 'Thaddeus', 'Wouter', 'Anselm'] };
const LAST = ['Achterberg', 'Ballantyne', 'Crane', 'Delacroix', 'Eversley', 'Hartog', 'Kingsmill', 'Lowther', 'Marchetti', 'Okonedo', 'Ravensworth', 'Strand', 'Talbot', 'Vreeland'];
const pick = (r, a) => a[Math.floor(r() * a.length)];

function homeName(G) { const st = G.career.s.officeState || G.seed.you?.state || 'the district'; const town = G.seed.you?.town || ''; return town ? `The ${town} Courier` : `The ${st} Gazette`; }

// what each of them has riding on it: who owns their paper, where they are from and who they answer to there, what they
// said on the record that they cannot now take back, and who at the table they have a history with
const STAKES = {
  record: ['the paper is owned by a party donor who also holds grain contracts', 'they wrote the government\u2019s line on the last budget and were thanked for it in public', 'their brother works in the Treasury'],
  ledger: ['the paper lives on bank and mill advertising', 'they own shares in the river mills and have said so on air once', 'their readers are the people a tariff costs or pays'],
  courier: ['the paper is the opposition\u2019s own and its editor sits on their council', 'they called the last election for the opposition and were wrong', 'they want a seat in the House at the next election'],
  home: ['their readers are farmers and mill hands, and bread is the only number they print on the front page', 'their town lost its rail stop last year and they blame the capital', 'they owe their job to a family that runs the town\u2019s bank'],
  vox: ['they are paid by how many people listen, and a fight brings more', 'they were taken off the air once for a story that turned out false', 'they want a show of their own on the evening channel'],
};
export function stakeOf(G, p) {
  const r = rng('stake:' + p.k + ':' + p.name), st = (() => { try { const o = OR.originOf(G, p.name); return o.birth.realm || o.birth.state; } catch (e) { return (G.seed.states || [])[Math.floor(r() * (G.seed.states || []).length)]?.n || 'the capital'; } })();
  const others = panelOf0(G).filter((o) => o.k !== p.k), foe = others[Math.floor(r() * others.length)];
  return { home: st, own: STAKES[p.k][Math.floor(r() * 3)], foe: foe?.name, grudge: pick(r, ['who called their last scoop a fabrication', 'who took their old job', 'who laughed at them on air last month', 'whose paper ran a cartoon of them']) };
}
function panelOf0(G) { return (G.career.s.pundits || []).map((p) => ({ ...p })); }
export function panelOf(G) {
  const s = G.career.s;
  if (!s.pundits) {
    const r = rng('pundits:' + (G.seed.from?.seedNo ?? 0) + ':' + (G.seed.you?.name || ''));
    s.pundits = OUTLETS.map((o) => { const fem = r() < 0.5; return { k: o.k, name: `${pick(r, FIRST[fem ? 'f' : 'm'])} ${pick(r, LAST)}`, fem, skin: pick(r, ['#e9c3a0', '#d6a77c', '#b07b52', '#8a5a3b', '#f1d2b6', '#6e4630']), hair: pick(r, ['#2a1d14', '#5a3a1e', '#a0a0a0', '#d8c08a', '#1a1a1a', '#7b3b1d']) }; });
    const fem = r() < 0.5; s.anchor = { name: `${pick(r, FIRST[fem ? 'f' : 'm'])} ${pick(r, LAST)}`, fem, skin: pick(r, ['#e9c3a0', '#c99a72', '#8a5a3b']), hair: pick(r, ['#2a1d14', '#5a3a1e', '#bdbdbd']) };
  }
  return s.pundits.map((p) => { const o = OUTLETS.find((x) => x.k === p.k); return { ...p, ...o, outlet: o.outlet || homeName(G) }; });
}

// ------------------------------------------------------------------ what they argue about, from the record
// how the panel speaks of whoever governs, or of the member: always in the third person, by title
function refOf(G) {
  const s = G.career.s, YN = G.seed.you?.name || 'the member', form = G.seed.nation?.form;
  if (s.office === 'sov' || s.office === 'pres') return form === 'monarchy' ? 'the Sovereign, or the Crown\u2019s government' : `the ${G.headTitle || 'President'}, or the ${G.headTitle || 'President'}\u2019s government`;
  return `${YN} (by name, or as \u201cthe member for ${G.seed.you?.state || 'their district'}\u201d)`;
}
function govSide(G) { const you = G.seed.you || {}, govP = G.career.s.headParty || G.seed.head?.party; return G.isHead ? 1 : govP && you.party ? (govP === you.party ? 1 : -1) : 0; }
export function topicsOf(G) {
  const C = G.career, s = C.s, T = [], you = G.seed.you || {}, YN = you.name || 'the member', yl = lastName(YN);
  const b = s.bill;
  if (b) {
    const k = ((c) => ({ y: c.aye, n: c.no, u: c.und }))(C.house?.count?.() || {}), a = b.args || {}, close = Math.abs((k.y || 0) - (k.n || 0)) < 10;
    T.push({ k: 'bill', title: b.title, gfx: { type: 'count', k },
      facts: `The ${b.title}${b.sponsor ? ', sponsored by ' + b.sponsor : ''}, is ${s.whip?.result ? (s.whip.result.passed ? 'carried' : 'defeated') : b.stage === 'committee' ? 'in committee' : 'before the House'}. The count: ${k.y} for, ${k.n} against, ${k.u} undecided. ${a.does ? 'It ' + a.does + '.' : ''} ${a.cost ? 'Cost: ' + a.cost + '.' : ''} ${a.gain?.length ? 'Gains: ' + a.gain.join(', ') + '.' : ''} ${a.pay?.length ? 'Pays: ' + a.pay.join(', ') + '.' : ''}`,
      open: `Tonight, the ${b.title}. ${k.y} for, ${k.n} against, ${k.u} still out. ${close ? 'Too close to call.' : ''}`,
      pro: [a.pro?.[0], `Look, the ${b.title} does what it says. ${a.gain?.[0] ? a.gain[0] + ' gains, and so does everyone who works there.' : ''}`, `The count is moving. You can feel it in the corridor. It passes.`],
      con: [a.con?.[0], `Who pays? ${a.pay?.length ? a.pay.slice(0, 2).join(' and ') + ', that is who.' : 'The ones who always pay.'} ${a.cost ? 'And ' + a.cost + ' of it.' : ''}`, `${k.u} undecided is not a mandate, it is a hostage situation.`],
      mid: [`${a.cost ? a.cost + '.' : 'Nobody has put a figure on it.'} I asked the Treasury twice where that comes from. Twice I got a press release.`, `${a.ask?.[0] ? 'The waverers want ' + a.ask[0].replace(/^[A-Z]/, (c) => c.toLowerCase()) : 'The waverers want something in writing'}, and they will get it.`] });
  }
  const E = s.eco;
  if (E) {
    const H = E.hist || [], wk = H[Math.max(0, H.length - 8)] || {}, up = wk.unemp != null && E.unemp > wk.unemp, bread = Number(s.bread).toFixed(2);
    T.push({ k: 'eco', title: 'Bread, jobs and the treasury', gfx: { type: 'eco', rows: [['Bread', bread], ['Out of work', (E.unemp * 100).toFixed(1) + '%'], ['Treasury', '\u0192 ' + Math.round(s.money?.treasury || 0).toLocaleString('en-US')]] },
      facts: `Bread is ${bread} a loaf. ${(E.unemp * 100).toFixed(1)}% are out of work, ${up ? 'up' : 'down or steady'} on the week. The treasury holds \u0192${Math.round(s.money?.treasury || 0)}. ${E.why?.[0]?.t || ''}`,
      open: `To the kitchen table. Bread at ${bread}, ${(E.unemp * 100).toFixed(1)} percent out of work${up ? ', and rising' : ''}.`,
      pro: [`The numbers are better than the headlines. ${up ? 'One bad week is not a trend.' : 'People are going back to work.'}`, `The treasury is solvent. Ask the realms whether they can say the same.`],
      con: [`Tell a family paying ${bread} for a loaf that the economy is fine.`, `${up ? 'More out of work this week than last' : 'The jobs are back, the wages are not'}, and the government wants a medal.`],
      mid: [`${E.why?.[0]?.t || 'The grain decides the bread and the bread decides the mood.'} That is the whole story.`, `In the towns they do not read the treasury figures. They read the price on the shelf.`] });
  }
  const ph = s.pollHist || [];
  if (ph.length > 1) {
    const q = ph[ph.length - 1], q0 = ph[Math.max(0, ph.length - 8)], d = q.you - q0.you, lead = Object.entries(q.p || {}).sort((a, b2) => b2[1] - a[1])[0];
    T.push({ k: 'polls', title: 'The polls', gfx: { type: 'polls', ph: ph.slice(-14), parties: Object.keys(q.p || {}) },
      facts: `${YN}'s approval is ${q.you} (${d >= 0 ? '+' : ''}${d} on the week). If the House were chosen today: ${Object.entries(q.p || {}).map(([k, v]) => (G.seed.parties?.[k]?.name || k) + ' ' + v + '%').join(', ')}.${s.election ? ' Election on day ' + s.election.day + '.' : ''}`,
      open: `The polls. ${YN} at ${q.you}, ${d > 0 ? 'up ' + d : d < 0 ? 'down ' + -d : 'flat'} on the week. ${lead ? (G.seed.parties?.[lead[0]]?.name || lead[0]) + ' lead with ' + lead[1] + '.' : ''}`,
      pro: [`${d >= 0 ? 'Up on the week' : 'A dip'}, and ${yl} has not even started campaigning.`, `Polls in the middle of a session are weather, not climate.`],
      con: [`${q.you} is not a number you run on.`, `${yl}'s ${d < 0 ? 'falling' : 'flat'}, and the party behind them knows it.`],
      mid: [`The tracking poll moves when bread moves. Watch the loaf, not the speeches.`, `Nobody I talk to outside this city has heard of half the people in that poll.`] });
  }
  const mine = (s.log || []).slice(-12).reverse().find((x) => /speech|vote|law|whip|corridor/.test(x.kind || ''));
  if (mine) T.push({ k: 'you', title: `${yl} today`, gfx: { type: 'card', t: mine.t },
    facts: `Today ${YN} (${G.title || 'member'}): ${mine.t}`,
    open: `${YN}, today. ${mine.t.replace(/^You /, yl + ' ').slice(0, 140)}`,
    pro: [`Say what you like about ${yl}, they showed up and they said it out loud.`, `That is what leadership looks like in this building.`],
    con: [`It played well in the room. It will not play in the towns.`, `${yl} talks a great deal for someone with so little to show.`],
    mid: [`What matters is whether anyone's vote moved. I counted, and I am not sure.`] });
  const ab = s.dip?.news?.[0];
  if (ab) T.push({ k: 'abroad', title: 'Abroad', gfx: { type: 'card', t: ab }, facts: `Abroad: ${ab}`, open: `Abroad: ${ab}`,
    pro: [`The realms take us seriously again. That did not happen by accident.`], con: [`We are one bad cable from a crisis and the government is busy with speeches.`], mid: [`The ports feel it first. Then the price of everything.`] });
  const cor = (s.corridor || []).find((x) => !x.live && x.out && x.d === s.day);
  if (cor) T.push({ k: 'corridor', title: 'In the corridor', gfx: { type: 'card', t: cor.out }, facts: `In the Capitol today: ${cor.out}`, open: `In the corridors today: ${cor.out}`,
    pro: [`That is how this place works and always has. Somebody walks across a hall.`], con: [`Deals in corridors, and they wonder why nobody trusts them.`], mid: [`Remember who walked to whom. That is your real count.`] });
  // what has happened in the town lately: the Classic, new honours, someone moving up, a shop changing hands
  const town = recentMilestones(G, 3).slice(0, 3);
  for (const m of town) T.push({ k: 'town', title: /Classic|champions/i.test(m.t) ? 'The sporting desk' : 'Around town', gfx: { type: 'card', t: m.t }, facts: `${m.t}. ${pulseLine(G)}`,
    open: `Away from the chamber for a moment. ${m.t}.`,
    pro: ['Good news is still news. People care about this more than about half of what we argue over.'], con: ['A nice story. It does not put bread on anybody\u2019s table.'], mid: ['Ask on Main Street and that is the first thing they will tell you.'] });
  try { const w = GEO.newsTopic(G); if (w) T.push(w); } catch (e) { }   // the world abroad: what the nations did to each other
  try {   // living lore: what the public thinks, from the recorded history of this world
    const LP = G.lore?.paper?.() || [], LA = G.lore?.air?.() || [];
    if (LP.length) { const h = G.lore?.history?.('news'); T.push({ k: 'lore', title: 'What the Republic is saying', gfx: { type: 'card', t: LP[0].t.slice(0, 120) },
      facts: [...LP.slice(0, 3), ...LA.slice(0, 2)].map((x) => x.t).join(' '),
      open: 'And to the mood of the country. ' + LP[0].t,
      pro: [LP[1]?.t, LA[0]?.t, h].filter(Boolean).concat(['The public has a long memory, and it is paying attention.']),
      con: [LP[2]?.t, 'Opinion moves with results, not with speeches.'].filter(Boolean),
      mid: [LA[1]?.t, h, 'Ask anyone in the street and you will hear the same story, told a little differently.'].filter(Boolean) }); }
  } catch (e) { console.warn('lore topic', e); }
  return T;
}

// ------------------------------------------------------------------ the broadcast: segments, turns, overtalk
const B = { seg: null, i: 0, line: null, prev: null, t: 0, segs: [], gen: 0, shot: 'wide', shotT: 0, topicI: 0, ticker: [], tickX: 0, on: false };

function makeSegment(G, topic, r) {
  const P = panelOf(G), side = govSide(G), turns = [];
  const view = (p) => p.lean * (topic.k === 'you' ? side : 1);
  const order = P.slice().sort(() => r() - 0.5);
  turns.push({ who: 'anchor', text: topic.open });
  let last = null;
  for (let i = 0; i < 6 + Math.floor(r() * 3); i++) {
    // whoever disagrees most with the last speaker jumps in
    const cand = order.filter((p) => p !== last).sort((a, b) => (last ? Math.abs(view(b) - view(last)) - Math.abs(view(a) - view(last)) : 0) + (r() - 0.5) * 1.2);
    const p = cand[0], v = view(p) + (p.k === 'vox' ? (r() - 0.5) * 2 : 0);
    const pool = (v > 0.3 ? topic.pro : v < -0.3 ? topic.con : topic.mid).filter(Boolean);
    let text = pick(r, pool.length ? pool : topic.mid);
    if (last && r() < 0.4) { const lead = pick(r, [`No\u2014no, ${lastName(last.name)}, `, `With respect, `, `That is just not true. `, `Oh, come on. `, `Let me finish\u2014 `]); text = lead + (/[.]\s$/.test(lead) ? text : text.charAt(0).toLowerCase() + text.slice(1)); }
    turns.push({ who: p.k, text, over: !!last && r() < 0.45 });
    if (i === 3 && r() < 0.6) turns.push({ who: 'anchor', text: pick(r, ['One at a time! One at a time.', `Let ${lastName(p.name)} answer.`, 'We are almost out of time on this\u2014']), over: true });
    last = p;
  }
  turns.push({ who: 'anchor', text: pick(r, ['We will have to leave it there.', 'More on that after the break.', 'And on that, we move on.']) });
  return { topic, turns };
}
function nextSegment(G) {
  const T = topicsOf(G); if (!T.length) T.push({ k: 'none', title: 'A quiet night', open: 'A quiet night in the capital.', facts: 'A quiet day.', pro: ['Quiet is good news.'], con: ['Quiet means nothing is getting done.'], mid: ['Enjoy it. It will not last.'], gfx: { type: 'card', t: 'A quiet night in the capital' } });
  const topic = T[B.topicI++ % T.length], r = rng('seg:' + G.career.s.day + ':' + B.topicI + ':' + (G.clock.minute | 0));
  B.seg = makeSegment(G, topic, r); B.i = -1; B.prev = null; B.line = null; B.t = 0; B.gen++;
  B.ticker = (G.career.s.wire || []).slice(0, 10).map((w) => w.h);
  advance(G);
}
function speakerOf(G, k) { if (k === 'anchor') { const a = G.career.s.anchor; return { k: 'anchor', name: a.name, outlet: 'The Evening Report', col: '#c9a45c', fem: a.fem, skin: a.skin, hair: a.hair }; } return panelOf(G).find((p) => p.k === k); }
function advance(G) {
  const S = B.seg; if (!S) return;
  B.i++;
  if (B.i >= S.turns.length) { nextSegment(G); return; }
  const tn = S.turns[B.i], sp = speakerOf(G, tn.who), gen = B.gen;
  const start = (text) => {
    if (gen !== B.gen) return;
    if (B.line && tn.over) { B.prev = { ...B.line, cut: true, until: performance.now() + 3200 }; }
    else B.prev = null;
    B.line = { sp, text, t0: performance.now(), m0: G.clock.minute, dur: 1800 + text.length * 52 };
    B.shot = tn.over && B.prev ? 'split' : sp.k === 'anchor' ? (Math.random() < 0.5 ? 'wide' : 'close') : (Math.random() < 0.7 ? 'close' : 'wide');
    if (B.watching) G.voices?.say({ id: 'tv:' + sp.k, name: sp.name, fem: sp.fem }, text, { interrupt: true });
  };
  // with live talk, each of them answers what was just said, in their own words
  const L = G.livetalk;
  if (L?.up && !L.busy && tn.who !== 'anchor') {
    const prevT = B.line ? `${B.line.sp.name} (${B.line.sp.outlet}) just said: "${B.line.text}"` : '';
    const n = { id: 'tv:' + sp.k, name: sp.name, title: `political commentator for ${sp.outlet}`, fem: sp.fem, p: { name: sp.name, role: `Political commentator for ${sp.outlet}`, outlet: sp.outlet, lines: { i: sp.style } },
      _ctx: `You are live on the evening news panel, at the desk with the other commentators (${panelOf(G).filter((p) => p.k !== sp.k).map((p) => p.name + ' of ' + p.outlet).join(', ')}), arguing about the news. You talk over each other; it is heated but you are professionals. You speak to one another and to the audience at home, never to ${refOf(G)} directly: never call them \"you\"; speak of them in the third person, as ${refOf(G)}.` };
    const fb = tn.text;
    const k = stakeOf(G, sp);
    L.line(n, `The topic: ${S.topic.title}. What is known: ${S.topic.facts}\n${prevT}\nWHAT YOU HAVE RIDING ON IT: you are from ${k.home}; ${k.own}. You have a history with ${k.foe}, ${k.grudge}. ${OR.originPrompt(G, sp.name)} You are not a neutral analyst: you argue for your side and your own interest, the way a person with something to lose does. When the facts are against you, you do what people do: change the subject to where your side looks better, question the other's motives or record, concede a small point to keep the big one. When they are with you, you press with a specific number or name from what is known. Never summarise both sides, never sound wise or balanced, and never use stock phrases (no 'follow the money', 'at the end of the day', 'the reality is', 'it's important to note', 'let's be clear', 'make no mistake', 'the American people'). Say your piece in one or two short spoken sentences, as you would actually say them on air, in your paper's view (${sp.style}). ${tn.over ? 'You are cutting in before they finish.' : ''} No stage directions.`, fb, null, 9000, 70)
      .then((a) => start(String(a?.text || fb).replace(/^[A-Z][a-z]+ [A-Z][a-z]+:\s*/, ''))).catch(() => start(fb));
  } else start(tn.text);
}
function tickBroadcast(G, now) {
  if (!B.seg) nextSegment(G);
  const l = B.line; if (!l) return;
  const S = B.seg, nx = S.turns[B.i + 1];
  const cut = nx?.over ? 0.55 + Math.random() * 0.1 : 1;   // the next one starts before this one is done
  // timed on the world clock: faster as the day goes faster, held when the clock is held. Watched, a line still stays long enough to read
  let gone = (G.clock.minute - l.m0) / RATE * 1000; if (gone < 0) { l.m0 = G.clock.minute; gone = 0; }
  const need = (l.dur * cut + 350) * (B.watching ? Math.max(1, (G.clock.speed || 1) / 3) : 1);
  if (gone > need && !l.next) { l.next = true; advance(G); }
}

// ------------------------------------------------------------------ the picture
const W = 960, H = 540;
let cv = null, cx = null, tex = null;
function canvas() { if (!cv) { cv = document.createElement('canvas'); cv.width = W; cv.height = H; cx = cv.getContext('2d'); } return cv; }
function person(c, x, y, s, p, talking, t) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.fillStyle = '#1d2230'; c.beginPath(); c.moveTo(-58, 120); c.quadraticCurveTo(-60, 30, 0, 22); c.quadraticCurveTo(60, 30, 58, 120); c.closePath(); c.fill();   // jacket
  c.fillStyle = '#eef0f2'; c.beginPath(); c.moveTo(-14, 26); c.lineTo(0, 60); c.lineTo(14, 26); c.closePath(); c.fill();   // collar
  c.fillStyle = p.col || '#7a2a2a'; c.beginPath(); c.moveTo(-5, 30); c.lineTo(5, 30); c.lineTo(8, 78); c.lineTo(0, 88); c.lineTo(-8, 78); c.closePath(); c.fill();   // tie, the paper's colour
  c.fillStyle = p.skin; c.fillRect(-9, 8, 18, 18);
  c.beginPath(); c.ellipse(0, -8, 23, 28, 0, 0, Math.PI * 2); c.fill();   // head
  c.fillStyle = p.hair; c.beginPath(); if (p.fem) { c.ellipse(0, -14, 27, 30, 0, Math.PI, Math.PI * 2); c.fill(); c.fillRect(-27, -14, 9, 40); c.fillRect(18, -14, 9, 40); } else { c.ellipse(0, -22, 24, 16, 0, Math.PI, Math.PI * 2); c.fill(); }
  c.fillStyle = '#1a1a1a'; c.beginPath(); c.arc(-8, -8, 2.4, 0, 7); c.arc(8, -8, 2.4, 0, 7); c.fill();
  const m = talking ? 2 + Math.abs(Math.sin(t * 0.018)) * 5 : 1.2; c.fillStyle = '#5a2a22'; c.beginPath(); c.ellipse(0, 9, 7, m, 0, 0, Math.PI * 2); c.fill();
  c.restore();
}
function studio(c, t) {
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0c1830'); g.addColorStop(1, '#050a15'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  // the light wall
  for (let i = 0; i < 12; i++) { c.fillStyle = `rgba(80,130,220,${0.05 + 0.04 * Math.sin(t / 900 + i)})`; c.fillRect(i * 80 + 4, 30, 72, 250); }
  c.fillStyle = 'rgba(201,164,92,.85)'; c.font = '700 22px Georgia, serif'; c.textAlign = 'center'; c.fillText('THE EVENING REPORT', W / 2, 60);
}
function graphic(c, G, gfx, x, y, w, h) {
  c.save(); c.fillStyle = 'rgba(10,16,30,.85)'; c.fillRect(x, y, w, h); c.strokeStyle = 'rgba(201,164,92,.6)'; c.strokeRect(x, y, w, h);
  c.fillStyle = '#e8e6e1'; c.textAlign = 'left'; c.font = '600 14px system-ui';
  if (gfx.type === 'count') { const k = gfx.k || {}, tot = (k.y || 0) + (k.n || 0) + (k.u || 0) || 1; let px = x + 14; const bw = w - 28; c.fillText('THE COUNT', x + 14, y + 24);
    for (const [v, col, lab] of [[k.y, '#338ced', 'For'], [k.u, '#6b7280', 'Out'], [k.n, '#e76624', 'Against']]) { const ww = (v || 0) / tot * bw; c.fillStyle = col; c.fillRect(px, y + 40, Math.max(0, ww - 2), 26); c.fillStyle = '#e8e6e1'; if (ww > 50) c.fillText(`${lab} ${v}`, px + 6, y + 88); px += ww; } }
  else if (gfx.type === 'eco') { gfx.rows.forEach(([a, b2], i) => { c.fillStyle = '#9c9c9c'; c.fillText(a.toUpperCase(), x + 14, y + 28 + i * 30); c.fillStyle = '#e8e6e1'; c.textAlign = 'right'; c.font = '700 18px system-ui'; c.fillText(b2, x + w - 14, y + 28 + i * 30); c.textAlign = 'left'; c.font = '600 14px system-ui'; }); }
  else if (gfx.type === 'polls') { const ph = gfx.ph, cols = ['#338ced', '#e76624', '#00a888']; c.fillText('IF THE HOUSE WERE CHOSEN TODAY', x + 14, y + 22);
    const vals = ph.flatMap((q) => Object.values(q.p || {})), mn = Math.min(...vals) - 2, mx = Math.max(...vals) + 2, X = (i) => x + 16 + i / Math.max(1, ph.length - 1) * (w - 120), Yy = (v) => y + h - 14 - (v - mn) / (mx - mn) * (h - 50);
    gfx.parties.forEach((pk, j) => { c.strokeStyle = cols[j % 3]; c.lineWidth = 2; c.beginPath(); ph.forEach((q, i) => { const v = q.p?.[pk]; if (v == null) return; i ? c.lineTo(X(i), Yy(v)) : c.moveTo(X(i), Yy(v)); }); c.stroke(); const lv = ph[ph.length - 1].p?.[pk]; c.fillStyle = cols[j % 3]; c.fillRect(X(ph.length - 1) + 8, Yy(lv) - 2, 8, 3); c.fillStyle = '#e8e6e1'; c.font = '600 12px system-ui'; c.fillText(`${pk} ${lv}%`, X(ph.length - 1) + 20, Yy(lv) + 4); }); }
  else { c.font = '600 16px Georgia, serif'; wrap(c, String(gfx.t || ''), x + 14, y + 28, w - 28, 22, 5); }
  c.restore();
}
function wrap(c, t, x, y, w, lh, max = 3) { const words = t.split(' '); let line = '', n = 0; for (const wd of words) { const tt = line ? line + ' ' + wd : wd; if (c.measureText(tt).width > w && line) { c.fillText(line, x, y + n * lh); line = wd; if (++n >= max) return; } else line = tt; } if (line) c.fillText(line, x, y + n * lh); }
function draw(G, now) {
  const c = cx; if (!c) return; const t = now; studio(c, t);
  const P = panelOf(G), anchor = speakerOf(G, 'anchor'), all = [P[0], P[1], anchor, P[2], P[3], P[4]], talk = B.line?.sp, prevSp = B.prev && now < B.prev.until ? B.prev.sp : null;
  const isT = (p) => p && (p.k === talk?.k || p.k === prevSp?.k);
  if (B.shot === 'split' && prevSp && talk) {
    // two boxes, side by side, both talking at once
    for (const [i, p] of [[0, prevSp], [1, talk]]) { const bx = 20 + i * 470, by = 90; c.save(); c.beginPath(); c.rect(bx, by, 450, 300); c.clip(); const g = c.createLinearGradient(0, by, 0, by + 300); g.addColorStop(0, i ? '#13284a' : '#2a1630'); g.addColorStop(1, '#070b14'); c.fillStyle = g; c.fillRect(bx, by, 450, 300); person(c, bx + 225, by + 150, 1.6, p, true, t + i * 400); c.restore(); c.strokeStyle = p.col; c.lineWidth = 3; c.strokeRect(bx, by, 450, 300); c.fillStyle = 'rgba(0,0,0,.7)'; c.fillRect(bx, by + 268, 450, 32); c.fillStyle = '#fff'; c.font = '600 15px system-ui'; c.textAlign = 'left'; c.fillText(`${p.name} \u00b7 ${p.outlet}`, bx + 10, by + 289); }
  } else if (B.shot === 'close' && talk) {
    const g = c.createRadialGradient(W * 0.35, 230, 20, W * 0.35, 230, 420); g.addColorStop(0, '#1d3768'); g.addColorStop(1, '#050a15'); c.fillStyle = g; c.fillRect(0, 70, W, 360);
    person(c, W * 0.34, 260, 2.1, talk, true, t);
    graphic(c, G, B.seg.topic.gfx || { type: 'card', t: B.seg.topic.title }, W * 0.6, 120, W * 0.36, 220);
  } else {
    // the wide shot: the whole desk
    all.forEach((p, i) => person(c, 110 + i * 148, 300 + (i === 2 ? -6 : 0), 0.95, p, isT(p), t + i * 300));
    c.fillStyle = '#2a2f3a'; c.beginPath(); c.moveTo(20, 395); c.quadraticCurveTo(W / 2, 360, W - 20, 395); c.lineTo(W - 40, 450); c.quadraticCurveTo(W / 2, 425, 40, 450); c.closePath(); c.fill();
    c.fillStyle = 'rgba(201,164,92,.7)'; c.fillRect(W / 2 - 120, 402, 240, 3);
  }
  // lower third, the LIVE bug, the clock, the ticker
  const sp = talk || anchor;
  c.fillStyle = 'rgba(155,30,40,.95)'; c.fillRect(24, 22, 58, 24); c.fillStyle = '#fff'; c.font = '700 14px system-ui'; c.textAlign = 'center'; c.fillText('LIVE', 53, 39);
  c.textAlign = 'right'; c.font = '600 14px system-ui'; c.fillText(fmtTime(G.clock.minute), W - 24, 39);
  c.textAlign = 'left'; c.fillStyle = 'rgba(8,12,22,.92)'; c.fillRect(0, 432, W, 56); c.fillStyle = sp.col; c.fillRect(0, 432, 8, 56);
  c.fillStyle = '#fff'; c.font = '700 18px system-ui'; c.fillText(sp.name, 22, 455); c.fillStyle = '#c9c4b8'; c.font = '500 14px system-ui'; { const cap = OR.originCaption(G, sp.name); c.fillText(`${sp.outlet}${cap ? ' \u00b7 ' + cap : ''} \u00b7 ${B.seg?.topic?.title || ''}`.slice(0, 110), 22, 477); }
  c.fillStyle = '#c9a45c'; c.fillRect(0, 488, W, 52); c.fillStyle = '#111'; c.font = '600 16px system-ui';
  const tk = (B.ticker.length ? B.ticker : ['The Evening Report']).join('   \u25c6   ') + '   \u25c6   ';
  const tw = c.measureText(tk).width; B.tickX = (B.tickX + 1.3) % tw; c.fillText(tk + tk, -B.tickX, 520);
}

// ------------------------------------------------------------------ the sets in the rooms, and the press room fitted out
const SETS = [
  { room: 'press', x: 12.32, z: 18.6, yaw: Math.PI / 2, w: 2.6, label: 'Watch the evening news' },
  { room: 'cloak', x: -39.88, z: 38.2, yaw: Math.PI / 2, w: 1.8, label: 'Watch the news' },
  { room: 'anteroom', x: -37, z: -25.42, yaw: 0, w: 1.8, label: 'Watch the news' },
];
function buildSets(G) {
  canvas(); tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), frame = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.4, metalness: 0.4 });
  for (const S of SETS) {
    const h = S.w * 9 / 16, g = new THREE.Group(); g.position.set(S.x, Y + 2.35, S.z); g.rotation.y = S.yaw;
    const fr = new THREE.Mesh(new THREE.BoxGeometry(S.w + 0.08, h + 0.08, 0.06), frame); fr.position.z = 0.03; g.add(fr);
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(S.w, h), scr); sc.position.z = 0.065; g.add(sc);
    G.scene.add(g);
    const nx = Math.sin(S.yaw), nz = Math.cos(S.yaw);
    G.director?.spots?.push({ kind: 'tv', x: S.x + nx * 2.2, y: Y + 0.9, z: S.z + nz * 2.2, r: 2.0, room: S.room, label: S.label });
  }
  pressRoom(G);
}
function pressRoom(G) {
  const grp = new THREE.Group(), M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.2, ...o });
  const black = M(0x15161a), steel = M(0x8a8f96, { metalness: 0.7, roughness: 0.3 }), glass = M(0x223344, { metalness: 0.6, roughness: 0.1 });
  const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; grp.add(m); return m; };
  // the camera riser at the back, and the cameras on it, all pointed at the lectern
  add(new THREE.BoxGeometry(9, 0.3, 1.8), M(0x2a2622), 21.15, Y + 0.15, 6.4);
  for (const [i, x] of [17.4, 19.9, 22.4, 24.9].entries()) {
    const yy = Y + 0.3, a = Math.atan2(23 - x, 20.6 - 6.4);
    for (let k = 0; k < 3; k++) { const leg = add(new THREE.CylinderGeometry(0.02, 0.02, 1.45, 6), steel, x + Math.sin(k * 2.1) * 0.28, yy + 0.7, 6.4 + Math.cos(k * 2.1) * 0.28); leg.rotation.z = Math.sin(k * 2.1) * 0.2; leg.rotation.x = -Math.cos(k * 2.1) * 0.2; }
    const body = add(new THREE.BoxGeometry(0.26, 0.3, 0.55), i % 2 ? black : M(0x3b3f46), x, yy + 1.55, 6.4, a);
    const lens = add(new THREE.CylinderGeometry(0.08, 0.1, 0.25, 12), glass, x + Math.sin(a) * 0.38, yy + 1.55, 6.4 + Math.cos(a) * 0.38, a); lens.rotation.x = Math.PI / 2; lens.rotation.order = 'YXZ'; lens.rotation.y = a;
    const tally = add(new THREE.SphereGeometry(0.025, 6, 6), new THREE.MeshBasicMaterial({ color: i === 1 ? 0xff2020 : 0x330000 }), x, yy + 1.74, 6.4 - Math.cos(a) * 0.2);
    tally.userData.tally = i === 1;
  }
  // lights on stands either side of the dais
  for (const x of [16.6, 29.4]) {
    add(new THREE.CylinderGeometry(0.025, 0.04, 2.4, 6), steel, x, Y + 1.2, 17.6);
    const box = add(new THREE.BoxGeometry(0.7, 0.55, 0.12), black, x, Y + 2.5, 17.6, x < 23 ? -0.5 : 0.5);
    const face = add(new THREE.PlaneGeometry(0.62, 0.48), new THREE.MeshBasicMaterial({ color: 0xfff6e0 }), x + (x < 23 ? 0.04 : -0.04), Y + 2.5, 17.67, x < 23 ? -0.5 : 0.5); face.rotation.y = (x < 23 ? -0.5 : 0.5);
  }
  // the cluster of microphones on the lectern, each with its outlet's flag
  const cols = [0x9b2c2c, 0xa87b2c, 0x1f5f6a, 0x4c6a2c, 0x5b3fa0, 0x333333];
  for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.18, x = 23 + Math.sin(a) * 0.18, z = 20.35 - Math.cos(a) * 0.05; const st = add(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 5), steel, x, Y + 0.35 + 1.33, z); st.rotation.x = -0.5; add(new THREE.SphereGeometry(0.035, 8, 8), black, x, Y + 0.35 + 1.48, z - 0.08); add(new THREE.BoxGeometry(0.06, 0.05, 0.06), M(cols[i]), x, Y + 0.35 + 1.42, z - 0.05); }
  // cables taped along the floor, from the riser to the dais
  for (const x of [17.2, 28.8]) add(new THREE.BoxGeometry(0.05, 0.012, 12), black, x, Y + 0.006, 13);
  // RESERVED cards on the front row, one for each paper
  const R = ['RECORD', 'LEDGER', 'COURIER', 'VOX', 'WIRE', 'POOL', 'GAZETTE'];
  R.forEach((t, k) => { const cvs = document.createElement('canvas'); cvs.width = 128; cvs.height = 48; const c = cvs.getContext('2d'); c.fillStyle = '#f3efe4'; c.fillRect(0, 0, 128, 48); c.fillStyle = '#1b1a17'; c.font = '700 20px system-ui'; c.textAlign = 'center'; c.fillText(t, 64, 32); const tx = new THREE.CanvasTexture(cvs); tx.colorSpace = THREE.SRGBColorSpace;
    const m = add(new THREE.PlaneGeometry(0.34, 0.13), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.8 }), 17.6 + k * 1.8, Y + 0.95, 14.72); m.rotation.y = Math.PI; });
  G.scene.add(grp); G._pressKit = grp;
}

// ------------------------------------------------------------------ the studio: the panel at their desk, watched the way a sitting is
// Off the map, like the insides of the shops. Watching, you see the broadcast as you see a committee: the people at
// the desk, the camera on whoever has the floor, the two of them at once when they talk over each other, and the
// lines at the foot of the screen with each one's paper beside their name.
const SO = { x: -4300, z: -3000 }, SF = { x: SO.x, z: SO.z + 2.4 }, DAIS = 0.14;
const SEAT_A = [-50, -30, -10, 10, 30, 50].map((d) => d * Math.PI / 180);
const V3 = (x, y, z) => ({ x, y, z });
let ST = null;
function smat(M, k, o) { if (!M[k]) { const m = new THREE.MeshStandardMaterial(o); m.userData.uv = 2; m.name = k; M[k] = m; } return k; }
function buildStudio(G) {
  if (ST) return ST;
  const M = G.M, B = new Builder(G.phys, M), O = SO, F = SF, H = 7.2;
  const floor = smat(M, 'tv:floor', { color: 0x0b0f16, roughness: 0.14, metalness: 0.4 }),
    wall = smat(M, 'tv:wall', { color: 0x090c14, roughness: 0.92 }),
    deskF = smat(M, 'tv:deskF', { color: 0x15213a, roughness: 0.3, metalness: 0.3, side: THREE.DoubleSide }),
    deskT = smat(M, 'tv:deskT', { color: 0x8d949c, roughness: 0.34, metalness: 0.1 }),
    seat = smat(M, 'tv:seat', { color: 0x1d2436, roughness: 0.55, metalness: 0.05 }),
    glow = smat(M, 'tv:glow', { color: 0x0a1a3a, emissive: 0x3d7dff, emissiveIntensity: 2.4, roughness: 0.4, side: THREE.DoubleSide }),
    panel = smat(M, 'tv:panel', { color: 0x0a1428, emissive: 0x2a50aa, emissiveIntensity: 0.9, roughness: 0.5 }),
    rig = smat(M, 'tv:rig', { color: 0x15171c, roughness: 0.5, metalness: 0.6 });
  // the shell: a black box, as a studio is
  B.box(O.x - 12, -0.3, O.z - 9, O.x + 12, 0, O.z + 12, floor, { tag: 'floor', cast: false });
  B.box(O.x - 12, H, O.z - 9, O.x + 12, H + 0.3, O.z + 12, wall, { cast: false });
  for (const [a, b, c, d] of [[O.x - 12.3, O.z - 9.3, O.x + 12.3, O.z - 9], [O.x - 12.3, O.z + 12, O.x + 12.3, O.z + 12.3], [O.x - 12.3, O.z - 9, O.x - 12, O.z + 12], [O.x + 12, O.z - 9, O.x + 12.3, O.z + 12]]) B.box(a, 0, b, c, H, d, wall, { tag: 'wall' });
  // the light wall either side of the big screen, and the lighting grid overhead
  for (const sd of [-1, 1]) for (let i = 0; i < 7; i++) { const x = F.x + sd * (4.3 + i * 1.05); B.box(x - 0.38, 0.5, O.z - 8.98, x + 0.38, 5.9, O.z - 8.9, panel, { collide: false, cast: false }); }
  for (const z of [F.z - 5, F.z - 1, F.z + 3]) B.box(O.x - 10, H - 1.2, z - 0.06, O.x + 10, H - 1.08, z + 0.06, rig, { collide: false, cast: false });
  for (const x of [F.x - 6, F.x, F.x + 6]) B.box(x - 0.06, H - 1.2, F.z - 6, x + 0.06, H - 1.08, F.z + 4, rig, { collide: false, cast: false });
  // the dais, with a ring of light round its foot
  const dz = F.z - 2.7;
  B.addGeo(new THREE.CylinderGeometry(3.45, 3.5, DAIS, 64).translate(F.x, DAIS / 2, dz), deskF, false);
  B.addGeo(new THREE.TorusGeometry(3.53, 0.03, 6, 96).rotateX(Math.PI / 2).translate(F.x, 0.03, dz), glow, false);
  // the desk: a crescent facing the cameras; a pale stone top with a gilt lip, and a line of light along its face
  const a0 = Math.PI - 1.08, aL = 2.16, y0 = DAIS;
  const arc = (r, h, y, m, cast = true) => B.addGeo(new THREE.CylinderGeometry(r, r, h, 56, 1, true, a0, aL).translate(F.x, y, F.z), m, cast);
  arc(2.62, 0.74, y0 + 0.37, deskF); arc(3.12, 0.74, y0 + 0.37, deskF); arc(2.6, 0.035, y0 + 0.75, 'brass', false); arc(2.585, 0.05, y0 + 0.16, glow, false);
  B.addGeo(new THREE.RingGeometry(2.55, 3.2, 56, 1, Math.PI / 2 - 1.08, aL).rotateX(-Math.PI / 2).translate(F.x, y0 + 0.77, F.z), deskT, true);
  for (const th of [a0, a0 + aL]) B.addGeo(new THREE.BoxGeometry(0.04, 0.74, 0.52).rotateY(th).translate(F.x + Math.sin(th) * 2.87, y0 + 0.37, F.z + Math.cos(th) * 2.87), deskF, true);
  // six chairs on the arc behind it, each turned to the middle, and each one's notes on the desk in front of them
  for (const a of SEAT_A) {
    B.instance('armchair', FURN.armchair, seat, F.x - Math.sin(a) * 3.66, y0, F.z - Math.cos(a) * 3.66, a);
    B.addGeo(new THREE.BoxGeometry(0.3, 0.012, 0.22).rotateY(a + 0.12).translate(F.x - Math.sin(a) * 2.95, y0 + 0.78, F.z - Math.cos(a) * 2.95), 'paper', false);
  }
  // the big screen behind them, the name of the programme over it
  const scv = document.createElement('canvas'); scv.width = 1024; scv.height = 576; const stx = new THREE.CanvasTexture(scv); stx.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.6), new THREE.MeshBasicMaterial({ map: stx, toneMapped: false })); scr.position.set(F.x, 3.05, O.z - 8.84); B.extra.push(scr);
  B.box(F.x - 3.32, 1.15, O.z - 8.98, F.x + 3.32, 4.95, O.z - 8.86, rig, { collide: false, cast: false });
  const lcv = document.createElement('canvas'); lcv.width = 1024; lcv.height = 128; const lx = lcv.getContext('2d');
  lx.fillStyle = '#05070c'; lx.fillRect(0, 0, 1024, 128); lx.fillStyle = '#c9a45c'; lx.font = '700 62px Georgia, serif'; lx.textAlign = 'center'; lx.textBaseline = 'middle'; lx.fillText('THE EVENING REPORT', 512, 68);
  const ltx = new THREE.CanvasTexture(lcv); ltx.colorSpace = THREE.SRGBColorSpace;
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.7), new THREE.MeshBasicMaterial({ map: ltx, toneMapped: false })); logo.position.set(F.x, 5.65, O.z - 8.84); B.extra.push(logo);
  // key lights in front, a top light, and blue from behind
  B.light(F.x - 3.6, 3.4, F.z + 2.4, 0xfff0dc, 30, 16); B.light(F.x + 3.6, 3.4, F.z + 2.4, 0xfff0dc, 30, 16);
  B.light(F.x, 4.2, F.z - 6.2, 0xc8d8ff, 16, 10);
  B.light(F.x - 6.5, 3.8, O.z - 7.2, 0x4a7bff, 26, 12); B.light(F.x + 6.5, 3.8, O.z - 7.2, 0x4a7bff, 26, 12);
  B.room('tvstudio', 'The Evening Report', 'The studio \u00b7 on the air', O.x - 12, O.z - 9, O.x + 12, O.z + 12, -1, H + 0.5, { indoor: true, reverb: 0.18, surface: 'wood', pri: 3 });
  const meshes = B.finish(G.scene);
  G.zones?.zoneOut.push(...meshes); G.B.rooms.push(...B.rooms); G.lights?.anchors.push(...B.lights);
  ST = { seats: (B.autoSeats || []).slice(0, 6), screen: { cv: scv, cx: scv.getContext('2d'), tex: stx, topic: null }, people: [], live: false };
  return ST;
}
// whoever is in the chair today: the anchor in the middle, the papers either side
// (a copy: an NPC's head is handed out in a vector that the next one's overwrites)
function headOf(n) { const h = n?.head; return h && h.y > n.pos.y + 0.6 ? V3(h.x, h.y, h.z) : V3(n.pos.x, n.pos.y + 1.22, n.pos.z); }
function seatPanel(G) {
  const S = ST, P = panelOf(G), a = G.career.s.anchor || { name: 'The anchor', fem: false, skin: '#d6a77c', hair: '#2a1d14' };
  const order = [P[0], P[1], { k: 'anchor', name: a.name, fem: a.fem, skin: a.skin, hair: a.hair, col: '#c9a45c', outlet: 'The Evening Report' }, P[2], P[3], P[4]];
  clearPanel(G);
  S.people = order.map((p, i) => {
    const seat = S.seats[i]; if (!seat || !p) return null;
    const seed = 1000 + [...('tv:' + p.name)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 890000, 7);
    const look = randomLook(seed, { fem: !!p.fem }); look[0] = parseInt(String(p.skin).slice(1), 16) || look[0]; look[3] = parseInt(String(p.hair).slice(1), 16) || look[3];
    const n = G.cast.spawn({ id: 'tv:' + p.k, name: p.name, title: p.k === 'anchor' ? 'Anchor, The Evening Report' : `For ${p.outlet}`, role: 'public', seed, look, tie: parseInt(String(p.col).slice(1), 16), party: 'IND', x: seat.x, y: DAIS, z: seat.z });
    n.script = { type: 'seat', key: 'tv:' + p.k, seat }; n.placeAt(n.script); n.doing = 'on the air'; n.onAir = { look: null, talk: 0 }; n.tvKey = p.k;
    return n;
  }).filter(Boolean);
}
function clearPanel(G) { if (!ST) return; for (const n of ST.people) { try { if (n.seat) n.seat.taken = null; G.cast.remove(n); } catch (e) { /* already gone */ } } ST.people = []; }
// the cameras: the whole desk from three places, a close shot from in front and to one side, two at once when they fight
function shotFor(kind, sp, pv) {
  const F = SF, S = ST;
  if (kind === 'split' && sp && pv) {
    const A = headOf(sp), Bh = headOf(pv), mx = (A.x + Bh.x) / 2, mz = (A.z + Bh.z) / 2, dx = F.x - mx, dz = F.z - mz, L = Math.hypot(dx, dz) || 1, back = 1.5 + Math.hypot(A.x - Bh.x, A.z - Bh.z) * 0.85;
    return { pos: V3(mx + dx / L * back, (A.y + Bh.y) / 2 + 0.12, mz + dz / L * back), look: V3(mx, (A.y + Bh.y) / 2 - 0.12, mz), fov: 42 };
  }
  if (kind === 'close' && sp) {
    const h = headOf(sp), dx = F.x - sp.pos.x, dz = F.z - sp.pos.z, L = Math.hypot(dx, dz) || 1, fx = dx / L, fz = dz / L, T = sp.onAir?.look;
    // the camera on the side they are turned to, so the face is seen and not the ear
    const side = T ? (((T.x - sp.pos.x) * -fz + (T.z - sp.pos.z) * fx) > 0 ? 1 : -1) : (S.side = -(S.side || 1)), off = T ? 1.4 : 0.5, fw = T ? 1.95 : 2.1;
    return { pos: V3(sp.pos.x + fx * fw - fz * side * off, h.y + 0.02, sp.pos.z + fz * fw + fx * side * off), look: V3(h.x, h.y - 0.1, h.z), fov: 27 };
  }
  const v = (S.wideN = ((S.wideN || 0) + 1) % 3);
  if (v === 1) return { pos: V3(F.x - 5.4, 2.1, F.z + 1.9), look: V3(F.x + 0.5, 1.0, F.z - 3.0), fov: 46 };
  if (v === 2) return { pos: V3(F.x + 5.4, 2.1, F.z + 1.9), look: V3(F.x - 0.5, 1.0, F.z - 3.0), fov: 46 };
  return { pos: V3(F.x, 2.4, F.z + 4.6), look: V3(F.x, 1.0, F.z - 3.0), fov: 50 };
}
// the big screen shows what they are arguing about
function paintWall(G) {
  const S = ST.screen, t = B.seg?.topic; if (!t || S.topic === t) return; S.topic = t;
  const c = S.cx, w = 1024, h = 576, g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d1d3c'); g.addColorStop(1, '#040810'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#c9a45c'; c.font = '700 30px Georgia, serif'; c.textAlign = 'left'; c.fillText(String(t.title || '').toUpperCase().slice(0, 50), 48, 70);
  c.fillStyle = 'rgba(201,164,92,.6)'; c.fillRect(48, 86, 280, 3);
  graphic(c, G, t.gfx || { type: 'card', t: t.title }, 48, 120, w - 96, h - 180);
  S.tex.needsUpdate = true;
}
const SQ = { record: 'REC', ledger: 'LDG', courier: 'COU', home: 'HOME', vox: 'VOX', anchor: 'ER' };
const WATCH_CSS = 'body.watching #subtitle{display:none!important}#watch{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;width:min(760px,94vw);z-index:20;background:rgba(12,10,8,.82);color:#f1e7cf;border:1px solid rgba(232,207,150,.35);border-radius:10px;padding:10px 14px;font:14px/1.45 var(--serif,Georgia,serif)}#watch .t{font:600 11px system-ui;letter-spacing:.14em;text-transform:uppercase;color:#e8cf96;margin-bottom:4px}#watch .ln{opacity:.6;margin:2px 0}#watch .ln:last-child{opacity:1}#watch .ln b{color:#e8cf96;font-weight:600}#watch .a{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}#watch button{font:600 12px system-ui;color:#f1e7cf;background:rgba(60,48,26,.8);border:1px solid #e8cf96;border-radius:6px;padding:6px 10px;cursor:pointer}';
const AIR_CSS = 'body.onair #hud,body.onair #minimap,body.onair #tick,body.onair #speedo,body.onair #reticle,body.onair #prompt,body.onair #waypoint,body.onair #ltpill{display:none!important}'
  + '#airbug{position:fixed;top:16px;left:20px;right:20px;z-index:21;display:flex;align-items:center;gap:12px;font:700 12px system-ui;letter-spacing:.14em;color:#f4ecd8;text-shadow:0 1px 3px #000;pointer-events:none}'
  + '#airbug .live{background:#a01c28;color:#fff;padding:4px 9px;border-radius:3px;text-shadow:none}#airbug .clk{margin-left:auto;font:600 14px system-ui;letter-spacing:.04em}'
  + '#airtk{position:fixed;top:50px;left:0;right:0;height:26px;z-index:21;overflow:hidden;background:rgba(8,10,16,.72);border-top:1px solid rgba(201,164,92,.5);border-bottom:1px solid rgba(201,164,92,.5);pointer-events:none}'
  + '#airtk span{display:inline-block;white-space:nowrap;padding-left:100%;font:600 13px/26px system-ui;color:#e8cf96;animation:airtk 75s linear infinite}@keyframes airtk{from{transform:translateX(0)}to{transform:translateX(-100%)}}'
  + '#watch .lt{display:flex;align-items:baseline;gap:10px;margin:2px 0 6px;padding-left:9px;border-left:4px solid #c9a45c}#watch .lt .nm{font:700 17px system-ui;color:#fff}#watch .lt .ou{font:500 13px system-ui;color:#c9c4b8}'
  + '#watch .sq{display:inline-block;min-width:34px;text-align:center;font:700 9px/16px system-ui;color:#fff;border-radius:3px;margin-right:6px;vertical-align:1px}';
let air = null, HL = null;
import('../ui/ticker.js').then((m) => { HL = m.headlines; }).catch(() => { });
function wireText(G) { let h = []; try { h = (HL ? HL(G) : []).map((x) => (Array.isArray(x) ? x[1] : typeof x === 'string' ? x : x?.t || x?.h || x?.text || '')).filter(Boolean); } catch (e) { h = []; } if (!h.length) h = B.ticker; return (h.length ? h.slice(0, 12) : ['The Evening Report']).join('   \u25c6   '); }
async function goLive(G) {
  const S = buildStudio(G);
  for (const [id, css] of [['watchCss', WATCH_CSS], ['airCss', AIR_CSS]]) if (!document.getElementById(id)) { const st = document.createElement('style'); st.id = id; st.textContent = css; document.head.append(st); }
  await G.ui.fade?.(true, 420);
  // tune in to whatever is on the air this minute
  B.watching = true; if (!B.seg) nextSegment(G); else if (B.line) G.voices?.say({ id: 'tv:' + B.line.sp.k, name: B.line.sp.name, fem: B.line.sp.fem }, B.line.text, { interrupt: true });
  seatPanel(G); S.live = true; S.lastLine = null; S.topic = null;
  G.player.state = 'locked';
  G.camRig._resume = G.camRig._resume || 'third'; const wide = shotFor('wide'); G.camRig.setShot(wide, 0.01);
  // the studio is kilometres away: put the camera there now, so nothing measures it still out in the city
  G.camera.position.copy(wide.pos); G.camera.lookAt(wide.look); G.camRig.blend = 0;
  S.entered = performance.now(); G._tvHold = true;
  document.body.classList.add('onair', 'watching');
  // across the top: LIVE, the programme, the clock, and the wire running underneath
  const bug = el('div', { id: 'airbug' }, el('span', { class: 'live' }, 'LIVE'), el('span', {}, 'THE EVENING REPORT'), el('span', { class: 'clk' }, fmtTime(G.clock.minute)));
  const tk = el('div', { id: 'airtk' }, el('span', {}, wireText(G)));
  // at the foot, as at a sitting: who has the floor, what has been said, and what you can do
  const box2 = el('div', { id: 'watch', role: 'dialog', 'aria-label': 'The evening news' });
  const t = el('div', { class: 't' }), lt = el('div', { class: 'lt' }), lines = el('div', { 'aria-live': 'polite' }), acts = el('div', { class: 'a' },
    el('button', { type: 'button', onclick: () => { G.voices?.stop?.(); nextSegment(G); } }, 'Next story'),
    el('button', { type: 'button', onclick: () => import('../ui/papers.js').then(async (m) => { await leaveAir(G, true); m.openPapers(G); }) }, 'The papers'),
    el('button', { type: 'button', onclick: () => import('./pong.js').then(async (m) => { await leaveAir(G, true); m.tvScene(G); }) }, 'The League channel'),
    el('button', { type: 'button', onclick: () => import('./docket.js').then((m) => m.toggleDocket(G, 'committee')) }, 'Docket (J)'),
    el('button', { type: 'button', onclick: () => leaveAir(G) }, 'Leave (Esc)'));
  box2.append(t, lt, lines, acts); document.body.append(bug, tk, box2);
  const key = (e) => { if (e.code === 'Escape' && !G.ui.busy) { e.stopPropagation(); e.stopImmediatePropagation(); e.preventDefault(); G.input?.edge?.delete('Escape'); leaveAir(G); } };   // and the pause menu does not open behind it
  window.addEventListener('keydown', key, true);
  G._noMenuOnUnlock = true; G.input?.releaseLock?.(); setTimeout(() => { G._noMenuOnUnlock = false; }, 400);
  air = { bug, tk, box: box2, t, lt, lines, key, clk: bug.lastChild, lastEl: null };
  paintWall(G); airLine(G);
  await G.ui.fade?.(false, 520);
}
async function leaveAir(G, quick) {
  const S = ST; if (!S?.live) return; S.live = false; B.watching = false; G.voices?.stop?.();
  if (!quick) await G.ui.fade?.(true, 300);
  clearPanel(G);
  if (air) { window.removeEventListener('keydown', air.key, true); air.bug.remove(); air.tk.remove(); air.box.remove(); air = null; }
  G._tvHold = false;
  document.body.classList.remove('onair', 'watching');
  if (G.player.state === 'locked') G.player.state = 'walk';
  if (G.camRig.mode === 'shot') G.camRig.clearShot(0.01);
  if (!quick) await G.ui.fade?.(false, 420);
}
// each new line: the camera goes to whoever has the floor, the others turn to them, and it goes up at the foot
function airLine(G) {
  const S = ST, l = B.line; if (!S?.live || !l || S.lastLine === l) return; S.lastLine = l;
  const who = (k) => S.people.find((n) => n.tvKey === k), sp = who(l.sp.k), pv = B.prev?.cut ? who(B.prev.sp.k) : null, anchor = who('anchor');
  for (const n of S.people) if (n !== sp) { n.onAir.look = sp ? headOf(sp) : null; if (n !== pv) n.onAir.talk = 0; }
  for (const n of S.people) n.onAir.lens = false;
  // the one speaking answers whoever cut in, turns to the anchor, or (the anchor, mostly) speaks to the lens
  if (sp) { sp.onAir.talk = l.dur / 1000 + 0.3; sp.onAir.look = pv ? headOf(pv) : sp !== anchor && Math.random() < 0.45 ? headOf(anchor) : null; sp.onAir.lens = !sp.onAir.look; }
  G.camRig.setShot(shotFor(B.shot, sp, pv), 0.01);
  if (!air) return;
  const sq = (k, col) => { const e = el('span', { class: 'sq' }, SQ[k] || ''); e.style.background = col || '#555'; return e; };
  air.t.textContent = `The Evening Report \u00b7 live \u00b7 ${B.seg?.topic?.title || ''}`;
  air.lt.replaceChildren(el('span', { class: 'nm' }, l.sp.name), el('span', { class: 'ou' }, [l.sp.outlet || '', OR.originCaption(G, l.sp.name)].filter(Boolean).join(' \u00b7 '))); air.lt.style.borderLeftColor = l.sp.col || '#c9a45c';
  if (pv && air.lastEl && !/\u2014$/.test(air.lastEl.lastChild.textContent)) air.lastEl.lastChild.textContent += '\u2014';   // cut off
  const d = el('div', { class: 'ln' }, sq(l.sp.k, l.sp.col), el('b', {}, l.sp.name + (OR.originCaption(G, l.sp.name) ? ' (' + OR.originCaption(G, l.sp.name) + ')' : '') + ': '), el('span', {}, l.text));
  air.lines.append(d); air.lastEl = d; while (air.lines.children.length > 4) air.lines.firstChild.remove();
}
function airFrame(G, now) {
  const S = ST; if (!S?.live) return;
  // pulled away by anything else (a summons, a scene of its own): the broadcast goes on without you
  // judge by where the shot is, not by where the camera is still travelling from; and give the entry a moment to settle
  const sp = G.camRig.shot?.pos, settling = performance.now() - (S.entered || 0) < 1500;
  if (!settling && (G.camRig.mode !== 'shot' || !sp || Math.hypot(sp.x - SF.x, sp.z - SF.z) > 40)) { leaveAir(G, true); return; }
  if (settling && G.camRig.mode !== 'shot' && !G.ui.busy) G.camRig.setShot(G.camRig.shot || shotFor('wide'), 0.01);
  if (S.topicSeen !== B.seg?.topic) { S.topicSeen = B.seg?.topic; paintWall(G); if (air) air.tk.firstChild.textContent = wireText(G); }
  airLine(G);
  if (air && (!S.clkT || now - S.clkT > 1000)) { S.clkT = now; air.clk.textContent = fmtTime(G.clock.minute); }
}

// ------------------------------------------------------------------ watching
let box = null;
export function watchNews(G) {
  if (ST?.live) return;
  // the studio itself, the way a sitting is watched; the old picture-in-a-frame only if the studio cannot be built
  goLive(G).catch((e) => { console.warn('studio', e); G.errors?.push(String(e?.stack || e)); ST && (ST.live = false); document.body.classList.remove('onair', 'watching'); if (G.player.state === 'locked') G.player.state = 'walk'; if (G.camRig.mode === 'shot') G.camRig.clearShot(0.01); G.ui.fade?.(false, 200); watch2D(G); });
}
const TV_CHANNELS = [
  { id: 'news', ch: 'CH 1', name: 'Evening News', badge: 'THE EVENING REPORT · LIVE', accent: '#c9a45c' },
  { id: 'league', ch: 'CH 2', name: 'Nieuw Oranje League', badge: 'NIEUW ORANJE HOCKEY/PONG NETWORK · LIVE', accent: '#d97706' },
  { id: 'football', ch: 'CH 3', name: 'Republic Football', badge: 'REPUBLIC FOOTBALL NETWORK · LIVE', accent: '#2563eb' },
  { id: 'baseball', ch: 'CH 4', name: 'Republic Baseball', badge: 'REPUBLIC DIAMOND NETWORK · LIVE', accent: '#16a34a' },
  { id: 'basketball', ch: 'CH 5', name: 'Republic Basketball', badge: 'REPUBLIC HARDWOOD NETWORK · LIVE', accent: '#ea580c' },
  { id: 'collegiate', ch: 'CH 6', name: 'Collegiate Sports', badge: 'MILITARY & PUBLIC UNIVERSITY NETWORK · LIVE', accent: '#7c3aed' },
];
let tvChan = 'news';

function renderSportsChannel(G, chDef, screenEl) {
  const s = G.career?.s, L = s?.league, T = L?.teams || [], day = s?.day || 1;
  const wrap = el('div', { style: { width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '22px 26px', boxSizing: 'border-box', background: 'radial-gradient(ellipse at top, rgba(24,32,52,.98), rgba(8,11,18,.99))', color: '#f3ebd8', fontFamily: 'system-ui, sans-serif' } });
  const top = el('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '2px solid ' + chDef.accent, paddingBottom: '10px' } },
    el('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } },
      el('span', { style: { background: '#dc2626', color: '#fff', fontWeight: 800, fontSize: '11px', letterSpacing: '.1em', padding: '3px 8px', borderRadius: '4px' } }, '● LIVE'),
      el('span', { style: { fontWeight: 800, fontSize: '16px', letterSpacing: '.08em', color: chDef.accent } }, chDef.ch + ' · ' + chDef.name.toUpperCase())),
    el('div', { style: { fontSize: '12px', color: '#cbd5e1', letterSpacing: '.08em' } }, 'DAY ' + day + ' · REPUBLIC SPORTS BROADCAST'));

  const mid = el('div', { style: { flex: 1, display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: '18px', padding: '16px 0', overflow: 'hidden' } });
  const left = el('div', { style: { background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.12)', borderRadius: '10px', padding: '14px 16px', overflowY: 'auto' } });
  const right = el('div', { style: { background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.12)', borderRadius: '10px', padding: '14px 16px', overflowY: 'auto' } });

  if (chDef.id === 'league') {
    const air = G.broadcast?.onAir?.() || { live: [], soon: [], done: [] };
    const cardList = [...air.live, ...air.soon.slice(0, 4), ...air.done.slice(0, 4)];
    left.append(el('div', { style: { fontSize: '11px', letterSpacing: '.12em', color: chDef.accent, fontWeight: 700, marginBottom: '10px' } }, 'TONIGHT ON THE NIEUW ORANJE LEAGUE'));
    if (cardList.length) {
      for (const x of cardList.slice(0, 6)) {
        const isLv = air.live.includes(x);
        let liveScore = '', liveCall = '';
        try {
          const F = G.broadcast?.feed?.(x);
          if (F?.S) {
            const sc = F.S.sc || [0, 0], sets = F.S.sets || [0, 0];
            liveScore = F.before ? '' : (F.S.done || x.M?.done ? ('  ·  FINAL ' + sets[0] + '–' + sets[1]) : ('  ·  ' + sc[0] + '–' + sc[1] + ' (Sets ' + sets[0] + '–' + sets[1] + ')'));
            const lastL = [...(F.lines || [])].reverse().find((l) => l.kind === 'point' || l.kind === 'set' || l.kind === 'rally' || l.kind === 'final');
            if (lastL?.text) liveCall = lastL.text;
          }
        } catch (_) {}
        const row = el('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '8px 10px', marginBottom: '6px', borderRadius: '7px', background: isLv ? 'rgba(217,119,6,.18)' : 'rgba(255,255,255,.03)', border: '1px solid ' + (isLv ? 'rgba(217,119,6,.55)' : 'rgba(255,255,255,.08)') } },
          el('div', { style: { flex: 1, minWidth: 0 } },
            el('div', { style: { fontWeight: 700, fontSize: '14px' } }, (x.classic ? 'The Pong Classic' : ((x.a?.name || 'Home') + ' vs ' + (x.b?.name || 'Away'))) + (liveScore || (x.M?.score ? '  ·  ' + x.M.score : ''))),
            el('div', { style: { fontSize: '11px', color: isLv ? '#fbbf24' : '#cbd5e1', fontWeight: isLv ? 700 : 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, isLv ? ('● LIVE ON COURT · ' + (liveCall || G.clock?.fmt?.() || 'IN PLAY')) : (x.M?.done ? ('FINAL' + (liveCall ? ' · ' + liveCall : '')) : ('UPCOMING · ' + (x.tip || 'TONIGHT'))))),
          el('button', { type: 'button', class: 'btn small primary', onclick: () => import('./pong.js').then((m) => { stopNews(G); m.watchMatch(G, { ...x.M, d: x.d, season: x.season, phase: x.phase, round: x.round, live: isLv }); }) }, isLv ? 'Watch Live' : 'Watch'));
        left.append(row);
      }
    } else {
      left.append(el('div', { style: { fontSize: '13px', opacity: 0.85 } }, 'Studio desk live from Esopus. Evening League matches tip off at 6:00 PM — all courts, live referees, and standings broadcast right here on CH 2.'));
    }
    right.append(el('div', { style: { fontSize: '11px', letterSpacing: '.12em', color: chDef.accent, fontWeight: 700, marginBottom: '10px' } }, 'LEAGUE STANDINGS'));
    const sorted = [...T].sort((a, b) => (b.w - b.l) - (a.w - a.l));
    for (const tm of sorted.slice(0, 8)) {
      right.append(el('div', { style: { display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,.06)', fontSize: '13px' } },
        el('span', { style: { fontWeight: 600 } }, tm.name),
        el('span', { style: { color: '#e8c46a', fontWeight: 700 } }, (tm.w || 0) + '–' + (tm.l || 0))));
    }
  } else {
    const sportMeta = {
      football: {
        title: 'REPUBLIC FOOTBALL LEAGUE · LIVE SCOREBOARD',
        games: [['Esopus Monarchs', 'Vara Ironclads', 'Q3 · 21–17'], ['Holt Guardians', 'Sefet Corsairs', 'Q2 · 14–10'], ['Winterkirk Frost', 'Lowbridge Miners', 'FINAL · 28–24']],
        officials: 'Republic Football Officials Commission · Head Referee Crew Active (96% call accuracy)',
      },
      baseball: {
        title: 'REPUBLIC BASEBALL LEAGUE · LIVE DIAMOND FEED',
        games: [['Esopus Royals', 'Culm Mariners', 'TOP 7TH · 4–3'], ['Vara Harvesters', 'Holt Timbermen', 'BOT 5TH · 2–2'], ['Sefet Pilots', 'Winterkirk Pines', 'FINAL · 6–4']],
        officials: 'Republic Umpires Commission · 4-Umpire Crew Active (95% strike-zone accuracy)',
      },
      basketball: {
        title: 'REPUBLIC BASKETBALL LEAGUE · LIVE COURT FEED',
        games: [['Esopus Crowns', 'Lowbridge Sparks', 'Q4 3:12 · 88–84'], ['Holt Stags', 'Sefet Sailors', 'HALF · 49–46'], ['Vara Sentinels', 'Culm Tide', 'FINAL · 102–95']],
        officials: 'Republic Hardwood Officials Commission · 3-Referee Crew Active (97% call accuracy)',
      },
      collegiate: {
        title: 'MILITARY LEAGUE & PUBLIC UNIVERSITY CONFERENCE',
        games: [['Naval Academy Admirals (5-Star)', 'Military College Generals', '● LIVE · RIVALRY CLASSIC'], ['Air Force Academy Bombers', 'Vara Military Institute', 'UPCOMING · 7:00 PM'], ['Esopus University', 'Holt State University', 'FINAL · PUBLIC CONF']],
        officials: 'Collegiate Athletic & Referee Commission · Joint Military & Public Conference Board',
      },
    }[chDef.id];
    left.append(el('div', { style: { fontSize: '11px', letterSpacing: '.12em', color: chDef.accent, fontWeight: 700, marginBottom: '10px' } }, sportMeta.title));
    for (const [a, b, st] of G.attendance?.tvGames(chDef.id) || sportMeta.games) {
      left.append(el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', marginBottom: '8px', borderRadius: '8px', background: 'rgba(255,255,255,.05)', borderLeft: '4px solid ' + chDef.accent } },
        el('div', { style: { fontWeight: 700, fontSize: '14px' } }, a + ' vs ' + b),
        el('div', { style: { fontSize: '12px', fontWeight: 700, color: '#e8c46a' } }, st)));
    }
    right.append(
      el('div', { style: { fontSize: '11px', letterSpacing: '.12em', color: chDef.accent, fontWeight: 700, marginBottom: '10px' } }, 'COMMISSION & BROADCAST DESK'),
      el('div', { style: { fontSize: '13px', lineHeight: 1.5, color: '#e2e8f0', marginBottom: '12px' } }, sportMeta.officials),
      el('div', { style: { fontSize: '12px', color: '#94a3b8', lineHeight: 1.45 } }, 'Dedicated television channel — switch channels right from the TV bar below without leaving the broadcast or opening your phone.'));
  }

  mid.append(left, right);
  const ticker = el('div', { style: { borderTop: '1px solid rgba(255,255,255,.15)', paddingTop: '8px', fontSize: '12px', color: '#e8c46a', letterSpacing: '.04em', display: 'flex', justifyContent: 'space-between' } },
    el('span', null, chDef.badge),
    el('span', { style: { color: '#94a3b8' } }, 'USE CHANNEL BUTTONS BELOW TO FLIP CHANNELS'));
  wrap.append(top, mid, ticker);
  screenEl.replaceChildren(wrap);
}

function watch2D(G) {
  if (box) return; canvas(); G._tvHold = true; G.input?.releaseLock?.();
  G.ui.open('sheet'); B.watching = true; tvChan = 'news';
  if (!B.seg) nextSegment(G); else if (B.line) G.voices?.say({ id: 'tv:' + B.line.sp.k, name: B.line.sp.name, fem: B.line.sp.fem }, B.line.text, { interrupt: true });
  box = el('div', { id: 'tvwatch', role: 'dialog', 'aria-label': 'Republic Television', style: { position: 'fixed', inset: '0', zIndex: 58, background: 'radial-gradient(ellipse at center, rgba(20,16,10,.7), rgba(0,0,0,.92))', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '10px', padding: '12px' } });
  const tv = el('div', { style: { width: 'min(96vw, 160vh)', aspectRatio: '16/9', maxHeight: '74vh', background: '#000', border: '14px solid #121214', borderRadius: '10px', boxShadow: '0 30px 80px #000, inset 0 0 0 1px #2a2a2e', overflow: 'hidden', position: 'relative' } });
  cv.style.cssText = 'width:100%;height:100%;display:block';
  const sportScreen = el('div', { style: { width: '100%', height: '100%', display: 'none' } });
  tv.append(cv, sportScreen);
  const cap = el('div', { 'aria-live': 'polite', style: { minHeight: '44px', maxWidth: 'min(96vw, 160vh)', width: '100%', color: '#f0e6d2', font: '15px/1.4 Georgia, serif', textAlign: 'center' } });

  const chRow = el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'center', maxWidth: 'min(96vw, 160vh)' } });
  const chBtns = new Map();
  let chTimer = null;
  const clearChTimer = () => { if (chTimer) { clearInterval(chTimer); chTimer = null; } };
  box._clearChTimer = clearChTimer;
  const selectChannel = (id) => {
    tvChan = id;
    clearChTimer();
    for (const [k, btn] of chBtns) btn.className = 'btn small' + (k === id ? ' primary' : '');
    if (id === 'news') {
      cv.style.display = 'block'; sportScreen.style.display = 'none'; cap.style.display = 'block';
    } else {
      G.voices?.stop?.();
      cv.style.display = 'none'; sportScreen.style.display = 'block'; cap.style.display = 'none';
      const def = TV_CHANNELS.find((c) => c.id === id);
      if (def) {
        renderSportsChannel(G, def, sportScreen);
        chTimer = setInterval(() => {
          if (!box || !box.isConnected || tvChan !== id) { clearChTimer(); return; }
          renderSportsChannel(G, def, sportScreen);
        }, 1000);
      }
    }
  };
  for (const c of TV_CHANNELS) {
    const b = el('button', { type: 'button', class: 'btn small' + (c.id === 'news' ? ' primary' : ''), onclick: () => selectChannel(c.id) }, c.ch + ' · ' + c.name);
    chBtns.set(c.id, b); chRow.append(b);
  }

  const bar = el('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' } },
    el('button', { type: 'button', class: 'btn small', onclick: () => { if (tvChan !== 'news') selectChannel('news'); G.voices?.stop?.(); nextSegment(G); } }, 'Next story'),
    el('button', { type: 'button', class: 'btn small', onclick: () => import('../ui/papers.js').then((m) => { stopNews(G); m.openPapers(G); }) }, 'The papers (N)'),
    el('button', { type: 'button', class: 'btn small', onclick: () => import('./docket.js').then((m) => m.toggleDocket(G, 'committee')) }, 'Docket (J)'),
    el('button', { type: 'button', class: 'btn small', onclick: () => stopNews(G) }, 'Leave (Esc)'));
  box.append(tv, cap, chRow, bar); document.body.append(box);
  box.tabIndex = -1; box.focus();
  box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') stopNews(G); });
  B.cap = cap;
}
export function stopNews(G) { if (ST?.live) { leaveAir(G); return; } if (!box) return; B.watching = false; G._tvHold = false; G.voices?.stop?.(); box.remove(); box = null; B.cap = null; G.ui.close('sheet'); }

export function startNewsdesk(G) {
  if (G._news) return; G._news = true;
  try { buildSets(G); } catch (e) { console.warn('tv sets', e); }
  let last = 0;
  const loop = (now) => {
    requestAnimationFrame(loop);
    const P = G.player?.body?.pos, near = P && SETS.some((S) => Math.hypot(P.x - S.x, P.z - S.z) < 14 && Math.abs(P.y - (Y + 1)) < 3);
    // on the air whether or not anyone is in the room: off screen the talk still moves on, only the picture is not drawn
    if (!G.ready) return;
    if (now - last < (B.watching ? 33 : near ? 160 : 500)) return; last = now;
    if (!B.watching && !near) { try { tickBroadcast(G, now); } catch (e) { console.warn('news', e); } return; }
    if (ST?.live) { try { tickBroadcast(G, now); airFrame(G, now); } catch (e) { console.warn('news', e); } return; }
    try { tickBroadcast(G, now); draw(G, now); if (tex) tex.needsUpdate = true; } catch (e) { console.warn('news', e); }
    if (B.cap) { const l = B.line, p = B.prev && now < B.prev.until ? B.prev : null; B.cap.replaceChildren(...[p, l].filter(Boolean).map((x) => el('div', { style: { opacity: x === p ? 0.6 : 1 } }, el('b', { style: { color: '#c9a45c' } }, x.sp.name + (OR.originCaption(G, x.sp.name) ? ' (' + OR.originCaption(G, x.sp.name) + ')' : '') + ': '), x === p ? x.text.slice(0, Math.max(20, Math.floor(x.text.length * 0.6))) + '\u2014' : x.text))); }
  };
  requestAnimationFrame(loop);
  bus.on('newday', () => { B.seg = null; B.topicI = 0; });
}
export const _B = B;
export const _ST = () => ST;
