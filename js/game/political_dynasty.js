// Political Family & Dynasty Layer: legislative dynasties, constitutional seat/title succession,
// and foreign court marriage alliances & succession claims.
// Built on top of JUPITER's optional read-only family API (familyOf, ancestors, relationshipOf)
// via soft dynamic import with clean fallback. Zero genealogy built here; nothing scripted.
// Deterministic (0 Math.random), O(n) daily tick, bounded arrays, legacy-save safe.
import { clamp, rng } from '../util.js';

export const DYNASTY_VERSION = 1;
const MAX_LEG_DYNASTIES = 40;
const MAX_MARRIAGES = 24;
const MAX_CLAIMS = 16;
const MAX_SUCCESSION_LOG = 32;

const r2 = (v) => Math.round(v * 100) / 100;
const pk = (a, b) => (a < b ? a + '|' + b : b + '|' + a);

// ---- Soft optional hook into JUPITER's family API (never throws if absent) ----
let _familyApi = null;
let _familyLoadAttempted = false;

export function setFamilyProvider(api) {
  _familyApi = api || null;
  _familyLoadAttempted = true;
}

export async function loadOptionalFamilyApi() {
  if (_familyLoadAttempted) return _familyApi;
  _familyLoadAttempted = true;
  try {
    let mod = null;
    try { mod = await import('./genealogy.js'); } catch { mod = null; }
    if (!mod || typeof mod.familyOf !== 'function') { try { mod = await import('./family.js'); } catch { mod = null; } }
    if (mod && typeof mod.familyOf === 'function') _familyApi = mod;
  } catch {
    _familyApi = null;
  }
  return _familyApi;
}

function getFamilyApi(G) {
  if (G?.genealogy && typeof G.genealogy.familyOf === 'function') return G.genealogy;
  if (G?.familyApi && typeof G.familyApi.familyOf === 'function') return G.familyApi;
  if (_familyApi && typeof _familyApi.familyOf === 'function') return _familyApi;
  return null;
}

function safeFamilyOf(G, id) {
  const api = getFamilyApi(G);
  if (!api || id == null) return null;
  try { return api.familyOf(G, id) || null; } catch { return null; }
}

function safeAncestors(G, id) {
  const api = getFamilyApi(G);
  if (!api || typeof api.ancestors !== 'function' || id == null) return [];
  try { const res = api.ancestors(G, id); return Array.isArray(res) ? res : []; } catch { return []; }
}

function safeSuccessionLine(G, id) {
  const api = getFamilyApi(G);
  if (!api || typeof api.successionLine !== 'function' || id == null) return [];
  try { const res = api.successionLine(G, id); return Array.isArray(res) ? res : []; } catch { return []; }
}

function pickHeir(G, holderId, fam) {
  const ages = new Map();
  for (const x of [...(fam?.children || []), ...(fam?.siblings || []), ...(fam?.parents || []), ...(fam?.cousins || []), fam?.spouse].filter(Boolean)) ages.set(x.id, x.age);
  for (const h of safeSuccessionLine(G, holderId)) {
    const age = ages.has(h.id) ? ages.get(h.id) : null;
    if (age == null || age >= 25) return { id: h.id, name: h.name, age, relation: h.relation, dynastyId: h.dynastyId };
  }
  return (fam?.children || []).find((c) => c && c.alive !== false && (c.age == null || c.age >= 25)) || fam?.spouse || null;
}

function safeRelationshipOf(G, a, b) {
  const api = getFamilyApi(G);
  if (!api || typeof api.relationshipOf !== 'function' || a == null || b == null) return null;
  try { return api.relationshipOf(G, a, b) || null; } catch { return null; }
}

function dynastySalt(G) {
  const s = G?.career?.s;
  const seedNo = G?.seed?.from?.seedNo ?? s?.saveSeed ?? 0;
  return `${seedNo}:${Math.round(s?.approval ?? 60)}:${Math.round(s?.standing ?? 50)}`;
}

function surnameOf(G, person) {
  if (!person) return null;
  const fam = safeFamilyOf(G, person.id);
  if (fam?.surname) return String(fam.surname);
  const parts = String(person.name || '').trim().split(/\s+/);
  return parts.length >= 2 ? parts[parts.length - 1] : parts[0] || null;
}

// ---- State Initialization & Legacy-Save Backfill ----
export function ensurePoliticalDynasties(G) {
  const s = G?.career?.s;
  if (!s) return null;
  const D = (s.dynasty && typeof s.dynasty === 'object') ? s.dynasty : (s.dynasty = {});
  D.v = DYNASTY_VERSION;
  if (!D.legislative || typeof D.legislative !== 'object') D.legislative = {};
  if (!Array.isArray(D.marriages)) D.marriages = [];
  if (!Array.isArray(D.claims)) D.claims = [];
  if (!Array.isArray(D.successions)) D.successions = [];
  if (!Number.isFinite(D.lastDay)) D.lastDay = s.day || 1;

  // Seed legislative dynasties from current seated members if empty
  if (!Object.keys(D.legislative).length) {
    const seats = G.career?.house?.seats || [];
    const counts = new Map();
    for (const st of seats) {
      if (!st || !st.name) continue;
      const sn = surnameOf(G, st);
      if (!sn) continue;
      const rec = counts.get(sn) || { surname: sn, seats: [], states: new Set(), party: st.party || 'IND' };
      rec.seats.push(st);
      if (st.state) rec.states.add(st.state);
      counts.set(sn, rec);
    }
    const sorted = [...counts.values()].sort((a, b) => b.seats.length - a.seats.length).slice(0, MAX_LEG_DYNASTIES);
    for (const item of sorted) {
      const r = rng('dyn:' + item.surname + ':' + dynastySalt(G));
      D.legislative[item.surname] = {
        surname: item.surname,
        party: item.party,
        states: [...item.states].slice(0, 4),
        generations: item.seats.length >= 2 ? 2 : 1,
        seatsHeld: item.seats.length,
        nameRecognition: Math.round(clamp(32 + item.seats.length * 14 + r() * 18, 15, 95)),
        machineStrength: Math.round(clamp(28 + item.seats.length * 12 + r() * 20, 10, 95)),
        notableMembers: item.seats.slice(0, 8).map((x) => ({ id: x.id ?? null, name: x.name, state: x.state || '' })),
      };
    }
  }
  return D;
}

// ---- 1. Legislative Dynasties: Seat Tenure & Election Modifiers ----
export function recordSeatTenure(G, person, state = null) {
  const D = ensurePoliticalDynasties(G);
  if (!D || !person) return null;
  const sn = surnameOf(G, person);
  if (!sn) return null;
  const anc = safeAncestors(G, person.id);
  const existing = D.legislative[sn];
  if (existing) {
    existing.seatsHeld = (existing.seatsHeld || 0) + 1;
    if (anc.length > 0) existing.generations = Math.max(existing.generations || 1, Math.min(6, anc.length + 1));
    existing.nameRecognition = Math.round(clamp(existing.nameRecognition + 6, 10, 98));
    existing.machineStrength = Math.round(clamp(existing.machineStrength + 5, 10, 98));
    if (state && !existing.states.includes(state) && existing.states.length < 4) existing.states.push(state);
    if (!existing.notableMembers.some((m) => m.name === person.name)) {
      existing.notableMembers.unshift({ id: person.id ?? null, name: person.name, state: state || person.state || '' });
      if (existing.notableMembers.length > 8) existing.notableMembers.length = 8;
    }
    return existing;
  }
  const keys = Object.keys(D.legislative);
  if (keys.length >= MAX_LEG_DYNASTIES) {
    // Evict weakest dynasty to stay bounded
    keys.sort((a, b) => (D.legislative[a].machineStrength || 0) - (D.legislative[b].machineStrength || 0));
    delete D.legislative[keys[0]];
  }
  D.legislative[sn] = {
    surname: sn,
    party: person.party || 'IND',
    states: state ? [state] : (person.state ? [person.state] : []),
    generations: Math.max(1, Math.min(5, anc.length + 1)),
    seatsHeld: 1,
    nameRecognition: 38 + Math.min(25, anc.length * 8),
    machineStrength: 34 + Math.min(20, anc.length * 7),
    notableMembers: [{ id: person.id ?? null, name: person.name, state: state || person.state || '' }],
  };
  return D.legislative[sn];
}

export function dynastyElectionBonus(G, candidate, state = null) {
  const D = ensurePoliticalDynasties(G);
  if (!D || !candidate) return { bonus: 0, dynasty: null, ancestorMatch: false };
  const person = typeof candidate === 'object' ? candidate : (G.career?.person?.(candidate) || { id: candidate, name: String(candidate) });
  const sn = surnameOf(G, person);
  const dyn = sn ? D.legislative[sn] : null;
  if (!dyn) return { bonus: 0, dynasty: null, ancestorMatch: false };

  const anc = safeAncestors(G, person.id);
  const ancestorMatch = anc.some((a) => {
    const aName = typeof a === 'string' ? a : a?.name;
    return aName && dyn.notableMembers.some((m) => m.name === aName || (a?.id != null && m.id === a.id));
  });
  const homeMatch = !state || dyn.states.includes(state);
  const raw = ((dyn.nameRecognition - 35) / 280) + ((dyn.machineStrength - 35) / 300)
    + (ancestorMatch ? 0.06 : 0) + (homeMatch ? 0.03 : -0.02);
  return {
    bonus: r2(clamp(raw, -0.08, 0.24)),
    dynasty: dyn,
    ancestorMatch,
  };
}

// ---- 2. Constitutional Succession to Seats & Titles under Republic Law ----
export function resolveSeatSuccession(G, vacancy = {}) {
  const D = ensurePoliticalDynasties(G);
  if (!D) return null;
  const day = G?.career?.s?.day || 1;
  const chamber = vacancy.chamber || 'house'; // 'house' | 'senate' | 'sovereign'
  const holder = vacancy.holder || { id: vacancy.holderId ?? null, name: vacancy.holderName || 'Incumbent', party: vacancy.party || 'IND', state: vacancy.state || 'Esopus' };
  const fam = safeFamilyOf(G, holder.id);
  const r = rng(`succ:${chamber}:${holder.id ?? holder.name}:${day}:${dynastySalt(G)}`);

  // Find eligible family heir/relative if JUPITER's familyOf provides children or spouse
  const heir = pickHeir(G, holder.id, fam);

  let method = 'special_election';
  let winner = null;
  let note = '';

  if (chamber === 'sovereign') {
    const govForm = G?.career?.s?.govForm || G?.career?.s?.docket?.govForm || 'republic';
    if (govForm === 'monarchy' && heir) {
      method = 'hereditary_heir_claim';
      winner = { id: heir.id ?? null, name: heir.name || `Heir of ${holder.name}`, party: holder.party, state: holder.state, relation: 'heir' };
      note = `Constitutional succession recognized ${winner.name} as lawful heir, subject to parliamentary oath.`;
    } else {
      method = 'constitutional_election';
      const dynBonus = heir ? dynastyElectionBonus(G, heir, holder.state).bonus : 0;
      const heirRuns = !!heir && r() < 0.65;
      const heirShare = heirRuns ? clamp(0.46 + dynBonus + (r() - 0.5) * 0.24, 0.22, 0.78) : 0;
      if (heirRuns && heirShare > 0.5) {
        winner = { id: heir.id ?? null, name: heir.name, party: holder.party, state: holder.state, voteShare: Math.round(heirShare * 100) };
        note = `${winner.name} won the constitutional succession vote (${winner.voteShare}%) backed by family name recognition.`;
      } else {
        winner = { id: null, name: `Challenger from ${holder.state || 'the Republic'}`, party: holder.party === 'FED' ? 'COM' : 'FED', state: holder.state, voteShare: Math.round((1 - heirShare) * 100) };
        note = `An independent constitutional contender carried the succession vote (${winner.voteShare}%).`;
      }
    }
  } else if (chamber === 'senate') {
    // Republic law: the Executive names an interim senator from an open field; a special election follows.
    // Family is an advantage (name recognition, donors, party backing), never an entitlement.
    method = 'interim_appointment';
    const field = [];
    if (heir) field.push({ id: heir.id ?? null, name: heir.name, kind: 'political_heir', base: 0.30 + dynastyElectionBonus(G, heir, holder.state).bonus });
    field.push({ id: null, name: `${holder.state || 'State'} party chair`, kind: 'party_figure', base: 0.34 });
    field.push({ id: null, name: `Former ${holder.state || 'State'} attorney general`, kind: 'statewide_official', base: 0.32 });
    field.push({ id: null, name: `Executive's chief of staff`, kind: 'executive_ally', base: 0.28 });
    if (vacancy.playerEndorsed) for (const c of field) if (c.kind === vacancy.playerEndorsed || (vacancy.playerEndorsed === 'heir' && c.kind === 'political_heir')) c.base += 0.10;
    const scored = field.map((c) => ({ ...c, score: c.base + (r() - 0.5) * 0.30 })).sort((a, b) => b.score - a.score);
    const pick = scored[0];
    winner = { id: pick.id, name: pick.name, party: holder.party, state: holder.state, interim: true, path: pick.kind };
    const specialDay = day + 60 + Math.floor(r() * 60);
    D.claims.unshift({ day, kind: 'special_election_scheduled', chamber: 'senate', state: holder.state, onDay: specialDay, interim: winner.name });
    if (D.claims.length > 60) D.claims.length = 60;
    note = `${winner.name} was appointed interim senator for ${holder.state || 'the State'} from an open field of ${field.length}; a special election is set for Day ${specialDay}.`;
  } else {
    // House seat: Special Election under Republic law (never scripted; heir's dynasty bonus competes against challenger)
    method = 'special_election';
    const dynBonus = heir ? dynastyElectionBonus(G, heir, holder.state).bonus : 0;
    const playerBoost = vacancy.playerEndorsed === 'heir' ? 0.08 : vacancy.playerEndorsed === 'challenger' ? -0.08 : 0;
    const heirPct = Math.round(clamp((0.46 + dynBonus + playerBoost + (r() - 0.5) * 0.24) * 100, 24, 76));
    const heirWins = !!heir && heirPct > 50;
    winner = heirWins
      ? { id: heir.id ?? null, name: heir.name, party: holder.party, state: holder.state, voteShare: heirPct }
      : { id: null, name: `Opposition Candidate of ${holder.state || 'the District'}`, party: holder.party === 'FED' ? 'COM' : 'FED', state: holder.state, voteShare: 100 - heirPct };
    note = heirWins
      ? `${winner.name} carried the special election (${heirPct}%) on local dynasty machine strength.`
      : `Opposition challenger won the special election (${100 - heirPct}%), breaking the incumbent family's hold.`;
  }

  if (winner) recordSeatTenure(G, winner, holder.state);
  const rec = { day, chamber, state: holder.state, formerHolder: holder.name, method, winner, note };
  D.successions.unshift(rec);
  if (D.successions.length > MAX_SUCCESSION_LOG) D.successions.length = MAX_SUCCESSION_LOG;
  return rec;
}

// ---- 3. Foreign Court Marriage Alliances & Dynastic Succession Claims ----
export function proposeCourtMarriage(G, nationA, nationB, opts = {}) {
  const D = ensurePoliticalDynasties(G);
  const g = G?.career?.s?.geo;
  if (!D || !g || !nationA || !nationB || nationA === nationB) return { ok: false, line: 'Invalid court pairing.' };
  const day = G.career?.s?.day || 1;
  const relAB = g.rel?.[pk(nationA, nationB)] ?? 0;

  // Check relationshipOf when JUPITER's family API is present and person ids are provided
  if (opts.personAId != null && opts.personBId != null) {
    const kin = safeRelationshipOf(G, opts.personAId, opts.personBId);
    if (kin && /parent|child|sibling/i.test(String(kin.kind || kin))) {
      return { ok: false, line: 'Marriage barred by close kinship under court law.' };
    }
  }

  const r = rng(`marr:${pk(nationA, nationB)}:${day}:${dynastySalt(G)}`);
  const already = D.marriages.some((m) => m.active && ((m.a === nationA && m.b === nationB) || (m.a === nationB && m.b === nationA)));
  if (already) return { ok: false, line: 'A royal or court marriage alliance already links these realms.' };

  const acceptProb = clamp(0.45 + relAB / 160 + (opts.playerBrokered ? 0.16 : 0), 0.10, 0.92);
  const accepted = r() < acceptProb;
  if (!accepted) {
    return { ok: false, line: `The court of ${nationB} declined the marriage overture from ${nationA} (standing ${Math.round(relAB)}).` };
  }

  const leaderA = g.n?.[nationA]?.sim?.leader?.name || `House of ${nationA}`;
  const leaderB = g.n?.[nationB]?.sim?.leader?.name || `House of ${nationB}`;
  const marriage = {
    id: `MAR-${day}-${nationA}-${nationB}`,
    a: nationA,
    b: nationB,
    houseA: opts.houseA || leaderA,
    houseB: opts.houseB || leaderB,
    day,
    active: true,
    relBoost: 12,
    treatyBonus: 0.18,
  };
  D.marriages.unshift(marriage);
  if (D.marriages.length > MAX_MARRIAGES) D.marriages.length = MAX_MARRIAGES;

  // Immediate diplomatic relation shift
  g.rel ||= {};
  g.rel[pk(nationA, nationB)] = r2(clamp((g.rel[pk(nationA, nationB)] ?? 0) + marriage.relBoost, -100, 100));

  // Potential dormant dynastic succession claim (strongest for monarchies/oligarchies)
  const regB = g.n?.[nationB]?.sim?.politics?.regime || '';
  if (/monarchy|oligarchy|directorate/i.test(regB) || r() < 0.4) {
    const claim = {
      id: `CLM-${day}-${nationA}-${nationB}`,
      claimantNation: nationA,
      targetNation: nationB,
      marriageId: marriage.id,
      strength: Math.round(35 + r() * 40),
      day,
      status: 'dormant',
    };
    D.claims.unshift(claim);
    if (D.claims.length > MAX_CLAIMS) D.claims.length = MAX_CLAIMS;
  }

  return { ok: true, marriage, line: `Marriage alliance concluded between ${nationA} (${marriage.houseA}) and ${nationB} (${marriage.houseB}); relations improved by +${marriage.relBoost}.` };
}

export function marriageTreatyBonus(G, a, b) {
  const D = G?.career?.s?.dynasty;
  if (!D || !Array.isArray(D.marriages)) return 0;
  const hit = D.marriages.find((m) => m.active && ((m.a === a && m.b === b) || (m.a === b && m.b === a)));
  return hit ? (hit.treatyBonus || 0.18) : 0;
}

export function successionClaimsOf(G, nationId = null) {
  const D = G?.career?.s?.dynasty;
  if (!D || !Array.isArray(D.claims)) return [];
  return nationId ? D.claims.filter((c) => c.targetNation === nationId || c.claimantNation === nationId) : D.claims.slice();
}

export function tickPoliticalDynasties(G) {
  const D = ensurePoliticalDynasties(G);
  const g = G?.career?.s?.geo;
  if (!D || !g) return null;
  const day = G.career?.s?.day || 1;
  if (D.lastDay === day) return D;
  D.lastDay = day;
  const r = rng('dyntick:' + day + ':' + dynastySalt(G));

  // Gentle organic drift of legislative dynasty machine strength
  for (const dyn of Object.values(D.legislative)) {
    dyn.machineStrength = Math.round(clamp(dyn.machineStrength + (r() - 0.52) * 1.4, 10, 98));
  }

  // Autonomous foreign court marriage overtures between friendly non-warring courts
  const foreignKeys = Object.keys(g.n || {}).filter((k) => k !== 'us' && g.n[k] && !g.n[k].dead);
  if (foreignKeys.length >= 2 && r() < 0.06) {
    const a = foreignKeys[Math.floor(r() * foreignKeys.length)];
    const b = foreignKeys[(foreignKeys.indexOf(a) + 1 + Math.floor(r() * (foreignKeys.length - 1))) % foreignKeys.length];
    const atWar = (g.war || []).some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a));
    if (!atWar && (g.rel?.[pk(a, b)] ?? 0) >= 10) {
      proposeCourtMarriage(G, a, b);
    }
  }
  return D;
}
