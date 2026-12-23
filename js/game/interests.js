// The world behind a bill. Every bill touches trades and the towns that live on them: the mills upriver, the yards at
// Vlissingen, the seams at Coalport, the grain at the Calder junctions. The bodies with money and a view (ORGS, in
// ticker.js) put money behind a bill or against it on every working day it is live. They spend it where it can move
// votes: in the states their people live in, in the states the bill helps or costs, and on the members still making
// up their minds. The most money can do to a seat is about a third of what a whip can do, and both sides spend.
// Their people testify at the committee, one witness for and one against at the witness table beside the department's
// own. They also wait in the Rotunda to ask members for their votes. A lobbyist can offer a contribution to your
// campaign. It is filed with the Clerk and the Ledger prints it. Take it and they expect your vote; vote the other way
// and they say so in print. The papers take their lines: the Ledger with the counting-houses, the Courier against the
// government, the Record with it, and the home paper with its own state. All of it is on the phone, under Markets:
// The interests.
import { el, bus, clamp, rng, lastName } from '../util.js';
import { ORGS, orgsOf, orgStance, HOOK } from '../ui/ticker.js';
import { SECTORS } from './economy.js';
import { argsOf } from './lawbook.js';
import { BAND } from './state.js';
import { randomLook } from '../actors/rig.js';
import { faceTo } from './lessonrun.js';

const PULL = 0.035;   // the most the money can move one seat
const fmtG = (n) => '\u0192\u00a0' + Math.round(Math.abs(n)).toLocaleString('en-US');
const fmtN = (n) => Math.round(n).toLocaleString('en-US');
const cap = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');
const low = (t) => (t && /^[A-Z][a-z]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t || '');
const pick = (r, a) => (a && a.length ? a[Math.floor(r() * a.length)] : '');
const listOf = (a) => (a.length < 2 ? a[0] || '' : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
const hourOf = (G) => (((G.clock.minute % 1440) + 1440) % 1440) / 60;
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const share = (v) => { const p = Math.round(Math.abs(v) * 100); return p < 1 ? 'a little' : `${NUM[p] || p} in a hundred`; };
// a body's name in the middle of a sentence
export const nameOf = (o) => (/^The /.test(o.n) ? 'the ' + o.n.slice(4) : /Association|Society|Union|Combine|Chamber/.test(o.n) ? 'the ' + o.n : o.n);

// where each body's people are (read from what each state lives by), the trade it speaks for, and the one it sends
const HOME = {
  freight: /rail|junction|passes through|upriver/i, under: /insurance|bank|commercial/i, grange: /grain|corn|hogs|dairy|cattle|orchard|marsh/i,
  ordnance: /shipyard|arms|steel|foundr/i, liberties: /universit|press/i, sheriffs: /cattle|conservative|forty days|delta|swing/i,
  teamsters: /dock|port|union|passes through/i, chamber: /commercial|market town|bank|insurance/i,
};
const TRADE = { freight: 'ship', grange: 'farm', ordnance: 'arms', liberties: 'print', teamsters: 'dock', chamber: 'town' };
const OWN_HANDS = { under: [6, 'clerks and agents'], sheriffs: [3, 'sheriffs and deputies'] };   // thousands in the whole Republic
const HANDS_WORD = { ship: 'railwaymen and bargemen', farm: 'farming families', arms: 'hands at the works', print: 'printers, clerks and teachers', dock: 'dockmen and carters', town: 'shopkeepers and their staff' };
const ROLE = {
  freight: (st) => `General Manager of the ${st} Barge and Rail Company`,
  under: (st) => `Chief Underwriter of the ${st} Mutual Assurance`,
  grange: (st) => `Master of the ${st} State Grange`,
  ordnance: (st) => `Works Manager of the ${st} Ordnance Works`,
  liberties: (st) => `Counsel to the Liberties Society in ${st}`,
  sheriffs: (st, county) => `Sheriff of ${county} County, ${st}`,
  teamsters: (st) => `Secretary of the ${st} Dockmen\u2019s Local`,
  chamber: (st) => `President of the ${st} Chamber of Commerce`,
};
const AGENT = ['Counsel', 'Legislative Agent', 'Secretary for Public Affairs', 'Agent in the capital'];
const BIZ = ['chamber', 'under', 'freight'];
const FF = ['Ada', 'Aisling', 'Amina', 'Anneliese', 'Astrid', 'Beatrix', 'Bronwen', 'Camille', 'Cerys', 'Cordelia', 'Delphine', 'Edith', 'Elske', 'Femke', 'Greta', 'Hester', 'Imogen', 'Isolde', 'Johanna', 'Liesbeth', 'Margriet', 'Maud', 'Nora', 'Ottilie', 'Rosalind', 'Saskia', 'Thea', 'Ursula', 'Vera', 'Wilhelmina'];
const FM = ['Ambrose', 'Anton', 'Arjen', 'August', 'Bastiaan', 'Bertrand', 'Bram', 'Caleb', 'Callum', 'Caspar', 'Cornelis', 'Desmond', 'Everett', 'Floris', 'Gideon', 'Hendrik', 'Jasper', 'Joost', 'Lucien', 'Matthias', 'Niels', 'Oswin', 'Pieter', 'Quentin', 'Rutger', 'Silas', 'Thaddeus', 'Valentijn', 'Willem', 'Lorcan'];
function person(G, key) {
  const r = rng(key), lN = ((G.seed.namePool || {}).last || ['Vos', 'Brandt', 'Hoorn']).filter((n) => !/Taylor/.test(n));
  const fem = r() < 0.45, name = `${pick(r, fem ? FF : FM)} ${pick(r, lN)}`;
  return { fem, name, seed: 52000 + Math.floor(r() * 40000), r, county: pick(r, lN) };
}

const STATES = (G) => G.seed.states || [];
export function homesOf(G, k) {
  const re = HOME[k], L = STATES(G).filter((x) => re && re.test(x.note || '')).map((x) => x.n);
  return L.length ? L : STATES(G).slice().sort((a, b) => (b.seats || 0) - (a.seats || 0)).slice(0, 3).map((x) => x.n);
}
const noteOf = (G, n) => STATES(G).find((x) => x.n === n)?.note || '';
const homePaper = (G) => { const st = G.career.s.officeState || G.seed.you?.state || 'the district', town = G.seed.you?.town || ''; return town ? `The ${town} Courier` : `The ${st} Gazette`; };

// what a bill touches, read from the lawbook (an old bill is read from its title, as its debaters read it)
export function viewOf(G, b) {
  const C = G.career; b ||= C.s.bill; if (!b) return null;
  let V = b; try { V = argsOf(C, b) || b; } catch (e) { /* an old bill with nothing to read: what it carries itself */ }
  const fx = C.s.billFx?.[b.title]?.fx || V.fx || {};
  return { b, V, gain: V.gain || [], lose: V.lose || [], fx, does: V.does || '', f: V.orgsFor || [], a: V.orgsAgainst || [], args: V.args || { pro: [], con: [], ask: [] } };
}
HOOK.sides = (G, b) => { const v = viewOf(G, b); return v ? { f: v.f, a: v.a } : null; };

// how many of a body's people in a state, and what they are called
function handsOf(G, k, place) {
  const t = TRADE[k], own = OWN_HANDS[k], E = G.career.s.eco;
  const natK = t ? (E?.sec?.[t]?.jobs ?? SECTORS[t]?.jobs ?? 0) : own ? own[0] : 0;
  const homes = homesOf(G, k), pop = (n) => STATES(G).find((x) => x.n === n)?.pop || 1;
  const pool = homes.includes(place) ? homes : [...homes, place], tot = pool.reduce((a, n) => a + pop(n), 0) || 1;
  return { n: Math.max(200, Math.round(natK * 1000 * pop(place) / tot / 100) * 100), word: t ? HANDS_WORD[t] : own ? own[1] : 'members' };
}
// the state a body speaks from on a bill: one of its own that the bill helps (or costs), else the first of either
function placeOf(G, k, V, side) {
  const homes = homesOf(G, k), L = side > 0 ? V.gain : V.lose;
  return L.find((x) => homes.includes(x)) || homes.find((x) => !(side > 0 ? V.lose : V.gain).includes(x)) || L[0] || homes[0] || 'the coast';
}

// ------------------------------------------------------------------ the record of the money on the bill before the House
export function lobbyOf(G) {
  const s = G.career.s, b = s.bill;
  if (!s.lobby || (b && s.lobby.bill !== b.id)) s.lobby = { bill: b?.id ?? null, title: b?.title || '', spent: {}, press: {}, lines: [], met: {}, cold: {}, ads: {} };
  s.contribs ||= [];
  return s.lobby;
}
const live = (s) => !!s.bill && !s.whip?.result && (!s.bill.stage || ['committee', 'floor', 'vote'].includes(s.bill.stage));
function targetsOf(G, o, sg, V) {
  const swing = STATES(G).filter((x) => /swing/i.test(x.note || '')).map((x) => x.n);
  return [...new Set([...(sg > 0 ? V.gain : V.lose), ...homesOf(G, o.k), ...swing])].slice(0, 5);
}

// every working morning: each body with a side spends, the biggest makes the Ledger, and one paper takes its line
function daily(G) {
  const C = G.career, s = C.s, b = s.bill;
  try { faith(G); } catch (e) { console.warn('lobby faith', e); }
  if (!b || s.weekend || !live(s)) return;
  const L = lobbyOf(G), V = viewOf(G, b), r = rng('lobby:' + s.day + ':' + b.id), st = orgStance(G);
  let top = null;
  for (const o of st.filter((x) => Math.abs(x.backing) > 12)) {
    const sg = Math.sign(o.backing), amt = Math.round(Math.abs(o.backing) * (5 + r() * 7) / 10) * 10, tg = targetsOf(G, o, sg, V);
    o.rec.spent += amt; L.spent[o.k] = (L.spent[o.k] || 0) + amt;
    for (const n of tg) L.press[n] = clamp((L.press[n] || 0) + sg * amt / (24000 * tg.length), -PULL, PULL);
    if (!top || amt > top.amt) top = { o, amt, tg };
  }
  if (top) {
    C.wire(`${top.o.n} spends ${fmtG(top.amt)} ${top.o.backing > 0 ? 'for' : 'against'} the ${b.title}, in ${listOf(top.tg.slice(0, 2))}`, 'The Capitol Ledger');
    C.nudge?.('mood', top.o.backing > 0 ? 0.15 : -0.15);
  }
  const quiet = st.find((o) => Math.abs(o.backing) < 6);
  if (quiet && r() < 0.35) C.wire(`${quiet.n} stays out of the ${b.title}: \u201cnot our quarrel\u201d`, 'The Republic Record');
  try { paperLine(G, V); } catch (e) { console.warn('lobby papers', e); }
  try { adsAgainst(G, V); } catch (e) { console.warn('lobby ads', e); }
}
function paperLine(G, V) {
  const C = G.career, s = C.s, b = V.b, L = lobbyOf(G), you = G.seed.you || {}, st = orgStance(G);
  const sum = (sg) => st.filter((o) => Math.sign(o.backing) === sg).reduce((a, o) => a + (L.spent[o.k] || 0), 0), forM = sum(1), agM = sum(-1);
  const govP = G.isHead ? you.party : (s.headParty || G.seed.head?.party), govFor = govP ? b.party === govP : true;
  const home = s.officeState || you.state, hp = homePaper(G), k = ['ledger', 'courier', 'record', 'home'][(s.day + (b.id || 0)) % 4];
  let paper, h;
  if (k === 'ledger') {
    const net = st.filter((o) => BIZ.includes(o.k)).reduce((a, o) => a + o.backing, 0); paper = 'The Capitol Ledger';
    h = net > 10 ? `The counting-houses want the ${b.title}, and have put ${fmtG(forM)} behind it` : net < -10 ? `Business turns on the ${b.title}: ${fmtG(agM)} spent against it so far` : `The money is split on the ${b.title}: ${fmtG(forM)} for it, ${fmtG(agM)} against`;
  } else if (k === 'courier') {
    paper = 'The Commonwealth Courier'; const big = st.slice().sort((x, y) => (L.spent[y.k] || 0) - (L.spent[x.k] || 0))[0];
    h = govFor ? `Follow the money on the ${b.title}${big && L.spent[big.k] ? `: ${fmtG(L.spent[big.k])} of it from ${nameOf(big)}` : ''}` : `The ${b.title} ${V.does || 'is overdue'}, whatever the government says`;
  } else if (k === 'record') {
    paper = 'The Republic Record'; h = govFor ? `The ${b.title} ${V.does || 'is sound'}, and the House should carry it` : `The government has its doubts about the ${b.title}`;
  } else {
    paper = hp; h = V.gain.includes(home) ? `${home} would do well out of the ${b.title}` : V.lose.includes(home) ? `${home} pays for the ${b.title}` : `What the ${b.title} means for ${home}: not much`;
  }
  C.wire(h, paper); L.lines.unshift({ d: s.day, paper, h }); if (L.lines.length > 10) L.lines.length = 10;
}
// a body you turned away, with money to spend, buys space against you once you vote against it
function adsAgainst(G, V) {
  const C = G.career, s = C.s, b = V.b, L = lobbyOf(G), you = G.seed.you || {};
  if (s.myVoteFor !== b.id || !s.myVote || s.myVote === 'u') return;
  for (const [k] of Object.entries(L.cold || {})) {
    const o = orgStance(G).find((x) => x.k === k); if (!o || L.ads[k] || o.purse < 45) continue;
    if ((s.myVote === 'y') === (o.backing > 0)) continue;
    L.ads[k] = s.day; C.nudge('approval', -0.4, 0, 100);
    C.wire(`${o.n} buys space against ${you.name} in ${s.officeState || you.state} over the ${b.title}`, homePaper(G));
  }
}
// a contribution taken is judged on the vote (or the signature) it was given for
function faith(G) {
  const C = G.career, s = C.s, you = G.seed.you || {};
  for (const c of s.contribs || []) {
    if (c.fate) continue;
    let v = null;
    if (c.how === 'vote') {
      if (s.myVoteFor === c.bill && s.myVote && s.myVote !== 'u' && (s.bill?.id !== c.bill || s.whip?.result)) v = (s.myVote === 'y') === (c.side > 0) ? 1 : -1;
      else if (s.cmteReport?.id === c.bill && ['aye', 'no'].includes(s.cmteReport.me) && (s.bill?.id !== c.bill || s.bill.stage !== 'committee')) v = (s.cmteReport.me === 'aye') === (c.side > 0) ? 1 : -1;
    } else {
      const st = (s.statute || []).find((x) => x.title === c.title && /signed|veto/.test(x.fate || ''));
      if (st) v = (st.fate === 'signed') === (c.side > 0) ? 1 : -1;
    }
    if (v == null) { if (s.day - c.day > 40) c.fate = 'lapsed'; continue; }
    const o = ORGS.find((x) => x.k === c.k) || { n: c.org, k: c.k };
    c.fate = v > 0 ? 'kept' : 'broken'; c.fateDay = s.day;
    if (v > 0) { C.note(`Kept faith with ${o.n} on the ${c.title}.`); C.wire(`${o.n} thanks ${you.name} for the vote on the ${c.title}`, 'The Capitol Ledger'); }
    else {
      C.nudge('approval', -1, 0, 100); C.nudge('standing', -0.5, 0, 100); orgsOf(G)[c.k].burned = s.day;
      C.wire(`${o.n} turns on ${you.name}: \u201cwe were given to understand otherwise on the ${c.title}\u201d`, 'The Capitol Ledger');
      C.note(`${o.n} says you took their money and went against them on the ${c.title}.`);
    }
  }
}

// ------------------------------------------------------------------ the House: what the money does to a seat
// (state.js reads s.lobby.press itself; this is for the page that says how many seats the money has moved)
function movedIn(G, n) {
  const H = G.career.house; if (!H?.seats || typeof H.pull !== 'function') return 0;
  let k = 0;
  H.seats.forEach((st, i) => {
    if (st.state !== n) return;
    const l = H.lean[i] + (H.bias?.[i] || 0), m = l + H.pull(i), a = l > BAND ? 1 : l < -BAND ? -1 : 0, c = m > BAND ? 1 : m < -BAND ? -1 : 0;
    if (a !== c) k++;
  });
  return k;
}

// ------------------------------------------------------------------ the witnesses at the hearing
const WIT = new Map();
export function witnessesOf(G, b) {
  if (!b || b.oversight || !b.title) return [];
  const key = (b.id ?? 'x') + ':' + b.title; if (WIT.has(key)) return WIT.get(key);
  const V = viewOf(G, b), st = orgStance(G, b), out = [];
  for (const sg of [1, -1]) {
    const named = (sg > 0 ? V.f : V.a).map((k) => st.find((o) => o.k === k)).filter(Boolean);
    const o = named[0] || st.filter((x) => Math.sign(x.backing) === sg && Math.abs(x.backing) > 12).sort((x, y) => Math.abs(y.backing) - Math.abs(x.backing))[0];
    if (!o || out.some((w) => w.org.k === o.k)) continue;
    const place = placeOf(G, o.k, V, sg), P = person(G, 'iw:' + key + ':' + sg), H = handsOf(G, o.k, place);
    const fxv = TRADE[o.k] ? V.fx[TRADE[o.k]] || 0 : 0, stake = Math.round(H.n * Math.abs(fxv) / 10) * 10;
    out.push({ side: sg, org: o, name: P.name, fem: P.fem, seed: P.seed, role: ROLE[o.k] ? ROLE[o.k](place, P.county) : `For ${o.n}`, place, hands: H.n, word: H.word, fxv, stake });
  }
  WIT.set(key, out); return out;
}
export function bioOf(G, w, b) {
  return `${w.name}, ${w.role}, testifying ${w.side > 0 ? 'for' : 'against'} the ${b.title} on behalf of ${nameOf(w.org)} (${w.org.who}). ${w.place}: ${noteOf(G, w.place)} ${fmtN(w.hands)} ${w.word} there.`;
}
// their statement to the committee
export function statement(G, w, b) {
  const V = viewOf(G, b), r = rng('ist:' + (b.id ?? b.title) + ':' + w.side), A = V.args || {}, asks = A.ask || [];
  const i0 = Math.floor(rng('iwask:' + (b.id ?? b.title))() * Math.max(1, asks.length)), ask = asks.length ? asks[(i0 + (w.side > 0 ? 0 : 1)) % asks.length] : '';
  const me = `Thank you, Chair. I am ${w.name}, ${w.role}, here for ${nameOf(w.org)}.`, who = `We speak for ${w.org.who}: in ${w.place} alone, ${fmtN(w.hands)} ${w.word}.`;
  if (w.side > 0) {
    const work = w.fxv > 0 && w.stake ? `By our own count this bill puts ${fmtN(w.stake)} more of them to work.` : V.does ? `This bill ${V.does}, and ${w.place} has waited a long time for that.` : '';
    return `${me} ${who} ${work} ${pick(r, A.pro)} We ask the committee to report it${ask ? `, and we would welcome ${ask}` : ''}.`.replace(/\s+/g, ' ');
  }
  const loss = w.fxv < 0 && w.stake ? `By our own count it costs ${fmtN(w.stake)} of them their work.` : V.lose.includes(w.place) ? `This bill ${V.does || 'does what its sponsor says it does'}, and ${w.place} is sent the bill for it.` : `This bill ${V.does || 'does what its sponsor says it does'}, and the people we speak for carry the cost of it.`;
  return `${me} ${who} ${loss} ${pick(r, A.con)} If the committee will not strike it, we ask at the least for ${ask || 'more time'}.`.replace(/\s+/g, ' ');
}
// a member's five minutes with one of them: [question, answer]
export function exchange(G, w, b, m, r) {
  const ms = m?.p?.state || 'my state', L = G.career.s.lobby, spent = L?.bill === b.id ? L.spent[w.org.k] || 0 : 0;
  const fig = spent ? `${fmtG(spent)}, Member, every guilder of it filed with the Clerk.` : 'Whatever we have spent is filed with the Clerk, Member, to the guilder.';
  const opts = w.side > 0 ? [
    [`${w.name}, your members do well out of this bill, and ${ms} pays for it. What has ${nameOf(w.org)} spent to see it through?`, `${fig} Work is not a favour. Ask the ${w.word} who would be doing it.`],
    [`${w.name}: ${fmtN(w.hands)} ${w.word} in ${w.place}. How many in ${ms}?`, `Fewer, Member, I grant you. But what ${w.place} earns it spends, and a good deal of it in ${ms}.`],
  ] : [
    [`${w.name}, how much has ${nameOf(w.org)} spent to stop this bill? Give the committee the figure.`, `${fig} ${w.place} cannot afford this bill, and we would spend twice that to say so.`],
    [`${w.name}, you say ${w.place} pays. ${ms} has paid for ${w.place} for thirty years. Why should this committee weep for it now?`, 'Because this time, Member, it is not a subsidy we are losing. It is the work itself.'],
  ];
  return pick(r, opts);
}
// to your own question at the hearing
export function answerYou(G, w, b, A) {
  const L = G.career.s.lobby, spent = L?.bill === b.id ? L.spent[w.org.k] || 0 : 0;
  const fig = spent ? `${fmtG(spent)} so far, ${A}, all of it filed with the Clerk` : `what is filed with the Clerk, ${A}, to the guilder`;
  if (w.side > 0) return `Work, ${A}. ${fmtN(w.hands)} ${w.word} in ${w.place}${w.fxv > 0 && w.stake ? `, and ${fmtN(w.stake)} more of them in work if this carries` : ''}. ${cap(nameOf(w.org))} has spent ${fig}. I will not pretend we have no interest in it. We have nothing but interest in it.`;
  return `${cap(nameOf(w.org))} is paying, ${A}: ${fig}. ${w.fxv < 0 && w.stake ? `${fmtN(w.stake)} ${w.word} in ${w.place} stand to lose their work.` : `${w.place} is sent the bill for this.`} We would be ashamed to stay at home.`;
}

// ------------------------------------------------------------------ the lobbyists in the Rotunda
const LOB = { on: [], key: '', acc: 0 };
const POSTS = [{ x: 3.4, z: 6.9 }, { x: -3.4, z: 6.9 }];
const rotY = (G) => G.B?.rooms?.find((r) => r.key === 'rotunda')?.y0 ?? 3;
function wanted(G) {
  const C = G.career, s = C.s, b = s.bill, h = hourOf(G);
  if (!b || s.weekend || !live(s) || h < 9 || h >= 17) return [];
  if (!(G.isHead || ['house', 'senate'].includes(s.office))) return [];
  const st = orgStance(G).filter((o) => Math.abs(o.backing) > 12);
  const f = st.filter((o) => o.backing > 0).sort((x, y) => y.backing - x.backing)[0], a = st.filter((o) => o.backing < 0).sort((x, y) => x.backing - y.backing)[0];
  return [f && { o: f, side: 1 }, a && { o: a, side: -1 }].filter(Boolean);
}
function spawn(G, w, i, Y) {
  const o = w.o, p0 = POSTS[i], post = { type: 'spot', key: 'lobby:' + o.k, x: p0.x, y: Y, z: p0.z, yaw: Math.atan2(-p0.x, -p0.z) };
  const P = person(G, 'lob:' + o.k), title = `${pick(P.r, AGENT)} for ${nameOf(o)}`, b = G.career.s.bill, V = viewOf(G, b), place = placeOf(G, o.k, V, w.side);
  const n = G.cast.spawn({ id: 'lobby:' + o.k, name: P.name, title, role: 'public', seed: P.seed, look: randomLook(P.seed, { fem: P.fem }), party: 'IND', x: post.x, y: Y, z: post.z, tie: 0x4a3326 });
  n.lobby = { k: o.k, side: w.side }; n.doing = 'waiting to see members';
  if (n.p) { n.p.name = P.name; n.p.role = title; n.p.lines ||= {}; n.p.lines.bio = `${P.name}, ${low(title)}. In the Rotunda to win votes ${w.side > 0 ? 'for' : 'against'} the ${b.title}, which ${V.does || 'is before the House'}; ${nameOf(o)} speaks for ${o.who}, and ${place} is where it is felt.`; }
  G.cast.summon(n, post); try { n.placeAt(post); } catch (e) { /* placed on its first step */ }
  LOB.on.push({ n, k: o.k, o, side: w.side, place, name: P.name, post, phase: 'post', t: 0 });
}
function despawn(G) { for (const R of LOB.on) { try { G.cast.remove(R.n); } catch (e) { /* gone already */ } } LOB.on = []; }
function aim(G, R, P) {
  const n = R.n; let dx = n.pos.x - P.x, dz = n.pos.z - P.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  G.cast.summon(n, { type: 'spot', key: 'lobby:aim:' + R.k + ':' + Math.round(R.t * 2), x: P.x + dx * 1.3, y: R.post.y, z: P.z + dz * 1.3, yaw: Math.atan2(-dx, -dz) });
}
function back(G, R) { lobbyOf(G).met[R.k] = G.career.s.day; R.phase = 'back'; R.t = 0; G.cast.summon(R.n, R.post); }
function step(G, R, dt, P) {
  const n = R.n, s = G.career.s; if (!n?.pos) return;
  R.t += dt;
  const d = Math.hypot(n.pos.x - P.x, n.pos.z - P.z), dy = Math.abs(n.pos.y - P.y);
  if (R.phase === 'post') {
    if (lobbyOf(G).met[R.k] === s.day || G.talking || G.ui?.busy || G.car?.driving || G.player?.state === 'seat' || dy > 2.5 || R.t < 4) return;
    if (d < 9 && G.B?.roomAt?.(P.x, P.y + 0.6, P.z)?.key === 'rotunda') {
      R.phase = 'go'; R.t = 0; aim(G, R, P); n.speak?.(2.5);
      bus.emit('bark', { npc: n, name: R.name, text: `${G.address || 'Member'} \u2014 a word? ${R.name}, for ${nameOf(R.o)}.`, why: 'work' });
    }
    return;
  }
  if (R.phase === 'go') {
    if (G.talking) return;
    if (R.t - (R.re || 0) > 2.5) { R.re = R.t; aim(G, R, P); }
    if (d < 2.2) { R.phase = 'wait'; R.t = 0; return; }
    if (R.t > 40 || d > 16) back(G, R);
    return;
  }
  if (R.phase === 'wait') { if (!G.talking && (R.t > 30 || d > 8)) back(G, R); return; }
  if (R.phase === 'back' && Math.hypot(n.pos.x - R.post.x, n.pos.z - R.post.z) < 0.8) { R.phase = 'post'; R.t = 0; }
}
function lobbyTick(G, dt) {
  LOB.acc += dt; if (LOB.acc < 0.25) return; const dd = LOB.acc; LOB.acc = 0;
  const P = G.player?.body?.pos; if (!P || !G.cast || !G.career?.s) return;
  if (G.talking && LOB.on.some((R) => R.n === G.talking)) return;
  const Y = rotY(G), far = Math.hypot(P.x, P.z) > 60 || Math.abs(P.y - Y) > 8;
  const W = far ? [] : wanted(G), key = W.map((w) => w.o.k + w.side).join(',') + ':' + (G.career.s.bill?.id ?? '');
  if (key !== LOB.key) { despawn(G); LOB.key = key; W.forEach((w, i) => { try { spawn(G, w, i, Y); } catch (e) { console.warn('lobby spawn', e); } }); }
  for (const R of LOB.on) step(G, R, dd, P);
}
export const _lob = () => LOB;

// what they say to you
export async function talk(G, n) {
  const C = G.career, s = C.s, b = s.bill, R = LOB.on.find((x) => x.n === n); if (!R || !b) return;
  const o = R.o, V = viewOf(G, b), L = lobbyOf(G), A = G.address || 'Member', you = G.seed.you || {}, head = !!G.isHead;
  L.met[R.k] = s.day; R.phase = 'talk';
  const inCmte = b.stage === 'committee';
  const asks = head ? (R.side > 0 ? 'your signature when it reaches you' : 'your veto when it reaches you') : `your vote ${R.side > 0 ? 'for' : 'against'} it${inCmte ? ', in committee and on the floor' : ''}`;
  const stage = inCmte ? 'is in committee' : b.stage === 'floor' ? 'is on the floor' : 'comes to the vote today';
  const voted = !head && s.myVoteFor === b.id && s.myVote && s.myVote !== 'u' ? s.myVote : null;
  const took = () => (s.contribs || []).find((c) => c.k === o.k && c.bill === b.id);
  const burned = (orgsOf(G)[o.k].burned ?? -99) > s.day - 30;
  let line = burned ? `\u201c${A}. ${R.name}, for ${nameOf(o)}. You will forgive me if I keep this short. We have not forgotten the last time.\u201d`
    : voted ? ((voted === 'y') === (R.side > 0) ? `\u201c${A}. ${R.name}, for ${nameOf(o)}. You are with us on the ${b.title}. I came to say that we know it, and so do our people in ${R.place}.\u201d` : `\u201c${A}. ${R.name}, for ${nameOf(o)}. You are against us on the ${b.title}. I would like ten minutes to change that before the roll.\u201d`)
    : `\u201c${A}, a word? ${R.name}, for ${nameOf(o)}: ${o.who}. The ${b.title} ${stage}. ${R.side > 0 ? `${R.place} needs it carried` : `It costs ${R.place} more than anyone in this building has admitted`}, and we would like ${asks}.\u201d`;
  const seen = new Set();
  await faceTo(G, n, async (mouth) => { try {
    for (let g = 0; g < 9; g++) {
      mouth(line); try { G.voices?.say?.(n, line.replace(/[\u201c\u201d]/g, '')); } catch (e) { /* no voice */ }
      const ch = [];
      if (!seen.has('home')) ch.push({ t: `What does it mean in ${R.place}?`, k: 'home' });
      if (!seen.has('want')) ch.push({ t: 'What exactly do you want from me?', k: 'want' });
      if (!seen.has('who')) ch.push({ t: 'Who else is paying, and how much?', k: 'who' });
      if (!took() && !burned && (head || s.office === 'house')) ch.push({ t: 'I will take a contribution to the campaign, on the record.', k: 'give' });
      if (!took() && !seen.has('no')) ch.push({ t: head ? 'My signature is not for sale. Good day.' : 'My vote is not for sale. Good day.', k: 'no' });
      ch.push({ t: 'That will be all.', k: 'bye' });
      const i = await G.ui.say({ name: R.name, role: n.title, line, choices: ch, ask: 'Or say it in your own words\u2026' });
      if (i && typeof i === 'object') {
        const LT = G.livetalk; let rep = null;
        if (LT?.up) try { rep = await LT.reply(n, `(In the Rotunda, on the ${b.title}, ${you.name} says to you:) ${i.text}`, (t) => G.ui.setLine?.(t)); } catch (e) { /* the model is busy */ }
        line = rep?.text || `\u201cI will take that back to ${nameOf(o)}, ${A}. We would still like ${asks}.\u201d`;
        continue;
      }
      const k = ch[i]?.k; if (!k || k === 'bye') break; seen.add(k);
      if (k === 'home') {
        const H = handsOf(G, o.k, R.place), fx = TRADE[o.k] ? V.fx[TRADE[o.k]] || 0 : 0, stake = Math.round(H.n * Math.abs(fx) / 10) * 10;
        const what = R.side > 0 ? (fx > 0 && stake ? `This bill puts ${fmtN(stake)} more of them to work.` : `It ${V.does || 'helps them'}.`) : (fx < 0 && stake ? `This bill costs ${fmtN(stake)} of them their work.` : `It ${V.does || 'costs them'}, and they pay for it.`);
        const where = `${V.gain.length ? `It helps ${listOf(V.gain.slice(0, 3))}` : 'It helps nobody in particular'}${V.lose.length ? `; it costs ${listOf(V.lose.slice(0, 3))}` : ''}.`;
        line = `\u201c${R.place}: ${low(noteOf(G, R.place))} ${fmtN(H.n)} ${H.word}, by our own count. ${what} ${where}\u201d`;
      } else if (k === 'want') {
        const ask = pick(rng('lask:' + b.id + ':' + o.k), V.args?.ask || []);
        line = `\u201c${cap(asks)}. ${R.side > 0 ? (ask ? `If you can get ${ask} into it, better still, but carry it either way.` : 'That is all.') : (ask ? `Failing that, ${ask}. We could live with that much.` : 'That is all.')}${s.running ? ' And we remember our friends at election time. That is not a threat; it is a ledger.' : ''}\u201d`;
      } else if (k === 'who') {
        const st = orgStance(G).filter((x) => L.spent[x.k]).sort((x, y) => (L.spent[y.k] || 0) - (L.spent[x.k] || 0));
        const side = (sg) => st.filter((x) => Math.sign(x.backing) === sg).slice(0, 3).map((x) => `${nameOf(x)}, ${fmtG(L.spent[x.k])}`);
        const fo = side(1), ag = side(-1);
        line = `\u201cIt is all with the Clerk, ${A}. For it: ${fo.length ? listOf(fo) : 'nobody yet'}. Against it: ${ag.length ? listOf(ag) : 'nobody yet'}. The papers have the same figures; the Ledger prints them every morning.\u201d`;
      } else if (k === 'give') {
        const amt = give(G, o, R, b);
        line = `\u201c${fmtG(amt)}, ${A}, to the campaign, filed with the Clerk tonight. The Ledger will print it tomorrow; we do nothing in the dark. We will be counting on ${asks}.\u201d`;
      } else if (k === 'no') {
        L.cold[o.k] = s.day; C.note(`Turned away ${o.n} on the ${b.title}.`);
        line = `\u201cNobody asked to buy it, ${A}. We asked you to listen. Good day.\u201d`;
        mouth(line); await G.ui.say({ name: R.name, role: n.title, line, choices: [{ t: 'Good day.' }] }); break;
      }
    }
  } finally { G.ui.endTalk(); } });
  back(G, R);
}
function give(G, o, R, b) {
  const C = G.career, s = C.s, you = G.seed.you || {}, amt = Math.round((200 + o.purse * 6) / 50) * 50, V = viewOf(G, b);
  s.contribs ||= []; s.contribs.unshift({ k: o.k, org: o.n, amt, day: s.day, bill: b.id, title: b.title, side: R.side, how: G.isHead ? 'sign' : 'vote', fate: null });
  if (s.contribs.length > 40) s.contribs.length = 40;
  if (s.running && s.camp) s.camp.spent = (s.camp.spent || 0) + amt; else s.funds = (s.funds ?? 100) + Math.round(amt / 10);
  C.wire(`${you.name} takes ${fmtG(amt)} from ${nameOf(o)} as the ${b.title} ${b.stage === 'committee' ? 'sits in committee' : 'nears its vote'}`, 'The Capitol Ledger');
  C.note(`Took ${fmtG(amt)} from ${o.n} for the campaign, on the record. They expect ${R.side > 0 ? 'support' : 'opposition'} on the ${b.title}.`);
  C.log(`A contribution from ${o.n}: ${fmtG(amt)}, filed with the Clerk.`, '');
  // the home paper notices when the money comes from the wrong side of home
  const home = s.officeState || you.state;
  if ((R.side > 0 && V.lose.includes(home)) || (R.side < 0 && V.gain.includes(home))) {
    C.nudge('approval', -0.6, 0, 100);
    C.wire(`Whose side is ${lastName(you.name)} on? ${home} ${R.side > 0 ? 'pays for' : 'needs'} the ${b.title}`, homePaper(G));
  }
  return amt;
}

// ------------------------------------------------------------------ the phone: the interests
export function page(G, box) {
  const C = G.career, s = C.s, b = s.bill, L = lobbyOf(G);
  const head = (t) => el('div', { class: 'm', style: { margin: '18px 2px 6px', fontSize: '11px', letterSpacing: '.14em', textTransform: 'uppercase', color: 'var(--gold)' } }, t);
  const item = (h, m, ...rest) => el('div', { class: 'item' }, m ? el('div', { class: 'm' }, m) : null, h ? el('div', { class: 'h' }, h) : null, ...rest);
  const note = (t) => el('p', { class: 'note', style: { margin: '4px 0 0' } }, t);
  const bar = (x) => { x = clamp(x, -1, 1); return el('div', { style: { height: '5px', background: 'rgba(255,255,255,.08)', borderRadius: '3px', margin: '6px 0 2px', position: 'relative' } }, el('i', { style: { position: 'absolute', top: 0, bottom: 0, left: x >= 0 ? '50%' : (50 + x * 50) + '%', width: Math.abs(x) * 50 + '%', background: x >= 0 ? '#5e9c62' : '#b0493d', borderRadius: '3px' } })); };
  if (!b) { box.append(item('No bill before the House', 'The interests')); return; }
  const V = viewOf(G, b), stage = !b.stage || b.stage === 'vote' ? 'on its vote day' : b.stage === 'committee' ? `in committee, day ${b.stageDay} of ${b.plan?.committee}` : `in floor debate, day ${b.stageDay} of ${b.plan?.floor}`;
  box.append(item(`The world behind the ${b.title}`, `${stage}${b.sponsor ? ` \u00b7 ${b.sponsor}${b.state ? ' of ' + b.state : ''}` : ''}`,
    note(`It ${V.does || 'does what its sponsor says'}. Below: the trades it touches, the states where it lands, who is spending on it and which way, who testifies, what the papers make of it, and your own account.`)));
  // the trades
  box.append(head('The trades it touches'));
  const fx = Object.entries(V.fx || {}).filter(([k, v]) => SECTORS[k] && v);
  if (!fx.length) box.append(item(null, null, note('No trade feels it directly: it works through the treasury, the courts and the counties.')));
  for (const [k, v] of fx) {
    const S = SECTORS[k], jobs = Math.round((s.eco?.sec?.[k]?.jobs ?? S.jobs)) * 1000, d = Math.round(jobs * Math.abs(v) / 100) * 100;
    box.append(item(`${S.t}: ${v > 0 ? 'gains' : 'loses'} ${share(v)} of its trade`, `${fmtN(jobs)} at work in the Republic${d ? ` \u00b7 about ${fmtN(d)} jobs ${v > 0 ? 'made' : 'lost'}` : ''}`, bar(v * 12)));
  }
  // the states
  box.append(head('Where it lands'));
  const where = (n, sg) => { const m = movedIn(G, n), p = L.press[n] || 0;
    return item(`${n}: ${sg > 0 ? 'it gains' : 'it pays'}`, noteOf(G, n), p ? note(`The money spent here leans its seats ${p > 0 ? 'toward aye' : 'toward no'}${m ? `: ${NUM[m] || m} seat${m === 1 ? '' : 's'} moved by it` : ', not yet enough to move a vote'}.`) : null); };
  for (const n of V.gain) box.append(where(n, 1));
  for (const n of V.lose) box.append(where(n, -1));
  if (!V.gain.length && !V.lose.length) box.append(item(null, null, note('It falls on the whole Republic alike.')));
  // the money
  box.append(head('Who is spending, and which way'));
  for (const o of orgStance(G).sort((a, c) => Math.abs(c.backing) - Math.abs(a.backing))) {
    const w = o.backing > 12 ? 'for it, and paying' : o.backing < -12 ? 'against it, and paying' : 'staying out of it';
    box.append(item(`${o.n}: ${w}`, `${o.who} \u00b7 ${fmtG(L.spent[o.k] || 0)} on this bill \u00b7 ${fmtG(o.rec.spent)} this session`, bar(o.backing / 100)));
  }
  // the hearing
  const IW = witnessesOf(G, b);
  if (IW.length) {
    box.append(head(b.stage === 'committee' || !b.stage ? 'At the hearing' : 'They testified'));
    for (const w of IW) box.append(item(`${w.name}, ${w.role}`, `${w.side > 0 ? 'For the bill' : 'Against the bill'} \u00b7 for ${nameOf(w.org)}`, note(`\u201c${statement(G, w, b)}\u201d`)));
    if (b.stage === 'committee') box.append(note('They sit at the witness table in the committee room, beside the department\u2019s witness, while the bill is in committee. You can question them when the Chair gives you your five minutes.'));
  }
  // the papers
  if (L.lines.length) { box.append(head('What the papers say')); for (const x of L.lines.slice(0, 6)) box.append(item(x.h, `${x.paper} \u00b7 day ${x.d}`)); }
  // you
  box.append(head('Your own account'));
  const mine = (s.contribs || []).slice(0, 8);
  if (!mine.length) box.append(item(null, null, note('You have taken nothing from any of them.')));
  for (const c of mine) box.append(item(`${fmtG(c.amt)} from ${c.org}`, `day ${c.day} \u00b7 the ${c.title} \u00b7 ${c.fate === 'kept' ? 'you kept faith with them' : c.fate === 'broken' ? 'you went against them, and they said so' : c.fate === 'lapsed' ? 'it never came to a vote of yours' : `they expect your ${c.how === 'sign' ? (c.side > 0 ? 'signature' : 'veto') : c.side > 0 ? 'support' : 'opposition'}`}`));
  box.append(note('Every contribution is filed with the Clerk and printed in the Ledger. Take one and the body that gave it expects your vote; vote the other way and they say so in print. Lobbyists wait in the Rotunda on sitting days, nine to five.'));
}

// ------------------------------------------------------------------ started with the world
export function startInterests(G) {
  HOOK.day = daily;
  G.tickers?.push((dt) => { try { lobbyTick(G, dt); } catch (e) { console.warn('lobby', e); } });
}
