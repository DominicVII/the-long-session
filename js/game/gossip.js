// Gossip: the republic talks about itself. Real things that happen in the world (a bill moving, a vote, the price of
// bread, a Pong League result, a shop's trade, a scandal, the weather, the wire) seed gossip items. Each item starts with
// the few people closest to it and then travels person to person along the social ties (ties.js), the same party, the same
// workplace, the same neighbourhood, coloured a little by whoever passes it on. Nobody is the protagonist: people talk
// about their own lives, their colleagues, bills, prices, sport and neighbours, and name the player only when the event
// itself is about the player. Pairs and small groups of people standing together talk out loud through the day, in step
// with the world clock (morning rush, lunch, afternoon business, evening wind-down), and when you walk near a pair that is
// talking you overhear a faint line above them. Ask anyone what they have heard and they tell you, and who told them.
import * as THREE from 'three';
import { rng, bus, clamp } from '../util.js';
import * as GS from './generative_speech.js';   // JAP-88

const MAX_ITEMS = 20, MAX_KNOW = 28, MAX_BYTES = 11500;
const first = (s) => String(s || '').split(' ')[0];
const keyOf = (n) => String(n?.id ?? n?.p?.id ?? n?.name ?? '');
const nm = (n) => n?.p?.name || n?.name || 'someone';
const pick = (r, a) => a[Math.floor(r() * a.length)];
const clip = (t, n = 150) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).replace(/[\s,;:]+\S*$/, '') + '…' : t; };
const hourOf = (G) => ((((G.clock?.minute ?? 720) % 1440) + 1440) % 1440) / 60;

// ---- the day, by the world clock
export function phaseOf(G) {
  const h = hourOf(G);
  if (h < 6.5 || h >= 22.5) return { k: 'night', rate: 0.06, gap: 9 };
  if (h < 9.5) return { k: 'morning', rate: 0.62, gap: 3.2 };
  if (h < 11.5) return { k: 'forenoon', rate: 0.4, gap: 4.2 };
  if (h < 13.5) return { k: 'lunch', rate: 0.72, gap: 3 };
  if (h < 17) return { k: 'afternoon', rate: 0.46, gap: 4 };
  if (h < 19.5) return { k: 'evening', rate: 0.6, gap: 3.4 };
  return { k: 'nightfall', rate: 0.32, gap: 5 };
}
const PHASE_TOPICS = {
  morning: ['weather', 'bread', 'trade', 'work', 'news'],
  forenoon: ['bill', 'vote', 'trade', 'work', 'news'],
  lunch: ['bread', 'league', 'neighbour', 'news', 'shop'],
  afternoon: ['bill', 'vote', 'trade', 'shop', 'election'],
  evening: ['league', 'shop', 'scandal', 'weather', 'neighbour'],
  nightfall: ['league', 'weather', 'scandal', 'neighbour'],
  night: ['weather', 'neighbour'],
};

// ---- state (bounded)
function S(G) {
  const s = G.career.s, g = (s.gossip ||= { v: 1, seq: 0, items: [], seen: {} });
  g.items ||= []; g.seen ||= {}; return g;
}
export function gossipBytes(G) { try { return JSON.stringify(G.career?.s?.gossip || {}).length; } catch (e) { return 0; } }
function bound(G) {
  const g = S(G), day = G.career.s.day;
  g.items = g.items.filter((it) => day - it.d <= 6);
  g.items.sort((a, b) => (b.d - a.d) || (b.h - a.h));
  if (g.items.length > MAX_ITEMS) {
    // keep the newest, but never drop the last item of a kind (bills, bread, the League, shops...) while there is room
    const keep = g.items.slice(0, MAX_ITEMS), rest = g.items.slice(MAX_ITEMS);
    for (const it of rest) { if (keep.some((x) => x.k0 === it.k0)) continue; const kinds = {}; keep.forEach((x) => kinds[x.k0] = (kinds[x.k0] || 0) + 1); const j = keep.map((x, i) => i).reverse().find((i) => kinds[keep[i].k0] > 1); if (j != null) keep[j] = it; }
    g.items = keep;
  }
  for (const it of g.items) { const ks = Object.keys(it.k); if (ks.length > MAX_KNOW) { ks.sort((a, b) => it.k[b][1] - it.k[a][1]); for (const x of ks.slice(MAX_KNOW)) delete it.k[x]; } }
  for (const [k, d] of Object.entries(g.seen)) if (day - d > 8) delete g.seen[k];
  let guard = 0;
  while (gossipBytes(G) > MAX_BYTES && guard++ < 40) {
    const big = g.items.slice().sort((a, b) => Object.keys(b.k).length - Object.keys(a.k).length)[0];
    if (big && Object.keys(big.k).length > 6) { const ks = Object.keys(big.k).sort((a, b) => big.k[a][1] - big.k[b][1]); for (const x of ks.slice(0, 3)) delete big.k[x]; }
    else if (g.items.length > 3) { const kinds = {}; g.items.forEach((x) => kinds[x.k0] = (kinds[x.k0] || 0) + 1); const j = g.items.map((x, i) => i).reverse().find((i) => kinds[g.items[i].k0] > 1); g.items.splice(j ?? g.items.length - 1, 1); } else break;
  }
}

// ---- who is in the world, for gossip's purposes
function people(G) {
  const L = G.cast?.list || [];
  return L.filter((n) => n && n.state !== 'gone' && !n.child && n.id != null && (n.p?.name || n.name));
}
const circleOf = (n) => n.wset === 'esopus' ? 'town' : (n.inside || n.wset === 'in') ? 'capitol' : 'street';
function closeness(G, a, b) {
  let w = 0;
  const T = G.career.s.ties || {}, x = keyOf(a), y = keyOf(b), k = x < y ? x + '|' + y : y + '|' + x;
  if (T[k]) w += T[k].w / 100;
  const pa = a.p?.party || a.party, pb = b.p?.party || b.party;
  if (pa && pa === pb && pa !== 'IND') w += 0.15;
  if (a.job?.place && a.job.place === b.job?.place) w += 0.3;
  if (a.job?.hmI != null && a.job.hmI === b.job?.hmI) w += 0.25;
  if (a.p?.state && a.p.state === b.p?.state) w += 0.1;
  if (a.role === b.role) w += 0.08;
  if (circleOf(a) === circleOf(b)) w += 0.12;
  return w;
}

// ---- seeding: real world events become gossip
function playerNames(G) { const y = G.seed?.you?.name || ''; return [y, first(y)].filter((x) => x && x.length > 2); }
function involves(G, text) { const t = String(text || ''); return playerNames(G).some((p) => t.includes(p)) || /\b(Sovereign|Your Majesty)\b/.test(t); }

function seedEvents(G) {
  const s = G.career.s, g = S(G), day = s.day, out = [];
  const add = (sig, kind, text, o = {}) => { if (!text || g.seen[sig] != null) return; g.seen[sig] = day; out.push({ sig, kind, t: clip(text), ...o }); };
  const b = s.bill;
  if (b?.title) add(`bill:${b.id}:${b.stage || ''}:${s.whip?.result ? 'v' : ''}`, 'bill', `The ${b.title}${b.sponsor ? `, ${b.sponsor}'s bill,` : ''} is ${s.whip?.result ? 'through its vote' : b.stage === 'floor' ? 'headed for the floor' : b.stage === 'committee' ? 'in committee' : 'before the House'}`, { party: b.party, who: [b.sponsor, b.cosponsor].filter(Boolean), you: involves(G, b.sponsor) });
  if (s.whip?.result && b?.title) { const r = s.whip.result; add(`whip:${b.id}`, 'vote', `The House voted on the ${b.title}${r && r.aye != null ? `: ${r.aye} aye, ${r.no} no` : ''}`, { party: b.party, who: [b.sponsor].filter(Boolean) }); }
  for (const st of (s.statute || []).slice(-3)) if (st?.title && day - (st.day ?? day) <= 4) add(`stat:${st.title}`, 'vote', `The ${st.title} ${st.fate ? `was ${st.fate}` : 'is now law'}${st.aye != null ? `, ${st.aye} to ${st.no}` : ''}`, {});
  for (const h of (s.hopper || []).slice(0, 2)) if (h?.title) add(`hop:${h.id}`, 'bill', `${h.sponsor || 'Someone'} has put the ${h.title} in the hopper`, { party: h.party, who: [h.sponsor].filter(Boolean), you: involves(G, h.sponsor) });
  if (s.senateBill?.title) add(`sen:${s.senateBill.id}`, 'bill', `The Senate is on the ${s.senateBill.title}${s.senateBill.sponsor ? ` from ${s.senateBill.sponsor}` : ''}`, { party: s.senateBill.party, who: [s.senateBill.sponsor].filter(Boolean) });
  const br = Number(s.bread); if (br) add(`bread:${day}:${br.toFixed(2)}`, 'bread', br > 2.75 ? `Bread is up to ${br.toFixed(2)} a loaf` : br < 2.45 ? `Bread is down to ${br.toFixed(2)} a loaf` : `Bread is holding at ${br.toFixed(2)} a loaf`, {});
  const L = s.league, T = L?.teams;
  for (const R of (L?.results || []).filter((x) => day - x.d <= 3).slice(0, 2)) {
    const A = T?.[R.a], B = T?.[R.b]; if (!A || !B || !R.sc) continue;
    const aw = R.sc[0] > R.sc[1], w = aw ? A : B, l = aw ? B : A;
    add(`pong:${R.key || R.d + ':' + R.a + ':' + R.b}`, 'league', `The ${w.name} beat the ${l.name} ${Math.max(...R.sc)}–${Math.min(...R.sc)}${(aw ? R.pa : R.pb) ? `, with ${aw ? R.pa : R.pb} the name on everyone's lips` : ''}`, { teams: [A.st, B.st] });
  }
  for (const f of Object.values(s.town?.firms || {})) { if (!f?.name) continue; const fname = /^(the|your) /i.test(f.name) ? f.name : /^(café|bakery|apothecary|barber|grocer|butcher|tailor|chandler)$/i.test(f.name) ? `The ${f.name.toLowerCase()}` : f.name; if (f.open === false) add(`shop:${f.key}:shut:${day}`, 'shop', `${fname} is shuttered`, { who: [f.owner].filter(Boolean) }); else if (f.health < 0.7) add(`shop:${f.key}:poor:${Math.floor(day / 2)}`, 'shop', `${fname} is having a thin season`, { who: [f.owner].filter(Boolean) }); else if (f.health > 0.97) add(`shop:${f.key}:good:${Math.floor(day / 3)}`, 'shop', `${fname} is doing a roaring trade`, { who: [f.owner].filter(Boolean) }); }
  for (const p of (s.pardons || []).filter((x) => day - x.day <= 3).slice(-2)) add(`pardon:${p.id}`, 'scandal', `${p.name} was pardoned for ${p.crime}`, { who: [p.name] });
  for (const f of (s.fines || []).filter((x) => day - x.d <= 2).slice(0, 2)) add(`fine:${f.d}:${f.what}:${f.by}`, 'scandal', `Someone was stopped for ${f.what} in ${f.where}`, {});
  for (const c of (s.corridor || []).filter((x) => day - x.d <= 1).slice(0, 3)) if (c.t && !involves(G, c.t)) add(`corr:${c.d}:${clip(c.t, 40)}`, 'vote', c.t.replace(/\.$/, ''), {});
  for (const r of (s.rallies || []).filter((x) => day - x.d <= 2).slice(-1)) add(`rally:${r.d}:${r.who?.name}`, 'election', `${r.who?.name} held a rally${r.where === 'ground' ? ' at the Ground' : ''}${r.who?.race ? ` for ${r.who.race}` : ''}`, { party: r.who?.party, who: [r.who?.name].filter(Boolean), you: involves(G, r.who?.name) });
  const el = s.election; if (el?.next && el.next - day <= 30) add(`elec:${el.next}`, 'election', `The election is ${el.next - day} days off`, {});
  const wx = String(G.sky?.label || '').toLowerCase(); if (wx && wx !== 'clear') add(`wx:${day}:${wx}`, 'weather', `The ${wx} has settled in`, {});
  if ((s.flood || 0) > 0.25) add(`flood:${day}`, 'weather', `The river is up over its banks`, {});
  for (const w of (s.wire || []).filter((x) => day - x.d <= 1).slice(0, 6)) if (w.h) add(`wire:${w.d}:${clip(w.h, 50)}`, 'news', w.h.replace(/\.$/, ''), { you: involves(G, w.h) });
  for (const t of (s.streetTalk || []).filter((x) => day - x.d <= 2).slice(0, 2)) add(`street:${t.d}:${clip(t.t, 40)}`, 'neighbour', t.t.replace(/\.$/, ''), {});

  const P = people(G);
  for (const e of out) {
    const it = { id: ++g.seq, k0: e.kind, d: day, t: e.t, h: 1, k: {}, py: e.party || null, you: !!e.you };
    const named = P.filter((n) => (e.who || []).includes(nm(n)));
    let pool = P;
    if (e.kind === 'shop' || e.kind === 'neighbour') pool = P.filter((n) => circleOf(n) === 'town');
    if (e.kind === 'bill' || e.kind === 'vote') pool = P.filter((n) => circleOf(n) !== 'town').concat(P.filter((n) => circleOf(n) === 'town').slice(0, 4));
    if (e.teams) pool = P.slice().sort((a, b) => (e.teams.includes(b.p?.state) ? 1 : 0) - (e.teams.includes(a.p?.state) ? 1 : 0));
    if (!pool.length) pool = P;
    const r = rng('gseed:' + e.sig);
    const starters = [...named];
    for (const n of pool.slice().sort(() => r() - 0.5)) { if (starters.length >= 3 + Math.floor(r() * 2)) break; if (!starters.includes(n)) starters.push(n); }
    const now = day * 1440 + Math.floor(G.clock.minute % 1440);
    for (const n of starters) it.k[keyOf(n)] = [null, now, 0];
    g.items.unshift(it);
  }
  bound(G);
  return out.length;
}

// ---- spreading: person to person along social ties, with a little colouring
function spread(G, steps) {
  const g = S(G), P = people(G), day = G.career.s.day, now = day * 1440 + Math.floor(G.clock.minute % 1440);
  if (P.length < 2) return 0;
  const byKey = new Map(P.map((n) => [keyOf(n), n]));
  let moved = 0;
  for (let st = 0; st < steps; st++) for (const it of g.items) {
    const knowers = Object.keys(it.k).map((k) => byKey.get(k)).filter(Boolean);
    if (!knowers.length) continue;
    const a = knowers[Math.floor(Math.random() * knowers.length)];
    const unknown = P.filter((b) => b !== a && !it.k[keyOf(b)]);
    const near = unknown.filter((b) => Math.hypot(b.pos.x - a.pos.x, b.pos.z - a.pos.z) < 14 && Math.abs(b.pos.y - a.pos.y) < 3);
    const social = unknown.filter((b) => closeness(G, a, b) > 0.2);
    const cand = near.length && Math.random() < 0.6 ? near : social.length ? social : near;
    if (!cand.length) continue;
    const scored = cand.map((b) => ({ b, w: closeness(G, a, b) + (near.includes(b) ? 0.3 : 0) + Math.random() * 0.3 })).sort((x, y) => y.w - x.w);
    if (scored[0].w < 0.15) continue;
    const b = scored[0].b;
    it.k[keyOf(b)] = [keyOf(a), now, (it.k[keyOf(a)]?.[2] || 0) + 1];
    it.h = Math.min(3, it.h + 0.05); moved++;
    // b hears a's telling, coloured by a's own side, and weighs it: it can move b's mind and the tie between them
    try { G.minds?.peerHear?.(b, a, `${it.t}${/[.!?…”]$/.test(it.t) ? '' : '.'}${partyColour(G, a, it)}`, { surface: 'gossip', subj: it.k0 }); } catch (e) { console.warn('peer gossip', e); }
  }
  return moved;
}

// ---- colour: how this person tells it, by party
function partyColour(G, n, it) {
  const p = n.p?.party || n.party; if (!it.py || !p || p === 'IND') return '';
  const same = p === it.py, r = rng('pc' + it.id + keyOf(n));
  if (it.k0 === 'bill' || it.k0 === 'vote') return same ? pick(r, [' And about time, if you ask me.', ' Our people have done well by it.']) : pick(r, [' I do not trust the lot behind it.', ' We will see what it costs us.']);
  if (it.k0 === 'election') return same ? ' I hope they carry it.' : '';
  return '';
}
const TELL = {
  bill: ['Have you heard?', 'Did you see?'], vote: ['Did you hear how it went?', 'They voted, you know.'], bread: ['Have you been to the baker?', 'Prices again.'],
  league: ['Did you see the match?', 'Were you at the Ground?'], shop: ['Did you notice?', 'Have you been past?'], scandal: ['You did not hear this from me.', 'People are saying'],
  weather: ['What weather, eh?', 'Did you get caught in it?'], election: ['Have you heard?', 'They say'], news: ['Did you read the paper?', 'It was on the wire:'], neighbour: ['Have you heard about the street?', 'You know what happened?'],
};
function tellLine(G, n, it, r) { return `${pick(r, TELL[it.k0] || ['Have you heard?'])} ${it.t}${/[.!?…”]$/.test(it.t) ? '' : '.'}${partyColour(G, n, it)}`; }
const REPLY = {
  bill: ['I read it. I am not sure it does what it says.', 'My cousin says it will pass.', 'We will know by the vote.', 'Everyone in my office is talking about it.'],
  vote: ['I thought it would go the other way.', 'Well, that settles that.', 'Not by much, then.', 'Half my street is pleased, half is not.'],
  bread: ['My mother says it was worse in the flood year.', 'I bought half a loaf yesterday.', 'And the rent with it.', 'The baker looked sorry about it.'],
  league: ['I had money on the other side.', 'Best match of the season, they say.', 'My boy will not stop talking about it.', 'I heard it on the wireless.'],
  shop: ['I was in there Tuesday.', 'The owner looked tired.', 'Good for them.', 'That street is changing.'],
  scandal: ['I am not surprised.', 'People will talk.', 'I heard it differently.', 'Best keep out of it.'],
  weather: ['My roof is leaking again.', 'Good for the river, bad for the washing.', 'It will pass.', 'I left my coat at home.'],
  election: ['I have not made up my mind.', 'Everyone at work has a view.', 'It will be close.', 'My father always voted the same way.'],
  news: ['I saw it in the paper.', 'Is that so?', 'The Courier had it differently.', 'There is always something.'],
  neighbour: ['I heard something like that.', 'Poor soul.', 'That street, always something.', 'I will ask my sister.'],
};
function ownLife(G, n, ph, r) {
  const job = n.job?.place || n.job?.trade, home = n.job?.home;
  const M = {
    morning: [job ? `Late again. I ran from ${home || 'home'} to ${job}.` : 'I have not had my coffee.', 'The tram was packed this morning.', 'Cold hands. I should have brought gloves.', job ? `A full day at ${job} ahead.` : 'Busy morning.'],
    forenoon: [job ? `Quiet morning at ${job}, for once.` : 'I have three errands and no time.', 'Did you get the letters done?', 'My feet already hurt.'],
    lunch: ['Have you eaten? I brought bread and cheese.', 'The café is full again.', 'Half an hour, then back to it.', 'I am starving.'],
    afternoon: [job ? `Long afternoon at ${job}.` : 'I am counting the hours.', 'The light is going early.', 'Nearly done for the day.'],
    evening: ['Are you going out tonight?', 'Home, supper, bed. That is my plan.', home ? `Walk back to ${home} with me?` : 'Walk home with me?', 'My sister is cooking tonight.'],
    nightfall: ['It is getting late.', 'One more drink, then home.', 'Good night, then.'],
    night: ['Could not sleep.', 'Quiet out here at this hour.'],
  };
  return pick(r, M[ph] || M.afternoon);
}

// ---- what someone knows
function knownBy(G, n) {
  const g = S(G), k = keyOf(n);
  return g.items.filter((it) => it.k[k]).sort((a, b) => (b.k[k][1] - a.k[k][1]));
}
function nameOfKey(G, k) { if (k == null) return null; const n = (G.cast?.list || []).find((x) => keyOf(x) === String(k)); return n ? nm(n) : null; }

// When you talk to someone: what they heard, and from whom
export function heardLine(G, n) {
  const K = knownBy(G, n); if (!K.length) return null;
  const s = G.career.s, r = rng('heard:' + keyOf(n) + ':' + s.day + ':' + Math.floor(hourOf(G)));
  const it = K[Math.floor(r() * Math.min(3, K.length))];
  const rec = it.k[keyOf(n)], from = nameOfKey(G, rec[0]);
  try { const g = GS.generate(G, n, { intent: 'rumour', item: it.t }); if (g) { const from0 = nameOfKey(G, rec[0]); return (from0 ? from0 + ' told me. ' : '') + g + (rec[2] > 2 ? ' It has been round half the town by now.' : ''); } } catch (e) { console.warn('generative heard', e); }
  const circle = circleOf(n) === 'town' ? pick(r, ['down at the market', 'on my street', 'at the café']) : circleOf(n) === 'capitol' ? pick(r, ['in the corridor', 'in the Rotunda', 'at lunch in the cloakroom']) : 'out on the plaza';
  const src = from ? `${from} told me` : rec[2] === 0 ? 'I heard it first-hand' : `word came round ${circle}`;
  const hops = rec[2] > 2 ? ' It has been round half the town by now.' : '';
  return `${src[0].toUpperCase() + src.slice(1)}: ${it.t}${/[.!?…”]$/.test(it.t) ? '' : '.'}${partyColour(G, n, it)}${hops}`;
}
export function hasHeard(G, n) { try { return knownBy(G, n).length > 0; } catch (e) { return false; } }

// ---- ambient conversations between NPCs
const convs = new Map();
const stats = { lines: 0, gossipLines: 0, youLines: 0, pairsSeen: new Set(), byPhase: {}, overheard: 0 };
const keyOfPair = (g) => g.map(keyOf).sort().join('|');
const canTalk = (n) => (n.state === 'idle' || n.state === 'sit') && !n.held;

function findGroups(G) {
  const P = people(G).filter((n) => n.state === 'idle' || n.state === 'sit');
  const groups = [], used = new Set();
  for (const k of G.cast?.knots || []) { const m = [...k.members].filter((x) => P.includes(x)); if (m.length >= 2) { groups.push(m.slice(0, 4)); m.forEach((x) => used.add(x)); } }
  for (const a of P) { if (used.has(a)) continue;
    const near = P.filter((b) => b !== a && !used.has(b) && Math.abs(a.pos.y - b.pos.y) < 1.5 && Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) < 2.8);
    if (near.length) { const g = [a, ...near.slice(0, 3)]; g.forEach((x) => used.add(x)); groups.push(g); }
  }
  return groups;
}

function nextLine(G, cv, speaker) {
  const ph = phaseOf(G).k, r = rng('gl:' + cv.key + ':' + cv.turn + ':' + G.career.s.day + ':' + Math.floor(G.clock.minute));
  const topics = PHASE_TOPICS[ph] || [];
  const K = knownBy(G, speaker).filter((it) => !cv.said.has(it.id));
  const wantGossip = K.length && (cv.turn % 2 === 0 ? r() < 0.62 : r() < 0.4);
  if (wantGossip) {
    const pref = K.filter((it) => topics.includes(it.k0));
    const it = (pref.length && r() < 0.7) ? pick(r, pref) : pick(r, K.slice(0, 5));
    cv.said.add(it.id); cv.lastItem = it;
    try { const g = GS.ambient(G, speaker, { item: it.t, domain: it.k0 === 'league' ? 'spo' : it.k0 === 'bread' || it.k0 === 'shop' ? 'eco' : it.k0 === 'weather' ? 'wea' : it.k0 === 'bill' || it.k0 === 'vote' || it.k0 === 'election' ? 'civ' : 'new' }); if (g) { if (it.you) stats.youLines++; stats.gossipLines++; return { text: g, it }; } } catch (e) { console.warn('generative gossip', e); }
    if (it.you) stats.youLines++;
    stats.gossipLines++;
    return { text: tellLine(G, speaker, it, r), it };
  }
  if (cv.lastItem && cv.turn > 0 && r() < 0.7) { const it = cv.lastItem; cv.lastItem = null; let t = null; try { t = GS.banter(G, speaker, { turn: cv.turn, prev: cv.line || it.t }); } catch (e) { console.warn('generative gossip reply', e); } return { text: t || pick(r, REPLY[it.k0] || REPLY.news), it }; }
  cv.lastItem = null;
  let own = null; try { own = GS.ambient(G, speaker, {}); } catch (e) { console.warn('generative ambient', e); }
  return { text: own || ownLife(G, speaker, ph, r), it: null };
}

function ambient(G) {
  // JAP-88: NPC-to-NPC talk is carried by the autonomous conversation loop, gated by each citizen's own motivation.
  try { GS.tickAutonomousConversations(G); } catch (e) { console.warn('autonomous talk', e); }
  syncAutonomous(G);
  return;
  const ph = phaseOf(G), day = G.career.s.day, nowM = day * 1440 + (G.clock.minute % 1440);
  const groups = findGroups(G), live = new Set();
  for (const g of groups) {
    const key = keyOfPair(g); live.add(key);
    let cv = convs.get(key);
    if (!cv) {
      const r = rng('cv:' + key + ':' + day + ':' + Math.floor(nowM / 60));
      if (r() > ph.rate + 0.25) { convs.set(key, { key, skip: true, next: nowM + 25 }); continue; }
      cv = { key, turn: 0, said: new Set(), next: nowM + r() * ph.gap, last: null, line: null, speaker: null, members: g };
      convs.set(key, cv);
    }
    cv.members = g;
    if (cv.skip) { if (nowM >= cv.next) convs.delete(key); continue; }
    const rt = performance.now();
    if (rt < (cv.nextR ?? 0)) continue;
    const talkers = g.filter(canTalk); if (talkers.length < 2) { cv.next = nowM + 2; continue; }
    const others = talkers.filter((m) => m !== cv.last);
    const speaker = others[Math.floor(Math.random() * others.length)] || talkers[0];
    const listener = talkers.find((m) => m !== speaker);
    const L = nextLine(G, cv, speaker);
    cv.speaker = speaker; cv.listener = listener; cv.line = L.text; cv.it = L.it; cv.last = speaker; cv.turn++;
    cv.next = nowM + ph.gap * (0.7 + Math.random() * 0.6);
    cv.nextR = rt + (2600 + Math.random() * 2600) * (ph.gap / 3.4);
    try { speaker.speak?.(Math.min(4, 0.8 + L.text.length * 0.04)); } catch (e) { }
    stats.lines++; stats.pairsSeen.add(key); stats.byPhase[ph.k] = (stats.byPhase[ph.k] || 0) + 1;
    // the others standing with them hear the line, and it carries weight (minds.peerHear)
    if (G.minds?.peerHear) for (const m of talkers) { if (m === speaker) continue; try { G.minds.peerHear(m, speaker, L.text, { surface: 'gossip', subj: L.it?.k0 }); } catch (e) { console.warn('peer gossip', e); } }
    cv.log = (cv.log || []).concat([{ who: nm(speaker), to: nm(cv.last && cv.last !== speaker ? cv.last : listener), text: L.text, gossip: L.it ? L.it.k0 : null, item: L.it?.t || null, phase: ph.k, day, minute: Math.round(G.clock.minute % 1440) }]).slice(-6);
    if (cv.turn > 7) { cv.turn = 0; cv.said.clear(); }
  }
  for (const k of convs.keys()) if (!live.has(k)) convs.delete(k);
}

// JAP-88: mirror the autonomous conversations into the overheard view, so a player who walks within earshot hears whichever turn is live
function syncAutonomous(G) {
  let list = []; try { list = GS.autonomousConversations(); } catch (e) { return; }
  const live = new Set();
  for (const c of list) {
    const key = 'auto:' + c.key; live.add(key);
    const last = c.log[c.log.length - 1]; if (!last) continue;
    const sp = (G.cast?.list || []).find((n) => (n.p?.name || n.name) === last.who);
    const prev = convs.get(key);
    if (prev && prev.line !== last.text) stats.lines++;
    convs.set(key, { key, turn: c.turn, speaker: sp || prev?.speaker || null, listener: null, line: last.text, it: null, members: [], log: c.log.map((l) => ({ who: l.who, text: l.text })), auto: true });
  }
  for (const [k, v] of convs) if (v.auto && !live.has(k)) convs.delete(k);
}

// ---- overheard caption: faint, world-space, only for the nearest talking pair, never on the HUD
let capEl = null; const _v = new THREE.Vector3();
function caption() {
  if (typeof document === 'undefined') return null;
  if (!capEl) {
    capEl = document.createElement('div'); capEl.id = 'overheard';
    capEl.style.cssText = 'position:fixed;pointer-events:none;z-index:4;max-width:min(260px,calc(100vw - 24px));box-sizing:border-box;overflow-wrap:anywhere;padding:3px 8px;border-radius:9px;font:italic 12.5px/1.35 Georgia,serif;color:rgba(245,238,220,.86);background:rgba(18,16,14,.55);text-shadow:0 1px 2px rgba(0,0,0,.7);opacity:0;transition:opacity .45s;transform:translate(-50%,-100%);text-align:center';
    document.body.appendChild(capEl);
  }
  return capEl;
}
function overheard(G) {
  const el = caption(); if (!el) return;
  const P = G.player?.body?.pos, cam = G.camera;
  const hide = () => { el.style.opacity = 0; };
  if (!P || !cam || G.talking || G.ui?.busy) return hide();
  let best = null;
  for (const cv of convs.values()) { if (!cv.line || !cv.speaker?.shown) continue; const s = cv.speaker.pos, d = Math.hypot(s.x - P.x, s.z - P.z); if (d < 6.5 && Math.abs(s.y - P.y) < 2.5 && (!best || d < best.d)) best = { cv, d }; }
  if (!best) return hide();
  const h = best.cv.speaker.head || best.cv.speaker.pos; _v.set(h.x, h.y + 0.42, h.z).project(cam);
  if (_v.z > 1 || _v.z < -1) return hide();
  const x = (_v.x * 0.5 + 0.5) * window.innerWidth, y = (-_v.y * 0.5 + 0.5) * window.innerHeight;
  const txt = `“${best.cv.line}”`;
  if (el._t !== txt) { el._t = txt; el.textContent = txt; stats.overheard++; }
  const pad = 12;
  const hw = (el.offsetWidth || 220) / 2, hh = el.offsetHeight || 24;
  const vw = window.innerWidth, vh = window.innerHeight;
  const clampX = (v) => Math.max(pad + hw, Math.min(vw - pad - hw, v));
  const clampY = (v) => Math.max(pad + hh, Math.min(vh - pad, v));
  let cx = clampX(x), cy = clampY(y);
  // keep clear of the corner panels (day top-left, standing top-right, Today agenda, minimap)
  for (const sel of ['#hud-tl', '#hud-tr', '#goals', '#minimap']) { const p = document.querySelector(sel); if (!p) continue; const rc = p.getBoundingClientRect(); if (rc.width < 20 || rc.height < 10) continue;
    const hw2 = hw + 8, hh2 = hh + 6;
    if (cx + hw2 > rc.left && cx - hw2 < rc.right && cy > rc.top && cy - hh2 < rc.bottom) { cx = rc.left < vw / 2 ? rc.right + hw2 + 6 : rc.left - hw2 - 6; } }
  // panel avoidance can push the bubble past an edge: clamp again so every edge keeps padding
  cx = clampX(cx); cy = clampY(cy);
  el.style.left = cx.toFixed(0) + 'px'; el.style.top = cy.toFixed(0) + 'px';
  el.style.opacity = String(clamp(1 - best.d / 7.5, 0.25, 0.9));
}

// ---- wiring
try { GS.setSpeechBus(bus); } catch (e) { }
try { GS.install(G); } catch (e) { }   // JAP-88: universal hook, G.speech, for every system, venue and interaction
export function startGossip(G) {
  if (G.gossip) return G.gossip;
  S(G);
  let lastSpread = -1, lastAmb = -1e9, lastSpreadR = 0, lastSeed = -1, acc = 0;
  const seedAndSpread = () => { try { seedEvents(G); } catch (e) { console.warn('gossip seed', e); } };
  setTimeout(seedAndSpread, 2500);
  bus.on('newday', () => setTimeout(seedAndSpread, 3000));
  (G.tickers ||= []).push((dt) => {
    try {
      if (!G.career?.s || !G.cast) return;
      const day = G.career.s.day, m = day * 1440 + (G.clock.minute % 1440);
      if (lastSpread < 0) lastSpread = m;
      const ds = m - lastSpread;
      if (ds >= 12 || ds < 0) { lastSpread = m; spread(G, ds < 0 ? 2 : Math.min(6, Math.max(1, Math.round(ds / 12)) * 2)); bound(G); }
      const blk = Math.floor(m / 90); if (blk !== lastSeed) { lastSeed = blk; seedAndSpread(); }
      const rw = performance.now();
      if (rw - lastAmb >= 700 && !G.clock?.paused) { lastAmb = rw; ambient(G); }
      if (rw - lastSpreadR >= 4000) { lastSpreadR = rw; spread(G, 2); bound(G); }
      acc += dt || 0; if (acc > 0.08) { acc = 0; overheard(G); }
    } catch (e) { console.warn('gossip', e); }
  });
  G.gossip = {
    phaseOf: () => phaseOf(G), seed: () => seedEvents(G), spread: (n = 2) => spread(G, n), heardLine: (n) => heardLine(G, n), bytes: () => gossipBytes(G),
    state: () => S(G),
    conversations: () => [...convs.values()].filter((c) => !c.skip).map((c) => ({ key: c.key, members: (c.members || []).map(nm), speaker: c.speaker ? nm(c.speaker) : null, listener: c.listener ? nm(c.listener) : null, line: c.line, gossip: c.it?.k0 || null, item: c.it?.t || null, log: c.log || [], pos: c.speaker ? [c.speaker.pos.x, c.speaker.pos.y, c.speaker.pos.z].map((v) => +v.toFixed(1)) : null })),
    stats: () => ({ ...stats, pairsSeen: stats.pairsSeen.size }),
    overheardText: () => (capEl && capEl.style.opacity !== '0' ? capEl.textContent : null),
  };
  return G.gossip;
}
