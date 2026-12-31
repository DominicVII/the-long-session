// Deep organic military & naval operations simulation (pure JS: no THREE, no DOM, no Math.random, no fixed outcomes).
// Grounded in US military & naval doctrine:
// - AR 600-25 (Salutes, Honors, Courtesy & Bugle Calls), AR 600-8-19 (Enlisted Promotions), DAFI 36-2502
// - OPNAVINST 3120.32D (SORM: 4-hour Watch Bills with Dog Watches, Deck Division duties, Quarterdeck/OOD)
// - BUPERSINST 1430.16G (Navy Enlisted Ratings & Advancement) & NAVPERS 1306-102 (Sea/Shore Flow Rotation)
// - Manual for Courts-Martial / UCMJ (Articles 15, 86, 92, 113, 134) & CJCSI 3401.02B (SORTS/DRRS C-1..C-4 Readiness)
import { clamp, hashStr } from '../util.js';
import { UNITS, BASE_NAME, NAVY_YARD_NAME, AIR_BASE_NAME } from './commands.js';

// Deterministic seeded float in [0, 1) — never uses Math.random
export function det01(key) {
  return (hashStr(String(key)) % 100000) / 100000;
}

// US Navy Enlisted Ratings (BUPERSINST 1430.16G)
export const NAVY_RATINGS = {
  BM: { code: 'BM', name: "Boatswain's Mate", div: 'Deck Division (1st Div)', duty: 'line handling, rigging, and small-boat ops' },
  QM: { code: 'QM', name: 'Quartermaster', div: 'Navigation Division', duty: 'quarterdeck log, charts, and pilotage' },
  GM: { code: 'GM', name: "Gunner's Mate", div: 'Weapons Division', duty: 'ordnance, small arms, and deck guns' },
  EM: { code: 'EM', name: "Electrician's Mate", div: 'Engineering Division', duty: 'shipboard power and shore-power hookups' },
  MM: { code: 'MM', name: "Machinist's Mate", div: 'Engineering Division', duty: 'propulsion, boilers, and drydock shafting' },
  HM: { code: 'HM', name: 'Hospital Corpsman', div: 'Medical Department', duty: 'sick bay, triage, and fleet sanitation' },
  OS: { code: 'OS', name: 'Operations Specialist', div: 'Operations Division', duty: 'harbor plot, radar, and tactical comms' },
  YN: { code: 'YN', name: 'Yeoman', div: 'Admin Division', duty: 'watch bills, service records, and Captain\u2019s Mast dockets' },
  CS: { code: 'CS', name: 'Culinary Specialist', div: 'Supply Division', duty: 'galley mess and watch rations' },
  MA: { code: 'MA', name: 'Master-at-Arms', div: 'Security Division', duty: 'gate security, brow watch, and brig discipline' },
};
export const NAVY_RATING_KEYS = Object.keys(NAVY_RATINGS);

// Real US Pay Grade Ladders (Title 10 U.S.C.)
export const PAY_GRADES = {
  army: {
    enl: ['E-1 PVT', 'E-2 PV2', 'E-3 PFC', 'E-4 CPL', 'E-5 SGT', 'E-6 SSG', 'E-7 SFC', 'E-8 MSG', 'E-9 SGM'],
    off: ['O-1 2LT', 'O-2 1LT', 'O-3 CPT', 'O-4 MAJ', 'O-5 LTC', 'O-6 COL', 'O-7 BG', 'O-8 MG', 'O-9 LTG', 'O-10 GEN'],
  },
  navy: {
    enl: ['E-1 SR', 'E-2 SA', 'E-3 SN', 'E-4 PO3', 'E-5 PO2', 'E-6 PO1', 'E-7 CPO', 'E-8 SCPO', 'E-9 MCPO'],
    off: ['O-1 ENS', 'O-2 LTJG', 'O-3 LT', 'O-4 LCDR', 'O-5 CDR', 'O-6 CAPT', 'O-7 RDML', 'O-8 RADM', 'O-9 VADM', 'O-10 ADM'],
  },
  air: {
    enl: ['E-1 AB', 'E-2 Amn', 'E-3 A1C', 'E-4 SrA', 'E-5 SSgt', 'E-6 TSgt', 'E-7 MSgt', 'E-8 SMSgt', 'E-9 CMSgt'],
    off: ['O-1 2d Lt', 'O-2 1st Lt', 'O-3 Capt', 'O-4 Maj', 'O-5 Lt Col', 'O-6 Col', 'O-7 Brig Gen', 'O-8 Maj Gen', 'O-9 Lt Gen', 'O-10 Gen'],
  },
};

export function formatNavalRate(gradeIndex, ratingCode) {
  const g = clamp(gradeIndex | 0, 1, 9);
  const rc = NAVY_RATINGS[ratingCode] ? ratingCode : 'BM';
  if (g === 1) return 'SR';
  if (g === 2) return rc + 'SA';
  if (g === 3) return rc + 'SN';
  if (g === 4) return rc + '3';
  if (g === 5) return rc + '2';
  if (g === 6) return rc + '1';
  if (g === 7) return rc + 'C';
  if (g === 8) return rc + 'CS';
  return rc + 'CM';
}

// US Navy 4-Hour Watch Bill with Dog Watches (OPNAVINST 3120.32D SORM)
export const NAVY_WATCHES = [
  { id: 'mid', name: 'Midwatch', start: 0, end: 4, bells: 8 },
  { id: 'morning', name: 'Morning Watch', start: 4, end: 8, bells: 8 },
  { id: 'forenoon', name: 'Forenoon Watch', start: 8, end: 12, bells: 8 },
  { id: 'afternoon', name: 'Afternoon Watch', start: 12, end: 16, bells: 8 },
  { id: 'dog1', name: 'First Dog Watch', start: 16, end: 18, bells: 4 },
  { id: 'dog2', name: 'Second Dog Watch', start: 18, end: 20, bells: 4 },
  { id: 'first', name: 'First Watch', start: 20, end: 24, bells: 8 },
];

export const WATCH_STATIONS = [
  { code: 'OOD', title: 'Officer of the Deck', loc: 'quarterdeck', officer: true },
  { code: 'JOOD', title: 'Junior Officer of the Deck', loc: 'quarterdeck', officer: true },
  { code: 'BMOW', title: "Boatswain's Mate of the Watch", loc: 'pier', officer: false },
  { code: 'QMOW', title: 'Quartermaster of the Watch', loc: 'quarterdeck', officer: false },
  { code: 'POOW', title: 'Petty Officer of the Watch (Brow)', loc: 'pier', officer: false },
  { code: 'EOOW', title: 'Engineering Watch', loc: 'drydock', officer: false },
  { code: 'SENTRY', title: 'Gate & Harbor Security Watch', loc: 'gate', officer: false },
];

export const DECK_DIV_DUTIES = [
  'doubling up mooring lines and checking chafing gear',
  'chipping rust and priming topside stanchions',
  'running freshwater washdown along the wharf apron',
  'inspecting ground tackle, anchor chain, and bollards',
  'overhauling small-boat davit falls and blocks',
  'sounding drydock caisson bilges and keel blocks',
];

export const UCMJ_ARTICLES = [
  { art: 'Art. 86', title: 'Absence Without Leave / Late to Muster', maxDays: 7, moraleHit: 6 },
  { art: 'Art. 92', title: 'Failure to Obey Lawful Order', maxDays: 10, moraleHit: 9 },
  { art: 'Art. 113', title: 'Misbehavior of Sentinel on Watch', maxDays: 14, moraleHit: 12 },
  { art: 'Art. 134', title: 'Conduct Prejudicial to Good Order and Discipline', maxDays: 7, moraleHit: 7 },
];

export const INJURY_TYPES = [
  { type: 'PT ankle sprain', severity: 'light', days: 4 },
  { type: 'range recoil shoulder strain', severity: 'light', days: 5 },
  { type: 'wet-deck hawser laceration', severity: 'moderate', days: 8 },
  { type: 'motor pool wrench contusion', severity: 'light', days: 4 },
  { type: 'heat exhaustion during forced march', severity: 'moderate', days: 6 },
];

export function currentNavyWatch(hour) {
  const h = ((hour % 24) + 24) % 24;
  for (const w of NAVY_WATCHES) {
    if (h >= w.start && h < w.end) return w;
  }
  return NAVY_WATCHES[0];
}

// Daily Schedule Rhythm per Branch (AR 600-25 / SORM / Air Force Cadet Wing)
export function dailyScheduleBlock(branch, hour) {
  const h = ((hour % 24) + 24) % 24;
  if (branch === 'navy') {
    const w = currentNavyWatch(h);
    if (h >= 6 && h < 6.5) return { code: 'reveille', label: 'Reveille & Sweepers', area: 'quarters', bugle: 'reveille', watch: w };
    if (h >= 6.5 && h < 7.5) return { code: 'chow_am', label: 'Morning Mess', area: 'quarters', bugle: 'mess', watch: w };
    if (h >= 7.5 && h < 8.5) return { code: 'quarters', label: 'Morning Quarters & Colors (0800)', area: 'parade', bugle: 'colors', watch: w };
    if (h >= 8.5 && h < 11.5) return { code: 'turn_to', label: 'Turn To — Deck Division & Drydock Ops', area: 'pier', watch: w };
    if (h >= 11.5 && h < 13) return { code: 'chow_noon', label: 'Noon Mess & Pipe Down', area: 'quarters', bugle: 'mess', watch: w };
    if (h >= 13 && h < 16.5) return { code: 'drill_ops', label: 'Seamanship, Refit & Harbor Patrols', area: 'drydock', watch: w };
    if (h >= 16.5 && h < 17.5) return { code: 'retreat', label: 'Evening Colors & Liberty Call', area: 'parade', bugle: 'retreat', watch: w };
    if (h >= 17.5 && h < 21.5) return { code: 'liberty', label: 'Evening Liberty & Dog Watches', area: 'hq', watch: w };
    return { code: 'taps', label: 'Taps & Night Watch Bill', area: 'watch', bugle: h >= 22 && h < 22.5 ? 'taps' : null, watch: w };
  }
  if (branch === 'air') {
    if (h >= 6 && h < 6.5) return { code: 'reveille', label: 'Reveille & Squadron Muster', area: 'parade', bugle: 'reveille' };
    if (h >= 6.5 && h < 7.5) return { code: 'pt', label: 'Morning Conditioning & PT', area: 'parade', marching: true };
    if (h >= 7.5 && h < 8.5) return { code: 'chow_am', label: 'Morning Mess & Flight Brief', area: 'quarters', bugle: 'mess' };
    if (h >= 8.5 && h < 12) return { code: 'training', label: 'Aeronautics, Navigation & Wing Sorties', area: 'hq' };
    if (h >= 12 && h < 13) return { code: 'chow_noon', label: 'Noon Meal Formation', area: 'parade', bugle: 'mess', marching: true };
    if (h >= 13 && h < 16.5) return { code: 'duty', label: 'Squadron Ops & Tactical Drill', area: 'parade' };
    if (h >= 16.5 && h < 17.5) return { code: 'retreat', label: 'Retreat & Lowering the Colors', area: 'parade', bugle: 'retreat' };
    if (h >= 17.5 && h < 21.5) return { code: 'liberty', label: 'Evening Study & Squadron Liberty', area: 'quarters' };
    return { code: 'taps', label: 'Taps & Wing Staff Duty', area: 'watch', bugle: h >= 22 && h < 22.5 ? 'taps' : null };
  }
  // Army (Fort Steadfast)
  if (h >= 6 && h < 6.5) return { code: 'reveille', label: 'Reveille & First Call', area: 'parade', bugle: 'reveille' };
  if (h >= 6.5 && h < 7.5) return { code: 'pt', label: 'Unit Physical Training (PT)', area: 'parade', marching: true };
  if (h >= 7.5 && h < 8.5) return { code: 'chow_am', label: 'Morning Chow & Accountability', area: 'quarters', bugle: 'mess' };
  if (h >= 8.5 && h < 11.5) return { code: 'training', label: 'Range Qualification & Tactical Field Drill', area: 'range' };
  if (h >= 11.5 && h < 13) return { code: 'chow_noon', label: 'Noon Chow', area: 'quarters', bugle: 'mess' };
  if (h >= 13 && h < 16.5) return { code: 'duty', label: 'Motor Pool PMCS & Garrison Duty', area: 'motor' };
  if (h >= 16.5 && h < 17.5) return { code: 'retreat', label: 'Retreat & To the Color', area: 'parade', bugle: 'retreat' };
  if (h >= 17.5 && h < 21) return { code: 'liberty', label: 'Evening Chow & Post Liberty', area: 'quarters' };
  if (h >= 21 && h < 22) return { code: 'tattoo', label: 'Tattoo & Barracks Inspection', area: 'quarters' };
  return { code: 'taps', label: 'Taps & Night Guard Relief', area: 'watch', bugle: h >= 22 && h < 22.5 ? 'taps' : null };
}

export function ensureMilOps(G) {
  const s = G?.career?.s;
  if (!s) return null;
  if (!s.milOps || typeof s.milOps !== 'object') {
    s.milOps = {
      v: 1,
      lastDay: s.day || 1,
      lastWatchIdx: -1,
      members: {},
      ucmjLog: [],
      boardLog: [],
      rotationLog: [],
      defenseReadiness: 75,
    };
  }
  const M = s.milOps;
  if (!M.members || typeof M.members !== 'object') M.members = {};
  if (!Array.isArray(M.ucmjLog)) M.ucmjLog = [];
  if (!Array.isArray(M.boardLog)) M.boardLog = [];
  if (!Array.isArray(M.rotationLog)) M.rotationLog = [];
  return M;
}

const ARMY_OFF_RANKS = ['Lieutenant', 'Captain', 'Major', 'Lieutenant Colonel', 'Colonel'];
const NAVY_OFF_RANKS = ['Ensign', 'Lieutenant (jg)', 'Lieutenant', 'Lieutenant Commander', 'Commander', 'Captain'];
const AIR_OFF_RANKS = ['Lieutenant', 'Captain', 'Major', 'Lieutenant Colonel', 'Colonel'];

function rankLadderFor(branch) {
  return branch === 'navy' ? NAVY_OFF_RANKS : branch === 'air' ? AIR_OFF_RANKS : ARMY_OFF_RANKS;
}

export function memberStateOf(M, st, day = 1) {
  if (!M || !st) return null;
  const id = String(st.id || st.name);
  let rec = M.members[id];
  if (!rec) {
    const branch = UNITS[st.unit?.k]?.b || (st.acad === 'naval' ? 'navy' : st.acad === 'air' ? 'air' : 'army');
    const h0 = det01('init:' + id);
    const h1 = det01('init2:' + id);
    const h2 = det01('init3:' + id);
    const since = st.path?.since || Math.max(1, day - Math.floor(30 + h0 * 180));
    const rating = branch === 'navy' ? NAVY_RATING_KEYS[hashStr('rate:' + id) % NAVY_RATING_KEYS.length] : null;
    const seaDefault = branch === 'navy' && (st.unit?.k === 'line_navy' || st.unit?.k === 'sub' || st.unit?.k === 'raider');
    const tourLen = seaDefault ? 360 : 270;
    rec = M.members[id] = {
      id,
      name: st.name,
      branch,
      rating,
      morale: Math.round(64 + h0 * 24),
      fatigue: Math.round(14 + h1 * 24),
      welfare: Math.round(66 + h2 * 22),
      fitness: Math.round(68 + det01('fit:' + id) * 24),
      proficiency: Math.round(62 + det01('prof:' + id) * 28),
      status: 'duty',
      injury: null,
      leave: null,
      restrictedUntilDay: 0,
      extraDutyDays: 0,
      ucmjCount: 0,
      cleanWatches: Math.floor(6 + h1 * 25),
      tigStartDay: since,
      tisStartDay: Math.max(1, since - Math.floor(h2 * 180)),
      lastBoardDay: 0,
      boardResult: null,
      dutyType: branch === 'navy' ? (seaDefault ? 'sea' : 'shore') : 'garrison',
      tourStartDay: since,
      prdDay: since + tourLen,
      lastStepDay: day,
    };
  }
  return rec;
}

// Organic daily evolution: fatigue, morale, welfare, injuries, leave, UCMJ, promotion boards, sea/shore rotation
export function stepMemberDay(M, st, day, weather = 'clear') {
  const rec = memberStateOf(M, st, day);
  if (!rec) return null;
  if (rec.lastStepDay >= day) return rec;
  const badWx = weather === 'rain' || weather === 'storm' || weather === 'snow';
  const branch = rec.branch;
  const startD = Math.max(rec.lastStepDay + 1, day - 14);

  for (let d = startD; d <= day; d++) {
    const r1 = det01('day1:' + rec.id + ':' + d);
    const r2 = det01('day2:' + rec.id + ':' + d);
    const r3 = det01('day3:' + rec.id + ':' + d);
    const r4 = det01('day4:' + rec.id + ':' + d);

    if (rec.injury && d >= rec.injury.recoverDay) {
      rec.injury = null;
      rec.status = 'duty';
      rec.morale = clamp(rec.morale + 5, 10, 100);
    }
    if (rec.leave && d >= rec.leave.untilDay) {
      rec.leave = null;
      rec.status = 'duty';
      rec.fatigue = clamp(rec.fatigue - 28, 5, 100);
      rec.morale = clamp(rec.morale + 14, 10, 100);
      rec.welfare = clamp(rec.welfare + 10, 10, 100);
    }
    if (rec.restrictedUntilDay && d >= rec.restrictedUntilDay) {
      rec.restrictedUntilDay = 0;
      rec.extraDutyDays = 0;
      if (rec.status === 'restricted') rec.status = 'duty';
    }

    if (rec.leave) {
      rec.status = 'leave';
      rec.fatigue = clamp(rec.fatigue - 6, 5, 100);
      rec.morale = clamp(rec.morale + 2, 10, 100);
      continue;
    }
    if (rec.injury) {
      rec.status = rec.injury.severity === 'moderate' ? 'sick_bay' : 'light_duty';
      rec.fatigue = clamp(rec.fatigue - 4, 8, 100);
      rec.welfare = clamp(rec.welfare + 1, 10, 100);
      continue;
    }

    const watchLoad = (rec.dutyType === 'sea' ? 9 : 7) + (badWx ? 4 : 0) + (rec.extraDutyDays > 0 ? 5 : 0);
    const recovery = rec.welfare >= 65 ? 7 : 4;
    rec.fatigue = clamp(rec.fatigue + watchLoad - recovery + Math.round((r1 - 0.5) * 6), 5, 100);
    rec.fitness = clamp(rec.fitness + (rec.fatigue < 70 ? 1 : -1) * (r2 > 0.65 ? 1 : 0), 30, 100);
    rec.proficiency = clamp(rec.proficiency + (rec.fatigue < 75 && rec.morale > 45 ? (r3 > 0.6 ? 1 : 0) : 0), 35, 100);

    const moraleDelta = (rec.fatigue > 72 ? -3 : rec.fatigue < 35 ? 2 : 0) + (badWx ? -1 : 1) + (rec.welfare > 70 ? 1 : -1) + Math.round((r2 - 0.5) * 4);
    rec.morale = clamp(rec.morale + moraleDelta, 10, 100);
    rec.welfare = clamp(rec.welfare + (rec.fatigue > 78 ? -2 : 1) + Math.round((r3 - 0.5) * 2), 15, 100);
    rec.cleanWatches += 1;

    // Emergent injury from fatigue/weather/low fitness — never scripted
    const injuryRisk = (rec.fatigue > 74 ? 0.035 : 0.005) + (badWx ? 0.015 : 0) + (rec.fitness < 50 ? 0.015 : 0);
    if (r1 < injuryRisk && !rec.injury) {
      const inj = INJURY_TYPES[Math.floor(r4 * INJURY_TYPES.length) % INJURY_TYPES.length];
      rec.injury = { type: inj.type, severity: inj.severity, recoverDay: d + inj.days };
      rec.status = inj.severity === 'moderate' ? 'sick_bay' : 'light_duty';
      rec.morale = clamp(rec.morale - 6, 10, 100);
      continue;
    }

    // Emergent UCMJ infraction from low morale / watch fatigue — never scripted
    const ucmjRisk = (rec.morale < 36 ? 0.045 : 0) + (rec.fatigue > 85 ? 0.03 : 0);
    if (ucmjRisk > 0 && r2 < ucmjRisk && !rec.restrictedUntilDay) {
      const art = UCMJ_ARTICLES[Math.floor(r3 * UCMJ_ARTICLES.length) % UCMJ_ARTICLES.length];
      const punishDays = Math.max(3, Math.round(art.maxDays * (0.5 + 0.5 * r4)));
      rec.restrictedUntilDay = d + punishDays;
      rec.extraDutyDays = punishDays;
      rec.ucmjCount += 1;
      rec.status = 'restricted';
      rec.morale = clamp(rec.morale - art.moraleHit, 10, 100);
      rec.cleanWatches = Math.max(0, rec.cleanWatches - 6);
      M.ucmjLog.unshift({ day: d, id: rec.id, name: rec.name, branch, art: art.art, title: art.title, penalty: punishDays + 'd restriction & extra duty (Article 15 / Mast)' });
      if (M.ucmjLog.length > 40) M.ucmjLog.length = 40;
      continue;
    }

    // Emergent earned leave when fatigued and clean record
    if (!rec.restrictedUntilDay && rec.fatigue > 66 && r3 < 0.045) {
      const leaveDays = 3 + Math.floor(r4 * 4);
      rec.leave = { untilDay: d + leaveDays, reason: 'earned liberty & convalescent leave' };
      rec.status = 'leave';
      continue;
    }

    // Naval Sea-Duty & Shore-Duty Rotation (NAVPERS 1306-102)
    if (branch === 'navy' && d >= rec.prdDay) {
      const nextDuty = rec.dutyType === 'sea' ? 'shore' : 'sea';
      const nextLen = nextDuty === 'sea' ? 360 : 270;
      rec.dutyType = nextDuty;
      rec.tourStartDay = d;
      rec.prdDay = d + nextLen;
      rec.morale = clamp(rec.morale + (nextDuty === 'shore' ? 10 : 4), 10, 100);
      rec.fatigue = clamp(rec.fatigue - (nextDuty === 'shore' ? 15 : 5), 5, 100);
      M.rotationLog.unshift({
        day: d, id: rec.id, name: rec.name,
        to: nextDuty === 'sea' ? 'Sea Duty (Home Fleet / Patrol)' : 'Shore Duty (Esopus Navy Yard / Academy)',
        nextPrd: rec.prdDay,
      });
      if (M.rotationLog.length > 30) M.rotationLog.length = 30;
    }

    // Organic Promotion Board (TIG/TIS + performance vs dynamic cutoff — no guaranteed pass)
    if (d - rec.lastBoardDay >= 30 && !rec.restrictedUntilDay) {
      const ladder = rankLadderFor(branch);
      const curIdx = ladder.indexOf(st.rank);
      if (curIdx >= 0 && curIdx < ladder.length - 1) {
        const tigDays = d - rec.tigStartDay;
        const tisDays = d - rec.tisStartDay;
        const needTig = 45 * (curIdx + 1);
        const needTis = 90 * (curIdx + 1);
        if (tigDays >= needTig && tisDays >= needTis) {
          rec.lastBoardDay = d;
          const perfScore = rec.proficiency * 0.40 + rec.morale * 0.20 + rec.fitness * 0.15 + Math.min(25, rec.cleanWatches * 0.5) - rec.ucmjCount * 12;
          const boardCutoff = 62 + curIdx * 6 + Math.round((r4 - 0.5) * 10);
          if (perfScore >= boardCutoff) {
            const newRank = ladder[curIdx + 1];
            st.rank = newRank;
            rec.tigStartDay = d;
            rec.boardResult = 'Selected for ' + newRank;
            rec.morale = clamp(rec.morale + 14, 10, 100);
            M.boardLog.unshift({ day: d, id: rec.id, name: rec.name, branch, result: 'Selected', rank: newRank, score: Math.round(perfScore), cutoff: boardCutoff });
          } else {
            rec.boardResult = 'Passed Over (FOS) — needs stronger proficiency/watch record';
            rec.morale = clamp(rec.morale - 7, 10, 100);
            M.boardLog.unshift({ day: d, id: rec.id, name: rec.name, branch, result: 'FOS', rank: st.rank, score: Math.round(perfScore), cutoff: boardCutoff });
          }
          if (M.boardLog.length > 40) M.boardLog.length = 40;
        }
      }
    }

    rec.status = rec.restrictedUntilDay ? 'restricted' : 'duty';
  }

  rec.lastStepDay = day;
  return rec;
}

// Unit Readiness (CJCSI 3401.02B SORTS / DRRS: C-1 to C-4)
export function unitReadiness(G, unitKey, membersList) {
  const M = ensureMilOps(G);
  const U = UNITS[unitKey];
  const day = G?.career?.s?.day || 1;
  const wx = G?.sky?.wKey || 'clear';
  const list = Array.isArray(membersList) ? membersList : [];
  if (!list.length) {
    return { unitKey, name: U?.n || unitKey, count: 0, present: 0, sick: 0, leave: 0, restricted: 0, P: 40, T: 50, M: 60, S: 80, overall: 52, cRating: 'C-4' };
  }
  let present = 0, sumProf = 0, sumMorale = 0, sumWelfare = 0, sumFit = 0, sick = 0, leave = 0, restricted = 0;
  for (const st of list) {
    const rec = stepMemberDay(M, st, day, wx);
    if (!rec) continue;
    if (rec.status === 'sick_bay') sick++;
    else if (rec.status === 'leave') leave++;
    else {
      present++;
      if (rec.status === 'restricted') restricted++;
    }
    sumProf += rec.proficiency;
    sumMorale += rec.morale;
    sumWelfare += rec.welfare;
    sumFit += rec.fitness;
  }
  const n = list.length;
  const P = Math.round((present / n) * 100);
  const T = Math.round((sumProf / n) * 0.7 + (sumFit / n) * 0.3);
  const Mor = Math.round((sumMorale / n) * 0.6 + (sumWelfare / n) * 0.4 - restricted * 4);
  const S = clamp(Math.round(88 - (wx === 'storm' ? 10 : 0) - restricted * 3), 40, 100);
  const overall = clamp(Math.round(P * 0.30 + T * 0.30 + Mor * 0.25 + S * 0.15), 10, 100);
  const cRating = overall >= 85 ? 'C-1' : overall >= 70 ? 'C-2' : overall >= 55 ? 'C-3' : 'C-4';
  return { unitKey, name: U?.n || unitKey, count: n, present, sick, leave, restricted, P, T, M: clamp(Mor, 10, 100), S, overall, cRating };
}

// Ship & Boat Operations at Esopus Navy Yard Wharf (emergent from watch hour, weather, and readiness)
export function wharfOps(G, day, hour, weather = 'clear', navyReadiness = 78) {
  const h = ((hour % 24) + 24) % 24;
  const w = currentNavyWatch(h);
  const storm = weather === 'storm';
  const refitPct = clamp(42 + Math.floor(((day || 1) * 1.3 + (navyReadiness - 65) * 0.3) % 56), 42, 99);
  const patrolState = storm
    ? 'Storm-secured in Wet Slip West (heavy weather moor)'
    : navyReadiness < 55
      ? 'Moored — engineering & crew readiness stand-down'
      : (h >= 5 && h < 11) || (h >= 14 && h < 20)
        ? 'Underway — Hudson / Esopus river approach patrol'
        : 'Moored at Fitting-Out Finger Pier (15-min standby)';
  const tugState = storm
    ? 'Standing by on double lines at South Quay'
    : (h >= 7 && h < 17)
      ? 'Active — berthing & drydock caisson assist'
      : 'Moored — auxiliary steam banked';
  const launchState = storm
    ? 'Hoisted in davits (small-craft advisory)'
    : (h >= 16.5 && h < 21.5)
      ? 'Running liberty ferry between Navy Yard Pier 1 & Naval Academy Basin'
      : (h >= 7.5 && h < 16.5)
        ? 'Midshipman seamanship shuttle & harbor mail run'
        : 'Secured to Pier 1 boom for night watches';
  return {
    watch: w,
    deckDuty: DECK_DIV_DUTIES[(Math.floor(day || 1) + NAVY_WATCHES.indexOf(w)) % DECK_DIV_DUTIES.length],
    vessels: [
      { id: 'cns_esopus', name: 'CNS Esopus (Frigate)', berth: 'Graving Drydock No. 1', state: 'Refit ' + refitPct + '% — hull plating & propulsion shafting' },
      { id: 'pc12', name: 'PC-12 Sentinel (Patrol Craft)', berth: 'Wet Slip West', state: patrolState },
      { id: 'ytb41', name: 'YTB-41 Esopus (Harbor Tug)', berth: 'Wet Slip East', state: tugState },
      { id: 'launch3', name: 'Liberty Launch No. 3', berth: 'Pier 1 Davits / Quay', state: launchState },
    ],
  };
}

// Watch Bill assignment for Navy officers/sailors on the current 4-hour watch
export function watchBillFor(G, navyList, day, hour) {
  const M = ensureMilOps(G);
  const wx = G?.sky?.wKey || 'clear';
  const w = currentNavyWatch(hour);
  const wIdx = NAVY_WATCHES.indexOf(w);
  const avail = (navyList || []).filter((st) => {
    const rec = stepMemberDay(M, st, day, wx);
    return rec && rec.status !== 'sick_bay' && rec.status !== 'leave';
  });
  const assignments = [];
  for (let i = 0; i < WATCH_STATIONS.length && i < avail.length; i++) {
    const st = avail[(i + (day || 1) + wIdx) % avail.length];
    const rec = M.members[String(st.id || st.name)];
    assignments.push({
      station: WATCH_STATIONS[i],
      member: st,
      rec,
      rate: rec?.rating ? formatNavalRate(5, rec.rating) : st.rank,
    });
  }
  return { watch: w, assignments };
}

// Emergent per-member status & conversation string (reflects real simulated state)
export function memberBrief(M, st, day, hour, weather = 'clear') {
  const rec = stepMemberDay(M, st, day, weather);
  if (!rec) return { doing: 'on duty', statusLine: 'On duty', area: 'hq', rec: null };
  const sched = dailyScheduleBlock(rec.branch, hour);
  if (rec.status === 'sick_bay') {
    return { doing: 'in sick bay recovering from ' + (rec.injury?.type || 'an injury'), statusLine: 'Sick Bay (' + (rec.injury?.type || 'medical') + ')', area: 'hq', rec };
  }
  if (rec.status === 'light_duty') {
    return { doing: 'on light duty at headquarters (' + (rec.injury?.type || 'medical profile') + ')', statusLine: 'Light Duty (' + (rec.injury?.type || 'medical') + ')', area: 'hq', rec };
  }
  if (rec.status === 'leave') {
    return { doing: 'away on earned leave', statusLine: 'On Leave (returns Day ' + (rec.leave?.untilDay || day) + ')', area: 'away', rec };
  }
  if (rec.status === 'restricted') {
    return { doing: 'pulling extra duty under Article 15 restriction (morale ' + rec.morale + '%)', statusLine: 'Restricted / Extra Duty (until Day ' + rec.restrictedUntilDay + ')', area: 'quarters', rec };
  }
  if (rec.branch === 'navy') {
    const w = sched.watch || currentNavyWatch(hour);
    const rate = rec.rating ? NAVY_RATINGS[rec.rating] : null;
    const deckAct = DECK_DIV_DUTIES[(hashStr(rec.id) + Math.floor(hour)) % DECK_DIV_DUTIES.length];
    const doing = sched.code === 'turn_to'
      ? w.name + ' (' + (rec.dutyType === 'sea' ? 'Sea' : 'Shore') + ' tour) — ' + (rate ? rate.div + ': ' : '') + deckAct
      : w.name + ' — ' + sched.label + ' (' + (rec.dutyType === 'sea' ? 'Sea Duty' : 'Shore Duty') + ', PRD Day ' + rec.prdDay + ')';
    return { doing, statusLine: sched.label + ' \u00b7 Morale ' + rec.morale + '% \u00b7 Fatigue ' + rec.fatigue + '%', area: sched.area, rec, sched };
  }
  const doing = sched.label + ' with ' + (st.unit?.n || 'the command') + ' (morale ' + rec.morale + '%, fatigue ' + rec.fatigue + '%)';
  return { doing, statusLine: sched.label + ' \u00b7 Morale ' + rec.morale + '% \u00b7 Fatigue ' + rec.fatigue + '%', area: sched.area, rec, sched };
}

// Aggregate national defense readiness across all installations and feed back into G.career.s
export function nationalDefenseReadiness(G, allPostedList) {
  const M = ensureMilOps(G);
  const byUnit = {};
  for (const st of (allPostedList || [])) {
    if (!st?.unit?.k) continue;
    (byUnit[st.unit.k] ||= []).push(st);
  }
  const unitReports = {};
  let totalScore = 0, count = 0;
  for (const k of Object.keys(UNITS)) {
    if (UNITS[k].where !== BASE_NAME && UNITS[k].where !== NAVY_YARD_NAME && UNITS[k].where !== AIR_BASE_NAME) continue;
    const rep = unitReadiness(G, k, byUnit[k] || []);
    unitReports[k] = rep;
    if (rep.count > 0) { totalScore += rep.overall; count++; }
  }
  const overall = count ? Math.round(totalScore / count) : 65;
  const cRating = overall >= 85 ? 'C-1' : overall >= 70 ? 'C-2' : overall >= 55 ? 'C-3' : 'C-4';
  if (M) {
    M.defenseReadiness = overall;
    M.defenseRating = cRating;
    M.lastDay = G?.career?.s?.day || M.lastDay || 1;
  }
  if (G?.career?.s) {
    G.career.s.defenseReadiness = overall;
    G.career.s.defenseRating = cRating;
  }
  return { overall, cRating, unitReports };
}
