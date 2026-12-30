// The Situation Room, as the original ran it: what the head of state may do about a neighbour. A protest, a recall,
// buying elsewhere, sanctions, convoys, covert help, a blockade, seizing the depots, the levy, war. What you may do
// alone depends on the form of the state and on the powers the House has granted; past that you ask Congress, or
// act first and answer for it. Every state, every neighbour and the House read each measure from where they stand,
// and the verdict comes days later. Beside the table: the direct lines to the foreign capitals, and the duty
// officer with the cables. Anyone may come in and look; only the chair may act.
import { el, clamp, rng, bus } from '../util.js';
import { h2, kick, p, acts, btn } from '../ui/ui.js';
import { REALMS, IDEO } from './state.js';
import { REGIMES, powerCount } from './regime.js';
import { REALM_GOV } from './atlasdata.js';
import { envoyRecord } from './topics.js';
import { clockWall, lineTime } from '../ui/clockwall.js';

export const WAR_ACTS = [
  { k: 'protest', t: 'Lodge a formal protest', tier: 1, hawk: 5, eff: {}, rel: -3, heat: 1, press: 2, infl: 1, d: 'Words on paper. Cheap, and noticed.' },
  { k: 'recall', t: 'Recall our ambassador', tier: 1, hawk: 12, eff: {}, rel: -7, heat: 2, press: 4, infl: 2, d: 'The chair at their capital goes empty.' },
  { k: 'alt', t: 'Buy grain from their rivals instead', tier: 1, hawk: -4, eff: { grain: -0.5 }, rel: -2, heat: 0, press: 6, bread: -0.04, infl: 2, d: 'Costs a little warmth; costs nothing in blood. A rival is pleased.' },
  { k: 'sanctions', t: 'Impose sanctions on their trade', tier: 2, hawk: 25, eff: { trade: 1 }, rel: -12, heat: 3, press: 14, bread: 0.06, infl: 3, d: 'Squeezes them, and us: our own bread may rise before theirs does.' },
  { k: 'escort', t: 'Escort the grain convoys with the fleet', tier: 2, hawk: 30, eff: { navy: 0.6 }, rel: -6, heat: 4, press: 8, bread: -0.05, infl: 3, d: 'The ships go with the carts. Somebody may fire on them.' },
  { k: 'covert', t: 'Quietly fund their opposition', tier: 2, hawk: 35, eff: { border: 0.3 }, rel: -3, heat: 2, press: 10, risk: 0.35, infl: 4, d: 'If it is found out, it is war by other means and everybody will say so.' },
  { k: 'blockade', t: 'Blockade their ports', tier: 3, hawk: 60, eff: { navy: 1, trade: 1 }, rel: -25, heat: 10, press: 30, bread: 0.05, dead: 20, infl: 6, d: 'Cuts them off. Neutral ships will have views.' },
  { k: 'strike', t: 'Seize the grain depots at the border', tier: 3, hawk: 70, eff: { border: 1 }, rel: -30, heat: 14, press: 34, bread: -0.1, dead: 60, infl: 7, d: 'Takes the bread by force. Men will die and they will say who started it.' },
  { k: 'mobilize', t: 'Call the levy', tier: 3, hawk: 50, eff: { border: 0.7 }, rel: -10, heat: 8, press: 12, unrest: 3, infl: 5, d: 'Readiness up, and every household with a son has an opinion.' },
  { k: 'war', t: 'Declare war', tier: 4, hawk: 90, eff: { navy: 1, trade: 1, border: 1 }, rel: -50, heat: 25, press: 55, dead: 200, infl: 10, d: 'The whole of the state goes to it. There is no taking it back.' },
];
const REALM_INT = { reach: { grain: 1, trade: 0.8, border: 0.8, navy: 0.2 }, horn: { navy: 1, trade: 0.7, border: 0.3 }, pale: { trade: 0.5, border: 0.6, grain: 0.6 }, marches: { border: 1, trade: 0.4, navy: 0.1 }, isles: { navy: 0.8, trade: 0.6 }, rift: { border: 0.5, trade: 0.3 } };
const REALM_RIVAL = { reach: 'pale', pale: 'reach', horn: 'isles', isles: 'horn', marches: 'rift', rift: 'marches' };
const WHY_NOT = { navy: 'does not want warships near its coast', trade: 'lives by the trade this would stop', border: 'does not want soldiers moving along a frontier', grain: 'sells grain itself and does not like the price moved' };
const CREED_DEF = { latin: 8, kerk: 4, flame: 10, circle: -6, poll: 0, study: -8, green: -10, none: 0, self: 4, consul: 12 };
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const relLabel = (v) => (v >= 60 ? 'close' : v >= 25 ? 'warm' : v > -25 ? 'correct' : v > -60 ? 'cold' : 'hostile');
const W = (G) => (G.seed.world = G.seed.world || { foe: null, heat: 12 });
const foeOf = (G) => {
  const s = G.career.s;
  const activeGeo = (s.geo?.war || []).find((x) => x.a === 'us' || x.b === 'us');
  if (activeGeo) return activeGeo.a === 'us' ? activeGeo.b : activeGeo.a;
  if (s.conflict?.war && s.conflict.k) return s.conflict.k;
  if (W(G).foe && W(G).war) return W(G).foe;
  const lowest = Object.entries(s.realms || {}).sort((a, b) => a[1] - b[1])[0]?.[0];
  return lowest || Object.keys(REALMS)[0] || 'reach';
};

// how far the chair may go alone: the form of the state, and every power the House has granted since
export function latitude(G) {
  const form = G.seed.nation?.form || 'republic', base = { empire: 3, monarchy: 3, consular: 3, national: 2, conservative: 1, commonwealth: 1, republic: 1, democracy: 0 }[form] ?? 1;
  let pw = 0; try { pw = powerCount(G); } catch (e) { /* */ }
  return { form, lat: base + Math.floor(pw / 3), pw };
}
function authorised(G, a) {
  const s = G.career.s, L = latitude(G), auth = s.warAuth && s.warAuth.until >= s.day && s.warAuth.tier >= a.tier;
  const F = 'the ' + (REGIMES[L.form]?.t || 'Republic');
  if (a.tier === 1) return { ok: true, why: 'Statements and trade diplomacy are the chair\u2019s alone.' };
  if (L.lat >= a.tier) return { ok: true, why: `Under ${F}, with ${L.pw} power${L.pw === 1 ? '' : 's'} granted by the House, this is within the executive\u2019s own power.` };
  if (auth) return { ok: true, why: `Congress authorised action of this kind, until day ${s.warAuth.until}.` };
  return { ok: false, why: `Under ${F}, with ${L.pw} power${L.pw === 1 ? '' : 's'} granted by the House, this needs Congress. You may ask it, or act first and answer for it.` };
}
function stateBacking(G, S, a, tk) {
  let v = 50 + ((S.lean || 0) * 0.3 + (CREED_DEF[S.creed] || 0)) * (a.hawk / 40);
  if (tk === 'reach' && a.tier >= 2) v += ((G.career.s.bread || 1) - 1) * 20;
  if (a.eff.trade && (S.ind || 50) > 70) v -= 10;
  if (a.tier >= 3 && (S.unrest || 0) > 55) v -= 8;
  return clamp(Math.round(v), 5, 95);
}
function realmView(G, rk, a, tk) {
  const I = REALM_INT[rk] || {}, rel = (G.career.s.realms || {})[rk] || 0; let s = 0, worst = null, wv = 0;
  for (const e of Object.keys(a.eff)) { const c = (I[e] || 0) * a.eff[e]; s -= c * 0.8; if (c > wv) { wv = c; worst = e; } }
  if (REALM_RIVAL[tk] === rk) s += 0.6; if (REALM_RIVAL[rk] === tk) s += 0.15; s += rel / 250; if (a.tier >= 3) s -= 0.25;
  s = clamp(s, -1, 1);
  const why = s > 0.25 ? (REALM_RIVAL[tk] === rk ? `has its own account to settle with ${REALMS[tk]}` : 'reads it as long overdue') : s < -0.25 ? (WHY_NOT[worst] || 'does not like where this is going') : 'is waiting to see who blinks';
  return { k: rk, t: REALMS[rk], s, why };
}
// the House, seat by seat: each party's appetite for force against how far this goes
function houseFavour(G, a) {
  const seats = G.career.house?.seats || []; if (!seats.length) return 0.5;
  let y = 0; for (const x of seats) { const d = (IDEO[x.party] || IDEO.IND).def; y += clamp(0.5 + (d / 100) * (a.hawk / 50) - a.tier * 0.04 + (G.career.s.mood || 0) / 200, 0.02, 0.98); }
  return y / seats.length;
}
export function plan(G, a, tk) {
  const rows = (G.seed.states || []).map((S) => ({ n: S.n, b: stateBacking(G, S, a, tk), pop: S.pop || 1 })), tot = rows.reduce((x, r) => x + r.pop, 0) || 1;
  rows.sort((x, z) => z.b - x.b);
  return { house: houseFavour(G, a), states: rows, nat: Math.round(rows.reduce((x, r) => x + r.b * r.pop, 0) / tot), views: Object.keys(REALMS).filter((k) => k !== tk).map((k) => realmView(G, k, a, tk)) };
}
function apply(G, a, tk, how) {
  const C = G.career, s = C.s, w = W(G), msg = [];
  s.influence = clamp((s.influence || 0) - a.infl, 0, 100);
  s.realms[tk] = clamp((s.realms[tk] || 0) + a.rel, -100, 100); w.heat = clamp((w.heat || 0) + a.heat, 0, 100);
  if (a.bread) s.bread = +clamp((s.bread || 1) + a.bread, 0.7, 2.6).toFixed(2);
  if (a.dead) w.dead = (w.dead || 0) + a.dead;
  if (a.unrest) for (const S of G.seed.states || []) S.unrest = clamp((S.unrest || 0) + a.unrest, 0, 100);
  if (a.risk && Math.random() < a.risk) { s.realms[tk] = clamp(s.realms[tk] - 15, -100, 100); w.heat = clamp(w.heat + 6, 0, 100); msg.push(`Your hand in it is found out. ${cap(REALMS[tk])} says so in public.`); }
  if (!s.conflict || s.conflict.k !== tk) s.conflict = { k: tk, pressure: 0, started: s.day, acts: [], due: s.day + 5 + Math.floor(Math.random() * 3) };
  s.conflict.pressure += a.press; s.conflict.acts.push({ k: a.k, d: s.day, how }); s.conflict.due = Math.max(s.conflict.due, s.day + 3);
  if (a.k === 'war') s.conflict.war = true;
  C.wire(`The ${G.headTitle}: ${a.t.toLowerCase()} (${REALMS[tk]}).`, a.tier >= 3 ? 'The Republic Record' : 'The Wire');
  C.log(`${a.t} against ${REALMS[tk]}${how === 'pre' ? ', before Congress had voted' : ''}.`, 'foreign');
  return msg.join(' ');
}
// how each side answers, the same day
function answers(G, a, tk) {
  const C = G.career, s = C.s, pl = plan(G, a, tk), hi = pl.states[0], lo = pl.states[pl.states.length - 1], out = [];
  out.push(`${hi.n} (${hi.b}%) backs \u201c${a.t.toLowerCase()}\u201d; ${lo.n} (${lo.b}%) ${lo.b < 50 ? 'does not' : 'backs it least'}. ${pl.nat > 60 ? 'The country leans with you.' : pl.nat < 42 ? 'The country does not.' : 'The country is divided.'}`);
  for (const v of pl.views.slice().sort((x, z) => Math.abs(z.s) - Math.abs(x.s)).slice(0, 2)) { out.push(`${cap(v.t)}${v.s > 0.25 ? ' backs you quietly: it ' : v.s < -0.25 ? ' objects: it ' : ' is waiting: it '}${v.why}.`); s.realms[v.k] = clamp((s.realms[v.k] || 0) + Math.round(v.s * 4), -100, 100); }
  out.push(`${cap(REALMS[tk])} answers: ${a.tier >= 3 ? 'it calls it an act of war and mobilises its frontier guard.' : a.tier === 2 ? 'it protests, and quietly raises the price of what it still sells.' : 'it lodges a protest of its own.'}`);
  for (const S of G.seed.states || []) { const b = stateBacking(G, S, a, tk); S.unrest = clamp((S.unrest || 0) + (b < 40 ? 2 : b > 65 ? -1 : 0), 0, 100); }
  C.nudge('approval', Math.round((pl.nat - 50) / 12), 0, 100);
  return out;
}

// once a day: Congress answers requests, and a measure under way comes to its verdict
export function sitDay(G) {
  const C = G.career, s = C.s, w = W(G);
  for (const q of (s.warAsks || []).filter((x) => !x.done && x.due <= s.day)) {
    q.done = true; const a = WAR_ACTS.find((x) => x.k === q.act), pl = plan(G, a, q.k);
    if (Math.random() < clamp((pl.house - 0.35) * 1.8, 0.05, 0.95)) { s.warAuth = { tier: a.tier, until: s.day + 30, k: q.k }; C.wire(`Congress authorises action against ${REALMS[q.k]} up to \u201c${a.t.toLowerCase()}\u201d, for thirty days.`); bus.emit('notify', { from: 'The Speaker\u2019s office', text: `Congress has authorised it: ${a.t.toLowerCase()}, against ${REALMS[q.k]}. Thirty days. It is yours to use or not.` }); }
    else { C.wire(`Congress declines to authorise action against ${REALMS[q.k]}.`); bus.emit('notify', { from: 'The Speaker\u2019s office', text: `Congress declined: ${a.t.toLowerCase()}, against ${REALMS[q.k]}. ${pl.house < 0.4 ? 'The peace members found the numbers.' : 'It fell short by a handful.'}` }); }
  }
  const K = s.conflict; if (!K) return;
  w.heat = clamp((w.heat || 0) + (K.war ? 1.2 : 0.3), 0, 100); if (K.war) w.dead = (w.dead || 0) + 8 + Math.floor(Math.random() * 20);
  if (s.day < K.due) return;
  const last = WAR_ACTS.find((a) => a.k === K.acts[K.acts.length - 1]?.k) || WAR_ACTS[0], pl = plan(G, last, K.k);
  const allies = pl.views.filter((v) => v.s > 0.25).length - pl.views.filter((v) => v.s < -0.25).length;
  const score = K.pressure + pl.nat * 0.35 + allies * 4 + (Math.random() - 0.5) * 26 - (28 + ((s.realms[K.k] || 0) < -40 ? 6 : 0));
  let result, t;
  if (score > 18) { result = 'concession'; s.bread = +clamp((s.bread || 1) - 0.2, 0.7, 2.6).toFixed(2); w.heat = clamp(w.heat - 15, 0, 100); w.ration = false; C.nudge('approval', 4, 0, 100); s.standing = clamp(s.standing + 3, 0, 100); s.realms[K.k] = clamp((s.realms[K.k] || 0) + 4, -100, 100); t = `${cap(REALMS[K.k])} gives way: the grain moves, the price of bread falls, and the pressure was enough. ${K.war ? 'The war ends on terms.' : 'Nobody had to fire a shot.'}`; }
  else if (score > 2) { result = 'stalemate'; w.heat = clamp(w.heat + 3, 0, 100); C.nudge('approval', -2, 0, 100); t = `Nothing is decided with ${REALMS[K.k]}. The measures taken have cost something and settled little, and the bread has not got cheaper.`; }
  else { result = 'backfire'; s.bread = +clamp((s.bread || 1) + 0.15, 0.7, 2.6).toFixed(2); w.dead = (w.dead || 0) + 30; C.nudge('approval', -5, 0, 100); s.standing = clamp(s.standing - 3, 0, 100); for (const S of G.seed.states || []) if (stateBacking(G, S, last, K.k) < 50) S.unrest = clamp((S.unrest || 0) + 3, 0, 100); t = `${cap(REALMS[K.k])} did not give way, and the pressure came back on us: bread is dearer, there are dead to explain, and the states that never backed it are saying so.`; }
  C.wire(t, 'The Republic Record'); C.log(t, 'foreign'); bus.emit('notify', { from: 'The duty officer', text: t });
  s.conflictLog = (s.conflictLog || []).concat([{ k: K.k, d: s.day, result, acts: K.acts.length }]).slice(-8);
  s.conflict = null;
}

// the situation table
export function situationTable(G, tk) {
  const C = G.career, s = C.s, w = W(G), head = G.isHead;
  if (!Number.isFinite(s.influence)) s.influence = Math.round(G.seed.you?.influence ?? 40);
  let target = tk || foeOf(G);
  return G.ui.sheet((doc, done) => {
    const draw = () => {
      doc.replaceChildren(); doc.dataset.timestop = '1';
      const L = latitude(G), rel = (s.realms || {})[target] || 0, g = REALM_GOV[target] || {};
      // at a glance: a real war, or measures and plans short of one
      { const K = s.conflict, war = !!K?.war, b = document.createElement('div');
        b.style.cssText = 'display:inline-block;padding:3px 10px;margin-bottom:8px;border-radius:3px;font:700 12px system-ui;letter-spacing:1.5px;color:#fff;background:' + (war ? '#a3241b' : K ? '#8a6a1c' : '#2f4a6e');
        b.textContent = war ? '\u25cf LIVE WAR \u00b7 against ' + REALMS[K.k] : K ? '\u25cb MEASURES SHORT OF WAR \u00b7 ' + REALMS[K.k] : '\u25cb AT PEACE \u00b7 plans only';
        doc.append(b); }
      doc.append(kick('The Situation Room \u00b7 beneath the Executive Wing'), h2(`The ${cap(REALMS[target]).replace(/^The /, '')} question`));
      const tabs = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '6px 0 10px' } });
      for (const k of Object.keys(REALMS)) tabs.append(el('button', { class: 'btn small' + (k === target ? '' : ' ghost'), onclick: () => { target = k; draw(); } }, `${cap(REALMS[k])}${w.foe === k ? ' \u2694' : ''}`));
      doc.append(tabs);
      doc.append(clockWall(G, { highlight: target }));
      doc.append(p(`${cap(REALMS[target])} is ${relLabel(rel)} towards us (${Math.round(rel)}). The heat stands at ${Math.round(w.heat || 0)}; bread at ${(s.bread || 1).toFixed(2)}${w.ration ? ', and the northern towns are rationed' : ''}.${w.dead ? ` The dead so far: ${w.dead.toLocaleString()}.` : ''}${g.head ? ` Their ${g.head} sits at ${g.seat}; ${g.lean}.` : ''}`));
      doc.append(p(`The law as it stands: the form of the state is the ${REGIMES[L.form]?.t || 'Republic'}, and the House has granted ${L.pw} power${L.pw === 1 ? '' : 's'}, so the executive may act alone up to ${L.lat >= 4 ? 'a declaration of war' : L.lat === 3 ? 'a blockade, a strike or the levy' : L.lat === 2 ? 'sanctions, convoys and covert help' : 'protests and trade diplomacy'}.${s.warAuth && s.warAuth.until >= s.day ? ` Congress has authorised more, to tier ${s.warAuth.tier}, until day ${s.warAuth.until}.` : ''}`, { fontSize: '13.5px', color: '#555' }));
      if (s.conflict) doc.append(p(`Under way: pressure ${Math.round(s.conflict.pressure)} against ${REALMS[s.conflict.k]}; ${s.conflict.acts.length} measure${s.conflict.acts.length === 1 ? '' : 's'} taken. The verdict comes on about day ${s.conflict.due}.`, { fontWeight: '600' }));
      for (const q of (s.warAsks || []).filter((x) => !x.done)) doc.append(p(`Before Congress: ${WAR_ACTS.find((a) => a.k === q.act)?.t.toLowerCase()}, against ${REALMS[q.k]}. It answers on day ${q.due}.`, { fontStyle: 'italic' }));
      if (!head) doc.append(p(`You may look. The table belongs to the ${G.headTitle}${s.headName ? ', ' + s.headName : ''}, and every measure on it is theirs to take.`, { color: '#7a4a1a' }));
      const say = el('div', { style: { minHeight: '1em', margin: '8px 0', fontWeight: '600' } });
      for (const [i, a] of WAR_ACTS.entries()) {
        const au = authorised(G, a), pl = plan(G, a, target), top = pl.states.slice(0, 2), low = pl.states.slice(-2).reverse(), v = pl.views.slice().sort((x, z) => z.s - x.s);
        const box = el('details', { style: { margin: '6px 0', borderLeft: '3px solid ' + (a.tier >= 3 ? '#9a3b2e' : a.tier === 2 ? '#b08a3a' : '#5a7a5a'), padding: '4px 10px' } },
          el('summary', { style: { cursor: 'pointer' } }, el('b', null, a.t), el('span', { style: { color: '#777', fontSize: '12.5px' } }, ` \u00b7 tier ${a.tier} \u00b7 ${au.ok ? 'yours to do' : 'needs Congress'} \u00b7 ${a.infl} influence`)),
          p(a.d, { fontSize: '13.5px', margin: '4px 0' }), p(au.why, { fontSize: '12.5px', color: '#666' }),
          p(`How it reads at home. The House: about ${Math.round(pl.house * 100)}% favourable. The country: ${pl.nat}% back it. ${top[0].n} (${top[0].b}%) and ${top[1].n} (${top[1].b}%) back it most; ${low[0].n} (${low[0].b}%) and ${low[1].n} (${low[1].b}%) least.`, { fontSize: '12.5px' }),
          p(`How the neighbours read it. ${v.map((x) => `${cap(x.t)} ${x.s > 0.25 ? 'leans with you' : x.s < -0.25 ? 'objects' : 'is waiting'}: it ${x.why}`).join('; ')}.`, { fontSize: '12.5px' }));
        if (head) {
          const go = (how) => {
            if ((s.influence || 0) < a.infl) { say.textContent = `You are short of influence for this (${a.infl}).`; return; }
            if (how === 'ask') { s.influence = clamp(s.influence - 1, 0, 100); (s.warAsks = s.warAsks || []).push({ k: target, act: a.k, d: s.day, due: s.day + 2 }); C.wire(`The ${G.headTitle} asks Congress to authorise action against ${REALMS[target]}: ${a.t.toLowerCase()}.`); say.textContent = 'You send the request to the House and Senate. They will answer in two days.'; }
            else {
              const extra = apply(G, a, target, how), back = answers(G, a, target);
              if (how === 'pre') { const pl2 = plan(G, a, target); if (pl2.house > 0.6) { s.warAuth = { tier: a.tier, until: s.day + 30, k: target }; back.unshift('Congress votes a retroactive authorisation. It does not like being asked afterwards, and says so.'); } else { s.standing = clamp(s.standing - 3, 0, 100); back.unshift(`The House censures the ${G.headTitle} for acting against ${REALMS[target]} without its leave.`); C.wire(`The House censures the ${G.headTitle} over ${REALMS[target]}.`); } }
              say.textContent = `${how === 'pre' ? 'You act first. ' : ''}${a.t}. ${extra ? extra + ' ' : ''}${back.join(' ')} The verdict will not be in for days.`;
              G.clock.minute += 40;
            }
            bus.emit('sfx', 'tick'); setTimeout(draw, 2600);
          };
          box.append(acts(...(au.ok ? [btn('Do it', () => go('do'))] : [btn('Ask Congress (two days)', () => go('ask'), 'ghost'), btn('Act anyway, and answer for it', () => go('pre'), 'ghost')])));
        }
        doc.append(box);
      }
      doc.append(say);
      if ((s.conflictLog || []).length) { doc.append(kick('How it ended before')); for (const x of s.conflictLog.slice().reverse()) doc.append(p(`Day ${x.d}: ${REALMS[x.k]}, after ${x.acts} measure${x.acts === 1 ? '' : 's'}: ${x.result === 'concession' ? 'they gave way' : x.result === 'stalemate' ? 'nothing was settled' : 'it came back on us'}.`, { fontSize: '13px' })); }
      const peaceBtn = s.conflict?.war ? [btn('Conclude peace and end war', () => {
        const k = s.conflict.k;
        s.conflict = null; w.war = false; w.ration = false; w.heat = Math.min(w.heat || 0, 18);
        import('./geopolitics.js').then((m) => m.act(G, 'us', k, 'peace', {})).catch(() => {});
        C.wire(`Peace is concluded with ${REALMS[k] || k}. The war is over.`);
        done('peace');
      })] : [];
      doc.append(acts(...peaceBtn, btn('The tactical war & military games board', () => { done(null); import('../ui/warboard.js').then((m) => m.openWarBoard(G)); }), btn('Leave the table', () => done(null), 'ghost')));
    };
    draw();
  });
}

// the direct lines to the foreign capitals: their envoy, who answers in their own voice
export function directLines(G) {
  const s = G.career.s;
  return G.ui.sheet((doc, done) => {
    const list = () => {
      doc.replaceChildren(); doc.dataset.timestop = '1';
      doc.append(kick('The Situation Room \u00b7 the telephones'), h2('Direct lines to the foreign capitals'));
      doc.append(clockWall(G, { title: 'World time zones \u00b7 live \u00b7 local time at each capital' }));
      if (!G.isHead) doc.append(p(`The lines are the ${G.headTitle}\u2019s. The operator will put you through as a courtesy, and the other end will know who you are.`, { color: '#7a4a1a' }));
      for (const k of Object.keys(REALMS)) {
        const E = envoyRecord(G, k), v = (s.realms || {})[k] || 0;
        doc.append(el('div', { class: 'item', style: { display: 'flex', gap: '10px', alignItems: 'center' } }, el('div', { style: { flex: '1' } }, el('div', { class: 'h' }, `${cap(REALMS[k])} \u00b7 ${E.name}`), el('div', { class: 'm' }, `${relLabel(v)} (${Math.round(v)})${G.seed.world?.foe === k ? ' \u00b7 the rival this term' : ''}`)), lineTime(G, k), btn('Ring', () => call(k), 'small')));
      }
      doc.append(acts(btn('Put the receiver down', () => done(null))));
    };
    const call = (k) => {
      const E = envoyRecord(G, k), g = REALM_GOV[k] || {}, T = (s.lines = s.lines || {})[k] = (s.lines[k] || []);
      doc.replaceChildren(); doc.dataset.timestop = '1';
      doc.append(kick(`The line to ${REALMS[k]}`), h2(E.name), p(`${g.form || 'Their government'}. ${E.want}`, { fontSize: '13.5px', color: '#555' }));
      const log = el('div', { style: { maxHeight: '42vh', overflow: 'auto', margin: '8px 0' } });
      const add = (who, t) => log.append(el('p', { style: { margin: '6px 0' } }, el('b', null, who + ': '), t));
      if (!T.length) T.push({ w: E.name, t: `This is ${E.name}, for ${REALMS[k]}. I will be brief. ${E.want} What do you want from us?` });
      for (const m of T.slice(-14)) add(m.w, m.t);
      const box = el('textarea', { rows: 2, placeholder: 'Say it plainly.', style: { width: '100%', boxSizing: 'border-box' } });
      const send = async () => {
        const q = box.value.trim(); if (!q) return; box.value = ''; T.push({ w: 'You', t: q }); add('You', q);
        const a = await voice(G, k, q, T); T.push({ w: E.name, t: a }); add(E.name, a); log.scrollTop = 1e6; if (T.length > 60) T.splice(0, T.length - 60);
      };
      box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
      doc.append(log, box, acts(btn('Say it', send), btn('\u2190 The other lines', list, 'ghost'), btn('Hang up', () => done(null), 'ghost')));
      log.scrollTop = 1e6; setTimeout(() => box.focus(), 50);
    };
    list();
  });
}
async function voice(G, k, text, T) {
  const s = G.career.s, g = REALM_GOV[k] || {}, E = envoyRecord(G, k), rel = (s.realms || {})[k] || 0, LT = G.livetalk;
  if (LT?.up && LT.chat) {
    try {
      const sys = `You are ${E.name}, the envoy of ${REALMS[k]} on a direct line to ${G.seed.you?.name || 'the caller'}, ${G.title}. Your country: ${g.form}. ${g.d} Head of government: the ${g.head}, at ${g.seat}. Temper: ${g.style} The powers behind it: ${(g.powers || []).map((x) => x[0] + ' (' + x[1] + ')').join('; ')}. What moves your government: ${g.lean}. Relations stand ${relLabel(rel)} (${Math.round(rel)}). ${G.seed.world?.foe === k ? 'You are named the rival this term.' : ''} Bread is ${(s.bread || 1).toFixed(2)}. Speak as yourself, in two to four sentences, plainly, for your government; never break character.`;
      const msgs = [{ role: 'system', content: sys }, ...T.slice(-12).map((m) => ({ role: m.w === 'You' ? 'user' : 'assistant', content: m.t })), { role: 'user', content: text }];
      const r = await LT.chat(msgs, { max: 200, ms: 0 }); if (r && String(r).trim()) return String(r).trim();
    } catch (e) { /* the record */ }
  }
  const t = text.toLowerCase(), sh = (n) => { s.realms[k] = clamp((s.realms[k] || 0) + n, -100, 100); };
  if (/\b(war|attack|invade|troops|sanction|threat|ultimatum|destroy)\b/.test(t)) { sh(-4); return 'I will note that you said that, and so will my government.'; }
  if (/\b(thank|friend|ally|partner|peace|respect)\b/.test(t)) { sh(2); return 'That is generous, and I will say so at home. Friendship is cheap to say and dear to keep. We would like to keep it.'; }
  if (/\b(who runs|govern|power|council|assembly|synod|moot)\b/.test(t)) return `${g.d} In practice, ${g.powers?.[0]?.[0]} and ${g.powers?.[1]?.[0]} decide more than the books say.`;
  if (/\b(want|need|ask|request|why)\b/.test(t)) return `${E.want} ${cap(g.lean || '')}.`;
  if (/\b(offer|give|aid|trade|grain|oil|iron|credit|deal)\b/.test(t)) { sh(3); return `That is a serious thing to say on a telephone. Put it in writing and I will carry it to ${g.seat || 'the capital'}.`; }
  return rel > 25 ? 'We are glad you rang. Is there something particular?' : rel < -25 ? 'I am listening. I cannot promise to enjoy it.' : 'I hear you. My government prefers it in writing, but I will tell them you rang.';
}

// the duty officer: the cables of the day, and the state of the frontier
export function dutyOfficer(G) {
  const s = G.career.s, w = W(G), r = rng('cables' + s.day);
  const lines = [];
  for (const [k, v] of Object.entries(s.realms || {}).sort((a, b) => a[1] - b[1]).slice(0, 3)) lines.push(`${cap(REALMS[k])}: ${relLabel(v)} (${Math.round(v)}). ${REALM_GOV[k]?.powers?.[Math.floor(r() * 3)]?.[0] ? cap(REALM_GOV[k].powers[Math.floor(r() * 3)][0]) + ' are said to be restless.' : ''}`);
  const hot = (G.seed.states || []).slice().sort((a, b) => (b.unrest || 0) - (a.unrest || 0)).slice(0, 2);
  return G.ui.sheet((doc, done) => {
    doc.append(kick('The Situation Room \u00b7 the duty officer'), h2('The cables this morning'));
    doc.append(p(`Abroad. The rival this term is ${REALMS[foeOf(G)]}, heat ${Math.round(w.heat || 0)}.${w.war ? ` We are at war with them: ${(w.dead || 0).toLocaleString('en-US')} dead so far.` : ' No shots fired.'}`));
    doc.append(p(`At home. Bread stands at ${(s.bread || 1).toFixed(2)}${w.ration ? ', and the northern towns are rationed' : ''}. The weather: ${(G.sky?.w?.name || 'fair').toLowerCase()}.${w.last ? ' The harvest: ' + w.last + '.' : ''}`, { fontSize: '13.5px' }));
    for (const l of lines) doc.append(p(l, { fontSize: '13.5px' }));
    doc.append(p(`At home, the restless states: ${hot.map((x) => `${x.n} (${Math.round(x.unrest || 0)})`).join(' and ')}.`, { fontSize: '13.5px' }));
    if (s.conflict) doc.append(p(`The measure under way against ${REALMS[s.conflict.k]} comes to its verdict on about day ${s.conflict.due}.`, { fontWeight: '600' }));
    doc.append(acts(btn('Thank them', () => done(null))));
  });
}

export function startSitroom(G) { import('./geopolitics.js').then((m) => m.retireReachWar?.(G)).catch(() => {}); bus.on('newday', () => { try { sitDay(G); } catch (e) { console.warn('situation room', e); } }); }
