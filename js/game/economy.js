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
// Nothing here is scripted: a storm on a harvest day, a cold war with the Reach or a relief act ripples through
// all of it, and you can read the chain back on the Economy page and hear it from the people in the street.
import { el, clamp, rng, bus } from '../util.js';
import { graph } from './market.js';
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
    for (const st of s.statute || []) applyLaw(G, s.eco, st, true);
    settle(G, s.eco, rng('eco0'), true);
  }
  return s.eco;
}

function applyLaw(G, E, st, quiet) {
  if (!st?.title || !/carried|signed|law/.test(st.fate || '') || E.laws[st.title]) return;
  const text = st.title + ' ' + (st.text?.domain || '');
  const hits = [];
  // a bill drawn from the lawbook carries what it does with it; older bills are read from their title
  const own = G.career.s.billFx?.[st.title];
  const table = own ? [[/./, own.fx || {}, own.does, own.gov]] : LAWS;
  for (const [re, eff, word, gov] of table) if (re.test(text)) {
    for (const [k, v] of Object.entries(eff)) { if (k === '_all') { for (const x of Object.values(E.sec)) x.cap *= 1 + v; } else if (E.sec[k]) E.sec[k].cap = clamp(E.sec[k].cap * (1 + v), 0.5, 2); }
    if (gov) { if (gov.breadAid) E.breadAid = clamp(E.breadAid + gov.breadAid, 0, 0.5); if (gov.army) E.army += gov.army; if (gov.relief) E.relief += gov.relief; if (gov.trust) E.conf = clamp(E.conf + gov.trust, 0, 1); }
    hits.push(word);
  }
  E.laws[st.title] = st.day || 1;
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
  // 5. the border: a hot frontier and an army budget fill the ordnance works; fear buys silver
  S.arms.out = S.arms.cap * clamp(0.6 + Math.max(0, -rMin) * 0.8 + E.army / 200, 0.3, 2) * noise();
  const fear = clamp(0.5 - rMin * 0.5 + (W.storm ? 0.1 : 0) - (s.mood || 0) / 200, 0, 1.5);
  S.mine.out = S.mine.cap * (0.8 + fear * 0.4) * noise();
  // 6. the papers sell on news: a close vote, a bad mood
  S.print.out = S.print.cap * (0.9 + Math.abs(s.mood || 0) / 100 + (s.bill && !s.whip?.result ? 0.1 : 0)) * noise();
  // 7. public works: every hundred guilders a day puts hands to work
  // hands are hired and let go over weeks, not by the day's weather
  const hire = (x, target) => { x.jobs = first ? target : x.jobs + (target - x.jobs) * 0.18; };
  hire(S.works, E.works * 0.25); S.works.out = E.works ? 1 : 0;

  // jobs: a trade working below its capacity lays people off; above it, it hires
  let jobs = 0, wageBill = 0, value = 0;
  for (const [k, d] of Object.entries(SECTORS)) {
    if (k === 'town' || k === 'works') continue;
    const x = S[k]; hire(x, d.jobs * clamp(0.55 + 0.45 * x.out, 0.3, 1.5)); jobs += x.jobs; wageBill += x.jobs * d.wage; value += x.out * d.jobs * 1.6;
  }
  // 8. households: what the hands earn, the relief they get, less the tax, is what Main Street sells
  const priceLevel = E.cpi / 100;
  const income = (wageBill + S.works.jobs) * E.wage + E.relief * 0.5;
  const spend = income * (1 - E.tax) * (0.75 + E.conf * 0.4) / priceLevel / 1.12;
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
  // 11. the treasury: tax on wages and trade, tariffs on what crosses the docks; out goes works, relief, the army, the bread aid
  E.gdp = value * E.wage;
  E.rev = income * E.tax + S.dock.out * 90 * E.tariff * 10 + value * 0.02;
  E.spend = 120 + E.works + E.relief + E.army + E.breadAid * 600 + (E.lever.subsidy ? 60 : 0);
  if (!first) { s.money = s.money || {}; s.money.treasury = Math.round((s.money.treasury || 0) + E.rev - E.spend); }
  // a high tariff starves the docks and sours the realms a little; a high tax cools confidence
  S.dock.cap = clamp(S.dock.cap * (1 - (E.tariff - 0.06) * 0.02), 0.5, 2);
  E.conf = clamp(E.conf + ((0.07 - E.unemp) * 0.15 + (prev.bread - bread) * 0.05 - (E.tax - 0.12) * 0.08 + (E.works + E.relief) / 20000 + (s.money?.treasury < 0 ? -0.01 : 0) + (0.5 - E.conf) * 0.08), 0, 1);
  // profits: each trade's output above its wage bill, which is what the exchange values
  for (const [k, d] of Object.entries(SECTORS)) { const x = S[k]; x.profit = (x.out - 0.8 * E.wage) * d.jobs * 0.1; x.hist.push(+x.out.toFixed(3)); if (x.hist.length > 30) x.hist.shift(); }
  if (E.lever.subsidy && S[E.lever.subsidy]) S[E.lever.subsidy].cap = clamp(S[E.lever.subsidy].cap * 1.004, 0.5, 2);
  // capacity slowly follows how hard each trade has been worked: idle seams close, busy docks build
  // (a bad month wears it down slowly; it builds back toward its old size when the work returns)
  for (const [k, x] of Object.entries(S)) if (k !== 'works') { const busy = x.out / x.cap - 1; x.cap = clamp(x.cap * (1 + (busy > 0 ? busy * 0.01 : busy * 0.003)) + (1 - x.cap) * 0.006, 0.6, 2); }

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
      st.unrest = +clamp((st.unrest || 0) + u * 0.02 + dB * 0.05 - 0.004, 0, 1).toFixed(2);
    }
    E.why.unshift({ d: s.day, t: cause.length ? cap1(cause.slice(0, 4).join('; ')) + '.' : 'A quiet day in the counting houses.' });
    if (E.why.length > 20) E.why.length = 20;
    if (cause.length) C.wire?.(`The economy, day ${s.day}: ${cause[0]}.`, 'money');
  }
  E.hist.push({ d: s.day, gdp: Math.round(E.gdp), unemp: +E.unemp.toFixed(3), bread: Number(s.bread), cpi: +E.cpi.toFixed(1), tre: s.money?.treasury || 0, wage: +E.wage.toFixed(3) });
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
  breadAid: { t: 'Bread held at the ration price', lo: 0, hi: 0.5, step: 0.05, show: (v) => Math.round(v * 100) + '% off', what: 'Cheaper bread at once; it costs the treasury six hundred a day for every hundred percent.' },
};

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
  b.append(head('The treasury'),
    row('Balance', fmt(s.money?.treasury || 0), (s.money?.treasury || 0) - (prev.tre ?? 0)),
    row('In, a day (tax, tariffs, duties)', fmt(E.rev), null),
    row('Out, a day (works, relief, army, aid, the offices)', fmt(E.spend), null),
    row('Each day', fmt(E.rev - E.spend), E.rev - E.spend));
  if (H.length > 2) { const gbox = el('div', { style: { display: 'grid', gap: '6px', margin: '8px 0' } }); b.append(gbox);
    for (const [key, col, label] of [['unemp', '#e39a8a', 'Out of work'], ['bread', '#c9a45c', 'Bread'], ['tre', '#9fd39a', 'Treasury']]) try { gbox.append(graph(H.map((x) => x[key]), { col, label })); } catch (e) { } }
  b.append(head('The trades'));
  for (const [k, d] of Object.entries(SECTORS)) {
    const x = E.sec[k]; if (k === 'works' && !E.works) continue;
    const h = x.hist, tr = h.length > 1 ? h[h.length - 1] - h[Math.max(0, h.length - 8)] : 0;
    b.append(row(`${d.t} · ${Math.round(x.jobs)}k hands`, Math.round(x.out * 100) + '% of normal', tr));
  }
  try { TOWN.view?.(G, b, el, head, row); } catch (e) { }
  b.append(head('How it moves'), el('p', { style: { opacity: 0.8, fontSize: '13px', lineHeight: 1.45 } }, 'The weather makes the harvest, the harvest makes the grain, the grain makes the price of bread. The realms fill or empty the ships, the docks and the fleet; the frost burns coal; a hot border fills the ordnance works. Every trade hires or lays off, wages follow, households spend on Main Street, and your own shops with it. Taxes and tariffs come back to the treasury; works, relief, the army and the bread aid go out of it. Each law you pass changes the trade it touches for good. Jobs and bread move the country\u2019s mood, your approval and the unrest in each state, and each company\u2019s profit moves its stock.'));
  b.append(head('What happened'));
  for (const w of E.why.slice(0, 8)) b.append(el('div', { style: { fontSize: '13px', padding: '3px 0', opacity: 0.85 } }, `Day ${w.d}. ${w.t}`));
  b.append(head(canSteer(G) ? 'Your levers' : 'The government\u2019s levers'));
  if (!canSteer(G)) b.append(el('p', { style: { opacity: 0.75, fontSize: '13px' } }, 'These are set by the head of the government. You can move them only through the laws you carry and the votes you win.'));
  for (const [k, L] of Object.entries(LEVERS)) {
    const v = E[k], set = (nv) => { E[k] = +clamp(nv, L.lo, L.hi).toFixed(3); E.why.unshift({ d: s.day, t: `${L.t} set to ${L.show(E[k])}.` }); G.career.log(`${L.t}: ${L.show(E[k])}.`, 'money'); redraw(); };
    b.append(el('div', { style: { padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,.06)' } },
      el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' } }, el('span', null, L.t),
        el('span', { style: { display: 'flex', gap: '6px', alignItems: 'center' } },
          canSteer(G) ? el('button', { class: 'btn small', onclick: () => set(v - L.step) }, '\u2212') : null, el('b', null, L.show(v)),
          canSteer(G) ? el('button', { class: 'btn small', onclick: () => set(v + L.step) }, '+') : null)),
      el('div', { style: { fontSize: '12px', opacity: 0.65 } }, L.what)));
  }
  if (canSteer(G)) {
    b.append(el('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '10px' } },
      el('button', { class: 'btn small', onclick: () => { E.lever.reserveOpen = !E.lever.reserveOpen; E.why.unshift({ d: s.day, t: E.lever.reserveOpen ? 'The grain reserve is open.' : 'The grain reserve is shut.' }); redraw(); } }, E.lever.reserveOpen ? 'Shut the grain reserve' : 'Open the grain reserve'),
      ...['farm', 'coal', 'ship', 'fish', 'mill'].map((k) => el('button', { class: 'btn small' + (E.lever.subsidy === k ? ' primary' : ''), onclick: () => { E.lever.subsidy = E.lever.subsidy === k ? null : k; E.why.unshift({ d: s.day, t: E.lever.subsidy ? `A subsidy for ${SECTORS[k].word}, sixty a day.` : 'The subsidy is withdrawn.' }); redraw(); } }, (E.lever.subsidy === k ? 'Withdraw: ' : 'Subsidise ') + SECTORS[k].word))));
  }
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
    (s.money?.treasury || 0) < 0 ? 'The treasury is in the red, they say. Then it will be our purses next.' : E.tax > 0.16 ? `The tax at ${Math.round(E.tax * 100)} in the hundred is the first thing out of every wage.` : 'Taxes I can live with. It is the price of flour that keeps me up.',
  ];
  return lines[Math.floor(r() * lines.length)];
}
// for anyone voiced through live talk: one line of the economy, as a person would know it
export function ecoBrief(G) {
  const s = G.career.s, E = s.eco; if (!E) return '';
  const up = Object.entries(SECTORS).map(([k, d]) => [d.word, E.sec[k].out]).sort((a, b) => b[1] - a[1]);
  return `The economy: ${(E.unemp * 100).toFixed(1)}% out of work, wages ${E.wage.toFixed(2)} of an ordinary year, bread ${Number(s.bread).toFixed(2)}, treasury ${fmt(s.money?.treasury || 0)} (${E.rev - E.spend >= 0 ? 'gaining' : 'losing'} ${fmt(Math.abs(E.rev - E.spend))} a day), tax ${Math.round(E.tax * 100)}%. Busiest: ${up[0][0]}; slackest: ${up[up.length - 1][0]}. Lately: ${E.why[0]?.t || 'quiet'}`;
}
