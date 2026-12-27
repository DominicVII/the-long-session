// Military careers, the watch bill and the Watch Commander (pure simulation: no THREE, no DOM, no dice).
// Two tracks that never mix: enlisted E-1..E-9 and commissioned officers O-1..O-7. A person's track and grade are the
// only things kept; rank, pay grade, duties, uniform and insignia are all derived from them, so a mismatched pair cannot
// be stored. The player and the named citizens of the world roster run through the same accession, promotion, ribbon
// and watch rules, all read from the service record and from what the world has actually done (river, war, weather).
// The save keeps only s.military; a missing, partial or damaged record is repaired. It advances a watch at a time.
import { clamp, hashStr, bus } from '../util.js';
import { stateRibbonKey, ribbon as ribbonInfo } from './ribbons.js';
import { transcript as schoolTranscript } from './real_schools.js';

export const SERVICE = { army: { name: 'Army', station: 'The Military College Command Post', school: 'college' }, navy: { name: 'Navy', station: 'The Naval Academy Quarterdeck', school: 'naval' } };
const SVCS = ['army', 'navy'];
export const RANKS = {
  enl: {
    army: ['Private', 'Private First Class', 'Lance Corporal', 'Corporal', 'Sergeant', 'Staff Sergeant', 'Sergeant First Class', 'Master Sergeant', 'Sergeant Major'],   // JAP-83: E-1..E-9
    navy: ['Seaman Recruit', 'Seaman Apprentice', 'Seaman', 'Petty Officer Third Class', 'Petty Officer Second Class', 'Petty Officer First Class', 'Chief Petty Officer', 'Senior Chief Petty Officer', 'Master Chief Petty Officer'],
  },
  off: {
    army: ['Second Lieutenant', 'First Lieutenant', 'Captain', 'Major', 'Lieutenant Colonel', 'Colonel', 'Brigadier General', 'Major General', 'Lieutenant General', 'General', 'General of the Army'],   // JAP-83: O-1..O-11 (O-12 King / Sovereign is the office, never a stored grade)
    navy: ['Ensign', 'Lieutenant Junior Grade', 'Lieutenant', 'Lieutenant Commander', 'Commander', 'Captain', 'Rear Admiral'],
  },
};
// by the grade being entered: days in the grade below, days of service, clean watches, watches commanded
export const NEED = {
  enl: { tig: [0, 0, 7, 14, 30, 60, 120, 240, 360, 540], tis: [0, 0, 7, 21, 45, 150, 365, 1095, 2190, 3650], clean: [0, 0, 3, 8, 16, 30, 45, 60, 80, 100], wc: [0, 0, 0, 0, 0, 0, 0, 0, 3, 8] },
  off: { tig: [0, 0, 30, 120, 240, 365, 730, 1095], tis: [0, 0, 30, 150, 390, 1095, 2555, 4380], clean: [0, 0, 10, 25, 45, 70, 100, 140], wc: [0, 0, 0, 2, 5, 8, 12, 16] },
  // JAP-83: the Army's officer ladder runs on to O-11 (General of the Army)
  offArmy: { tig: [0, 0, 30, 120, 240, 365, 730, 1095, 1460, 1825, 2190, 2555], tis: [0, 0, 30, 150, 390, 1095, 2555, 4380, 5475, 6570, 7665, 8760], clean: [0, 0, 10, 25, 45, 70, 100, 140, 170, 200, 230, 260], wc: [0, 0, 0, 2, 5, 8, 12, 16, 20, 24, 28, 32] },
};
export const COURSES = { basic: 'Recruit training', nco: 'Non-commissioned officers\u2019 course', senior: 'Senior NCO course', wcq: 'Watch Commander qualification', academy: 'Academy commission', ocs: 'Officer Candidate School' };
export const WATCHES = [
  { k: 'middle', name: 'Middle Watch', from: 0, to: 240 }, { k: 'morning', name: 'Morning Watch', from: 240, to: 480 },
  { k: 'forenoon', name: 'Forenoon Watch', from: 480, to: 720 }, { k: 'afternoon', name: 'Afternoon Watch', from: 720, to: 960 },
  { k: 'dog1', name: 'First Dog Watch', from: 960, to: 1080 }, { k: 'dog2', name: 'Last Dog Watch', from: 1080, to: 1200 },
  { k: 'first', name: 'First Watch', from: 1200, to: 1440 },
];
export const POSTS = { wc: 'Watch Commander', ood: 'Officer of the Watch', sow: 'Sergeant of the Watch', sen: 'Sentry' };
export const postName = (post, svc) => (svc === 'navy' && post === 'sow' ? 'Petty Officer of the Watch' : svc === 'navy' && post === 'ood' ? 'Officer of the Deck' : POSTS[post]);
export const CATCHUP = 21, LOG_MAX = 56, YOU = 'you';
const MAX_JUNIOR = 6, OFFICERS = 7, MAX_STATION = 22, HIST = 6;
export const fmtClock = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + String(m % 60).padStart(2, '0');
export const watchAt = (minute) => { const m = ((Math.floor(+minute || 0) % 1440) + 1440) % 1440; return WATCHES.findIndex((w) => m >= w.from && m < w.to); };
export const absWatch = (day, w) => (day - 1) * 7 + w;
export const dayOfAbs = (a) => Math.floor(a / 7) + 1;
export const watchOfAbs = (a) => ((a % 7) + 7) % 7;
export const curAbs = (G) => absWatch(G.career.s.day || 1, watchAt(G.clock?.minute ?? G.career.s.minute ?? 480));

// ---------------------------------------------------------------- rank, duties and dress, all derived
export const isOfficer = (p) => p.track === 'off';
export const rankOf = (p) => RANKS[p.track][p.svc][p.g - 1];
export const payGrade = (p) => (p.track === 'off' ? 'O-' : 'E-') + p.g;
export const titled = (p) => rankOf(p) + ' ' + p.n;
export function fieldCommandRole(p, commanderInChief = false) {
  if (commanderInChief) return 'chief';
  if (p?.svc !== 'army') return 'rifle';
  const grade = Math.max(0, Math.floor(Number(p.g) || 0));
  if (p.track === 'off') {
    if (grade >= 7) return 'general';
    if (grade >= 4) return 'field';
    if (grade >= 1) return 'leader';
  } else if (p.track === 'enl' && grade >= 5) return 'leader';
  return 'rifle';
}
export function dutiesOf(p) {
  if (p.track === 'off') return qualified(p, 'wc') ? ['wc', 'ood'] : ['ood'];
  const d = p.g >= 5 ? ['sow'] : ['sen'];
  if (qualified(p, 'wc')) d.unshift('wc');
  return d;
}
export function qualified(p, post) {
  if (post === 'wc') return !!p.tr.wcq && (p.track === 'off' ? p.g >= 2 : p.g >= 7);
  if (post === 'ood') return p.track === 'off';
  if (post === 'sow') return p.track === 'enl' && p.g >= 5;
  return post === 'sen' && p.track === 'enl' && p.g <= 4;
}
const E_CHEV = { army: [0, 1, 1, 2, 3, 3, 3, 3, 3], navy: [0, 0, 0, 1, 2, 3, 3, 3, 3] };
const E_ROCK = { army: [0, 0, 0, 0, 0, 1, 2, 3, 3], navy: [0, 0, 0, 0, 0, 0, 1, 1, 1] };
// what the figure wears. look29 is the rig's uniform code: enlisted only ever 0 (army olive) or 3 (navy jumper),
// officers only ever 2 (navy blues) or 4 (army dress). Shoulder boards and sleeve lace come with 2 and 4.
export function uniformSpec(p) {
  const off = p.track === 'off', navy = p.svc === 'navy';
  return {
    track: p.track, svc: p.svc,
    // JAP-83: Army duty dress (command post, watch, garrison) is Army Fatigues (rig look[29] 11) for every rank;
    // the Army Dress Uniform (4) is the crimson ceremonial tunic, worn for ceremonies and chosen at the wardrobe.
    look29: off ? (navy ? 2 : 11) : navy ? 3 : 11,
    coat: off ? (navy ? 0x111a33 : 0x565a38) : navy ? 0x141d38 : 0x565a38,
    rankCode: navy ? 0 : (off ? 10 + Math.min(11, p.g) : p.g),   // JAP-83: look[37], the earned Army rank
    shirt: off ? 0xf4f3ee : navy ? 0x141d38 : 0xb7ab86,
    band: off ? 0xc9a14a : navy ? 0x14161c : 0x6b4a24,
    chevrons: off ? 0 : E_CHEV[p.svc][p.g - 1], rockers: off ? 0 : E_ROCK[p.svc][p.g - 1], star: !off && p.g === 9,
    boards: off,
    tabs: off ? (navy ? 2 : 1) * 10 + (p.g >= 7 ? 3 : p.g >= 4 ? 2 : 1) : 0,   // the rig's collar tabs (look[33])
  };
}

// ---------------------------------------------------------------- the record
const num = (v, d, lo, hi) => (Number.isFinite(v) ? clamp(Math.round(v), lo, hi) : d);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
function cleanPerson(p) {
  if (!p || typeof p !== 'object' || typeof p.n !== 'string' || !p.n) return null;
  if (!SVCS.includes(p.svc) || (p.track !== 'enl' && p.track !== 'off')) return null;
  const top = p.track === 'off' ? (p.svc === 'army' ? 11 : 7) : 9;   // JAP-83
  p.g = num(p.g, 1, 1, top);
  p.joined = num(p.joined, 1, -40000, 1e7); p.since = num(p.since, p.joined, -40000, 1e7);
  p.watches = num(p.watches, 0, 0, 1e6); p.clean = num(p.clean, 0, 0, p.watches); p.wc = num(p.wc, 0, 0, 1e6); p.handled = num(p.handled, 0, 0, 1e6);
  p.sec = num(p.sec, 0, 0, 2); p.age = num(p.age, 30, 17, 80);
  p.tr = obj(p.tr);
  p.ribbons = (Array.isArray(p.ribbons) ? p.ribbons : []).filter((r) => r && typeof r.k === 'string').slice(0, 18);
  p.commend = (Array.isArray(p.commend) ? p.commend : []).filter((c) => c && typeof c.t === 'string').slice(0, 8);
  p.hist = (Array.isArray(p.hist) ? p.hist : []).filter((h) => h && typeof h.t === 'string').slice(0, HIST);
  return p;
}
const note = (p, d, t) => { p.hist.unshift({ d, t }); if (p.hist.length > HIST) p.hist.length = HIST; };
const ribbon = (p, k, d, why) => {
  if (p.ribbons.length >= 18 || p.ribbons.some((r) => r.k === k)) return false;
  p.ribbons.push({ k, d, why }); note(p, d, 'Awarded: ' + why);
  const award = ribbonInfo(k);
  bus.emit('military:decoration-earned', {
    person: p.n, service: p.svc, section: p.sec, track: p.track, grade: p.g,
    rank: rankOf(p), experience: p.watches, precedence: award?.p || 0,
    key: k, title: award?.t || k, day: d, citation: why,
  });
  return true;
};
const commend = (p, d, t) => { if (!p.commend.some((c) => c.t === t)) { p.commend.unshift({ d, t }); if (p.commend.length > 8) p.commend.length = 8; } };
const blank = (n, svc, track, g, day) => cleanPerson({ n, svc, track, g, joined: day, since: day, watches: 0, clean: 0, wc: 0, handled: 0, sec: 0, tr: {}, ribbons: [], commend: [], hist: [] });

const youName = (G) => String(G.seed?.you?.name || 'You');
export const isHeadOfState = (G) => !!(G.isHead || G.career?.s?.office === 'sov');   // serves on the same rules as anyone

// citizens who may serve: of age, on the world roster, not the player, not already at a hospital
function pool(G) {
  const me = youName(G), busy = new Set((G.career.s.hospitals?.staff || []).map((p) => p?.n));
  return (G.seed?.npcs || []).filter((c) => c && typeof c.name === 'string' && c.name && c.name !== me && !busy.has(c.name) && Number.isFinite(c.age) && c.age >= 18 && c.age <= 60);
}
const SCHOOLED = /teacher|lawyer|engineer|clerk|journalist|bookkeeper|doctor|surveyor|officer|lieutenant|captain|professor/i;
const SEA = /sailor|seaman|shipwright|dock|fisher|boat|ferry|navy|naval|pilot/i;
const fit = (c, svc, track) => (track === 'off' && SCHOOLED.test(c.role || '') ? 4 : 0) + (svc === 'navy' && SEA.test(c.role || '') ? 2 : 0) + (svc === 'army' && /soldier|guard|veteran|sergeant/i.test(c.role || '') ? 3 : 0);
function choose(cands, taken, svc, track, lo, hi) {
  let best = null, sc = -1;
  for (const c of cands) {
    if (taken.has(c.name) || c.age < lo || c.age > hi) continue;
    const v = fit(c, svc, track) + (hashStr(svc + track + ':' + c.name) % 100000) / 100000;
    if (v > sc) { sc = v; best = c; }
  }
  if (best) taken.add(best.name);
  return best;
}
// the founding complement of a station: three watch sections
const FOUNDING = [
  ['off', 4, -1, 34, 55], ['off', 3, 0, 27, 50], ['off', 2, 1, 24, 45], ['enl', 7, 2, 30, 55],
  ['off', 1, 0, 22, 36], ['off', 1, 1, 22, 36], ['off', 1, 2, 22, 36],
  ['enl', 5, 0, 23, 45], ['enl', 6, 1, 25, 48], ['enl', 5, 2, 23, 45],
  ['enl', 2, 0, 18, 30], ['enl', 3, 0, 19, 32], ['enl', 3, 1, 19, 32], ['enl', 4, 1, 20, 34], ['enl', 1, 2, 18, 28], ['enl', 4, 2, 20, 34],
];
function found(G, M, day) {
  const cands = pool(G), taken = new Set(M.people.map((p) => p.n));
  for (const svc of SVCS) {
    if (M.people.some((p) => p.svc === svc)) continue;
    for (const [track, g, sec, lo, hi] of FOUNDING) {
      const c = choose(cands, taken, svc, track, lo, hi) || choose(cands, taken, svc, track, 18, 60);
      if (!c) continue;
      const need = NEED[track], h = hashStr('svc:' + c.name);
      // service before the campaign, bounded by the citizen's age
      const tis = Math.max(need.tis[g], Math.min((c.age - 18) * 365, need.tis[g] + (h % (60 + need.tis[g] / 2 | 0))));
      const p = blank(c.name, svc, track, g, day - tis);
      p.age = c.age; p.since = day - Math.min(tis, h % Math.max(1, need.tig[Math.min(g + 1, need.tig.length - 1)])); p.sec = sec < 0 ? 0 : sec; p.co = sec < 0 || undefined;
      p.clean = p.watches = need.clean[g]; p.wc = need.wc[g];
      p.tr.basic = p.joined + 7; if (track === 'enl' && g >= 4) p.tr.nco = p.since; if (track === 'enl' && g >= 7) p.tr.senior = p.since;
      if (track === 'off') p.tr[c.age < 30 ? 'academy' : 'ocs'] = p.joined;
      if ((track === 'off' && g >= 2) || g >= 7) p.tr.wcq = p.since;
      note(p, p.since, 'Held ' + rankOf(p) + ' when the record opens, ' + Math.floor(tis / 365) + ' years with the colours');
      if (tis >= 3650) ribbon(p, 'svc_long', day, 'Ten years with the colours');
      M.people.push(p);
    }
  }
}

const SEEN = new WeakSet();
export function militaryOf(G) {
  const s = G.career.s, day = s.day || 1;
  let M = s.military;
  if (M && typeof M === 'object' && SEEN.has(M)) return M;
  M = obj(M);
  const names = new Set();
  M.v = 1;
  M.people = (Array.isArray(M.people) ? M.people : []).map(cleanPerson).filter((p) => p && !names.has(p.n) && names.add(p.n)).slice(0, MAX_STATION * 2);
  M.you = M.you ? cleanPerson(obj(M.you)) : null;
  if (M.you) M.you.n = youName(G);
  // whoever already holds the nation's command (the head of state, the Commander-in-Chief, the school's own command) is on
  // the books at the top of the officers' list of their service, never as a recruit: their rank is already achieved
  if (M.you && (s.office === 'sov' || G.isHead || s.acadService?.playerCommand)) {
    const top = RANKS.off[M.you.svc]?.length || 7;
    if (M.you.track !== 'off' || M.you.g < top) { M.you.track = 'off'; M.you.g = top; M.you.since = day; M.you.tr ||= {}; M.you.tr.basic ||= day; delete M.you.co; }
    gradRibbons(M.you, day);
  }
  M.log = (Array.isArray(M.log) ? M.log : []).filter((e) => e && Number.isFinite(e.a) && SVCS.includes(e.st) && Array.isArray(e.inc) && Array.isArray(e.sen)).slice(0, LOG_MAX);
  const cur = curAbs(G);
  M.last = num(M.last, cur - 8, cur - CATCHUP - 1, cur - 1); M.day = num(M.day, day, 1, day);
  M.stood = num(M.stood, -1, -1, cur);
  M.rev = num(M.rev, 0, 0, 1e9);
  M.civ = M.civ && typeof M.civ === 'object' ? M.civ : null;
  M.kept = (Array.isArray(M.kept) ? M.kept : []).filter((r) => r && typeof r.k === 'string').slice(0, 18);   // ribbons from earlier service, carried on
  s.military = M; SEEN.add(M);
  found(G, M, day);
  return M;
}
export const personOf = (G, name) => { const M = militaryOf(G); return name === YOU || name === youName(G) ? M.you : M.people.find((p) => p.n === name) || null; };
export const station = (G, svc) => militaryOf(G).people.filter((p) => p.svc === svc);
export function awardSeamanshipExam(G, score, total) {
  if (!Number.isInteger(score) || !Number.isInteger(total) || total < 1 || score < Math.ceil(total * 0.8) || score > total) return false;
  const M = militaryOf(G), p = M.you;
  if (!p || p.svc !== 'navy') return false;
  const awarded = ribbon(p, 'nav_seaman', G.career.s.day || 1, `Passed the Naval Academy seamanship practical (${score}/${total}).`);
  if (awarded) M.rev++;
  return awarded;
}

// ---------------------------------------------------------------- the watch bill
const CACHE = new WeakMap();
const senior = (a, b) => (a.track === b.track ? b.g - a.g : a.track === 'off' ? -1 : 1) || a.since - b.since || (a.n < b.n ? -1 : 1);
function sections(M, svc) {
  let C = CACHE.get(M);
  if (!C || C.rev !== M.rev) CACHE.set(M, (C = { rev: M.rev, by: {} }));
  return (C.by[svc] ||= (() => {
    const out = [0, 1, 2].map(() => ({ wc: [], ood: [], sow: [], sen: [] })), all = { wc: [], ood: [], sow: [], sen: [] };
    for (const p of M.people.filter((q) => q.svc === svc && !q.co).sort(senior)) {
      const add = (post) => { out[p.sec][post].push(p); all[post].push(p); };
      if (p.track === 'off') add('ood'); else add(p.g >= 5 ? 'sow' : 'sen');
      if (qualified(p, 'wc')) add('wc');
    }
    out.all = all;
    return out;
  })());
}
// who stands what on watch `abs`: the same answer every time for the same roster. Sections turn about; within a section
// the qualified take the post in turn. Nobody holds two posts.
export function billFor(G, svc, abs) {
  const M = militaryOf(G), sec = ((abs % 3) + 3) % 3, S = sections(M, svc), L = S[sec], turn = Math.floor(abs / 3), used = [];
  const take = (post, off = 0) => {
    for (const list of [L[post], S.all[post]]) for (let i = 0; i < list.length; i++) { const p = list[(turn + off + i) % list.length]; if (!used.includes(p)) { used.push(p); return p; } }
    return null;
  };
  return { a: abs, st: svc, d: dayOfAbs(abs), w: watchOfAbs(abs), sec, wc: take('wc'), ood: take('ood'), sow: take('sow'), sen: [take('sen'), take('sen', 1)].filter(Boolean) };
}
// what the world is doing on that day: nothing is invented
export function incidentsFor(G, day) {
  const s = G.career.s, today = s.day || 1, out = [];
  const storm = (() => { try { return G.weatherOn?.(day) === 'storm'; } catch (e) { return false; } })();
  if (day === today ? (+s.flood || 0) > 0.25 : day === today - 1 && storm) out.push('flood');
  if ((s.geo?.war || []).some((w) => w.a === 'us' || w.b === 'us')) out.push('war');
  if (storm) out.push('storm');
  if ((s.milestones || []).some((m) => m.d === day && /\b(riot|strike|fire|protest|march|mob)\b/i.test(m.t || ''))) out.push('alarm');
  return out;
}
export const INCIDENT = {
  flood: { t: 'Flood emergency on the river', act: 'turned out the relief party to the wharf' },
  war: { t: 'War alert and mobilization', act: 'doubled the gate sentries and stood the reserve to' },
  storm: { t: 'Civil defense: storm warning', act: 'manned the civil defense posts and secured the grounds' },
  alarm: { t: 'Base security alarm in the town', act: 'closed the gate to the public and posted a picket' },
};

// ---------------------------------------------------------------- what a watch does to a record
function credit(p, e, clean, asWc) {
  p.watches++; if (!clean) return;
  p.clean++; if (asWc) { p.wc++; if (e.inc.length) p.handled++; }
  if (e.inc.includes('flood')) ribbon(p, 'svc_flood', e.d, 'Flood relief on the river, stood on watch day ' + e.d);
  if (e.inc.includes('war')) ribbon(p, p.svc === 'navy' ? 'svc_harbor' : 'svc_frontier', e.d, (p.svc === 'navy' ? 'Harbor defence' : 'Frontier service') + ' in time of war, day ' + e.d);
  const n = p.clean; if (n === 25 || n === 50 || n === 100 || n === 250) commend(p, e.d, 'Commended for ' + n + ' clean watches');
  if (asWc && e.inc.includes('flood')) commend(p, e.d, 'Commended for command of the watch during the flood of day ' + e.d);
  if (p.wc >= 10 && p.handled >= 1) ribbon(p, 'svc_merit', e.d, 'Ten watches commanded, with an emergency met among them');
}
const names = (e) => [e.wc, e.ood, e.sow, ...e.sen].filter(Boolean);
function write(M, e) {
  // the watch before is relieved by this one's commander: one hand takes it from another
  const prev = M.log.find((x) => x.st === e.st && x.a === e.a - 1);
  if (prev) { prev.rb = e.wc; e.from = prev.wc; }
  M.log.unshift(e); if (M.log.length > LOG_MAX) M.log.length = LOG_MAX;
}
function entryFor(G, svc, abs, inc) {
  if (!Array.isArray(inc)) inc = incidentsFor(G, dayOfAbs(abs)) || [];
  const b = billFor(G, svc, abs), n = (p) => (p ? p.n : null);
  const e = { a: abs, st: svc, d: b.d, w: b.w, wc: n(b.wc), ood: n(b.ood), sow: n(b.sow), sen: b.sen.map(n), inc, act: inc.length ? inc.map((k) => INCIDENT[k].act).join('; ') : 'posts inspected, all secure', insp: !!b.wc, signed: !!b.wc };
  return { e, b };
}
function closeWatch(G, M, svc, abs, inc) {
  const { e, b } = entryFor(G, svc, abs, inc);
  for (const p of [b.wc, b.ood, b.sow, ...b.sen]) if (p) credit(p, e, true, p === b.wc);
  write(M, e);
}

// ---------------------------------------------------------------- promotion: the same list of requirements for everyone
const more = (n, w, pl = 's') => n + ' more ' + w + (n === 1 ? '' : pl);
const offTop = (p) => (p.svc === 'army' ? 11 : 7);   // JAP-83: Army officers may rise to O-11
const needOf = (p) => (p.track === 'off' && p.svc === 'army' ? NEED.offArmy : NEED[p.track]);
export function nextStep(p, day) {
  const top = p.track === 'off' ? offTop(p) : 9;
  if (p.g >= top) return { g: null, ok: false, need: [] };
  const g = p.g + 1, N = needOf(p), need = [];
  if (day - p.since < N.tig[g]) need.push(more(N.tig[g] - (day - p.since), 'day') + ' in grade');
  if (day - p.joined < N.tis[g]) need.push(more(N.tis[g] - (day - p.joined), 'day') + ' of service');
  if (p.clean < N.clean[g]) need.push(more(N.clean[g] - p.clean, 'clean watch', 'es'));
  if (p.wc < N.wc[g]) need.push(more(N.wc[g] - p.wc, 'watch', 'es') + ' in command');
  if (!p.tr.basic) need.push(COURSES.basic);
  if (p.track === 'enl' && g >= 5 && !p.tr.nco) need.push(COURSES.nco);
  if (p.track === 'enl' && g >= 8 && !p.tr.senior) need.push(COURSES.senior);
  if (p.track === 'off' && g >= 7 && !p.ribbons.some((r) => r.k === 'svc_merit')) need.push('the Distinguished Service ribbon');
  if (p.track === 'off' && g >= 8 && !p.ribbons.some((r) => r.k === 'svc_merit')) need.push('the Distinguished Service ribbon for general officer grades');
  return { g, ok: !need.length, need, rank: RANKS[p.track][p.svc][g - 1] };
}
// the same requirements as a yes or no, for the daily round (nextStep says them in words)
function due(p, day) {
  const off = p.track === 'off', g = p.g + 1;
  if (g > (off ? offTop(p) : 9)) return 0;
  const N = needOf(p);
  if (day - p.since < N.tig[g] || day - p.joined < N.tis[g] || p.clean < N.clean[g] || p.wc < N.wc[g] || !p.tr.basic) return 0;
  if (off) return g >= 7 && !p.ribbons.some((r) => r.k === 'svc_merit') ? 0 : g;
  return (g >= 5 && !p.tr.nco) || (g >= 8 && !p.tr.senior) ? 0 : g;
}
// courses passed and promotions due on `day`; one grade at most in a day
// ---------------------------------------------------------------- trials: inspection, the range, the fitness test
// Everyone sits them on their own cycle (a week, a month, a fortnight from the day they joined), and how they do follows
// from what their record shows: discipline (the share of their watches stood clean), experience (watches stood) and age,
// with the morning's own small variation from their name and the day. The player sits the same trials by hand
// (ui/servicetrials.js) and the result goes through trialResult() on the same thresholds.
export const TRIALS = {
  insp: { t: 'dress inspection', every: 7, pass: 'no gigs' },
  range: { t: 'qualifying range', every: 28, pass: '70 of 100 (sharpshooter), 85 (expert)' },
  pt: { t: 'physical fitness test', every: 14, pass: '200 of 300 (pass), 270 (excellence)' },
};
const morning = (p, day, k) => (hashStr(k + ':' + p.n + ':' + day) % 1000) / 1000;
export function trialResult(p, kind, score, day) {
  p.tr ||= {}; const got = [];
  const give = (k, why) => { if (ribbon(p, k, day, why)) got.push(k); };
  if (kind === 'insp') {
    if (score >= 1) { p.tr.inspN = (p.tr.inspN | 0) + 1; note(p, day, 'Passed dress inspection (' + p.tr.inspN + ' to date).'); } else note(p, day, 'Gigged at dress inspection.');
    if ((p.tr.inspN | 0) >= 3) give('insp_dress', 'Three dress inspections passed without a gig');
    if ((p.tr.inspN | 0) >= 10) give('insp_honor', 'Ten faultless dress inspections');
  } else if (kind === 'range') {
    p.tr.rangeBest = Math.max(p.tr.rangeBest | 0, score | 0); note(p, day, 'Fired the qualifying range: ' + (score | 0) + ' of 100.');
    if (score >= 70) give('range_sharp', 'Qualified sharpshooter, ' + (score | 0) + ' of 100');
    if (score >= 85) give('range_expert', 'Qualified expert, ' + (score | 0) + ' of 100');
  } else if (kind === 'pt') {
    note(p, day, 'Physical fitness test: ' + (score | 0) + ' of 300.');
    if (score >= 200) p.tr.ptN = (p.tr.ptN | 0) + 1;
    if ((p.tr.ptN | 0) >= 2) give('pt_test', 'Passed the physical fitness test on two days');
    if (score >= 270) give('pt_excel', 'Scored ' + (score | 0) + ' of 300 on the fitness test');
  }
  p.tr['last_' + kind] = day;
  return got;
}
function trials(G, p, day) {
  const since = day - p.joined; if (since < 7) return false;
  const disc = p.watches ? p.clean / p.watches : 0.5, exp = Math.min(1, p.watches / 120), age = p.age || 30;
  let did = false;
  for (const kind of Object.keys(TRIALS)) {
    if ((since + (hashStr(kind + p.n) % TRIALS[kind].every)) % TRIALS[kind].every !== 0 || p.tr['last_' + kind] === day) continue;
    const h = morning(p, day, kind);
    const score = kind === 'insp' ? (0.55 * disc + 0.25 * exp + 0.2 * h >= 0.62 ? 1 : 0)
      : kind === 'range' ? clamp(Math.round(40 + 40 * exp + 15 * disc + 20 * h - Math.max(0, age - 45) * 0.6), 0, 100)
      : clamp(Math.round(300 - Math.max(0, age - 22) * 4.5 - 60 * h + 25 * exp), 0, 300);
    trialResult(p, kind, score, day); did = true;
  }
  return did;
}
// each state's own ribbon, to a member from that state with twenty-five clean watches
let HOME = null;
function homeState(G, n) {
  if (!HOME || HOME.G !== G) { HOME = { G, m: new Map() }; for (const q of [...(G.seed?.npcs || []), ...(G.seed?.people || [])]) if (q?.name && q.state) HOME.m.set(q.name, q.state); }
  return n === youName(G) ? (G.seed?.you?.state || null) : HOME.m.get(n) || null;
}
function stateRibbon(G, p, day) {
  if (p.clean < 25) return false;
  const st = homeState(G, p.n), k = st && stateRibbonKey(st);
  return !!(k && ribbon(p, k, day, 'Commended by the state of ' + st + ' for twenty-five clean watches'));
}
function review(G, M, p, day) {
  let changed = false;
  const course = (k) => { p.tr[k] = day; note(p, day, 'Passed: ' + COURSES[k]); changed = true; };
  if (!p.tr.basic && day - p.joined >= 7 && p.clean >= 2) course('basic');
  if (!p.tr.nco && p.track === 'enl' && p.g >= 3 && p.clean >= 12) course('nco');
  if (!p.tr.senior && p.track === 'enl' && p.g >= 6 && p.clean >= 50) course('senior');
  if (!p.tr.wcq && p.clean >= 20 && (p.track === 'off' ? p.g >= 2 : p.g >= 7)) course('wcq');
  if (day - p.joined >= 3650) ribbon(p, 'svc_long', day, 'Ten years with the colours');
  if (p !== M.you && trials(G, p, day)) changed = true;
  if (stateRibbon(G, p, day)) changed = true;
  const g = due(p, day);
  // one Master Chief or Sergeant Major, and one flag officer, to a service
  const full = g && g === (p.track === 'off' ? 7 : 9) && [...M.people, M.you].some((q) => q && q !== p && q.svc === p.svc && q.track === p.track && q.g === g);
  if (g && !full) { p.g = g; p.since = day; note(p, day, 'Promoted to ' + rankOf(p) + ' (' + payGrade(p) + ')'); changed = true; }
  return changed;
}

// ---------------------------------------------------------------- joining and commissioning
const lightest = (M, svc, track) => [0, 1, 2].map((s) => [M.people.filter((p) => p.svc === svc && p.sec === s && p.track === track && !p.co).length, s]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0][1];
export const ocsEligible = (p, day) => {
  const need = [];
  if (p.track !== 'enl') need.push('already commissioned');
  if (p.g < 5) need.push('grade E-5 or above');
  if (p.clean < 30) need.push((30 - p.clean) + ' more clean watches');
  if (!p.tr.nco) need.push(COURSES.nco);
  if (day - p.joined < 60) need.push((60 - (day - p.joined)) + ' more days of service');
  if (p.age > 42) need.push('under 43 years of age');
  return need;
};
// enlisted to officer: the track, grade and date change together; uniform and insignia follow from them
function toOfficer(p, day, how, text) {
  p.track = 'off'; p.g = 1; p.since = day; p.tr[how] = day; p.tr.basic ||= day; delete p.co;
  note(p, day, text + ' Commissioned ' + rankOf(p) + ' (O-1).');
}
function accessions(G, M, day) {
  let changed = false;
  for (const svc of SVCS) {
    let officers = 0, juniors = 0, ncos = 0, total = 0;
    for (const p of M.people) if (p.svc === svc) { total++; if (p.track === 'off') officers++; else if (p.g <= 4) juniors++; else ncos++; }
    if (!total) continue;
    // a full station with no one to stand sentry: the longest-serving NCO, by the record, passes to the reserve
    if (juniors < MAX_JUNIOR && total >= MAX_STATION && ncos > 6) {
      const old = M.people.filter((p) => p.svc === svc && p.track === 'enl' && p.g >= 5).sort((a, b) => a.joined - b.joined || (a.n < b.n ? -1 : 1))[0];
      M.people.splice(M.people.indexOf(old), 1); total--; changed = true;
    }
    if (officers < OFFICERS && total <= MAX_STATION) {
      let c = null;
      for (const p of M.people) if (p.svc === svc && p.track === 'enl' && p.g >= 5 && p.clean >= 30 && p.tr.nco && p.age <= 42 && day - p.joined >= 60 && (!c || senior(p, c) < 0)) c = p;
      if (c && ncos > 3) { toOfficer(c, day, 'ocs', COURSES.ocs + '.'); c.sec = lightest(M, svc, 'off'); changed = true; }
      else if (officers < OFFICERS - 3 && total < MAX_STATION) {
        const k = choose(pool(G), new Set(M.people.map((p) => p.n)), svc, 'off', 22, 34);
        if (k) { const p = blank(k.name, svc, 'off', 1, day); p.age = k.age; p.tr.academy = p.tr.basic = day; p.sec = lightest(M, svc, 'off'); note(p, day, 'Commissioned from the academy list.'); M.people.push(p); changed = true; total++; }
      }
    }
    if (juniors < MAX_JUNIOR && total < MAX_STATION) {
      const k = choose(pool(G), new Set(M.people.map((p) => p.n)), svc, 'enl', 18, 32);
      if (k) { const p = blank(k.name, svc, 'enl', 1, day); p.age = k.age; p.sec = lightest(M, svc, 'enl'); note(p, day, 'Enlisted.'); M.people.push(p); changed = true; }
    }
  }
  return changed;
}
// the course counted as completed: the academy's entry and graduation ribbons go on the record with it
const gradRibbons = (p, day) => { p.ribbons ||= []; const k = p.svc === 'navy' ? ['nav_entry', 'nav_grad'] : ['col_entry', 'col_grad']; ribbon(p, k[0], day, 'Entered the ' + (p.svc === 'navy' ? 'Naval Academy' : 'Military College') + '.'); ribbon(p, k[1], day, 'Graduated from the ' + (p.svc === 'navy' ? 'Naval Academy' : 'Military College') + ', the course completed.'); };
const s0 = (G) => { const s = G.career.s; return s.office === 'sov' || !!G.isHead || !!s.acadService?.playerCommand; };
export function enlist(G, svc) {
  const M = militaryOf(G), day = G.career.s.day || 1;
  if (!SERVICE[svc]) return { ok: false, text: 'No such service.' };
  if (M.you) return { ok: false, text: 'You are already on the books: ' + titled(M.you) + '.' };
  M.prior = G.career.s.service || null;
  M.you = blank(youName(G), svc, 'enl', 1, day); M.you.age = num(G.seed?.you?.age, 30, 17, 80); note(M.you, day, 'Took the oath and enlisted in the ' + SERVICE[svc].name + '.'); M.rev++; carryOver(M, day);
  if (s0(G)) { const top = RANKS.off[svc].length; M.you.track = 'off'; M.you.g = top; M.you.tr ||= {}; M.you.tr.basic ||= day; gradRibbons(M.you, day); note(M.you, day, 'Took the oath as ' + titled(M.you) + ', the rank already held.'); return { ok: true, text: 'You are on the books at the rank you already hold: ' + titled(M.you) + ', ' + SERVICE[svc].name + '.' }; }
  return { ok: true, text: 'You are sworn in: ' + titled(M.you) + ', ' + SERVICE[svc].name + '. Recruit training is passed after a week and two clean watches.' };
}
// what in the record opens a commission, and in which service
// JAP-83 commissioning gate: an officer's commission (Lieutenant / Ensign and above) takes graduation from a
// commissioning school: the Military College or the Naval Academy (your alma mater there, or passing out with its
// commission ribbon), or Officer Candidate School itself (E-5, the NCO course and thirty clean watches). Lessons sat
// or courses run at an academy are attendance, not graduation.
export function commissioningSchool(G, svc) {
  const s = G.career.s, alma = G.seed?.you?.alma, ak = typeof alma === 'string' ? alma : alma?.k;
  if (ak === (svc === 'navy' ? 'naval' : 'college')) return true;
  const want = svc === 'navy' ? 'nav_grad' : 'col_grad', p = s.military?.you;
  if (p && Array.isArray(p.ribbons) && p.ribbons.some((r) => r && r.k === want)) return true;
  const academic = schoolTranscript(G, youName(G));
  return !!(academic?.graduated && academic.institution === (svc === 'navy' ? 'naval_academy' : 'military_college'));
}
export function commissionPaths(G) {
  const M = militaryOf(G), s = G.career.s, day = s.day || 1, p = M.you, out = [];
  if (p?.track === 'off') return out;
  const acad = { army: commissioningSchool(G, 'army'), navy: commissioningSchool(G, 'navy') };
  for (const svc of SVCS) if (acad[svc] && (!p || p.svc === svc)) out.push({ key: 'academy:' + svc, svc, how: 'academy', t: 'Take your commission from the ' + (svc === 'navy' ? 'Naval Academy' : 'Military College') });
  if (p && !ocsEligible(p, day).length) out.push({ key: 'ocs:' + p.svc, svc: p.svc, how: 'ocs', t: 'Go to Officer Candidate School' });
  return out;
}
export function commission(G, key) {
  const M = militaryOf(G), day = G.career.s.day || 1, path = commissionPaths(G).find((x) => x.key === key);
  if (!path) return { ok: false, text: 'Your record does not open that commission: it takes the academy\u2019s course, or E-5 with thirty clean watches and the NCO course.' };
  if (!M.you) { M.prior = G.career.s.service || null; M.you = blank(youName(G), path.svc, 'enl', 1, day); carryOver(M, day); }
  M.you.age = num(G.seed?.you?.age, M.you.age, 17, 80);
  toOfficer(M.you, day, path.how, COURSES[path.how] + '.'); M.rev++;
  return { ok: true, text: 'Your commission is read out. You are ' + titled(M.you) + ', ' + SERVICE[path.svc].name + '.' };
}

// ribbons earned in one branch are worn in the next: a new record starts with them (and they stay on a discharge)
function carryOver(M, day) {
  const p = M.you; if (!p) return;
  let n = 0; for (const r of M.kept) if (!p.ribbons.some((x) => x.k === r.k) && p.ribbons.length < 18) { p.ribbons.push({ k: r.k, d: r.d, why: r.why }); n++; }
  if (n) note(p, day, n + ' ribbon' + (n > 1 ? 's' : '') + ' from earlier service carried onto the record.');
}
// leaving the service closes the record and gives back whatever standing the character had before it
export function leaveService(G) {
  const M = militaryOf(G), p = M.you;
  if (!p) return { ok: false, text: 'You are not in the service.' };
  for (const r of p.ribbons || []) if (!M.kept.some((x) => x.k === r.k) && M.kept.length < 18) M.kept.push({ k: r.k, d: r.d, why: r.why, svc: p.svc });
  M.you = null; G.career.s.service = M.prior || null; M.prior = null; M.rev++;
  return { ok: true, text: 'Your discharge is signed. ' + titled(p) + ' returns to civil life. Rank and watches close with the record; the ribbons are yours to keep and wear.' };
}

// ---------------------------------------------------------------- the player stands a watch
export function playerPosts(G) {
  const M = militaryOf(G), p = M.you;
  if (!p || M.stood >= curAbs(G)) return [];
  return Object.keys(POSTS).filter((k) => qualified(p, k));
}
// relieve whoever holds `post` and stand the rest of the watch. A commander who leaves the posts uninspected or the log
// unsigned has stood a watch, but not a clean one. The clock is the caller's to move.
export function standWatch(G, post, o = {}) {
  const M = militaryOf(G), p = M.you, abs = curAbs(G);
  if (!p) return { ok: false, text: 'You are not in the service.' };
  if (!playerPosts(G).includes(post)) return { ok: false, text: M.stood >= abs ? 'You have stood this watch.' : 'You are not qualified for that post.' };
  advance(G);
  const { e, b } = entryFor(G, p.svc, abs), me = p.n;
  const relieved = post === 'sen' ? e.sen[0] : e[post];
  // if you take a post, its holder stands down, and no one else holds two
  if (post === 'sen') e.sen = [me, ...e.sen.slice(1)]; else e[post] = me;
  const clean = post === 'wc' ? !!(o.inspected && o.signed) : true;
  if (post === 'wc') { e.insp = !!o.inspected; e.signed = !!o.signed; }
  e.you = post; e.relieved = relieved;
  for (const q of [b.wc, b.ood, b.sow, ...b.sen]) if (q && q.n !== relieved && names(e).includes(q.n)) credit(q, e, true, q.n === e.wc);
  credit(p, e, clean, post === 'wc');
  write(M, e); M.stood = abs; M.rev++;
  review(G, M, p, G.career.s.day || 1);
  return { ok: true, clean, entry: e, relieved, text: 'You relieve ' + (relieved || 'an empty post') + ' as ' + postName(post, p.svc) + ', ' + WATCHES[e.w].name + (clean ? '. The watch is logged clean.' : '. The watch is logged, but not clean: the posts were not inspected and the log signed.') };
}

// ---------------------------------------------------------------- time passes
export function advance(G) {
  const M = militaryOf(G), cur = curAbs(G), day = G.career.s.day || 1;
  let did = false;
  if (M.last < cur - 1) {
    let d = null, inc = null;   // no day yet: the first watch looks up its own day's incidents, day 0 of a new world included
    for (let a = Math.max(M.last + 1, cur - CATCHUP); a < cur; a++) {
      if (dayOfAbs(a) !== d) inc = incidentsFor(G, (d = dayOfAbs(a)));
      for (const svc of SVCS) if (!(M.stood === a && M.you?.svc === svc)) closeWatch(G, M, svc, a, inc);
    }
    M.last = cur - 1; did = true;
  }
  if (M.day < day) {
    let changed = false;
    for (const p of M.people) if (review(G, M, p, day)) changed = true;
    if (M.you && review(G, M, M.you, day)) changed = true;
    if (accessions(G, M, day)) changed = true;
    M.day = day; if (changed) M.rev++; did = true;
  }
  return did;
}
