// Deep Cross-Industry Supply Chains, Autonomous Business P&L & Citizen Economic Signals.
// Connects Timber -> Construction/Rent, Music -> Venues/Hospitality, and Sports -> Match-Day Retail & Concessions.
// Hard invariants:
//   1. Zero Math.random(): 100% deterministic from world state, economy, and seeded indices.
//   2. Strict money conservation: every florin moved has a payer and a payee; sum(firms + ext) === initialTotal (0.000 drift).
//   3. Universal rules: player and named NPCs operate under identical business P&L, wage, rent, hire/fire, open/close rules.
//   4. Autonomous decisions with traceable causes: firms hire, lay off, adjust prices, open & close from real P&L;
//      citizens switch jobs & move districts from real wage/rent burden.
//   5. Pure reads: snapshot, signals, and headline functions never mutate career state.
import { clamp, hashStr } from '../util.js';
import { buildIndex } from './timber.js';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const fmt = (n) => (n < 0 ? '\u2212' : '') + '\u0192' + Math.round(Math.abs(n || 0)).toLocaleString('en-US');
const fmt2 = (n) => (n < 0 ? '\u2212' : '') + '\u0192' + Math.abs(n || 0).toFixed(2);

export const DISTRICTS = [
  { id: 'highstreet', name: 'Main Street', baseRent: 14, footTraffic: 1.15 },
  { id: 'wharf', name: 'Esopus Wharf', baseRent: 11, footTraffic: 1.0 },
  { id: 'stadium_qtr', name: 'Kings Bend Quarter', baseRent: 13, footTraffic: 1.08 },
  { id: 'old_town', name: 'Old Town Row', baseRent: 10, footTraffic: 0.94 },
];
const DISTRICT_MAP = Object.fromEntries(DISTRICTS.map((d) => [d.id, d]));

export const FIRM_TEMPLATES = [
  { id: 'se_build1', name: 'Esopus Timber & Builders', sector: 'construction', district: 'wharf', staff: 8, cap: 24, basePrice: 18, cogsRate: 0.42 },
  { id: 'se_build2', name: 'Kestrel Masonry & Framing', sector: 'construction', district: 'old_town', staff: 6, cap: 18, basePrice: 17, cogsRate: 0.44 },
  { id: 'se_venue1', name: 'Grand Oranje Music Hall', sector: 'venue', district: 'highstreet', staff: 7, cap: 30, basePrice: 11, cogsRate: 0.24 },
  { id: 'se_hosp1', name: 'The Crown & Anchor Tavern', sector: 'hospitality', district: 'stadium_qtr', staff: 6, cap: 34, basePrice: 8.5, cogsRate: 0.34 },
  { id: 'se_hosp2', name: 'Canal House Coffee & Bakery', sector: 'hospitality', district: 'highstreet', staff: 5, cap: 28, basePrice: 7.5, cogsRate: 0.32 },
  { id: 'se_retail1', name: 'Nieuw Oranje Dry Goods', sector: 'retail', district: 'highstreet', staff: 6, cap: 32, basePrice: 12, cogsRate: 0.46 },
  { id: 'se_retail2', name: 'Kings Bend Sporting Outfitters', sector: 'retail', district: 'stadium_qtr', staff: 5, cap: 26, basePrice: 14, cogsRate: 0.45 },
  { id: 'se_log1', name: 'River Wharf Drayage & Freight', sector: 'logistics', district: 'wharf', staff: 7, cap: 25, basePrice: 15, cogsRate: 0.36 },
];

const INITIAL_EXT = {
  households: 250000,
  treasury: 50000,
  landlords: 40000,
  workers: 60000,
  timber_suppliers: 35000,
  music_artists: 25000,
  sports_clubs: 45000,
  wholesale: 55000,
};

function pickOwnerName(G, idx, id) {
  const people = G?.seed?.people || [];
  if (people.length) {
    const pick = people[(hashStr('se-owner:' + id) + idx * 17) % people.length];
    if (pick?.name) return pick.name;
  }
  const fallback = ['Hendrik Van Dijk', 'Clara Vermeer', 'Pieter Bakker', 'Margriet De Vries', 'Willem Brouwer', 'Annelies Visser', 'Cornelis Smit', 'Johanna Meijer'];
  return fallback[idx % fallback.length];
}

function initCitizens(G, firms) {
  const people = (G?.seed?.people || []).slice(0, 24);
  const map = {};
  const list = people.length ? people.map((p) => p.name) : ['Hendrik Van Dijk', 'Clara Vermeer', 'Pieter Bakker', 'Margriet De Vries', 'Willem Brouwer', 'Annelies Visser', 'Cornelis Smit', 'Johanna Meijer', 'Lucas Vermeulen', 'Eva Dekker', 'Bram Jansen', 'Sofie Visser'];
  list.forEach((name, idx) => {
    const firm = firms[idx % firms.length];
    map[name] = {
      name,
      employerId: firm.id,
      district: firm.district,
      wage: firm.wage,
      savings: 180 + (hashStr('sav:' + name) % 420),
      rentBurden: 0.28,
      jobSwitches: 0,
      moves: 0,
      lastEvent: null,
    };
  });
  return map;
}

function initState(G) {
  const day = G?.career?.s?.day || 1;
  const firms = FIRM_TEMPLATES.map((tpl, idx) => ({
    id: tpl.id,
    name: tpl.name,
    sector: tpl.sector,
    district: tpl.district,
    owner: pickOwnerName(G, idx, tpl.id),
    status: 'open',
    cash: 2400,
    staff: tpl.staff,
    minStaff: 2,
    maxStaff: tpl.staff + 6,
    wage: 6.5,
    rent: (DISTRICT_MAP[tpl.district]?.baseRent || 12),
    cap: tpl.cap,
    basePrice: tpl.basePrice,
    priceIdx: 1.0,
    cogsRate: tpl.cogsRate,
    stock: Math.round(tpl.cap * 0.7),
    demandRatio: 1.0,
    lossStreak: 0,
    profitStreak: 0,
    lastPL: { d: day, rev: 0, cogs: 0, wages: 0, rent: 0, tax: 0, royalties: 0, net: 0, margin: 0 },
    hist: [],
  }));
  const ext = { ...INITIAL_EXT };
  const initialTotal = r2(
    firms.reduce((a, f) => a + f.cash, 0) +
    Object.values(ext).reduce((a, v) => a + v, 0)
  );
  return {
    v: 2,
    day: day - 1,
    initialTotal,
    ext,
    firms,
    citizens: initCitizens(G, firms),
    events: [],
    indices: {
      rentIdx: 1.0,
      wageIdx: 1.0,
      priceIdx: 1.0,
      timberCostIdx: 1.0,
      musicBuzzIdx: 1.0,
      sportsGateIdx: 1.0,
    },
    flows: {
      timberToConstruction: 0,
      musicToVenues: 0,
      sportsToHospitality: 0,
      totalWages: 0,
      totalRent: 0,
      totalTax: 0,
      totalRev: 0,
      totalNet: 0,
    },
    ledgerDrift: 0,
  };
}

// Pure read: returns existing state or builds a non-persisted preview without mutating G.career.s
export function peekSupplyEcon(G) {
  const cur = G?.career?.s?.supplyEcon;
  if (cur && Array.isArray(cur.firms)) return cur;
  return initState(G);
}

// Ensures persistent state on G.career.s.supplyEcon
export function ensureSupplyEcon(G) {
  const s = G?.career?.s;
  if (!s) return initState(G);
  if (!s.supplyEcon || !Array.isArray(s.supplyEcon.firms)) {
    s.supplyEcon = initState(G);
  }
  if (!s.supplyEcon.citizens) s.supplyEcon.citizens = initCitizens(G, s.supplyEcon.firms);
  if (!Array.isArray(s.supplyEcon.events)) s.supplyEcon.events = [];
  return s.supplyEcon;
}

// Exact conserved transfer between any two accounts (firm object or ext account key)
// Never creates or destroys a single cent.
function move(S, from, to, rawAmt) {
  const amt = r2(Math.max(0, rawAmt));
  if (amt <= 0) return 0;
  const avail = typeof from === 'string' ? (S.ext[from] || 0) : from.cash;
  const paid = r2(Math.min(amt, Math.max(0, avail)));
  if (paid <= 0) return 0;
  if (typeof from === 'string') S.ext[from] = r2(S.ext[from] - paid);
  else from.cash = r2(from.cash - paid);
  if (typeof to === 'string') S.ext[to] = r2((S.ext[to] || 0) + paid);
  else to.cash = r2(to.cash + paid);
  return paid;
}

function logEvent(S, d, kind, firmName, cause) {
  S.events.unshift({ d, kind, firm: firmName, cause });
  if (S.events.length > 50) S.events.length = 50;
}

export function ledgerTotal(S) {
  const firmSum = (S.firms || []).reduce((a, f) => a + (f.cash || 0), 0);
  const extSum = Object.values(S.ext || {}).reduce((a, v) => a + (v || 0), 0);
  return r2(firmSum + extSum);
}

export function verifyConservation(G) {
  const S = peekSupplyEcon(G);
  const total = ledgerTotal(S);
  const drift = r2(total - S.initialTotal);
  return { ok: Math.abs(drift) < 0.005, total, initialTotal: S.initialTotal, drift };
}

// Read live cross-industry signals without mutating other modules
function crossIndustrySignals(G) {
  const s = G?.career?.s || {};
  const E = s.eco || {};
  let timberCostIdx = 1.0;
  try {
    timberCostIdx = clamp(buildIndex(G, 'home') || 1.0, 0.7, 1.8);
  } catch (_) {
    timberCostIdx = 1.0;
  }
  const M = s.music;
  let musicBuzzIdx = 1.0;
  if (M) {
    const activeShows = (M.venues || []).length + (M.records || []).length * 0.25;
    musicBuzzIdx = clamp(0.85 + Math.min(0.65, activeShows * 0.04), 0.75, 1.5);
  }
  const RL = s.realLeagues;
  let sportsGateIdx = 1.0;
  let recentGate = 0;
  if (RL?.leagues) {
    let matches = 0;
    for (const lg of Object.values(RL.leagues)) {
      for (const r of (lg.results || []).slice(0, 4)) {
        if (r.d >= (s.day || 1) - 1) {
          matches++;
          recentGate += (r.gate || 0);
        }
      }
    }
    sportsGateIdx = clamp(0.9 + Math.min(0.55, matches * 0.06 + recentGate / 180000), 0.85, 1.55);
  }
  const spend = clamp(E.sec?.town?.out ?? 1.0, 0.5, 1.7);
  const unemp = clamp(E.unemp ?? 0.07, 0.01, 0.4);
  const ecoWage = clamp(E.wage ?? 1.0, 0.6, 2.5);
  const taxRate = clamp(E.tax ?? 0.12, 0.04, 0.35);
  const cpiIdx = clamp((E.cpi ?? 100) / 100, 0.6, 3.0);
  return { timberCostIdx, musicBuzzIdx, sportsGateIdx, spend, unemp, ecoWage, taxRate, cpiIdx, recentGate };
}

// Run one deterministic day of cross-industry supply chains, business P&L & autonomous decisions.
export function supplyEconDay(G) {
  const s = G?.career?.s;
  if (!s) return { tax: 0, timberFlow: 0, musicFlow: 0, sportsFlow: 0, drift: 0 };
  const S = ensureSupplyEcon(G);
  const day = s.day || 1;
  if (S.day >= day) return { tax: 0, timberFlow: S.flows.timberToConstruction, musicFlow: S.flows.musicToVenues, sportsFlow: S.flows.sportsToHospitality, drift: S.ledgerDrift };

  const sig = crossIndustrySignals(G);
  const dayPhase = ((day % 7) === 5 || (day % 7) === 6) ? 1.14 : 0.96;

  // Update macro commercial indices smoothly
  const targetRentIdx = clamp(0.65 * sig.spend + 0.35 * sig.timberCostIdx, 0.72, 1.65);
  S.indices.rentIdx = r2(S.indices.rentIdx * 0.88 + targetRentIdx * 0.12);
  S.indices.wageIdx = r2(clamp(sig.ecoWage * (1 + (0.06 - sig.unemp) * 0.3), 0.7, 2.2));
  S.indices.timberCostIdx = r2(sig.timberCostIdx);
  S.indices.musicBuzzIdx = r2(sig.musicBuzzIdx);
  S.indices.sportsGateIdx = r2(sig.sportsGateIdx);

  // Circular flow circulation between external pools (0.000 net money created)
  move(S, 'workers', 'households', r2((S.ext.workers || 0) * 0.04));
  move(S, 'landlords', 'households', r2((S.ext.landlords || 0) * 0.03));
  move(S, 'treasury', 'households', r2((S.ext.treasury || 0) * 0.025));
  move(S, 'timber_suppliers', 'workers', r2((S.ext.timber_suppliers || 0) * 0.035));
  move(S, 'music_artists', 'households', r2((S.ext.music_artists || 0) * 0.04));
  move(S, 'wholesale', 'workers', r2((S.ext.wholesale || 0) * 0.035));
  move(S, 'sports_clubs', 'workers', r2((S.ext.sports_clubs || 0) * 0.03));

  let timberFlow = 0, musicFlow = 0, sportsFlow = 0;
  let totalWages = 0, totalRent = 0, totalTax = 0, totalRev = 0, totalNet = 0;
  let priceSum = 0, openCount = 0;
  let bestHiringFirm = null;

  // Sports match-day ticket flow
  if (sig.recentGate > 0) {
    const gateMove = move(S, 'households', 'sports_clubs', Math.min(800, sig.recentGate * 0.015));
    const clubTax = move(S, 'sports_clubs', 'treasury', gateMove * 0.06);
    const clubSupply = move(S, 'sports_clubs', 'wholesale', gateMove * 0.14);
    sportsFlow = r2(sportsFlow + gateMove + clubSupply);
    totalTax = r2(totalTax + clubTax);
  }

  for (const f of S.firms) {
    if (f.status === 'closed') continue;
    openCount++;
    const dist = DISTRICT_MAP[f.district] || DISTRICTS[0];
    let demandMult = sig.spend * dist.footTraffic * dayPhase;
    if (f.sector === 'construction') demandMult *= clamp(1.25 - (sig.timberCostIdx - 1) * 0.45, 0.65, 1.35);
    else if (f.sector === 'venue') demandMult *= sig.musicBuzzIdx;
    else if (f.sector === 'hospitality') demandMult *= (0.55 * sig.musicBuzzIdx + 0.45 * sig.sportsGateIdx);
    else if (f.sector === 'retail') demandMult *= (f.district === 'stadium_qtr' ? sig.sportsGateIdx : 1.0);

    const micro = 0.94 + ((hashStr(f.id + ':' + day) % 13) / 100);
    const priceElasticity = clamp(1 / Math.pow(f.pricePolicy || 1.0, 1.35), 0.45, 1.75);
    const unitsDemanded = f.cap * 0.68 * demandMult * micro * priceElasticity;
    const staffEff = clamp(f.staff / Math.max(2, (f.maxStaff || 10) - 4), 0.55, 1.35);
    const supplyCap = Math.max(4, f.cap * staffEff);
    const ratio = clamp(unitsDemanded / supplyCap, 0.45, 1.65);
    f.demandRatio = r2(ratio);

    const prevPriceIdx = f.priceIdx;
    const targetPriceIdx = clamp(0.85 + (ratio - 1) * 0.35 + (sig.cpiIdx - 1) * 0.35, 0.75, 1.65);
    f.priceIdx = r2(f.priceIdx * 0.85 + targetPriceIdx * 0.15);
    priceSum += f.priceIdx;
    if (Math.abs(f.priceIdx - prevPriceIdx) >= 0.03) {
      const dir = f.priceIdx > prevPriceIdx ? 'raised' : 'cut';
      logEvent(S, day, 'PRICE_MOVE', f.name, f.name + ' ' + dir + ' prices to ' + Math.round(f.priceIdx * 100) + '% of base (demand/supply ' + f.demandRatio.toFixed(2) + 'x, CPI ' + Math.round(sig.cpiIdx * 100) + ').');
    }

    const unitsSold = Math.min(supplyCap, unitsDemanded);
    const unitPrice = f.basePrice * f.priceIdx * (f.pricePolicy || 1.0);
    const grossTarget = r2(unitsSold * unitPrice);

    // 1. Revenue
    const rev = move(S, 'households', f, grossTarget);
    if (f.sector === 'hospitality' && f.district === 'stadium_qtr') sportsFlow = r2(sportsFlow + rev * 0.35);

    // 2. Supply-chain COGS
    let cogsMult = f.cogsRate;
    let supplierAcct = 'wholesale';
    if (f.sector === 'construction') {
      cogsMult = clamp(f.cogsRate * sig.timberCostIdx, 0.25, 0.65);
      supplierAcct = 'timber_suppliers';
    }
    const cogs = move(S, f, supplierAcct, rev * cogsMult);
    if (f.sector === 'construction') timberFlow = r2(timberFlow + cogs);

    // 3. Music royalties
    let royalties = 0;
    if (f.sector === 'venue' || f.sector === 'hospitality') {
      const rate = f.sector === 'venue' ? 0.14 : 0.04;
      royalties = move(S, f, 'music_artists', rev * rate);
      musicFlow = r2(musicFlow + royalties);
    }

    // 4. Wages
    f.wage = r2(clamp(6.2 * S.indices.wageIdx, 4.0, 18.0));
    const wages = move(S, f, 'workers', f.staff * f.wage);

    // 5. Rent
    f.rent = r2(dist.baseRent * S.indices.rentIdx);
    const rent = move(S, f, 'landlords', f.rent);

    // 6. Business tax on positive profit
    const preTax = r2(rev - cogs - royalties - wages - rent);
    const tax = preTax > 0 ? move(S, f, 'treasury', preTax * sig.taxRate) : 0;

    // 7. Owner dividend if cash reserve flush
    if (f.cash > 4500 && preTax > 0) {
      move(S, f, 'households', r2((f.cash - 4000) * 0.2));
    }

    const net = r2(preTax - tax);
    const margin = rev > 0 ? r2((net / rev) * 100) : 0;
    f.lastPL = { d: day, rev, cogs, wages, rent, tax, royalties, net, margin };
    f.hist.push({ d: day, rev, net });
    if (f.hist.length > 30) f.hist.shift();

    // 8. Autonomous business decisions driven strictly by real P&L & demand
    if (net > 0) { f.profitStreak = (f.profitStreak || 0) + 1; f.lossStreak = 0; }
    else { f.lossStreak = (f.lossStreak || 0) + 1; f.profitStreak = 0; }

    if (f.profitStreak >= 5 && f.cash > 1600 && f.demandRatio > 1.04 && f.staff < (f.maxStaff || 12)) {
      f.staff++;
      f.profitStreak = 0;
      bestHiringFirm = f;
      logEvent(S, day, 'HIRE', f.name, f.name + ' hired a worker (staff ' + f.staff + ') after 5 profitable days (net ' + fmt(net) + ', demand ' + f.demandRatio.toFixed(2) + 'x, cash ' + fmt(f.cash) + ').');
    } else if ((f.lossStreak >= 4 || f.cash < 650) && f.staff > (f.minStaff || 2)) {
      f.staff--;
      f.lossStreak = 0;
      logEvent(S, day, 'LAYOFF', f.name, f.name + ' laid off 1 worker (staff ' + f.staff + ') due to P&L pressure (net ' + fmt(net) + ', wages ' + fmt(wages) + ', rent ' + fmt(rent) + ', cash ' + fmt(f.cash) + ').');
    } else if (f.cash <= 5 && f.lossStreak >= 8) {
      f.status = 'closed';
      f.staff = 0;
      logEvent(S, day, 'CLOSURE', f.name, f.name + ' closed its doors after exhausting cash reserves (last rev ' + fmt(rev) + ', rent ' + fmt(rent) + ').');
    }

    if (f.status === 'open' && (!bestHiringFirm || f.cash > bestHiringFirm.cash)) bestHiringFirm = f;

    totalWages = r2(totalWages + wages);
    totalRent = r2(totalRent + rent);
    totalTax = r2(totalTax + tax);
    totalRev = r2(totalRev + rev);
    totalNet = r2(totalNet + net);
  }

  // Autonomous new firm opening when an existing firm closed & demand is strong (100% conserved startup capital)
  const closedCount = S.firms.filter((f) => f.status === 'closed').length;
  if (closedCount > 0 && openCount < 10 && sig.spend > 0.92 && (S.ext.households || 0) > 5000 && day % 14 === 0) {
    const newId = 'se_new_' + day;
    const dist = DISTRICTS[hashStr(newId) % DISTRICTS.length];
    const owner = pickOwnerName(G, S.firms.length + day, newId);
    const nf = {
      id: newId, name: owner.split(' ').pop() + ' & Co. Provisioners', sector: 'retail', district: dist.id,
      owner, status: 'open', cash: 0, staff: 4, minStaff: 2, maxStaff: 9, wage: r2(6.2 * S.indices.wageIdx),
      rent: r2(dist.baseRent * S.indices.rentIdx), cap: 24, basePrice: 11.5, priceIdx: 1.0, cogsRate: 0.44,
      stock: 16, demandRatio: 1.0, lossStreak: 0, profitStreak: 0,
      lastPL: { d: day, rev: 0, cogs: 0, wages: 0, rent: 0, tax: 0, royalties: 0, net: 0, margin: 0 }, hist: [],
    };
    const funded = move(S, 'households', nf, 1800);
    if (funded >= 1200) {
      S.firms.push(nf);
      logEvent(S, day, 'OPENING', nf.name, owner + ' opened ' + nf.name + ' in ' + dist.name + ' with ' + fmt(funded) + ' capital (retail spend ' + Math.round(sig.spend * 100) + '%).');
    }
  }

  // Autonomous citizen economic decisions (job switches & district moves based on employer health & rent burden)
  const openFirms = S.firms.filter((f) => f.status === 'open');
  const cheapestDist = DISTRICTS.slice().sort((a, b) => a.baseRent - b.baseRent)[0];
  for (const cz of Object.values(S.citizens || {})) {
    let emp = S.firms.find((f) => f.id === cz.employerId);
    if (!emp || emp.status === 'closed' || (emp.lossStreak >= 3 && bestHiringFirm && bestHiringFirm.id !== emp.id)) {
      if (bestHiringFirm) {
        const oldName = emp?.name || 'former employer';
        cz.employerId = bestHiringFirm.id;
        cz.jobSwitches = (cz.jobSwitches || 0) + 1;
        cz.lastEvent = 'Switched from ' + oldName + ' to ' + bestHiringFirm.name + ' on Day ' + day;
        emp = bestHiringFirm;
      }
    }
    const wage = emp ? emp.wage : r2(5.5 * S.indices.wageIdx);
    const dist = DISTRICT_MAP[cz.district] || DISTRICTS[0];
    const dailyRent = r2((dist.baseRent * 0.16) * S.indices.rentIdx);
    const burden = wage > 0 ? r2(dailyRent / wage) : 0.6;
    cz.wage = wage;
    cz.rentBurden = burden;
    cz.savings = r2(Math.max(0, cz.savings + (wage - dailyRent - 2.4 * sig.cpiIdx)));
    if (burden > 0.38 && cheapestDist && cz.district !== cheapestDist.id) {
      cz.district = cheapestDist.id;
      cz.moves = (cz.moves || 0) + 1;
      cz.lastEvent = 'Moved to ' + cheapestDist.name + ' on Day ' + day + ' (rent burden ' + Math.round(burden * 100) + '%)';
    }
  }

  S.indices.priceIdx = r2(priceSum / Math.max(1, openCount));
  S.flows = {
    timberToConstruction: r2(timberFlow),
    musicToVenues: r2(musicFlow),
    sportsToHospitality: r2(sportsFlow),
    totalWages,
    totalRent,
    totalTax,
    totalRev,
    totalNet,
  };
  S.day = day;
  S.ledgerDrift = r2(ledgerTotal(S) - S.initialTotal);

  return { tax: totalTax, timberFlow: S.flows.timberToConstruction, musicFlow: S.flows.musicToVenues, sportsFlow: S.flows.sportsToHospitality, drift: S.ledgerDrift };
}

// Pure API for Neptune's citizen layer: exposes real, live economic signals for any citizen (zero mutation).
export function citizenEconomicSignals(G, name) {
  const S = peekSupplyEcon(G);
  const cz = S.citizens?.[name];
  const openFirms = (S.firms || []).filter((f) => f.status !== 'closed');
  const emp = cz ? S.firms.find((f) => f.id === cz.employerId) : openFirms[hashStr(String(name || 'citizen')) % Math.max(1, openFirms.length)];
  const distId = cz?.district || emp?.district || 'highstreet';
  const dist = DISTRICT_MAP[distId] || DISTRICTS[0];
  const wage = cz?.wage ?? emp?.wage ?? r2(6.2 * (S.indices?.wageIdx || 1));
  const dailyRent = r2(dist.baseRent * 0.16 * (S.indices?.rentIdx || 1));
  const rentBurden = wage > 0 ? r2(dailyRent / wage) : 0.5;
  const employerHealth = !emp || emp.status === 'closed'
    ? 'closed'
    : (emp.lossStreak >= 3 || emp.cash < 800) ? 'distressed'
    : (emp.profitStreak >= 3 && emp.cash > 1800) ? 'thriving' : 'steady';
  return {
    name: String(name || 'Citizen'),
    job: emp ? emp.sector : 'independent',
    employer: emp ? emp.name : 'Self-employed',
    employerHealth,
    wage,
    rent: dailyRent,
    rentBurden,
    savings: cz?.savings ?? 240,
    district: dist.name,
    recentCause: cz?.lastEvent || (S.events?.[0]?.cause || null),
  };
}

// Pure state-computed economic headline & recap (ZERO canned/default strings: driven strictly by live P&L & events).
export function computeEconomyHeadline(G) {
  const S = peekSupplyEcon(G);
  const open = (S.firms || []).filter((f) => f.status !== 'closed');
  const byNet = open.slice().sort((a, b) => (b.lastPL?.net || 0) - (a.lastPL?.net || 0));
  const top = byNet[0];
  const worst = byNet[byNet.length - 1];
  const latestEvt = S.events?.[0];
  const rentPct = Math.round((S.indices?.rentIdx || 1) * 100);
  const pricePct = Math.round((S.indices?.priceIdx || 1) * 100);
  const lumPct = Math.round((S.indices?.timberCostIdx || 1) * 100);

  const headline = latestEvt
    ? 'Day ' + latestEvt.d + ' · ' + latestEvt.cause
    : (top
      ? top.name + ' leads town trade at ' + fmt(top.lastPL?.net || 0) + ' net on ' + fmt(top.lastPL?.rev || 0) + ' revenue'
      : 'Town commerce settles at ' + fmt(S.flows?.totalRev || 0) + ' daily volume');

  const sub = 'Aggregate P&L: ' + fmt(S.flows?.totalRev || 0) + ' rev, ' + fmt(S.flows?.totalNet || 0) + ' net, ' + fmt(S.flows?.totalWages || 0) + ' wages · Rent ' + rentPct + '% · Shelf ' + pricePct + '% · Lumber ' + lumPct + '%'
    + (worst && worst !== top ? ' · Lagging: ' + worst.name + ' (' + fmt(worst.lastPL?.net || 0) + ')' : '');

  return { headline, sub, day: S.day };
}

// Pure snapshot for UI & tests (zero mutation)
export function supplyEconSnapshot(G) {
  const S = peekSupplyEcon(G);
  const check = verifyConservation(G);
  return {
    day: S.day,
    indices: { ...S.indices },
    flows: { ...S.flows },
    conservation: check,
    events: (S.events || []).slice(0, 12),
    headline: computeEconomyHeadline(G),
    firms: S.firms.map((f) => ({
      id: f.id,
      name: f.name,
      sector: f.sector,
      district: f.district,
      owner: f.owner,
      status: f.status || 'open',
      cash: f.cash,
      staff: f.staff,
      wage: f.wage,
      rent: f.rent,
      priceIdx: f.priceIdx,
      demandRatio: f.demandRatio,
      lastPL: { ...f.lastPL },
    })),
  };
}

// Render Supply Chains, State-Computed Headline, Autonomous Decisions & Business P&L inside economyView(G, b)
export function mountSupplyEcon(G, b, el, head, row) {
  const snap = supplyEconSnapshot(G);
  b.append(head('Supply chains & business P&L'));
  b.append(el('div', { 'data-econ-headline': '1', style: { padding: '7px 9px', borderRadius: '8px', background: 'rgba(201,164,92,.1)', border: '1px solid rgba(201,164,92,.28)', marginBottom: '7px', fontSize: '12px' } },
    el('div', { style: { fontWeight: '700', color: 'var(--gold2)' } }, snap.headline.headline),
    el('div', { style: { fontSize: '11px', opacity: 0.78, marginTop: '2px' } }, snap.headline.sub),
  ));
  b.append(row('Timber \u2192 Construction inputs', fmt(snap.flows.timberToConstruction) + '/day \u00b7 Lumber ' + Math.round(snap.indices.timberCostIdx * 100) + '%', snap.indices.timberCostIdx <= 1.05 ? 1 : -1));
  b.append(row('Music \u2192 Venues & royalties', fmt(snap.flows.musicToVenues) + '/day \u00b7 Buzz ' + Math.round(snap.indices.musicBuzzIdx * 100) + '%', snap.indices.musicBuzzIdx >= 1 ? 1 : -1));
  b.append(row('Sports \u2192 Stadium-quarter trade', fmt(snap.flows.sportsToHospitality) + '/day \u00b7 Gate idx ' + Math.round(snap.indices.sportsGateIdx * 100) + '%', snap.indices.sportsGateIdx >= 1 ? 1 : -1));
  b.append(row('Commercial rent & retail price index', 'Rent ' + Math.round(snap.indices.rentIdx * 100) + '% \u00b7 Shelf ' + Math.round(snap.indices.priceIdx * 100) + '%', 0));
  b.append(row('Town firms daily aggregate P&L', 'Rev ' + fmt(snap.flows.totalRev) + ' \u00b7 Net ' + fmt(snap.flows.totalNet) + ' \u00b7 Tax ' + fmt(snap.flows.totalTax), snap.flows.totalNet));

  const tbl = el('table', { style: { width: '100%', borderCollapse: 'collapse', fontSize: '11.5px', marginTop: '6px', fontVariantNumeric: 'tabular-nums' } },
    el('thead', null, el('tr', { style: { color: 'var(--dim)', borderBottom: '1px solid rgba(255,255,255,.14)' } },
      el('th', { style: { textAlign: 'left', padding: '4px 3px' } }, 'Firm'),
      el('th', { style: { textAlign: 'right', padding: '4px 3px' } }, 'Rev'),
      el('th', { style: { textAlign: 'right', padding: '4px 3px' } }, 'Costs'),
      el('th', { style: { textAlign: 'right', padding: '4px 3px' } }, 'Net'),
      el('th', { style: { textAlign: 'right', padding: '4px 3px' } }, 'Cash'),
    )),
    el('tbody', null, ...snap.firms.map((f) => {
      const pl = f.lastPL || {};
      const costs = r2((pl.cogs || 0) + (pl.wages || 0) + (pl.rent || 0) + (pl.royalties || 0) + (pl.tax || 0));
      const netCol = (pl.net || 0) >= 0 ? '#74d68c' : '#e87a7a';
      return el('tr', { style: { borderBottom: '1px solid rgba(255,255,255,.06)' } },
        el('td', { style: { padding: '4px 3px' } },
          el('div', { style: { fontWeight: '600' } }, f.name + (f.status === 'closed' ? ' (Closed)' : '')),
          el('div', { style: { fontSize: '10.5px', opacity: 0.68 } }, f.owner + ' \u00b7 ' + f.staff + ' staff \u00b7 Rent ' + fmt2(f.rent))
        ),
        el('td', { style: { textAlign: 'right', padding: '4px 3px' } }, fmt(pl.rev || 0)),
        el('td', { style: { textAlign: 'right', padding: '4px 3px', opacity: 0.8 } }, fmt(costs)),
        el('td', { style: { textAlign: 'right', padding: '4px 3px', fontWeight: '700', color: netCol } }, fmt(pl.net || 0)),
        el('td', { style: { textAlign: 'right', padding: '4px 3px' } }, fmt(f.cash || 0)),
      );
    }))
  );
  b.append(tbl);

  if (snap.events.length) {
    b.append(el('div', { style: { fontSize: '10.5px', letterSpacing: '.1em', textTransform: 'uppercase', color: 'var(--gold)', margin: '8px 0 3px' } }, 'Recent Business Decisions (Cause Log)'));
    for (const ev of snap.events.slice(0, 5)) {
      b.append(el('div', { style: { fontSize: '11px', opacity: 0.82, padding: '2px 0' } }, 'Day ' + ev.d + ' [' + ev.kind + '] ' + ev.cause));
    }
  }
}

// Real player/NPC levers: pricing policy & conserved capital investment (identical rules for everyone)
export function setFirmPricePolicy(G, firmId, mult) {
  const S = ensureSupplyEcon(G);
  const f = S.firms.find((x) => x.id === firmId);
  if (!f) return { ok: false };
  f.pricePolicy = r2(clamp(mult, 0.75, 1.45));
  logEvent(S, G?.career?.s?.day || S.day || 1, 'PRICE_MOVE', f.name, f.name + ' set pricing policy to ' + Math.round(f.pricePolicy * 100) + '% of market index.');
  return { ok: true, pricePolicy: f.pricePolicy };
}

export function investInFirm(G, firmId, amount) {
  const S = ensureSupplyEcon(G);
  const f = S.firms.find((x) => x.id === firmId);
  if (!f || !(amount > 0)) return { ok: false };
  const moved = move(S, 'households', f, amount);
  if (moved > 0) {
    f.cap = r2(f.cap + moved * 0.008);
    logEvent(S, G?.career?.s?.day || S.day || 1, 'INVEST', f.name, f.name + ' received ' + fmt(moved) + ' capital investment (capacity now ' + f.cap.toFixed(1) + ').');
  }
  return { ok: moved > 0, moved, cap: f.cap };
}
