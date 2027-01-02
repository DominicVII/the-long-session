// Commands, tabs and name tapes: where every serving man and woman is posted, and what they wear to show it.
// - UNITS: the commands a graduate can be posted to, by branch. The tabbed commands (Rangers, Airborne, Special Forces,
//   Sappers, Sea Raiders, Submariners, Fleet Marines, Pathfinders) take only those who meet their standard on their
//   academy record, and only so many: a stronger candidate takes the place of the weakest holder, as with the teaching
//   posts. Everyone else goes to the line command of their branch.
// - assignUnit(G, st): post a graduate on their record (no dice: their best events, their ribbons, a hash for ties).
// - unitOf(G, name, branch): the command a person serves in now (a graduate's record, else the posting kept for them).
// - installIdentity(G): stamps a uniformed look with the wearer's surname (the name tape, look[38]) and their command
//   (the shoulder tab and patch, look[39]) so the rig can draw them; called for every person's figure as it is built.
import { IDENT } from '../actors/rig.js';
import { packedService, SERVICE_MARKS } from '../actors/uniform_service.js';

export const BASE_NAME = 'Fort Steadfast';
export const NAVY_YARD_NAME = 'Esopus Navy Yard';
export const AIR_BASE_NAME = 'Air Force Academy';
const h = (s) => { let x = 2166136261; for (const c of String(s)) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; };
const A = (st, k) => st.apt?.[k] ?? 0.5;
const has = (st, id) => (st.ribbons || []).some((r) => (r.id || r) === id);

// tab: the arc over the shoulder seam [text, ground, letters]; patch: the command's own badge [field, device]
export const UNITS = {
  ranger: { b: 'army', n: '1st Ranger Battalion', tab: ['RANGER', 0x111111, 0xe0b84a], patch: [0x111111, 0xe0b84a], where: BASE_NAME, cap: 6, std: 0.8,
    score: (st) => (A(st, 'marks') + A(st, 'assault')) / 2 + (has(st, 'combat') ? 0.08 : 0) + (has(st, 'valor') ? 0.1 : 0), why: 'marksmanship and the assault course' },
  sf: { b: 'army', n: '3rd Special Forces Group', tab: ['SPECIAL FORCES', 0x111111, 0xe0b84a], patch: [0x2a4a7a, 0xe0b84a], where: BASE_NAME, cap: 4, std: 0.82,
    score: (st) => (A(st, 'tactics') + A(st, 'marks')) / 2 + (has(st, 'campaign') ? 0.08 : 0) + (has(st, 'combat') ? 0.05 : 0), why: 'tactics and marksmanship' },
  airborne: { b: 'army', n: 'The Sky Brigade', tab: ['AIRBORNE', 0x1f3a6e, 0xf2f0e6], patch: [0x1f3a6e, 0xf2f0e6], where: BASE_NAME, cap: 8, std: 0.76,
    score: (st) => (A(st, 'assault') + A(st, 'drill')) / 2 + (has(st, 'deploy') ? 0.05 : 0), why: 'the assault course and endurance' },
  sapper: { b: 'army', n: 'The River Engineers', tab: ['SAPPER', 0x8a1c22, 0xf2f0e6], patch: [0x8a1c22, 0xf2f0e6], where: BASE_NAME, cap: 6, std: 0.74,
    score: (st) => (A(st, 'tactics') + A(st, 'drill')) / 2, why: 'tactics and endurance' },
  line_army: { b: 'army', n: '1st River Division', tab: null, patch: [0x7a1f2b, 0xf2f0e6], where: BASE_NAME, line: true },
  raider: { b: 'navy', n: 'Sea Raider Teams', tab: ['SEA RAIDER', 0x0f1a2e, 0xe0b84a], patch: [0x0f1a2e, 0xe0b84a], where: NAVY_YARD_NAME, cap: 5, std: 0.8,
    score: (st) => (A(st, 'seamanship') + A(st, 'assault')) / 2 + (has(st, 'combat') ? 0.08 : 0), why: 'seamanship and the assault course' },
  marine: { b: 'navy', n: 'The Fleet Marines', tab: ['FLEET MARINE', 0x7a1f2b, 0xe0b84a], patch: [0x7a1f2b, 0xe0b84a], where: NAVY_YARD_NAME, cap: 8, std: 0.75,
    score: (st) => (A(st, 'marks') + A(st, 'drill')) / 2 + (has(st, 'deploy') ? 0.04 : 0), why: 'marksmanship and drill' },
  sub: { b: 'navy', n: 'The Submarine Service', tab: ['SUBMARINE', 0x0f1a2e, 0xc4c9d0], patch: [0x0f1a2e, 0xc4c9d0], where: NAVY_YARD_NAME, cap: 6, std: 0.77,
    score: (st) => (A(st, 'seamanship') + A(st, 'tactics')) / 2, why: 'seamanship and tactics' },
  line_navy: { b: 'navy', n: 'The Home Fleet', tab: null, patch: [0x1f3a6e, 0xe0b84a], where: NAVY_YARD_NAME, line: true },
  pathfinder: { b: 'air', n: 'The Pathfinder Wing', tab: ['PATHFINDER', 0x2a3240, 0xe0b84a], patch: [0x2a3240, 0xe0b84a], where: BASE_NAME, cap: 5, std: 0.78,
    score: (st) => (A(st, 'tactics') + A(st, 'marks')) / 2, why: 'tactics and marksmanship' },
  line_air: { b: 'air', n: '1st Air Wing', tab: null, patch: [0x4a5a72, 0xf2f0e6], where: AIR_BASE_NAME, line: true },
  ghq: { b: 'any', n: 'General Headquarters', tab: ['HEADQUARTERS', 0x111111, 0xe0b84a], patch: [0x7a1f2b, 0xe0b84a], where: 'the Capitol' },
  faculty: { b: 'any', n: 'Academy faculty', tab: ['INSTRUCTOR', 0x2a2a2a, 0xe0b84a], patch: [0x3a2a14, 0xe0b84a], where: 'the academies' },
};
const branchOfAcad = (st) => (st.acad === 'naval' ? 'navy' : st.acad === 'air' ? 'air' : 'army');

// the selection: the best command the graduate meets the standard of, a place won from the weakest holder if all are filled
export function assignUnit(G, st, day = 0, quiet = true) {
  const L = G.career?.s?.acadService?.students || [], b = branchOfAcad(st);
  const cands = Object.entries(UNITS).filter(([, u]) => u.b === b && u.score).map(([k, u]) => [k, u, u.score(st)]).filter((x) => x[2] >= x[1].std)
    .sort((x, y) => y[2] - x[2] || (h(st.id + x[0]) % 97) - (h(st.id + y[0]) % 97));
  for (const [k, u, sc] of cands) {
    const holders = L.filter((x) => x !== st && x.unit?.k === k);
    if (holders.length < u.cap) return post(G, st, k, day, sc, null, quiet);
    const weak = holders.sort((p, q) => UNITS[k].score(p) - UNITS[k].score(q))[0];
    if (sc > UNITS[k].score(weak) + 0.03) { post(G, weak, 'line_' + b, day, 0, null, quiet); weak.unit.lost = k; return post(G, st, k, day, sc, weak.name, quiet); }
  }
  return post(G, st, 'line_' + b, day, 0, null, quiet);
}
function post(G, st, k, day, sc, won, quiet) {
  const u = UNITS[k];
  st.unit = { k, n: u.n, where: u.where, since: day, why: u.why ? u.why + (won ? '; took the place of ' + won : '') : 'posted to the line', hist: [...(st.unit?.hist || []), ...(st.unit && st.unit.k !== k ? [{ k: st.unit.k, n: st.unit.n, to: day }] : [])] };
  if (!quiet && u.tab) G.career?.log?.(`${st.rank || ''} ${st.name} earns the ${u.tab[0].toLowerCase()} tab: posted to the ${u.n}, ${u.where}.`.replace(/^ /, ''), 'town');
  return st.unit;
}


// Ensure every commissioned career graduate has a valid, up-to-date unit posting (backfills older saves cleanly).
export function ensurePostings(G, day = G?.career?.s?.day || 1) {
  const L = G?.career?.s?.acadService?.students;
  if (!Array.isArray(L) || !L.length) return 0;
  let fixed = 0;
  for (const st of L) {
    if (!st || st.status === 'student' || st.path?.k !== 'career') continue;
    const u = st.unit && UNITS[st.unit.k];
    if (!u) {
      const nu = assignUnit(G, st, day, true);
      if (st.path) st.path.where = nu.n + ', ' + nu.where;
      fixed++;
    } else if (st.unit.where !== u.where || st.unit.n !== u.n) {
      st.unit.where = u.where;
      st.unit.n = u.n;
      if (st.path) st.path.where = u.n + ', ' + u.where;
      fixed++;
    }
  }
  return fixed;
}

// where a person serves now: their graduate record if they have one, else the posting kept for them by name
const byName = new WeakMap();
function gradIndex(G) {
  const L = G.career?.s?.acadService?.students || [];
  let e = byName.get(L); if (e && e.n === L.length) return e.m;
  const m = new Map(); for (const st of L) if (st.name) m.set(st.name, st); byName.set(L, { n: L.length, m }); return m;
}
export function unitOf(G, name, branch, tier = 0) {
  if (!name) return null;
  const st = gradIndex(G).get(name);
  if (st) {
    if (st.status === 'student') return null;   // a cadet wears no command's tab until posted
    if (st.path?.k === 'instructor' || st.path?.k === 'ta') return { k: 'faculty', n: (st.path.where || 'Academy') + ' faculty', where: st.path.where };
    if (st.unit) return st.unit;
    return null;
  }
  const s = G.career?.s; if (!s) return null;
  const keep = (s.unitsKept ||= {});
  if (keep[name]) return { k: keep[name], ...UNITS[keep[name]] };
  const k = tier >= 4 ? 'ghq' : branch === 'navy' ? 'line_navy' : branch === 'air' ? 'line_air' : 'line_army';
  keep[name] = k; return { k, ...UNITS[k] };
}

// which branch a uniformed look belongs to (null when it is not a service uniform)
export function branchOfLook(l) {
  if (!l) return null;
  const u = l[29] | 0;
  if ((u === 7 || u === 8) && !l[33]) return null;   // academy dress without a service record carries no command badge
  return packedService(l);
}

// Fleet Marines belong to the Navy; a separate Marine uniform wears the Marines' own marks only.
export function unitFits(U, service) {
  if (!U || !service) return false;
  if (U.b === 'any' || U.b === service) return true;
  return service === 'marine' && U === UNITS.marine;
}

SERVICE_MARKS.filter = (id, service) => {
  if (!Array.isArray(id)) return null;
  const all = Object.values(UNITS);
  const allowed = all.filter((u) => unitFits(u, service));
  const rockerFits = (text) => {
    const owners = all.filter((u) => u.tab && u.tab[0] === text);
    return !owners.length || owners.some((u) => unitFits(u, service));
  };
  const rockers = [];
  if (id[0]) rockers.push([id[0], id[1], id[2]]);
  if (Array.isArray(id[5])) for (const r of id[5]) if (Array.isArray(r) && r[0]) rockers.push(r);
  const kept = rockers.filter((r) => rockerFits(r[0]));
  const samePatch = (u) => u.patch && u.patch[0] === id[3] && u.patch[1] === id[4];
  const patchFits = !all.some(samePatch) || allowed.some(samePatch);
  if (kept.length === rockers.length && patchFits) return id;
  const line = UNITS['line_' + (service === 'marine' ? 'navy' : service)];
  const replacement = service === 'marine' ? UNITS.marine : line;
  const kOwner = kept.map((r) => allowed.find((u) => u.tab && u.tab[0] === r[0])).find(Boolean);
  const patch = patchFits ? [id[3], id[4]] : (kOwner || replacement || UNITS.ghq).patch;
  const first = kept[0] || ['', 0, 0], extra = kept.slice(1);
  return extra.length ? [first[0], first[1], first[2], patch[0], patch[1], extra] : [first[0], first[1], first[2], patch[0], patch[1]];
};
export const surnameOf = (name) => String(name || '').replace(/\s*\(.*\)$/, '').trim().split(/\s+/).pop().toUpperCase().replace(/[^A-Z\-']/g, '').slice(0, 11);

function isPlayerName(G, name) {
  if (!name) return false;
  const pn = G?.seed?.you?.name || G?.career?.s?.playerName || "";
  return !!pn && surnameOf(pn) === surnameOf(name);
}

export function earnedTabsOf(G, name = null) {
  const s = G?.career?.s; if (!s) return [];
  if (!name || isPlayerName(G, name)) {
    const arr = Array.isArray(s.earnedTabs) ? s.earnedTabs : [];
    return arr.filter((k) => UNITS[k]?.tab);
  }
  const st = gradIndex(G).get(name);
  if (!st) return [];
  const out = [];
  if (st.unit?.k && UNITS[st.unit.k]?.tab) out.push(st.unit.k);
  if (Array.isArray(st.tabs)) for (const k of st.tabs) if (UNITS[k]?.tab && !out.includes(k)) out.push(k);
  return out;
}

export function awardTab(G, unitKey, name = null) {
  const U = UNITS[unitKey]; const s = G?.career?.s;
  if (!U?.tab || !s) return false;
  if (!name || isPlayerName(G, name)) {
    const list = (s.earnedTabs ||= []);
    const added = !list.includes(unitKey);
    if (added) list.push(unitKey);
    s.activeCommand = unitKey;
    if (Array.isArray(s.look)) {
      const id = packUnitIdentity(U, list);
      s.look[39] = id;
    }
    if (added) {
      G.career?.log?.(`Awarded the ${U.tab[0]} rocker (${U.n}, ${U.where}).`, "town");
      G.ui?.toast?.(`Awarded ${U.tab[0]} rocker! (${list.length} stacked)`, "gold");
    }
    try { G.player?.rebuild?.(); } catch (e) { /* */ }
    return added;
  }
  const st = gradIndex(G).get(name);
  if (!st) return false;
  st.tabs ||= [];
  if (!st.tabs.includes(unitKey)) { st.tabs.push(unitKey); return true; }
  return false;
}

export function packUnitIdentity(U, tabKeys = []) {
  const rockers = [];
  const seen = new Set();
  const pushKey = (k) => {
    const u = UNITS[k];
    if (u?.tab && !seen.has(k)) { seen.add(k); rockers.push(u.tab); }
  };
  for (const k of tabKeys) pushKey(k);
  if (U?.tab) {
    const k = Object.keys(UNITS).find((x) => UNITS[x] === U);
    if (k) pushKey(k);
    else if (!rockers.some((r) => r[0] === U.tab[0])) rockers.push(U.tab);
  }
  const primary = rockers[0] || null;
  const extra = rockers.slice(1);
  const patch = U?.patch || [0x1f3a6e, 0xe0b84a];
  return extra.length
    ? [primary ? primary[0] : "", primary?.[1] ?? 0, primary?.[2] ?? 0, patch[0], patch[1], extra]
    : [primary ? primary[0] : "", primary?.[1] ?? 0, primary?.[2] ?? 0, patch[0], patch[1]];
}

export function installIdentity(G) {
  IDENT.of = (look, name) => {
    const b = branchOfLook(look); if (!b || !name) return look;
    const tier = (look[37] | 0) >= 20 ? 5 : 0;
    const player = isPlayerName(G, name);
    const activeK = player ? G?.career?.s?.activeCommand : null;
    const u = activeK && UNITS[activeK] ? { k: activeK, ...UNITS[activeK] } : (() => { try { return unitOf(G, name, b, tier); } catch (e) { return null; } })();
    let U = u && UNITS[u.k];
    // the saved posting stays as it is; the cloth worn now shows only its own service's command
    if (U && !unitFits(U, b)) U = b === 'marine' ? UNITS.marine : tier >= 4 ? UNITS.ghq : UNITS['line_' + b] || null;
    const tabs = earnedTabsOf(G, name).filter((k) => unitFits(UNITS[k], b));
    const sur = surnameOf(name);
    const id = (U || tabs.length) ? packUnitIdentity(U, tabs) : null;
    if (look[38] === sur && JSON.stringify(look[39] ?? null) === JSON.stringify(id)) return look;
    const l = look.slice(); l[38] = sur; l[39] = id; return l;
  };
}

export function recordSeamanshipResult(G, score, total = 3) {
  const s = G?.career?.s; if (!s) return 0;
  const pct = Math.max(0, Math.min(1, score / Math.max(1, total)));
  const prev = Number(s.seamanship || 0);
  const next = Math.min(1, +(Math.max(prev, 0.55 + pct * 0.45)).toFixed(2));
  s.seamanship = next;
  s.seamanshipDrills = (s.seamanshipDrills || 0) + 1;
  if (score >= 2) s.qualifiedSeaman = true;
  // Sync into academy student record if the player is enrolled
  const pn = G?.seed?.you?.name || s.playerName;
  const st = pn ? gradIndex(G).get(pn) : null;
  if (st) { st.ac ||= {}; st.ac.seamanship = Math.max(st.ac.seamanship || 0, next); }
  G.career?.log?.(`Completed Seamanship Practical (${score}/${total}): seamanship standing ${Math.round(next * 100)}%.`, "town");
  return next;
}

const SEAMANSHIP_EVOLUTIONS = [
  {
    title: "Evolution I · Rigging & Anchor Watch",
    prompt: "The wind veers sharply onshore while moored off Esopus Wharf and the bow spring line goes bar-taut. What is your order?",
    choices: [
      { t: "Double up the bow spring, ease the stern breast, and veer chain to ease the snub.", ok: true, note: "Textbook seamanship — load distributed without parting the hawser." },
      { t: "Cast off the bow spring immediately so the hull swings free into the slip.", ok: false, note: "Dangerous in an onshore gust — the bow swings into the piling." },
      { t: "Leave the lines untouched and ring full astern on the engine.", ok: false, note: "Full astern against a taut bow spring risks snapping the line." },
    ],
  },
  {
    title: "Evolution II · Channel Helm & Pilotage",
    prompt: "Entering the narrow Esopus channel on an ebb tide with a red nun buoy to starboard and shoal water closing to port:",
    choices: [
      { t: "Keep the red nun buoy close to starboard (‘Red, Right, Returning’) and crab slightly into the ebb.", ok: true, note: "Clean pilotage — you hold the deep-water channel dead center." },
      { t: "Pass the red buoy to port to stay clear of the east bank.", ok: false, note: "Passing red to port inbound puts you straight onto the shoal." },
      { t: "Cut the rudder hard left at half speed and drift across the current.", ok: false, note: "Losing steerageway in an ebb tide invites grounding." },
    ],
  },
  {
    title: "Evolution III · Night Squall & Man Overboard",
    prompt: "A deckhand goes over the starboard rail in a sudden river squall at night. First helm & deck command:",
    choices: [
      { t: "Shout ‘Man overboard, starboard!’, throw lifebuoy, put helm hard starboard to swing the stern clear, and start a Williamson turn.", ok: true, note: "Immediate propeller clearance and exact reciprocal recovery track." },
      { t: "Throw the rudder hard port to steer away from the swimmer at full speed.", ok: false, note: "Hard port swings the stern and propellers directly into the swimmer." },
      { t: "Stop engines immediately and wait for the squall to pass before turning.", ok: false, note: "You lose visual contact and drift downriver from the swimmer." },
    ],
  },
];

export async function seamanshipDrill(G, where = "naval") {
  try { return await seamanshipRun(G, where); }
  finally { try { G?.ui?.endTalk?.(); } catch (e) { /* */ } }
}
async function seamanshipRun(G, where = "naval") {
  if (!G?.ui?.say) return;
  const loc = where === "navyyard" ? NAVY_YARD_NAME + " Wharf" : "Naval Academy Seamanship Ground";
  let score = 0;
  for (const ev of SEAMANSHIP_EVOLUTIONS) {
    const pick = await G.ui.say({
      name: "Chief Boatswain’s Mate",
      role: loc,
      line: `${ev.title}: ${ev.prompt}`,
      choices: [...ev.choices.map((c) => ({ t: c.t })), { t: "Leave the drill" }],
    });
    if (typeof pick !== "number" || pick >= ev.choices.length) return;   // left the drill: nothing is scored
    const chosen = ev.choices[pick] || ev.choices[0];
    if (chosen.ok) score++;
    await G.ui.say({
      name: "Chief Boatswain’s Mate",
      role: loc,
      line: `${chosen.ok ? "Well done." : "Not by the book."} ${chosen.note}`,
      choices: [{ t: "Continue" }],
    });
  }
  const standing = recordSeamanshipResult(G, score, SEAMANSHIP_EVOLUTIONS.length);
  const verdict = score >= 2
    ? `Qualified Seaman! Seamanship standing is now ${Math.round(standing * 100)}% — you meet the seamanship standard for Sea Raider and Submarine command posts at ${NAVY_YARD_NAME}.`
    : `Drill logged (${score}/3). Seamanship standing is ${Math.round(standing * 100)}% — run the wharf evolution again to earn full Seaman qualification.`;
  await G.ui.say({ name: "Chief Boatswain’s Mate", role: loc, line: verdict, choices: [{ t: "Dismissed" }] });
}

export async function commandPostSheet(G, unitKey) {
  // the prompt stays on screen until it is ended: always take it down when the visit is over, whichever way it ends
  try { return await commandPostVisit(G, unitKey); }
  finally { try { G?.ui?.endTalk?.(); } catch (e) { /* */ } }
}
async function commandPostVisit(G, unitKey) {
  const U = UNITS[unitKey];
  if (!U || !G?.ui?.say) return;
  const s = G.career?.s || {};
  const earned = earnedTabsOf(G);
  const hasThis = earned.includes(unitKey);
  const posted = (s.acadService?.students || []).filter((st) => st.unit?.k === unitKey);
  const tabName = U.tab ? U.tab[0] : "LINE";
  const stackedText = earned.length ? earned.map((k) => UNITS[k]?.tab?.[0] || k).join(" + ") : "None yet";
  const seamanNote = (unitKey === "raider" || unitKey === "sub")
    ? ` Seamanship standing: ${Math.round((s.seamanship || 0) * 100)}%.`
    : "";

  const choices = [];
  if (U.tab && !hasThis) choices.push({ t: `Qualify & Earn the ${tabName} Rocker`, k: "qual" });
  if (U.tab && hasThis) choices.push({ t: `Set ${U.n} as Primary Patch (keep all ${earned.length} rockers)`, k: "primary" });
  if (unitKey === "raider" || unitKey === "sub" || unitKey === "marine" || unitKey === "line_navy") {
    choices.push({ t: "Run Seamanship Practical at the Wharf", k: "seaman" });
  }
  choices.push({ t: `Inspect Posted Roster (${posted.length} officers)`, k: "roster" });
  choices.push({ t: "Step Outside", k: "close" });

  const pick = await G.ui.say({
    name: `${U.n} Command Post`,
    role: `${U.where} · ${U.tab ? tabName + " Rocker" : "Line Command"}`,
    line: `Command Post open. Standard: ${U.why || "service in the line"}. Posted strength: ${posted.length}${U.cap ? " of " + U.cap : ""} officers. Your stacked rockers: ${stackedText}.${seamanNote}`,
    choices: choices.map((c) => ({ t: c.t })),
  });
  const act = choices[typeof pick === "number" ? pick : choices.length - 1];
  if (!act || act.k === "close") return;
  if (act.k === "seaman") return seamanshipDrill(G, "navyyard");
  if (act.k === "roster") {
    const names = posted.length ? posted.map((st) => `${st.rank || "Officer"} ${st.name}`).join(", ") : "No officers currently posted.";
    await G.ui.say({ name: `${U.n} Roster`, role: U.where, line: names, choices: [{ t: "Close" }] });
    return;
  }
  if (act.k === "primary") {
    s.activeCommand = unitKey;
    if (Array.isArray(s.look)) s.look[39] = packUnitIdentity(U, earned);
    try { G.player?.rebuild?.(); } catch (e) { /* */ }
    G.ui?.toast?.(`Primary patch set to ${U.n}; all ${earned.length} rockers remain stacked.`, "gold");
    return;
  }
  if (act.k === "qual") {
    if ((unitKey === "raider" || unitKey === "sub") && (s.seamanship || 0) < 0.7) {
      const go = await G.ui.say({
        name: `${U.n} Qualification Board`,
        role: U.where,
        line: `${U.n} requires at least 70% Seamanship standing (current: ${Math.round((s.seamanship || 0) * 100)}%). Run the Seamanship Practical right now?`,
        choices: [{ t: "Run Seamanship Practical now" }, { t: "Return later" }],
      });
      if (go === 0) {
        await seamanshipDrill(G, "navyyard");
        if ((s.seamanship || 0) >= 0.7) awardTab(G, unitKey);
      }
      return;
    }
    const q = await G.ui.say({
      name: `${U.n} Qualification Board`,
      role: U.where,
      line: `Final Command Post Board for the ${tabName} rocker (${U.why || "field readiness"}). Your detachment is cut off from HQ comms under pressure — what is the doctrine?`,
      choices: [
        { t: "Execute commander’s intent on the ground, secure the objective, and re-establish comms once stabilized." },
        { t: "Halt indefinitely and abandon the objective until new written orders arrive." },
        { t: "Step back from the board for now" },
      ],
    });
    if (q !== 0 && q !== 1) return;   // stepped back, or backed out with Esc: no board is recorded
    if (q === 0) {
      awardTab(G, unitKey);
      const nowTabs = earnedTabsOf(G).map((k) => UNITS[k]?.tab?.[0] || k).join(" + ");
      await G.ui.say({
        name: `${U.n} Command Post`,
        role: U.where,
        line: `Board passed. You are awarded the ${tabName} rocker — stacked on your left sleeve alongside all prior awards (${nowTabs}).`,
        choices: [{ t: "Salute and Step Out" }],
      });
    } else {
      await G.ui.say({
        name: `${U.n} Qualification Board`,
        role: U.where,
        line: "Not to standard — mission command requires initiative under commander’s intent. Report back when ready.",
        choices: [{ t: "Dismissed" }],
      });
    }
  }
}
