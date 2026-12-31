// Read-only Political Salience API for citizen dialogue.
// Exposes politicalSalience(G, citizenId) -> { topics: [{ id, label, weight, day, why }] }.
// Strictly read-only (no save mutations), zero randomness, cached per day, O(small) per citizen.
import { clamp } from '../util.js';

const SECTOR_KEYWORDS = Object.freeze([
  { sector: 'maritime',  re: /harbo|dock|ship|sail|maritime|navy|port|fish|sea|wharf/i,     domains: /transport|commerce|trade|maritime|sea|navy/i },
  { sector: 'agrarian',  re: /farm|grain|land|mill|baker|rural|frontier|timber|ranch/i,     domains: /land|grain|bread|relief|farm|rural|interior/i },
  { sector: 'commerce',  re: /merchant|shop|bank|clerk|trade|broker|tailor|inn|market/i,    domains: /commerce|trade|treasury|tariff|tax|budget|bank/i },
  { sector: 'defense',   re: /soldier|officer|cadet|midship|guard|marine|aviator|veteran|army/i, domains: /defense|war|arms|navy|army|military|security/i },
  { sector: 'civic',     re: /judge|lawyer|counsel|teacher|professor|scholar|priest|doctor|mayor|rep|senat/i, domains: /justice|court|school|educat|charter|relief|health/i },
  { sector: 'labor',     re: /worker|mason|smith|rail|coal|factory|porter|driver|builder/i, domains: /relief|labor|wage|rail|transport|works|bread/i },
]);

// Per-day in-memory cache (never stored in save)
let _cacheDay = -1;
let _cacheStateRef = null;
const _dayCache = new Map();
const MAX_CACHE_ENTRIES = 512;

function resolveCitizen(G, citizenId) {
  if (!G || citizenId == null) return null;
  if (typeof citizenId === 'object') return citizenId;
  const fromCareer = G.career?.person?.(citizenId);
  if (fromCareer) return fromCareer;
  const people = G.seed?.people || [];
  for (let i = 0; i < people.length; i++) {
    const p = people[i];
    if (p && (p.id === citizenId || String(p.id) === String(citizenId) || p.name === citizenId)) return p;
  }
  const cast = G.cast?.list || [];
  for (let i = 0; i < cast.length; i++) {
    const n = cast[i];
    if (n && (n.id === citizenId || String(n.id) === String(citizenId) || n.name === citizenId)) return n;
  }
  return null;
}

function citizenSectors(c) {
  if (!c) return [];
  const blob = [c.job, c.occupation, c.sector, c.role, c.calling, c.kind, c.title, c.bio].filter(Boolean).join(' ');
  const out = [];
  for (const s of SECTOR_KEYWORDS) if (s.re.test(blob)) out.push(s);
  return out;
}

function recencyDecay(day, evDay, halfLife = 12) {
  const age = Math.max(0, day - (evDay || day));
  return clamp(1 / (1 + age / halfLife), 0.15, 1);
}

function pushTopic(map, topic) {
  const w = Math.round(clamp(topic.weight, 0, 1) * 100) / 100;
  if (w <= 0.05) return;
  const prev = map.get(topic.id);
  if (!prev || w > prev.weight) {
    map.set(topic.id, { id: topic.id, label: topic.label, weight: w, day: topic.day, why: topic.why });
  }
}

/**
 * Compute politically salient topics for a specific citizen on the current day.
 * @param {object} G - The game global (window.__onu).
 * @param {string|number|object} citizenId - Citizen id, name, or citizen object.
 * @returns {{ topics: Array<{ id: string, label: string, weight: number, day: number, why: string }> }}
 */
export function politicalSalience(G, citizenId) {
  const s = G?.career?.s;
  if (!s) return { topics: [] };
  const day = s.day || 1;
  const key = typeof citizenId === 'object' ? String(citizenId?.id ?? citizenId?.name ?? 'anon') : String(citizenId ?? 'anon');

  if (_cacheDay !== day || _cacheStateRef !== s) {
    _cacheDay = day;
    _cacheStateRef = s;
    _dayCache.clear();
  }
  const hit = _dayCache.get(key);
  if (hit) return hit;

  const citizen = resolveCitizen(G, citizenId);
  const sectors = citizenSectors(citizen);
  const cState = String(citizen?.state || citizen?.province || citizen?.town || '').toLowerCase();
  const cRealm = String(citizen?.realm || citizen?.foreignNation || 'us').toLowerCase();
  const topics = new Map();

  // ---- 1. Active War / Draft / Conflict (high personal & global salience) ----
  const geo = s.geo;
  const wars = Array.isArray(geo?.war) ? geo.war : [];
  for (const w of wars) {
    if (!w) continue;
    const involvesUs = w.a === 'us' || w.b === 'us';
    const involvesHome = w.a === cRealm || w.b === cRealm;
    if (involvesUs || involvesHome) {
      const military = sectors.some((x) => x.sector === 'defense');
      pushTopic(topics, {
        id: `war:${w.a}:${w.b}`,
        label: `Active conflict between ${w.a} and ${w.b}`,
        weight: clamp((involvesUs ? 0.82 : 0.68) + (military ? 0.14 : 0), 0, 1),
        day: w.from || day,
        why: military ? 'Military service and mobilization directly touch their billet.' : 'Active hostilities affect prices, security, and national conscription risk.',
      });
    }
  }
  if (s.conflict && s.conflict.k) {
    pushTopic(topics, {
      id: `conflict:${s.conflict.k}`,
      label: `Frontier conflict with ${s.conflict.k}`,
      weight: 0.85,
      day,
      why: 'Ongoing Republic military operations carry direct home-front consequences.',
    });
  }

  // ---- 2. Border Disputes & Province Cession / Unrest touching citizen's region ----
  const disputes = Array.isArray(geo?.disputes) ? geo.disputes : [];
  for (const d of disputes) {
    if (!d || d.stage === 'resolved') continue;
    const localMatch = cState && (String(d.provinceName || '').toLowerCase().includes(cState) || cState.includes(String(d.provinceName || '').toLowerCase()));
    const homeRealm = d.claimant === cRealm || d.holder === cRealm;
    if (localMatch || (homeRealm && d.heat >= 45) || d.heat >= 72) {
      pushTopic(topics, {
        id: `dispute:${d.id}`,
        label: `Border dispute over ${d.provinceName} (${d.stage})`,
        weight: clamp((localMatch ? 0.78 : homeRealm ? 0.52 : 0.38) * (0.65 + (d.heat || 30) / 250), 0, 1),
        day: d.lastDay || d.startedDay || day,
        why: localMatch ? `Directly affects their home region of ${d.provinceName}.` : 'Escalating frontier tension threatens regional trade and security.',
      });
    }
  }

  // Recent territorial cessions (global big-news floor + local boost)
  const landLog = Array.isArray(geo?.landLog) ? geo.landLog : [];
  for (const e of landLog.slice(0, 6)) {
    if (!e || day - (e.day || 0) > 25) continue;
    const local = cState && String(e.name || '').toLowerCase().includes(cState);
    const involvesHome = e.from === cRealm || e.to === cRealm;
    if (local || involvesHome) {
      pushTopic(topics, {
        id: `cession:${e.id}:${e.day}`,
        label: `Transfer of ${e.name} from ${e.from} to ${e.to}`,
        weight: clamp((local ? 0.88 : 0.58) * recencyDecay(day, e.day, 15), 0, 1),
        day: e.day || day,
        why: local ? 'Sovereignty over their own province changed hands.' : 'Major territorial change reshapes national borders and refugee flows.',
      });
    }
  }

  // ---- 3. Legislative Bills, Statutes & Veto Overrides touching citizen's sector or state ----
  const billsToCheck = [];
  if (s.bill) billsToCheck.push({ b: s.bill, day, kind: 'active_bill' });
  for (const st of (s.statute || []).slice(0, 8)) {
    if (st && day - (st.day || 0) <= 20) billsToCheck.push({ b: st.text || st, day: st.day || day, kind: st.fate || 'statute' });
  }
  for (const rc of (s.leg?.rollCalls || []).slice(0, 6)) {
    if (rc && day - (rc.day || 0) <= 14) billsToCheck.push({ b: rc, day: rc.day || day, kind: rc.passed ? 'passed_bill' : 'failed_bill' });
  }

  for (const item of billsToCheck) {
    const b = item.b;
    if (!b || !b.title) continue;
    const textBlob = `${b.title} ${b.domain || ''} ${(b.clauses || []).join(' ')}`;
    const matchedSector = sectors.find((sec) => sec.domains.test(textBlob));
    const homeStateHit = cState && ((b.state && String(b.state).toLowerCase() === cState) || textBlob.toLowerCase().includes(cState));
    const isMajorOverride = item.kind === 'overridden';
    if (matchedSector || homeStateHit || isMajorOverride) {
      const base = isMajorOverride ? 0.62 : homeStateHit ? 0.64 : 0.56;
      pushTopic(topics, {
        id: `bill:${b.id ?? b.title}`,
        label: `${b.title}${item.kind === 'overridden' ? ' (veto overridden)' : item.kind === 'passed_bill' ? ' (passed)' : ''}`,
        weight: clamp(base * recencyDecay(day, item.day, 10), 0, 1),
        day: item.day,
        why: isMajorOverride
          ? 'A rare two-thirds congressional veto override made national headlines.'
          : homeStateHit
            ? `Directly names or affects their home state (${citizen.state || citizen.town}).`
            : `Directly touches their ${matchedSector.sector} livelihood (${b.domain || 'legislation'}).`,
      });
    }
  }

  // ---- 4. UN Resolutions, Sanctions & Security Council Vetoes ----
  const un = s.un;
  if (un) {
    for (const sc of (un.sanctions || [])) {
      if (!sc || sc.until < day) continue;
      const hitsTrade = sectors.some((x) => x.sector === 'commerce' || x.sector === 'maritime');
      if (sc.target === 'us' || sc.target === cRealm || hitsTrade) {
        pushTopic(topics, {
          id: `un:sanction:${sc.target}`,
          label: `UN sanctions affecting ${sc.target}`,
          weight: clamp(sc.target === 'us' || sc.target === cRealm ? 0.72 : 0.44, 0, 1),
          day: sc.day || day,
          why: hitsTrade ? 'Commercial sanctions restrict shipping lanes and merchant prices.' : 'UN sanctions directly target their nation.',
        });
      }
    }
    // Global big-news floor: recent Security Council veto (within 10 days)
    const recentVeto = (un.vetoLedger || [])[0];
    if (recentVeto && day - (recentVeto.day || 0) <= 10) {
      pushTopic(topics, {
        id: `un:veto:${recentVeto.code}`,
        label: `Security Council veto on ${recentVeto.code} (${recentVeto.title})`,
        weight: clamp(0.42 * recencyDecay(day, recentVeto.day, 7), 0, 1),
        day: recentVeto.day || day,
        why: `Major diplomatic news: ${recentVeto.vetoByName || recentVeto.vetoBy} blocked the Council resolution.`,
      });
    }
    // UN territorial rulings affecting citizen's realm/province
    for (const r of (un.territorialRulings || []).slice(0, 5)) {
      if (!r || day - (r.day || 0) > 20) continue;
      const local = cState && String(r.province || '').toLowerCase().includes(cState);
      if (local || r.owner === cRealm || r.a === cRealm || r.b === cRealm) {
        pushTopic(topics, {
          id: `un:ruling:${r.id || r.code || r.day}`,
          label: `UN territorial ruling on ${r.province || r.zone || 'the frontier'}`,
          weight: clamp((local ? 0.76 : 0.48) * recencyDecay(day, r.day, 14), 0, 1),
          day: r.day || day,
          why: local ? 'UN mandate directly governs their home province.' : 'Binding UN ruling affects national frontiers.',
        });
      }
    }
  }

  // ---- 5. Treaty Breaches (big news for trade/diplomacy) ----
  const treaties = Array.isArray(geo?.treatyRegistry) ? geo.treatyRegistry : [];
  for (const tr of treaties) {
    if (!tr || tr.status !== 'breached') continue;
    const lastB = tr.breaches?.[0];
    if (!lastB || day - (lastB.day || 0) > 14) continue;
    if (tr.a === 'us' || tr.b === 'us' || tr.a === cRealm || tr.b === cRealm) {
      pushTopic(topics, {
        id: `treaty:breach:${tr.id}`,
        label: `Material breach of ${tr.kind} treaty (${tr.a}–${tr.b})`,
        weight: clamp(0.54 * recencyDecay(day, lastB.day, 10), 0, 1),
        day: lastB.day || day,
        why: 'Treaty breakdown rattles commerce and diplomatic trust.',
      });
    }
  }

  const sorted = [...topics.values()].sort((a, b) => b.weight - a.weight || b.day - a.day).slice(0, 8);
  const result = { topics: sorted };
  if (_dayCache.size >= MAX_CACHE_ENTRIES) _dayCache.clear();
  _dayCache.set(key, result);
  return result;
}
