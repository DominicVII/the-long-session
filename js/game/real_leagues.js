// Real Leagues: persistent clubs, real world-citizen rosters, jerseys, fields/venues, schedules,
// standings, and box-score results for Football, Baseball, Basketball, Hockey, and Soccer.
// Zero Math.random(): every roster, number, fixture, and simulated score is deterministic from
// world seed + citizen traits + match results. Save-compatible with older saves (hydrates lazily).
import { rng, hashStr, clamp } from '../util.js';
import { STATE_DEF } from './atlasdata.js';
import { teamIdentity } from './leagueid.js';
import { athlete } from './leaguemind.js';
import { shirtNumber } from './leaguesim.js';
import { sexOfName } from './names.js';

export const FIELD_SPORTS = ['football', 'baseball', 'basketball', 'hockey', 'soccer'];
export const ALL_SPORTS = ['football', 'baseball', 'basketball', 'hockey', 'soccer', 'pong'];

export const LEAGUE_META = {
  football: {
    id: 'football', name: 'Republic Football League', short: 'RFL', sportName: 'Football',
    starters: 11, bench: 4,
    positions: ['QB', 'RB', 'WR', 'WR', 'WR', 'TE', 'LT', 'LG', 'C', 'RG', 'RT'],
    benchPos: ['QB', 'RB', 'WR', 'LB'],
    surface: 'Natural Turf Gridiron',
    dimensions: '100 yd × 53.3 yd · 10-yd End Zones · Goalposts',
    markings: 'Yard lines every 5 yds, hash marks, painted club end zones, upright posts',
    homeGames: 8, baseSalary: 4200,
    scoreRange: [7, 38],
  },
  baseball: {
    id: 'baseball', name: 'Republic Baseball League', short: 'RBL', sportName: 'Baseball',
    starters: 9, bench: 4,
    positions: ['P', 'C', '1B', '2B', 'SS', '3B', 'LF', 'CF', 'RF'],
    benchPos: ['P', 'IF', 'OF', 'C'],
    surface: 'Grass Outfield & Clay Diamond',
    dimensions: '90-ft Basepaths · 60.5-ft Pitcher Mound · Outfield Wall',
    markings: 'Infield clay diamond, chalk foul lines, batter boxes, home plate & 3 bags',
    homeGames: 18, baseSalary: 3600,
    scoreRange: [0, 11],
  },
  basketball: {
    id: 'basketball', name: 'Republic Basketball Association', short: 'RBA', sportName: 'Basketball',
    starters: 5, bench: 4,
    positions: ['PG', 'SG', 'SF', 'PF', 'C'],
    benchPos: ['G', 'F', 'G/F', 'C'],
    surface: 'Polished Maple Hardwood Court',
    dimensions: '94 ft × 50 ft · 10-ft Rims · 3-Point Arcs',
    markings: 'Center jump circle, painted keys, free-throw lanes, 3-point arcs & glass backboards',
    homeGames: 16, baseSalary: 4800,
    scoreRange: [64, 118],
  },
  hockey: {
    id: 'hockey', name: 'Republic Hockey League', short: 'RHL', sportName: 'Hockey',
    starters: 6, bench: 4,
    positions: ['G', 'C', 'LW', 'RW', 'LD', 'RD'],
    benchPos: ['G', 'F', 'D', 'F'],
    surface: 'Regulation Ice Rink',
    dimensions: '200 ft × 85 ft · Dasher Boards · Penalty Boxes',
    markings: 'Center red line, two blue lines, 5 faceoff circles, goal creases & netted cages',
    homeGames: 16, baseSalary: 4100,
    scoreRange: [0, 7],
  },
  soccer: {
    id: 'soccer', name: 'Republic Soccer League', short: 'RSL', sportName: 'Soccer',
    starters: 11, bench: 4,
    positions: ['GK', 'LB', 'CB', 'CB', 'RB', 'LM', 'CM', 'CM', 'RM', 'ST', 'ST'],
    benchPos: ['GK', 'DF', 'MF', 'FW'],
    surface: 'Mowed Grass Pitch',
    dimensions: '110 yd × 70 yd · Penalty Boxes · 8×24-ft Goals',
    markings: 'Touchlines, halfway line, 10-yd center circle, 18-yd & 6-yd boxes, penalty spots, corner arcs',
    homeGames: 14, baseSalary: 3900,
    scoreRange: [0, 5],
  },
  pong: {
    id: 'pong', name: 'Republic Pong League', short: 'RPL', sportName: 'Pong',
    starters: 2, bench: 2,
    positions: ['P1', 'P2'],
    benchPos: ['SUB', 'SUB'],
    surface: 'Kings Bend Court',
    dimensions: 'Regulation Court · Center Net · Service Boxes',
    markings: 'Court baselines, center divider, club baseline banners & scoreboard',
    homeGames: 12, baseSalary: 2800,
    scoreRange: [0, 11],
  },
};

export const ACADEMY_CLUBS = [
  {
    id: 'acad:college', acad: 'college', kitId: 'mc-gen', name: 'Military College Generals',
    nick: 'Generals', short: 'GEN', state: 'Military College', ground: 'The Military College Stadium',
    venueId: 'collegiate', cols: ['#9b2335', '#f3e3b0', '#d4af37'], pattern: 'hoop',
    title: 'Cdt.', coachTitle: 'Maj. ', capacity: 6400,
  },
  {
    id: 'acad:naval', acad: 'naval', kitId: 'mc-adm', name: 'Naval Academy Admirals',
    nick: 'Admirals', short: 'ADM', state: 'Naval Academy', ground: 'The Naval Academy Stadium',
    venueId: 'naval-field', cols: ['#0c172c', '#d4af37', '#f7f3e8'], pattern: 'admiral5',
    title: 'Mid.', coachTitle: 'Cmdr. ', capacity: 5800,
  },
  {
    id: 'acad:airforce', acad: 'airforce', kitId: 'mc-avi', name: 'Air Force Academy Aviators',
    nick: 'Aviators', short: 'AVI', state: 'Air Force Academy', ground: 'The Air Force Academy Stadium',
    venueId: 'air-field', cols: ['#1c3f6e', '#c4ccd6', '#d4af37'], pattern: 'sash',
    title: 'C/', coachTitle: 'Lt. Col. ', capacity: 5200,
  },
];

const PATS = ['stripes', 'sash', 'hoop', 'sleeves', 'halves'];
const CITIZEN_FIRSTS = [
  'Arthur', 'Henry', 'Marcus', 'Samuel', 'Theodore', 'Walter', 'Edward', 'George',
  'Charles', 'Thomas', 'Joseph', 'Albert', 'Frederick', 'William', 'James', 'Robert',
  'Frank', 'Louis', 'Peter', 'John', 'Daniel', 'David', 'Paul', 'Philip', 'Victor',
  'Pieter', 'Willem', 'Hendrik', 'Cornelis', 'Dirk', 'Bram', 'Joost', 'Caleb', 'Silas',
  'Ezra', 'Gideon', 'Hollis', 'Clarence', 'Harold', 'Leonard', 'Floyd', 'Stanley',
  'Anders', 'Nils', 'Emil', 'Knut', 'Owen', 'Hugh', 'grant', 'Martin', 'Raymond', 'Calvin',
].map((s) => s[0].toUpperCase() + s.slice(1));
const CITIZEN_LASTS = [
  'Van Tassel', 'De Peyster', 'Kip', 'Schuyler', 'Bleecker', 'Ten Eyck', 'Rensselaer',
  'Cortlandt', 'Beekman', 'Stuyvesant', 'Livingston', 'DeWitt', 'Hasbrouck', 'Hardenbergh',
  'Verplanck', 'Kowalski', 'Okafor', 'Delacroix', 'Sterling', 'Pendleton', 'Morrow',
  'Whitaker', 'Alder', 'Hollis', 'Larkin', 'Sorrell', 'Dalton', 'Kincaid', 'Reyes',
  'Hale', 'Tanaka', 'Ferreira', 'Mercer', 'Caldwell', 'Bramwell', 'Pemberton', 'Redmond',
  'Sinclair', 'Thornton', 'Vance', 'Bakker', 'Visser', 'Smit', 'Mulder', 'Dekker',
  'Brouwer', 'Kuiper', 'Whitcomb', 'Pratt', 'Endicott', 'Holloway', 'Brewster', 'Cabot',
];
const CITIZEN_JOBS = [
  'Athlete', 'Merchant', 'Dockworker', 'Clerk', 'Carpenter', 'Machinist',
  'Printer', 'Farmer', 'Mason', 'Shipwright', 'Bookkeeper', 'Blacksmith', 'Millwright',
];

function shortOf(s) {
  return String(s || 'CLB').split(' ').pop().slice(0, 3).toUpperCase();
}

// Ensure G.seed.npcs holds enough real named citizens so every team across all leagues
// fields real named citizens of this world (zero anonymous placeholders).
export function ensureAthletePool(G, minMen = 260) {
  G.seed ||= {};
  G.seed.npcs ||= [];
  const npcs = G.seed.npcs;
  const seen = new Set(npcs.map((p) => p?.name).filter(Boolean));
  const isEligible = (name) => {
    if (!name || !/^\S+ \S+/.test(name)) return false;
    if (/^(Dominic|Cadet|Midshipman|The|Mrs\.?|Ms\.?|Miss|Sister|Mother) /.test(name)) return false;
    const bare = name.replace(/^(Dr\.|Rev\.|Sen\.|Rep\.|Capt\.|Col\.|Maj\.|Lt\.|Sgt\.|Prof\.|Judge) /, '');
    return sexOfName(bare) !== 1;
  };
  let eligible = npcs.filter((p) => isEligible(p?.name)).map((p) => p.name);
  if (eligible.length < minMen) {
    const states = (G.seed.states || STATE_DEF).map((s) => s.n);
    const r = rng('real-leagues-citizens:' + (G.seed.id || 1));
    let tries = 0;
    while (eligible.length < minMen && tries < 4000) {
      tries++;
      const fn = CITIZEN_FIRSTS[Math.floor(r() * CITIZEN_FIRSTS.length)];
      const ln = CITIZEN_LASTS[Math.floor(r() * CITIZEN_LASTS.length)];
      const nm = fn + ' ' + ln;
      if (seen.has(nm) || !isEligible(nm)) continue;
      seen.add(nm);
      const st = states[Math.floor(r() * states.length)] || 'Nieuw Oranje';
      const job = CITIZEN_JOBS[Math.floor(r() * CITIZEN_JOBS.length)];
      npcs.push({ id: 'cit-ath-' + npcs.length, name: nm, role: job, state: st, age: 19 + Math.floor(r() * 14), citizen: true });
      eligible.push(nm);
    }
  }
  return [...new Set(eligible)];
}

function ratingOf(name, sport) {
  const a = athlete(name);
  let v = 0.5;
  if (sport === 'football') v = a.spd * 0.28 + a.pow * 0.26 + a.iq * 0.22 + a.hands * 0.14 + a.def * 0.10;
  else if (sport === 'baseball') v = a.eye * 0.28 + a.acc * 0.24 + a.pow * 0.22 + a.hands * 0.14 + a.spd * 0.12;
  else if (sport === 'basketball') v = a.acc * 0.28 + a.spd * 0.24 + a.iq * 0.22 + a.def * 0.14 + a.reflex * 0.12;
  else if (sport === 'hockey') v = a.spd * 0.26 + a.reflex * 0.24 + a.pow * 0.20 + a.acc * 0.16 + a.def * 0.14;
  else v = a.spd * 0.28 + a.iq * 0.24 + a.acc * 0.22 + a.def * 0.14 + a.reflex * 0.12;
  return Math.round(clamp(56 + v * 40, 58, 96));
}

function jerseyNumFor(sport, idx, name, used) {
  if (sport === 'football' || sport === 'baseball' || sport === 'basketball' || sport === 'hockey') {
    const base = shirtNumber(sport, idx, 0, name);
    if (!used.has(base)) { used.add(base); return base; }
  }
  const max = sport === 'football' ? 99 : sport === 'soccer' ? 30 : 45;
  const h = hashStr(sport + ':' + name + ':' + idx);
  for (let t = 0; t < max; t++) {
    const v = 1 + ((h + t) % max);
    if (!used.has(v)) { used.add(v); return v; }
  }
  return idx + 1;
}

function stateList(G) {
  const s = G?.seed?.states;
  return (Array.isArray(s) && s.length ? s : STATE_DEF).map((x) => x.n);
}

function rootStore(G) {
  G.career ||= { s: { day: 1 } };
  G.career.s ||= { day: 1 };
  const s = G.career.s;
  const store = (s.realLeagues ||= { v: 1, leagues: {}, lastDay: 0 });
  store.leagues ||= {};
  return store;
}

function buildClubSpec(st, idx) {
  const I = teamIdentity(st);
  const cols = I.cols || ['#2f6db3', '#f3efe4', '#d4af37'];
  const isKings = st === 'Nieuw Oranje';
  return {
    id: st,
    state: st,
    name: st + ' ' + I.nick,
    nick: I.nick,
    short: shortOf(st),
    ground: I.ground,
    venueId: isKings ? 'grand' : 'host:' + st,
    cols,
    col: cols[0],
    pattern: isKings ? 'sleeves' : PATS[idx % PATS.length],
    motto: I.motto || '',
    style: I.style || 'brick',
    capacity: isKings ? 18500 : 8500 + (hashStr(st) % 70) * 100,
    isAcademy: false,
  };
}

function buildRosterForClub(G, sport, club, pool, usedInLeague, enrolledByAcad) {
  const meta = LEAGUE_META[sport];
  const r = rng('rl-roster:' + sport + ':' + club.id + ':' + (G.seed?.id || 1));
  const total = meta.starters + meta.bench;
  const roster = [];
  const nums = new Set();

  const pickName = () => {
    if (club.isAcademy && enrolledByAcad[club.acad]?.length) {
      const list = enrolledByAcad[club.acad];
      for (let i = 0; i < list.length; i++) {
        const cand = list[i];
        if (!usedInLeague.has(cand)) { usedInLeague.add(cand); return cand; }
      }
    }
    // Prefer citizens from this club's home state first
    const byState = (G.seed?.npcs || []).filter((p) => p?.state === club.state && pool.includes(p.name) && !usedInLeague.has(p.name));
    if (byState.length) {
      const chosen = byState[Math.floor(r() * byState.length)].name;
      usedInLeague.add(chosen);
      return chosen;
    }
    const avail = pool.filter((nm) => !usedInLeague.has(nm));
    if (avail.length) {
      const chosen = avail[Math.floor(r() * avail.length)];
      usedInLeague.add(chosen);
      return chosen;
    }
    // Fallback: reuse from pool deterministically if league > pool size
    return pool[Math.floor(r() * pool.length)];
  };

  for (let i = 0; i < total; i++) {
    const rawName = pickName();
    const isStarter = i < meta.starters;
    const pos = isStarter ? meta.positions[i % meta.positions.length] : meta.benchPos[(i - meta.starters) % meta.benchPos.length];
    const num = jerseyNumFor(sport, i, rawName, nums);
    const rating = ratingOf(rawName, sport);
    const age = 19 + (hashStr('age:' + rawName) % (club.isAcademy ? 4 : 13));
    const salary = club.isAcademy ? 0 : Math.round((meta.baseSalary * (0.65 + (rating - 58) / 50) * (isStarter ? 1.15 : 0.65)) / 50) * 50;
    const displayName = club.isAcademy && club.title ? club.title + (club.title.endsWith('/') ? '' : ' ') + rawName.split(' ').pop() : rawName;
    roster.push({
      name: rawName,
      displayName,
      pos,
      num,
      age,
      rating,
      salary,
      starter: isStarter,
      stats: { gp: 0, pts: 0, act: 0 },
    });
  }

  const coaches = [];
  const roles = ['Head Coach', 'Offensive / Tactics Coach', 'Defensive / Conditioning Coach'];
  for (let c = 0; c < 3; c++) {
    const cn = pickName();
    coaches.push({
      name: cn,
      displayName: club.isAcademy && club.coachTitle ? club.coachTitle + cn : cn,
      role: roles[c],
    });
  }
  return { roster, coaches };
}

function hydrateLeague(G, sport) {
  const store = rootStore(G);
  if (store.leagues[sport]?.clubs?.length) return store.leagues[sport];
  const pool = ensureAthletePool(G, 280);
  const enrolledByAcad = { college: [], naval: [], airforce: [] };
  for (const st of (G.career?.s?.acadService?.students || [])) {
    if (st?.status === 'student' && st?.name && enrolledByAcad[st.acad]) {
      if (sexOfName(st.name) !== 1 && !/^Dominic\b/.test(st.name)) enrolledByAcad[st.acad].push(st.name);
    }
  }

  const states = stateList(G);
  const usedInLeague = new Set();
  const clubs = [];

  states.forEach((st, idx) => {
    const spec = buildClubSpec(st, idx);
    const { roster, coaches } = buildRosterForClub(G, sport, spec, pool, usedInLeague, enrolledByAcad);
    clubs.push({
      ...spec,
      key: sport + ':' + st,
      sport,
      roster,
      coaches,
      w: 0, l: 0, t: 0, pf: 0, pa: 0, streak: 0,
      titles: 0,
    });
  });

  // Also include the 3 Service Academy clubs (Collegiate division)
  ACADEMY_CLUBS.forEach((ac) => {
    const spec = { ...ac, isAcademy: true, col: ac.cols[0] };
    const { roster, coaches } = buildRosterForClub(G, sport, spec, pool, usedInLeague, enrolledByAcad);
    clubs.push({
      ...spec,
      key: sport + ':' + ac.id,
      sport,
      roster,
      coaches,
      w: 0, l: 0, t: 0, pf: 0, pa: 0, streak: 0,
      titles: 0,
    });
  });

  const lg = {
    sport,
    season: G.career?.s?.league?.season || 1,
    clubs,
    results: [],
    transactions: [],
    lastSimDay: 0,
  };
  store.leagues[sport] = lg;
  // Seed initial season games up to current day so standings & box scores are immediately tangible
  advanceLeagueToDay(G, sport, G.career?.s?.day || 1);
  return lg;
}


const TICKET_BASE = { football: 2.5, baseball: 1.0, basketball: 1.75, hockey: 1.9, soccer: 1.6 };
const PERIOD_LABELS = {
  football: ['Q1', 'Q2', 'Q3', 'Q4'],
  baseball: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  basketball: ['Q1', 'Q2', 'Q3', 'Q4'],
  hockey: ['P1', 'P2', 'P3'],
  soccer: ['1H', '2H'],
};

function ensureClubDepth(club, sport, day) {
  if (!club.finances) {
    const payroll = (club.roster || []).reduce((a, p) => a + (p.salary || 0), 0);
    club.finances = {
      ticketPrice: TICKET_BASE[sport] || 1.5,
      gateYtd: 0,
      concessionYtd: 0,
      payrollAnnual: payroll,
      attendanceTotal: 0,
      homeGames: 0,
    };
  }
  for (const p of club.roster || []) {
    p.stats ||= { gp: 0, pts: 0, act: 0 };
    if (!p.contract) {
      const yrs = club.isAcademy ? Math.max(1, 23 - (p.age || 20)) : 1 + (hashStr('yr:' + p.name + sport) % 4);
      p.contract = {
        salary: p.salary || 0,
        years: yrs,
        signedDay: Math.max(1, (day || 1) - (hashStr('sd:' + p.name) % 120)),
        role: p.starter ? 'Starter' : 'Rotation',
      };
    }
    if (!p.career) {
      const prevSeasons = club.isAcademy ? Math.max(0, (p.age || 19) - 18) : Math.max(0, (p.age || 22) - 20);
      const prevGp = prevSeasons * (sport === 'football' ? 14 : sport === 'baseball' ? 28 : 24);
      const rateFactor = (p.rating || 70) / 72;
      p.career = {
        seasons: prevSeasons + 1,
        gp: prevGp + (p.stats.gp || 0),
        pts: Math.round(prevGp * (sport === 'basketball' ? 11 : sport === 'football' ? 0.6 : 0.45) * rateFactor) + (p.stats.pts || 0),
        act: Math.round(prevGp * (sport === 'football' ? 75 : sport === 'basketball' ? 4.2 : 1.1) * rateFactor) + (p.stats.act || 0),
        clubs: [club.name],
      };
    }
  }
}

function splitScoreIntoPeriods(total, n, r, step = 1) {
  const arr = new Array(n).fill(0);
  if (total <= 0) return arr;
  let rem = total;
  // Distribute in authentic increments (e.g. 7/3 for football, 1 for others)
  while (rem > 0) {
    const idx = Math.floor(r() * n);
    if (step === 7 && rem >= 7 && r() < 0.68) { arr[idx] += 7; rem -= 7; }
    else if (step === 7 && rem >= 3 && r() < 0.85) { arr[idx] += 3; rem -= 3; }
    else if (step === 2 && rem >= 2) { const chunk = Math.min(rem, 2 + Math.floor(r() * 5) * 2); arr[idx] += chunk; rem -= chunk; }
    else { arr[idx] += 1; rem -= 1; }
  }
  return arr;
}

function sideBoxLines(sport, club, score, r) {
  const starters = (club.roster || []).filter((p) => p.starter);
  const pool = starters.length ? starters : (club.roster || []);
  const pick = pool.slice(0, Math.min(4, pool.length));
  const lines = [];
  let remPts = score;
  for (let i = 0; i < pick.length; i++) {
    const p = pick[i];
    p.stats ||= { gp: 0, pts: 0, act: 0 };
    const share = i === pick.length - 1 ? 0.45 : (0.22 + r() * 0.16);
    if (sport === 'football') {
      const tds = i === 0 ? Math.min(Math.floor(score / 7), Math.max(0, Math.round((score / 7) * 0.55))) : Math.min(2, Math.max(0, Math.floor(r() * 1.4)));
      const yds = Math.round((i === 0 ? 155 : 52) + (p.rating - 65) * 2.1 + r() * 85);
      p.stats.pts += tds; p.stats.act += yds;
      if (p.career) { p.career.pts += tds; p.career.act += yds; }
      lines.push({ num: p.num, name: p.displayName || p.name, pos: p.pos, line: yds + ' yds, ' + tds + ' TD' });
    } else if (sport === 'baseball') {
      const ab = 3 + (r() < 0.5 ? 1 : 0);
      const h = Math.min(ab, Math.floor(r() * 3.1));
      const rbi = Math.min(remPts, h > 0 ? Math.floor(r() * (h + 1)) : 0);
      remPts = Math.max(0, remPts - rbi);
      p.stats.pts += rbi; p.stats.act += h;
      if (p.career) { p.career.pts += rbi; p.career.act += h; }
      lines.push({ num: p.num, name: p.displayName || p.name, pos: p.pos, line: h + '-' + ab + ', ' + rbi + ' RBI' });
    } else if (sport === 'basketball') {
      const pts = Math.max(4, Math.min(remPts, Math.round(score * share)));
      remPts = Math.max(0, remPts - pts);
      const reb = 2 + Math.floor(r() * 9);
      const ast = 1 + Math.floor(r() * 7);
      p.stats.pts += pts; p.stats.act += reb;
      if (p.career) { p.career.pts += pts; p.career.act += reb; }
      lines.push({ num: p.num, name: p.displayName || p.name, pos: p.pos, line: pts + ' PTS, ' + reb + ' REB, ' + ast + ' AST' });
    } else if (sport === 'hockey') {
      const g = Math.min(remPts, r() < 0.45 ? 1 : r() < 0.15 ? 2 : 0);
      remPts = Math.max(0, remPts - g);
      const a = Math.floor(r() * 2.2);
      p.stats.pts += g + a; p.stats.act += g;
      if (p.career) { p.career.pts += g + a; p.career.act += g; }
      lines.push({ num: p.num, name: p.displayName || p.name, pos: p.pos, line: g + 'G, ' + a + 'A' });
    } else {
      const g = Math.min(remPts, r() < 0.35 ? 1 : 0);
      remPts = Math.max(0, remPts - g);
      const sot = g + Math.floor(r() * 3);
      p.stats.pts += g; p.stats.act += sot;
      if (p.career) { p.career.pts += g; p.career.act += sot; }
      lines.push({ num: p.num, name: p.displayName || p.name, pos: p.pos, line: g + 'G, ' + sot + ' SOT' });
    }
  }
  return lines;
}

function buildBoxScore(sport, a, b, sa, sb, day) {
  const r = rng('rl-box:' + sport + ':' + day + ':' + a.id + ':' + b.id);
  const labels = PERIOD_LABELS[sport] || ['1', '2'];
  const step = sport === 'football' ? 7 : sport === 'basketball' ? 2 : 1;
  return {
    labels,
    aLine: splitScoreIntoPeriods(sa, labels.length, r, step),
    bLine: splitScoreIntoPeriods(sb, labels.length, r, step),
    homeStats: sideBoxLines(sport, a, sa, r),
    awayStats: sideBoxLines(sport, b, sb, r),
  };
}

function calcAttendanceAndGate(G, sport, home, away, day) {
  const cap = home.capacity || 8500;
  const hGp = home.w + home.l + home.t || 1;
  const aGp = away.w + away.l + away.t || 1;
  const hPct = (home.w + home.t * 0.5) / hGp;
  const aPct = (away.w + away.t * 0.5) / aGp;
  const spend = clamp(G?.career?.s?.eco?.sec?.town?.out ?? 1.0, 0.5, 1.5);
  const jitter = 0.92 + ((hashStr('att:' + sport + ':' + home.id + ':' + day) % 15) / 100);
  const fill = clamp((0.46 + hPct * 0.34 + aPct * 0.14) * (0.85 + spend * 0.15) * jitter, 0.25, 0.99);
  const attendance = Math.round(cap * fill);
  const tPrice = home.finances?.ticketPrice || TICKET_BASE[sport] || 1.5;
  const gate = Math.round(attendance * tPrice);
  const concessions = Math.round(attendance * 0.72 * spend);
  if (home.finances) {
    home.finances.attendanceTotal += attendance;
    home.finances.homeGames += 1;
    home.finances.gateYtd += gate;
    home.finances.concessionYtd += concessions;
  }
  return { attendance, gate, concessions };
}

function runTradeWindow(lg, day) {
  if (day % 10 !== 0) return;
  const pro = (lg.clubs || []).filter((c) => !c.isAcademy && (c.roster || []).length >= 6);
  if (pro.length < 4) return;
  const sorted = pro.slice().sort((a, b) => {
    const pa = (a.w + a.t * 0.5) / Math.max(1, a.w + a.l + a.t);
    const pb = (b.w + b.t * 0.5) / Math.max(1, b.w + b.l + b.t);
    return pb - pa;
  });
  const contender = sorted[hashStr('tr-c:' + lg.sport + ':' + day) % Math.min(3, sorted.length)];
  const rebuilder = sorted[sorted.length - 1 - (hashStr('tr-r:' + lg.sport + ':' + day) % Math.min(3, sorted.length))];
  if (!contender || !rebuilder || contender.id === rebuilder.id) return;
  // Find a veteran starter on rebuilder and a younger bench/starter on contender at similar slot
  const vetIdx = rebuilder.roster.findIndex((p) => p.starter && (p.age || 25) >= 24);
  const prosIdx = contender.roster.findIndex((p) => !p.starter && (p.age || 25) <= 26);
  if (vetIdx < 0 || prosIdx < 0) return;
  const vet = rebuilder.roster[vetIdx];
  const prospect = contender.roster[prosIdx];
  // Swap players cleanly
  rebuilder.roster[vetIdx] = { ...prospect, starter: true };
  contender.roster[prosIdx] = { ...vet, starter: true };
  if (rebuilder.roster[vetIdx].career && !rebuilder.roster[vetIdx].career.clubs.includes(rebuilder.name)) {
    rebuilder.roster[vetIdx].career.clubs.push(rebuilder.name);
  }
  if (contender.roster[prosIdx].career && !contender.roster[prosIdx].career.clubs.includes(contender.name)) {
    contender.roster[prosIdx].career.clubs.push(contender.name);
  }
  lg.transactions ||= [];
  lg.transactions.unshift({
    d: day,
    type: 'TRADE',
    sport: lg.sport,
    contender: contender.name,
    rebuilder: rebuilder.name,
    toContender: '#' + vet.num + ' ' + (vet.displayName || vet.name) + ' (' + vet.pos + ', ' + vet.rating + ')',
    toRebuilder: '#' + prospect.num + ' ' + (prospect.displayName || prospect.name) + ' (' + prospect.pos + ', ' + prospect.rating + ')',
    summary: contender.name + ' acquire ' + (vet.displayName || vet.name) + ' (' + vet.pos + ') from ' + rebuilder.name + ' for ' + (prospect.displayName || prospect.name) + '.',
  });
  if (lg.transactions.length > 40) lg.transactions.length = 40;
}

function teamStrength(club, day = 1, isHome = false) {
  const starters = (club.roster || []).filter((p) => p.starter);
  const list = starters.length ? starters : (club.roster || []);
  if (!list.length) return 72;
  let sum = 0;
  for (const p of list) {
    // Fatigue & minor injury availability from deterministic seeded wear (no fixed outcomes)
    const fatigue = clamp((p.fatigue || 0), 0, 1);
    const injured = p.injuredUntil && day < p.injuredUntil ? 0.82 : 1.0;
    sum += (p.rating || 72) * (1 - fatigue * 0.08) * injured;
  }
  const base = sum / list.length;
  // Recent form (streak), coaching bonus, and home crowd boost
  const form = clamp((club.streak || 0) * 0.45, -2.5, 2.5);
  const coachBonus = clamp(((club.coaches?.length || 1) - 1) * 0.35 + (club.coachBoost || 0), -1.5, 3.0);
  const fill = club.finances?.homeGames ? clamp((club.finances.attendanceTotal / club.finances.homeGames) / Math.max(1000, club.capacity || 8500), 0.3, 1.0) : 0.65;
  const crowdBonus = isHome ? (0.4 + fill * 1.4) : 0;
  return base + form + coachBonus + crowdBonus;
}

function simScore(sport, a, b, day, slot) {
  const r = rng('rl-game:' + sport + ':' + day + ':' + slot + ':' + a.id + ':' + b.id);
  const diff = (teamStrength(a, day, true) - teamStrength(b, day, false)) * 0.14;
  const adv = diff;
  if (sport === 'football') {
    const tdA = Math.max(0, Math.round(2.4 + adv * 1.1 + (r() - 0.5) * 3.2));
    const tdB = Math.max(0, Math.round(2.2 - adv * 1.1 + (r() - 0.5) * 3.2));
    const fgA = Math.floor(r() * 3), fgB = Math.floor(r() * 3);
    let sa = tdA * 7 + fgA * 3, sb = tdB * 7 + fgB * 3;
    if (sa === sb) sa += 3;
    return [sa, sb];
  }
  if (sport === 'baseball') {
    let sa = Math.max(0, Math.round(4.1 + adv * 1.4 + (r() - 0.5) * 6.4));
    let sb = Math.max(0, Math.round(3.8 - adv * 1.4 + (r() - 0.5) * 6.4));
    if (sa === sb) { if (r() < 0.52) sa += 1; else sb += 1; }
    return [sa, sb];
  }
  if (sport === 'basketball') {
    let sa = Math.round(92 + adv * 6 + (r() - 0.5) * 28);
    let sb = Math.round(90 - adv * 6 + (r() - 0.5) * 28);
    if (sa === sb) sa += 2;
    return [clamp(sa, 62, 132), clamp(sb, 62, 132)];
  }
  if (sport === 'hockey') {
    let sa = Math.max(0, Math.round(2.8 + adv * 0.9 + (r() - 0.5) * 4.2));
    let sb = Math.max(0, Math.round(2.6 - adv * 0.9 + (r() - 0.5) * 4.2));
    if (sa === sb) { if (r() < 0.52) sa += 1; else sb += 1; }
    return [sa, sb];
  }
  // soccer (draws allowed!)
  const sa = Math.max(0, Math.round(1.5 + adv * 0.7 + (r() - 0.5) * 3.0));
  const sb = Math.max(0, Math.round(1.3 - adv * 0.7 + (r() - 0.5) * 3.0));
  return [sa, sb];
}

function starLine(sport, winnerClub, sa, sb, day) {
  const starters = winnerClub.roster.filter((p) => p.starter);
  const skill = sport === 'football' ? starters.filter((p) => /^(QB|RB|WR|TE)$/.test(p.pos))
    : (sport === 'hockey' || sport === 'soccer') ? starters.filter((p) => !/^(G|GK)$/.test(p.pos))
    : starters;
  const pool = skill.length ? skill : starters;
  const pick = pool[hashStr(sport + ':' + winnerClub.id + ':' + day) % Math.max(1, pool.length)] || winnerClub.roster[0];
  if (!pick) return '';
  pick.stats ||= { gp: 0, pts: 0, act: 0 };
  if (sport === 'football') {
    const yds = 185 + (hashStr(pick.name + day) % 165);
    const tds = Math.max(1, Math.min(4, Math.floor(sa / 7)));
    pick.stats.pts += tds; pick.stats.act += yds;
    return '#' + pick.num + ' ' + pick.name + ' (' + pick.pos + ', ' + yds + ' yds, ' + tds + ' TD)';
  }
  if (sport === 'baseball') {
    const h = 2 + (hashStr(pick.name + day) % 3);
    const rbi = Math.max(1, Math.min(sa, 1 + (hashStr(pick.name + 'rbi' + day) % 4)));
    pick.stats.pts += rbi; pick.stats.act += h;
    return '#' + pick.num + ' ' + pick.name + ' (' + pick.pos + ', ' + h + '-for-4, ' + rbi + ' RBI)';
  }
  if (sport === 'basketball') {
    const pts = Math.max(16, Math.round(sa * (0.24 + (hashStr(pick.name + day) % 10) * 0.01)));
    const reb = 4 + (hashStr(pick.name + 'r' + day) % 9);
    pick.stats.pts += pts; pick.stats.act += reb;
    return '#' + pick.num + ' ' + pick.name + ' (' + pick.pos + ', ' + pts + ' pts, ' + reb + ' reb)';
  }
  if (sport === 'hockey') {
    const g = Math.max(1, Math.min(sa, 1 + (hashStr(pick.name + day) % 3)));
    const a = hashStr(pick.name + 'a' + day) % 3;
    pick.stats.pts += g + a; pick.stats.act += g;
    return '#' + pick.num + ' ' + pick.name + ' (' + pick.pos + ', ' + g + 'G ' + a + 'A)';
  }
  // soccer
  const g = Math.max(1, Math.min(Math.max(1, sa), 1 + (hashStr(pick.name + day) % 2)));
  pick.stats.pts += g; pick.stats.act += 1;
  return '#' + pick.num + ' ' + pick.name + ' (' + pick.pos + ', ' + g + (g === 1 ? ' goal)' : ' goals)');
}

function applyResult(lg, a, b, sa, sb, day, ground, star, G = null) {
  ensureClubDepth(a, lg.sport, day);
  ensureClubDepth(b, lg.sport, day);
  a.pf += sa; a.pa += sb; b.pf += sb; b.pa += sa;
  if (sa > sb) {
    a.w++; b.l++;
    a.streak = a.streak > 0 ? a.streak + 1 : 1;
    b.streak = b.streak < 0 ? b.streak - 1 : -1;
  } else if (sb > sa) {
    b.w++; a.l++;
    b.streak = b.streak > 0 ? b.streak + 1 : 1;
    a.streak = a.streak < 0 ? a.streak - 1 : -1;
  } else {
    a.t++; b.t++; a.streak = 0; b.streak = 0;
  }
  const rWear = rng('rl-wear:' + lg.sport + ':' + day + ':' + a.id + ':' + b.id);
  for (const cl of [a, b]) {
    for (const p of cl.roster) {
      if (p.starter) {
        p.stats ||= { gp: 0, pts: 0, act: 0 }; p.stats.gp++;
        if (p.career) p.career.gp++;
        p.fatigue = clamp((p.fatigue || 0) * 0.72 + 0.16, 0, 1);
        if ((!p.injuredUntil || day >= p.injuredUntil) && rWear() < 0.015) p.injuredUntil = day + 3 + Math.floor(rWear() * 6);
      } else {
        p.fatigue = clamp((p.fatigue || 0) * 0.5, 0, 1);
      }
    }
  }
  const box = buildBoxScore(lg.sport, a, b, sa, sb, day);
  const { attendance, gate, concessions } = calcAttendanceAndGate(G, lg.sport, a, b, day);
  lg.results.unshift({
    d: day, sport: lg.sport, ground: ground || a.ground,
    aKey: a.key, bKey: b.key, a: a.name, b: b.name, sa, sb, star: star || '',
    attendance, gate, concessions, box,
  });
  if (lg.results.length > 80) lg.results.length = 80;
}

export function advanceLeagueToDay(G, sport, targetDay) {
  const lg = rootStore(G).leagues[sport];
  if (!lg) return;
  const day = Math.max(1, targetDay | 0);
  const start = Math.max(lg.lastSimDay + 1, day - 14);
  if (lg.lastSimDay >= day) return;
  const pro = lg.clubs.filter((c) => !c.isAcademy);
  const acad = lg.clubs.filter((c) => c.isAcademy);
  // Ensure at least 3 days of initial games exist on day 1 so every league feels alive right away
  const fromDay = lg.lastSimDay === 0 ? Math.min(start, Math.max(1, day - 3)) : start;
  for (let d = fromDay; d <= day; d++) {
    // 3 pro matchups per day + 1 service academy matchup every 2 days
    const gamesPerDay = Math.min(4, Math.floor(pro.length / 2));
    for (let g = 0; g < gamesPerDay; g++) {
      const i0 = (d * 3 + g * 2 + hashStr(sport)) % pro.length;
      let i1 = (i0 + 1 + ((d + g) % Math.max(1, pro.length - 1))) % pro.length;
      if (i1 === i0) i1 = (i0 + 1) % pro.length;
      const a = pro[i0], b = pro[i1];
      const [sa, sb] = simScore(sport, a, b, d, g);
      const win = sa >= sb ? a : b;
      applyResult(lg, a, b, sa, sb, d, a.ground, starLine(sport, win, Math.max(sa, sb), Math.min(sa, sb), d), G);
    }
    if (acad.length >= 2 && (d + hashStr(sport)) % 2 === 0) {
      const a = acad[d % acad.length], b = acad[(d + 1) % acad.length];
      const [sa, sb] = simScore(sport, a, b, d, 9);
      const win = sa >= sb ? a : b;
      applyResult(lg, a, b, sa, sb, d, a.ground, starLine(sport, win, Math.max(sa, sb), Math.min(sa, sb), d), G);
    }
    runTradeWindow(lg, d);
  }
  lg.lastSimDay = day;
}

export function ensureAllLeagues(G) {
  const day = G?.career?.s?.day || 1;
  for (const sp of FIELD_SPORTS) {
    hydrateLeague(G, sp);
    advanceLeagueToDay(G, sp, day);
  }
  rootStore(G).lastDay = day;
  return rootStore(G);
}

export function getLeague(G, sport) {
  if (!FIELD_SPORTS.includes(sport)) return null;
  const lg = hydrateLeague(G, sport);
  advanceLeagueToDay(G, sport, G?.career?.s?.day || 1);
  return lg;
}


export function standingsOf(G, sport, includeAcademies = false) {
  const lg = getLeague(G, sport);
  if (!lg) return [];
  const list = includeAcademies ? lg.clubs : lg.clubs.filter((c) => !c.isAcademy);
  return list.slice().sort((a, b) => {
    const ga = a.w + a.l + a.t || 1, gb = b.w + b.l + b.t || 1;
    const pa = (a.w + a.t * 0.5) / ga, pb = (b.w + b.t * 0.5) / gb;
    return pb - pa || b.w - a.w || (b.pf - b.pa) - (a.pf - a.pa);
  });
}

export function findClub(G, sport, query) {
  const lg = getLeague(G, sport);
  if (!lg || !query) return null;
  const q = String(query).toLowerCase();
  return lg.clubs.find((c) =>
    c.key.toLowerCase() === q ||
    c.id.toLowerCase() === q ||
    c.name.toLowerCase() === q ||
    c.state.toLowerCase() === q ||
    c.nick.toLowerCase() === q ||
    (c.kitId && c.kitId.toLowerCase() === q)
  ) || null;
}

export function upcomingFixtures(G, sport, count = 6) {
  const lg = getLeague(G, sport);
  if (!lg) return [];
  const day = G?.career?.s?.day || 1;
  const pro = lg.clubs.filter((c) => !c.isAcademy);
  const out = [];
  const times = ['10:00', '13:00', '16:00', '19:00'];
  for (let i = 0; i < count; i++) {
    const d = day + (i < 3 ? 0 : 1);
    const i0 = (d * 5 + i * 3 + hashStr(sport)) % pro.length;
    let i1 = (i0 + 1 + ((d + i) % Math.max(1, pro.length - 1))) % pro.length;
    if (i1 === i0) i1 = (i0 + 1) % pro.length;
    const a = pro[i0], b = pro[i1];
    out.push({
      day: d, time: times[i % times.length], sport,
      home: a, away: b, ground: a.ground, venueId: a.venueId,
    });
  }
  return out;
}

// Single source of truth for 3D live stadium matches (attendance.js):
// returns the real persistent starters, bench, coaches, and citizen officials for both clubs.
export function getMatchRoster(G, sport, teams, key) {
  const sp = FIELD_SPORTS.includes(sport) ? sport : 'football';
  const lg = getLeague(G, sp);
  const meta = LEAGUE_META[sp];
  const n = meta.starters;
  const pool = ensureAthletePool(G, 280);
  const clubs = teams.map((t) =>
    findClub(G, sp, t?.kit?.id) ||
    findClub(G, sp, t?.state) ||
    findClub(G, sp, t?.name) ||
    lg.clubs[0]
  );

  const players = clubs.map((c, idx) => {
    const t = teams[idx];
    const starters = c.roster.filter((p) => p.starter);
    const list = starters.length >= n ? starters.slice(0, n) : c.roster.slice(0, n);
    return list.map((p) => (t?.title ? p.displayName : p.name));
  });
  const coaches = clubs.map((c, idx) => {
    const t = teams[idx];
    return c.coaches.slice(0, 3).map((co) => (t?.title ? co.displayName : co.name));
  });
  const bench = clubs.map((c, idx) => {
    const t = teams[idx];
    const b = c.roster.filter((p) => !p.starter);
    const list = b.length >= 4 ? b.slice(0, 4) : c.roster.slice(n, n + 4);
    return list.map((p) => (t?.title ? p.displayName : p.name));
  });

  // Officials: real named citizens not playing in this match
  const busy = new Set([...players[0], ...players[1], ...bench[0], ...bench[1]]);
  const r = rng('officials:' + sp + ':' + key);
  const free = pool.filter((nm) => !busy.has(nm));
  const officials = [];
  for (let i = 0; i < 3; i++) {
    officials.push(free.length ? free.splice(Math.floor(r() * free.length), 1)[0] : pool[i % pool.length]);
  }
  return { players, staff: { coaches, bench, officials }, clubs };
}

// Record a finished live 3D match (from attendance.js) back into the real league standings & results.
export function recordLiveMatch(G, sport, homeTeam, awayTeam, sa, sb, day, ground, star) {
  if (!FIELD_SPORTS.includes(sport)) return;
  const lg = getLeague(G, sport);
  const a = findClub(G, sport, homeTeam?.kit?.id || homeTeam?.state || homeTeam?.name);
  const b = findClub(G, sport, awayTeam?.kit?.id || awayTeam?.state || awayTeam?.name);
  if (!a || !b || a === b) return;
  applyResult(lg, a, b, sa, sb, day || G?.career?.s?.day || 1, ground || a.ground, star);
}

// Pure read: league stat leaders across pro clubs (does not mutate state)
export function leagueLeaders(G, sport, limit = 10) {
  const lg = G?.career?.s?.realLeagues?.leagues?.[sport];
  if (!lg) return [];
  const rows = [];
  for (const c of lg.clubs || []) {
    if (c.isAcademy) continue;
    for (const p of c.roster || []) {
      const st = p.stats || { gp: 0, pts: 0, act: 0 };
      rows.push({
        name: p.displayName || p.name,
        pos: p.pos,
        num: p.num,
        club: c.name,
        clubKey: c.key,
        rating: p.rating || 70,
        gp: st.gp || 0,
        pts: st.pts || 0,
        act: st.act || 0,
        salary: p.contract?.salary ?? p.salary ?? 0,
        years: p.contract?.years ?? 1,
        careerGp: p.career?.gp ?? st.gp ?? 0,
        careerPts: p.career?.pts ?? st.pts ?? 0,
      });
    }
  }
  rows.sort((a, b) => (b.pts - a.pts) || (b.act - a.act) || (b.rating - a.rating));
  return rows.slice(0, limit);
}

// Pure read: recent trades & transactions (does not mutate state)
export function leagueTransactions(G, sport, limit = 15) {
  const lg = G?.career?.s?.realLeagues?.leagues?.[sport];
  if (!lg || !Array.isArray(lg.transactions)) return [];
  return lg.transactions.slice(0, limit);
}

// Pure read: club attendance, gate & payroll summary (does not mutate state)
export function clubFinanceSummary(G, sport) {
  const lg = G?.career?.s?.realLeagues?.leagues?.[sport];
  if (!lg) return [];
  return (lg.clubs || []).filter((c) => !c.isAcademy).map((c) => {
    const f = c.finances || {};
    const avgAtt = f.homeGames ? Math.round((f.attendanceTotal || 0) / f.homeGames) : 0;
    return {
      key: c.key,
      name: c.name,
      ground: c.ground,
      capacity: c.capacity || 8500,
      homeGames: f.homeGames || 0,
      avgAtt,
      gateYtd: f.gateYtd || 0,
      concessionYtd: f.concessionYtd || 0,
      payrollAnnual: f.payrollAnnual || (c.roster || []).reduce((a, p) => a + (p.salary || 0), 0),
    };
  });
}

// Pure state-computed sports coverage headline & recap from actual box scores, attendance & trades (zero canned text).
export function computeSportsHeadline(G, sport) {
  const lg = G?.career?.s?.realLeagues?.leagues?.[sport];
  const meta = LEAGUE_META[sport] || { short: String(sport).toUpperCase(), name: String(sport) };
  if (!lg || !lg.results?.length) {
    return { headline: meta.name + ': Season ' + (lg?.season || 1) + ' slate ready', sub: (lg?.clubs?.length || 0) + ' clubs registered across the Republic.' };
  }
  const g = lg.results[0];
  const win = g.sa >= g.sb ? g.a : g.b;
  const lose = g.sa >= g.sb ? g.b : g.a;
  const hi = Math.max(g.sa, g.sb), lo = Math.min(g.sa, g.sb);
  const verb = g.sa === g.sb ? 'draws level with' : (hi - lo >= (sport === 'basketball' ? 14 : sport === 'football' ? 14 : 3) ? 'routs' : 'edges');
  const headline = 'Day ' + g.d + ' ' + meta.short + ': ' + win + ' ' + verb + ' ' + lose + ' ' + hi + '–' + lo + ' before ' + (g.attendance || 0).toLocaleString('en-US') + ' at ' + g.ground;
  const tx = lg.transactions?.[0];
  const sub = (g.star ? 'Box lead: ' + g.star + ' · ' : '') + 'Gate ƒ' + (g.gate || 0).toLocaleString('en-US') + (tx ? ' · Wire: ' + tx.summary : '');
  return { headline, sub, day: g.d };
}
