// Deep World Simulation: evolving border disputes (incidents, negotiations, arbitration, plebiscites),
// structured treaty clauses with expiry/renewal/breach consequences, province-level population/economy/
// loyalty/refugee/trade dynamics on cession, and foreign nation macro-economy, politics & leadership cycles.
// Deterministic (0 Math.random), O(n) daily tick, bounded arrays, legacy-save safe.
import { clamp, rng } from '../util.js';
import { NATIONS, generateName, titleFor } from './foreign_nations.js';
import { tickPoliticalDynasties } from './political_dynasty.js';

export const WORLD_DEPTH_VERSION = 1;
const MAX_DISPUTES = 12;
const MAX_DISPUTE_INCIDENTS = 8;
const MAX_TREATIES = 32;
const MAX_LEADERS = 8;

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const pk = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
const geoSalt = (G, g) => `${G?.seed?.from?.seedNo ?? G?.career?.s?.saveSeed ?? 0}:${g?.war?.length ?? 0}:${g?.pact?.length ?? 0}:${Math.round(G?.career?.s?.standing ?? 50)}`;

const REGIMES = {
  reach: 'constitutional_monarchy',
  marches: 'federation',
  horn: 'maritime_republic',
  pale: 'directorate',
  rift: 'technocratic_council',
  isles: 'merchant_oligarchy',
};
const FACTIONS = {
  constitutional_monarchy: ['Crown Unionists', 'Parliamentary Reformers', 'Agrarian Peers'],
  federation: ['Free Cantons League', 'Federal Merchants', 'Frontier Democrats'],
  maritime_republic: ['Harbour Guilds', 'Admiralty Party', 'Civic Commons'],
  directorate: ['Iron Garrison', 'State Industrialists', 'Northern Reformists'],
  technocratic_council: ['Academy Syndicate', 'Civic Rationalists', 'Border Traditionalists'],
  merchant_oligarchy: ['Salt Charter Houses', 'Sea Captains Bloc', 'Free Port Commons'],
};
const LEADER_TRAITS = ['mercantile', 'hawkish', 'reformer', 'diplomatic', 'cautious', 'expansionist', 'technocrat'];
const CYCLES = ['expansion', 'boom', 'slowdown', 'recession', 'recovery'];

export const TREATY_CLAUSE_CATALOG = Object.freeze({
  trade:    ['tariff_cap', 'free_navigation', 'most_favored_harbor'],
  treaty:   ['demilitarized_border', 'diplomatic_immunity', 'extradition'],
  alliance: ['mutual_defense', 'joint_staff_liaison', 'intelligence_sharing'],
  research: ['research_sharing', 'scholar_exchange', 'patent_recognition'],
  peace:    ['demilitarized_border', 'prisoner_exchange', 'border_commission'],
});

// ------------------------------------------------------------------ 1. Province Depth & Cession Effects
export function ensureProvinceDepth(prov, day = 1) {
  if (!prov) return null;
  const r = rng('prov:' + String(prov.id || prov.name || '0'));
  if (!Number.isFinite(prov.population)) prov.population = Math.round((prov.capital ? 420 : 140) + r() * (prov.capital ? 380 : 210)); // thousands
  if (!Number.isFinite(prov.economy)) prov.economy = r1(clamp((prov.capital ? 66 : 48) + (r() - 0.5) * 20, 20, 95));
  if (!Number.isFinite(prov.loyalty)) prov.loyalty = r1(prov.owner === prov.core ? 78 + r() * 14 : 42 + r() * 18);
  if (!Number.isFinite(prov.unrest)) prov.unrest = r1(prov.owner === prov.core ? 6 + r() * 10 : 28 + r() * 20);
  if (!Number.isFinite(prov.infrastructure)) prov.infrastructure = r1(clamp((prov.capital ? 70 : 50) + (r() - 0.5) * 18, 20, 95));
  if (!Number.isFinite(prov.tradeVolume)) prov.tradeVolume = r1(prov.population * (prov.economy / 100) * 0.45);
  if (!Number.isFinite(prov.refugeesOut)) prov.refugeesOut = 0;
  if (!Number.isFinite(prov.refugeesIn)) prov.refugeesIn = 0;
  if (!Number.isFinite(prov.lastSimDay)) prov.lastSimDay = day;
  if (!Array.isArray(prov.recognitions)) prov.recognitions = [prov.owner];
  if (!prov.recognitionStatus) prov.recognitionStatus = prov.owner === prov.core ? 'widely_recognized' : 'partial';
  return prov;
}

export function applyCessionEffects(G, g, prov, fromOwner, toOwner, method = 'annexation', day = 1) {
  ensureProvinceDepth(prov, day);
  const r = rng(`cede:${prov.id}:${day}:${fromOwner}:${toOwner}`);
  const peaceful = /plebiscite|treaty|arbitration|un/i.test(String(method));
  const returningCore = toOwner === prov.core;

  // Loyalty & unrest shift based on how sovereignty changed
  if (returningCore) {
    prov.loyalty = r1(clamp(prov.loyalty + 24, 55, 96));
    prov.unrest = r1(clamp(prov.unrest - 16, 2, 40));
  } else if (peaceful) {
    prov.loyalty = r1(clamp(54 + (r() - 0.5) * 12, 35, 78));
    prov.unrest = r1(clamp(18 + r() * 12, 5, 45));
  } else {
    prov.loyalty = r1(clamp(28 + r() * 14, 12, 52));
    prov.unrest = r1(clamp(46 + r() * 20, 25, 85));
  }

  // Refugee movement (thousands) & trade/economy impact
  const dispRate = returningCore ? 0.01 : peaceful ? 0.025 : 0.075;
  const refugees = Math.max(1, Math.round(prov.population * dispRate));
  prov.population = Math.max(20, prov.population - refugees);
  prov.refugeesOut = (prov.refugeesOut || 0) + refugees;
  prov.economy = r1(clamp(prov.economy - (peaceful ? 3 : 11), 15, 95));
  prov.tradeVolume = r1(prov.population * (prov.economy / 100) * (peaceful ? 0.44 : 0.32));

  // Route refugees into former owner's capital/remaining province if present
  const dest = Object.values(g.territories || {}).find((p) => p.owner === fromOwner && p.id !== prov.id);
  if (dest) {
    ensureProvinceDepth(dest, day);
    dest.population += refugees;
    dest.refugeesIn = (dest.refugeesIn || 0) + refugees;
  }
  if (g.flow) g.flow.refugees = (g.flow.refugees || 0) + refugees;
  return { refugees, loyalty: prov.loyalty, unrest: prov.unrest, economy: prov.economy };
}

export function tickProvinces(G, g, day) {
  if (!g?.territories) return;
  const wars = g.war || [];
  for (const prov of Object.values(g.territories)) {
    ensureProvinceDepth(prov, day);
    if (prov.lastSimDay === day) continue;
    prov.lastSimDay = day;
    const atWarHere = wars.some((w) => (w.a === prov.owner || w.b === prov.owner) && ((prov.border || []).includes(w.a) || (prov.border || []).includes(w.b)));
    const targetLoyalty = prov.owner === prov.core ? 86 : 64;
    prov.loyalty = r1(clamp(prov.loyalty + (targetLoyalty - prov.loyalty) * 0.015 - (atWarHere ? 0.35 : 0), 10, 98));
    prov.unrest = r1(clamp(prov.unrest + (atWarHere ? 0.6 : -0.35) + (prov.loyalty < 45 ? 0.25 : -0.1), 0, 95));
    const econDrift = (atWarHere ? -0.25 : 0.08) - (prov.unrest > 50 ? 0.15 : 0);
    prov.economy = r1(clamp(prov.economy + econDrift, 15, 98));
    prov.tradeVolume = r1(prov.population * (prov.economy / 100) * (atWarHere ? 0.30 : 0.45));
  }
}

// ------------------------------------------------------------------ 2. Evolving Border Disputes
export function ensureBorderDisputes(g) {
  if (!g) return [];
  if (!Array.isArray(g.disputes)) g.disputes = [];
  return g.disputes;
}

export function tickBorderDisputes(G, g, day, silent = false) {
  const list = ensureBorderDisputes(g);
  const r = rng('bdisp:' + day + ':' + geoSalt(G, g));

  // Evolve existing active disputes
  for (const d of list) {
    if (d.stage === 'resolved') continue;
    const prov = g.territories?.[d.provinceId];
    if (!prov || prov.owner === d.claimant) {
      d.stage = 'resolved';
      d.resolution = 'settled on the ground';
      continue;
    }
    const pairRel = g.rel?.[pk(d.claimant, d.holder)] ?? 0;
    const delta = (pairRel < -20 ? 3.5 : pairRel > 20 ? -4 : 0.8) + (r() - 0.5) * 4;
    d.heat = Math.round(clamp((d.heat || 25) + delta, 0, 100));
    d.lastDay = day;

    if (d.stage === 'incident' && d.heat >= 45) {
      d.stage = 'tension';
      d.incidents.unshift({ day, kind: 'patrol_clash', note: `Frontier customs and patrol standoff reported along ${d.provinceName}.` });
    } else if (d.stage === 'tension' && d.heat >= 68 && r() < 0.25) {
      d.stage = 'negotiation';
      d.incidents.unshift({ day, kind: 'envoys_summoned', note: `Envoys opened bilateral boundary talks over ${d.provinceName}.` });
    } else if (d.stage === 'tension' && d.heat <= 15) {
      d.stage = 'resolved';
      d.resolution = 'de-escalated bilaterally';
    }
    if (d.incidents.length > MAX_DISPUTE_INCIDENTS) d.incidents.length = MAX_DISPUTE_INCIDENTS;
  }

  // Occasionally spark a new border incident between non-allied neighbours (never reigniting perpetual Reach war)
  const activeCount = list.filter((x) => x.stage !== 'resolved').length;
  if (activeCount < 3 && r() < 0.08 && g.territories) {
    const borderProvs = Object.values(g.territories).filter((p) => !p.capital && p.border && p.border.length);
    if (borderProvs.length) {
      const prov = borderProvs[Math.floor(r() * borderProvs.length)];
      const claimant = prov.border[Math.floor(r() * prov.border.length)];
      const holder = prov.owner;
      // Respect Peace of the Reach: do not auto-spark a new us<->reach dispute
      const isReachPair = (claimant === 'us' && holder === 'reach') || (claimant === 'reach' && holder === 'us');
      const pairRel = g.rel?.[pk(claimant, holder)] ?? 0;
      const already = list.some((x) => x.provinceId === prov.id && x.stage !== 'resolved');
      if (!isReachPair && claimant !== holder && g.n?.[claimant] && !g.n[claimant].dead && pairRel < 15 && !already) {
        const disp = {
          id: `BD-${day}-${prov.id}`,
          provinceId: prov.id,
          provinceName: prov.name,
          claimant,
          holder,
          stage: 'incident',
          heat: 30 + Math.round(r() * 20),
          startedDay: day,
          lastDay: day,
          incidents: [{ day, kind: 'boundary_marker', note: `Survey markers and grazing rights disputed in ${prov.name}.` }],
          resolution: null,
        };
        list.unshift(disp);
        if (list.length > MAX_DISPUTES) list.length = MAX_DISPUTES;
        if (!silent && G?.career?.wire) {
          try { G.career.wire(`Border incident reported in ${prov.name} between ${claimant} and ${holder}.`, 'The Wire'); } catch { /* ignore */ }
        }
      }
    }
  }
  return list;
}

export function openBorderNegotiation(G, disputeId) {
  const g = G?.career?.s?.geo;
  const d = ensureBorderDisputes(g).find((x) => x.id === disputeId);
  if (!d || d.stage === 'resolved') return { ok: false, line: 'Dispute not active.' };
  const day = G.career?.s?.day || 1;
  d.stage = 'negotiation';
  d.heat = Math.max(10, d.heat - 14);
  d.lastDay = day;
  d.incidents.unshift({ day, kind: 'negotiation', note: `Formal boundary negotiation convened over ${d.provinceName}.` });
  if (d.incidents.length > MAX_DISPUTE_INCIDENTS) d.incidents.length = MAX_DISPUTE_INCIDENTS;
  return { ok: true, dispute: d, line: `Boundary talks opened over ${d.provinceName}.` };
}

export function referBorderArbitration(G, disputeId, transferFn = null) {
  const g = G?.career?.s?.geo;
  const d = ensureBorderDisputes(g).find((x) => x.id === disputeId);
  if (!d || d.stage === 'resolved') return { ok: false, line: 'Dispute not active.' };
  const day = G.career?.s?.day || 1;
  const prov = g.territories?.[d.provinceId];
  if (!prov) return { ok: false, line: 'Province not found.' };
  ensureProvinceDepth(prov, day);
  const r = rng('arb:' + d.id + ':' + day + ':' + geoSalt(G, g));
  const claimantScore = (prov.core === d.claimant ? 25 : 0) + (100 - prov.loyalty) * 0.4 + r() * 35;
  const holderScore = (prov.core === d.holder ? 25 : 0) + prov.loyalty * 0.45 + r() * 35;
  const winner = claimantScore > holderScore ? d.claimant : d.holder;
  d.stage = 'resolved';
  d.heat = 8;
  d.lastDay = day;
  d.resolution = `UN/Third-party arbitration awarded sovereignty of ${d.provinceName} to ${winner}`;
  d.incidents.unshift({ day, kind: 'arbitration', note: d.resolution });
  if (winner !== prov.owner && typeof transferFn === 'function') {
    transferFn(G, g, prov, winner, 'international arbitration award', { day, unStatus: 'recognised' });
  }
  return { ok: true, winner, dispute: d, line: d.resolution };
}

export function callBorderPlebiscite(G, disputeId, transferFn = null) {
  const g = G?.career?.s?.geo;
  const d = ensureBorderDisputes(g).find((x) => x.id === disputeId);
  if (!d || d.stage === 'resolved') return { ok: false, line: 'Dispute not active.' };
  const day = G.career?.s?.day || 1;
  const prov = g.territories?.[d.provinceId];
  if (!prov) return { ok: false, line: 'Province not found.' };
  ensureProvinceDepth(prov, day);
  const r = rng('pleb:' + d.id + ':' + day + ':' + geoSalt(G, g));
  // Vote share for staying with current holder driven by province loyalty & core identity
  const stayBias = (prov.loyalty / 100) * 0.65 + (prov.core === d.holder ? 0.16 : prov.core === d.claimant ? -0.18 : 0);
  const stayPct = Math.round(clamp((stayBias + (r() - 0.5) * 0.18) * 100, 14, 88));
  const leavePct = 100 - stayPct;
  const winner = leavePct > stayPct ? d.claimant : d.holder;
  d.stage = 'resolved';
  d.heat = 5;
  d.lastDay = day;
  d.plebiscite = { day, turnoutPct: Math.round(64 + r() * 24), stayPct, leavePct, winner };
  d.resolution = `Plebiscite in ${d.provinceName}: ${leavePct}% for ${d.claimant}, ${stayPct}% for ${d.holder}`;
  d.incidents.unshift({ day, kind: 'plebiscite', note: d.resolution });
  if (winner !== prov.owner && typeof transferFn === 'function') {
    transferFn(G, g, prov, winner, `plebiscite (${leavePct}%)`, { day, unStatus: 'recognised' });
  }
  return { ok: true, winner, plebiscite: d.plebiscite, dispute: d, line: d.resolution };
}

// ------------------------------------------------------------------ 3. Treaty Clauses, Expiry, Renewal & Breach
export function ensureTreatyRegistry(g, day = 1) {
  if (!g) return [];
  if (!Array.isArray(g.treatyRegistry)) {
    g.treatyRegistry = [];
    // Backfill from existing g.pact entries on legacy saves
    for (const p of (g.pact || []).slice(0, MAX_TREATIES)) {
      if (!p || p.t === 'sanction') continue;
      g.treatyRegistry.push({
        id: `TR-${p.a}-${p.b}-${p.t}-${p.from || 1}`,
        a: p.a,
        b: p.b,
        kind: p.t,
        clauses: [...(TREATY_CLAUSE_CATALOG[p.t] || ['good_faith_consultation'])],
        signedDay: p.from || Math.max(1, day - 30),
        expiryDay: p.until || day + 120,
        renewalNoticeDay: (p.until || day + 120) - 15,
        status: 'active',
        renewals: 0,
        breaches: [],
      });
    }
  }
  return g.treatyRegistry;
}

export function registerTreaty(G, spec = {}) {
  const g = G?.career?.s?.geo;
  if (!g) return null;
  const day = spec.day ?? G.career?.s?.day ?? 1;
  const reg = ensureTreatyRegistry(g, day);
  const kind = spec.kind || 'treaty';
  const duration = spec.days || (kind === 'alliance' ? 240 : kind === 'treaty' ? 180 : 120);
  const entry = {
    id: spec.id || `TR-${spec.a || 'us'}-${spec.b || 'marches'}-${kind}-${day}`,
    a: spec.a || 'us',
    b: spec.b || 'marches',
    kind,
    clauses: Array.isArray(spec.clauses) && spec.clauses.length ? [...spec.clauses] : [...(TREATY_CLAUSE_CATALOG[kind] || ['good_faith_consultation'])],
    signedDay: day,
    expiryDay: day + duration,
    renewalNoticeDay: day + Math.max(15, duration - 15),
    status: spec.requireRatification ? 'signed' : 'active',
    ratifiedDay: spec.requireRatification ? null : day,
    ratifiedBy: spec.requireRatification ? [spec.a || 'us'] : [spec.a || 'us', spec.b || 'marches'],
    reservations: Array.isArray(spec.reservations) ? spec.reservations.slice(0, 6) : [],
    withdrawalNotice: null,
    renewals: 0,
    breaches: [],
  };
  const existing = reg.findIndex((x) => x.id === entry.id);
  if (existing >= 0) reg[existing] = entry;
  else reg.unshift(entry);
  if (reg.length > MAX_TREATIES) reg.length = MAX_TREATIES;
  return entry;
}

export function renewTreaty(G, treatyId, extraDays = 180) {
  const g = G?.career?.s?.geo;
  if (!g) return { ok: false, line: 'No geopolitical state.' };
  const day = G.career?.s?.day || 1;
  const tr = ensureTreatyRegistry(g, day).find((x) => x.id === treatyId);
  if (!tr || tr.status === 'breached') return { ok: false, line: 'Treaty cannot be renewed.' };
  tr.expiryDay = Math.max(tr.expiryDay, day) + extraDays;
  tr.renewalNoticeDay = tr.expiryDay - 15;
  tr.status = 'renewed';
  tr.renewals = (tr.renewals || 0) + 1;
  // Sync expiry on matching g.pact if present
  const pact = (g.pact || []).find((p) => p.t === tr.kind && ((p.a === tr.a && p.b === tr.b) || (p.a === tr.b && p.b === tr.a)));
  if (pact) pact.until = tr.expiryDay;
  return { ok: true, treaty: tr, line: `Treaty ${tr.id} renewed until Day ${tr.expiryDay}.` };
}

export function tickTreaties(G, g, day, silent = false) {
  const reg = ensureTreatyRegistry(g, day);
  const wars = g.war || [];
  const sanctions = (g.pact || []).filter((p) => p.t === 'sanction');
  for (const tr of reg) {
    if (tr.status === 'expired' || tr.status === 'breached') continue;
    const atWarPair = wars.some((w) => (w.a === tr.a && w.b === tr.b) || (w.a === tr.b && w.b === tr.a));
    const sancPair = sanctions.some((s) => (s.a === tr.a && s.b === tr.b) || (s.a === tr.b && s.b === tr.a));
    if (atWarPair || (sancPair && tr.kind === 'trade')) {
      tr.status = 'breached';
      tr.breaches.unshift({ day, cause: atWarPair ? 'armed_hostilities' : 'commercial_sanctions' });
      if (tr.breaches.length > 6) tr.breaches.length = 6;
      // Diplomatic credibility fallout on breach
      const key = pk(tr.a, tr.b);
      if (g.rel) g.rel[key] = r2(clamp((g.rel[key] ?? 0) - 18, -100, 100));
      if (!silent && G?.career?.wire) {
        try { G.career.wire(`Treaty breach recorded on ${tr.id} (${tr.clauses[0] || tr.kind}).`, 'The Wire'); } catch { /* ignore */ }
      }
      continue;
    }
    if (day >= tr.expiryDay) {
      tr.status = 'expired';
    } else if (day >= tr.renewalNoticeDay) {
      tr.status = 'expiring';
    }
  }
  return reg;
}

// ------------------------------------------------------------------ 4. Foreign Nations Economy, Politics & Leadership Simulation
function makeLeader(k, day, seq = 0) {
  const r = rng(`leader:${k}:${day}:${seq}`);
  let name = `Envoy of ${k}`;
  let title = 'Head of State';
  try {
    if (NATIONS[k]) {
      const gen = generateName(k, { rng: r });
      name = gen?.name || name;
      const t = titleFor(k, 'ruler', { fem: gen?.fem }) || titleFor(k, 'minister', { fem: gen?.fem });
      title = t?.native || t?.english || title;
    }
  } catch { /* fallback */ }
  return {
    name,
    title,
    age: 41 + Math.floor(r() * 24),
    tenureDays: 0,
    trait: LEADER_TRAITS[Math.floor(r() * LEADER_TRAITS.length)],
    popularity: Math.round(48 + r() * 24),
    tookOfficeDay: day,
  };
}

export function ensureNationSim(g, k, day = 1) {
  const N = g?.n?.[k];
  if (!N || k === 'us') return null;
  if (!N.sim || typeof N.sim !== 'object') {
    const r = rng('nsim:' + k);
    const regime = REGIMES[k] || (r() > 0.5 ? 'federation' : 'maritime_republic');
    const factions = FACTIONS[regime] || FACTIONS.federation;
    N.sim = {
      economy: {
        gdpIndex: r1(85 + (N.e || 50) * 0.65),
        inflation: r1(1.8 + r() * 3.4),
        unemployment: r1(3.5 + r() * 5.0),
        tradeBalance: r1((r() - 0.45) * 14),
        debtRatio: r1(32 + r() * 38),
        cycle: CYCLES[Math.floor(r() * CYCLES.length)],
        fiscalPolicy: N.lean === 'arms' ? 'defense_heavy' : N.lean === 'trade' ? 'export_led' : 'balanced',
      },
      politics: {
        regime,
        stability: Math.round(clamp(55 + ((N.i || 50) - 50) * 0.6 + (r() - 0.5) * 14, 20, 95)),
        legitimacy: Math.round(clamp(60 + ((N.i || 50) - 50) * 0.5, 25, 95)),
        rulingFaction: factions[0],
        oppositionStrength: Math.round(25 + r() * 25),
        nextElectionDay: day + 90 + Math.floor(r() * 150),
      },
      leader: makeLeader(k, Math.max(1, day - Math.floor(r() * 120)), 0),
      leadershipHistory: [],
      lastSimDay: day,
    };
  }
  return N.sim;
}

export function tickWorldSimulation(G, g, day, silent = false) {
  if (!g?.n) return;
  const wars = g.war || [];
  const pacts = g.pact || [];

  for (const [k, N] of Object.entries(g.n)) {
    if (k === 'us' || !N || N.dead) continue;
    const sim = ensureNationSim(g, k, day);
    if (!sim || sim.lastSimDay === day) continue;
    sim.lastSimDay = day;

    const r = rng(`wsim:${k}:${day}:${geoSalt(G, g)}`);
    const inWar = wars.some((w) => w.a === k || w.b === k);
    const tradePacts = pacts.filter((p) => p.t === 'trade' && (p.a === k || p.b === k)).length;
    const sanctioned = pacts.some((p) => p.t === 'sanction' && (p.a === k || p.b === k));

    // Macro economy evolution (O(1) per nation)
    const E = sim.economy;
    const cycleDelta = E.cycle === 'boom' ? 0.14 : E.cycle === 'expansion' ? 0.08 : E.cycle === 'recovery' ? 0.06 : E.cycle === 'slowdown' ? -0.05 : -0.14;
    const shock = (inWar ? -0.18 : 0) + (sanctioned ? -0.12 : 0) + tradePacts * 0.03 + (r() - 0.5) * 0.12;
    E.gdpIndex = r1(clamp(E.gdpIndex + cycleDelta + shock, 40, 260));
    E.inflation = r1(clamp(E.inflation + (inWar ? 0.12 : -0.02) + (E.cycle === 'boom' ? 0.06 : -0.03) + (r() - 0.5) * 0.16, 0.4, 24));
    E.unemployment = r1(clamp(E.unemployment + (E.cycle === 'recession' ? 0.12 : -0.05) + (sanctioned ? 0.08 : 0) + (r() - 0.5) * 0.15, 1.8, 22));
    E.tradeBalance = r1(clamp(E.tradeBalance + tradePacts * 0.15 - (sanctioned ? 0.4 : 0) - (inWar ? 0.35 : 0) + (r() - 0.5) * 0.5, -30, 30));
    E.debtRatio = r1(clamp(E.debtRatio + (inWar ? 0.25 : -0.03) + (E.cycle === 'recession' ? 0.12 : -0.04), 12, 160));
    if (day % 30 === 0 && r() < 0.35) {
      const idx = CYCLES.indexOf(E.cycle);
      E.cycle = CYCLES[(idx + 1) % CYCLES.length];
    }

    // Politics & Leadership evolution
    const P = sim.politics;
    const L = sim.leader;
    L.tenureDays = (L.tenureDays || 0) + 1;
    if (L.tenureDays % 365 === 0) L.age = (L.age || 50) + 1;
    const econPain = (E.inflation > 8 ? 0.3 : 0) + (E.unemployment > 10 ? 0.3 : 0) + (inWar ? 0.25 : 0);
    P.stability = Math.round(clamp(P.stability - econPain + (E.cycle === 'expansion' || E.cycle === 'boom' ? 0.2 : 0) + (r() - 0.5) * 1.4, 15, 98));
    P.oppositionStrength = Math.round(clamp(100 - P.stability + (r() - 0.5) * 4, 10, 90));
    L.popularity = Math.round(clamp(L.popularity + (P.stability - 55) * 0.04 - econPain + (r() - 0.5) * 2, 12, 92));

    // Deterministic Election or Leadership Succession
    const electionDue = day >= P.nextElectionDay;
    const successionCrisis = P.stability < 24 && r() < 0.12;
    const oldAgeTransition = L.age >= 76 && r() < 0.03;
    if (electionDue || successionCrisis || oldAgeTransition) {
      const factions = FACTIONS[P.regime] || FACTIONS.federation;
      const incumbentWins = electionDue && !successionCrisis && L.popularity >= 48 && r() < 0.58;
      if (incumbentWins) {
        P.nextElectionDay = day + 180;
        L.popularity = clamp(L.popularity + 6, 20, 92);
      } else {
        sim.leadershipHistory.unshift({
          name: L.name,
          title: L.title,
          trait: L.trait,
          fromDay: L.tookOfficeDay,
          toDay: day,
          exit: successionCrisis ? 'coalition_collapse' : oldAgeTransition ? 'retirement' : 'election',
        });
        if (sim.leadershipHistory.length > MAX_LEADERS) sim.leadershipHistory.length = MAX_LEADERS;
        const newLeader = makeLeader(k, day, sim.leadershipHistory.length);
        sim.leader = newLeader;
        P.rulingFaction = factions[(factions.indexOf(P.rulingFaction) + 1) % factions.length];
        P.nextElectionDay = day + 180;
        P.stability = clamp(P.stability + (successionCrisis ? 10 : 6), 25, 90);
        // Subtle bilateral relation shift with Republic based on new leader trait
        if (g.rel) {
          const shift = newLeader.trait === 'diplomatic' || newLeader.trait === 'mercantile' ? 4 : newLeader.trait === 'hawkish' || newLeader.trait === 'expansionist' ? -4 : 0;
          if (shift) g.rel[pk('us', k)] = r2(clamp((g.rel[pk('us', k)] ?? 0) + shift, -100, 100));
        }
        if (!silent && G?.career?.wire) {
          const nName = N.name || NATIONS[k]?.name || k;
          try { G.career.wire(`${newLeader.title} ${newLeader.name} takes office in ${nName} (${P.rulingFaction}, ${newLeader.trait}).`, 'The Wire'); } catch { /* ignore */ }
        }
      }
    }
  }
  try { tickAutonomousDiplomacy(G, g, day, silent); } catch (e) { /* safe */ }
  try { tickPoliticalDynasties(G); } catch (e) { /* safe */ }
}

export function worldSimulationSnapshot(G) {
  const g = G?.career?.s?.geo;
  if (!g) return null;
  const day = G.career?.s?.day || 1;
  const nations = {};
  for (const [k, N] of Object.entries(g.n || {})) {
    if (k === 'us' || !N || N.dead) continue;
    nations[k] = ensureNationSim(g, k, day);
  }
  return {
    day,
    nations,
    disputes: ensureBorderDisputes(g),
    treaties: ensureTreatyRegistry(g, day),
  };
}

// ---- Vienna Convention on the Law of Treaties: Ratification, Reservations, Withdrawal (Art. 14, 19-21, 56, 60) ----
export function ratifyTreaty(G, treatyId, party = 'us') {
  const g = G?.career?.s?.geo;
  if (!g) return { ok: false, line: 'No geopolitical state.' };
  const day = G.career?.s?.day || 1;
  const tr = ensureTreatyRegistry(g, day).find((x) => x.id === treatyId);
  if (!tr) return { ok: false, line: 'Treaty not found.' };
  tr.ratifiedBy ||= [];
  if (!tr.ratifiedBy.includes(party)) tr.ratifiedBy.push(party);
  if (tr.ratifiedBy.includes(tr.a) && tr.ratifiedBy.includes(tr.b)) {
    tr.status = 'active';
    tr.ratifiedDay = day;
  }
  return { ok: true, treaty: tr, line: tr.status === 'active' ? `Treaty ${tr.id} ratified and entered into force.` : `${party} deposited instrument of ratification for ${tr.id}.` };
}

export function addTreatyReservation(G, treatyId, party, clause, text) {
  const g = G?.career?.s?.geo;
  if (!g) return { ok: false, line: 'No geopolitical state.' };
  const day = G.career?.s?.day || 1;
  const tr = ensureTreatyRegistry(g, day).find((x) => x.id === treatyId);
  if (!tr || tr.status === 'expired' || tr.status === 'breached') return { ok: false, line: 'Treaty not open to reservations.' };
  tr.reservations ||= [];
  const res = { day, party: party || 'us', clause: String(clause || tr.clauses[0] || 'general'), text: String(text || 'Applied subject to domestic constitutional ratification.').slice(0, 200) };
  tr.reservations.unshift(res);
  if (tr.reservations.length > 6) tr.reservations.length = 6;
  return { ok: true, reservation: res, treaty: tr };
}

export function withdrawFromTreaty(G, treatyId, party = 'us', reason = 'sovereign policy change', noticeDays = 30) {
  const g = G?.career?.s?.geo;
  if (!g) return { ok: false, line: 'No geopolitical state.' };
  const day = G.career?.s?.day || 1;
  const tr = ensureTreatyRegistry(g, day).find((x) => x.id === treatyId);
  if (!tr || tr.status === 'expired' || tr.status === 'withdrawn') return { ok: false, line: 'Treaty not active.' };
  tr.withdrawalNotice = { party, givenDay: day, effectiveDay: day + noticeDays, reason: String(reason).slice(0, 180) };
  tr.status = noticeDays <= 0 ? 'withdrawn' : 'denunciation_pending';
  return { ok: true, treaty: tr, line: `Formal notice of withdrawal deposited by ${party}; takes effect on Day ${day + noticeDays}.` };
}

// ---- International Territorial Law: Uti Possidetis Juris & Diplomatic Recognition ----
export function applyUtiPossidetis(G, disputeId) {
  const g = G?.career?.s?.geo;
  const d = ensureBorderDisputes(g).find((x) => x.id === disputeId);
  if (!d || d.stage === 'resolved') return { ok: false, line: 'Dispute not active.' };
  const day = G.career?.s?.day || 1;
  const prov = g.territories?.[d.provinceId];
  if (!prov) return { ok: false, line: 'Province not found.' };
  ensureProvinceDepth(prov, day);
  d.stage = 'resolved';
  d.heat = 6;
  d.lastDay = day;
  d.doctrine = 'uti_possidetis_juris';
  d.resolution = `Existing frontier of ${d.provinceName} affirmed under uti possidetis juris in favour of ${prov.owner}.`;
  d.incidents.unshift({ day, kind: 'uti_possidetis', note: d.resolution });
  prov.unStatus = 'recognised';
  return { ok: true, owner: prov.owner, dispute: d, line: d.resolution };
}

export function recognizeSovereignty(G, provinceId, recognizingNation = 'us') {
  const g = G?.career?.s?.geo;
  const prov = g?.territories?.[provinceId];
  if (!prov) return { ok: false, line: 'Province not found.' };
  const day = G.career?.s?.day || 1;
  ensureProvinceDepth(prov, day);
  if (!prov.recognitions.includes(recognizingNation)) prov.recognitions.push(recognizingNation);
  const totalLive = Object.values(g.n || {}).filter((n) => n && !n.dead).length || 7;
  const ratio = prov.recognitions.length / Math.max(1, totalLive);
  prov.recognitionStatus = ratio >= 0.5 ? 'widely_recognized' : prov.recognitions.length >= 2 ? 'partial' : 'unrecognized';
  return { ok: true, provinceId, owner: prov.owner, recognitions: prov.recognitions.length, status: prov.recognitionStatus };
}

// ---- Autonomous Foreign Governments Daily Agency (Treaties, Disputes, Recognition, Reactions) ----
function logWorldAuto(G, g, actor, action, why, day) {
  const rec = { day, arena: 'world', actor: String(actor).slice(0, 80), action: String(action).slice(0, 160), why: String(why).slice(0, 180) };
  g.autonomousLog ||= [];
  g.autonomousLog.unshift(rec);
  if (g.autonomousLog.length > 48) g.autonomousLog.length = 48;
  const s = G?.career?.s;
  if (s) {
    s.autonomousLog ||= [];
    s.autonomousLog.unshift(rec);
    if (s.autonomousLog.length > 80) s.autonomousLog.length = 80;
  }
  return rec;
}

export function tickAutonomousDiplomacy(G, g, day, silent = false) {
  if (!g?.n) return [];
  if (g.lastAutoDipDay === day) return [];
  g.lastAutoDipDay = day;
  const r = rng('fauto:' + day + ':' + geoSalt(G, g));
  const foreignKeys = Object.keys(g.n).filter((k) => k !== 'us' && g.n[k] && !g.n[k].dead);
  if (foreignKeys.length < 2) return [];
  const events = [];

  // 1. Complete pending treaty withdrawals whose notice period has elapsed (Vienna Convention Art. 56)
  for (const tr of ensureTreatyRegistry(g, day)) {
    if (tr.status === 'denunciation_pending' && tr.withdrawalNotice && day >= tr.withdrawalNotice.effectiveDay) {
      tr.status = 'withdrawn';
      events.push(logWorldAuto(G, g, tr.withdrawalNotice.party, `Completed withdrawal from treaty ${tr.id}`, `Notice period expired (${tr.withdrawalNotice.reason}).`, day));
    }
    // Foreign nations autonomously ratify signed treaties or renew expiring ones
    if (tr.status === 'signed' && tr.a !== 'us' && tr.b !== 'us' && r() < 0.45) {
      ratifyTreaty(G, tr.id, tr.b);
      events.push(logWorldAuto(G, g, tr.b, `Ratified bilateral compact ${tr.id} with ${tr.a}`, 'Domestic council approved entry into force under treaty law.', day));
    } else if (tr.status === 'expiring' && tr.a !== 'us' && tr.b !== 'us' && r() < 0.5) {
      const pairRel = g.rel?.[pk(tr.a, tr.b)] ?? 0;
      if (pairRel >= -10) {
        renewTreaty(G, tr.id, 180);
        events.push(logWorldAuto(G, g, `${tr.a} & ${tr.b}`, `Renewed expiring ${tr.kind} treaty ${tr.id}`, `Positive standing (${Math.round(pairRel)}) favored continuity.`, day));
      } else {
        withdrawFromTreaty(G, tr.id, tr.a, 'deteriorating bilateral standing', 15);
        events.push(logWorldAuto(G, g, tr.a, `Filed withdrawal notice on ${tr.id} with ${tr.b}`, `Cool relations (${Math.round(pairRel)}) made renewal untenable.`, day));
      }
    }
  }

  // 2. Foreign governments autonomously pursue new treaties, reservations, or diplomatic recognition based on leader trait & economic cycle
  const kA = foreignKeys[Math.floor(r() * foreignKeys.length)];
  const kB = foreignKeys[(foreignKeys.indexOf(kA) + 1 + Math.floor(r() * (foreignKeys.length - 1))) % foreignKeys.length];
  const simA = ensureNationSim(g, kA, day);
  const relAB = g.rel?.[pk(kA, kB)] ?? 0;
  if (simA && kA !== kB && r() < 0.28) {
    const trait = simA.leader?.trait || 'cautious';
    const cycle = simA.economy?.cycle || 'expansion';
    if ((trait === 'mercantile' || trait === 'diplomatic' || cycle === 'recession') && relAB > -15) {
      const tr = registerTreaty(G, { a: kA, b: kB, kind: 'trade', days: 120, day, requireRatification: true });
      if (tr) {
        if (r() < 0.35) addTreatyReservation(G, tr.id, kA, tr.clauses[0], 'Subject to domestic port-customs review.');
        events.push(logWorldAuto(G, g, `${simA.leader.title} ${simA.leader.name} (${kA})`, `Signed trade compact ${tr.id} with ${kB}`, `Driven by ${trait} leadership during an economic ${cycle}.`, day));
      }
    } else if ((trait === 'hawkish' || trait === 'expansionist') && relAB < 10) {
      // Autonomous recognition of a disputed/border province held by an ally, or uti possidetis resolution
      const activeDisp = ensureBorderDisputes(g).find((d) => d.stage !== 'resolved' && (d.claimant === kA || d.holder === kA));
      if (activeDisp && activeDisp.stage === 'negotiation' && r() < 0.4) {
        applyUtiPossidetis(G, activeDisp.id);
        events.push(logWorldAuto(G, g, kA, `Affirmed frontier of ${activeDisp.provinceName} under uti possidetis juris`, 'Both ministries froze existing boundaries to avoid costly escalation.', day));
      }
    }
  }

  // 3. Autonomous diplomatic recognition of sovereign provinces by friendly powers
  if (g.territories && r() < 0.22) {
    const provs = Object.values(g.territories).filter((p) => p.owner !== kA && (g.rel?.[pk(kA, p.owner)] ?? 0) > 15 && !(p.recognitions || []).includes(kA));
    if (provs.length) {
      const p = provs[Math.floor(r() * provs.length)];
      recognizeSovereignty(G, p.id, kA);
      events.push(logWorldAuto(G, g, kA, `Extended formal diplomatic recognition of ${p.owner}'s sovereignty over ${p.name}`, `Warm bilateral ties (${Math.round(g.rel?.[pk(kA, p.owner)] ?? 0)}) aligned diplomatic posture.`, day));
    }
  }
  return events;
}
