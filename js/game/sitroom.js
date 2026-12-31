// The Situation Room & RTS War Table: unified strategic command beneath the Executive Wing.
// Embeds the live interactive RTS World Map alongside plain-English direct command orders,
// authority checks, Congressional war powers, peace settlement, direct foreign cables, and duty officer briefings.
import { el, clamp, rng, bus } from '../util.js';
import { h2, kick, p, acts, btn } from '../ui/ui.js';
import { REALMS, IDEO } from './state.js';
import { REGIMES, powerCount } from './regime.js';
import { REALM_GOV } from './atlasdata.js';
import { envoyRecord } from './topics.js';
import { clockWall, lineTime } from '../ui/clockwall.js';
import { worldMapView, buildWorldMapModel } from '../ui/worldmap.js';

export const WAR_ACTS = [
  {
    k: 'protest', t: 'Formal Diplomatic Protest', cat: 'diplomacy', tier: 1, hawk: 5, eff: {},
    rel: -3, heat: 1, press: 2, infl: 1,
    d: 'Deliver an official written warning to their embassy. Low cost, signals displeasure without risking escalation.',
    plain: 'Slight drop in relations (-3), minimal tension (+1). Costs 1 Influence.',
  },
  {
    k: 'recall', t: 'Recall Ambassador', cat: 'diplomacy', tier: 1, hawk: 12, eff: {},
    rel: -7, heat: 2, press: 4, infl: 2,
    d: 'Pull our chief envoy home from their capital to freeze routine diplomacy and apply public pressure.',
    plain: 'Cools relations (-7), raises diplomatic pressure. Costs 2 Influence.',
  },
  {
    k: 'alt', t: 'Redirect Grain Trade to Rivals', cat: 'diplomacy', tier: 1, hawk: -4, eff: { grain: -0.5 },
    rel: -2, heat: 0, press: 6, bread: -0.04, infl: 2,
    d: 'Shift Republic grain purchases to their competitors. Eases bread prices at home without firing a shot.',
    plain: 'Lowers bread prices (-0.04), adds pressure (+6), zero military tension. Costs 2 Influence.',
  },
  {
    k: 'sanctions', t: 'Impose Trade Sanctions', cat: 'diplomacy', tier: 2, hawk: 25, eff: { trade: 1 },
    rel: -12, heat: 3, press: 14, bread: 0.06, infl: 3,
    d: 'Restrict bilateral commerce and shipping credit. Hits their treasury hard, though domestic bread prices may tick up.',
    plain: 'Strong economic pressure (+14), relations -12, bread +0.06. Costs 3 Influence.',
  },
  {
    k: 'escort', t: 'Escort Convoys with the Fleet', cat: 'military', tier: 2, hawk: 30, eff: { navy: 0.6 },
    rel: -6, heat: 4, press: 8, bread: -0.05, infl: 3,
    d: 'Assign Republic warships to guard merchant grain convoys. Protects supply lines and eases bread prices, with naval friction risk.',
    plain: 'Secures supply lines (bread -0.05), naval pressure (+8), tension +4. Costs 3 Influence.',
  },
  {
    k: 'covert', t: 'Covert Opposition Funding', cat: 'military', tier: 2, hawk: 35, eff: { border: 0.3 },
    rel: -3, heat: 2, press: 10, risk: 0.35, infl: 4,
    d: 'Quietly finance internal rivals inside their capital. High leverage if hidden; diplomatic scandal if exposed.',
    plain: 'Adds covert pressure (+10); 35% exposure risk (-15 relations if caught). Costs 4 Influence.',
  },
  {
    k: 'mobilize', t: 'Mobilize Frontier Guard (Call the Levy)', cat: 'military', tier: 3, hawk: 50, eff: { border: 0.7 },
    rel: -10, heat: 8, press: 12, unrest: 3, infl: 5,
    d: 'Raise Republic Army readiness and deploy reserves to the border. Signals serious resolve, though households feel the draft.',
    plain: 'Raises force readiness & pressure (+12), tension +8, domestic unrest +3. Costs 5 Influence.',
  },
  {
    k: 'blockade', t: 'Naval Port Blockade', cat: 'military', tier: 3, hawk: 60, eff: { navy: 1, trade: 1 },
    rel: -25, heat: 10, press: 30, bread: 0.05, dead: 20, infl: 6,
    d: 'Seal their harbors with Republic warships. Cuts off maritime trade but risks casualties and neutral-ship incidents.',
    plain: 'Heavy pressure (+30), tension +10, ~20 casualties, relations -25. Costs 6 Influence.',
  },
  {
    k: 'strike', t: 'Seize Border Grain Depots', cat: 'military', tier: 3, hawk: 70, eff: { border: 1 },
    rel: -30, heat: 14, press: 34, bread: -0.1, dead: 60, infl: 7,
    d: 'Order a cross-border raid to capture forward grain depots. Drops bread prices immediately at the cost of bloodshed.',
    plain: 'Major pressure (+34), bread -0.10, ~60 casualties, tension +14. Costs 7 Influence.',
  },
  {
    k: 'war', t: 'Declare Full War', cat: 'war', tier: 4, hawk: 90, eff: { navy: 1, trade: 1, border: 1 },
    rel: -50, heat: 25, press: 55, dead: 200, infl: 10,
    d: 'Commit the Republic to full armed conflict. Unlocks full theater operations until a formal peace is concluded.',
    plain: 'Starts a live war (+55 pressure, tension +25, heavy casualties). Costs 10 Influence.',
  },
];

const REALM_INT = {
  reach: { grain: 1, trade: 0.8, border: 0.8, navy: 0.2 },
  horn: { navy: 1, trade: 0.7, border: 0.3 },
  pale: { trade: 0.5, border: 0.6, grain: 0.6 },
  marches: { border: 1, trade: 0.4, navy: 0.1 },
  isles: { navy: 0.8, trade: 0.6 },
  rift: { border: 0.5, trade: 0.3 },
};
const REALM_RIVAL = { reach: 'pale', pale: 'reach', horn: 'isles', isles: 'horn', marches: 'rift', rift: 'marches' };
const WHY_NOT = {
  navy: 'does not want warships near its coast',
  trade: 'lives by the trade this would stop',
  border: 'does not want soldiers moving along a frontier',
  grain: 'sells grain itself and does not like the price moved',
};
const CREED_DEF = { latin: 8, kerk: 4, flame: 10, circle: -6, poll: 0, study: -8, green: -10, none: 0, self: 4, consul: 12 };
const cap = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : '');
const relLabel = (v) => (v >= 60 ? 'Close' : v >= 25 ? 'Warm' : v > -25 ? 'Neutral' : v > -60 ? 'Cold' : 'Hostile');
const heatLabel = (h) => (h >= 70 ? 'Crisis' : h >= 45 ? 'Elevated' : h >= 22 ? 'Watchful' : 'Calm');
const breadLabel = (b, ration) => (ration ? 'Rationed' : b >= 1.35 ? 'High' : b >= 1.12 ? 'Tight' : 'Stable');

const W = (G) => (G.seed.world = G.seed.world || { foe: null, heat: 12 });
const foeOf = (G) => {
  const s = G.career?.s || {};
  const activeGeo = (s.geo?.war || []).find((x) => x.a === 'us' || x.b === 'us');
  if (activeGeo) return activeGeo.a === 'us' ? activeGeo.b : activeGeo.a;
  if (s.conflict?.war && s.conflict.k) return s.conflict.k;
  if (W(G).foe && W(G).war) return W(G).foe;
  const lowest = Object.entries(s.realms || {}).sort((a, b) => a[1] - b[1])[0]?.[0];
  return lowest || Object.keys(REALMS)[0] || 'reach';
};

// how far the chair may go alone: the form of the state, and every power the House has granted since
export function latitude(G) {
  const form = G.seed?.nation?.form || 'republic';
  const base = { empire: 3, monarchy: 3, consular: 3, national: 2, conservative: 1, commonwealth: 1, republic: 1, democracy: 0 }[form] ?? 1;
  let pw = 0;
  try { pw = powerCount(G); } catch (e) { /* */ }
  return { form, lat: base + Math.floor(pw / 3), pw };
}

function authScopeLabel(lat) {
  if (lat >= 4) return 'Full War Powers';
  if (lat === 3) return 'Military Strikes, Blockades & Mobilization';
  if (lat === 2) return 'Sanctions, Escorts & Covert Ops';
  return 'Diplomatic Protests & Trade Shifts';
}

function authorised(G, a) {
  const s = G.career.s, L = latitude(G), auth = s.warAuth && s.warAuth.until >= s.day && s.warAuth.tier >= a.tier;
  const F = 'the ' + (REGIMES[L.form]?.t || 'Republic');
  if (a.tier === 1) return { ok: true, why: 'Diplomatic statements and trade shifts are within direct executive authority.' };
  if (L.lat >= a.tier) return { ok: true, why: 'Authorized directly under ' + F + ' (' + L.pw + ' House power' + (L.pw === 1 ? '' : 's') + ' granted).' };
  if (auth) return { ok: true, why: 'Authorized by Congress through Day ' + s.warAuth.until + '.' };
  return { ok: false, why: 'Requires Congressional approval under ' + F + '. Request a 2-day vote or act first and answer to the House.' };
}

function stateBacking(G, S, a, tk) {
  let v = 50 + ((S.lean || 0) * 0.3 + (CREED_DEF[S.creed] || 0)) * (a.hawk / 40);
  if (tk === 'reach' && a.tier >= 2) v += ((G.career.s.bread || 1) - 1) * 20;
  if (a.eff.trade && (S.ind || 50) > 70) v -= 10;
  if (a.tier >= 3 && (S.unrest || 0) > 55) v -= 8;
  return clamp(Math.round(v), 5, 95);
}

function realmView(G, rk, a, tk) {
  const I = REALM_INT[rk] || {}, rel = (G.career.s.realms || {})[rk] || 0;
  let s = 0, worst = null, wv = 0;
  for (const e of Object.keys(a.eff)) {
    const c = (I[e] || 0) * a.eff[e];
    s -= c * 0.8;
    if (c > wv) { wv = c; worst = e; }
  }
  if (REALM_RIVAL[tk] === rk) s += 0.6;
  if (REALM_RIVAL[rk] === tk) s += 0.15;
  s += rel / 250;
  if (a.tier >= 3) s -= 0.25;
  s = clamp(s, -1, 1);
  const why = s > 0.25
    ? (REALM_RIVAL[tk] === rk ? 'has its own account to settle with ' + REALMS[tk] : 'views the move as overdue')
    : s < -0.25 ? (WHY_NOT[worst] || 'objects to the escalation') : 'is watching cautiously';
  return { k: rk, t: REALMS[rk], s, why };
}

function houseFavour(G, a) {
  const seats = G.career.house?.seats || [];
  if (!seats.length) return 0.5;
  let y = 0;
  for (const x of seats) {
    const d = (IDEO[x.party] || IDEO.IND).def;
    y += clamp(0.5 + (d / 100) * (a.hawk / 50) - a.tier * 0.04 + (G.career.s.mood || 0) / 200, 0.02, 0.98);
  }
  return y / seats.length;
}

export function plan(G, a, tk) {
  const rows = (G.seed.states || []).map((S) => ({ n: S.n, b: stateBacking(G, S, a, tk), pop: S.pop || 1 }));
  const tot = rows.reduce((x, r) => x + r.pop, 0) || 1;
  rows.sort((x, z) => z.b - x.b);
  return {
    house: houseFavour(G, a),
    states: rows,
    nat: Math.round(rows.reduce((x, r) => x + r.b * r.pop, 0) / tot),
    views: Object.keys(REALMS).filter((k) => k !== tk).map((k) => realmView(G, k, a, tk)),
  };
}

// Pure-read summary for the War Table UI and deterministic tests
export function buildWarTableState(G, tk) {
  const s = G.career?.s || {}, w = G.seed?.world || {};
  const target = (tk && REALMS[tk]) ? tk : foeOf(G);
  const L = latitude(G);
  const model = buildWorldMapModel(G);
  const activeGeoWar = (s.geo?.war || []).find((x) => (x.a === 'us' || x.b === 'us') && !x.ceasefire) || null;
  const legacyWar = !!(w.war && !(model.reach?.settled && (!w.foe || w.foe === 'reach')));
  const isWar = !!(s.conflict?.war || activeGeoWar || legacyWar);
  const warTarget = s.conflict?.war ? s.conflict.k : activeGeoWar ? (activeGeoWar.a === 'us' ? activeGeoWar.b : activeGeoWar.a) : (legacyWar ? (w.foe || target) : null);
  const rel = Math.round((s.realms || {})[target] || 0);
  const heat = Math.round(w.heat || 0);
  const usUnits = (model.forces || []).filter((f) => f.owner === 'us');
  const avgReadiness = usUnits.length ? Math.round(usUnits.reduce((a, u) => a + u.readiness, 0) / usUnits.length) : 84;
  return {
    target,
    targetName: cap(REALMS[target] || target),
    standing: rel,
    standingLabel: relLabel(rel),
    status: isWar ? 'war' : s.conflict ? 'operations' : 'peacetime',
    warTarget,
    heat,
    heatLabel: heatLabel(heat),
    bread: +(s.bread || 1).toFixed(2),
    breadLabel: breadLabel(s.bread || 1, w.ration),
    influence: Math.round(Number.isFinite(s.influence) ? s.influence : (G.seed?.you?.influence ?? 40)),
    approval: Math.round(s.approval ?? 50),
    authorityScope: authScopeLabel(L.lat),
    latitude: L,
    reachSettled: !!model.reach?.settled,
    reachPeaceDay: model.reach?.day ?? null,
    usUnitsCount: usUnits.length,
    avgReadiness,
    orders: WAR_ACTS.map((a) => ({
      ...a,
      auth: authorised(G, a),
      plan: plan(G, a, target),
    })),
  };
}

function apply(G, a, tk, how) {
  const C = G.career, s = C.s, w = W(G), msg = [];
  const r = rng('sit-apply:' + s.day + ':' + tk + ':' + a.k + ':' + (s.conflict?.acts?.length || 0));
  s.influence = clamp((s.influence || 0) - a.infl, 0, 100);
  s.realms[tk] = clamp((s.realms[tk] || 0) + a.rel, -100, 100);
  w.heat = clamp((w.heat || 0) + a.heat, 0, 100);
  if (a.bread) s.bread = +clamp((s.bread || 1) + a.bread, 0.7, 2.6).toFixed(2);
  if (a.dead) w.dead = (w.dead || 0) + a.dead;
  if (a.unrest) for (const S of G.seed.states || []) S.unrest = clamp((S.unrest || 0) + a.unrest, 0, 100);
  if (a.risk && r() < a.risk) {
    s.realms[tk] = clamp(s.realms[tk] - 15, -100, 100);
    w.heat = clamp(w.heat + 6, 0, 100);
    msg.push('Covert link exposed: ' + cap(REALMS[tk]) + ' denounced our involvement publicly.');
  }
  if (!s.conflict || s.conflict.k !== tk) {
    s.conflict = { k: tk, pressure: 0, started: s.day, acts: [], due: s.day + 5 + Math.floor(r() * 3) };
  }
  s.conflict.pressure += a.press;
  s.conflict.acts.push({ k: a.k, d: s.day, how });
  s.conflict.due = Math.max(s.conflict.due, s.day + 3);
  if (a.k === 'war') { s.conflict.war = true; w.war = true; w.foe = tk; }
  C.wire('The ' + G.headTitle + ': ' + a.t.toLowerCase() + ' (' + REALMS[tk] + ').', a.tier >= 3 ? 'The Republic Record' : 'The Wire');
  C.log(a.t + ' against ' + REALMS[tk] + (how === 'pre' ? ', bypassing Congress' : '') + '.', 'foreign');
  return msg.join(' ');
}

function answers(G, a, tk) {
  const C = G.career, s = C.s, pl = plan(G, a, tk), hi = pl.states[0], lo = pl.states[pl.states.length - 1], out = [];
  if (hi && lo) out.push('Domestic: ' + pl.nat + '% public backing (' + hi.n + ' ' + hi.b + '% highest, ' + lo.n + ' ' + lo.b + '% lowest).');
  for (const v of pl.views.slice().sort((x, z) => Math.abs(z.s) - Math.abs(x.s)).slice(0, 2)) {
    out.push(cap(v.t) + ' ' + (v.s > 0.25 ? 'quietly backs us' : v.s < -0.25 ? 'objects' : 'holds back') + ' (' + v.why + ').');
    s.realms[v.k] = clamp((s.realms[v.k] || 0) + Math.round(v.s * 4), -100, 100);
  }
  out.push(cap(REALMS[tk]) + ' response: ' + (a.tier >= 3 ? 'mobilizing frontier units and condemning the strike.' : a.tier === 2 ? 'protesting and tightening export prices.' : 'issuing a counter-protest.'));
  for (const S of G.seed.states || []) {
    const b = stateBacking(G, S, a, tk);
    S.unrest = clamp((S.unrest || 0) + (b < 40 ? 2 : b > 65 ? -1 : 0), 0, 100);
  }
  C.nudge('approval', Math.round((pl.nat - 50) / 12), 0, 100);
  return out;
}

// once a day: Congress answers requests, and a measure under way comes to its verdict
export function sitDay(G) {
  const C = G.career, s = C.s, w = W(G);
  for (const q of (s.warAsks || []).filter((x) => !x.done && x.due <= s.day)) {
    q.done = true;
    const a = WAR_ACTS.find((x) => x.k === q.act) || WAR_ACTS[0], pl = plan(G, a, q.k);
    const r = rng('sit-vote:' + s.day + ':' + q.k + ':' + q.act);
    if (r() < clamp((pl.house - 0.35) * 1.8, 0.05, 0.95)) {
      s.warAuth = { tier: a.tier, until: s.day + 30, k: q.k };
      C.wire('Congress authorizes action against ' + REALMS[q.k] + ' up to "' + a.t + '" for 30 days.');
      bus.emit('notify', { from: 'The Speaker\u2019s office', text: 'Congress authorized ' + a.t + ' against ' + REALMS[q.k] + ' for 30 days.' });
    } else {
      C.wire('Congress declined to authorize ' + a.t.toLowerCase() + ' against ' + REALMS[q.k] + '.');
      bus.emit('notify', { from: 'The Speaker\u2019s office', text: 'Congress declined ' + a.t + ' against ' + REALMS[q.k] + '. ' + (pl.house < 0.4 ? 'The peace caucus held the floor.' : 'The vote fell short by a handful.') });
    }
  }
  const K = s.conflict;
  if (!K) return;
  const rd = rng('sit-day:' + s.day + ':' + K.k + ':' + K.acts.length);
  w.heat = clamp((w.heat || 0) + (K.war ? 1.2 : 0.3), 0, 100);
  if (K.war) w.dead = (w.dead || 0) + 8 + Math.floor(rd() * 20);
  if (s.day < K.due) return;
  const last = WAR_ACTS.find((a) => a.k === K.acts[K.acts.length - 1]?.k) || WAR_ACTS[0], pl = plan(G, last, K.k);
  const allies = pl.views.filter((v) => v.s > 0.25).length - pl.views.filter((v) => v.s < -0.25).length;
  const score = K.pressure + pl.nat * 0.35 + allies * 4 + (rd() - 0.5) * 26 - (28 + ((s.realms[K.k] || 0) < -40 ? 6 : 0));
  let result, t;
  if (score > 18) {
    result = 'concession';
    s.bread = +clamp((s.bread || 1) - 0.2, 0.7, 2.6).toFixed(2);
    w.heat = clamp(w.heat - 15, 0, 100);
    w.ration = false;
    if (K.war) w.war = false;
    C.nudge('approval', 4, 0, 100);
    s.standing = clamp(s.standing + 3, 0, 100);
    s.realms[K.k] = clamp((s.realms[K.k] || 0) + 4, -100, 100);
    t = cap(REALMS[K.k]) + ' conceded: grain shipments resumed and bread prices fell. ' + (K.war ? 'The war ended on Republic terms.' : 'Resolved without full war.');
  } else if (score > 2) {
    result = 'stalemate';
    w.heat = clamp(w.heat + 3, 0, 100);
    C.nudge('approval', -2, 0, 100);
    t = 'Stalemate with ' + REALMS[K.k] + ': our measures applied pressure without forcing a settlement.';
  } else {
    result = 'backfire';
    s.bread = +clamp((s.bread || 1) + 0.15, 0.7, 2.6).toFixed(2);
    w.dead = (w.dead || 0) + 30;
    C.nudge('approval', -5, 0, 100);
    s.standing = clamp(s.standing - 3, 0, 100);
    for (const S of G.seed.states || []) if (stateBacking(G, S, last, K.k) < 50) S.unrest = clamp((S.unrest || 0) + 3, 0, 100);
    t = cap(REALMS[K.k]) + ' held firm and pushed back: bread prices rose, casualties mounted, and dissenting states protested.';
  }
  C.wire(t, 'The Republic Record');
  C.log(t, 'foreign');
  bus.emit('notify', { from: 'The duty officer', text: t });
  s.conflictLog = (s.conflictLog || []).concat([{ k: K.k, d: s.day, result, acts: K.acts.length }]).slice(-8);
  s.conflict = null;
}

// ---- Immersive RTS War Table & Direct Command Console ------------------------------------------------
export function situationTable(G, tk) {
  const C = G.career, s = C.s, w = W(G), head = G.isHead;
  if (!Number.isFinite(s.influence)) s.influence = Math.round(G.seed.you?.influence ?? 40);
  let target = (tk && REALMS[tk]) ? tk : foeOf(G);
  let activeCat = 'diplomacy';
  let dispatchMsg = '';

  const cardCss = 'background:rgba(13,25,38,.92);border:1px solid #2b4459;border-radius:8px;padding:9px 11px;color:#e6edf5';
  const kCss = 'font-size:10px;text-transform:uppercase;letter-spacing:.14em;color:#c9a24a;font-weight:700;margin-bottom:3px';

  return G.ui.sheet((doc, done) => {
    doc.style.maxWidth = 'min(1320px, 98vw)';
    const draw = () => {
      doc.replaceChildren();
      doc.dataset.timestop = '1';
      doc.dataset.warTable = '1';
      const st = buildWarTableState(G, target);
      const g = REALM_GOV[target] || {};

      const shell = el('div', {
        style: {
          background: 'linear-gradient(180deg, #0b1622 0%, #0e1c2b 100%)',
          color: '#e6edf5',
          border: '1px solid #355068',
          borderRadius: '10px',
          padding: '14px',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        },
      });

      // 1. Theater Command Header
      const badgeBg = st.status === 'war' ? '#b3261e' : st.status === 'operations' ? '#9e6b14' : '#1d6b4c';
      const badgeTxt = st.status === 'war'
        ? '\u25cf LIVE WAR \u2014 ' + cap(REALMS[st.warTarget || target])
        : st.status === 'operations'
          ? '\u25d0 ACTIVE OPERATIONS \u2014 ' + cap(REALMS[s.conflict.k])
          : '\u25cf PEACETIME \u2014 STRATEGIC WATCH';
      const hdr = el('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '10px' } },
        el('div', null,
          el('div', { style: { fontSize: '10.5px', letterSpacing: '.18em', textTransform: 'uppercase', color: '#c9a24a', fontWeight: '700' } }, 'Situation Room \u00b7 Strategic War Table'),
          el('div', { style: { fontSize: '20px', fontWeight: '700', color: '#fff', marginTop: '2px' } }, 'Command Theater: ' + st.targetName)
        ),
        el('div', {
          'data-war-status': st.status,
          style: { padding: '5px 12px', borderRadius: '5px', fontWeight: '700', fontSize: '12px', letterSpacing: '.1em', color: '#fff', background: badgeBg },
        }, badgeTxt)
      );
      shell.append(hdr);

      // 2. Four Plain-English Strategic Readout Tiles
      const tiles = el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '8px', marginBottom: '10px' } });
      tiles.append(
        el('div', { style: { cssText: cardCss } },
          el('div', { style: { cssText: kCss } }, 'Target Theater'),
          el('div', { style: { fontSize: '14px', fontWeight: '700', color: '#fff' } }, st.targetName + ' \u00b7 ' + st.standingLabel + ' (' + (st.standing >= 0 ? '+' : '') + st.standing + ')'),
          el('div', { style: { fontSize: '11.5px', color: '#9eb6cc', marginTop: '2px' } }, g.head ? cap(g.head) + ' at ' + g.seat : 'Foreign sovereign theater')
        ),
        el('div', { style: { cssText: cardCss } },
          el('div', { style: { cssText: kCss } }, 'Republic Force Readiness'),
          el('div', { style: { fontSize: '14px', fontWeight: '700', color: '#fff' } }, st.avgReadiness + '% Ready \u00b7 ' + st.usUnitsCount + ' Active Commands'),
          el('div', { style: { fontSize: '11.5px', color: '#9eb6cc', marginTop: '2px' } }, st.status === 'war' ? 'Full combat mobilization in effect' : s.conflict ? 'Forward units on heightened alert' : 'Army, Navy & Air Wing on standard watch')
        ),
        el('div', { style: { cssText: cardCss } },
          el('div', { style: { cssText: kCss } }, 'Command Authority & Home Front'),
          el('div', { style: { fontSize: '13px', fontWeight: '700', color: '#fff' } }, 'Influence: ' + st.influence + ' \u00b7 Bread: ' + st.breadLabel + ' (' + st.bread.toFixed(2) + ')'),
          el('div', { style: { fontSize: '11.5px', color: '#9eb6cc', marginTop: '2px' } }, 'Direct authority: ' + st.authorityScope + (s.warAuth && s.warAuth.until >= s.day ? ' \u00b7 Congress auth through Day ' + s.warAuth.until : ''))
        ),
        el('div', { style: { cssText: cardCss } },
          el('div', { style: { cssText: kCss } }, 'Global Tension & Peace Record'),
          el('div', { style: { fontSize: '14px', fontWeight: '700', color: '#fff' } }, st.heatLabel + ' (' + st.heat + '/100)'),
          el('div', { style: { fontSize: '11.5px', color: st.reachSettled ? '#9fe0b6' : '#9eb6cc', marginTop: '2px' } },
            st.reachSettled
              ? '\u262e Peace of the Reach settled' + (st.reachPeaceDay ? ' (Day ' + st.reachPeaceDay + ')' : '') + ' \u2014 finished history'
              : (w.dead ? 'Recorded casualties: ' + w.dead.toLocaleString('en-US') : 'No active shooting wars'))
        )
      );
      shell.append(tiles);

      // Compact world clocks strip
      const cwWrap = el('div', { style: { marginBottom: '10px', opacity: '0.95' } });
      cwWrap.append(clockWall(G, { highlight: target }));
      shell.append(cwWrap);

      // 3. Main Two-Column War Table: RTS Map (Left) + Plain-English Command Deck (Right)
      const grid = el('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '12px', alignItems: 'start' } });

      // Left Column: Embedded Live RTS World Map
      const mapCol = el('div', { style: { cssText: cardCss + ';padding:10px' } });
      const mapHost = el('div', { 'data-war-map-host': '1' });
      worldMapView(G, mapHost, {
        mode: 'military',
        warTable: true,
        compact: true,
        maxHeight: '48vh',
        initialTarget: target,
        onSelectTarget: (nid) => {
          if (nid && REALMS[nid] && nid !== target) {
            target = nid;
            draw();
          }
        },
      });
      mapCol.append(mapHost);
      grid.append(mapCol);

      // Right Column: Plain-English Command Orders Deck
      const cmdCol = el('div', { 'data-war-orders': '1', style: { cssText: cardCss + ';padding:12px' } });

      // Nation target selector pills
      cmdCol.append(el('div', { style: { cssText: kCss } }, 'Select Target Nation (or click on RTS map)'));
      const nTabs = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '10px' } });
      for (const k of Object.keys(REALMS)) {
        const atWarWithK = (s.conflict?.war && s.conflict.k === k) || (s.geo?.war || []).some((x) => !x.ceasefire && ((x.a === 'us' && x.b === k) || (x.b === 'us' && x.a === k)));
        const sel = k === target;
        const b = el('button', {
          'data-war-target': k,
          style: {
            cursor: 'pointer', padding: '4px 9px', borderRadius: '5px', fontSize: '11.5px', fontWeight: sel ? '700' : '500',
            border: sel ? '1px solid #c9a24a' : '1px solid #30495f',
            background: sel ? '#294866' : '#102030',
            color: sel ? '#fff' : '#bdd0e2',
          },
          onclick: () => { target = k; draw(); },
        }, cap(REALMS[k]) + (atWarWithK ? ' \u2694' : ''));
        nTabs.append(b);
      }
      cmdCol.append(nTabs);

      if (!head) {
        cmdCol.append(el('div', { style: { padding: '8px 10px', borderRadius: '6px', background: 'rgba(138,94,28,.22)', border: '1px solid #8a5e1c', color: '#f5d79b', fontSize: '12.5px', marginBottom: '10px' } },
          'Observer access: Only the ' + G.headTitle + (s.headName ? ' (' + s.headName + ')' : '') + ' may issue military or diplomatic orders.'));
      }

      // Prominent Peace / De-escalation Banner when war or active ops are underway
      if (head && (st.status === 'war' || s.conflict)) {
        const pBox = el('div', { style: { padding: '9px 10px', borderRadius: '7px', background: 'rgba(29,107,76,.22)', border: '1px solid #2e8b66', marginBottom: '10px' } });
        pBox.append(el('div', { style: { fontSize: '12px', fontWeight: '700', color: '#b9f3d2', marginBottom: '5px' } },
          st.status === 'war'
            ? 'Active War with ' + cap(REALMS[st.warTarget || target]) + ' \u2014 Peace Settlement Available'
            : 'Active Operations against ' + cap(REALMS[s.conflict.k]) + ' (Pressure ' + Math.round(s.conflict.pressure) + ', verdict Day ' + s.conflict.due + ')'));
        const pRow = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px' } });
        if (st.status === 'war') {
          pRow.append(el('button', {
            'data-war-peace': '1',
            style: { cursor: 'pointer', padding: '6px 12px', borderRadius: '5px', fontWeight: '700', fontSize: '12px', border: '1px solid #59c993', background: '#1e734e', color: '#fff' },
            onclick: () => {
              const k = st.warTarget || target;
              s.conflict = null;
              w.war = false;
              w.ration = false;
              w.heat = Math.min(w.heat || 0, 18);
              import('./geopolitics.js').then((m) => m.act(G, 'us', k, 'peace', {})).catch(() => {});
              C.wire('Peace is concluded with ' + (REALMS[k] || k) + '. The war is over.');
              C.log('Concluded peace and ended war with ' + (REALMS[k] || k) + '.', 'foreign');
              dispatchMsg = 'PEACE CONCLUDED: Hostilities with ' + cap(REALMS[k] || k) + ' have formally ended. Forces standing down.';
              bus.emit('sfx', 'tick');
              draw();
            },
          }, 'Conclude Peace & End War'));
        } else if (s.conflict) {
          pRow.append(el('button', {
            'data-war-standdown': '1',
            style: { cursor: 'pointer', padding: '5px 11px', borderRadius: '5px', fontWeight: '600', fontSize: '12px', border: '1px solid #59c993', background: '#174f3b', color: '#d8fae6' },
            onclick: () => {
              const k = s.conflict.k;
              s.conflict = null;
              w.heat = clamp((w.heat || 0) - 6, 0, 100);
              C.wire('The ' + G.headTitle + ' orders active operations against ' + (REALMS[k] || k) + ' to stand down.');
              dispatchMsg = 'STAND DOWN: Active pressure measures against ' + cap(REALMS[k] || k) + ' cancelled. Tension reduced.';
              bus.emit('sfx', 'tick');
              draw();
            },
          }, 'Stand Down Operations'));
        }
        pBox.append(pRow);
        cmdCol.append(pBox);
      }

      // Command Category Tabs
      const cats = [
        ['diplomacy', 'Diplomacy & Trade'],
        ['military', 'Military Operations'],
        ['war', 'War & UN Mandate'],
      ];
      const catBar = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '10px', borderBottom: '1px solid #243b4f', paddingBottom: '8px' } });
      for (const [cid, clab] of cats) {
        const on = activeCat === cid;
        catBar.append(el('button', {
          'data-war-cat': cid,
          style: {
            cursor: 'pointer', padding: '5px 10px', borderRadius: '5px', fontSize: '12px', fontWeight: on ? '700' : '500',
            border: on ? '1px solid #c9a24a' : '1px solid #2b4459',
            background: on ? '#27425c' : '#0f1e2c',
            color: on ? '#ffe9b0' : '#a8c1d8',
          },
          onclick: () => { activeCat = cid; draw(); },
        }, clab));
      }
      cmdCol.append(catBar);

      // Helper to execute an order cleanly
      const issueOrder = (a, how) => {
        if ((s.influence || 0) < a.infl) {
          dispatchMsg = 'INSUFFICIENT INFLUENCE: "' + a.t + '" requires ' + a.infl + ' Influence (you have ' + Math.round(s.influence || 0) + ').';
          draw();
          return;
        }
        if (how === 'ask') {
          s.influence = clamp(s.influence - 1, 0, 100);
          (s.warAsks = s.warAsks || []).push({ k: target, act: a.k, d: s.day, due: s.day + 2 });
          C.wire('The ' + G.headTitle + ' requests Congressional authorization for ' + a.t.toLowerCase() + ' against ' + REALMS[target] + '.');
          dispatchMsg = 'CONGRESS REQUEST SENT: Vote on "' + a.t + '" against ' + cap(REALMS[target]) + ' scheduled for Day ' + (s.day + 2) + '.';
        } else {
          const extra = apply(G, a, target, how);
          const back = answers(G, a, target);
          if (how === 'pre') {
            const pl2 = plan(G, a, target);
            if (pl2.house > 0.6) {
              s.warAuth = { tier: a.tier, until: s.day + 30, k: target };
              back.unshift('Congress passed retroactive authorization (30 days).');
            } else {
              s.standing = clamp(s.standing - 3, 0, 100);
              back.unshift('The House censured the ' + G.headTitle + ' for acting without authorization (-3 standing).');
              C.wire('The House censures the ' + G.headTitle + ' over ' + REALMS[target] + '.');
            }
          }
          dispatchMsg = 'ORDER EXECUTED \u2014 ' + a.t.toUpperCase() + ' (' + cap(REALMS[target]) + '): ' + (extra ? extra + ' ' : '') + back.join(' ') + ' Verdict expected Day ' + (s.conflict?.due ?? (s.day + 5)) + '.';
          if (G.clock) G.clock.minute += 40;
        }
        bus.emit('sfx', 'tick');
        draw();
      };

      // Order Cards for Active Category
      const list = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '42vh', overflowY: 'auto', paddingRight: '3px' } });
      const visibleOrders = st.orders.filter((o) => o.cat === activeCat);
      for (const o of visibleOrders) {
        const accent = o.tier >= 4 ? '#c62828' : o.tier === 3 ? '#d47a2a' : o.tier === 2 ? '#c9a24a' : '#3d8b6b';
        const card = el('div', {
          'data-war-order-card': o.k,
          style: { background: 'rgba(18,33,49,.9)', border: '1px solid #2b4459', borderLeft: '4px solid ' + accent, borderRadius: '7px', padding: '9px 11px' },
        });
        card.append(
          el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' } },
            el('strong', { style: { fontSize: '13.5px', color: '#fff' } }, o.t),
            el('span', { style: { fontSize: '11px', padding: '2px 7px', borderRadius: '4px', background: o.auth.ok ? 'rgba(46,139,102,.28)' : 'rgba(198,139,40,.25)', color: o.auth.ok ? '#a8f0c6' : '#f7d894', fontWeight: '600' } },
              o.auth.ok ? '\u2713 Ready to Order' : '\u2696 Needs Congress')
          ),
          el('div', { style: { fontSize: '12px', color: '#cfe0ef', marginTop: '4px', lineHeight: '1.4' } }, o.d),
          el('div', { style: { fontSize: '11.5px', color: '#9ab4cc', marginTop: '4px' } },
            o.plain + ' \u00b7 House ~' + Math.round(o.plan.house * 100) + '% \u00b7 Public ' + o.plan.nat + '%'),
          el('div', { style: { fontSize: '11px', color: '#83a0ba', marginTop: '2px', fontStyle: 'italic' } }, o.auth.why)
        );
        if (head) {
          const btnRow = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '7px' } });
          if (o.auth.ok) {
            btnRow.append(el('button', {
              'data-war-exec': o.k,
              style: { cursor: 'pointer', padding: '5px 11px', borderRadius: '5px', fontSize: '12px', fontWeight: '700', border: '1px solid #c9a24a', background: '#264766', color: '#fff' },
              onclick: () => issueOrder(o, 'do'),
            }, 'Issue Order (' + o.infl + ' Influence)'));
          } else {
            btnRow.append(
              el('button', {
                'data-war-ask': o.k,
                style: { cursor: 'pointer', padding: '5px 10px', borderRadius: '5px', fontSize: '11.5px', fontWeight: '600', border: '1px solid #4c7091', background: '#163047', color: '#dceaf7' },
                onclick: () => issueOrder(o, 'ask'),
              }, 'Request Congress Approval (2 days)'),
              el('button', {
                'data-war-bypass': o.k,
                style: { cursor: 'pointer', padding: '5px 10px', borderRadius: '5px', fontSize: '11.5px', fontWeight: '600', border: '1px solid #a84b3a', background: '#3a1d1c', color: '#ffd1c9' },
                onclick: () => issueOrder(o, 'pre'),
              }, 'Order Immediately (Bypass Congress \u00b7 ' + o.infl + ' Infl)')
            );
          }
          card.append(btnRow);
        }
        list.append(card);
      }

      // Extra UN Ceasefire / Mandate card in War & UN tab
      if (activeCat === 'war') {
        const unCard = el('div', {
          'data-war-order-card': 'un-mandate',
          style: { background: 'rgba(18,36,56,.9)', border: '1px solid #2b4e70', borderLeft: '4px solid #59a8eb', borderRadius: '7px', padding: '9px 11px' },
        });
        unCard.append(
          el('strong', { style: { fontSize: '13.5px', color: '#d7eeff' } }, 'Request UN Ceasefire / Security Mandate'),
          el('div', { style: { fontSize: '12px', color: '#b6d4ec', marginTop: '4px', lineHeight: '1.4' } },
            'Bring the ' + st.targetName + ' file before the United Nations Security Council to seek a ceasefire, border ruling, or peacekeeping deployment.'),
          el('div', { style: { marginTop: '7px' } },
            el('button', {
              'data-war-un': '1',
              style: { cursor: 'pointer', padding: '5px 11px', borderRadius: '5px', fontSize: '12px', fontWeight: '600', border: '1px solid #59a8eb', background: '#183d61', color: '#e6f4ff' },
              onclick: () => {
                C.wire('The Republic files a formal United Nations diplomatic note regarding ' + REALMS[target] + '.');
                w.heat = clamp((w.heat || 0) - 3, 0, 100);
                dispatchMsg = 'UN DISPATCH FILED: Formal Republic note submitted to the UN Security Council on ' + st.targetName + ' (global tension -3).';
                bus.emit('sfx', 'tick');
                draw();
              },
            }, 'File UN Diplomatic Note')
          )
        );
        list.append(unCard);
      }
      cmdCol.append(list);

      // 4. Live Operations & After-Action Dispatch Log
      const logBox = el('div', { 'data-war-log': '1', style: { marginTop: '10px', padding: '8px 10px', borderRadius: '6px', background: 'rgba(7,15,24,.9)', border: '1px solid #243b4f', fontSize: '11.5px', color: '#c2d6e8' } });
      logBox.append(el('div', { style: { cssText: kCss } }, 'Operations & After-Action Dispatch Log'));
      if (dispatchMsg) logBox.append(el('div', { style: { color: '#ffe59c', fontWeight: '600', marginBottom: '4px' } }, '\u25b8 ' + dispatchMsg));
      if (s.conflict) logBox.append(el('div', { style: { color: '#ffd0a1', marginBottom: '3px' } }, '\u2022 Active operation vs ' + cap(REALMS[s.conflict.k]) + ': pressure ' + Math.round(s.conflict.pressure) + ' (' + s.conflict.acts.length + ' order' + (s.conflict.acts.length === 1 ? '' : 's') + '), verdict Day ' + s.conflict.due + '.'));
      for (const q of (s.warAsks || []).filter((x) => !x.done)) {
        logBox.append(el('div', { style: { color: '#b7d4ee', marginBottom: '3px' } }, '\u2022 Pending Congress vote: ' + (WAR_ACTS.find((a) => a.k === q.act)?.t || q.act) + ' vs ' + cap(REALMS[q.k]) + ' (due Day ' + q.due + ').'));
      }
      if ((s.conflictLog || []).length) {
        for (const x of s.conflictLog.slice(-3).reverse()) {
          const resTxt = x.result === 'concession' ? 'concession won' : x.result === 'stalemate' ? 'stalemate' : 'backfired';
          logBox.append(el('div', { style: { color: '#8fa9c2', marginTop: '2px' } }, '\u2022 Day ' + x.d + ' \u2014 ' + cap(REALMS[x.k] || x.k) + ': ' + resTxt + ' after ' + x.acts + ' order' + (x.acts === 1 ? '' : 's') + '.'));
        }
      } else if (!dispatchMsg && !s.conflict) {
        logBox.append(el('div', { style: { color: '#7e9ab5' } }, 'No active operations. Select a nation on the RTS map and issue a command order above when ready.'));
      }
      cmdCol.append(logBox);

      grid.append(cmdCol);
      shell.append(grid);

      // 5. Clean Command Footer
      const foot = el('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px', paddingTop: '10px', borderTop: '1px solid #243b4f' } });
      const fBtn = (label, fn, primary) => el('button', {
        style: {
          cursor: 'pointer', padding: '7px 13px', borderRadius: '6px', fontSize: '12.5px', fontWeight: '600',
          border: primary ? '1px solid #c9a24a' : '1px solid #355068',
          background: primary ? '#244666' : '#112233',
          color: primary ? '#fff' : '#cfe0ef',
        },
        onclick: fn,
      }, label);
      foot.append(
        fBtn('Open 3D Tactical Battlefield & Naval War Chart', () => { done(null); import('../ui/warboard.js').then((m) => m.openWarBoard(G)); }, true),
        fBtn('Direct Foreign Cables', () => { done(null); directLines(G); }, false),
        fBtn('Duty Officer Briefing', () => { done(null); dutyOfficer(G); }, false),
        fBtn('Step Back from War Table', () => done(null), false)
      );
      shell.append(foot);

      doc.append(shell);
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
      if (!G.isHead) doc.append(p('The lines are the ' + G.headTitle + '\u2019s. The operator will put you through as a courtesy, and the other end will know who you are.', { color: '#7a4a1a' }));
      for (const k of Object.keys(REALMS)) {
        const E = envoyRecord(G, k), v = (s.realms || {})[k] || 0;
        const activeFoe = G.seed.world?.war && G.seed.world?.foe === k;
        doc.append(el('div', { class: 'item', style: { display: 'flex', gap: '10px', alignItems: 'center' } }, el('div', { style: { flex: '1' } }, el('div', { class: 'h' }, cap(REALMS[k]) + ' \u00b7 ' + E.name), el('div', { class: 'm' }, relLabel(v) + ' (' + Math.round(v) + ')' + (activeFoe ? ' \u00b7 active conflict' : ''))), lineTime(G, k), btn('Ring', () => call(k), 'small')));
      }
      doc.append(acts(btn('Put the receiver down', () => done(null))));
    };
    const call = (k) => {
      const E = envoyRecord(G, k), g = REALM_GOV[k] || {}, T = (s.lines = s.lines || {})[k] = (s.lines[k] || []);
      doc.replaceChildren(); doc.dataset.timestop = '1';
      doc.append(kick('The line to ' + REALMS[k]), h2(E.name), p((g.form || 'Their government') + '. ' + E.want, { fontSize: '13.5px', color: '#555' }));
      const log = el('div', { style: { maxHeight: '42vh', overflow: 'auto', margin: '8px 0' } });
      const add = (who, t) => log.append(el('p', { style: { margin: '6px 0' } }, el('b', null, who + ': '), t));
      if (!T.length) T.push({ w: E.name, t: 'This is ' + E.name + ', for ' + REALMS[k] + '. I will be brief. ' + E.want + ' What do you want from us?' });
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
      const sys = 'You are ' + E.name + ', the envoy of ' + REALMS[k] + ' on a direct line to ' + (G.seed.you?.name || 'the caller') + ', ' + G.title + '. Your country: ' + g.form + '. ' + g.d + ' Head of government: the ' + g.head + ', at ' + g.seat + '. Temper: ' + g.style + ' The powers behind it: ' + (g.powers || []).map((x) => x[0] + ' (' + x[1] + ')').join('; ') + '. What moves your government: ' + g.lean + '. Relations stand ' + relLabel(rel) + ' (' + Math.round(rel) + '). Bread is ' + (s.bread || 1).toFixed(2) + '. Speak as yourself, in two to four sentences, plainly, for your government; never break character.';
      const msgs = [{ role: 'system', content: sys }, ...T.slice(-12).map((m) => ({ role: m.w === 'You' ? 'user' : 'assistant', content: m.t })), { role: 'user', content: text }];
      const r = await LT.chat(msgs, { max: 200, ms: 0 }); if (r && String(r).trim()) return String(r).trim();
    } catch (e) { /* the record */ }
  }
  const t = text.toLowerCase(), sh = (n) => { s.realms[k] = clamp((s.realms[k] || 0) + n, -100, 100); };
  const st = buildWarTableState(G), seat = g.seat || 'our capital', _sim = s.geo?.n?.[k]?.sim, head = (_sim?.leader ? _sim.leader.title + ' ' + _sim.leader.name : null) || g.head || 'the ministry';
  const tariffPct = Math.round(((s.eco?.tariff ?? 0.06) * 100));
  const atWar = st.status === 'war' && (st.warTarget === k || st.target === k);
  const p0 = g.powers?.[0]?.[0] || head, p1 = g.powers?.[1]?.[0] || 'the treasury';
  if (/\b(war|attack|invade|troops|sanction|threat|ultimatum|destroy)\b/.test(t)) {
    sh(-4);
    return E.name + ' for ' + REALMS[k] + ': with relations at ' + Math.round(rel) + ' and tension at ' + st.heat + '/100, ' + head + ' in ' + seat + ' will read that threat directly alongside ' + p0 + '.';
  }
  if (/\b(thank|friend|ally|partner|peace|respect)\b/.test(t)) {
    sh(2);
    return (atWar ? 'We are still under arms, but ' : '') + seat + ' notes your tone on Day ' + (s.day || 1) + '. With relations at ' + Math.round(rel) + ', ' + p0 + ' will judge friendship by concrete terms on ' + (E.want || 'trade and borders').toLowerCase() + '.';
  }
  if (/\b(who runs|govern|power|council|assembly|synod|moot)\b/.test(t)) {
    return (g.d || REALMS[k] + ' answers through ' + head + '.') + ' In ' + seat + ' today, ' + p0 + ' and ' + p1 + ' carry the weight when relations sit at ' + Math.round(rel) + '.';
  }
  if (/\b(want|need|ask|request|why)\b/.test(t)) {
    return E.want + ' ' + cap(g.lean || '') + ' (tariff currently ' + tariffPct + '%, bread at ƒ' + (s.bread || 1).toFixed(2) + ').';
  }
  if (/\b(offer|give|aid|trade|grain|oil|iron|credit|deal)\b/.test(t)) {
    sh(3);
    return 'With Republic tariffs at ' + tariffPct + '% and bread at ƒ' + (s.bread || 1).toFixed(2) + ', ' + p0 + ' in ' + seat + ' will review a written ' + (atWar ? 'armistice and trade' : 'commercial') + ' proposal immediately.';
  }
  return E.name + ' (' + REALMS[k] + ', relations ' + relLabel(rel) + ' ' + Math.round(rel) + ', heat ' + st.heat + '/100): ' + (atWar ? 'Our forces are engaged and ' + head + ' expects concrete terms.' : rel > 25 ? seat + ' welcomes the call — ' + (E.want || 'trade remains open') + '.' : rel < -25 ? head + ' in ' + seat + ' remains guarded until tariffs (' + tariffPct + '%) or border friction ease.' : 'Send your terms for ' + head + ' in ' + seat + '; ' + p0 + ' is watching Day ' + (s.day || 1) + ' closely.');
}

// the duty officer: the cables of the day, and the state of the frontier
export function dutyOfficer(G) {
  const s = G.career.s, w = W(G), r = rng('cables' + s.day);
  const lines = [];
  for (const [k, v] of Object.entries(s.realms || {}).sort((a, b) => a[1] - b[1]).slice(0, 3)) {
    lines.push(cap(REALMS[k]) + ': ' + relLabel(v) + ' (' + Math.round(v) + '). ' + (REALM_GOV[k]?.powers?.[Math.floor(r() * 3)]?.[0] ? cap(REALM_GOV[k].powers[Math.floor(r() * 3)][0]) + ' are active.' : ''));
  }
  const hot = (G.seed.states || []).slice().sort((a, b) => (b.unrest || 0) - (a.unrest || 0)).slice(0, 2);
  const st = buildWarTableState(G);
  return G.ui.sheet((doc, done) => {
    doc.append(kick('The Situation Room \u00b7 Duty Officer'), h2('Morning Intelligence Cables'));
    doc.append(p('Foreign posture: ' + (st.status === 'war' ? 'Active war with ' + cap(REALMS[st.warTarget || st.target]) : 'Peacetime strategic watch') + '. Global tension: ' + st.heatLabel + ' (' + st.heat + '/100).' + (st.reachSettled ? ' The Peace of the Reach remains settled history.' : '')));
    doc.append(p('Home front: Bread is ' + st.breadLabel + ' (' + st.bread.toFixed(2) + '). Weather: ' + (G.sky?.w?.name || 'fair').toLowerCase() + '.' + (w.last ? ' Harvest: ' + w.last + '.' : ''), { fontSize: '13.5px' }));
    for (const l of lines) doc.append(p(l, { fontSize: '13.5px' }));
    if (hot.length) doc.append(p('Restless states: ' + hot.map((x) => x.n + ' (' + Math.round(x.unrest || 0) + ')').join(' and ') + '.', { fontSize: '13.5px' }));
    if (s.conflict) doc.append(p('Active operation against ' + cap(REALMS[s.conflict.k]) + ' comes to its verdict around Day ' + s.conflict.due + '.', { fontWeight: '600' }));
    doc.append(acts(btn('Open War Table', () => { done(null); situationTable(G); }), btn('Dismiss', () => done(null), 'ghost')));
  });
}

export function startSitroom(G) {
  import('./geopolitics.js').then((m) => m.retireReachWar?.(G)).catch(() => {});
  bus.on('newday', () => { try { sitDay(G); } catch (e) { console.warn('situation room', e); } });
}

export function activeBorderDisputes(G) {
  const list = G?.career?.s?.geo?.disputes;
  return Array.isArray(list) ? list.filter((d) => d && d.stage !== 'resolved') : [];
}

export function envoyLineFor(G, k, intent, g = {}, E = {}, rel = 0) {
  const s = G?.career?.s || {};
  const realmName = cap(REALMS[k] || k);
  const seat = g.seat || 'our capital';
  const sim = s.geo?.n?.[k]?.sim;
  const leader = sim?.leader ? `${sim.leader.title} ${sim.leader.name}` : `our ministry in ${seat}`;
  const cycle = sim?.economy?.cycle ? ` during our current ${sim.economy.cycle}` : '';
  if (intent === 'threat') return `${realmName} will record that warning for ${leader} in ${seat}; at standing ${Math.round(rel)}, neither side can afford miscalculation.`;
  if (intent === 'warm') return `${leader} in ${seat} will welcome that tone — ${realmName} values steady dealing${cycle}.`;
  if (intent === 'offer') return `Send the written draft to ${seat}: ${leader} is weighing commercial terms${cycle}, and ${realmName} will answer in full.`;
  return rel > 25
    ? `${realmName}'s legation is at your disposal; ${leader} asked us to keep the wire open on ${g.lean || 'trade and borders'}.`
    : rel < -25
      ? `${realmName} is listening, though ${leader} in ${seat} remains wary while standing sits at ${Math.round(rel)}.`
      : `I will relay your message to ${leader} in ${seat} with our report on ${g.lean || 'bilateral affairs'}.`;
}
