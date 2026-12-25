// The economy: one living circuit. Every morning the country works a day, and every part of it feeds the next.
//   weather and season  -> the harvest       -> the mills  -> the price of bread
//   the realms           -> shipping, docks, fishing, ordnance
//   the frost            -> coal              -> shipping and the iron trade
//   every trade          -> jobs and wages    -> what households spend -> Main Street (your shops too)
//   wages and trade      -> taxes and tariffs -> the treasury          -> public works, relief, the army
//   public works         -> more jobs; relief -> cheaper bread; the army -> the ordnance works
//   the laws you pass    -> lasting changes to whatever trade they touch
//   jobs, bread, wages   -> the country's mood and your approval, and the unrest in each state
//   each trade's profit  -> what its stock is worth on the exchange
//   a deficit            -> bonds (debt, interest, yields that rise with the debt and crowd out private building)
//                           or the mint (no debt, but prices climb and wages lag behind them)
//   a tariff             -> protects the mills, seams and ordnance works, dearer goods, the realms answer it
//   an excise            -> revenue from what Main Street buys, dearer goods, felt most by the poor
//   out-of-work pay      -> rises by itself when jobs are lost, so the shops do not fall as far
// Nothing here is scripted: a storm on a harvest day, a cold war with the Reach or a relief act ripples through
// all of it, and you can read the chain back on the Economy page and hear it from the people in the street.
import { statOf, powerOver } from './fiscal.js';
import { el, clamp, rng, bus } from '../util.js';
import { graph } from './market.js';
import * as GEO from './geopolitics.js';
import { SCHOOLS_BASE, HEALTH_BASE, mountFinance } from './school_finance.js';
import * as ORD from './ordnance.js';
import { timberDay, buildIndex, mountTimber, SEV_BASE } from './timber.js';
import { musicDay, mountMusic } from './music.js';
const TOWN = {}; import('./town.js').then((m) => { TOWN.view = m.townView; }).catch(() => { });

const fmt = (n) => '\u0192' + Math.round(n).toLocaleString('en-US');
const pct = (x) => (x >= 0 ? '+' : '') + (x * 100).toFixed(1) + '%';

// the trades of the Republic. jobs: thousands of hands at full work; stock: the company on the exchange that lives on it
export const SECTORS = {
  farm:  { t: 'Farms and harvest', jobs: 210, wage: 1.0, stock: 'grange', word: 'the harvest' },
  mill:  { t: 'Mills and bakeries', jobs: 60, wage: 1.05, stock: 'grange', word: 'the mills' },
  coal:  { t: 'The coal seams', jobs: 70, wage: 1.25, stock: 'seam', word: 'coal' },
  ship:  { t: 'Shipping', jobs: 55, wage: 1.2, stock: 'line', word: 'shipping' },
  dock:  { t: 'The docks', jobs: 65, wage: 1.1, stock: 'dock', word: 'the docks' },
  fish:  { t: 'The fishing fleet', jobs: 40, wage: 0.95, stock: 'isle', word: 'the fleet' },
  arms:  { t: 'The ordnance works', jobs: 35, wage: 1.3, stock: 'ord', word: 'the ordnance works' },
  mine:  { t: 'The silver mines', jobs: 30, wage: 1.35, stock: 'silv', word: 'silver' },
  print: { t: 'Papers and print', jobs: 20, wage: 1.15, stock: 'press', word: 'the papers' },
  town:  { t: 'Main Street: shops, inns, trades', jobs: 260, wage: 0.9, stock: null, word: 'Main Street' },
  works: { t: 'Public works', jobs: 0, wage: 1.0, stock: null, word: 'public works' },
};
const LABOUR = 900;   // thousands able and wanting work

// which laws touch which trade, read from a statute's domain and title
const LAWS = [
  [/land|survey|settle|homestead/i, { farm: 0.06 }, 'opens land to the plough'],
  [/rail/i, { ship: 0.03, coal: 0.03, farm: 0.02, town: 0.01 }, 'moves goods faster'],
  [/dock|harbou?r|port|wharf/i, { dock: 0.06, ship: 0.03 }, 'deepens the harbours'],
  [/grain|bread|ration/i, { mill: 0.02 }, 'steadies the price of bread', { breadAid: 0.15 }],
  [/army|defen[cs]e|ordnance|frontier/i, { arms: 0.08 }, 'orders guns and powder', { army: 40 }],
  [/school|academy|education/i, { town: 0.015, print: 0.03 }, 'teaches the next hands'],
  [/court|justice/i, { town: 0.01 }, 'makes contracts surer'],
  [/relief|commonwealth|widow|famil/i, { town: 0.02 }, 'puts money in poor hands', { relief: 30 }],
  [/mine|coal|seam/i, { coal: 0.05, mine: 0.03 }, 'opens the seams'],
  [/fish|isle|fleet/i, { fish: 0.05 }, 'protects the fleet'],
  [/regulat/i, { _all: -0.008 }, 'binds trade with rules', { trust: 0.02 }],
];

export function ecoOf(G) {
  const s = G.career.s;
  if (!s.eco) {
    const sec = {};
    for (const [k, d] of Object.entries(SECTORS)) sec[k] = { out: 1, cap: 1, profit: 0, jobs: d.jobs, hist: [] };
    s.eco = {
      day: s.day, sec, tax: 0.12, tariff: 0.06, works: 0, relief: 0, army: 60, breadAid: 0,
      grain: 1, reserve: 1, conf: 0.5, wage: 1, cpi: 100, jobs: 0, unemp: 0.07, gdp: 0, rev: 0, spend: 0,
      hist: [], why: [], laws: {}, lever: {}, states: {},
    };
    fiscalDefaults(s.eco, s);
    for (const st of s.statute || []) applyLaw(G, s.eco, st, true);
    settle(G, s.eco, rng('eco0'), true);
  }
  fiscalDefaults(s.eco, s);
  return s.eco;
}
// the fiscal side, added to every economy (old careers included) the first time it is read
function fiscalDefaults(E, s) {
  // the schools' standing appropriation was carried inside the offices of state; it now has its own line and lever
  E.schools ??= SCHOOLS_BASE; if (E.stat) E.stat.schools ??= SCHOOLS_BASE;
  E.sevTax ??= SEV_BASE; E.forestRule ??= 0; if (E.stat) { E.stat.sevTax ??= SEV_BASE; E.stat.forestRule ??= 0; }
  // the public health vote likewise: its own line and lever (hospitals.js)
  E.health ??= HEALTH_BASE; if (E.stat) E.stat.health ??= HEALTH_BASE;
  if (E.fisc) return;
  E.fisc = 1; E.excise = E.excise ?? 0; E.dole = E.dole ?? 0; E.cover = E.cover || 'bonds';
  E.debt = E.debt || 0; E.yield = E.yield || 0.035; E.interest = 0; E.mintGap = 0;
  // the Reserve (game/reserve.js): its rate and its vault of coin and bullion that backs the guilder
  E.rrate = E.rrate ?? 0.04; E.vault = E.vault ?? 6000; E.minted = E.minted || 0;
  E.pxA = E.pxT = 1 + ((E.tariff ?? 0.06) - 0.06) * 0.5 + (E.excise || 0) * 0.6;
  E.seen = { tax: E.tax, excise: E.excise, tariff: E.tariff };
  E.revBy = {}; E.spendBy = {};
  // a treasury already overdrawn is a debt already owed
  if ((s.money?.treasury || 0) < 0) { E.debt += -s.money.treasury; s.money.treasury = 0; }
}

function applyLaw(G, E, st, quiet) {
  if (!st?.title || !/carried|signed|law/.test(st.fate || '') || E.laws[st.title]) return;
  const text = st.title + ' ' + (st.text?.domain || '');
  let hits = [];
  // a bill drawn from the lawbook carries what it does with it; older bills are read from their title
  const own = G.career.s.billFx?.[st.title];
  const table = own ? [[/./, own.fx || {}, own.does, own.gov]] : LAWS;
  // the act's schedule of rates and appropriations: the levers move to what the law now says
  if (own?.fisc) { const st = statOf(E), done = [];
    for (const [k, d] of Object.entries(own.fisc)) { const L = LEVERS[k]; if (!L) continue; const was = E[k] ?? 0; E[k] = +clamp(was + d, L.lo, L.hi).toFixed(3); st[k] = E[k]; done.push(`${L.t.toLowerCase()} from ${L.show(was)} to ${L.show(E[k])}`); }
    if (done.length) hits.push('moves ' + done.join(', '));
  }
  for (const [re, eff, word, gov] of table) if (re.test(text)) {
    for (const [k, v] of Object.entries(eff)) { if (k === '_all') { for (const x of Object.values(E.sec)) x.cap *= 1 + v; } else if (E.sec[k]) E.sec[k].cap = clamp(E.sec[k].cap * (1 + v), 0.5, 2); }
    if (gov) { if (gov.breadAid) E.breadAid = clamp(E.breadAid + gov.breadAid, 0, 0.5); if (gov.army) E.army += gov.army; if (gov.relief) E.relief += gov.relief; if (gov.trust) E.conf = clamp(E.conf + gov.trust, 0, 1); }
    hits.push(word);
  }
  E.laws[st.title] = st.day || 1;
  hits = hits.filter(Boolean);
  if (hits.length && !quiet) E.why.unshift({ d: G.career.s.day, t: `The ${st.title} is law: it ${hits.join(' and ')}.` });
}

// the weather the country had today
function weatherOf(G) {
  const w = String(G.sky?.w?.name || G.seed.weather || G.career.s.weather || '');
  const rain = G.sky?.w?.rain ?? (/storm/i.test(w) ? 1 : /rain/i.test(w) ? 0.5 : 0);
  const season = G.seed.wx?.s || 'summer';
  return { storm: /storm/i.test(w) || rain > 0.8, rain, season, cold: season === 'winter' ? 1 : season === 'autumn' ? 0.4 : 0 };
}

// one day of the whole economy
function settle(G, E, r, first) {
  const s = G.career.s, W = weatherOf(G), realms = Object.values(s.realms || {});
  const rAvg = realms.length ? realms.reduce((a, b) => a + b, 0) / realms.length / 100 : 0;
  const rMin = realms.length ? Math.min(...realms) / 100 : 0;
  const isles = (s.realms?.isles ?? s.realms?.isle ?? rAvg * 100) / 100;
  const S = E.sec, noise = () => 0.97 + r() * 0.06;
  const prev = { unemp: E.unemp, cpi: E.cpi, wage: E.wage, gdp: E.gdp, bread: s.bread };
  const cause = [];

  // 1. what the land and sea give: weather, season, the realms
  const harvest = (W.season === 'autumn' ? 1.25 : W.season === 'summer' ? 1.05 : W.season === 'spring' ? 0.9 : 0.55) * (W.storm ? 0.82 : W.rain > 0.3 ? 1.04 : 1) * (1 - (s.flood || 0) * 0.15);
  S.farm.out = S.farm.cap * harvest * noise();
  if (W.storm) cause.push('the storm flattened some of the harvest and kept the boats in');
  const trade = clamp(1 + rAvg * 0.5, 0.4, 1.6) * (W.storm ? 0.6 : 1);
  S.ship.out = S.ship.cap * trade * noise();
  S.fish.out = S.fish.cap * clamp(1 + isles * 0.4, 0.4, 1.5) * (W.storm ? 0.3 : W.rain > 0.3 ? 0.85 : 1) * noise();
  // 2. coal: the frost, the ships and the iron trade burn it
  const coalDemand = 0.7 + W.cold * 0.5 + S.ship.out * 0.2 + (S.arms.out || 1) * 0.1;
  S.coal.out = Math.min(S.coal.cap * 1.2, coalDemand) * noise();
  // 3. the grain: harvest plus the reserve, against the mouths to feed
  E.grain = clamp(E.grain * 0.6 + S.farm.out * 0.4 + (E.lever.reserveOpen ? 0.25 : 0), 0.3, 1.8);
  if (E.lever.reserveOpen) { E.reserve = Math.max(0, E.reserve - 0.12); if (E.reserve <= 0) E.lever.reserveOpen = false; }
  else E.reserve = Math.min(1, E.reserve + Math.max(0, S.farm.out - 1) * 0.04);
  S.mill.out = S.mill.cap * clamp(E.grain, 0.5, 1.3) * noise();
  // 4. the docks load what the farms, seams and fleet send out and what the realms send in
  S.dock.out = S.dock.cap * (0.35 * S.ship.out + 0.25 * S.farm.out + 0.2 * S.coal.out + 0.2 * trade) * noise();
  try { GEO.applyRipple(G, E, cause); } catch (e) { /* the world abroad is optional */ }   // pacts, sanctions and wars between nations move trade and prices
  // 5. the border: a hot frontier and an army budget fill the ordnance works; fear buys silver
  // ordnance follows national defence exactly (js/game/ordnance.js): appropriation, readiness, magazines, border, treaties, war
  try { ORD.settleOrdnance(G, E, first, cause); } catch (e) { S.arms.out = S.arms.cap * clamp(0.6 + Math.max(0, -rMin) * 0.8 + E.army / 200, 0.3, 2); }
  const fear = clamp(0.5 - rMin * 0.5 + (W.storm ? 0.1 : 0) - (s.mood || 0) / 200, 0, 1.5);
  S.mine.out = S.mine.cap * (0.8 + fear * 0.4) * noise();
  // 6. the papers sell on news: a close vote, a bad mood
  S.print.out = S.print.cap * (0.9 + Math.abs(s.mood || 0) / 100 + (s.bill && !s.whip?.result ? 0.1 : 0)) * noise();
  // 6b. the tariff: home trades that compete with foreign goods are sheltered, the ships carry less
  const tp = (E.tariff - 0.06);
  for (const k of ['mill', 'coal']) S[k].out *= clamp(1 + tp * 0.6, 0.85, 1.2);   // the ordnance works take the tariff inside their own defence settlement
  S.ship.out *= clamp(1 - tp * 0.8, 0.7, 1.1); S.dock.out *= clamp(1 - tp * 0.6, 0.75, 1.05);
  if (!first && E.tariff > 0.1 && s.realms) { const d = (E.tariff - 0.1) * 3; for (const k of Object.keys(s.realms)) s.realms[k] = clamp(s.realms[k] - d, -100, 100); if (r() < 0.25) cause.push(`the realms answer the ${Math.round(E.tariff * 100)}% tariff with duties of their own`); }
  // 7. public works: every hundred guilders a day puts hands to work
  // hands are hired and let go over weeks, not by the day's weather
  const hire = (x, target) => { x.jobs = first ? target : x.jobs + (target - x.jobs) * 0.18; };
  hire(S.works, E.works * 0.25 / buildIndex(G, 'works')); S.works.out = E.works ? 1 : 0;   // dear lumber: the same money builds less, with fewer hands

  // jobs: a trade working below its capacity lays people off; above it, it hires
  let jobs = 0, wageBill = 0, value = 0;
  for (const [k, d] of Object.entries(SECTORS)) {
    if (k === 'town' || k === 'works') continue;
    const x = S[k]; hire(x, d.jobs * clamp(0.55 + 0.45 * x.out, 0.3, 1.5) * (1 - Math.max(0, E.tax - 0.2) * 0.4)); jobs += x.jobs; wageBill += x.jobs * d.wage; value += x.out * d.jobs * 1.6;
  }
  // 8. households: what the hands earn, the relief they get, less the tax, is what Main Street sells
  const priceLevel = E.cpi / 100;
  // out-of-work pay follows the jobless: last week's count, so it rises by itself in a slump
  const idle = Math.max(0, (E.unemp || 0.07) * LABOUR), dole = idle * (E.dole || 0);
  const income = (wageBill + S.works.jobs) * E.wage + E.relief * 0.5 + dole;
  const spend = income * (1 - E.tax) * (0.75 + E.conf * 0.4) / priceLevel / 1.12 * (1 - (E.excise || 0) * 0.5);
  S.town.out = clamp(spend / 520, 0.4, 1.8) * (0.75 + 0.25 * S.town.cap) * noise();
  hire(S.town, SECTORS.town.jobs * clamp(0.5 + 0.5 * S.town.out, 0.4, 1.5));
  jobs += S.town.jobs + S.works.jobs; wageBill += S.town.jobs * SECTORS.town.wage; value += S.town.out * SECTORS.town.jobs * 1.6;
  E.jobs = jobs; E.unemp = clamp(1 - jobs / LABOUR, 0.01, 0.45);
  // 9. wages chase the jobs: a tight market lifts them, slack holds them down
  E.wage = clamp(E.wage * (1 + (0.06 - E.unemp) * 0.04), 0.6, 2);
  // 10. bread follows the grain and the aid; prices follow bread, wages and spending
  const breadBase = 2.3 / clamp(E.grain, 0.4, 1.8) * (0.85 + E.wage * 0.15) * (1 - E.breadAid);
  const bread = +clamp(s.bread * 0.7 + breadBase * 0.3, 0.9, 6).toFixed(2);
  if (!first) s.bread = bread;
  E.cpi = clamp(E.cpi * (1 + (bread / (prev.bread || bread) - 1) * 0.25 + (E.unemp < 0.05 ? 0.002 : E.unemp > 0.12 ? -0.002 : 0.0005)), 60, 250);
  // dearer goods from the tariff and the excise reach the shelves over a week or two
  E.pxT = 1 + (E.tariff - 0.06) * 0.5 + (E.excise || 0) * 0.6; const pxStep = Math.pow(E.pxT / (E.pxA || E.pxT), 0.2); E.pxA = (E.pxA || E.pxT) * pxStep;
  // money from the mint chases the same goods
  // guilders the vault does not back chase the goods harder; a dear Reserve rate cools prices, a cheap one warms them
  const backing = clamp((E.minted || 0) / Math.max(500, E.vault ?? 6000), 0.3, 3);
  const mintPush = (E.mintGap || 0) * 0.002 * backing + ((E.rrate ?? 0.04) - 0.04) * -0.004; E.mintGap = (E.mintGap || 0) * 0.9;
  E.cpi = clamp(E.cpi * pxStep * (1 + mintPush), 60, 400);
  // wages catch up with prices, but only part of the way and late: dear prices make poorer households
  E.wage = clamp(E.wage * (1 + (E.cpi / prev.cpi - 1) * 0.4), 0.6, 3);
  // 11. the treasury: tax on wages and trade, tariffs on what crosses the docks; out goes works, relief, the army, the bread aid
  E.gdp = value * E.wage;
  // above a fifth of a wage, more of it is hidden from the collector
  const comply = 1 - Math.max(0, E.tax - 0.18) * 1.6;
  E.revBy = { tax: income * E.tax * comply, tariff: S.dock.out * 900 * E.tariff * clamp(1 - E.tariff * 1.5, 0.4, 1), excise: spend * priceLevel * 1.12 * (E.excise || 0) * 0.6, duties: value * 0.02 };
  // the timber trade works its day: severance and stumpage come out of the camps' reserves into the treasury
  if (!first) try { const tb = timberDay(G); E.revBy.timber = tb.tax; if (tb.cause) cause.push(tb.cause); } catch (e) { console.warn('timber day', e); }
  // the music trade works its day: amusement duty on records, radio and tickets is owed to the treasury
  if (!first) try { const mu = musicDay(G); E.revBy.music = mu.tax; } catch (e) { console.warn('music day', e); }
  E.rev = Object.values(E.revBy).reduce((a, b) => a + b, 0);
  // the bond houses: they lend at a rate that climbs with the debt against a year's output, with prices, with doubt
  const yearOut = Math.max(1, E.gdp * 365), ratio = (E.debt || 0) / yearOut, H0 = E.hist[Math.max(0, E.hist.length - 30)];
  // prices over the last month (or as much of it as has passed)
  const span = E.hist.length - Math.max(0, E.hist.length - 30);
  E.inflM = H0 && span >= 7 ? clamp((E.cpi / H0.cpi - 1) * 30 / span, -0.3, 2) : 0;
  const yT = clamp(0.03 + ((E.rrate ?? 0.04) - 0.04) * 0.7 + Math.max(0, ratio - 0.25) * 0.12 + Math.max(0, E.inflM - 0.02) * 0.6 + (0.5 - E.conf) * 0.03, 0.02, 0.2);
  E.yield = first ? yT : E.yield + (yT - E.yield) * 0.12; E.ratio = ratio;
  E.interest = (E.debt || 0) * E.yield / 365;
  E.shut = ratio > 0.9 || E.yield > 0.14;   // no one will lend: what cannot be borrowed is minted
  E.spendBy = { offices: 120 - SCHOOLS_BASE - HEALTH_BASE, schools: E.schools ?? SCHOOLS_BASE, health: E.health ?? HEALTH_BASE, works: E.works, relief: E.relief, dole, army: E.army, aid: E.breadAid * 600, subsidy: E.lever.subsidy ? 60 : 0, interest: E.interest };
  E.spend = Object.values(E.spendBy).reduce((a, b) => a + b, 0);
  if (!first) {
    s.money = s.money || {}; let cash = (s.money.treasury || 0) + E.rev - E.spend;
    if (cash < 0) {
      const short = -cash; cash = 0;
      if (E.cover === 'mint' || E.shut) { E.mintGap = (E.mintGap || 0) + short / Math.max(1, E.gdp); if (E.shut && E.cover !== 'mint') cause.push('the bond houses would not lend, so the mint covered the day'); E.minted = (E.minted || 0) + short; }
      else E.debt = (E.debt || 0) + short;
    } else if (E.debt > 0 && cash > 2000) { const pay = Math.min(E.debt, (cash - 2000) * 0.5); E.debt -= pay; cash -= pay; }   // a surplus past a working balance retires bonds
    s.money.treasury = Math.round(cash);
    if (E.yield > 0.07 && r() < 0.3) cause.push(`the bond houses want ${(E.yield * 100).toFixed(1)}% to lend`);
    if (E.inflM > 0.04 && r() < 0.3) cause.push(`prices rose ${Math.round(E.inflM * 100)}% in a month`);
  }
  // a tax raised or cut is felt the day it lands, before anything else moves
  if (!first && E.seen) {
    const dT = E.tax - E.seen.tax, dX = (E.excise || 0) - (E.seen.excise || 0);
    if (Math.abs(dT) > 1e-4 || Math.abs(dX) > 1e-4) {
      G.career.nudge('approval', clamp(-dT * 25 - dX * 15, -3, 3), 0, 100); G.career.nudge('mood', clamp(-dT * 40 - dX * 25, -4, 4), -50, 50);
      cause.push(dT > 0 ? `the tax rise to ${Math.round(E.tax * 100)}% landed in the pay packets` : dT < 0 ? `the tax cut to ${Math.round(E.tax * 100)}% landed in the pay packets` : `the excise ${dX > 0 ? 'rise' : 'cut'} reached the counters`);
    }
    E.seen = { tax: E.tax, excise: E.excise || 0, tariff: E.tariff };
  }
  // a high tariff starves the docks and sours the realms a little; a high tax cools confidence
  S.dock.cap = clamp(S.dock.cap * (1 - (E.tariff - 0.06) * 0.02), 0.5, 2);
  E.conf = clamp(E.conf + ((0.07 - E.unemp) * 0.15 + (prev.bread - bread) * 0.05 - (E.tax - 0.12) * 0.08 + (E.works + E.relief) / 20000 - Math.max(0, E.yield - 0.06) * 0.08 - Math.max(0, E.inflM - 0.03) * 0.15 + (0.5 - E.conf) * 0.08), 0, 1);
  // profits: each trade's output above its wage bill, which is what the exchange values
  for (const [k, d] of Object.entries(SECTORS)) { const x = S[k]; x.profit = (x.out - 0.8 * E.wage) * d.jobs * 0.1; x.hist.push(+x.out.toFixed(3)); if (x.hist.length > 30) x.hist.shift(); }
  if (E.lever.subsidy && S[E.lever.subsidy]) S[E.lever.subsidy].cap = clamp(S[E.lever.subsidy].cap * 1.004, 0.5, 2);
  // capacity slowly follows how hard each trade has been worked: idle seams close, busy docks build
  // (a bad month wears it down slowly; it builds back toward its old size when the work returns)
  for (const [k, x] of Object.entries(S)) if (k !== 'works') { const busy = x.out / x.cap - 1; x.cap = clamp(x.cap * (1 + (busy > 0 ? busy * 0.01 : busy * 0.003) - Math.max(0, E.yield - 0.045) * 0.004) + (1 - x.cap) * 0.006, 0.6, 2); }   // dear money builds less

  // 12. how the country feels about all of it, and what each state feels
  if (!first) {
    const C = G.career, dU = E.unemp - prev.unemp, dB = bread - prev.bread;
    C.nudge('mood', clamp(-dU * 80 - dB * 5 + (E.wage - prev.wage) * 30, -2, 2), -50, 50);
    C.nudge('approval', clamp(-dU * 40 - dB * 2, -1.2, 1.2), 0, 100);
    if (dB > 0.05) cause.push(`bread rose to ${bread.toFixed(2)} on ${E.grain < 0.9 ? 'a thin grain supply' : 'dearer wages'}`);
    if (dB < -0.05) cause.push(`bread eased to ${bread.toFixed(2)}${E.lever.reserveOpen ? ' with the reserve open' : ''}`);
    if (dU > 0.004) cause.push(`${Math.round(dU * LABOUR)} thousand fewer people at work`);
    if (dU < -0.004) cause.push(`${Math.round(-dU * LABOUR)} thousand more people at work`);
    if (Math.abs(rAvg) > 0.3) cause.push(rAvg > 0 ? 'friendly realms kept the ships full' : 'cold realms emptied the shipping lanes');
    if (E.works) cause.push(`public works employed ${Math.round(S.works.jobs)} thousand`);
    for (const st of G.seed.states || []) {
      const k = industryOf(st), x = S[k], u = clamp(1 - (x?.out ?? 1), -0.5, 0.7);
      E.states[st.n] = { k, out: +(x?.out ?? 1).toFixed(2) };
      // what the budget does to this state in particular: the tariff shelters farms and seams and hurts ports; taxes and
      // the excise are felt everywhere, the excise most where wages are low; relief and out-of-work pay soften it
      const tf = (k === 'dock' || k === 'ship' || k === 'fish' ? 1 : k === 'farm' || k === 'coal' || k === 'mill' || k === 'arms' ? -0.6 : 0) * (E.tariff - 0.06) * 0.05;
      const fisc = (E.tax - 0.12) * 0.03 + (E.excise || 0) * (k === 'town' || k === 'farm' || k === 'fish' ? 0.04 : 0.02) + tf - E.relief / 300 * 0.008 - (E.dole || 0) * E.unemp * 0.05 + Math.max(0, E.inflM - 0.03) * 0.1;
      E.states[st.n].fisc = +fisc.toFixed(4);
      st.unrest = +clamp((st.unrest || 0) + u * 0.02 + dB * 0.05 + fisc - 0.004, 0, 1).toFixed(2);
    }
    E.why.unshift({ d: s.day, t: cause.length ? cap1(cause.slice(0, 4).join('; ')) + '.' : 'A quiet day in the counting houses.' });
    if (E.why.length > 20) E.why.length = 20;
    if (cause.length) C.wire?.(`The economy, day ${s.day}: ${cause[0]}.`, 'money');
  }
  E.hist.push({ d: s.day, gdp: Math.round(E.gdp), unemp: +E.unemp.toFixed(3), bread: Number(s.bread), cpi: +E.cpi.toFixed(1), tre: s.money?.treasury || 0, wage: +E.wage.toFixed(3), debt: Math.round(E.debt || 0), net: Math.round((s.money?.treasury || 0) - (E.debt || 0)), yld: +(E.yield * 100).toFixed(2) });
  if (E.hist.length > 60) E.hist.shift();
  E.day = s.day;
}
const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// what each state lives on, from what is written about it
export function industryOf(st) {
  const t = `${st.n} ${st.note || ''} ${st.cult || ''}`;
  if (/coal|seam|pit/i.test(t)) return 'coal'; if (/port|harbou?r|wharf|dock/i.test(t)) return 'dock'; if (/fish|isle|salt|sea/i.test(t)) return 'fish';
  if (/silver|mine|kestrel/i.test(t)) return 'mine'; if (/ship|coast|haven/i.test(t)) return 'ship'; if (/grain|wheat|farm|prairie|plain|field|sand/i.test(t)) return 'farm';
  if (/army|fort|border|frontier/i.test(t)) return 'arms';
  const ks = ['farm', 'farm', 'mill', 'coal', 'dock', 'ship', 'town', 'town']; let h = 0; for (const c of st.n || '') h = (h * 31 + c.charCodeAt(0)) >>> 0; return ks[h % ks.length];
}

// the exchange: each company's fair value is its trade's profit, so prices pull toward it every hour
export function fairPull(G, k) {
  const E = G.career.s.eco; if (!E) return 0;
  const own = G.career.s.mkt?.stocks?.[k]?.sec;
  const sec = own ? [E.sec[own]].filter(Boolean) : Object.entries(SECTORS).filter(([, d]) => d.stock === k).map(([x]) => E.sec[x]); if (!sec.length) return 0;
  const out = sec.reduce((a, x) => a + x.out, 0) / sec.length, h = sec[0].hist, d = h.length > 1 ? h[h.length - 1] - h[h.length - 2] : 0;
  return clamp((out - 1) * 6 + d * 40, -8, 8);   // thousandths per hour
}
// what households have to spend, against an ordinary day (1): Main Street's demand
export const spendIndex = (G) => { const E = G.career.s.eco; return E ? clamp(E.sec.town.out, 0.4, 1.8) : 1; };

export function startEconomy(G) {
  ecoOf(G);
  bus.on('newday', () => { try { const E = ecoOf(G), s = G.career.s; for (const st of s.statute || []) applyLaw(G, E, st); settle(G, E, rng('eco' + s.day)); } catch (e) { console.warn('economy day', e); } });
}

// what can be done about it, and by whom: the head of the government holds the purse and the levers; a governor
// can put works into their state; a member can only press for it
export function canSteer(G) { return G.career.s.office === 'sov'; }
export const LEVERS = {
  tax: { t: 'Income tax', lo: 0.04, hi: 0.3, step: 0.02, show: (v) => Math.round(v * 100) + '%', what: 'Higher fills the treasury; it takes money out of every purse on Main Street and cools confidence.' },
  tariff: { t: 'Tariff at the docks', lo: 0, hi: 0.25, step: 0.02, show: (v) => Math.round(v * 100) + '%', what: 'Higher protects the mills and the seams and fills the treasury; it slows the docks and shipping.' },
  works: { t: 'Public works, a day', lo: 0, hi: 600, step: 50, show: fmt, what: 'Roads, levees, the river wall: every hundred puts twenty-five thousand people to work, hired over a few weeks, who spend it in town.' },
  relief: { t: 'Relief, a day', lo: 0, hi: 300, step: 25, show: fmt, what: 'Money to families: spent at once on bread and rent. Main Street feels it; the treasury does too.' },
  army: { t: 'The army, a day', lo: 20, hi: 400, step: 20, show: fmt, what: 'Keeps the frontier. Feeds the ordnance works. Every guilder of it is a guilder not spent at home.' },
  excise: { t: 'Excise on goods (spirits, sugar, tobacco)', lo: 0, hi: 0.2, step: 0.02, show: (v) => Math.round(v * 100) + '%', what: 'Raised from what Main Street buys. Dearer goods within a fortnight, and fewer of them sold; it weighs most where wages are low.' },
  dole: { t: 'Out-of-work pay, a day per thousand idle', lo: 0, hi: 1.5, step: 0.25, show: (v) => '\u0192' + v.toFixed(2), what: 'Paid to whoever has lost their work, so it grows by itself in a slump and shrinks when work returns. It holds up Main Street when the trades let people go.' },
  sevTax: { t: 'Severance tax on timber', lo: 0, hi: 0.3, step: 0.02, show: (v) => Math.round(v * 100) + '%', what: 'Taken from the logging camps on every load cut. Higher fills the treasury, raises the price of logs and lumber, and makes building dearer.' },
  forestRule: { t: 'Forest rule (cut no more than grows)', lo: 0, hi: 1, step: 1, show: (v) => (v >= 0.5 ? 'in force' : 'none'), what: 'Holds every camp to the forest’s regrowth and replants behind them. The woods last; lumber is scarcer at first.' },
  schools: { t: 'Schools and universities, a day', lo: 10, hi: 120, step: 5, show: fmt, what: 'The common schools, the colleges, the medical college and the academies. More lowers public tuition and widens grants; less raises what students and families pay.' },
  health: { t: 'Hospitals and public health, a day', lo: 0, hi: 90, step: 5, show: fmt, what: 'The public hospitals, the county clinics and the residency stipends. Less means empty posts, bare dispensaries and beds nobody can fill.' },
  breadAid: { t: 'Bread held at the ration price', lo: 0, hi: 0.5, step: 0.05, show: (v) => Math.round(v * 100) + '% off', what: 'Cheaper bread at once; it costs the treasury six hundred a day for every hundred percent.' },
};

// The Treasury's forecast: the same economy run forward four weeks in a sandbox, once as it stands and once with
// the draft budget, under ordinary weather, so the difference is the budget's doing and nothing else's.
const FC_KEYS = ['music', 'timber', 'cash', 'eco', 'bread', 'realms', 'money', 'mood', 'approval', 'flood', 'day', 'weather', 'bill', 'whip'];
export function forecast(G, patch = null, days = 28) {
  const s0 = G.career.s; const pick = {}; for (const k of FC_KEYS) if (s0[k] !== undefined) pick[k] = s0[k];
  const s = structuredClone(pick);
  const states = structuredClone((G.seed.states || []).map((st) => ({ n: st.n, note: st.note, cult: st.cult, unrest: st.unrest })));
  const SG = { seed: { ...G.seed, states }, sky: { w: { name: 'clear', rain: 0 } }, career: { s, nudge: (k, v, lo = -100, hi = 100) => { s[k] = clamp((s[k] || 0) + v, lo, hi); }, wire() { } } };
  const E = s.eco; if (patch) { for (const [k, v] of Object.entries(patch)) if (k === 'reserveOpen' || k === 'subsidy') E.lever[k] = v; else E[k] = v; }
  const series = [];
  for (let i = 0; i < days; i++) { s.day = (s.day || 1) + 1; settle(SG, E, rng('fc' + i)); series.push({ net: (s.money?.treasury || 0) - (E.debt || 0), unemp: E.unemp }); }
  const unrest = states.reduce((a, st) => a + (st.unrest || 0), 0) / Math.max(1, states.length);
  return { net: (s.money?.treasury || 0) - (E.debt || 0), cash: s.money?.treasury || 0, debt: E.debt || 0, unemp: E.unemp, bread: Number(s.bread), cpi: E.cpi, wage: E.wage, conf: E.conf, approval: s.approval, mood: s.mood, yield: E.yield, inflM: E.inflM, daily: E.rev - E.spend, unrest, gdp: E.gdp, series };
}
let DRAFT = null;   // the budget being drawn up on the Economy page, before it is put in force

// the Economy page: the whole circuit, how it moved, why, and the levers
export function economyView(G, b, redraw) {
  const s = G.career.s, E = ecoOf(G), H = E.hist, last = H[H.length - 1] || {}, prev = H[H.length - 8] || H[0] || last;
  const row = (k, v, d) => el('div', { style: { display: 'flex', justifyContent: 'space-between', padding: '3px 0', borderBottom: '1px solid rgba(255,255,255,.06)' } }, el('span', null, k), el('b', { style: { color: d == null ? '' : d > 0 ? '#9fd39a' : d < 0 ? '#e39a8a' : '' } }, v));
  const head = (t) => el('div', { style: { margin: '14px 0 4px', font: '600 11px/1 var(--sans,system-ui)', letterSpacing: '.12em', textTransform: 'uppercase', opacity: 0.7 } }, t);
  b.append(el('h3', null, 'The economy'), el('p', { style: { opacity: 0.8, margin: '2px 0 8px' } }, `Day ${s.day}. ${E.why[0]?.t || 'The counting houses open at nine.'}`));
  b.append(head('The country'),
    row('People at work', `${Math.round(E.jobs)} thousand`, null),
    row('Out of work', (E.unemp * 100).toFixed(1) + '%', prev.unemp != null ? -(E.unemp - prev.unemp) : null),
    row('Wages (an ordinary year = 1)', E.wage.toFixed(2), prev.wage != null ? E.wage - prev.wage : null),
    row('Bread', Number(s.bread).toFixed(2), prev.bread != null ? -(s.bread - prev.bread) : null),
    row('Prices (index)', E.cpi.toFixed(1), prev.cpi != null ? -(E.cpi - prev.cpi) : null),
    row('The grain in store', Math.round(E.grain * 100) + '% of need' + (E.lever.reserveOpen ? ' · reserve open' : ''), null),
    row('Reserve', Math.round(E.reserve * 100) + '%', null),
    row('Confidence', Math.round(E.conf * 100) + '%', null),
    row('Output (a day)', fmt(E.gdp), prev.gdp != null ? E.gdp - prev.gdp : null));
  const RB = E.revBy || {}, SB = E.spendBy || {}, credit = E.shut ? 'shut out: no one will lend' : E.yield < 0.04 ? 'sound' : E.yield < 0.06 ? 'watched' : E.yield < 0.09 ? 'doubted' : 'near the edge';
  b.append(head('The treasury'),
    row('Cash in the treasury', fmt(s.money?.treasury || 0), (s.money?.treasury || 0) - (prev.tre ?? 0)),
    row('Bonds owed', fmt(E.debt || 0) + ` · ${Math.round((E.ratio || 0) * 100)}% of a year\u2019s output`, prev.debt != null ? -((E.debt || 0) - prev.debt) : null),
    row('What the bond houses ask', (E.yield * 100).toFixed(2) + '% · ' + credit, prev.yld != null ? -(E.yield * 100 - prev.yld) : null),
    row('Prices, over the last month', ((E.inflM || 0) >= 0 ? '+' : '') + ((E.inflM || 0) * 100).toFixed(1) + '%', null),
    row('A deficit is met by', E.cover === 'mint' ? 'the mint (no debt; prices rise)' : 'bonds (debt and interest)', null));
  b.append(head('In, a day'), row('Income tax' + (E.tax > 0.18 ? ` (${Math.round((1 - (1 - Math.max(0, E.tax - 0.18) * 1.6)) * 100)}% hidden from the collector)` : ''), fmt(RB.tax || 0), null), row('Tariffs at the docks', fmt(RB.tariff || 0), null), row('Excise', fmt(RB.excise || 0), null), row('Trade duties', fmt(RB.duties || 0), null), row('All in', fmt(E.rev), null));
  if (RB.timber != null) b.append(row('Timber severance and stumpage', fmt(RB.timber), null));
  b.append(head('Out, a day'), row('The offices of state', fmt(SB.offices || 0), null), SB.schools != null ? row('Schools and universities', fmt(SB.schools), null) : '', SB.health != null ? row('Hospitals and public health', fmt(SB.health), null) : '', row('Public works', fmt(SB.works || 0), null), row('Relief', fmt(SB.relief || 0), null), row(`Out-of-work pay (${Math.round(E.unemp * LABOUR)}k idle)`, fmt(SB.dole || 0), null), row('The army', fmt(SB.army || 0), null), row('Bread aid', fmt(SB.aid || 0), null), row('Subsidy', fmt(SB.subsidy || 0), null), row('Interest on the bonds', fmt(SB.interest || 0), null), row('All out', fmt(E.spend), null),
    row('Each day', fmt(E.rev - E.spend), E.rev - E.spend));
  if (H.length > 2) { const gbox = el('div', { style: { margin: '8px 0' } }); b.append(head('The last weeks, day by day'), gbox);
    const d0 = H[0].d, d1 = H[H.length - 1].d, G4 = (v) => (v < 0 ? '\u2212\u0192' : '\u0192') + Math.abs(Math.round(v)).toLocaleString('en-US');
    const GR = [
      ['unemp', '#e39a8a', 'Out of work', -1, (v) => (v * 100).toFixed(1) + '%', 'The share of working people with no work. Below 5% is good; above 10% is a slump.'],
      ['bread', '#c9a45c', 'Bread, a loaf', -1, (v) => '\u0192' + v.toFixed(2), 'What a loaf costs in Esopus. Bread drives approval more than anything else.'],
      ['net', '#9fd39a', 'The treasury, less what it owes', 1, G4, 'Cash in hand minus the bonds outstanding. Below nought, the country owes more than it holds.'],
      ['yld', '#8fb4e3', 'What the bond houses ask', -1, (v) => v.toFixed(2) + '%', 'The interest the lenders want on new bonds. Rising means they trust the treasury less; above 9% they may stop lending.'],
      ['wage', '#c9a45c', 'Wages', 1, (v) => v.toFixed(2), 'An ordinary year\u2019s wage is 1.00.'],
      ['cpi', '#c9a45c', 'Prices (index)', -1, (v) => v.toFixed(1), 'What a basket of everyday goods costs; 100 was the start of the reckoning.'],
    ];
    for (const [key, col, label, good, fmt, what] of GR) { const vals = H.map((x) => x[key]).filter((v) => v != null); if (vals.length < 2) continue; try { gbox.append(graph(vals, { col, label, good, fmt, what, d0: H.find((x) => x[key] != null)?.d ?? d0, d1 })); } catch (e) { } } }
  b.append(head('The trades'));
  b.append(el('p', { style: { fontSize: '12px', opacity: 0.72, margin: '0 0 4px', lineHeight: 1.4 } }, 'How busy each trade is against an ordinary year (100%), and how many work in it. The colour is the last week\u2019s direction: green picking up, red slipping. A trade above 100% that is slipping is still busier than usual.'));
  for (const [k, d] of Object.entries(SECTORS)) {
    const x = E.sec[k]; if (k === 'works' && !E.works) continue;
    const h = x.hist, tr = h.length > 1 ? h[h.length - 1] - h[Math.max(0, h.length - 8)] : 0;
    b.append(row(`${d.t} · ${Math.round(x.jobs)}k hands`, `${Math.round(x.out * 100)}% of normal \u00b7 ${tr > 0.01 ? 'picking up' : tr < -0.01 ? 'slipping' : 'steady'}`, tr));
  }
  try { TOWN.view?.(G, b, el, head, row); } catch (e) { }
  ORD.ordnanceBlock(G, b, el, head, row);
  b.append(head('How it moves'), el('p', { style: { opacity: 0.8, fontSize: '13px', lineHeight: 1.45 } }, 'The weather makes the harvest, the harvest makes the grain, the grain makes the price of bread. The realms fill or empty the ships, the docks and the fleet; the frost burns coal; a hot border fills the ordnance works. Every trade hires or lays off, wages follow, households spend on Main Street, and your own shops with it. Taxes and tariffs come back to the treasury; works, relief, the army and the bread aid go out of it. Each law you pass changes the trade it touches for good. Jobs and bread move the country\u2019s mood, your approval and the unrest in each state, and each company\u2019s profit moves its stock.'));
  b.append(head('What happened'));
  for (const w of E.why.slice(0, 8)) b.append(el('div', { style: { fontSize: '13px', padding: '3px 0', opacity: 0.85 } }, `Day ${w.d}. ${w.t}`));
  // the budget: the head of the government draws it up and sees the Treasury's forecast before putting it in force;
  // anyone else sees where the present course leads
  const steer = canSteer(G), KEYS = Object.keys(LEVERS);
  if (steer && !DRAFT) DRAFT = Object.fromEntries([...KEYS.map((k) => [k, E[k]]), ['cover', E.cover]]);
  const D = steer ? DRAFT : null, changed = D && (KEYS.some((k) => Math.abs((D[k] ?? 0) - (E[k] ?? 0)) > 1e-6) || D.cover !== E.cover);
  b.append(head(steer ? 'Your budget' : 'The government\u2019s budget'));
  if (!steer) b.append(el('p', { style: { opacity: 0.75, fontSize: '13px' } }, 'These are set by the head of the government. You can move them only through the laws you carry and the votes you win.'));
  else b.append(el('p', { style: { opacity: 0.75, fontSize: '13px' } }, 'Move the levers to draw up a budget. Nothing changes until you put it in force: first the Treasury runs it forward four weeks beside the present course, so you can see what it will do.'));
  for (const [k, L] of Object.entries(LEVERS)) {
    const P = steer ? powerOver(G, k) : { can: false }, v = E[k] ?? 0, dv = D ? D[k] ?? v : v, set = (nv) => { D[k] = +clamp(nv, Math.max(L.lo, P.lo ?? L.lo), Math.min(L.hi, P.hi ?? L.hi)).toFixed(3); redraw(); };
    b.append(el('div', { style: { padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,.06)' } },
      el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } }, el('span', null, L.t),
        el('span', { style: { display: 'flex', gap: '6px', alignItems: 'center' } },
          P.can ? el('button', { class: 'btn small', onclick: () => set(dv - L.step) }, '\u2212') : null,
          el('b', { style: { color: Math.abs(dv - v) > 1e-6 ? '#e8c56a' : '' } }, Math.abs(dv - v) > 1e-6 ? `${L.show(v)} \u2192 ${L.show(dv)}` : L.show(v)),
          P.can ? el('button', { class: 'btn small', onclick: () => set(dv + L.step) }, '+') : null)),
      el('div', { style: { fontSize: '12px', opacity: 0.65 } }, L.what), steer && P.why ? el('div', { style: { fontSize: '11.5px', color: P.can ? 'var(--dim)' : '#d9a066', marginTop: '2px' } }, P.why) : null));
  }
  if (steer) b.append(el('div', { style: { padding: '6px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } },
    el('span', null, 'Meet a deficit with'),
    el('span', { style: { display: 'flex', gap: '6px' } }, ...[['bonds', 'Bonds'], ['mint', 'The mint']].map(([c, t]) => el('button', { class: 'btn small' + (D.cover === c ? ' primary' : ''), onclick: () => { D.cover = c; redraw(); } }, t)))),
    el('div', { style: { fontSize: '12px', opacity: 0.65 } }, 'Bonds add to the debt: the more is owed against a year\u2019s output, the more the lenders ask, the more interest the budget must carry, and the dearer money is for every trade that wants to build. The mint owes nothing, but the money it makes chases the same goods: prices climb and wages trail them. When no one will lend, the mint is all that is left.'));
  // the forecast
  try {
    const base = forecast(G, null), alt = changed ? forecast(G, D) : null, now = { net: (s.money?.treasury || 0) - (E.debt || 0), unemp: E.unemp, bread: Number(s.bread), cpi: E.cpi, conf: E.conf, approval: s.approval, yield: E.yield, daily: E.rev - E.spend, wage: E.wage };
    b.append(head(alt ? 'The Treasury\u2019s forecast: four weeks, as it stands and with your budget' : 'The Treasury\u2019s forecast: where the present course leads in four weeks'));
    const F = [['Treasury, less the bonds', 'net', fmt, 1], ['Each day', 'daily', fmt, 1], ['Out of work', 'unemp', (x) => (x * 100).toFixed(1) + '%', -1], ['Bread', 'bread', (x) => x.toFixed(2), -1], ['Prices (index)', 'cpi', (x) => x.toFixed(1), -1], ['Wages', 'wage', (x) => x.toFixed(2), 1], ['Bond yield', 'yield', (x) => (x * 100).toFixed(2) + '%', -1], ['Confidence', 'conf', (x) => Math.round(x * 100) + '%', 1], ['Your approval', 'approval', (x) => Math.round(x) + '%', 1], ['Unrest in the states', 'unrest', (x) => Math.round(x * 100) + '%', -1]];
    const grid = el('div', { style: { display: 'grid', gridTemplateColumns: alt ? '1.6fr 1fr 1fr 1fr' : '1.6fr 1fr 1fr', gap: '2px 10px', fontSize: '13px' } });
    const hc = (t) => el('div', { style: { opacity: 0.6, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '.08em' } }, t);
    grid.append(hc(''), hc('Today'), hc('As it stands'), ...(alt ? [hc('Your budget')] : []));
    for (const [t, k, f, good] of F) {
      const a = base[k], c = alt?.[k], d = alt ? (c - a) * good : 0;
      grid.append(el('div', null, t), el('div', { style: { opacity: 0.75 } }, now[k] != null ? f(now[k]) : '\u2014'), el('div', null, f(a)),
        ...(alt ? [el('b', { style: { color: f(c) === f(a) ? '' : d > 0 ? '#9fd39a' : '#e39a8a' } }, f(c))] : []));
    }
    b.append(grid);
    // the chain in words: what the draft moves and why, read from the forecast
    if (alt) {
      const why = [], dd = (k) => alt[k] - base[k];
      if (Math.abs(dd('net')) > 50) why.push(`the treasury ends ${fmt(Math.abs(dd('net')))} ${dd('net') > 0 ? 'better' : 'worse'} off`);
      if (Math.abs(dd('unemp')) > 0.002) why.push(`${Math.round(Math.abs(dd('unemp')) * LABOUR)} thousand ${dd('unemp') < 0 ? 'more' : 'fewer'} people at work`);
      if (Math.abs(dd('cpi')) > 0.4) why.push(`prices ${dd('cpi') > 0 ? 'higher' : 'lower'} by ${Math.abs(dd('cpi')).toFixed(1)} points`);
      if (Math.abs(dd('bread')) > 0.03) why.push(`bread ${dd('bread') > 0 ? 'dearer' : 'cheaper'} by ${Math.abs(dd('bread')).toFixed(2)}`);
      if (Math.abs(dd('yield')) > 0.002) why.push(`the lenders asking ${(Math.abs(dd('yield')) * 100).toFixed(2)} points ${dd('yield') > 0 ? 'more' : 'less'}`);
      if (Math.abs(dd('approval')) > 0.3) why.push(`your approval ${dd('approval') > 0 ? 'up' : 'down'} ${Math.abs(dd('approval')).toFixed(1)}`);
      if (Math.abs(dd('unrest')) > 0.004) why.push(`the states ${dd('unrest') > 0 ? 'more restless' : 'calmer'}`);
      const sp = [];
      if (D.tariff > E.tariff + 1e-6) sp.push('a higher tariff shelters the mills and seams but slows the docks, dears the shelves and cools the realms');
      if (D.tariff < E.tariff - 1e-6) sp.push('a lower tariff fills the docks and cheapens goods, and the sheltered trades feel the cold');
      if (D.tax > E.tax + 1e-6) sp.push('a tax rise is felt in the pay packets the day it lands' + (D.tax > 0.18 ? ', and above a fifth more of it is hidden from the collector' : ''));
      if (D.tax < E.tax - 1e-6) sp.push('a tax cut leaves more in every purse for Main Street');
      if (D.works > E.works) sp.push('works hire over weeks, not days');
      if (D.cover === 'mint' && E.cover !== 'mint') sp.push('the mint will cover what the budget cannot pay, and prices will carry it');
      if ((D.excise || 0) > (E.excise || 0)) sp.push('the excise reaches the counters within a fortnight');
      if ((D.dole || 0) > (E.dole || 0)) sp.push('out-of-work pay grows by itself when the trades let people go');
      b.append(el('p', { style: { fontSize: '13px', lineHeight: 1.45, opacity: 0.88, margin: '8px 0' } }, (why.length ? 'Against the present course: ' + why.join(', ') + '. ' : 'Over four weeks the difference is small. ') + (sp.length ? cap1(sp.join('; ')) + '.' : '')));
      b.append(el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', margin: '6px 0' } },
        el('button', { class: 'btn small primary', onclick: () => {
          const parts = [];
          for (const [k, L] of Object.entries(LEVERS)) if (Math.abs((D[k] ?? 0) - (E[k] ?? 0)) > 1e-6) { parts.push(`${L.t.toLowerCase()} ${L.show(E[k] ?? 0)} to ${L.show(D[k])}`); E[k] = D[k]; }
          if (D.cover !== E.cover) { parts.push(D.cover === 'mint' ? 'deficits to the mint' : 'deficits to bonds'); E.cover = D.cover; }
          const t = `The budget is in force: ${parts.join('; ')}.`; E.why.unshift({ d: s.day, t }); G.career.log(t, 'money'); G.career.wire?.(t, 'money'); DRAFT = null; redraw();
        } }, 'Put the budget in force'),
        el('button', { class: 'btn small', onclick: () => { DRAFT = null; redraw(); } }, 'Tear up the draft')));
    }
  } catch (e) { console.warn('forecast', e); }
  if (steer) {
    b.append(head('Measures that take effect at once'), el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' } },
      el('button', { class: 'btn small', onclick: () => { E.lever.reserveOpen = !E.lever.reserveOpen; E.why.unshift({ d: s.day, t: E.lever.reserveOpen ? 'The grain reserve is open.' : 'The grain reserve is shut.' }); redraw(); } }, E.lever.reserveOpen ? 'Shut the grain reserve' : 'Open the grain reserve'),
      ...['farm', 'coal', 'ship', 'fish', 'mill'].map((k) => el('button', { class: 'btn small' + (E.lever.subsidy === k ? ' primary' : ''), onclick: () => { E.lever.subsidy = E.lever.subsidy === k ? null : k; E.why.unshift({ d: s.day, t: E.lever.subsidy ? `A subsidy for ${SECTORS[k].word}, sixty a day.` : 'The subsidy is withdrawn.' }); redraw(); } }, (E.lever.subsidy === k ? 'Withdraw: ' : 'Subsidise ') + SECTORS[k].word))));
  }
  { const jb = el('div', { 'data-jobs-host': '1' }); b.append(jb); import('./jobmerit.js').then((m) => { try { jb.replaceChildren(...m.jobsBlock(G)); } catch (e) { console.warn('jobmerit', e); } }); }
  { const sf = el('div', { 'data-schoolfin-host': '1' }); b.append(sf); mountFinance(G, sf); }
  { const tb = el('div', { 'data-timber-host': '1' }); b.append(tb); try { mountTimber(G, tb, redraw); } catch (e) { console.warn('timber', e); } }
  { const hb = el('div', { 'data-health-host': '1' }); b.append(hb); if (G.hospitals) import('../ui/hospitalsui.js').then((m) => m.mountHealth(G, hb)).catch((e) => console.warn('hospitals', e)); }
  { const mu = el('div', { 'data-music-host': '1' }); b.append(mu); try { mountMusic(G, mu, redraw); } catch (e) { console.warn('music', e); } }
  { const ib = el('div', { 'data-inst-host': '1' }); b.append(ib); import('./institutions.js').then((m) => { try { ib.replaceChildren(...m.institutionsBlock(G, () => redraw())); } catch (e) { console.warn('institutions', e); } }); }
}

// what a person in the street, at a counter or in the chamber makes of it
export function ecoLine(G, n) {
  const s = G.career.s, E = s.eco; if (!E) return null;
  const r = rng('ecol' + s.day + (n?.name || '')), job = n?.job?.kind || '';
  const U = (E.unemp * 100).toFixed(0), B = Number(s.bread).toFixed(2), w = E.why[0]?.t || '';
  const tr = (k) => { const h = E.sec[k].hist; return h.length > 1 ? h[h.length - 1] - h[Math.max(0, h.length - 6)] : 0; };
  const sec = job === 'bakery' ? 'mill' : job === 'wharf' || job === 'chandlery' ? 'dock' : job === 'iron' ? 'coal' : 'town';
  const t = tr(sec), my = t > 0.02 ? 'Trade is up this week' : t < -0.02 ? 'Trade is down this week' : 'Trade is holding';
  const lines = [
    `${my}. ${E.unemp > 0.1 ? `One in ten is looking for work and they come in to look, not to buy.` : E.unemp < 0.05 ? 'Everyone who wants work has it, and I cannot keep a boy behind the counter for what I pay.' : `About ${U} in a hundred are out of work.`} Bread is ${B}.`,
    `${w} That is what the papers say. What I say is ${s.bread > 2.6 ? 'that the loaf is dearer than it was and my customers buy half.' : 'that people are buying, and that is enough for me.'}`,
    E.works ? `They have men on the river wall and the roads. Those men drink coffee and buy boots. I have no complaint.` : `If the government put men to work on the river wall they would spend it here. Nobody asked me.`,
    (E.inflM || 0) > 0.05 ? `Prices go up faster than my wages. ${E.cover === 'mint' ? 'They are paying the government\u2019s bills from the mint, and we pay it at the counter.' : 'Everything costs more every week.'}` : (E.yield || 0) > 0.07 ? `The bank wants ${Math.round(E.yield * 100)} in the hundred for a loan now. Nobody here is building anything at that.` : (E.debt || 0) > 0 && (E.ratio || 0) > 0.4 ? 'The government owes more every month. Somebody pays that back, and it is never them.' : E.tariff > 0.12 ? `With the tariff at ${Math.round(E.tariff * 100)}, foreign cloth costs twice what it did. The mill boys are glad; I am not.` : (s.money?.treasury || 0) < 0 ? 'The treasury is in the red, they say. Then it will be our purses next.' : E.tax > 0.16 ? `The tax at ${Math.round(E.tax * 100)} in the hundred is the first thing out of every wage.` : 'Taxes I can live with. It is the price of flour that keeps me up.',
  ];
  return lines[Math.floor(r() * lines.length)];
}
// for anyone voiced through live talk: one line of the economy, as a person would know it
export function ecoBrief(G) {
  const s = G.career.s, E = s.eco; if (!E) return '';
  const up = Object.entries(SECTORS).map(([k, d]) => [d.word, E.sec[k].out]).sort((a, b) => b[1] - a[1]);
  return `The economy: ${(E.unemp * 100).toFixed(1)}% out of work, wages ${E.wage.toFixed(2)} of an ordinary year, bread ${Number(s.bread).toFixed(2)}, treasury ${fmt(s.money?.treasury || 0)} (${E.rev - E.spend >= 0 ? 'gaining' : 'losing'} ${fmt(Math.abs(E.rev - E.spend))} a day), tax ${Math.round(E.tax * 100)}%. Busiest: ${up[0][0]}; slackest: ${up[up.length - 1][0]}. Lately: ${E.why[0]?.t || 'quiet'} Bonds owed ${fmt(E.debt || 0)}, lenders asking ${((E.yield || 0) * 100).toFixed(1)}%, prices up ${((E.inflM || 0) * 100).toFixed(1)}% in the last month${E.cover === 'mint' ? ', deficits paid from the mint' : ''}${E.excise ? `, excise ${Math.round(E.excise * 100)}%` : ''}.`;
}
