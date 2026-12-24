// Living public-opinion lore and the cultural memory of the Republic.
// Every recorded fact in the save (past League champions and honours, winning streaks, career records, Olympic
// medalists, past Congresses, past laws, elections, civic milestones, treaties) is indexed into a live cultural
// memory layer. From it, citizens form genuine opinions about sports, politics, teams, stars and civic decisions;
// those opinions persist as world lore (s.loreLive) and spread across three channels: the newspapers (the Wire and
// the evening news), the radio/TV airwaves (the stadium ribbons and broadcast commentary) and word of mouth
// (the town gossip that citizens repeat to each other and to you). Nothing here is a coin flip: opinions follow
// from where a citizen lives, their party, the recorded results and the recorded votes.
import { bus } from '../util.js';

const hash = (t) => { let h = 2166136261; for (const ch of String(t)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r2 = (v) => Math.round(v * 100) / 100;
const ord = (n) => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const IDEO = { FED: { econ: 35, lib: -20, def: 40, wel: -25 }, COM: { econ: -30, lib: 30, def: -20, wel: 45 }, OWN: { econ: 15, lib: 0, def: 10, wel: 15 } };
const REALM_NAMES = { reach: 'the Reach', marches: 'the Free Marches', horn: 'the Horn League', pale: 'the Pale', rift: 'the Rift', isles: 'the Salt Isles' };

export function S(G) {
  const s = G.career.s;
  const L = (s.loreLive ||= { v: 1, memory: [], opinions: {}, citizens: {}, channels: { paper: [], air: [], mouth: [] }, spread: {}, lastDay: null });
  L.channels ||= { paper: [], air: [], mouth: [] }; L.opinions ||= {}; L.citizens ||= {}; L.spread ||= {}; L.memory ||= [];
  return L;
}

// ---------------------------------------------------------------- the citizens: real named people of this world
export function citizensOf(G) {
  const out = [], seen = new Set(), you = G.seed?.you?.name;
  const add = (name, o = {}) => { if (!name || typeof name !== 'string' || seen.has(name)) return; seen.add(name); out.push({ name, id: o.id ?? null, role: o.role || '', title: o.title || '', state: o.state || '', party: o.party || null, realm: o.realm || null }); };
  for (const n of G.cast?.list || []) add(n.name || n.p?.name, { id: n.id, role: n.role, title: n.title, state: n.p?.state, party: n.p?.party, realm: n.realm || null });
  for (const p of G.seed?.people || []) add(p.name, { id: p.id, role: p.role || p.kind, state: p.state, party: p.party });
  for (const hh of G.seed?.town?.hh || []) for (const nm of hh.people || []) add(nm, { role: 'town', state: hh.state, title: hh.street });
  for (const t of G.career?.s?.league?.teams || []) { if (t.owner && !/^the /.test(t.owner)) add(t.owner, { role: 'club owner', state: t.st }); for (const p of t.players || []) add(p.name, { role: 'league player', state: t.st }); }
  // G.seed.npcs is the citizen register the stadium reads; keep it filled with the real people of the world
  if (G.seed && (!Array.isArray(G.seed.npcs) || !G.seed.npcs.length)) G.seed.npcs = out.filter((c) => c.name !== you).map((c) => ({ name: c.name, id: c.id, role: c.role, title: c.title, state: c.state, realm: c.realm }));
  return out;
}

// ---------------------------------------------------------------- cultural memory: every recorded fact, indexed
export function indexMemory(G) {
  const s = G.career.s, seed = G.seed || {}, F = [], add = (k, d, t, o = {}) => { if (t) F.push({ k, d: d ?? null, t: String(t), ...o }); };
  const L = s.league, T = L?.teams || [], cong = G.congressNo?.() ?? (s.election?.congress ? s.election.congress - 1 : seed.clock?.congress);
  for (const c of L?.champ || []) if (T[c.id]) add('champion', c.d ?? null, `${T[c.id].name} were champions of the League in season ${c.season}`, { who: T[c.id].name, season: c.season });
  for (const a of L?.awards || []) add('honour', null, `Season ${a.season} honours: ${a.champion} champions${a.mvp ? `; player of the season ${a.mvp}` : ''}${a.scorer ? `; top scorer ${a.scorer}` : ''}`, { season: a.season });
  const RK = { rally: 'longest rally', margin: 'biggest winning margin', streak: 'longest winning streak', season: 'most points in a season', comeback: 'greatest comeback' };
  for (const [k, v] of Object.entries(L?.rec || {})) if (v?.who) add('record', v.d, `League record, ${RK[k] || k}: ${v.who}${v.n != null ? ' (' + v.n + ')' : ''}${v.m ? ', ' + v.m : ''}`, { who: v.who, season: v.season });
  if (T.length) {
    const top = T.slice().sort((a, b) => (b.w - b.l) - (a.w - a.l) || (b.pf - b.pa) - (a.pf - a.pa))[0];
    add('standing', s.day, `${top.name} lead the League at ${top.w}\u2013${top.l} in season ${L.season}, round ${L.round}`, { who: top.name });
    for (const t of T) { const run = t.ls?.run || 0; if (Math.abs(run) >= 3) add('streak', s.day, `${t.name} are on a ${Math.abs(run)}-match ${run > 0 ? 'winning' : 'losing'} run`, { who: t.name, run }); }
    const pl = []; for (const t of T) for (const p of t.players || []) pl.push({ p, t });
    const best = (f) => pl.slice().sort((a, b) => f(b.p) - f(a.p))[0];
    const bw = best((p) => p.w || 0); if (bw && bw.p.w) add('career', s.day, `${bw.p.name} of the ${bw.t.name} has the most wins among the League players (${bw.p.w})`, { who: bw.p.name });
    const bl = best((p) => p.st?.long || 0); if (bl && bl.p.st?.long) add('career', s.day, `${bl.p.name} of the ${bl.t.name} holds the longest rally by a player this season (${bl.p.st.long} strokes)`, { who: bl.p.name });
  }
  const W = s.worldSports;
  for (const o of W?.olympics?.history || []) { const lead = o.table?.[0]; if (lead) add('olympic', o.endDay, `The World Olympics of ${o.year}: ${lead.nation} top of the medal table with ${lead.g} gold, ${lead.s} silver, ${lead.b} bronze`, { who: lead.nation, year: o.year }); for (const e of o.events || []) if (e.medals?.[0]) add('olympian', o.endDay, `${e.medals[0].who} (${e.medals[0].nation}) won Olympic gold in ${e.name} at the ${o.year} Games`, { who: e.medals[0].who, year: o.year }); }
  for (const [k, v] of Object.entries(W?.olympics?.records || {})) add('olympic-record', v.d, `Olympic record in ${v.event || k}: ${v.who} (${v.nation}), ${v.mark}`, { who: v.who });
  for (const f of (W?.friendlies || []).filter((x) => x.done).slice(-6)) add('friendly', f.d, `${f.a} ${f.sa}\u2013${f.sb} ${f.b} (${f.comp})`, { who: f.sa > f.sb ? f.a : f.b });
  if (cong) add('congress', s.day, `This is the ${ord(cong)} Congress`);
  const seenH = new Set();
  for (const h of seed.lore?.history || []) { const key = h.c + '|' + h.who + '|' + h.act; if (seenH.has(key)) continue; seenH.add(key); add('past-congress', null, `In the ${ord(h.c)} Congress, ${h.who} ${h.act}`, { congress: h.c, who: h.who, act: h.act }); }
  for (const a of seed.lastActs || []) add('law', a.day, `Before this career, the ${a.title} was ${a.signed ? 'signed' : 'vetoed'} (day ${a.day})`, { who: a.title });
  for (const a of s.statute || []) add('law', a.day, `${lawPhrase(a)}${a.aye != null ? ', ' + a.aye + '\u2013' + a.no : ''}`, { who: a.title });
  for (const a of seed.statute || []) if (a?.title) add('law', a.day, `The statute book keeps the ${a.title}`, { who: a.title });
  if (seed.lastRace) add('election', seed.lastRace.day ?? null, `The last election before this career${seed.lastRace.winner ? ': ' + (seed.lastRace.winner.name || seed.lastRace.winner) : ''}`);
  for (const d of s.deeds || []) add('civic', d.day, `${d.t} (${d.town || 'the town'}, day ${d.day})`);
  for (const n of s.dip?.news || []) { const m = /^Day (\d+): (.*)$/.exec(n); add('abroad', m ? +m[1] : null, m ? m[2] : n); }
  for (const a of seed.annals || []) add('annal', a.d, a.t);
  return F;
}

export function recall(G, key, kinds = null) {
  const F = S(G).memory.filter((f) => !kinds || kinds.includes(f.k)); if (!F.length) return null;
  return F[hash(key + ':' + G.career.s.day) % F.length];
}
export function historyPhrase(G, key) {
  const s = G.career.s, cong = G.congressNo?.() ?? (s.election?.congress ? s.election.congress - 1 : null);
  const past = (G.seed?.lore?.history || []).filter((h) => cong == null || h.c < cong);
  const f = recall(G, key, ['champion', 'record', 'honour', 'law', 'past-congress', 'olympic', 'olympian', 'civic', 'streak']);
  if (f?.k === 'past-congress') return `Remember back in the ${ord(f.congress)} Congress, when ${f.who} ${f.act}?`;
  if (f) return `People still talk about it: ${f.t.charAt(0).toLowerCase() + f.t.slice(1)}${f.d && !f.t.includes('day ' + f.d) ? ' (day ' + f.d + ')' : ''}.`;
  if (past.length) { const h = past[hash(key) % past.length]; return `Remember back in the ${ord(h.c)} Congress, when ${h.who} ${h.act}?`; }
  return null;
}

// ---------------------------------------------------------------- opinions: genuine, from the record
const teamOfState = (G, st) => (G.career.s.league?.teams || []).find((t) => t.st === st) || null;
const T_ = (G, name) => (G.career.s.league?.teams || []).find((t) => t.name === name) || { w: 0, l: 0 };
function opinionFor(G, c, topic) {
  const s = G.career.s, T = s.league?.teams || [];
  const mine = teamOfState(G, c.state);
  if (topic.kind === 'team') {
    const t = T.find((x) => x.name === topic.about); if (!t) return 0;
    const form = (t.w - t.l) / Math.max(1, t.w + t.l), run = clamp((t.ls?.run || 0) / 8, -1, 1);
    let v = form * 0.55 + run * 0.25;
    if (mine && mine.id === t.id) v += 0.35;
    else if (mine) v -= 0.08 * Math.max(0, form);
    return clamp(v, -1, 1);
  }
  if (topic.kind === 'star') {
    let p = null, t = null; for (const tt of T) for (const q of tt.players || []) if (q.name === topic.about) { p = q; t = tt; }
    if (!p) { const m = (s.worldSports?.olympics?.history || []).flatMap((o) => o.events || []).flatMap((e) => e.medals || []).find((x) => x.who === topic.about); return m ? 0.5 : 0; }
    const wr = (p.w || 0) / Math.max(1, (p.w || 0) + (p.l || 0));
    return clamp((wr - 0.5) * 1.2 + (mine && t && mine.id === t.id ? 0.3 : 0) + ((p.st?.long || 0) >= 20 ? 0.1 : 0), -1, 1);
  }
  if (topic.kind === 'law') {
    const law = [...(s.statute || []), ...(G.seed?.lastActs || [])].find((a) => a.title === topic.about); if (!law) return 0;
    const ideo = IDEO[c.party]; let v = 0;
    if (ideo && law.pos) { let dot = 0, na = 0, nb = 0; for (const k of Object.keys(ideo)) { dot += ideo[k] * (law.pos[k] || 0); na += ideo[k] ** 2; nb += (law.pos[k] || 0) ** 2; } v = na && nb ? dot / Math.sqrt(na * nb) : 0; }
    if (/veto|reject|defeat|fail/.test(law.fate || '')) v *= 0.6;
    if (law.aye != null && law.no != null) v += (law.aye - law.no) / Math.max(1, law.aye + law.no) * 0.2;
    return clamp(v, -1, 1);
  }
  if (topic.kind === 'nation') {
    const rel = s.realms?.[topic.key]; if (rel == null) return 0;
    const dip = s.dip?.realms?.[topic.key]; let v = rel / 100;
    if (dip?.war) v -= 0.5; v += Math.min(0.2, (dip?.treaties?.length || 0) * 0.08);
    if (c.realm && c.realm === topic.key) v = 0.9;
    return clamp(v, -1, 1);
  }
  if (topic.kind === 'civic') return clamp(((s.approval ?? 50) - 50) / 50, -1, 1);
  return 0;
}

export function topicsNow(G) {
  const s = G.career.s, T = s.league?.teams || [], out = [];
  for (const t of T) out.push({ id: 'team:' + t.name, kind: 'team', about: t.name, label: t.name });
  const pl = []; for (const t of T) for (const p of t.players || []) pl.push(p);
  for (const p of pl.filter((p) => (p.st?.mp || 0) >= 2 || (p.w || 0) + (p.l || 0) >= 2).sort((a, b) => (b.w - b.l) - (a.w - a.l) || (b.st?.long || 0) - (a.st?.long || 0)).slice(0, 6)) out.push({ id: 'star:' + p.name, kind: 'star', about: p.name, label: p.name });
  for (const a of (s.statute || []).slice(-5)) if (a?.title) out.push({ id: 'law:' + a.title, kind: 'law', about: a.title, label: 'the ' + a.title });
  for (const k of Object.keys(s.realms || {})) out.push({ id: 'nation:' + k, kind: 'nation', key: k, about: k, label: REALM_NAMES[k] || k });
  out.push({ id: 'civic:government', kind: 'civic', about: 'the government', label: 'the government' });
  const rc0 = G?.world?.refCommission;
  if (rc0) {
    const act0 = (rc0.refs || []).filter((r) => r.active);
    const avg0 = act0.length ? Math.round(act0.reduce((a, r) => a + (r.acc || 90), 0) / act0.length) : 90;
    if (rc0.lastBlown) out.push({ id: 'ref-audit-blown', label: `officiating after ${rc0.lastBlown.ref}'s blown ${rc0.lastBlown.lineType} call (${rc0.lastBlown.acc}%)`, base: -0.35, why: `Bettors and fans are pressing the Referee Commission after ${rc0.lastBlown.ref} missed a ${rc0.lastBlown.lineDist}m ${rc0.lastBlown.lineType} call.` });
    else if (avg0 < 90) out.push({ id: 'ref-audit-crew', label: `the ${avg0}% stadium officiating crew`, base: -0.2, why: `Sportsbook bettors are watching the Referee Commission's live ${avg0}% crew audit closely.` });
  }
  return out;
}

const word = (v) => v >= 0.55 ? 'devoted to' : v >= 0.2 ? 'fond of' : v > -0.2 ? 'of two minds about' : v > -0.55 ? 'cool on' : 'dead against';
const cap1 = (t) => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
const toward = (o) => o.kind === 'nation' ? (o.v >= 0.55 ? 'warm toward' : o.v >= 0.2 ? 'friendly toward' : o.v > -0.2 ? 'of two minds about' : o.v > -0.55 ? 'wary of' : 'hostile toward') + ' ' + o.label : word(o.v) + ' ' + o.label;
function lawPhrase(a) { const f = String(a.fate || '').trim(); const v = !f ? 'is on the books' : /^(was|is|stands)\b/i.test(f) ? f : /^(signed|passed|carried|vetoed|rejected|defeated|enacted)\b/i.test(f) ? 'was ' + f : /^failed\b/i.test(f) ? f.replace(/^failed/i, 'was failed') : /^before\b/i.test(f) ? 'is ' + f : /\b(before|in|with)\b/i.test(f) ? 'stands ' + f : 'was ' + f; return `The ${a.title} ${v}`; }

export function updateOpinions(G) {
  const L = S(G), s = G.career.s, C = citizensOf(G).filter((c) => c.name !== G.seed?.you?.name), topics = topicsNow(G);
  const lean = s.folk?.lean || {};
  const leaders = topics.filter((t) => t.kind === 'team').sort((a, b) => { const ta = T_(G, a.about), tb = T_(G, b.about); return (tb.w - tb.l) - (ta.w - ta.l); }).slice(0, 3);
  for (const c of C) {
    const cc = { ...c, party: c.party || lean[c.name] || null };
    const mine = teamOfState(G, c.state);
    const pickT = topics.filter((t) => t.kind !== 'team' || (mine && t.about === mine.name) || leaders.includes(t));
    const rec = (L.citizens[c.name] ||= { name: c.name, state: c.state, party: cc.party, role: c.role, opinions: {}, heard: [] });
    rec.state = c.state || rec.state; rec.role = c.role || rec.role; rec.party = cc.party || rec.party;
    for (const t of pickT) {
      const target = opinionFor(G, cc, t), prev = rec.opinions[t.id];
      const v = prev ? prev.v + (target - prev.v) * 0.34 : target;
      rec.opinions[t.id] = { v: r2(v), kind: t.kind, label: t.label, since: prev?.since ?? s.day, d: s.day };
    }
  }
  for (const t of topics) {
    let sum = 0, n = 0; for (const rec of Object.values(L.citizens)) { const o = rec.opinions[t.id]; if (o) { sum += o.v; n++; } }
    if (!n) continue;
    const prev = L.opinions[t.id], v = r2(sum / n);
    L.opinions[t.id] = { kind: t.kind, label: t.label, v, n, d: s.day, hist: [...(prev?.hist || []), { d: s.day, v }].slice(-30) };
  }
  return L.opinions;
}

// ---------------------------------------------------------------- the three channels
const PAPERS = ['The Republic Record', 'The Capitol Ledger', 'The Commonwealth Courier', 'The Esopus Courier', 'The Sporting Courier'];
function strongest(L, kind, dir = 1) { return Object.entries(L.opinions).filter(([, o]) => !kind || o.kind === kind).sort((a, b) => dir * (b[1].v - a[1].v))[0]; }

export function publish(G) {
  const L = S(G), s = G.career.s, day = s.day, C = Object.values(L.citizens); if (!C.length) return;
  const stamp = (arr, it) => { if (arr.some((x) => x.sig === it.sig)) return false; arr.unshift(it); if (arr.length > 24) arr.length = 24; return true; };
  const hist = (k) => historyPhrase(G, k);
  const fav = strongest(L, 'team', 1), unf = strongest(L, 'law', -1), nat = strongest(L, 'nation', 1), star = strongest(L, 'star', 1);
  if (fav) { const h = hist('paper:team'); stamp(L.channels.paper, { sig: `p:team:${fav[0]}:${day}`, d: day, ch: 'paper', paper: PAPERS[hash('p' + day) % PAPERS.length], topic: fav[0], t: `${fav[1].label}: the public is ${word(fav[1].v)} them (${Math.round((fav[1].v + 1) * 50)} in a hundred warm, across ${fav[1].n} citizens).${h ? ' ' + h : ''}` }); }
  if (unf) { const h = hist('paper:law'); stamp(L.channels.paper, { sig: `p:law:${unf[0]}:${day}`, d: day, ch: 'paper', paper: PAPERS[hash('l' + day) % PAPERS.length], topic: unf[0], t: `Letters to the editor: readers are ${word(unf[1].v)} ${unf[1].label}.${h ? ' ' + h : ''}` }); }
  if (nat) stamp(L.channels.paper, { sig: `p:nat:${nat[0]}:${day}`, d: day, ch: 'paper', paper: 'The Capitol Ledger', topic: nat[0], t: `Abroad: feeling toward ${nat[1].label} runs ${nat[1].v >= 0.2 ? 'warm' : nat[1].v > -0.2 ? 'mixed' : 'cold'}, by the talk of ${nat[1].n} citizens.` });
  const nets = G.worldSports?.networks?.() || [];
  const airNet = (i) => nets.length ? nets[((i % nets.length) + nets.length) % nets.length].name : 'Republic Broadcast Network';
  if (fav) { const h = recall(G, 'air', ['record', 'streak', 'champion', 'olympic']); stamp(L.channels.air, { sig: `a:team:${fav[0]}:${day}`, d: day, ch: 'air', net: airNet(day), topic: fav[0], t: `${airNet(day)}: the terraces are ${word(fav[1].v)} the ${fav[1].label}.${h ? ' From the record: ' + h.t + (h.d ? ', day ' + h.d : '') + '.' : ''}` }); }
  if (star) stamp(L.channels.air, { sig: `a:star:${star[0]}:${day}`, d: day, ch: 'air', net: airNet(day + 1), topic: star[0], t: `${airNet(day + 1)}: listeners are ${word(star[1].v)} ${star[1].label}.` });
  const oly = G.worldSports?.olympicsLine?.(); if (oly) stamp(L.channels.air, { sig: `a:oly:${day}`, d: day, ch: 'air', net: airNet(day + 2), t: `${airNet(day + 2)}: ${oly}` });
  const speakers = C.slice().sort((a, b) => hash(a.name + ':' + day) - hash(b.name + ':' + day)).slice(0, 6);
  speakers.forEach((rec, i) => {
    const ops = Object.entries(rec.opinions).sort((a, b) => Math.abs(b[1].v) - Math.abs(a[1].v)); if (!ops.length) return;
    const own = ops.filter(([tid, o]) => !(o.kind === 'star' && o.label === rec.name)); if (!own.length) return;
    const [tid, o] = own[i % Math.min(3, own.length)];
    const h = i % 2 === 0 ? hist('mouth:' + rec.name) : null;
    const t = `${rec.name} says they are ${toward(o)}.${h ? ' ' + h : ''}`;
    if (stamp(L.channels.mouth, { sig: `m:${rec.name}:${tid}:${day}`, d: day, ch: 'mouth', by: rec.name, topic: tid, v: o.v, t })) rec.heard = [{ d: day, t }, ...(rec.heard || [])].slice(0, 5);
  });
  spreadToWireAndGossip(G);
}

function spreadToWireAndGossip(G) {
  const L = S(G), s = G.career.s;
  for (const it of L.channels.paper.slice(0, 2)) { if (L.spread['w:' + it.sig]) continue; L.spread['w:' + it.sig] = 1; try { G.career.wire?.(it.t, it.paper); } catch (e) { /* no wire */ } }
  try {
    const g = (s.gossip ||= { v: 1, seq: 0, items: [], seen: {} }); g.items ||= []; g.seen ||= {};
    const P = G.cast?.list || [];
    const key = (n) => String(n.id ?? n.name);
    for (const it of L.channels.mouth.slice(0, 3)) {
      if (g.seen['lore:' + it.sig] != null) continue; g.seen['lore:' + it.sig] = s.day;
      const item = { id: ++g.seq, k0: 'lore', d: s.day, t: it.t, h: 1, k: {}, py: null, you: false };
      const src = P.find((n) => (n.name || n.p?.name) === it.by);
      const now = s.day * 1440 + Math.floor((G.clock?.minute || 0) % 1440);
      if (src) item.k[key(src)] = [null, now, 0];
      const near = P.filter((n) => n !== src && ((src?.p?.state && n.p?.state === src.p.state) || n.role === 'town' || n.role === 'worker')).sort((a, b) => hash(it.by + (a.name || '')) - hash(it.by + (b.name || ''))).slice(0, 3);
      for (const n of near) item.k[key(n)] = [src ? key(src) : null, now, 1];
      g.items.unshift(item);
    }
    if (g.items.length > 24) g.items.length = 24;
  } catch (e) { console.warn('lore gossip', e); }
  for (const k of Object.keys(L.spread)) { const d = +(/:(\d+)$/.exec(k)?.[1] || s.day); if (s.day - d > 12) delete L.spread[k]; }
}

export function mouthLine(G, n) {
  try {
    const lb = G?.world?.refCommission?.lastBlown;
    if (lb && (Date.now() - lb.ts) < 600000 && Math.random() < 0.28) {
      return `People down by the betting windows are still talking about ${lb.ref} blowing that ${lb.lineType} call by ${lb.lineDist} meters — ${lb.acc}% accuracy doesn't sit right when real money is on the board.`;
    }
  } catch (e) { }
  const L = S(G), name = n?.name || n?.p?.name; if (!name) return null;
  const rec = L.citizens[name];
  const heard = L.channels.mouth.find((m) => m.by !== name);
  const duty = G.worldSports?.dutyOf?.(name);
  const pre = duty ? `${duty}. ` : '';
  if (rec) {
    const ops = Object.values(rec.opinions).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
    if (ops.length) { const o = ops[0]; const h = historyPhrase(G, 'ask:' + name); return `${pre}For my part, I am ${toward(o)}.${heard ? ' And have you heard? ' + heard.t : ''}${h ? ' ' + h : ''}`; }
  }
  return heard ? pre + 'Have you heard? ' + heard.t : (pre || null);
}

export const paperItems = (G) => S(G).channels.paper.slice();
export const airItems = (G) => S(G).channels.air.slice();
export const mouthItems = (G) => S(G).channels.mouth.slice();

export function promptText(G) {
  try {
    const L = S(G); if (!L.memory.length) return null;
    const mem = L.memory.filter((f) => ['champion', 'record', 'honour', 'past-congress', 'law', 'olympic', 'olympian', 'streak'].includes(f.k)).slice(0, 8).map((f) => '- ' + f.t + (f.d ? ' (day ' + f.d + ')' : ''));
    const ops = Object.values(L.opinions).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 5).map((o) => `- the public is ${word(o.v)} ${o.label}`);
    const mouth = L.channels.mouth.slice(0, 3).map((m) => '- ' + m.t);
    const refLines = [];
    const rc = G?.world?.refCommission;
    if (rc) {
      const act = (rc.refs || []).filter((r) => r.active);
      const avg = act.length ? Math.round(act.reduce((a, r) => a + (r.acc || 90), 0) / act.length) : null;
      if (avg != null) refLines.push(`- Active stadium officiating crew accuracy: ${avg}% (${act.map((r) => `${r.name} ${r.acc}%`).join(', ')}).`);
      if (rc.lastBlown) refLines.push(`- Recent audited blown call: ${rc.lastBlown.ref} missed a ${rc.lastBlown.lineType} call by ${rc.lastBlown.lineDist}m (now ${rc.lastBlown.acc}%${rc.lastBlown.replayOverturned ? ', Replay overturned' : ''}); bettors and fans are debating it at the windows.`);
      else if (rc.bettingContext?.spreadNote) refLines.push(`- ${rc.bettingContext.spreadNote}`);
    }
    return ['What the Republic remembers (recorded history of this world):', ...mem, 'What people think:', ...ops, ...(refLines.length ? ['Live officiating & sportsbook audit:', ...refLines] : []), 'What is being said in the street:', ...mouth].join('\n');
  } catch (e) { return null; }
}

export function loreSections(G, b) {
  const L = S(G), el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; };
  const head = (t) => b.append(el('div', 'margin:14px 2px 4px;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--gold)', t));
  const item = (m, t) => { const d = el('div', 'padding:6px 4px;border-bottom:1px solid rgba(255,255,255,.08)'); if (m) d.append(el('div', 'font-size:11px;opacity:.65', m)); d.append(el('div', 'font-family:var(--serif)', t)); b.append(d); };
  head('What the Republic thinks \u00b7 living public opinion');
  for (const o of Object.values(L.opinions).sort((a, b2) => Math.abs(b2.v) - Math.abs(a.v)).slice(0, 10)) item(`${o.kind} \u00b7 ${o.n} citizens \u00b7 day ${o.d}`, `The public is ${toward(o)} (${o.v >= 0 ? '+' : ''}${o.v.toFixed(2)})`);
  head('Newspapers'); for (const it of L.channels.paper.slice(0, 5)) item(`${it.paper} \u00b7 day ${it.d}`, it.t);
  head('On the airwaves'); for (const it of L.channels.air.slice(0, 5)) item(`${it.net} \u00b7 day ${it.d}`, it.t);
  head('Word of mouth'); for (const it of L.channels.mouth.slice(0, 6)) item(`${it.by} \u00b7 day ${it.d}`, it.t);
  head(`Cultural memory \u00b7 ${L.memory.length} recorded facts`);
  for (const f of L.memory.slice(0, 30)) item(`${f.k}${f.d ? ' \u00b7 day ' + f.d : ''}`, f.t);
}

export function refresh(G) {
  const L = S(G);
  try { L.memory = indexMemory(G); } catch (e) { console.warn('lore memory', e); }
  try { updateOpinions(G); } catch (e) { console.warn('lore opinions', e); }
  try { publish(G); } catch (e) { console.warn('lore publish', e); }
  L.lastDay = G.career.s.day;
  return L;
}

export function startLore(G) {
  if (G.lore) return G.lore;
  citizensOf(G);
  G.lore = { state: () => S(G), refresh: () => refresh(G), memory: () => S(G).memory, opinions: () => S(G).opinions, citizens: () => S(G).citizens, paper: () => paperItems(G), air: () => airItems(G), mouth: () => mouthItems(G), mouthLine: (n) => mouthLine(G, n), prompt: () => promptText(G), history: (k) => historyPhrase(G, k), recall: (k, kinds) => recall(G, k, kinds), sections: (b) => loreSections(G, b), citizensOf: () => citizensOf(G) };
  const go = () => { try { G.worldSports?.tick?.(); } catch (e) { /* */ } refresh(G); };
  setTimeout(go, 3500);
  bus.on('newday', () => setTimeout(go, 1500));
  let last = 0; (G.tickers ||= []).push(() => { const t = performance.now(); if (t - last < 60000) return; last = t; if (G.career?.s && S(G).lastDay !== G.career.s.day) go(); });
  return G.lore;
}
