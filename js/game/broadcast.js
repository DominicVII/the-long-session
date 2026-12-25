// The League channel, live: the evening's Pong League matches as the world clock (G.clock) plays them. Every match is
// replayed stroke by stroke from its own seed up to the moment the clock has reached, exactly as the television does,
// so the score, the rally and the point calls on the broadcast are the match itself, not a guess. Two named League
// commentators, the same pair who call the games on the television, call the points, the long rallies, the runs and
// the swings of momentum, what the crowd is doing, and the final score; their calls are spoken in their own voices
// through voices.js while the broadcast is open and you are listening.
// Watch it from the small screen in the corner (it comes up by itself when the evening's matches are on), from the
// phone's League app, from a television, or at the gate of any host city's ground. Nothing is saved.
import { el } from '../util.js';
import { teamIdentity, crestURL, STYLES } from './leagueid.js';

const mins = (G) => ((G.clock.minute % 1440) + 1440) % 1440;
const fmtM = (mm) => { const tot = ((Math.round(Number(mm || 0)) % 1440) + 1440) % 1440; const h = Math.floor(tot / 60), x = tot % 60; return ((h + 11) % 12) + 1 + ':' + String(x).padStart(2, '0') + (h >= 12 ? ' pm' : ' am'); };
const nick = (t) => (t?.name || '').replace((t?.st || '') + ' ', '');
const first = (p) => (p?.name || '').split(' ')[0];
const pick = (seed, arr) => arr[Math.abs(Math.floor(seed)) % arr.length];

let KEPT = null;
let G0 = null, PG = null, panel = null, open = false, minimized = false, listen = true, chosen = null, lastSpoken = '', lastSpeakAt = 0, userClosed = -1;
const SIMS = new Map();   // key -> simulation state

// ---- the evening's card
export function card(G) {
  const s = G.career?.s, L = s?.league; if (!L) return [];
  const out = [], N = L.tonight?.d === s.day ? L.tonight : null, T = L.teams || [];
  if (N) { KEPT = { d: N.d, N }; N.m.forEach((M) => { if (M.at != null) out.push({ M, classic: false, a: T[M.a], b: T[M.b], d: N.d, phase: N.phase, round: N.round, season: N.season }); }); }
  // the round is cleared from the save once every match is done: keep tonight's card in memory for the late evening
  else if (KEPT && KEPT.d === s.day) { const KN = KEPT.N; KN.m.forEach((M) => { if (M.at != null) out.push({ M: { ...M, done: true }, classic: false, a: T[M.a], b: T[M.b], d: KN.d, phase: KN.phase, round: KN.round, season: KN.season }); }); }
  const C = L.classic; if (C && C.d === s.day && C.at != null) out.unshift({ M: C, classic: true, d: C.d, season: C.season });
  return out;
}
export function onAir(G) {
  const m = mins(G), C = card(G);
  const live = C.filter((x) => !x.M.done && m >= x.M.at && m < x.M.end);
  const soon = C.filter((x) => !x.M.done && m < x.M.at).sort((a, b) => a.M.at - b.M.at);
  const done = C.filter((x) => x.M.done || m >= x.M.end);
  return { m, live, soon, done, evening: m >= 17 * 60 + 30 && m < 23 * 60 + 30 };
}

// ---- one match, simulated up to the clock
function simFor(G, x) {
  const M = x.M, key = M.key + ':' + x.d;
  let S = SIMS.get(key);
  const m = mins(G), rate = PG.leagueRate();
  const target = M.done || m >= M.end ? Infinity : Math.max(0, Math.floor((m - M.at) / rate * 60));
  if (!S) {
    const sd = PG.matchSides(G, M, x.classic ? M.season : null);
    S = { key, g: PG.play(M.key, sd.A, sd.B), n: 0, sc: [0, 0], sets: [0, 0], setScores: [], hits: 0, points: [], done: false, run: [0, 0], ...sd };
    SIMS.set(key, S); if (SIMS.size > 12) SIMS.delete(SIMS.keys().next().value);
  }
  let guard = 0;
  while (!S.done && S.n < target && guard++ < 400000) {
    const v = S.g.next(); S.n++;
    if (v.done) { S.done = true; if (v.value?.sc) S.sets = [...v.value.sc]; if (v.value?.setScores) S.setScores = v.value.setScores; break; }
    const e = v.value;
    if (e.e === 'f') { S.hits = e.hits || 0; if (e.sc) S.sc = [...e.sc]; if (e.sets) S.sets = [...e.sets]; }
    else if (e.e === 'point') {
      const k = e.k ?? (e.sc[0] > S.sc[0] ? 0 : 1);
      S.run[k]++; S.run[1 - k] = 0; S.sc = [...e.sc]; if (e.sets) S.sets = [...e.sets]; S.points.push({ k, sc: [...e.sc], sets: [...S.sets], hits: e.hits || 0, run: S.run[k], n: S.n });
      S.hits = 0;
    } else if (e.e === 'set') {
      S.sets = [...e.sets]; S.setScores = e.setScores || S.setScores; S.sc = [0, 0]; S.points.push({ kind: 'set', k: e.k, sc: [...e.setScore], sets: [...e.sets], n: S.n });
    }
  }
  if (target === Infinity && !S.done) { let v; while (!(v = S.g.next()).done) { const e = v.value; if (e.e === 'point') { const k = e.k ?? (e.sc[0] > S.sc[0] ? 0 : 1); S.run[k]++; S.run[1 - k] = 0; S.sc = [...e.sc]; if (e.sets) S.sets = [...e.sets]; S.points.push({ k, sc: [...e.sc], sets: [...S.sets], hits: e.hits || 0, run: S.run[k], n: ++S.n }); } else if (e.e === 'set') { S.sets = [...e.sets]; S.setScores = e.setScores || S.setScores; S.sc = [0, 0]; S.points.push({ kind: 'set', k: e.k, sc: [...e.setScore], sets: [...e.sets], n: ++S.n }); } } S.done = true; if (v.value?.sc) S.sets = [...v.value.sc]; if (v.value?.setScores) S.setScores = v.value.setScores; }
  // Sync 100% with the live 3D stadium court match if this match is currently playing on court
  const gm = G.ground?.gm;
  if (gm && gm.M && (gm.M.key === M.key || (gm.M.a === M.a && gm.M.b === M.b))) {
    if (Array.isArray(gm.sc)) S.sc = [...gm.sc];
    if (Array.isArray(gm.sets)) S.sets = [...gm.sets];
    if (typeof gm.hits === 'number') S.hits = gm.hits;
    if (gm.done) S.done = true;
  }
  return S;
}

// ---- the commentators' calls
function boothOf(G) { const [a, b] = PG.leagueBooth(G); return [{ ...a, id: 'booth:' + a.name, role: 'League channel \u00b7 play-by-play' }, { ...b, id: 'booth:' + b.name, role: 'League channel \u00b7 colour' }]; }
function names(S, x) {
  const A = x.classic ? { name: 'Military College Cadets', st: '' } : S.A0, B = x.classic ? { name: 'Naval Academy Midshipmen', st: '' } : S.B0;
  return { A, B, PA: S.PA, PB: S.PB };
}
function pointCall(S, x, p, i) {
  const { A, B } = names(S, x), k = p.k, W = k ? B : A, Ls = k ? A : B, P = k ? S.PB : S.PA, Q = k ? S.PA : S.PB;
  const lead = p.sc[k] - p.sc[1 - k], r = i * 7 + p.sc[0] * 3 + p.sc[1];
  let t;
  if (p.hits >= 12) t = pick(r, ['What a rally! ' + p.hits + ' strokes, and ' + first(P) + ' ends it for the ' + nick(W) + '.', p.hits + ' strokes across that court, and ' + first(P) + ' finds the corner. Point, ' + nick(W) + '.']);
  else if (p.hits <= 2) t = pick(r, ['Straight off the serve! ' + first(P) + ' takes it for the ' + nick(W) + '.', 'An ace from ' + first(P) + '. The ' + nick(W) + ' have it.']);
  else t = pick(r, [first(P) + ' puts it away. Point to the ' + nick(W) + '.', first(Q) + ' cannot reach that one. ' + nick(W) + '.', 'Placed beautifully by ' + first(P) + ', and the ' + nick(W) + ' take the point.', first(Q) + ' is caught out of position, and ' + first(P) + ' makes them pay.']);
  t += ' ' + nick(A) + ' ' + p.sc[0] + ', ' + nick(B) + ' ' + p.sc[1] + '.';
  if (p.run >= 4) t += ' That is ' + p.run + ' in a row for the ' + nick(W) + '. The momentum is all theirs.';
  else if (lead === 0 && p.sc[0] >= 3) t += ' Level again.';
  else if (Math.abs(lead) === 1 && Math.max(...p.sc) >= 8) t += ' Nothing in it now.';
  if (Math.max(...p.sc) >= 10 && Math.min(...p.sc) < 10 && lead > 0) t += ((p.sets?.[k] || 0) >= 1 ? ' Match point to the ' : ' Set point to the ') + nick(W) + '.';
  void Ls; return t;
}
function colorAnalysis(S, x, p, i) {
  const { A, B, PA, PB } = names(S, x);
  const wT = p.k === 0 ? A : B, lT = p.k === 0 ? B : A;
  const wP = p.k === 0 ? PA : PB, lP = p.k === 0 ? PB : PA;
  const wNm = wP?.name || wT.name, lNm = lP?.name || lT.name;
  const coachW = wT?.coach?.name ? ('Coach ' + wT.coach.name) : (wT.name + ' coaching staff');
  const coachL = lT?.coach?.name ? ('Coach ' + lT.coach.name) : (lT.name + ' bench');
  const recA = (A.w != null && A.l != null) ? `${A.w}–${A.l}` : '';
  const recB = (B.w != null && B.l != null) ? `${B.w}–${B.l}` : '';
  if (p.run >= 3) return pick(i, [
    `That is ${p.run} straight for ${wT.name}, and honestly ${coachL} has to slow this pace down right now before the set gets away.`,
    `Look at the body language on ${wNm} — completely dictating the tempo. ${coachW} drew up that exact cross-court pattern all week and it is paying off.`,
    `When a club rips off ${p.run} in a row under these lights, it is not luck — ${wNm} is reading every serve two beats early.`,
  ]);
  if (Math.max(...p.sc) >= 9 && Math.abs(p.sc[0] - p.sc[1]) <= 2) return pick(i, [
    `This is where championship habits show up. ${p.sc[0]} to ${p.sc[1]} late in the set — neither side is blinking.`,
    `You can feel the tension across the lower bowl. Every single shot from ${wNm} and ${lNm} carries the weight of the whole season${recA && recB ? ` (${A.name} at ${recA}, ${B.name} at ${recB})` : ''}.`,
    `In my view, the difference right here is footwork and nerve. ${wNm} stayed patient on the baseline instead of forcing the winner.`,
  ]);
  if (p.setEnd) return pick(i, [
    `What a statement set from ${wT.name}. ${coachW} has to love the discipline down the stretch, while ${coachL} is already gesturing to the bench for adjustments.`,
    `That set swung on two big defensive saves by ${wNm}. If ${lT.name} wants back in this match, they have to tighten up their return game immediately.`,
  ]);
  return pick(i, [
    `Look at the angle ${wNm} opened up there — forcing ${lNm} wide and taking away the middle of the court. Textbook execution.`,
    `${wT.name}${recA && p.k === 0 ? ` (${recA})` : recB && p.k === 1 ? ` (${recB})` : ''} came in tonight needing a sharp performance, and ${coachW} clearly had them prepared.`,
    `I love the poise from ${wNm} on that exchange. Most players rush that ball; ${wNm} waited half a beat and picked the open corner.`,
    `Credit to ${lNm} for fighting to stay in the rally, but ${wNm} just had too much pace on the finishing stroke.`,
    `You can hear the fans in Esopus reacting to the momentum shift — this crowd knows good sport when they see it.`,
  ]);
}

function crowdLine(S, x, p) {
  const { A, B } = names(S, x), H = A, crowd = (H.fans || 2000);
  if (!p) return 'The ground is filling up.';
  if (p.hits >= 10) return 'The crowd is on its feet after that rally.';
  if (p.run >= 3 && p.k === 0) return 'The home crowd is roaring the ' + nick(A) + ' on.';
  if (p.run >= 3 && p.k === 1) return 'The visiting ' + nick(B) + ' fans are making themselves heard; the home end has gone quiet.';
  if (Math.max(...p.sc) >= 10) return 'You can hear every bounce in the ground now. ' + Math.round(crowd).toLocaleString('en-US') + ' holding their breath.';
  return pick(p.sc[0] + p.sc[1], ['A steady hum round the ground.', 'Clapping from both ends.', 'The drums in the north stand keep time.']);
}
export function feed(G, x) {
  const S = simFor(G, x), [CALL, COL] = boothOf(G), { A, B } = names(S, x), m = mins(G);
  const venue = x.classic ? 'Kings Bend Ground' : teamIdentity(A.st).ground;
  const lines = [];
  lines.push({ who: CALL, kind: 'open', text: 'Good evening, and welcome to the League channel, live from ' + venue + ' in ' + (x.classic ? 'Esopus' : A.st) + '. ' + A.name + ' against ' + B.name + (S.PA ? ', ' + S.PA.name + ' against ' + S.PB.name : '') + '. Best of three sets.' });
  if (!x.classic) lines.push({ who: COL, kind: 'venue', text: A.name + ' at home: ' + teamIdentity(A.st).lore });
  const before = m < x.M.at;
  const pts = S.points;
  pts.forEach((p, i) => {
    if (p.kind === 'set') { const Wn = p.k ? B : A; lines.push({ who: CALL, kind: 'set', text: 'Set to the ' + nick(Wn) + ', ' + p.sc[0] + '\u2013' + p.sc[1] + '! ' + p.sets[0] + '\u2013' + p.sets[1] + ' in sets.', sc: p.sc }); return; }
    lines.push({ who: i % 3 === 2 ? COL : CALL, kind: 'point', text: pointCall(S, x, p, i), sc: p.sc });
    if (p.run >= 2 || p.setEnd || i % 3 === 0) lines.push({ who: COL, kind: 'color', text: colorAnalysis(S, x, p, i), sc: p.sc });
    if (p.hits >= 10 || p.run === 3 || (i > 0 && pts[i - 1].k !== p.k && pts[i - 1].run >= 3)) lines.push({ who: COL, kind: 'crowd', text: crowdLine(S, x, p), sc: p.sc });
  });
  const last = pts[pts.length - 1];
  if (!S.done && !before && S.hits >= 8) lines.push({ who: CALL, kind: 'rally', text: 'And the rally goes on: ' + S.hits + ' strokes and counting\u2026' });
  if (S.done || x.M.done) {
    const fs = S.sets || S.sc, w = fs[0] > fs[1] ? 0 : 1, Wn = w ? B : A, Ln = w ? A : B;
    lines.push({ who: CALL, kind: 'final', text: 'And that is the match. Full time at ' + venue + ': ' + Wn.name + ' beat ' + Ln.name + ', ' + Math.max(...fs) + ' sets to ' + Math.min(...fs) + '.' });
    lines.push({ who: COL, kind: 'crowd', text: 'The ' + nick(Wn) + ' supporters are singing them off the court.' });
  }
  void last;
  return { S, lines, venue, before, A, B };
}

// ---- the panel
function ensurePanel() {
  if (panel) return panel;
  panel = el('div', { id: 'leaguecast', style: { position: 'fixed', right: '14px', bottom: '90px', width: '340px', zIndex: 40, background: 'rgba(10,12,16,.94)', color: '#f0e6d2', border: '1px solid rgba(232,196,106,.35)', borderRadius: '12px', font: '13px var(--sans,system-ui)', boxShadow: '0 8px 30px rgba(0,0,0,.5)', overflow: 'hidden', display: 'none' } });
  document.body.append(panel); return panel;
}
function crestImg(st, size = 34) { const u = crestURL(st, 64); return u ? el('img', { src: u, width: size, height: size, alt: '', style: { display: 'block' } }) : null; }
function render(G) {
  const P = ensurePanel();
  if (!PG) { import('./pong.js').then((m) => { PG = m; if (open) render(G); }).catch(() => {}); return; }
  const air = onAir(G);
  P.innerHTML = '';
  const list0 = [...air.live, ...air.soon.slice(0, 1), ...(!air.live.length && !air.soon.length ? air.done.slice(-1) : [])];
  const x0 = list0.find((y) => y.M.key === chosen) || air.live[0] || list0[0];
  let miniScore = 'The League channel \u00b7 ' + fmtM(air.m);
  if (minimized && x0) {
    try {
      const F0 = feed(G, x0);
      miniScore = (x0.classic ? F0.A.name : nick(F0.A)) + ' ' + (F0.before ? 'v' : (F0.S.sc[0] + '\u2013' + F0.S.sc[1])) + ' ' + (x0.classic ? F0.B.name : nick(F0.B));
    } catch (_) {}
  }
  P.style.width = minimized ? 'auto' : '340px';
  const head = el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', padding: '7px 10px', background: 'rgba(232,196,106,.12)', font: '600 12px var(--sans,system-ui)', letterSpacing: '.06em' } },
    el('span', { style: { color: air.live.length ? '#ff5a4a' : '#cfc6b4' } }, air.live.length ? '\u25cf LIVE' : 'LEAGUE CHANNEL'),
    el('span', { style: { opacity: 0.85, fontWeight: 400, cursor: minimized ? 'pointer' : 'default' }, title: minimized ? 'Expand League channel' : '', onclick: () => { if (minimized) { minimized = false; render(G); } } }, miniScore),
    el('button', { class: 'btn small', style: { marginLeft: 'auto', padding: '1px 7px' }, title: listen ? 'Mute the commentators' : 'Hear the commentators', onclick: () => { listen = !listen; if (!listen) G.voices?.stop?.(); render(G); } }, listen ? '\ud83d\udd0a' : '\ud83d\udd07'),
    el('button', { class: 'btn small', style: { padding: '1px 7px' }, title: minimized ? 'Restore League channel' : 'Minimize to bar', onclick: () => { minimized = !minimized; render(G); } }, minimized ? '\u25a1' : '\u2014'),
    el('button', { class: 'btn small', style: { padding: '1px 7px' }, title: 'Close', onclick: () => closePanel(G) }, '\u2715'));
  P.append(head);
  if (minimized) return;
  const body = el('div', { style: { padding: '8px 10px' } }); P.append(body);
  const list = [...air.live, ...air.soon.slice(0, 1), ...(!air.live.length && !air.soon.length ? air.done.slice(-1) : [])];
  if (!list.length) { body.append(el('div', { style: { opacity: 0.8 } }, air.evening ? 'No League match on the card tonight.' : 'The League plays every evening from six. The channel comes on at half past five.')); return; }
  let x = list.find((y) => y.M.key === chosen) || air.live[0] || list[0];
  if (list.length > 1) { const tabs = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '6px' } }); for (const y of list) tabs.append(el('button', { class: 'btn small' + (y === x ? ' primary' : ''), style: { fontSize: '11px', padding: '1px 6px' }, onclick: () => { chosen = y.M.key; render(G); } }, y.classic ? 'Pong Classic' : nick(y.a) + ' v ' + nick(y.b))); body.append(tabs); }
  const F = feed(G, x), S = F.S;
  const side = (T, k) => el('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', flex: 1, justifyContent: k ? 'flex-end' : 'flex-start' } }, k ? null : (x.classic ? null : crestImg(T.st)), el('div', null, el('div', { style: { fontWeight: 600 } }, x.classic ? T.name : T.st), el('div', { style: { fontSize: '11px', opacity: 0.75 } }, x.classic ? '' : (nick(T) + (typeof T.w === 'number' ? ' (' + T.w + '–' + (T.l || 0) + ')' : '')))), k ? (x.classic ? null : crestImg(T.st)) : null);
  body.append(el('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } }, side(F.A, 0), el('div', { style: { minWidth: '68px', textAlign: 'center' } }, el('div', { style: { font: '700 24px Georgia, serif', lineHeight: 1.05 } }, F.before ? 'v' : (S.done || x.M.done ? (S.sets[0] + '\u2013' + S.sets[1]) : (S.sc[0] + '\u2013' + S.sc[1]))), F.before ? null : el('div', { style: { fontSize: '10.5px', color: '#e8c46a', fontWeight: 600 } }, 'SETS ' + (S.sets?.[0] ?? 0) + '\u2013' + (S.sets?.[1] ?? 0))), side(F.B, 1)));
  const status = F.before ? 'Starts at ' + fmtM(x.M.at) : S.done || x.M.done ? 'Full time' : '\u25cf Live \u00b7 rally of ' + (S.hits || 0);
  body.append(el('div', { style: { textAlign: 'center', fontSize: '11.5px', opacity: 0.8, margin: '2px 0 6px' } }, status + ' \u00b7 ' + F.venue + (x.classic ? '' : ', ' + F.A.st) + (x.classic ? '' : ' \u00b7 ' + (S.PA?.name || '') + ' v ' + (S.PB?.name || ''))));
  const log = el('div', { style: { maxHeight: '150px', overflowY: 'auto', borderTop: '1px solid rgba(255,255,255,.08)', paddingTop: '5px', lineHeight: 1.4 } });
  const show = F.before ? F.lines : F.lines.slice(-7);
  for (const l of show) log.append(el('div', { style: { marginBottom: '4px' } }, el('span', { style: { color: '#e8c46a', fontWeight: 600, fontSize: '11.5px' } }, l.who.name + ': '), el('span', { style: l.kind === 'crowd' ? { fontStyle: 'italic', opacity: 0.85 } : null }, l.text)));
  body.append(log); log.scrollTop = log.scrollHeight;
  const last = [...F.lines].reverse().find((l) => l.kind !== 'venue') || F.lines[0];
  P._state = { key: x.M.key, sc: [...S.sc], lines: F.lines.length, last: last?.text, who: last?.who?.name, live: !F.before && !(S.done || x.M.done), venue: F.venue, minute: air.m };
  // speak the newest call, in that commentator's own voice
  if (listen && open && last && last.text !== lastSpoken && !F.before) {
    const now = performance.now();
    if (now - lastSpeakAt > 3500 && !document.getElementById('pongtv') && !G._inArena) { lastSpoken = last.text; lastSpeakAt = now; try { G.voices?.say?.(last.who, last.text, { interrupt: false }); } catch (e) { /* no voice */ } }
  }
}
export function openPanel(G, key = null) { G = G || G0; open = true; minimized = false; if (key) chosen = key; ensurePanel().style.display = 'block'; render(G); }
export function closePanel(G) { G = G || G0; open = false; userClosed = G.career?.s?.day ?? -1; if (panel) panel.style.display = 'none'; }
export const panelState = () => (panel && open ? panel._state || null : null);

// ---- the gate of a host city's ground
export async function hostGroundScene(G, sp) {
  const ui = G.ui, st = sp.state, I = teamIdentity(st), L = G.career.s.league, T = L?.teams || [], air = onAir(G), m = air.m;
  const tonight = card(G).filter((x) => !x.classic && (x.a?.st === st || x.b?.st === st));
  const home = tonight.find((x) => x.a?.st === st);
  const team = T.find((t) => t.st === st);
  const line = I.ground + ', ' + st + '. Home of the ' + st + ' ' + I.nick + ': ' + STYLES[I.style].name.toLowerCase() + ', ' + STYLES[I.style].note + '. ' + I.lore + ' Their motto: \u201c' + I.motto + '.\u201d' + (team ? ' This season: ' + team.w + ' won, ' + team.l + ' lost.' : '');
  const ch = [];
  if (home && !home.M.done && m >= home.M.at) ch.push({ t: 'Go in and watch: ' + home.a.name + ' v ' + home.b.name, sub: '\u25cf Live on the court now', k: 'in' });
  else if (home) ch.push({ t: 'Tonight at home: ' + home.a.name + ' v ' + home.b.name, sub: home.M.done ? 'Finished' : 'First serve ' + fmtM(home.M.at), k: 'in' });
  else if (tonight.length) ch.push({ t: 'The ' + I.nick + ' are away tonight', sub: tonight.map((x) => x.a.name + ' v ' + x.b.name).join(', '), k: 'cast' });
  ch.push({ t: 'The League channel', sub: air.live.length ? '\u25cf ' + air.live.length + ' live now' : 'Tonight\u2019s matches, with commentary', k: 'cast' });
  ch.push({ t: 'The League on the phone', sub: 'The table and the clubs', k: 'phone' });
  ch.push({ t: 'Leave' });
  const i = await ui.say({ name: I.ground, role: 'The gate \u00b7 ' + st, line, choices: ch }); ui.endTalk();
  const k = ch[i]?.k;
  if (k === 'in' && home) { if (!home.M.done && m >= home.M.at) PG.watchMatch(G, { ...home.M, d: home.d, season: home.season, phase: home.phase, round: home.round, live: true }); else openPanel(G, home.M.key); }
  if (k === 'cast') openPanel(G);
  if (k === 'phone') G.phone?.open?.('league');
}

// ---- phone: the clubs of the League, with crests, colours, grounds and lore
export function clubsBlock(G, b) {
  const L = G.career?.s?.league; if (!L) return;
  b.append(el('div', { style: { margin: '14px 0 4px', font: '600 11px/1 var(--sans,system-ui)', letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.7 } }, 'The clubs and their grounds'));
  b.append(el('button', { class: 'btn small primary', style: { marginBottom: '6px' }, onclick: () => { G.phone?.close?.(); openPanel(G); } }, '\u25d0 The League channel \u00b7 live broadcast'));
  for (const t of L.teams) {
    const I = teamIdentity(t.st);
    b.append(el('div', { style: { display: 'flex', gap: '8px', alignItems: 'flex-start', padding: '5px 0', borderBottom: '1px solid rgba(255,255,255,.06)', borderLeft: '4px solid ' + I.cols[0], paddingLeft: '6px' } },
      crestImg(t.st, 36),
      el('div', { style: { fontSize: '12.5px' } }, el('div', { style: { fontWeight: 600 } }, t.st + ' ' + I.nick, el('span', { style: { fontWeight: 400, opacity: 0.75 } }, ' \u00b7 ' + I.ground)),
        el('div', { style: { opacity: 0.85 } }, STYLES[I.style].name + ' \u00b7 \u201c' + I.motto + '\u201d'),
        el('div', { style: { opacity: 0.7, fontSize: '11.5px' } }, I.lore))));
  }
}

function askToWatch(G, air) {
  if (document.getElementById('league-ask')) return;
  const m = air.live[0], what = m ? (m.title || m.name || ((m.a?.name || '') + (m.b ? ' v ' + m.b.name : ''))) : 'The evening\u2019s match';
  const box = el('div', { id: 'league-ask', style: { position: 'fixed', right: '16px', bottom: '96px', zIndex: 60, background: 'rgba(18,16,12,.94)', border: '1px solid rgba(232,207,150,.4)', borderRadius: '10px', padding: '10px 12px', color: '#efe6d2', font: '13px Inter, sans-serif', maxWidth: '300px' } });
  const done = () => { clearTimeout(t); box.remove(); };
  box.append(el('div', { style: { color: '#ff5a4a', fontSize: '11px', letterSpacing: '.12em' } }, '\u25cf LIVE ON THE LEAGUE CHANNEL'), el('div', { style: { margin: '4px 0 8px' } }, String(what).slice(0, 80) + ' is under way. Watch it?'),
    el('div', { style: { display: 'flex', gap: '8px' } }, el('button', { class: 'btn small', onclick: () => { done(); openPanel(G); } }, 'Watch'), el('button', { class: 'btn small', onclick: () => { done(); userClosed = G.career?.s?.day ?? -1; } }, 'Not now')));
  document.body.append(box);
  const t = setTimeout(() => box.remove(), 20000);   // left alone, the offer goes away by itself
}
export function startBroadcast(G) {
  if (G0 === G) return; G0 = G;
  import('./pong.js').then((m) => { PG = m; }).catch((e) => console.warn('broadcast', e));
  G.broadcast = { open: (k) => openPanel(G, k), close: () => closePanel(G), state: panelState, onAir: () => onAir(G), feed: (x) => feed(G, x), card: () => card(G) };
  let last = 0, wasLive = false;
  (G.tickers ||= []).push(() => {
    const now = performance.now(); if (now - last < 1000 || !PG || !G.career?.s) return; last = now;
    try {
      const air = onAir(G), live = air.live.length > 0;
      // the corner screen comes up by itself when the evening's first match goes live, unless you closed it today
      // a match going live asks first: a small card offers to watch; nothing plays unless it is taken
      if (live && !wasLive && !open && !G._inArena && userClosed !== G.career.s.day && !document.getElementById('pongtv')) askToWatch(G, air);
      wasLive = live;
      if (open) render(G);
    } catch (e) { if (!G._castWarn) { G._castWarn = 1; console.warn('broadcast', e); } }
  });
}
