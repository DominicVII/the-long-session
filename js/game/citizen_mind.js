import { faceProfileOf } from '../actors/face52.js';
// Evidence-Based Citizen Mind, Welfare, Cosmology & Setting-Aware Dialogue Engine.
// Layered cleanly alongside js/game/jupiter_sentience.js and js/actors/npc.js.
//
// Scientific & engineering models implemented:
//   1. Big Five / OCEAN Personality (Costa & McCrae, 1992; Goldberg, 1993)
//   2. OCC Cognitive Appraisal Theory of Emotion (Ortony, Clore & Collins, 1988)
//   3. PAD Valence-Arousal-Dominance Mood Integration (Mehrabian & Russell, 1974)
//   4. Maslow / Self-Determination Theory Persistent Needs & Stakes (Deci & Ryan, 2000)
//   5. Utility AI Autonomous Daily Planning with Hysteresis & Time-Slicing (Mark, 2009)
//
// Cross-lane read-only adapters (guarded dynamic imports with deterministic fallback):
//   - Venus economy lane: econSignals(G, citizenId) from ./econ_signals.js
//   - JUPITER cosmology lane: cosmologyFor(G, citizenId) from ../engine/cosmology.js
//   - MARS military/academy lane: registerSettingTopicPool(setting, topics) hook
//
// Zero Math.random() in simulation state. Backward-compatible with Day 626 saves.

const VERSION = 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const clamp01 = (v) => clamp(v, 0, 1);

// ------------------------------------------------------------------ Deterministic Seeded RNG
export function hashStr(s, salt = 0) {
  let h = (2166136261 ^ (salt | 0)) >>> 0;
  s = String(s ?? '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export function seededRng(seed, salt = 0) {
  let a = (typeof seed === 'string' ? hashStr(seed, salt) : ((seed | 0) ^ salt)) >>> 0 || 1;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];

// ------------------------------------------------------------------ Guarded Cross-Lane Adapters
let _econMod = undefined; // undefined = not attempted, null = absent, fn = loaded
let _cosmoMod = undefined;
let _salienceMod = undefined;

export async function preloadAdapters() {
  if (_econMod === undefined) {
    try {
      const m = await import('./econ_signals.js');
      _econMod = typeof m.econSignals === 'function' ? m.econSignals : null;
    } catch { _econMod = null; }
  }
  if (_cosmoMod === undefined) {
    try {
      const m = await import('../engine/cosmology.js');
      _cosmoMod = typeof m.cosmologyFor === 'function' ? m.cosmologyFor : null;
    } catch { _cosmoMod = null; }
  }
  if (_salienceMod === undefined) {
    try {
      const m = await import('./salience.js');
      _salienceMod = typeof m.politicalSalience === 'function' ? m.politicalSalience : null;
    } catch { _salienceMod = null; }
  }
}

// Allow tests or merged lanes to inject adapters directly
export function setEconAdapter(fn) { _econMod = typeof fn === 'function' ? fn : null; }
export function setCosmologyAdapter(fn) { _cosmoMod = typeof fn === 'function' ? fn : null; }
export function setSalienceAdapter(fn) { _salienceMod = typeof fn === 'function' ? fn : null; }

// Grande exact contract: politicalSalience(G, citizenId) -> { topics: [{ id, label, weight, day, why }] }
export function readPoliticalSalienceDetail(G, citizenId, m) {
  if (typeof _salienceMod === 'function') {
    try {
      const res = _salienceMod(G, citizenId);
      if (typeof res === 'number') return { score: clamp01(res), topTopic: null, topics: [] };
      if (res && Array.isArray(res.topics)) {
        const sorted = res.topics.filter((t) => t && typeof t.weight === 'number').sort((a, b) => b.weight - a.weight);
        const top = sorted[0] || null;
        return { score: clamp01(top ? top.weight : 0), topTopic: top, topics: sorted };
      }
      if (res && typeof res.salience === 'number') return { score: clamp01(res.salience), topTopic: null, topics: [] };
      if (res && typeof res.score === 'number') return { score: clamp01(res.score), topTopic: null, topics: [] };
    } catch { /* fallback */ }
  }
  const personalHit = (m?.econ?.rentBurden ?? 0) > 0.55 || m?.econ?.recentEvents?.some((e) => /layoff|laid off|rent/i.test(e.type));
  return { score: clamp01((personalHit ? 0.35 : 0.05) + (m?.politicsInterest ?? 0.1) * 0.45), topTopic: null, topics: [] };
}

export function readPoliticalSalience(G, citizenId, m) {
  return readPoliticalSalienceDetail(G, citizenId, m).score;
}

const DEFAULT_TRADES = [
  ['baker', 'Esopus Hearth Bakery', 42, 16],
  ['dockworker', 'Hudson Wharf Co.', 38, 15],
  ['clerk', 'Municipal Records Office', 48, 18],
  ['millhand', 'Rondout Textile Mill', 35, 14],
  ['carpenter', 'Valley Joinery Works', 50, 18],
  ['shopkeeper', 'Market Street Dry Goods', 54, 20],
  ['teacher', 'Esopus Free Academy', 52, 19],
  ['nurse', 'St. Jude Infirmary', 56, 20],
  ['mechanic', 'River Road Garage', 46, 17],
  ['printer', 'The Clarion Press', 49, 18],
  ['student', 'Esopus University', 18, 12],
  ['legislator', 'Capitol Assembly', 95, 28],
];

// Venus exact contract: econSignals(G, citizenId) ->
// { job, employerId, employerName, wage, rent, savings, rentBurden (0-1), employerHealth (0-1), recentEvents: [{type, day, cause}] }
export function readEconSignals(G, citizenId, person = null) {
  if (typeof _econMod === 'function') {
    try {
      const res = _econMod(G, citizenId);
      if (res && typeof res === 'object') return res;
    } catch { /* fall through */ }
  }
  const r = seededRng('econ:' + String(citizenId), 17);
  const roleStr = String(person?.role || person?.trade || '').toLowerCase();
  let row = DEFAULT_TRADES[Math.floor(r() * DEFAULT_TRADES.length)];
  if (/student|cadet|midship/.test(roleStr)) row = DEFAULT_TRADES[10];
  else if (/member|senator|speaker|cabinet|justice/.test(roleStr)) row = DEFAULT_TRADES[11];
  else if (/press|journal/.test(roleStr)) row = DEFAULT_TRADES[9];
  const [job, employerName, baseWage, baseRent] = row;
  const priceMul = G?.career?.s?.economy?.priceIndex ?? G?.career?.s?.econ?.cpi ?? 1.0;
  const wage = Math.round(baseWage * (0.85 + r() * 0.35));
  const rent = Math.round(baseRent * priceMul * (0.82 + r() * 0.42));
  const savings = Math.round(wage * (1.2 + r() * 14));
  const rentBurden = clamp01(rent / Math.max(1, wage));
  const employerHealth = clamp01(0.45 + r() * 0.5);
  return {
    job: person?.trade || job,
    employerId: 'emp:' + hashStr(employerName).toString(36),
    employerName,
    wage,
    rent,
    savings,
    rentBurden: +rentBurden.toFixed(3),
    employerHealth: +employerHealth.toFixed(3),
    recentEvents: [],
  };
}

const DEFAULT_WORLD_FACTS = {
  land: 'the Republic of Nieuw Oranje and the Esopus Valley',
  continent: 'the Eastern Reach along the Hudson',
  sky: 'the sun, clouds, and stars turning over the river',
  nations: 'the Republic and its fifteen treaty neighbors',
};

// JUPITER exact contract: cosmologyFor(G, citizenId) from js/engine/cosmology.js
// Returns { stance: 'mainstream' | 'believer' | 'doubter', facts, notices }
// Fringe ('believer' / 'doubter' who suspect the world is constructed/watched/reloaded) is ~1-3%, driven by openness & distrust.
export function readCosmology(G, citizenId, ocean = null) {
  if (typeof _cosmoMod === 'function') {
    try {
      const res = _cosmoMod(G, citizenId);
      if (res && typeof res === 'object') return res;
    } catch { /* fall through */ }
  }
  const r = seededRng('cosmo:' + String(citizenId), 91);
  const open = ocean ? ocean.O : r();
  const agree = ocean ? ocean.A : r();
  // ~2.2% fringe: high openness + lower agreeableness/trust increases odds cleanly
  const fringeScore = r() + (open - 0.5) * 0.08 - (agree - 0.5) * 0.05;
  let stance = 'mainstream';
  if (fringeScore > 0.985) stance = 'believer';
  else if (fringeScore > 0.972) stance = 'doubter';
  const notices = stance === 'mainstream' ? [] : [
    'twice this month the morning clock seemed to fold back to the same Tuesday',
    'that same figure keeps showing up at every big vote and street corner',
    'the brickwork on the new wing went up overnight without a single scaffold',
  ];
  return { stance, facts: DEFAULT_WORLD_FACTS, notices };
}

// ------------------------------------------------------------------ Setting-Aware & Role-Aware Topic System
// MARS's academy/naval/AF cadet pools can register cleanly via registerSettingTopicPool(setting, pool).
const SETTING_TOPICS = {
  classroom:  [['lecture', 28], ['homework', 22], ['exams', 18], ['professor', 12], ['campus', 10], ['dating', 5], ['sports', 4], ['politics', 1]],
  campus:     [['campus', 22], ['lecture', 18], ['sports', 16], ['dating', 14], ['homework', 12], ['work', 8], ['weather', 7], ['politics', 3]],
  barracks:   [['drills', 28], ['leave', 22], ['chow', 16], ['gear', 14], ['fitness', 12], ['family', 6], ['politics', 2]],
  academy:    [['drills', 24], ['exams', 20], ['leave', 16], ['fitness', 14], ['campus', 12], ['sports', 10], ['politics', 4]],
  diner:      [['family', 22], ['work', 20], ['prices', 18], ['food', 14], ['sports', 10], ['weather', 8], ['neighborhood', 5], ['politics', 3]],
  shop:       [['prices', 26], ['work', 20], ['neighborhood', 16], ['family', 14], ['weather', 12], ['food', 8], ['politics', 4]],
  street:     [['weather', 20], ['work', 18], ['neighborhood', 18], ['family', 14], ['prices', 12], ['sports', 10], ['errands', 5], ['politics', 3]],
  church:     [['faith', 34], ['community', 22], ['family', 20], ['health', 12], ['charity', 10], ['politics', 2]],
  capitol:    [['politics', 42], ['bills', 24], ['votes', 16], ['press', 8], ['economy', 6], ['work', 4]],
  committee:  [['bills', 38], ['politics', 32], ['votes', 16], ['economy', 10], ['press', 4]],
};

export function registerSettingTopicPool(setting, weightedTopics) {
  if (!setting || !Array.isArray(weightedTopics) || !weightedTopics.length) return false;
  SETTING_TOPICS[String(setting).toLowerCase()] = weightedTopics.map(([t, w]) => [String(t), Math.max(0, Number(w) || 0)]);
  return true;
}

export function getSettingTopicPools() { return SETTING_TOPICS; }

// Infer setting from room key, position, or NPC role
export function inferSetting(npc, roomKey = null) {
  const rk = String(roomKey || npc?.room || npc?.p?.room || '').toLowerCase();
  const role = String(npc?.role || npc?.p?.role || '').toLowerCase();
  if (/class|lecture|hall|seminar|study/.test(rk)) return 'classroom';
  if (/campus|quad|dorm|uni|college/.test(rk)) return 'campus';
  if (/barrack|fort|yard|hangar|mess|armory/.test(rk)) return 'barracks';
  if (/academy|cadet|midship/.test(rk) || /cadet|midship/.test(role)) return 'academy';
  if (/diner|cafe|tavern|bakery|restaurant/.test(rk)) return 'diner';
  if (/shop|store|market|grocer/.test(rk)) return 'shop';
  if (/church|chapel|cathedral|parish/.test(rk)) return 'church';
  if (/committee/.test(rk)) return 'committee';
  if (/floor|senate|rotunda|capitol|cloak|press|corridor|chamber|office/.test(rk)) return 'capitol';
  if (/student/.test(role)) return 'classroom';
  if (/soldier|sailor|pilot|marine/.test(role)) return 'barracks';
  if (/member|senator|speaker|cabinet|press/.test(role)) return 'capitol';
  return 'street';
}

// ------------------------------------------------------------------ CitizenMind State & Lifecycle
const _minds = new Map(); // id -> CitizenMind state

function citizenIdOf(x) {
  if (!x) return 'unknown';
  if (typeof x === 'string' || typeof x === 'number') return String(x);
  return String(x.id ?? x.p?.id ?? x.name ?? x.p?.name ?? 'unknown');
}

function buildBigFive(id, person = null) {
  const r = seededRng('ocean:' + id, 31);
  // Subtle realistic correlation with life role (never uniform)
  const role = String(person?.role || person?.trade || '').toLowerCase();
  const bias = {
    O: /artist|prof|student|press|writer/.test(role) ? 0.12 : 0,
    C: /clerk|judge|officer|cadet|bank|account/.test(role) ? 0.12 : 0,
    E: /member|senator|shop|host|merchant/.test(role) ? 0.10 : 0,
    A: /nurse|teacher|pastor|clergy/.test(role) ? 0.12 : 0,
    N: 0,
  };
  return {
    O: +clamp01(0.18 + r() * 0.68 + bias.O).toFixed(3), // Openness
    C: +clamp01(0.18 + r() * 0.68 + bias.C).toFixed(3), // Conscientiousness
    E: +clamp01(0.18 + r() * 0.68 + bias.E).toFixed(3), // Extraversion
    A: +clamp01(0.18 + r() * 0.68 + bias.A).toFixed(3), // Agreeableness
    N: +clamp01(0.15 + r() * 0.70 + bias.N).toFixed(3), // Neuroticism
  };
}

function inferRegister(id, person = null, ageNum = 38) {
  const role = String(person?.role || person?.trade || '').toLowerCase();
  const r = seededRng('reg:' + id, 53);
  if (ageNum < 24 || /student|cadet/.test(role)) return 'young';
  if (/prof|justice|senator|member|cabinet|dean|doctor/.test(role)) return 'formal';
  if (/dock|mill|carpenter|mechanic|labor|porter|driver/.test(role)) return 'working';
  if (ageNum > 60) return 'elder';
  return r() < 0.38 ? 'working' : r() < 0.78 ? 'everyday' : 'formal';
}

export function ensureCitizenMind(G, x, person = null) {
  const id = citizenIdOf(x);
  let m = _minds.get(id);
  if (m) return m;

  const p = person || x?.p || null;
  const r = seededRng('mind:' + id, 7);
  const name = String(p?.name || x?.name || 'Citizen ' + id);
  const rawAge = p?.age ?? (p?.look?.[18] != null ? Math.round(18 + p.look[18] * 56) : Math.round(19 + r() * 54));
  const age = clamp(Math.round(rawAge), 16, 86);
  const ocean = buildBigFive(id, p);
  const econ = readEconSignals(G, id, p);
  const cosmo = readCosmology(G, id, ocean);
  const register = inferRegister(id, p, age);
  const politicsInterest = clamp01(
    (/member|senator|speaker|cabinet|press|judge|clerk/.test(String(p?.role || '').toLowerCase()) ? 0.65 : 0.08)
    + ocean.O * 0.18 + r() * 0.25
  );
  const homeTown = String(p?.town || p?.lines?.town || G?.seed?.town?.name || 'Esopus');
  const party = String(p?.party || (r() < 0.38 ? 'FED' : r() < 0.76 ? 'COM' : 'IND'));

  m = {
    v: VERSION,
    id,
    name,
    age,
    role: String(x?.role || p?.role || econ.job || 'townsperson'),
    town: homeTown,
    party,
    register,
    ocean,
    politicsInterest: +politicsInterest.toFixed(3),
    // Persistent needs (0 = desperate/unmet, 1 = fulfilled)
    needs: {
      income: +(clamp01(1 - econ.rentBurden * 0.85)).toFixed(3),
      rent: +(clamp01(1 - econ.rentBurden)).toFixed(3),
      food: +(0.58 + r() * 0.36).toFixed(3),
      health: +(clamp01(0.92 - (age - 20) * 0.004 - r() * 0.16)).toFixed(3),
      family: +(0.50 + r() * 0.42).toFixed(3),
      fatigue: +(0.12 + r() * 0.25).toFixed(3), // 0 rested -> 1 exhausted
      social: +(0.45 + r() * 0.45).toFixed(3),
      faith: +(0.35 + r() * 0.55).toFixed(3),
    },
    // Economic snapshot (refreshed from econSignals)
    econ,
    // Worldview & cosmology stance (from JUPITER cosmologyFor adapter)
    cosmology: {
      stance: cosmo.stance || 'mainstream',
      conviction: cosmo.stance === 'believer' ? 0.72 : cosmo.stance === 'doubter' ? 0.44 : 0.06,
      notices: Array.isArray(cosmo.notices) ? cosmo.notices.slice(0, 4) : [],
    },
    // PAD mood & active OCC emotion
    mood: { v: +((r() - 0.45) * 0.35).toFixed(3), a: +(0.25 + r() * 0.3).toFixed(3), d: +(0.4 + r() * 0.3).toFixed(3) },
    emotion: { name: 'neutral', intensity: 0.15, cause: '' },
    // Political & civic opinions (shift with real events)
    opinions: {
      playerTrust: +((r() - 0.45) * 0.3).toFixed(3),   // -1..+1
      govApproval: +((r() - 0.5) * 0.4).toFixed(3),    // -1..+1
      taxSensitivity: +(0.25 + (1 - ocean.A) * 0.35 + econ.rentBurden * 0.35).toFixed(3),
    },
    // Autonomous daily plan (Utility AI with hysteresis)
    plan: {
      activity: 'work',
      reason: 'keeping up with the day',
      sinceMin: 0,
      day: G?.career?.s?.day ?? 0,
      seekPlayer: false,
      seekReason: '',
    },
    // Episodic memory (player encounters, peer conversations, life events)
    memories: [],
    // Peer relationships: peerId -> { name, trust (-1..1), lastDay, topic }
    peers: {},
    // Conversation continuity & anti-repetition ring
    convo: {
      turns: [],         // [{ day, speaker, topic, playerTone, summary }]
      lastTopic: '',
      recentLines: [],   // bounded ring of recent hashes/openings
      count: 0,
    },
    lastTickMin: 0,
  };

  _minds.set(id, m);
  return m;
}

// ------------------------------------------------------------------ OCC Cognitive Appraisal Engine
// Evaluates an event against the citizen's goals (needs/econ), standards (Big Five), and attitudes (opinions/trust).
export function appraiseEvent(G, m, ev = {}) {
  if (!m || !ev) return m?.emotion || { name: 'neutral', intensity: 0 };
  const type = String(ev.type || 'news');
  const mag = clamp(Number(ev.magnitude ?? 0.5), 0.05, 1.5);
  const N = m.ocean.N, A = m.ocean.A, C = m.ocean.C, O = m.ocean.O;
  let emo = 'neutral', inten = 0.25, dv = 0, da = 0.15, cause = String(ev.summary || ev.cause || type);

  if (type === 'rentHike' || type === 'rent hike' || type === 'priceShock' || type === 'price shock' || type === 'tax_hike') {
    const hit = mag * (0.45 + m.econ.rentBurden * 0.8 + (1 - m.needs.income) * 0.4);
    m.needs.rent = clamp01(m.needs.rent - hit * 0.22);
    m.needs.income = clamp01(m.needs.income - hit * 0.18);
    m.opinions.govApproval = clamp(m.opinions.govApproval - hit * 0.16, -1, 1);
    if (ev.byPlayer) m.opinions.playerTrust = clamp(m.opinions.playerTrust - hit * 0.22, -1, 1);
    emo = N > 0.55 ? 'worry' : (1 - A > 0.48 ? 'anger' : 'distress');
    inten = clamp01(hit * (0.65 + N * 0.4));
    dv = -inten * 0.48; da = inten * 0.45;
  } else if (type === 'layoff' || type === 'laid off') {
    m.needs.income = clamp01(m.needs.income - 0.45);
    m.needs.rent = clamp01(m.needs.rent - 0.35);
    m.opinions.govApproval = clamp(m.opinions.govApproval - 0.25, -1, 1);
    emo = N > 0.5 ? 'distress' : 'anger';
    inten = clamp01(0.75 + N * 0.2);
    dv = -0.58; da = 0.52;
  } else if (type === 'raise' || type === 'hire' || type === 'hired' || type === 'tax_cut' || type === 'relief_bill') {
    const gain = mag * (0.45 + m.econ.rentBurden * 0.5);
    m.needs.income = clamp01(m.needs.income + gain * 0.25);
    m.needs.rent = clamp01(m.needs.rent + gain * 0.2);
    if (ev.byPlayer) m.opinions.playerTrust = clamp(m.opinions.playerTrust + gain * 0.2, -1, 1);
    m.opinions.govApproval = clamp(m.opinions.govApproval + gain * 0.15, -1, 1);
    emo = type === 'relief_bill' || m.econ.rentBurden > 0.45 ? 'relief' : 'joy';
    inten = clamp01(gain * 0.75);
    dv = inten * 0.42; da = inten * 0.28;
  } else if (type === 'weather_storm') {
    m.needs.fatigue = clamp01(m.needs.fatigue + 0.08 * mag);
    emo = N > 0.6 ? 'worry' : 'disappointment';
    inten = clamp01(0.28 * mag + N * 0.2);
    dv = -0.15 * mag; da = 0.1;
  } else if (type === 'weather_fair') {
    emo = 'warmth'; inten = 0.32 * mag; dv = 0.16 * mag; da = 0.08;
  } else if (type === 'promise_kept' || type === 'player_help') {
    m.opinions.playerTrust = clamp(m.opinions.playerTrust + 0.28 * mag, -1, 1);
    emo = 'gratitude'; inten = clamp01(0.62 * mag + A * 0.2);
    dv = 0.38 * mag; da = 0.25;
  } else if (type === 'promise_broken' || type === 'player_insult') {
    m.opinions.playerTrust = clamp(m.opinions.playerTrust - 0.35 * mag, -1, 1);
    emo = A < 0.48 ? 'anger' : 'reproach'; inten = clamp01(0.68 * mag + (1 - A) * 0.25);
    dv = -0.45 * mag; da = 0.42;
  } else if (type === 'anomaly' || type === 'time_fold') {
    // Slowly drifts cosmology conviction for open/observant minds
    const drift = (O * 0.08 + (1 - A) * 0.04) * mag;
    m.cosmology.conviction = clamp01(m.cosmology.conviction + drift);
    if (m.cosmology.conviction > 0.62) m.cosmology.stance = 'believer';
    else if (m.cosmology.conviction > 0.36 && m.cosmology.stance === 'mainstream') m.cosmology.stance = 'doubter';
    emo = O > 0.6 ? 'surprise' : 'skepticism';
    inten = clamp01(0.45 * mag);
    dv = -0.05; da = 0.3;
  } else if (type === 'social_good') {
    m.needs.social = clamp01(m.needs.social + 0.2 * mag);
    emo = 'warmth'; inten = clamp01(0.45 * mag); dv = 0.22 * mag; da = 0.12;
  } else {
    // Generic news/policy event: appraisal depends on conscientiousness, openness & economic stake
    const valence = Number(ev.valence ?? 0);
    if (valence > 0.1) { emo = C > 0.55 ? 'satisfaction' : 'hope'; inten = clamp01(valence * 0.7); dv = valence * 0.25; }
    else if (valence < -0.1) { emo = N > 0.55 ? 'worry' : 'disappointment'; inten = clamp01(-valence * 0.7); dv = valence * 0.25; }
  }

  m.mood.v = +clamp(m.mood.v * 0.8 + dv, -1, 1).toFixed(3);
  m.mood.a = +clamp(m.mood.a * 0.75 + da, 0, 1).toFixed(3);
  m.emotion = { name: emo, intensity: +clamp01(inten).toFixed(3), cause };

  // Record episodic memory if salient
  if (inten >= 0.22) {
    m.memories.push({
      day: G?.career?.s?.day ?? 0,
      type,
      cause,
      emotion: emo,
      valence: +(dv).toFixed(2),
      byPlayer: !!ev.byPlayer,
    });
    if (m.memories.length > 24) m.memories.shift();
  }
  return m.emotion;
}

// ------------------------------------------------------------------ Utility AI Daily Planner (Zero Scripted Defaults)
// Computes what a citizen wants to do right now from needs, Big Five, econSignals, hour, weather, and hysteresis.
export function planCitizenDay(G, m, opts = {}) {
  const day = G?.career?.s?.day ?? m.plan.day ?? 0;
  const minute = opts.minute ?? (((G?.clock?.minute ?? 660) % 1440) + 1440) % 1440;
  const hour = minute / 60;
  const wet = !!(opts.wet ?? /rain|storm|snow/i.test(String(G?.career?.s?.wx || '')));
  const r = seededRng('plan:' + m.id + ':' + day + ':' + Math.floor(minute / 30), 41);

  // Refresh live econ signals from Venus adapter
  const econ = readEconSignals(G, m.id, opts.person);
  m.econ = econ;
  if (Array.isArray(econ.recentEvents) && econ.recentEvents.length) {
    for (const re of econ.recentEvents) {
      const tag = re.type + '@' + re.day;
      if (!m.memories.some((x) => x.cause === tag)) {
        appraiseEvent(G, m, { type: re.type, magnitude: 0.7, summary: tag });
      }
    }
  }

  // Natural need drift over elapsed minutes
  const dtH = clamp((minute - (m.lastTickMin || minute) + 1440) % 1440 / 60, 0, 4);
  if (dtH > 0.05) {
    m.needs.fatigue = clamp01(m.needs.fatigue + (hour >= 22 || hour < 6 ? -0.14 : 0.045) * dtH);
    m.needs.food = clamp01(m.needs.food - 0.05 * dtH);
    m.needs.social = clamp01(m.needs.social - 0.03 * (0.5 + m.ocean.E) * dtH);
    m.needs.rent = clamp01(1 - econ.rentBurden * 0.95);
    m.needs.income = clamp01(0.2 + Math.min(0.8, (econ.savings || 0) / Math.max(1, (econ.rent || 15) * 6)) * 0.5 + (1 - econ.rentBurden) * 0.5);
    m.mood.v = +clamp(m.mood.v * Math.exp(-0.08 * dtH), -1, 1).toFixed(3);
    m.lastTickMin = minute;
  }

  // Utility scores for candidate activities (emerge purely from needs + traits + context)
  const n = m.needs;
  const scores = {
    rest:         (n.fatigue > 0.55 ? (n.fatigue - 0.35) * 1.6 : 0.05) + (hour >= 22 || hour < 6.5 ? 0.85 : 0) + (1 - n.health) * 0.45,
    work:         ((hour >= 7.5 && hour <= 17.5) ? 0.55 : 0.08) + (1 - n.income) * 0.85 + (1 - n.rent) * 0.6 + m.ocean.C * 0.25 - n.fatigue * 0.4,
    errands:      (1 - n.food) * 1.05 + ((hour >= 9 && hour <= 19) ? 0.25 : 0) + (econ.rentBurden > 0.4 ? 0.2 : 0),
    worship:      (n.faith > 0.55 ? 0.35 : 0.06) + ((hour >= 7 && hour <= 11.5) && (day % 7 === 0) ? 0.85 : (hour >= 17 && hour <= 19 ? 0.12 : 0)) + (1 - m.mood.v) * 0.15,
    socialize:    (1 - n.social) * 0.95 + m.ocean.E * 0.35 + ((hour >= 11.5 && hour <= 14) || (hour >= 17.5 && hour <= 21) ? 0.3 : 0) - (wet ? 0.15 : 0),
    visit_family: (1 - n.family) * 0.95 + m.ocean.A * 0.25 + (hour >= 17 && hour <= 21 ? 0.35 : 0.05),
    leisure:      (n.fatigue < 0.5 && n.food > 0.45 && n.income > 0.4 ? 0.35 : 0.05) + m.ocean.O * 0.25 + (wet ? -0.22 : 0.15),
    seek_player:  0,
  };

  // Citizens seek out the player when they have a genuine personal reason (urgent grievance, gratitude, or strong stake)
  const econCrisis = econ.rentBurden > 0.52 || n.income < 0.32 || n.rent < 0.35;
  const strongGratitude = m.opinions.playerTrust > 0.55 && m.memories.some((x) => x.byPlayer && x.valence > 0.1);
  const strongGrievance = m.opinions.playerTrust < -0.45 || (econCrisis && m.politicsInterest > 0.3);
  if (hour >= 8 && hour <= 20 && (strongGrievance || strongGratitude)) {
    scores.seek_player = (strongGrievance ? 1.55 + econ.rentBurden * 0.95 : 1.15) + m.ocean.E * 0.25;
  }

  // Hysteresis bonus for current activity so people don't oscillate every second
  if (m.plan.activity && scores[m.plan.activity] != null) {
    scores[m.plan.activity] += 0.14;
  }

  let best = 'work', bestS = -Infinity;
  for (const [act, sc] of Object.entries(scores)) {
    const v = sc + (r() - 0.5) * 0.08;
    if (v > bestS) { bestS = v; best = act; }
  }

  const reasons = {
    rest:         n.fatigue > 0.65 ? 'exhausted after a long stretch' : 'turning in for the night',
    work:         econ.rentBurden > 0.45 ? `putting in hours at ${econ.employerName || 'work'} to cover rent` : `working my shift as a ${econ.job || 'hand'}`,
    errands:      n.food < 0.45 ? 'picking up groceries before prices climb again' : 'running household errands in town',
    worship:      'taking a quiet hour at the chapel',
    socialize:    'catching up with friends and neighbors',
    visit_family: 'checking in on family at home',
    leisure:      'taking a breather and walking the neighborhood',
    seek_player:  strongGrievance ? `wanting a word about ${econCrisis ? 'rent and wages' : 'how things are being run'}` : 'wanting to thank you in person',
  };

  m.plan = {
    activity: best,
    reason: reasons[best] || 'going about the day',
    sinceMin: minute,
    day,
    seekPlayer: best === 'seek_player',
    seekReason: best === 'seek_player' ? reasons.seek_player : '',
  };
  return m.plan;
}

// ------------------------------------------------------------------ Setting-Aware & Role-Aware Topic Selection
export function selectTopicForContext(G, m, ctx = {}) {
  const setting = String(ctx.setting || inferSetting(ctx.npc, ctx.roomKey) || 'street').toLowerCase();
  const basePool = SETTING_TOPICS[setting] || SETTING_TOPICS.street;
  const r = seededRng('topic:' + m.id + ':' + (G?.career?.s?.day ?? 0) + ':' + (ctx.turn ?? m.convo.count) + ':' + setting, 67);

  // Build weighted distribution combining (a) setting, (b) role/age/Big Five, (c) live worries/econSignals, (d) news salience
  const weights = new Map();
  for (const [t, w] of basePool) weights.set(t, w);

  const isCapitol = setting === 'capitol' || setting === 'committee';

  // (b) Speaker role, age, Big Five
  if (m.age < 24 || /student/.test(m.role)) {
    if (weights.has('exams')) weights.set('exams', weights.get('exams') + 6);
    if (weights.has('dating')) weights.set('dating', weights.get('dating') + 4);
    if (weights.has('sports')) weights.set('sports', weights.get('sports') + 4);
  }
  if (m.ocean.E > 0.65 && weights.has('neighborhood')) weights.set('neighborhood', weights.get('neighborhood') + 5);
  if (m.ocean.O > 0.7 && weights.has('lecture')) weights.set('lecture', weights.get('lecture') + 5);
  if (m.needs.faith > 0.7 && weights.has('faith')) weights.set('faith', weights.get('faith') + 6);

  // (c) Live worries from needs & Venus econSignals
  if (m.econ.rentBurden > 0.45 || m.needs.rent < 0.45) {
    weights.set('prices', (weights.get('prices') || 0) + (isCapitol ? 4 : 12));
    weights.set('work', (weights.get('work') || 0) + 6);
  }
  if (m.needs.food < 0.4 && weights.has('food')) weights.set('food', weights.get('food') + 8);
  if (m.needs.health < 0.45) weights.set('health', (weights.get('health') || 0) + 8);
  if (m.needs.family < 0.45 && weights.has('family')) weights.set('family', weights.get('family') + 8);

  // (d) News salience: politics outside the Capitol ONLY rises if personally affected, big news broke, or high political interest
  if (!isCapitol) {
    const bigNews = !!ctx.bigNews;
    const personalHit = m.econ.rentBurden > 0.55 || m.econ.recentEvents?.some((e) => e.type === 'layoff' || e.type === 'rentHike');
    const sal = readPoliticalSalience(G, m.id, m);
    const polBoost = (bigNews ? 4 : 0) + (personalHit ? 2 : 0) + Math.round(sal * 6);
    weights.set('politics', (weights.get('politics') || 1) + polBoost);
  }

  // Subtle cosmology musing: rare (~1-3% for fringe, near-zero for mainstream), slightly more likely late night or stressed
  const hour = ((((G?.clock?.minute ?? 720) % 1440) + 1440) % 1440) / 60;
  const late = hour >= 21 || hour < 5;
  if (m.cosmology.stance !== 'mainstream' && (late || m.mood.v < -0.25 || ctx.allowCosmology)) {
    weights.set('cosmology', m.cosmology.stance === 'believer' ? (late ? 7 : 3) : (late ? 4 : 1.5));
  }

  // Avoid repeating the immediate previous topic if alternatives exist
  if (m.convo.lastTopic && weights.size > 1 && weights.has(m.convo.lastTopic)) {
    weights.set(m.convo.lastTopic, weights.get(m.convo.lastTopic) * 0.25);
  }

  let total = 0;
  for (const w of weights.values()) total += w;
  let roll = r() * total;
  for (const [topic, w] of weights.entries()) {
    roll -= w;
    if (roll <= 0) return { topic, setting };
  }
  return { topic: basePool[0][0], setting };
}

// ------------------------------------------------------------------ No Fixed Outcomes: State-Driven Interaction Evaluation
// Every conversation/interaction outcome is continuously computed from state, relationship, player input, and seeded RNG.
export function evaluateInteractionOutcome(G, m, playerInput = {}) {
  const tone = String(playerInput.tone || 'neutral').toLowerCase(); // warm, respectful, promise, challenge, dismissive, ask_help, persuade
  const text = String(playerInput.text || '').toLowerCase();
  const r = seededRng('out:' + m.id + ':' + (G?.career?.s?.day ?? 0) + ':' + m.convo.count + ':' + text.slice(0, 24), 83);

  // Infer tone from free text if not explicitly tagged
  let effTone = tone;
  if (effTone === 'neutral' && text) {
    if (/(help|please|favor|support|vote for|back me)/.test(text)) effTone = 'ask_help';
    else if (/(sorry|thank|appreciate|understand|fair|hear you)/.test(text)) effTone = 'warm';
    else if (/(stupid|liar|wrong|shut up|useless|nonsense)/.test(text)) effTone = 'dismissive';
    else if (/(promise|guarantee|swear|will fix|lower rent|raise)/.test(text)) effTone = 'promise';
    else if (/(why|prove|explain|really|sure about|disagree)/.test(text)) effTone = 'challenge';
  }

  const trust = m.opinions.playerTrust;
  const mood = m.mood.v;
  const { O, C, E, A, N } = m.ocean;
  const stress = m.econ.rentBurden * 0.5 + (1 - m.needs.income) * 0.3 + m.needs.fatigue * 0.2;

  // Base disposition score (-1..+1)
  let score = trust * 0.55 + mood * 0.25 + (A - 0.5) * 0.35 - stress * 0.3 + (r() - 0.5) * 0.22;
  if (effTone === 'warm') score += 0.28 + A * 0.15;
  else if (effTone === 'promise') score += 0.22 - (C > 0.65 && trust < 0 ? 0.32 : 0); // conscientious skeptics distrust easy promises
  else if (effTone === 'dismissive') score -= 0.55 + (1 - A) * 0.25 + N * 0.15;
  else if (effTone === 'challenge') score += (O > 0.6 ? 0.08 : -0.18) - N * 0.15;
  else if (effTone === 'ask_help') score += (trust > 0.15 ? 0.15 : -0.18) - stress * 0.2;

  let outcome = 'curious';
  if (effTone === 'ask_help') {
    outcome = score > 0.22 ? 'help' : score > -0.15 ? 'conditional' : 'refuse';
  } else if (effTone === 'challenge' || effTone === 'promise') {
    outcome = score > 0.38 ? 'change_mind' : score > 0.08 ? 'agree' : score > -0.25 ? 'pushback' : 'angry';
  } else if (score > 0.35) outcome = 'warm';
  else if (score > 0.05) outcome = 'agree';
  else if (score > -0.22) outcome = 'pushback';
  else outcome = 'angry';

  // Apply real state shifts from the outcome
  const trustDelta = outcome === 'warm' || outcome === 'help' || outcome === 'change_mind' ? 0.12
    : outcome === 'agree' ? 0.06
    : outcome === 'angry' || outcome === 'refuse' ? -0.14 : -0.03;
  m.opinions.playerTrust = +clamp(m.opinions.playerTrust + trustDelta, -1, 1).toFixed(3);

  const emoMap = {
    warm: 'warmth', agree: 'satisfaction', change_mind: 'hope', help: 'gratitude',
    conditional: 'skepticism', curious: 'hope', pushback: 'skepticism', refuse: 'reproach', angry: 'anger',
  };
  m.emotion = { name: emoMap[outcome] || 'neutral', intensity: +clamp01(0.35 + Math.abs(score) * 0.5).toFixed(3), cause: 'conversation' };
  return { outcome, score: +score.toFixed(3), tone: effTone, emotion: m.emotion.name };
}

// ------------------------------------------------------------------ Zero-Canned State-Driven Dialogue & Register Realizer
const REGISTER_OPENERS = {
  young:    ['Honestly,', 'Man,', 'Wait,', 'Dude, look—', 'No joke,', 'Real talk,', 'I swear,', 'Okay so'],
  working:  ['Tell you what,', 'Look here,', 'Way I see it,', 'Between us,', 'Plain truth is,', 'I mean,', 'Far as I can tell,', 'Hear me out,'],
  everyday: ['Well,', 'You know,', 'Honestly,', 'To be fair,', 'Funny thing,', 'I was just thinking,', 'Look,', 'Thing is,'],
  formal:   ['Frankly,', 'If I may,', 'In practical terms,', 'From where I sit,', 'To put it plainly,', 'Mind you,', 'Considering the facts,', 'By my reckoning,'],
  elder:    ['In all my years,', 'Listen to me,', 'Now see here,', 'Back when I started,', 'Mark my words,', 'I will tell you,', 'Truth be told,', 'Not to carry on,'],
};

const REGISTER_SLANG = {
  young:    { tired: 'completely wiped', money: 'cash', good: 'solid', bad: 'rough', work: 'shift' },
  working:  { tired: 'beat to the bone', money: 'pay', good: 'decent', bad: 'tight', work: 'floor' },
  everyday: { tired: 'worn out', money: 'budget', good: 'good', bad: 'hard', work: 'job' },
  formal:   { tired: 'rather fatigued', money: 'finances', good: 'favorable', bad: 'strained', work: 'duties' },
  elder:    { tired: 'feeling my knees', money: 'purse', good: 'fine', bad: 'pinched', work: 'trade' },
};


function applyRegisterContractions(text, reg) {
  if (reg === 'formal') return text;
  return text
    .replace(/\bI am\b/g, "I'm")
    .replace(/\bDo not\b/g, "Don't")
    .replace(/\bdo not\b/g, "don't")
    .replace(/\bhave not\b/g, "haven't")
    .replace(/\bcannot\b/g, "can't")
    .replace(/\bwill not\b/g, "won't")
    .replace(/\bit is\b/g, "it's")
    .replace(/\bIt is\b/g, "It's")
    .replace(/\bwe are\b/g, "we're")
    .replace(/\bLet us\b/g, "Let's")
    .replace(/\bthat is\b/g, "that's")
    .replace(/\byou are\b/g, "you're");
}

function withOptionalLead(r, reg, body) {
  const clean = String(body || '').trim();
  if (!clean) return '';
  // Only add a discourse marker ~35% of the time so people don't sound tics-heavy
  if (r() > 0.35) {
    const out = clean[0].toUpperCase() + clean.slice(1);
    return applyRegisterContractions(out, reg);
  }
  const lead = pick(r, REGISTER_OPENERS[reg] || REGISTER_OPENERS.everyday);
  // Lowercase first letter after comma unless it's 'I' or 'I'm' or proper noun
  const keepCap = /^(I\b|I'|Esopus|Rondout|Nieuw|Hudson|Day\b|The\b|Market|Valley|St\.)/.test(clean);
  const rest = keepCap ? clean : (clean[0].toLowerCase() + clean.slice(1));
  return applyRegisterContractions(`${lead} ${rest}`, reg);
}

function roundMoneyNatural(n) {
  const v = Math.max(0, Math.round(Number(n) || 0));
  if (v < 20) return `about ${v} guilders`;
  if (v < 100) return `around ${Math.round(v / 5) * 5} guilders`;
  if (v < 500) return `roughly ${Math.round(v / 25) * 25} guilders`;
  return `maybe ${Math.round(v / 50) * 50} guilders`;
}

function naturalFinanceSummary(m, econ, r, paraphrase = false, exact = false) {
  const job = econ.job || 'hand';
  const emp = econ.employerName || 'the shop';
  const burdenTxt = econ.rentBurden >= 0.50 ? 'rent eats half my pay'
    : econ.rentBurden >= 0.38 ? 'rent takes a heavy bite out of my week'
    : econ.rentBurden >= 0.25 ? 'rent is manageable as long as nothing breaks'
    : 'rent leaves me enough room to breathe';
  const saveTxt = (econ.savings || 0) < 40 ? 'barely anything put aside'
    : (econ.savings || 0) < 150 ? `${roundMoneyNatural(econ.savings)} tucked away`
    : `${roundMoneyNatural(econ.savings)} saved up`;

  if (exact) {
    return `I make ${econ.wage} guilders a week as a ${job} at ${emp}, pay ${econ.rent} in rent, and have ${econ.savings} guilders saved`;
  }
  if (paraphrase) {
    return pick(r, [
      `like I told you, I am still working as a ${job} at ${emp}—${burdenTxt}, with ${saveTxt}`,
      `same story at ${emp}: ${roundMoneyNatural(econ.wage)} a week as a ${job}, and ${burdenTxt}`,
      `nothing changed since you asked—still a ${job} over at ${emp}, ${burdenTxt}, and ${saveTxt}`,
    ]);
  }
  return pick(r, [
    `I work as a ${job} at ${emp} for ${roundMoneyNatural(econ.wage)} a week, and ${burdenTxt}; I have got ${saveTxt}`,
    `my ${job} pay at ${emp} runs ${roundMoneyNatural(econ.wage)} a week—${burdenTxt}, though I have ${saveTxt}`,
    `between my ${job} shift at ${emp} and the bills, ${burdenTxt}; right now I have ${saveTxt}`,
  ]);
}

function rememberLine(m, text) {
  const h = hashStr(text.toLowerCase().replace(/[^a-z0-9 ]/g, ''));
  m.convo.recentLines.push(h);
  if (m.convo.recentLines.length > 48) m.convo.recentLines.shift();
}
function hasUsedLine(m, text) {
  const h = hashStr(text.toLowerCase().replace(/[^a-z0-9 ]/g, ''));
  return m.convo.recentLines.includes(h);
}

// Generate an ambient line grounded in setting, role, register, live needs, econSignals, cosmology, and anti-repetition.
export function generateAmbientLine(G, m, ctx = {}) {
  const { topic, setting } = ctx.topic ? { topic: ctx.topic, setting: ctx.setting || inferSetting(ctx.npc, ctx.roomKey) } : selectTopicForContext(G, m, ctx);
  const reg = REGISTER_OPENERS[m.register] ? m.register : 'everyday';
  const sl = REGISTER_SLANG[reg];
  const econ = m.econ;
  const wx = String(G?.career?.s?.wx || 'clear');
  const day = G?.career?.s?.day ?? 0;

  // Build several candidate clauses from LIVE state (zero static canned fallback)
  const buildCandidate = (variant) => {
    const r = seededRng('amb:' + m.id + ':' + day + ':' + m.convo.count + ':' + topic + ':' + variant, 127 + variant * 13);
    const lead = pick(r, REGISTER_OPENERS[reg]);
    const clauses = {
      lecture: [
        `that lecture today actually made sense once they drew the diagram`,
        `I barely got half the notes down before the bell`,
        `if the professor moves any faster on Friday I am borrowing your notebook`,
        `the reading for this class is twice as long as last week`,
      ],
      homework: [
        `I still have two problem sets due before morning`,
        `staying up past midnight on this assignment left me ${sl.tired}`,
        `whoever wrote question four on the homework was out for blood`,
        `I finished the draft early for once so I can actually breathe tonight`,
      ],
      exams: [
        `midterms are creeping up and my notes look like a crime scene`,
        `if the curve holds I might actually survive this exam`,
        `everyone in the library is running on coffee and panic before the test`,
        `I quizzed myself twice and still mixed up the dates`,
      ],
      professor: [
        `the professor actually remembered my paper from last month`,
        `office hours were packed out the door today`,
        `you can tell when the lecturer loves a chapter because they forget the clock`,
      ],
      campus: [
        `the quad is loud today—half the dorms are outside`,
        `the dining hall soup was surprisingly ${sl.good} at lunch`,
        `walking across campus in ${wx} weather wakes you right up`,
      ],
      dating: [
        `I think I finally worked up the nerve to ask them for coffee after class`,
        `my roommate has been pacing the hall waiting on a text back`,
        `Friday night plans are still up in the air if anyone has ideas`,
      ],
      sports: [
        `did you catch the fourth quarter last night? what a finish`,
        `my legs are still sore from pickup ball on the field`,
        `if the home side keeps playing like that the stands will be packed`,
      ],
      drills: [
        `morning formation ran ten minutes over and my boots are soaked`,
        `the sergeant had us running the obstacle course twice in a row`,
        `inspection is at oh-six-hundred so I am polishing brass tonight`,
      ],
      leave: [
        `counting down the days until weekend pass comes through`,
        `first thing I am doing on leave is getting a real meal in town`,
        `my folks wrote asking if I can make it home next Sunday`,
      ],
      chow: [
        `mess hall coffee could strip paint off a hull today`,
        `whoever cooked the roast tonight deserves a commendation`,
        `line for chow was out past the steps`,
      ],
      gear: [
        `my pack strap frayed on the march and needs stitching`,
        `quartermaster finally issued fresh dry socks`,
        `cleaning the kit takes half the evening when it rains`,
      ],
      fitness: [
        `shaved twelve seconds off my two-mile run this morning`,
        `my shoulders are ${sl.tired} after PT`,
        `push-ups in wet grass build character, or so they keep saying`,
      ],
      prices: [
        econ.rentBurden > 0.42
          ? `with rent at ${econ.rent} out of my ${econ.wage} ${sl.money}, groceries feel ${sl.bad}`
          : `bread and oil ticked up again at the corner shop`,
        `I compared two stalls on Market Street and saved a few coins`,
        `my ${sl.money} from ${econ.employerName || 'work'} stretches thinner every month`,
      ],
      work: [
        `my ${sl.work} as a ${econ.job || 'hand'} at ${econ.employerName || 'the shop'} kept me moving all morning`,
        econ.employerHealth < 0.55
          ? `orders at ${econ.employerName || 'work'} have been slow and folks are nervous`
          : `business at ${econ.employerName || 'work'} is steady enough to keep us busy`,
        m.needs.fatigue > 0.55 ? `I am ${sl.tired} after this shift` : `got through the morning backlog ahead of schedule`,
      ],
      family: [
        `my folks in ${m.town} are doing alright, though they fuss every time I call`,
        `promised the family I would be home before supper tonight`,
        `the kids outgrew their shoes again—always something`,
      ],
      food: [
        `the bakery down the block smells incredible right now`,
        `I skipped breakfast and my stomach is letting me hear about it`,
        `thinking about making stew tonight since it feels ${wx}`,
      ],
      weather: [
        `this ${wx} sky over the Esopus Valley looks like it might hold all afternoon`,
        `glad I brought a coat out—the breeze off the river has a bite`,
        `nice enough out here to walk instead of rushing indoors`,
      ],
      neighborhood: [
        `they finally patched the paving stones by the corner`,
        `half the block was out talking on the steps last evening`,
        `quiet morning in ${m.town} compared to the weekend rush`,
      ],
      errands: [
        `still have to stop by the post and pick up flour before five`,
        `trying to knock out my errands while the lines are short`,
      ],
      faith: [
        `the morning sermon gave me something steady to carry into the week`,
        `lighting a candle for a neighbor who has been under the weather`,
        `there is a peace in the chapel you do not find on the main street`,
      ],
      community: [
        `the parish drive brought in twice as many coats as last winter`,
        `good to see the whole street pitching in for the hall roof`,
      ],
      charity: [
        `we are packing food boxes for the lower ward after service`,
        `a little kindness goes a long way when rent is ${sl.bad}`,
      ],
      health: [
        m.needs.health < 0.6 ? `my back has been acting up in this ${wx} air` : `trying to walk a mile every day to keep my strength up`,
        `clinic wait was shorter than usual this morning`,
      ],
      politics: [
        `folks are watching what the Assembly does next on the floor`,
        m.opinions.govApproval < -0.15 ? `hard to feel optimistic when the bills never seem to help working households` : `hoping the new measure actually delivers what it promised`,
        `the caucus has been trading notes since sunrise`,
      ],
      bills: [
        `the amendment on section three is going to split the committee`,
        `everyone is reading the fiscal note before the roll call`,
        `two drafts of the bill are making the rounds in the corridor`,
      ],
      votes: [
        `the whip count is closer than leadership wants to admit`,
        `three members are still undecided heading into the afternoon vote`,
      ],
      press: [
        `The Clarion is running a front-page piece on the session tonight`,
        `reporters have been camped outside the chamber doors since nine`,
      ],
      economy: [
        `trade along the river is holding steady, though small shops feel the pinch`,
        `wages and rents are the only numbers people at home actually care about`,
      ],
      cosmology: [
        `call me crazy, but ${pick(r, m.cosmology.notices.length ? m.cosmology.notices : ['the sky over the valley looks painted at the edges'])}`,
        `ever notice how the same person turns up whenever anything big happens in Esopus? Feels staged`,
        `I swear we lived through this exact Tuesday morning already—like somebody turned the page back`,
      ],
    };

    const list = clauses[topic] || clauses.work;
    const body = pick(r, list);
    const moodTail = m.mood.v > 0.25 ? ' Feels good for a change.' : m.mood.v < -0.25 ? ' Weighs on you.' : '';
    return withOptionalLead(r, reg, `${body}.${variant % 2 === 0 ? moodTail : ''}`.replace(/\s+/g, ' ').trim());
  };

  let chosen = buildCandidate(0);
  for (let v = 1; v <= 8; v++) {
    if (!hasUsedLine(m, chosen)) break;
    chosen = buildCandidate(v);
  }
  rememberLine(m, chosen);
  m.convo.lastTopic = topic;
  m.convo.count++;
  return { text: chosen, topic, setting, register: reg, emotion: m.emotion.name };
}

// Generate a peer reaction when a fringe skeptic brings up a cosmology observation
export function generateCosmologyExchange(G, speaker, listener) {
  const sp = ensureCitizenMind(G, speaker);
  const li = ensureCitizenMind(G, listener);
  const r = seededRng('cosmoEx:' + sp.id + ':' + li.id + ':' + (G?.career?.s?.day ?? 0), 149);
  const notice = sp.cosmology.notices[0] || 'that building on the square appeared overnight without a single mason';
  const spLines = [
    `I am not making it up—${notice}. Sometimes I wonder if the whole valley has edges we are not supposed to see.`,
    `Laugh if you want, but ${notice}. Does none of that feel a little too neatly arranged to you?`,
    `Call me paranoid, yet ${notice}. Feels like somebody resets the board whenever a day goes sideways.`,
  ];
  const spLine = pick(r, spLines);
  let liLine = '';
  if (li.cosmology.stance !== 'mainstream') {
    liLine = pick(r, [
      `Keep your voice down. I noticed the clock skip last week too, right before the vote.`,
      `Do not say that loud in the street—I saw the same figure watching from the steps twice.`,
    ]);
  } else if (li.ocean.A > 0.55) {
    liLine = pick(r, [
      `You have been working too many late shifts at ${sp.econ.employerName || 'the shop'}, ${sp.name.split(' ')[0]}. Get some sleep and the valley will look solid again.`,
      `Come on, ${sp.name.split(' ')[0]}, you are overtired. Have a bowl of soup and stop staring at the skyline.`,
    ]);
  } else {
    liLine = pick(r, [
      `Oh, come off it—next you will tell me the Hudson runs uphill on Thursdays. You read too many late-night pamphlets.`,
      `Sure, and I suppose the cobblestones roll themselves up at midnight. Pay your rent and leave the tall tales alone.`,
      `Every town has one guy who thinks the sky is painted tin. Put the coffee down, ${sp.name.split(' ')[0]}.`,
    ]);
  }
  return { speaker: sp.name, speakerStance: sp.cosmology.stance, speakerLine: spLine, listener: li.name, listenerStance: li.cosmology.stance, listenerLine: liLine };
}

// Generate a citizen's unique reaction to a news/media event based on Big Five + OCC + econSignals
export function generateMediaReaction(G, m, event) {
  const emo = appraiseEvent(G, m, event);
  const reg = REGISTER_OPENERS[m.register] ? m.register : 'everyday';
  const r = seededRng('media:' + m.id + ':' + String(event?.type || 'news') + ':' + String(event?.summary || '').slice(0, 16), 193);
  const lead = pick(r, REGISTER_OPENERS[reg]);
  const econ = m.econ;
  let body = '';
  if (econ.rentBurden < 0.30 && (econ.savings || 0) > (econ.rent || 15) * 15 && (emo.name === 'worry' || emo.name === 'distress')) {
    body = `${event.summary || 'this news'} is unwelcome for the street, though with ${roundMoneyNatural(econ.savings)} in reserve from ${econ.employerName} I can ride out a rough quarter—it is the smaller households I feel for`;
  } else if (emo.name === 'anger' || emo.name === 'reproach') {
    body = `hearing about ${event.summary || 'this'} makes my blood boil—rent already takes a big share of my ${econ.job} pay and nobody asks what it costs us`;
  } else if (emo.name === 'worry' || emo.name === 'distress') {
    body = `${event.summary || 'this news'} has me genuinely uneasy; with ${econ.savings < 50 ? 'barely anything' : roundMoneyNatural(econ.savings)} saved and rent eating most of my week, we do not have much cushion left`;
  } else if (emo.name === 'relief' || emo.name === 'joy' || emo.name === 'gratitude') {
    body = `${event.summary || 'that news'} is a real weight off my shoulders—maybe my ${econ.job} pay at ${econ.employerName} will finally stretch a little`;
  } else if (emo.name === 'hope' || emo.name === 'satisfaction') {
    body = `if ${event.summary || 'this'} holds up, it could be a sensible turn for folks around ${m.town}`;
  } else {
    body = `I heard about ${event.summary || 'that'}, though from my bench at ${econ.employerName} I will believe it when I see it`;
  }
  const text = withOptionalLead(r, reg, body + '.');
  rememberLine(m, text);
  return { citizen: m.name, emotion: emo.name, intensity: emo.intensity, ocean: m.ocean, rentBurden: econ.rentBurden, text };
}

// Coherent Multi-Turn Player Dialogue (Zero Canned Lines)
export function respondToPlayer(G, m, playerText = '', ctx = {}) {
  const q = String(playerText || '').trim();
  const ql = q.toLowerCase();
  const day = G?.career?.s?.day ?? 0;
  const reg = REGISTER_OPENERS[m.register] ? m.register : 'everyday';
  const econ = readEconSignals(G, m.id, ctx.person);
  m.econ = econ;

  const evalRes = evaluateInteractionOutcome(G, m, { text: q, tone: ctx.tone });

  const buildReply = (v) => {
    const rv = seededRng('respv:' + m.id + ':' + day + ':' + m.convo.count + ':' + v, 223 + v * 17);
    const lead = pick(rv, REGISTER_OPENERS[reg]);
    const parts = [];

    if (/\b(who are you|your name|where are you from|your background|history|tell me about yourself)\b/.test(ql)) {
      parts.push(`I am ${m.name}, ${m.age} years old, from ${m.town}. I work as a ${econ.job} at ${econ.employerName || 'my trade'}`);
    } else if (/\b(job|work|employ|wage|pay|rent|money|savings|afford|economy|bills)\b/.test(ql)) {
      const askedBefore = m.convo.turns.some((t) => t.topic === 'finances');
      const wantsExact = /\b(exact|exactly|how much|number|figure)\b/.test(ql);
      parts.push(naturalFinanceSummary(m, econ, rv, askedBefore, wantsExact));
    } else if (evalRes.tone === 'dismissive') {
      parts.push(pick(rv, [
        `do not talk down to me—I put in honest hours as a ${econ.job} at ${econ.employerName || 'my trade'} and pay my own way`,
        `watch how you speak to people. I work hard at ${econ.employerName || 'my trade'} and I do not need a lecture from you`,
        `that is a cheap shot. Try working a shift as a ${econ.job} before calling folks useless`,
      ]));
    } else if (/\b(feel|mood|emotion|how are you|doing today|what is wrong|upset|happy)\b/.test(ql)) {
      const emoDesc = m.emotion.name !== 'neutral' ? `mostly feeling ${m.emotion.name}${m.emotion.cause ? ' over ' + m.emotion.cause : ''}`
        : m.mood.v > 0.15 ? 'in pretty good spirits today' : m.mood.v < -0.15 ? 'carrying a bit of weight today' : 'steady enough';
      parts.push(`I am ${emoDesc}, and right now my focus is ${m.plan.reason}`);
    } else if (/\b(remember|last time|earlier|we talked|said before|memory|met before)\b/.test(ql)) {
      const lastTurn = m.convo.turns[m.convo.turns.length - 1];
      const lastMem = m.memories[m.memories.length - 1];
      if (lastTurn) {
        parts.push(`yes, I remember our earlier talk on Day ${lastTurn.day} about ${lastTurn.topic}—you came across ${lastTurn.playerTone}, and I have not forgotten it`);
      } else if (lastMem) {
        parts.push(`What sticks in my head from Day ${lastMem.day} is ${lastMem.cause}, which left me feeling ${lastMem.emotion}`);
      } else {
        parts.push(`We have not had a real sit-down before today, though I know your face around ${m.town}`);
      }
    } else if (/\b(why|motive|goal|want|care about|priority|doing here|plan)\b/.test(ql)) {
      const topNeed = Object.entries(m.needs).sort((a, b) => (a[0] === 'fatigue' ? (1 - a[1]) : a[1]) - (b[0] === 'fatigue' ? (1 - b[1]) : b[1]))[0];
      parts.push(`Right now I am focused on ${m.plan.reason}—my biggest concern is keeping my ${topNeed[0]} in order`);
    } else if (/\b(world|simulation|real|sky|edges|watched|cosmology|earth|time fold)\b/.test(ql)) {
      if (m.cosmology.stance === 'believer') {
        parts.push(`Do not laugh, but ${m.cosmology.notices[0] || 'this whole valley feels built around a stage'}. Most folks in ${m.town} think I am nuts, yet I trust my own eyes`);
      } else if (m.cosmology.stance === 'doubter') {
        parts.push(`Usually I take the Republic and the sky at face value like anyone else, though once in a while something—like ${m.cosmology.notices[0] || 'a day repeating itself'}—makes me wonder`);
      } else {
        parts.push(`We live in ${DEFAULT_WORLD_FACTS.land}, under ${DEFAULT_WORLD_FACTS.sky}—same solid ground my parents walked. I leave the wild theories to the late-night crowd`);
      }
    } else {
      const prev = m.convo.turns[m.convo.turns.length - 1];
      const amb = generateAmbientLine(G, m, { setting: ctx.setting, roomKey: ctx.roomKey, npc: ctx.npc });
      if (evalRes.outcome === 'angry' || evalRes.outcome === 'refuse') {
        parts.push(`I do not appreciate being brushed off when I am out here working as a ${econ.job} and paying ${econ.rent} in rent. ${amb.text}`);
      } else if (evalRes.outcome === 'help' || evalRes.outcome === 'change_mind') {
        parts.push(`You make a fair case—and given how you have treated folks like me, I am willing to back you on it. ${prev ? 'Especially after what we went over about ' + prev.topic + '.' : ''}`);
      } else if (evalRes.outcome === 'warm' || evalRes.outcome === 'agree') {
        parts.push(`I appreciate you taking the time to ask. ${amb.text}`);
      } else {
        parts.push(`I hear what you are saying, though from my seat at ${econ.employerName || m.town} it is not that simple. ${amb.text}`);
      }
    }

    // Vary closers and omit them most of the time (~72% no closer)
    const closerRoll = rv();
    const tail = closerRoll > 0.28 ? ''
      : evalRes.outcome === 'angry' ? pick(rv, [' We are done here.', ' Save your breath.', ''])
      : evalRes.outcome === 'warm' ? pick(rv, [' Good talking with you.', ' Appreciate you stopping by.', ''])
      : evalRes.outcome === 'pushback' ? pick(rv, [' Show results, not just words.', ' We will see.', ''])
      : '';
    const rawBody = `${parts.join(' ')}${parts[0]?.endsWith('.') ? '' : '.'}${tail}`.replace(/\s+/g, ' ').trim();
    return withOptionalLead(rv, reg, rawBody);
  };

  let text = buildReply(0);
  for (let v = 1; v <= 8; v++) {
    if (!hasUsedLine(m, text)) break;
    text = buildReply(v);
  }
  rememberLine(m, text);

  const topicGuess = /\b(job|work|rent|wage|money|savings)\b/.test(ql) ? 'finances'
    : /\b(world|simulation|real|edges|sky)\b/.test(ql) ? 'cosmology'
    : /\b(feel|mood|upset|happy)\b/.test(ql) ? 'feelings'
    : /\b(remember|earlier|last time)\b/.test(ql) ? 'memory'
    : /\b(why|motive|goal|plan)\b/.test(ql) ? 'motives'
    : /\b(who are you|background|history)\b/.test(ql) ? 'identity'
    : (m.convo.lastTopic || 'daily life');

  m.convo.turns.push({ day, speaker: 'player', topic: topicGuess, playerTone: evalRes.tone, outcome: evalRes.outcome, summary: q.slice(0, 80) });
  if (m.convo.turns.length > 16) m.convo.turns.shift();
  m.convo.lastTopic = topicGuess;
  m.convo.count++;

  m.memories.push({
    day, type: 'player_talk', cause: `spoke with you about ${topicGuess}`, emotion: evalRes.emotion,
    valence: evalRes.outcome === 'warm' || evalRes.outcome === 'agree' || evalRes.outcome === 'help' ? 0.25 : evalRes.outcome === 'angry' || evalRes.outcome === 'refuse' ? -0.3 : 0,
    byPlayer: true,
  });
  if (m.memories.length > 24) m.memories.shift();

  return {
    text, outcome: evalRes.outcome, emotion: evalRes.emotion, intensity: m.emotion.intensity,
    topic: topicGuess, playerTrust: m.opinions.playerTrust,
    stateSnapshot: { name: m.name, age: m.age, town: m.town, job: econ.job, employer: econ.employerName, wage: econ.wage, rent: econ.rent, savings: econ.savings, stance: m.cosmology.stance, plan: m.plan.activity, moodV: m.mood.v },
  };
}

let _sliceCursor = 0;
export function tickCitizenMinds(G, npcs = [], playerPos = null, opts = {}) {
  const list = Array.isArray(npcs) ? npcs : [];
  const total = list.length;
  if (!total) return 0;
  const maxPerTick = opts.maxPerTick ?? 18;
  let updated = 0;
  for (let i = 0; i < total && updated < maxPerTick; i++) {
    const idx = (_sliceCursor + i) % total;
    const n = list[idx];
    if (!n) continue;
    const d = (playerPos && n.pos) ? Math.hypot(n.pos.x - playerPos.x, n.pos.z - playerPos.z) : 100;
    if (d > 22 && updated >= Math.floor(maxPerTick * 0.6)) continue;
    const m = ensureCitizenMind(G, n, n.p);
    planCitizenDay(G, m, { person: n.p });
    updated++;
  }
  _sliceCursor = (_sliceCursor + Math.max(1, updated)) % Math.max(1, total);
  return updated;
}

export function serializeCitizenMinds() {
  const out = { v: VERSION, minds: {} };
  for (const [id, m] of _minds.entries()) {
    out.minds[id] = {
      name: m.name, age: m.age, role: m.role, town: m.town, party: m.party,
      register: m.register, ocean: m.ocean, politicsInterest: m.politicsInterest,
      needs: m.needs, cosmology: m.cosmology, mood: m.mood, emotion: m.emotion,
      opinions: m.opinions, plan: m.plan,
      memories: m.memories.slice(-16),
      convo: { turns: m.convo.turns.slice(-12), lastTopic: m.convo.lastTopic, count: m.convo.count, recentLines: m.convo.recentLines.slice(-24) },
    };
  }
  return out;
}

export function restoreCitizenMinds(G, data = null) {
  if (G?.seed?.people) repairSaveFaces(G.seed.people);
  _minds.clear();
  const src = data || G?.career?.s?.citizenMinds;
  if (!src || typeof src !== 'object' || !src.minds) return 0;
  let count = 0;
  for (const [id, saved] of Object.entries(src.minds)) {
    const m = ensureCitizenMind(G, id, { name: saved.name, age: saved.age, role: saved.role, town: saved.town, party: saved.party });
    if (saved.ocean) m.ocean = { ...m.ocean, ...saved.ocean };
    if (saved.needs) m.needs = { ...m.needs, ...saved.needs };
    if (saved.cosmology) m.cosmology = { ...m.cosmology, ...saved.cosmology };
    if (saved.mood) m.mood = { ...m.mood, ...saved.mood };
    if (saved.emotion) m.emotion = { ...m.emotion, ...saved.emotion };
    if (saved.opinions) m.opinions = { ...m.opinions, ...saved.opinions };
    if (saved.plan) m.plan = { ...m.plan, ...saved.plan };
    if (Array.isArray(saved.memories)) m.memories = saved.memories.slice(-24);
    if (saved.convo) m.convo = { ...m.convo, ...saved.convo, recentLines: saved.convo.recentLines || [], turns: saved.convo.turns || [] };
    if (saved.register) m.register = saved.register;
    if (saved.politicsInterest != null) m.politicsInterest = saved.politicsInterest;
    count++;
  }
  return count;
}

export function persistCitizenMinds(G) {
  if (G?.career?.s) G.career.s.citizenMinds = serializeCitizenMinds();
}

export function getCitizenMind(id) { return _minds.get(String(id)) || null; }
export function clearCitizenMinds() { _minds.clear(); }

export function repairSaveFaces(peopleList) {
  if (!Array.isArray(peopleList)) return { scanned: 0, backfilled: 0, deduped: 0 };
  const seen = new Set();
  let scanned = 0, backfilled = 0, deduped = 0;
  for (let i = 0; i < peopleList.length; i++) {
    const p = peopleList[i];
    if (!p || !Array.isArray(p.look)) continue;
    scanned++;
    const L = p.look;
    const id = String(p.id ?? p.name ?? i);
    const fem = !!L[6];
    const age = L[18] ?? 0.4;
    const missing = L[12] == null || L[13] == null || L[14] == null || L[15] == null || L[16] == null || L[17] == null;
    const sigOf = (a) => [a[12], a[13], a[14], a[15], a[16], a[17]].map((v) => Number(v ?? 0).toFixed(4)).join(',');
    if (missing) {
      const fp = faceProfileOf('repair:' + id + ':' + i, { fem, age, uniformed: !!L[29] });
      L[12] = +fp.skullW.toFixed(4);
      L[13] = +fp.jawW.toFixed(4);
      L[14] = +fp.browH.toFixed(4);
      L[15] = +fp.noseL.toFixed(4);
      L[16] = +fp.lipF.toFixed(4);
      L[17] = +fp.cheek.toFixed(4);
      if (L[18] == null) L[18] = +fp.age.toFixed(4);
      backfilled++;
    }
    let sig = sigOf(L);
    if (seen.has(sig)) {
      const fp = faceProfileOf('dedup:' + id + ':' + i, { fem, age, uniformed: !!L[29] });
      L[12] = +fp.skullW.toFixed(4);
      L[13] = +fp.jawW.toFixed(4);
      L[14] = +fp.browH.toFixed(4);
      L[15] = +fp.noseL.toFixed(4);
      L[16] = +fp.lipF.toFixed(4);
      L[17] = +fp.cheek.toFixed(4);
      sig = sigOf(L);
      deduped++;
    }
    seen.add(sig);
  }
  return { scanned, backfilled, deduped };
}
